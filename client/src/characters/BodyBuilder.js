import * as THREE from 'three';
import { colourOf, FINISH } from '../world/GeometryBatch.js';

/**
 * Collects body parts into one mesh that bends with a skeleton.
 *
 * The main shape is a "loft": rings of different sizes, joined by a smooth skin. Every ring says
 * which bones move it, so elbows, knees and waists bend softly.
 */
export class BodyBuilder {
  /** @param {number} detail  0 simple … 2 fine */
  constructor(bones, detail = 2) {
    this.roundness = [0.62, 0.85, 1][detail];
    this.boneIndex = new Map(bones.map((name, index) => [name, index]));
    this.data = { position: [], normal: [], color: [], surface: [], skinIndex: [], skinWeight: [], index: [] };
  }

  /** [['chest', 0.7], ['neck', 0.3]] or simply 'head'. */
  #weights(bone) {
    const list = typeof bone === 'string' ? [[bone, 1]] : bone;
    const indices = [0, 0, 0, 0];
    const weights = [0, 0, 0, 0];
    list.slice(0, 4).forEach(([name, weight], i) => {
      if (!this.boneIndex.has(name)) throw new Error(`Unknown bone "${name}"`);
      indices[i] = this.boneIndex.get(name);
      weights[i] = weight;
    });
    return [indices, weights];
  }

  /** @param {boolean} [options.canFlip]  for parts whose bone turns them upside down: a smile that becomes a frown */
  #push(points, normals, triangles, { colour, finish = 'fabric', weightsAt, shadeAt = null, canFlip = false }) {
    const { data } = this;
    const start = data.position.length / 3;
    const base = colourOf(colour);
    const surface = FINISH[finish];
    points.forEach((point, i) => {
      const normal = normals[i];
      const shade = shadeAt ? shadeAt(i) : 1;
      const [indices, weights] = weightsAt(i);
      data.position.push(point.x, point.y, point.z);
      data.normal.push(normal.x, normal.y, normal.z);
      data.color.push(base.r * shade, base.g * shade, base.b * shade);
      data.surface.push(...surface);
      data.skinIndex.push(...indices);
      data.skinWeight.push(...weights);
    });
    for (const index of triangles) data.index.push(start + index);
    if (canFlip) for (let i = 0; i < triangles.length; i += 3) data.index.push(start + triangles[i], start + triangles[i + 2], start + triangles[i + 1]);
  }

  /**
   * A smooth tube through rings.
   * @param {Array} rings  { x, y, z, rx, rz, bone, turn?, squash? } from one end to the other
   *   rx/rz    half width and half depth
   *   squash   <1 makes the ring more box-shaped, 1 is an ellipse
   * @param {object} options  { sides, colour, finish, axis: 'y' | 'x', open }
   */
  loft(rings, { sides = 14, axis = 'y', open = false, ...options }) {
    const points = [];
    const ringOf = [];
    rings.forEach((ring, r) => {
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const power = ring.squash ?? 1;
        const [c, n] = [Math.cos(angle), Math.sin(angle)];
        const u = Math.sign(c) * Math.abs(c) ** power * ring.rx;
        const v = Math.sign(n) * Math.abs(n) ** power * ring.rz;
        points.push(axis === 'y'
          ? new THREE.Vector3((ring.x ?? 0) + u, ring.y, (ring.z ?? 0) + v)
          : new THREE.Vector3(ring.x, (ring.y ?? 0) + u, (ring.z ?? 0) + v));
        ringOf.push(r);
      }
    });
    const triangles = [];
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < sides; s++) {
        const a = r * sides + s;
        const b = r * sides + ((s + 1) % sides);
        triangles.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
    if (!open) {
      for (const [r, flip] of [[0, true], [rings.length - 1, false]]) {
        const ring = rings[r];
        const centre = points.length;
        points.push(new THREE.Vector3(ring.x ?? 0, ring.y ?? 0, ring.z ?? 0));
        ringOf.push(r);
        for (let s = 0; s < sides; s++) {
          const a = r * sides + s;
          const b = r * sides + ((s + 1) % sides);
          triangles.push(...(flip ? [centre, a, b] : [centre, b, a]));
        }
      }
    }
    // Rings may run up or down, so find out which way is outwards.
    fixWinding(points, triangles, points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length));
    // `bone` may be a function of x, so that a skirt follows the leg it lies on.
    const weightsAt = (i) => {
      const { bone } = rings[ringOf[i]];
      return this.#weights(typeof bone === 'function' ? bone(points[i].x) : bone);
    };
    this.#push(points, smoothNormals(points, triangles), triangles, { ...options, weightsAt });
  }

  /**
   * Cloth through a grid of points (rows of Vector3), visible from both sides.
   * @param {Function} boneAt  (y) => bone, so that it moves with the body under it
   */
  cloth(rows, { boneAt, ...options }) {
    const columns = rows[0].length;
    const points = rows.flat();
    const triangles = [];
    for (let r = 0; r < rows.length - 1; r++) {
      for (let c = 0; c < columns - 1; c++) {
        const a = r * columns + c;
        triangles.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
      }
    }
    const front = smoothNormals(points, triangles);
    const weightsAt = (i) => this.#weights(boneAt(points[i % points.length].y));
    this.#push(points, front, triangles, { ...options, weightsAt });
    const behind = triangles.slice();
    for (let i = 0; i < behind.length; i += 3) [behind[i + 1], behind[i + 2]] = [behind[i + 2], behind[i + 1]];
    this.#push(points, front.map((normal) => normal.clone().negate()), behind, { ...options, weightsAt });
  }

  /**
   * An egg-shaped piece.
   * @param {Function} [shape]  (direction: Vector3) => size factor, for noses, chins and curls
   * @param {Function} [keep]   (direction: Vector3) => false to leave a hole
   */
  blob({ x = 0, y = 0, z = 0, rx, ry = rx, rz = rx, bone, sides: fullSides = 14, rings: fullRings = 9, tilt = null, shape = null, keep = null, ...options }) {
    const sides = Math.max(6, Math.round(fullSides * this.roundness));
    const rings = Math.max(4, Math.round(fullRings * this.roundness));
    const points = [];
    const directions = [];
    const turn = tilt ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt.x ?? 0, tilt.y ?? 0, tilt.z ?? 0)) : null;
    for (let r = 0; r <= rings; r++) {
      const up = -Math.PI / 2 + (r / rings) * Math.PI;
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const direction = new THREE.Vector3(Math.cos(up) * Math.sin(angle), Math.sin(up), Math.cos(up) * Math.cos(angle));
        const size = shape ? shape(direction) : 1;
        const point = new THREE.Vector3(direction.x * rx * size, direction.y * ry * size, direction.z * rz * size);
        if (turn) point.applyMatrix4(turn);
        directions.push(direction);
        points.push(point.add(new THREE.Vector3(x, y, z)));
      }
    }
    const triangles = [];
    const width = sides + 1;
    const isKept = (...corners) => !keep || corners.some((corner) => keep(directions[corner]));
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const a = r * width + s;
        if (isKept(a, a + 1, a + width)) triangles.push(a, a + 1, a + width);
        if (isKept(a + 1, a + width + 1, a + width)) triangles.push(a + 1, a + width + 1, a + width);
      }
    }
    const normals = smoothNormals(points, triangles, true);
    const weights = this.#weights(bone);
    this.#push(points, normals, triangles, { ...options, weightsAt: () => weights });
  }

  /** Rounded bar through some points, for glasses, straps and smiles. */
  strand(path, radius, { sides: fullSides = 6, bone, ...options }) {
    const sides = Math.max(4, Math.round(fullSides * this.roundness));
    const points = path.map((entry) => new THREE.Vector3(...entry));
    const radii = Array.isArray(radius) ? radius : path.map(() => radius);
    const positions = [];
    const normals = [];
    const triangles = [];
    const direction = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    const reference = new THREE.Vector3(0.13, 0.31, 0.94).normalize();
    points.forEach((point, i) => {
      direction.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      side.crossVectors(direction, reference).normalize();
      up.crossVectors(side, direction).normalize();
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const normal = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        normals.push(normal);
        positions.push(point.clone().addScaledVector(normal, radii[i]));
      }
      if (i > 0) {
        for (let s = 0; s < sides; s++) {
          const a = (i - 1) * sides + s;
          const b = (i - 1) * sides + ((s + 1) % sides);
          triangles.push(a, a + sides, b, b, a + sides, b + sides);
        }
      }
    });
    for (const [ring, flip] of [[0, false], [points.length - 1, true]]) {
      const centre = positions.length;
      positions.push(points[ring].clone());
      normals.push(points[ring].clone().sub(points[ring === 0 ? 1 : ring - 1]).normalize());
      for (let s = 0; s < sides; s++) {
        const a = ring * sides + s;
        const b = ring * sides + ((s + 1) % sides);
        triangles.push(...(flip ? [centre, b, a] : [centre, a, b]));
      }
    }
    const weights = this.#weights(bone);
    this.#push(positions, normals, triangles, { ...options, weightsAt: () => weights });
  }

  /** Box with soft edges. */
  block({ x = 0, y = 0, z = 0, w, h, d, bone, tilt = null, soft = 0.35, ...options }) {
    const steps = this.roundness < 0.8 ? 1 : 3;
    const points = [];
    const triangles = [];
    const normals = [];
    const turn = tilt ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt.x ?? 0, tilt.y ?? 0, tilt.z ?? 0)) : null;
    const sizes = [w / 2, h / 2, d / 2];
    const radius = Math.min(...sizes) * soft * 2;
    for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const start = points.length;
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps; j++) {
          const raw = [0, 0, 0];
          raw[axis] = sign * sizes[axis];
          raw[u] = (i / steps - 0.5) * 2 * sizes[u];
          raw[v] = (j / steps - 0.5) * 2 * sizes[v];
          const inner = raw.map((value, k) => THREE.MathUtils.clamp(value, -(sizes[k] - radius), sizes[k] - radius));
          const normal = new THREE.Vector3(...raw.map((value, k) => value - inner[k])).normalize();
          const point = new THREE.Vector3(...inner).addScaledVector(normal, radius);
          if (turn) { point.applyMatrix4(turn); normal.transformDirection(turn); }
          points.push(point.add(new THREE.Vector3(x, y, z)));
          normals.push(normal);
        }
      }
      for (let i = 0; i < steps; i++) {
        for (let j = 0; j < steps; j++) {
          const a = start + i * (steps + 1) + j;
          const [b, c, e] = [a + 1, a + steps + 1, a + steps + 2];
          triangles.push(...(sign > 0 ? [a, c, b, b, c, e] : [a, b, c, b, e, c]));
        }
      }
    }
    const weights = this.#weights(bone);
    this.#push(points, normals, triangles, { ...options, weightsAt: () => weights });
  }

  build() {
    const { data } = this;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
    geometry.setAttribute('surface', new THREE.Float32BufferAttribute(data.surface, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(data.skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeight, 4));
    geometry.setIndex(data.index);
    return geometry;
  }
}

const edgeA = new THREE.Vector3();
const edgeB = new THREE.Vector3();

/** Turn all triangles around when most of them face inwards. */
function fixWinding(points, triangles, centre) {
  let outward = 0;
  const normal = new THREE.Vector3();
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [points[triangles[i]], points[triangles[i + 1]], points[triangles[i + 2]]];
    normal.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(c, a));
    outward += normal.dot(edgeA.copy(a).add(b).add(c).divideScalar(3).sub(centre));
  }
  if (outward < 0) for (let i = 0; i < triangles.length; i += 3) [triangles[i + 1], triangles[i + 2]] = [triangles[i + 2], triangles[i + 1]];
}

/** Average direction of all triangles around each point. Points at the same place count as one. */
function smoothNormals(points, triangles, weld = false) {
  const normals = points.map(() => new THREE.Vector3());
  const normal = new THREE.Vector3();
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
    normal.crossVectors(edgeA.subVectors(points[b], points[a]), edgeB.subVectors(points[c], points[a]));
    normals[a].add(normal);
    normals[b].add(normal);
    normals[c].add(normal);
  }
  if (weld) {
    const together = new Map();
    points.forEach((point, i) => {
      const key = `${Math.round(point.x * 2000)},${Math.round(point.y * 2000)},${Math.round(point.z * 2000)}`;
      if (!together.has(key)) together.set(key, []);
      together.get(key).push(i);
    });
    for (const group of together.values()) {
      if (group.length < 2) continue;
      const sum = group.reduce((total, i) => total.add(normals[i]), new THREE.Vector3());
      for (const i of group) normals[i].copy(sum);
    }
  }
  for (const value of normals) value.normalize();
  return normals;
}

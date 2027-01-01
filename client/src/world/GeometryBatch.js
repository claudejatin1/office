import * as THREE from 'three';

const WHITE = new THREE.Color(1, 1, 1);
const point = new THREE.Vector3();
const normal = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const colourCache = new Map();

export function colourOf(value) {
  if (value instanceof THREE.Color) return value;
  if (!colourCache.has(value)) colourCache.set(value, new THREE.Color(value));
  return colourCache.get(value);
}

/** How a surface reacts to light: [roughness, metalness, glow]. */
export const FINISH = {
  matte: [0.92, 0, 0],
  fabric: [1, 0, 0],
  satin: [0.55, 0, 0],
  gloss: [0.22, 0, 0],
  metal: [0.32, 0.9, 0],
  brushed: [0.48, 0.75, 0],
  glow: [1, 0, 1],
  softGlow: [1, 0, 0.45],
};

/**
 * Collects many small shapes and turns them into a few big meshes, because drawing one big
 * mesh is far quicker than drawing a thousand small ones.
 *
 * Shapes are placed in local coordinates. `inside(x, y, z, heading, draw)` moves the origin,
 * so a chair can be described once and used anywhere.
 */
export class GeometryBatch {
  constructor() {
    this.groups = new Map();
    this.matrix = new THREE.Matrix4();
    this.stack = [];
    /** Group for shapes that do not name one. */
    this.usualGroup = 'solid';
  }

  #group(name) {
    if (!this.groups.has(name)) this.groups.set(name, { position: [], normal: [], color: [], uv: [], surface: [], index: [] });
    return this.groups.get(name);
  }

  get isEmpty() { return this.groups.size === 0; }

  /** Draw something with a moved and turned origin. */
  inside(x, y, z, heading, draw, tilt = null) {
    this.stack.push(this.matrix);
    const euler = tilt ? new THREE.Euler(tilt.x ?? 0, heading, tilt.z ?? 0, 'YXZ') : new THREE.Euler(0, heading, 0);
    const local = new THREE.Matrix4().makeRotationFromEuler(euler).setPosition(x, y, z);
    this.matrix = this.matrix.clone().multiply(local);
    draw(this);
    this.matrix = this.stack.pop();
  }

  /**
   * Add raw triangles.
   * @param {object} shape  { positions, normals, uvs?, colours?, indices }
   */
  add(shape, { colour = WHITE, finish = 'matte', group = this.usualGroup } = {}) {
    const target = this.#group(group);
    const start = target.position.length / 3;
    const base = colourOf(colour);
    const surface = FINISH[finish];
    normalMatrix.getNormalMatrix(this.matrix);
    for (let i = 0; i < shape.positions.length; i += 3) {
      point.set(shape.positions[i], shape.positions[i + 1], shape.positions[i + 2]).applyMatrix4(this.matrix);
      normal.set(shape.normals[i], shape.normals[i + 1], shape.normals[i + 2]).applyMatrix3(normalMatrix).normalize();
      target.position.push(point.x, point.y, point.z);
      target.normal.push(normal.x, normal.y, normal.z);
      const vertex = i / 3;
      const shade = shape.shades ? shape.shades[vertex] : 1;
      target.color.push(base.r * shade, base.g * shade, base.b * shade);
      target.uv.push(shape.uvs ? shape.uvs[vertex * 2] : 0, shape.uvs ? shape.uvs[vertex * 2 + 1] : 0);
      target.surface.push(...surface);
    }
    for (const index of shape.indices) target.index.push(start + index);
  }

  // ---- Shapes ---------------------------------------------------------------------------

  /** Box with softly rounded edges. x/y/z is the centre of the bottom. `bevel: 0` saves triangles on small things. */
  box(x, y, z, width, height, depth, options = {}) {
    const bevel = Math.min(options.bevel ?? 0.012, width / 2.2, height / 2.2, depth / 2.2);
    this.add(bevelledBox(x, y + height / 2, z, width, height, depth, bevel), options);
  }

  /** Upright cylinder or cone. y is the bottom. */
  cylinder(x, y, z, radius, height, { top = radius, sides = 16, open = false, ...options } = {}) {
    this.add(lathe([[radius, 0], [top, height]], sides, { x, y, z, capBottom: !open, capTop: !open }), options);
  }

  /** Round object described by [radius, height] pairs from bottom to top. */
  turned(x, y, z, profile, { sides = 18, smooth = true, ...options } = {}) {
    this.add(lathe(profile, sides, { x, y, z, smooth }), options);
  }

  sphere(x, y, z, radius, { sides = 14, stretch = 1, ...options } = {}) {
    const rings = Math.max(6, Math.round(sides * 0.6));
    const profile = Array.from({ length: rings + 1 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.PI * i) / rings;
      return [Math.max(0, Math.cos(angle) * radius), Math.sin(angle) * radius * stretch];
    });
    this.add(lathe(profile, sides, { x, y, z, smooth: true }), options);
  }

  /** Round bar between two points. */
  bar(from, to, radius, { sides = 8, ...options } = {}) {
    this.add(tube([from, to], radius, sides), options);
  }

  /** Round bar that follows several points. */
  pipe(points, radius, { sides = 8, closed = false, ...options } = {}) {
    this.add(tube(points, radius, sides, closed), options);
  }

  /** Flat ring lying on the floor plane, e.g. a ring lamp. */
  ring(x, y, z, radius, thickness, { sides = 28, tube: tubeSides = 8, ...options } = {}) {
    const points = Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });
    this.add(tube(points, thickness, tubeSides, true), options);
  }

  /**
   * Rectangle facing +z (or up/down). x/y/z is its centre.
   * @param {object} options  uv: { u1, v1, u2, v2 }, facing: 'front' | 'up' | 'down'
   */
  panel(x, y, z, width, height, { uv = null, facing = 'front', ...options } = {}) {
    const [w, h] = [width / 2, height / 2];
    const { u1, v1, u2, v2 } = uv ?? { u1: 0, v1: 0, u2: 1, v2: 1 };
    const corners = {
      front: { positions: [-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0], normal: [0, 0, 1] },
      up: { positions: [-w, 0, h, w, 0, h, w, 0, -h, -w, 0, -h], normal: [0, 1, 0] },
      down: { positions: [-w, 0, -h, w, 0, -h, w, 0, h, -w, 0, h], normal: [0, -1, 0] },
    }[facing];
    const positions = corners.positions.map((value, i) => value + [x, y, z][i % 3]);
    this.add({
      positions,
      normals: Array.from({ length: 4 }, () => corners.normal).flat(),
      uvs: [u1, v1, u2, v1, u2, v2, u1, v2],
      indices: [0, 1, 2, 0, 2, 3],
    }, options);
  }

  /** Turn everything into meshes. */
  build(getMaterial, { castShadow = true, receiveShadow = true, name = '' } = {}) {
    const meshes = [];
    for (const [group, data] of this.groups) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geometry.setAttribute('surface', new THREE.Float32BufferAttribute(data.surface, 3));
      geometry.setIndex(data.index);
      const mesh = new THREE.Mesh(geometry, getMaterial(group));
      mesh.name = `${name}:${group}`;
      mesh.castShadow = castShadow && !group.startsWith('glass');
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      meshes.push(mesh);
    }
    return meshes;
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/**
 * Three points per corner, one for each side of the box. Shading runs smoothly over the narrow
 * edges between them, which looks like a rounded edge for very few triangles.
 */
function bevelledBox(cx, cy, cz, width, height, depth, bevel) {
  const half = [width / 2, height / 2, depth / 2];
  const centre = [cx, cy, cz];
  const positions = [];
  const normals = [];
  const indexOf = (corner, axis) => corner * 3 + axis;
  for (let corner = 0; corner < 8; corner++) {
    const sign = [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1];
    for (let axis = 0; axis < 3; axis++) {
      for (let i = 0; i < 3; i++) {
        positions.push(centre[i] + sign[i] * (i === axis ? half[i] : half[i] - bevel));
        normals.push(i === axis ? sign[i] : 0);
      }
    }
  }
  const indices = [];
  const quad = (a, b, c, d, flip) => (flip ? indices.push(a, c, b, a, d, c) : indices.push(a, b, c, a, c, d));
  const bits = [1, 2, 4];
  for (let axis = 0; axis < 3; axis++) {
    const u = bits[(axis + 1) % 3];
    const v = bits[(axis + 2) % 3];
    for (const side of [0, bits[axis]]) {
      const corners = [side, side | u, side | u | v, side | v];
      quad(...corners.map((corner) => indexOf(corner, axis)), side === 0);
    }
    if (bevel === 0) continue;
    // The four edges that run along this axis.
    const other = [(axis + 1) % 3, (axis + 2) % 3];
    for (const su of [0, u]) {
      for (const sv of [0, v]) {
        const a = su | sv;
        const b = a | bits[axis];
        const flip = (su === 0) === (sv === 0);
        quad(indexOf(a, other[0]), indexOf(b, other[0]), indexOf(b, other[1]), indexOf(a, other[1]), flip);
      }
    }
  }
  for (let corner = 0; corner < 8 && bevel > 0; corner++) {
    const odd = ((corner & 1) + ((corner >> 1) & 1) + ((corner >> 2) & 1)) % 2;
    if (odd) indices.push(indexOf(corner, 0), indexOf(corner, 1), indexOf(corner, 2));
    else indices.push(indexOf(corner, 0), indexOf(corner, 2), indexOf(corner, 1));
  }
  return { positions, normals, indices };
}

function lathe(profile, sides, { x = 0, y = 0, z = 0, smooth = false, capBottom = !smooth, capTop = !smooth } = {}) {
  const positions = [];
  const normals = [];
  const indices = [];
  const slopes = profile.map((_, i) => {
    const before = profile[Math.max(0, i - 1)];
    const after = profile[Math.min(profile.length - 1, i + 1)];
    const dr = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dr, dy) || 1;
    return [dy / length, -dr / length];
  });
  profile.forEach(([radius, height], ring) => {
    for (let side = 0; side <= sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      positions.push(x + c * radius, y + height, z + s * radius);
      normals.push(c * slopes[ring][0], slopes[ring][1], s * slopes[ring][0]);
    }
  });
  const width = sides + 1;
  for (let ring = 0; ring < profile.length - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = ring * width + side;
      indices.push(a, a + width, a + 1, a + 1, a + width, a + width + 1);
    }
  }
  const cap = (ring, up) => {
    const [radius, height] = profile[ring];
    if (radius < 1e-4) return;
    const start = positions.length / 3;
    positions.push(x, y + height, z);
    normals.push(0, up ? 1 : -1, 0);
    for (let side = 0; side <= sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      positions.push(x + Math.cos(angle) * radius, y + height, z + Math.sin(angle) * radius);
      normals.push(0, up ? 1 : -1, 0);
    }
    for (let side = 1; side <= sides; side++) {
      if (up) indices.push(start, start + side + 1, start + side);
      else indices.push(start, start + side, start + side + 1);
    }
  };
  if (capBottom) cap(0, false);
  if (capTop) cap(profile.length - 1, true);
  return { positions, normals, indices };
}

function tube(points, radius, sides, closed = false) {
  const path = points.map((entry) => (entry instanceof THREE.Vector3 ? entry : new THREE.Vector3(...entry)));
  const count = path.length;
  const positions = [];
  const normals = [];
  const indices = [];
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const reference = new THREE.Vector3();
  path.forEach((current, i) => {
    const before = path[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const after = path[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    direction.subVectors(after, before).normalize();
    if (i === 0) reference.set(Math.abs(direction.y) > 0.9 ? 1 : 0, Math.abs(direction.y) > 0.9 ? 0 : 1, 0);
    side.crossVectors(direction, reference).normalize();
    up.crossVectors(side, direction).normalize();
    reference.copy(up);
    const size = Array.isArray(radius) ? radius[i] : radius;
    for (let j = 0; j <= sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      const nx = side.x * Math.cos(angle) + up.x * Math.sin(angle);
      const ny = side.y * Math.cos(angle) + up.y * Math.sin(angle);
      const nz = side.z * Math.cos(angle) + up.z * Math.sin(angle);
      positions.push(current.x + nx * size, current.y + ny * size, current.z + nz * size);
      normals.push(nx, ny, nz);
    }
  });
  const width = sides + 1;
  const pieces = closed ? count : count - 1;
  for (let i = 0; i < pieces; i++) {
    const next = ((i + 1) % count) * width;
    for (let j = 0; j < sides; j++) {
      const a = i * width + j;
      const b = next + j;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  if (!closed) {
    for (const [ring, flip] of [[0, false], [count - 1, true]]) {
      const start = positions.length / 3;
      const before = path[Math.max(0, ring - 1)];
      const after = path[Math.min(count - 1, ring + 1)];
      direction.subVectors(after, before).normalize().multiplyScalar(ring === 0 ? -1 : 1);
      positions.push(path[ring].x, path[ring].y, path[ring].z);
      normals.push(direction.x, direction.y, direction.z);
      for (let j = 0; j <= sides; j++) {
        const source = (ring * width + j) * 3;
        positions.push(positions[source], positions[source + 1], positions[source + 2]);
        normals.push(direction.x, direction.y, direction.z);
      }
      for (let j = 1; j <= sides; j++) {
        if (flip) indices.push(start, start + j + 1, start + j);
        else indices.push(start, start + j, start + j + 1);
      }
    }
  }
  return { positions, normals, indices };
}

export const shapes = { bevelledBox, lathe, tube };

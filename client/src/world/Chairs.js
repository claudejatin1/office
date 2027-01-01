import * as THREE from 'three';
import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';
import { wrapAngle } from '../../../shared/geometry.js';
import { GeometryBatch } from './GeometryBatch.js';

const DARK = '#23262d';
const CHROME = { colour: '#c3c8ce', finish: 'metal' };

const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
/** Chairs are a little lower than life size, because the characters have short cartoon legs. */
const SIZE = new THREE.Vector3(1, 0.88, 1);

/** All chairs. Each kind is drawn in one go, but every chair can still turn and sink. */
export class Chairs {
  constructor({ scene, getMaterial, quality }) {
    this.chairs = new Map();
    this.kinds = [];
    const own = FLOORPLAN.seats.filter((seat) => !seat.unit);
    const others = FLOORPLAN.seats.filter((seat) => seat.unit);
    for (const kind of Object.keys(MODELS)) {
      const places = { own: own.filter(({ chair }) => chair === kind), others: others.filter(({ chair }) => chair === kind) };
      if (places.own.length > 0) this.#addKind(kind, places.own, { scene, getMaterial, castShadow: true, isSimple: quality.detail === 0 });
      if (places.others.length > 0) this.#addKind(kind, places.others, { scene, getMaterial, castShadow: quality.insideShadows, isSimple: quality.detail < 2 });
    }
  }

  #addKind(kind, seats, { scene, getMaterial, castShadow, isSimple }) {
    const batch = new GeometryBatch();
    (isSimple ? SIMPLE_MODELS[kind] ?? MODELS[kind] : MODELS[kind])(batch);
    const [{ geometry }] = batch.build(getMaterial);
    const mesh = new THREE.InstancedMesh(geometry, getMaterial('solid'), seats.length);
    mesh.name = `chairs ${kind}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const chairs = seats.map((seat, index) => {
      const idleTurn = (((index * 7919) % 100) / 100 - 0.5) * 0.9;
      const chair = { seat, zone: zoneAt(seat), turn: idleTurn, idleTurn, drop: 0, wantedDrop: 0, wobble: 0, matrix: new THREE.Matrix4(), isDirty: true };
      this.chairs.set(seat.id, chair);
      return chair;
    });
    this.kinds.push({ mesh, chairs, drawn: '' });
  }

  /** Let a chair sink (the "lower" prank). */
  setDrop(seatId, metres) { const chair = this.chairs.get(seatId); if (chair) { chair.wantedDrop = metres; chair.isDirty = true; } }

  shake(seatId) { const chair = this.chairs.get(seatId); if (chair) { chair.wobble = 1; chair.isDirty = true; } }

  dropOf(seatId) { return this.chairs.get(seatId)?.drop ?? 0; }

  /** Turn a chair together with whoever sits on it. */
  swivel(seatId, yaw) {
    const chair = this.chairs.get(seatId);
    if (chair) Object.assign(chair, { turn: wrapAngle(yaw - chair.seat.heading), isHeld: true, isDirty: true });
  }

  /**
   * @param {Map<string, object>} occupants          seat id → person
   * @param {(seat, zone) => boolean} isInView  could a chair at this place be seen?
   */
  update(dt, occupants, isInView) {
    for (const kind of this.kinds) {
      const visible = kind.chairs.filter(({ seat, zone }) => isInView(seat, zone));
      let hasChanged = false;
      for (const chair of visible) hasChanged = this.#settle(chair, dt, occupants.has(chair.seat.id)) || hasChanged;
      // The list of drawn chairs is only written again when it is a different one, or something moved.
      const drawn = visible.map(({ seat }) => seat.id).join();
      if (!hasChanged && drawn === kind.drawn) continue;
      kind.drawn = drawn;
      visible.forEach((chair, index) => kind.mesh.setMatrixAt(index, chair.matrix));
      kind.mesh.count = visible.length;
      kind.mesh.visible = visible.length > 0;
      kind.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Move a chair towards where it should be. Returns true when it moved. */
  #settle(chair, dt, isTaken) {
    const { seat } = chair;
    const isHeavy = ['training', 'visitor', 'guest', 'meeting'].includes(seat.chair);
    const wanted = isTaken || isHeavy ? 0 : chair.idleTurn;
    if (Math.abs(chair.turn - wanted) > 0.002 || Math.abs(chair.drop - chair.wantedDrop) > 0.001 || chair.wobble > 0.01) chair.isDirty = true;
    if (!chair.isDirty) return false;
    if (!chair.isHeld) chair.turn += (wanted - chair.turn) * Math.min(1, dt * 5);
    chair.isHeld = false;
    chair.drop += (chair.wantedDrop - chair.drop) * Math.min(1, dt * 3);
    chair.wobble *= Math.max(0, 1 - dt * 2.2);
    euler.set(Math.sin(performance.now() * 0.03) * 0.09 * chair.wobble, seat.heading + chair.turn, Math.sin(performance.now() * 0.041) * 0.09 * chair.wobble);
    chair.matrix.compose(position.set(seat.x, -chair.drop, seat.z), rotation.setFromEuler(euler), SIZE);
    chair.isDirty = false;
    return true;
  }
}

/** Chairs look towards +z. */
const MODELS = {
  /** Black mesh office chair. */
  office(batch) {
    starBase(batch, '#17181c');
    batch.box(0, 0.42, 0.01, 0.48, 0.075, 0.47, { colour: '#2b2e36', finish: 'fabric', bevel: 0.03 });
    batch.inside(0, 0.5, -0.22, 0, () => {
      batch.box(0, 0.06, 0, 0.44, 0.52, 0.03, { colour: '#343841', finish: 'fabric', bevel: 0.012 });
      for (const x of [-0.22, 0.22]) batch.box(x, 0.03, 0, 0.03, 0.57, 0.04, { colour: '#17181c', finish: 'satin' });
      batch.box(0, 0.57, 0, 0.46, 0.035, 0.042, { colour: '#17181c', finish: 'satin' });
      batch.box(0, -0.12, -0.02, 0.07, 0.22, 0.03, { colour: '#17181c', finish: 'satin' });
      for (let i = 0; i < 5; i++) batch.box(0, 0.12 + i * 0.09, 0.016, 0.4, 0.006, 0.004, { colour: '#4a4f5b' });
    }, { x: -0.1 });
    armrests(batch, 0.27, '#17181c');
  },

  /** His throne. */
  boss(batch) {
    starBase(batch, '#d9a441', 'metal');
    const leather = { colour: '#7a2e24', finish: 'satin' };
    batch.box(0, 0.42, 0.01, 0.58, 0.13, 0.54, { ...leather, bevel: 0.05 });
    batch.inside(0, 0.52, -0.25, 0, () => {
      batch.box(0, 0, 0, 0.58, 0.86, 0.13, { ...leather, bevel: 0.055 });
      batch.box(0, 0.68, 0.045, 0.42, 0.18, 0.1, { ...leather, colour: '#8c382c', bevel: 0.045 });
      for (const y of [0.18, 0.4, 0.62]) for (const x of [-0.15, 0, 0.15]) batch.sphere(x, y, 0.066, 0.013, { colour: '#d9a441', finish: 'metal', sides: 7 });
    }, { x: -0.12 });
    for (const x of [-0.33, 0.33]) {
      batch.box(x, 0.62, 0.02, 0.09, 0.07, 0.42, { ...leather, bevel: 0.03 });
      batch.box(x, 0.46, 0.02, 0.04, 0.18, 0.06, { colour: '#d9a441', finish: 'metal' });
    }
  },

  /** High back, for the bosses of the other companies. */
  manager(batch) {
    starBase(batch, '#aeb4bb', 'metal');
    const leather = { colour: '#4a3226', finish: 'satin' };
    batch.box(0, 0.42, 0.01, 0.52, 0.11, 0.5, { ...leather, bevel: 0.045 });
    batch.inside(0, 0.5, -0.24, 0, () => { batch.box(0, 0, 0, 0.5, 0.74, 0.11, { ...leather, bevel: 0.05 }); batch.box(0, 0.56, 0.04, 0.36, 0.15, 0.08, { ...leather, colour: '#5f4334', bevel: 0.035 }); }, { x: -0.12 });
    armrests(batch, 0.29, '#aeb4bb');
  },

  /** Plain chair for people who have been called in. */
  guest(batch) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(x * 0.2, 0, z * 0.19, 0.03, 0.42, 0.03, CHROME);
    batch.box(0, 0.41, 0.01, 0.46, 0.06, 0.44, { colour: '#8f98a3', finish: 'fabric', bevel: 0.025 });
    batch.inside(0, 0.46, -0.2, 0, () => batch.box(0, 0.05, 0, 0.45, 0.36, 0.05, { colour: '#8f98a3', finish: 'fabric', bevel: 0.022 }), { x: -0.12 });
  },

  meeting(batch) {
    batch.pipe([[-0.22, 0.02, -0.2], [-0.22, 0.02, 0.22], [-0.22, 0.4, 0.2], [-0.22, 0.44, -0.2]], 0.014, CHROME);
    batch.pipe([[0.22, 0.02, -0.2], [0.22, 0.02, 0.22], [0.22, 0.4, 0.2], [0.22, 0.44, -0.2]], 0.014, CHROME);
    batch.box(0, 0.42, 0, 0.46, 0.06, 0.45, { colour: '#2f6fd6', finish: 'fabric', bevel: 0.025 });
    batch.inside(0, 0.48, -0.22, 0, () => batch.box(0, 0.05, 0, 0.46, 0.42, 0.05, { colour: '#2f6fd6', finish: 'fabric', bevel: 0.022 }), { x: -0.12 });
    armrests(batch, 0.25, DARK);
  },

  training(batch) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.bar([x * 0.17, 0.43, z * 0.15], [x * 0.22, 0, z * 0.21], 0.012, CHROME);
    batch.box(0, 0.42, 0.01, 0.44, 0.035, 0.42, { colour: '#f08a24', finish: 'satin', bevel: 0.015 });
    batch.inside(0, 0.46, -0.2, 0, () => batch.box(0, 0.08, 0, 0.44, 0.36, 0.028, { colour: '#f08a24', finish: 'satin', bevel: 0.013 }), { x: -0.16 });
  },

  visitor(batch) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(x * 0.22, 0, z * 0.2, 0.04, 0.42, 0.04, { colour: '#6f4326', finish: 'satin' });
    batch.box(0, 0.4, 0, 0.52, 0.1, 0.5, { colour: '#24493c', finish: 'fabric', bevel: 0.04 });
    batch.inside(0, 0.48, -0.22, 0, () => batch.box(0, 0, 0, 0.5, 0.48, 0.08, { colour: '#24493c', finish: 'fabric', bevel: 0.035 }), { x: -0.1 });
  },
};

/** The same chairs with far fewer triangles, for offices full of them. */
const SIMPLE_MODELS = {
  office(batch) {
    const frame = { colour: '#17181c', finish: 'satin', bevel: 0 };
    for (let i = 0; i < 5; i++) batch.inside(0, 0.03, 0, (i / 5) * Math.PI * 2, () => batch.box(0, 0, 0.15, 0.045, 0.05, 0.27, frame));
    batch.cylinder(0, 0.06, 0, 0.03, 0.34, { ...CHROME, sides: 6 });
    batch.box(0, 0.4, 0.01, 0.48, 0.09, 0.47, { colour: '#2b2e36', finish: 'fabric', bevel: 0.03 });
    batch.inside(0, 0.5, -0.22, 0, () => {
      batch.box(0, 0.03, 0, 0.46, 0.57, 0.04, { colour: '#343841', finish: 'fabric', bevel: 0.014 });
      batch.box(0, -0.1, -0.02, 0.07, 0.16, 0.03, frame);
    }, { x: -0.1 });
    for (const side of [-1, 1]) {
      batch.box(side * 0.27, 0.63, 0.02, 0.05, 0.03, 0.27, frame);
      batch.box(side * 0.27, 0.44, -0.02, 0.028, 0.2, 0.05, frame);
    }
  },
};

function starBase(batch, colour, finish = 'satin') {
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * 0.27, Math.sin(angle) * 0.27];
    batch.bar([0, 0.1, 0], [x, 0.06, z], 0.02, { colour, finish, sides: 6 });
    batch.box(x, 0, z, 0.05, 0.062, 0.05, { colour: DARK, finish: 'satin', bevel: 0.018 });
  }
  batch.cylinder(0, 0.08, 0, 0.03, 0.34, { ...CHROME, sides: 10 });
  batch.box(0, 0.37, 0, 0.22, 0.05, 0.22, { colour: DARK, finish: 'satin' });
}

function armrests(batch, x, colour) {
  for (const side of [-1, 1]) {
    batch.box(side * x, 0.63, 0.02, 0.05, 0.03, 0.27, { colour, finish: 'satin', bevel: 0.012 });
    batch.box(side * x, 0.44, -0.02, 0.028, 0.2, 0.05, { colour, finish: 'satin' });
  }
}

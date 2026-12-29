import * as THREE from 'three';
import { FLOORPLAN } from '../../../shared/floorplan.js';
import { wrapAngle } from '../../../shared/geometry.js';
import { GeometryBatch } from './GeometryBatch.js';

const DARK = '#23262d';
const CHROME = { colour: '#c3c8ce', finish: 'metal' };

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
/** Chairs are a little lower than life size, because the characters have short cartoon legs. */
const SIZE = new THREE.Vector3(1, 0.88, 1);

/** All chairs. Each kind is drawn in one go, but every chair can still turn and sink. */
export class Chairs {
  constructor({ scene, getMaterial }) {
    this.chairs = new Map();
    this.meshes = [];
    for (const kind of Object.keys(MODELS)) {
      const seats = FLOORPLAN.seats.filter((seat) => seat.chair === kind);
      const batch = new GeometryBatch();
      MODELS[kind](batch);
      const [{ geometry }] = batch.build(getMaterial);
      const mesh = new THREE.InstancedMesh(geometry, getMaterial('solid'), seats.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.meshes.push(mesh);
      seats.forEach((seat, index) => {
        const idleTurn = ((index * 7919) % 100) / 100 - 0.5;
        const chair = { seat, mesh, index, turn: idleTurn * 0.9, wantedTurn: idleTurn * 0.9, idleTurn: idleTurn * 0.9, drop: 0, wantedDrop: 0, wobble: 0, isDirty: true };
        this.chairs.set(seat.id, chair);
      });
    }
    this.update(0, new Map());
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

  /** @param {Map<string, object>} occupants seat id → person */
  update(dt, occupants) {
    for (const [id, chair] of this.chairs) {
      const isTaken = occupants.has(id);
      const wanted = isTaken || chair.seat.chair === 'training' || chair.seat.chair === 'visitor' ? 0 : chair.idleTurn;
      if (Math.abs(chair.turn - wanted) > 0.002 || Math.abs(chair.drop - chair.wantedDrop) > 0.001 || chair.wobble > 0.01) chair.isDirty = true;
      if (!chair.isDirty) continue;
      if (!chair.isHeld) chair.turn += (wanted - chair.turn) * Math.min(1, dt * 5);
      chair.isHeld = false;
      chair.drop += (chair.wantedDrop - chair.drop) * Math.min(1, dt * 3);
      chair.wobble *= Math.max(0, 1 - dt * 2.2);
      euler.set(Math.sin(performance.now() * 0.03) * 0.09 * chair.wobble, chair.seat.heading + chair.turn, Math.sin(performance.now() * 0.041) * 0.09 * chair.wobble);
      matrix.compose(position.set(chair.seat.x, -chair.drop, chair.seat.z), rotation.setFromEuler(euler), SIZE);
      chair.mesh.setMatrixAt(chair.index, matrix);
      chair.mesh.instanceMatrix.needsUpdate = true;
      chair.isDirty = false;
    }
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

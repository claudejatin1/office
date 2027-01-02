import * as THREE from 'three';
import { GeometryBatch } from './GeometryBatch.js';
import { PicturePanels } from './PicturePanels.js';
import { buildStructure, buildSurroundings } from './structure.js';
import { buildFurniture, softShadow } from './furniture.js';
import { buildDecor } from './decor.js';
import { Doors } from './Doors.js';
import { Chairs } from './Chairs.js';
import { Washrooms } from './Washrooms.js';
import { OtherOffices } from './OtherOffices.js';
import { Sightlines } from './Sightlines.js';
import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';

/** Walls and corridors are cut into square pieces, so that far-away ones do not have to be drawn. */
const PIECE_METRES = 20;
/** Points around a wall, to find the rooms on both sides of it. */
const BESIDE = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]];
/** Ceilings must not block the light that stands for all the lamps, and flat things cast no shadow. */
const WITHOUT_SHADOW = new Set(['ceiling', 'overhead', 'shade', 'light', 'glass', 'floor']);

const matrix = new THREE.Matrix4();
const picture = new THREE.Frustum();
/** Big enough for a chair and its shadow. */
const aroundChair = new THREE.Sphere(new THREE.Vector3(), 1.6);

/** Is a chair at this place inside the picture, and not beside or behind it? */
function isInPicture({ x, z }) {
  aroundChair.center.set(x, 0.5, z);
  return picture.intersectsSphere(aroundChair);
}

const squareOf = (x, z) => `${Math.floor(x / PIECE_METRES)},${Math.floor(z / PIECE_METRES)}`;

/** Builds the whole floor and keeps its moving parts going. */
export class OfficeEnvironment {
  constructor({ scene, materials, quality }) {
    this.materials = materials;
    this.quality = quality;
    this.root = new THREE.Group();
    this.root.name = 'office';
    scene.add(this.root);

    /** name → { batch, zones }, only while the floor is being built */
    this.pieces = new Map();
    /** { mesh, zones }: everything that never moves */
    this.fixed = [];
    this.sightlines = new Sightlines({ throughFilm: quality.clearFronts });
    const { sheet, signs } = materials;
    const batchAt = (x, z) => this.batchAt(x, z);
    const wallsAt = (x, z) => this.#wallsAt(x, z);

    buildStructure(wallsAt);
    buildFurniture(batchAt, { sheet, signs });
    buildDecor(batchAt, { sheet, signs });
    for (const seat of FLOORPLAN.seats) if (seat.chair && !seat.unit) softShadow(batchAt(seat.x, seat.z), seat.x, seat.z, 0.35, 0.35);

    this.panels = new PicturePanels(sheet);
    this.otherOffices = new OtherOffices({ materials, quality, sightlines: this.sightlines, place: (mesh) => this.#place(mesh) });
    this.doors = new Doors({ scene: this.root, getMaterial: materials.get, batchAt: wallsAt, quality, sightlines: this.sightlines, otherOffices: this.otherOffices });
    this.chairs = new Chairs({ scene: this.root, getMaterial: materials.get, quality });
    this.washrooms = new Washrooms({ scene: this.root, getMaterial: materials.get, quality, sightlines: this.sightlines });
  }

  #piece(name, zones) {
    if (!this.pieces.has(name)) this.pieces.set(name, { batch: new GeometryBatch(), zones: new Set() });
    const piece = this.pieces.get(name);
    for (const zone of zones) if (zone) piece.zones.add(zone.id);
    return piece.batch;
  }

  /** Where to draw something that stands or hangs in a room. Fixed shapes may be added until `finish` is called. */
  batchAt(x, z) {
    const zone = zoneAt({ x, z });
    if (!zone) return this.#piece(`between ${squareOf(x, z)}`, BESIDE.map(([dx, dz]) => zoneAt({ x: x + dx, z: z + dz })));
    // Rooms of the same kind are nearly always seen together.
    return this.#piece(zone.lights === 'corridor' ? `corridor ${squareOf(x, z)}` : `room ${zone.unit ?? zone.lights}`, [zone]);
  }

  /** Where to draw walls, floors and door frames. They can be seen from both sides. */
  #wallsAt(x, z) {
    return this.#piece(`walls ${squareOf(x, z)}`, BESIDE.map(([dx, dz]) => zoneAt({ x: x + dx, z: z + dz })));
  }

  finish() {
    for (const [name, { batch, zones }] of this.pieces) {
      for (const mesh of batch.build(this.materials.get, { name })) {
        this.#place(mesh);
        this.fixed.push({ mesh, zones });
      }
    }
    this.pieces.clear();
    const surroundings = new GeometryBatch();
    buildSurroundings(surroundings, this.materials.sheet);
    for (const mesh of surroundings.build(this.materials.get, { castShadow: false, receiveShadow: false, name: 'outside' })) {
      this.#place(mesh);
      if (mesh.name === 'outside:print') this.city = mesh;
    }
    this.panels.build(this.materials.get, this.root);
  }

  #place(mesh) {
    const [, group] = mesh.name.split(':');
    if (WITHOUT_SHADOW.has(group)) mesh.castShadow = false;
    if (group === 'shade' || group === 'light') { mesh.receiveShadow = false; mesh.renderOrder = 1; }
    if (group === 'glass') mesh.renderOrder = 3;
    mesh.geometry.computeBoundingSphere();
    this.root.add(mesh);
  }

  /**
   * @param {object} view
   *   camera     what draws the picture
   *   focus      what it looks at, usually the player
   *   people     everybody who may open a door
   *   occupants  seat id → person id
   */
  update(dt, { camera, focus, people, occupants }) {
    this.sightlines.update(camera, focus);
    // From behind a window the picture of the city would stand in the way.
    this.city.visible = !this.sightlines.isOutside;
    this.otherOffices.update(camera, focus);
    this.doors.update(dt, people, camera);
    this.washrooms.update(dt, people);
    camera.updateMatrixWorld();
    picture.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.chairs.update(dt, occupants, (seat, zone) => this.isInView(seat, zone, camera) && isInPicture(seat));
    const isAbove = camera.position.y > CEILING_HEIGHT - 0.1;
    for (const { mesh, zones } of this.fixed) {
      const { center, radius } = mesh.geometry.boundingSphere;
      mesh.visible = center.distanceTo(camera.position) - radius < this.quality.drawDistance
        && this.sightlines.canSeeAny(zones)
        && !(isAbove && mesh.name.endsWith(':overhead'));
    }
  }

  /** Could something at this place be seen, or is it too far away or behind a wall? */
  isInView({ x, z }, zone, camera) {
    return Math.hypot(x - camera.position.x, z - camera.position.z) < this.quality.drawDistance
      && this.sightlines.canSee(zone) && this.otherOffices.isShown(zone?.unit);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((child) => child.geometry?.dispose());
  }
}

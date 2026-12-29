import * as THREE from 'three';
import { GeometryBatch } from './GeometryBatch.js';
import { PicturePanels } from './PicturePanels.js';
import { buildStructure, buildSurroundings } from './structure.js';
import { buildFurniture, softShadow } from './furniture.js';
import { buildDecor } from './decor.js';
import { Doors } from './Doors.js';
import { Chairs } from './Chairs.js';
import { FLOORPLAN } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';

/** The office is cut into square pieces so that far-away ones do not have to be drawn. */
const PIECE_METRES = 13;

/** Builds the whole office and keeps its moving parts going. */
export class OfficeEnvironment {
  constructor({ scene, materials, quality }) {
    this.materials = materials;
    this.quality = quality;
    this.root = new THREE.Group();
    this.root.name = 'office';
    scene.add(this.root);

    this.pieces = new Map();
    const batchAt = (x, z) => this.#pieceAt(x, z);
    const { sheet } = materials;

    buildStructure(batchAt);
    buildFurniture(batchAt, sheet);
    buildDecor(batchAt, sheet);
    for (const seat of FLOORPLAN.seats) softShadow(batchAt(seat.x, seat.z), seat.x, seat.z, 0.35, 0.35);

    this.panels = new PicturePanels(sheet);
    this.doors = new Doors({ scene: this.root, getMaterial: materials.get, batchAt });
    this.chairs = new Chairs({ scene: this.root, getMaterial: materials.get });
    this.meshes = [];
  }

  #pieceAt(x, z) {
    const key = `${Math.floor(x / PIECE_METRES)},${Math.floor(z / PIECE_METRES)}`;
    if (!this.pieces.has(key)) this.pieces.set(key, new GeometryBatch());
    return this.pieces.get(key);
  }

  /** Extra fixed shapes may be added until this is called. */
  finish() {
    for (const [key, batch] of this.pieces) {
      for (const mesh of batch.build(this.materials.get, { name: key })) this.#place(mesh);
    }
    const surroundings = new GeometryBatch();
    buildSurroundings(surroundings, this.materials.sheet);
    for (const mesh of surroundings.build(this.materials.get, { castShadow: false, receiveShadow: false, name: 'outside' })) this.#place(mesh, true);
    this.panels.build(this.materials.get, this.root);
    this.pieces.clear();
  }

  #place(mesh, always = false) {
    const [, group] = mesh.name.split(':');
    // Ceilings must not block the light that stands for all the lamps.
    if (['ceiling', 'overhead', 'shade', 'light', 'glass', 'floor'].includes(group)) mesh.castShadow = false;
    if (['shade', 'light'].includes(group)) { mesh.receiveShadow = false; mesh.renderOrder = 1; }
    if (group === 'glass') mesh.renderOrder = 3;
    mesh.geometry.computeBoundingSphere();
    this.root.add(mesh);
    if (!always) this.meshes.push(mesh);
  }

  batchAt(x, z) { return this.#pieceAt(x, z); }

  update(dt, { camera, people, occupants }) {
    this.doors.update(dt, people);
    this.chairs.update(dt, occupants);
    const isAbove = camera.position.y > CEILING_HEIGHT - 0.1;
    for (const mesh of this.meshes) {
      const { center, radius } = mesh.geometry.boundingSphere;
      mesh.visible = center.distanceTo(camera.position) - radius < this.quality.drawDistance
        && !(isAbove && mesh.name.endsWith(':overhead'));
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((child) => child.geometry?.dispose());
  }
}

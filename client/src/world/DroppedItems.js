import * as THREE from 'three';
import { zoneAt } from '../../../shared/floorplan.js';

const box = new THREE.Box3();
const size = new THREE.Vector3();

/** Draws everything that has been put down: on the floor, or on a table in the café. */
export class DroppedItems {
  constructor({ scene, heldItems, office }) {
    this.root = new THREE.Group();
    this.root.name = 'dropped items';
    scene.add(this.root);
    this.heldItems = heldItems;
    this.office = office;
    /** drop id → { group, drop, zone } */
    this.things = new Map();
  }

  /** @param {Map<string, {id:string, item:string, x:number, y:number, z:number}>} drops */
  update(drops, camera) {
    for (const [id, { group }] of this.things) {
      if (drops.has(id)) continue;
      group.removeFromParent();
      this.things.delete(id);
    }
    for (const drop of drops.values()) if (!this.things.has(drop.id)) this.things.set(drop.id, this.#create(drop));
    for (const { group, drop, zone } of this.things.values()) group.visible = this.office.isInView(drop, zone, camera);
  }

  #create(drop) {
    const { meshes } = this.heldItems.create(drop.item);
    const group = new THREE.Group();
    group.add(...meshes);
    // Models are drawn around the hand that holds them. Here they stand on their lowest point.
    box.setFromObject(group).getSize(size);
    const isPaper = size.z < 0.03 && size.y < 0.5;
    if (isPaper) {
      for (const mesh of meshes) mesh.rotateX(-Math.PI / 2);
      box.setFromObject(group);
    }
    group.position.set(drop.x, drop.y - box.min.y + 0.004, drop.z);
    group.rotation.y = Number(drop.id) * 1.9;
    this.root.add(group);
    return { group, drop, zone: zoneAt(drop) };
  }

  dispose() {
    this.root.removeFromParent();
  }
}

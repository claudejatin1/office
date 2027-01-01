import { GeometryBatch } from './GeometryBatch.js';

/**
 * Many small shapes that are drawn in one go, although each of them can be switched on and off.
 * All shapes stay in memory; only the list of triangles to draw is written again.
 */
export class SwitchableParts {
  /**
   * @param {(group: string) => THREE.Material} getMaterial
   * @param {string} name
   * @param {Map<string|number, (batch: GeometryBatch) => void>} parts  how to draw each part
   */
  constructor(getMaterial, name, parts) {
    const batch = new GeometryBatch();
    const sizeOf = (group) => batch.groups.get(group)?.index.length ?? 0;
    /** part → [group, first index, last index][] */
    this.ranges = new Map();
    for (const [id, draw] of parts) {
      const before = new Map([...batch.groups.keys()].map((group) => [group, sizeOf(group)]));
      draw(batch);
      this.ranges.set(id, [...batch.groups.keys()].map((group) => [group, before.get(group) ?? 0, sizeOf(group)]).filter(([, from, to]) => to > from));
    }
    this.meshes = batch.build(getMaterial, { name });
    this.entries = new Map([...batch.groups.keys()].map((group, i) => [group, { mesh: this.meshes[i], all: this.meshes[i].geometry.index.array.slice() }]));
    this.shown = null;
  }

  /** @param {Iterable<string|number>} ids  the parts to draw from now on */
  show(ids) {
    const wanted = [...ids];
    const key = wanted.join();
    if (key === this.shown) return;
    this.shown = key;
    const counts = new Map();
    for (const id of wanted) {
      for (const [group, from, to] of this.ranges.get(id) ?? []) {
        const { mesh, all } = this.entries.get(group);
        const count = counts.get(group) ?? 0;
        mesh.geometry.index.array.set(all.subarray(from, to), count);
        counts.set(group, count + to - from);
      }
    }
    for (const [group, { mesh }] of this.entries) {
      const count = counts.get(group) ?? 0;
      mesh.visible = count > 0;
      mesh.geometry.setDrawRange(0, count);
      mesh.geometry.index.needsUpdate = true;
    }
  }
}

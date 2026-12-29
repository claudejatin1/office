import { FINISH, GeometryBatch } from './GeometryBatch.js';

/**
 * Pictures that can change while the game runs: computer screens, the TV, the whiteboard…
 * All of them share one mesh. Showing another picture only moves the texture coordinates.
 */
export class PicturePanels {
  constructor(sheet) {
    this.sheet = sheet;
    this.batch = new GeometryBatch();
    this.panels = new Map();
    this.mesh = null;
  }

  /** @param {object} options  { finish, tilt } */
  add(id, print, x, y, z, width, height, heading, { finish = 'softGlow', tilt = 0 } = {}) {
    const index = this.panels.size;
    this.panels.set(id, { index, print, normal: print, finish });
    this.batch.inside(x, y, z, heading, () => {
      this.batch.panel(0, 0, 0, width, height, { group: 'print', uv: this.sheet.uv(print), finish });
    }, { x: tilt });
  }

  build(getMaterial, scene) {
    if (this.panels.size === 0) return;
    [this.mesh] = this.batch.build(getMaterial, { castShadow: false, name: 'panels' });
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  show(id, print = this.panels.get(id)?.normal, options = {}) {
    const panel = this.panels.get(id);
    const key = print + JSON.stringify(options);
    if (!panel || panel.key === key) return;
    panel.key = key;
    const { u1, v1, u2, v2 } = this.sheet.uv(print, options);
    const { uv } = this.mesh.geometry.attributes;
    [[u1, v1], [u2, v1], [u2, v2], [u1, v2]].forEach(([u, v], corner) => uv.setXY(panel.index * 4 + corner, u, v));
    uv.needsUpdate = true;
  }

  /** Darker or brighter, for example when a screen is asleep. */
  setBrightness(id, value) {
    const panel = this.panels.get(id);
    if (!panel || panel.brightness === value) return;
    panel.brightness = value;
    const { color, surface } = this.mesh.geometry.attributes;
    const [roughness, metal, glow] = FINISH[panel.finish];
    for (let corner = 0; corner < 4; corner++) {
      color.setXYZ(panel.index * 4 + corner, value, value, value);
      surface.setXYZ(panel.index * 4 + corner, roughness, metal, glow * value);
    }
    color.needsUpdate = true;
    surface.needsUpdate = true;
  }
}

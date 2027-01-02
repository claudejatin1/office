import { GeometryBatch } from '../world/GeometryBatch.js';
import { mug } from '../world/furniture.js';

/**
 * Models of everything people can carry.
 *   hold  'hand'  in the right hand
 *         'both'  in front of the body with both hands
 *         'head'  on top of it
 *   swing  how far it is swept from side to side, in radians
 * Drawn around the point where it is held.
 */
const MODELS = {
  tea: { draw: (b) => cup(b, '#ffffff', '#b06a2c') },
  coffee: { draw: (b) => cup(b, '#f5b81c', '#4a2a18') },
  coldCoffee: { draw: (b) => cup(b, '#9bdcff', '#6b4630', '#ffffff') },
  weirdCoffee: { draw: (b) => cup(b, '#7a4fb5', '#5fd35f') },
  karelaJuice: { draw: (b) => { b.cylinder(0, -0.05, 0, 0.032, 0.13, { colour: '#6fae3d', finish: 'gloss', sides: 12 }); b.bar([0.01, 0.04, 0], [0.03, 0.15, 0], 0.005, { colour: '#ffffff' }); } },
  samosa: { draw: (b) => samosa(b, '#d99a45') },
  rubberSamosa: { draw: (b) => samosa(b, '#f2a0a8') },
  saltJar: { draw: (b) => jar(b, '#f8f8f8', '#2f6fd6') },
  sugarJar: { draw: (b) => jar(b, '#fff3e0', '#e5533d') },
  tape: { draw: (b) => { b.pipe(circle(0.035), 0.013, { colour: '#e8c98a', finish: 'gloss', closed: true }); } },
  marker: { draw: (b) => { b.bar([0, -0.05, 0], [0, 0.07, 0], 0.011, { colour: '#e5533d', finish: 'satin' }); b.bar([0, 0.07, 0], [0, 0.092, 0], 0.006, { colour: '#23262d' }); } },
  stickyNotes: { draw: (b) => { b.box(0, -0.02, 0, 0.08, 0.03, 0.08, { colour: '#ffe066' }); b.box(0, 0.011, 0, 0.078, 0.006, 0.078, { colour: '#ff9ecd' }); } },
  whoopeeCushion: { draw: (b) => { b.turned(0, -0.02, 0, [[0, 0], [0.07, 0.012], [0.075, 0.025], [0.05, 0.045], [0, 0.05]], { colour: '#ff5a7a', finish: 'gloss' }); b.box(0.09, -0.01, 0, 0.05, 0.02, 0.035, { colour: '#e04464', finish: 'gloss' }); } },
  rubberDuck: { draw: (b) => { b.sphere(0, 0, 0, 0.05, { colour: '#ffd21f', finish: 'gloss', stretch: 0.8 }); b.sphere(0, 0.06, 0.02, 0.033, { colour: '#ffd21f', finish: 'gloss' }); b.box(0, 0.05, 0.055, 0.03, 0.012, 0.025, { colour: '#f08a24', finish: 'gloss' }); for (const x of [-0.015, 0.015]) b.sphere(x, 0.07, 0.046, 0.006, { colour: '#23262d', sides: 6 }); } },
  comicBook: { print: 'comic' },
  document: { print: 'report' },
  fakeNotice: { print: 'paper' },
  spoonTrophy: { draw: (b) => { b.box(0, -0.07, 0, 0.08, 0.03, 0.08, { colour: '#23262d', finish: 'gloss' }); b.bar([0, -0.04, 0], [0, 0.07, 0], 0.008, { colour: '#ffd45e', finish: 'metal' }); b.sphere(0, 0.1, 0, 0.032, { colour: '#ffd45e', finish: 'metal', stretch: 1.3 }); } },
  cricketToy: { draw: (b) => { b.sphere(0, 0, 0, 0.03, { colour: '#62b862', finish: 'gloss', stretch: 0.7 }); for (const x of [-1, 1]) { b.bar([x * 0.02, 0, -0.01], [x * 0.05, 0.03, -0.03], 0.004, { colour: '#3f8f45' }); b.bar([x * 0.05, 0.03, -0.03], [x * 0.055, -0.02, -0.05], 0.004, { colour: '#3f8f45' }); b.sphere(x * 0.013, 0.02, 0.022, 0.007, { colour: '#ffffff', sides: 6 }); } } },
  stapler: { draw: (b) => { b.box(0, -0.02, 0, 0.032, 0.016, 0.13, { colour: '#23262d', finish: 'satin' }); b.box(0, 0.004, -0.005, 0.034, 0.03, 0.12, { colour: '#e5533d', finish: 'gloss' }); } },
  bossPen: { draw: (b) => { b.bar([0, -0.05, 0], [0, 0.07, 0], 0.008, { colour: '#ffd45e', finish: 'metal' }); b.bar([0, -0.075, 0], [0, -0.05, 0], 0.004, { colour: '#23262d' }); } },
  mobile: { draw: (b) => { b.box(0, -0.06, 0, 0.055, 0.12, 0.011, { colour: '#23262d', finish: 'gloss' }); } },
  receiver: { draw: (b) => { b.pipe([[0, -0.08, 0.02], [0, -0.05, -0.005], [0, 0.05, -0.005], [0, 0.08, 0.02]], 0.017, { colour: '#23262d', finish: 'satin' }); } },
  teaTray: { hold: 'both', draw: (b) => tray(b) },
  emptyTray: { hold: 'both', draw: (b) => tray(b, false) },
  breakfastTray: { hold: 'both', draw: (b) => { tray(b, false); b.turned(0, 0.012, 0, [[0.05, 0], [0.09, 0.02], [0, 0.015]], { colour: '#ffffff', finish: 'gloss' }); b.inside(0, 0.055, 0, 0, () => samosa(b, '#d99a45')); } },
  cups: { hold: 'both', draw: (b) => { for (let i = 0; i < 6; i++) mug(b, 0, -0.02 + i * 0.062, 0, ['#ffffff', '#f5b81c', '#58b4e8'][i % 3]); } },
  standee: { hold: 'both', print: 'standee', size: [0.75, 1.5], lift: 0.05 },
  parcel: { hold: 'both', draw: (b) => { b.box(0, -0.05, 0.05, 0.36, 0.26, 0.28, { colour: '#c79a63', bevel: 0.01 }); b.box(0, -0.052, 0.05, 0.06, 0.265, 0.285, { colour: '#e6c894', finish: 'satin', bevel: 0.01 }); b.panel(0.1, 0.12, 0.192, 0.11, 0.08, { colour: '#ffffff' }); } },
  // The handle points forwards out of the fist, so that it points up when the forearm is level.
  toyHammer: {
    draw: (b) => {
      b.bar([0, 0, -0.1], [0, 0, 0.34], 0.015, { colour: '#f5b81c', finish: 'gloss' });
      b.sphere(0, 0, -0.1, 0.022, { colour: '#e5533d', finish: 'gloss' });
      // Bellows in the middle: that is where the squeak comes from.
      const folds = Array.from({ length: 9 }, (_, i) => [i % 2 ? 0.062 : 0.08, 0.05 + i * 0.0225]);
      b.turned(0, -0.14, 0.36, folds, { colour: '#e5533d', finish: 'satin', sides: 20, smooth: false });
      for (const y of [-0.155, 0.085]) {
        b.cylinder(0, y, 0.36, 0.09, 0.07, { colour: '#ffd23f', finish: 'gloss', sides: 22 });
        b.cylinder(0, y + 0.02, 0.36, 0.094, 0.03, { colour: '#ffd23f', finish: 'gloss', sides: 22 });
      }
    },
  },
  hardHat: { hold: 'head', draw: (b) => hardHat(b) },
  /** The same one, lying on the floor. */
  helmet: { draw: (b) => b.inside(0, -0.3, 0, 0, () => hardHat(b)) },
  mop: {
    hold: 'both', swing: 0.45,
    draw: (b) => {
      b.bar([0.02, 0.36, -0.12], [0.02, -0.76, 0.42], 0.014, { colour: '#d9a441', finish: 'satin' });
      b.box(0.02, -0.82, 0.44, 0.34, 0.05, 0.12, { colour: '#2f6fd6', finish: 'satin' });
      b.box(0.02, -0.85, 0.44, 0.4, 0.045, 0.19, { colour: '#eef0ef', finish: 'fabric', bevel: 0.02 });
    },
  },
};

const circle = (radius) => Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * radius, Math.sin((i / 16) * Math.PI * 2) * radius, 0]);

function cup(b, colour, drink, straw = null) {
  mug(b, 0, -0.045, 0, colour);
  b.cylinder(0, 0.028, 0, 0.032, 0.006, { colour: drink, finish: 'gloss', sides: 14 });
  if (straw) b.bar([0, 0.02, 0], [0.02, 0.11, 0], 0.005, { colour: straw });
}

/** A hard hat on a head: drawn around the point where the head begins. */
function hardHat(b) {
  b.turned(0, 0.262, -0.006, [[0.2, 0], [0.226, 0.004], [0.226, 0.014], [0.196, 0.022], [0.19, 0.07], [0.158, 0.122], [0.095, 0.155], [0, 0.166]], { colour: '#ffc914', finish: 'gloss', sides: 26 });
  b.inside(0, 0.268, 0.175, 0, () => b.box(0, 0, 0, 0.27, 0.012, 0.13, { colour: '#ffc914', finish: 'gloss', bevel: 0.02 }), { x: 0.14 });
  for (const x of [-0.07, 0, 0.07]) b.pipe(Array.from({ length: 9 }, (_, i) => { const turn = ((i / 8) * 2 - 1) * 1.12; return [x, 0.284 + Math.cos(turn) * (0.152 - x * x * 3.4), Math.sin(turn) * 0.182 - 0.006]; }), 0.011, { colour: '#ffb300', finish: 'gloss' });
}

function samosa(b, colour) {
  b.turned(0, -0.03, 0, [[0.05, 0], [0.046, 0.02], [0.004, 0.08]], { colour, sides: 3, smooth: false });
}

function jar(b, inside, lid) {
  b.turned(0, -0.05, 0, [[0.036, 0], [0.04, 0.01], [0.04, 0.08], [0.03, 0.09]], { colour: inside, finish: 'gloss' });
  b.cylinder(0, 0.038, 0, 0.034, 0.02, { colour: lid, finish: 'satin', sides: 14 });
}

function tray(b, withCups = true) {
  b.box(0, -0.012, 0, 0.44, 0.012, 0.3, { colour: '#c3c8ce', finish: 'metal', bevel: 0.005 });
  for (const z of [-0.148, 0.148]) b.box(0, 0, z, 0.44, 0.022, 0.01, { colour: '#aeb4bb', finish: 'metal' });
  for (const x of [-0.218, 0.218]) b.box(x, 0, 0, 0.01, 0.022, 0.3, { colour: '#aeb4bb', finish: 'metal' });
  if (withCups) for (const [x, z, colour] of [[-0.13, 0.05, '#ffffff'], [0, 0.07, '#e5533d'], [0.13, 0.04, '#ffffff'], [-0.06, -0.07, '#f5b81c'], [0.07, -0.07, '#ffffff']]) { mug(b, x, 0.001, z, colour); b.cylinder(x, 0.07, z, 0.032, 0.006, { colour: '#b06a2c', finish: 'gloss', sides: 12 }); }
}

/** Builds each model once and hands out copies. */
export class HeldItems {
  constructor(materials) {
    this.materials = materials;
    this.meshes = new Map();
  }

  /** @returns {{ meshes: THREE.Mesh[], hold: string, lift: number, swing: number }} */
  create(name) {
    const model = MODELS[name] ?? MODELS.document;
    if (!this.meshes.has(name)) {
      const batch = new GeometryBatch();
      if (model.print) {
        const [width, height] = model.size ?? [0.17, 0.23];
        const uv = this.materials.sheet.uv(model.print);
        batch.panel(0, 0, 0.002, width, height, { group: 'print', uv });
        batch.inside(0, 0, -0.002, Math.PI, () => batch.panel(0, 0, 0, width, height, model.size ? { group: 'print', uv: this.materials.sheet.uv(model.print, { mirrored: true }) } : { colour: '#f7f6f1' }));
      } else {
        model.draw(batch);
      }
      this.meshes.set(name, batch.build(this.materials.get, { name }));
    }
    const meshes = this.meshes.get(name).map((mesh) => { const copy = mesh.clone(); copy.matrixAutoUpdate = true; return copy; });
    return { meshes, hold: model.hold ?? 'hand', lift: model.lift ?? 0, swing: model.swing ?? 0 };
  }
}

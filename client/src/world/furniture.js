import { FLOORPLAN } from '../../../shared/floorplan.js';
import { findCompany } from '../../../shared/floor/companies.js';
import { createDice } from './canvas.js';
import { MASCOTS } from './mascots.js';

const WHITE = '#f6f5f0';
const DARK = '#23262d';
const STEEL = '#c3c8ce';
const SCREENS = ['screenSheet', 'screenMail', 'screenCode', 'screenSlides', 'screenLogin'];
const COLOURS = {
  yellow: '#f5b81c', blue: '#58b4e8', grey: '#8f98a3', greyBlue: '#7f97ad', orange: '#f08a24', teal: '#1f9e93', white: '#f7f6f1', black: '#23262d',
};

/** Desks whose screens change during the game are finished in props/. */
const LIVE_SCREENS = new Set(FLOORPLAN.objects.filter((object) => object.type === 'deskComputer').map((object) => object.desk));

/** Builds all fixed furniture, except what stands in the offices of other companies (see OtherOffices.js). */
export function buildFurniture(batchAt, { sheet, signs }) {
  FLOORPLAN.furniture.forEach((item, index) => {
    if (!item.unit) buildPiece(batchAt(item.x, item.z), item, { sheet, signs, dice: createDice(index * 131 + 7) });
  });
}

/**
 * Builds one piece of furniture from the floor plan.
 *
 * Every builder draws around the middle of the piece, on the floor, with the front towards +z.
 * For desks, +z is the direction in which the person at the desk looks.
 */
export function buildPiece(batch, item, tools) {
  const isTurned = Math.abs(Math.sin(item.heading)) > 0.5;
  const size = { w: isTurned ? item.d : item.w, d: isTurned ? item.w : item.d, h: item.h };
  batch.inside(item.x, 0, item.z, item.heading, () => BUILDERS[item.type](batch, { ...size, item, ...tools }));
  if (!NO_SHADOW.has(item.type)) softShadow(batch, item.x, item.z, item.w, item.d);
}

const NO_SHADOW = new Set(['cubicleWall', 'cubicleFront', 'handDryer', 'wallNiche', 'urinal', 'slatPanel', 'stairs', 'extinguisher']);

/** Dark patch on the floor under something. */
export function softShadow(batch, x, z, width, depth) {
  batch.panel(x, 0.014, z, width + 0.42, depth + 0.42, { facing: 'up', group: 'shade', uv: { u1: 0, v1: 0, u2: 0.5, v2: 1 } });
}

// ---------------------------------------------------------------------------
// Parts used by several pieces
// ---------------------------------------------------------------------------

export function monitor(batch, x, y, z, { screen = null, sheet, width = 0.56, heading = Math.PI }) {
  const height = width * 0.6;
  batch.inside(x, y, z, heading, () => {
    batch.cylinder(0, 0, -0.02, 0.1, 0.012, { colour: DARK, finish: 'satin', sides: 14 });
    batch.box(0, 0.01, -0.035, 0.045, 0.16, 0.025, { colour: DARK, finish: 'satin' });
    batch.box(0, 0.11, -0.012, width, height, 0.028, { colour: DARK, finish: 'satin', bevel: 0.008 });
    if (screen) batch.panel(0, 0.11 + height / 2, 0.0035, width - 0.03, height - 0.03, { group: 'print', uv: sheet.uv(screen), finish: 'softGlow' });
  });
}

function keyboardAndMouse(batch, y, z, sheet) {
  batch.box(-0.04, y, z, 0.4, 0.018, 0.14, { colour: '#2b2e36', finish: 'satin' });
  batch.panel(-0.04, y + 0.0195, z, 0.39, 0.13, { facing: 'up', group: 'print', uv: sheet.uv('keyboard', { upsideDown: true }) });
  batch.sphere(0.26, y + 0.012, z, 0.032, { colour: '#3a3e48', finish: 'satin', stretch: 0.5, sides: 10 });
}

export function mug(batch, x, y, z, colour, scale = 1) {
  const r = 0.038 * scale;
  batch.turned(x, y, z, [[r * 0.82, 0], [r, 0.012 * scale], [r, 0.088 * scale], [r * 0.86, 0.088 * scale], [r * 0.84, 0.07 * scale], [0, 0.068 * scale]], { colour, finish: 'gloss', sides: 14, smooth: false });
  batch.pipe(Array.from({ length: 7 }, (_, i) => { const a = -1.3 + (i / 6) * 2.6; return [x + r + Math.cos(a) * 0.022 * scale, y + 0.047 * scale + Math.sin(a) * 0.026 * scale, z]; }), 0.0065 * scale, { colour, finish: 'gloss', sides: 6 });
}

function papers(batch, x, y, z, turn, sheet, count = 3) {
  batch.inside(x, y, z, turn, () => {
    batch.box(0, 0, 0, 0.2, 0.004 * count, 0.27, { colour: '#eceae2', bevel: 0.001 });
    batch.panel(0, 0.0045 * count + 0.001, 0, 0.2, 0.27, { facing: 'up', group: 'print', uv: sheet.uv(count > 4 ? 'report' : 'paper', { upsideDown: true }) });
  });
}

function penPot(batch, x, y, z, dice) {
  batch.cylinder(x, y, z, 0.034, 0.09, { colour: dice.pick(['#23262d', '#f5b81c', '#1f9e93', '#e5533d']), finish: 'satin', sides: 12 });
  for (let i = 0; i < 4; i++) {
    const angle = dice.range(0, 6.28);
    batch.bar([x, y + 0.05, z], [x + Math.cos(angle) * 0.034, y + 0.15 + dice.range(0, 0.03), z + Math.sin(angle) * 0.034], 0.005, { colour: dice.pick(['#e5533d', '#2f6fd6', '#23262d', '#3ddc84']), sides: 5 });
  }
}

export function leafyPlant(batch, x, y, z, height, dice, pot = '#f6f5f0') {
  const radius = Math.min(0.2, height * 0.17);
  batch.turned(x, y, z, [[radius * 0.72, 0], [radius, height * 0.3], [radius * 1.06, height * 0.3], [radius * 1.06, height * 0.34], [radius * 0.9, height * 0.34], [0, height * 0.31]], { colour: pot, finish: 'satin', sides: 16, smooth: false });
  const leaves = Math.round(10 + height * 9);
  for (let i = 0; i < leaves; i++) {
    const angle = i * 2.4 + dice.range(-0.3, 0.3);
    const lift = dice.range(0.35, 1);
    const reach = radius * 2.3 * (1.15 - lift * 0.55);
    leaf(batch, x, y + height * 0.32, z, angle, height * 0.66 * lift, reach, dice.pick(['#3f8f45', '#4fa653', '#2f7a3a', '#62b862']));
  }
}

/** One curved leaf made of four pieces, visible from both sides. */
function leaf(batch, x, y, z, angle, height, reach, colour) {
  const steps = 4;
  const width = Math.max(0.028, reach * 0.24);
  const shape = { positions: [], normals: [], shades: [], indices: [] };
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const out = reach * t ** 1.4;
    const up = height * Math.sin(t * 1.9) / Math.sin(1.9) * (1 - 0.12 * t * t);
    const half = width * Math.sin(Math.min(1, t * 0.9 + 0.12) * Math.PI) * 0.9 + 0.003;
    for (const side of [-1, 1]) {
      shape.positions.push(x + c * out - s * half * side, y + up, z + s * out + c * half * side);
      shape.normals.push(c * 0.35 - s * side * 0.3, 0.85, s * 0.35 + c * side * 0.3);
      shape.shades.push(0.7 + t * 0.4);
    }
    if (i > 0) { const a = (i - 1) * 2; shape.indices.push(a, a + 1, a + 3, a, a + 3, a + 2, a, a + 3, a + 1, a, a + 2, a + 3); }
  }
  batch.add(shape, { colour, finish: 'satin' });
}

/** Seat with rounded cushions, used by booths and lounge chairs. */
function cushion(batch, x, y, z, w, h, d, colour) {
  batch.box(x, y, z, w, h, d, { colour, finish: 'fabric', bevel: Math.min(0.05, h * 0.4) });
}

function cabinetDoors(batch, w, from, to, z, count, { colour = WHITE, handle = STEEL } = {}) {
  const width = w / count;
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + (i + 0.5) * width;
    batch.box(x, from + 0.01, z, width - 0.014, to - from - 0.02, 0.02, { colour, finish: 'satin', bevel: 0.006 });
    batch.box(x + (width / 2 - 0.05) * (i % 2 ? -1 : 1), (from + to) / 2 - 0.06, z + 0.018, 0.014, 0.12, 0.016, { colour: handle, finish: 'metal', bevel: 0.004 });
  }
}

// ---------------------------------------------------------------------------
// One builder for every type in floorplan.js
// ---------------------------------------------------------------------------
const BUILDERS = {
  // ---- Office ------------------------------------------------------------------------------
  desk(batch, { w, d, h, item, sheet, dice }) {
    batch.box(0, h - 0.032, 0, w - 0.01, 0.032, d, { colour: WHITE, finish: 'satin', bevel: 0.008 });
    for (const x of [-1, 1]) {
      batch.box(x * (w / 2 - 0.05), 0, 0, 0.045, h - 0.03, 0.045, { colour: '#e4e4df', finish: 'satin' });
      batch.box(x * (w / 2 - 0.05), 0, 0, 0.045, 0.035, d * 0.86, { colour: '#e4e4df', finish: 'satin' });
    }
    batch.box(0, 0.4, d / 2 - 0.05, w - 0.14, 0.3, 0.018, { colour: '#ecebe5' });
    // White drawer unit with a seat pad, as in the photos.
    if (w > 1.2) {
      batch.box(w / 2 - 0.32, 0.03, 0.02, 0.38, 0.5, d * 0.7, { colour: WHITE, finish: 'satin' });
      for (const y of [0.05, 0.21, 0.37]) batch.box(w / 2 - 0.32, y, -d * 0.35 + 0.01, 0.35, 0.145, 0.02, { colour: '#ffffff', finish: 'satin' });
      batch.box(w / 2 - 0.32, 0.53, 0.02, 0.38, 0.04, d * 0.7, { colour: COLOURS.yellow, finish: 'fabric', bevel: 0.015 });
    }
    if (item.divider) {
      batch.box(0, h - 0.02, d / 2 - 0.012, w - 0.03, 0.4, 0.03, { colour: COLOURS[item.divider], finish: 'fabric', bevel: 0.01 });
      batch.box(0, h + 0.375, d / 2 - 0.012, w - 0.03, 0.014, 0.036, { colour: '#e8e8e4', finish: 'satin', bevel: 0.004 });
      if (dice.next() > 0.35) batch.panel(dice.range(-0.3, 0.3) * w, h + 0.2, d / 2 - 0.029, 0.09, 0.09, { group: 'print', uv: sheet.uv(dice.pick(['stickyYellow', 'stickyPink', 'stickyBlue']), { mirrored: false }), facing: 'front' });
    }
    const live = LIVE_SCREENS.has(item.id);
    const shift = dice.range(-0.08, 0.05);
    monitor(batch, live ? 0 : shift, h, d * 0.2, { sheet, screen: live ? null : dice.pick(['screenSheet', 'screenMail', 'screenCode', 'screenSlides', 'screenLogin']) });
    keyboardAndMouse(batch, h, -d * 0.2, sheet);
    if (dice.next() > 0.25) mug(batch, -w / 2 + 0.16, h, dice.range(-0.12, 0.06), dice.pick(['#e5533d', '#f5b81c', '#2f6fd6', '#ffffff', '#1f9e93']));
    if (dice.next() > 0.3) penPot(batch, w / 2 - 0.12, h, d * 0.24, dice);
    papers(batch, w / 2 - 0.26, h, -d * 0.02, dice.range(-0.4, 0.4), sheet, dice.int(2, 7));
    if (dice.next() > 0.55) leafyPlant(batch, -w / 2 + 0.15, h, d * 0.24, 0.26, dice, dice.pick(['#e5533d', '#ffffff', '#f5b81c']));
    else if (dice.next() > 0.4) batch.inside(-w / 2 + 0.17, h, d * 0.24, Math.PI + 0.3, () => { batch.box(0, 0, 0, 0.12, 0.13, 0.015, { colour: '#8a5a30' }); batch.panel(0, 0.065, 0.0085, 0.1, 0.11, { group: 'print', uv: sheet.uv(dice.pick(['art1', 'art2', 'art3', 'art4'])) }); });
  },

  // ---- Offices of the other companies ---------------------------------------------------------
  /** A simpler desk, because there are almost three hundred of them. */
  workstation(batch, { w, d, h, item, sheet, dice }) {
    const { colours } = findCompany(item.unit);
    const plain = { finish: 'satin', bevel: 0 };
    batch.box(0, h - 0.032, 0, w - 0.01, 0.032, d, { colour: WHITE, finish: 'satin', bevel: 0.008 });
    for (const x of [-1, 1]) batch.box(x * (w / 2 - 0.025), 0, 0, 0.03, h - 0.03, d * 0.9, { ...plain, colour: '#e4e4df' });
    batch.box(0, h - 0.02, d / 2 - 0.014, w - 0.02, 0.38, 0.03, { colour: colours.wall, finish: 'fabric', bevel: 0.01 });
    // Computer
    const shift = dice.range(-0.1, 0.1);
    batch.box(shift, h, d * 0.2, 0.16, 0.012, 0.14, { ...plain, colour: DARK });
    batch.box(shift, h, d * 0.2 + 0.03, 0.045, 0.18, 0.025, { ...plain, colour: DARK });
    batch.box(shift, h + 0.11, d * 0.2, 0.54, 0.33, 0.028, { colour: DARK, finish: 'satin', bevel: 0.008 });
    batch.inside(shift, h + 0.275, d * 0.2 - 0.0155, Math.PI, () => batch.panel(0, 0, 0, 0.51, 0.3, { group: 'print', uv: sheet.uv(dice.pick(SCREENS)), finish: 'softGlow' }));
    batch.box(-0.04, h, -d * 0.2, 0.4, 0.018, 0.14, { ...plain, colour: '#2b2e36' });
    batch.panel(-0.04, h + 0.0195, -d * 0.2, 0.39, 0.13, { facing: 'up', group: 'print', uv: sheet.uv('keyboard', { upsideDown: true }) });
    batch.box(0.25, h, -d * 0.2, 0.055, 0.025, 0.09, { ...plain, colour: '#3a3e48' });
    // Whatever people leave on their desks
    if (dice.next() > 0.4) batch.cylinder(-w / 2 + 0.15, h, dice.range(-0.14, 0.05), 0.038, 0.09, { colour: dice.pick(['#e5533d', '#f5b81c', '#2f6fd6', '#ffffff', colours.wall]), finish: 'gloss', sides: 8 });
    if (dice.next() > 0.45) batch.panel(w / 2 - 0.2, h + 0.004, -d * 0.02, 0.2, 0.27, { facing: 'up', group: 'print', uv: sheet.uv('paper', { upsideDown: true }) });
    if (dice.next() > 0.72) leafyPlant(batch, w / 2 - 0.13, h, d * 0.24, 0.24, dice, dice.pick(['#e5533d', '#ffffff', '#f5b81c']));
    else if (dice.next() > 0.5) batch.box(w / 2 - 0.16, h, d * 0.26, 0.2, dice.range(0.06, 0.2), 0.14, { colour: dice.pick(['#8f98a3', '#c79a63', '#2f6fd6', colours.carpet]), bevel: 0 });
  },

  managerDesk(batch, { w, d, h, item, sheet, dice }) {
    const wood = { colour: '#8a5a30', finish: 'satin' };
    batch.box(0, h - 0.045, 0, w, 0.045, d, { ...wood, finish: 'gloss', bevel: 0.012 });
    for (const x of [-1, 1]) batch.box(x * (w / 2 - 0.16), 0, 0, 0.28, h - 0.045, d - 0.1, { ...wood, colour: '#7d4d2c' });
    batch.box(0, 0.1, d / 2 - 0.06, w - 0.3, h - 0.16, 0.025, wood);
    batch.box(0, h - 0.2, d / 2 - 0.045, w - 0.4, 0.05, 0.012, { colour: findCompany(item.unit).colours.wall, finish: 'satin' });
    // Laptop
    batch.box(-0.05, h, -0.04, 0.36, 0.016, 0.25, { colour: '#c3c8ce', finish: 'metal', bevel: 0.005 });
    batch.inside(-0.05, h + 0.012, 0.085, 0, () => { batch.box(0, 0, 0, 0.36, 0.24, 0.012, { colour: '#c3c8ce', finish: 'metal', bevel: 0.005 }); batch.inside(0, 0.12, -0.008, Math.PI, () => batch.panel(0, 0, 0, 0.33, 0.2, { group: 'print', uv: sheet.uv(dice.pick(SCREENS)), finish: 'softGlow' })); }, { x: 0.22 });
    papers(batch, w / 2 - 0.3, h, -0.05, 0.25, sheet, 6);
    leafyPlant(batch, -w / 2 + 0.16, h, d * 0.16, 0.3, dice, '#ffffff');
  },

  column(batch, { w, d, h }) {
    batch.box(0, 0, 0, w, h, d, { colour: '#f1efe8', bevel: 0.03 });
    batch.box(0, 0, 0, w + 0.03, 0.1, d + 0.03, { colour: '#3a3d45', finish: 'satin' });
  },

  mascot(batch, { item, signs }) {
    /** Pictures from the sign sheet, on the front or on top of something. */
    const print = (name, x, y, z, size, facing) => batch.panel(x, y, z, size, facing === 'up' ? size : size * 0.3, { group: 'signs', facing, uv: signs.uv(name) });
    MASCOTS[item.model](batch, { print });
  },

  stairs(batch, { w, d, h }) {
    const steps = 14;
    for (let i = 0; i < steps; i++) batch.box(-w / 2 + ((i + 0.5) / steps) * w, 0, 0, w / steps, (h * (i + 1)) / steps, d, { colour: i % 2 ? '#b9bec5' : '#aeb4bb', bevel: 0.01 });
    batch.bar([-w / 2, 1.0, d / 2], [w / 2, h + 1.0, d / 2], 0.025, { colour: '#f5b81c', finish: 'satin' });
  },

  endTable(batch, { w, d, h }) {
    batch.box(0, h - 0.032, 0, w, 0.032, d, { colour: WHITE, finish: 'satin' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), 0.05, h - 0.03, 0.05, { colour: '#e4e4df', finish: 'satin' });
    for (const [x, z, s, colour, ribbon] of [[-0.24, 0.42, 0.2, '#e5533d', '#ffffff'], [0.26, 0.5, 0.15, '#2f6fd6', '#f5b81c'], [0.22, -0.52, 0.18, '#1f9e93', '#ffffff']]) {
      batch.box(x, h, z, s, s * 0.7, s, { colour, finish: 'satin' });
      batch.box(x, h, z, s + 0.006, s * 0.7 + 0.004, 0.03, { colour: ribbon });
      batch.box(x, h, z, 0.03, s * 0.7 + 0.004, s + 0.006, { colour: ribbon });
      batch.sphere(x, h + s * 0.74, z, 0.026, { colour: ribbon, sides: 8 });
    }
  },

  pillar(batch, { w, d, h, sheet }) {
    batch.box(0, 0, 0, w, h, d, { colour: '#f1efe8', bevel: 0.03 });
    batch.box(0, 0, 0, w + 0.03, 0.1, d + 0.03, { colour: '#3a3d45', finish: 'satin' });
    batch.inside(-w / 2, 0, 0, -Math.PI / 2, () => batch.panel(0, 1.45, 0.006, d * 0.88, d * 1.76, { group: 'print', uv: sheet.uv('pillarMural') }));
    batch.inside(0, 0, -d / 2, Math.PI, () => batch.panel(0, 1.5, 0.006, 0.95, 0.95 * 1.38, { group: 'print', uv: sheet.uv('poster5') }));
    batch.inside(0, 0, d / 2, 0, () => batch.panel(0, 1.5, 0.006, 0.9, 0.9 * 1.38, { group: 'print', uv: sheet.uv('poster3') }));
  },

  ledge(batch, { w, d, h, dice }) {
    batch.box(0, 0, 0, w, h - 0.04, d, { colour: '#efede6' });
    batch.box(-0.01, h - 0.04, 0, w + 0.04, 0.04, d + 0.02, { colour: '#c98f56', finish: 'satin' });
    for (let i = 0; i < 4; i++) leafyPlant(batch, 0, h, -d / 2 + 0.5 + i * (d - 1) / 3, dice.range(0.34, 0.5), dice, ['#ffffff', '#f5b81c', '#1f9e93', '#e5533d'][i]);
    for (let i = 0; i < 9; i++) batch.box(0.03, h, -d / 2 + 1.0 + i * 0.045, 0.16, dice.range(0.18, 0.26), 0.036, { colour: dice.pick(['#e5533d', '#2f6fd6', '#f5b81c', '#23262d', '#1f9e93', '#f7f6f1']), bevel: 0.003 });
  },

  printer(batch, { w, d, sheet }) {
    batch.box(0, 0, 0, w, 0.56, d, { colour: '#e8e8e4', finish: 'satin', bevel: 0.02 });
    for (const y of [0.06, 0.22, 0.38]) { batch.box(0, y, d / 2, w - 0.06, 0.14, 0.02, { colour: '#f7f7f4', finish: 'satin' }); batch.box(0, y + 0.1, d / 2 + 0.012, 0.16, 0.016, 0.012, { colour: '#8f98a3' }); }
    batch.box(0, 0.56, -0.02, w, 0.4, d - 0.06, { colour: '#3a3e48', finish: 'satin', bevel: 0.025 });
    batch.box(0, 0.68, d / 2 - 0.06, w - 0.16, 0.03, 0.2, { colour: '#23262d' });
    batch.box(0, 0.96, -0.03, w - 0.02, 0.09, d - 0.1, { colour: '#eceae4', finish: 'satin', bevel: 0.02 });
    batch.inside(w / 2 - 0.16, 0.99, d / 2 - 0.06, 0, () => { batch.box(0, -0.04, 0, 0.22, 0.13, 0.03, { colour: '#23262d', finish: 'satin' }); batch.panel(0, 0.025, 0.017, 0.19, 0.11, { group: 'print', uv: sheet.uv('printerPanel'), finish: 'softGlow' }); }, { x: -0.5 });
  },

  bossDesk(batch, { w, d, h, sheet }) {
    const wood = { colour: '#6f4326', finish: 'satin' };
    batch.box(0, h - 0.05, 0, w + 0.06, 0.05, d + 0.04, { ...wood, colour: '#7d4d2c', finish: 'gloss', bevel: 0.015 });
    batch.box(0, 0.05, d / 2 - 0.05, w - 0.06, h - 0.1, 0.035, wood);
    for (const x of [-1, 1]) {
      batch.box(x * (w / 2 - 0.2), 0, -0.02, 0.36, h - 0.05, d - 0.12, wood);
      for (const y of [0.08, 0.3, 0.52]) { batch.box(x * (w / 2 - 0.2), y, -d / 2 + 0.05, 0.31, 0.19, 0.02, { ...wood, colour: '#845232' }); batch.box(x * (w / 2 - 0.2), y + 0.09, -d / 2 + 0.035, 0.1, 0.014, 0.014, { colour: '#d9a441', finish: 'metal' }); }
    }
    batch.box(0, 0.08, d / 2 - 0.028, w - 0.3, 0.02, 0.012, { colour: '#d9a441', finish: 'metal' });
    batch.box(0, h - 0.18, d / 2 - 0.028, w - 0.3, 0.02, 0.012, { colour: '#d9a441', finish: 'metal' });
    batch.box(-0.02, h, -d * 0.2, 0.62, 0.006, 0.34, { colour: '#24493c', finish: 'fabric', bevel: 0.002 });
    // His pen stand (the golden pen lives in the drawer).
    batch.box(0.02, h, d / 2 - 0.12, 0.18, 0.025, 0.07, { colour: '#1d1f24', finish: 'gloss' });
    batch.bar([-0.03, h + 0.02, d / 2 - 0.12], [-0.06, h + 0.15, d / 2 - 0.14], 0.006, { colour: '#1d1f24', finish: 'gloss' });
    batch.panel(0.02, h + 0.035, d / 2 - 0.08, 0.16, 0.055, { group: 'print', uv: sheet.uv('nameplateBoss') });
  },

  filingCabinet(batch, { w, d, h }) {
    batch.box(0, 0, 0, w, h, d, { colour: '#5a606b', finish: 'satin', bevel: 0.012 });
    for (let i = 0; i < 3; i++) {
      batch.box(0, 0.04 + i * 0.35, d / 2, w - 0.05, 0.32, 0.018, { colour: '#6b727e', finish: 'satin' });
      batch.box(0, 0.24 + i * 0.35, d / 2 + 0.018, 0.14, 0.02, 0.022, { colour: STEEL, finish: 'metal' });
    }
  },

  meetingTable(batch, { w, d, h, sheet, dice }) {
    batch.box(0, h - 0.05, 0, w, 0.05, d, { colour: '#b9793f', finish: 'gloss', bevel: 0.02 });
    batch.box(0, 0, 0, w * 0.42, h - 0.05, d * 0.6, { colour: '#2b2e36', finish: 'satin' });
    batch.box(0, h, 0, 0.16, 0.012, d * 0.5, { colour: '#23262d', finish: 'satin' });
    for (const z of [-0.6, 0, 0.62]) for (const x of [-1, 1]) if (dice.next() > 0.3) papers(batch, x * 0.42, h, z * d * 0.5, dice.range(-0.3, 0.3) + Math.PI / 2, sheet, 2);
    batch.turned(0, h, d * 0.36, [[0.05, 0], [0.055, 0.12], [0.03, 0.17], [0.03, 0.2]], { colour: '#bfe3f2', finish: 'gloss' });
  },

  hrDesk(batch, { w, d, h, sheet, dice }) {
    batch.box(0, h - 0.04, 0, w, 0.04, d, { colour: '#c98f56', finish: 'satin' });
    for (const x of [-1, 1]) batch.box(x * (w / 2 - 0.03), 0, 0, 0.04, h - 0.04, d - 0.08, { colour: '#f3f1ea', finish: 'satin' });
    batch.box(0, 0.15, d / 2 - 0.05, w - 0.1, 0.5, 0.02, { colour: '#f3f1ea' });
    monitor(batch, 0.1, h, d * 0.18, { sheet, screen: 'screenMail' });
    keyboardAndMouse(batch, h, -d * 0.2, sheet);
    papers(batch, -w / 2 + 0.24, h, -0.06, 0.2, sheet, 9);
    leafyPlant(batch, -w / 2 + 0.16, h, d * 0.28, 0.32, dice, '#c2477c');
  },

  supplyShelf(batch, { w, d, h, dice }) {
    const wood = { colour: '#d8b48a', finish: 'satin' };
    for (const x of [-w / 2 + 0.015, -w / 6, w / 6, w / 2 - 0.015]) batch.box(x, 0, 0, 0.03, h, d, wood);
    for (const y of [0.04, 0.46, 0.88, 1.3, 1.72, h - 0.03]) batch.box(0, y, 0, w, 0.028, d, wood);
    batch.box(0, 0, -d / 2 + 0.01, w, h, 0.014, { colour: '#c9a276' });
    // Boring stationery. The fun things are added in props/.
    for (const y of [0.07, 0.49, 1.75]) {
      for (let x = -w / 2 + 0.12; x < w / 2 - 0.1;) {
        const size = dice.range(0.05, 0.22);
        if (dice.next() > 0.22) batch.box(x + size / 2, y, dice.range(-0.04, 0.02), size, dice.range(0.12, 0.3), d * 0.62, { colour: dice.pick(['#e5533d', '#2f6fd6', '#f5b81c', '#1f9e93', '#f7f6f1', '#8f98a3', '#c98f56']), bevel: 0.006 });
        x += size + dice.range(0.01, 0.07);
      }
    }
  },

  dustbin(batch, { w }) {
    const r = w * 0.46;
    batch.turned(0, 0, 0, [[r * 0.78, 0], [r, 0.5], [r * 1.05, 0.5], [r * 1.05, 0.53], [r * 0.9, 0.53], [r * 0.72, 0.06], [0, 0.05]], { colour: '#4d535e', finish: 'satin', smooth: false, sides: 18 });
  },

  // ---- Lobby and café ------------------------------------------------------------------------
  reception(batch, { w, d, h, sheet, dice }) {
    // Visitors stand in front (+z); the desk is a rounded white counter with a lit base.
    batch.box(0, 0.08, 0, w, h - 0.14, d * 0.8, { colour: '#faf9f5', finish: 'gloss', bevel: 0.07 });
    batch.box(0, 0, 0, w - 0.12, 0.08, d * 0.7, { colour: '#ffe9a8', finish: 'softGlow' });
    batch.box(0, h - 0.06, 0.02, w + 0.08, 0.06, d * 0.95, { colour: '#c98f56', finish: 'gloss', bevel: 0.02 });
    for (let i = 0; i < 11; i++) batch.box(-w / 2 + 0.16 + i * ((w - 0.32) / 10), 0.16, d * 0.4 + 0.004, 0.05, h - 0.3, 0.02, { colour: '#c98f56', finish: 'satin' });
    batch.panel(0, h * 0.55, d * 0.4 + 0.03, 1.0, 0.4, { group: 'print', uv: sheet.uv('receptionLogo') });
    monitor(batch, -w * 0.28, h, -0.14, { sheet, screen: 'screenMail' });
    leafyPlant(batch, w / 2 - 0.16, h, -0.08, 0.36, dice, '#23262d');
    papers(batch, 0.05, h, -0.02, 0.2, sheet, 6);
  },

  /** White fins on the branding wall. */
  slatPanel(batch, { w, h, signs }) {
    const count = Math.floor(w / 0.14);
    for (let i = 0; i <= count; i++) batch.box(-w / 2 + (i / count) * w, 0, 0, 0.045, h, 0.1, { colour: '#fbfaf5', finish: 'satin' });
    batch.box(0, 1.72, 0.07, 1.62, 0.64, 0.03, { colour: '#23262f', finish: 'satin' });
    batch.panel(0, 2.04, 0.088, 1.56, 0.58, { group: 'signs', uv: signs.uv('signReception'), finish: 'softGlow' });
  },

  sofa(batch, { w, d, h, item }) {
    const colour = COLOURS[item.colour];
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.cylinder(x * (w / 2 - 0.12), 0, z * (d / 2 - 0.1), 0.025, 0.14, { colour: '#c98f56', finish: 'satin', sides: 8 });
    cushion(batch, 0, 0.13, 0, w - 0.08, 0.16, d - 0.04, colour);
    cushion(batch, 0, 0.28, -d / 2 + 0.1, w - 0.1, h - 0.28, 0.18, colour);
    for (const x of [-1, 1]) { cushion(batch, x * w * 0.2, 0.28, 0.05, w * 0.38, 0.14, d - 0.28, colour); cushion(batch, x * (w / 2 - 0.08), 0.2, 0, 0.15, 0.38, d - 0.06, colour); }
    cushion(batch, w * 0.26, 0.42, -d / 2 + 0.27, 0.34, 0.3, 0.12, '#f5b81c');
  },

  roundTable(batch, { w, h }) {
    batch.cylinder(0, h - 0.035, 0, w * 0.5, 0.035, { colour: '#faf9f5', finish: 'gloss', sides: 24 });
    batch.cylinder(0, 0.02, 0, 0.035, h - 0.05, { colour: DARK, finish: 'satin', sides: 10 });
    batch.turned(0, 0, 0, [[w * 0.3, 0], [w * 0.3, 0.015], [0.05, 0.035]], { colour: DARK, finish: 'satin' });
    mug(batch, w * 0.16, h, w * 0.1, '#e5533d');
  },

  conferenceTable(batch, { w, d, h, sheet, dice }) {
    batch.box(0, h - 0.05, 0, w, 0.05, d, { colour: '#b9793f', finish: 'gloss', bevel: 0.02 });
    for (const x of [-1, 1]) batch.box(x * w * 0.3, 0, 0, 0.3, h - 0.05, d * 0.5, { colour: '#2b2e36', finish: 'satin' });
    batch.box(0, h, 0, w * 0.5, 0.012, 0.16, { colour: DARK, finish: 'satin' });
    for (let i = 0; i < 4; i++) for (const z of [-1, 1]) {
      const x = -w / 2 + ((i + 0.5) / 4) * w;
      if (dice.next() > 0.35) papers(batch, x, h, z * d * 0.32, dice.range(-0.3, 0.3), sheet, 2);
      if (dice.next() > 0.5) mug(batch, x + 0.22, h, z * d * 0.28, dice.pick(['#ffffff', '#f5b81c', '#2f6fd6']));
    }
  },

  tallCabinet(batch, { w, d, h }) {
    batch.box(0, 0, 0, w, h, d, { colour: '#f6f5f0', finish: 'satin', bevel: 0.015 });
    cabinetDoors(batch, w - 0.02, 0.04, h - 0.03, d / 2 + 0.004, Math.max(2, Math.round(w / 0.55)));
  },

  highTable(batch, { w, h }) {
    batch.cylinder(0, h - 0.04, 0, w * 0.5, 0.04, { colour: '#faf9f5', finish: 'gloss', sides: 26 });
    batch.cylinder(0, 0.02, 0, 0.032, h - 0.05, { colour: '#f5b81c', finish: 'satin', sides: 10 });
    batch.turned(0, 0, 0, [[0.24, 0], [0.24, 0.015], [0.04, 0.035]], { colour: '#f5b81c', finish: 'satin' });
  },

  stool(batch, { h }) {
    // Yellow metal high stools.
    const paint = { colour: '#f5b81c', finish: 'satin' };
    batch.box(0, h - 0.03, 0, 0.32, 0.035, 0.32, { ...paint, bevel: 0.015 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.bar([x * 0.12, h - 0.02, z * 0.12], [x * 0.19, 0, z * 0.19], 0.013, { ...paint, sides: 6 });
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) batch.bar([a[0] * 0.17, 0.22, a[1] * 0.17], [b[0] * 0.17, 0.22, b[1] * 0.17], 0.008, { ...paint, sides: 5 });
  },

  wallNiche(batch, { w, d, item }) {
    // Recessed wall booth: a coloured frame, a bench and a warm light at the back.
    const colour = COLOURS[item.colour];
    batch.box(0, 0.4, 0, w, 0.09, d, { colour, finish: 'fabric', bevel: 0.03 });
    batch.box(0, 0, -0.03, w, 0.4, d - 0.08, { colour: '#f6f5f0' });
    for (const x of [-1, 1]) batch.box(x * (w / 2 - 0.03), 0, 0, 0.07, 2.2, d, { colour, finish: 'satin' });
    batch.box(0, 2.13, 0, w, 0.09, d, { colour, finish: 'satin' });
    batch.box(0, 0.5, -d / 2 + 0.05, w - 0.14, 1.62, 0.06, { colour, finish: 'fabric', bevel: 0.03 });
    batch.box(0, 2.1, 0.02, w * 0.6, 0.025, 0.08, { colour: '#fff3cf', finish: 'glow' });
    for (const x of [-0.25, 0.25]) cushion(batch, x * w, 0.5, -d / 2 + 0.2, 0.34, 0.32, 0.12, item.colour === 'yellow' ? '#23262d' : '#f5b81c');
  },

  plant(batch, { h, dice }) { leafyPlant(batch, 0, 0, 0, h, dice, dice.pick(['#f6f5f0', '#23262d', '#c98f56'])); },

  sanitiser(batch, { h }) {
    batch.cylinder(0, 0, 0, 0.14, 0.02, { colour: STEEL, finish: 'metal' });
    batch.cylinder(0, 0.02, 0, 0.018, h - 0.2, { colour: STEEL, finish: 'metal', sides: 8 });
    batch.box(0, h - 0.22, 0, 0.13, 0.22, 0.1, { colour: '#ffffff', finish: 'gloss', bevel: 0.02 });
    batch.box(0, h - 0.16, 0.052, 0.07, 0.07, 0.01, { colour: '#1f9e93', finish: 'gloss' });
  },

  booth(batch, { w, d, item }) {
    const colour = COLOURS[item.colour];
    batch.box(0, 0, 0, w, 0.34, d, { colour: '#f6f5f0', finish: 'satin' });
    cushion(batch, 0, 0.34, 0.02, w, 0.13, d, colour);
    const pads = Math.max(1, Math.round(w / 0.75));
    for (let i = 0; i < pads; i++) cushion(batch, -w / 2 + (i + 0.5) * (w / pads), 0.48, -d / 2 + 0.07, w / pads - 0.02, 0.62, 0.13, colour);
  },

  loungeChair(batch, { w, d, item }) {
    const colour = COLOURS[item.colour];
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.bar([x * w * 0.3, 0.3, z * d * 0.28], [x * w * 0.38, 0, z * d * 0.38], 0.016, { colour: '#c98f56', finish: 'satin', sides: 7 });
    cushion(batch, 0, 0.29, 0.03, w * 0.86, 0.15, d * 0.8, colour);
    batch.inside(0, 0.4, -d * 0.32, 0, () => cushion(batch, 0, 0, 0, w * 0.86, 0.46, 0.12, colour), { x: -0.16 });
    for (const x of [-1, 1]) cushion(batch, x * w * 0.42, 0.33, 0, 0.09, 0.27, d * 0.72, colour);
  },

  cube(batch, { w, d, h, item }) { batch.box(0, 0, 0, w, h, d, { colour: COLOURS[item.colour], finish: 'fabric', bevel: 0.05 }); },

  boothTable(batch, { w, d, h }) {
    batch.box(0, h - 0.04, 0, w, 0.04, d, { colour: '#faf9f5', finish: 'gloss', bevel: 0.015 });
    batch.cylinder(0, 0.02, 0, 0.035, h - 0.05, { colour: '#23262d', finish: 'satin', sides: 10 });
    batch.cylinder(0, 0, 0, 0.2, 0.025, { colour: '#23262d', finish: 'satin' });
    mug(batch, 0.12, h, 0.1, '#e5533d');
  },

  steelBin(batch, { w, h }) {
    batch.cylinder(0, 0, 0, w * 0.46, h - 0.06, { colour: STEEL, finish: 'metal', sides: 20 });
    batch.turned(0, h - 0.06, 0, [[w * 0.47, 0], [w * 0.47, 0.02], [w * 0.3, 0.06], [0, 0.07]], { colour: '#23262d', finish: 'satin' });
  },

  extinguisher(batch, { h }) {
    batch.cylinder(0, 0.03, 0, 0.075, h - 0.18, { colour: '#d62828', finish: 'gloss', sides: 14 });
    batch.turned(0, h - 0.15, 0, [[0.075, 0], [0.06, 0.04], [0.025, 0.06], [0.025, 0.09]], { colour: '#d62828', finish: 'gloss' });
    batch.box(0, h - 0.07, 0.015, 0.03, 0.05, 0.1, { colour: '#23262d', finish: 'satin' });
    batch.pipe([[0.03, h - 0.06, 0], [0.11, h - 0.1, 0.02], [0.1, h * 0.45, 0.03]], 0.012, { colour: '#23262d', sides: 6 });
    batch.box(0, h * 0.3, 0.07, 0.07, 0.12, 0.012, { colour: '#ffffff' });
  },

  // ---- Pantry ---------------------------------------------------------------------------------------
  /** The open front of the pantry: a bar towards the lobby, and a lower worktop on the inside. */
  servingCounter(batch, { w, d, h, dice }) {
    const wood = { colour: '#c98f56', finish: 'gloss' };
    const front = d / 2;
    batch.box(0, 0.1, 0, w, 0.8, d - 0.12, { colour: '#f3efe4', finish: 'satin' });
    batch.box(0, 0, -0.01, w - 0.06, 0.1, d - 0.2, { colour: '#3a3d45' });
    batch.box(0, 0.875, -d / 4 + 0.01, w, 0.045, d / 2, { colour: '#eceae4', finish: 'gloss', bevel: 0.012 });
    // Bar top on a raised front
    batch.box(0, 0.1, front - 0.07, w, h - 0.14, 0.1, { colour: '#1f9e93', finish: 'satin' });
    batch.box(0, h - 0.045, front - 0.13, w + 0.08, 0.045, 0.36, { ...wood, bevel: 0.016 });
    batch.box(0, h - 0.075, front + 0.005, w - 0.04, 0.02, 0.02, { colour: '#fff1cf', finish: 'glow' });
    const slats = Math.round(w / 0.16);
    for (let i = 0; i <= slats; i++) batch.box(-w / 2 + 0.04 + (i / slats) * (w - 0.08), 0.12, front - 0.008, 0.055, h - 0.22, 0.03, { colour: '#c98f56', finish: 'satin' });
    // Cake under glass, fruit, napkins
    batch.turned(-w / 2 + 0.3, h, front - 0.14, [[0.07, 0], [0.02, 0.02], [0.02, 0.07], [0.15, 0.085], [0.15, 0.095], [0, 0.095]], { colour: '#ffffff', finish: 'gloss' });
    batch.cylinder(-w / 2 + 0.3, h + 0.095, front - 0.14, 0.105, 0.075, { colour: '#8a5a30', finish: 'satin', sides: 16 });
    batch.cylinder(-w / 2 + 0.3, h + 0.17, front - 0.14, 0.108, 0.014, { colour: '#ffb3c7', finish: 'gloss', sides: 16 });
    batch.sphere(-w / 2 + 0.3, h + 0.2, front - 0.14, 0.022, { colour: '#e5533d', finish: 'gloss', sides: 8 });
    batch.turned(-w / 2 + 0.78, h, front - 0.14, [[0.07, 0], [0.14, 0.06], [0.135, 0.065], [0.065, 0.012], [0, 0.012]], { colour: '#ffffff', finish: 'gloss' });
    for (const [x, y, z, colour] of [[-0.045, 0.07, 0.01, '#e5533d'], [0.05, 0.07, 0, '#f5b81c'], [0, 0.07, 0.06, '#7cb342'], [0, 0.125, 0.02, '#e5533d']]) batch.sphere(-w / 2 + 0.78 + x, h + y, front - 0.14 + z, 0.042, { colour, finish: 'gloss', sides: 9 });
    batch.box(w / 2 - 0.2, h, front - 0.13, 0.13, 0.09, 0.13, { colour: '#23262d', finish: 'satin' });
    batch.box(w / 2 - 0.2, h + 0.09, front - 0.13, 0.1, 0.02, 0.1, { colour: '#ffffff' });
    leafyPlant(batch, -w / 2 + 0.16, 0.92, -d / 4, 0.2, dice, '#f5b81c');
  },
  /** Kitchen along the back wall: cupboards, sink, and shelves above. */
  pantryCounter(batch, { w, d, h, sheet, dice }) {
    const sink = w / 2 - 0.45;
    batch.box(0, 0.08, -0.02, w, h - 0.12, d - 0.05, { colour: '#f3efe4', finish: 'satin' });
    batch.box(0, 0, -0.05, w, 0.08, d - 0.14, { colour: '#3a3d45' });
    cabinetDoors(batch, w - 0.03, 0.1, h - 0.06, d / 2 - 0.035, Math.round(w / 0.5), { colour: '#1f9e93', handle: '#d9a441' });
    batch.box(0, h - 0.045, 0, w + 0.02, 0.045, d + 0.03, { colour: '#eceae4', finish: 'gloss', bevel: 0.012 });
    batch.inside(sink, h, 0.02, 0, () => {
      batch.box(0, 0.001, 0, 0.56, 0.006, 0.42, { colour: '#aeb4bb', finish: 'metal' });
      batch.box(0, 0.003, 0.01, 0.46, 0.006, 0.32, { colour: '#6f757e', finish: 'metal' });
      batch.pipe([[0, 0, -0.18], [0, 0.26, -0.18], [0, 0.32, -0.12], [0, 0.3, -0.03]], 0.014, { colour: STEEL, finish: 'metal' });
    });
    // Cupboards on the left, two open shelves on the right
    const half = w / 2;
    batch.inside(0, 1.62, -d / 2 + 0.17, 0, () => {
      batch.box(-half / 2, 0, 0, half - 0.04, 0.66, 0.34, { colour: '#f3efe4', finish: 'satin' });
      batch.inside(-half / 2, 0, 0, 0, () => cabinetDoors(batch, half - 0.06, 0.01, 0.65, 0.176, 2, { colour: '#f5b81c', handle: '#23262d' }));
      for (const y of [0.06, 0.4]) {
        batch.box(half / 2, y, 0, half - 0.06, 0.035, 0.26, { colour: '#c98f56', finish: 'satin' });
        for (let i = 0; i < 4; i++) {
          const x = 0.17 + i * ((half - 0.3) / 3);
          const kind = (i + (y > 0.2 ? 1 : 0)) % 3;
          if (kind === 0) batch.turned(x, y + 0.035, 0, [[0.055, 0], [0.06, 0.15], [0.045, 0.18]], { colour: ['#b5382a', '#8a5a30', '#e8b524'][i % 3], finish: 'gloss' });
          else if (kind === 1) mug(batch, x, y + 0.035, 0, ['#ffffff', '#f5b81c', '#58b4e8'][i % 3], 1.15);
          else leafyPlant(batch, x, y + 0.035, 0, 0.2, dice, '#ffffff');
        }
      }
    });
    batch.panel(half / 2, 2.62, -d / 2 + 0.085, 0.42, 0.57, { group: 'print', uv: sheet.uv('cafeMenu') });
  },
  fridge(batch, { w, d, h, sheet }) {
    batch.box(0, 0.03, -0.03, w, h - 0.03, d - 0.08, { colour: '#dfe3e7', finish: 'brushed', bevel: 0.03 });
    batch.box(0, 0, -0.03, w - 0.06, 0.04, d - 0.14, { colour: '#3a3d45' });
    batch.box(0, 0.05, d / 2 - 0.05, w - 0.012, h * 0.62, 0.06, { colour: '#e6eaee', finish: 'brushed', bevel: 0.02 });
    batch.box(0, h * 0.62 + 0.065, d / 2 - 0.05, w - 0.012, h * 0.38 - 0.085, 0.06, { colour: '#e6eaee', finish: 'brushed', bevel: 0.02 });
    for (const [y, height] of [[h * 0.36, 0.4], [h * 0.7, 0.3]]) batch.box(w / 2 - 0.07, y, d / 2 + 0.005, 0.025, height, 0.035, { colour: '#8f98a3', finish: 'metal' });
    batch.panel(-0.08, h * 0.78, d / 2 - 0.018, 0.4, 0.56, { group: 'print', uv: sheet.uv('fridgeNotes') });
  },

  cupCounter(batch, { w, d, h }) {
    batch.box(0, 0.08, -0.02, w, h - 0.12, d - 0.05, { colour: '#f3efe4', finish: 'satin' });
    batch.box(0, 0, -0.05, w, 0.08, d - 0.14, { colour: '#3a3d45' });
    cabinetDoors(batch, w - 0.03, 0.1, h - 0.06, d / 2 - 0.035, 2, { colour: '#1f9e93', handle: '#d9a441' });
    batch.box(0, h - 0.045, 0, w + 0.02, 0.045, d + 0.03, { colour: '#eceae4', finish: 'gloss', bevel: 0.012 });
    for (const y of [1.5, 1.86]) batch.box(0, y, -d / 2 + 0.13, w, 0.03, 0.26, { colour: '#c98f56', finish: 'satin' });
    const perShelf = Math.max(3, Math.floor(w / 0.36));
    for (let i = 0; i < perShelf * 2; i++) mug(batch, -w / 2 + 0.16 + (i % perShelf) * ((w - 0.34) / (perShelf - 1)), i < perShelf ? 1.53 : 1.89, -d / 2 + 0.13, ['#ffffff', '#f5b81c', '#58b4e8', '#e5533d', '#1f9e93'][(i * 2) % 5], 1.2);
  },

  snackShelf(batch, { w, d, h, sheet, dice }) {
    const wood = { colour: '#c98f56', finish: 'satin' };
    for (const x of [-1, 1]) batch.box(x * (w / 2 - 0.02), 0, 0, 0.04, h, d, wood);
    batch.box(0, 0, -d / 2 + 0.01, w, h, 0.02, { colour: '#b57a43' });
    for (const y of [0.05, 0.5, 0.95, 1.36, h - 0.03]) batch.box(0, y, 0, w, 0.03, d, wood);
    for (const y of [0.08, 0.53, 1.39]) {
      for (let x = -w / 2 + 0.17; x < w / 2 - 0.1; x += 0.2) {
        const print = dice.pick(['snackA', 'snackB', 'snackC', 'snackD']);
        const height = dice.range(0.25, 0.31);
        batch.box(x, y, -0.02, 0.17, height, 0.1, { colour: { snackA: '#f5b81c', snackB: '#2f6fd6', snackC: '#1f9e93', snackD: '#e5533d' }[print], bevel: 0.004 });
        batch.panel(x, y + height / 2, 0.032, 0.166, height - 0.005, { group: 'print', uv: sheet.uv(print) });
      }
    }
  },

  waterDispenser(batch, { w, d, h }) {
    batch.box(0, 0, 0, w, h * 0.7, d, { colour: '#eef2f5', finish: 'satin', bevel: 0.025 });
    batch.box(0, h * 0.44, d / 2 - 0.03, w - 0.08, 0.2, 0.065, { colour: '#3a3e48', finish: 'satin' });
    for (const [x, colour] of [[-0.07, '#2f6fd6'], [0.07, '#e5533d']]) batch.box(x, h * 0.57, d / 2 + 0.01, 0.035, 0.05, 0.04, { colour, finish: 'gloss' });
    batch.box(0, h * 0.42, d / 2 + 0.03, w - 0.1, 0.02, 0.12, { colour: '#8f98a3', finish: 'metal' });
  },

  // ---- Washrooms -------------------------------------------------------------------------------------
  toilet(batch, { d }) {
    const china = { colour: '#fbfcfd', finish: 'gloss' };
    batch.box(0, 0.38, -d / 2 + 0.1, 0.42, 0.42, 0.18, { ...china, bevel: 0.03 });
    batch.box(0, 0.8, -d / 2 + 0.1, 0.45, 0.04, 0.2, { ...china, bevel: 0.015 });
    batch.turned(0, 0, 0.08, [[0.13, 0], [0.12, 0.15], [0.2, 0.36], [0.215, 0.4], [0.2, 0.42], [0, 0.42]], { ...china, sides: 20 });
    batch.turned(0, 0.42, 0.08, [[0.21, 0], [0.21, 0.025], [0, 0.035]], { colour: '#ffffff', finish: 'gloss', sides: 20 });
    // The lid leans against the tank, with the button for the flush above it.
    batch.inside(0, 0.44, -d / 2 + 0.21, 0, () => batch.box(0, 0, 0, 0.38, 0.36, 0.025, { ...china, bevel: 0.012 }), { x: -0.08 });
    batch.cylinder(0, 0.84, -d / 2 + 0.1, 0.032, 0.012, { colour: STEEL, finish: 'metal', sides: 14 });
    // Paper on the left wall, a brush on the right.
    batch.box(0.53, 0.78, 0.2, 0.05, 0.02, 0.16, { colour: STEEL, finish: 'metal' });
    batch.inside(0.5, 0.72, 0.2, 0, () => batch.cylinder(0, -0.06, 0, 0.052, 0.12, { colour: '#ffffff', sides: 16 }), { x: Math.PI / 2 });
    batch.box(0.452, 0.56, 0.2, 0.004, 0.16, 0.11, { colour: '#ffffff', bevel: 0 });
    batch.cylinder(-0.42, 0, -d / 2 + 0.14, 0.055, 0.13, { colour: '#ffffff', finish: 'gloss', sides: 12 });
    batch.cylinder(-0.42, 0.13, -d / 2 + 0.14, 0.011, 0.26, { colour: STEEL, finish: 'metal', sides: 8 });
  },

  cubicleWall(batch, { w, d, h }) {
    batch.box(0, 0.28, 0, w, h - 0.28, d, { colour: '#dfe8ea', finish: 'satin' });
    for (const z of [-1, 1]) batch.box(0, 0, z * (d / 2 - 0.08), 0.035, 0.29, 0.035, { colour: STEEL, finish: 'metal' });
  },

  /** What stands still at the front of a cubicle. The door is drawn by Washrooms.js. */
  cubicleFront(batch, { w, h, item }) {
    const side = (w - item.door) / 2;
    for (const sign of [-1, 1]) batch.box(sign * (w - side) / 2, 0.28, 0, side - 0.01, h - 0.28, 0.045, { colour: '#dfe8ea', finish: 'satin' });
    batch.box(0, h - 0.05, 0, w, 0.06, 0.06, { colour: STEEL, finish: 'brushed', bevel: 0.01 });
  },

  basins(batch, { w, d, h, item }) {
    const { count } = item;
    const zoneColour = item.washroom === 'ladies' ? '#d96c98' : '#3f86c4';
    batch.box(0, h - 0.14, 0, w, 0.14, d, { colour: '#eceae4', finish: 'gloss', bevel: 0.02 });
    batch.box(0, 0.1, -0.04, w - 0.05, h - 0.24, d - 0.12, { colour: '#c98f56', finish: 'satin' });
    for (let i = 0; i < count; i++) {
      const x = -w / 2 + (i + 0.5) * (w / count);
      batch.turned(x, h, 0.03, [[0.1, 0], [0.19, 0.09], [0.185, 0.1], [0.09, 0.02], [0, 0.015]], { colour: '#ffffff', finish: 'gloss', sides: 20 });
      batch.pipe([[x, h, -d / 2 + 0.09], [x, h + 0.2, -d / 2 + 0.09], [x, h + 0.22, -0.02]], 0.014, { colour: STEEL, finish: 'metal' });
      batch.cylinder(x + 0.27, h, -0.05, 0.03, 0.13, { colour: zoneColour, finish: 'gloss', sides: 10 });
    }
    // Mirror with a light above it.
    batch.box(0, 1.2, -d / 2 + 0.02, w - 0.1, 0.95, 0.03, { colour: '#dfe9ee', finish: 'metal', bevel: 0.006 });
    batch.box(0, 2.22, -d / 2 + 0.05, w - 0.3, 0.05, 0.07, { colour: '#fff8e2', finish: 'glow' });
  },

  handDryer(batch, { sheet }) {
    batch.box(0, 1.12, -0.02, 0.3, 0.32, 0.2, { colour: '#dfe3e7', finish: 'brushed', bevel: 0.05 });
    batch.box(0, 1.1, 0.02, 0.16, 0.03, 0.12, { colour: '#3a3d45' });
    batch.panel(0, 1.85, -0.1, 0.32, 0.4, { group: 'print', uv: sheet.uv('toiletArt') });
  },

  urinal(batch, { w }) {
    const china = { colour: '#fbfcfd', finish: 'gloss' };
    batch.box(0, 0.5, -0.08, w * 0.86, 0.68, 0.16, { ...china, bevel: 0.06 });
    batch.turned(0, 0.42, 0.02, [[0.05, 0], [0.16, 0.1], [0.17, 0.24], [0.15, 0.25], [0.1, 0.12], [0, 0.1]], { ...china, sides: 18 });
    batch.cylinder(0, 1.2, -0.08, 0.02, 0.2, { colour: STEEL, finish: 'metal', sides: 8 });
    batch.box(w / 2 + 0.06, 0.45, -0.04, 0.03, 0.9, 0.36, { colour: '#d9e4e6', finish: 'satin' });
  },
};

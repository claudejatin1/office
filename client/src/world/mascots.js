/**
 * The silly thing in the corner of every other company's office. What stands where is written in
 * shared/floor/companies.js. Every model fits into a circle of 45 cm and looks towards +z.
 */
const WOOD = { colour: '#c98f56', finish: 'satin' };
const STEEL = { colour: '#c3c8ce', finish: 'metal' };
const DARK = { colour: '#23262d', finish: 'satin' };
const WHITE = { colour: '#faf9f5', finish: 'satin' };
const GOLD = { colour: '#ffd45e', finish: 'metal' };

/** Round stand for the more important things. Returns its height. */
function stand(batch, height, colour = '#faf9f5') {
  batch.cylinder(0, 0, 0, 0.36, 0.05, { ...DARK, sides: 20 });
  batch.cylinder(0, 0.05, 0, 0.31, height - 0.05, { colour, finish: 'satin', sides: 20 });
  return height;
}

const eyes = (batch, x, y, z, gap, size = 0.02) => {
  for (const side of [-1, 1]) batch.sphere(x + side * gap, y, z, size, { ...DARK, finish: 'gloss', sides: 7 });
};

export const MASCOTS = {
  /** A fried snack made of pixels. */
  pakoda(batch) {
    const y = stand(batch, 0.5);
    batch.turned(0, y, 0, [[0.2, 0], [0.36, 0.05], [0.35, 0.06], [0.2, 0.015], [0, 0.015]], { ...WHITE, finish: 'gloss', sides: 20 });
    const shades = ['#d98a2b', '#e8a33f', '#c9761f', '#f0b75a'];
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let level = 0; level < 4; level++) {
      if (Math.hypot(x, z, level * 1.1) > 2.5 || (x * 7 + z * 5 + level * 3) % 6 === 1) continue;
      batch.box(x * 0.085, y + 0.03 + level * 0.085, z * 0.085, 0.083, 0.083, 0.083, { colour: shades[Math.abs(x * 3 + z * 5 + level) % 4], bevel: 0.004 });
    }
  },

  bed(batch) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(x * 0.34, 0, z * 0.38, 0.06, 0.14, 0.06, WOOD);
    batch.box(0, 0.12, 0, 0.78, 0.08, 0.86, WOOD);
    batch.box(0, 0.2, 0, 0.74, 0.16, 0.82, { ...WHITE, finish: 'fabric', bevel: 0.05 });
    batch.box(0, 0.3, 0.13, 0.78, 0.09, 0.6, { colour: '#6f86d6', finish: 'fabric', bevel: 0.04 });
    batch.box(0, 0.36, -0.28, 0.5, 0.1, 0.2, { ...WHITE, finish: 'fabric', bevel: 0.045 });
    batch.box(0, 0.12, -0.43, 0.8, 0.6, 0.05, { ...WOOD, bevel: 0.02 });
    for (const [x, z] of [[-0.2, 0.05], [0.18, 0.2], [-0.05, 0.34]]) batch.sphere(x, 0.395, z, 0.035, { colour: '#ffe08a', finish: 'satin', stretch: 0.3, sides: 8 });
  },

  /** Only left ones. */
  socks(batch) {
    for (const x of [-0.42, 0.42]) { batch.cylinder(x, 0, 0, 0.1, 0.03, { ...DARK, sides: 12 }); batch.cylinder(x, 0.03, 0, 0.018, 1.35, { ...WOOD, sides: 8 }); }
    batch.pipe([[-0.42, 1.34, 0], [0, 1.28, 0], [0.42, 1.34, 0]], 0.006, { ...WHITE, sides: 5 });
    ['#e5533d', '#2f6fd6', '#f5b81c', '#1f9e93'].forEach((colour, i) => {
      const x = -0.29 + i * 0.19;
      batch.box(x, 1.0, 0, 0.085, 0.3, 0.035, { colour, finish: 'fabric', bevel: 0.015 });
      batch.box(x + 0.04, 0.95, 0, 0.16, 0.08, 0.035, { colour, finish: 'fabric', bevel: 0.015 });
      batch.box(x, 1.24, 0, 0.09, 0.05, 0.04, { ...WHITE, finish: 'fabric' });
    });
  },

  mangoes(batch) {
    batch.box(0, 0.02, 0, 0.74, 0.05, 0.56, WOOD);
    for (const z of [-0.27, 0.27]) for (const y of [0.08, 0.22, 0.36]) batch.box(0, y, z, 0.76, 0.1, 0.025, WOOD);
    for (const x of [-0.37, 0.37]) for (const y of [0.08, 0.22, 0.36]) batch.box(x, y, 0, 0.025, 0.1, 0.54, WOOD);
    for (let i = 0; i < 15; i++) batch.sphere(-0.27 + (i % 5) * 0.135, 0.44 + (i % 3 === 1 ? 0.05 : 0), -0.17 + Math.floor(i / 5) * 0.17, 0.082, { colour: ['#f7b32b', '#f28c28', '#ffd23f'][i % 3], finish: 'satin', stretch: 1.25, sides: 9 });
    // Kitchen scale with the winner on it
    batch.box(0, 0.58, -0.1, 0.2, 0.03, 0.2, STEEL);
    batch.sphere(0, 0.7, -0.1, 0.1, { colour: '#ff9f1c', finish: 'gloss', stretch: 1.2, sides: 12 });
    batch.bar([0, 0.8, -0.1], [0.02, 0.86, -0.1], 0.008, WOOD);
  },

  cacti(batch) {
    for (const [x, z, height, pot, green] of [[-0.24, -0.08, 0.95, '#e5533d', '#4f9a57'], [0.2, -0.16, 0.62, '#f5b81c', '#3f8f45'], [0.08, 0.24, 0.34, '#2f6fd6', '#62b862']]) {
      batch.turned(x, 0, z, [[0.1, 0], [0.14, 0.2], [0.15, 0.2], [0.15, 0.24], [0.12, 0.24], [0, 0.22]], { colour: pot, finish: 'satin', sides: 14, smooth: false });
      batch.turned(x, 0.2, z, [[0.07, 0], [0.085, height * 0.5], [0.07, height * 0.9], [0.03, height], [0, height + 0.01]], { colour: green, finish: 'satin', sides: 10 });
      if (height > 0.5) for (const side of [-1, 1]) batch.pipe([[x, 0.2 + height * 0.45, z], [x + side * 0.15, 0.2 + height * 0.47, z], [x + side * 0.16, 0.2 + height * 0.75, z]], 0.04, { colour: green, finish: 'satin', sides: 8 });
      batch.sphere(x, 0.22 + height, z, 0.035, { colour: '#ff5fa2', finish: 'satin', sides: 8 });
    }
    eyes(batch, -0.24, 0.85, 0.005, 0.03, 0.014);
  },

  /** A lunch box for a giant. */
  tiffins(batch) {
    for (let i = 0; i < 4; i++) {
      batch.turned(0, 0.03 + i * 0.27, 0, [[0.27, 0], [0.29, 0.02], [0.29, 0.23], [0.31, 0.24], [0.31, 0.26]], { ...STEEL, sides: 22, smooth: false });
    }
    batch.turned(0, 1.11, 0, [[0.3, 0], [0.28, 0.05], [0.1, 0.09], [0, 0.09]], { ...STEEL, sides: 22 });
    for (const x of [-0.325, 0.325]) batch.box(x, 0.02, 0, 0.03, 1.22, 0.07, { colour: '#aeb4bb', finish: 'metal' });
    batch.pipe([[-0.325, 1.22, 0], [-0.2, 1.36, 0], [0.2, 1.36, 0], [0.325, 1.22, 0]], 0.02, { ...DARK, sides: 8 });
    batch.box(0, 0.62, 0.285, 0.2, 0.12, 0.02, { colour: '#e5533d', finish: 'gloss' });
  },

  boxes(batch) {
    const box = (x, y, z, w, h, d, turn) => batch.inside(x, y, z, turn, () => {
      batch.box(0, 0, 0, w, h, d, { colour: '#c79a63', bevel: 0.008 });
      batch.box(0, h, 0, w * 0.18, 0.003, d, { colour: '#e9d3a8', finish: 'gloss', bevel: 0 });
      batch.box(0, 0.001, 0, w * 0.18, h, d + 0.006, { colour: '#e9d3a8', finish: 'gloss', bevel: 0 });
    });
    box(-0.16, 0, -0.1, 0.5, 0.42, 0.45, 0.1);
    box(0.22, 0, 0.16, 0.38, 0.3, 0.36, -0.3);
    box(-0.14, 0.43, -0.08, 0.42, 0.34, 0.4, -0.18);
    box(-0.1, 0.78, -0.08, 0.3, 0.26, 0.3, 0.35);
    box(0.24, 0.31, 0.16, 0.24, 0.22, 0.24, 0.2);
  },

  safe(batch) {
    batch.box(0, 0.06, 0, 0.72, 0.86, 0.6, { colour: '#4d535e', finish: 'satin', bevel: 0.03 });
    for (const x of [-0.28, 0.28]) batch.box(x, 0, 0, 0.1, 0.07, 0.5, DARK);
    batch.box(0, 0.12, 0.3, 0.62, 0.74, 0.03, { colour: '#6b727e', finish: 'satin' });
    batch.inside(0.02, 0.52, 0.33, 0, () => { batch.cylinder(0, 0, 0, 0.1, 0.03, { ...STEEL, sides: 18 }); for (let i = 0; i < 3; i++) batch.bar([0, 0.04, 0], [Math.cos(i * 2.1) * 0.15, 0.04, Math.sin(i * 2.1) * 0.15], 0.012, STEEL); }, { x: Math.PI / 2 });
    // Bubble wrap round the middle
    for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) batch.sphere(-0.33 + i * 0.094, 0.64 + row * 0.085, 0.335, 0.036, { colour: '#cfeaf5', finish: 'gloss', stretch: 1, sides: 6 });
  },

  megaphones(batch) {
    batch.cylinder(0, 0, 0, 0.22, 0.03, { ...DARK, sides: 16 });
    for (const [side, colour] of [[-1, '#e5533d'], [1, '#7a5fd0']]) {
      batch.bar([side * 0.04, 0.02, 0], [side * 0.24, 1.0, 0], 0.018, STEEL);
      batch.inside(side * 0.3, 1.05, 0, 0, () => {
        batch.turned(0, 0, 0, [[0.05, 0], [0.06, 0.1], [0.19, 0.34], [0.2, 0.35], [0.17, 0.34], [0, 0.16]], { colour, finish: 'gloss', sides: 18 });
        batch.cylinder(0, -0.05, 0, 0.06, 0.07, { ...WHITE, sides: 14 });
      }, { z: side * 1.35 });
    }
  },

  drums(batch) {
    batch.inside(0, 0.32, -0.02, 0, () => { batch.cylinder(0, -0.16, 0, 0.3, 0.32, { colour: '#8c2f39', finish: 'gloss', sides: 22 }); batch.cylinder(0, 0.16, 0, 0.29, 0.012, { ...WHITE, sides: 22 }); batch.ring(0, 0.17, 0, 0.3, 0.014, { ...STEEL, sides: 22, tube: 5 }); }, { x: Math.PI / 2 });
    for (const x of [-0.3, 0.3]) { batch.cylinder(x, 0.62, 0.02, 0.14, 0.14, { colour: '#8c2f39', finish: 'gloss', sides: 16 }); batch.cylinder(x, 0.76, 0.02, 0.135, 0.01, { ...WHITE, sides: 16 }); batch.bar([x, 0.62, 0.02], [x * 0.5, 0.55, 0], 0.012, STEEL); }
    batch.cylinder(0.36, 0, -0.26, 0.012, 1.15, { ...STEEL, sides: 6 });
    batch.turned(0.36, 1.15, -0.26, [[0.2, 0], [0.08, 0.025], [0.03, 0.04], [0, 0.04]], { ...GOLD, sides: 18 });
    // A pillow inside, because of the neighbours
    batch.box(0, 0.2, 0.17, 0.34, 0.24, 0.06, { ...WHITE, finish: 'fabric', bevel: 0.03 });
  },

  planes(batch) {
    batch.cylinder(0, 0, 0, 0.24, 0.03, { ...DARK, sides: 18 });
    batch.cylinder(0, 0.03, 0, 0.014, 0.85, { ...STEEL, sides: 6 });
    const plane = (x, y, z, size, turn, tilt) => batch.inside(x, y, z, turn, () => {
      const wing = (side) => batch.add({
        positions: [0, 0, 0.6, side * 0.38, 0.06, -0.4, 0, 0, -0.4, 0, 0, 0.6, 0, -0.14, -0.4, 0, 0, -0.4].map((value) => value * size),
        normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, side, 0, 0, side, 0, 0, side, 0, 0],
        indices: [0, 1, 2, 0, 2, 1, 3, 4, 5, 3, 5, 4],
      }, { ...WHITE, shade: 1 });
      wing(1);
      wing(-1);
    }, { x: tilt });
    plane(0, 0.95, 0, 1, 0.5, -0.25);
    plane(-0.25, 0.5, 0.2, 0.35, 2.2, -0.1);
    plane(0.28, 0.66, -0.15, 0.3, -1.1, -0.3);
  },

  snail(batch) {
    const skin = { colour: '#d8b48a', finish: 'satin' };
    batch.turned(0, 0, 0, [[0.4, 0], [0.38, 0.05], [0, 0.06]], { colour: '#8ed081', finish: 'fabric', sides: 20 });
    batch.pipe([[0, 0.12, -0.34], [0, 0.13, 0], [0, 0.16, 0.2], [0, 0.36, 0.3]], [0.05, 0.1, 0.1, 0.075], { ...skin, sides: 10 });
    batch.sphere(0, 0.4, 0.31, 0.09, { ...skin, sides: 10 });
    for (const x of [-0.04, 0.04]) { batch.bar([x, 0.45, 0.33], [x * 1.6, 0.58, 0.36], 0.01, skin); batch.sphere(x * 1.6, 0.6, 0.36, 0.024, { ...WHITE, sides: 7 }); }
    eyes(batch, 0, 0.605, 0.38, 0.064, 0.012);
    batch.inside(0, 0.36, -0.06, Math.PI / 2, () => { for (let i = 0; i < 3; i++) batch.ring(0, 0, 0, 0.2 - i * 0.075, 0.075 - i * 0.014, { colour: ['#7a4fb5', '#a27fd6', '#7a4fb5'][i], finish: 'gloss', sides: 18, tube: 7 }); }, { x: Math.PI / 2 });
    batch.inside(0, 0.6, -0.08, 0.2, () => { batch.box(0, 0, 0, 0.26, 0.17, 0.02, WHITE); batch.bar([-0.12, 0.16, 0.014], [0, 0.07, 0.014], 0.005, { colour: '#e5533d' }); batch.bar([0.12, 0.16, 0.014], [0, 0.07, 0.014], 0.005, { colour: '#e5533d' }); });
  },

  umbrellas(batch) {
    batch.cylinder(0, 0, 0, 0.2, 0.04, { ...DARK, sides: 16 });
    batch.cylinder(0, 0.04, 0, 0.015, 1.3, { ...STEEL, sides: 7 });
    batch.turned(0, 1.02, 0, [[0.44, 0], [0.4, 0.1], [0.24, 0.24], [0.04, 0.3], [0, 0.3]], { colour: '#2f6fd6', finish: 'satin', sides: 8 });
    batch.turned(0, 1.015, 0, [[0.0, 0.28], [0.22, 0.22], [0.4, 0.08], [0.44, 0]], { colour: '#1d4fa5', finish: 'matte', sides: 8 });
    batch.turned(0.22, 0, 0.18, [[0.1, 0], [0.12, 0.4], [0.1, 0.4], [0.09, 0.03], [0, 0.03]], { colour: '#8a5a30', finish: 'satin', sides: 12, smooth: false });
    ['#e5533d', '#f5b81c', '#1f9e93'].forEach((colour, i) => { const x = 0.17 + i * 0.05; batch.turned(x, 0.1, 0.18, [[0.01, 0], [0.032, 0.3], [0.012, 0.5]], { colour, finish: 'satin', sides: 7 }); batch.bar([x, 0.6, 0.18], [x, 0.72, 0.18], 0.009, WOOD); });
  },

  /** A telephone line. */
  coconuts(batch) {
    for (const x of [-0.32, 0.32]) {
      batch.cylinder(x, 0, 0, 0.1, 0.03, { ...DARK, sides: 12 });
      batch.cylinder(x, 0.03, 0, 0.022, 0.92, { ...WOOD, sides: 8 });
      batch.sphere(x, 1.04, 0, 0.12, { colour: '#6b4630', finish: 'fabric', sides: 12 });
      batch.cylinder(x, 1.02, 0.085, 0.06, 0.02, { ...WHITE, sides: 10 });
      for (const [dx, dy] of [[-0.03, 0.05], [0.03, 0.05], [0, 0.01]]) batch.sphere(x + dx, 1.04 + dy, 0.112, 0.012, { ...DARK, sides: 6 });
    }
    batch.pipe([[-0.22, 1.04, 0], [0, 0.9, 0], [0.22, 1.04, 0]], 0.007, { ...WHITE, sides: 5 });
    batch.box(0, 0.86, 0, 0.1, 0.06, 0.02, { colour: '#e5533d', finish: 'gloss' });
  },

  elephant(batch) {
    const y = stand(batch, 1.0, '#e8d9b5');
    batch.ring(0, y - 0.02, 0, 0.32, 0.015, { ...GOLD, sides: 20, tube: 5 });
    const skin = { colour: '#8fa0b3', finish: 'satin' };
    for (const x of [-0.045, 0.045]) for (const z of [-0.05, 0.05]) batch.cylinder(x, y, z, 0.022, 0.07, { ...skin, sides: 8 });
    batch.sphere(0, y + 0.12, -0.01, 0.085, { ...skin, sides: 12 });
    batch.sphere(0, y + 0.17, 0.09, 0.06, { ...skin, sides: 10 });
    for (const side of [-1, 1]) batch.sphere(side * 0.07, y + 0.18, 0.07, 0.045, { ...skin, sides: 8 });
    batch.pipe([[0, y + 0.16, 0.14], [0, y + 0.1, 0.18], [0, y + 0.07, 0.2], [0, y + 0.1, 0.23]], [0.02, 0.015, 0.012, 0.01], { ...skin, sides: 7 });
    eyes(batch, 0, y + 0.185, 0.145, 0.025, 0.007);
    batch.box(0, 0.55, 0.305, 0.26, 0.1, 0.02, { ...GOLD });
  },

  /** Three enormous keys to sit on. */
  keys(batch, { print }) {
    [['keyDelete', 0, 0, 0.5, '#e5533d'], ['keyAlt', 0.02, 0.34, 0.44, '#4d535e'], ['keyCtrl', -0.03, 0.66, 0.4, '#4d535e']].forEach(([name, x, y, size, colour], i) => {
      batch.inside(x, y, 0, [0.15, -0.2, 0.1][i], () => {
        batch.box(0, 0, 0, size + 0.16, 0.12, size + 0.16, { ...DARK, bevel: 0.03 });
        batch.box(0, 0.12, 0, size + 0.06, 0.18, size + 0.06, { colour, finish: 'satin', bevel: 0.04 });
        print(name, 0, 0.21, size / 2 + 0.034, size * 0.7, 'front');
        if (i === 2) print(name, 0, 0.302, 0, size * 0.7, 'up');
      });
    });
  },

  kettle(batch) {
    batch.cylinder(0, 0, 0, 0.3, 0.07, { ...DARK, sides: 20 });
    batch.turned(0, 0.07, 0, [[0.27, 0], [0.31, 0.1], [0.3, 0.3], [0.2, 0.52], [0.13, 0.56], [0, 0.57]], { colour: '#e5533d', finish: 'gloss', sides: 20 });
    batch.sphere(0, 0.68, 0, 0.045, { ...DARK, finish: 'gloss', sides: 10 });
    batch.pipe([[0.26, 0.28, 0], [0.38, 0.38, 0], [0.43, 0.55, 0]], [0.06, 0.045, 0.03], { colour: '#e5533d', finish: 'gloss', sides: 10 });
    batch.pipe([[-0.24, 0.48, 0], [-0.4, 0.52, 0], [-0.43, 0.32, 0], [-0.3, 0.18, 0]], 0.03, { ...DARK, sides: 8 });
  },

  signpost(batch) {
    batch.cylinder(0, 0, 0, 0.16, 0.04, { ...DARK, sides: 14 });
    batch.cylinder(0, 0.04, 0, 0.03, 1.4, { ...WOOD, sides: 10 });
    ['#e5533d', '#f5b81c', '#1f9e93', '#2f6fd6'].forEach((colour, i) => {
      const y = 1.28 - i * 0.2;
      const width = 0.44 - (i % 2) * 0.08;
      batch.box(-width / 2 + 0.06, y, 0.035, width, 0.13, 0.025, { colour, finish: 'satin' });
      batch.add({
        positions: [-width + 0.06, y, 0.048, -width - 0.04, y + 0.065, 0.048, -width + 0.06, y + 0.13, 0.048], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], indices: [0, 2, 1, 0, 1, 2],
      }, { colour });
    });
  },

  samosa(batch) {
    const y = stand(batch, 0.46, '#8c2f39');
    batch.turned(0, y, 0, [[0.36, 0], [0.37, 0.05], [0.33, 0.16], [0.16, 0.5], [0.03, 0.66], [0, 0.66]], { colour: '#d99a45', finish: 'satin', sides: 3, smooth: false });
    batch.pipe([[-0.24, y + 0.08, 0.14], [0, y + 0.06, 0.2], [0.24, y + 0.08, 0.14]], 0.02, { colour: '#b87a2e', sides: 6 });
    batch.sphere(0.3, y + 0.06, 0.2, 0.06, { colour: '#4fa653', finish: 'gloss', sides: 9, stretch: 0.5 });
  },

  yogaPrinter(batch) {
    batch.box(0, 0, 0.02, 0.6, 0.015, 0.84, { colour: '#8b6fd0', finish: 'fabric', bevel: 0.005 });
    batch.box(0, 0.06, -0.05, 0.44, 0.26, 0.4, { colour: '#eceae4', finish: 'satin', bevel: 0.03 });
    batch.box(0, 0.3, -0.08, 0.42, 0.06, 0.34, { colour: '#3a3e48', finish: 'satin', bevel: 0.015 });
    // It sits cross-legged and breathes out one page.
    for (const side of [-1, 1]) batch.pipe([[side * 0.12, 0.05, 0.1], [side * 0.3, 0.05, 0.18], [side * 0.05, 0.05, 0.3]], 0.035, { colour: '#3a3e48', finish: 'satin', sides: 8 });
    batch.box(0, 0.14, 0.24, 0.2, 0.004, 0.2, { colour: '#ffffff', bevel: 0 });
    for (const x of [-0.09, 0.09]) batch.bar([x - 0.03, 0.24, 0.155], [x + 0.03, 0.24, 0.155], 0.008, DARK);
    batch.cylinder(0.34, 0, 0.3, 0.04, 0.09, { ...WHITE, sides: 10 });
    batch.sphere(0.34, 0.13, 0.3, 0.018, { colour: '#ffb347', finish: 'glow', stretch: 1.7, sides: 7 });
  },

  duck(batch) {
    const yellow = { colour: '#ffd21f', finish: 'gloss' };
    batch.sphere(0, 0.3, -0.03, 0.34, { ...yellow, stretch: 0.82, sides: 18 });
    batch.sphere(0, 0.7, 0.1, 0.21, { ...yellow, sides: 16 });
    batch.box(0, 0.62, 0.32, 0.16, 0.05, 0.14, { colour: '#f08a24', finish: 'gloss', bevel: 0.02 });
    eyes(batch, 0, 0.76, 0.285, 0.085, 0.026);
    for (const side of [-1, 1]) batch.sphere(side * 0.3, 0.34, -0.06, 0.13, { ...yellow, stretch: 0.8, sides: 10 });
    // Lawyers wear ties.
    batch.box(0, 0.24, 0.31, 0.07, 0.24, 0.02, { colour: '#8c2f39', finish: 'satin' });
    batch.box(0, 0.47, 0.285, 0.05, 0.05, 0.03, { colour: '#8c2f39', finish: 'satin' });
  },

  glitter(batch) {
    batch.box(0, 0, 0, 0.56, 0.36, 0.56, { colour: '#c79a63', bevel: 0.01 });
    for (let i = 0; i < 46; i++) {
      const [angle, r] = [i * 2.4, 0.03 + (i % 9) * 0.045];
      batch.box(Math.cos(angle) * r, 0.34 + (0.4 - r) * 0.28 + (i % 4) * 0.012, Math.sin(angle) * r, 0.03, 0.03, 0.03, { colour: ['#ff5fa2', '#ffd45e', '#58b4e8', '#9bffb0', '#c03dff'][i % 5], finish: 'glow', bevel: 0.002 });
    }
    batch.sphere(0, 0.92, 0, 0.18, { colour: '#dfe6ee', finish: 'metal', sides: 12 });
    batch.bar([0, 1.1, 0], [0, 1.5, 0], 0.005, DARK);
    for (let i = 0; i < 9; i++) batch.box(-0.36 + (i * 0.37) % 0.74, 0.004, -0.36 + (i * 0.23) % 0.74, 0.03, 0.006, 0.03, { colour: ['#ff5fa2', '#ffd45e', '#58b4e8'][i % 3], finish: 'glow', bevel: 0 });
  },

  car(batch) {
    const red = { colour: '#d62828', finish: 'gloss' };
    batch.box(0, 0.12, 0, 0.5, 0.2, 0.84, { ...red, bevel: 0.06 });
    batch.box(0, 0.3, -0.06, 0.42, 0.2, 0.42, { ...red, bevel: 0.07 });
    batch.box(0, 0.33, -0.06, 0.43, 0.12, 0.34, { colour: '#bfe3f2', finish: 'gloss', bevel: 0.03 });
    for (const x of [-0.25, 0.25]) for (const z of [-0.26, 0.27]) batch.inside(x, 0.11, z, 0, () => { batch.cylinder(0, -0.04, 0, 0.11, 0.08, { ...DARK, sides: 14 }); batch.cylinder(0, -0.045, 0, 0.05, 0.09, { ...STEEL, sides: 10 }); }, { z: Math.PI / 2 });
    for (const x of [-0.16, 0.16]) batch.sphere(x, 0.25, 0.41, 0.05, { colour: '#fff6d8', finish: 'softGlow', sides: 9 });
    // The moustache that gave the company its name
    for (const side of [-1, 1]) batch.pipe([[0, 0.17, 0.44], [side * 0.11, 0.16, 0.46], [side * 0.2, 0.18, 0.44], [side * 0.26, 0.25, 0.42]], [0.035, 0.045, 0.028, 0.008], { colour: '#2b1b16', finish: 'satin', sides: 8 });
  },

  goat(batch) {
    for (const [x, z, r] of [[-0.22, 0, 0.17], [0.2, 0.06, 0.18], [0, -0.18, 0.18], [0.02, 0.2, 0.16], [0, 0.02, 0.2]]) batch.sphere(x, r * 0.7, z, r, { ...WHITE, finish: 'fabric', stretch: 0.8, sides: 11 });
    const fur = { colour: '#f3ead8', finish: 'fabric' };
    for (const x of [-0.07, 0.07]) for (const z of [-0.14, 0.13]) batch.cylinder(x, 0.24, z, 0.026, 0.28, { ...fur, sides: 7 });
    batch.sphere(0, 0.6, 0, 0.16, { ...fur, stretch: 0.85, sides: 12 });
    batch.sphere(0, 0.59, -0.1, 0.13, { ...fur, sides: 10 });
    batch.pipe([[0, 0.64, 0.1], [0, 0.78, 0.18]], 0.06, { ...fur, sides: 9 });
    batch.box(0, 0.76, 0.27, 0.13, 0.13, 0.22, { ...fur, bevel: 0.05 });
    eyes(batch, 0, 0.855, 0.31, 0.055, 0.014);
    for (const side of [-1, 1]) { batch.pipe([[side * 0.035, 0.88, 0.2], [side * 0.06, 1.02, 0.14], [side * 0.05, 1.06, 0.04]], [0.018, 0.014, 0.005], { colour: '#8a7a66', finish: 'satin', sides: 7 }); batch.box(side * 0.11, 0.82, 0.19, 0.1, 0.03, 0.05, { ...fur, bevel: 0.012 }); }
    batch.turned(0, 0.68, 0.33, [[0, 0], [0.024, 0.08], [0.03, 0.1]], { ...WHITE, sides: 7 });
  },

  balloons(batch) {
    batch.box(0, 0, 0, 0.4, 0.3, 0.4, { colour: '#7a3ff2', finish: 'satin', bevel: 0.015 });
    batch.box(0, 0.001, 0, 0.07, 0.303, 0.406, { ...GOLD, bevel: 0.002 });
    batch.box(0, 0.001, 0, 0.406, 0.303, 0.07, { ...GOLD, bevel: 0.002 });
    [[0, 1.5, 0, '#e5533d'], [-0.2, 1.3, 0.06, '#f5b81c'], [0.2, 1.34, -0.04, '#2f6fd6'], [0.05, 1.18, 0.2, '#1f9e93'], [-0.08, 1.24, -0.18, '#ff5fa2']].forEach(([x, y, z, colour]) => {
      batch.sphere(x, y, z, 0.15, { colour, finish: 'gloss', stretch: 1.18, sides: 12 });
      batch.bar([0, 0.3, 0], [x, y - 0.17, z], 0.004, { ...WHITE, sides: 4 });
    });
  },

  pigeons(batch) {
    batch.cylinder(0, 0, 0, 0.18, 0.04, { ...DARK, sides: 14 });
    batch.cylinder(0, 0.04, 0, 0.03, 0.9, { ...WOOD, sides: 9 });
    batch.box(0, 0.92, 0, 0.42, 0.34, 0.34, { ...WHITE, bevel: 0.01 });
    for (const side of [-1, 1]) batch.inside(side * 0.13, 1.3, 0, 0, () => batch.box(0, 0, 0, 0.34, 0.03, 0.42, { colour: '#e5533d', finish: 'satin' }), { z: side * -0.75 });
    batch.sphere(0, 1.1, 0.165, 0.065, { ...DARK, sides: 10, stretch: 1 });
    const pigeon = (x, y, z, turn) => batch.inside(x, y, z, turn, () => {
      const grey = { colour: '#8f98a8', finish: 'satin' };
      batch.sphere(0, 0.07, 0, 0.065, { ...grey, sides: 9 });
      batch.sphere(0, 0.065, -0.06, 0.045, { ...grey, sides: 7 });
      batch.sphere(0, 0.145, 0.05, 0.036, { colour: '#5f7f78', finish: 'gloss', sides: 8 });
      batch.bar([0, 0.14, 0.08], [0, 0.135, 0.105], 0.007, { colour: '#f08a24', sides: 5 });
      eyes(batch, 0, 0.155, 0.072, 0.02, 0.006);
    });
    pigeon(0.06, 1.42, 0, 0.3);
    pigeon(-0.28, 1.27, 0.12, -0.6);
    pigeon(0.26, 0, 0.26, 2.4);
  },

  jars(batch) {
    [[-0.22, -0.06, 0.62, '#4f9a45'], [0.2, -0.12, 0.5, '#c0392b'], [0.02, 0.24, 0.38, '#8a5a30']].forEach(([x, z, height, colour]) => {
      batch.turned(x, 0, z, [[0.15, 0], [0.17, 0.03], [0.17, height * 0.8], [0.12, height * 0.95], [0.12, height]], { colour, finish: 'gloss', sides: 18 });
      batch.cylinder(x, height, z, 0.135, 0.07, { ...GOLD, sides: 18 });
      batch.box(x, height * 0.3, z + 0.16, 0.18, height * 0.34, 0.025, { ...WHITE, bevel: 0.008 });
      batch.bar([x - 0.04, height * 0.47, z + 0.176], [x + 0.04, height * 0.47, z + 0.176], 0.008, { colour });
    });
  },
};

import * as THREE from 'three';
import { JOINT, isDark, shade } from './CharacterFactory.js';

/** Collars, ties, jackets, skirts and other details on top of the plain body. */
export function dressUp(body, figure) {
  const { look } = figure;
  TOPS[look.top](body, figure);
  if (look.bottom === 'skirt') skirt(body, figure, 0.4, 0.175);
  if (look.bottom === 'longSkirt') skirt(body, figure, 0.1, 0.165);
  if (look.bottom === 'jeans' || look.bottom === 'trousers') belt(body, figure);
  if (look.bottom === 'lowered') loweredTrousers(body, figure);
  if (look.lanyard) (look.top === 'openBlazer' ? managerBadge : lanyard)(body, figure);
}

/** A strip of cloth lying on the torso. `path` holds [x, y] points. Wide strips need more `columns` to follow the chest. */
function band(body, figure, path, width, colour, { lift = 0.008, finish = 'fabric', back = false, bone = null, columns = 3 } = {}) {
  const points = [];
  const steps = path.length;
  for (let i = 0; i < steps; i++) {
    const [x, y] = path[i];
    const [ax, ay] = path[Math.max(0, i - 1)];
    const [bx, by] = path[Math.min(steps - 1, i + 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / length, (bx - ax) / length];
    const half = (Array.isArray(width) ? width[i] : width) / 2;
    points.push(Array.from({ length: columns }, (_, c) => {
      const aside = 1 - (2 * c) / (columns - 1);
      return figure.onTorso(x + nx * half * aside, y + ny * half * aside, lift + 0.003 * (1 - Math.abs(aside)), back);
    }));
  }
  body.cloth(points.map((row) => row.map((point) => new THREE.Vector3(...point))), { colour, finish, boneAt: (y) => bone ?? torsoBone(y) });
}

const torsoBone = (y) => (y > 1.02 ? 'chest' : y > 0.94 ? [['spine', 0.35], ['chest', 0.65]] : y > 0.86 ? [['spine', 0.85], ['chest', 0.15]] : y > 0.79 ? [['hips', 0.4], ['spine', 0.6]] : 'hips');


function collar(body, figure, colour, size = 1) {
  for (const sign of [1, -1]) {
    body.block({ x: sign * 0.037, y: 1.186, z: 0.062, w: 0.052 * size, h: 0.046 * size, d: 0.016, bone: 'chest', colour, tilt: { x: -0.5, y: sign * 0.42, z: sign * -0.6 }, finish: 'fabric' });
  }
  body.loft([{ y: 1.18, z: -0.004, rx: 0.073, rz: 0.069, bone: 'chest' }, { y: 1.216, z: -0.006, rx: 0.062, rz: 0.061, bone: [['chest', 0.5], ['neck', 0.5]] }], { sides: figure.sides, colour, open: true });
}

/** Around the neck, but not in front of the throat. */
function openCollar(body, figure, colour) {
  const rows = [[1.17, 0.098, 0.086], [1.2, 0.076, 0.072], [1.224, 0.066, 0.064]].map(([y, rx, rz]) => Array.from({ length: figure.sides + 1 }, (_, i) => {
    const angle = 0.72 + (i / figure.sides) * (Math.PI * 2 - 1.44);
    return new THREE.Vector3(Math.sin(angle) * rx, y, Math.cos(angle) * rz - 0.005);
  }));
  body.cloth(rows, { colour, boneAt: (y) => (y > 1.21 ? [['chest', 0.6], ['neck', 0.4]] : 'chest') });
  // The two leaves, from the neck down to their points.
  for (const sign of [1, -1]) {
    const neck = [[0.044, 1.224, 0.049], [0.056, 1.214, 0.05], [0.07, 1.196, 0.05]];
    const leaf = [[0.034, 0.078, 1.182], [0.031, 0.079, 1.166], [0.033, 0.079, 1.15], [0.039, 0.078, 1.132], [0.049, 0.075, 1.115], [0.064, 0.07, 1.1]];
    const rows = leaf.map(([from, to, y]) => [0, 0.5, 1].map((t) => figure.onTorso(from + (to - from) * t, y - t * 0.004, 0.02)));
    body.cloth([neck, ...rows].map((row) => row.map(([x, y, z]) => new THREE.Vector3(sign * x, y, z))), { colour, boneAt: () => 'chest' });
  }
}

function buttons(body, figure, colour, from = 1.1, to = 0.8, count = 5) {
  for (let i = 0; i < count; i++) {
    const [x, y, z] = figure.onTorso(0, from + ((to - from) * i) / (count - 1), 0.011);
    body.blob({ x, y, z, rx: 0.0065, ry: 0.0065, rz: 0.004, bone: torsoBone(y), sides: 8, rings: 4, colour, finish: 'satin' });
  }
}

function tie(body, figure, colour, lift = 0.013) {
  const [, , z] = figure.onTorso(0, 1.13, lift);
  body.block({ x: 0, y: 1.16, z: z + 0.004, w: 0.032, h: 0.034, d: 0.022, bone: 'chest', colour, finish: 'satin' });
  band(body, figure, [[0, 1.15], [0, 1.06], [0, 0.99], [0, 0.92], [0, 0.88], [0, 0.862]], [0.026, 0.036, 0.046, 0.052, 0.05, 0.006], colour, { lift, finish: 'satin' });
}

/** Open jacket front: shirt in the middle, lapels on both sides. */
function jacket(body, figure, { shirt, lapel, buttonColour }) {
  band(body, figure, [[0, 1.175], [0, 1.08], [0, 1.0], [0, 0.93], [0, 0.89]], [0.12, 0.1, 0.068, 0.03, 0.004], shirt, { lift: 0.004 });
  jacketFront(body, figure, [[0.066, 1.178], [0.062, 1.09], [0.045, 1.02], [0.02, 0.94], [0.006, 0.89]], [0.03, 0.058, 0.046, 0.028, 0.012], lapel);
  jacketTail(body, figure);
  for (const y of [0.87, 0.81]) { const [x, by, z] = figure.onTorso(0.012, y, 0.012); body.blob({ x, y: by, z, rx: 0.0095, ry: 0.0095, rz: 0.005, bone: torsoBone(y), sides: 8, rings: 4, colour: buttonColour, finish: 'satin' }); }
}

/** Lapels along the given path, and two pockets. */
function jacketFront(body, figure, path, widths, lapel) {
  for (const sign of [1, -1]) {
    band(body, figure, path.map(([x, y]) => [sign * x, y]), widths, lapel, { lift: 0.012 });
    band(body, figure, [[sign * 0.1, 0.83], [sign * 0.1, 0.815]], [0.075, 0.075], lapel, { lift: 0.011 });
  }
}

/** The jacket ends below the hips. */
function jacketTail(body, figure) {
  const { look, sides, build, belly } = figure;
  const wide = 1 + (build - 1) * 0.72;
  body.loft([
    { y: 0.78, rx: 0.158 * wide, rz: 0.122 * wide + belly * 0.09, z: belly * 0.1, bone: [['hips', 0.8], ['spine', 0.2]], squash: 0.9 },
    { y: 0.7, rx: 0.162 * wide, rz: 0.124 * wide + belly * 0.05, z: belly * 0.06, bone: 'hips', squash: 0.9 },
    { y: 0.625, rx: 0.168 * wide, rz: 0.128 * wide + belly * 0.03, z: belly * 0.04, bone: (x) => [['hips', 0.72], [x > 0 ? 'legL' : 'legR', 0.28]], squash: 0.9 },
  ], { sides: sides + 4, colour: look.topColour, open: true });
}

const TOPS = {
  shirt(body, figure) {
    const { look } = figure;
    const line = shade(look.topColour, isDark(look.topColour) ? 1.5 : 0.86);
    collar(body, figure, shade(look.topColour, 1.04));
    band(body, figure, [[0, 1.13], [0, 1.0], [0, 0.88], [0, 0.76]], 0.022, line, { lift: 0.004 });
    buttons(body, figure, '#ffffff');
    band(body, figure, [[0.082, 1.075], [0.082, 1.02]], 0.062, line, { lift: 0.005 });
    if (look.tie) tie(body, figure, look.tie);
  },

  suit(body, figure) {
    const { look } = figure;
    collar(body, figure, look.accent);
    jacket(body, figure, { shirt: look.accent, lapel: shade(look.topColour, 1.55), buttonColour: '#d9a441' });
    if (look.tie) tie(body, figure, look.tie, 0.01);
    // A folded handkerchief, because he is the boss.
    const [x, y, z] = figure.onTorso(0.098, 1.055, 0.01);
    body.block({ x, y, z, w: 0.036, h: 0.03, d: 0.01, bone: 'chest', colour: '#c1121f', tilt: { y: 0.45, z: 0.12 } });
  },

  blazer(body, figure) {
    const { look } = figure;
    collar(body, figure, look.accent, 0.9);
    jacket(body, figure, { shirt: look.accent, lapel: shade(look.topColour, isDark(look.topColour) ? 1.6 : 0.8), buttonColour: isDark(look.topColour) ? '#d9a441' : '#ffffff' });
  },

  /** Worn open over a shirt without a tie. The top button is open, too. */
  openBlazer(body, figure) {
    const { look } = figure;
    const shirt = look.accent;
    openCollar(body, figure, shade(shirt, 1.05));
    band(body, figure, [[0, 1.184], [0, 1.158], [0, 1.125], [0, 1.06], [0, 0.98], [0, 0.9], [0, 0.85], [0, 0.81]], [0.14, 0.14, 0.138, 0.13, 0.112, 0.08, 0.05, 0.006], shirt, { lift: 0.004, columns: 7 });
    band(body, figure, [[0, 1.2], [0, 1.184], [0, 1.158], [0, 1.125], [0, 1.1]], [0.1, 0.1, 0.07, 0.03, 0.003], look.skin, { lift: 0.0075, finish: 'satin', columns: 5 });
    buttons(body, figure, '#ffffff', 1.095, 0.9, 3);
    jacketFront(body, figure, [[0.07, 1.178], [0.0715, 1.09], [0.063, 1.0], [0.048, 0.92], [0.026, 0.85], [0.008, 0.805]], [0.03, 0.062, 0.05, 0.036, 0.022, 0.01], shade(look.topColour, 1.7));
    jacketTail(body, figure);
    const [x, y, z] = figure.onTorso(0.008, 0.8, 0.012);
    body.blob({ x, y, z, rx: 0.0095, ry: 0.0095, rz: 0.005, bone: torsoBone(y), sides: 8, rings: 4, colour: shade(look.topColour, 2.4), finish: 'satin' });
  },

  hoodie(body, figure) {
    const { look } = figure;
    // The hood lies folded behind the neck.
    body.loft([
      { y: 1.13, z: -0.04, rx: 0.135, rz: 0.1, bone: 'chest' }, { y: 1.178, z: -0.045, rx: 0.13, rz: 0.108, bone: 'chest' },
      { y: 1.222, z: -0.05, rx: 0.105, rz: 0.095, bone: 'chest' }, { y: 1.226, z: -0.045, rx: 0.075, rz: 0.07, bone: 'chest' },
    ], { sides: figure.sides, colour: shade(look.topColour, 0.88) });
    band(body, figure, [[-0.09, 0.815], [0, 0.815], [0.09, 0.815]], 0.085, shade(look.topColour, 0.86), { lift: 0.012 });
    for (const sign of [1, -1]) {
      const [x, y, z] = figure.onTorso(sign * 0.028, 1.12, 0.012);
      body.strand([[x, y + 0.02, z - 0.004], [x * 1.1, y - 0.04, z + 0.008], [x * 1.05, y - 0.095, z + 0.006]], 0.0045, { bone: 'chest', colour: look.accent, sides: 5 });
    }
    band(body, figure, [[-0.045, 1.0], [0, 1.0], [0.045, 1.0]], 0.05, look.accent, { lift: 0.006 });
    hem(body, figure, shade(look.topColour, 0.82));
  },

  tshirt(body, figure) {
    const { look } = figure;
    body.loft([{ y: 1.186, z: 0.0, rx: 0.08, rz: 0.072, bone: 'chest' }, { y: 1.206, z: 0.0, rx: 0.064, rz: 0.061, bone: 'chest' }], { sides: figure.sides, colour: look.accent, open: true });
    // Printed on the chest: a square bracket smile :]
    const [, y, z] = figure.onTorso(0, 1.03, 0.007);
    for (const sign of [1, -1]) body.blob({ x: sign * 0.024, y: y + 0.02, z, rx: 0.0085, ry: 0.0105, rz: 0.003, bone: 'chest', sides: 8, rings: 4, colour: look.accent });
    band(body, figure, [[-0.042, 1.005], [-0.018, 0.99], [0.018, 0.99], [0.042, 1.005]], 0.011, look.accent, { lift: 0.007 });
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const x = JOINT[`arm${side}`].x + sign * figure.armOffset;
      body.loft([{ x, y: 0.978, rx: 0.062, rz: 0.064, bone: `arm${side}` }, { x, y: 0.958, rx: 0.062, rz: 0.064, bone: `arm${side}` }], { sides: figure.sides, colour: look.accent });
    }
  },

  sweater(body, figure) {
    const { look } = figure;
    body.loft([{ y: 1.18, z: 0, rx: 0.084, rz: 0.076, bone: 'chest' }, { y: 1.216, z: 0, rx: 0.066, rz: 0.064, bone: [['chest', 0.6], ['neck', 0.4]] }], { sides: figure.sides, colour: shade(look.topColour, 0.86), open: true });
    for (const y of [1.035, 0.985]) ring(body, figure, y, 0.018, look.accent);
    hem(body, figure, shade(look.topColour, 0.82));
  },

  /** Sleeveless sweater over a shirt. */
  vest(body, figure) {
    const { look } = figure;
    collar(body, figure, look.accent);
    band(body, figure, [[0, 1.175], [0, 1.1], [0, 1.05], [0, 1.0], [0, 0.985]], [0.1, 0.078, 0.05, 0.016, 0.002], look.accent, { lift: 0.005 });
    for (const sign of [1, -1]) band(body, figure, [[sign * 0.056, 1.172], [sign * 0.04, 1.08], [sign * 0.018, 1.012], [0, 0.982]], 0.014, shade(look.topColour, 0.72), { lift: 0.009 });
    if (look.tie) tieTop(body, figure, look.tie);
    hem(body, figure, shade(look.topColour, 0.75));
    for (const y of [0.93, 0.86]) for (let i = -2; i <= 2; i++) { const [x, py, z] = figure.onTorso(i * 0.05, y, 0.004); body.block({ x, y: py, z, w: 0.026, h: 0.026, d: 0.008, bone: torsoBone(y), colour: shade(look.topColour, 1.25), tilt: { z: Math.PI / 4 } }); }
  },

  /** Long tunic with a decorated hem. */
  kurta(body, figure) {
    const { look, sides } = figure;
    const wide = 1 + (figure.build - 1) * 0.72;
    const tail = (y, rx, rz, legShare) => ({ y, rx: rx * wide, rz: rz * wide, bone: (x) => [['hips', 1 - legShare], [x > 0 ? 'legL' : 'legR', legShare]], squash: 0.9 });
    body.loft([tail(0.8, 0.156, 0.124, 0), tail(0.7, 0.166, 0.13, 0.15), tail(0.58, 0.176, 0.138, 0.5), tail(0.46, 0.186, 0.146, 0.75)], { sides: sides + 4, colour: look.topColour });
    body.loft([tail(0.482, 0.187, 0.147, 0.72), tail(0.452, 0.189, 0.149, 0.77)], { sides: sides + 4, colour: look.accent, open: true });
    body.loft([{ y: 1.18, z: 0, rx: 0.076, rz: 0.071, bone: 'chest' }, { y: 1.21, z: 0, rx: 0.062, rz: 0.061, bone: 'chest' }], { sides, colour: look.accent, open: true });
    band(body, figure, [[0, 1.14], [0, 1.06], [0, 0.98], [0, 0.95]], [0.034, 0.034, 0.034, 0.01], look.accent, { lift: 0.006 });
    buttons(body, figure, shade(look.topColour, 0.8), 1.11, 0.99, 3);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const x = JOINT[`arm${side}`].x + sign * figure.armOffset;
      body.loft([{ x, y: 0.805, rx: 0.0535, rz: 0.055, bone: `fore${side}` }, { x, y: 0.776, rx: 0.0545, rz: 0.056, bone: `fore${side}` }], { sides, colour: look.accent });
    }
  },

  saree(body, figure) {
    const { look } = figure;
    // The cloth goes from the left hip over the right shoulder and hangs down behind.
    const front = [[0.15, 0.77], [0.11, 0.86], [0.05, 0.95], [-0.02, 1.03], [-0.075, 1.09], [-0.1, 1.135]];
    band(body, figure, front, [0.12, 0.17, 0.18, 0.165, 0.13, 0.11], look.accent, { lift: 0.014 });
    band(body, figure, front.map(([x, y]) => [x + 0.004, y + 0.002]), [0.095, 0.142, 0.152, 0.138, 0.104, 0.086], look.topColour, { lift: 0.02 });
    band(body, figure, [[-0.1, 1.135], [-0.095, 1.05], [-0.085, 0.94], [-0.08, 0.83], [-0.08, 0.72]], [0.11, 0.13, 0.14, 0.15, 0.155], look.accent, { lift: 0.02, back: true });
    body.block({ x: -0.1, y: 1.176, z: 0, w: 0.1, h: 0.022, d: 0.17, bone: 'chest', colour: look.accent, tilt: { z: 0.34 } });
  },

  uniform(body, figure) {
    const { look } = figure;
    collar(body, figure, look.accent);
    band(body, figure, [[0, 1.13], [0, 1.0], [0, 0.88], [0, 0.76]], 0.024, look.accent, { lift: 0.004 });
    buttons(body, figure, '#ffffff');
    for (const x of [-0.082, 0.082]) { band(body, figure, [[x, 1.07], [x, 1.015]], 0.062, look.accent, { lift: 0.006 }); }
    const [x, y, z] = figure.onTorso(0.082, 1.09, 0.012);
    body.block({ x, y, z, w: 0.05, h: 0.018, d: 0.006, bone: 'chest', colour: '#f5b81c', tilt: { y: 0.4 } });
  },
};

function tieTop(body, figure, colour) {
  const [, , z] = figure.onTorso(0, 1.13, 0.01);
  body.block({ x: 0, y: 1.16, z: z + 0.004, w: 0.03, h: 0.032, d: 0.02, bone: 'chest', colour, finish: 'satin' });
  band(body, figure, [[0, 1.15], [0, 1.07], [0, 1.02]], [0.024, 0.032, 0.022], colour, { lift: 0.009, finish: 'satin' });
}

/** A coloured stripe all around the torso. */
function ring(body, figure, y, height, colour, lift = 0.0035) {
  const rows = [y + height / 2, y - height / 2].map((at) => {
    const { rx, rz, z } = figure.torsoAt(at);
    return { y: at, rx: rx + lift, rz: rz + lift, z, bone: torsoBone(at), squash: 0.87 };
  });
  body.loft(rows, { sides: figure.sides + 4, colour, open: true });
}

const hem = (body, figure, colour) => ring(body, figure, 0.72, 0.045, colour, 0.005);

function belt(body, figure) {
  const { look } = figure;
  if (['kurta', 'saree', 'hoodie', 'sweater', 'tshirt', 'suit', 'blazer', 'openBlazer'].includes(look.top)) return;
  ring(body, figure, 0.725, 0.034, '#2b1b12', 0.004);
  const [x, y, z] = figure.onTorso(0, 0.725, 0.007);
  body.block({ x, y, z, w: 0.042, h: 0.034, d: 0.01, bone: 'hips', colour: '#d9a441', finish: 'metal' });
}

function skirt(body, figure, bottom, width) {
  const { look, sides } = figure;
  const wide = 1 + (figure.build - 1) * 0.72;
  const steps = 5;
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const y = 0.79 + (bottom - 0.79) * t;
    const legShare = Math.min(0.85, t * 1.15);
    const shinShare = y < 0.36 ? Math.min(0.75, (0.36 - y) * 3.4) : 0;
    return {
      y,
      rx: (0.15 + (width - 0.15) * Math.min(1, t * 1.6)) * wide,
      rz: (0.117 + (width * 0.8 - 0.117) * Math.min(1, t * 1.6)) * wide,
      bone: (x) => {
        const side = x > 0 ? 'L' : 'R';
        const legs = legShare * (1 - shinShare);
        return [['hips', 1 - legShare], [`leg${side}`, legs], [`shin${side}`, legShare * shinShare]];
      },
      squash: 0.94,
    };
  });
  body.loft(rings, { sides: sides + 4, colour: look.bottomColour });
}

/** On the toilet: trousers in folds around the ankles, and plain white underpants. */
function loweredTrousers(body, figure) {
  const { look, sides, build, belly } = figure;
  const wide = 1 + (build - 1) * 0.72;
  const cotton = { sides, colour: '#f4f3ee', finish: 'fabric' };
  body.loft([
    { y: 0.6, rx: 0.09 * wide, rz: 0.088 * wide, bone: 'hips' },
    { y: 0.65, rx: 0.146 * wide, rz: 0.114 * wide, bone: 'hips', squash: 0.9 },
    { y: 0.74, rx: 0.151 * wide, rz: 0.115 * wide + belly * 0.05, z: belly * 0.05, bone: 'hips', squash: 0.9 },
  ], cotton);
  for (const side of ['L', 'R']) {
    const { x } = JOINT[`leg${side}`];
    const [leg, shin, foot] = [`leg${side}`, `shin${side}`, `foot${side}`];
    const thick = 1 + (build - 1) * 0.45;
    body.loft([
      { x: x * 0.98, y: 0.705, rx: 0.073 * thick, rz: 0.085 * thick, bone: [['hips', 0.55], [leg, 0.45]] },
      { x, y: 0.62, rx: 0.078 * thick, rz: 0.086 * thick, bone: [['hips', 0.12], [leg, 0.88]] },
      { x, y: 0.56, rx: 0.073 * thick, rz: 0.081 * thick, bone: leg },
    ], cotton);

    const fold = (y, size, bone) => [[0.028, 0.84], [0, 1], [-0.028, 0.86]].map(([up, share]) => ({ x, y: y + up, z: 0.012, rx: size * share, rz: size * share * 1.12, bone }));
    body.loft(fold(0.185, 0.068, shin), { sides, colour: shade(look.bottomColour, 1.06) });
    body.loft(fold(0.14, 0.08, shin), { sides, colour: shade(look.bottomColour, 0.9) });
    body.loft(fold(0.095, 0.09, [[shin, 0.6], [foot, 0.4]]), { sides, colour: look.bottomColour });
  }
  // One waistband goes around both ankles.
  const ankle = (x) => (x > 0 ? 'shinL' : 'shinR');
  body.loft([
    { y: 0.2, z: 0.02, rx: 0.155, rz: 0.088, bone: ankle, squash: 0.85 },
    { y: 0.165, z: 0.022, rx: 0.16, rz: 0.094, bone: ankle, squash: 0.85 },
  ], { sides: sides + 4, colour: shade(look.bottomColour, 0.8), open: true });
}

/** The badge of somebody who wants it to be read: a coloured top, a picture of the building, name and title. */
function managerBadge(body, figure) {
  const { lanyard: colour } = figure.look;
  for (const sign of [1, -1]) band(body, figure, [[sign * 0.056, 1.176], [sign * 0.036, 1.09], [sign * 0.005, 1.0]], 0.013, colour, { lift: 0.0105, finish: 'satin' });
  const [x, y, z] = figure.onTorso(0, 0.95, 0.014);
  const part = (dx, dy, w, h, paint, lift = 0.0035) => body.block({ x: x + dx, y: y + dy, z: z + lift, w, h, d: 0.005, bone: [['spine', 0.4], ['chest', 0.6]], colour: paint, finish: 'satin' });
  part(0, 0.046, 0.014, 0.018, '#b9bec6', 0.001);
  part(0, 0, 0.06, 0.08, '#ffffff', 0);
  part(0, 0.0215, 0.06, 0.037, colour, 0.0012);
  for (const [dx, h] of [[-0.011, 0.014], [0, 0.022], [0.011, 0.016]]) part(dx, 0.01 + h / 2, 0.009, h, '#ffffff');
  for (const [dy, w] of [[-0.011, 0.034], [-0.024, 0.042]]) part(0, dy, w, 0.007, '#26305a', 0.002);
}

function lanyard(body, figure) {
  const { lanyard: colour } = figure.look;
  for (const sign of [1, -1]) band(body, figure, [[sign * 0.058, 1.172], [sign * 0.036, 1.05], [sign * 0.008, 0.945]], 0.012, colour, { lift: 0.011 });
  const [x, y, z] = figure.onTorso(0, 0.91, 0.014);
  body.block({ x, y, z, w: 0.055, h: 0.072, d: 0.006, bone: 'spine', colour: '#ffffff', finish: 'satin' });
  body.block({ x, y: y + 0.012, z: z + 0.002, w: 0.026, h: 0.03, d: 0.006, bone: 'spine', colour: '#8fcdf0' });
}

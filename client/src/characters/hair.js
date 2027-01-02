import * as THREE from 'three';
import { createDice } from '../world/canvas.js';
import { HEAD, shade } from './CharacterFactory.js';

/** Hair, beards and hats. Every style starts from a cap that follows the shape of the head. */
export function styleHair(body, figure) {
  const { look } = figure;
  const paint = { bone: 'head', colour: look.hairColour, finish: 'satin' };
  const dice = createDice(look.hairColour.length * 97 + look.hair.length * 13 + Math.round((look.height ?? 1) * 100));
  HAIR[look.hair]?.(body, figure, paint, dice);
  if (look.beard) BEARDS[look.beard](body, figure, paint);
  if (look.cap) cap(body, look);
  if (look.headset) headset(body, look);
}

/** The scalp. `forehead`, `sides` and `back` say how far down it reaches (-1 … 1). */
function scalp(body, figure, paint, { forehead = 0.5, sides = 0.05, back = -0.42, thickness = 0.014, keep = null } = {}) {
  const round = [22, 24, 26][figure.detail];
  const edge = (d) => {
    if (d.z < 0) return sides + (back - sides) * Math.min(1, -d.z * 1.25);
    const front = Math.max(0, d.z) ** 0.8;
    return sides + (forehead - sides) * Math.min(1, front * 1.35);
  };
  body.blob({
    ...paint, y: HEAD.y + 0.006, z: -0.006, rx: HEAD.rx + thickness, ry: HEAD.ry + thickness, rz: HEAD.rz + thickness,
    sides: round, rings: Math.round(round * 0.7), ...sunkEdge(figure.headShape, keep ?? ((d) => d.y > edge(d))),
  });
}

/** Lets the edge of a shell sink into the head, which gives a soft hairline. */
function sunkEdge(shape, keep) {
  return { keep, shape: (d) => shape(d) * (keep(d) ? 1 : 0.88) };
}

/** A point on the head in a direction given by two angles (degrees). */
function onHead(around, up, lift = 0) {
  const [a, u] = [(around * Math.PI) / 180, (up * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(u) * (HEAD.rx + lift), HEAD.y + Math.sin(u) * (HEAD.ry + lift), Math.cos(a) * Math.cos(u) * (HEAD.rz + lift)];
}

function lock(body, paint, from, to, radius, bend = 0.4) {
  const middle = from.map((value, i) => (value + to[i]) / 2);
  const out = [middle[0], middle[1] - HEAD.y, middle[2]];
  const length = Math.hypot(...out) || 1;
  const gap = Math.hypot(...from.map((value, i) => to[i] - value));
  const pushed = middle.map((value, i) => value + (out[i] / length) * gap * bend * 0.5);
  body.strand([from, pushed, to], [radius, radius * 0.92, radius * 0.25], { ...paint, sides: 7 });
}

/** Short hair with a clean line all around: over the forehead, above the ears, and down to the neck. With the grooves of a wide comb. */
function combedBack(body, figure, paint) {
  const columns = [48, 72, 96][figure.detail];
  const rows = [[0, -0.014], [0.05, 0.004], [0.16, 0.014], [0.4, 0.024], [0.72, 0.028], [1, 0.024]];
  // Higher at the temples than in the middle of the forehead. Behind the ears it goes down to the neck.
  const hairline = (around) => {
    const away = Math.abs(around) / 100;
    return away < 1 ? 56 + 30 * away ** 1.6 - 72 * away ** 3.4 : 14 - 53 * THREE.MathUtils.smoothstep(away, 1, 1.52);
  };
  body.cloth(rows.map(([t, lift]) => Array.from({ length: columns + 1 }, (_, c) => {
    const around = -180 + (c / columns) * 360;
    const start = hairline(around + 4);
    const groove = Math.abs(Math.sin((c / 4) * Math.PI));
    return new THREE.Vector3(...onHead(around, start + (90 - start) * t, lift * (0.72 + groove * 0.42)));
  })), { ...paint, boneAt: () => 'head' });
}

/** A long lock that follows a soft curve through all its points, thickest in the upper half. */
function tress(body, paint, points, radius, { steps = 9, sides = 7, tip = 0.1 } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))).getPoints(steps).map((point) => point.toArray());
  const thickness = path.map((_, i) => { const t = i / steps; return radius * (t < 0.3 ? 0.62 + (t / 0.3) * 0.38 : 1 - (1 - tip) * ((t - 0.3) / 0.7) ** 1.7); });
  body.strand(path, thickness, { ...paint, sides });
}

/**
 * The locks of swept-back hair: [thickness, ...points], every point as [around, up, lift].
 * From the parting over the top, and down to where the barber stopped: above the ears. Minus is the own right side.
 */
const SWEPT_LOCKS = [
  // His right.
  [0.029, [-8, 63, 0.006], [-24, 69, 0.034], [-46, 58, 0.038], [-63, 40, 0.028], [-72, 25, 0.018]],
  [0.03, [-11, 68, 0.01], [-36, 72, 0.038], [-66, 57, 0.038], [-84, 35, 0.026], [-92, 17, 0.014]],
  [0.03, [-9, 73, 0.012], [-54, 75, 0.038], [-92, 56, 0.035], [-108, 30, 0.024], [-114, 9, 0.012]],
  [0.03, [-7, 78, 0.014], [-80, 78, 0.036], [-120, 55, 0.032], [-132, 27, 0.022], [-136, -6, 0.004]],
  [0.019, [-30, 59, 0.004], [-43, 56, 0.024], [-57, 43, 0.024], [-67, 28, 0.014]],
  // His left.
  [0.03, [0, 64, 0.006], [18, 71, 0.038], [44, 62, 0.042], [66, 44, 0.032], [78, 28, 0.024]],
  [0.03, [2, 69, 0.01], [34, 74, 0.04], [68, 59, 0.039], [88, 37, 0.028], [97, 18, 0.018]],
  [0.03, [0, 74, 0.012], [52, 77, 0.038], [94, 57, 0.035], [111, 31, 0.024], [117, 9, 0.012]],
  [0.03, [-2, 79, 0.014], [80, 79, 0.036], [121, 55, 0.032], [134, 27, 0.022], [138, -6, 0.004]],
  [0.019, [28, 60, 0.004], [42, 58, 0.026], [58, 45, 0.026], [70, 29, 0.016]],
  // Behind.
  [0.031, [-60, 84, 0.02], [-142, 65, 0.032], [-152, 32, 0.026], [-154, 0, 0.014], [-154, -28, -0.004]],
  [0.031, [60, 84, 0.02], [142, 65, 0.032], [153, 32, 0.026], [155, 0, 0.014], [155, -28, -0.004]],
  [0.033, [0, 88, 0.02], [176, 66, 0.032], [170, 31, 0.026], [171, -2, 0.014], [170, -32, -0.004]],
  [0.032, [0, 86, 0.02], [-170, 63, 0.032], [-171, 28, 0.026], [-171, -4, 0.014], [-172, -32, -0.004]],
  // Two wet strands that escaped the comb.
  [0.0046, [10, 62, 0.02], [25, 57, 0.046], [37, 43, 0.044], [42, 29, 0.026]],
  [0.004, [15, 63, 0.02], [33, 55, 0.05], [47, 38, 0.044], [51, 22, 0.026]],
];

const HAIR = {
  short(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.56, sides: 0.1, back: -0.36 });
    for (let i = -3; i <= 3; i++) lock(body, paint, onHead(i * 13, 62, 0.012), onHead(i * 12 + 6, 42, 0.012), 0.024, 0.5);
  },

  side(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.55, sides: 0.08, back: -0.38 });
    for (let i = 0; i < 8; i++) {
      const start = onHead(-38 + i * 3, 66 - i * 2.5, 0.02);
      lock(body, paint, start, onHead(12 + i * 7, 48 - i * 3.4, 0.022), 0.033, 0.55);
    }
    lock(body, paint, onHead(-40, 60, 0.014), onHead(-58, 32, 0.012), 0.025, 0.4);
  },

  spiky(body, figure, paint, dice) {
    scalp(body, figure, paint, { forehead: 0.52, sides: 0.12, back: -0.34 });
    for (const [up, count, length] of [[42, 9, 0.055], [60, 8, 0.075], [78, 5, 0.085]]) {
      for (let i = 0; i < count; i++) {
        const around = -100 + (i / (count - 1)) * 200 + dice.range(-6, 6);
        const from = onHead(around, up, -0.006);
        const to = onHead(around * 0.86, Math.min(88, up + 17), length + dice.range(-0.01, 0.016));
        body.strand([from, from.map((value, k) => value * 0.45 + to[k] * 0.55), to], [0.034, 0.022, 0.003], { ...paint, sides: 6 });
      }
    }
  },

  messy(body, figure, paint, dice) {
    scalp(body, figure, paint, { forehead: 0.52, sides: 0.04, back: -0.46, thickness: 0.018 });
    for (let i = 0; i < (figure.fine ? 30 : 16); i++) {
      const around = dice.range(-170, 170);
      const up = dice.range(34, 82);
      lock(body, paint, onHead(around, up, 0.01), onHead(around + dice.range(-34, 34), up - dice.range(16, 34), 0.026), dice.range(0.02, 0.03), dice.range(0.3, 0.9));
    }
  },

  curly(body, figure, paint, dice) {
    scalp(body, figure, paint, { forehead: 0.5, sides: 0.02, back: -0.42 });
    const count = figure.fine ? 46 : 26;
    for (let i = 0; i < count; i++) {
      const up = 88 - (i / count) * 74;
      const around = i * 137.5;
      const facing = Math.cos((around * Math.PI) / 180);
      if (facing > 0.35 && up < 36) continue;
      const [x, y, z] = onHead(around, up, 0.022);
      const r = dice.range(0.031, 0.043);
      body.blob({ ...paint, x, y, z, rx: r, ry: r, rz: r, sides: 8, rings: 6, colour: shade(paint.colour, dice.range(0.92, 1.25)) });
    }
  },

  /** A proud ring of hair and three strands that try to cover the rest. */
  balding(body, figure, paint) {
    scalp(body, figure, paint, { keep: (d) => d.y > -0.4 && d.y < 0.4 && (d.z < 0.12 || Math.abs(d.x) > 0.86), thickness: 0.017 });
    for (let i = 0; i < 4; i++) {
      const z = 0.05 - i * 0.034;
      const top = HEAD.y + HEAD.ry + 0.004 - i * 0.004;
      body.strand([[-0.15, HEAD.y + 0.088, z], [-0.085, top - 0.03, z + 0.008], [0, top + 0.002, z + 0.01], [0.09, top - 0.032, z + 0.004]], [0.006, 0.0055, 0.0045, 0.002], { ...paint, sides: 5 });
    }
  },

  /** Short, and combed back with a little too much gel. */
  swept(body, figure, paint, dice) {
    const steps = [5, 7, 9][figure.detail];
    combedBack(body, figure, paint);
    for (const [radius, ...stops] of SWEPT_LOCKS) {
      if (radius < 0.01 && !figure.fine) continue;
      // Without shiny materials the locks need different colours, or nobody can tell them apart.
      const colour = shade(paint.colour, dice.range(0.75, figure.fine ? 1.6 : 3.4));
      tress(body, { ...paint, colour }, stops.map((stop) => onHead(...stop)), radius, { steps, sides: radius < 0.01 ? 5 : 7, tip: 0.22 });
    }
    for (const sign of [1, -1]) body.strand([onHead(sign * 88, 32, -0.002), onHead(sign * 84, 16, -0.009), onHead(sign * 81, 1, -0.01), onHead(sign * 79, -11, -0.012)], [0.022, 0.016, 0.011, 0.004], { ...paint, sides: 7 });
  },

  long(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.52, sides: -0.15, back: -0.8, thickness: 0.017 });
    parting(body, paint);
    body.loft([
      { y: 1.5, z: -0.1, rx: 0.13, rz: 0.075, bone: 'head' },
      { y: 1.4, z: -0.118, rx: 0.168, rz: 0.08, bone: 'head' },
      { y: 1.28, z: -0.118, rx: 0.172, rz: 0.072, bone: [['head', 0.75], ['neck', 0.25]] },
      { y: 1.16, z: -0.128, rx: 0.158, rz: 0.056, bone: [['head', 0.35], ['neck', 0.25], ['chest', 0.4]] },
      { y: 1.05, z: -0.137, rx: 0.12, rz: 0.04, bone: 'chest' },
      { y: 1.0, z: -0.135, rx: 0.06, rz: 0.02, bone: 'chest' },
    ], { sides: figure.sides, colour: paint.colour, finish: 'satin' });
    for (const sign of [1, -1]) {
      body.strand([[sign * 0.115, 1.53, 0.075], [sign * 0.176, 1.44, 0.058], [sign * 0.185, 1.32, 0.036], [sign * 0.168, 1.2, 0.032]], [0.03, 0.033, 0.03, 0.01], { ...paint, bone: 'head', sides: 7 });
    }
  },

  bob(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.5, sides: -0.2, back: -0.75, thickness: 0.018 });
    body.loft([
      { y: 1.52, z: -0.055, rx: 0.15, rz: 0.115, bone: 'head' },
      { y: 1.42, z: -0.05, rx: 0.194, rz: 0.142, bone: 'head' },
      { y: 1.32, z: -0.048, rx: 0.2, rz: 0.14, bone: 'head' },
      { y: 1.255, z: -0.055, rx: 0.176, rz: 0.12, bone: 'head' },
    ], { sides: figure.sides + 4, colour: paint.colour, finish: 'satin' });
    for (let i = -4; i <= 4; i++) lock(body, paint, onHead(i * 9, 72, 0.018), onHead(i * 14, 37, 0.017), 0.027, 0.5);
  },

  pony(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.55, sides: 0.0, back: -0.5 });
    parting(body, paint);
    body.blob({ x: 0, y: 1.53, z: -0.17, rx: 0.028, ry: 0.034, rz: 0.028, bone: 'head', sides: 9, rings: 6, colour: figure.look.accent, finish: 'satin' });
    body.strand([[0, 1.53, -0.16], [0, 1.545, -0.215], [0, 1.47, -0.262], [0, 1.35, -0.26], [0, 1.24, -0.235]], [0.026, 0.045, 0.056, 0.047, 0.008], { ...paint, sides: 10 });
  },

  bun(body, figure, paint) {
    scalp(body, figure, paint, { forehead: 0.54, sides: 0.0, back: -0.5 });
    parting(body, paint);
    body.blob({ ...paint, x: 0, y: 1.568, z: -0.128, rx: 0.072, ry: 0.066, rz: 0.066, sides: 14, rings: 9, shape: (d) => 1 + Math.sin(Math.atan2(d.y, d.x) * 3 + d.z * 5) * 0.05 });
    body.strand(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * 0.047, 1.55 + Math.sin(a) * 0.034, -0.092 - Math.sin(a) * 0.032]; }), 0.008, { bone: 'head', colour: figure.look.accent, sides: 5 });
  },
};

/** Hair combed to both sides of a parting. */
function parting(body, paint) {
  for (const sign of [1, -1]) {
    for (let i = 0; i < 4; i++) lock(body, paint, onHead(sign * (-6 + i * 5), 73 - i * 3, 0.014), onHead(sign * (38 + i * 13), 40 - i * 7, 0.018), 0.03, 0.55);
  }
}

const BEARDS = {
  /** A darker jaw, painted just above the skin. */
  stubble(body, figure, paint) {
    jaw(body, figure, { ...paint, colour: figure.skin, finish: 'satin' }, 0.0012, 0.8);
  },
  beard(body, figure, paint) {
    jaw(body, figure, paint, 0.012);
    BEARDS.moustache(body, figure, paint, 0.75);
  },
  /** Just a dab of beard under the lower lip. */
  soulPatch(body, figure, paint) {
    const [x, y, z] = figure.onFace(0, 1.299, -0.001);
    // Its upper edge follows the lip.
    body.blob({ ...paint, x, y, z, rx: 0.029, ry: 0.0185, rz: 0.0085, sides: 16, rings: 9, tilt: { x: 0.5 }, shape: (d) => (d.y > 0 ? 1 - d.y * 0.2 * (1 - Math.abs(d.x)) : 1 - Math.abs(d.x * d.y) * 0.22) });
  },
  moustache(body, figure, paint, size = 1) {
    for (const sign of [1, -1]) {
      body.strand([[0, 1.357, 0.169], [sign * 0.026, 1.358, 0.171], [sign * 0.052, 1.349, 0.157], [sign * 0.068 * (0.8 + size * 0.2), 1.358 + size * 0.006, 0.142]], [0.008 * size, 0.0145 * size, 0.0105 * size, 0.003], { ...paint, sides: 7 });
    }
  },
};

function jaw(body, figure, paint, thickness, tone = 1) {
  const round = [22, 24, 26][figure.detail];
  body.blob({
    ...paint, colour: tone < 1 ? shade(paint.colour, tone) : paint.colour,
    y: HEAD.y - 0.001, rx: HEAD.rx + thickness, ry: HEAD.ry + thickness, rz: HEAD.rz + thickness, sides: round + 6, rings: Math.round(round * 0.9),
    // Leaves the mouth, the cheeks and the neck free.
    ...sunkEdge(figure.headShape, (d) => d.y < -0.36 + Math.abs(d.x) ** 2 * 0.5 && d.z > -0.1 && d.y > -0.97 && !(Math.abs(d.x) < 0.27 && d.y > -0.58 && d.z > 0.4)),
  });
}

function cap(body, look) {
  const cloth = { bone: 'head', colour: look.cap, finish: 'fabric' };
  body.blob({ ...cloth, y: HEAD.y + 0.028, z: -0.008, rx: HEAD.rx + 0.022, ry: HEAD.ry + 0.012, rz: HEAD.rz + 0.024, sides: 20, rings: 12, keep: (d) => d.y > 0.33 });
  body.loft([{ y: 1.488, z: -0.006, rx: 0.186, rz: 0.186, bone: 'head' }, { y: 1.522, z: -0.006, rx: 0.186, rz: 0.186, bone: 'head' }], { sides: 20, colour: shade(look.cap, 0.8), open: true });
  body.blob({ ...cloth, colour: shade(look.cap, 0.8), y: 1.494, z: 0.166, rx: 0.12, ry: 0.012, rz: 0.075, sides: 16, rings: 6, tilt: { x: 0.18 } });
}

function headset(body, look) {
  const plastic = { bone: 'head', colour: look.headset, finish: 'satin' };
  body.strand(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * 0.198, 1.41 + Math.sin(a) * 0.215, -0.012]; }), 0.011, { ...plastic, sides: 6 });
  for (const sign of [1, -1]) body.blob({ ...plastic, x: sign * 0.193, y: 1.4, z: -0.006, rx: 0.023, ry: 0.044, rz: 0.044, sides: 12, rings: 7 });
  body.strand([[0.196, 1.38, 0.01], [0.182, 1.33, 0.09], [0.085, 1.312, 0.176]], 0.0055, { ...plastic, sides: 5 });
  body.blob({ ...plastic, x: 0.075, y: 1.312, z: 0.182, rx: 0.014, ry: 0.011, rz: 0.011, sides: 8, rings: 5 });
}

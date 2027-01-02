import * as THREE from 'three';
import { BodyBuilder } from './BodyBuilder.js';
import { dressUp } from './outfits.js';
import { styleHair } from './hair.js';
import { colourOf } from '../world/GeometryBatch.js';

/**
 * The skeleton: name → [parent, x, y, z] in metres, relative to the parent.
 * Characters are bound standing straight with their arms down, looking towards +z.
 * L is the character's own left side (+x).
 */
export const SKELETON = {
  root: [null, 0, 0, 0],
  hips: ['root', 0, 0.72, 0],
  spine: ['hips', 0, 0.12, 0],
  chest: ['spine', 0, 0.16, 0],
  neck: ['chest', 0, 0.18, 0],
  head: ['neck', 0, 0.06, 0],
  armL: ['chest', 0.174, 0.12, 0],
  foreL: ['armL', 0, -0.25, 0],
  handL: ['foreL', 0, -0.22, 0],
  armR: ['chest', -0.174, 0.12, 0],
  foreR: ['armR', 0, -0.25, 0],
  handR: ['foreR', 0, -0.22, 0],
  legL: ['hips', 0.086, -0.04, 0],
  shinL: ['legL', 0, -0.32, 0],
  footL: ['shinL', 0, -0.29, 0],
  legR: ['hips', -0.086, -0.04, 0],
  shinR: ['legR', 0, -0.32, 0],
  footR: ['shinR', 0, -0.29, 0],
  eyeL: ['head', 0.064, 0.2, 0.135],
  eyeR: ['head', -0.064, 0.2, 0.135],
  lidL: ['head', 0.064, 0.246, 0.137],
  lidR: ['head', -0.064, 0.246, 0.137],
  browL: ['head', 0.066, 0.272, 0.153],
  browR: ['head', -0.066, 0.272, 0.153],
  smile: ['head', 0, 0.092, 0.156],
  mouth: ['head', 0, 0.09, 0.152],
};
export const BONE_NAMES = Object.keys(SKELETON);

/** Where every bone sits in the bind pose. */
export const JOINT = {};
for (const [name, [parent, x, y, z]] of Object.entries(SKELETON)) {
  const from = parent ? JOINT[parent] : { x: 0, y: 0, z: 0 };
  JOINT[name] = { x: from.x + x, y: from.y + y, z: from.z + z };
}

/** Under a skirt, and above trousers that lie around the ankles. */
const BARE_LEGS = new Set(['skirt', 'longSkirt', 'lowered']);

const geometries = new Map();

/** Creates the body for a `look` from roster.js. Bodies are shared between equal characters. */
export function createBody(id, look, detail) {
  const key = `${id}:${detail}`;
  if (!geometries.has(key)) geometries.set(key, buildGeometry(look, detail));
  return geometries.get(key);
}

export function disposeBodies() {
  for (const geometry of geometries.values()) geometry.dispose();
  geometries.clear();
}

function buildGeometry(look, detail) {
  const body = new BodyBuilder(BONE_NAMES, detail);
  const figure = new Figure(look, detail);
  figure.legs(body);
  figure.torso(body);
  figure.arms(body);
  figure.head(body);
  styleHair(body, figure);
  dressUp(body, figure);
  return body.build();
}

/** Measurements and basic parts of one person. */
export class Figure {
  constructor(look, detail) {
    this.look = look;
    this.detail = detail;
    this.build = look.build ?? 1;
    this.sides = [9, 13, 16][detail];
    this.fine = detail > 0;
    /** Big people get rounder in front than at the sides. */
    this.belly = Math.max(0, this.build - 1.08);
    /** How far the arms sit further out than on an average body. */
    this.armOffset = 0.174 * (this.build - 1) * 0.55;
    this.skin = look.skin;
    this.topColour = look.topColour;
    const wide = 1 + (this.build - 1) * 0.72;
    const b = this.belly;
    /** The torso from the hem to the neck. */
    this.torsoRings = [
      { y: 0.7, rx: 0.15 * wide, rz: 0.112 * wide + b * 0.04, z: b * 0.05, bone: [['hips', 1]], squash: 0.9 },
      { y: 0.76, rx: 0.157 * wide, rz: 0.12 * wide + b * 0.09, z: b * 0.1, bone: [['hips', 0.9], ['spine', 0.1]], squash: 0.9 },
      { y: 0.83, rx: 0.152 * wide, rz: 0.12 * wide + b * 0.13, z: b * 0.14, bone: [['hips', 0.4], ['spine', 0.6]], squash: 0.9 },
      { y: 0.9, rx: 0.15 * wide, rz: 0.118 * wide + b * 0.11, z: b * 0.12, bone: [['spine', 0.8], ['chest', 0.2]], squash: 0.88 },
      { y: 0.98, rx: 0.16 * wide, rz: 0.12 * wide + b * 0.05, z: b * 0.06, bone: [['spine', 0.3], ['chest', 0.7]], squash: 0.86 },
      { y: 1.06, rx: 0.168 * wide, rz: 0.118 * wide, z: b * 0.02, bone: 'chest', squash: 0.84 },
      { y: 1.125, rx: 0.166 * wide, rz: 0.106 * wide, z: 0, bone: 'chest', squash: 0.86 },
      { y: 1.158, rx: 0.146 * wide, rz: 0.094 * wide, z: -0.002, bone: 'chest', squash: 0.92 },
      { y: 1.184, rx: 0.1 * wide, rz: 0.078, z: -0.002, bone: 'chest' },
      { y: 1.204, rx: 0.068, rz: 0.064, z: -0.003, bone: [['chest', 0.8], ['neck', 0.2]] },
    ];
    // Under an open collar there is a throat and not the top of a jacket.
    if (look.top === 'openBlazer') Object.assign(this.torsoRings.at(-1), { y: 1.196, rx: 0.036, rz: 0.036 });
  }

  /** Size of the torso at a height: { rx, rz, z }. */
  torsoAt(y) {
    const rings = this.torsoRings;
    for (let i = 1; i < rings.length; i++) {
      if (y > rings[i].y && i < rings.length - 1) continue;
      const [a, b] = [rings[i - 1], rings[i]];
      const t = THREE.MathUtils.clamp((y - a.y) / (b.y - a.y), 0, 1);
      return { rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t, z: a.z + (b.z - a.z) * t };
    }
    return rings.at(-1);
  }

  /** A point on the front (or back) of the torso, `lift` metres above the cloth. */
  onTorso(x, y, lift = 0.006, back = false) {
    const { rx, rz, z } = this.torsoAt(y);
    const side = Math.min(0.98, Math.abs(x) / rx);
    const depth = rz * (1 - side ** 2.3) ** (1 / 2.3) + lift;
    return [x, y, back ? z - depth : z + depth];
  }

  legs(body) {
    const { look, sides, build } = this;
    const thick = 1 + (build - 1) * 0.45;
    const isBare = BARE_LEGS.has(look.bottom);
    const colour = isBare ? look.skin : look.bottomColour;
    const finish = look.bottom === 'jeans' ? 'matte' : 'fabric';
    if (!isBare) {
      const wide = 1 + (build - 1) * 0.72;
      body.loft([
        { y: 0.625, rx: 0.085 * wide, rz: 0.08 * wide, bone: 'hips' },
        { y: 0.665, rx: 0.142 * wide, rz: 0.108 * wide, bone: 'hips', squash: 0.9 },
        { y: 0.74, rx: 0.149 * wide, rz: 0.113 * wide + this.belly * 0.05, z: this.belly * 0.05, bone: 'hips', squash: 0.9 },
        { y: 0.79, rx: 0.147 * wide, rz: 0.112 * wide + this.belly * 0.06, z: this.belly * 0.08, bone: [['hips', 0.7], ['spine', 0.3]], squash: 0.9 },
      ], { sides, colour: look.bottomColour, finish });
    }
    for (const side of ['L', 'R']) {
      const x = JOINT[`leg${side}`].x;
      const [leg, shin, foot] = [`leg${side}`, `shin${side}`, `foot${side}`];
      const cuff = isBare ? 0.036 : 0.056;
      const slim = isBare ? 0.72 : 1;
      body.loft([
        { x: x * 0.98, y: 0.705, rx: 0.07 * thick * slim, rz: 0.082 * thick * slim, bone: [['hips', 0.55], [leg, 0.45]] },
        { x, y: 0.62, rx: 0.08 * thick * slim, rz: 0.088 * thick * slim, bone: [['hips', 0.12], [leg, 0.88]] },
        { x, y: 0.5, rx: 0.07 * thick * slim, rz: 0.076 * thick * slim, bone: leg },
        { x, y: 0.41, rx: 0.062 * thick * slim, rz: 0.068 * thick * slim, bone: [[leg, 0.75], [shin, 0.25]] },
        { x, y: 0.36, rx: 0.06 * thick * slim, rz: 0.067 * thick * slim, z: 0.003, bone: [[leg, 0.5], [shin, 0.5]] },
        { x, y: 0.31, rx: 0.057 * thick * slim, rz: 0.063 * thick * slim, bone: [[leg, 0.25], [shin, 0.75]] },
        { x, y: 0.2, rx: 0.053 * slim, rz: 0.06 * slim, z: -0.004, bone: shin },
        { x, y: 0.085, rx: cuff, rz: cuff + 0.007, bone: shin },
        { x, y: 0.062, rx: cuff - 0.003, rz: cuff + 0.004, bone: [[shin, 0.7], [foot, 0.3]] },
      ], { sides, colour, finish: isBare ? 'satin' : finish });
      this.#shoe(body, x, foot);
    }
  }

  #shoe(body, x, bone) {
    const { shoes } = this.look;
    const flat = (d) => (d.y < -0.2 ? 0.93 : 1);
    body.blob({ x, y: 0.05, z: 0.04, rx: 0.053, ry: 0.047, rz: 0.112, bone, sides: this.sides, rings: 8, colour: shoes, finish: 'satin', shape: flat });
    body.block({ x, y: 0.012, z: 0.038, w: 0.1, h: 0.024, d: 0.216, bone, soft: 0.45, colour: isDark(shoes) ? '#17120f' : '#fafafa', finish: 'satin' });
    if (this.fine) for (const z of [0.045, 0.07]) body.strand([[x - 0.028, 0.092 - z * 0.12, z], [x, 0.1 - z * 0.12, z + 0.004], [x + 0.028, 0.092 - z * 0.12, z]], 0.0045, { bone, colour: isDark(shoes) ? '#4d4038' : '#c9ccd2', sides: 5 });
  }

  torso(body) {
    const { look, sides } = this;
    body.loft(this.torsoRings, { sides: sides + 4, colour: look.topColour });
    body.loft([
      { y: 1.13, rx: 0.056, rz: 0.054, z: -0.004, bone: 'chest' },
      { y: 1.19, rx: 0.05, rz: 0.05, z: -0.002, bone: [['chest', 0.3], ['neck', 0.7]] },
      { y: 1.27, rx: 0.05, rz: 0.05, z: 0, bone: [['neck', 0.4], ['head', 0.6]] },
    ], { sides, colour: look.skin, finish: 'satin' });
  }

  arms(body) {
    const { look, sides, build } = this;
    const thick = 1 + (build - 1) * 0.4;
    const sleeve = SLEEVE_END[look.top] ?? 0.66;
    const sleeveColour = look.top === 'vest' ? look.accent : look.topColour;
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const x = JOINT[`arm${side}`].x + sign * this.armOffset;
      const [arm, fore, hand] = [`arm${side}`, `fore${side}`, `hand${side}`];
      const at = (y) => (y > 0.95 ? arm : y > 0.9 ? [[arm, 0.8], [fore, 0.2]] : y > 0.85 ? [[arm, 0.5], [fore, 0.5]] : y > 0.8 ? [[arm, 0.15], [fore, 0.85]] : fore);
      const radius = (y) => THREE.MathUtils.lerp(0.039, 0.057, THREE.MathUtils.smoothstep(y, 0.66, 1.1)) * thick;
      // Sleeve
      const heights = [1.163, 1.154, 1.13, 1.09, 1.03, 0.96, 0.92, 0.88, 0.84, 0.78, 0.71, 0.66].filter((y) => y >= sleeve - 0.001);
      const loose = look.top === 'tshirt' || look.top === 'kurta' ? 1.14 : 1;
      body.loft(heights.map((y, i) => {
        const r = (i === 0 ? 0.02 : i === 1 ? 0.041 : radius(y)) * (i > 1 ? loose : 1);
        return { x, y, rx: r, rz: r * 1.04, bone: at(y) };
      }), { sides, colour: sleeveColour });
      if (sleeve <= 0.67 && look.top !== 'kurta') {
        const cuffColour = ['suit', 'blazer', 'openBlazer'].includes(look.top) ? look.accent : sleeveColour;
        body.loft([{ x, y: 0.672, rx: 0.043 * thick, rz: 0.044 * thick, bone: fore }, { x, y: 0.648, rx: 0.043 * thick, rz: 0.044 * thick, bone: fore }], { sides, colour: cuffColour });
      }
      // Bare arm
      if (sleeve > 0.67) {
        const bare = [sleeve + 0.03, 0.96, 0.92, 0.88, 0.84, 0.76, 0.67, 0.64].filter((y, i) => i === 0 || y < sleeve + 0.02);
        body.loft(bare.map((y) => ({ x, y, rx: radius(y) * 0.8, rz: radius(y) * 0.84, bone: at(y) })), { sides, colour: look.skin, finish: 'satin' });
      }
      this.#hand(body, x, sign, hand);
    }
  }

  #hand(body, x, sign, bone) {
    const { skin } = this.look;
    const paint = { bone, colour: skin, finish: 'satin' };
    body.blob({ ...paint, x, y: 0.612, z: 0.004, rx: 0.025, ry: 0.045, rz: 0.036, sides: 10, rings: 7 });
    if (this.fine) {
      for (let i = 0; i < 4; i++) {
        const z = 0.029 - i * 0.0175;
        const length = [0.048, 0.055, 0.052, 0.04][i];
        body.strand([[x, 0.588, z], [x - sign * 0.004, 0.578 - length * 0.5, z * 1.05], [x - sign * 0.013, 0.578 - length, z]], [0.0115, 0.0112, 0.0085], { ...paint, sides: 6 });
      }
    } else {
      body.blob({ ...paint, x: x - sign * 0.005, y: 0.565, z: 0.002, rx: 0.017, ry: 0.036, rz: 0.03, sides: 8, rings: 5 });
    }
    body.strand([[x - sign * 0.006, 0.628, 0.028], [x - sign * 0.012, 0.606, 0.05], [x - sign * 0.015, 0.584, 0.055]], [0.013, 0.012, 0.009], { ...paint, sides: 6 });
  }

  head(body) {
    const { look, fine } = this;
    const skin = { bone: 'head', colour: look.skin, finish: 'satin' };
    const round = [20, 22, 24][this.detail];
    const shape = look.face === 'lean' ? leanFace : roundFace;
    this.headShape = shape;
    body.blob({ ...skin, y: HEAD.y, rx: HEAD.rx, ry: HEAD.ry, rz: HEAD.rz, sides: round, rings: Math.round(round * 0.65), shape });
    body.blob({ ...skin, y: 1.385, z: 0.168, rx: 0.021, ry: 0.024, rz: 0.026, sides: 10, rings: 7 });
    for (const sign of [1, -1]) {
      body.blob({ ...skin, x: sign * 0.17, y: 1.395, z: -0.004, rx: 0.02, ry: 0.038, rz: 0.027, sides: 9, rings: 6, tilt: { z: sign * -0.12 } });
      const side = sign > 0 ? 'L' : 'R';
      const eye = JOINT[`eye${side}`];
      body.blob({ x: eye.x, y: eye.y, z: eye.z, rx: 0.036, ry: 0.043, rz: 0.028, bone: 'head', sides: 14, rings: 8, colour: '#ffffff', finish: 'gloss', tilt: { y: sign * 0.2 } });
      body.blob({ x: eye.x + sign * 0.003, y: eye.y - 0.002, z: eye.z + 0.0225, rx: 0.0195, ry: 0.0245, rz: 0.0095, bone: `eye${side}`, sides: 12, rings: 7, colour: '#2a1a12', finish: 'gloss', tilt: { y: sign * 0.2 } });
      body.blob({ x: eye.x + sign * 0.003 + 0.007, y: eye.y + 0.009, z: eye.z + 0.031, rx: 0.0062, ry: 0.0068, rz: 0.003, bone: `eye${side}`, sides: 8, rings: 5, colour: '#ffffff', finish: 'glow' });
      // The eyelid hangs from its bone and is stretched down to blink.
      const lid = JOINT[`lid${side}`];
      body.blob({ x: lid.x, y: lid.y - 0.0455, z: lid.z, rx: 0.0385, ry: 0.0465, rz: 0.0315, bone: `lid${side}`, sides: 14, rings: 8, colour: shade(look.skin, 0.93), finish: 'satin', tilt: { y: sign * 0.2 } });
      const brow = JOINT[`brow${side}`];
      const browColour = look.hair === 'balding' ? look.hairColour : shade(look.hairColour, 0.9);
      const thick = look.washroom === 'ladies' ? 0.0055 : 0.0082;
      if (look.brows === 'bold') body.strand([[brow.x - sign * 0.041, brow.y - 0.022, brow.z + 0.009], [brow.x - sign * 0.014, brow.y - 0.015, brow.z + 0.01], [brow.x + sign * 0.016, brow.y - 0.009, brow.z + 0.003], [brow.x + sign * 0.044, brow.y - 0.02, brow.z - 0.015]], [0.008, 0.0105, 0.009, 0.0025], { bone: `brow${side}`, colour: look.hairColour, sides: 7 });
      else body.strand([[brow.x - sign * 0.033, brow.y - 0.004, brow.z + 0.004], [brow.x, brow.y + 0.006, brow.z + 0.004], [brow.x + sign * 0.034, brow.y - 0.004, brow.z - 0.013]], [thick * 0.8, thick, thick * 0.55], { bone: `brow${side}`, colour: browColour, sides: 6 });
      if (look.earrings) body.blob({ x: sign * 0.178, y: 1.35, z: 0.004, r: 0.01, rx: 0.011, ry: 0.013, rz: 0.011, bone: 'head', sides: 8, rings: 6, colour: look.earrings, finish: 'metal' });
      if (fine && look.face !== 'lean') body.blob({ x: sign * 0.098, y: 1.352, z: 0.127, rx: 0.028, ry: 0.019, rz: 0.009, bone: 'head', sides: 12, rings: 7, colour: mix(look.skin, '#e2574c', 0.13), finish: 'satin', tilt: { y: sign * 0.7 } });
    }
    this.#mouth(body);
    if (look.glasses) this.#glasses(body);
  }

  #mouth(body) {
    const { smile, mouth } = JOINT;
    if (this.look.lips) this.#lips(body, this.look.lips);
    else body.strand([[-0.04, smile.y + 0.01, smile.z - 0.006], [-0.022, smile.y - 0.004, smile.z + 0.004], [0, smile.y - 0.009, smile.z + 0.008], [0.022, smile.y - 0.004, smile.z + 0.004], [0.04, smile.y + 0.01, smile.z - 0.006]], [0.0035, 0.0052, 0.0056, 0.0052, 0.0035], { bone: 'smile', colour: '#5b2420', sides: 6 });
    body.blob({ x: mouth.x, y: mouth.y, z: mouth.z, rx: 0.031, ry: 0.025, rz: 0.016, bone: 'mouth', sides: 14, rings: 8, colour: '#541a1c' });
    body.blob({ x: mouth.x, y: mouth.y - 0.011, z: mouth.z + 0.005, rx: 0.02, ry: 0.011, rz: 0.0125, bone: 'mouth', sides: 10, rings: 6, colour: '#e0697a', finish: 'satin' });
    body.blob({ x: mouth.x, y: mouth.y + 0.016, z: mouth.z + 0.006, rx: 0.021, ry: 0.006, rz: 0.0105, bone: 'mouth', sides: 10, rings: 5, colour: '#ffffff', finish: 'satin' });
  }

  /** Full, painted lips: closed on the bone of the smile, and a ring around the open mouth. */
  #lips(body, colour) {
    const { smile, mouth } = JOINT;
    const paint = { colour, finish: 'satin', sides: 8, canFlip: true };
    const line = (points) => points.map(([x, y, lift]) => this.onFace(x, smile.y + y, lift));
    body.strand(line([[-0.05, 0.0145, 0.001], [-0.031, 0.0055, 0.003], [-0.012, 0.0035, 0.005], [0, 0.0005, 0.0045], [0.012, 0.0035, 0.005], [0.031, 0.0055, 0.003], [0.05, 0.0145, 0.001]]), [0.0018, 0.005, 0.0066, 0.0058, 0.0066, 0.005, 0.0018], { ...paint, bone: 'smile' });
    body.strand(line([[-0.047, 0.0125, 0.001], [-0.028, -0.0025, 0.003], [-0.011, -0.0095, 0.0055], [0.011, -0.0095, 0.0055], [0.028, -0.0025, 0.003], [0.047, 0.0125, 0.001]]), [0.0018, 0.0062, 0.008, 0.008, 0.0062, 0.0018], { ...paint, bone: 'smile', colour: shade(colour, 1.2) });
    body.strand(line([[-0.053, 0.0165, 0.002], [-0.027, 0.0015, 0.0085], [0, -0.0035, 0.0115], [0.027, 0.0015, 0.0085], [0.053, 0.0165, 0.002]]), [0.0013, 0.0021, 0.0023, 0.0021, 0.0013], { bone: 'smile', colour: shade(colour, 0.3), sides: 5, canFlip: true });
    const ring = Array.from({ length: 17 }, (_, i) => { const angle = (i / 16) * Math.PI * 2; return [mouth.x + Math.sin(angle) * 0.0335, mouth.y - 0.001 + Math.cos(angle) * 0.0255, mouth.z + 0.009 - Math.abs(Math.sin(angle)) * 0.004]; });
    body.strand(ring, 0.0062, { ...paint, bone: 'mouth' });
  }

  /** A point on the front of the head, `lift` metres above the skin. */
  onFace(x, y, lift = 0) {
    const direction = new THREE.Vector3();
    let size = 1;
    // The size of the head depends on the direction and the other way round, so come closer step by step.
    for (let i = 0; i < 6; i++) {
      const [across, up] = [x / (HEAD.rx * size), (y - HEAD.y) / (HEAD.ry * size)];
      direction.set(across, up, Math.sqrt(Math.max(0, 1 - across * across - up * up)));
      size = this.headShape(direction);
    }
    return [x, y, direction.z * HEAD.rz * size + lift];
  }

  #glasses(body) {
    const options = { bone: 'head', colour: this.look.glasses, finish: 'satin', sides: 6 };
    for (const sign of [1, -1]) {
      const middle = JOINT[sign > 0 ? 'eyeL' : 'eyeR'];
      const rim = Array.from({ length: 15 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const x = Math.cos(angle) * 0.047;
        return [middle.x + x, middle.y - 0.002 + Math.sin(angle) * 0.046, middle.z + 0.043 - Math.max(0, x * sign) * 0.42];
      });
      body.strand(rim, 0.0048, options);
      body.strand([[middle.x + sign * 0.046, middle.y + 0.004, middle.z + 0.024], [sign * 0.166, middle.y + 0.004, 0.06], [sign * 0.176, middle.y, -0.02]], 0.0042, options);
    }
    body.strand([[-0.018, JOINT.eyeL.y + 0.006, JOINT.eyeL.z + 0.043], [0, JOINT.eyeL.y + 0.012, JOINT.eyeL.z + 0.049], [0.018, JOINT.eyeL.y + 0.006, JOINT.eyeL.z + 0.043]], 0.0045, options);
  }
}

/** Heads are drawn a little larger than modelled: friendlier, and easier to read on a phone. */
export const HEAD_SCALE = 1.13;
/** Centre and half sizes of the head. */
export const HEAD = { y: 1.412, rx: 0.172, ry: 0.184, rz: 0.17 };

/** Full cheeks, a soft chin and a slightly flat face. */
function roundFace(d) {
  const chin = d.y < 0 ? 1 - 0.13 * d.y * d.y * (1 - Math.max(0, d.z) * 0.45) : 1;
  const cheeks = 1 + 0.045 * Math.exp(-((d.y + 0.25) ** 2) * 7) * Math.abs(d.x);
  const face = d.z > 0 ? 1 - 0.05 * d.z * d.z * Math.max(0, 1 - Math.abs(d.y) * 1.4) : 1;
  return chin * cheeks * face;
}

/** Longer, a little narrower towards the chin, and hardly any cheeks. */
function leanFace(d) {
  const low = Math.max(0, -d.y);
  const jaw = 1 - 0.07 * low * Math.abs(d.x);
  const chin = 1 + 0.045 * low * low;
  const face = d.z > 0 ? 1 - 0.05 * d.z * d.z * Math.max(0, 1 - Math.abs(d.y) * 1.4) : 1;
  return (1 - 0.07 * d.x * d.x) * jaw * chin * face;
}

/** Height at which each kind of sleeve ends. */
const SLEEVE_END = { tshirt: 0.96, kurta: 0.78, saree: 0.96 };

export const isDark = (value) => { const { r, g, b } = colourOf(value); return r * 0.3 + g * 0.59 + b * 0.11 < 0.18; };
export const shade = (value, amount) => `#${colourOf(value).clone().multiplyScalar(amount).getHexString()}`;
export const mix = (a, b, amount) => `#${colourOf(a).clone().lerp(colourOf(b), amount).getHexString()}`;

import { BONE_NAMES } from './CharacterFactory.js';

const THIGH = 0.32;
const SHIN = 0.36;

/** Joints that the face controls separately. */
const FACE_BONES = new Set(['eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR', 'smile', 'mouth']);
export const BODY_JOINTS = BONE_NAMES.filter((name) => !FACE_BONES.has(name));

/**
 * The position of a whole body: how far each joint is turned, plus the expression.
 * Angles are radians. Arms and legs hang straight down at zero.
 */
export class Pose {
  constructor() {
    this.turn = Object.fromEntries(BODY_JOINTS.map((name) => [name, { x: 0, y: 0, z: 0 }]));
    this.reset();
  }

  reset() {
    for (const joint of Object.values(this.turn)) { joint.x = 0; joint.y = 0; joint.z = 0; }
    /** Moves the whole body: up/down, sideways, forwards. */
    this.lift = 0;
    this.sway = 0;
    this.push = 0;
    /** Expression: brows -1 angry … 1 surprised, lids 0 open … 1 closed, smile -1 … 1, mouth 0 … 1. */
    this.brows = 0;
    this.lids = 0.08;
    this.smile = 0.5;
    this.mouth = 0;
    this.lookX = 0;
    this.lookY = 0;
    /** Animations that need both hands switch this off. */
    this.canHold = true;
  }

  // ---- Helpers that read like instructions ------------------------------------------------

  /** Raise an arm forwards and outwards, and bend its elbow. */
  arm(side, forward, out = 0.08, bend = 0.2, twist = 0) {
    const sign = side === 'L' ? 1 : -1;
    const arm = this.turn[`arm${side}`];
    arm.x = -forward;
    arm.z = out * sign;
    arm.y = twist * sign;
    this.turn[`fore${side}`].x = -bend;
    this.turn[`fore${side}`].y = 0;
    this.turn[`fore${side}`].z = 0;
    return this;
  }

  /** Turn the forearm towards the other side of the body. */
  foldIn(side, amount) {
    const sign = side === 'L' ? 1 : -1;
    this.turn[`fore${side}`].z = -amount * sign;
    return this;
  }

  arms(forward, out = 0.08, bend = 0.2, twist = 0) {
    return this.arm('L', forward, out, bend, twist).arm('R', forward, out, bend, twist);
  }

  wrist(side, x, y = 0, z = 0) {
    const hand = this.turn[`hand${side}`];
    hand.x = x;
    hand.y = y;
    hand.z = z;
    return this;
  }

  /** Swing a leg forwards and bend its knee. */
  leg(side, forward, bend = 0, out = 0) {
    const sign = side === 'L' ? 1 : -1;
    this.turn[`leg${side}`].x = -forward;
    this.turn[`leg${side}`].z = out * sign;
    this.turn[`shin${side}`].x = bend;
    this.turn[`foot${side}`].x = forward - bend;
    return this;
  }

  /** Bend forwards (positive) and turn. */
  bend(spine, chest = spine * 0.6, turn = 0) {
    this.turn.spine.x = spine;
    this.turn.chest.x = chest;
    this.turn.spine.y = turn * 0.5;
    this.turn.chest.y = turn * 0.5;
    return this;
  }

  /** Nod (positive is down), turn (positive is to the own left) and tilt the head. */
  head(nod, turn = 0, tilt = 0) {
    this.turn.neck.x = nod * 0.35;
    this.turn.head.x = nod * 0.65;
    this.turn.neck.y = turn * 0.35;
    this.turn.head.y = turn * 0.65;
    this.turn.head.z = tilt;
    return this;
  }

  /** Bend the knees so that the body sinks but the feet stay where they are. */
  squat(depth, spread = 0.05) {
    const reach = THIGH + SHIN - depth;
    const hip = Math.acos((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach));
    const knee = Math.PI - Math.acos((THIGH ** 2 + SHIN ** 2 - reach ** 2) / (2 * THIGH * SHIN));
    this.lift -= depth;
    this.leg('L', hip, knee, spread);
    this.leg('R', hip, knee, spread);
    return this;
  }

  face({ brows = this.brows, lids = this.lids, smile = this.smile, mouth = this.mouth, x = this.lookX, y = this.lookY }) {
    Object.assign(this, { brows, lids, smile, mouth, lookX: x, lookY: y });
    return this;
  }
}

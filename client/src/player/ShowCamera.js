import { FLOORPLAN, findSeat } from '../../../shared/floorplan.js';
import { clamp, distance, headingTo, lerp, lerpAngle, wrapAngle } from '../../../shared/geometry.js';

const { sin, cos, tan, atan, atan2, hypot, max, min, sign, PI } = Math;
const DEGREES = PI / 180;
const STEP_DEGREES = 12;
const NEAREST = 1.05;
const FARTHEST = 2.7;
/** Space to leave between the camera and whatever is behind it. */
const GAP = 0.28;
const CAMERA_HEIGHT = 1.5;
/** A tree on a table hides everything behind it, although the table itself is low. */
const TREES = FLOORPLAN.objects.filter(({ type }) => type === 'tree');
const TREE_RADIUS = 0.45;
/** The star turns this far towards the camera, but not quite straight into it. */
const TURN_ASIDE = 14 * DEGREES;
const TURN_SECONDS = 0.32;

/**
 * Where people go in the picture.
 *   headLine  top of the head, from the top of the screen (0-1)
 *   aside     how far the star stands from the middle, to leave room for a speech bubble beside them
 */
const LAYOUTS = {
  wide: { headLine: 0.13, aside: 0.32 },
  tall: { headLine: 0.37, aside: 0 },
  together: { headLine: 0.42, aside: 0 },
};

/** How good the picture is, by the angle to the face: [degrees, value]. */
const VIEWS = {
  standing: [[0, 0.8], [25, 1], [50, 1], [80, 0.7], [110, 0.4], [150, 0.1], [180, 0]],
  // The computer is right in front of somebody at a desk.
  seated: [[0, 0.3], [35, 0.75], [50, 1], [75, 0.9], [105, 0.5], [150, 0.1], [180, 0]],
  // From the side, so that both people are in the picture.
  together: [[0, 0], [35, 0.4], [60, 1], [90, 0.95], [120, 0.5], [180, 0]],
  // Somebody comes from behind: the face of the victim in front, and what is about to happen beside it.
  ambush: [[0, 0.2], [30, 0.8], [45, 1], [68, 1], [95, 0.6], [130, 0.15], [180, 0]],
  // The chair itself.
  chair: [[0, 0], [60, 0.6], [90, 1], [125, 1], [160, 0.5], [180, 0.2]],
};

/**
 * A film camera for one short scene: a close look at the prank, then the victim's face.
 * It finds clear views by itself, wherever the victim happens to be.
 */
export class ShowCamera {
  constructor(collision) {
    this.collision = collision;
    this.time = 0;
    this.anchor = { x: 0, z: 0 };
    this.aim = { x: 0, z: 0 };
  }

  /**
   * @param {object} star  who to film: { x, z, yaw, seatId }
   * @param {object} options
   *   partner  somebody else who belongs in the picture
   *   isAmbush the partner stands behind the star
   *   object   the pranked thing, shown first: { x, y, z }
   *   others   people who could stand in the way
   *   beat     seconds until the funny moment
   */
  start(star, { partner = null, isAmbush = false, object = null, others = [], beat = 0 } = {}) {
    Object.assign(this, { star, partner, others, beat, time: 0, turnAmount: 0, headHeight: null });
    const seat = star.seatId ? findSeat(star.seatId) : null;
    this.isSeated = Boolean(seat) && !seat.isStanding;
    Object.assign(this.anchor, { x: (seat ?? star).x, z: (seat ?? star).z });
    Object.assign(this.aim, this.#target());

    const facing = partner && !isAmbush ? headingTo(star, partner) : seat?.heading ?? star.yaw;
    const views = isAmbush ? VIEWS.ambush : partner ? VIEWS.together : seat ? VIEWS.seated : VIEWS.standing;
    Object.assign(this, this.#bestView(facing, views));
    /** Side of the screen that is free: 1 = right, -1 = left. The star looks towards it. */
    this.freeSide = sign(sin(facing - this.angle)) || 1;
    // Drift towards the face, unless something is in the way there.
    const side = sign(wrapAngle(facing - this.angle)) || 1;
    this.drift = this.#freeView(this.angle + side * 0.2) > this.distance - 0.15 ? side * 0.14 : 0;
    this.opening = object ? this.#findOpening(object, facing) : null;
  }

  #bestView(facing, views) {
    let best = { score: -Infinity, angle: facing, distance: NEAREST };
    for (let degrees = -180; degrees < 180; degrees += STEP_DEGREES) {
      const angle = facing + degrees * DEGREES;
      const free = this.#freeView(angle);
      const reach = clamp(free, 0.6, FARTHEST);
      const score = valueAt(views, Math.abs(degrees)) * 2 + reach / FARTHEST - (free < NEAREST ? 3 : 0);
      if (score > best.score) best = { score, angle, distance: reach };
    }
    return best;
  }

  /** Metres of clear view from the star in a direction, before a wall, a cupboard or another person. */
  #freeView(angle) {
    const { x, z } = this.anchor;
    let free = FARTHEST + GAP;
    // Three rays, because a picture is wider than a line.
    for (const [turn, extra] of [[0, 0], [0.15, 0.12], [-0.15, 0.12]]) {
      free = min(free, this.collision.rayToObstacle(x, z, sin(angle + turn), cos(angle + turn), FARTHEST + GAP) + extra);
    }
    // Arms need room as well, so check beside the star too.
    for (const side of [-0.32, 0.32]) {
      const [fromX, fromZ] = [x + cos(angle) * side, z - sin(angle) * side];
      free = min(free, this.collision.rayToObstacle(fromX, fromZ, sin(angle), cos(angle), FARTHEST + GAP) + 0.1);
    }
    for (const other of this.others) {
      const { along, beside } = alongLine(this.anchor, angle, other);
      if (along > 0.2 && beside < 0.5) free = min(free, along - 0.1);
    }
    for (const tree of TREES) {
      const { along, beside } = alongLine(this.anchor, angle, tree);
      if (along > 0 && beside < TREE_RADIUS + 0.15) free = min(free, along - TREE_RADIUS + 0.1);
    }
    return free - GAP;
  }

  /** A first look at the pranked thing: over the star's shoulder, or from nearby. */
  #findOpening(object, facing) {
    const reach = distance(this.anchor, object);
    if (reach > 3.4) return null;
    if (reach < 0.35) {
      const view = this.#bestView(facing, VIEWS.chair);
      const gap = min(view.distance, 1.55);
      return { x: this.anchor.x + sin(view.angle) * gap, y: 0.95, z: this.anchor.z + cos(view.angle) * gap, look: { ...this.anchor, y: 0.72 } };
    }
    const heading = headingTo(this.anchor, object);
    const look = { x: object.x, y: object.y, z: object.z };
    if (reach > 1.7) return { x: object.x - sin(heading) * 1.25, y: object.y + 0.12, z: object.z - cos(heading) * 1.25, look };
    for (const [back, side] of [[0.7, 0.56], [0.7, -0.56], [0.45, 0.6], [0.45, -0.6], [0.2, 0.62], [0.2, -0.62]]) {
      const camera = {
        x: this.anchor.x - sin(heading) * back + cos(heading) * side,
        y: this.isSeated ? 1.55 : 1.72,
        z: this.anchor.z - cos(heading) * back - sin(heading) * side,
        look,
      };
      if (this.#isClear(this.anchor, camera, 0.12) && this.#isClear(camera, object, -0.5)) return camera;
    }
    return null;
  }

  #isClear(from, to, spare) {
    const heading = headingTo(from, to);
    const length = distance(from, to);
    return this.collision.rayToObstacle(from.x, from.z, sin(heading), cos(heading), length + 0.2) >= length + spare;
  }

  /** The point to look at: the star, or a spot between the two. */
  #target() {
    const { x, z } = this.star;
    if (!this.partner) return { x, z };
    const [dx, dz] = [this.partner.x - x, this.partner.z - z];
    const shift = 0.5 * min(1, 1.5 / (hypot(dx, dz) || 1));
    return { x: x + dx * shift, z: z + dz * shift };
  }

  get isOpening() { return Boolean(this.opening) && this.time < this.beat; }

  /** Is this person between the camera and what it films? */
  isInTheWay(person, camera) {
    if (person === this.star || person === this.partner) return false;
    const target = this.isOpening ? this.opening.look : this.anchor;
    const { along, beside } = alongLine(camera.position, headingTo(camera.position, target), person);
    return along > -0.5 && along < distance(camera.position, target) - 0.3 && beside < 0.5 + along * 0.22;
  }

  /** When it happens, the victim turns round and looks into the camera. */
  turn(person, yaw) {
    if (person !== this.star || !this.turnAmount) return yaw;
    const wanted = this.angle + this.freeSide * TURN_ASIDE;
    const eased = this.turnAmount * this.turnAmount * (3 - 2 * this.turnAmount);
    return lerpAngle(yaw, wanted, eased);
  }

  #updateTurn(dt) {
    const isLeaving = this.star.anim === 'walk' || this.star.anim === 'run';
    const turns = !this.partner && this.time > this.beat && !isLeaving;
    this.turnAmount = clamp(this.turnAmount + (turns ? dt : -dt) / TURN_SECONDS, 0, 1);
  }

  /**
   * @param {number} headHeight  metres from the floor to the top of the star's head
   * @param {number} time        seconds since the scene started
   */
  update(dt, camera, headHeight, time) {
    this.time = time;
    this.#updateTurn(dt);
    if (this.isOpening) this.#filmOpening(camera);
    else this.#filmStar(dt, camera, headHeight);
    camera.updateProjectionMatrix();
  }

  #filmOpening(camera) {
    const { look, x, y, z } = this.opening;
    const push = 0.12 * clamp(this.time / (this.beat || 1), 0, 1);
    camera.position.set(lerp(x, look.x, push), lerp(y, look.y, push), lerp(z, look.z, push));
    camera.lookAt(look.x, look.y, look.z);
    camera.fov = camera.aspect < 1 ? 58 : 40;
  }

  #filmStar(dt, camera, headHeight) {
    const { time, anchor, aim, star, partner } = this;
    const layout = partner ? LAYOUTS.together : camera.aspect < 1 ? LAYOUTS.tall : LAYOUTS.wide;
    // The first position can lag behind a little. After that the camera stands still and only turns.
    if (time < this.beat + 0.3 && !this.isSeated) for (const axis of ['x', 'z']) anchor[axis] = lerp(anchor[axis], star[axis], 1 - Math.exp(-dt * 6));
    const target = this.#target();
    for (const axis of ['x', 'z']) aim[axis] = lerp(aim[axis], target[axis], 1 - Math.exp(-dt * 5));
    this.headHeight = lerp(this.headHeight ?? headHeight, headHeight, 1 - Math.exp(-dt * 2));

    // A slow push in, and a jolt at the moment of the prank.
    const push = clamp(time / 5, 0, 1);
    const since = time - this.beat;
    const jolt = since > 0 ? Math.exp(-since * 5) : 0;
    const angle = this.angle + this.drift * push;
    const reach = this.distance * (1 - push * 0.09);
    camera.position.set(
      anchor.x + sin(angle) * reach + sin(time * 70) * jolt * 0.03,
      CAMERA_HEIGHT + sin(time * 83) * jolt * 0.025,
      anchor.z + cos(angle) * reach,
    );

    // Show the upper body, or both people from the side.
    const between = partner ? min(1.6, distance(partner, star)) : 0;
    const halfHeight = partner ? max(0.98, (0.56 + between * 0.5) / camera.aspect) : max(this.isSeated ? 0.6 : 0.68, 0.54 / camera.aspect);
    const halfView = clamp(atan(halfHeight / this.distance), 11 * DEGREES, 38 * DEGREES);

    // Aim beside the star to leave room for what they say. Tilt so that the head stays on its line.
    const gap = hypot(aim.x - camera.position.x, aim.z - camera.position.z) || 1;
    const shift = layout.aside * this.freeSide * tan(halfView) * camera.aspect * gap;
    const toAim = headingTo(camera.position, aim);
    const [lookX, lookZ] = [aim.x - cos(toAim) * shift, aim.z + sin(toAim) * shift];
    const toHead = atan2(this.headHeight - camera.position.y, gap);
    const tilt = toHead - atan((1 - 2 * layout.headLine) * tan(halfView));
    camera.lookAt(lookX, camera.position.y + tan(tilt) * hypot(gap, shift), lookZ);
    camera.fov = (halfView * 2) / DEGREES - jolt * 5;
  }
}

/** How far `point` lies along a line from `start`, and how far beside it. */
function alongLine(start, heading, point) {
  const [dx, dz] = [point.x - start.x, point.z - start.z];
  return { along: dx * sin(heading) + dz * cos(heading), beside: Math.abs(dx * cos(heading) - dz * sin(heading)) };
}

/** Straight lines between the points of a table. */
function valueAt(table, position) {
  const next = table.findIndex(([at]) => at >= position);
  if (next <= 0) return table[max(0, next)][1];
  const [[fromAt, from], [toAt, to]] = [table[next - 1], table[next]];
  return lerp(from, to, (position - fromAt) / (toAt - fromAt));
}

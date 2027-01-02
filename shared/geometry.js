/**
 * Small 2D geometry helpers. The office floor is the x/z plane.
 * A heading ("yaw") of 0 looks along +z; forward is (sin yaw, cos yaw).
 */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, amount) => from + (to - from) * amount;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** Heading that looks from one point to another. */
export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** Does `other` stand behind this person's back? `angle` is measured from where the person looks. */
export const isBehind = (person, other, angle = 1.75) => Math.abs(wrapAngle(headingTo(person, other) - person.yaw)) > angle;

/** Turn towards a heading by at most `maxStep`. */
export function turnTowards(current, target, maxStep) {
  const difference = wrapAngle(target - current);
  return wrapAngle(current + clamp(difference, -maxStep, maxStep));
}

/** Smooth angle blending that takes the short way round. */
export const lerpAngle = (from, to, amount) => from + wrapAngle(to - from) * amount;

/** Do the segments a-b and c-d cross? */
export function segmentsCross(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx);
  const d2 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  if (d1 * d2 > 0) return false;
  const d3 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d4 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  return d3 * d4 <= 0;
}

/** Nearest point on the segment a-b to p. */
export function closestOnSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSquared = dx * dx + dz * dz || 1e-9;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / lengthSquared, 0, 1);
  return { x: ax + dx * t, z: az + dz * t };
}

/** Does the segment a-b pass through an axis-aligned rectangle? */
export function segmentHitsRect(ax, az, bx, bz, rect) {
  let near = 0;
  let far = 1;
  const directions = [bx - ax, bz - az];
  const starts = [ax, az];
  const mins = [rect.x1, rect.z1];
  const maxs = [rect.x2, rect.z2];
  for (let axis = 0; axis < 2; axis++) {
    if (Math.abs(directions[axis]) < 1e-9) {
      if (starts[axis] < mins[axis] || starts[axis] > maxs[axis]) return false;
      continue;
    }
    let t1 = (mins[axis] - starts[axis]) / directions[axis];
    let t2 = (maxs[axis] - starts[axis]) / directions[axis];
    if (t1 > t2) [t1, t2] = [t2, t1];
    near = Math.max(near, t1);
    far = Math.min(far, t2);
    if (near > far) return false;
  }
  return true;
}

/** Is a position inside an area with this outline? */
export function isInOutline(points, { x, z }) {
  let isInside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) isInside = !isInside;
  }
  return isInside;
}

/**
 * Repeatable random numbers. The same seed gives every machine the same office day.
 * Returns a function like Math.random, with a few helpers attached.
 */
export function createRandom(seed = Date.now()) {
  let state = seed >>> 0 || 1;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  random.range = (min, max) => min + (max - min) * random();
  random.int = (min, max) => Math.floor(random.range(min, max + 1));
  random.pick = (list) => list[Math.floor(random() * list.length)];
  random.chance = (probability) => random() < probability;
  random.shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  /** Pick from [[item, weight], ...]. */
  random.weighted = (entries) => {
    const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
    let roll = random() * total;
    for (const [item, weight] of entries) {
      roll -= Math.max(0, weight);
      if (roll <= 0 && weight > 0) return item;
    }
    return entries[0][0];
  };
  return random;
}

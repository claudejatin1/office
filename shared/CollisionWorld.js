import { closestOnSegment, segmentHitsRect, segmentsCross } from './geometry.js';

const CELL = 2;
/** Furniture at least this tall hides somebody who is crouching. */
const COVER_HEIGHT = 0.68;
/** Furniture at least this tall gets in the way of a camera. */
const VIEW_HEIGHT = 1.25;

/**
 * Walls and furniture as simple 2D shapes.
 * Used for walking (players and NPCs) and for line of sight.
 */
export class CollisionWorld {
  /**
   * @param {{walls: Array, doors: Array, blocks: Array}} floorplan
   *   walls:  { x1, z1, x2, z2, half, opaque, height }
   *   doors:  { id, x1, z1, x2, z2, opaque, locked }
   *   blocks: { x1, z1, x2, z2, height }  furniture footprints
   */
  constructor({ walls, doors, blocks }) {
    this.walls = walls;
    this.doors = doors;
    this.blocks = blocks;
    this.highWalls = walls.filter((wall) => wall.height > 1.5);
    this.sightWalls = this.highWalls.filter((wall) => wall.opaque);
    this.viewBlockers = [...this.highWalls, ...doors];
    this.cover = blocks.filter((block) => block.height >= COVER_HEIGHT);
    this.tallBlocks = blocks.filter((block) => block.height >= 1.6);
    this.highBlocks = blocks.filter((block) => block.height >= VIEW_HEIGHT);
    this.grid = new Map();
    walls.forEach((wall) => this.#index(wall, wall.half));
    doors.filter((door) => door.locked).forEach((door) => this.#index({ ...door, half: 0.05 }, 0.05));
    blocks.forEach((block) => this.#index(block, 0));
  }

  #index(shape, padding) {
    const minX = Math.floor((Math.min(shape.x1, shape.x2) - padding - 0.5) / CELL);
    const maxX = Math.floor((Math.max(shape.x1, shape.x2) + padding + 0.5) / CELL);
    const minZ = Math.floor((Math.min(shape.z1, shape.z2) - padding - 0.5) / CELL);
    const maxZ = Math.floor((Math.max(shape.z1, shape.z2) + padding + 0.5) / CELL);
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const key = `${x},${z}`;
        if (!this.grid.has(key)) this.grid.set(key, []);
        this.grid.get(key).push(shape);
      }
    }
  }

  #near(x, z) {
    return this.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
  }

  /** Push a circle out of anything it overlaps. Changes `position` in place. */
  resolve(position, radius) {
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const shape of this.#near(position.x, position.z)) {
        const push = shape.half === undefined
          ? pushOutOfRect(position, radius, shape)
          : pushOutOfWall(position, radius, shape);
        moved = push || moved;
      }
      if (!moved) return position;
    }
    return position;
  }

  /** Is there room for a circle of this radius? */
  isFree(x, z, radius) {
    for (const shape of this.#near(x, z)) {
      if (shape.half === undefined) {
        const cx = Math.max(shape.x1, Math.min(x, shape.x2));
        const cz = Math.max(shape.z1, Math.min(z, shape.z2));
        if (Math.hypot(x - cx, z - cz) < radius) return false;
      } else {
        const nearest = closestOnSegment(x, z, shape.x1, shape.z1, shape.x2, shape.z2);
        if (Math.hypot(x - nearest.x, z - nearest.z) < radius + shape.half) return false;
      }
    }
    return true;
  }

  /**
   * Can somebody at `from` see `to`?
   * @param {boolean} lowTarget  the target is crouching, so furniture hides them too
   * @param {(doorId: string) => boolean} isDoorOpen
   */
  canSee(from, to, lowTarget = false, isDoorOpen = () => false) {
    for (const wall of this.sightWalls) {
      if (segmentsCross(from.x, from.z, to.x, to.z, wall.x1, wall.z1, wall.x2, wall.z2)) return false;
    }
    for (const door of this.doors) {
      if (!door.opaque || isDoorOpen(door.id)) continue;
      if (segmentsCross(from.x, from.z, to.x, to.z, door.x1, door.z1, door.x2, door.z2)) return false;
    }
    const blockers = lowTarget ? this.cover : this.tallBlocks;
    for (const block of blockers) {
      if (segmentHitsRect(from.x, from.z, to.x, to.z, block)) return false;
    }
    return true;
  }

  /** Is there a wall between two points, even one made of glass? */
  isWallBetween(from, to) {
    return this.highWalls.some((wall) => segmentsCross(from.x, from.z, to.x, to.z, wall.x1, wall.z1, wall.x2, wall.z2));
  }

  /** How many opaque walls lie between two points (used to muffle sound). */
  wallsBetween(from, to) {
    let count = 0;
    for (const wall of this.sightWalls) {
      if (segmentsCross(from.x, from.z, to.x, to.z, wall.x1, wall.z1, wall.x2, wall.z2)) count++;
    }
    return count;
  }

  /** Distance to the first wall or doorway along a ray, for the camera. */
  rayToWall(fromX, fromZ, directionX, directionZ, maxDistance) {
    let nearest = maxDistance;
    for (const wall of this.viewBlockers) {
      const hit = raySegment(fromX, fromZ, directionX, directionZ, wall);
      if (hit !== null && hit < nearest) nearest = hit;
    }
    return nearest;
  }

  /** The same, but cupboards and other high furniture count too. */
  rayToObstacle(fromX, fromZ, directionX, directionZ, maxDistance) {
    let nearest = this.rayToWall(fromX, fromZ, directionX, directionZ, maxDistance);
    for (const block of this.highBlocks) {
      const hit = rayRect(fromX, fromZ, directionX, directionZ, block);
      if (hit !== null && hit < nearest) nearest = hit;
    }
    return nearest;
  }
}

function pushOutOfWall(position, radius, wall) {
  const nearest = closestOnSegment(position.x, position.z, wall.x1, wall.z1, wall.x2, wall.z2);
  const dx = position.x - nearest.x;
  const dz = position.z - nearest.z;
  const gap = Math.hypot(dx, dz);
  const needed = radius + wall.half;
  if (gap >= needed) return false;
  if (gap < 1e-6) {
    // Standing exactly on the wall line: step off sideways.
    const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1) || 1;
    position.x += (-(wall.z2 - wall.z1) / length) * needed;
    position.z += ((wall.x2 - wall.x1) / length) * needed;
    return true;
  }
  position.x = nearest.x + (dx / gap) * needed;
  position.z = nearest.z + (dz / gap) * needed;
  return true;
}

function pushOutOfRect(position, radius, rect) {
  const inside = position.x > rect.x1 && position.x < rect.x2 && position.z > rect.z1 && position.z < rect.z2;
  if (inside) {
    const exits = [
      [position.x - rect.x1, -1, 0],
      [rect.x2 - position.x, 1, 0],
      [position.z - rect.z1, 0, -1],
      [rect.z2 - position.z, 0, 1],
    ].sort((a, b) => a[0] - b[0]);
    const [depth, sideX, sideZ] = exits[0];
    position.x += sideX * (depth + radius);
    position.z += sideZ * (depth + radius);
    return true;
  }
  const cx = Math.max(rect.x1, Math.min(position.x, rect.x2));
  const cz = Math.max(rect.z1, Math.min(position.z, rect.z2));
  const dx = position.x - cx;
  const dz = position.z - cz;
  const gap = Math.hypot(dx, dz);
  if (gap >= radius || gap < 1e-9) return false;
  position.x = cx + (dx / gap) * radius;
  position.z = cz + (dz / gap) * radius;
  return true;
}

function raySegment(ox, oz, dx, dz, wall) {
  const ex = wall.x2 - wall.x1;
  const ez = wall.z2 - wall.z1;
  const denominator = dx * ez - dz * ex;
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((wall.x1 - ox) * ez - (wall.z1 - oz) * ex) / denominator;
  const u = ((wall.x1 - ox) * dz - (wall.z1 - oz) * dx) / denominator;
  return t >= 0 && u >= 0 && u <= 1 ? t : null;
}

/** Distance along a ray to a rectangle. A rectangle around the starting point does not count. */
function rayRect(ox, oz, dx, dz, rect) {
  let near = -Infinity;
  let far = Infinity;
  for (const [start, step, min, max] of [[ox, dx, rect.x1, rect.x2], [oz, dz, rect.z1, rect.z2]]) {
    if (Math.abs(step) < 1e-9) {
      if (start < min || start > max) return null;
      continue;
    }
    const [a, b] = [(min - start) / step, (max - start) / step];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far && near >= 0 ? near : null;
}

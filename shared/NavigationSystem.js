import { AGENT } from './constants.js';

const CELL = 0.25;
const CLEARANCE = AGENT.radius + 0.03;
const SQRT2 = Math.SQRT2;
/** Slightly more than 1: of many equally good ways, the search then follows one and ignores the rest. */
const HASTE = 1.1;
const NEIGHBOURS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, SQRT2], [1, -1, SQRT2], [-1, 1, SQRT2], [-1, -1, SQRT2],
];

/**
 * Walkable grid of the whole floor with A* pathfinding.
 * Paths avoid walls and furniture and prefer not to brush past chairs.
 */
export class NavigationSystem {
  constructor(collision, bounds, seats) {
    this.collision = collision;
    this.minX = bounds.x1;
    this.minZ = bounds.z1;
    this.columns = Math.ceil((bounds.x2 - bounds.x1) / CELL);
    this.rows = Math.ceil((bounds.z2 - bounds.z1) / CELL);
    const size = this.columns * this.rows;
    this.blocked = new Uint8Array(size);
    this.extraCost = new Float32Array(size);
    this.cost = new Float32Array(size);
    this.parent = new Int32Array(size);
    this.visit = new Uint32Array(size);
    this.closed = new Uint32Array(size);
    this.search = 0;
    this.#buildGrid(seats);
  }

  #buildGrid(seats) {
    for (let index = 0; index < this.blocked.length; index++) {
      const { x, z } = this.#centre(index);
      this.blocked[index] = this.collision.isFree(x, z, CLEARANCE) ? 0 : 1;
      if (!this.blocked[index] && !this.collision.isFree(x, z, CLEARANCE + 0.2)) this.extraCost[index] = 0.7;
    }
    for (const seat of seats) {
      this.#aroundPoint(seat, 0.45, (index) => { this.extraCost[index] += 5; });
    }
  }

  #aroundPoint(point, radius, visitor) {
    const reach = Math.ceil(radius / CELL);
    const column = Math.floor((point.x - this.minX) / CELL);
    const row = Math.floor((point.z - this.minZ) / CELL);
    for (let r = row - reach; r <= row + reach; r++) {
      for (let c = column - reach; c <= column + reach; c++) {
        if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) continue;
        const index = r * this.columns + c;
        const centre = this.#centre(index);
        if (Math.hypot(centre.x - point.x, centre.z - point.z) <= radius) visitor(index);
      }
    }
  }

  #centre(index) {
    return {
      x: this.minX + ((index % this.columns) + 0.5) * CELL,
      z: this.minZ + (Math.floor(index / this.columns) + 0.5) * CELL,
    };
  }

  #indexAt(point) {
    const column = Math.floor((point.x - this.minX) / CELL);
    const row = Math.floor((point.z - this.minZ) / CELL);
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return -1;
    return row * this.columns + column;
  }

  /** The closest walkable cell to a point, or -1. */
  #nearestOpen(point) {
    const direct = this.#indexAt(point);
    if (direct >= 0 && !this.blocked[direct]) return direct;
    let best = -1;
    let bestDistance = Infinity;
    this.#aroundPoint(point, 1.6, (index) => {
      if (this.blocked[index]) return;
      const centre = this.#centre(index);
      const gap = Math.hypot(centre.x - point.x, centre.z - point.z);
      if (gap < bestDistance) { best = index; bestDistance = gap; }
    });
    return best;
  }

  /** Can an agent walk in a straight line between two points? */
  isStraightWalkable(from, to) {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.max(1, Math.ceil(length / (CELL * 0.5)));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const index = this.#indexAt({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
      if (index < 0 || this.blocked[index] || this.extraCost[index] > 3) return false;
    }
    return true;
  }

  /**
   * The best place to stand for somebody who wants to use a thing: close to it, with a free view of it.
   * @param {{x:number,z:number}} from  where they come from. Of two good places the nearer one is better.
   */
  placeBeside(thing, from) {
    let best = null;
    for (let step = 0; step < 24; step++) {
      const angle = (step / 24) * Math.PI * 2;
      for (const radius of [0.55, 0.8, 1.1, 1.35]) {
        const place = { x: thing.x + Math.cos(angle) * radius, z: thing.z + Math.sin(angle) * radius };
        if (!this.collision.isFree(place.x, place.z, CLEARANCE)) continue;
        if (!this.collision.canSee(place, thing, false, () => true)) continue;
        const cost = radius + Math.hypot(from.x - place.x, from.z - place.z) * 0.05;
        if (!best || cost < best.cost) best = { ...place, cost };
      }
    }
    return best && { x: best.x, z: best.z };
  }

  /**
   * Find a path between two points.
   * @returns {Array<{x:number,z:number}>|null} way-points, or null when unreachable
   */
  findPath(from, to) {
    const start = this.#nearestOpen(from);
    const goal = this.#nearestOpen(to);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: to.x, z: to.z }];

    const search = ++this.search;
    const goalColumn = goal % this.columns;
    const goalRow = Math.floor(goal / this.columns);
    const estimate = (index) => {
      const dx = Math.abs((index % this.columns) - goalColumn);
      const dz = Math.abs(Math.floor(index / this.columns) - goalRow);
      return (Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz)) * HASTE;
    };

    const open = new BinaryHeap();
    this.cost[start] = 0;
    this.parent[start] = -1;
    this.visit[start] = search;
    open.push(start, estimate(start));

    while (open.size > 0) {
      const current = open.pop();
      if (current === goal) return this.#smooth(this.#trace(goal), from, to);
      if (this.closed[current] === search) continue;
      this.closed[current] = search;
      const column = current % this.columns;
      const row = Math.floor(current / this.columns);
      // A plain loop, because this runs a hundred thousand times for a long walk.
      for (let i = 0; i < NEIGHBOURS.length; i++) {
        const step = NEIGHBOURS[i];
        const nextColumn = column + step[0];
        const nextRow = row + step[1];
        if (nextColumn < 0 || nextRow < 0 || nextColumn >= this.columns || nextRow >= this.rows) continue;
        const next = nextRow * this.columns + nextColumn;
        if (this.blocked[next] || this.closed[next] === search) continue;
        // Do not squeeze diagonally past a corner.
        if (step[0] && step[1] && (this.blocked[row * this.columns + nextColumn] || this.blocked[nextRow * this.columns + column])) continue;
        const cost = this.cost[current] + step[2] * (1 + this.extraCost[next]);
        if (this.visit[next] === search && cost >= this.cost[next]) continue;
        this.visit[next] = search;
        this.cost[next] = cost;
        this.parent[next] = current;
        open.push(next, cost + estimate(next));
      }
    }
    return null;
  }

  #trace(goal) {
    const cells = [];
    for (let index = goal; index >= 0; index = this.parent[index]) cells.push(this.#centre(index));
    return cells.reverse();
  }

  /** Drop way-points that are not needed to get round corners. */
  #smooth(points, from, to) {
    const result = [];
    let anchor = { x: from.x, z: from.z };
    let index = 0;
    while (index < points.length - 1) {
      let furthest = index + 1;
      for (let candidate = Math.min(points.length - 1, index + 40); candidate > index + 1; candidate--) {
        if (this.isStraightWalkable(anchor, points[candidate])) { furthest = candidate; break; }
      }
      anchor = points[furthest];
      result.push(anchor);
      index = furthest;
    }
    const goalIndex = this.#indexAt(to);
    if (goalIndex >= 0 && !this.blocked[goalIndex]) result.push({ x: to.x, z: to.z });
    return result.length ? result : [{ x: to.x, z: to.z }];
  }
}

/** Priority queue with the smallest priority on top. */
class BinaryHeap {
  constructor() { this.items = []; this.priorities = []; }

  get size() { return this.items.length; }

  push(item, priority) {
    const { items, priorities } = this;
    let index = items.length;
    items.push(item);
    priorities.push(priority);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (priorities[parent] <= priority) break;
      items[index] = items[parent];
      priorities[index] = priorities[parent];
      index = parent;
    }
    items[index] = item;
    priorities[index] = priority;
  }

  pop() {
    const { items, priorities } = this;
    const top = items[0];
    const item = items.pop();
    const priority = priorities.pop();
    const length = items.length;
    if (length > 0) {
      let index = 0;
      for (;;) {
        let child = index * 2 + 1;
        if (child >= length) break;
        if (child + 1 < length && priorities[child + 1] < priorities[child]) child++;
        if (priorities[child] >= priority) break;
        items[index] = items[child];
        priorities[index] = priorities[child];
        index = child;
      }
      items[index] = item;
      priorities[index] = priority;
    }
    return top;
  }
}

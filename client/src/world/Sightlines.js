import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';
import { isInOutline } from '../../../shared/geometry.js';
import { frontOf } from './structure.js';

/** Size of one square on the map of walls, in metres. */
const CELL = 0.25;
/** Must be shorter than a square, or a line could jump over a wall. */
const STEP = 0.2;
const DIRECTIONS = 120;
/** Distance between the points from which a room is looked out of. */
const POINT_SPACING = 1.5;
const LONGEST_VIEW = 75;
/** The camera may sit inside a wall. Then the rooms on both sides count. */
const AROUND_CAMERA = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]];

const WALL = 1;

/**
 * Which rooms can be seen from which?
 *
 * Nobody can look through a wall, so the things in the rooms behind it do not have to be drawn.
 * For every room this is worked out once, when somebody is there for the first time: lines of
 * sight run from it in all directions until they hit a wall.
 */
export class Sightlines {
  /** @param {{throughFilm: boolean}} options  can people look through the film on glass fronts? */
  constructor({ throughFilm }) {
    this.zones = FLOORPLAN.zones;
    this.map = new WallMap(this.zones, FLOORPLAN.walls.filter((wall) => isOpaque(wall, throughFilm)));
    this.seenFrom = new Map();
    this.unions = new Map();
    /** Ids of the zones in view, or null for all of them. */
    this.visible = null;
    /** Has the camera been pushed out of the building? */
    this.isOutside = false;
  }

  /** Call once per frame, before asking anything. */
  update(camera, focus) {
    this.visible = null;
    this.isOutside = false;
    // From above the ceiling everything is open.
    if (camera.position.y > CEILING_HEIGHT) return;
    const around = new Set();
    this.isOutside = true;
    for (const [dx, dz] of AROUND_CAMERA) {
      const point = { x: camera.position.x + dx, z: camera.position.z + dz };
      const zone = zoneAt(point);
      if (zone) around.add(zone);
      // Offices with a slanted front do not fill their whole rectangle.
      if (zone?.outlines.some((outline) => isInOutline(outline, point))) this.isOutside = false;
    }
    if (around.size === 0) return;
    const own = zoneAt(focus);
    if (own) around.add(own);
    const key = [...around].map(({ id }) => id).sort().join();
    if (!this.unions.has(key)) this.unions.set(key, new Set([...around].flatMap((zone) => [...this.#lookOutOf(zone)])));
    this.visible = this.unions.get(key);
  }

  /** @param {{id: string}|null} zone  things outside every zone are always in view */
  canSee(zone) { return !this.visible || !zone || this.visible.has(zone.id); }

  /** Is any of these zone ids in view? */
  canSeeAny(ids) { return !this.visible || ids.size === 0 || [...ids].some((id) => this.visible.has(id)); }

  #lookOutOf(zone) {
    if (!this.seenFrom.has(zone.id)) {
      const seen = new Uint8Array(this.zones.length);
      for (const rect of zone.rects) {
        for (const x of spread(rect.x1, rect.x2)) for (const z of spread(rect.z1, rect.z2)) if (zoneAt({ x, z }) === zone) this.map.lookAround(x, z, seen);
      }
      this.seenFrom.set(zone.id, new Set([zone.id, ...this.zones.filter((_, index) => seen[index]).map(({ id }) => id)]));
    }
    return this.seenFrom.get(zone.id);
  }
}

function isOpaque(wall, throughFilm) {
  if (wall.kind === 'solid' || wall.kind === 'window') return wall.height >= CEILING_HEIGHT;
  return wall.kind === 'frosted' && !(throughFilm && frontOf(wall));
}

/** Evenly spread points from one side to the other. */
function spread(from, to) {
  const inset = Math.min(0.35, (to - from) / 4);
  const count = Math.max(1, Math.round((to - from - inset * 2) / POINT_SPACING));
  return Array.from({ length: count + 1 }, (_, i) => from + inset + ((to - from - inset * 2) * i) / count);
}

/** The floor as squared paper: every square knows its zone and whether a wall runs through it. */
class WallMap {
  constructor(zones, walls) {
    const rects = zones.flatMap((zone) => zone.rects);
    this.left = Math.min(...rects.map(({ x1 }) => x1)) - 1;
    this.top = Math.min(...rects.map(({ z1 }) => z1)) - 1;
    this.columns = Math.ceil((Math.max(...rects.map(({ x2 }) => x2)) + 1 - this.left) / CELL);
    this.rows = Math.ceil((Math.max(...rects.map(({ z2 }) => z2)) + 1 - this.top) / CELL);
    this.zoneOf = new Int16Array(this.columns * this.rows).fill(-1);
    this.walls = new Uint8Array(this.columns * this.rows);
    // Where zones overlap, the first one on the list wins, so it is drawn last.
    for (let index = zones.length - 1; index >= 0; index--) this.#paintZone(zones[index], index);
    for (const wall of walls) this.#drawWall(wall);
  }

  #cellAt(x, z) {
    const [column, row] = [Math.floor((x - this.left) / CELL), Math.floor((z - this.top) / CELL)];
    return column < 0 || row < 0 || column >= this.columns || row >= this.rows ? -1 : row * this.columns + column;
  }

  #paintZone({ rects, circle }, index) {
    for (const { x1, x2, z1, z2 } of rects) {
      for (let x = x1 + CELL / 2; x < x2; x += CELL) {
        for (let z = z1 + CELL / 2; z < z2; z += CELL) {
          const isInside = !circle || Math.hypot(x - circle.x, z - circle.z) < circle.radius;
          const cell = this.#cellAt(x, z);
          if (isInside && cell >= 0) this.zoneOf[cell] = index;
        }
      }
    }
  }

  #drawWall({ x1, z1, x2, z2 }) {
    const steps = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / (CELL / 4));
    for (let i = 0; i <= steps; i++) {
      const cell = this.#cellAt(x1 + ((x2 - x1) * i) / steps, z1 + ((z2 - z1) * i) / steps);
      if (cell >= 0) this.walls[cell] = WALL;
    }
  }

  /** Marks the number of every zone that can be seen from a point. */
  lookAround(x, z, seen) {
    for (let i = 0; i < DIRECTIONS; i++) {
      const angle = (i / DIRECTIONS) * Math.PI * 2;
      const [dx, dz] = [Math.cos(angle) * STEP, Math.sin(angle) * STEP];
      for (let step = 1; step * STEP < LONGEST_VIEW; step++) {
        const cell = this.#cellAt(x + dx * step, z + dz * step);
        if (cell < 0 || this.walls[cell]) break;
        if (this.zoneOf[cell] >= 0) seen[this.zoneOf[cell]] = 1;
      }
    }
  }
}

import { WORLD_SCALE } from './constants.js';
import { HEADING, createDrawing, toWorld } from './floor/drawing.js';
import { ATRIUM, drawAtrium } from './floor/atrium.js';
import { drawCommonAreas } from './floor/commonAreas.js';
import { drawPantry } from './floor/pantry.js';
import { drawWashrooms } from './floor/washrooms.js';
import { drawOffice324 } from './floor/office324.js';
import { drawUnits } from './floor/units.js';

/**
 * The whole third floor: our office 324, twenty-seven other companies, and everything they share.
 * Each part is drawn in its own file in floor/. Here they are put together.
 */
export { HEADING };

/** Plan position → world position. */
export const at = toWorld;

/** Our office was measured by itself. This is where it goes on the plan of the floor. */
const OFFICE_PLACE = { x: 0.8, y: 0 };
/** The same for positions measured inside our office. */
export const inOffice = (x, y) => toWorld(x + OFFICE_PLACE.x, y + OFFICE_PLACE.y);

const drawing = createDrawing();
drawing.moved(OFFICE_PLACE.x, OFFICE_PLACE.y, () => drawOffice324(drawing));
drawAtrium(drawing);
drawPantry(drawing);
drawWashrooms(drawing);
// Shared corners that bite into an office come before the office, because the first match counts.
drawCommonAreas(drawing);
drawUnits(drawing);

const { walls, doors, furniture, seats, objects, spots, patrol, assembly, zones } = drawing.plan;

/** Footprints that block walking. */
const blocks = furniture
  .filter((item) => item.solid)
  .map((item) => ({ x1: item.x - item.w / 2, x2: item.x + item.w / 2, z1: item.z - item.d / 2, z2: item.z + item.d / 2, height: item.h }));

const radians = (degrees) => (degrees * Math.PI) / 180;

export const FLOORPLAN = Object.freeze({
  walls,
  doors,
  furniture,
  blocks,
  seats,
  objects,
  spots,
  patrol,
  assembly,
  zones,
  atrium: {
    centre: toWorld(ATRIUM.x, ATRIUM.y),
    inner: ATRIUM.inner * WORLD_SCALE,
    outer: ATRIUM.outer * WORLD_SCALE,
    start: radians(ATRIUM.start),
    end: radians(ATRIUM.end),
    gateAngle: radians(ATRIUM.gateAngle),
  },
  bounds: { x1: -18.5 * WORLD_SCALE, x2: 15.6 * WORLD_SCALE, z1: -52.4 * WORLD_SCALE, z2: 15.6 * WORLD_SCALE },
});

const seatsById = new Map(seats.map((seat) => [seat.id, seat]));
const objectsById = new Map(objects.map((object) => [object.id, object]));
export const findSeat = (id) => seatsById.get(id);
export const findObject = (id) => objectsById.get(id);

/** The seat somebody uses right now, or null. Works for players, agents and the people on a phone's screen. */
export const seatOf = (person) => person.seat ?? (person.seatId ? findSeat(person.seatId) : null) ?? null;
/** Behind the locked door of a cubicle nobody sees anything, and nobody is seen. */
export const isLockedIn = (person) => seatOf(person)?.kind === 'toilet';

/** The named area that contains a point, or null. */
export function zoneAt(position) {
  for (const zone of zones) {
    const { circle } = zone;
    if (circle && Math.hypot(position.x - circle.x, position.z - circle.z) > circle.radius) continue;
    for (const rect of zone.rects) {
      if (position.x >= rect.x1 && position.x <= rect.x2 && position.z >= rect.z1 && position.z <= rect.z2) return zone;
    }
  }
  return null;
}

/** A place the way people say it: "the pantry", "office 301". */
export function sayPlace(zone) {
  if (!zone) return 'the corridor';
  if (zone.id === 'office' || (zone.unit && zone.unit !== 324)) return `office ${zone.unit}`;
  const [name] = zone.name.split(' to ');
  return `the ${name[0].toLowerCase()}${name.slice(1)}`;
}

import { FLOORPLAN, zoneAt } from './floorplan.js';
import { distance } from './geometry.js';

/** Somebody can put a thing on a table this far away. Metres to the middle of the table. */
const REACH = 1.5;
/** Places on a table, so that several things fit: metres from its middle. */
const SLOTS = [[0, 0], [0.22, 0.1], [-0.2, 0.14], [0.02, -0.24]];
/** On the floor, things stand a little in front of whoever put them there. */
const IN_FRONT = 0.42;

const TABLES = FLOORPLAN.furniture.filter(({ type }) => type === 'highTable').map(({ x, z, h }) => ({ x, z, y: h }));

/** Tables in a room, as places for a pointer: { x, y, z }. */
export const tablesIn = (zoneId) => TABLES.filter((table) => zoneAt(table)?.id === zoneId).map(({ x, y, z }) => ({ x, z, y: y + 0.5 }));

/**
 * Where a thing ends up when somebody puts it down: on a free table within reach, otherwise on the floor.
 * @param {Iterable<{x:number, y:number, z:number}>} drops  what already lies around
 * @returns {{x:number, y:number, z:number}}
 */
export function placeToPut(person, drops, collision) {
  const things = [...drops];
  const freeSlots = TABLES
    .filter((table) => distance(table, person) < REACH)
    .sort((a, b) => distance(a, person) - distance(b, person))
    .flatMap((table) => SLOTS.map(([dx, dz]) => ({ x: table.x + dx, y: table.y, z: table.z + dz })))
    .filter((slot) => !things.some((thing) => distance(thing, slot) < 0.12));
  if (freeSlots.length > 0) return freeSlots[0];
  const ahead = { x: person.x + Math.sin(person.yaw) * IN_FRONT, z: person.z + Math.cos(person.yaw) * IN_FRONT };
  const { x, z } = collision.isFree(ahead.x, ahead.z, 0.1) ? ahead : person;
  return { x, y: 0, z };
}

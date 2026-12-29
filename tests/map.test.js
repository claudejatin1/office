import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../shared/CollisionWorld.js';
import { NavigationSystem } from '../shared/NavigationSystem.js';
import { FLOORPLAN, zoneAt } from '../shared/floorplan.js';
import { AGENT, PLAYER } from '../shared/constants.js';
import { distance } from '../shared/geometry.js';

const collision = new CollisionWorld(FLOORPLAN);
const navigation = new NavigationSystem(collision, FLOORPLAN.bounds, FLOORPLAN.seats);
const entry = FLOORPLAN.spots.officeEntry;

const pathLength = (path) => path.slice(1).reduce((sum, point, i) => sum + distance(path[i], point), 0);

test('every named spot is standing room and can be reached on foot', () => {
  for (const [name, spot] of Object.entries(FLOORPLAN.spots)) {
    assert.ok(collision.isFree(spot.x, spot.z, AGENT.radius), `${name} is inside something`);
    assert.ok(navigation.findPath(entry, spot), `${name} cannot be reached`);
  }
});

test('every seat can be reached', () => {
  for (const seat of FLOORPLAN.seats) {
    const path = navigation.findPath(entry, seat.approach);
    assert.ok(path, `seat ${seat.id} cannot be reached`);
    const end = path.at(-1);
    assert.ok(distance(end, seat.approach) < 0.6, `seat ${seat.id}: path stops ${distance(end, seat.approach).toFixed(2)} m short`);
  }
});

test('every interactive object can be used from standing room', () => {
  for (const object of FLOORPLAN.objects) {
    let reachable = false;
    for (let angle = 0; angle < 360 && !reachable; angle += 15) {
      for (const radius of [0.4, 0.7, 1.0, 1.3]) {
        const x = object.x + Math.cos(angle) * radius;
        const z = object.z + Math.sin(angle) * radius;
        if (!collision.isFree(x, z, PLAYER.radius)) continue;
        if (!collision.canSee({ x, z }, object, false, () => false) && radius > 0.7) continue;
        if (navigation.findPath(entry, { x, z })) { reachable = true; break; }
      }
    }
    assert.ok(reachable, `${object.id} cannot be used from anywhere`);
  }
});

test('the walk from the office to the pantry follows the real route', () => {
  const path = navigation.findPath(entry, FLOORPLAN.spots.teaCounter);
  const length = pathLength([entry, ...path]);
  assert.ok(length > 50 && length < 75, `unexpected distance ${length.toFixed(1)} m`);
});

test('patrol points, assembly points and rooms are inside named areas', () => {
  for (const point of [...FLOORPLAN.patrol, ...FLOORPLAN.assembly]) {
    assert.ok(zoneAt(point), `no area at ${point.x.toFixed(1)}, ${point.z.toFixed(1)}`);
    assert.ok(navigation.findPath(entry, point), `cannot walk to ${point.x.toFixed(1)}, ${point.z.toFixed(1)}`);
  }
});

test('the cabin glass and walls hide what happens inside', () => {
  const insideCabin = FLOORPLAN.spots.bossVisitor;
  assert.equal(collision.canSee(FLOORPLAN.spots.officeMiddle, insideCabin), false);
  assert.equal(collision.canSee(FLOORPLAN.spots.bossDoor, insideCabin, false, (id) => id === 'bossDoor'), true);
});

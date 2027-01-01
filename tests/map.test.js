import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../shared/CollisionWorld.js';
import { NavigationSystem } from '../shared/NavigationSystem.js';
import { FLOORPLAN, findSeat, inOffice, zoneAt } from '../shared/floorplan.js';
import { COMPANIES } from '../shared/floor/companies.js';
import { NEIGHBOURS } from '../shared/neighbours.js';
import { GameSimulation } from '../shared/GameSimulation.js';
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

test('the pantry is an open counter with a way in beside it, not a room behind a door', () => {
  const { spots } = FLOORPLAN;
  assert.ok(!FLOORPLAN.doors.some(({ sign }) => sign === 'PANTRY'));
  assert.equal(zoneAt(spots.pantryChatA).id, 'pantry');
  assert.ok(collision.canSee(spots.pantryChatA, spots.trayCounter), 'nobody can look over the counter');
  assert.equal(collision.canSee(spots.pantryChatA, spots.trayCounter, true), false, 'crouching behind the counter should hide you');
  const around = pathLength([spots.pantryChatA, ...navigation.findPath(spots.pantryChatA, spots.trayCounter)]);
  assert.ok(around > 1.8 && around < 5, `the way around the counter is ${around.toFixed(1)} m long`);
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

test('the floor has every office from 301 to 328, and ours is one of them', () => {
  const units = new Set(FLOORPLAN.zones.map((zone) => zone.unit).filter(Boolean));
  for (let unit = 301; unit <= 328; unit++) assert.ok(units.has(unit), `office ${unit} is missing`);
  assert.deepEqual(COMPANIES.map(({ unit }) => unit).concat(324).sort(), [...units].sort());
  assert.equal(zoneAt(inOffice(9.8, 18)).unit, 324);
});

test('every company has a door, desks and somebody at work', () => {
  for (const { unit, name } of COMPANIES) {
    assert.ok(FLOORPLAN.doors.some((door) => door.id === `unit${unit}`), `${name} has no door`);
    const seats = FLOORPLAN.seats.filter((seat) => seat.unit === unit);
    assert.ok(seats.length >= 3, `${name} has only ${seats.length} seats`);
    assert.ok(NEIGHBOURS.some((person) => person.unit === unit && seats.some((seat) => seat.id === person.seat)), `nobody is at work at ${name}`);
  }
});

test('nobody shares a name tag or a chair', () => {
  const repeated = (list) => list.filter((value, i) => list.indexOf(value) !== i);
  assert.deepEqual(repeated(NEIGHBOURS.map(({ id }) => id)), []);
  const seats = NEIGHBOURS.map(({ seat }) => seat).filter(Boolean);
  assert.deepEqual(repeated(seats), []);
  for (const seat of seats) assert.ok(findSeat(seat), `there is no seat ${seat}`);
});

test('furniture of one office does not stand in another', () => {
  for (const item of FLOORPLAN.furniture) {
    if (item.unit) assert.equal(zoneAt(item)?.unit, item.unit, `${item.type} of ${item.unit} stands in ${zoneAt(item)?.id}`);
  }
});

test('the neighbours work, walk about and find their way back', () => {
  const sim = new GameSimulation({ seed: 7 });
  sim.addPlayer({ id: 'p1', name: 'Test', characterId: 'aman' });
  const wasOut = new Set();
  for (let step = 0; step < 20 * 180; step++) {
    sim.step();
    sim.outbox.length = 0;
    for (const person of sim.neighbours) {
      if (person.isOut) wasOut.add(person.id);
      assert.ok(Number.isFinite(person.x) && Number.isFinite(person.z), `${person.name} has left the floor`);
    }
  }
  assert.ok(wasOut.size >= 15, `only ${wasOut.size} people ever left their desk`);
  const lost = sim.neighbours.filter((person) => !person.isOut && !person.seat && person.profile.unit);
  assert.deepEqual(lost.map(({ name }) => name), []);
});

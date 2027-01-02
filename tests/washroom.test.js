import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../shared/GameSimulation.js';
import { visitWashroom } from '../shared/ai/washroom.js';
import { BOSS_SENSES, MODES } from '../shared/constants.js';
import { FLOORPLAN, findSeat } from '../shared/floorplan.js';
import { listInteractions } from '../shared/interactions.js';

const newGame = () => new GameSimulation({ mode: MODES.SANDBOX, seed: 7, events: false, neighbours: false });
const wait = (sim, seconds) => { for (let i = 0; i < seconds * 20; i++) sim.step(); };
const isWashroomPlace = (id) => Boolean(findSeat(id)?.washroom);

test('a visit to the washroom has all its parts, in the right order', () => {
  const sim = newGame();
  const usha = sim.coworker('usha');
  Object.assign(usha, { x: FLOORPLAN.spots.ladiesQueue.x, z: FLOORPLAN.spots.ladiesQueue.z });
  usha.leaveSeat();
  let isDone = false;
  usha.start((function* () { yield* visitWashroom(usha); isDone = true; for (;;) yield; })());
  const seen = [];
  for (let i = 0; i < 20 * 120 && !isDone; i++) {
    sim.step();
    if (seen.at(-1) !== usha.anim) seen.push(usha.anim);
  }
  assert.ok(isDone, 'she comes out again');
  const order = ['pantsDown', 'toiletPaper', 'pantsUp', 'flushToilet', 'soap', 'wash'].map((anim) => seen.indexOf(anim));
  assert.ok(order.every((place, i) => place >= 0 && (i === 0 || place > order[i - 1])), seen.join(' → '));
});

test('everybody at once: nobody gets stuck, and no place stays taken', () => {
  const sim = newGame();
  let visits = 0;
  for (const person of [...sim.coworkers, sim.boss]) {
    person.leaveSeat();
    Object.assign(person, { x: FLOORPLAN.spots.washroomPassage.x, z: FLOORPLAN.spots.washroomPassage.z });
    person.start((function* () { yield* visitWashroom(person); visits++; person.leaveSeat(); for (;;) yield; })());
  }
  wait(sim, 400);
  assert.equal(visits, sim.coworkers.length + 1);
  assert.deepEqual([...sim.seatOccupants.keys()].filter(isWashroomPlace), []);
});

test('behind a locked door nobody can see a player, and knocking gets an answer', () => {
  const sim = newGame();
  const player = sim.addPlayer({ id: 'p1', name: 'Jatin', characterId: 'aman' });
  const toilet = findSeat('gentsToilet1');
  sim.boss.start((function* () { for (;;) yield; })());
  sim.boss.leaveSeat();
  Object.assign(player, { ...toilet.approach, seatId: null });
  const inFront = { x: toilet.approach.x + Math.sin(toilet.heading) * 1.1, z: toilet.approach.z + Math.cos(toilet.heading) * 1.1 };
  Object.assign(sim.boss, { ...inFront, yaw: toilet.heading + Math.PI });
  assert.equal(sim.suspicion.canSee(sim.boss, player, BOSS_SENSES), true, 'the door is still open');
  sim.sitDown(player, toilet);
  assert.equal(sim.suspicion.canSee(sim.boss, player, BOSS_SENSES), false, 'now it is locked');
  assert.equal(listInteractions(sim.view, player)[0].actions[0].label, 'Flush and go');

  sim.standUp(player);
  sim.boss.seat = toilet;
  sim.seatOccupants.set(toilet.id, 'boss');
  Object.assign(sim.boss, { x: toilet.x, z: toilet.z });
  Object.assign(player, { ...inFront, yaw: toilet.heading + Math.PI });
  sim.outbox.length = 0;
  sim.knock(player, sim.boss);
  assert.ok(sim.outbox.some(({ type, id }) => type === 'speech' && id === 'boss'), 'somebody is in there');
});

test('players only see the places of their own washroom', () => {
  const sim = newGame();
  const player = sim.addPlayer({ id: 'p1', name: 'Zoya', characterId: 'zoya' });
  const basin = findSeat('gentsBasin1');
  Object.assign(player, { ...basin.approach, seatId: null });
  assert.ok(!listInteractions(sim.view, player).some((option) => option.target === `seat:${basin.id}`));
});

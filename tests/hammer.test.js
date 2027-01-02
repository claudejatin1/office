import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../shared/GameSimulation.js';
import { MODES, TICK_SECONDS } from '../shared/constants.js';
import { FLOORPLAN, findSeat } from '../shared/floorplan.js';
import { distance, headingTo } from '../shared/geometry.js';

const { spots } = FLOORPLAN;

function newGame({ players = ['Jatin'], ...options } = {}) {
  const sim = new GameSimulation({ mode: MODES.SANDBOX, seed: 11, events: false, neighbours: false, ...options });
  const team = players.map((name, i) => sim.addPlayer({ id: `p${i + 1}`, name, characterId: ['aman', 'zoya', 'dev'][i] }));
  const wait = (seconds) => { for (let t = 0; t < seconds; t += TICK_SECONDS) sim.step(); };
  return { sim, team, player: team[0], wait };
}

/** Nothing on the mind, and nowhere to go. */
function* daydream(person) { for (;;) yield* person.wait(1, 'idle'); }

/** Put a person in the middle of the corridor, looking north. */
function placeInCorridor(person, aside = 0) {
  person.leaveSeat();
  Object.assign(person, { x: spots.corridorMid.x, z: spots.corridorMid.z + aside, yaw: 0, state: 'routine' });
  person.start(daydream(person));
}

/** Put a player next to somebody: 0 is in front of them, Math.PI behind them. */
function standBeside(player, person, angle, metres = 1) {
  const heading = person.yaw + angle;
  Object.assign(player, { x: person.x + Math.sin(heading) * metres, z: person.z + Math.cos(heading) * metres, seatId: null });
  player.yaw = headingTo(player, person);
}

const hit = (sim, player, person) => sim.handle(player.id, { type: 'hit', yaw: headingTo(player, person) });
const said = (sim, id) => sim.outbox.filter((event) => event.type === 'speech' && event.id === id);

test('a coworker who is hit sees stars, complains, and goes on with the day', () => {
  const { sim, player, wait } = newGame();
  const bunty = sim.coworker('bunty');
  placeInCorridor(bunty);
  wait(0.2);
  standBeside(player, bunty, 0);
  const before = { x: bunty.x, z: bunty.z };
  hit(sim, player, bunty);
  wait(0.4);
  assert.equal(bunty.anim, 'bonked');
  assert.ok(sim.outbox.some((event) => event.type === 'bonk' && event.id === 'bunty' && event.by === 'p1'));
  wait(1);
  assert.ok(distance(bunty, before) > 0.2, 'he stumbles');
  assert.ok(said(sim, 'bunty').length > 0, 'and says so');
  assert.ok(player.points > 0);
  wait(1);
  assert.ok(bunty.friendshipWith(player) < 0, 'he will remember this');
  wait(20);
  assert.notEqual(bunty.anim, 'bonked');
  assert.equal(bunty.scripts.length, 1, 'nothing is left over');
});

test('three hits in a row are too many', () => {
  const { sim, player, wait } = newGame();
  const arvind = sim.coworker('arvind');
  placeInCorridor(arvind);
  arvind.report = { playerId: 'p1', since: 0 };
  for (let i = 0; i < 3; i++) {
    standBeside(player, arvind, 0);
    hit(sim, player, arvind);
    wait(0.7);
  }
  assert.equal(arvind.state, 'dizzy');
  wait(1);
  assert.equal(arvind.anim, 'dizzy', 'he sits on the floor');
  const sayings = said(sim, 'arvind').length;
  standBeside(player, arvind, 0);
  hit(sim, player, arvind);
  wait(0.5);
  assert.equal(said(sim, 'arvind').length, sayings, 'another hit changes nothing');
  wait(8);
  assert.notEqual(arvind.state, 'dizzy');
});

test('some people hit back, and players drop what they carry', () => {
  const { sim, player, wait } = newGame();
  const joy = sim.coworker('joy');
  placeInCorridor(joy);
  wait(0.2);
  standBeside(player, joy, 0, 1.2);
  sim.giveItem(player, 'samosa');
  joy.start(joy.hitBack(player));
  let isStunned = false;
  for (let i = 0; i < 100 && !isStunned; i++) { sim.step(); isStunned = sim.hammer.isStunned(player); }
  assert.ok(isStunned, 'she gets the player');
  sim.step();
  assert.equal(player.anim, 'bonked');
  assert.equal(player.held, null);
  assert.equal(sim.drops.size, 1);

  const place = { x: player.x, z: player.z };
  sim.handle('p1', { type: 'move', commands: [{ seq: 1, dt: 0.05, mx: 1, mz: 0 }] });
  assert.ok(distance(player, place) < 0.01, 'nobody walks with stars around their head');
  assert.equal(sim.hammer.canBeHit(player), false, 'and nobody is hit twice in a row');
  wait(2);
  sim.handle('p1', { type: 'move', commands: [{ seq: 2, dt: 0.05, mx: 1, mz: 0 }] });
  assert.ok(distance(player, place) > 0.05, 'after a moment it is over');
});

test('whoever hits the boss from the front is caught', () => {
  const { sim, player, wait } = newGame();
  placeInCorridor(sim.boss);
  wait(0.2);
  standBeside(player, sim.boss, 0);
  hit(sim, player, sim.boss);
  wait(0.4);
  assert.ok(sim.isCaught(player));
  assert.ok(sim.boss.irritation > 10);
  assert.equal(player.points, 0);
  assert.ok(sim.outbox.some((event) => event.type === 'caught' && event.reason === 'hitting the boss'));
});

test('from behind everybody watches, and there is time to run away', () => {
  const { sim, player, wait } = newGame();
  const { boss } = sim;
  placeInCorridor(boss);
  wait(0.2);
  standBeside(player, boss, Math.PI);
  hit(sim, player, boss);
  const scene = sim.outbox.find((event) => event.type === 'bonkScene');
  assert.deepEqual(scene.watchers, ['p1']);
  wait(1);
  assert.equal(player.anim, 'bigSwing');
  assert.equal(boss.anim, 'idle', 'he has no idea');
  wait(0.4);
  assert.equal(boss.anim, 'bonked');
  assert.equal(boss.state, 'dizzy');
  wait(0.6);
  assert.equal(player.anim, 'emote_innocent');
  wait(4);
  assert.equal(boss.state, 'dizzy', 'the scene is over, but not the stars');
  assert.equal(sim.isWatching(player), false);
  Object.assign(player, { ...spots.pantryChatA, seatId: null });
  wait(4);
  assert.equal(boss.state, 'searching');
  assert.equal(boss.hat, 'hardHat');
  wait(10);
  assert.equal(player.stats.caught, 0);

  // The next one goes *tock*.
  placeInCorridor(boss);
  wait(0.2);
  standBeside(player, boss, Math.PI);
  hit(sim, player, boss);
  wait(0.4);
  assert.ok(sim.isCaught(player), 'the helmet helps');
  wait(60);
  assert.equal(boss.hat, null, 'he does not wear it for ever');
});

test('after the second bonk he keeps the helmet on, until somebody takes it', () => {
  const { sim, player, wait } = newGame();
  const { boss } = sim;
  const takeHelmet = (angle) => {
    standBeside(player, boss, angle);
    sim.handle('p1', { type: 'interact', target: 'person:boss', action: 'takeHelmet' });
    wait(1.2);
  };
  placeInCorridor(boss);
  boss.bonks = 2;
  boss.start(boss.countStarsAndHunt({ x: boss.x, z: boss.z - 1 }));
  Object.assign(player, { ...spots.pantryChatA, seatId: null });
  wait(100);
  assert.equal(boss.hat, 'hardHat', 'it is still on his head');

  placeInCorridor(boss);
  wait(0.2);
  takeHelmet(0);
  assert.equal(player.held, null, 'not from the front');
  sim.giveItem(player, 'samosa');
  takeHelmet(Math.PI);
  assert.equal(player.held, 'helmet');
  assert.equal(sim.drops.size, 1, 'the samosa had to go');
  assert.equal(boss.hat, null);
  wait(3);
  assert.equal(boss.suspectsNothing(player), true, 'there is time for another bonk');

  // Now it protects the player …
  sim.outbox.length = 0;
  sim.hammer.hit(sim.coworker('joy'), player);
  assert.ok(sim.outbox.some((event) => event.type === 'bonk' && event.hat === 'hardHat'));
  assert.equal(sim.hammer.isStunned(player), false);
  // … and after a while he feels the cold.
  Object.assign(player, { ...spots.pantryChatA, seatId: null });
  wait(6);
  assert.equal(boss.state, 'searching');
  sim.catchPlayer(player, 'testing');
  assert.equal(player.held, null);
  assert.equal(boss.hat, 'hardHat', 'he takes it back');
});

test('whoever stays behind the boss gets the blame', () => {
  const { sim, player, wait } = newGame();
  placeInCorridor(sim.boss);
  wait(0.2);
  standBeside(player, sim.boss, Math.PI);
  hit(sim, player, sim.boss);
  wait(13);
  assert.equal(player.stats.caught, 1);
});

test('a hit in the middle of a scolding frees a friend', () => {
  const { sim, team: [victim, hero], wait } = newGame({ players: ['Jatin', 'Zoya'] });
  const { boss } = sim;
  placeInCorridor(boss);
  wait(0.2);
  standBeside(victim, boss, 0);
  sim.catchPlayer(victim, 'testing');
  wait(1.5);
  assert.equal(boss.state, 'scolding');
  standBeside(hero, boss, Math.PI);
  hit(sim, hero, boss);
  wait(1.3);
  assert.equal(boss.state, 'dizzy');
  wait(0.5);
  assert.equal(sim.isCaught(victim), false);
});

test('walls and locked doors protect everybody', () => {
  const { sim, player, wait } = newGame();
  const arvind = sim.coworker('arvind');
  const toilet = findSeat('gentsToilet1');
  arvind.leaveSeat();
  Object.assign(arvind, { seat: toilet, x: toilet.x, z: toilet.z });
  arvind.start(daydream(arvind));
  standBeside(player, { ...toilet.approach, yaw: toilet.heading }, 0, 0.9);
  hit(sim, player, arvind);
  wait(0.5);
  assert.ok(!sim.outbox.some((event) => event.type === 'bonk'), 'the door is locked');

  const wall = FLOORPLAN.walls.find(({ x1, x2, z1, z2, height }) => height > 2 && Math.hypot(x2 - x1, z2 - z1) > 4);
  const middle = { x: (wall.x1 + wall.x2) / 2, z: (wall.z1 + wall.z2) / 2 };
  const along = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const side = (sign) => ({ x: middle.x + Math.cos(along) * 0.5 * sign, z: middle.z - Math.sin(along) * 0.5 * sign });
  assert.equal(sim.collision.isWallBetween(side(1), side(-1)), true);
});

test('hitting everybody for ten minutes breaks nothing', () => {
  const { sim, player, wait } = newGame({ neighbours: true, events: true });
  const { random } = sim;
  const isHit = new Set();
  const everybody = [...sim.agents()];
  for (let i = 0; i < 400; i++) {
    const isNext = (person) => !isHit.has(person.id) && sim.hammer.canBeHit(person);
    const person = everybody.find(isNext) ?? random.pick(everybody);
    if (!sim.isCaught(player) && !sim.isWatching(player)) {
      standBeside(player, person, random.range(0, Math.PI * 2), 0.9);
      hit(sim, player, person);
    }
    wait(0.6);
    for (const event of sim.outbox) if (event.type === 'bonk') isHit.add(event.id);
    sim.outbox.length = 0;
    wait(0.9);
  }
  assert.ok(isHit.size > 150, `${isHit.size} different people were hit`);
  for (const id of ['boss', 'peon', 'guard', 'joy']) assert.ok(isHit.has(id), `${id} was hit as well`);
  Object.assign(player, { ...spots.lift, seatId: null });
  wait(90);
  for (const person of sim.agents()) {
    assert.ok(Number.isFinite(person.x) && Number.isFinite(person.yaw), person.id);
    assert.ok(!['bonked', 'bonkedSit', 'dizzy', 'swing', 'swingLow'].includes(person.anim), `${person.id} still sees stars`);
    assert.ok(person.scripts.length <= 2, `${person.id} has ${person.scripts.length} things to do at once`);
    assert.notEqual(person.held, 'toyHammer');
  }
  // Whoever belongs to a desk is there, or on the way.
  const lost = sim.neighbours.filter((person) => person.home && !person.seat && !person.isOut && person.anim === 'type');
  assert.deepEqual(lost.map(({ id }) => id), []);
});

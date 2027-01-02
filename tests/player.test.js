import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../shared/CollisionWorld.js';
import { FLOORPLAN } from '../shared/floorplan.js';
import { MODES } from '../shared/constants.js';
import { listInteractions } from '../shared/interactions.js';
import { LocalSession } from '../client/src/network/LocalSession.js';
import { WorldState } from '../client/src/network/WorldState.js';
import { PlayerController } from '../client/src/player/PlayerController.js';

const FRAME = 1 / 60;
const STILL = { x: 0, y: 0, run: false, crouch: false };
const FORWARD = { ...STILL, y: 1 };
const BACK = { ...STILL, y: -1 };

/** The same parts a browser uses while playing, without the picture. */
function startPlaying() {
  const world = new WorldState();
  const session = new LocalSession();
  const controller = new PlayerController({ world, collision: new CollisionWorld(FLOORPLAN), send: (message) => session.send(message) });
  session.onMessage = (message) => {
    if (message.type === 'newGame') {
      world.reset(message, session.delay);
      controller.reset();
      return;
    }
    world.apply(message);
    controller.confirm();
    if (message.events?.some(({ type }) => type === 'sentToDesk' || type === 'moved')) controller.reset();
  };
  session.start({ name: 'Test', characterId: 'aman' }, { mode: MODES.SANDBOX, events: false });
  const { sim } = session.host;
  const [player] = sim.players.values();
  const play = (seconds, input) => {
    for (let time = 0; time < seconds; time += FRAME) {
      controller.update(FRAME, input, 0);
      session.update(FRAME);
      world.update();
    }
  };
  return { world, session, controller, sim, player, play };
}

/** Walk about for a while, then get caught and sent back to the desk. */
function getCaught(game) {
  for (let i = 0; i < 6; i++) { game.play(1, FORWARD); game.play(1, BACK); }
  game.sim.catchPlayer(game.player, 'testing');
  // The boss decides how long this takes, but not longer than this.
  for (let waited = 0; waited < 11 && game.sim.isCaught(game.player); waited += 0.5) game.play(0.5, STILL);
  game.play(0.5, STILL);
  assert.equal(game.player.seatId, game.player.deskId, 'the player should sit at their desk now');
}

test('a caught player can walk away from the chair at once', () => {
  const game = startPlaying();
  getCaught(game);
  game.play(0.3, FORWARD);
  assert.equal(game.player.seatId, null, 'the player is stuck on the chair');
  const before = { x: game.player.x, z: game.player.z };
  game.play(1, BACK);
  game.play(1, FORWARD);
  game.play(0.5, BACK);
  assert.ok(Math.hypot(game.player.x - before.x, game.player.z - before.z) > 0.2, 'the player cannot walk');
  assert.ok(Math.hypot(game.player.x - game.controller.position.x, game.player.z - game.controller.position.z) < 0.5, 'browser and host disagree about the place');
});

test('a seated player can always stand up with a button', () => {
  const game = startPlaying();
  getCaught(game);
  const options = listInteractions(game.sim.view, game.player);
  assert.equal(options.at(-1).actions[0].id, 'stand');
  game.session.send({ type: 'interact', target: `seat:${game.player.seatId}`, action: 'stand' });
  game.play(0.5, STILL);
  assert.equal(game.player.seatId, null);
});

test('skipping the scolding brings the player back to the desk quickly', () => {
  const game = startPlaying();
  game.sim.catchPlayer(game.player, 'testing');
  game.play(0.6, STILL);
  assert.ok(game.sim.isCaught(game.player));
  game.session.send({ type: 'skipShow' });
  game.play(0.6, STILL);
  assert.ok(!game.sim.isCaught(game.player));
  assert.equal(game.player.seatId, game.player.deskId);
});

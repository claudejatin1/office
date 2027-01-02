import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../shared/GameSimulation.js';
import { MODES, TICK_SECONDS } from '../shared/constants.js';
import { FLOORPLAN, findObject, zoneAt } from '../shared/floorplan.js';
import { listInteractions } from '../shared/interactions.js';

/** A player in the Cup Heist who does everything with the buttons on the screen. */
function startHeist() {
  const sim = new GameSimulation({ mode: MODES.STORY, seed: 3, events: false, neighbours: false, missionId: 'cup-heist' });
  const player = sim.addPlayer({ id: 'p1', name: 'Jatin', characterId: 'aman' });
  const wait = (seconds) => { for (let t = 0; t < seconds; t += TICK_SECONDS) sim.step(); };
  const goTo = (place) => { Object.assign(player, { x: place.x, z: place.z, seatId: null }); sim.collision.resolve(player, 0.25); };
  const use = (option, action) => {
    assert.ok(sim.interactions.begin(player, option.target, action), `"${action}" should be possible`);
    wait(2);
    sim.interactions.finish(player, true);
  };
  return { sim, player, wait, goTo, use };
}

test('the Cup Heist can be played from start to finish with the buttons on the screen', () => {
  const { sim, player, wait, goTo, use } = startHeist();
  const shelf = findObject('cupShelf');
  for (let stack = 1; stack <= 3; stack++) {
    goTo(sim.navigation.placeBeside(shelf, player));
    use({ target: 'object:cupShelf' }, 'takeCups');
    assert.equal(player.held, 'cups');

    goTo(FLOORPLAN.spots.cafeA);
    const [first] = listInteractions(sim.view, player);
    assert.equal(first.actions[0].label, 'Put it down here', 'putting it down comes before everything else');
    use(first, 'putDown');
    assert.equal(player.held, null);

    const delivered = [...sim.objectView().drops];
    assert.equal(delivered.length, stack, 'every stack stays where it was put');
    assert.ok(delivered.every((drop) => drop.y > 1 && zoneAt(drop).id === 'cafe'), 'on a table in the café');
    assert.ok(!listInteractions(sim.view, player).some((option) => option.target.startsWith('drop:')), 'and nobody takes it away by accident');
  }
  assert.equal(sim.missions.view().steps[0].done, true);

  for (let waited = 0; waited < 400 && sim.missions.view().status === 'running'; waited += 5) wait(5);
  assert.equal(sim.missions.view().status, 'won', 'Shankar finds the empty cupboard');
});

test('things that are put down elsewhere can be seen and picked up again', () => {
  const sim = new GameSimulation({ mode: MODES.SANDBOX, seed: 3, events: false, neighbours: false });
  const player = sim.addPlayer({ id: 'p1', name: 'Jatin', characterId: 'aman' });
  Object.assign(player, { x: FLOORPLAN.spots.corridorMid.x, z: FLOORPLAN.spots.corridorMid.z, seatId: null });
  sim.giveItem(player, 'samosa');
  sim.interactions.drop(player);
  const [drop] = sim.objectView().drops;
  assert.equal(drop.y, 0, 'on the floor');
  assert.ok(listInteractions(sim.view, player).some((option) => option.target === `drop:${drop.id}`));
});

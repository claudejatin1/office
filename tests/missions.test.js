import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation } from '../shared/GameSimulation.js';
import { MISSIONS, STORY_MISSIONS, findMission } from '../shared/missions/index.js';
import { MODES } from '../shared/constants.js';
import { Bot, playStep } from './helpers/bot.js';

/** Play a mission from start to finish and return how it went. */
function playMission(mission, seed) {
  // Difficulty 0: this checks that every mission works, not how good the bot is at hiding.
  const sim = new GameSimulation({ mode: mission.players > 1 ? MODES.COOP : MODES.MISSION, seed, difficulty: 0, events: false });
  const bots = Array.from({ length: mission.players }, (_, i) => new Bot(sim, `bot${i + 1}`, i % 2 ? 'zoya' : 'aman'));
  sim.startMission(mission.id);
  let index = -1;
  let scripts = [];
  while (sim.missions.isRunning) {
    if (sim.missions.current.index !== index) {
      index = sim.missions.current.index;
      scripts = playStep(sim, bots, sim.missions.step);
    }
    for (const script of scripts) script.next();
    sim.step();
    sim.outbox.length = 0;
  }
  return { ...sim.missions.current.result, index, seconds: Math.round(sim.missions.current.result.seconds) };
}

test('there are at least 50 unique, fully described missions', () => {
  assert.ok(MISSIONS.length >= 50, `only ${MISSIONS.length}`);
  assert.equal(new Set(MISSIONS.map((mission) => mission.id)).size, MISSIONS.length);
  assert.equal(new Set(MISSIONS.map((mission) => mission.name)).size, MISSIONS.length);
  for (const mission of MISSIONS) {
    for (const field of ['name', 'description', 'difficulty', 'timeLimit', 'reward', 'needs', 'steps', 'npcs', 'boss', 'fail']) {
      assert.ok(mission[field], `${mission.id} has no ${field}`);
    }
  }
  for (const id of STORY_MISSIONS) assert.equal(findMission(id).players, 1, `${id} cannot be played alone`);
});

for (const mission of MISSIONS) {
  test(`mission can be completed: ${mission.name}`, () => {
    const attempts = [];
    for (const seed of [11, 23, 37]) {
      try {
        const result = playMission(mission, seed);
        if (result.won) return;
        attempts.push(`step ${result.index + 1} "${mission.steps[result.index]?.label}": ${result.reason}`);
      } catch (error) {
        attempts.push(error.message);
      }
    }
    assert.fail(attempts.join(' | '));
  });
}

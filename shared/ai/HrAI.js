import { AGENT } from '../constants.js';
import { distance } from '../geometry.js';
import { FLOORPLAN, findSeat } from '../floorplan.js';
import { HR } from '../roster.js';
import { Agent } from './Agent.js';

const { spots, patrol } = FLOORPLAN;

/**
 * Ms. Lobo from HR. She steps out of the lift, walks through the office,
 * sits in the training room for a moment, and leaves again.
 * Anything odd she sees goes straight onto your record.
 */
export class HrAI extends Agent {
  constructor(sim) {
    super(sim, HR, spots.lift);
    this.kind = 'hr';
    this.state = 'visiting';
    this.finished = false;
    this.nextWitnessAt = 0;
  }

  *routine() {
    yield* this.walkTo(spots.officeEntry, { speed: AGENT.walkSpeed * 1.3 });
    this.say('hrArrives');
    yield* this.wait(3, 'talk');
    for (const stop of this.sim.random.shuffle(patrol.slice(0, 6)).slice(0, 3)) {
      yield* this.walkTo(stop);
      this.mutter('hrTalk', 0.9);
      yield* this.wait(3, 'write');
    }
    yield* this.sitAt(findSeat('hr'));
    yield* this.wait(14, 'type');
    yield* this.walkTo(spots.lift, { speed: AGENT.walkSpeed * 1.3 });
    this.finished = true;
    yield* this.wait(1);
  }

  witness(player, act) {
    if (this.sim.time < this.nextWitnessAt || distance(player, this) > 8) return;
    this.nextWitnessAt = this.sim.time + 10;
    this.say(`${player.name}, is that in the employee handbook? It is NOT.`, {}, { mood: 'suspicious' });
    this.sim.suspicion.add(player, 18 + act.level * 5, 'HR wrote it down');
    this.interrupt(this.wait(2.4, 'write'));
  }
}

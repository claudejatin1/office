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
    this.hitsToPassOut = Infinity;
  }

  *routine() {
    yield* this.walkTo(spots.officeEntry, { speed: AGENT.walkSpeed * 1.3 });
    yield* this.wait(this.say('hrArrives'), 'talk');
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
    this.interrupt(this.writeDown(player, 18 + act.level * 5));
  }

  /** There is a page about toy hammers in the handbook. It is a long page. */
  *answerHit(player) {
    yield* this.face(player);
    yield* this.writeDown(player, 40);
  }

  *writeDown(player, amount) {
    const seconds = this.say('hrHandbook', { name: player.name });
    this.sim.suspicion.add(player, amount, 'HR wrote it down');
    yield* this.wait(seconds, 'write');
  }
}

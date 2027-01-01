import { AGENT } from '../constants.js';
import { distance, headingTo } from '../geometry.js';
import { FLOORPLAN, findSeat, zoneAt } from '../floorplan.js';
import { findCompany } from '../floor/companies.js';
import { Agent } from './Agent.js';

const { spots } = FLOORPLAN;

/** At most this many neighbours walk around at the same time. */
const MAX_WALKERS = 11;
/** Nobody hears what is said further away than this, so it is not said at all. */
const EARSHOT = 9;
/** Free seats in the shared areas. */
const LOUNGE_SEATS = FLOORPLAN.seats.filter((seat) => seat.kind === 'lounge');
const CAFE_SPOTS = ['cafeA', 'cafeB', 'cafeC'];

/** What people do while they sit at a desk: [animation, weight]. */
const DESK_WORK = [['type', 10], ['think', 3], ['drinkSit', 1.5], ['phoneSit', 1.2], ['talkSit', 0.8], ['relax', 0.5]];
const MANAGER_WORK = [['type', 3], ['phoneSit', 4], ['read', 3], ['relax', 2], ['sleep', 1]];
const MEETING_WORK = [['sit', 5], ['talkSit', 3], ['think', 3], ['read', 1], ['sleep', 0.6]];
const LOUNGE_WORK = [['sit', 3], ['phoneSit', 3], ['drinkSit', 2], ['talkSit', 1.5], ['relax', 2]];

/**
 * Somebody from another company on the floor.
 *
 * They have their own work and their own problems: they do not care about our boss and never
 * tell on anybody. They fill the floor with life, and they have often seen where he went.
 */
export class NeighbourAI extends Agent {
  /** @param {object} profile  from neighbours.js */
  constructor(sim, profile) {
    super(sim, profile, profile.seat ? findSeat(profile.seat) : spots.corridorMid);
    this.kind = 'neighbour';
    this.state = null;
    this.isOut = false;
    this.hasIntroduced = new Set();
    this.home = profile.seat ? findSeat(profile.seat) : null;
    this.nextWitnessAt = 0;
    if (this.home && !profile.startsOutside) this.#takeSeat(this.home);
    else if (this.home) this.#startOnTheWay();
  }

  #takeSeat(seat) {
    this.seat = seat;
    this.sim.seatOccupants.set(seat.id, this.id);
    Object.assign(this, { x: seat.x, z: seat.z, yaw: seat.heading, anim: 'sit' });
  }

  /** Somewhere in the corridor, already walking when the day starts. */
  #startOnTheWay() {
    const along = this.sim.random();
    const [from, to] = [spots.corridorMid, spots.corridorFar];
    this.x = from.x + (to.x - from.x) * along;
    this.z = from.z + (to.z - from.z) * along;
    this.sim.collision.resolve(this, AGENT.radius);
    this.isOut = true;
  }

  get isFree() { return Boolean(this.home) && !this.isOut && this.scripts.length <= 1; }

  *routine() {
    if (this.isOut) yield* this.comeHome();
    yield* DUTIES[this.profile.duty].call(this);
  }

  // ---- Talking ---------------------------------------------------------------------

  /** Say something, but only when a player is near enough to hear it. */
  chatter(key, chance = 1, words = {}) {
    const isHeard = [...this.sim.players.values()].some((player) => distance(player, this) < EARSHOT);
    if (isHeard) this.mutter(key, chance, words);
  }

  /** A player says hello. The first time, people like to explain what their company does. */
  greet(player) {
    const company = findCompany(this.profile.unit);
    const isNew = company && !this.hasIntroduced.has(player.id);
    this.hasIntroduced.add(player.id);
    const key = { reception: 'neighbourReception', guard: 'neighbourGuard', cleaner: 'neighbourCleaner', courier: 'neighbourCourier', manager: 'neighbourManager' }[this.profile.duty] ?? 'neighbourHello';
    this.say(isNew ? `Hi! ${company.name}. ${company.does}` : key, { name: player.name }, { seconds: 4 });
    this.interrupt(this.listenTo(player, 2.6));
  }

  /** They see everybody who walks past, also our boss. */
  tellWhereBossIs(player) {
    const { boss } = this.sim;
    const place = zoneAt(boss);
    const key = place?.id === 'bossCabin' ? 'neighbourBossCabin' : distance(boss, this) < 7 ? 'neighbourBossNear' : 'neighbourBossAway';
    this.say(key, { place: place?.name ?? 'corridor' }, { seconds: 4 });
    this.interrupt(this.listenTo(player, 2.6));
  }

  /** They see a player doing something odd. It is not their company, so it is not their problem. */
  witness() {
    if (this.sim.time < this.nextWitnessAt) return;
    this.nextWitnessAt = this.sim.time + 14;
    this.say('neighbourWitness');
  }

  // ---- Life at the desk, and away from it ---------------------------------------------

  /** Spend some time sitting, with a few different things to do. */
  *sitAndDo(activities, seconds, line = null) {
    let left = seconds;
    while (left > 0) {
      const chunk = Math.min(left, this.sim.random.range(5, 14));
      const anim = this.sim.random.weighted(activities);
      this.state = anim === 'sleep' ? 'sleeping' : null;
      if (line && anim !== 'sleep') this.chatter(line, 0.16);
      yield* this.wait(chunk, anim);
      left -= chunk;
    }
    this.state = null;
  }

  *comeHome() {
    try {
      while (!(yield* this.sitAt(this.home))) {
        // A stranger sits in the chair.
        this.say('neighbourChair');
        yield* this.wait(6, 'confused');
      }
    } finally {
      this.isOut = false;
    }
  }

  /** Leave the desk for a moment: one thing to do, then back again. */
  *goOut() {
    this.isOut = true;
    const errand = this.sim.random.weighted(ERRANDS);
    yield* errand.call(this);
    this.held = null;
    yield* this.comeHome();
  }

  get mayGoOut() {
    return this.sim.neighbours.reduce((count, person) => count + (person.isOut ? 1 : 0), 0) < MAX_WALKERS;
  }
}

/** Reasons to get up: [script, weight]. `this` is the neighbour. */
const ERRANDS = [
  [function* tea() {
    const target = this.sim.random.pick([...CAFE_SPOTS, 'pantryChatA', 'pantryChatC']);
    if (!(yield* this.walkTo(spots[target], { near: 0.5 }))) return;
    this.held = this.sim.random.pick(['tea', 'coffee', 'samosa']);
    this.chatter('neighbourPantry', 0.6);
    yield* this.wait(this.sim.random.range(8, 16), 'drink');
  }, 5],
  [function* washroom() {
    const { washroom } = this.profile;
    yield* this.walkTo(spots[this.sim.random.pick([`${washroom}StallA`, `${washroom}StallB`])]);
    yield* this.wait(this.sim.random.range(5, 9), 'idle');
    yield* this.walkTo(spots[this.sim.random.pick([`${washroom}SinkA`, `${washroom}SinkB`])]);
    yield* this.wait(3, 'wash');
  }, 2.5],
  [function* water() {
    yield* this.walkTo(spots.waterDispenser);
    yield* this.wait(4, 'drink');
  }, 2],
  [function* lounge() {
    const free = LOUNGE_SEATS.filter((seat) => !this.sim.seatOccupants.has(seat.id));
    if (free.length === 0 || !(yield* this.sitAt(this.sim.random.pick(free)))) return;
    yield* this.sitAndDo(LOUNGE_WORK, this.sim.random.range(20, 40), 'neighbourPhone');
  }, 3],
  [function* phoneWalk() {
    this.chatter('neighbourPhone');
    for (const spot of this.sim.random.shuffle([spots.corridorMid, spots.corridorFar, spots.corridorTurn]).slice(0, 2)) {
      yield* this.walkTo(spot, { anim: 'phoneWalk', speed: AGENT.walkSpeed * 0.8, near: 0.6 });
      this.chatter('neighbourPhone', 0.7);
      yield* this.wait(3, 'phone');
    }
  }, 2.5],
  [function* colleague() {
    const friend = this.sim.random.pick(this.sim.neighbours.filter((other) => other !== this && other.profile.unit === this.profile.unit && other.seat));
    if (!friend || !(yield* this.walkTo(friend.seat.approach, { near: 0.5 }))) return;
    yield* this.face(friend);
    this.chatter('neighbourHello', 0.5, { name: friend.name });
    yield* this.wait(this.sim.random.range(6, 12), 'talk');
  }, 4],
];

/** What fills the day of each kind of neighbour. `this` is the neighbour. */
const DUTIES = {
  *work() {
    if (!this.seat) yield* this.comeHome();
    // The first time is short for some, so that not everybody gets up at once.
    yield* this.sitAndDo(DESK_WORK, this.sim.random.range(15, 90), 'neighbourWork');
    if (this.mayGoOut) yield* this.goOut();
  },

  *manager() {
    yield* this.sitAndDo(MANAGER_WORK, 60, 'neighbourManagerWork');
  },

  *meeting() {
    yield* this.sitAndDo(MEETING_WORK, 60, 'neighbourMeeting');
  },

  *lounge() {
    yield* this.sitAndDo(LOUNGE_WORK, 60, 'neighbourPhone');
  },

  *reception() {
    yield* this.sitAndDo([['type', 5], ['phoneSit', 3], ['talkSit', 1]], 60, 'neighbourReceptionWork');
  },

  /** Stands at the gate and looks very important. */
  *guard() {
    yield* this.walkTo(spots.gateGuard);
    this.yaw = headingTo(this, spots.receptionDesk);
    yield* this.wait(this.sim.random.range(14, 26), 'idle');
    this.chatter('neighbourGuard', 0.5);
    yield* this.walkTo(spots.gateInside);
    yield* this.wait(5, 'look');
  },

  /** Mops her way along the corridors. */
  *cleaner() {
    const places = ['corridorMid', 'corridorFar', 'corridorTurn', 'washroomPassage', 'receptionDesk', 'corridorShort'];
    yield* this.walkTo(spots[this.sim.random.pick(places)], { near: 0.6 });
    for (let i = 0; i < 3; i++) {
      this.chatter('neighbourCleaner', 0.35);
      yield* this.wait(4, 'mop');
      const step = { x: this.x + this.sim.random.range(-1.4, 1.4), z: this.z + this.sim.random.range(-1.4, 1.4) };
      if (this.sim.navigation.isStraightWalkable(this, step)) yield* this.walkTo(step, { speed: AGENT.walkSpeed * 0.6 });
    }
  },

  /** Always in a hurry, never in the right office. */
  *courier() {
    this.held = 'parcel';
    const target = this.sim.random.pick(this.sim.neighbours.filter((person) => person.profile.unit && person.seat?.unit));
    if (target && (yield* this.walkTo(target.seat.approach, { speed: AGENT.walkSpeed * 1.5, near: 0.7 }))) {
      yield* this.face(target);
      this.chatter('neighbourCourier', 0.8);
      yield* this.wait(3, 'talk');
    }
    this.held = null;
    yield* this.walkTo(spots.gateInside, { speed: AGENT.walkSpeed * 1.5 });
    yield* this.walkTo(spots.lift, { speed: AGENT.walkSpeed * 1.5 });
    yield* this.wait(this.sim.random.range(6, 14), 'idle');
  },
};

import { AGENT } from '../constants.js';
import { clamp, distance } from '../geometry.js';
import { FLOORPLAN, findSeat, sayPlace } from '../floorplan.js';
import { CONFUSION, CONVERSATIONS } from '../dialogue.js';
import { PAUSE, secondsToSay } from '../speech.js';
import { Agent } from './Agent.js';
import { visitWashroom } from './washroom.js';

const { spots } = FLOORPLAN;

/**
 * One of the ten coworkers. The personality lives in roster.js:
 * how they spend the day, how nervous they are, and what they do when they see mischief.
 */
export class CoworkerAI extends Agent {
  constructor(sim, profile) {
    const desk = findSeat(profile.desk);
    super(sim, profile, desk.approach);
    this.kind = 'coworker';
    this.desk = desk;
    this.yaw = desk.heading;
    /** playerId → -100 (enemy) … 100 (best friend) */
    this.friendship = new Map();
    this.nextWitnessAt = 0;
    /** Set while walking to the boss to tell on somebody. */
    this.report = null;
    this.lastActivity = null;
    this.rumours = new Set();
    this.touring = false;
  }

  /** Not in the middle of something important. */
  get isFree() {
    return !this.report && !this.touring && this.scripts.length <= 1 && !['event', 'washroom'].includes(this.state);
  }

  friendshipWith(player) {
    return this.friendship.get(player.id) ?? 0;
  }

  befriend(player, amount) {
    const bonus = amount > 0 ? player.perks.liked ?? 1 : 1;
    this.friendship.set(player.id, clamp(this.friendshipWith(player) + amount * bonus, -100, 100));
  }

  // ---- Daily routine ----------------------------------------------------------------

  *routine() {
    // Start the day seated so the office looks alive from the first second.
    if (!this.lastActivity) yield* this.work();
    for (;;) {
      this.state = 'routine';
      const entries = Object.entries(this.profile.routine)
        .map(([activity, weight]) => [activity, activity === this.lastActivity && activity !== 'work' ? weight * 0.2 : weight]);
      const activity = this.sim.random.weighted(entries);
      this.lastActivity = activity;
      yield* ACTIVITIES[activity].call(this);
      if (activity !== 'work') yield* this.work(this.sim.random.range(8, 18));
    }
  }

  *work(seconds = this.sim.random.range(14, 32)) {
    this.lastActivity ??= 'work';
    const seated = yield* this.sitAt(this.desk);
    if (!seated) {
      yield* this.wait(this.say('ownChair') + 1, 'confused');
      return;
    }
    yield* this.wait(1, 'type');
    this.sim.triggerPranks('coworkerComputer', this, `pc-${this.id}`);
    let left = seconds;
    while (left > 0) {
      const chunk = Math.min(left, this.sim.random.range(5, 9));
      yield* this.wait(chunk, this.sim.random.chance(0.8) ? 'type' : 'think');
      this.mutter(WORK_LINES[this.id] ?? 'work', 0.22);
      this.sim.commentOnWeather(this);
      left -= chunk;
    }
  }

  // ---- Noticing things ------------------------------------------------------------------

  /**
   * This coworker saw a player doing something odd.
   * @param {object} act { label, level, place }
   */
  witness(player, act) {
    if (this.sim.time < this.nextWitnessAt || this.report || this.state === 'event') return;
    this.nextWitnessAt = this.sim.time + 9;
    const reaction = this.#chooseReaction(this.profile.witness, player, act.level);
    this.sim.emit('witnessed', { playerId: player.id, npcId: this.id, reaction });
    this.react(reaction, player, act);
  }

  /** Friends laugh, everybody else may tell the boss. */
  #chooseReaction(habits, player, level) {
    const friendship = this.friendshipWith(player);
    return this.sim.random.weighted(Object.entries(habits).map(([reaction, weight]) => {
      let score = weight;
      if (reaction === 'report' || reaction === 'panic') score *= clamp(1 - friendship / 50, 0, 2) * (0.6 + level * 0.25);
      if (reaction === 'help' || reaction === 'laugh' || reaction === 'warn') score *= clamp(1 + friendship / 60, 0.3, 3);
      return [reaction, score];
    }));
  }

  /** Hit on the head by a player. Who has something more important to do only rubs it. */
  *answerHit(by) {
    const player = this.sim.playerById(by.id);
    if (!player) return;
    this.befriend(player, -10);
    yield* this.face(player, 0.5);
    if (this.report || this.touring || this.state === 'event') return;
    const act = { level: 2, place: sayPlace(this.sim.zoneOf(player)) };
    this.react(this.#chooseReaction(this.profile.whenHit, player, act.level), player, act);
  }

  react(reaction, player, act) {
    const words = { name: player.name, place: act.place };
    const pose = { laugh: 'laugh', ignore: 'shrug', ask: 'confused', warn: 'point', scold: 'scoldSmall', help: 'cheer' }[reaction];
    if (pose) {
      this.say(`witness_${reaction}`, words);
      this.interrupt(this.wait(2, this.seat ? 'talkSit' : pose));
      if (reaction === 'laugh') this.sim.awardPoints(player, 10, 'made somebody laugh');
      if (reaction === 'scold') this.befriend(player, -5);
      if (reaction === 'help') this.start(this.distractBoss());
      return;
    }
    if (reaction === 'panic') {
      this.say('witness_panic', words);
      this.sim.makeNoise({ x: this.x, z: this.z, radius: 12, kind: 'scream', source: this.id });
      this.interrupt(this.wait(2.6, 'panic'));
    } else if (reaction === 'hitBack') {
      this.start(this.hitBack(player));
    } else if (reaction === 'flee') {
      this.start(this.fleeFrom(player));
    } else if (reaction === 'report') {
      this.say('witness_report', words);
      this.start(this.reportToBoss(player, act));
    } else if (reaction === 'gossip') {
      this.say('witness_gossip', words);
      this.sim.awardPoints(player, 15, 'became office gossip');
      this.start(this.spreadGossip());
    }
  }

  /** Run away, and not quietly. */
  *fleeFrom(player) {
    this.say('witness_panic');
    this.sim.makeNoise({ x: this.x, z: this.z, radius: 9, kind: 'scream', source: this.id });
    const places = [spots.pantryChatB, spots.officeRear, spots.windowView, spots.corridorTurn, spots.printer];
    const farthest = places.reduce((best, place) => (distance(place, player) > distance(best, player) ? place : best));
    yield* this.walkTo(farthest, { speed: AGENT.hurrySpeed * 1.2, anim: 'run', near: 0.6 });
    yield* this.wait(2, 'panic');
  }

  /** Walk to the boss and tell on a player. A snack on the way can stop it. */
  *reportToBoss(player, act) {
    this.report = { playerId: player.id, since: this.sim.time };
    this.sim.emit('reportStarted', { npcId: this.id, playerId: player.id });
    try {
      const where = { x: player.x, z: player.z };
      yield* this.wait(1.2, 'talk');
      const boss = this.sim.boss;
      const reached = yield* this.chase(
        () => (boss.isInCabin ? spots.bossVisitor : boss),
        { speed: AGENT.walkSpeed * 1.2, near: 1.3, seconds: 40, anim: 'walk' },
      );
      if (reached && boss.state !== 'scolding') {
        yield* this.face(boss);
        const seconds = this.say('reportToBoss', { name: player.name, place: act.place });
        this.sim.emit('reportDelivered', { npcId: this.id, playerId: player.id });
        yield* this.wait(seconds, 'talk');
        if (this.sim.playerById(player.id)) {
          this.sim.suspicion.add(player, 30, 'a coworker told on you');
          boss.receiveReport(player, where);
        }
      }
    } finally {
      this.report = null;
    }
  }

  /** A tasty reason to forget everything. */
  acceptBribe(player) {
    const wasReporting = Boolean(this.report);
    this.report = null;
    this.befriend(player, 40);
    this.start(this.enjoyBribe(wasReporting));
    return wasReporting;
  }

  *enjoyBribe(wasReporting) {
    this.say(wasReporting ? 'reportStopped' : 'bribeThanks');
    yield* this.wait(3, this.seat ? 'drinkSit' : 'drink');
  }

  *distractBoss() {
    const boss = this.sim.boss;
    const reached = yield* this.chase(() => (boss.isInCabin ? spots.bossVisitor : boss), { near: 1.5, seconds: 25, anim: 'walk', speed: AGENT.walkSpeed * 1.3 });
    if (!reached || !['patrol', 'working', 'walking', 'relaxing', 'reading'].includes(boss.state)) return;
    this.say('playerDistract');
    boss.beDistracted(this, 9);
    yield* this.wait(9, 'talk');
  }

  /** Walk from desk to desk and tell everybody. Starts with people who have not heard it yet. */
  *spreadGossip() {
    const knowsAll = (friend) => [...this.rumours].every((rumour) => friend.rumours.has(rumour));
    const audience = this.sim.random.shuffle(this.sim.coworkers.filter((other) => other !== this))
      .sort((a, b) => Number(knowsAll(a)) - Number(knowsAll(b)))
      .slice(0, this.rumours.size > 0 ? 4 : 2);
    for (const friend of audience) yield* this.talkWith(friend);
  }

  /** Tell this coworker something juicy. Rumours spread when they next talk to people. */
  hearRumour(rumourId) {
    this.rumours.add(rumourId);
  }

  /** The boss has just left his cabin. */
  *warnOthers() {
    yield* this.wait(1.5);
    yield* this.wait(this.say('bossComing'), this.seat ? 'talkSit' : 'talk');
  }

  // ---- Talking to colleagues ---------------------------------------------------------------------

  *talkWith(friend) {
    if (!friend || friend === this || !friend.isFree) return;
    const beside = friend.seat ? friend.seat.approach : friend;
    const arrived = yield* this.walkTo(beside, { near: 0.7 });
    if (!arrived || !friend.isFree || distance(this, friend) > 2.4) return;
    yield* this.face(friend);
    const talk = this.sim.random.pick(CONVERSATIONS);
    yield* this.#takeTurns(friend, talk);
    for (const rumour of this.rumours) {
      if (!friend.rumours.has(rumour)) {
        friend.hearRumour(rumour);
        this.sim.emit('rumourSpread', { rumour, npcId: friend.id });
      }
    }
  }

  /** A talk in which the lines alternate. Nobody speaks before the other one has finished. */
  *#takeTurns(friend, lines) {
    friend.interrupt(friend.listenTo(this, lines.reduce((sum, line) => sum + secondsToSay(line) + PAUSE.people, 0)));
    for (const [index, line] of lines.entries()) {
      const isMyTurn = index % 2 === 0;
      yield* this.wait((isMyTurn ? this : friend).say(line) + PAUSE.people, isMyTurn ? 'talk' : 'listen');
    }
  }

  /** Two colleagues who both think the other one was looking for them. */
  *meetInConfusion(friend) {
    yield* this.chase(() => friend, { near: 1.2, seconds: 20, anim: 'walk', speed: AGENT.walkSpeed * 1.1 });
    yield* this.face(friend);
    yield* this.#takeTurns(friend, CONFUSION);
    this.sim.emit('wiresCrossed', { npcId: this.id });
  }

  /** Follow a player who offered a tour. */
  *followGuide(guide, seconds) {
    this.touring = true;
    this.say('tourStart');
    const end = this.sim.time + seconds;
    let lostFor = 0;
    try {
      while (this.sim.time < end && lostFor < 6 && this.sim.playerById(guide.id)) {
        const gap = distance(this, guide);
        if (gap > 1.8) yield* this.chase(() => guide, { near: 1.5, seconds: 1.2, anim: gap > 5 ? 'run' : 'walk', speed: gap > 5 ? AGENT.hurrySpeed * 1.25 : AGENT.walkSpeed * 1.25 });
        else yield* this.wait(0.3);
        lostFor = distance(this, guide) > 16 ? lostFor + 1.2 : 0;
      }
      if (lostFor >= 6) this.say('lost');
    } finally {
      this.touring = false;
    }
  }

  *attend(seat, seconds) {
    this.state = 'event';
    try {
      const seated = yield* this.sitAt(seat);
      yield* this.wait(seconds, seated ? 'sit' : 'listen');
    } finally {
      this.state = 'routine';
    }
  }

  *gatherAt(point, seconds, anim = 'idle') {
    this.state = 'event';
    try {
      yield* this.walkTo(point, { speed: AGENT.walkSpeed * 1.35 });
      yield* this.wait(seconds, anim);
    } finally {
      this.state = 'routine';
    }
  }
}

const WORK_LINES = { arvind: 'workSerious', kavya: 'workKavya', rehan: 'phoneCall', tara: 'askHelp' };

/** Every activity a coworker can choose. `this` is the coworker. */
const ACTIVITIES = {
  *work() {
    yield* this.work();
  },

  *pantry() {
    // Whoever finds the fridge in a mess has to open it first.
    const places = this.sim.isArmed('fridge') ? [spots.fridge] : [spots.pantryChatA, spots.pantryChatB, spots.pantryChatC, spots.cafeA, spots.cafeB];
    yield* this.walkTo(this.sim.random.pick(places));
    this.held = this.sim.random.pick(['tea', 'coffee', 'samosa']);
    this.sim.triggerPranks('fridge', this);
    this.mutter('pantry', 0.8);
    yield* this.wait(this.sim.random.range(8, 14), 'drink');
    const company = this.sim.coworkers.find((other) => other !== this && distance(other, this) < 4 && !other.seat);
    if (company) yield* this.talkWith(company);
    this.held = null;
  },

  *washroom() {
    yield* visitWashroom(this);
  },

  *print() {
    yield* this.walkTo(spots.printer);
    this.sim.playSound('printer', this);
    this.sim.triggerPranks('printer', this);
    this.mutter('print', 0.6);
    yield* this.wait(5, 'press');
  },

  *chat() {
    const friend = this.sim.random.pick(this.sim.coworkers.filter((other) => other !== this && other.isFree));
    yield* this.talkWith(friend);
  },

  *nap() {
    const seated = yield* this.sitAt(this.desk);
    if (!seated) return;
    this.state = 'sleeping';
    this.say('sleep');
    yield* this.wait(this.sim.random.range(14, 24), 'sleep');
    this.state = 'routine';
  },

  *water() {
    yield* this.walkTo(spots.waterDispenser);
    this.sim.triggerPranks('water', this);
    this.mutter('water', 0.5);
    yield* this.wait(4, 'drink');
  },

  *window() {
    yield* this.walkTo(spots.windowView);
    this.yaw = Math.PI / 2;
    this.mutter('window', 0.7);
    yield* this.wait(this.sim.random.range(6, 10), 'idle');
  },

  *phoneWalk() {
    this.say('phoneCall');
    for (const spot of [spots.paceA, spots.paceB, spots.paceA]) {
      yield* this.walkTo(spot, { anim: 'phoneWalk', speed: AGENT.walkSpeed * 0.75 });
      yield* this.wait(2.5, 'phone');
      this.mutter('phoneCall', 0.6);
    }
  },

  *dance() {
    yield* this.walkTo(spots.officeMiddle);
    this.mutter('dance', 0.9);
    yield* this.wait(5, 'dance');
  },

  *lost() {
    yield* this.walkTo(this.sim.random.pick([spots.corridorTurn, spots.corridorMid, spots.supplyShelf, spots.officeRear]));
    this.mutter('lost', 0.9);
    yield* this.wait(4, 'confused');
  },

  *ask() {
    const helper = this.sim.coworkers.find((other) => other.id === 'usha' && other.isFree) ?? this.sim.random.pick(this.sim.coworkers);
    this.mutter('askHelp', 0.8);
    yield* this.talkWith(helper);
  },

  *impress() {
    const boss = this.sim.boss;
    if (!boss.arrived || boss.isAlert) return;
    const reached = yield* this.chase(() => (boss.isInCabin ? spots.bossVisitor : boss), { near: 1.4, seconds: 14, anim: 'walk', speed: AGENT.walkSpeed });
    if (!reached) return;
    yield* this.face(boss);
    yield* this.wait(this.say('impress'), 'talk');
  },
};

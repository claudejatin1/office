import { distance } from './geometry.js';
import { FLOORPLAN, findSeat } from './floorplan.js';
import { HrAI } from './ai/HrAI.js';

const { spots, assembly } = FLOORPLAN;
const MEETING_SEATS = ['meetW1', 'meetE1', 'meetW2', 'meetE2', 'meetW3', 'meetE3'];

/** Wait inside an event script. */
function* pause(seconds) {
  let left = seconds;
  while (left > 0) left -= yield;
}

/**
 * Surprises that make every session different.
 * Each event is a script like the ones characters use. `weight` is how often it comes up.
 */
const EVENTS = {
  meeting: {
    title: 'Surprise meeting!', hint: 'Go to the meeting room. Or do not, and use the time.', weight: 3,
    *run(sim) {
      sim.boss.start(sim.boss.holdMeeting(26));
      const guests = sim.random.shuffle(sim.coworkers.filter((person) => !person.report)).slice(0, MEETING_SEATS.length);
      yield* pause(2.5);
      guests.forEach((guest, i) => guest.start(guest.attend(findSeat(MEETING_SEATS[i]), 30)));
      yield* pause(26);
      for (const player of sim.players.values()) {
        if (sim.zoneOf(player)?.id === 'meetingRoom') sim.awardPoints(player, 40, 'attended the meeting');
        else sim.suspicion.add(player, 22, 'you skipped the meeting');
      }
      yield* pause(12);
    },
  },
  hr: {
    title: 'HR is visiting!', hint: 'Ms. Lobo writes down everything odd she sees.', weight: 2,
    *run(sim) {
      const visitor = new HrAI(sim);
      sim.visitors.push(visitor);
      let limit = 150;
      while (!visitor.finished && limit > 0) limit -= yield;
      visitor.leaveSeat();
      sim.visitors.splice(sim.visitors.indexOf(visitor), 1);
    },
  },
  tea: {
    title: 'Tea is ready!', hint: 'Many desks are empty for a while.', weight: 3,
    *run(sim) {
      sim.peon.say('Tea is ready! Hot tea in the pantry! First come, first served!', {}, { seconds: 4 });
      sim.playSound('bell', spots.teaCounter);
      const places = [spots.pantryChatA, spots.pantryChatB, spots.pantryChatC, spots.cafeA, spots.cafeB];
      const thirsty = sim.random.shuffle(sim.coworkers.filter((person) => person.isFree)).slice(0, places.length);
      thirsty.forEach((person, i) => person.start(person.gatherAt(places[i], 14, 'drink')));
      yield* pause(45);
    },
  },
  urgent: {
    title: 'Urgent request!', hint: 'A coworker needs you at the printer within 40 seconds.', weight: 2,
    *run(sim) {
      const player = sim.random.pick([...sim.players.values()]);
      const person = sim.random.pick(sim.coworkers.filter((candidate) => candidate.isFree));
      if (!player || !person) return;
      person.say('urgentTask', { name: player.name }, { seconds: 4 });
      sim.tell(player, 'hint', { text: `${person.name} needs help! Go to the printer within 40 seconds.` });
      let left = 40;
      while (left > 0) {
        left -= yield;
        if (!sim.playerById(player.id)) return;
        if (distance(player, spots.printer) < 1.4) {
          sim.awardPoints(player, 60, `helped ${person.name}`);
          person.befriend(player, 35);
          person.say('bribeThanks', {}, { mood: 'happy' });
          return;
        }
      }
      person.befriend(player, -10);
    },
  },
  inspection: {
    title: 'Screen inspection!', hint: 'Sit at a desk and type before he sees you.', weight: 2,
    *run(sim) {
      sim.boss.start(sim.boss.inspectScreens());
      yield* pause(14);
      for (const player of sim.players.values()) {
        if (player.seatId && player.anim === 'type') sim.awardPoints(player, 30, 'looked very busy');
        else if (sim.zoneOf(player)?.id === 'office') sim.suspicion.add(player, 18, 'not at a desk during inspection');
      }
      yield* pause(20);
    },
  },
  drill: {
    title: 'Fire drill!', hint: 'Walk to reception. The office will be empty for a minute.', weight: 2,
    *run(sim) {
      sim.playSound('alarm', spots.officeEntry);
      sim.boss.start(sim.boss.joinDrill(assembly[0], 14));
      const crowd = sim.coworkers.filter((person) => !person.report);
      crowd.forEach((person, i) => person.start(person.gatherAt(assembly[i + 1], 14)));
      sim.random.pick(sim.coworkers).say('drill');
      yield* pause(24);
      sim.playSound('alarm', spots.officeEntry);
      yield* pause(16);
      for (const player of sim.players.values()) {
        if (['lobby', 'cafe'].includes(sim.zoneOf(player)?.id)) sim.awardPoints(player, 50, 'followed the fire drill');
      }
      yield* pause(8);
    },
  },
  birthday: {
    title: 'Cake in the pantry!', hint: 'Nobody knows whose birthday it is. Nobody asks.', weight: 1.5,
    *run(sim) {
      const host = sim.random.pick(sim.coworkers.filter((person) => person.isFree));
      host?.say('birthday', {}, { seconds: 4, mood: 'happy' });
      const places = [spots.pantryChatA, spots.pantryChatB, spots.pantryChatC, spots.snackShelf, spots.fridge];
      sim.random.shuffle(sim.coworkers.filter((person) => person.isFree)).slice(0, 5)
        .forEach((person, i) => person.start(person.gatherAt(places[i], 16, 'cheer')));
      yield* pause(38);
      for (const player of sim.players.values()) {
        if (sim.zoneOf(player)?.id === 'pantry') sim.awardPoints(player, 40, 'ate somebody\'s cake');
      }
      yield* pause(8);
    },
  },
  powerCut: {
    title: 'Power cut!', hint: 'In the dark, people see only half as far.', weight: 1.5,
    *run(sim) {
      sim.arm('lightSwitch', 'lightsOff', null);
      yield* pause(18);
      delete sim.objects.get('lightSwitch').effects.lightsOff;
      sim.touchObject('lightSwitch');
    },
  },
};

export const EVENT_NAMES = Object.keys(EVENTS);

/** Chooses when something unexpected happens and runs it. */
export class EventDirector {
  constructor(sim, { enabled = true, firstAfter = 55, gap = [55, 95] } = {}) {
    this.sim = sim;
    this.enabled = enabled;
    this.gap = gap;
    this.nextAt = firstAfter;
    this.scheduled = [];
    this.active = null;
    this.last = null;
  }

  /** Make an event happen after some seconds (used by missions). */
  schedule(name, seconds) {
    this.scheduled.push({ name, at: this.sim.time + seconds });
  }

  clear() {
    this.scheduled = [];
    this.active = null;
    this.nextAt = this.sim.time + this.sim.random.range(...this.gap);
  }

  trigger(name) {
    const event = EVENTS[name];
    if (!event) return;
    this.active = { name, title: event.title, script: event.run(this.sim) };
    this.last = name;
    this.sim.tellEveryone('officeEvent', { name, title: event.title, hint: event.hint });
    this.sim.touchHud();
  }

  update(dt) {
    if (this.active) {
      if (this.active.script.next(dt).done) {
        this.active = null;
        this.nextAt = this.sim.time + this.sim.random.range(...this.gap);
        this.sim.touchHud();
      }
      return;
    }
    // Everybody is watching a prank right now. The surprise can wait.
    if ([...this.sim.players.values()].some((player) => this.sim.isWatching(player))) return;
    const due = this.scheduled.findIndex((entry) => entry.at <= this.sim.time);
    if (due >= 0) {
      const [entry] = this.scheduled.splice(due, 1);
      this.trigger(entry.name);
      return;
    }
    if (!this.enabled || this.scheduled.length > 0 || this.sim.time < this.nextAt) return;
    if (['scolding', 'meeting', 'arriving'].includes(this.sim.boss.state)) return;
    const choices = Object.entries(EVENTS).filter(([name]) => name !== this.last).map(([name, event]) => [name, event.weight]);
    this.trigger(this.sim.random.weighted(choices));
  }
}

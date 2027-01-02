import { distance, headingTo, isBehind } from '../../shared/geometry.js';
import { FLOORPLAN, findObject, findSeat } from '../../shared/floorplan.js';
import { OBJECT_TYPES } from '../../shared/objects.js';
import { listInteractions } from '../../shared/interactions.js';
import { sourcesOf } from '../../shared/MissionManager.js';

const { spots, zones } = FLOORPLAN;

/**
 * A test player. It only uses the same messages a real browser would send,
 * so whatever the bot can finish, a person can finish too.
 */
export class Bot {
  constructor(sim, id, characterId = 'aman') {
    this.sim = sim;
    this.id = id;
    this.player = sim.addPlayer({ id, name: id, characterId });
    this.seq = 0;
  }

  send(message) { this.sim.handle(this.id, message); }

  walk(mx, mz, { run = false, crouch = false } = {}) {
    this.send({ type: 'move', commands: [{ seq: ++this.seq, dt: 0.05, mx, mz, run, crouch }] });
  }

  /** Walk to a point. */
  *goTo(target, { run = true, crouch = false, near = 0.25 } = {}) {
    let path = null;
    let index = 0;
    let refresh = 0;
    let ticks = 0;
    for (;;) {
      if (++ticks > 20 * 90) throw new Error(`${this.id} could not reach ${JSON.stringify(target)}`);
      const goal = typeof target === 'function' ? target() : target;
      if (distance(this.player, goal) <= near) { this.walk(0, 0, { crouch }); return; }
      if (--refresh <= 0 || !path || index >= path.length) {
        path = this.sim.navigation.findPath(this.player, goal);
        if (!path) throw new Error('no path');
        index = 0;
        refresh = 20;
      }
      while (index < path.length - 1 && distance(this.player, path[index]) < 0.25) index++;
      const point = path[index];
      const gap = distance(this.player, point) || 1;
      if (gap < 0.06) { index++; yield; continue; }
      const slow = gap < 0.4 ? 0.45 : 1;
      this.walk(((point.x - this.player.x) / gap) * slow, ((point.z - this.player.z) / gap) * slow, { run, crouch });
      yield;
    }
  }

  *wait(seconds) {
    for (let ticks = 0; ticks < seconds * 20; ticks++) yield;
  }

  *until(test) {
    while (!test()) yield;
  }

  /** Stand somewhere from which the target can be used. */
  *approach(getPosition, target) {
    const canUse = () => listInteractions(this.sim.view, this.player).some((option) => option.target === target);
    for (let attempt = 0; attempt < 8; attempt++) {
      const goal = getPosition();
      const best = this.sim.navigation.placeBeside(goal, this.player);
      yield* this.goTo(best ?? goal, { near: 0.3, ...this.gait });
      this.player.yaw = headingTo(this.player, getPosition());
      yield;
      if (canUse()) return;
    }
    throw new Error(`${this.id} cannot use ${target} from ${this.player.x.toFixed(1)},${this.player.z.toFixed(1)}`);
  }

  /** Use an object or person, including the mini-game. */
  *use(target, action) {
    const [kind, id] = target.split(':');
    const getPosition = () => (kind === 'object' ? findObject(id) : kind === 'person' ? this.sim.personById(id) : findSeat(id));
    for (let attempt = 0; attempt < 12; attempt++) {
      yield* this.approach(getPosition, target);
      this.send({ type: 'interact', target, action });
      if (this.player.busy) break;
      yield* this.wait(1.5);
    }
    if (!this.player.busy) throw new Error(`${this.id} was refused ${target} ${action}`);
    const { seconds, automatic } = this.player.busy;
    yield* this.wait(seconds + 0.1);
    if (!automatic) this.send({ type: 'finish', success: true });
    yield;
  }

  *sitAtDesk() {
    if (this.player.seatId) return;
    const seatId = this.player.deskId;
    yield* this.goTo(findSeat(seatId).approach, { near: 0.3 });
    this.player.yaw = headingTo(this.player, findSeat(seatId));
    this.send({ type: 'interact', target: `seat:${seatId}`, action: 'sit' });
    yield* this.wait(0.5);
  }
}

const zoneCentre = (id) => {
  const inside = Object.values(spots).find((spot) => zones.find((zone) => zone.id === id).rects
    .some((rect) => spot.x > rect.x1 && spot.x < rect.x2 && spot.z > rect.z1 && spot.z < rect.z2));
  return inside;
};
const inCabin = (objectId) => /^boss|^ac|^award/.test(objectId) && objectId !== 'bossNameplate' && objectId !== 'bossDoorway';

/** How the bot plays each kind of step. Returns one script per bot. */
export function playStep(sim, bots, step) {
  // Whoever already holds the item continues with it.
  const { needs } = step.kind === 'prank' ? OBJECT_TYPES[findObject(step.objects[0]).type].actions[step.action] : {};
  const holder = needs && bots.find((bot) => bot.player.held === needs);
  const [first, second = first] = holder ? [holder, ...bots.filter((bot) => bot !== holder)] : bots;
  const waitForCabin = function* (bot, objectId, when = []) {
    if (!inCabin(objectId)) return;
    if ([when].flat().includes('bossOnPhone')) {
      yield* bot.goTo(spots.bossDoor);
      yield* bot.until(() => sim.boss.state === 'phone');
      return;
    }
    yield* bot.goTo(spots.officeEntry, { near: 0.6 });
    yield* bot.until(() => !sim.boss.isInCabin);
  };
  const doPrank = function* (bot, objectId, action, when) {
    bot.gait = [when ?? []].flat().includes('crouched') ? { crouch: true, run: false } : {};
    const { needs } = OBJECT_TYPES[findObject(objectId).type].actions[action];
    if (needs && bot.player.held !== needs) throw new Error(`needs ${needs}, holds ${bot.player.held}`);
    if ([when ?? []].flat().includes('ownerAway')) {
      const owner = findObject(objectId).owner;
      yield* bot.until(() => !sim.coworker(owner).seat);
    }
    yield* waitForCabin(bot, objectId, when);
    yield* bot.use(`object:${objectId}`, action);
    bot.gait = {};
  };

  /** Go back for an item that was confiscated or dropped. */
  const fetchMissingItem = function* (bot) {
    const missing = sim.missions.missingItem();
    if (!missing || step.item === 'cups') return;
    const [objectId] = sourcesOf(missing.item);
    if (!objectId) return;
    const { actions } = OBJECT_TYPES[findObject(objectId).type];
    yield* waitForCabin(bot, objectId);
    yield* bot.use(`object:${objectId}`, Object.keys(actions).find((id) => actions[id].gives === missing.item));
  };

  /** Sneak up on somebody who does not move too much. Ends right behind their back. */
  const sneakUpOn = function* (bot, person) {
    const behind = () => ({ x: person.x - Math.sin(person.yaw) * 0.95, z: person.z - Math.cos(person.yaw) * 0.95 });
    for (;;) {
      yield* bot.goTo(behind, { near: 0.45 });
      if (isBehind(person, bot.player) && distance(person, bot.player) < 1.3) return;
      yield;
    }
  };

  const solvers = {
    *bonk() {
      const { boss } = sim;
      for (;;) {
        const { used } = sim.missions.current.state;
        const victim = step.victims.map((id) => sim.personById(id)).find(({ id }) => !used?.has(id));
        if (victim === boss) {
          yield* first.until(() => !boss.hat && !boss.isOccupied && boss.state !== 'arriving');
          yield* sneakUpOn(first, boss);
          if (!boss.suspectsNothing(first.player)) continue;
        } else {
          yield* first.goTo(() => victim, { near: 1.2 });
        }
        first.send({ type: 'hit', yaw: headingTo(first.player, victim) });
        yield* first.wait(1.5);
      }
    },
    *prank() {
      const used = new Set();
      for (;;) {
        const choices = step.objects.filter((id) => !step.different || !used.has(id));
        const free = [step.when ?? []].flat().includes('ownerAway') ? choices.filter((id) => !sim.coworker(findObject(id).owner).seat) : choices;
        const ready = free.filter((id) => !sim.objects.get(id).effects[OBJECT_TYPES[findObject(id).type].actions[step.action].effect]
          && (findObject(id).washroom ?? first.player.washroom) === first.player.washroom);
        if (ready.length === 0) { yield; continue; }
        const objectId = ready[0];
        yield* doPrank(first, objectId, step.action, step.when);
        used.add(objectId);
        yield* first.wait(1);
      }
    },
    *take() {
      const objectId = step.objects[0];
      const { actions } = OBJECT_TYPES[findObject(objectId).type];
      const action = Object.keys(actions).find((id) => actions[id].gives === step.item);
      yield* first.use(`object:${objectId}`, action);
    },
    *bring() { yield* first.goTo(zoneCentre(step.zone), { run: !step.careful }); },
    *hide() {
      for (;;) {
        if (step.item === 'cups' && first.player.held !== 'cups') yield* first.use('object:cupShelf', 'takeCups');
        if (step.zone) {
          yield* first.goTo(zoneCentre(step.zone));
          first.send({ type: 'drop' });
        } else {
          yield* first.use('object:officeBin', 'hideItem');
        }
        yield* first.wait(0.5);
      }
    },
    *trigger() {
      // Be out of the way, but near enough to be part of the audience.
      yield* first.goTo(spots.windowView, { near: 0.4 });
      for (;;) {
        yield* first.wait(25);
        // Set it up again if it fizzled out without counting.
        const effect = step.effects[0];
        if (step.audience && !sim.isArmed('sit') && first.player.held === null) {
          yield* first.use('object:supplyShelf', 'take-whoopeeCushion');
          yield* doPrank(first, 'bossChair', 'cushion');
          yield* first.goTo(spots.windowView, { near: 0.4 });
        } else if (effect === 'burpingWater' && !sim.isArmed('water')) return;
      }
    },
    *distract() {
      for (;;) {
        yield* first.until(() => !['listening', 'scolding', 'meeting', 'arriving'].includes(sim.boss.state));
        yield* first.use('person:boss', 'distract');
        yield* first.until(() => sim.boss.state !== 'listening');
        yield* first.wait(2);
      }
    },
    *lure() {
      if (step.zones.includes('atrium')) yield* first.use('object:receptionBell', 'ring');
      for (;;) {
        yield* first.wait(30);
        const lured = OBJECT_TYPES.football && step.label.includes('look') ? ['object:football', 'kick'] : ['object:receptionBell', 'ring'];
        yield* first.use(...lured);
      }
    },
    *follow() {
      for (;;) {
        yield* first.goTo(() => sim.personById(step.npc), { near: 3 });
        yield;
      }
    },
    *talk() {
      if (step.action === 'takeHelmet') {
        // First get away from him, because right now he is looking for somebody with a hammer.
        yield* first.goTo(spots.pantryChatA);
        yield* first.until(() => sim.boss.hat && !sim.boss.isAlert && !sim.boss.isOccupied);
        for (;;) {
          yield* sneakUpOn(first, sim.boss);
          first.send({ type: 'interact', target: 'person:boss', action: 'takeHelmet' });
          yield* first.wait(1.3);
        }
      }
      for (const id of step.npcs) {
        if (step.action === 'misdirect') yield* first.until(() => ['brewing', 'loading', 'serving', 'break'].includes(sim.peon.state));
        yield* first.use(`person:${id}`, step.action);
        yield* first.wait(1);
      }
    },
    *deliver() {
      if (first.player.held !== step.item) yield* first.use('object:teaStation', 'brewTea');
      yield* first.use(`person:${step.npc}`, step.npc === 'boss' ? 'serve' : 'bribe');
    },
    *innocent() { for (;;) { yield* first.sitAtDesk(); yield; } },
    *call() {
      for (;;) {
        yield* first.use('object:deskPhoneA', 'prankCall');
        yield* first.wait(14);
      }
    },
    *watch() { yield* first.goTo(spots.bossDoor); yield* first.goTo(spots.windowView); yield* first.wait(400); },
    *lieLow() { yield* first.goTo(zoneCentre(step.zone)); yield* first.wait(60); },
    *tour() {
      for (const zone of step.zones) {
        yield* first.goTo(() => zoneCentre(zone), { run: false });
        yield* first.wait(8);
      }
      yield* first.wait(100);
    },
    *rumour() { yield* first.wait(400); },
    *gather() { yield* first.wait(400); },
    *meeting() { yield* first.wait(400); },
    *event() { yield* first.wait(400); },
    *combo() {
      const plan = [['acPanel', 'freeze'], ['bossComputer', 'wallpaper'], ['bossFiles', 'shuffle'], ['bossChair', 'squeak'], ['awardShelf', 'turnAround'], ['printer', 'jam'], ['wallClock', 'fastForward']];
      for (const [objectId, action] of plan) {
        const { effect } = OBJECT_TYPES[findObject(objectId).type].actions[action];
        if (!sim.objects.get(objectId).effects[effect]) yield* doPrank(first, objectId, action);
      }
      yield* first.goTo(spots.windowView, { near: 0.4 });
      yield* first.wait(400);
    },
  };

  const pickObject = (object, used) => [object].flat().find((id) => !used.has(id)) ?? [object].flat()[0];
  if (step.kind === 'together') {
    const used = new Set();
    const jobs = step.actions.map(([object, action]) => {
      const id = pickObject(object, used);
      used.add(id);
      return [id, action];
    });
    const share = bots.map((_, i) => jobs.filter((__, j) => j % bots.length === i));
    const ready = new Set();
    return bots.map((bot, i) => (function* () {
      // Get into position first, then count down and go together.
      if (bots.length > 1 && share[i].length && !inCabin(share[i][0][0])) {
        const [id] = share[i][0];
        if (bot.player.held) { bot.send({ type: 'drop' }); yield; }
        yield* bot.approach(() => findObject(id), `object:${id}`);
      }
      ready.add(i);
      yield* bot.until(() => ready.size === bots.length);
      for (;;) {
        for (const [id, action] of share[i]) {
          const state = sim.objects.get(id);
          const { effect } = OBJECT_TYPES[findObject(id).type].actions[action];
          if (effect && state.effects[effect]) continue;
          if (action === 'takeStapler' && bot.player.held) { bot.send({ type: 'drop' }); yield; }
          yield* doPrank(bot, id, action);
        }
        yield* bot.wait(6);
      }
    })());
  }
  if (step.kind === 'hold') {
    return bots.map((bot, i) => (function* () { yield* bot.goTo(spots[step.spots[i % step.spots.length]], { near: 0.5 }); yield* bot.wait(60); })());
  }
  if (step.kind === 'relay') {
    return [(function* () {
      yield* first.goTo(() => second.player, { near: 1 });
      if (second !== first) yield* first.use(`person:${second.id}`, 'give');
    })(), (function* () {
      yield* second.until(() => second.player.held === step.item);
      yield* second.goTo(zoneCentre(step.zone));
    })()];
  }
  if (step.kind === 'pose' || step.kind === 'innocent') {
    return bots.map((bot) => (function* () {
      if (step.kind === 'innocent') { for (;;) { yield* bot.sitAtDesk(); yield; } }
      yield* bot.goTo(zoneCentre(step.zone));
      for (;;) { bot.send({ type: 'emote', emote: step.emote }); yield* bot.wait(1); }
    })());
  }
  return [(function* () {
    if (['prank', 'bring', 'hide', 'deliver'].includes(step.kind)) yield* fetchMissingItem(first);
    yield* solvers[step.kind]();
  })()];
}

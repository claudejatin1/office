import { distance } from '../geometry.js';
import { FLOORPLAN, findObject } from '../floorplan.js';
import { EFFECTS } from '../effects.js';
import { ITEMS } from '../items.js';
import { tablesIn } from '../surfaces.js';

/**
 * Building blocks for missions.
 *
 * A mission is a list of steps done one after another. Each function below creates a step,
 * and STEP_KINDS further down says when that kind of step counts as finished.
 *
 * Conditions a prank step can ask for (`when`):
 *   bossAway     the boss is outside his cabin
 *   bossInside   the boss is in his cabin while you do it
 *   bossOnPhone  … and busy with a call
 *   crouched     stay low
 *   ownerAway    the coworker is not at the desk
 */
export const CONDITIONS = {
  bossAway: { text: 'while the boss is out of his cabin', test: (sim) => !sim.boss.isInCabin },
  bossInside: { text: 'while the boss is in his cabin', test: (sim) => sim.boss.isInCabin },
  bossOnPhone: { text: 'while the boss is on the phone', test: (sim) => sim.boss.state === 'phone' },
  crouched: { text: 'while crouching', test: (sim, event) => event.crouched },
  ownerAway: { text: 'while the owner is away from the desk', test: (sim, event) => {
    const owner = findObject(event.objectId)?.owner;
    return !owner || !sim.coworker(owner).seat;
  } },
};

const list = (value) => (Array.isArray(value) ? value : [value]);

/** Use an object. `object` may be a list when any of them will do. */
export const prank = (label, object, action, options = {}) => ({ kind: 'prank', label, objects: list(object), action, count: 1, ...options });
/** Get hold of an item. */
export const take = (label, item, from = []) => ({ kind: 'take', label, item, objects: list(from) });
/** Carry an item into an area. With `careful` it spills when you run. */
export const bring = (label, item, zone, options = {}) => ({ kind: 'bring', label, item, zone, ...options });
/** Put an item in a dustbin, or drop it in the given area. */
export const hide = (label, item, zone = null, count = 1) => ({ kind: 'hide', label, item, zone, count });
/** Wait for somebody to fall for the prank. */
export const trigger = (label, effects, options = {}) => ({ kind: 'trigger', label, effects: list(effects), count: 1, ...options });
/** Keep the boss talking. Several short talks add up. */
export const distract = (label, seconds) => ({ kind: 'distract', label, seconds });
/** Get the boss into one of these areas. */
export const lure = (label, zones) => ({ kind: 'lure', label, zones: list(zones) });
/** Stay close behind somebody. */
export const follow = (label, npc, seconds) => ({ kind: 'follow', label, npc, seconds });
/** Talk to somebody in a special way (see people.js). */
export const talk = (label, npcs, action, count = 1) => ({ kind: 'talk', label, npcs: list(npcs), action, count });
/** Hand an item to the boss or a coworker. */
export const deliver = (label, item, npc) => ({ kind: 'deliver', label, item, npc });
/** Do an emote in an area. */
export const pose = (label, emote, zone, options = {}) => ({ kind: 'pose', label, emote, zone, count: 1, ...options });
/** Get back to a desk and look innocent. */
export const lookInnocent = (label = 'Get to a desk and pretend to work', seconds = 3) => ({ kind: 'innocent', label, seconds });
/** Do several things within a few seconds of each other. */
export const together = (label, actions, within, options = {}) => ({ kind: 'together', label, actions, within, ...options });
/** Let a rumour reach this many people. */
export const rumour = (label, count) => ({ kind: 'rumour', label, count });
/** Lead the new joiner through these areas. */
export const tour = (label, zones) => ({ kind: 'tour', label, zones });
/** Players stand on marked spots at the same time. */
export const hold = (label, spots, seconds) => ({ kind: 'hold', label, spots: list(spots), seconds });
/** Have this many coworkers in an area at once. */
export const gather = (label, zone, count) => ({ kind: 'gather', label, zone, count });
/** Pass an item between at least this many players and bring it to an area. */
export const relay = (label, item, zone, carriers) => ({ kind: 'relay', label, item, zone, carriers });
/** Set off this many different pranks on the boss. */
export const combo = (label, count, within = null) => ({ kind: 'combo', label, count, within });
/** Make the boss answer his phone. */
export const call = (label, count = 1) => ({ kind: 'call', label, count });
/** Be close to the boss, unseen, when the prank goes off. */
export const watch = (label, effects, metres) => ({ kind: 'watch', label, effects: list(effects), metres });
/** Stay out of the boss's sight in an area. */
export const lieLow = (label, zone, seconds) => ({ kind: 'lieLow', label, zone, seconds });
/** Be there when the meeting starts. */
export const attendMeeting = (label) => ({ kind: 'meeting', label });

/**
 * Hit this many different people with the toy hammer. The boss only counts from behind.
 * With `orAnybody` the victims are only a suggestion, and everybody else on the floor counts as well.
 */
export const bonk = (label, victims, count = 1, options = {}) => ({ kind: 'bonk', label, victims: list(victims), count, ...options });

const spot = (name) => FLOORPLAN.spots[name];
const count = (state, step) => ({ current: Math.min(state.count ?? 0, step.count), total: step.count });
const timer = (state, step) => ({ current: Math.min(Math.floor(state.time ?? 0), step.seconds), total: step.seconds });
const objectTargets = (step) => step.objects.map((id) => `object:${id}`);
/** Objects on which an effect can be set, to guide players back after a prank has fizzled out. */
const near = (sim, player, zone) => sim.zoneOf(player)?.id === zone;

/**
 * How each kind of step is finished. Every function gets (step, state, sim, …).
 *   onEvent  return true when this event completes the step
 *   update   return true when time or position completes the step
 *   progress { current, total } for the HUD
 *   focus    target ids to highlight, or a place to walk to
 */
export const STEP_KINDS = {
  /** Simply wait for something to happen in the office. */
  event: {
    onEvent: (step, state, sim, event) => event.type === step.event,
    focus: (step) => step.focus ?? {},
  },
  prank: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'actionDone' || event.actionId !== step.action || !step.objects.includes(event.objectId)) return false;
      const failed = list(step.when ?? []).find((name) => !CONDITIONS[name].test(sim, event));
      if (failed) {
        sim.disarm(event.objectId, event.effect);
        sim.tell(sim.playerById(event.playerId), 'hint', { text: `It only counts ${CONDITIONS[failed].text}.` });
        return false;
      }
      state.used ??= new Set();
      if (step.different && state.used.has(event.objectId)) return false;
      state.used.add(event.objectId);
      state.count = (state.count ?? 0) + 1;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: (step, state) => ({ targets: objectTargets(step).filter((id) => !step.different || !state.used?.has(id.slice(7))) }),
  },
  take: {
    onEvent: (step, state, sim, event) => event.type === 'itemTaken' && event.item === step.item,
    update: (step, state, sim) => [...sim.players.values()].some((player) => player.held === step.item),
    focus: (step) => ({ targets: objectTargets(step) }),
  },
  bring: {
    update(step, state, sim) {
      for (const player of sim.players.values()) {
        if (player.held !== step.item) continue;
        if (step.careful && player.anim === 'run') {
          sim.giveItem(player, null);
          sim.playSound('crash', player);
          sim.tell(player, 'hint', { text: `You ran and spilled it! Get another: ${ITEMS[step.item].name}.` });
          continue;
        }
        if (near(sim, player, step.zone)) return true;
      }
      return false;
    },
    focus: (step) => ({ zone: step.zone }),
  },
  hide: {
    onEvent(step, state, sim, event) {
      const hidden = event.type === 'itemHidden' && event.item === step.item && !step.zone;
      const dropped = event.type === 'itemDropped' && event.item === step.item && event.zone === step.zone;
      if (!hidden && !dropped) return false;
      // It stays where it is until the mission is over, and it only counts once.
      if (dropped) sim.drops.get(event.dropId).isDelivered = true;
      state.count = (state.count ?? 0) + 1;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: (step) => (step.zone ? { points: tablesIn(step.zone) } : { targets: ['object:officeBin'] }),
  },
  trigger: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'prankTriggered' || !step.effects.includes(event.effect)) return false;
      if (step.audience && sim.audienceNear(sim.boss, 7) < step.audience) {
        sim.tellEveryone('hint', { text: `It needs an audience of ${step.audience}. Set it up again!` });
        return false;
      }
      state.count = (state.count ?? 0) + 1;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: () => ({ boss: true }),
  },
  distract: {
    update(step, state, sim, dt) {
      if (sim.boss.state === 'listening' && sim.boss.listeningTo) state.time = (state.time ?? 0) + dt;
      return state.time >= step.seconds;
    },
    progress: (step, state) => timer(state, step),
    focus: () => ({ targets: ['person:boss'], boss: true }),
  },
  lure: {
    update: (step, state, sim) => step.zones.includes(sim.zoneOf(sim.boss)?.id),
    focus: (step) => ({ zone: step.zones[0], targets: ['object:receptionBell', 'object:football'] }),
  },
  follow: {
    update(step, state, sim, dt) {
      const target = sim.personById(step.npc);
      const close = [...sim.players.values()].some((player) => {
        const gap = distance(player, target);
        return gap < 6 && gap > 1.1;
      });
      if (close && target.state !== 'sleeping') state.time = (state.time ?? 0) + dt;
      return state.time >= step.seconds;
    },
    progress: (step, state) => timer(state, step),
    focus: (step) => ({ targets: [`person:${step.npc}`] }),
  },
  talk: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'talked' || event.actionId !== step.action || !step.npcs.includes(event.npcId)) return false;
      state.used ??= new Set();
      state.used.add(event.npcId);
      state.count = state.used.size;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: (step, state) => ({ targets: step.npcs.filter((id) => !state.used?.has(id)).map((id) => `person:${id}`) }),
  },
  deliver: {
    onEvent: (step, state, sim, event) => event.type === 'itemGiven' && event.item === step.item && event.npcId === step.npc,
    focus: (step) => ({ targets: [`person:${step.npc}`], boss: step.npc === 'boss' }),
  },
  pose: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'emoted' || (step.emote !== 'any' && event.emote !== step.emote)) return false;
      const player = sim.playerById(event.playerId);
      if (!player || !near(sim, player, step.zone)) return false;
      if (step.nearBoss && distance(player, sim.boss) > step.nearBoss) return false;
      state.used ??= new Set();
      state.used.add(event.playerId);
      state.count = state.used.size;
      return state.count >= Math.min(step.count, sim.players.size);
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: (step) => ({ zone: step.zone }),
  },
  innocent: {
    update(step, state, sim, dt) {
      const innocent = [...sim.players.values()].every((player) => player.seatId && player.anim === 'type' && player.suspicion < 60);
      state.time = innocent ? (state.time ?? 0) + dt : 0;
      return state.time >= step.seconds;
    },
    progress: (step, state) => timer(state, step),
    focus: () => ({ desk: true }),
  },
  together: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'actionDone') return false;
      const matching = step.actions.map((_, i) => i)
        .filter((i) => list(step.actions[i][0]).includes(event.objectId) && step.actions[i][1] === event.actionId);
      if (matching.length === 0) return false;
      state.done ??= {};
      const index = matching.find((i) => state.done[i]?.objectId === event.objectId)
        ?? matching.find((i) => !state.done[i]) ?? matching[0];
      state.done[index] = { at: sim.time, objectId: event.objectId, playerId: event.playerId };
      for (const [key, done] of Object.entries(state.done)) if (sim.time - done.at > step.within) delete state.done[key];
      const finished = Object.values(state.done);
      state.count = finished.length;
      if (finished.length < step.actions.length) return false;
      return !step.players || new Set(finished.map((done) => done.playerId)).size >= Math.min(step.players, sim.players.size);
    },
    update(step, state, sim) {
      for (const [key, done] of Object.entries(state.done ?? {})) if (sim.time - done.at > step.within) delete state.done[key];
      state.count = Object.keys(state.done ?? {}).length;
      return false;
    },
    progress: (step, state) => ({ current: state.count ?? 0, total: step.actions.length }),
    focus: (step, state) => ({ targets: step.actions.filter((_, i) => !state.done?.[i]).flatMap(([object]) => list(object).map((id) => `object:${id}`)) }),
  },
  rumour: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'rumourSpread') return false;
      state.heard ??= new Set();
      state.heard.add(event.npcId);
      state.count = state.heard.size;
      return state.count >= step.count;
    },
    progress: (step, state) => count(state, step),
    focus: () => ({ targets: ['person:rosy'] }),
  },
  tour: {
    update(step, state, sim) {
      const guest = sim.coworker('tara');
      state.index ??= 0;
      if (guest.touring && sim.zoneOf(guest)?.id === step.zones[state.index]) {
        state.index++;
        guest.say('tourStop');
      }
      return state.index >= step.zones.length;
    },
    progress: (step, state) => ({ current: state.index ?? 0, total: step.zones.length }),
    focus: (step, state) => ({ zone: step.zones[Math.min(state.index ?? 0, step.zones.length - 1)], targets: ['person:tara'] }),
  },
  hold: {
    update(step, state, sim, dt) {
      const needed = Math.min(step.spots.length, sim.players.size);
      const taken = step.spots.filter((name) => [...sim.players.values()].some((player) => distance(player, spot(name)) < 1.1)).length;
      state.time = taken >= needed ? (state.time ?? 0) + dt : Math.max(0, (state.time ?? 0) - dt);
      return state.time >= step.seconds;
    },
    progress: (step, state) => timer(state, step),
    focus: (step) => ({ points: step.spots.map(spot) }),
  },
  gather: {
    update(step, state, sim) {
      state.count = sim.coworkers.filter((person) => sim.zoneOf(person)?.id === step.zone).length;
      return state.count >= step.count;
    },
    progress: (step, state) => count(state, step),
    focus: (step) => ({ zone: step.zone }),
  },
  relay: {
    onEvent(step, state, sim, event) {
      state.carriers ??= new Set();
      if (event.type === 'itemTaken' && event.item === step.item) state.carriers.add(event.playerId);
      if (event.type === 'itemHandedOver' && event.item === step.item) state.carriers.add(event.from).add(event.to);
      return false;
    },
    update(step, state, sim) {
      const needed = Math.min(step.carriers, sim.players.size);
      return [...sim.players.values()].some((player) =>
        player.held === step.item && near(sim, player, step.zone) && (state.carriers?.size ?? 0) >= needed);
    },
    progress: (step, state) => ({ current: state.carriers?.size ?? 0, total: step.carriers }),
    focus: (step) => ({ zone: step.zone }),
  },
  combo: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'prankTriggered' || !(EFFECTS[event.effect].irritation > 0)) return false;
      state.hits ??= new Map();
      state.hits.set(event.effect, sim.time);
      if (step.within) for (const [effect, at] of state.hits) if (sim.time - at > step.within) state.hits.delete(effect);
      state.count = state.hits.size;
      return state.count >= step.count;
    },
    progress: (step, state) => count(state, step),
    focus: () => ({ boss: true }),
  },
  bonk: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'bonked') return false;
      const isWanted = step.victims.includes(event.victimId) || (step.orAnybody && event.victimId !== 'boss');
      if (!isWanted) return false;
      if (event.victimId === 'boss' && !event.isSurprise) {
        sim.tell(sim.playerById(event.playerId), 'hint', { text: 'It only counts from behind, and without the helmet.' });
        return false;
      }
      state.used ??= new Set();
      state.used.add(event.victimId);
      state.count = state.used.size;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: (step, state) => ({ targets: step.victims.filter((id) => !state.used?.has(id)).map((id) => `person:${id}`), boss: step.victims.includes('boss') }),
  },
  call: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'callAnswered') return false;
      state.count = (state.count ?? 0) + 1;
      return state.count >= step.count;
    },
    progress: (step, state) => (step.count > 1 ? count(state, step) : null),
    focus: () => ({ targets: ['object:deskPhoneA', 'object:deskPhoneB', 'object:deskPhoneC'] }),
  },
  watch: {
    onEvent(step, state, sim, event) {
      if (event.type !== 'prankTriggered' || !step.effects.includes(event.effect)) return false;
      const hidden = [...sim.players.values()].some((player) =>
        distance(player, sim.boss) < step.metres && !sim.isCaught(player) && !sim.suspicion.isWatched(player.id));
      if (!hidden) sim.tellEveryone('hint', { text: `You missed the show! Be within ${step.metres} m and set it up again.` });
      return hidden;
    },
    focus: () => ({ boss: true }),
  },
  lieLow: {
    update(step, state, sim, dt) {
      const safe = [...sim.players.values()].some((player) => near(sim, player, step.zone) && player.suspicion < 40);
      if (safe) state.time = (state.time ?? 0) + dt;
      return state.time >= step.seconds;
    },
    progress: (step, state) => timer(state, step),
    focus: (step) => ({ zone: step.zone }),
  },
  meeting: {
    onEvent: (step, state, sim, event) => event.type === 'meetingStarted',
    focus: () => ({ zone: 'meetingRoom' }),
  },
};

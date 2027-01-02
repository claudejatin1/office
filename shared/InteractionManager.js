import { distance, headingTo } from './geometry.js';
import { FLOORPLAN, findObject, findSeat } from './floorplan.js';
import { ITEMS } from './items.js';
import { ANNOUNCEMENTS } from './dialogue.js';
import { listInteractions } from './interactions.js';

/** A mini-game that takes longer than this is given up. */
const MAX_GAME_SECONDS = 20;
const CUP_STACKS = 3;

/**
 * Runs everything players do with objects, seats, items and people.
 * Every request is checked here again, whatever the browser claims.
 */
export class InteractionManager {
  constructor(sim) {
    this.sim = sim;
    this.cooldowns = new Map();
  }

  /** Start using something. Returns false when that is not possible. */
  begin(player, target, actionId) {
    if (player.busy || this.sim.isCaught(player)) return false;
    const option = listInteractions(this.sim.view, player).find((candidate) => candidate.target === target);
    const action = option?.actions.find((candidate) => candidate.id === actionId);
    if (!action) return false;
    const key = `${target}:${actionId}`;
    if ((this.cooldowns.get(key) ?? 0) > this.sim.time) {
      this.sim.tell(player, 'hint', { text: 'Not again so soon. Give it a moment.' });
      return false;
    }

    const automatic = action.game === 'instant' || action.game === 'hold';
    player.busy = {
      target,
      actionId,
      action,
      automatic,
      startedAt: this.sim.time,
      seconds: action.seconds * (player.perks.handSpeed ?? 1),
    };
    if (!player.seatId) player.yaw = headingTo(player, option);
    this.sim.tell(player, 'interactionStarted', {
      target, actionId, label: action.label, game: action.game, dial: action.target ?? null, seconds: player.busy.seconds,
    });
    return true;
  }

  /** The browser reports the result of a mini-game. */
  finish(player, success) {
    const { busy } = player;
    if (!busy || busy.automatic) return;
    if (!success) {
      this.sim.tell(player, 'interactionEnded', { success: false });
      player.busy = null;
      this.sim.makeNoise({ x: player.x, z: player.z, radius: 4, kind: 'clatter', source: player.id });
      this.sim.playSound('fail', player);
      return;
    }
    // Finishing faster than humanly possible is not accepted.
    if (this.sim.time - busy.startedAt < busy.seconds * 0.45) return;
    this.#complete(player);
  }

  cancel(player) {
    if (!player.busy) return;
    player.busy = null;
    this.sim.tell(player, 'interactionEnded', { success: false, cancelled: true });
  }

  update() {
    for (const player of this.sim.players.values()) {
      const { busy } = player;
      if (!busy) continue;
      const elapsed = this.sim.time - busy.startedAt;
      if (busy.automatic && elapsed >= busy.seconds) this.#complete(player);
      else if (!busy.automatic && elapsed > MAX_GAME_SECONDS) this.cancel(player);
    }
  }

  #complete(player) {
    const { target, actionId, action } = player.busy;
    player.busy = null;
    const [kind, id] = [target.slice(0, target.indexOf(':')), target.slice(target.indexOf(':') + 1)];
    if (action.cooldown) this.cooldowns.set(`${target}:${actionId}`, this.sim.time + action.cooldown);
    this.sim.tell(player, 'interactionEnded', { success: true, target, actionId });

    if (kind === 'object') this.#useObject(player, findObject(id), actionId, action);
    else if (kind === 'seat' && actionId === 'stand') this.sim.standUp(player);
    else if (kind === 'seat') this.sim.sitDown(player, findSeat(id));
    else if (kind === 'drop') this.#pickUp(player, id);
    else if (kind === 'here') this.drop(player);
    else if (kind === 'person') this.#usePerson(player, this.sim.personById(id), actionId);
  }

  // ---- Objects -----------------------------------------------------------------

  #useObject(player, object, actionId, action) {
    const { sim } = this;
    const heldBefore = player.held;
    const details = {
      objectId: object.id,
      objectType: object.type,
      actionId,
      effect: action.effect ?? null,
      playerId: player.id,
      crouched: player.crouching,
    };

    if (action.needs && !action.keeps && action.special !== 'hideItem') sim.giveItem(player, null);
    if (action.gives) {
      sim.giveItem(player, action.gives);
      sim.emit('itemTaken', { item: action.gives, playerId: player.id });
    }
    if (action.effect) sim.arm(object.id, action.effect, player.id);
    if (action.suspicion >= 2) sim.awardPoints(player, action.suspicion * 5, 'cheeky');
    if (action.noise) sim.makeNoise({ x: object.x, z: object.z, radius: action.noise, kind: object.type, source: player.id });
    if (action.special) this.#special(player, object, action.special, heldBefore);
    sim.playSound(`use:${object.type}`, object);
    player.stats.actions++;
    sim.emit('actionDone', details);
  }

  #special(player, object, special, heldBefore) {
    const { sim } = this;
    const state = sim.objects.get(object.id);
    switch (special) {
      case 'lightsOn':
        delete state.effects.lightsOff;
        delete state.effects.disco;
        sim.touchObject(object.id);
        break;
      case 'hideItem':
        sim.giveItem(player, null);
        sim.emit('itemHidden', { item: heldBefore, objectId: object.id, playerId: player.id });
        break;
      case 'callBoss':
        sim.callBoss(player);
        break;
      case 'takeStandee':
        state.taken = true;
        sim.touchObject(object.id);
        break;
      case 'kickBall':
        sim.playSound('thud', object);
        break;
      case 'ringBell':
        sim.playSound('bell', object);
        break;
      case 'announce':
        sim.announce(player, sim.random.pick(ANNOUNCEMENTS));
        break;
      case 'returnTray':
        delete sim.objects.get('teaTray').effects.missingTray;
        sim.touchObject('teaTray');
        break;
      case 'takeCups':
        state.stacks = (state.stacks ?? CUP_STACKS) - 1;
        if (state.stacks <= 0) { sim.arm('cupShelf', 'missingCups', player.id); state.stacks = CUP_STACKS; }
        sim.touchObject(object.id);
        break;
      default:
        break;
    }
  }

  // ---- Items -------------------------------------------------------------------------

  #pickUp(player, dropId) {
    const drop = this.sim.drops.get(dropId);
    if (!drop || player.held) return;
    this.sim.drops.delete(dropId);
    this.sim.giveItem(player, drop.item);
    this.sim.emit('itemTaken', { item: drop.item, playerId: player.id, from: drop.by });
  }

  /** Put the held item on a table or on the floor. */
  drop(player) {
    if (!player.held || player.busy) return;
    const item = player.held;
    const dropId = this.sim.dropItem(item, player, player.id);
    this.sim.giveItem(player, null);
    this.sim.playSound('use:putDown', player);
    this.sim.emit('itemDropped', { item, dropId, playerId: player.id, zone: this.sim.zoneOf(player)?.id });
  }

  // ---- People ---------------------------------------------------------------------------

  #usePerson(player, person, actionId) {
    if (!person || distance(player, person) > 3) return;
    const { sim } = this;
    const words = { name: player.name };
    const done = (extra = {}) => sim.emit('talked', { npcId: person.id, actionId, playerId: player.id, ...extra });

    switch (actionId) {
      // The boss
      case 'distract': {
        sim.say(player, 'playerDistract');
        const seconds = 9 * (player.perks.charm ?? 1);
        person.beDistracted(player, seconds);
        break;
      }
      case 'serve': {
        const item = player.held;
        sim.giveItem(player, null);
        person.receiveDrink(ITEMS[item], player.id);
        person.say('bossDrinkServed');
        sim.emit('itemGiven', { item, npcId: person.id, playerId: player.id });
        break;
      }
      case 'takeHelmet':
        if (!person.hat) return;
        this.drop(player);
        person.loseHelmet();
        sim.giveItem(player, 'helmet');
        sim.playSound('helmet', person);
        sim.awardPoints(player, 60, 'took his helmet');
        break;
      // Shankar
      case 'misdirect': {
        const friend = 'harish';
        sim.say(player, 'playerMisdirect', { name: sim.coworker(friend).name });
        person.misdirect(friend);
        break;
      }
      // Coworkers
      case 'bribe': {
        const item = player.held;
        sim.giveItem(player, null);
        const stopped = person.acceptBribe(player);
        if (stopped) sim.awardPoints(player, 40, 'stopped a report');
        sim.emit('itemGiven', { item, npcId: person.id, playerId: player.id, stoppedReport: stopped });
        break;
      }
      case 'rumour':
        sim.say(player, 'playerNews');
        person.say('trickedNews');
        person.hearRumour('singing-boss');
        sim.emit('rumourSpread', { rumour: 'singing-boss', npcId: person.id });
        person.start(person.spreadGossip());
        break;
      case 'tour':
        sim.say(player, 'playerTour');
        sim.startTour(player, person);
        break;
      case 'wires':
        sim.crossWires(player, person);
        break;
      case 'chat':
        this.#chat(player, person, words);
        break;
      // People from other companies
      case 'askBoss':
        person.tellWhereBossIs(player);
        break;
      // Other players
      case 'give': {
        const item = player.held;
        sim.giveItem(player, null);
        sim.giveItem(person, item);
        sim.emit('itemHandedOver', { item, from: player.id, to: person.id });
        break;
      }
      case 'highFive':
        sim.emote(player, 'highFive');
        sim.emote(person, 'highFive');
        sim.playSound('clap', player);
        break;
      // Anybody behind a locked door
      case 'knock':
        sim.knock(player, person);
        break;
      case 'blame':
        sim.blame(player, person);
        break;
      default:
        return;
    }
    done();
  }

  #chat(player, person, words) {
    if (person.kind === 'peon') {
      player.peonFriend = true;
      person.say('peonBreak');
      return;
    }
    if (person.kind === 'hr') { person.say('hrTalk'); return; }
    if (person.kind === 'neighbour') { person.greet(player); return; }
    person.befriend(player, 14);
    const seconds = person.say(person.id === 'usha' || person.friendshipWith(player) > 40 ? 'hint' : 'chatReply', words);
    person.interrupt(person.listenTo(player, seconds));
  }
}

/** Places where a player can be hidden from view while crouching (used by hints). */
export const COVER_SPOTS = FLOORPLAN.furniture.filter((item) => item.h >= 0.7 && item.h < 1.6).map(({ x, z }) => ({ x, z }));

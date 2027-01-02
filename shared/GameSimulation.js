import { COMPETE_SECONDS, MODES, PLAYER, SHOW_SECONDS, TICK_SECONDS } from './constants.js';
import { clamp, createRandom, distance, headingTo, wrapAngle } from './geometry.js';
import { CollisionWorld } from './CollisionWorld.js';
import { NavigationSystem } from './NavigationSystem.js';
import { FLOORPLAN, findObject, findSeat, isLockedIn, zoneAt } from './floorplan.js';
import { COWORKERS, PLAYER_DESKS, findCharacter } from './roster.js';
import { NEIGHBOURS } from './neighbours.js';
import { EFFECTS } from './effects.js';
import { placeToPut } from './surfaces.js';
import { ITEMS } from './items.js';
import { LINES, MOODS, QUICK_MESSAGES } from './dialogue.js';
import { fill, secondsToSay } from './speech.js';
import { cleanCommand, movePlayer } from './PlayerMotion.js';
import { BossAI } from './ai/BossAI.js';
import { CoworkerAI } from './ai/CoworkerAI.js';
import { PeonAI } from './ai/PeonAI.js';
import { NeighbourAI } from './ai/NeighbourAI.js';
import { SuspicionSystem } from './SuspicionSystem.js';
import { HammerSystem, hatOf } from './HammerSystem.js';
import { InteractionManager } from './InteractionManager.js';
import { MissionManager } from './MissionManager.js';
import { EventDirector } from './EventDirector.js';

/** These pranks are meant for the boss. Coworkers walk past without setting them off. */
const BOSS_ONLY_TRIGGERS = new Set(['printer', 'clock', 'notice', 'whiteboard', 'nameplate', 'doorway']);
const CAUGHT_SECONDS = 4.6;
const CAUGHT_PENALTY = 60;
const DROP_LIFETIME = 180;
export const EMOTES = ['wave', 'dance', 'laugh', 'cheer', 'facepalm', 'innocent', 'point', 'highFive'];
/** What a player's character does at each kind of seat. */
const ANIMATION_AT = { desk: 'type', toilet: 'toiletPhone', urinal: 'urinal', basin: 'wash', dryer: 'dryHands' };
const UNDRESSING_SECONDS = 1.3;

let sharedWorld = null;
/** The office never changes, so every session can share one map of what is in the way. */
export function getWorld() {
  if (!sharedWorld) {
    const collision = new CollisionWorld(FLOORPLAN);
    sharedWorld = { collision, navigation: new NavigationSystem(collision, FLOORPLAN.bounds, FLOORPLAN.seats) };
  }
  return sharedWorld;
}

/**
 * One office session: everybody in it, every object, and the rules.
 *
 * The same class runs in the browser for solo play and on the server for online play.
 * It knows nothing about graphics or networking. It takes messages from players,
 * advances in fixed steps, and describes the result in `snapshot()`.
 */
export class GameSimulation {
  /**
   * @param {object} options
   *   mode        one of MODES
   *   missionId   mission to start with
   *   seed        makes the day repeatable
   *   difficulty  1 is normal, higher means a sharper boss
   *   events      surprise events on or off
   *   bossStartsInside  skip his arrival
   *   neighbours  people in the other companies on the floor
   */
  constructor(options = {}) {
    this.options = { mode: MODES.SANDBOX, difficulty: 1, events: true, bossStartsInside: true, neighbours: true, ...options };
    this.mode = this.options.mode;
    this.difficulty = this.options.difficulty;
    this.time = 0;
    this.random = createRandom(this.options.seed ?? Math.floor(Math.random() * 1e9));
    this.collision = getWorld().collision;
    this.navigation = getWorld().navigation;

    this.players = new Map();
    this.seatOccupants = new Map();
    this.drops = new Map();
    this.nextDropId = 1;
    this.objects = new Map(FLOORPLAN.objects.map((object) => [object.id, { effects: {}, shown: {} }]));
    this.openDoors = new Set();
    this.isDoorOpen = (id) => this.openDoors.has(id);
    this.objectVersion = 1;
    this.hudVersion = 1;
    this.outbox = [];

    this.boss = new BossAI(this);
    this.peon = new PeonAI(this);
    this.coworkers = COWORKERS.map((profile) => new CoworkerAI(this, profile));
    this.visitors = [];
    this.neighbours = this.options.neighbours ? NEIGHBOURS.map((profile) => new NeighbourAI(this, profile)) : [];

    this.suspicion = new SuspicionSystem(this);
    this.hammer = new HammerSystem(this);
    this.interactions = new InteractionManager(this);
    this.missions = new MissionManager(this);
    this.director = new EventDirector(this, { enabled: this.options.events });

    const sim = this;
    /** The parts of the world that prompts depend on (see interactions.js). */
    this.view = {
      objects: this.objects,
      seatOccupants: this.seatOccupants,
      collision: this.collision,
      get people() { return sim.people(); },
      get drops() { return sim.drops.values(); },
      get delivery() { return sim.missions.delivery; },
    };

    this.phase = 'playing';
    this.endsAt = this.mode === MODES.COMPETE ? COMPETE_SECONDS : null;
    /** Endless mode: when this reaches zero the boss has had a nice day. */
    this.endlessMeter = 60;
    if (this.options.missionId) this.startMission(this.options.missionId);
  }

  // ===========================================================================
  // People
  // ===========================================================================

  /** Everybody who is in the office right now. */
  *people() {
    yield* this.players.values();
    yield this.boss;
    yield this.peon;
    yield* this.coworkers;
    yield* this.visitors;
    yield* this.neighbours;
  }

  *agents() {
    yield this.boss;
    yield this.peon;
    yield* this.coworkers;
    yield* this.visitors;
    yield* this.neighbours;
  }

  /** Characters who may notice mischief. */
  *witnesses() {
    yield* this.coworkers;
    yield* this.visitors;
    yield* this.neighbours;
  }

  playerById(id) { return this.players.get(id) ?? null; }
  coworker(id) { return this.coworkers.find((person) => person.id === id) ?? null; }
  personById(id) {
    for (const person of this.people()) if (person.id === id) return person;
    return null;
  }

  zoneOf(position) { return zoneAt(position); }
  objectAt(id) { return findObject(id); }

  audienceNear(person, metres) {
    let count = 0;
    for (const other of this.people()) if (other !== person && distance(other, person) <= metres) count++;
    return count;
  }

  addPlayer({ id, name, characterId }) {
    const character = findCharacter(characterId);
    const taken = new Set([...this.players.values()].map((player) => player.deskId));
    const deskId = PLAYER_DESKS.find((desk) => !taken.has(desk)) ?? PLAYER_DESKS[0];
    const player = {
      id,
      kind: 'player',
      name: String(name || character.name).slice(0, 16),
      characterId: character.id,
      perks: character.perks,
      washroom: character.washroom,
      deskId,
      x: 0,
      z: 0,
      yaw: 0,
      anim: 'idle',
      crouching: false,
      held: null,
      heldSince: 0,
      seatId: null,
      busy: null,
      caughtUntil: 0,
      sentToDesk: true,
      suspicion: 0,
      strikes: 0,
      points: 0,
      emoteName: null,
      emoteUntil: 0,
      lastSeq: 0,
      enteredZoneAt: 0,
      zoneId: null,
      peonFriend: false,
      wire: null,
      watchingUntil: 0,
      // The toy hammer: how long it is in the hand, and what it does to this player.
      hammerUntil: 0,
      stunnedUntil: 0,
      safeUntil: 0,
      timeCredit: 0.25,
      stats: { actions: 0, pranks: 0, caught: 0 },
    };
    this.players.set(id, player);
    this.placeAtStart(player);
    this.touchHud();
    return player;
  }

  removePlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    if (player.seatId) this.seatOccupants.delete(player.seatId);
    if (player.held) this.dropItem(player.held, player, id);
    this.players.delete(id);
    this.suspicion.forget(id);
    this.touchHud();
  }

  placeAtStart(player) {
    const spawn = this.missions.current?.mission.setup?.spawn;
    const place = spawn ? FLOORPLAN.spots[spawn] : findSeat(player.deskId).approach;
    if (player.seatId) this.seatOccupants.delete(player.seatId);
    player.seatId = null;
    player.x = place.x;
    player.z = place.z;
    player.yaw = findSeat(player.deskId).heading + Math.PI;
    this.collision.resolve(player, PLAYER.radius);
  }

  // ===========================================================================
  // Messages from players
  // ===========================================================================

  handle(playerId, message) {
    const player = this.players.get(playerId);
    if (!player || !message) return;
    switch (message.type) {
      case 'move':
        this.#move(player, message.commands);
        break;
      case 'interact':
        this.interactions.begin(player, String(message.target), String(message.action));
        break;
      case 'finish':
        this.interactions.finish(player, Boolean(message.success));
        break;
      case 'cancel':
        this.interactions.cancel(player);
        break;
      case 'drop':
        this.interactions.drop(player);
        break;
      case 'hit':
        this.hammer.swing(player, Number.isFinite(message.yaw) ? wrapAngle(message.yaw) : player.yaw);
        break;
      case 'skipShow':
        player.watchingUntil = 0;
        // Whoever has seen enough of the scolding goes back to work at once.
        if (this.isCaught(player)) Object.assign(player, { caughtUntil: Math.min(player.caughtUntil, this.time + 0.3), hasHeardEnough: true });
        break;
      case 'emote':
        if (EMOTES.includes(message.emote)) this.emote(player, message.emote);
        break;
      case 'quick':
        if (QUICK_MESSAGES[message.index]) this.#quickMessage(player, QUICK_MESSAGES[message.index]);
        break;
      default:
        break;
    }
  }

  /** Nobody can move faster than real time, however many commands they send. */
  #move(player, commands) {
    if (!Array.isArray(commands)) return;
    for (const raw of commands.slice(0, 40)) {
      const command = cleanCommand(raw);
      if (!command || command.seq <= player.lastSeq) continue;
      player.lastSeq = command.seq;
      if (player.timeCredit < command.dt) continue;
      player.timeCredit -= command.dt;
      this.#applyCommand(player, command);
    }
  }

  #applyCommand(player, command) {
    if (this.isCaught(player) || this.hammer.standsStill(player)) return;
    const wantsToMove = Math.hypot(command.mx, command.mz) > 0.05;
    player.crouching = command.crouch;
    if (player.seatId) {
      if (wantsToMove) this.standUp(player);
      return;
    }
    if (player.busy) {
      if (wantsToMove && !player.busy.automatic) this.interactions.cancel(player);
      if (player.busy) return;
    }
    const heavy = ITEMS[player.held]?.heavy && this.#helpersNear(player) === 0;
    const body = { x: player.x, z: player.z, yaw: player.yaw, speed: player.perks.speed ?? 1, heavy, washroom: player.washroom };
    const speed = movePlayer(body, command, this.collision);
    player.x = body.x;
    player.z = body.z;
    player.yaw = body.yaw;
    player.lastMoveAt = this.time;
    if (speed > 0) {
      player.emoteUntil = 0;
      player.movingAs = command.crouch ? 'sneak' : speed > PLAYER.walkSpeed * 1.25 ? 'run' : 'walk';
      if (player.movingAs === 'run') this.#runningNoise(player);
    } else {
      player.movingAs = null;
    }
  }

  #helpersNear(player) {
    let count = 0;
    for (const other of this.players.values()) if (other !== player && distance(other, player) < 2.2) count++;
    return count;
  }

  #runningNoise(player) {
    if ((player.nextStepNoiseAt ?? 0) > this.time) return;
    player.nextStepNoiseAt = this.time + 0.9;
    this.makeNoise({ x: player.x, z: player.z, radius: 4.5 * (player.perks.quiet ?? 1), kind: 'footsteps', source: player.id });
  }

  #quickMessage(player, text) {
    this.speak(player, text, {}, 'shout');
    this.tellEveryone('chat', { from: player.name, playerId: player.id, text, quick: true });
  }

  emote(player, name) {
    if (this.isCaught(player) || player.busy) return;
    player.emoteName = name;
    player.emoteUntil = this.time + (name === 'dance' ? 4 : 2.2);
    this.emit('emoted', { playerId: player.id, emote: name });
    this.playSound(`emote:${name}`, player);
    if (LINES[`emote_${name}`]) this.say(player, `emote_${name}`);
  }

  // ===========================================================================
  // Seats, items, objects
  // ===========================================================================

  /** Sit down, or start using another place that only one person uses at a time. */
  sitDown(player, seat) {
    if (!seat || this.seatOccupants.has(seat.id)) return;
    this.seatOccupants.set(seat.id, player.id);
    player.seatId = seat.id;
    player.satDownAt = this.time;
    player.x = seat.x;
    player.z = seat.z;
    player.yaw = seat.heading;
    player.crouching = false;
    if (!seat.washroom) this.playSound('chair', seat);
    if (isLockedIn(player)) this.tell(player, 'hint', { text: 'The door is locked. Nobody can see you in here.' });
    this.emit('satDown', { playerId: player.id, seatId: seat.id });
  }

  standUp(player) {
    const seat = findSeat(player.seatId);
    if (!seat) return;
    this.seatOccupants.delete(seat.id);
    player.seatId = null;
    player.x = seat.approach.x;
    player.z = seat.approach.z;
    this.collision.resolve(player, PLAYER.radius);
  }

  giveItem(player, item) {
    player.held = item;
    player.heldSince = this.time;
    this.touchHud();
  }

  /** Put an item on a table within reach, or on the floor. Returns its id. */
  dropItem(item, person, by) {
    const id = String(this.nextDropId++);
    this.drops.set(id, { id, item, ...placeToPut(person, this.drops.values(), this.collision), by, at: this.time });
    this.touchObject(null);
    return id;
  }

  touchObject() { this.objectVersion++; }
  touchHud() { this.hudVersion++; }

  /** Leave a prank on an object. */
  arm(objectId, effectId, by) {
    const state = this.objects.get(objectId);
    const effect = EFFECTS[effectId];
    if (!state || !effect) return;
    for (const other of effect.cancels ?? []) delete state.effects[other];
    state.effects[effectId] = { by, at: this.time };
    this.touchObject(objectId);
    this.emit('prankSet', { objectId, effect: effectId, playerId: by });
    if (effect.trigger === 'now') this.#goOffNow(objectId, effectId, by);
  }

  disarm(objectId, effectId) {
    const state = this.objects.get(objectId);
    if (state && effectId) delete state.effects[effectId];
    this.touchObject(objectId);
  }

  isArmed(trigger) {
    for (const state of this.objects.values()) {
      for (const id of Object.keys(state.effects)) if (EFFECTS[id].trigger === trigger) return true;
    }
    return false;
  }

  /**
   * Somebody is about to use something. Sets off a prank that was waiting for it.
   * @returns {Array} the pranks that went off
   */
  triggerPranks(trigger, victim, objectId = null) {
    if (BOSS_ONLY_TRIGGERS.has(trigger) && victim !== this.boss) return [];
    for (const [id, state] of this.objects) {
      if (objectId && id !== objectId) continue;
      for (const [effectId, info] of Object.entries(state.effects)) {
        const effect = EFFECTS[effectId];
        if (effect.trigger !== trigger) continue;
        // One prank at a time, so each gets its own moment. It stays visible until the scene is over.
        delete state.effects[effectId];
        state.shown[effectId] = this.time + SHOW_SECONDS;
        this.touchObject(id);
        this.#prankWentOff({ id: effectId, ...effect }, info.by, victim, findObject(id));
        // The victim makes the noise a moment later, when they notice.
        victim.onPrank({ id: effectId, ...effect });
        return [{ id: effectId, by: info.by, ...effect }];
      }
    }
    return [];
  }

  #prankWentOff(effect, by, victim, object) {
    if (effect.noisy) this.makeNoise({ x: object.x, z: object.z, radius: effect.noisy, kind: 'prank', source: by });
    if (victim !== this.boss) this.boss.irritation = clamp(this.boss.irritation + effect.irritation * 0.5, 0, 100);
    this.endlessMeter = Math.min(100, this.endlessMeter + effect.irritation * 1.6);
    this.tellEveryone('prank', {
      effect: effect.id, name: effect.name, victimId: victim?.id ?? null, by, objectId: object.id, x: object.x, z: object.z,
      isInstant: effect.trigger === 'now', watchers: victim ? this.startShow(by) : [],
    });
    const player = this.playerById(by);
    if (player) {
      player.stats.pranks++;
      this.awardPoints(player, effect.points, effect.name);
    }
    this.emit('prankTriggered', { effect: effect.id, victimId: victim?.id ?? null, playerId: by });
  }

  /**
   * Players watch what happens to the victim. In a contest only the prankster does,
   * otherwise everybody. Nobody can be caught meanwhile, and the mission clock stands still.
   * @returns {string[]} ids of the players who watch
   */
  startShow(by) {
    const watchers = [...this.players.values()].filter((player) => !this.isCaught(player) && (this.mode !== MODES.COMPETE || player.id === by));
    const until = this.time + SHOW_SECONDS;
    const alreadyWatched = Math.max(0, ...watchers.map((player) => player.watchingUntil - this.time));
    for (const player of watchers) player.watchingUntil = until;
    if (watchers.length > 0) this.missions.extendTime(SHOW_SECONDS - alreadyWatched);
    return watchers.map((player) => player.id);
  }

  isWatching(player) { return player.watchingUntil > this.time; }

  /** Lights, music and other pranks that everybody notices at once. */
  #goOffNow(objectId, effectId, by) {
    const effect = { id: effectId, ...EFFECTS[effectId] };
    const object = findObject(objectId);
    const bossNotices = !this.boss.isOccupied && this.loudnessAt(object, effect.noisy ?? 6, this.boss) > 0.05;
    const victim = bossNotices ? this.boss : this.#nearestWitness(object, effect.noisy ?? 6);
    this.#prankWentOff(effect, by, victim ?? null, object);
    if (effect.sound) this.playSound(effect.sound, object);
    victim?.onPrank({ ...effect, sound: null });
  }

  /** The coworker who notices something first. People in the same room count as closer. */
  #nearestWitness(object, radius) {
    const near = this.coworkers
      .filter((person) => person.isFree && this.loudnessAt(object, radius, person) > 0.15)
      .map((person) => ({ person, metres: distance(person, object) + this.collision.wallsBetween(object, person) * 4 }));
    return near.sort((a, b) => a.metres - b.metres)[0]?.person ?? null;
  }

  // ===========================================================================
  // Sound and vision
  // ===========================================================================

  /** 0 = silent, 1 = right next to it. Walls muffle sound. */
  loudnessAt(source, radius, listener) {
    const muffled = radius * 0.86 ** Math.min(6, this.collision.wallsBetween(source, listener));
    return clamp(1 - distance(source, listener) / muffled, 0, 1);
  }

  makeNoise(noise) {
    const loudness = this.loudnessAt(noise, noise.radius, this.boss);
    if (loudness > 0) this.boss.hear(noise, loudness);
    for (const person of this.coworkers) {
      if (person.state === 'sleeping' && distance(person, noise) < noise.radius * 0.5 && this.random.chance(0.5)) {
        person.state = 'routine';
        person.start(person.reactOnTheSpot({ lines: LINES.wakeUp, pose: 'shocked' }));
      }
    }
  }

  isDark(position) {
    if (!this.objects.get('lightSwitch').effects.lightsOff) return false;
    const lights = zoneAt(position)?.lights;
    return lights === 'office' || lights === 'cabin';
  }

  commentOnWeather(person) {
    const { effects } = this.objects.get('acPanel');
    if (effects.freezing) person.mutter('coldAc', 0.25);
    if (effects.boiling) person.mutter('hotAc', 0.25);
  }

  #updateDoors() {
    this.openDoors.clear();
    const walking = [...this.people()].filter((person) => !person.seat && !person.seatId);
    for (const door of FLOORPLAN.doors) {
      if (door.locked) continue;
      const x = (door.x1 + door.x2) / 2;
      const z = (door.z1 + door.z2) / 2;
      for (const person of walking) {
        if (Math.abs(person.x - x) < 1.05 && Math.hypot(person.x - x, person.z - z) < 1.05) { this.openDoors.add(door.id); break; }
      }
    }
  }

  // ===========================================================================
  // Special actions used by InteractionManager
  // ===========================================================================

  callBoss(player) {
    const phone = findObject('bossPhone');
    this.playSound(this.objects.get('bossPhone').effects.chickenRing ? 'chicken' : 'phoneRing', phone);
    const { boss } = this;
    const canHear = boss.isInCabin || distance(boss, FLOORPLAN.spots.bossDoor) < 18;
    if (canHear && !boss.isOccupied) boss.start(boss.answerPhone());
    else this.tell(player, 'hint', { text: 'It rings and rings. He is too far away to hear it.' });
  }

  announce(player, text) {
    this.tellEveryone('announcement', { playerId: player.id, from: player.name, text });
    this.playSound('announcement', findObject('receptionMic'));
    const crowd = this.random.shuffle(this.coworkers.filter((person) => person.isFree)).slice(0, 6);
    crowd.forEach((person, i) => person.start(person.gatherAt(FLOORPLAN.assembly[i * 2], 16)));
    if (!this.boss.isOccupied) {
      this.boss.irritation = clamp(this.boss.irritation + 8, 0, 100);
      if (this.random.chance(0.6)) this.boss.start(this.boss.investigate(FLOORPLAN.spots.receptionDesk));
    }
  }

  startTour(player, person) {
    person.start(person.followGuide(player, 120));
  }

  crossWires(player, person) {
    this.say(player, 'playerWires', { name: person.name });
    const first = player.wire && this.coworker(player.wire);
    if (first && first !== person) {
      player.wire = null;
      person.interrupt(person.listenTo(player, 2));
      first.start(first.meetInConfusion(person));
      this.awardPoints(player, 40, 'crossed the wires');
    } else {
      player.wire = person.id;
      person.interrupt(person.listenTo(player, person.say('trickedWait')));
    }
  }

  /** A player knocks on the door of a cubicle that is not free. */
  knock(player, person) {
    this.playSound('knock', player);
    this.makeSay(person, 'washroomBusy');
    if (person !== this.boss) return;
    this.boss.irritation = clamp(this.boss.irritation + 4, 0, 100);
    this.awardPoints(player, 15, 'knocked on HIS door');
  }

  /** When the boss leaves his cabin, somebody who sits near the door may warn the others. */
  warnOffice() {
    if (!this.random.chance(0.6)) return;
    const person = this.random.pick(this.coworkers.filter((coworker) => coworker.isFree && distance(coworker, this.boss) < 14));
    person?.interrupt(person.warnOthers());
  }

  blame(player, other) {
    const amount = Math.min(35, player.suspicion);
    this.suspicion.add(player, -amount, null);
    this.suspicion.add(other, amount, `${player.name} blamed you`);
    this.say(player, 'playerBlame');
    this.tellEveryone('hint', { text: `${player.name} blamed ${other.name}!` });
  }

  moveBreakfastToBoss() {
    const effect = this.objects.get('snackShelf').effects.rubberBreakfast;
    if (effect) this.playSound('boing', this.peon);
  }

  // ===========================================================================
  // Getting caught
  // ===========================================================================

  isCaught(player) { return player.caughtUntil > this.time; }

  /**
   * The boss has caught a player.
   * @param {object} [details]  how he puts it, see `scold` in BossAI.js
   * @returns {boolean} false when that is not possible right now
   */
  catchPlayer(player, reason, details = {}) {
    if (this.isCaught(player) || this.isWatching(player) || this.phase !== 'playing') return false;
    if (player.busy) this.interactions.cancel(player);
    player.caughtUntil = this.time + CAUGHT_SECONDS;
    player.hasHeardEnough = false;
    player.sentToDesk = false;
    player.stats.caught++;
    if (this.mode !== MODES.SANDBOX) {
      player.strikes++;
      player.points = Math.max(0, player.points - CAUGHT_PENALTY);
    }
    if (player.held === 'bossPen') this.disarm('bossDrawer', 'missingPen');
    if (player.held === 'helmet') this.boss.wearHelmet();
    if (player.held && ITEMS[player.held].shady) this.giveItem(player, null);
    this.suspicion.countOffence(player.id);
    this.boss.scold(player, { excuse: this.say(player, 'playerCaught'), ...details });
    this.playSound('caught', player);
    this.tellEveryone('caught', { playerId: player.id, name: player.name, reason, strikes: player.strikes });
    this.emit('caught', { playerId: player.id });
    if (this.mode === MODES.ENDLESS && player.strikes >= 3) this.#checkEndless(true);
    return true;
  }

  /** Somebody has hit the boss in the middle of a scolding. Whoever he was shouting at can go. */
  freeCaughtPlayers(hero) {
    for (const player of this.players.values()) {
      if (!this.isCaught(player) || player === hero) continue;
      Object.assign(player, { caughtUntil: this.time + 0.3, hasHeardEnough: true });
      this.tell(player, 'hint', { text: `${hero.name} saved you!` });
      this.awardPoints(hero, 50, `saved ${player.name}`);
    }
  }

  /** The boss has more to say, so the scolding takes longer. Not for those who have already left. */
  keepCaught(player, seconds) {
    if (this.isCaught(player) && !player.hasHeardEnough) player.caughtUntil = Math.max(player.caughtUntil, this.time + seconds);
  }

  /** After the scolding: back to your desk. */
  #releaseCaught(player) {
    if (player.sentToDesk || this.isCaught(player)) return;
    player.sentToDesk = true;
    if (player.seatId) this.seatOccupants.delete(player.seatId);
    player.seatId = null;
    const seat = findSeat(player.deskId);
    Object.assign(player, seat.approach);
    this.collision.resolve(player, PLAYER.radius);
    this.tell(player, 'sentToDesk', {});
    if (!this.seatOccupants.has(seat.id)) this.sitDown(player, seat);
  }

  // ===========================================================================
  // Points, messages, events
  // ===========================================================================

  awardPoints(player, amount, reason) {
    const points = Math.round(amount * (player.perks.score ?? 1));
    player.points += points;
    if (reason) this.tell(player, 'points', { points, reason });
  }

  /** A line for a player's character. `key` as in Agent.say(). */
  say(player, key, words = {}) {
    return this.speak(player, LINES[key] ? this.random.pick(LINES[key]) : key, words, MOODS[key]);
  }

  /** The same for anybody, whether a player or the computer moves them. */
  makeSay(person, key) {
    return this.players.has(person.id) ? this.say(person, key) : person.say(key);
  }

  /**
   * Everybody hears a line in the voice of that person.
   * @returns {number} seconds it takes to say it
   */
  speak(person, line, words = {}, mood = 'talk') {
    this.tellEveryone('speech', { id: person.id, line, words, mood });
    return secondsToSay(fill(line, words));
  }

  playSound(name, position) { this.tellEveryone('sound', { name, x: position?.x ?? 0, z: position?.z ?? 0 }); }
  tell(player, type, data) { if (player) this.outbox.push({ to: player.id, type, ...data }); }
  tellEveryone(type, data) { this.outbox.push({ to: null, type, ...data }); }

  /** Something happened that missions may be waiting for. */
  emit(type, data) { this.missions.handle({ type, ...data }); }

  // ===========================================================================
  // Rounds
  // ===========================================================================

  /** Start (or restart) a mission with a tidy office. */
  startMission(missionId) {
    if (!this.missions.start(missionId)) return false;
    const { mission } = this.missions.current;
    for (const state of this.objects.values()) { state.effects = {}; state.shown = {}; delete state.taken; }
    this.drops.clear();
    this.touchObject();
    this.director.clear();
    if (mission.setup?.event) this.director.schedule(mission.setup.event, mission.setup.after);
    if (mission.setup?.peon) this.peon.setScene(mission.setup.peon);
    if (startsInCabin(mission)) this.boss.setScene('away');
    this.phase = 'playing';
    for (const player of this.players.values()) {
      Object.assign(player, { strikes: 0, busy: null, held: null, caughtUntil: 0, watchingUntil: 0, hammerUntil: 0, stunnedUntil: 0, sentToDesk: true, suspicion: 0 });
      this.suspicion.forget(player.id);
      this.placeAtStart(player);
      this.tell(player, 'moved', {});
    }
    this.boss.startNewDay();
    return true;
  }

  #checkRounds(dt) {
    if (this.phase !== 'playing') return;
    if (this.mode === MODES.COMPETE && this.time >= this.endsAt) {
      this.phase = 'ended';
      this.tellEveryone('roundEnded', { ranking: this.ranking() });
    }
    if (this.mode === MODES.ENDLESS && this.players.size > 0) {
      const pressure = 1.0 + Math.min(1.6, this.time / 300);
      if (this.time > 25) this.endlessMeter = Math.max(0, this.endlessMeter - pressure * dt);
      this.#checkEndless(false);
    }
  }

  #checkEndless(outOfStrikes) {
    if (this.phase !== 'playing' || (!outOfStrikes && this.endlessMeter > 0)) return;
    this.phase = 'ended';
    this.tellEveryone('roundEnded', {
      ranking: this.ranking(),
      seconds: Math.round(this.time),
      reason: outOfStrikes ? 'Three strikes. HR would like a word.' : 'The boss had a calm, pleasant day. How could you let this happen?',
    });
  }

  ranking() {
    return [...this.players.values()]
      .map(({ id, name, characterId, points, stats }) => ({ id, name, characterId, points, pranks: stats.pranks, caught: stats.caught }))
      .sort((a, b) => b.points - a.points);
  }

  // ===========================================================================
  // One step of the world
  // ===========================================================================

  step(dt = TICK_SECONDS) {
    this.time += dt;
    this.#updateDoors();
    for (const player of this.players.values()) this.#updatePlayer(player, dt);
    for (const agent of [...this.agents()]) agent.update(dt);
    this.interactions.update();
    this.hammer.update();
    this.suspicion.update(dt);
    this.missions.update(dt);
    this.director.update(dt);
    this.#fadeEffects();
    this.boss.irritation = Math.max(0, this.boss.irritation - 0.25 * dt);
    this.#checkRounds(dt);
  }

  #updatePlayer(player, dt) {
    player.timeCredit = Math.min(0.4, player.timeCredit + dt * 1.1);
    this.#releaseCaught(player);
    const zoneId = zoneAt(player)?.id ?? null;
    if (zoneId !== player.zoneId) {
      player.zoneId = zoneId;
      player.enteredZoneAt = this.time;
    }
    player.anim = this.#playerAnimation(player);
  }

  #playerAnimation(player) {
    if (this.isCaught(player)) return 'caught';
    const hammering = this.hammer.animationOf(player);
    if (hammering) return hammering;
    if (player.busy) return player.seatId ? 'talkSit' : player.crouching ? 'crouchReach' : 'reach';
    if (player.emoteUntil > this.time) return `emote_${player.emoteName}`;
    if (isLockedIn(player) && this.time - player.satDownAt < UNDRESSING_SECONDS) return 'pantsDown';
    if (player.seatId) return ANIMATION_AT[findSeat(player.seatId).kind] ?? 'sit';
    const moving = this.time - (player.lastMoveAt ?? -1) < 0.18 && player.movingAs;
    if (moving) return player.movingAs;
    return player.crouching ? 'crouch' : 'idle';
  }

  #fadeEffects() {
    for (const [id, state] of this.objects) {
      for (const [effectId, info] of Object.entries(state.effects)) {
        const { lasts } = EFFECTS[effectId];
        if (lasts && this.time - info.at > lasts) { delete state.effects[effectId]; this.touchObject(id); }
      }
      for (const [effectId, until] of Object.entries(state.shown)) {
        if (this.time > until) { delete state.shown[effectId]; this.touchObject(id); }
      }
    }
    for (const [id, drop] of this.drops) {
      if (!drop.isDelivered && this.time - drop.at > DROP_LIFETIME) { this.drops.delete(id); this.touchObject(); }
    }
  }

  // ===========================================================================
  // Describing the world to the players
  // ===========================================================================

  /** Everything that changes all the time, as compactly as reasonable. */
  snapshot() {
    const people = [];
    for (const person of this.people()) {
      const row = [
        person.id, round(person.x), round(person.z), round(person.yaw), person.anim,
        (this.hammer.isOut(person) ? 'toyHammer' : person.held) ?? 0, person.seatId ?? person.seat?.id ?? 0, person.report ? 'reporting' : person.state ?? 0,
      ];
      const hat = hatOf(person);
      if (hat) row.push(hat);
      people.push(row);
    }
    return { t: round(this.time), people, team: [...this.players.values()].map((p) => [p.id, p.points, Math.round(p.suspicion), p.strikes]) };
  }

  /** What one player needs to know about themselves. */
  playerView(id) {
    const player = this.players.get(id);
    if (!player) return null;
    return {
      seq: player.lastSeq, x: player.x, z: player.z, yaw: player.yaw,
      held: player.held, seatId: player.seatId, busy: Boolean(player.busy) || this.hammer.standsStill(player), caught: this.isCaught(player),
      watched: this.suspicion.isWatched(id), deskId: player.deskId,
    };
  }

  /** Objects with something special about them, and items on the floor. */
  objectView() {
    const objects = {};
    for (const [id, state] of this.objects) {
      const [effects, shown] = [Object.keys(state.effects), Object.keys(state.shown)];
      if (effects.length || shown.length || state.taken) objects[id] = { effects, ...(shown.length ? { shown } : {}), ...(state.taken ? { taken: true } : {}) };
    }
    return { objects, drops: [...this.drops.values()].map(({ id, item, x, y, z, isDelivered }) => ({ id, item, x: round(x), y: round(y), z: round(z), ...(isDelivered ? { isDelivered } : {}) })) };
  }

  /** Slow-changing information for the HUD. */
  hudView() {
    return {
      mode: this.mode,
      phase: this.phase,
      mission: this.missions.view(),
      event: this.director.active ? { name: this.director.active.name, title: this.director.active.title } : null,
      endsAt: this.endsAt,
      players: [...this.players.values()].map(({ id, name, characterId, deskId }) => ({ id, name, characterId, deskId })),
    };
  }

  /** Numbers that move slowly: how annoyed he is, and the endless-mode meter. */
  meterView() {
    return { irritation: Math.round(this.boss.irritation), alert: this.boss.isAlert, endless: Math.round(this.endlessMeter) };
  }

  /** Point a player's character at something, for tests and tutorials. */
  lookAt(player, target) { player.yaw = headingTo(player, target); }
}

/** Missions that begin in the boss's cabin start while he is on his rounds. */
function startsInCabin(mission) {
  const [first] = mission.steps;
  const needsHimThere = ['bossInside', 'bossOnPhone'].some((condition) => [first.when].flat().includes(condition));
  return !needsHimThere && first.kind === 'prank' && zoneAt(findObject(first.objects[0]))?.id === 'bossCabin';
}

const round = (value) => Math.round(value * 100) / 100;

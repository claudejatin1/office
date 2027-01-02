import { MAX_PLAYERS, MODES, TICK_SECONDS } from './constants.js';
import { GameSimulation } from './GameSimulation.js';
import { findMission, storyDifficulty } from './missions/index.js';
import { findCharacter } from './roster.js';
import { MAX_CHAT_LENGTH, cleanName, cleanText } from './protocol.js';

/** How long a player who lost the connection keeps their place. */
const RECONNECT_SECONDS = 30;
/** Never try to catch up more than this after a pause (for example a hidden browser tab). */
const MAX_CATCH_UP_SECONDS = 0.5;

const DIFFICULTY = { [MODES.COOP]: 1.05, [MODES.COMPETE]: 1, [MODES.ENDLESS]: 1, [MODES.SANDBOX]: 0.6, [MODES.MISSION]: 0.9 };

/**
 * Runs one game for any number of players.
 *
 * It does not care how messages travel. The solo game calls it directly, the server feeds it
 * from WebSockets, and a player who hosts on their own device feeds it from WebRTC.
 */
export class GameHost {
  /**
   * @param {object} options
   *   code           room code, or null when playing alone
   *   snapshotEvery  send positions every n-th step
   *   maxPlayers
   */
  constructor({ code = null, snapshotEvery = 1, maxPlayers = MAX_PLAYERS } = {}) {
    this.code = code;
    this.snapshotEvery = snapshotEvery;
    this.maxPlayers = maxPlayers;
    this.clients = new Map();
    this.hostId = null;
    this.clock = 0;
    this.stepCount = 0;
    this.leftover = 0;
    this.onRoundEnded = null;
    this.startGame({ mode: MODES.SANDBOX });
  }

  get playerCount() { return this.clients.size; }
  get isFull() { return this.clients.size >= this.maxPlayers; }

  // ---- Joining and leaving --------------------------------------------------------

  /**
   * @param {string} id       unique id for this player
   * @param {object} profile  { name, characterId }
   * @param {Function} send   called with every message for this player
   */
  join(id, profile, send) {
    if (this.isFull || this.clients.has(id)) return false;
    const client = {
      id,
      send,
      leavesAt: null,
      profile: { name: this.#uniqueName(cleanName(profile?.name)), characterId: findCharacter(profile?.characterId).id },
      events: [],
      knownRows: new Map(),
      seen: { objects: 0, hud: 0, meters: '' },
    };
    this.clients.set(id, client);
    this.hostId ??= id;
    this.sim.addPlayer({ id, ...client.profile });
    this.#sendNewGame(client);
    this.#announce(`${client.profile.name} joined`);
    return true;
  }

  /** The connection broke. Keep the place for a while. */
  disconnect(id) {
    const client = this.clients.get(id);
    if (!client) return;
    client.send = null;
    client.leavesAt = this.clock + RECONNECT_SECONDS;
    this.#chooseHost();
  }

  reconnect(id, send) {
    const client = this.clients.get(id);
    if (!client) return false;
    client.send = send;
    client.leavesAt = null;
    this.#sendNewGame(client);
    return true;
  }

  leave(id) {
    const client = this.clients.get(id);
    if (!client) return;
    this.clients.delete(id);
    this.sim.removePlayer(id);
    this.#chooseHost();
    this.#announce(`${client.profile.name} left`);
  }

  #chooseHost() {
    if (this.clients.get(this.hostId)?.send) return;
    const next = [...this.clients.values()].find((client) => client.send) ?? [...this.clients.values()][0];
    this.hostId = next?.id ?? null;
    this.sim.touchHud();
  }

  #uniqueName(name) {
    const taken = new Set([...this.clients.values()].map((client) => client.profile.name));
    if (!taken.has(name)) return name;
    let number = 2;
    while (taken.has(`${name} ${number}`)) number++;
    return `${name} ${number}`;
  }

  // ---- Messages from players ------------------------------------------------------------

  receive(id, message) {
    const client = this.clients.get(id);
    if (!client || typeof message !== 'object' || message === null) return;
    switch (message.type) {
      case 'chat': {
        const text = cleanText(message.text, MAX_CHAT_LENGTH);
        if (!text) return;
        this.sim.tellEveryone('chat', { from: client.profile.name, playerId: id, text });
        const player = this.sim.playerById(id);
        if (player) this.sim.speak(player, text, {}, 'chat');
        break;
      }
      case 'startGame':
        if (id === this.hostId) this.startGame(message);
        break;
      case 'signal':
        this.clients.get(message.to)?.send?.({ type: 'signal', from: id, data: message.data });
        break;
      case 'ping':
        client.send?.({ type: 'pong', t: message.t });
        break;
      default:
        this.sim.handle(id, message);
    }
  }

  // ---- Games -------------------------------------------------------------------------------

  /** Start a new game with everybody who is here. */
  startGame({ mode, missionId = null }) {
    const chosen = Object.values(MODES).includes(mode) ? mode : MODES.SANDBOX;
    const mission = findMission(missionId);
    const needsMission = [MODES.STORY, MODES.MISSION, MODES.COOP].includes(chosen);
    if (needsMission && !mission) return false;

    this.sim = new GameSimulation({
      mode: chosen,
      missionId: needsMission ? mission.id : null,
      difficulty: chosen === MODES.STORY ? storyDifficulty(mission.id) : DIFFICULTY[chosen],
      // Missions have their own rhythm; surprises start a little later there.
      events: true,
    });
    for (const client of this.clients.values()) {
      this.sim.addPlayer({ id: client.id, ...client.profile });
      client.events = [];
    }
    for (const client of this.clients.values()) this.#sendNewGame(client);
    return true;
  }

  #sendNewGame(client) {
    client.knownRows.clear();
    client.seen = { objects: this.sim.objectVersion, hud: this.sim.hudVersion, meters: '' };
    client.events = [];
    client.send?.({
      type: 'newGame',
      you: client.id,
      code: this.code,
      mode: this.sim.mode,
      objects: this.sim.objectView(),
      hud: this.#hud(),
      snapshot: this.#snapshotFor(client, this.sim.snapshot()),
      player: this.sim.playerView(client.id),
    });
  }

  #hud() {
    return { ...this.sim.hudView(), hostId: this.hostId, code: this.code };
  }

  // ---- Time ----------------------------------------------------------------------------------

  /** Call this regularly with the time that has passed. */
  advance(seconds) {
    this.clock += seconds;
    this.leftover = Math.min(this.leftover + seconds, MAX_CATCH_UP_SECONDS);
    while (this.leftover >= TICK_SECONDS) {
      this.leftover -= TICK_SECONDS;
      this.#step();
    }
  }

  #step() {
    this.sim.step(TICK_SECONDS);
    this.stepCount++;
    this.#sortEvents();
    if (this.stepCount % this.snapshotEvery === 0) this.#sendUpdates();
    for (const client of this.clients.values()) {
      if (client.leavesAt !== null && this.clock > client.leavesAt) this.leave(client.id);
    }
  }

  #sortEvents() {
    for (const event of this.sim.outbox) {
      if (event.type === 'roundEnded') this.onRoundEnded?.(this.sim, event);
      if (event.to === null) for (const client of this.clients.values()) client.events.push(event);
      else this.clients.get(event.to)?.events.push(event);
    }
    this.sim.outbox.length = 0;
  }

  #sendUpdates() {
    if (this.clients.size === 0) return;
    const snapshot = this.sim.snapshot();
    const meters = this.sim.meterView();
    const metersKey = JSON.stringify(meters);
    let objects = null;
    let hud = null;
    for (const client of this.clients.values()) {
      if (!client.send) { client.events.length = 0; continue; }
      const update = { type: 'update', snapshot: this.#snapshotFor(client, snapshot), you: this.sim.playerView(client.id) };
      if (client.events.length > 0) { update.events = client.events; client.events = []; }
      if (client.seen.objects !== this.sim.objectVersion) {
        client.seen.objects = this.sim.objectVersion;
        update.objects = objects ??= this.sim.objectView();
      }
      if (client.seen.hud !== this.sim.hudVersion) {
        client.seen.hud = this.sim.hudVersion;
        update.hud = hud ??= this.#hud();
      }
      if (client.seen.meters !== metersKey) { client.seen.meters = metersKey; update.meters = meters; }
      client.send(update);
    }
  }

  /** Only people who changed since the last message to this client. */
  #snapshotFor(client, snapshot) {
    const present = new Set();
    const changed = [];
    for (const row of snapshot.people) {
      const [id] = row;
      present.add(id);
      const key = row.join('|');
      if (client.knownRows.get(id) !== key) { client.knownRows.set(id, key); changed.push(row); }
    }
    const gone = [...client.knownRows.keys()].filter((id) => !present.has(id));
    for (const id of gone) client.knownRows.delete(id);
    return { t: snapshot.t, people: changed, team: snapshot.team, ...(gone.length ? { gone } : {}) };
  }

  #announce(text) {
    this.sim.tellEveryone('notice', { text });
  }
}

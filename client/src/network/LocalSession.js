import { GameHost } from '../../../shared/GameHost.js';

const PLAYER_ID = 'me';

/** Playing alone: the game host runs right here in the browser. */
export class LocalSession {
  constructor() {
    this.isOnline = false;
    this.code = null;
    /** Seconds that other people are drawn late, see WorldState. */
    this.delay = 0.085;
    this.host = new GameHost({ snapshotEvery: 1 });
    this.onMessage = () => {};
    this.onClosed = () => {};
    this.isPaused = false;
  }

  /** @param {object} profile { name, characterId }, or null to only watch the office */
  start(profile, options) {
    this.host.startGame(options);
    if (profile) this.host.join(PLAYER_ID, profile, (message) => this.onMessage(message));
    else this.#watch();
  }

  /** For the main menu: the office lives on without a player. */
  #watch() {
    const { host } = this;
    host.clients.set('camera', { id: 'camera', send: (message) => this.onMessage(message), leavesAt: null, profile: {}, events: [], knownRows: new Map(), seen: { objects: 0, hud: 0, meters: '' } });
    this.onMessage({ type: 'newGame', you: null, mode: 'menu', objects: host.sim.objectView(), hud: host.sim.hudView(), snapshot: host.sim.snapshot(), player: null });
  }

  send(message) { this.host.receive(PLAYER_ID, message); }
  update(seconds) { if (!this.isPaused) this.host.advance(seconds); }
  close() { this.host.clients.clear(); }
}

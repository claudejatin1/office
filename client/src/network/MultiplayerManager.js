import { NetworkSession } from './NetworkSession.js';
import { PeerGuestSession, PeerHostSession } from './PeerSession.js';

/**
 * Finds the best way to play online from here:
 *   1. the game server this page came from, or the one named in config.json
 *   2. directly between browsers, when there is no server
 */
export class MultiplayerManager {
  constructor() {
    this.serverUrl = null;
    this.isBlocked = Boolean(globalThis.OFFICE_MAYHEM_OFFLINE);
  }

  async findServer() {
    if (this.isBlocked) return;
    const settings = await fetchJson('client/config.json');
    const candidates = [settings?.gameServer, location.origin].filter(Boolean);
    for (const address of candidates) {
      const status = await fetchJson(new URL('/api/status', address).href);
      if (status?.game === 'office-mayhem') {
        const url = new URL('/play', address);
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        this.serverUrl = url.href;
        return;
      }
    }
  }

  get canPlayOnline() { return !this.isBlocked && (Boolean(this.serverUrl) || 'RTCPeerConnection' in window); }
  get hasServer() { return Boolean(this.serverUrl); }

  /** @returns {Promise<object>} a session that is already in its room */
  async #enter(session, request, listen) {
    listen(session);
    await session.open(request);
    return session;
  }

  createRoom(profile, listen) {
    return this.hasServer
      ? this.#enter(new NetworkSession(this.serverUrl), { type: 'create', profile }, listen)
      : this.#enter(new PeerHostSession(), { profile }, listen);
  }

  joinRoom(code, profile, listen) {
    return this.hasServer
      ? this.#enter(new NetworkSession(this.serverUrl), { type: 'join', code, profile }, listen)
      : this.#enter(new PeerGuestSession(), { code, profile }, listen);
  }

  quickJoin(profile, listen) {
    return this.#enter(new NetworkSession(this.serverUrl), { type: 'quickJoin', profile }, listen);
  }
}

async function fetchJson(url) {
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

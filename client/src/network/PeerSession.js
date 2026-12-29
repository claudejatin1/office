import { GameHost } from '../../../shared/GameHost.js';
import { createRoomCode } from '../../../shared/protocol.js';

const PEER_PREFIX = 'office-mayhem-room-';
const HOST_ID = 'host';
const CONNECT_SECONDS = 15;

/** Options for tests: ?peer=localhost:9000 uses another introduction service. */
function peerOptions() {
  const custom = new URLSearchParams(location.search).get('peer');
  if (!custom) return {};
  const [host, port] = custom.split(':');
  return { host, port: Number(port), path: '/', secure: false };
}

const openPeer = async (id) => {
  const { Peer } = await import('../../vendor/peerjs.min.js');
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
    const timer = setTimeout(() => { peer.destroy(); reject(new Error('The connection service does not answer. Try again in a minute.')); }, CONNECT_SECONDS * 1000);
    peer.once('open', () => { clearTimeout(timer); resolve(peer); });
    peer.once('error', (error) => { clearTimeout(timer); peer.destroy(); reject(error.type === 'unavailable-id' ? Object.assign(error, { isTaken: true }) : new Error('Online play is not possible on this connection right now.')); });
  });
};

/**
 * Online play without a game server: the browser that opens the room runs the game,
 * and the others connect to it directly (WebRTC). Used when the game comes from a simple web host.
 */
export class PeerHostSession {
  constructor() {
    this.isOnline = true;
    this.isPeerHost = true;
    this.delay = 0.09;
    this.host = new GameHost({ snapshotEvery: 2 });
    this.onMessage = () => {};
    this.onClosed = () => {};
    this.onStatus = () => {};
    this.connections = new Map();
  }

  async open({ profile }) {
    for (let attempt = 0; attempt < 4 && !this.peer; attempt++) {
      this.code = createRoomCode();
      try {
        this.peer = await openPeer(PEER_PREFIX + this.code);
      } catch (error) {
        if (!error.isTaken || attempt === 3) throw new Error(error.isTaken ? 'Please try again.' : error.message);
      }
    }
    this.host.code = this.code;
    this.peer.on('connection', (connection) => this.#welcome(connection));
    // Losing the introduction service does not break rooms that are already connected.
    this.peer.on('disconnected', () => { if (!this.peer.destroyed) this.peer.reconnect(); });
    this.host.join(HOST_ID, profile, (message) => this.onMessage(message));
    this.#keepRunningInBackground();
  }

  #welcome(connection) {
    const id = connection.peer.slice(-10);
    connection.on('open', () => {
      const send = (message) => { if (connection.open) connection.send(message); };
      this.connections.set(id, connection);
      if (!this.host.join(id, connection.metadata, send)) {
        send({ type: 'refused', reason: 'This room is full.' });
        setTimeout(() => connection.close(), 500);
      }
    });
    connection.on('data', (message) => this.host.receive(id, message));
    const leave = () => { this.host.leave(id); this.connections.delete(id); };
    connection.on('close', leave);
    connection.on('error', leave);
  }

  /** Browsers stop drawing hidden tabs. A slow timer keeps the room alive for the others. */
  #keepRunningInBackground() {
    this.lastUpdate = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      if (now - this.lastUpdate > 400) this.update((now - this.lastUpdate) / 1000);
    }, 500);
  }

  send(message) { this.host.receive(HOST_ID, message); }

  update(seconds) {
    this.lastUpdate = performance.now();
    this.host.advance(seconds);
  }

  close() {
    clearInterval(this.timer);
    for (const connection of this.connections.values()) connection.close();
    this.peer?.destroy();
  }
}

/** A guest in a room that runs in somebody else's browser. */
export class PeerGuestSession {
  constructor() {
    this.isOnline = true;
    this.delay = 0.2;
    this.onMessage = () => {};
    this.onClosed = () => {};
    this.onStatus = () => {};
  }

  async open({ code, profile }) {
    this.code = code;
    this.peer = await openPeer(null);
    await new Promise((resolve, reject) => {
      const fail = (reason) => { this.peer.destroy(); reject(new Error(reason)); };
      const timer = setTimeout(() => fail('The other device does not answer. Is the game open there?'), CONNECT_SECONDS * 1000);
      this.peer.on('error', (error) => { clearTimeout(timer); fail(error.type === 'peer-unavailable' ? 'There is no room with this code.' : 'No direct connection is possible. Try the same Wi-Fi.'); });
      this.connection = this.peer.connect(PEER_PREFIX + code, { reliable: true, metadata: profile });
      this.connection.on('data', (message) => {
        if (message.type === 'refused') { clearTimeout(timer); fail(message.reason); return; }
        clearTimeout(timer);
        resolve();
        this.onMessage(message);
      });
      this.connection.on('close', () => { if (!this.isClosed) this.onClosed('The room was closed by its host.'); });
    });
  }

  send(message) { if (this.connection?.open) this.connection.send(message); }
  update() {}

  close() {
    this.isClosed = true;
    this.connection?.close();
    this.peer?.destroy();
  }
}

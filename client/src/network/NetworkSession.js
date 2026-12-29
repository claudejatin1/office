import { PROTOCOL_VERSION } from '../../../shared/protocol.js';

const CONNECT_SECONDS = 8;
const RETRY_DELAYS = [0.5, 1.5, 3, 5, 8];

/** Playing online through the game server (WebSocket). */
export class NetworkSession {
  constructor(url) {
    this.url = url;
    this.isOnline = true;
    this.delay = 0.19;
    this.code = null;
    this.token = null;
    this.isClosed = false;
    this.onMessage = () => {};
    /** Called when the connection is gone for good. */
    this.onClosed = () => {};
    this.onStatus = () => {};
  }

  /**
   * @param {object} request  { type: 'create' | 'join' | 'quickJoin', … }
   * @returns {Promise<void>} resolves when the player is in the room
   */
  open(request) {
    this.request = request;
    return this.#connect(request);
  }

  #connect(request) {
    return new Promise((resolve, reject) => {
      let isSettled = false;
      const fail = (reason) => { if (!isSettled) { isSettled = true; reject(new Error(reason)); } };
      const socket = new WebSocket(this.url);
      this.socket = socket;
      const timer = setTimeout(() => { fail('The game server does not answer. Try again in a minute.'); socket.close(); }, CONNECT_SECONDS * 1000);
      socket.onopen = () => socket.send(JSON.stringify({ version: PROTOCOL_VERSION, ...request }));
      socket.onerror = () => fail('The game server cannot be reached.');
      socket.onclose = () => {
        clearTimeout(timer);
        fail('The game server closed the connection.');
        if (!this.isClosed && this.token && this.socket === socket) this.#reconnect();
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'joined') {
          clearTimeout(timer);
          this.code = message.code;
          this.token = message.token;
          isSettled = true;
          resolve();
        } else if (message.type === 'refused') {
          if (message.code === 'expired') this.token = null;
          fail(message.reason);
        } else {
          this.onMessage(message);
        }
      };
    });
  }

  /** Phones drop connections when the screen turns off. The server keeps the place for a while. */
  async #reconnect() {
    this.onStatus('Connection lost. Trying again…');
    for (const delay of RETRY_DELAYS) {
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      if (this.isClosed) return;
      try {
        await this.#connect({ type: 'resume', token: this.token });
        this.onStatus('Back online');
        return;
      } catch {
        if (!this.token) break;
      }
    }
    if (!this.isClosed) this.onClosed('The connection to the room was lost.');
  }

  send(message) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message)); }
  update() {}

  close() {
    this.isClosed = true;
    this.send({ type: 'leave' });
    this.socket?.close();
  }
}

import { PROTOCOL_VERSION } from '../shared/protocol.js';
import { RateLimiter } from './RateLimiter.js';

/** Stop sending positions to somebody whose connection is this far behind (bytes). */
const MAX_BACKLOG = 256 * 1024;

/** One browser connected through a WebSocket. */
export class PlayerConnection {
  constructor(socket, rooms) {
    this.socket = socket;
    this.rooms = rooms;
    this.seat = null;
    this.isAlive = true;
    this.messages = new RateLimiter(60, 120);
    this.chats = new RateLimiter(0.8, 4);
    this.joins = new RateLimiter(0.5, 6);
    this.send = (message) => this.#send(message);

    socket.on('message', (data) => this.#receive(data));
    socket.on('pong', () => { this.isAlive = true; });
    socket.on('close', () => this.#closed());
    socket.on('error', () => socket.terminate());
  }

  #send(message) {
    if (this.socket.readyState !== this.socket.OPEN) return;
    if (message.type === 'update' && !message.events && this.socket.bufferedAmount > MAX_BACKLOG) return;
    this.socket.send(JSON.stringify(message));
  }

  #receive(data) {
    if (!this.messages.allow()) return;
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (typeof message !== 'object' || message === null) return;
    if (['create', 'join', 'quickJoin', 'resume'].includes(message.type)) { this.#enterRoom(message); return; }
    if (message.type === 'leave') { this.#leave(); return; }
    if ((message.type === 'chat' || message.type === 'quick') && !this.chats.allow()) return;
    this.seat?.room.host.receive(this.seat.playerId, message);
  }

  #enterRoom(message) {
    if (!this.joins.allow()) return this.#refuse('Please wait a moment and try again.');
    if (message.version !== PROTOCOL_VERSION) return this.#refuse('Your game is out of date. Reload the page.');
    this.#leave();

    if (message.type === 'resume') {
      this.seat = this.rooms.resume(String(message.token), this.send);
      if (!this.seat) return this.#refuse('That session has ended.', 'expired');
      return undefined;
    }

    let room;
    if (message.type === 'create') room = this.rooms.create({ isPublic: Boolean(message.isPublic) });
    else if (message.type === 'quickJoin') room = this.rooms.findOpen();
    else room = this.rooms.find(message.code);

    if (!room) return this.#refuse(message.type === 'join' ? 'There is no room with this code.' : 'The server is full. Try again later.');
    this.seat = this.rooms.enter(room, message.profile, this.send);
    if (!this.seat) return this.#refuse('This room is full.');
    return undefined;
  }

  #refuse(reason, code = 'refused') {
    this.#send({ type: 'refused', reason, code });
  }

  #leave() {
    if (this.seat) this.rooms.leave(this.seat);
    this.seat = null;
  }

  #closed() {
    this.seat?.room.host.disconnect(this.seat.playerId);
    this.seat = null;
  }
}

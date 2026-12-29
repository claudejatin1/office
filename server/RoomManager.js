import { randomUUID } from 'node:crypto';
import { GameHost } from '../shared/GameHost.js';
import { MODES, TICK_SECONDS } from '../shared/constants.js';
import { cleanRoomCode, createRoomCode } from '../shared/protocol.js';

const MAX_ROOMS = 150;
const EMPTY_ROOM_SECONDS = 40;

/** A group of friends (or strangers) in one office. */
class Room {
  constructor(code, { isPublic, onRoundEnded }) {
    this.code = code;
    this.isPublic = isPublic;
    // Positions are sent ten times a second; browsers fill in the movement between them.
    this.host = new GameHost({ code, snapshotEvery: 2 });
    this.host.onRoundEnded = onRoundEnded;
    this.emptySince = Date.now();
  }

  get isEmpty() { return this.host.playerCount === 0; }
}

/** Creates, finds and removes rooms, and keeps their clocks running. */
export class RoomManager {
  constructor({ onRoundEnded = () => {} } = {}) {
    this.rooms = new Map();
    /** Secret token → { room, playerId }, so a dropped player can come back. */
    this.seats = new Map();
    this.onRoundEnded = onRoundEnded;
    this.lastTick = performance.now();
    this.timer = setInterval(() => this.#tick(), TICK_SECONDS * 1000);
  }

  close() {
    clearInterval(this.timer);
    this.rooms.clear();
  }

  create({ isPublic = false } = {}) {
    if (this.rooms.size >= MAX_ROOMS) return null;
    let code = createRoomCode();
    while (this.rooms.has(code)) code = createRoomCode();
    const room = new Room(code, { isPublic, onRoundEnded: this.onRoundEnded });
    this.rooms.set(code, room);
    return room;
  }

  find(code) {
    return this.rooms.get(cleanRoomCode(code)) ?? null;
  }

  /** A public room with space, or a new one. */
  findOpen() {
    for (const room of this.rooms.values()) if (room.isPublic && !room.host.isFull) return room;
    return this.create({ isPublic: true });
  }

  /** @returns {{room, playerId, token}} or null when the room is full */
  enter(room, profile, send) {
    const playerId = randomUUID().slice(0, 8);
    const token = randomUUID();
    this.seats.set(token, { room, playerId });
    send({ type: 'joined', code: room.code, token, playerId });
    if (!room.host.join(playerId, profile, send)) {
      this.seats.delete(token);
      return null;
    }
    return { room, playerId, token };
  }

  /** Take back the place after a broken connection. */
  resume(token, send) {
    const seat = this.seats.get(token);
    if (!seat || !seat.room.host.clients.has(seat.playerId)) return null;
    send({ type: 'joined', code: seat.room.code, token, playerId: seat.playerId });
    seat.room.host.reconnect(seat.playerId, send);
    return { ...seat, token };
  }

  leave({ room, playerId, token }) {
    room.host.leave(playerId);
    this.seats.delete(token);
  }

  #tick() {
    const now = performance.now();
    const seconds = Math.min(1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    for (const room of this.rooms.values()) {
      if (room.isEmpty) {
        if (Date.now() - room.emptySince > EMPTY_ROOM_SECONDS * 1000) this.#remove(room);
        continue;
      }
      room.emptySince = Date.now();
      try {
        room.host.advance(seconds);
      } catch (error) {
        // One broken room must never take the others down.
        console.error(`Room ${room.code} was restarted:`, error);
        room.host.startGame({ mode: MODES.SANDBOX });
      }
    }
  }

  #remove(room) {
    this.rooms.delete(room.code);
    for (const [token, seat] of this.seats) if (seat.room === room) this.seats.delete(token);
  }
}

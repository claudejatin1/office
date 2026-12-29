import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { StaticFiles } from './StaticFiles.js';
import { RoomManager } from './RoomManager.js';
import { PlayerConnection } from './PlayerConnection.js';
import { Leaderboard } from './Leaderboard.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEARTBEAT_MS = 15_000;
const MAX_MESSAGE_BYTES = 8 * 1024;

/** Serves the game and runs all online rooms on one port. */
export class GameServer {
  constructor({ dataFolder = path.join(ROOT, 'data') } = {}) {
    this.leaderboard = new Leaderboard(path.join(dataFolder, 'leaderboard.json'));
    this.rooms = new RoomManager({ onRoundEnded: (sim, result) => this.leaderboard.record(sim.mode, result.ranking) });
    this.files = new StaticFiles(ROOT);
    this.connections = new Set();
    this.http = createServer((request, response) => this.#handleRequest(request, response));
    this.sockets = new WebSocketServer({ server: this.http, path: '/play', maxPayload: MAX_MESSAGE_BYTES });
    this.sockets.on('connection', (socket) => this.#handleConnection(socket));
    this.heartbeat = setInterval(() => this.#checkConnections(), HEARTBEAT_MS);
  }

  /** @returns {Promise<number>} the port that is used */
  async start(port = 3000, address = '0.0.0.0') {
    await this.leaderboard.load();
    await new Promise((resolve, reject) => {
      this.http.once('error', reject);
      this.http.listen(port, address, resolve);
    });
    return this.http.address().port;
  }

  async stop() {
    clearInterval(this.heartbeat);
    this.rooms.close();
    for (const connection of this.connections) connection.socket.terminate();
    this.sockets.close();
    await new Promise((resolve) => this.http.close(resolve));
  }

  #handleRequest(request, response) {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/api/status') {
      let players = 0;
      for (const room of this.rooms.rooms.values()) players += room.host.playerCount;
      this.#json(response, { game: 'office-mayhem', rooms: this.rooms.rooms.size, players });
    } else if (pathname === '/api/leaderboard') {
      this.#json(response, this.leaderboard.entries);
    } else {
      this.files.handle(request, response).catch(() => response.destroy());
    }
  }

  #json(response, value) {
    response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      // Lets a copy of the game on another address (for example GitHub Pages) use this server.
      'Access-Control-Allow-Origin': '*',
    });
    response.end(JSON.stringify(value));
  }

  #handleConnection(socket) {
    const connection = new PlayerConnection(socket, this.rooms);
    this.connections.add(connection);
    socket.on('close', () => this.connections.delete(connection));
  }

  #checkConnections() {
    for (const connection of this.connections) {
      if (!connection.isAlive) { connection.socket.terminate(); continue; }
      connection.isAlive = false;
      connection.socket.ping();
    }
  }
}

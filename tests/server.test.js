import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { GameServer } from '../server/GameServer.js';
import { PROTOCOL_VERSION } from '../shared/protocol.js';

let server;
let port;

before(async () => {
  server = new GameServer({ dataFolder: await mkdtemp(path.join(tmpdir(), 'office-')) });
  port = await server.start(0, '127.0.0.1');
});
after(() => server.stop());

/** A tiny real client, connected through a real WebSocket. */
class TestClient {
  static async connect() {
    const client = new TestClient();
    client.socket = new WebSocket(`ws://127.0.0.1:${port}/play`);
    client.messages = [];
    client.people = new Map();
    client.socket.on('message', (data) => {
      const message = JSON.parse(data);
      client.messages.push(message);
      for (const row of message.snapshot?.people ?? []) client.people.set(row[0], row);
    });
    await new Promise((resolve, reject) => { client.socket.on('open', resolve); client.socket.on('error', reject); });
    return client;
  }

  send(message) { this.socket.send(JSON.stringify({ version: PROTOCOL_VERSION, ...message })); }

  async waitFor(test, what = 'message') {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const found = this.messages.find(test);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`Timed out waiting for ${what}`);
  }

  event(type) { return this.waitFor((message) => message.events?.some((event) => event.type === type), `event ${type}`); }
  close() { this.socket.close(); }
}

async function roomWithTwo() {
  const host = await TestClient.connect();
  host.send({ type: 'create', profile: { name: 'Asha', characterId: 'zoya' } });
  const { code, playerId } = await host.waitFor((message) => message.type === 'joined');
  const guest = await TestClient.connect();
  guest.send({ type: 'join', code: code.toLowerCase(), profile: { name: 'Asha', characterId: 'dev' } });
  const joined = await guest.waitFor((message) => message.type === 'joined');
  await guest.waitFor((message) => message.type === 'newGame');
  return { host, guest, code, hostId: playerId, guestId: joined.playerId };
}

test('two browsers share one office and see each other move', async () => {
  const { host, guest, hostId, guestId } = await roomWithTwo();
  await host.waitFor(() => host.people.has(guestId), 'the guest to appear');
  await guest.waitFor(() => guest.people.has(hostId), 'the host to appear');
  const before = [...guest.people.get(hostId)];
  for (let seq = 1; seq <= 20; seq++) {
    host.send({ type: 'move', commands: [{ seq, dt: 0.05, mx: 1, mz: 0 }] });
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await guest.waitFor(() => Math.abs(guest.people.get(hostId)[1] - before[1]) > 0.3, 'the host to move');
  // The boss is the same boss for both of them.
  assert.ok(host.people.has('boss') && guest.people.has('boss'));
  host.close();
  guest.close();
});

test('names stay unique and chat reaches everybody', async () => {
  const { host, guest } = await roomWithTwo();
  const hud = await host.waitFor((message) => (message.hud?.players.length ?? 0) === 2, 'both names');
  assert.deepEqual(hud.hud.players.map((player) => player.name), ['Asha', 'Asha 2']);
  guest.send({ type: 'chat', text: '  Boss\u0000 is   coming!  ' });
  const message = await host.event('chat');
  assert.equal(message.events.find((event) => event.type === 'chat').text, 'Boss is coming!');
  host.close();
  guest.close();
});

test('nobody can move faster than real time', async () => {
  const { host, guest, hostId } = await roomWithTwo();
  await guest.waitFor(() => guest.people.has(hostId));
  const before = [...guest.people.get(hostId)];
  // Three seconds of running, sent at once.
  host.send({ type: 'move', commands: Array.from({ length: 60 }, (_, i) => ({ seq: i + 1, dt: 0.05, mx: 1, mz: 0, run: true })) });
  await new Promise((resolve) => setTimeout(resolve, 400));
  const moved = Math.hypot(guest.people.get(hostId)[1] - before[1], guest.people.get(hostId)[2] - before[2]);
  assert.ok(moved < 3.2, `moved ${moved.toFixed(2)} m`);
  host.close();
  guest.close();
});

test('only the host starts games, and everybody gets the new game', async () => {
  const { host, guest } = await roomWithTwo();
  guest.messages.length = 0;
  guest.send({ type: 'startGame', mode: 'compete' });
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.ok(!guest.messages.some((message) => message.type === 'newGame'));
  host.send({ type: 'startGame', mode: 'coop', missionId: 'operation-coffee-break' });
  const game = await guest.waitFor((message) => message.type === 'newGame', 'the new game');
  assert.equal(game.hud.mission.id, 'operation-coffee-break');
  host.close();
  guest.close();
});

test('a dropped player can come back to the same seat', async () => {
  const { host, guest, guestId } = await roomWithTwo();
  const { token } = guest.messages.find((message) => message.type === 'joined');
  guest.socket.terminate();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const again = await TestClient.connect();
  again.send({ type: 'resume', token });
  const joined = await again.waitFor((message) => message.type === 'joined');
  assert.equal(joined.playerId, guestId);
  await again.waitFor((message) => message.type === 'newGame');
  host.close();
  again.close();
});

test('wrong codes and rubbish are refused politely', async () => {
  const client = await TestClient.connect();
  client.socket.send('this is not json');
  client.send({ type: 'join', code: 'ZZZZZ', profile: {} });
  const refused = await client.waitFor((message) => message.type === 'refused');
  assert.match(refused.reason, /no room/);
  client.close();
});

test('the server hands out the game but not its own files', async () => {
  const get = async (url) => (await fetch(`http://127.0.0.1:${port}${url}`)).status;
  assert.equal(await get('/shared/constants.js'), 200);
  assert.equal(await get('/server/index.js'), 404);
  assert.equal(await get('/package.json'), 404);
  assert.equal(await get('/shared/%2e%2e/package.json'), 404);
  const status = await (await fetch(`http://127.0.0.1:${port}/api/status`)).json();
  assert.equal(status.game, 'office-mayhem');
});

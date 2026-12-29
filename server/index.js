import { GameServer } from './GameServer.js';

const server = new GameServer();
const port = await server.start(Number(process.env.PORT) || 3000);
console.log(`Office Mayhem is open: http://localhost:${port}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await server.stop();
    process.exit(0);
  });
}

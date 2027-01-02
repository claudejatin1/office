# Office Mayhem: The Boss Is Coming!

A 3D office comedy for the browser. You are an ordinary employee with an extraordinary talent for harmless pranks. Swap his wallpaper for a goat, salt his tea, blame the printer, and be back at your desk before the boss turns around.

Play alone or with up to eight friends, on a computer, tablet or phone.

- **62 missions**: 27 of them form a story over five working days, 11 are for teams
- **Five ways to play**: story, team missions, prank contest, endless mischief, sandbox
- **A living office**: a boss who sees, hears and remembers, ten coworkers with their own habits, and Shankar, who keeps the tea coming
- **A whole floor**: 27 other (very silly) companies with 170 people who work, meet, fetch tea and get parcels, plus a map that shows the way
- **A toy hammer**: hit anybody, even the boss. Some people hit back, and he buys a helmet
- **Real voices**: every character speaks with a voice of their own, and the boss knows your name
- **Real online multiplayer**: one shared office, one boss, everybody sees the same thing

When a prank goes off, or the hammer meets the back of the boss's head, the game cuts to a full-screen scene. Nobody can be caught
while it plays, and the mission clock waits. Tap to skip it, or switch *Show pranks full screen* off in the settings.

## Start it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000. Friends on the same Wi-Fi can open `http://<your-computer's-address>:3000`.

## Put it online

**GitHub Pages (free, quickest).** In the repository go to *Settings → Pages*, choose *Deploy from a branch*, then `main` and `/ (root)`. The game appears at `https://<name>.github.io/<repository>/` after a minute or two. There is no game server on Pages, so online rooms run on the phone or computer of whoever opens the room, and friends connect to it directly. This works on most networks, but some company and mobile networks block direct connections.

**With a game server (best for playing online).** Any host that runs Node.js works. `render.yaml` and `Dockerfile` are included:

- [Render](https://render.com): *New → Blueprint*, choose this repository, confirm.
- Anywhere else: `docker build -t office-mayhem . && docker run -p 3000:3000 office-mayhem`

You can also keep the game on GitHub Pages and only use the server for online rooms: write its address into `client/config.json`:

```json
{ "gameServer": "https://your-server.example.com" }
```

## Controls

| | Computer | Phone |
| --- | --- | --- |
| Walk | W A S D or arrow keys | left thumb |
| Run | Shift | push the stick further, or the run button |
| Crouch | C | crouch button |
| Look around | mouse | right thumb |
| Use | E, or click a button | tap a button |
| Other action | Q | tap it |
| Hit with the toy hammer | Space, or click | hammer button |
| Put down | G | *Put down* |
| Map of the floor | M | map button |
| Change view | V | camera button |
| Emotes, quick chat, chat | F, R, T | round buttons |
| Pause | Esc | pause button |

## How it is built

No build step and no framework: plain JavaScript modules, [Three.js](https://threejs.org) for 3D, and a small Node.js server using [ws](https://github.com/websockets/ws). There are no downloaded models or pictures: everything you see is made by code, and so are the music and the noises. Only the voices are recordings (see below).

```
shared/    The game itself: rules, AI, missions, floor plan. Runs in the browser and on the server.
server/    Web server and online rooms.
client/    What you see and hear: 3D world, characters, controls, screens, sound and voices.
tools/     The recording studio for the voices.
tests/     Automatic tests, including a robot player that finishes every mission.
docs/      How things work, and how to add your own missions.
```

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), or add a prank with [docs/ADDING_MISSIONS.md](docs/ADDING_MISSIONS.md).

```bash
npm test             # all tests
npm run dev          # restart the server when files change
npm run vendor       # refresh client/vendor after changing a version
npm run single-file  # the whole game as one page in dist/, with the voices beside it
```

## Voices, also your own

Every line is a small MP3 file in `client/voices/<character>/`, named after its words: `boss/is-the-report-done.mp3`. To give somebody your own voice, record the line, save it as MP3 under the same name, and replace the file. That is all.

[tools/voices/README.md](tools/voices/README.md) explains how the other recordings were made and how to record new lines.

## Credits

All companies, brands and people in the game are invented. The voices do not belong to real people either: they were made with the open speech model [Kokoro](https://github.com/hexgrad/kokoro) (Apache 2.0). Three.js, PeerJS and the Baloo 2 typeface are used under their own licences, see [client/vendor/README.md](client/vendor/README.md).

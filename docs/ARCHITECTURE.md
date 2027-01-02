# How the game works

## One simulation, three places to run

Everything that matters for the rules lives in `shared/`. It knows nothing about graphics, sound or networks.

```
            commands                      snapshots, events
  player ───────────────▶  GameHost  ───────────────────────▶  every player
                              │
                              ▼
                       GameSimulation      20 fixed steps per second
```

`GameHost` runs one game for any number of players. The same class is used in three ways:

| Playing | Where `GameHost` runs | How messages travel |
| --- | --- | --- |
| alone | in the browser (`LocalSession`) | function calls |
| online with the game server | on the server (`server/RoomManager.js`) | WebSocket (`NetworkSession`) |
| online without a server | in the browser of the player who opened the room (`PeerHostSession`) | WebRTC (`PeerGuestSession`) |

Because it is always the same code, a mission that works alone also works online.

## The host decides

Browsers only send what a player *wants*: walk in this direction, use this object. `GameSimulation` checks every request (distance, walls, what is in the hand, how long it took) and works out the result. A changed browser cannot walk through walls, run faster, or finish pranks from the other side of the building.

To make walking feel instant, the browser moves the own character straight away with the same function the host uses (`shared/PlayerMotion.js`), and corrects itself when the host answers. Everybody else is drawn a fraction of a second late, so there is always a position before and after to move between (`client/src/network/WorldState.js`).

## Main parts

**shared/**

| File | Job |
| --- | --- |
| `floorplan.js`, `floor/` | The whole floor in metres: walls, doors, furniture, seats, objects, named places and areas |
| `GameSimulation.js` | Ties everything together and advances the world |
| `CollisionWorld.js`, `NavigationSystem.js` | Walls and lines of sight, and finding the way around furniture |
| `ai/Agent.js` | Walking, sitting and talking. Behaviour is written as generator functions that read like a to-do list |
| `ai/BossAI.js`, `CoworkerAI.js`, `PeonAI.js`, `HrAI.js`, `NeighbourAI.js` | What each character does with that |
| `ai/washroom.js` | A visit to the washroom, used by everybody |
| `dialogue.js`, `speech.js` | Everything people say, and how a written line becomes speech |
| `neighbours.js` | Who works for the other companies on the floor |
| `SuspicionSystem.js` | Who sees what, and how sure the boss is |
| `HammerSystem.js` | The toy hammer: who is hit, points, and how long players see stars. What people do about it is in their own class (`getHit`, `answerHit`) |
| `InteractionManager.js`, `objects.js`, `effects.js`, `items.js`, `surfaces.js` | What can be done with things, what happens then, and where they end up when they are put down |
| `MissionManager.js`, `missions/` | Mission steps, clock and rules |
| `EventDirector.js` | Surprises: meetings, fire drill, HR visit, power cut, birthday cake |

**shared/floor/** is the plan, one file for each part. Every file draws with the same few commands (`wall`, `door`, `place`, `seat`, `zone`, …, see `drawing.js`).

| File | What it draws |
| --- | --- |
| `office324.js` | Our own office |
| `units.js`, `companies.js` | The other 27 offices desk by desk, and the companies in them |
| `commonAreas.js`, `pantry.js`, `washrooms.js`, `atrium.js` | Lobby, café, corridors, shared meeting rooms, pantry, washrooms, and the way in |

To change an office, change its entry in `units.js`. The 3D office, the map, the people and the way-finding all follow from it. `npm test` tells you when a desk can no longer be reached.

**client/src/**

| Folder | Job |
| --- | --- |
| `Game.js` | Connects session, world, controls and screens |
| `core/` | Renderer, main loop, graphics presets, picture effects |
| `world/` | Builds the office from the floor plan; objects that move, light, particles |
| `characters/` | Builds and animates people |
| `player/`, `input/` | Own movement, camera, keyboard, mouse and touch |
| `network/` | The three kinds of session |
| `ui/`, `audio/`, `save/` | Screens, sounds, saved progress |

## Drawing quickly

- Walls, furniture and decoration are merged into a few large meshes (`GeometryBatch`): walls by 20-metre square, everything else by room. Pieces that are far away or off screen are skipped.
- `Sightlines` works out which rooms can be seen from where the camera is. Nothing in the other rooms is drawn.
- The insides of other offices are built when somebody can look in for the first time (`OtherOffices`). From further away their fronts show closed film.
- All pictures, signs and screens share two textures (`PrintSheet`).
- Every character is a single mesh with a skeleton. The 170 people from other companies share a few dozen bodies.
- Automatic graphics start with a guess and step down when the picture stutters.

## Places for one person

A chair is a `seat`: one person uses it at a time, and every snapshot says who sits where. Toilets, urinals, basins and hand dryers are seats, too; at some of them people keep standing (`isStanding`). Everything else follows from that on each device: which cubicle is locked and shows red, which tap is running, when it flushes (`client/src/world/Washrooms.js`). Behind a locked door nobody can be seen, which also makes it a good hiding place.

## Voices

1. Somebody calls `say('bossTalk', { name })`. The host picks a line from `dialogue.js` and sends it to everybody together with the words to fill in. `say` returns how long it takes, so the next person waits until this one has finished.
2. Each browser splits the line into phrases (`phrasesOf`). A sentence with a name or a place in it is a phrase of its own, so *"Jatin!"* is one recording that fits in front of everything the boss says.
3. `cast.js` knows whose voice it is, `VoiceLibrary` loads the recordings when they are needed, and `Voices` plays them where the person stands: quieter further away or behind walls, from the left or the right, and never more than five people at once. The music steps back meanwhile.

If a name was never recorded, the boss shouts *"You there!"* instead. `npm test` fails when a line has no recording.

## Voice chat

There is no voice chat yet, so the game shows no button for it. The host already passes `signal` messages between players, which is what a WebRTC voice connection needs to get started, and every browser knows how far away the other players are.

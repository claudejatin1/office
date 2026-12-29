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
| `floorplan.js` | The office in metres: walls, doors, furniture, seats, objects, named places and areas |
| `GameSimulation.js` | Ties everything together and advances the world |
| `CollisionWorld.js`, `NavigationSystem.js` | Walls and lines of sight, and finding the way around furniture |
| `ai/Agent.js` | Walking, sitting and talking. Behaviour is written as generator functions that read like a to-do list |
| `ai/BossAI.js`, `CoworkerAI.js`, `PeonAI.js`, `HrAI.js` | What each character does with that |
| `SuspicionSystem.js` | Who sees what, and how sure the boss is |
| `InteractionManager.js`, `objects.js`, `effects.js`, `items.js` | What can be done with things, and what happens then |
| `MissionManager.js`, `missions/` | Mission steps, clock and rules |
| `EventDirector.js` | Surprises: meetings, fire drill, HR visit, power cut, birthday cake |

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

- Walls, furniture and decoration are merged into a few large meshes per 13-metre square (`GeometryBatch`). Pieces that are far away or off screen are skipped.
- All pictures, signs and screens share one texture (`PrintSheet`).
- Every character is a single mesh with a skeleton.
- Automatic graphics start with a guess and step down when the picture stutters.

## Voice chat

There is no voice chat yet, so the game shows no button for it. The host already passes `signal` messages between players, which is what a WebRTC voice connection needs to get started, and every browser knows how far away the other players are.

# Adding your own missions

A mission is a list of steps in one of the files in `shared/missions/`. No other code is needed.

```js
{
  id: 'goat-monday', name: 'Goat Monday', difficulty: 2, timeLimit: 240, reward: 200,
  description: 'Start his week with a goat.',
  needs: ["Boss's computer"],
  steps: [
    prank('Set the goat wallpaper', 'bossComputer', 'wallpaper', { when: 'bossAway' }),
    lookInnocent(),
    trigger('Wait until he sees it', 'wallpaper'),
  ],
  npcs: 'Joy cannot stop laughing.',
  boss: 'Asks the goat for a report.',
  fail: 'It only works while he is out of the cabin.',
},
```

All kinds of steps are explained at the top of `shared/missions/steps.js`. Names of objects are in `shared/floorplan.js`, what can be done with them in `shared/objects.js`, and what a prank does in `shared/effects.js`.

To make it part of the story, add its `id` to a day in `shared/missions/index.js`.

Then run `npm test`. A robot player tries to finish every mission with the same messages a real player would send, so you see at once whether yours can be completed.

## Adding a new prank to an object

1. `shared/effects.js`: what happens and what people say. `trigger` is the moment it goes off.
2. `shared/objects.js`: a new action on an object, with the mini-game, how long it takes and how suspicious it looks.
3. `client/src/world/Props.js`: optional, how it looks while it is waiting.

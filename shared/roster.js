/**
 * Everybody in the office. All of them are invented.
 *
 * `look` describes the 3D character (see client/src/characters/CharacterFactory.js).
 * `washroom` is the one the character uses.
 */

/** Characters a player can choose. Perks are small, so every choice works everywhere. */
export const PLAYABLE_CHARACTERS = [
  {
    id: 'aman', name: 'Aman', washroom: 'gents', title: 'Certified chair spinner',
    perk: 'Quick hands: pranks take 20% less time', perks: { handSpeed: 0.8 },
    look: { skin: '#c98d5f', hair: 'spiky', hairColour: '#1d1714', top: 'hoodie', topColour: '#f2b705', accent: '#ffffff', bottom: 'jeans', bottomColour: '#34507a', shoes: '#f4f4f4', height: 1.0, build: 1.0 },
  },
  {
    id: 'zoya', name: 'Zoya', washroom: 'ladies', title: 'Queen of innocent faces',
    perk: 'Innocent face: suspicion fades faster', perks: { calm: 1.5 },
    look: { skin: '#d9a578', hair: 'long', hairColour: '#2b1b16', top: 'blazer', topColour: '#c2325b', accent: '#fff4e6', bottom: 'trousers', bottomColour: '#2c2f3a', shoes: '#1f1f24', earrings: '#ffd54a', height: 0.96, build: 0.92 },
  },
  {
    id: 'dev', name: 'Dev', washroom: 'gents', title: 'Has 114 browser tabs open',
    perk: 'Soft shoes: hard to hear when running', perks: { quiet: 0.5 },
    look: { skin: '#a86f45', hair: 'curly', hairColour: '#16110f', top: 'tshirt', topColour: '#1fa38a', accent: '#0f5a4c', bottom: 'jeans', bottomColour: '#26334d', shoes: '#e5533d', glasses: '#20242c', beard: 'stubble', height: 1.05, build: 0.95 },
  },
  {
    id: 'meera', name: 'Meera', washroom: 'ladies', title: 'Could talk a wall to sleep',
    perk: 'Smooth talker: distractions last longer', perks: { charm: 1.5 },
    look: { skin: '#b97c50', hair: 'pony', hairColour: '#1b1311', top: 'kurta', topColour: '#7a3ff2', accent: '#ffcf56', bottom: 'trousers', bottomColour: '#f5e9d8', shoes: '#a9713d', earrings: '#ffcf56', height: 0.95, build: 0.95 },
  },
  {
    id: 'kabir', name: 'Kabir', washroom: 'gents', title: 'Late every day since 2019',
    perk: 'Always late: runs faster', perks: { speed: 1.12 },
    look: { skin: '#8f5a37', hair: 'side', hairColour: '#120e0c', top: 'shirt', topColour: '#3d7de0', accent: '#f2f2f2', tie: '#ff7a1a', bottom: 'trousers', bottomColour: '#4a4d57', shoes: '#3a2418', beard: 'beard', height: 1.06, build: 1.12 },
  },
  {
    id: 'nisha', name: 'Nisha', washroom: 'ladies', title: 'Small, silent, unstoppable',
    perk: 'Easy to miss: seen from less far away', perks: { stealth: 0.8 },
    look: { skin: '#e0b08a', hair: 'bob', hairColour: '#3a2016', top: 'sweater', topColour: '#f07a63', accent: '#ffe1d6', bottom: 'skirt', bottomColour: '#3b3f63', shoes: '#ffffff', glasses: '#b8463a', height: 0.9, build: 0.9 },
  },
  {
    id: 'sam', name: 'Sam', washroom: 'gents', title: 'Brings snacks, leaves chaos',
    perk: 'Friendly: coworkers forgive more easily', perks: { liked: 1.4 },
    look: { skin: '#c48a60', hair: 'messy', hairColour: '#4a2c1a', top: 'vest', topColour: '#4e8f3a', accent: '#fdf6e3', tie: '#8c2f39', bottom: 'trousers', bottomColour: '#6b5642', shoes: '#2a1b12', height: 1.0, build: 1.2 },
  },
  {
    id: 'riya', name: 'Riya', washroom: 'ladies', title: 'Plans pranks in a spreadsheet',
    perk: 'Mastermind: earns 10% more points', perks: { score: 1.1 },
    look: { skin: '#caa07c', hair: 'bun', hairColour: '#221612', top: 'blazer', topColour: '#22457a', accent: '#ffd166', bottom: 'trousers', bottomColour: '#e8e2d6', shoes: '#8a4b2a', glasses: '#2b2b33', height: 0.98, build: 0.95 },
  },
];

/** Desks reserved for players. */
export const PLAYER_DESKS = ['a2', 'n2', 'n4', 's2', 's4', 'r4', 'w1', 'a3'];

export const BOSS = {
  id: 'boss', name: 'Mr. Khurana', role: 'The Boss', washroom: 'gents',
  look: { skin: '#e5ae86', face: 'lean', hair: 'swept', hairColour: '#21171a', brows: 'bold', lips: '#8e1820', smirk: 0.34, beard: 'soulPatch', top: 'openBlazer', topColour: '#1d1d23', accent: '#a9bff5', lanyard: '#14309f', bottom: 'trousers', bottomColour: '#1d1d23', shoes: '#15110f', height: 1.06, build: 1.08 },
};

export const PEON = {
  id: 'peon', name: 'Shankar', role: 'Peon', washroom: 'gents',
  look: { skin: '#8d5a38', hair: 'short', hairColour: '#5b5450', top: 'uniform', topColour: '#8fa3b8', accent: '#5d7185', bottom: 'trousers', bottomColour: '#4d5b6b', shoes: '#4a3426', beard: 'moustache', cap: '#5d7185', height: 0.97, build: 0.95 },
};

export const HR = {
  id: 'hr', name: 'Ms. Lobo', role: 'HR', washroom: 'ladies',
  look: { skin: '#d6a57d', hair: 'bun', hairColour: '#6a2c1f', top: 'blazer', topColour: '#6d2e63', accent: '#fff0f3', bottom: 'skirt', bottomColour: '#2b2330', shoes: '#2b0f1e', glasses: '#6d2e63', earrings: '#e8e8e8', height: 1.0, build: 0.95 },
};

/**
 * The ten coworkers.
 *   routine    how often each daily activity is chosen
 *   witness    how they react when they see mischief
 *   whenHit    how they react to a toy hammer on their head
 *   nerves     0 calm … 1 jumps at everything
 *   desk       seat id from the floor plan
 */
export const COWORKERS = [
  {
    id: 'arvind', name: 'Arvind', role: 'The Serious One', desk: 'n1', washroom: 'gents', nerves: 0.2,
    routine: { work: 10, print: 2, washroom: 1, pantry: 1, chat: 0 },
    witness: { report: 5, scold: 4, ignore: 1 },
    whenHit: { report: 5, scold: 4 },
    look: { skin: '#b9825a', hair: 'side', hairColour: '#2a2523', top: 'shirt', topColour: '#dfe7ef', accent: '#dfe7ef', tie: '#39495c', bottom: 'trousers', bottomColour: '#39495c', shoes: '#1c1512', glasses: '#1c1c1c', height: 1.02, build: 0.98 },
  },
  {
    id: 'rosy', name: 'Rosy', role: 'The Office Gossip', desk: 'n3', washroom: 'ladies', nerves: 0.4,
    routine: { work: 4, chat: 9, pantry: 3, washroom: 1, print: 1 },
    witness: { gossip: 6, laugh: 2, report: 1, ask: 2 },
    whenHit: { gossip: 5, hitBack: 3, laugh: 1 },
    look: { skin: '#dba67c', hair: 'long', hairColour: '#5a2d1c', top: 'kurta', topColour: '#ff5fa2', accent: '#ffe08a', bottom: 'trousers', bottomColour: '#ffffff', shoes: '#d9a441', earrings: '#ffd54a', height: 0.95, build: 1.02 },
  },
  {
    id: 'bunty', name: 'Bunty', role: 'The Lazy One', desk: 's1', washroom: 'gents', nerves: 0.1,
    routine: { work: 2, pantry: 6, window: 4, nap: 2, washroom: 2, chat: 2 },
    witness: { ignore: 6, laugh: 3, ask: 1 },
    whenHit: { ignore: 4, laugh: 3, hitBack: 2 },
    look: { skin: '#cf976a', hair: 'messy', hairColour: '#33241c', top: 'tshirt', topColour: '#a7b84a', accent: '#6d7a2d', bottom: 'jeans', bottomColour: '#546a86', shoes: '#e0e0e0', beard: 'stubble', height: 1.0, build: 1.26 },
  },
  {
    id: 'kavya', name: 'Kavya', role: 'The Overachiever', desk: 'v1', washroom: 'ladies', nerves: 0.3,
    routine: { work: 9, print: 4, impress: 4, chat: 1, washroom: 1 },
    witness: { report: 8, scold: 2 },
    whenHit: { report: 6, scold: 2, hitBack: 3 },
    look: { skin: '#b27a4f', hair: 'pony', hairColour: '#15100e', top: 'blazer', topColour: '#e9ecf5', accent: '#3b5bdb', bottom: 'trousers', bottomColour: '#3b4256', shoes: '#3b4256', glasses: '#3b5bdb', height: 0.97, build: 0.9 },
  },
  {
    id: 'harish', name: 'Harish', role: 'The Sleepy One', desk: 's3', washroom: 'gents', nerves: 0.05,
    routine: { work: 4, nap: 9, pantry: 3, washroom: 1 },
    witness: { ignore: 8, ask: 1, laugh: 1 },
    whenHit: { ignore: 7, hitBack: 1 },
    look: { skin: '#a06a43', hair: 'short', hairColour: '#6a6360', top: 'sweater', topColour: '#7d6aa8', accent: '#cfc4ea', bottom: 'trousers', bottomColour: '#565264', shoes: '#3b2f2a', height: 1.0, build: 1.1 },
  },
  {
    id: 'joy', name: 'Joy', role: 'The Funny One', desk: 'r3', washroom: 'gents', nerves: 0.1,
    routine: { work: 4, chat: 6, dance: 3, pantry: 3, print: 1 },
    witness: { laugh: 7, help: 5, ignore: 1 },
    whenHit: { hitBack: 6, laugh: 4 },
    look: { skin: '#7e4e30', hair: 'curly', hairColour: '#1a1210', top: 'shirt', topColour: '#ff8a3d', accent: '#ff8a3d', bottom: 'jeans', bottomColour: '#2d4263', shoes: '#ffffff', beard: 'stubble', height: 1.03, build: 1.05 },
  },
  {
    id: 'nitin', name: 'Nitin', role: 'The Nervous One', desk: 'w2', washroom: 'gents', nerves: 1,
    routine: { work: 7, washroom: 4, water: 3, print: 1 },
    witness: { panic: 8, warn: 3 },
    whenHit: { flee: 1 },
    look: { skin: '#dcb08c', hair: 'side', hairColour: '#3a2a20', top: 'vest', topColour: '#5f8f8a', accent: '#f3efe4', tie: '#c98a2b', bottom: 'trousers', bottomColour: '#7a6a58', shoes: '#4a3426', glasses: '#5b4636', height: 0.94, build: 0.85 },
  },
  {
    id: 'usha', name: 'Usha', role: 'Knows Every Secret', desk: 'side', washroom: 'ladies', nerves: 0,
    routine: { work: 7, pantry: 3, chat: 3, water: 1, washroom: 1 },
    witness: { warn: 6, ignore: 3, help: 2 },
    whenHit: { hitBack: 6, ignore: 3 },
    look: { skin: '#a8724a', hair: 'bun', hairColour: '#8d8783', top: 'saree', topColour: '#0f7c78', accent: '#f0b429', bottom: 'longSkirt', bottomColour: '#0f7c78', shoes: '#7a4a2a', glasses: '#8a6b3a', earrings: '#f0b429', height: 0.93, build: 1.08 },
  },
  {
    id: 'rehan', name: 'Rehan', role: 'Always on a Call', desk: 'r1', washroom: 'gents', nerves: 0.2,
    routine: { phoneWalk: 9, work: 4, window: 2, washroom: 1 },
    witness: { ignore: 7, scold: 1, report: 1 },
    whenHit: { ignore: 4, hitBack: 3, scold: 1, report: 1 },
    look: { skin: '#c99468', hair: 'spiky', hairColour: '#221a16', top: 'blazer', topColour: '#3f5b4b', accent: '#e9f2ea', bottom: 'trousers', bottomColour: '#d8cfbd', shoes: '#6a4a30', headset: '#22252b', beard: 'beard', height: 1.05, build: 1.0 },
  },
  {
    id: 'tara', name: 'Tara', role: 'The New Joiner', desk: 'a1', washroom: 'ladies', nerves: 0.6,
    routine: { work: 6, lost: 6, ask: 4, pantry: 2, washroom: 1 },
    witness: { ask: 7, help: 1, panic: 1, ignore: 1 },
    whenHit: { ask: 5, hitBack: 2, flee: 2 },
    look: { skin: '#e3b792', hair: 'bob', hairColour: '#40211a', top: 'shirt', topColour: '#9ad1f5', accent: '#9ad1f5', bottom: 'skirt', bottomColour: '#2e4a7d', shoes: '#ffffff', lanyard: '#ff4d6d', height: 0.94, build: 0.9 },
  },
];

export const findCharacter = (id) => PLAYABLE_CHARACTERS.find((character) => character.id === id) ?? PLAYABLE_CHARACTERS[0];

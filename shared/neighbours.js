import { createRandom } from './geometry.js';
import { FLOORPLAN } from './floorplan.js';
import { COMPANIES, findCompany } from './floor/companies.js';

/**
 * The people of the other companies. All of them are invented.
 *
 * The list is the same on every device, so the host only has to send where somebody is,
 * never who they are.
 *
 *   id, name, company, role   shown above their head and used when they talk
 *   unit       number of their office, null for people who work for the building
 *   seat       where they usually sit, null for people who stand
 *   look       their body. There are a few dozen, shared by everybody.
 *   duty       what they do all day when it is not office work (see NeighbourAI.js)
 */

/** Share of the desks with somebody at them, and how often the boss of a company is in. */
const FILLED_DESKS = 0.36;
const BOSS_IS_IN = 0.8;
/** People who are on their way somewhere when the day starts. */
const ALREADY_WALKING = 9;
const LOOK_COUNT = 24;

const NAMES = {
  gents: ['Rohan', 'Imran', 'Karthik', 'Vikram', 'Farhan', 'Gopal', 'Siddharth', 'Manoj', 'Joseph', 'Tenzin', 'Arjun', 'Bilal', 'Chirag', 'Deepak', 'Eshan', 'Faisal', 'Girish', 'Hemant', 'Ishaan', 'Jatin', 'Kunal', 'Lokesh', 'Mohit', 'Naveen', 'Omkar', 'Pranav', 'Qasim', 'Rajat', 'Sameer', 'Tarun', 'Uday', 'Varun', 'Wasim', 'Yash', 'Zubin', 'Anil', 'Balu', 'Clive', 'Dinesh', 'Edwin'],
  ladies: ['Ananya', 'Bhavna', 'Chitra', 'Divya', 'Esha', 'Fatima', 'Gauri', 'Hema', 'Ishita', 'Jaya', 'Komal', 'Lata', 'Mira', 'Naina', 'Ojasvi', 'Priya', 'Radhika', 'Sana', 'Tanvi', 'Uma', 'Vidya', 'Yamini', 'Zara', 'Aditi', 'Bela', 'Charu', 'Deepa', 'Elina', 'Falguni', 'Geeta', 'Heena', 'Indu', 'Juhi', 'Kirti', 'Leela', 'Madhu', 'Neeta', 'Pooja', 'Rekha', 'Smita'],
};

// ---------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------

const SKINS = ['#e0b08a', '#d6a57d', '#cf976a', '#c48a60', '#b97c50', '#a86f45', '#8f5a37', '#7d4d30'];
const HAIR_COLOURS = ['#16110f', '#1d1714', '#2b1b16', '#33241c', '#4a2c1a', '#5b5450'];
const CLOTHES = ['#f2b705', '#1fa38a', '#3d7de0', '#c2325b', '#7a3ff2', '#f07a63', '#4e8f3a', '#dfe7ef', '#ff8a5c', '#22457a', '#8c2f39', '#5d7185', '#e8d9b5', '#2d3142', '#d96c98', '#6fc3df'];
const TROUSERS = ['#34507a', '#2c2f3a', '#4a4d57', '#6b5642', '#26334d', '#e8e2d6', '#546a86'];
const SHOES = ['#f4f4f4', '#1f1f24', '#3a2418', '#8a4b2a', '#e5533d'];

/** Bodies with an even number are men, the others women. */
function createLook(index) {
  const random = createRandom(index * 977 + 41);
  const washroom = index % 2 ? 'ladies' : 'gents';
  const isLady = washroom === 'ladies';
  const pair = Math.floor(index / 2);
  return {
    id: `look${index}`,
    washroom,
    look: {
      skin: SKINS[(pair * 3 + (isLady ? 1 : 0)) % SKINS.length],
      hair: isLady ? ['long', 'bob', 'pony', 'bun'][pair % 4] : ['short', 'side', 'curly', 'messy', 'spiky', 'balding'][pair % 6],
      hairColour: random.pick(HAIR_COLOURS),
      top: isLady ? ['kurta', 'shirt', 'sweater', 'blazer', 'tshirt', 'hoodie'][(pair * 5) % 6] : ['shirt', 'tshirt', 'hoodie', 'vest', 'sweater', 'suit'][(pair * 5 + 1) % 6],
      topColour: CLOTHES[(index * 7) % CLOTHES.length],
      accent: random.pick(['#ffffff', '#fdf6e3', '#ffe08a']),
      tie: random.pick(['#8c2f39', '#39495c', '#ff7a1a']),
      bottom: isLady ? random.pick(['trousers', 'jeans', 'skirt']) : random.pick(['trousers', 'jeans']),
      bottomColour: random.pick(TROUSERS),
      shoes: random.pick(SHOES),
      ...(random.chance(0.3) ? { glasses: random.pick(['#20242c', '#b8463a', '#2b2b33']) } : {}),
      ...(!isLady && random.chance(0.6) ? { beard: random.pick(['stubble', 'beard', 'moustache']) } : {}),
      ...(isLady && random.chance(0.6) ? { earrings: '#ffd54a' } : {}),
      height: random.range(isLady ? 0.9 : 0.96, isLady ? 1 : 1.07),
      build: random.range(0.88, 1.24),
    },
  };
}

export const NEIGHBOUR_LOOKS = Array.from({ length: LOOK_COUNT }, (_, index) => createLook(index));

const UNIFORM = { top: 'uniform', bottom: 'trousers', shoes: '#1f1f24' };
const STAFF_LOOKS = {
  reception: { washroom: 'ladies', look: { skin: '#d6a57d', hair: 'bun', hairColour: '#1d1714', top: 'blazer', topColour: '#1f9e93', accent: '#ffffff', bottom: 'skirt', bottomColour: '#23262f', shoes: '#1f1f24', earrings: '#ffd54a', height: 0.97, build: 0.95 } },
  guard: { washroom: 'gents', look: { ...UNIFORM, skin: '#8f5a37', hair: 'short', hairColour: '#33241c', topColour: '#2f4a6b', accent: '#d9a441', bottomColour: '#23304a', beard: 'moustache', cap: '#23304a', height: 1.06, build: 1.15 } },
  cleaner: { washroom: 'ladies', look: { ...UNIFORM, skin: '#b97c50', hair: 'bun', hairColour: '#33241c', topColour: '#f0a33a', accent: '#8a5a30', bottomColour: '#4d5b6b', shoes: '#8a4b2a', height: 0.93, build: 1.0 } },
  courier: { washroom: 'gents', look: { ...UNIFORM, skin: '#a86f45', hair: 'curly', hairColour: '#16110f', topColour: '#e5533d', accent: '#ffffff', bottomColour: '#2c2f3a', shoes: '#f4f4f4', cap: '#e5533d', height: 1.0, build: 0.92 } },
};

// ---------------------------------------------------------------------------
// Everybody
// ---------------------------------------------------------------------------

/** People who work for the building or are having a meeting somewhere. */
const AROUND_THE_FLOOR = [
  { id: 'reception', name: 'Sunita', role: 'Reception', seat: 'reception', duty: 'reception', body: 'reception' },
  { id: 'guard', name: 'Balwant', role: 'Security', seat: null, duty: 'guard', body: 'guard' },
  { id: 'cleaner', name: 'Lakshmi', role: 'Housekeeping', seat: null, duty: 'cleaner', body: 'cleaner' },
  { id: 'courier', name: 'Speedy', role: 'Courier', seat: null, duty: 'courier', body: 'courier' },
  ...['confW', 'confS1', 'confS2', 'confS4', 'confN1', 'confN2', 'confN3'].map((seat, i) => ({ id: `conference${i + 1}`, unit: 326, seat, duty: 'meeting' })),
  ...['huddle1', 'huddle2', 'huddle4'].map((seat, i) => ({ id: `huddle${i + 1}`, unit: 311, seat, duty: 'meeting' })),
  ...[['sofa1', 301], ['pod2', 313], ['pod3', 313], ['hallC', 325], ['booth1', 303], ['wood2', 318], ['podC', 314]].map(([seat, unit]) => ({ id: `lounge-${seat}`, unit, seat, duty: 'lounge' })),
];

function createNeighbours() {
  const random = createRandom(324);
  const names = { gents: random.shuffle(NAMES.gents), ladies: random.shuffle(NAMES.ladies) };
  const used = { gents: 0, ladies: 0 };
  let looks = [];

  /** Every look is used once before any of them comes back, so twins sit far apart. */
  const nextLook = () => {
    if (looks.length === 0) looks = random.shuffle(NEIGHBOUR_LOOKS);
    return looks.pop();
  };
  const person = ({ id, unit = null, seat, duty = 'work', role = null, name = null, body = null }) => {
    const { id: bodyId, look, washroom } = body ? { id: body, ...STAFF_LOOKS[body] } : nextLook();
    const list = names[washroom];
    return {
      id, unit, seat, duty, washroom, look, body: bodyId,
      name: name ?? list[used[washroom]++ % list.length],
      company: findCompany(unit)?.name ?? null,
      role: role ?? findCompany(unit)?.name ?? '',
    };
  };

  const people = AROUND_THE_FLOOR.map(person);
  for (const { unit } of COMPANIES) {
    const seats = FLOORPLAN.seats.filter((seat) => seat.unit === unit);
    const desks = random.shuffle(seats.filter((seat) => seat.kind === 'desk'));
    const count = Math.max(2, Math.round(desks.length * FILLED_DESKS));
    for (const seat of desks.slice(0, count)) people.push(person({ id: `n${seat.id}`, unit, seat: seat.id }));
    if (seats.some((seat) => seat.kind === 'manager') && random.chance(BOSS_IS_IN)) {
      people.push(person({ id: `n${unit}-boss`, unit, seat: `${unit}-boss`, duty: 'manager', role: `Boss of ${findCompany(unit).name}` }));
    }
  }
  const walkers = random.shuffle(people.filter((someone) => someone.duty === 'work')).slice(0, ALREADY_WALKING);
  for (const walker of walkers) walker.startsOutside = true;
  return people;
}

export const NEIGHBOURS = createNeighbours();
const byId = new Map(NEIGHBOURS.map((person) => [person.id, person]));
export const findNeighbour = (id) => byId.get(id) ?? null;

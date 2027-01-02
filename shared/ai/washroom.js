import { FLOORPLAN } from '../floorplan.js';

const { seats, spots } = FLOORPLAN;

/** Metres from where somebody stands inside a cubicle to a good place for knocking on its door. */
const TO_THE_DOOR = 1.15;

/** How people pass the time in there: [animation, weight]. */
const PASTIMES = [['toiletPhone', 5], ['toiletThink', 3], ['toilet', 2]];

/**
 * A visit to the washroom: find a free place, use it, flush, wash and dry the hands.
 *
 *   yield* visitWashroom(this);
 *
 * Which door is locked, which tap runs and when it flushes follows from where people are and
 * from their animation (see client/src/world/Washrooms.js).
 */
export function* visitWashroom(person) {
  const before = person.state;
  person.state = 'washroom';
  try {
    yield* person.walkTo(spots[`${person.profile.washroom}Queue`], { near: 0.9 });
    const place = yield* findPlace(person);
    if (!place || !(yield* person.sitAt(place, place.kind === 'toilet' ? 'pantsDown' : place.kind))) return;
    yield* place.kind === 'toilet' ? useToilet(person) : useUrinal(person);
    yield* washHands(person);
  } finally {
    person.state = before;
  }
}

/** All places of one kind in the washroom this person uses. */
const placesFor = (person, kind) => seats.filter((seat) => seat.kind === kind && seat.washroom === person.profile.washroom);
const isTaken = (person, place) => person.sim.seatOccupants.has(place.id);

// ---------------------------------------------------------------------------
// Finding a place
// ---------------------------------------------------------------------------

function* findPlace(person) {
  const { random } = person.sim;
  for (let attempt = 0; attempt < 5; attempt++) {
    const kind = person.profile.washroom === 'gents' && random.chance(0.6) ? 'urinal' : 'toilet';
    const places = placesFor(person, kind);
    const taken = places.filter((place) => isTaken(person, place));
    if (kind === 'toilet' && taken.length > 0 && random.chance(0.45)) yield* tryLockedDoor(person, random.pick(taken));

    const free = random.shuffle(places.filter((place) => !isTaken(person, place)));
    if (free.length > 0) return farthestFrom(taken, free);
    yield* person.walkTo(spots[`${person.profile.washroom}Queue`], { near: 0.5 });
    person.mutter('washroomWait', 0.7);
    yield* person.wait(random.range(3, 5), 'holdIt');
  }
  return null;
}

/** The unwritten law: never right beside somebody else. */
function farthestFrom(taken, places) {
  const room = (place) => Math.min(Infinity, ...taken.map((other) => Math.hypot(other.x - place.x, other.z - place.z)));
  return places.reduce((best, place) => (room(place) > room(best) ? place : best));
}

/** Everybody has done this once. */
function* tryLockedDoor(person, place) {
  const { sim } = person;
  const door = { x: place.approach.x + Math.sin(place.heading) * TO_THE_DOOR, z: place.approach.z + Math.cos(place.heading) * TO_THE_DOOR };
  yield* person.walkTo(door, { near: 0.3 });
  yield* person.face(place);
  sim.playSound('knock', door);
  yield* person.wait(1, 'knock');
  const inside = sim.personById(sim.seatOccupants.get(place.id));
  if (!inside) return;
  yield* person.wait(sim.makeSay(inside, 'washroomBusy'), 'scared');
  yield* person.wait(person.say('washroomSorry'), 'shrug');
}

// ---------------------------------------------------------------------------
// Using it
// ---------------------------------------------------------------------------

function* useToilet(person) {
  const { sim, seat } = person;
  sim.playSound('zip', person);
  yield* person.wait(1.3, 'pantsDown');
  const end = sim.time + sim.random.range(9, 18);
  while (sim.time < end) {
    yield* person.wait(sim.random.range(2.5, 5), sim.random.weighted(PASTIMES));
    person.mutter(person.kind === 'boss' ? 'bossWashroom' : 'washroomSeat', 0.3);
  }
  yield* person.wait(1.4, 'toiletPaper');
  sim.playSound('zip', person);
  yield* person.wait(1.3, 'pantsUp');
  // Turn around and press the button. Only then does the door open.
  person.anim = 'flushToilet';
  yield* person.slide(seat.approach, seat.heading + Math.PI, 0.6);
  yield* person.wait(1.2, 'flushToilet');
  person.leaveSeat();
  person.anim = 'idle';
}

function* useUrinal(person) {
  const { sim } = person;
  if (sim.random.chance(0.4)) sim.playSound('whistle', person);
  yield* person.wait(sim.random.range(5, 8), 'urinal');
  yield* person.wait(0.8, 'shakeOff');
  yield* person.wait(0.9, 'flush');
  yield* person.standUp();
}

function* washHands(person) {
  const { random } = person.sim;
  const nextFree = (kind) => random.shuffle(placesFor(person, kind)).find((place) => !isTaken(person, place));

  const basin = nextFree('basin');
  if (!basin || !(yield* person.sitAt(basin, 'soap'))) return;
  yield* person.wait(1.2, 'soap');
  yield* person.wait(random.range(3, 4.5), 'wash');
  if (random.chance(0.45)) {
    person.mutter('washroomMirror', 0.6);
    yield* person.wait(2.8, 'groom');
  }

  const dryer = nextFree('dryer');
  const isWarm = dryer && (yield* person.sitAt(dryer, 'dryHands'));
  yield* person.wait(isWarm ? random.range(2.4, 3.4) : 1.3, isWarm ? 'dryHands' : 'wipeHands');
  yield* person.standUp();
}

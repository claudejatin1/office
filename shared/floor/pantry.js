import { SERVICE_WALL } from './commonAreas.js';

/**
 * The pantry with the two washrooms beside it. Their places come from the plan; what stands
 * inside was not in the photos, so it is designed to fit.
 */

/** The corner of the pantry beside its way in. Everything in it is measured from here. */
const PANTRY = { x: SERVICE_WALL, y: -7.97, depth: 3.6, width: 2.57 };
/** Width of the gap beside the counter. There is no door. */
const WAY_IN = 0.9;
/** Whoever stands this close in front of the counter is in the pantry, too. */
const AT_THE_COUNTER = 0.95;
/** Window front of the building. */
const OUTSIDE = 15.25;

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawPantryAndWashrooms(drawing) {
  drawing.moved(PANTRY.x, PANTRY.y, () => drawPantry(drawing));
  drawWashrooms(drawing);
}

/** x leads into the pantry, y runs along the counter. From the lobby, the way in is on the right. */
function drawPantry({ wall, place, object, spot, zone }) {
  const { width, depth } = PANTRY;
  // It carries on where the green wall of the lobby ends, without overlapping it.
  wall('solid', 'pantry', [0.115, 0], [depth, 0], [depth, width]);

  // The open counter towards the lobby
  place('servingCounter', 0.05, (WAY_IN + width) / 2, { w: 0.52, d: width - WAY_IN, h: 1.06, face: 'W' });
  object('teaTray', 'teaTray', 0.17, 1.25, 1.2, { face: 'W' });

  // Back wall
  place('pantryCounter', depth - 0.3, (0.7 + width) / 2, { w: 0.6, d: width - 0.7, h: 0.92, face: 'W' });
  place('fridge', depth - 0.33, 0.36, { w: 0.66, d: 0.6, h: 1.85, face: 'W' });
  object('coffeeMachine', 'coffeeMachine', depth - 0.24, 2.3, 1.2, { face: 'W' });
  object('teaStation', 'teaStation', depth - 0.24, 1.72, 1.1, { face: 'W' });
  object('fridge', 'fridge', depth - 0.69, 0.36, 1.2);

  // Left and right of the aisle
  place('waterDispenser', 0.66, width - 0.19, { w: 0.34, d: 0.34, h: 1.35, face: 'S' });
  place('cupCounter', 1.7, width - 0.25, { w: 1.5, d: 0.5, h: 0.92, face: 'S' });
  object('microwave', 'microwave', 1.27, width - 0.22, 1.15, { face: 'S' });
  object('cupShelf', 'cupShelf', 1.75, width - 0.22, 1.15, { face: 'S' });
  object('jars', 'jars', 2.2, width - 0.25, 1.05, { face: 'S' });
  place('snackShelf', 1.75, 0.18, { w: 1.4, d: 0.36, h: 1.75, face: 'N' });
  object('snackShelf', 'snackShelf', 1.75, 0.38, 1.2, { face: 'N' });

  spot('teaCounter', 2.73, 1.72, 'E');
  spot('coffeeCounter', 2.73, 2.02, 'E');
  spot('sink', 2.73, 1.06, 'E');
  spot('trayCounter', 0.62, 1.25, 'W');
  spot('fridge', 2.62, 0.64, 'E');
  spot('snackShelf', 1.75, 0.68, 'S');
  // Two places at the counter, one behind it
  spot('pantryChatA', -0.5, 1.3);
  spot('pantryChatB', -0.5, 2.05);
  spot('pantryChatC', 1.35, 1.3);
  zone('pantry', 'Pantry', {
    lights: 'pantry', floor: 'terrazzo', outline: [[0, 0], [depth, 0], [depth, width], [0, width]],
  }, [-AT_THE_COUNTER, 0, depth, width]);
}

function drawWashrooms(drawing) {
  const { wall, door, place, object, spot, zone } = drawing;
  /** Side walls of the passage, and the wall behind the toilets of both rooms. */
  const [left, right, back, end] = [-2.4, -1.1, -1.75, 12.4];

  // Front, with the opening of the passage
  wall('solid', 'white', [SERVICE_WALL, -5.4], [SERVICE_WALL, left]);
  wall('solid', 'white', [SERVICE_WALL, right], [SERVICE_WALL, 1.9]);
  wall('solid', 'tiles', [SERVICE_WALL, -5.4], [OUTSIDE, -5.4], [OUTSIDE, 1.9], [SERVICE_WALL, 1.9]);

  // Passage
  door('ladiesDoor', 'wood', [10.35, left], [11.25, left], { sign: 'LADIES' });
  door('gentsDoor', 'wood', [10.35, right], [11.25, right], { swing: -1, sign: 'GENTS' });
  for (const y of [left, right]) {
    wall('solid', 'white', [SERVICE_WALL, y], [10.35, y]);
    wall('solid', 'white', [11.25, y], [end, y]);
  }
  wall('solid', 'white', [end, left], [end, right]);
  wall('solid', 'tiles', [end, back], [OUTSIDE, back]);
  for (const y of [-2.08, -1.42]) place('plant', 12.1, y, { w: 0.34, d: 0.34, h: 1.1 });
  zone('washroomPassage', 'Washroom passage', { lights: 'pantry', floor: 'marble' }, [SERVICE_WALL, left, end, right]);
  spot('washroomPassage', 10.2, -1.75);

  // Ladies
  stalls(place, [12.95, 13.9, 14.77], -3.2, back);
  place('sinks', 11.4, -5.12, { w: 2.3, d: 0.46, h: 0.86, face: 'N', washroom: 'ladies' });
  place('handDryer', 11.85, left - 0.1, { w: 0.3, d: 0.2, h: 1.3, face: 'S', solid: false });
  object('ladiesDryer', 'handDryer', 11.85, left - 0.14, 1.3, { washroom: 'ladies' });
  spot('ladiesSinkA', 10.9, -4.55);
  spot('ladiesSinkB', 11.9, -4.55);
  spot('ladiesStallA', 12.95, -3.55);
  spot('ladiesStallB', 13.9, -3.55);
  zone('ladies', "Ladies' washroom", { lights: 'washroom', floor: 'ladiesTile', ceilingColour: '#fff5f8' }, [SERVICE_WALL, -5.4, end, left], [end, -5.4, OUTSIDE, back]);

  // Gents
  stalls(place, [12.95, 13.9, 14.77], -0.3, back);
  place('sinks', 11.1, 1.62, { w: 1.7, d: 0.46, h: 0.86, face: 'S', washroom: 'gents' });
  for (const x of [12.95, 13.65, 14.35]) place('urinal', x, 1.73, { w: 0.36, d: 0.3, h: 1.1, face: 'S' });
  place('handDryer', 11.85, right + 0.1, { w: 0.3, d: 0.2, h: 1.3, face: 'N', solid: false });
  object('gentsDryer', 'handDryer', 11.85, right + 0.14, 1.3, { washroom: 'gents' });
  spot('gentsSinkA', 10.8, 1.05);
  spot('gentsSinkB', 11.45, 1.05);
  spot('gentsStallA', 12.95, 0.05);
  spot('gentsStallB', 13.9, 0.05);
  zone('gents', "Gents' washroom", { lights: 'washroom', floor: 'gentsTile', ceilingColour: '#f3f9ff' }, [SERVICE_WALL, right, end, 1.9], [end, back, OUTSIDE, 1.9]);
}

/** Toilets side by side against the wall at `back`, with partitions up to `front`. */
function stalls(place, xs, front, back) {
  const face = back < front ? 'N' : 'S';
  for (const x of xs) place('toilet', x, back + (face === 'N' ? 0.42 : -0.42), { w: 0.38, d: 0.6, h: 0.5, face });
  const gap = xs[1] - xs[0];
  for (const x of xs) place('stallWall', x - gap / 2, (front + back) / 2, { w: 0.05, d: Math.abs(front - back), h: 2.1 });
}

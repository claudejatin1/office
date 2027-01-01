import { SERVICE_WALL } from './commonAreas.js';

/**
 * The pantry with the two washrooms beside it. Their places come from the plan; what stands
 * inside was not in the photos, so it is designed to fit.
 */

/** Corner of the pantry. Everything in it is measured from here. */
const PANTRY = { x: SERVICE_WALL, y: -9.2, width: 4.5, depth: 3.8 };
/** Window front of the building. */
const OUTSIDE = 15.25;

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawPantryAndWashrooms(drawing) {
  drawing.moved(PANTRY.x, PANTRY.y, () => drawPantry(drawing));
  drawWashrooms(drawing);
}

function drawPantry({ wall, door, place, object, spot, zone }) {
  const { width, depth } = PANTRY;
  wall('solid', 'pantry', [0, 1.9], [0, 0], [width, 0], [width, depth]);
  door('pantryDoor', 'wood', [0, 1.9], [0, 2.8], { swing: -1, sign: 'PANTRY' });
  wall('solid', 'pantry', [0, 2.8], [0, depth]);

  place('pantryCounter', 2.65, 0.32, { w: 3.68, d: 0.6, h: 0.92, face: 'N' });
  place('fridge', 4.16, 1.45, { w: 0.6, d: 0.66, h: 1.85, face: 'W' });
  place('cupCounter', 4.22, 2.4, { w: 0.5, d: 1.0, h: 0.92, face: 'W' });
  place('snackShelf', 1.1, 3.58, { w: 1.5, d: 0.36, h: 1.75, face: 'S' });
  place('prepTable', 2.15, 2.05, { w: 1.1, d: 0.6, h: 0.9 });
  place('waterDispenser', 2.4, 3.57, { w: 0.34, d: 0.34, h: 1.35, face: 'S' });
  place('dustbin', 0.35, 1.3, { w: 0.3, d: 0.3, h: 0.6 });

  object('coffeeMachine', 'coffeeMachine', 1.95, 0.38, 1.2);
  object('teaStation', 'teaStation', 2.85, 0.38, 1.1);
  object('jars', 'jars', 3.35, 0.28, 1.05);
  object('teaTray', 'teaTray', 3.9, 0.45, 1.05);
  object('fridge', 'fridge', 3.9, 1.45, 1.2);
  object('cupShelf', 'cupShelf', 4.05, 2.65, 1.15);
  object('microwave', 'microwave', 4.05, 2.1, 1.15);
  object('snackShelf', 'snackShelf', 1.1, 3.4, 1.2);

  spot('teaCounter', 2.85, 0.95);
  spot('coffeeCounter', 1.95, 0.95);
  spot('trayCounter', 3.6, 0.95);
  spot('sink', 1.2, 0.95);
  spot('fridge', 3.55, 1.45);
  spot('snackShelf', 1.1, 3.0);
  spot('pantryChatA', 1.15, 2.1);
  spot('pantryChatB', 3.05, 2.25);
  spot('pantryChatC', 2.9, 1.6);
  zone('pantry', 'Pantry', { lights: 'pantry', floor: 'terrazzo' }, [0, 0, width, depth]);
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

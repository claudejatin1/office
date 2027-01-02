import { SERVICE_WALL } from './commonAreas.js';

/**
 * The pantry, an open counter towards the lobby. Its place comes from the plan; what stands inside
 * was not in the photos, so it is designed to fit.
 */

/** The corner of the pantry beside its way in. Everything in it is measured from here. */
const PANTRY = { x: SERVICE_WALL, y: -7.97, depth: 3.6, width: 2.57 };
/** Width of the gap beside the counter. There is no door. */
const WAY_IN = 0.9;
/** Whoever stands this close in front of the counter is in the pantry, too. */
const AT_THE_COUNTER = 0.95;

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawPantry(drawing) {
  drawing.moved(PANTRY.x, PANTRY.y, () => drawFromTheCorner(drawing));
}

/** x leads into the pantry, y runs along the counter. From the lobby, the way in is on the right. */
function drawFromTheCorner({ wall, place, object, spot, zone }) {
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

import { WORLD_SCALE } from '../constants.js';
import { SERVICE_WALL } from './commonAreas.js';

/**
 * The two washrooms with the passage between them. Their places come from the plan; the rooms
 * themselves were not in the photos, so they are designed to fit.
 *
 * Every toilet, urinal, basin and dryer is also a seat: a place that one person uses at a time.
 * That is how everybody's screen knows which door is locked and which tap is running.
 */

/** Window front of the building. */
const OUTSIDE = 15.25;
/** Side walls of the passage, its end, and the wall behind the toilets of both rooms. */
const LADIES_SIDE = -2.4;
const GENTS_SIDE = -1.1;
const PASSAGE_END = 12.4;
const BEHIND_TOILETS = -1.75;

/** `first` is the x of the first partition. All in plan metres. */
const CUBICLE = { first: 12.475, width: 0.925, depth: 1.45, count: 3, door: 0.64 };

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawWashrooms(drawing) {
  drawPassage(drawing);
  drawLadies(drawing);
  drawGents(drawing);
}

function drawPassage({ wall, door, place, spot, zone }) {
  // Front, with the opening of the passage
  wall('solid', 'white', [SERVICE_WALL, -5.4], [SERVICE_WALL, LADIES_SIDE]);
  wall('solid', 'white', [SERVICE_WALL, GENTS_SIDE], [SERVICE_WALL, 1.9]);
  wall('solid', 'tiles', [SERVICE_WALL, -5.4], [OUTSIDE, -5.4], [OUTSIDE, 1.9], [SERVICE_WALL, 1.9]);

  door('ladiesDoor', 'wood', [10.35, LADIES_SIDE], [11.25, LADIES_SIDE], { sign: 'LADIES' });
  door('gentsDoor', 'wood', [10.35, GENTS_SIDE], [11.25, GENTS_SIDE], { swing: -1, sign: 'GENTS' });
  for (const y of [LADIES_SIDE, GENTS_SIDE]) {
    wall('solid', 'white', [SERVICE_WALL, y], [10.35, y]);
    wall('solid', 'white', [11.25, y], [PASSAGE_END, y]);
  }
  wall('solid', 'white', [PASSAGE_END, LADIES_SIDE], [PASSAGE_END, GENTS_SIDE]);
  wall('solid', 'tiles', [PASSAGE_END, BEHIND_TOILETS], [OUTSIDE, BEHIND_TOILETS]);
  for (const y of [-2.08, -1.42]) place('plant', 12.1, y, { w: 0.34, d: 0.34, h: 1.1 });
  zone('washroomPassage', 'Washroom passage', { lights: 'pantry', floor: 'marble' }, [SERVICE_WALL, LADIES_SIDE, PASSAGE_END, GENTS_SIDE]);
  spot('washroomPassage', 10.2, -1.75);
}

function drawLadies(drawing) {
  const { spot, zone } = drawing;
  drawCubicles(drawing, 'ladies', -1);
  drawBasins(drawing, 'ladies', { x: 11.4, y: -5.12, width: 2.3, count: 3, face: 'N' });
  drawDryer(drawing, 'ladies', { x: 11.85, y: LADIES_SIDE - 0.1, face: 'S' });
  spot('ladiesQueue', 12.35, -4.05);
  zone('ladies', "Ladies' washroom", { lights: 'washroom', floor: 'ladiesTile', ceilingColour: '#fff5f8' },
    [SERVICE_WALL, -5.4, PASSAGE_END, LADIES_SIDE], [PASSAGE_END, -5.4, OUTSIDE, BEHIND_TOILETS]);
}

function drawGents(drawing) {
  const { place, seat, spot, zone } = drawing;
  drawCubicles(drawing, 'gents', 1);
  drawBasins(drawing, 'gents', { x: 11.1, y: 1.62, width: 1.7, count: 2, face: 'S' });
  drawDryer(drawing, 'gents', { x: 11.85, y: GENTS_SIDE + 0.1, face: 'N' });
  [12.95, 13.65, 14.35].forEach((x, i) => {
    place('urinal', x, 1.73, { w: 0.36, d: 0.3, h: 1.1, face: 'S' });
    seat(`gentsUrinal${i + 1}`, 'urinal', x, 1.36, 'N', { approach: [x, 0.98], chair: null, isStanding: true, washroom: 'gents' });
  });
  spot('gentsQueue', 12.2, 0.3);
  zone('gents', "Gents' washroom", { lights: 'washroom', floor: 'gentsTile', ceilingColour: '#f3f9ff' },
    [SERVICE_WALL, GENTS_SIDE, PASSAGE_END, 1.9], [PASSAGE_END, BEHIND_TOILETS, OUTSIDE, 1.9]);
}

/** Cubicles side by side. `out` is the direction along y from the toilets to the doors. */
function drawCubicles({ place, seat }, washroom, out) {
  const face = out > 0 ? 'N' : 'S';
  const from = (distance) => BEHIND_TOILETS + out * distance;
  for (let i = 0; i < CUBICLE.count; i++) {
    const x = CUBICLE.first + CUBICLE.width * (i + 0.5);
    const id = `${washroom}Toilet${i + 1}`;
    place('toilet', x, from(0.42), { w: 0.38, d: 0.6, h: 0.5, face });
    place('cubicleWall', x - CUBICLE.width / 2, from(CUBICLE.depth / 2), { w: 0.05, d: CUBICLE.depth, h: 2.0 });
    // The door moves, so it is drawn by client/src/world/Washrooms.js.
    place('cubicleFront', x, from(CUBICLE.depth), { w: CUBICLE.width, d: 0.05, h: 2.0, face, solid: false, door: CUBICLE.door * WORLD_SCALE, seatId: id, washroom });
    seat(id, 'toilet', x, from(0.47), face, { approach: [x, from(0.98)], chair: null, washroom });
  }
}

/** A counter with basins under a long mirror. */
function drawBasins({ place, seat }, washroom, { x, y, width, count, face }) {
  const depth = 0.46;
  const out = face === 'N' ? 1 : -1;
  place('basins', x, y, { w: width, d: depth, h: 0.86, face, washroom, count });
  for (let i = 0; i < count; i++) {
    const middle = x - width / 2 + (width / count) * (i + 0.5);
    seat(`${washroom}Basin${i + 1}`, 'basin', middle, y + out * (depth / 2 + 0.2), face === 'N' ? 'S' : 'N', {
      approach: [middle, y + out * (depth / 2 + 0.55)], chair: null, isStanding: true, washroom,
    });
  }
}

function drawDryer({ place, object, seat }, washroom, { x, y, face }) {
  const out = face === 'N' ? 1 : -1;
  place('handDryer', x, y, { w: 0.3, d: 0.2, h: 1.3, face, solid: false });
  object(`${washroom}Dryer`, 'handDryer', x, y + out * 0.04, 1.3, { washroom });
  seat(`${washroom}Warm`, 'dryer', x, y + out * 0.4, face === 'N' ? 'S' : 'N', { approach: [x, y + out * 0.75], chair: null, isStanding: true, washroom });
}

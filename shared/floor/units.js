import { ATRIUM, arcPoints, onArc } from './atrium.js';
import { CORRIDOR, SERVICE_WALL } from './commonAreas.js';
import { findCompany } from './companies.js';
import { STEP } from './drawing.js';

/**
 * The offices of the other companies, drawn desk by desk from the plan of the floor.
 *
 * In every unit:
 *   desks(x, y, along, count, face)   a row of desks side by side, starting at the middle of the first.
 *                                     `along` is the direction of the row, `face` where the people look.
 *   cabin({ … })                      the glass room of their boss
 */

const DESK = { width: 1.05, depth: 0.6, seatGap: 0.55 };
/** Window front of the building on the straight side, and at the far end. */
const OUTSIDE = { right: 15.25, end: 51.96 };
/** Walls between the units on both sides of the corridor. */
const BETWEEN = { upper: 6.91, far: 6.33 };

/** The curved window front, from the atrium to the far end. */
const FACADE = [
  ...arcPoints(ATRIUM.outer, ATRIUM.end, 90, 3), [-9.0, 4.2], [-9.25, 4.86],
  [-9.3, 7.94], [-9.4, 10.98], [-9.55, 14.28], [-9.67, 17.61], [-9.67, 20.98], [-9.6, 24.2], [-9.49, 26.46],
  [-9.24, 29.3], [-9.06, 31.63], [-8.8, 34.73], [-7.91, 37.58], [-6.92, 39.97], [-5.76, 41.81], [-4.64, 43.23],
  [-3.59, 44.35], [-2.35, 45.5], [-1.2, 46.6], [0.04, 47.76], [1.2, 48.8], [2.25, 49.86], [3.34, 50.95], [4.15, OUTSIDE.end],
];

/** Part of the window front between two values of y, as an outline. */
function facadeBetween(from, to) {
  const at = (y) => {
    const next = Math.max(1, FACADE.findIndex(([, py]) => py >= y));
    const [[x1, y1], [x2, y2]] = [FACADE[next - 1], FACADE[next]];
    return [x1 + ((x2 - x1) * (y - y1)) / (y2 - y1 || 1), y];
  };
  return [at(from), ...FACADE.filter(([, y]) => y > from + 0.01 && y < to - 0.01), at(to)];
}

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawUnits(drawing) {
  drawOutside(drawing);
  const unit = unitDrawer(drawing);
  drawWindowSide(unit);
  drawFarEnd(unit, drawing);
  drawMiddleBlock(unit);
  drawStraightSide(unit, drawing);
  drawWestBlock(unit, drawing);
}

function drawOutside({ wall }) {
  wall('window', 'window', ...FACADE, [OUTSIDE.right, OUTSIDE.end]);
  wall('window', 'window', [OUTSIDE.right, 1.9], [OUTSIDE.right, 11.85]);
  wall('window', 'window', [OUTSIDE.right, 23.1], [OUTSIDE.right, 42.5]);
  wall('solid', 'white', [OUTSIDE.right, 42.5], [OUTSIDE.right, 44.9]);
  wall('window', 'window', [OUTSIDE.right, 44.9], [OUTSIDE.right, OUTSIDE.end]);
}

// ---------------------------------------------------------------------------
// Units 301 to 311: between the corridor and the curved window front
// ---------------------------------------------------------------------------

function drawWindowSide(unit) {
  const top = CORRIDOR.left;
  const between = [4.86, 7.94, 10.98, 14.28, 17.61, 20.98, 26.46, 31.63, 34.73, 37.58, 43.23];

  /** A unit from wall to wall, with its front on the corridor. `y1`/`y2` are its side walls. */
  const office = (number, y1, y2, [hinge, edge], draw, { wallEnds = top, ...extra } = {}) => unit(number, {
    rects: [[-9.9, y1, top, y2]],
    outline: [[top, y1], ...facadeBetween(y1, y2), [top, y2]],
    walls: [['solid', 'paint', facadeBetween(y2, y2 + 0.02)[0], [wallEnds, y2]]],
    fronts: [{ from: [top, y1], to: [top, y2], door: [[top, hinge], [top, edge]] }],
    ...extra,
  }, draw);

  unit(301, {
    rects: [[-9.9, -0.9, top, 4.86]],
    outline: [...arcPoints(ATRIUM.outer, 36.6, ATRIUM.end, 5), ...facadeBetween(3.5, 4.86).slice(1), [top, 4.86], [top, CORRIDOR.start]],
    walls: [['solid', 'paint', [-9.25, 4.86], [top, 4.86]], ['solid', 'wood', onArc(ATRIUM.outer, 36.6), [top, CORRIDOR.start]], ['frosted', 'greenDots', ...arcPoints(ATRIUM.outer, 36.6, ATRIUM.end, 5)]],
    fronts: [{ from: [top, CORRIDOR.start], to: [top, 4.86], door: [[top, 4.78], [top, 3.88]] }],
    mascot: [-3.25, 2.9],
  }, ({ desks, column }) => {
    desks(-4.1, 4.49, 'x', 3, 'N');
    desks(-0.38, 1.75, 'y', 2, 'E');
    column(-1.75, 2.45);
  });

  office(302, ...between.slice(0, 2), [7.8, 6.9], ({ desks, cabin }) => {
    cabin({ glass: [[[-6.67, 4.86], [-6.67, 6.95]]], door: [[-6.67, 7.85], [-6.67, 6.95]], manager: [-8.15, 5.41, 'N'], desk: [-8.15, 6.16], guests: [[-8.5, 6.86, 'S'], [-7.8, 6.86, 'S']] });
    desks(-5.75, 5.23, 'x', 5, 'S');
    desks(-4.7, 7.57, 'x', 4, 'N');
  }, { mascot: [-0.6, 5.25] });

  office(303, ...between.slice(1, 3), [8.06, 8.92], ({ desks, cabin, column }) => {
    cabin({ glass: [[[-6.34, 8.95], [-6.34, 10.98]]], door: [[-6.34, 8.05], [-6.34, 8.95]], manager: [-8.75, 10.05, 'E'], desk: [-8.0, 10.05], guests: [[-7.3, 9.7, 'W'], [-7.3, 10.4, 'W']] });
    desks(-5.75, 10.61, 'x', 4, 'N');
    desks(-4.35, 8.31, 'x', 1, 'S');
    desks(-2.4, 8.31, 'x', 1, 'S');
    column(-3.38, 8.3);
  }, {
    mascot: [-1.15, 8.35],
    wallEnds: -0.85,
    fronts: [{ from: [top, 7.94], to: [top, 9.8], door: [[top, 8.06], [top, 8.92]] }],
  });

  office(304, ...between.slice(2, 4), [14.15, 13.25], ({ desks, cabin }) => {
    cabin({ glass: [[[-6.92, 10.98], [-6.92, 13.2]]], door: [[-6.92, 14.1], [-6.92, 13.2]], manager: [-8.3, 11.53, 'N'], desk: [-8.3, 12.28], guests: [[-8.65, 12.98, 'S'], [-7.95, 12.98, 'S']] });
    desks(-5.75, 11.35, 'x', 4, 'S');
    desks(-4.75, 13.91, 'x', 4, 'N');
  }, {
    mascot: [-1.45, 11.55],
    fronts: [{ from: [top, 12.25], to: [top, 14.28], door: [[top, 14.15], [top, 13.25]] }],
  });

  office(305, ...between.slice(3, 5), [14.42, 15.32], ({ desks, cabin, column }) => {
    cabin({ glass: [[[-6.34, 14.28], [-6.34, 16.5]]], door: [[-6.34, 17.4], [-6.34, 16.5]], manager: [-8.95, 15.25, 'E'], desk: [-8.2, 15.25], guests: [[-7.5, 14.85, 'W'], [-7.5, 15.6, 'W']] });
    desks(-5.75, 14.65, 'x', 4, 'S');
    desks(-4.3, 17.24, 'x', 1, 'N');
    desks(-2.4, 17.24, 'x', 2, 'N');
    column(-3.35, 17.2);
  }, { mascot: [-1.65, 14.72] });

  office(306, ...between.slice(4, 6), [20.85, 19.95], ({ desks, cabin }) => {
    cabin({ glass: [[[-7.32, 18.7], [-7.32, 20.98]]], door: [[-7.32, 17.75], [-7.32, 18.65]], manager: [-8.55, 20.43, 'S'], desk: [-8.55, 19.68], guests: [[-8.9, 18.98, 'N'], [-8.2, 18.98, 'N']] });
    desks(-6.65, 20.61, 'x', 5, 'N');
    desks(-5.45, 17.98, 'x', 4, 'S');
  }, { mascot: [-0.95, 18.05] });

  office(307, ...between.slice(5, 7), [26.35, 25.45], ({ desks, cabin, column }) => {
    cabin({ glass: [[[-7.32, 20.98], [-7.32, 23.35]], [[-9.55, 24.3], [-7.32, 24.3]]], door: [[-7.32, 24.25], [-7.32, 23.35]], manager: [-8.5, 21.53, 'N'], desk: [-8.5, 22.28], guests: [[-8.85, 22.98, 'S'], [-8.15, 22.98, 'S']] });
    desks(-5.94, 21.62, 'y', 3, 'E');
    desks(-5.33, 21.62, 'y', 3, 'W');
    desks(-3.08, 21.62, 'y', 3, 'E');
    desks(-2.47, 21.62, 'y', 3, 'W');
    desks(-0.38, 21.9, 'y', 3, 'E');
    desks(-6.3, 26.09, 'x', 3, 'N');
    desks(-2.35, 26.09, 'x', 1, 'N');
    column(-3.3, 26.08);
    column(-8.25, 26.08);
  }, { mascot: [-7.0, 25.1] });

  office(308, ...between.slice(6, 8), [31.5, 30.6], ({ desks, cabin }) => {
    cabin({ glass: [[[-7.03, 26.46], [-7.03, 29.5]], [[-9.25, 29.5], [-8.0, 29.5]]], door: [[-7.1, 29.5], [-8.0, 29.5]], manager: [-8.3, 27.0, 'N'], desk: [-8.3, 27.76], guests: [[-8.65, 28.46, 'S'], [-7.95, 28.46, 'S']] });
    desks(-6.4, 26.83, 'x', 5, 'S');
    desks(-6.4, 29.05, 'x', 5, 'N');
    desks(-7.45, 31.26, 'x', 6, 'N');
    desks(-0.38, 27.1, 'y', 3, 'E');
  }, { mascot: [-8.35, 30.4] });

  office(309, ...between.slice(7, 9), [34.62, 33.72], ({ desks, cabin, column }) => {
    cabin({ glass: [[[-5.94, 31.63], [-5.94, 33.72]]], door: [[-5.94, 34.62], [-5.94, 33.72]], manager: [-8.4, 32.5, 'E'], desk: [-7.65, 32.5], guests: [[-6.95, 32.15, 'W'], [-6.95, 32.85, 'W']] });
    desks(-5.35, 32.0, 'x', 4, 'S');
    desks(-4.25, 34.36, 'x', 1, 'N');
    desks(-2.35, 34.36, 'x', 1, 'N');
    column(-3.3, 34.35);
  }, { mascot: [-0.95, 32.05] });

  office(310, ...between.slice(8, 10), [34.85, 35.75], ({ desks, cabin }) => {
    cabin({ glass: [[[-5.58, 35.8], [-5.58, 37.58]]], door: [[-5.58, 34.88], [-5.58, 35.78]], manager: [-6.9, 37.03, 'S'], desk: [-6.9, 36.28], guests: [[-7.25, 35.58, 'N'], [-6.55, 35.58, 'N']] });
    desks(-4.8, 37.21, 'x', 4, 'N');
    desks(-3.75, 35.1, 'x', 2, 'S');
  }, { mascot: [-1.55, 35.15] });

  unit(311, {
    rects: [[-9.9, 37.58, top, 43.23], [-3.6, 43.23, top, 47.75]],
    outline: [[top, 37.58], ...facadeBetween(37.58, 47.7), [top, 47.72]],
    walls: [['solid', 'paint', [-4.64, 43.23], [-2.8, 43.23]], ['solid', 'paint', [-1.9, 43.23], [top, 43.23]], ['solid', 'white', [top, 43.23], [top, CORRIDOR.end]], ['solid', 'paint', [top, CORRIDOR.end], [0.04, 47.76]]],
    fronts: [{ from: [top, 37.58], to: [top, 43.23], door: [[top, 42.65], [top, 41.75]] }],
    mascot: [-5.3, 41.3],
  }, ({ desks, cabin, column }) => {
    desks(-6.8, 37.95, 'x', 6, 'S');
    desks(-4.45, 40.2, 'x', 4, 'N');
    desks(-4.45, 40.81, 'x', 4, 'S');
    column(-3.35, 42.85);
    cabin({ glass: [], door: [[-1.9, 43.23], [-2.8, 43.23]], manager: [-0.7, 45.7, 'S', -1], desk: [-0.6, 45.0, 1.05], guests: [[-1.0, 44.3, 'N'], [-0.35, 44.3, 'N']] });
  });
}

// ---------------------------------------------------------------------------
// Units 312 to 314, at the far end of the corridor
// ---------------------------------------------------------------------------

function drawFarEnd(unit, { wall, place }) {
  const left = CORRIDOR.end;
  const divider = 3.34;

  unit(312, {
    rects: [[0, left, divider, 51.2]],
    outline: [[0, left], [0, 47.72], ...facadeBetween(47.76, 50.95), [divider, left]],
    walls: [['solid', 'paint', [divider, left], [divider, 50.95]]],
    fronts: [{ from: [CORRIDOR.right, left], to: [divider, left], door: [[2.35, left], [3.2, left]] }],
    mascot: [1.0, 47.75],
  }, ({ desks }) => {
    desks(0.38, 45.62, 'y', 2, 'W');
    desks(2.96, 46.95, 'y', 2, 'E');
  });

  unit(313, {
    rects: [[divider, left, BETWEEN.far, OUTSIDE.end]],
    outline: [[divider, left], [divider, 50.95], [4.15, OUTSIDE.end], [BETWEEN.far, OUTSIDE.end], [BETWEEN.far, left]],
    walls: [['solid', 'paint', [BETWEEN.far, left], [BETWEEN.far, OUTSIDE.end]]],
    fronts: [{ from: [divider, left], to: [BETWEEN.far, left], door: [[3.45, left], [4.35, left]] }],
    mascot: [4.05, 50.4],
  }, ({ desks, column }) => {
    desks(3.72, 46.95, 'y', 3, 'W');
    desks(5.95, 45.85, 'y', 5, 'E');
    column(5.85, 51.35);
  });

  const side = left - 0.1;
  const stairs = 50.5;
  unit(314, {
    rects: [[BETWEEN.far, side, OUTSIDE.right, stairs]],
    walls: [['solid', 'paint', [7.6, side], [OUTSIDE.right, side]], ['solid', 'paint', [BETWEEN.far, stairs], [OUTSIDE.right, stairs]]],
    fronts: [{ from: [BETWEEN.far, side], to: [7.6, side], door: [[7.45, side], [6.5, side]] }],
    mascot: [14.6, 50.05],
  }, ({ desks, cabin }) => {
    desks(6.71, 46.2, 'y', 4, 'W');
    desks(8.95, 45.27, 'x', 3, 'S');
    desks(9.45, 47.1, 'y', 3, 'E');
    desks(10.06, 47.1, 'y', 3, 'W');
    desks(11.1, 50.13, 'x', 3, 'N');
    cabin({ glass: [[[12.4, side], [12.4, 48.15]], [[12.4, 48.15], [14.0, 48.15]]], door: [[14.9, 48.15], [14.0, 48.15]], manager: [13.7, 45.45, 'N'], desk: [13.7, 46.2], guests: [[13.35, 46.9, 'S'], [14.05, 46.9, 'S']] });
  });
  // Fire stairs behind unit 314, with plants growing up the wall
  wall('solid', 'greenGrass', [BETWEEN.far, stairs + 0.16], [OUTSIDE.right, stairs + 0.16]);
  place('stairs', 10.8, 51.3, { w: 8.6, d: 1.1, h: 2.4, face: 'S' });
}

// ---------------------------------------------------------------------------
// Units 317 to 321, between the corridor and the straight side
// ---------------------------------------------------------------------------

function drawMiddleBlock(unit) {
  const front = CORRIDOR.right;
  const left = 28.3;
  const right = 34.65;

  // The yellow seating pod takes a bite out of the front of this one.
  unit(320, {
    rects: [[2.42, left, 5.2, right]],
    outline: [[2.42, left], [2.42, 32.1], [3.0, 32.1], [3.0, 34.5], [2.42, 34.5], [2.42, right], [5.2, right], [5.2, left]],
    walls: [['solid', 'paint', [5.2, left], [5.2, right]], ['solid', 'paint', [2.42, right], [5.2, right]], ['frosted', 'yellowDots', [2.42, left], [2.42, 32.1]], ['frosted', 'yellowDots', [2.42, 34.5], [2.42, right]]],
    fronts: [{ from: [2.42, left], to: [5.2, left], door: [[4.2, left], [5.1, left]], look: 'yellowDots' }],
    mascot: [3.55, 33.95],
  }, ({ desks }) => {
    desks(2.8, 29.1, 'y', 3, 'W');
    desks(4.82, 30.1, 'y', 4, 'E');
  });

  unit(321, {
    rects: [[5.2, left, 8.25, right]],
    walls: [['solid', 'paint', [5.2, right], [8.25, right]]],
    fronts: [{ from: [5.2, left], to: [8.25, left], door: [[5.35, left], [6.25, left]], look: 'yellowDots' }],
    mascot: [5.75, 34.15],
  }, ({ desks }) => {
    desks(5.58, 30.0, 'y', 3, 'W');
    desks(7.87, 29.0, 'y', 5, 'E');
  });

  unit(319, {
    rects: [[front, right, BETWEEN.far, 37.5]],
    walls: [['solid', 'paint', [front, 37.5], [BETWEEN.far, 37.5]], ['solid', 'wood', [front, right], [2.42, right]]],
    fronts: [{ from: [front, right], to: [front, 37.5], door: [[front, 37.35], [front, 36.45]] }],
    mascot: [2.55, 35.15],
  }, ({ desks }) => {
    desks(3.65, 35.02, 'x', 3, 'S');
    desks(3.65, 37.13, 'x', 3, 'N');
  });

  unit(318, {
    rects: [[front, 37.5, BETWEEN.far, 40.35]],
    walls: [['solid', 'paint', [front, 40.35], [BETWEEN.far, 40.35]]],
    fronts: [{ from: [front, 37.5], to: [front, 40.35], door: [[front, 40.2], [front, 39.3]] }],
    mascot: [2.5, 38.0],
  }, ({ desks }) => {
    desks(3.65, 37.87, 'x', 3, 'S');
    desks(3.65, 39.98, 'x', 3, 'N');
  });

  unit(317, {
    rects: [[front, 40.35, BETWEEN.far, 42.25]],
    walls: [['solid', 'paint', [front, 42.25], [BETWEEN.far, 42.25]]],
    fronts: [{ from: [front, 40.35], to: [front, 42.25], door: [[front, 42.15], [front, 41.25]] }],
    mascot: [2.45, 40.8],
  }, ({ desks }) => desks(3.65, 40.72, 'x', 3, 'S'));
}

// ---------------------------------------------------------------------------
// Units on the straight window side: 315, 316, 322 and 323
// ---------------------------------------------------------------------------

function drawStraightSide(unit, { wall }) {
  const { right } = OUTSIDE;
  const hall = { left: 41.6, bottom: 7.6, right: 44.9 };
  const shaft = { left: 42.5, top: 12.05 };

  unit(315, {
    rects: [[hall.bottom, hall.left, shaft.top, hall.right]],
    walls: [['solid', 'paint', [hall.bottom, hall.left], [shaft.top, hall.left]], ['solid', 'white', [shaft.top, hall.left], [shaft.top, hall.right]]],
    fronts: [{ from: [hall.bottom, hall.left], to: [hall.bottom, hall.right], door: [[hall.bottom, 44.5], [hall.bottom, 43.6]] }],
    mascot: [8.3, 42.15],
  }, ({ desks }) => {
    desks(9.3, 41.97, 'x', 3, 'S');
    desks(10.3, 44.53, 'x', 2, 'N');
  });
  wall('solid', 'white', [shaft.top, shaft.left], [right, shaft.left]);

  unit(316, {
    rects: [[BETWEEN.far, 34.65, right, hall.left], [shaft.top, hall.left, right, shaft.left]],
    walls: [
      ['solid', 'paint', [BETWEEN.far, 34.65], [BETWEEN.far, hall.left]], ['solid', 'paint', [BETWEEN.far, hall.left], [BETWEEN.far, 43.45]],
      ['solid', 'paint', [BETWEEN.far, 34.65], [right, 34.65]],
    ],
    fronts: [{ from: [BETWEEN.far, hall.left], to: [hall.bottom, hall.left], door: [[7.45, hall.left], [6.5, hall.left]] }],
    mascot: [12.6, 42.02],
  }, ({ desks, cabin, column }) => {
    desks(7.95, 35.35, 'y', 5, 'E');
    desks(8.56, 35.35, 'y', 5, 'W');
    desks(11.0, 35.35, 'y', 5, 'E');
    desks(11.61, 38.5, 'y', 2, 'W');
    desks(8.9, 41.22, 'x', 3, 'N');
    desks(14.87, 38.95, 'y', 3, 'E');
    cabin({ glass: [[[12.35, 34.65], [12.35, 37.6]], [[12.35, 37.6], [14.05, 37.6]]], door: [[14.95, 37.6], [14.05, 37.6]], manager: [13.65, 35.2, 'N'], desk: [13.65, 35.95], guests: [[13.3, 36.65, 'S'], [14.0, 36.65, 'S']] });
    column(14.85, 42.05);
  });

  const front = 8.25;
  const divider = 25.55;
  unit(322, {
    rects: [[front, divider, right, 34.65]],
    walls: [['solid', 'paint', [front, divider], [right, divider]], ['solid', 'paint', [front, 28.3], [front, 34.65]], ['solid', 'paint', [front, 34.65], [BETWEEN.far, 34.65]]],
    fronts: [{ from: [front, divider], to: [front, 28.3], door: [[front, 26.75], [front, 25.75]], look: 'yellowDots' }],
    mascot: [14.5, 30.3],
  }, ({ desks, cabin }) => {
    desks(8.63, 29.0, 'y', 3, 'W');
    desks(11.45, 26.15, 'y', 4, 'E');
    desks(9.7, 32.0, 'x', 3, 'N');
    desks(9.7, 32.61, 'x', 3, 'S');
    desks(9.4, 34.28, 'x', 4, 'N');
    desks(14.87, 31.6, 'y', 3, 'E');
    cabin({ glass: [[[12.35, divider], [12.35, 29.4]], [[12.35, 29.4], [14.05, 29.4]]], door: [[14.95, 29.4], [14.05, 29.4]], manager: [13.6, 26.1, 'N'], desk: [13.6, 26.85], guests: [[13.25, 27.55, 'S'], [13.95, 27.55, 'S']] });
  });

  unit(323, {
    rects: [[front, 23.1, right, divider]],
    walls: [['solid', 'paint', [12.0, 23.1], [right, 23.1]], ['solid', 'softGrey', [front, 23.1], [front, 20.9]]],
    fronts: [{ from: [front, 23.1], to: [front, divider], door: [[front, 25.35], [front, 24.35]] }],
    mascot: [14.3, 24.5],
  }, ({ desks }) => desks(9.55, 23.47, 'x', 4, 'S'));
}

// ---------------------------------------------------------------------------
// Units 325 to 328, around the first passage
// ---------------------------------------------------------------------------

function drawWestBlock(unit, { wall }) {
  const front = CORRIDOR.right;
  const left = 4.78;
  const ours = 11.85;
  const shaft = 21.85;

  unit(325, {
    rects: [[front, ours, 6.95, shaft]],
    outline: [[front, ours], [front, 15.9], [2.12, 15.9], [2.12, 21.65], [front, 21.65], [front, shaft], [6.85, shaft], [6.85, 20.9], [6.95, 20.9], [6.95, ours]],
    walls: [['solid', 'paint', [2.12, shaft], [6.85, shaft]]],
    fronts: [{ from: [front, ours], to: [front, 15.9], door: [[front, 12.0], [front, 12.95]] }],
    mascot: [5.2, 19.15],
  }, ({ desks, column }) => {
    desks(3.35, 12.22, 'x', 3, 'S');
    desks(2.75, 15.35, 'x', 3, 'N');
    desks(2.75, 15.96, 'x', 2, 'S');
    desks(2.75, 18.35, 'x', 2, 'N');
    desks(2.75, 18.96, 'x', 2, 'S');
    desks(2.75, 21.48, 'x', 3, 'N');
    desks(6.55, 14.6, 'y', 6, 'E');
    column(4.85, 17.25);
  });

  unit(326, {
    rects: [[front, left, BETWEEN.upper, ours]],
    walls: [['solid', 'paint', [front, ours], [6.95, ours]], ['solid', 'paint', [BETWEEN.upper, left], [BETWEEN.upper, ours]], ['frosted', 'orangeDots', [front, left], [front, 8.0]], ['solid', 'twoTone', [front, 8.0], [front, ours]]],
    fronts: [{ from: [front, left], to: [BETWEEN.upper, left], door: [[6.78, left], [5.88, left]], look: 'orangeDots' }],
    mascot: [5.45, 5.2],
  }, ({ desks, cabin, column }) => {
    desks(2.45, 5.15, 'x', 3, 'S');
    desks(2.45, 7.3, 'x', 3, 'N');
    desks(2.45, 7.91, 'x', 2, 'S');
    desks(6.53, 7.35, 'y', 4, 'E');
    column(4.9, 8.25);
    cabin({ glass: [[[front, 9.4], [3.85, 9.4]], [[4.8, 9.4], [4.8, ours]]], door: [[4.75, 9.4], [3.85, 9.4]], manager: [2.4, 10.65, 'E'], desk: [3.15, 10.65], guests: [[3.85, 10.3, 'W'], [3.85, 11.0, 'W']] });
  });

  unit(327, {
    rects: [[BETWEEN.upper, left, OUTSIDE.right, ours]],
    walls: [],
    fronts: [{ from: [BETWEEN.upper, left], to: [SERVICE_WALL, left], door: [[7.1, left], [8.05, left]], look: 'orangeDots' }],
    mascot: [9.9, 10.05],
  }, ({ desks, cabin, column }) => {
    desks(7.29, 7.1, 'y', 4, 'W');
    desks(9.5, 5.15, 'x', 5, 'S');
    desks(10.3, 7.4, 'x', 4, 'N');
    desks(10.3, 8.01, 'x', 3, 'S');
    desks(8.9, 11.48, 'x', 2, 'N');
    column(14.8, 8.3);
    cabin({ glass: [[[11.4, 10.4], [11.4, ours]], [[11.4, 9.4], [OUTSIDE.right, 9.4]]], door: [[11.4, 9.45], [11.4, 10.38]], manager: [14.7, 10.75, 'W'], desk: [13.95, 10.75], guests: [[13.25, 10.4, 'E'], [13.25, 11.1, 'E']] });
  });
  wall('solid', 'paint', [SERVICE_WALL, left], [OUTSIDE.right, left]);

  unit(328, {
    rects: [[SERVICE_WALL, 1.9, OUTSIDE.right, left]],
    walls: [],
    fronts: [{ from: [SERVICE_WALL, 1.9], to: [SERVICE_WALL, left], door: [[SERVICE_WALL, 4.65], [SERVICE_WALL, 3.75]], look: 'orangeDots' }],
    mascot: [14.6, 3.35],
  }, ({ desks }) => {
    desks(10.5, 2.28, 'x', 4, 'S');
    desks(11.5, 4.41, 'x', 3, 'N');
  });
}

// ---------------------------------------------------------------------------
// How one unit is drawn
// ---------------------------------------------------------------------------

/** Returns `unit(number, outline and walls, draw)`, which builds one office. */
function unitDrawer({ wall, door, place, seat, zone }) {
  /** A wall with a door in it. The door opens into the office. */
  const wallWithDoor = (kind, look, { from, to, door: [hinge, edge] }, id, inside, options) => {
    const isFromHinge = Math.hypot(hinge[0] - from[0], hinge[1] - from[1]) < Math.hypot(edge[0] - from[0], edge[1] - from[1]);
    const [near, far] = isFromHinge ? [hinge, edge] : [edge, hinge];
    for (const piece of [[from, near], [far, to]]) if (Math.hypot(piece[1][0] - piece[0][0], piece[1][1] - piece[0][1]) > 0.03) wall(kind, look, ...piece);
    door(id, 'blackGlass', hinge, edge, { ...options, swing: swingTowards(hinge, edge, inside) });
  };

  return (number, { rects, outline = null, walls, fronts, mascot = null }, draw) => {
    const company = findCompany(number);
    let count = 0;
    zone(`unit${number}`, `${company.name} (${number})`, {
      lights: 'unit', floor: 'carpet', floorColour: company.colours.carpet, outline, unit: number,
    }, ...rects);
    for (const [kind, look, ...points] of walls) wall(kind, look, ...points);
    const [x1, y1, x2, y2] = rects[0];
    const middle = [(Math.max(x1, -9) + x2) / 2, (y1 + y2) / 2];
    for (const front of fronts) wallWithDoor('frosted', front.look ?? 'greenDots', front, `unit${number}`, middle, { unit: number });

    draw({
      desks(x, y, along, amount, face) {
        const [dx, dy] = STEP[face];
        for (let i = 0; i < amount; i++) {
          const [px, py] = along === 'x' ? [x + i * DESK.width, y] : [x, y + i * DESK.width];
          const size = along === 'x' ? { w: DESK.width, d: DESK.depth } : { w: DESK.depth, d: DESK.width };
          place('workstation', px, py, { ...size, h: 0.75, face, unit: number });
          seat(`${number}-${++count}`, 'desk', px - dx * DESK.seatGap, py - dy * DESK.seatGap, face, { unit: number });
        }
      },
      cabin({ glass, door: [hinge, edge], manager, desk, guests }) {
        for (const points of glass) wall('glass', 'clear', ...points);
        const [mx, my, face] = manager;
        door(`unit${number}-cabin`, 'blackGlass', hinge, edge, { opaque: false, unit: number, swing: swingTowards(hinge, edge, [mx, my]) });
        const isAlongX = face === 'N' || face === 'S';
        const [deskX, deskY, length = 1.35] = desk;
        place('managerDesk', deskX, deskY, { ...(isAlongX ? { w: length, d: 0.6 } : { w: 0.6, d: length }), h: 0.76, face, unit: number });
        seat(`${number}-boss`, 'manager', mx, my, face, { chair: 'manager', unit: number, approach: besideChair(manager) });
        guests.forEach(([gx, gy, side], i) => seat(`${number}-guest${i + 1}`, 'visitor', gx, gy, side, { chair: 'guest', unit: number }));
      },
      column: (x, y) => place('column', x, y, { w: 0.72, d: 0.72, h: 3 }),
    });
    if (mascot) place('mascot', ...mascot, { w: 0.7, d: 0.7, h: 0.9, face: 'S', unit: number, model: company.mascot });
  };
}

/** The boss of a company walks round the desk and stands beside the chair. `side` picks the other one. */
function besideChair([x, y, face, side = 1]) {
  const [dx, dy] = STEP[face];
  return [x - dx * 0.12 + Math.abs(dy) * 0.62 * side, y - dy * 0.12 + Math.abs(dx) * 0.62 * side];
}

/** Which way a door has to turn so that it opens towards a point. */
function swingTowards([hx, hy], [ex, ey], [tx, ty]) {
  const side = (ex - hx) * (ty - hy) - (ey - hy) * (tx - hx);
  return side > 0 ? 1 : -1;
}

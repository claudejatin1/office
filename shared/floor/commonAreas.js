import { ATRIUM, arcPoints } from './atrium.js';

/**
 * Everything the companies on the floor share: lobby, café, meeting rooms and corridors.
 * Positions come from the plan of the floor; colours and small things from the photos.
 */

/** x of the two long walls of the main corridor. */
export const CORRIDOR = { left: 0, right: 1.85, start: 0.51, end: 45 };
/** x of the wall between the lobby and the pantry with the washrooms. */
export const SERVICE_WALL = 9.75;

/** [x, y, direction away from the wall] */
const EXTINGUISHERS = [[1.69, 11.6, 'W'], [1.69, 24.6, 'W'], [0.16, 43.7, 'E'], [8.09, 21.35, 'W'], [7.6, -7.81, 'N'], [SERVICE_WALL - 0.16, 0.9, 'W']];

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawCommonAreas(drawing) {
  // The café lies inside the lobby, so it has to be found first.
  drawCafe(drawing);
  drawLobby(drawing);
  drawMeetingRooms(drawing);
  drawMainCorridor(drawing);
  drawSideCorridors(drawing);
  for (const [x, y, face] of EXTINGUISHERS) drawing.place('extinguisher', x, y, { w: 0.2, d: 0.2, h: 0.55, face });
}

// ---------------------------------------------------------------------------
// Lobby with reception, waiting areas and the café
// ---------------------------------------------------------------------------

function drawLobby({ wall, place, seat, object, spot, zone, plan, at }) {
  // The electric room fills the corner next to the gate. Nobody goes in there.
  wall('solid', 'white', [1.0, -5.36], [5.67, -5.36], [5.67, -7.97]);
  wall('solid', 'greenGrass', [5.67, -7.97], [SERVICE_WALL, -7.97]);
  // Branding wall behind the reception desk
  wall('solid', 'white', [1.91, 0.4], [4.15, 0.4], [4.15, -0.18], [SERVICE_WALL, -0.18]);

  place('reception', 4.15, -0.95, { w: 1.9, d: 0.66, h: 1.05, face: 'S' });
  place('slatPanel', 3.03, 0.27, { w: 2.1, d: 0.12, h: 3, face: 'S', solid: false });
  seat('reception', 'staff', 3.85, -0.17, 'S', { approach: [2.75, -0.15] });
  place('tallCabinet', 6.5, -0.42, { w: 1.2, d: 0.36, h: 2.0, face: 'S' });
  place('column', 5.12, -0.1, { w: 0.74, d: 0.72, h: 3 });
  place('plant', 2.3, 0.05, { w: 0.4, d: 0.4, h: 1.2 });
  place('plant', 1.35, -5.0, { w: 0.4, d: 0.4, h: 1.3 });
  place('sanitiser', 1.75, -4.2, { w: 0.3, d: 0.3, h: 1.1 });
  object('receptionBell', 'receptionBell', 3.65, -1.1, 1.2);
  object('receptionMic', 'receptionMic', 4.6, -1.1, 1.25);

  // Two chairs beside the gate, a sofa, and the "open meeting pod" in front of the washrooms
  lounge(place, seat, 'gateA', 0.1, -0.8, 'E', 'greyBlue');
  lounge(place, seat, 'gateB', 0.15, -0.05, 'E', 'orange');
  place('sofa', 8.25, -0.55, { w: 1.7, d: 0.66, h: 0.8, face: 'S', colour: 'teal' });
  [7.85, 8.65].forEach((x, i) => seat(`sofa${i + 1}`, 'lounge', x, -0.6, 'S', { chair: null, approach: [x, -1.15] }));
  [[-4.85, 'orange'], [-4.2, 'greyBlue'], [-3.55, 'blue'], [-2.9, 'orange']].forEach(([y, colour], i) => lounge(place, seat, `pod${i + 1}`, 9.3, y, 'W', colour));
  for (const y of [-4.52, -3.22]) place('roundTable', 8.3, y, { w: 0.5, d: 0.5, h: 0.48 });
  place('dustbin', 9.52, -5.28, { w: 0.3, d: 0.3, h: 0.6 });

  const gateSide = arcPoints(ATRIUM.outer, 1.45, 36.6, 7);
  zone('lobby', 'Reception', {
    lights: 'lobby', floor: 'marble', ceiling: 'woodSlats', ceilingTurned: true,
    outline: [...gateSide, [0, CORRIDOR.start], [1.91, CORRIDOR.start], [1.91, 0.4], [4.15, 0.4], [4.15, -0.18], [SERVICE_WALL, -0.18], [SERVICE_WALL, -7.97], [5.67, -7.97], [5.67, -5.36]],
  }, [-1.1, -7.97, SERVICE_WALL, CORRIDOR.start]);

  spot('gateInside', 1.9, -2.6);
  spot('receptionDesk', 4.15, -1.75);
  spot('gateGuard', -0.55, -4.0);
  /** Where everyone gathers in a fire drill. */
  plan.assembly = Array.from({ length: 24 }, (_, i) => at(6.95 + Math.floor(i / 8) * 0.45, -7.2 + (i % 8) * 0.62));
}

/** An armchair that people can sit in. */
function lounge(place, seat, id, x, y, face, colour) {
  place('loungeChair', x, y, { w: 0.5, d: 0.5, h: 0.8, face, colour });
  const [dx, dy] = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[face];
  seat(id, 'lounge', x + dx * 0.02, y + dy * 0.02, face, { chair: null, approach: [x + dx * 0.55, y + dy * 0.55] });
}

function drawCafe({ place, spot, zone }) {
  for (const x of [2.9, 4.4, 5.9]) {
    const y = -3.55;
    place('highTable', x, y, { w: 0.62, d: 0.62, h: 1.05 });
    for (const [dx, dy] of [[0, -0.6], [0, 0.6], [0.6, 0]]) place('stool', x + dx, y + dy, { w: 0.3, d: 0.3, h: 0.72, solid: false });
  }
  place('wallNiche', 3.0, -5.07, { w: 1.15, d: 0.42, h: 0.45, face: 'N', colour: 'yellow' });
  place('wallNiche', 4.4, -5.07, { w: 1.15, d: 0.42, h: 0.45, face: 'N', colour: 'blue' });

  zone('cafe', 'Café', { lights: 'lobby', floor: 'cafePattern', ceiling: 'darkCeiling', raised: 0.004 }, [2.15, -5.36, 6.85, -2.5]);
  spot('cafeA', 3.65, -4.3);
  spot('cafeB', 5.15, -4.3);
  spot('cafeC', 5.15, -2.95);
}

// ---------------------------------------------------------------------------
// Shared meeting rooms
// ---------------------------------------------------------------------------

function drawMeetingRooms({ wall, door, place, seat, zone }) {
  // Small one with a round table
  door('huddleDoor', 'blackGlass', [1.91, 1.35], [1.91, 0.48], { opaque: false, sign: 'MEETING ROOM' });
  wall('glass', 'clear', [1.91, 1.35], [1.91, 3.37], [4.15, 3.37]);
  wall('solid', 'teal', [4.15, 0.4], [4.15, 3.37]);
  place('roundTable', 3.0, 1.95, { w: 1.0, d: 1.0, h: 0.74 });
  for (const [i, [x, y, face]] of [[3.0, 1.12, 'N'], [3.0, 2.78, 'S'], [2.2, 1.95, 'E'], [3.78, 1.95, 'W']].entries()) {
    seat(`huddle${i + 1}`, 'meeting', x, y, face, { chair: 'meeting' });
  }
  zone('huddleRoom', 'Small meeting room', { floor: 'carpet', floorColour: '#a9c9c2' }, [1.91, 0.4, 4.15, 3.37]);

  // Conference room for ten
  door('conferenceDoor', 'blackGlass', [5.2, 3.37], [4.3, 3.37], { opaque: false, sign: 'CONFERENCE' });
  wall('glass', 'clear', [5.2, 3.37], [SERVICE_WALL, 3.37]);
  place('conferenceTable', 6.7, 1.6, { w: 3.1, d: 1.1, h: 0.75 });
  [5.5, 6.3, 7.1, 7.9].forEach((x, i) => {
    seat(`confS${i + 1}`, 'meeting', x, 0.72, 'N', { chair: 'meeting' });
    seat(`confN${i + 1}`, 'meeting', x, 2.48, 'S', { chair: 'meeting' });
  });
  seat('confW', 'meeting', 4.8, 1.6, 'E', { chair: 'meeting' });
  seat('confE', 'meeting', 8.6, 1.6, 'W', { chair: 'meeting' });
  place('plant', 9.4, 0.2, { w: 0.35, d: 0.35, h: 1.2 });
  zone('conferenceRoom', 'Conference room', { floor: 'carpet', floorColour: '#9fb2cc' }, [4.15, -0.18, SERVICE_WALL, 3.37]);
}

// ---------------------------------------------------------------------------
// Main corridor. The fronts of the offices are drawn in units.js.
// ---------------------------------------------------------------------------

function drawMainCorridor({ wall, place, seat, object, spot, zone }) {
  const { left, right, start, end } = CORRIDOR;

  // "Casual seating": a blue corner between units 303 and 304
  wall('solid', 'skyBlue', [left, 9.8], [-0.85, 9.85], [-0.85, 12.2], [left, 12.25]);
  place('booth', -0.57, 11.02, { w: 0.5, d: 1.9, h: 0.46, face: 'E', colour: 'blue' });
  [10.5, 11.5].forEach((y, i) => seat(`booth${i + 1}`, 'lounge', -0.5, y, 'E', { chair: null, approach: [0.05, y] }));

  // Open meeting pods in front of unit 325, with the wooden column between them
  wall('solid', 'woodSlats', [right, 15.9], [2.12, 15.9], [2.12, 18.42]);
  wall('wave', 'blackWave', [1.33, 18.42], [2.12, 18.42]);
  wall('solid', 'cream', [2.12, 18.42], [2.12, 21.65], [right, 21.65], [right, 26.0]);
  lounge(place, seat, 'hallA', 1.57, 13.75, 'W', 'teal');
  place('roundTable', 1.57, 14.5, { w: 0.42, d: 0.42, h: 0.48 });
  lounge(place, seat, 'hallB', 1.57, 15.25, 'W', 'orange');
  lounge(place, seat, 'hallC', 1.75, 16.75, 'W', 'greyBlue');
  lounge(place, seat, 'hallD', 1.75, 17.5, 'W', 'greyBlue');
  place('plant', 1.92, 18.15, { w: 0.3, d: 0.3, h: 1.0 });
  lounge(place, seat, 'hallE', 1.75, 19.9, 'W', 'orange');
  lounge(place, seat, 'hallF', 1.75, 20.8, 'W', 'blue');

  // Cube seats and the wooden seating pod in front of unit 320
  ['yellow', 'white', 'yellow', 'black', 'yellow'].forEach((colour, i) => place('cube', 2.1, 28.8 + i * 0.62, { w: 0.44, d: 0.44, h: 0.44, colour }));
  wall('solid', 'wood', [2.42, 32.1], [3.0, 32.1], [3.0, 34.5], [2.42, 34.5]);
  place('booth', 2.72, 33.3, { w: 0.48, d: 2.1, h: 0.46, face: 'W', colour: 'yellow' });
  [32.8, 33.8].forEach((y, i) => seat(`wood${i + 1}`, 'lounge', 2.66, y, 'W', { chair: null, approach: [2.05, y] }));

  // The far end
  wall('solid', 'brick', [left, end], [right, end]);
  place('plant', 0.32, 44.65, { w: 0.35, d: 0.35, h: 1.3 });
  object('football', 'football', 0.95, 44.3, 0.3);

  const corridor = { lights: 'corridor', floor: 'marble', ceiling: 'darkCeiling' };
  const pieces = [start, 11.2, 22.4, 33.6, end];
  zone('mainCorridor', 'Main corridor', corridor,
    ...pieces.slice(1).map((to, i) => [left, pieces[i], right, to]),
    [-0.85, 9.8, left, 12.25], [right, 15.9, 2.12, 21.65], [right, 28.3, 2.42, 34.65], [2.42, 32.1, 3.0, 34.5]);
  spot('corridorMid', 0.93, 14.0);
  spot('corridorFar', 0.93, 42.6);
}

// ---------------------------------------------------------------------------
// The corridors that lead off it
// ---------------------------------------------------------------------------

function drawSideCorridors({ wall, place, seat, object, spot, zone }) {
  const corridor = { lights: 'corridor', floor: 'marble', ceiling: 'darkCeiling' };
  const { right, end } = CORRIDOR;

  // First right: units 326, 327 and 328
  zone('westPassage', 'Passage to 326-328', corridor, [right, 3.37, SERVICE_WALL, 4.78]);
  place('plant', 9.4, 3.72, { w: 0.34, d: 0.34, h: 1.2 });

  // Second right: the way to our office, past the meeting pod
  wall('solid', 'cream', [right, 26.0], [6.85, 26.0]);
  lounge(place, seat, 'podA', 2.35, 26.45, 'N', 'orange');
  wall('solid', 'yellow', [3.87, 26.0], [3.87, 27.1]);
  place('boothTable', 3.0, 26.5, { w: 0.46, d: 0.72, h: 0.72, colour: 'yellow' });
  place('booth', 3.58, 26.55, { w: 0.44, d: 0.95, h: 0.46, face: 'W', colour: 'yellow' });
  lounge(place, seat, 'podB', 4.65, 26.45, 'N', 'teal');
  place('column', 5.75, 26.2, { w: 0.7, d: 0.45, h: 3 });
  place('plant', 6.35, 26.3, { w: 0.34, d: 0.34, h: 1.2 });
  place('steelBin', 7.98, 28.02, { w: 0.32, d: 0.32, h: 0.75 });
  place('waterDispenser', 8.0, 27.42, { w: 0.36, d: 0.36, h: 1.35, face: 'W' });
  object('waterDispenser', 'waterDispenser', 7.9, 27.42, 1.2);
  spot('waterDispenser', 7.52, 27.42);
  spot('corridorTurn', 7.55, 27.6);
  zone('sideCorridor', 'Side corridor', corridor, [right, 26.0, 8.25, 28.3]);

  // … and right again, along the lift shaft to door 324
  wall('solid', 'glossGrey', [6.85, 26.0], [6.85, 20.9]);
  object('standee', 'standee', 8.02, 22.9, 1.2, { face: 'W' });
  spot('corridorShort', 7.55, 23.6);
  spot('paceA', 7.5, 24.6);
  spot('paceB', 7.5, 22.2);
  zone('shortCorridor', 'Corridor to 324', corridor, [6.85, 20.9, 8.25, 26.0]);

  // Last right: units 312 to 316, past the second meeting pod
  wall('solid', 'yellow', [3.05, 42.32], [3.05, 43.4]);
  wall('solid', 'yellow', [4.75, 42.32], [4.75, 43.4]);
  lounge(place, seat, 'podC', 2.45, 42.75, 'N', 'yellow');
  place('booth', 3.9, 42.6, { w: 1.5, d: 0.44, h: 0.46, face: 'N', colour: 'yellow' });
  [3.55, 4.25].forEach((x, i) => seat(`podD${i + 1}`, 'lounge', x, 42.66, 'N', { chair: null, approach: [x, 43.3] }));
  place('column', 5.2, 42.68, { w: 0.72, d: 0.72, h: 3 });
  place('plant', 5.95, 42.6, { w: 0.36, d: 0.36, h: 1.3 });
  zone('eastPassage', 'Passage to 312-316', corridor, [right, 42.25, 6.33, end], [6.33, 41.6, 7.6, end - 0.1]);
}

import { CEILING_HEIGHT, WORLD_SCALE } from './constants.js';

/**
 * The office, measured from the reference photos.
 *
 * Every number below is in PLAN metres, exactly as on the floor plan drawing:
 *   x runs to the right, y runs up the main corridor.
 * `at()` converts a plan position into world coordinates (x/z floor plane).
 *
 * The pantry interior, both washrooms and the inside of the training room were not
 * visible in the photos, so they are designed to fit beside the areas that were.
 */
export const at = (x, y) => ({ x: x * WORLD_SCALE, z: -y * WORLD_SCALE });

/** Compass direction on the plan → heading in the world. */
export const HEADING = Object.freeze({ N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 });

const WALL_KINDS = {
  solid: { opaque: true, height: CEILING_HEIGHT, half: 0.07 },
  glass: { opaque: false, height: CEILING_HEIGHT, half: 0.04 },
  frosted: { opaque: true, height: CEILING_HEIGHT, half: 0.04 },
  window: { opaque: false, height: CEILING_HEIGHT, half: 0.07 },
  rail: { opaque: false, height: 1.1, half: 0.06 },
  slats: { opaque: false, height: CEILING_HEIGHT, half: 0.06 },
  wave: { opaque: true, height: 1.7, half: 0.06 },
};

const walls = [];
const doors = [];
const furniture = [];
const seats = [];

/** Add connected wall pieces through the given plan points. */
function wall(kind, look, ...points) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = at(...points[i]);
    const b = at(...points[i + 1]);
    walls.push({ kind, look, x1: a.x, z1: a.z, x2: b.x, z2: b.z, ...WALL_KINDS[kind] });
  }
}

/** Add a door from its hinge to its closing edge. Locked doors belong to other companies. */
function door(id, look, hinge, end, { opaque = true, locked = false, swing = 1, sign = null } = {}) {
  const a = at(...hinge);
  const b = at(...end);
  doors.push({ id, look, x1: a.x, z1: a.z, x2: b.x, z2: b.z, opaque, locked, swing, sign });
}

/** Add a piece of furniture. `w` runs along plan x, `d` along plan y. */
function place(type, x, y, { w = 0.5, d = 0.5, h = 0.75, face = 'S', solid = true, ...details } = {}) {
  const centre = at(x, y);
  furniture.push({
    type,
    x: centre.x,
    z: centre.z,
    w: w * WORLD_SCALE,
    d: d * WORLD_SCALE,
    h,
    heading: HEADING[face],
    solid,
    ...details,
  });
}

/** Add a seat. People walk to `approach`, then slide into the chair. */
function seat(id, kind, x, y, face, { approach = null, chair = 'office' } = {}) {
  const position = at(x, y);
  const heading = HEADING[face];
  const behind = 0.62;
  seats.push({
    id,
    kind,
    chair,
    ...position,
    heading,
    approach: approach
      ? at(...approach)
      : { x: position.x - Math.sin(heading) * behind, z: position.z - Math.cos(heading) * behind },
  });
}

// ---------------------------------------------------------------------------
// 1. Curved atrium corridor and the main gate
// ---------------------------------------------------------------------------
const ATRIUM = { x: -18.51, y: -9.11, inner: 12.0, outer: 14.8, start: -26, end: 36, gateAngle: 21 };
const onArc = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return [ATRIUM.x + radius * Math.cos(angle), ATRIUM.y + radius * Math.sin(angle)];
};
/** Angle of a point `metres` along the outer wall, measured south from the gate. */
const alongWall = (metres) => ATRIUM.gateAngle - (metres / ATRIUM.outer) * (180 / Math.PI);
const arcPoints = (radius, from, to, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => onArc(radius, from + ((to - from) * i) / pieces));
const outerWall = (kind, look, from, to, pieces = 3) =>
  wall(kind, look, ...arcPoints(ATRIUM.outer, alongWall(from), alongWall(to), pieces));

wall('rail', 'atriumRail', ...arcPoints(ATRIUM.inner, ATRIUM.start, ATRIUM.end, 18));
outerWall('solid', 'white', 12.14, 10.45, 2);
door('atriumDoor', 'woodGlass', onArc(ATRIUM.outer, alongWall(10.45)), onArc(ATRIUM.outer, alongWall(9.05)), { locked: true });
outerWall('solid', 'white', 9.05, 5.75, 4);
outerWall('solid', 'wood', 5.75, 4.75, 1);
door('serviceDoor', 'dark', onArc(ATRIUM.outer, alongWall(4.75)), onArc(ATRIUM.outer, alongWall(4.15)), { locked: true });
outerWall('solid', 'wood', 4.15, 1.95, 3);
outerWall('glass', 'orangeDots', 1.95, 0.92, 1);
outerWall('glass', 'orangeDots', -0.92, -1.95, 1);
outerWall('solid', 'wood', -1.95, -2.85, 1);
outerWall('solid', 'darkGreen', -2.85, -3.87, 1);
wall('solid', 'lift', onArc(ATRIUM.inner, ATRIUM.start), onArc(ATRIUM.outer, ATRIUM.start));
wall('solid', 'white', onArc(ATRIUM.inner, ATRIUM.end), onArc(ATRIUM.outer, ATRIUM.end));

// ---------------------------------------------------------------------------
// 2. Lobby, reception and café
// ---------------------------------------------------------------------------
wall('solid', 'white', [-6.54, -0.4], [0, -0.4]);
wall('slats', 'whiteSlats', [0, -3.1], [0, -1.75]);
wall('solid', 'greenGrass', [-3.75, -8], [3.7, -8]);
wall('solid', 'white', [3.7, -6.85], [3.7, -4.2]);
wall('solid', 'white', [3.7, -2.7], [3.7, -1.6], [1.85, -1.6]);
place('reception', -1.05, -1.7, { w: 0.7, d: 1.6, h: 1.05, face: 'W' });
place('tallCabinet', -0.2, -1.08, { w: 0.36, d: 1.2, h: 2.0, face: 'W' });
[[-1.75, -5.2], [1.35, -5.35], [-1.75, -6.95]].forEach(([x, y]) => {
  place('highTable', x, y, { w: 0.62, d: 0.62, h: 1.05 });
  [[-0.6, 0], [0.6, 0], [0, 0.6]].forEach(([dx, dy]) => place('stool', x + dx, y + dy, { w: 0.3, d: 0.3, h: 0.72, solid: false }));
});
place('wallNiche', 3.41, -4.92, { w: 0.42, d: 1.15, h: 0.45, face: 'W', colour: 'yellow' });
place('wallNiche', 3.41, -6.15, { w: 0.42, d: 1.15, h: 0.45, face: 'W', colour: 'blue' });
place('plant', -6.0, -0.85, { w: 0.4, d: 0.4, h: 1.2 });
place('sanitiser', -4.55, -2.55, { w: 0.3, d: 0.3, h: 1.1 });

// ---------------------------------------------------------------------------
// 3. Pantry with the two washrooms beside it
// ---------------------------------------------------------------------------
wall('solid', 'pantry', [3.7, -8], [8.2, -8]);
wall('solid', 'tiles', [8.2, -8], [12.1, -8], [12.1, -4.2]);
wall('solid', 'pantry', [8.2, -8], [8.2, -4.2]);
wall('solid', 'white', [3.7, -4.2], [6.9, -4.2]);
door('pantryDoor', 'wood', [6.9, -4.2], [7.8, -4.2], { sign: 'PANTRY' });
wall('solid', 'white', [7.8, -4.2], [8.8, -4.2]);
door('ladiesDoor', 'wood', [8.8, -4.2], [9.7, -4.2], { sign: 'LADIES' });
wall('solid', 'white', [9.7, -4.2], [12.1, -4.2], [12.1, -2.7]);
wall('solid', 'white', [3.7, -2.7], [8.2, -2.7]);
door('gentsDoor', 'wood', [8.2, -2.7], [9.1, -2.7], { swing: -1, sign: 'GENTS' });
wall('solid', 'white', [9.1, -2.7], [12.1, -2.7]);
wall('solid', 'tiles', [6.2, -2.7], [6.2, 1.0], [10.0, 1.0], [10.0, -2.7]);

place('pantryCounter', 6.35, -7.68, { w: 3.68, d: 0.6, h: 0.92, face: 'N' });
place('fridge', 7.86, -6.55, { w: 0.6, d: 0.66, h: 1.85, face: 'W' });
place('cupCounter', 7.92, -5.6, { w: 0.5, d: 1.0, h: 0.92, face: 'W' });
place('snackShelf', 4.7, -4.42, { w: 1.5, d: 0.36, h: 1.75, face: 'S' });
place('prepTable', 5.85, -5.95, { w: 1.1, d: 0.6, h: 0.9 });
place('waterDispenser', 6.1, -4.43, { w: 0.34, d: 0.34, h: 1.35, face: 'S' });
place('dustbin', 4.05, -6.55, { w: 0.3, d: 0.3, h: 0.6 });

function washroom({ stalls, stallFront, stallBack, sink, sinkFace, dryer }) {
  const facing = stallBack < stallFront ? 'N' : 'S';
  for (const x of stalls) {
    place('toilet', x, stallBack + (facing === 'N' ? 0.42 : -0.42), { w: 0.38, d: 0.6, h: 0.5, face: facing });
  }
  const edges = [...stalls.map((x) => x - 0.5), stalls.at(-1) + 0.5];
  for (const x of edges) {
    place('stallWall', x, (stallFront + stallBack) / 2, { w: 0.05, d: Math.abs(stallFront - stallBack), h: 2.1 });
  }
  place('sinks', sink[0], sink[1], { w: 0.46, d: sink[2], h: 0.86, face: sinkFace });
  place('handDryer', dryer[0], dryer[1], { w: 0.3, d: 0.2, h: 1.3, face: dryer[2], solid: false });
}
washroom({ stalls: [9.5, 10.5, 11.5], stallFront: -6.5, stallBack: -7.95, sink: [11.83, -5.35, 1.9], sinkFace: 'W', dryer: [10.6, -4.3, 'S'] });
washroom({ stalls: [6.78, 7.78], stallFront: -0.5, stallBack: 0.95, sink: [6.47, -1.75, 1.5], sinkFace: 'E', dryer: [9.9, -1.5, 'W'] });
place('urinal', 8.85, 0.82, { w: 0.36, d: 0.3, h: 1.1, face: 'S' });
place('urinal', 9.55, 0.82, { w: 0.36, d: 0.3, h: 1.1, face: 'S' });

// ---------------------------------------------------------------------------
// 4. Main corridor (left side, then right side)
// ---------------------------------------------------------------------------
const otherOffice = (id, x, from, to, look = 'blackGlass') => door(id, look, [x, from], [x, to], { locked: true });

wall('solid', 'cream', [0, -0.4], [0, 3.5]);
wall('frosted', 'greenDots', [0, 3.5], [0, 4.7]);
otherOffice('officeL1', 0, 4.7, 5.7);
wall('frosted', 'greenDots', [0, 5.7], [0, 7.9]);
otherOffice('officeL2', 0, 7.9, 8.9);
wall('frosted', 'greenDots', [0, 8.9], [0, 10.5]);
wall('solid', 'skyBlue', [0, 10.5], [-1.0, 10.6], [-1.0, 12.5], [0, 12.6]);
wall('frosted', 'greenDots', [0, 12.6], [0, 14.3]);
otherOffice('officeL3', 0, 14.3, 15.3);
wall('frosted', 'greenDots', [0, 15.3], [0, 20.9]);
wall('solid', 'whiteCupboard', [0, 20.9], [0, 22.45]);
wall('frosted', 'greenDots', [0, 22.45], [0, 24.4]);
otherOffice('officeL4', 0, 24.4, 25.4);
wall('frosted', 'greenDots', [0, 25.4], [0, 29.2]);
otherOffice('officeL5', 0, 29.2, 30.2);
wall('frosted', 'greenDots', [0, 30.2], [0, 35.2]);
otherOffice('officeL6', 0, 35.2, 36.2);
wall('frosted', 'greenDots', [0, 36.2], [0, 44]);
wall('solid', 'brick', [0, 44], [1.85, 44]);

wall('frosted', 'orangeDots', [1.85, -1.6], [1.85, 1.0]);
otherOffice('officeR1', 1.85, 1.0, 2.0);
wall('frosted', 'orangeDots', [1.85, 2.0], [1.85, 4.2], [5.4, 4.2]);
door('stairsDoor', 'dark', [5.4, 4.2], [5.4, 5.4], { locked: true, sign: 'STAIRS' });
wall('frosted', 'greenDots', [5.4, 5.4], [1.85, 5.4], [1.85, 9.1]);
wall('solid', 'twoTone', [1.85, 9.1], [1.85, 12.9]);
otherOffice('office325', 1.85, 12.9, 13.9);
wall('frosted', 'greenDots', [1.85, 13.9], [1.85, 15.9]);
wall('solid', 'woodSlats', [1.85, 15.9], [2.12, 15.9], [2.12, 18.42]);
wall('wave', 'blackWave', [1.33, 18.42], [2.12, 18.42]);
wall('solid', 'cream', [2.12, 18.42], [2.12, 21.65], [1.85, 21.65], [1.85, 26.0], [6.05, 26.0]);

place('booth', -0.73, 11.55, { w: 0.5, d: 1.8, h: 0.46, face: 'E', colour: 'blue' });
place('loungeChair', 1.75, 16.75, { w: 0.5, d: 0.5, h: 0.8, face: 'W', colour: 'greyBlue' });
place('loungeChair', 1.75, 17.5, { w: 0.5, d: 0.5, h: 0.8, face: 'W', colour: 'greyBlue' });
place('plant', 1.92, 18.15, { w: 0.3, d: 0.3, h: 1.0 });
place('loungeChair', 1.75, 19.9, { w: 0.5, d: 0.5, h: 0.8, face: 'W', colour: 'orange' });
place('loungeChair', 1.75, 20.8, { w: 0.5, d: 0.5, h: 0.8, face: 'W', colour: 'blue' });

// The right turn at office 320 with its cube seats
wall('frosted', 'yellowDots', [2.42, 35.0], [2.42, 28.3], [4.2, 28.3]);
door('office320', 'blackGlass', [4.2, 28.3], [5.3, 28.3], { locked: true });
wall('frosted', 'yellowDots', [5.3, 28.3], [7.45, 28.3]);
['yellow', 'white', 'yellow', 'black', 'yellow'].forEach((colour, i) =>
  place('cube', 2.02, 28.95 + i * 0.66, { w: 0.44, d: 0.44, h: 0.44, colour }));
wall('solid', 'wood', [2.42, 35.0], [2.42, 35.4], [3.0, 35.4], [3.0, 37.6], [1.85, 37.6]);
place('booth', 2.74, 36.5, { w: 0.48, d: 2.0, h: 0.46, face: 'W', colour: 'yellow' });
wall('frosted', 'greenDots', [1.85, 37.6], [1.85, 44]);
place('plant', 0.32, 43.65, { w: 0.35, d: 0.35, h: 1.3 });

// ---------------------------------------------------------------------------
// 5. Side corridor, then the short corridor to door 324
// ---------------------------------------------------------------------------
place('loungeChair', 2.35, 26.45, { w: 0.5, d: 0.5, h: 0.8, face: 'N', colour: 'orange' });
wall('solid', 'yellow', [3.87, 26.0], [3.87, 27.1]);
place('boothTable', 3.0, 26.5, { w: 0.46, d: 0.72, h: 0.72, colour: 'yellow' });
place('booth', 3.58, 26.55, { w: 0.44, d: 0.95, h: 0.46, face: 'W', colour: 'yellow' });
place('loungeChair', 4.65, 26.45, { w: 0.5, d: 0.5, h: 0.8, face: 'N', colour: 'teal' });
wall('solid', 'white', [7.45, 28.3], [7.45, 26.75]);
place('steelBin', 7.18, 28.02, { w: 0.32, d: 0.32, h: 0.75 });
place('waterDispenser', 7.2, 27.42, { w: 0.36, d: 0.36, h: 1.35, face: 'W' });
door('office322', 'blackGlass', [7.45, 26.75], [7.45, 25.75], { locked: true });
wall('solid', 'white', [7.45, 25.75], [7.45, 25.35]);
door('office323', 'blackGlass', [7.45, 25.35], [7.45, 24.35], { locked: true });
wall('solid', 'softGrey', [7.45, 24.35], [7.45, 20.9]);
wall('solid', 'glossGrey', [6.05, 26.0], [6.05, 20.9]);

// ---------------------------------------------------------------------------
// 6. Office 324
// ---------------------------------------------------------------------------
wall('solid', 'softGrey', [6.05, 20.9], [6.35, 20.9]);
door('door324', 'blackGlass', [6.35, 20.9], [7.3, 20.9], { opaque: false, swing: -1, sign: '324' });
wall('solid', 'frameWall', [7.3, 20.9], [11.2, 20.9]);
wall('solid', 'royalBlue', [6.15, 20.9], [6.15, 11.85]);
wall('solid', 'valuesBlue', [11.2, 22.65], [14.45, 22.65]);
wall('window', 'window', [14.45, 22.65], [14.45, 18.05]);
wall('solid', 'white', [14.45, 18.05], [14.45, 17.1]);
wall('window', 'window', [14.45, 17.1], [14.45, 11.85]);
wall('solid', 'softGrey', [6.15, 11.85], [14.45, 11.85]);

// Boss's small cabin
wall('solid', 'cabin', [8.1, 20.9], [8.1, 23.1], [11.2, 23.1], [11.2, 22.65]);
door('bossDoor', 'frosted', [11.2, 20.97], [11.2, 21.87], { swing: -1, sign: 'BOSS' });
wall('frosted', 'film', [11.2, 21.87], [11.2, 22.65]);

// Meeting room and training room
wall('solid', 'white', [6.15, 15.25], [6.65, 15.25]);
wall('frosted', 'film', [6.65, 15.25], [8.36, 15.25]);
door('meetingDoor', 'frosted', [9.36, 15.25], [8.36, 15.25], { sign: 'MEETING ROOM' });
wall('solid', 'white', [9.36, 15.25], [9.54, 15.25]);
wall('frosted', 'film', [9.54, 15.25], [12.55, 15.25]);
door('trainingDoor', 'frosted', [13.45, 15.25], [12.55, 15.25], { sign: 'TRAINING ROOM' });
wall('frosted', 'film', [13.45, 15.25], [14.45, 15.25]);
wall('solid', 'colourSquares', [9.47, 15.25], [9.47, 11.85]);

// Desks. `face` is the way the person at the desk looks.
const desk = (id, x, y, w, d, face, divider, details = {}) => {
  place('desk', x, y, { w, d, h: 0.75, face, divider, id, ...details });
};
const seatGap = 0.55;
[8.06, 9.28, 10.49].forEach((x, i) => {
  desk(`a${i + 1}`, x, 20.55, 1.2, 0.56, 'N', ['yellow', 'grey', 'yellow'][i]);
  seat(`a${i + 1}`, 'desk', x, 20.55 - seatGap, 'N');
});
[11.86, 12.73, 13.6].forEach((x, i) => {
  desk(`v${i + 1}`, x, 22.31, 0.87, 0.56, 'N', ['grey', 'yellow', 'grey'][i]);
  seat(`v${i + 1}`, 'desk', x, 22.31 - seatGap, 'N');
});
[19.94, 18.73].forEach((y, i) => {
  desk(`w${i + 1}`, 13.72, y, 0.58, 1.2, 'E', ['yellow', 'grey'][i]);
  seat(`w${i + 1}`, 'desk', 13.72 - seatGap, y, 'E');
});
[6.86, 8.06, 9.26, 10.46].forEach((x, i) => {
  desk(`n${i + 1}`, x, 18.2, 1.2, 0.6, 'S', ['yellow', 'grey', 'yellow', 'grey'][i]);
  seat(`n${i + 1}`, 'desk', x, 18.2 + seatGap + 0.02, 'S');
  desk(`s${i + 1}`, x, 17.6, 1.2, 0.6, 'N', null);
  seat(`s${i + 1}`, 'desk', x, 17.6 - seatGap - 0.02, 'N');
});
[[6.78, 'grey'], [7.78, 'yellow'], [10.34, 'yellow'], [11.5, 'grey']].forEach(([x, divider], i) => {
  desk(`r${i + 1}`, x, 15.6, i < 2 ? 1.0 : 1.16, 0.55, 'S', divider);
  seat(`r${i + 1}`, 'desk', x, 15.6 + seatGap, 'S');
});
desk('side', 13.4, 16.48, 0.6, 1.05, 'E', null);
seat('side', 'desk', 13.4 - seatGap, 16.48, 'E');

place('endTable', 11.44, 17.9, { w: 0.76, d: 1.2, h: 0.75 });
place('pillar', 13.75, 17.58, { w: 1.4, d: 0.95, h: CEILING_HEIGHT });
place('ledge', 14.24, 20.2, { w: 0.34, d: 4.2, h: 0.72 });
place('printer', 11.52, 20.54, { w: 0.52, d: 0.56, h: 1.15, face: 'S' });
place('plant', 12.36, 15.52, { w: 0.32, d: 0.32, h: 0.9 });
place('dustbin', 12.0, 17.25, { w: 0.3, d: 0.3, h: 0.6 });

place('bossDesk', 9.66, 22.33, { w: 0.62, d: 1.36, h: 0.76, face: 'E' });
seat('boss', 'boss', 9.05, 22.33, 'E', { approach: [8.55, 22.2], chair: 'boss' });
place('filingCabinet', 8.38, 22.85, { w: 0.4, d: 0.4, h: 1.1, face: 'E' });
seat('visitor', 'visitor', 10.62, 22.6, 'W', { approach: [10.75, 21.95], chair: 'visitor' });

place('meetingTable', 7.78, 13.68, { w: 1.1, d: 1.84, h: 0.75 });
[13.1, 13.68, 14.26].forEach((y, i) => {
  seat(`meetW${i + 1}`, 'meeting', 6.95, y, 'E', { chair: 'meeting' });
  seat(`meetE${i + 1}`, 'meeting', 8.61, y, 'W', { chair: 'meeting' });
});
place('hrDesk', 13.35, 12.7, { w: 0.6, d: 1.3, h: 0.75, face: 'W' });
seat('hr', 'hr', 13.9, 12.7, 'W', { approach: [13.95, 13.65] });
place('supplyShelf', 11.5, 12.06, { w: 2.2, d: 0.36, h: 1.95, face: 'N' });
[[10.75, 13.0], [10.75, 13.7], [10.75, 14.4], [11.6, 13.35], [11.6, 14.05]].forEach(([x, y], i) =>
  seat(`train${i + 1}`, 'training', x, y, 'W', { chair: 'training' }));

const EXTINGUISHERS = [[0.16, 1.3], [0.16, 9.45], [0.16, 18.15], [0.16, 27.6], [0.16, 34.9], [1.68, 43.7], [7.29, 21.35], [3.5, -7.2]];
EXTINGUISHERS.forEach(([x, y]) => place('extinguisher', x, y, { w: 0.2, d: 0.2, h: 0.55 }));

// ---------------------------------------------------------------------------
// Things people can use. Behaviour lives in objects.js, looks live in the client.
// `y` is the height of the prompt above the floor.
// ---------------------------------------------------------------------------
const objects = [];
function object(id, type, x, y, height, details = {}) {
  objects.push({ id, type, ...at(x, y), y: height, ...details });
}

object('bossComputer', 'bossComputer', 9.72, 22.42, 1.05);
object('bossMug', 'bossMug', 9.62, 21.98, 0.85);
object('bossPhone', 'bossPhone', 9.8, 21.8, 0.85);
object('bossFiles', 'bossFiles', 9.8, 22.86, 0.9);
object('bossChair', 'bossChair', 9.02, 22.25, 0.7);
object('bossDrawer', 'bossDrawer', 8.55, 22.7, 0.9);
object('acPanel', 'acPanel', 10.35, 20.98, 1.45, { face: 'N' });
object('awardShelf', 'awardShelf', 10.1, 23.03, 1.6, { face: 'S' });
object('bossTv', 'bossTv', 8.17, 21.75, 1.7, { face: 'E' });
object('bossNameplate', 'bossNameplate', 11.27, 22.25, 1.6, { face: 'E' });

object('bossDoorway', 'bossDoorway', 11.65, 21.42, 1.1);

object('printer', 'printer', 11.52, 20.4, 1.2);
object('wallClock', 'wallClock', 7.75, 20.82, 2.2, { face: 'S' });
object('noticeboard', 'noticeboard', 6.23, 16.2, 1.6, { face: 'E' });
object('lightSwitch', 'lightSwitch', 7.42, 20.8, 1.3, { face: 'S' });
object('speaker', 'speaker', 12.95, 17.58, 1.7, { face: 'W' });
object('whiteboard', 'whiteboard', 11.33, 22.25, 1.1, { face: 'E' });
object('officeBin', 'dustbin', 12.0, 17.25, 0.7);
object('tree', 'tree', 11.44, 17.9, 1.5);
object('deskPhoneA', 'deskPhone', 13.62, 18.35, 0.9);
object('deskPhoneB', 'deskPhone', 7.95, 15.62, 0.9);
object('deskPhoneC', 'deskPhone', 12.45, 22.35, 0.9);
object('meetingTv', 'meetingTv', 7.78, 11.93, 1.5, { face: 'N' });
object('supplyShelf', 'supplyShelf', 11.5, 12.2, 1.2);

object('waterDispenser', 'waterDispenser', 7.1, 27.42, 1.2);
object('standee', 'standee', 7.22, 22.9, 1.2, { face: 'W' });
object('football', 'football', 0.95, 43.3, 0.3);
object('receptionBell', 'receptionBell', -1.2, -2.2, 1.2);
object('receptionMic', 'receptionMic', -1.2, -1.35, 1.25);

object('coffeeMachine', 'coffeeMachine', 5.65, -7.62, 1.2);
object('teaStation', 'teaStation', 6.55, -7.62, 1.1);
object('jars', 'jars', 7.05, -7.72, 1.05);
object('teaTray', 'teaTray', 7.6, -7.55, 1.05);
object('fridge', 'fridge', 7.6, -6.55, 1.2);
object('cupShelf', 'cupShelf', 7.75, -5.35, 1.15);
object('microwave', 'microwave', 7.75, -5.9, 1.15);
object('snackShelf', 'snackShelf', 4.7, -4.6, 1.2);
object('ladiesDryer', 'handDryer', 10.6, -4.34, 1.3, { washroom: 'ladies' });
object('gentsDryer', 'handDryer', 9.86, -1.5, 1.3, { washroom: 'gents' });

/** Coworkers' computers. The owner is filled in from the roster. */
const DESK_COMPUTERS = { n1: 'arvind', n3: 'pinky', s1: 'bunty', v1: 'kavya', s3: 'harish', r3: 'joy', w2: 'nitin', side: 'usha', r1: 'rehan', a1: 'tara' };
for (const [deskId, owner] of Object.entries(DESK_COMPUTERS)) {
  const table = furniture.find((item) => item.type === 'desk' && item.id === deskId);
  objects.push({ id: `pc-${owner}`, type: 'deskComputer', owner, desk: deskId, x: table.x, z: table.z, y: 1.05 });
}

// ---------------------------------------------------------------------------
// Places the characters know by name
// ---------------------------------------------------------------------------
const spots = Object.fromEntries(
  Object.entries({
    lift: onArc(13.4, -23),
    gateInside: [-2.6, -3.6],
    receptionDesk: [-2.0, -1.9],
    teaCounter: [6.55, -7.05],
    coffeeCounter: [5.65, -7.05],
    trayCounter: [7.3, -7.05],
    sink: [4.9, -7.05],
    fridge: [7.25, -6.55],
    snackShelf: [4.7, -5.0],
    pantryChatA: [5.0, -5.9],
    pantryChatB: [6.75, -5.75],
    pantryChatC: [6.6, -6.4],
    washroomPassage: [6.2, -3.45],
    cafeA: [-0.6, -5.1],
    cafeB: [0.2, -6.4],
    cafeC: [2.4, -6.0],
    ladiesSinkA: [11.3, -4.95],
    ladiesSinkB: [11.3, -5.75],
    ladiesStallA: [9.5, -6.75],
    ladiesStallB: [10.5, -6.75],
    gentsSinkA: [7.0, -1.45],
    gentsSinkB: [7.0, -2.05],
    gentsStallA: [6.78, -0.25],
    gentsStallB: [7.78, -0.25],
    waterDispenser: [6.72, 27.42],
    printer: [11.5, 19.9],
    noticeboard: [6.65, 16.55],
    windowView: [12.75, 21.15],
    bossDoor: [11.75, 21.42],
    bossVisitor: [10.45, 21.75],
    officeEntry: [6.85, 20.1],
    officeMiddle: [12.35, 18.4],
    officeRear: [9.05, 16.62],
    supplyShelf: [11.5, 12.6],
    meetingFront: [7.78, 12.3],
    corridorTurn: [6.75, 27.6],
    corridorShort: [6.75, 23.6],
    corridorMid: [0.93, 14.0],
    corridorFar: [0.93, 41.8],
    paceA: [6.7, 24.6],
    paceB: [6.7, 22.2],
  }).map(([name, position]) => [name, at(...position)]),
);

/** Where the boss walks on his rounds. */
const patrol = [[7.0, 19.42], [9.0, 19.42], [10.9, 19.42], [12.4, 19.0], [12.3, 16.6], [9.05, 16.62], [6.75, 23.6], [6.2, 27.6]]
  .map((position) => at(...position));

/** Where everyone gathers in a fire drill. */
const assembly = Array.from({ length: 24 }, (_, i) => at(-3.6 + (i % 8) * 0.62, -3.35 - Math.floor(i / 8) * 0.32));

// ---------------------------------------------------------------------------
// Named areas, used for the HUD, lighting, access rules and missions
// ---------------------------------------------------------------------------
const zones = [
  ['bossCabin', "Boss's cabin", 'cabin', [8.1, 20.9, 11.2, 23.1]],
  ['meetingRoom', 'Meeting room', 'office', [6.15, 11.85, 9.47, 15.25]],
  ['trainingRoom', 'Training room', 'office', [9.47, 11.85, 14.45, 15.25]],
  ['office', 'Office 324', 'office', [6.15, 15.25, 14.45, 20.9], [11.2, 20.9, 14.45, 22.65]],
  ['shortCorridor', 'Corridor to 324', 'corridor', [6.05, 20.9, 7.45, 26.0]],
  ['sideCorridor', 'Side corridor', 'corridor', [2.42, 26.0, 7.45, 28.3]],
  ['mainCorridor', 'Main corridor', 'corridor', [-1.0, -0.4, 3.0, 44]],
  ['sidePassage', 'Stairs passage', 'corridor', [1.85, 4.2, 5.4, 5.4]],
  ['pantry', 'Pantry', 'pantry', [3.7, -8, 8.2, -4.2]],
  ['ladies', "Ladies' washroom", 'washroom', [8.2, -8, 12.1, -4.2]],
  ['gents', "Gents' washroom", 'washroom', [6.2, -2.7, 10, 1]],
  ['washroomPassage', 'Washroom passage', 'pantry', [3.7, -4.2, 12.1, -2.7]],
  ['cafe', 'Café', 'lobby', [-4.05, -8, 3.7, -4.25]],
  ['lobby', 'Reception', 'lobby', [-4.9, -4.25, 3.7, -0.4], [-6.6, -2.5, -4.9, -0.4]],
  ['atrium', 'Atrium corridor', 'atrium', [-11, -17, -3.5, 0.5]],
].map(([id, name, lights, ...rects]) => ({
  id,
  name,
  lights,
  rects: rects.map(([x1, y1, x2, y2]) => ({ x1: x1 * WORLD_SCALE, x2: x2 * WORLD_SCALE, z1: -y2 * WORLD_SCALE, z2: -y1 * WORLD_SCALE })),
}));

/** The named area that contains a point, or null. */
export function zoneAt(position) {
  for (const zone of zones) {
    for (const rect of zone.rects) {
      if (position.x >= rect.x1 && position.x <= rect.x2 && position.z >= rect.z1 && position.z <= rect.z2) return zone;
    }
  }
  return null;
}

/** Footprints that block walking. */
const blocks = furniture
  .filter((item) => item.solid)
  .map((item) => ({ x1: item.x - item.w / 2, x2: item.x + item.w / 2, z1: item.z - item.d / 2, z2: item.z + item.d / 2, height: item.h }));

export const FLOORPLAN = Object.freeze({
  walls,
  doors,
  furniture,
  blocks,
  seats,
  objects,
  spots,
  patrol,
  assembly,
  zones,
  extinguishers: EXTINGUISHERS.map((position) => at(...position)),
  atrium: {
    centre: at(ATRIUM.x, ATRIUM.y),
    inner: ATRIUM.inner * WORLD_SCALE,
    outer: ATRIUM.outer * WORLD_SCALE,
    start: (ATRIUM.start * Math.PI) / 180,
    end: (ATRIUM.end * Math.PI) / 180,
    gateAngle: (ATRIUM.gateAngle * Math.PI) / 180,
  },
  bounds: { x1: -11.5 * WORLD_SCALE, x2: 15.2 * WORLD_SCALE, z1: -44.6 * WORLD_SCALE, z2: 17.2 * WORLD_SCALE },
});

export const findSeat = (id) => seats.find((candidate) => candidate.id === id);
export const findObject = (id) => objects.find((candidate) => candidate.id === id);

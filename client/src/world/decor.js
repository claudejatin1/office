import { FLOORPLAN, HEADING, at, inOffice, zoneAt } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT, WORLD_SCALE } from '../../../shared/constants.js';
import { SERVICE_WALL } from '../../../shared/floor/commonAreas.js';
import { isOtherOffice } from './structure.js';

const { atrium } = FLOORPLAN;
const LAMP = { colour: '#fff6e0', finish: 'glow' };
const INK = '#23262d';

/** Lamps, pictures, signs and everything else that hangs on walls and ceilings of the shared areas and our office. */
export function buildDecor(batchAt, sheets) {
  const floor = new Decorator(batchAt, sheets, at);
  const office = new Decorator(batchAt, sheets, inOffice);
  lightOffice(office);
  lightSharedAreas(floor);
  decorateOffice(office);
  decorateSharedAreas(floor);
  hangPantrySign(floor);
  putUpDoorSigns(floor);
  dressAtrium(floor);
}

class Decorator {
  /** @param {(x: number, y: number) => {x:number,z:number}} place  turns plan positions into world positions */
  constructor(batchAt, { sheet, signs }, place) {
    this.batchAt = batchAt;
    this.sheet = sheet;
    this.signs = signs;
    this.place = place;
  }

  /** Draw around a plan position. */
  here(x, y, heading, draw) {
    const { x: wx, z: wz } = this.place(x, y);
    const batch = this.batchAt(wx, wz);
    batch.inside(wx, 0, wz, heading, () => draw(batch));
  }

  /** The same for things on the ceiling. They disappear when the camera looks down from above it. */
  overhead(x, y, heading, draw) {
    this.here(x, y, heading, (batch) => {
      batch.usualGroup = 'overhead';
      draw(batch);
      batch.usualGroup = 'solid';
    });
  }

  /** A picture on a wall. x/y is a point on the wall's middle line, `face` the way it looks. */
  picture(x, y, face, height, width, print, { frame = null, offset = 0.088, finish = 'satin', isSign = false } = {}) {
    this.here(x, y, HEADING[face], (batch) => {
      const uv = (isSign ? this.signs : this.sheet).uv(print);
      const tall = width / uv.ratio;
      if (frame) batch.box(0, height - tall / 2 - 0.035, offset - 0.004, width + 0.07, tall + 0.07, 0.03, { colour: frame, finish: 'satin', bevel: 0.008 });
      batch.panel(0, height, offset + (frame ? 0.013 : 0), width, tall, { group: isSign ? 'signs' : 'print', uv, finish });
    });
  }

  // ---- Lamps ----------------------------------------------------------------------------

  /** Soft circle of light on the floor. */
  pool(x, y, size = 2.6) {
    this.here(x, y, 0, (batch) => batch.panel(0, 0.02, 0, size, size, { facing: 'up', group: 'light', uv: { u1: 0, v1: 0, u2: 0.5, v2: 1 } }));
  }

  roundLight(x, y, size = 0.24) {
    this.overhead(x, y, 0, (batch) => {
      batch.cylinder(0, CEILING_HEIGHT - 0.035, 0, size, 0.035, { colour: '#ffffff', finish: 'satin', sides: 24 });
      batch.cylinder(0, CEILING_HEIGHT - 0.045, 0, size * 0.88, 0.012, { ...LAMP, sides: 24 });
    });
    this.pool(x, y, 3);
  }

  /** Close to the ceiling, out of the way of the camera. */
  ringLight(x, y, height = CEILING_HEIGHT - 0.13) {
    this.overhead(x, y, 0, (batch) => {
      batch.ring(0, height, 0, 0.42, 0.035, { colour: '#17181c', finish: 'satin' });
      batch.ring(0, height - 0.03, 0, 0.42, 0.02, LAMP);
      for (const angle of [0, 2.1, 4.2]) batch.bar([Math.cos(angle) * 0.42, height, Math.sin(angle) * 0.42], [Math.cos(angle) * 0.1, CEILING_HEIGHT, Math.sin(angle) * 0.1], 0.004, { colour: '#17181c', sides: 4 });
    });
    this.pool(x, y, 2.8);
  }

  yellowTile(x, y) {
    this.overhead(x, y, 0, (batch) => {
      batch.box(0, CEILING_HEIGHT - 0.05, 0, 1.0, 0.05, 1.0, { colour: '#f5b81c', finish: 'softGlow', bevel: 0.01 });
      batch.box(0, CEILING_HEIGHT - 0.06, 0, 0.8, 0.02, 0.8, { colour: '#ffd45e', finish: 'softGlow', bevel: 0.006 });
    });
  }

  /** White dome on a cord. */
  domeLight(x, y) {
    this.overhead(x, y, 0, (batch) => {
      batch.bar([0, CEILING_HEIGHT, 0], [0, 2.4, 0], 0.005, { colour: INK, sides: 4 });
      batch.turned(0, 2.12, 0, [[0.24, 0], [0.235, 0.05], [0.19, 0.17], [0.09, 0.26], [0.03, 0.29]], { colour: '#fbfaf5', finish: 'gloss', sides: 22 });
      batch.sphere(0, 2.14, 0, 0.085, LAMP);
    });
    this.pool(x, y, 2.4);
  }

  /** White glass ball on a cord. */
  globe(x, y, height, size) {
    this.overhead(x, y, 0, (batch) => {
      batch.bar([0, 2.84, 0], [0, height + size, 0], 0.005, { colour: '#17181c', sides: 4 });
      batch.sphere(0, height, 0, size, { ...LAMP, sides: 18 });
      batch.cylinder(0, height + size * 0.9, 0, 0.03, 0.05, { colour: '#17181c' });
    });
    this.pool(x, y, 2.2);
  }
}

// ---------------------------------------------------------------------------
// Lamps
// ---------------------------------------------------------------------------

function lightOffice(office) {
  const top = CEILING_HEIGHT;
  for (const x of [7.4, 9.6, 11.8, 13.5]) for (const y of [16.1, 18.0, 19.8]) office.roundLight(x, y);
  for (const [x, y] of [[12.0, 21.75], [13.6, 21.75], [7.8, 12.9], [7.8, 14.4], [10.8, 13.4], [12.9, 13.4]]) office.roundLight(x, y);
  // Air vents
  for (const [x, y] of [[8.5, 19.0], [12.6, 17.0], [9.6, 17.0]]) {
    office.overhead(x, y, 0, (batch) => {
      batch.box(0, top - 0.05, 0, 0.9, 0.05, 0.9, { colour: '#f7f7f4', finish: 'satin' });
      for (const z of [-0.3, 0.3]) batch.box(0, top - 0.058, z, 0.7, 0.015, 0.05, { colour: '#5a606b' });
      batch.box(0, top - 0.056, 0, 0.42, 0.012, 0.42, { colour: '#dcded9' });
    });
  }
  // The boss has a golden one.
  office.overhead(9.66, 22.1, 0, (batch) => {
    batch.bar([0, top, 0], [0, 2.45, 0], 0.006, { colour: '#8a5a30', sides: 5 });
    batch.turned(0, 2.2, 0, [[0.26, 0], [0.2, 0.18], [0.05, 0.26]], { colour: '#d9a441', finish: 'metal' });
    batch.cylinder(0, 2.2, 0, 0.22, 0.01, LAMP);
  });
  office.pool(9.66, 22.1, 2.8);
}

function lightSharedAreas(floor) {
  const top = CEILING_HEIGHT;
  // Main corridor: rings and yellow tiles in turn
  for (let y = 2.3; y < 44.5; y += 3.3) { floor.ringLight(0.93, y); if (y + 1.65 < 44.5) floor.yellowTile(0.93, y + 1.65); }
  // First, second and last passage on the right
  for (const x of [3.6, 6.2, 8.7]) floor.ringLight(x, 4.08);
  for (const x of [4.9, 7.45]) floor.yellowTile(x, 4.08);
  for (const x of [3.2, 6.6]) floor.ringLight(x, 27.15);
  floor.yellowTile(4.9, 27.15);
  for (const y of [22.3, 24.8]) floor.ringLight(7.55, y);
  floor.yellowTile(7.55, 23.55);
  for (const x of [3.3, 5.5]) floor.ringLight(x, 44.25);
  floor.yellowTile(4.4, 44.25);
  floor.ringLight(6.95, 43.2);

  // Reception and lobby: white domes under the wooden ceiling
  for (const [x, y] of [[3.35, -0.95], [4.15, -0.95], [4.95, -0.95], [1.5, -2.9], [8.0, -1.9], [8.3, -3.9], [8.3, -5.45], [1.0, -0.6]]) floor.domeLight(x, y);

  // Café: a black grid, a yellow band and white globes
  for (let x = 2.35; x <= 6.7; x += 0.86) floor.overhead(x, -3.93, 0, (batch) => batch.box(0, 2.84, 0, 0.05, 0.08, 3.5, { colour: '#17181c' }));
  for (let y = -5.2; y <= -2.6; y += 0.85) floor.overhead(4.5, y, 0, (batch) => batch.box(0, 2.84, 0, 5.8, 0.06, 0.05, { colour: '#17181c' }));
  floor.overhead(4.5, -2.5, 0, (batch) => batch.box(0, 2.68, 0, 5.9, 0.3, 0.16, { colour: '#f5b81c', finish: 'satin' }));
  for (const [x, y, height, size] of [[2.9, -3.55, 2.1, 0.19], [4.4, -3.55, 2.2, 0.17], [5.9, -3.55, 2.05, 0.19], [3.6, -4.5, 2.3, 0.13], [5.2, -4.6, 2.2, 0.15], [6.4, -4.3, 2.35, 0.12]]) floor.globe(x, y, height, size);

  // Shared meeting rooms
  for (const [x, y] of [[3.0, 1.95], [5.6, 1.6], [7.9, 1.6]]) floor.roundLight(x, y, 0.3);

  // Pantry, washrooms and their passage
  for (const y of [-6.75, -6.24, -5.73]) {
    floor.overhead(SERVICE_WALL, y, 0, (batch) => {
      batch.bar([0, top, 0], [0, 2.2, 0], 0.005, { colour: INK, sides: 4 });
      batch.turned(0, 1.98, 0, [[0.15, 0], [0.05, 0.2], [0.03, 0.24]], { colour: '#f5b81c', finish: 'satin' });
      batch.cylinder(0, 1.985, 0, 0.125, 0.008, LAMP);
    });
  }
  floor.pool(9.4, -6.3, 3);
  for (const [x, y] of [[11.3, -7.2], [11.3, -6.1], [12.5, -6.6], [11.0, -3.9], [13.9, -4.4], [13.9, -2.6], [11.0, 0.4], [13.9, 0.9], [13.9, -0.9], [10.4, -1.75], [11.7, -1.75]]) floor.roundLight(x, y, 0.2);

  // Copper wire lamps above the green lounge
  for (const [x, y, height] of [[1.6, 16.75, 2.05], [1.72, 17.55, 2.25]]) {
    floor.overhead(x, y, 0.4, (batch) => {
      const wire = { colour: '#d08a4f', finish: 'metal', sides: 5 };
      const ring = [0, 1, 2, 3].map((i) => [Math.cos(i * 1.571) * 0.19, height, Math.sin(i * 1.571) * 0.19]);
      for (let i = 0; i < 4; i++) for (const end of [[0, height + 0.26, 0], [0, height - 0.22, 0], ring[(i + 1) % 4]]) batch.bar(ring[i], end, 0.006, wire);
      batch.bar([0, top, 0], [0, height + 0.26, 0], 0.004, { colour: '#17181c', sides: 4 });
      batch.sphere(0, height, 0, 0.055, { ...LAMP, sides: 10 });
    });
  }
}

// ---------------------------------------------------------------------------
// Pictures and murals
// ---------------------------------------------------------------------------

function decorateOffice(office) {
  office.picture(6.15, 18.05, 'E', 1.96, 6.75, 'muralBlue');
  office.picture(12.82, 22.65, 'S', 2.02, 3.75, 'valuesWall');
  office.picture(6.15, 13.55, 'E', 2.0, 3.5, 'circuitMural');
  office.picture(9.47, 12.75, 'E', 1.62, 1.95, 'colourSquares');
  office.picture(9.47, 14.35, 'E', 1.62, 1.95, 'colourSquares');
  office.picture(9.47, 13.55, 'W', 1.7, 1.9, 'colourSquares', { frame: INK });
  ['poster1', 'poster2', 'poster4', 'poster6'].forEach((print, i) => office.picture(8.62 + i * 0.72, 20.9, 'S', 1.98, 0.62, print, { frame: INK }));
  office.picture(14.45, 17.58, 'W', 1.75, 0.6, 'poster5', { frame: INK });
  office.picture(12.9, 11.85, 'N', 1.8, 0.62, 'poster3', { frame: INK });
  office.picture(9.55, 23.1, 'S', 1.72, 0.52, 'calendar', { frame: '#8a5a30' });
  office.picture(6.83, 20.9, 'S', 2.62, 0.62, 'signExit', { offset: 0.11, finish: 'glow' });

  // Festive lights along the top of the values wall.
  office.here(12.82, 22.65, HEADING.S, (batch) => {
    const colours = ['#ff5a5f', '#f5b81c', '#3ddc84', '#58b4e8'];
    let last = null;
    for (let i = 0; i <= 26; i++) {
      const x = -1.95 + (i / 26) * 3.9;
      const y = 2.93 - Math.abs(Math.sin((i / 26) * Math.PI * 4)) * 0.13;
      if (last) batch.bar(last, [x, y, 0.11], 0.004, { colour: '#24493c', sides: 4 });
      last = [x, y, 0.11];
      batch.sphere(x, y - 0.025, 0.115, 0.022, { colour: colours[i % 4], finish: 'glow', sides: 7 });
    }
  });
}

function decorateSharedAreas(floor) {
  // Main corridor: a small gallery, and a clock that is stuck at quarter past fun
  ['art1', 'art2', 'art3', 'art4'].forEach((print, i) => floor.picture(1.85, 8.45 + i * 0.82, 'W', 1.72, 0.62, print, { frame: INK }));
  floor.picture(2.12, 20.35, 'W', 1.72, 0.7, 'art3', { frame: '#c98f56' });
  floor.picture(8.25, 22.1, 'W', 1.75, 0.66, 'poster4', { frame: '#ffffff' });
  floor.picture(0.93, 45, 'S', 1.95, 1.15, 'clockBrick');
  floor.here(0.93, 45, HEADING.S, (batch) => {
    batch.bar([0, 1.95, 0.1], [0.17, 2.1, 0.1], 0.014, { colour: INK });
    batch.bar([0, 1.95, 0.108], [0.36, 1.95, 0.108], 0.009, { colour: INK });
    batch.cylinder(0, 1.93, 0.11, 0.025, 0.04, { colour: '#c1121f', sides: 10 });
  });

  // Lobby
  floor.picture(7.7, -7.97, 'N', 1.75, 1.5, 'roundSign');
  floor.picture(8.25, -0.18, 'S', 1.95, 0.95, 'roundSign');
  floor.picture(9.75, -4.85, 'W', 1.8, 0.62, 'poster6', { frame: INK });
  floor.picture(9.75, -3.9, 'W', 1.8, 0.62, 'motto3', { frame: INK, isSign: true });
  floor.picture(12.4, -1.75, 'W', 1.75, 0.62, 'art2', { frame: '#ffffff' });

  // Meeting rooms: a screen in the big one, a poster in the small one
  floor.picture(9.75, 1.6, 'W', 1.62, 1.5, 'screenSlides', { frame: INK, finish: 'softGlow' });
  floor.picture(4.15, 1.95, 'W', 1.75, 0.66, 'motto1', { frame: INK, isSign: true });

  // Red signs above the fire extinguishers
  for (const { type, x, z, heading } of FLOORPLAN.furniture) {
    if (type !== 'extinguisher') continue;
    const uv = floor.sheet.uv('fireSign');
    const batch = floor.batchAt(x, z);
    batch.inside(x, 0, z, heading, () => batch.panel(0, 1.25, -0.115, 0.24, 0.24 / uv.ratio, { group: 'print', uv }));
  }

  // Stand-up banner in the short corridor.
  floor.here(7.12, 24.1, HEADING.E, (batch) => {
    batch.box(0, 0, 0, 0.86, 0.06, 0.24, { colour: '#c3c8ce', finish: 'metal' });
    batch.panel(0, 1.02, 0.02, 0.82, 1.88, { group: 'print', uv: floor.sheet.uv('banner') });
    batch.inside(0, 0, 0.012, Math.PI, () => batch.panel(0, 1.02, 0, 0.82, 1.88, { colour: '#e9e6dc' }));
    batch.bar([-0.42, 1.98, 0.015], [0.42, 1.98, 0.015], 0.012, { colour: '#c3c8ce', finish: 'metal' });
  });
}

/** The beam above the open front of the pantry, with its name. */
function hangPantrySign(floor) {
  const uv = floor.sheet.uv('signPantry');
  const width = (-5.4 + 7.97) * WORLD_SCALE;
  floor.overhead(SERVICE_WALL, (-5.4 - 7.97) / 2, HEADING.W, (batch) => {
    batch.box(0, 2.44, 0, width, CEILING_HEIGHT - 2.44, 0.26, { colour: '#1f9e93', finish: 'satin', bevel: 0.02 });
    batch.box(0, 2.41, 0, width, 0.04, 0.3, { colour: '#c98f56', finish: 'satin' });
    batch.box(0, 2.52, 0.14, 0.42 * uv.ratio + 0.05, 0.45, 0.03, { colour: INK, finish: 'satin' });
    batch.panel(0, 2.745, 0.157, 0.42 * uv.ratio, 0.42, { group: 'print', uv, finish: 'softGlow' });
  });
}

// ---------------------------------------------------------------------------
// Signs above doors
// ---------------------------------------------------------------------------

const DOOR_SIGNS = {
  LADIES: 'signLadies', GENTS: 'signGents', 'MEETING ROOM': 'signMeeting', 'TRAINING ROOM': 'signTraining', 324: 'sign324',
};
const SHARED_ROOM_SIGNS = { huddleDoor: 'signHuddle', conferenceDoor: 'signConference' };

function putUpDoorSigns(floor) {
  for (const door of FLOORPLAN.doors) {
    const [x, z] = [(door.x1 + door.x2) / 2, (door.z1 + door.z2) / 2];
    const heading = Math.atan2(door.x2 - door.x1, door.z2 - door.z1) - Math.PI / 2;
    const batch = floor.batchAt(x, z);
    const above = (sheet, group, print, height, sides = [0, Math.PI]) => {
      const uv = sheet.uv(print);
      for (const side of sides) {
        batch.inside(x, 0, z, heading + side, () => {
          batch.box(0, 2.62 - height / 2 - 0.02, 0.09, height * uv.ratio + 0.04, height + 0.04, 0.03, { colour: INK, finish: 'satin' });
          batch.panel(0, 2.62, 0.107, height * uv.ratio, height, { group, uv, finish: 'softGlow' });
        });
      }
    };

    if (SHARED_ROOM_SIGNS[door.id]) above(floor.signs, 'signs', SHARED_ROOM_SIGNS[door.id], 0.3);
    else if (DOOR_SIGNS[door.sign]) above(floor.sheet, 'print', DOOR_SIGNS[door.sign], door.sign === '324' ? 0.42 : 0.32);
    else if (door.id === `unit${door.unit}`) {
      // Only on the side of the corridor, and a second one that sticks out so you can read it from afar.
      const isCorridor = (side) => !isOtherOffice(zoneAt({ x: x + Math.sin(heading + side) * 0.5, z: z + Math.cos(heading + side) * 0.5 }));
      const outside = isCorridor(0) ? 0 : Math.PI;
      above(floor.signs, 'signs', `company${door.unit}`, 0.3, [outside]);
      const uv = floor.signs.uv(`company${door.unit}`);
      const half = Math.hypot(door.x2 - door.x1, door.z2 - door.z1) / 2;
      batch.inside(x, 0, z, heading + outside, () => {
        batch.inside(half + 0.12, 2.24, 0.36, Math.PI / 2, () => {
          batch.box(0, -0.12, 0, 0.62, 0.24, 0.03, { colour: INK, finish: 'satin' });
          for (const side of [0, Math.PI]) batch.inside(0, 0, 0, side, () => batch.panel(0, 0, 0.0165, 0.6, 0.6 / uv.ratio, { group: 'signs', uv, finish: 'softGlow' }));
        });
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Atrium: lift, lit art niches and the sign above the gate
// ---------------------------------------------------------------------------

function dressAtrium(world) {
  const onArc = (radius, angle) => ({ x: atrium.centre.x + radius * Math.cos(angle), z: atrium.centre.z - radius * Math.sin(angle) });
  const onOuterWall = (metres, draw, offset = 0) => {
    const angle = atrium.gateAngle - (metres * 1.25) / atrium.outer;
    const { x, z } = onArc(atrium.outer - offset, angle);
    const batch = world.batchAt(x, z);
    // Facing the middle of the circle.
    batch.inside(x, 0, z, angle - Math.PI / 2, () => draw(batch));
  };

  // Company sign above the open gate
  onOuterWall(0, (batch) => {
    batch.box(0, 2.45, 0, 2.5, 0.55, 0.16, { colour: '#f3f1ea', finish: 'satin' });
    batch.panel(0, 2.72, 0.085, 1.25, 0.5, { group: 'print', uv: world.sheet.uv('receptionLogo'), finish: 'softGlow' });
    for (const x of [-1, 1]) batch.box(x * 1.18, 0, 0, 0.07, 2.45, 0.1, { colour: '#aeb4bb', finish: 'metal' });
    // Yellow and black tape on the threshold
    for (let i = 0; i < 14; i++) batch.box(-1.05 + i * 0.162, 0.004, 0.24, 0.081, 0.004, 0.07, { colour: i % 2 ? '#17181c' : '#f5b81c', bevel: 0 });
    // The two glass doors stand open.
    for (const side of [-1, 1]) {
      batch.inside(side * 1.12, 0, 0.02, side * -1.45, () => {
        batch.panel(side * -0.52, 1.18, 0, 1.0, 2.26, { group: 'glass:orangeDotsClear', uv: { u1: 0, v1: 0, u2: 0.7, v2: 1.5 } });
        batch.box(side * -0.52, 0.02, 0, 1.02, 0.09, 0.03, { colour: '#aeb4bb', finish: 'metal' });
        batch.box(side * -0.52, 2.27, 0, 1.02, 0.07, 0.03, { colour: '#aeb4bb', finish: 'metal' });
        batch.bar([side * -0.92, 0.75, 0.05], [side * -0.92, 1.5, 0.05], 0.016, { colour: '#c3c8ce', finish: 'metal' });
      });
    }
  });

  // Lit niches with art in the wooden panels
  for (const [metres, print] of [[5.25, 'art1'], [2.6, 'art4'], [-2.4, 'art2']]) {
    onOuterWall(metres, (batch) => {
      batch.box(0, 0.98, 0.1, 0.74, 0.98, 0.05, { colour: '#6f4326', finish: 'satin' });
      batch.panel(0, 1.46, 0.128, 0.6, 0.6, { group: 'print', uv: world.sheet.uv(print), finish: 'softGlow' });
      batch.box(0, 1.88, 0.14, 0.6, 0.025, 0.04, { ...LAMP, bevel: 0.004 });
    });
  }

  // Lift doors at the end of the corridor
  const liftAngle = atrium.start;
  const { x, z } = onArc((atrium.inner + atrium.outer) / 2, liftAngle);
  const batch = world.batchAt(x, z);
  batch.inside(x, 0, z, liftAngle + Math.PI, () => {
    batch.box(0, 0, 0.09, 1.7, 2.35, 0.06, { colour: '#3a3e46', finish: 'satin' });
    for (const side of [-1, 1]) batch.box(side * 0.37, 0.02, 0.12, 0.72, 2.2, 0.04, { colour: '#c3c8ce', finish: 'metal', bevel: 0.012 });
    batch.panel(1.12, 1.25, 0.09, 0.2, 0.37, { group: 'print', uv: world.sheet.uv('liftPanel'), finish: 'softGlow' });
  });

  // Small ceiling lights along the curve
  for (let angle = atrium.start + 0.12; angle < atrium.end; angle += 0.19) {
    const spot = onArc((atrium.inner + atrium.outer) / 2, angle);
    const lamp = world.batchAt(spot.x, spot.z);
    lamp.cylinder(spot.x, CEILING_HEIGHT - 0.02, spot.z, 0.13, 0.02, { ...LAMP, sides: 16, group: 'overhead' });
    lamp.panel(spot.x, 0.02, spot.z, 2.6, 2.6, { facing: 'up', group: 'light', uv: { u1: 0, v1: 0, u2: 0.5, v2: 1 } });
  }
}

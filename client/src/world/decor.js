import { FLOORPLAN, HEADING, at } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';

const { atrium } = FLOORPLAN;
const LAMP = { colour: '#fff6e0', finish: 'glow' };

/** Lamps, pictures, signs and everything else that hangs on walls and ceilings. */
export function buildDecor(batchAt, sheet) {
  const world = new Decorator(batchAt, sheet);
  hangLamps(world);
  hangPictures(world);
  putUpSigns(world);
  dressAtrium(world);
}

class Decorator {
  constructor(batchAt, sheet) {
    this.batchAt = batchAt;
    this.sheet = sheet;
  }

  /** Draw around a plan position. */
  here(x, y, heading, draw) {
    const { x: wx, z: wz } = at(x, y);
    const batch = this.batchAt(wx, wz);
    batch.inside(wx, 0, wz, heading, () => draw(batch));
  }

  /** Soft circle of light on the floor. */
  pool(x, y, size = 2.6) {
    this.here(x, y, 0, (batch) => batch.panel(0, 0.02, 0, size, size, { facing: 'up', group: 'light', uv: { u1: 0, v1: 0, u2: 0.5, v2: 1 } }));
  }

  /** A picture on a wall. x/y is a point on the wall's middle line, `face` the way it looks. */
  picture(x, y, face, height, width, print, { frame = null, offset = 0.088, finish = 'satin' } = {}) {
    this.here(x, y, HEADING[face], (batch) => {
      const uv = this.sheet.uv(print);
      const tall = width / uv.ratio;
      if (frame) batch.box(0, height - tall / 2 - 0.035, offset - 0.004, width + 0.07, tall + 0.07, 0.03, { colour: frame, finish: 'satin', bevel: 0.008 });
      batch.panel(0, height, offset + (frame ? 0.013 : 0), width, tall, { group: 'print', uv, finish });
    });
  }
}

// ---------------------------------------------------------------------------
// Lamps
// ---------------------------------------------------------------------------

function hangLamps(office) {
  const top = CEILING_HEIGHT;
  // Everything up here disappears when the camera looks down from above the ceiling.
  const world = {
    pool: (...place) => office.pool(...place),
    here: (x, y, heading, draw) => office.here(x, y, heading, (batch) => {
      batch.usualGroup = 'overhead';
      draw(batch);
      batch.usualGroup = 'solid';
    }),
  };
  const roundLight = (x, y, size = 0.24) => {
    world.here(x, y, 0, (batch) => {
      batch.cylinder(0, top - 0.035, 0, size, 0.035, { colour: '#ffffff', finish: 'satin', sides: 24 });
      batch.cylinder(0, top - 0.045, 0, size * 0.88, 0.012, { ...LAMP, sides: 24 });
    });
    world.pool(x, y, 3);
  };
  const ringLight = (x, y, height = 2.62) => {
    world.here(x, y, 0, (batch) => {
      batch.ring(0, height, 0, 0.42, 0.035, { colour: '#17181c', finish: 'satin' });
      batch.ring(0, height - 0.03, 0, 0.42, 0.02, LAMP);
      for (const angle of [0, 2.1, 4.2]) batch.bar([Math.cos(angle) * 0.42, height, Math.sin(angle) * 0.42], [Math.cos(angle) * 0.1, top, Math.sin(angle) * 0.1], 0.004, { colour: '#17181c', sides: 4 });
    });
    world.pool(x, y, 2.8);
  };
  const yellowTile = (x, y) => world.here(x, y, 0, (batch) => {
    batch.box(0, top - 0.05, 0, 1.0, 0.05, 1.0, { colour: '#f5b81c', finish: 'softGlow', bevel: 0.01 });
    batch.box(0, top - 0.06, 0, 0.8, 0.02, 0.8, { colour: '#ffd45e', finish: 'softGlow', bevel: 0.006 });
  });

  // Office 324 and its rooms
  for (const x of [7.4, 9.6, 11.8, 13.5]) for (const y of [16.1, 18.0, 19.8]) roundLight(x, y);
  for (const [x, y] of [[12.0, 21.75], [13.6, 21.75], [7.8, 12.9], [7.8, 14.4], [10.8, 13.4], [12.9, 13.4]]) roundLight(x, y);
  for (const [x, y] of [[8.5, 19.0], [12.6, 17.0], [9.6, 17.0]]) {
    world.here(x, y, 0, (batch) => {
      batch.box(0, top - 0.05, 0, 0.9, 0.05, 0.9, { colour: '#f7f7f4', finish: 'satin' });
      for (const z of [-0.3, 0.3]) batch.box(0, top - 0.058, z, 0.7, 0.015, 0.05, { colour: '#5a606b' });
      batch.box(0, top - 0.056, 0, 0.42, 0.012, 0.42, { colour: '#dcded9' });
    });
  }
  world.here(9.66, 22.1, 0, (batch) => {
    batch.bar([0, top, 0], [0, 2.45, 0], 0.006, { colour: '#8a5a30', sides: 5 });
    batch.turned(0, 2.2, 0, [[0.26, 0], [0.2, 0.18], [0.05, 0.26]], { colour: '#d9a441', finish: 'metal' });
    batch.cylinder(0, 2.2, 0, 0.22, 0.01, LAMP);
  });
  world.pool(9.66, 22.1, 2.8);

  // Corridors
  for (let y = 1.4; y < 43.5; y += 3.3) { ringLight(0.93, y); if (y + 1.65 < 43.5) yellowTile(0.93, y + 1.65); }
  for (const x of [3.2, 6.4]) ringLight(x, 27.15);
  yellowTile(4.8, 27.15);
  for (const y of [22.3, 24.8]) ringLight(6.75, y);
  yellowTile(6.75, 23.55);
  roundLight(3.6, 4.8);

  // Reception: white domes under the wooden ceiling
  for (const [x, y] of [[-1.05, -1.0], [-1.05, -1.7], [-1.05, -2.4], [-3.4, -1.9], [1.3, -2.9], [2.9, -2.6]]) {
    world.here(x, y, 0, (batch) => {
      batch.bar([0, top, 0], [0, 2.4, 0], 0.005, { colour: '#23262d', sides: 4 });
      batch.turned(0, 2.12, 0, [[0.24, 0], [0.235, 0.05], [0.19, 0.17], [0.09, 0.26], [0.03, 0.29]], { colour: '#fbfaf5', finish: 'gloss', sides: 22 });
      batch.sphere(0, 2.14, 0, 0.085, LAMP);
    });
    world.pool(x, y, 2.4);
  }

  // Café: a black grid, a yellow band and white globes
  for (let x = -3.2; x <= 3.4; x += 1.1) world.here(x, -6.1, 0, (batch) => batch.box(0, 2.84, 0, 0.05, 0.08, 4.55, { colour: '#17181c' }));
  for (let y = -7.7; y <= -4.5; y += 0.8) world.here(0, y, 0, (batch) => batch.box(0, 2.84, 0, 8.6, 0.06, 0.05, { colour: '#17181c' }));
  world.here(0, -4.3, 0, (batch) => batch.box(0, 2.68, 0, 9.0, 0.3, 0.16, { colour: '#f5b81c', finish: 'satin' }));
  for (const [x, y, height, size] of [[-1.75, -5.2, 2.05, 0.17], [1.35, -5.35, 2.2, 0.2], [-1.75, -6.95, 2.2, 0.2], [0.2, -6.5, 1.95, 0.15], [2.3, -7.1, 2.1, 0.17], [-0.3, -5.0, 2.3, 0.13], [0.6, -7.2, 2.35, 0.13]]) {
    world.here(x, y, 0, (batch) => {
      batch.bar([0, 2.84, 0], [0, height + size, 0], 0.005, { colour: '#17181c', sides: 4 });
      batch.sphere(0, height, 0, size, { ...LAMP, sides: 18 });
      batch.cylinder(0, height + size * 0.9, 0, 0.03, 0.05, { colour: '#17181c' });
    });
    world.pool(x, y, 2.2);
  }

  // Pantry, washrooms and their passage
  for (const x of [5.45, 5.85, 6.25]) {
    world.here(x, -5.95, 0, (batch) => {
      batch.bar([0, top, 0], [0, 2.2, 0], 0.005, { colour: '#23262d', sides: 4 });
      batch.turned(0, 1.98, 0, [[0.15, 0], [0.05, 0.2], [0.03, 0.24]], { colour: '#f5b81c', finish: 'satin' });
      batch.cylinder(0, 1.985, 0, 0.125, 0.008, LAMP);
    });
  }
  world.pool(5.85, -5.95, 3.2);
  for (const [x, y] of [[4.7, -6.9], [7.1, -7.0], [7.0, -5.0], [9.6, -5.2], [11.2, -5.3], [10.5, -7.2], [7.3, -1.6], [9.0, -1.2], [5.2, -3.45], [8.0, -3.45], [10.8, -3.45]]) roundLight(x, y, 0.2);

  // Copper wire lamps above the green lounge
  for (const [x, y, height] of [[1.6, 16.75, 2.05], [1.72, 17.55, 2.25]]) {
    world.here(x, y, 0.4, (batch) => {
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

function hangPictures(world) {
  world.picture(6.15, 18.05, 'E', 1.96, 6.75, 'muralBlue');
  world.picture(12.82, 22.65, 'S', 2.02, 3.75, 'valuesWall');
  world.picture(6.15, 13.55, 'E', 2.0, 3.5, 'circuitMural');
  world.picture(9.47, 12.75, 'E', 1.62, 1.95, 'colourSquares');
  world.picture(9.47, 14.35, 'E', 1.62, 1.95, 'colourSquares');
  world.picture(9.47, 13.55, 'W', 1.7, 1.9, 'colourSquares', { frame: '#23262d' });

  ['poster1', 'poster2', 'poster4', 'poster6'].forEach((print, i) => world.picture(8.62 + i * 0.72, 20.9, 'S', 1.98, 0.62, print, { frame: '#23262d' }));
  ['art1', 'art2', 'art3', 'art4'].forEach((print, i) => world.picture(1.85, 9.75 + i * 0.86, 'W', 1.72, 0.62, print, { frame: '#23262d' }));
  world.picture(14.45, 17.58, 'W', 1.75, 0.6, 'poster5', { frame: '#23262d' });
  world.picture(12.9, 11.85, 'N', 1.8, 0.62, 'poster3', { frame: '#23262d' });
  world.picture(7.45, 23.5, 'W', 1.75, 0.72, 'poster4', { frame: '#ffffff' });
  world.picture(9.55, 23.1, 'S', 1.72, 0.52, 'calendar', { frame: '#8a5a30' });
  world.picture(2.12, 20.35, 'W', 1.72, 0.7, 'art3', { frame: '#c98f56' });

  world.picture(0, -8, 'N', 1.75, 1.5, 'roundSign');
  world.picture(-2.3, -0.4, 'S', 1.95, 0.95, 'roundSign');
  world.picture(3.7, -2.15, 'W', 1.8, 0.62, 'poster6', { frame: '#23262d' });
  world.picture(5.0, -2.7, 'S', 1.75, 0.62, 'art2', { frame: '#ffffff' });

  // Big clock on the brick wall, stuck at quarter past fun.
  world.picture(0.93, 44, 'S', 1.95, 1.15, 'clockBrick');
  world.here(0.93, 44, HEADING.S, (batch) => {
    batch.bar([0, 1.95, 0.1], [0.17, 2.1, 0.1], 0.014, { colour: '#23262d' });
    batch.bar([0, 1.95, 0.108], [0.36, 1.95, 0.108], 0.009, { colour: '#23262d' });
    batch.cylinder(0, 1.93, 0.11, 0.025, 0.04, { colour: '#c1121f', sides: 10 });
  });

  // Festive lights along the top of the values wall.
  world.here(12.82, 22.65, HEADING.S, (batch) => {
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

// ---------------------------------------------------------------------------
// Signs
// ---------------------------------------------------------------------------

const DOOR_SIGNS = {
  PANTRY: 'signPantry', LADIES: 'signLadies', GENTS: 'signGents', STAIRS: 'signStairs', 'MEETING ROOM': 'signMeeting', 'TRAINING ROOM': 'signTraining', 324: 'sign324',
};

function putUpSigns(world) {
  for (const door of FLOORPLAN.doors) {
    const print = DOOR_SIGNS[door.sign];
    if (!print) continue;
    const [x, z] = [(door.x1 + door.x2) / 2, (door.z1 + door.z2) / 2];
    const heading = Math.atan2(door.x2 - door.x1, door.z2 - door.z1) - Math.PI / 2;
    const batch = world.batchAt(x, z);
    const uv = world.sheet.uv(print);
    const height = print === 'sign324' ? 0.42 : 0.32;
    for (const side of [0, Math.PI]) {
      batch.inside(x, 0, z, heading + side, () => {
        batch.box(0, 2.62 - height / 2 - 0.02, 0.09, height * uv.ratio + 0.04, height + 0.04, 0.03, { colour: '#23262d', finish: 'satin' });
        batch.panel(0, 2.62, 0.107, height * uv.ratio, height, { group: 'print', uv, finish: 'softGlow' });
      });
    }
  }
  world.picture(6.83, 20.9, 'S', 2.62, 0.62, 'signExit', { offset: 0.11, finish: 'glow' });

  // Red signs above the fire extinguishers.
  for (const [x, y, face] of [[0, 1.3, 'E'], [0, 9.45, 'E'], [0, 18.15, 'E'], [0, 27.6, 'E'], [0, 34.9, 'E'], [1.85, 43.7, 'W'], [7.45, 21.35, 'W'], [3.7, -7.2, 'W']]) world.picture(x, y, face, 1.25, 0.24, 'fireSign');

  // Stand-up banner in the short corridor.
  world.here(6.32, 24.1, HEADING.E, (batch) => {
    batch.box(0, 0, 0, 0.86, 0.06, 0.24, { colour: '#c3c8ce', finish: 'metal' });
    batch.panel(0, 1.02, 0.02, 0.82, 1.88, { group: 'print', uv: world.sheet.uv('banner') });
    batch.inside(0, 0, 0.012, Math.PI, () => batch.panel(0, 1.02, 0, 0.82, 1.88, { colour: '#e9e6dc' }));
    batch.bar([-0.42, 1.98, 0.015], [0.42, 1.98, 0.015], 0.012, { colour: '#c3c8ce', finish: 'metal' });
  });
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
  for (let angle = -0.4; angle < 0.6; angle += 0.13) {
    const spot = onArc((atrium.inner + atrium.outer) / 2, angle);
    const lamp = world.batchAt(spot.x, spot.z);
    lamp.cylinder(spot.x, CEILING_HEIGHT - 0.02, spot.z, 0.13, 0.02, { ...LAMP, sides: 16, group: 'overhead' });
    lamp.panel(spot.x, 0.02, spot.z, 2.6, 2.6, { facing: 'up', group: 'light', uv: { u1: 0, v1: 0, u2: 0.5, v2: 1 } });
  }
}

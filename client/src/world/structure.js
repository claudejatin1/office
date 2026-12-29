import * as THREE from 'three';
import { FLOORPLAN, at, zoneAt } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';
import { SURFACES } from './surfaces.js';

const FRAME = '#20232a';
const { atrium } = FLOORPLAN;

/** How each wall look is built. `surface` is a texture, otherwise it is painted. */
const LOOKS = {
  white: { colour: '#f3f1ea' },
  cream: { colour: '#efe2c4' },
  wood: { surface: 'wood' },
  darkGreen: { colour: '#24493c' },
  lift: { colour: '#b9bec5', finish: 'brushed' },
  greenGrass: { surface: 'grass', skirting: '#f3f1ea' },
  pantry: { colour: '#f6efdd' },
  tiles: { surface: 'wallTile' },
  skyBlue: { colour: '#8fcdf0' },
  whiteCupboard: { colour: '#fafaf7', finish: 'satin' },
  brick: { surface: 'brick' },
  twoTone: { colour: '#eadbbd', lower: '#7fb2cf', lowerHeight: 1.05 },
  woodSlats: { surface: 'woodSlats' },
  yellow: { colour: '#f5b81c', finish: 'satin' },
  softGrey: { colour: '#cfd3d7' },
  glossGrey: { colour: '#9fa7b0', finish: 'gloss' },
  frameWall: { colour: '#93a5b8' },
  royalBlue: { colour: '#2150c4', lower: '#f4f3ee', lowerHeight: 0.98 },
  valuesBlue: { colour: '#2150c4' },
  cabin: { colour: '#eef0ef' },
  colourSquares: { colour: '#f4f1ea' },
};

/** Rooms that decide for themselves how the walls look on their side. */
const ROOM_LOOKS = {
  pantry: { colour: '#fbf3df', lowerSurface: 'pantryTile', lowerHeight: 1.55 },
  ladies: { surface: 'wallTile', band: '#d96c98' },
  gents: { surface: 'wallTile', band: '#3f86c4' },
  bossCabin: { colour: '#e8dcc3', lowerSurface: 'wood', lowerHeight: 1.0 },
  washroomPassage: { colour: '#f4efe2', lower: '#1f9e93', lowerHeight: 0.95 },
};

/** Floors, ceilings and walls. */
export function buildStructure(batchAt) {
  buildFloors(batchAt);
  buildCeilings(batchAt);
  for (const wall of FLOORPLAN.walls) buildWall(batchAt((wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2), wall);
}

// ---------------------------------------------------------------------------
// Floors and ceilings
// ---------------------------------------------------------------------------

const arc = (radius, fromDegrees, toDegrees, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = ((fromDegrees + ((toDegrees - fromDegrees) * i) / pieces) * Math.PI) / 180;
    return { x: atrium.centre.x + radius * Math.cos(angle), z: atrium.centre.z - radius * Math.sin(angle) };
  });
const rect = (x1, y1, x2, y2) => [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)];
const plan = (...points) => points.map(([x, y]) => at(x, y));

/** A flat area with any outline. The texture is laid out in real metres. */
function area(batch, outline, height, { surface = null, colour = '#ffffff', facing = 'up', kind = 'floor', finish = 'matte', turn = false }) {
  const contour = outline.map(({ x, z }) => new THREE.Vector2(x, -z));
  const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
  const size = surface ? SURFACES[surface].metres : 1;
  const isUp = facing === 'up';
  batch.add({
    positions: outline.flatMap(({ x, z }) => [x, height, z]),
    normals: outline.flatMap(() => [0, isUp ? 1 : -1, 0]),
    uvs: outline.flatMap(({ x, z }) => (turn ? [-z / size, x / size] : [x / size, -z / size])),
    indices: triangles.flatMap(([a, b, c]) => (isUp ? orient(outline, a, b, c) : orient(outline, a, b, c).reverse())),
  }, { group: surface ? `${kind}:${surface}` : 'solid', colour, finish });
}

/** Make sure the triangle can be seen from above. */
function orient(points, a, b, c) {
  const [p, q, r] = [points[a], points[b], points[c]];
  const cross = (q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z);
  return cross > 0 ? [a, b, c] : [a, c, b];
}

const middle = (outline) => outline.reduce((sum, { x, z }) => ({ x: sum.x + x / outline.length, z: sum.z + z / outline.length }), { x: 0, z: 0 });

const LOBBY = [...arc(atrium.outer, 19.2, 36, 6), ...plan([0, -0.4], [1.85, -0.4], [1.85, -1.6], [3.7, -1.6], [3.7, -4.25])];
const CAFE = [...arc(atrium.outer, 4.3, 19.2, 5), ...plan([3.7, -4.25], [3.7, -8])];
const OFFICE_FLOOR = [rect(6.15, 11.85, 14.45, 20.9), rect(11.2, 20.9, 14.45, 22.65)];
const CABIN = rect(8.1, 20.9, 11.2, 23.1);
const CORRIDORS = [
  rect(0, -0.4, 1.85, 11.2), rect(0, 11.2, 1.85, 22.4), rect(0, 22.4, 1.85, 33.2), rect(0, 33.2, 1.85, 44),
  rect(-1.0, 10.5, 0, 12.6), rect(1.85, 4.2, 5.4, 5.4), rect(1.85, 15.9, 2.12, 21.65),
  rect(1.85, 26, 7.45, 28.3), rect(1.85, 28.3, 2.42, 35.4), rect(1.85, 35.4, 3.0, 37.6), rect(6.05, 20.9, 7.45, 26),
];

function buildFloors(batchAt) {
  const floor = (outline, surface, options = {}) => {
    const centre = middle(outline);
    // Light stone is toned down a little, otherwise it glares under the lamps.
    area(batchAt(centre.x, centre.z), outline, options.height ?? 0, { surface, colour: '#dcd8d0', ...options });
  };
  // Curved atrium: tiles, a black granite edge and the brown threshold at the gate.
  floor([...arc(atrium.inner + 0.35, -26, 36, 22), ...arc(atrium.outer, 36, -26, 22)], 'beigeTile');
  floor([...arc(atrium.inner - 0.25, -26, 36, 22), ...arc(atrium.inner + 0.35, 36, -26, 22)], null, { colour: '#1d1f24', finish: 'gloss' });
  floor([...arc(atrium.outer - 0.2, 17.2, 24.8, 4), ...arc(atrium.outer + 0.5, 24.8, 17.2, 4)], null, { colour: '#5e3f2a', height: 0.004, finish: 'gloss' });

  floor(LOBBY, 'marble');
  floor(CAFE, 'cafePattern');
  for (const outline of CORRIDORS) floor(outline, 'marble');
  floor(rect(3.7, -4.2, 12.1, -2.7), 'marble');
  floor(rect(3.7, -8, 8.2, -4.2), 'terrazzo');
  floor(rect(8.2, -8, 12.1, -4.2), 'ladiesTile');
  floor(rect(6.2, -2.7, 10, 1), 'gentsTile');
  for (const outline of OFFICE_FLOOR) floor(outline, 'carpet');
  floor(CABIN, 'carpet', { colour: '#b9a48f' });
  floor(rect(9.0, 21.35, 11.0, 22.95), null, { colour: '#8c2f39', height: 0.006 });
  floor(rect(9.08, 21.43, 10.92, 22.87), null, { colour: '#d9a441', height: 0.008 });
  floor(rect(9.14, 21.49, 10.86, 22.81), null, { colour: '#8c2f39', height: 0.01 });

  // The two dark marble strips that run along the main corridor.
  for (const [x1, x2] of [[0.2, 0.42], [1.43, 1.65]]) {
    for (const [y1, y2] of [[-0.4, 14], [14, 29], [29, 44]]) floor(rect(x1, y1, x2, y2), 'marble', { colour: '#5b3d2b', height: 0.003 });
  }
  // Green artificial grass beside the wave partition.
  floor(rect(1.3, 16.1, 2.1, 18.35), 'carpet', { colour: '#5fae3f', height: 0.012 });
}

function buildCeilings(batchAt) {
  const ceiling = (outline, surface, colour = '#ffffff', height = CEILING_HEIGHT, turn = false) => {
    const centre = middle(outline);
    area(batchAt(centre.x, centre.z), outline, height, { surface, colour, facing: 'down', kind: 'ceiling', turn });
  };
  ceiling([...arc(atrium.inner - 0.3, -26, 36, 22), ...arc(atrium.outer, 36, -26, 22)], 'ceilingGrid', '#fffaf0');
  ceiling(LOBBY, 'woodSlats', '#ffffff', CEILING_HEIGHT, true);
  ceiling(CAFE, 'darkCeiling');
  for (const outline of CORRIDORS) ceiling(outline, 'darkCeiling');
  ceiling(rect(3.7, -4.2, 12.1, -2.7), 'ceilingGrid');
  ceiling(rect(3.7, -8, 8.2, -4.2), 'ceilingGrid');
  ceiling(rect(8.2, -8, 12.1, -4.2), 'ceilingGrid', '#fff5f8');
  ceiling(rect(6.2, -2.7, 10, 1), 'ceilingGrid', '#f3f9ff');
  for (const outline of OFFICE_FLOOR) ceiling(outline, 'ceilingGrid');
  ceiling(CABIN, 'ceilingGrid', '#fff6e6');
}

// ---------------------------------------------------------------------------
// Walls
// ---------------------------------------------------------------------------

/** Darker near the floor and the ceiling, as in a real room. */
const shadeAt = (height, top) => (height < 0.02 ? 0.6 : height < 0.16 ? 0.78 : height > top - 0.05 ? 0.8 : 1);

function buildWall(batch, wall) {
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
  const [cx, cz] = [(wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2];
  // Local coordinates: the wall runs along x, its two faces look towards +z and -z.
  batch.inside(cx, 0, cz, heading, () => {
    switch (wall.kind) {
      case 'rail': buildRail(batch, length); break;
      case 'slats': buildWhiteSlats(batch, length); break;
      case 'wave': buildWave(batch, length); break;
      case 'window': buildWindow(batch, length, wall); break;
      case 'glass':
      case 'frosted': buildGlassWall(batch, length, wall); break;
      default: buildSolidWall(batch, length, wall, heading, cx, cz);
    }
  });
}

function buildSolidWall(batch, length, wall, heading, cx, cz) {
  const half = wall.half;
  for (const side of [1, -1]) {
    const turned = side === 1 ? 0 : Math.PI;
    const direction = heading + turned;
    const zone = zoneAt({ x: cx + Math.sin(direction) * 0.4, z: cz + Math.cos(direction) * 0.4 });
    // Nobody can walk behind an outer wall. Leaving that side out lets the camera look in.
    if (!zone) continue;
    const look = ROOM_LOOKS[zone.id] ?? LOOKS[wall.look];
    batch.inside(0, 0, 0, turned, () => {
      wallFace(batch, length + half * 2, half, look);
      floorShade(batch, length, half);
    });
  }
  // Ends and top, seen when a wall stands free or the camera looks from above.
  const colour = '#7d7a73';
  for (const end of [1, -1]) batch.inside((length / 2 + half) * end, 0, 0, (Math.PI / 2) * end, () => batch.panel(0, wall.height / 2, 0, half * 2, wall.height, { colour: LOOKS[wall.look]?.colour ?? '#e9e4d8' }));
  batch.panel(0, wall.height, 0, length + half * 2, half * 2, { facing: 'up', colour });
}

/** The floor is a little darker along a wall. */
function floorShade(batch, length, offset) {
  batch.panel(0, 0.012, offset + 0.22, length, 0.44, { facing: 'up', group: 'shade', uv: { u1: 0.52, v1: 1, u2: 0.98, v2: 0 } });
}

function wallFace(batch, length, offset, look) {
  const top = CEILING_HEIGHT;
  const lower = look.lowerHeight ?? 0;
  if (lower > 0) wallPiece(batch, length, offset + 0.012, 0, lower, look.lowerSurface ?? null, look.lower ?? '#ffffff', look.finish);
  wallPiece(batch, length, offset, lower, top, look.surface ?? null, look.surface ? '#ffffff' : look.colour, look.finish);
  if (lower > 0) batch.box(0, lower - 0.02, offset + 0.014, length, 0.05, 0.03, { colour: look.lowerSurface === 'wood' ? '#8a5a30' : '#ffffff', finish: 'satin', bevel: 0.008 });
  if (look.band) batch.box(0, 1.62, offset + 0.006, length, 0.1, 0.016, { colour: look.band, finish: 'gloss', bevel: 0.004 });
  batch.box(0, 0, offset + 0.008, length, 0.09, 0.024, { colour: look.skirting ?? '#3a3d45', finish: 'satin', bevel: 0.006 });
}

function wallPiece(batch, length, offset, from, to, surface, colour, finish) {
  const rows = [from, from + 0.15, from + 0.5, to - 0.45, to].filter((value, i, all) => i === 0 || value > all[i - 1] + 0.01);
  const size = surface ? SURFACES[surface].metres : 1;
  const w = length / 2;
  const shape = { positions: [], normals: [], uvs: [], shades: [], indices: [] };
  rows.forEach((y, row) => {
    for (const x of [-w, w]) {
      shape.positions.push(x, y, offset);
      shape.normals.push(0, 0, 1);
      shape.uvs.push((x + w) / size, y / size);
      shape.shades.push(from > 0.1 && row === 0 ? 0.95 : shadeAt(y, CEILING_HEIGHT));
    }
    if (row > 0) { const a = (row - 1) * 2; shape.indices.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  });
  batch.add(shape, { group: surface ? `wall:${surface}` : 'solid', colour, finish });
}

/** Office fronts: black frames with patterned film on the glass. */
function buildGlassWall(batch, length, wall) {
  const isSeeThrough = wall.kind === 'glass';
  const top = CEILING_HEIGHT;
  const panes = Math.max(1, Math.round(length / 1.45));
  const width = length / panes;
  const frame = { colour: FRAME, finish: 'satin', bevel: 0.008 };
  if (isSeeThrough) {
    batch.panel(0, 1.22, 0, length, 2.4, { group: `glass:${wall.look}Clear`, uv: { u1: 0, v1: 0, u2: length / 1.5, v2: 1.6 } });
    batch.box(0, 0, 0, length, 0.07, 0.07, { colour: '#aeb4bb', finish: 'metal' });
    batch.box(0, 2.42, 0, length + 0.06, 0.1, 0.09, { colour: '#aeb4bb', finish: 'metal' });
    batch.box(0, 2.52, 0, length + 0.06, top - 2.52, 0.12, { colour: '#f3f1ea' });
    return;
  }
  const surface = wall.look;
  const size = SURFACES[surface].metres;
  for (const side of [0, Math.PI]) {
    batch.inside(0, 0, 0, side, () => {
      const shape = { positions: [], normals: [], uvs: [], shades: [], indices: [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4] };
      for (const y of [0.1, 0.6, 2.62]) for (const x of [-length / 2, length / 2]) { shape.positions.push(x, y, 0.02); shape.normals.push(0, 0, 1); shape.uvs.push(x / size, y / size); shape.shades.push(y < 0.2 ? 0.7 : 1); }
      batch.add(shape, { group: `wall:${surface}` });
      floorShade(batch, length, 0.05);
    });
  }
  batch.box(0, 0, 0, length + 0.05, 0.12, 0.09, frame);
  batch.box(0, 2.6, 0, length + 0.05, 0.08, 0.09, frame);
  batch.box(0, 2.68, 0, length + 0.05, top - 2.68, 0.08, { colour: '#3a3e46' });
  for (let i = 0; i <= panes; i++) batch.box(-length / 2 + i * width, 0, 0, 0.06, 2.68, 0.09, frame);
}

function buildWindow(batch, length, wall) {
  const top = CEILING_HEIGHT;
  // The room is on the west side of the only window wall.
  const inside = wall.x1 === wall.x2 ? 1 : -1;
  const panes = Math.max(1, Math.round(length / 1.5));
  const width = length / panes;
  const white = { colour: '#f7f7f4', finish: 'satin' };
  batch.box(0, 0, 0, length + 0.1, 0.74, 0.16, { colour: '#eceae4' });
  batch.box(0, 2.66, 0, length + 0.1, top - 2.66, 0.16, { colour: '#f3f1ea' });
  batch.panel(0, 1.7, 0, length, 1.94, { group: 'glass' });
  for (let i = 0; i <= panes; i++) batch.box(-length / 2 + i * width, 0.72, 0, 0.07, 1.96, 0.1, white);
  batch.box(0, 0.72, 0, length, 0.05, 0.12, white);
  for (let i = 0; i < panes; i++) {
    const drop = [0.42, 0.7, 0.35, 0.95, 0.5][i % 5];
    const x = -length / 2 + (i + 0.5) * width;
    batch.box(x, 2.66 - drop, -0.09 * inside, width * 0.93, drop, 0.012, { colour: '#e6e2d6', finish: 'fabric', bevel: 0.002 });
    batch.cylinder(x, 2.655 - drop, -0.09 * inside, 0.014, 0.012, { colour: '#b9b4a6', sides: 6 });
  }
}

function buildRail(batch, length) {
  batch.bar([-length / 2 - 0.02, 1.08, 0], [length / 2 + 0.02, 1.08, 0], 0.032, { colour: '#c8cdd3', finish: 'metal', sides: 8 });
  batch.box(length / 2, 0, 0, 0.035, 1.06, 0.035, { colour: '#c8cdd3', finish: 'metal' });
  batch.panel(0, 0.53, 0, length, 0.86, { group: 'glass:frost' });
}

/** Tall white fins behind the reception desk. */
function buildWhiteSlats(batch, length) {
  const count = Math.floor(length / 0.14);
  for (let i = 0; i <= count; i++) {
    batch.box(-length / 2 + (i / count) * length, 0, 0, 0.045, CEILING_HEIGHT, 0.12, { colour: '#fbfaf5', finish: 'satin' });
  }
}

/** Free-standing black partition with a wavy top. */
function buildWave(batch, length) {
  const pieces = 20;
  for (let i = 0; i < pieces; i++) {
    const x = -length / 2 + ((i + 0.5) / pieces) * length;
    const height = 1.55 + Math.sin((i / (pieces - 1)) * Math.PI * 1.6) * 0.22;
    batch.box(x, 0, 0, length / pieces + 0.004, height, 0.07, { colour: '#1c1e23', finish: 'satin', bevel: 0.004 });
  }
}

// ---------------------------------------------------------------------------
// Atrium backdrop and the view from the windows
// ---------------------------------------------------------------------------

export function buildSurroundings(batch, sheet) {
  // The far side of the round atrium with more floors above and below.
  const ring = (radius, y1, y2, colour, finish = 'matte') => {
    const points = arc(radius, 38, 332, 40);
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const normal = new THREE.Vector3(atrium.centre.x - (a.x + b.x) / 2, 0, atrium.centre.z - (a.z + b.z) / 2).normalize();
      batch.add({
        positions: [a.x, y1, a.z, b.x, y1, b.z, b.x, y2, b.z, a.x, y2, a.z],
        normals: Array.from({ length: 4 }, () => [normal.x, 0, normal.z]).flat(),
        indices: [0, 2, 1, 0, 3, 2],
      }, { colour, finish });
    }
  };
  for (let level = -2; level <= 2; level++) {
    const y = level * 3.7;
    ring(atrium.inner, y - 0.55, y + 0.02, '#f7f4ec');
    ring(atrium.inner, y + 0.05, y + 1.0, '#a9c3cb', 'gloss');
    ring(atrium.outer, y, y + 3.2, level % 2 ? '#e2d5bd' : '#efe6d3');
  }
  // Everybody downstairs has gone home; it is just a dark floor with a light rim.
  const bottom = arc(atrium.outer, 0, 351, 40);
  area(batch, bottom, -8, { colour: '#4a4438' });
  area(batch, bottom, 10.8, { colour: '#dff0fa', facing: 'down', finish: 'glow' });

  // City behind the office windows.
  const from = at(14.45, 22.9);
  const to = at(14.45, 11.6);
  batch.inside(from.x + 2.6, 0, (from.z + to.z) / 2, -Math.PI / 2, () => {
    batch.panel(0, 1.75, 0, Math.abs(from.z - to.z) + 5, 4.3, { group: 'print', uv: sheet.uv('city'), finish: 'softGlow' });
  });
}

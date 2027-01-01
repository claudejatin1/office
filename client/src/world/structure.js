import * as THREE from 'three';
import { FLOORPLAN, at, inOffice, zoneAt } from '../../../shared/floorplan.js';
import { findCompany } from '../../../shared/floor/companies.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';
import { isInOutline } from '../../../shared/geometry.js';
import { SURFACES } from './surfaces.js';

const FRAME = '#20232a';
const OUR_UNIT = 324;
const { atrium } = FLOORPLAN;

/** How each wall look is built. `surface` is a texture, otherwise it is painted. */
const LOOKS = {
  white: { colour: '#f3f1ea' },
  cream: { colour: '#efe2c4' },
  wood: { surface: 'wood' },
  lift: { colour: '#b9bec5', finish: 'brushed' },
  greenGrass: { surface: 'grass', skirting: '#f3f1ea' },
  pantry: { colour: '#f6efdd' },
  tiles: { surface: 'wallTile' },
  skyBlue: { colour: '#8fcdf0' },
  brick: { surface: 'brick' },
  twoTone: { colour: '#eadbbd', lower: '#7fb2cf', lowerHeight: 1.05 },
  woodSlats: { surface: 'woodSlats' },
  yellow: { colour: '#f5b81c', finish: 'satin' },
  teal: { colour: '#1f9e93', finish: 'satin' },
  softGrey: { colour: '#cfd3d7' },
  /** Walls of the other companies, seen from the corridor. Inside they have their own colours. */
  paint: { colour: '#e9e4d8' },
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
  huddleRoom: { colour: '#f4f1ea', lower: '#1f9e93', lowerHeight: 0.98 },
  conferenceRoom: { colour: '#eef1f5', lower: '#3f5f92', lowerHeight: 0.98 },
};

/** Is this zone an office of another company? */
export const isOtherOffice = (zone) => Boolean(zone?.unit) && zone.unit !== OUR_UNIT;

/** Other companies paint the lower half of their walls in their own colour. */
function lookFrom(zone, wall) {
  if (ROOM_LOOKS[zone.id]) return ROOM_LOOKS[zone.id];
  if (isOtherOffice(zone)) return { colour: '#f6f4ee', lower: findCompany(zone.unit).colours.wall, lowerHeight: 0.98 };
  return LOOKS[wall.look];
}

/** Floors, ceilings and walls of everything that is always there. The other offices lay their own floor. */
export function buildStructure(batchAt) {
  const ownZones = FLOORPLAN.zones.filter((zone) => !isOtherOffice(zone));
  for (const zone of ownZones) layFloor(batchAt, zone);
  finishFloors(batchAt);
  for (const wall of FLOORPLAN.walls) buildWall(batchAt((wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2), wall);
}

// ---------------------------------------------------------------------------
// Floors and ceilings
// ---------------------------------------------------------------------------

const DEGREES = 180 / Math.PI;
const arc = (radius, fromDegrees, toDegrees, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = (fromDegrees + ((toDegrees - fromDegrees) * i) / pieces) / DEGREES;
    return { x: atrium.centre.x + radius * Math.cos(angle), z: atrium.centre.z - radius * Math.sin(angle) };
  });
const rectangle = (place, x1, y1, x2, y2) => [place(x1, y1), place(x2, y1), place(x2, y2), place(x1, y2)];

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

/** Floor and ceiling of one zone, as described on the plan. */
export function layFloor(batchAt, zone) {
  const lift = zone.raised ?? 0;
  for (const outline of zone.outlines) {
    const centre = middle(outline);
    const batch = batchAt(centre.x, centre.z);
    if (zone.floor) area(batch, outline, lift, { surface: zone.floor, colour: zone.floorColour });
    if (zone.floor && zone.ceiling) area(batch, outline, CEILING_HEIGHT - lift, { surface: zone.ceiling, colour: zone.ceilingColour, facing: 'down', kind: 'ceiling', turn: zone.ceilingTurned });
  }
}

/** Everything on the floor that is more than one even surface. */
function finishFloors(batchAt) {
  const floor = (outline, surface, { height = 0, ...options } = {}) => {
    const centre = middle(outline);
    // Light stone is toned down a little, otherwise it glares under the lamps.
    area(batchAt(centre.x, centre.z), outline, height, { surface, colour: '#dcd8d0', ...options });
  };
  // Curved atrium: tiles, a black granite edge and the brown threshold at the gate.
  const [start, end, gate] = [atrium.start, atrium.end, atrium.gateAngle].map((angle) => angle * DEGREES);
  const pieces = 30;
  floor([...arc(atrium.inner + 0.35, start, end, pieces), ...arc(atrium.outer, end, start, pieces)], 'beigeTile');
  floor([...arc(atrium.inner - 0.25, start, end, pieces), ...arc(atrium.inner + 0.35, end, start, pieces)], null, { colour: '#1d1f24', finish: 'gloss' });
  floor([...arc(atrium.outer - 0.2, gate - 5.6, gate + 5.6, 4), ...arc(atrium.outer + 0.5, gate + 5.6, gate - 5.6, 4)], null, { colour: '#5e3f2a', height: 0.006, finish: 'gloss' });
  const ceiling = [...arc(atrium.inner - 0.3, start, end, pieces), ...arc(atrium.outer, end, start, pieces)];
  const overhead = middle(arc((atrium.inner + atrium.outer) / 2, start, end, 2));
  area(batchAt(overhead.x, overhead.z), ceiling, CEILING_HEIGHT, { surface: 'ceilingGrid', colour: '#fffaf0', facing: 'down', kind: 'ceiling' });

  // The boss's rug
  floor(rectangle(inOffice, 9.0, 21.35, 11.0, 22.95), null, { colour: '#8c2f39', height: 0.006 });
  floor(rectangle(inOffice, 9.08, 21.43, 10.92, 22.87), null, { colour: '#d9a441', height: 0.008 });
  floor(rectangle(inOffice, 9.14, 21.49, 10.86, 22.81), null, { colour: '#8c2f39', height: 0.01 });

  // The two dark marble strips that run along the main corridor.
  for (const [x1, x2] of [[0.2, 0.42], [1.43, 1.65]]) {
    for (let y = 0.5; y < 44.9; y += 11.125) floor(rectangle(at, x1, y, x2, y + 11.125), 'marble', { colour: '#5b3d2b', height: 0.003 });
  }
  // Green artificial grass beside the wave partition.
  floor(rectangle(at, 1.3, 16.1, 2.1, 18.35), 'carpet', { colour: '#5fae3f', height: 0.012 });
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
    const look = lookFrom(zone, wall);
    batch.inside(0, 0, 0, turned, () => {
      wallFace(batch, length + half * 2, half, look);
      floorShade(batch, length, half);
    });
  }
  // Ends and top, seen when a wall stands free or the camera looks from above. Around a corner
  // the face of the other wall lies just in front of the end, so the two do not flicker.
  const colour = '#7d7a73';
  for (const end of [1, -1]) batch.inside((length / 2 + half - 0.004) * end, 0, 0, (Math.PI / 2) * end, () => batch.panel(0, wall.height / 2, 0, half * 2, wall.height, { colour: LOOKS[wall.look]?.colour ?? '#e9e4d8' }));
  batch.panel(0, wall.height, 0, length + half * 2, half * 2, { facing: 'up', colour });
}

/** The floor is a little darker along a wall. */
function floorShade(batch, length, offset) {
  batch.panel(0, 0.012, offset + 0.22, length, 0.44, { facing: 'up', group: 'shade', uv: { u1: 0.52, v1: 1, u2: 0.98, v2: 0 } });
}

function wallFace(batch, length, offset, look) {
  const top = CEILING_HEIGHT;
  const lower = look.lowerHeight ?? 0;
  // Rails and skirting end just before the corner, otherwise they would peep out of the next wall.
  const trim = length - 0.04;
  if (lower > 0) wallPiece(batch, length, offset + 0.012, 0, lower, look.lowerSurface ?? null, look.lower ?? '#ffffff', look.finish);
  wallPiece(batch, length, offset, lower, top, look.surface ?? null, look.surface ? '#ffffff' : look.colour, look.finish);
  if (lower > 0) batch.box(0, lower - 0.02, offset + 0.014, trim, 0.05, 0.03, { colour: look.lowerSurface === 'wood' ? '#8a5a30' : '#ffffff', finish: 'satin', bevel: 0.008 });
  if (look.band) batch.box(0, 1.62, offset + 0.006, trim, 0.1, 0.016, { colour: look.band, finish: 'gloss', bevel: 0.004 });
  batch.box(0, 0, offset + 0.008, trim, 0.09, 0.024, { colour: look.skirting ?? '#3a3d45', finish: 'satin', bevel: 0.006 });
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

/** The unit whose front this wall is, or null. */
export function frontOf(wall) {
  if (wall.kind !== 'frosted') return null;
  const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
  const [cx, cz] = [(wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2];
  for (const side of [0.4, -0.4]) {
    const zone = zoneAt({ x: cx + Math.sin(heading) * side, z: cz + Math.cos(heading) * side });
    if (isOtherOffice(zone)) return zone.unit;
  }
  return null;
}

/** The patterned film on the glass of an office front, either see-through or not. */
export function buildFilm(batch, wall, isClear) {
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
  const surface = wall.look;
  const size = SURFACES[surface].metres;
  batch.inside((wall.x1 + wall.x2) / 2, 0, (wall.z1 + wall.z2) / 2, heading, () => {
    if (isClear) {
      batch.panel(0, 1.36, 0, length, 2.52, { group: `glass:${surface}Clear`, uv: { u1: 0, v1: 0, u2: length / size, v2: 2.52 / size } });
      return;
    }
    buildFilmHere(batch, length, surface);
  });
}

/** Black frames with glass. The film on the fronts of other offices is added in OtherOffices. */
function buildGlassWall(batch, length, wall) {
  const isSeeThrough = wall.kind === 'glass';
  const top = CEILING_HEIGHT;
  const panes = Math.max(1, Math.round(length / 1.45));
  const width = length / panes;
  const frame = { colour: FRAME, finish: 'satin', bevel: 0.008 };
  if (isSeeThrough) {
    const pattern = wall.look === 'clear' ? 'glass' : `glass:${wall.look}Clear`;
    batch.panel(0, 1.22, 0, length, 2.4, { group: pattern, uv: { u1: 0, v1: 0, u2: length / 1.5, v2: 1.6 } });
    batch.box(0, 0, 0, length, 0.07, 0.07, { colour: '#aeb4bb', finish: 'metal' });
    batch.box(0, 2.42, 0, length + 0.06, 0.1, 0.09, { colour: '#aeb4bb', finish: 'metal' });
    batch.box(0, 2.52, 0, length + 0.06, top - 2.52, 0.12, { colour: '#f3f1ea' });
    return;
  }
  for (const side of [0, Math.PI]) batch.inside(0, 0, 0, side, () => floorShade(batch, length, 0.05));
  if (!frontOf(wall)) buildFilmHere(batch, length, wall.look);
  batch.box(0, 0, 0, length + 0.05, 0.12, 0.09, frame);
  batch.box(0, 2.6, 0, length + 0.05, 0.08, 0.09, frame);
  batch.box(0, 2.68, 0, length + 0.05, top - 2.68, 0.08, { colour: '#3a3e46' });
  for (let i = 0; i <= panes; i++) batch.box(-length / 2 + i * width, 0, 0, 0.06, 2.68, 0.09, frame);
}

/** Film inside our own office. The origin is already on the wall. */
function buildFilmHere(batch, length, surface) {
  const size = SURFACES[surface].metres;
  for (const side of [0, Math.PI]) {
    batch.inside(0, 0, 0, side, () => {
      const shape = { positions: [], normals: [], uvs: [], shades: [], indices: [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4] };
      for (const y of [0.1, 0.6, 2.62]) for (const x of [-length / 2, length / 2]) { shape.positions.push(x, y, 0.02); shape.normals.push(0, 0, 1); shape.uvs.push(x / size, y / size); shape.shades.push(y < 0.2 ? 0.7 : 1); }
      batch.add(shape, { group: `wall:${surface}` });
    });
  }
}

/** 1 when the room lies in front of a window (local +z), -1 when it lies behind. */
function roomSide(wall) {
  const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
  const [cx, cz] = [(wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2];
  return zoneAt({ x: cx + Math.sin(heading) * 0.5, z: cz + Math.cos(heading) * 0.5 }) ? 1 : -1;
}

function buildWindow(batch, length, wall) {
  const top = CEILING_HEIGHT;
  const room = roomSide(wall);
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
    batch.box(x, 2.66 - drop, 0.09 * room, width * 0.93, drop, 0.012, { colour: '#e6e2d6', finish: 'fabric', bevel: 0.002 });
    batch.cylinder(x, 2.655 - drop, 0.09 * room, 0.014, 0.012, { colour: '#b9b4a6', sides: 6 });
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
  const [start, end] = [atrium.start * DEGREES, atrium.end * DEGREES];
  // The far side of the round atrium with more floors above and below.
  const ring = (radius, y1, y2, colour, finish = 'matte') => {
    const points = arc(radius, end + 2, 360 + start - 2, 40);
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
  // Bare concrete under the whole floor. It shows in shafts and other places nobody can walk to.
  for (const [x1, y1, x2, y2] of [[-9.9, 4.9, 15.25, 52], [1.1, -9.2, 15.25, 4.9]]) area(batch, rectangle(at, x1, y1, x2, y2), -0.04, { colour: '#77736b' });
  // Everybody downstairs has gone home; it is just a dark floor with a light rim.
  const bottom = arc(atrium.outer, 0, 351, 40);
  area(batch, bottom, -8, { colour: '#4a4438' });
  area(batch, bottom, 10.8, { colour: '#dff0fa', facing: 'down', finish: 'glow' });

  // The city outside. Every window has a piece of it in front.
  const city = sheet.uv('city');
  const height = 4.3;
  const full = height * city.ratio;
  let passed = 0;
  for (const wall of FLOORPLAN.walls.filter(({ kind }) => kind === 'window')) {
    const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
    const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
    const room = roomSide(wall);
    const gap = spaceOutside(wall, heading, room);
    // Wider than the window, so that nobody can look past the edge.
    const spare = gap * 0.92;
    for (let from = 0; from < length; from += full * 0.7) {
      const width = Math.min(full * 0.7, length - from) + spare;
      const share = Math.min(1, width / full);
      const first = ((passed * 0.37) % 1) * (1 - share);
      passed++;
      const along = from + (width - spare) / 2 - length / 2;
      batch.inside((wall.x1 + wall.x2) / 2, 0, (wall.z1 + wall.z2) / 2, heading, () => {
        batch.inside(along, 0, -gap * room, room > 0 ? 0 : Math.PI, () => {
          batch.panel(0, 1.75, 0, width, height, { group: 'print', uv: { ...city, u1: city.u1 + (city.u2 - city.u1) * first, u2: city.u1 + (city.u2 - city.u1) * (first + share) }, finish: 'softGlow' });
        });
      });
    }
  }
}

/** How far outside a window a picture of the city can hang without cutting through the next office. */
function spaceOutside(wall, heading, room) {
  const isFree = (gap) => [-0.1, 0.25, 0.5, 0.75, 1.1].every((share) => {
    const point = {
      x: wall.x1 + (wall.x2 - wall.x1) * share - Math.sin(heading) * room * gap,
      z: wall.z1 + (wall.z2 - wall.z1) * share - Math.cos(heading) * room * gap,
    };
    return !FLOORPLAN.zones.some((zone) => zone.outlines.some((outline) => isInOutline(outline, point)));
  });
  return [2.6, 1.6, 0.9].find(isFree) ?? 0.4;
}

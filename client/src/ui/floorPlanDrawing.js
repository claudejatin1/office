import { FLOORPLAN, at } from '../../../shared/floorplan.js';
import { findCompany } from '../../../shared/floor/companies.js';
import { BRAND } from '../world/brand.js';
import { svg } from './dom.js';

/**
 * Draws the whole floor as a plan, from the same data the 3D office is built from.
 * One unit on the paper is one metre in the world.
 */

/** The two ways the plan can lie on the screen. `box` is the part that is shown: [left, top, width, height]. */
export const LAYOUTS = {
  /** Entrance on the left, for screens that are wider than high. */
  wide: { toPaper: ({ x, z }) => [-z, x], toWorld: (left, top) => ({ x: top, z: -left }), box: [-18.6, -13.8, 84.6, 34.2] },
  /** Entrance at the bottom, for phones held upright. */
  tall: { toPaper: ({ x, z }) => [x, z], toWorld: (left, top) => ({ x: left, z: top }), box: [-13.8, -66, 34.2, 84.6] },
};

const INK = '#23262f';
const OUR_UNIT = 324;

/** Rooms that are not an office of another company: [colour, name on the plan]. */
const ROOMS = {
  office: ['#ffd25e', null],
  bossCabin: ['#ef9a7c', 'Boss'],
  meetingRoom: ['#ffe39a', 'Meeting'],
  trainingRoom: ['#ffe39a', 'Training'],
  atrium: ['#e6eaec', null],
  pantry: ['#cfe9dc', 'Pantry'],
  washroomPassage: ['#efe9da', null],
  ladies: ['#f8d4e2', 'Ladies'],
  gents: ['#cfe3f7', 'Gents'],
  cafe: ['#f7dfae', 'Café'],
  lobby: ['#fbf2df', null],
  huddleRoom: ['#cdeae5', 'Small meeting'],
  conferenceRoom: ['#d2def1', 'Conference'],
};
const CORRIDOR = '#fbf6ea';

/** Shafts for lifts, stairs, pipes and cables. Nobody can go in: [x1, y1, x2, y2] on the plan. */
const SHAFTS = [[1.85, 21.8, 6.85, 26], [12.1, 42.5, 15.25, 44.9], [6.3, 50.6, 15.25, 52], [8.2, 20.9, 8.95, 23.1], [12, 22.65, 15.25, 23.1], [13.35, -7.97, 15.25, -5.4], [5.67, -9.5, 15.25, -7.97], [1, -7.97, 5.67, -5.36]];
const SHAFT = '#ddd6c6';

/** How each kind of wall is drawn: [colour, thickness]. */
const WALL_LINES = {
  solid: [INK, 0.2], window: ['#4f9fcf', 0.2], frosted: ['#4f8f6a', 0.13], glass: ['#4f8f6a', 0.1], rail: ['#8a9099', 0.1], wave: [INK, 0.12],
};
/** Furniture that would only make the plan hard to read. */
const LEFT_OUT = new Set(['cubicleFront', 'extinguisher', 'handDryer', 'sanitiser', 'wallNiche', 'slatPanel', 'ledge', 'steelBin', 'dustbin', 'stairs', 'mascot']);

/** Halfway between a colour and white. */
function soft(colour) {
  const parts = [1, 3, 5].map((from) => Math.round((parseInt(colour.slice(from, from + 2), 16) + 2 * 255) / 3));
  return `rgb(${parts.join(' ')})`;
}

function colourOf(zone) {
  if (ROOMS[zone.id]) return ROOMS[zone.id][0];
  const company = findCompany(zone.unit);
  return company ? soft(company.colours.wall) : CORRIDOR;
}

const line = (points, isClosed = true) => `M${points.map((point) => point.map((value) => value.toFixed(2)).join(' ')).join('L')}${isClosed ? 'Z' : ''}`;

/** @param {'wide'|'tall'} layoutName */
export function drawFloorPlan(layoutName) {
  const layout = LAYOUTS[layoutName];
  return svg('svg', { class: 'plan', viewBox: layout.box.join(' '), role: 'img', 'aria-label': 'Map of the third floor' }, [
    drawRooms(layout), drawFurniture(layout), drawDoors(layout), drawWalls(layout), drawNames(layout),
    svg('g', { class: 'plan-marks' }),
  ]);
}

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------

function drawRooms({ toPaper }) {
  const group = svg('g');
  // Where zones overlap, the first one counts, so it is drawn last.
  for (const zone of [...FLOORPLAN.zones].reverse()) {
    if (zone.id === 'atrium') { group.append(drawAtrium(toPaper)); continue; }
    group.append(svg('path', { d: zone.outlines.map((outline) => line(outline.map(toPaper))).join(''), fill: colourOf(zone), 'data-zone': zone.id }));
  }
  for (const [x1, y1, x2, y2] of SHAFTS) {
    const corners = [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)].map(toPaper);
    group.append(svg('path', { d: line(corners), fill: SHAFT, stroke: INK, 'stroke-width': 0.1 }));
    if (x2 - x1 > 1) group.append(svg('path', { d: line([corners[0], corners[2]], false) + line([corners[1], corners[3]], false), stroke: INK, 'stroke-opacity': 0.25, 'stroke-width': 0.06 }));
  }
  return group;
}

function drawAtrium(toPaper) {
  const { centre, inner, outer, start, end } = FLOORPLAN.atrium;
  const arc = (radius, from, to) => Array.from({ length: 41 }, (_, i) => {
    const angle = from + ((to - from) * i) / 40;
    return toPaper({ x: centre.x + radius * Math.cos(angle), z: centre.z - radius * Math.sin(angle) });
  });
  return svg('g', {}, [
    svg('path', { d: line(arc(inner, 0, Math.PI * 2)), fill: '#c9d6dc' }),
    svg('path', { d: line([...arc(inner, start, end), ...arc(outer, end, start)]), fill: ROOMS.atrium[0], 'data-zone': 'atrium' }),
  ]);
}

// ---------------------------------------------------------------------------
// Furniture, walls and doors
// ---------------------------------------------------------------------------

/** A rectangle standing straight on the floor. */
function footprint({ x, z, w, d }, toPaper) {
  return line([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => toPaper({ x: x + (sx * w) / 2, z: z + (sz * d) / 2 })));
}

function drawFurniture({ toPaper }) {
  const pieces = { table: [], plant: [], column: [] };
  for (const item of FLOORPLAN.furniture) {
    if (LEFT_OUT.has(item.type)) continue;
    const kind = item.type === 'plant' ? 'plant' : item.type === 'column' || item.type === 'pillar' ? 'column' : 'table';
    pieces[kind].push(footprint(item, toPaper));
  }
  const chairs = FLOORPLAN.seats.filter((seat) => seat.chair).map((seat) => footprint({ x: seat.x, z: seat.z, w: 0.46, d: 0.46 }, toPaper));
  return svg('g', { 'stroke-linejoin': 'round' }, [
    svg('path', { d: chairs.join(''), fill: INK, 'fill-opacity': 0.34 }),
    svg('path', { d: pieces.table.join(''), fill: '#ffffff', 'fill-opacity': 0.85, stroke: INK, 'stroke-opacity': 0.5, 'stroke-width': 0.05 }),
    svg('path', { d: pieces.plant.join(''), fill: '#5fa95f' }),
    svg('path', { d: pieces.column.join(''), fill: '#a5583a' }),
  ]);
}

function drawWalls({ toPaper }) {
  const lines = new Map();
  for (const wall of FLOORPLAN.walls) {
    const kind = WALL_LINES[wall.kind] ? wall.kind : 'solid';
    if (!lines.has(kind)) lines.set(kind, []);
    lines.get(kind).push(line([toPaper({ x: wall.x1, z: wall.z1 }), toPaper({ x: wall.x2, z: wall.z2 })], false));
  }
  return svg('g', { fill: 'none', 'stroke-linecap': 'square' }, [...lines].map(([kind, parts]) => svg('path', { d: parts.join(''), stroke: WALL_LINES[kind][0], 'stroke-width': WALL_LINES[kind][1] })));
}

/** Every door is drawn open, with the quarter circle it swings through. */
function drawDoors({ toPaper }) {
  const parts = FLOORPLAN.doors.filter((door) => !door.locked).map(({ x1, z1, x2, z2, swing }) => {
    const [dx, dz] = [x2 - x1, z2 - z1];
    const points = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 8) * (Math.PI / 2) * swing;
      return toPaper({ x: x1 + dx * Math.cos(angle) + dz * Math.sin(angle), z: z1 + dz * Math.cos(angle) - dx * Math.sin(angle) });
    });
    return line([...points, toPaper({ x: x1, z: z1 })], false);
  });
  return svg('path', { d: parts.join(''), fill: 'none', stroke: INK, 'stroke-width': 0.06, 'stroke-opacity': 0.75 });
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Names that do not belong in the middle of a room: [text, x, y, size, colour of the floor there]. */
const SIGNS = [
  ['Main gate', 0.95, -1.5, 0.95, ROOMS.lobby[0]], ['Reception', 4.9, -1.2, 0.95, ROOMS.lobby[0]], ['Lobby', 7.35, -5.2, 1.1, ROOMS.lobby[0]],
  ['Lift', -3.45, -11.9, 0.95, ROOMS.atrium[0]], ['Open to the floors below', -4.6, -5.6, 0.8, '#c9d6dc'],
];

const pen = document.createElement('canvas').getContext('2d');

/** Width of a line of text in metres. */
function widthOf(text, size) {
  pen.font = '700 100px "Baloo 2"';
  return (pen.measureText(text).width / 100) * size;
}

/** Cut a name into lines that are not wider than the room. */
function wrap(text, size, width) {
  const lines = [];
  for (const word of text.split(' ')) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && widthOf(longer, size) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** The place and size of the biggest rectangle of a zone. */
function biggestRoom(zone, toPaper) {
  const rooms = zone.rects.map(({ x1, z1, x2, z2 }) => {
    const [[left, top], [right, bottom]] = [toPaper({ x: x1, z: z1 }), toPaper({ x: x2, z: z2 })];
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: Math.abs(right - left), height: Math.abs(bottom - top) };
  });
  return rooms.sort((a, b) => b.width * b.height - a.width * a.height)[0];
}

/** Text in the middle of a place, with a border in the colour of the floor so that it stays readable on top of desks. */
function write(rows, { x, y }, border) {
  const height = rows.reduce((sum, row) => sum + row.size, 0);
  let top = y - height / 2;
  return svg('text', { 'text-anchor': 'middle', fill: INK, stroke: border, 'stroke-width': 0.42, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, rows.map((row) => {
    top += row.size;
    return svg('tspan', { x: x.toFixed(2), y: (top - row.size * 0.24).toFixed(2), 'font-size': row.size.toFixed(2), 'font-weight': row.weight ?? 700 }, [row.text]);
  }));
}

/** A name in lines that fit into the room. */
function nameRows(name, room) {
  const width = room.width - 0.6;
  const longest = Math.max(...name.split(' ').map((word) => widthOf(word, 1)));
  const size = Math.min(1, width / longest);
  return wrap(name, size, width).map((text) => ({ text, size }));
}

/** Number and name of a company, as big as its office allows. */
function unitRows(number, name, room) {
  const rows = [{ text: String(number), size: Math.min(1.7, (room.width - 0.5) / 2), weight: 800 }, ...nameRows(name, room)];
  const squeeze = Math.min(1, (room.height - 0.3) / rows.reduce((sum, row) => sum + row.size, 0));
  return rows.map((row) => ({ ...row, size: row.size * squeeze }));
}

function drawNames({ toPaper }) {
  const group = svg('g', { class: 'plan-names' });
  for (const zone of FLOORPLAN.zones) {
    const room = biggestRoom(zone, toPaper);
    const company = findCompany(zone.unit);
    if (company && zone.unit !== OUR_UNIT) group.append(write(unitRows(zone.unit, company.name, room), room, colourOf(zone)));
    const name = ROOMS[zone.id]?.[1];
    if (name) group.append(write(nameRows(name, room), room, colourOf(zone)));
  }
  // Names that do not belong in the middle of a zone
  const office = biggestRoom(FLOORPLAN.zones.find(({ id }) => id === 'office'), toPaper);
  group.append(write([{ text: String(OUR_UNIT), size: 2.1, weight: 800 }, { text: BRAND.name, size: 1.5, weight: 800 }, { text: 'Our office', size: 0.95 }], office, ROOMS.office[0]));
  for (const [text, x, y, size, border] of SIGNS) {
    const [left, top] = toPaper(at(x, y));
    group.append(write([{ text, size }], { x: left, y: top }, border));
  }
  return group;
}

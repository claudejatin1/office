import * as THREE from 'three';
import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';
import { SURFACES } from './surfaces.js';
import { GeometryBatch } from './GeometryBatch.js';

const HEIGHT = 2.2;
const OPEN_ANGLE = 1.62;
const OPEN_DISTANCE = 1.05;
const HIDE_DISTANCE = 3.2;

const HANDLE = { colour: '#c3c8ce', finish: 'metal' };
const FRAME_COLOUR = { wood: '#8a5a30', woodGlass: '#b57a43', dark: '#3a2a20', blackGlass: '#17181c', frosted: '#20232a' };

const headingOf = (door) => Math.atan2(door.x2 - door.x1, door.z2 - door.z1) - Math.PI / 2;
const widthOf = (door) => Math.hypot(door.x2 - door.x1, door.z2 - door.z1);

/** The rooms on the two sides of a door. */
function zonesBeside(door) {
  const heading = headingOf(door);
  const [x, z] = [(door.x1 + door.x2) / 2, (door.z1 + door.z2) / 2];
  return [0.45, -0.45].map((side) => zoneAt({ x: x + Math.sin(heading) * side, z: z + Math.cos(heading) * side }));
}

/** Doors that swing open when somebody walks up to them, and locked ones that never do. */
export class Doors {
  /**
   * @param {Sightlines} sightlines      knows which rooms are in view
   * @param {OtherOffices} otherOffices  draws the closed doors of offices nobody can look into
   */
  constructor({ scene, getMaterial, batchAt, quality, sightlines, otherOffices }) {
    this.quality = quality;
    this.sightlines = sightlines;
    this.otherOffices = otherOffices;
    this.hiddenNear = null;
    this.moving = [];
    this.onMove = null;
    for (const door of FLOORPLAN.doors) {
      const width = widthOf(door);
      const heading = headingOf(door);
      const middle = { x: (door.x1 + door.x2) / 2, z: (door.z1 + door.z2) / 2 };
      const fixed = batchAt(middle.x, middle.z);
      fixed.inside(middle.x, 0, middle.z, heading, () => doorFrame(fixed, width, door));

      if (door.locked) {
        fixed.inside(door.x1, 0, door.z1, heading, () => doorPanel(fixed, width, door));
        continue;
      }
      const panel = new GeometryBatch();
      doorPanel(panel, width, quality.clearFronts || !door.unit ? door : { ...door, look: 'frosted' });
      const group = new THREE.Group();
      group.position.set(door.x1, 0, door.z1);
      group.rotation.y = heading;
      for (const mesh of panel.build(getMaterial, { name: door.id, castShadow: door.unit === null || quality.insideShadows })) { mesh.matrixAutoUpdate = true; group.add(mesh); }
      scene.add(group);
      const isEntrance = door.unit !== null && door.id === `unit${door.unit}`;
      this.moving.push({ door, group, heading, middle, zones: zonesBeside(door), isEntrance, amount: 0, isOpen: false });
    }
  }

  /** During a scene an open door must not hide the star. Pass null to show all doors again. */
  hideNear(star) {
    this.hiddenNear = star;
  }

  /** @param {Iterable<{x:number,z:number,seatId?:string}>} people everybody who may open a door */
  update(dt, people, camera) {
    const walking = [...people].filter((person) => !person.seatId);
    const shut = [];
    for (const entry of this.moving) {
      const { x, z } = entry.middle;
      if (this.#show(entry, camera)) shut.push(entry.door.unit);
      const wantsOpen = walking.some((person) => Math.abs(person.x - x) < OPEN_DISTANCE && Math.hypot(person.x - x, person.z - z) < OPEN_DISTANCE);
      if (wantsOpen !== entry.isOpen) {
        entry.isOpen = wantsOpen;
        this.onMove?.(wantsOpen ? 'doorOpen' : 'doorClose', entry.middle);
      }
      const target = wantsOpen ? 1 : 0;
      if (Math.abs(entry.amount - target) < 0.001) continue;
      entry.amount += (target - entry.amount) * Math.min(1, dt * (wantsOpen ? 9 : 5));
      entry.group.rotation.y = entry.heading + entry.amount * OPEN_ANGLE * entry.door.swing;
    }
    this.otherOffices.showClosedDoors(shut);
  }

  /**
   * Decides whether a door is drawn. Returns true when it is enough to draw it as a part of the
   * wall: a closed door of an office nobody can look into.
   */
  #show({ door, group, middle: { x, z }, zones, isEntrance, amount }, camera) {
    const star = this.hiddenNear;
    const isInView = Math.hypot(camera.position.x - x, camera.position.z - z) < this.quality.drawDistance && zones.some((zone) => this.sightlines.canSee(zone));
    const isInTheWay = star !== null && Math.hypot(star.x - x, star.z - z) < HIDE_DISTANCE;
    const isPartOfWall = isEntrance && amount < 0.01 && !this.otherOffices.isShown(door.unit);
    const isHiddenInside = door.unit !== null && !isEntrance && !this.otherOffices.isShown(door.unit);
    group.visible = isInView && !isInTheWay && !isPartOfWall && !isHiddenInside;
    return isInView && isPartOfWall;
  }
}

/** A door that does not move. */
export function buildClosedDoor(batch, door) {
  batch.inside(door.x1, 0, door.z1, headingOf(door), () => doorPanel(batch, widthOf(door), { ...door, look: 'frosted' }));
}

/** What you see through an open door while the office behind it is not drawn: a small dark space. */
export function buildDarkness(batch, door) {
  const [width, depth] = [widthOf(door) + 0.1, 1.1];
  const isInFront = zonesBeside(door)[0]?.unit === door.unit;
  const dark = { colour: '#3b3f48' };
  batch.inside((door.x1 + door.x2) / 2, 0, (door.z1 + door.z2) / 2, headingOf(door) + (isInFront ? 0 : Math.PI), () => {
    // Local +z leads into the office.
    batch.panel(0, 0.01, depth / 2, width, depth, { ...dark, facing: 'up' });
    batch.inside(0, 0, depth, Math.PI, () => batch.panel(0, HEIGHT / 2, 0, width, HEIGHT, dark));
    for (const side of [-1, 1]) batch.inside(side * width / 2, 0, depth / 2, -side * Math.PI / 2, () => batch.panel(0, HEIGHT / 2, 0, depth, HEIGHT, dark));
  });
}

function doorFrame(batch, width, door) {
  const colour = FRAME_COLOUR[door.look];
  const frame = { colour, finish: 'satin', bevel: 0.008 };
  for (const side of [-1, 1]) batch.box(side * (width / 2 + 0.01), 0, 0, 0.07, HEIGHT + 0.04, 0.17, frame);
  batch.box(0, HEIGHT + 0.01, 0, width + 0.09, 0.07, 0.17, frame);
  const isGlassFront = door.look === 'blackGlass' || door.look === 'frosted';
  batch.box(0, HEIGHT + 0.08, 0, width + 0.12, CEILING_HEIGHT - HEIGHT - 0.08, 0.12, { colour: isGlassFront ? '#3a3e46' : '#f3f1ea' });
}

/** The door leaf runs from the hinge (x = 0) to x = width. */
function doorPanel(batch, width, door) {
  const w = width - 0.05;
  const middle = 0.025 + w / 2;
  const handleX = 0.025 + w - 0.09;
  const handles = () => {
    for (const side of [-1, 1]) {
      batch.bar([handleX, 0.92, side * 0.055], [handleX, 1.24, side * 0.055], 0.014, HANDLE);
      for (const y of [0.94, 1.22]) batch.bar([handleX, y, 0], [handleX, y, side * 0.055], 0.009, { ...HANDLE, sides: 5 });
    }
  };

  switch (door.look) {
    case 'wood':
    case 'dark': {
      const colour = door.look === 'wood' ? '#bd834b' : '#4a372b';
      batch.box(middle, 0.01, 0, w, HEIGHT - 0.02, 0.045, { colour, finish: 'satin' });
      for (const side of [-1, 1]) for (const [y, h] of [[0.18, 0.75], [1.08, 0.92]]) batch.box(middle, y, side * 0.024, w - 0.26, h, 0.012, { colour: door.look === 'wood' ? '#c98f56' : '#58443a', finish: 'satin', bevel: 0.006 });
      break;
    }
    case 'woodGlass':
      for (const x of [0.025 + 0.06, 0.025 + w - 0.06]) batch.box(x, 0.01, 0, 0.12, HEIGHT - 0.02, 0.045, { colour: '#b57a43', finish: 'satin' });
      batch.box(middle, 0.01, 0, w, 0.24, 0.045, { colour: '#b57a43', finish: 'satin' });
      batch.box(middle, HEIGHT - 0.13, 0, w, 0.12, 0.045, { colour: '#b57a43', finish: 'satin' });
      batch.box(middle, 0.25, 0, w - 0.22, HEIGHT - 0.37, 0.012, { colour: '#6f8791', finish: 'gloss' });
      break;
    default: {
      const frame = { colour: '#17181c', finish: 'satin', bevel: 0.006 };
      for (const x of [0.025 + 0.03, 0.025 + w - 0.03]) batch.box(x, 0.01, 0, 0.06, HEIGHT - 0.02, 0.045, frame);
      batch.box(middle, 0.01, 0, w, 0.12, 0.045, frame);
      batch.box(middle, HEIGHT - 0.08, 0, w, 0.07, 0.045, frame);
      const [paneWidth, paneHeight, paneMiddle] = [w - 0.1, HEIGHT - 0.19, 0.125 + (HEIGHT - 0.19) / 2];
      if (door.look === 'frosted') {
        const size = SURFACES.film.metres;
        const uv = { u1: 0, v1: 0, u2: paneWidth / size, v2: paneHeight / size };
        batch.panel(middle, paneMiddle, 0.012, paneWidth, paneHeight, { group: 'wall:film', uv });
        batch.inside(middle, 0, 0, Math.PI, () => batch.panel(0, paneMiddle, 0.012, paneWidth, paneHeight, { group: 'wall:film', uv }));
      } else if (door.locked) {
        batch.box(middle, 0.125, 0, paneWidth, paneHeight, 0.012, { colour: '#2c3a42', finish: 'gloss' });
        for (const side of [-1, 1]) batch.box(middle, 1.02, side * 0.009, paneWidth, 0.22, 0.004, { colour: '#e9eef0', finish: 'satin', bevel: 0.001 });
      } else {
        batch.panel(middle, paneMiddle, 0, paneWidth, paneHeight, { group: 'glass' });
      }
      if (door.id === 'door324') wreath(batch, middle);
    }
  }
  handles();
}

function wreath(batch, x) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      batch.sphere(x + Math.cos(angle) * 0.17, 1.62 + Math.sin(angle) * 0.17, side * 0.035, 0.05, { colour: i % 2 ? '#2f7a3a' : '#3f8f45', sides: 7 });
      if (i % 3 === 0) batch.sphere(x + Math.cos(angle) * 0.17, 1.62 + Math.sin(angle) * 0.17, side * 0.08, 0.02, { colour: '#e5533d', finish: 'gloss', sides: 7 });
    }
    for (const dx of [-0.055, 0.055]) batch.box(x + dx, 1.42, side * 0.075, 0.09, 0.07, 0.03, { colour: '#c1121f', finish: 'satin', bevel: 0.012 });
  }
}

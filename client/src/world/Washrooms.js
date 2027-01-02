import * as THREE from 'three';
import { FLOORPLAN, findSeat, zoneAt } from '../../../shared/floorplan.js';
import { GeometryBatch } from './GeometryBatch.js';

/** How far a cubicle door is open, in radians: locked, free, and with somebody in front of it. */
const SHUT = 0;
const AJAR = 0.32;
const OPEN = 1.5;
/** Somebody who walks this close to a cubicle door pushes it open. Metres. */
const AT_THE_DOOR = 0.85;
/** The gap under a cubicle door, and its upper edge. */
const DOOR_FROM = 0.3;
const DOOR_TO = 1.62;

const FREE = new THREE.Color('#3fae5a');
const OCCUPIED = new THREE.Color('#d8342f');
const COLOURS = { ladies: '#e08aac', gents: '#5f9fd4' };

/** Sounds that go on for as long as somebody does this: [animation, sound, seconds until it is played again]. */
const WHILE_IN_USE = { basin: ['wash', 'tap', 1.25], dryer: ['dryHands', 'warmAir', 1.1], urinal: ['urinal', 'trickle', 1.3] };
/** The water comes this long after the hand has gone to the button. */
const FLUSH_DELAY = 0.55;

const matrix = new THREE.Matrix4();
const turn = new THREE.Matrix4();

/**
 * What moves in the washrooms: cubicle doors with their red or green sign, and water from the taps.
 *
 * Nobody has to send any of this. It follows from who uses which place (see shared/floor/washrooms.js)
 * and from what they are doing there.
 */
export class Washrooms {
  constructor({ scene, getMaterial, quality, sightlines }) {
    this.sightlines = sightlines;
    /** (sound, { x, z }) => …, set by the game */
    this.onSound = null;
    this.places = FLOORPLAN.seats.filter((seat) => seat.washroom).map((seat) => ({ seat, soundIn: 0, flushIn: Infinity, isUsed: false, isFlushed: false }));
    this.rooms = ['ladies', 'gents'].map((washroom) => this.#createRoom(washroom, { scene, getMaterial, castShadow: quality.insideShadows }));
  }

  #createRoom(washroom, { scene, getMaterial, castShadow }) {
    const fronts = FLOORPLAN.furniture.filter((item) => item.type === 'cubicleFront' && item.washroom === washroom);
    const cubicles = fronts.map((front) => {
      const [c, s] = [Math.cos(front.heading), Math.sin(front.heading)];
      // The hinge is on the left of somebody who looks out of the cubicle.
      const hinge = { x: front.x + c * (front.door / 2), z: front.z - s * (front.door / 2) };
      return { front, hinge, seat: findSeat(front.seatId), amount: AJAR, isLocked: false, isOpen: false };
    });
    const basins = FLOORPLAN.seats.filter((seat) => seat.kind === 'basin' && seat.washroom === washroom);

    const create = (name, draw, count) => {
      const batch = new GeometryBatch();
      draw(batch);
      const [{ geometry }] = batch.build(getMaterial);
      const mesh = new THREE.InstancedMesh(geometry, getMaterial('solid'), count);
      mesh.name = `${washroom} ${name}`;
      mesh.castShadow = castShadow && name === 'doors';
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    const room = {
      zone: zoneAt(fronts[0]), cubicles, basins,
      doors: create('doors', (batch) => drawDoor(batch, fronts[0].door, COLOURS[washroom]), cubicles.length),
      signs: create('signs', (batch) => drawSign(batch, fronts[0].door), cubicles.length),
      water: create('water', drawWater, basins.length),
    };
    cubicles.forEach((_, index) => room.signs.setColorAt(index, FREE));
    return room;
  }

  /** @param {Iterable<object>} people  everybody on the floor: { x, z, anim, seatId } */
  update(dt, people) {
    const users = new Map();
    const walking = [];
    for (const person of people) {
      if (person.seatId) users.set(person.seatId, person);
      else if (zoneAt(person)?.lights === 'washroom') walking.push(person);
    }
    for (const place of this.places) this.#listenTo(place, users.get(place.seat.id), dt);
    for (const room of this.rooms) {
      const isVisible = this.sightlines.canSee(room.zone);
      for (const mesh of [room.doors, room.signs, room.water]) mesh.visible = isVisible;
      room.cubicles.forEach((cubicle, index) => this.#moveDoor(room, cubicle, index, { dt, walking, isLocked: users.has(cubicle.seat.id) }));
      if (isVisible) this.#runWater(room, users);
    }
  }

  #moveDoor(room, cubicle, index, { dt, walking, isLocked }) {
    const { front, hinge } = cubicle;
    const isOpen = !isLocked && walking.some((person) => Math.hypot(person.x - front.x, person.z - front.z) < AT_THE_DOOR);
    if (isLocked !== cubicle.isLocked) {
      if (isLocked) this.onSound?.('lock', front);
      room.signs.setColorAt(index, isLocked ? OCCUPIED : FREE);
      room.signs.instanceColor.needsUpdate = true;
    }
    if (isOpen && !cubicle.isOpen) this.onSound?.('cubicleDoor', front);
    Object.assign(cubicle, { isLocked, isOpen });

    const wanted = isLocked ? SHUT : isOpen ? OPEN : AJAR;
    if (cubicle.isDrawn && Math.abs(cubicle.amount - wanted) < 0.002) return;
    cubicle.isDrawn = true;
    cubicle.amount += (wanted - cubicle.amount) * Math.min(1, dt * (isOpen ? 9 : 6));
    // The leaf runs from the hinge along -x of the front, and swings outwards.
    matrix.makeTranslation(hinge.x, 0, hinge.z).multiply(turn.makeRotationY(front.heading + cubicle.amount));
    room.doors.setMatrixAt(index, matrix);
    room.signs.setMatrixAt(index, matrix);
    room.doors.instanceMatrix.needsUpdate = true;
    room.signs.instanceMatrix.needsUpdate = true;
  }

  #runWater(room, users) {
    room.basins.forEach((seat, index) => {
      const isRunning = users.get(seat.id)?.anim === 'wash';
      const width = isRunning ? 0.85 + Math.random() * 0.3 : 0;
      matrix.makeTranslation(seat.x, 0, seat.z).multiply(turn.makeRotationY(seat.heading));
      room.water.setMatrixAt(index, matrix.scale(new THREE.Vector3(width, isRunning ? 1 : 0, width)));
    });
    room.water.instanceMatrix.needsUpdate = true;
  }

  /** Running water, warm air, and the flush at the end. */
  #listenTo(place, user, dt) {
    const { seat } = place;
    const [anim, sound, seconds] = WHILE_IN_USE[seat.kind] ?? [];
    place.soundIn -= dt;
    if (sound && user?.anim === anim && place.soundIn <= 0) {
      place.soundIn = seconds;
      this.onSound?.(sound, seat);
    }
    if (seat.kind !== 'toilet' && seat.kind !== 'urinal') return;
    const isPressing = user?.anim === 'flush' || user?.anim === 'flushToilet';
    // Whoever leaves in a hurry flushes on the way out.
    const hasLeft = place.isUsed && !user && !place.isFlushed;
    if ((isPressing && !place.isFlushed) || hasLeft) {
      place.isFlushed = true;
      place.flushIn = hasLeft ? 0 : FLUSH_DELAY;
    }
    place.flushIn -= dt;
    if (place.flushIn <= 0) {
      place.flushIn = Infinity;
      this.onSound?.('flush', seat);
    }
    place.isUsed = Boolean(user);
    if (!user) place.isFlushed = false;
  }
}

/** A cubicle door from its hinge (x = 0) towards -x. Outside is +z. */
function drawDoor(batch, width, colour) {
  const w = width - 0.03;
  const middle = -0.015 - w / 2;
  batch.box(middle, DOOR_FROM, 0, w, DOOR_TO - DOOR_FROM, 0.03, { colour, finish: 'satin', bevel: 0.01 });
  for (const y of [DOOR_FROM + 0.16, DOOR_TO - 0.2]) batch.box(-0.02, y, 0, 0.05, 0.07, 0.045, { colour: '#c3c8ce', finish: 'metal' });
  for (const side of [-1, 1]) batch.bar([-w + 0.06, 0.94, side * 0.045], [-w + 0.06, 1.1, side * 0.045], 0.012, { colour: '#c3c8ce', finish: 'metal' });
  for (const side of [-1, 1]) for (const y of [0.95, 1.09]) batch.bar([-w + 0.06, y, 0], [-w + 0.06, y, side * 0.045], 0.008, { colour: '#c3c8ce', finish: 'metal', sides: 5 });
  // A hook for the jacket, on the inside.
  batch.bar([middle, DOOR_TO - 0.1, -0.015], [middle, DOOR_TO - 0.06, -0.06], 0.008, { colour: '#c3c8ce', finish: 'metal', sides: 6 });
}

/** The round plate beside the handle. It gets its colour from the lock. */
function drawSign(batch, width) {
  batch.inside(-width + 0.11, 1.22, 0.014, 0, () => batch.cylinder(0, 0, 0, 0.032, 0.01, { colour: '#ffffff', finish: 'gloss', sides: 20 }), { x: Math.PI / 2 });
}

/** A stream of water in front of somebody at a basin. They stand at the origin and look towards +z. */
function drawWater(batch) {
  batch.cylinder(0, 0.9, 0.55, 0.009, 0.19, { colour: '#cfeaff', finish: 'gloss', sides: 8 });
}

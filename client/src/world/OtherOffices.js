import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';
import { COMPANIES } from '../../../shared/floor/companies.js';
import { CEILING_HEIGHT } from '../../../shared/constants.js';
import { isInOutline } from '../../../shared/geometry.js';
import { GeometryBatch } from './GeometryBatch.js';
import { SwitchableParts } from './SwitchableParts.js';
import { buildPiece } from './furniture.js';
import { buildFilm, frontOf, layFloor } from './structure.js';
import { buildClosedDoor, buildDarkness } from './Doors.js';
import { createDice } from './canvas.js';

/** From above, people can look into an office from further away. */
const ABOVE_FACTOR = 1.6;
/** Offices stay visible a little longer than they need to, so they do not flicker at the edge. */
const SPARE_METRES = 1.5;
/** An office this close to the player is always drawn. */
const NEARBY_METRES = 3.4;
const LAMP_SPACING = 3.1;
const INK = '#23262d';

/**
 * The insides of the other companies' offices.
 *
 * There are twenty-seven of them, far too much to draw all the time. Each one is built when
 * somebody can look into it for the first time, and only drawn while it can be seen. Until then
 * its front shows closed film and a closed door.
 */
export class OtherOffices {
  /**
   * @param {Sightlines} sightlines
   * @param {(mesh: THREE.Mesh) => void} place  adds a mesh to the scene with the right settings
   */
  constructor({ materials, quality, sightlines, place }) {
    this.materials = materials;
    this.quality = quality;
    this.sightlines = sightlines;
    this.place = place;
    this.offices = new Map();
    const closed = new Map();
    const clear = new Map();
    for (const { unit } of COMPANIES) {
      const zone = FLOORPLAN.zones.find((candidate) => candidate.unit === unit);
      const fronts = FLOORPLAN.walls.filter((wall) => frontOf(wall) === unit);
      this.offices.set(unit, { unit, zone, isShown: false, inside: null });
      closed.set(unit, (batch) => fronts.forEach((wall) => buildFilm(batch, wall, false)));
      clear.set(unit, (batch) => fronts.forEach((wall) => buildFilm(batch, wall, true)));
    }
    const entrances = FLOORPLAN.doors.filter((door) => door.id === `unit${door.unit}`);
    const forEveryEntrance = (draw) => new Map(entrances.map((door) => [door.unit, (batch) => draw(batch, door)]));
    this.closedFilm = this.#switchable('closedFilm', closed);
    this.closedDoors = this.#switchable('closedDoors', forEveryEntrance(buildClosedDoor));
    this.darkness = this.#switchable('darkness', forEveryEntrance(buildDarkness));
    this.clearFilm = quality.clearFronts ? this.#switchable('clearFilm', clear) : null;
  }

  #switchable(name, parts) {
    const switchable = new SwitchableParts(this.materials.get, name, parts);
    for (const mesh of switchable.meshes) this.place(mesh);
    return switchable;
  }

  /** Is the inside of this office drawn at the moment? Always true for everything that is not one of them. */
  isShown(unit) { return this.offices.get(unit)?.isShown ?? true; }

  /**
   * @param {THREE.Camera} camera
   * @param {{x:number,z:number}} focus  what the camera looks at, usually the player
   */
  update(camera, focus) {
    const isAbove = camera.position.y > CEILING_HEIGHT;
    const reach = this.quality.insideDistance * (isAbove ? ABOVE_FACTOR : 1);
    let hasBuilt = false;
    for (const office of this.offices.values()) {
      const spare = office.isShown ? SPARE_METRES : 0;
      const isVisible = this.sightlines.canSee(office.zone)
        && (gapTo(office.zone, camera.position) < reach + spare || gapTo(office.zone, focus) < Math.min(NEARBY_METRES, reach) + spare);
      if (isVisible && !office.inside) {
        // One new office per frame is enough work.
        if (hasBuilt) continue;
        hasBuilt = true;
        office.inside = this.#furnish(office);
      }
      office.isShown = isVisible;
      for (const mesh of office.inside ?? []) mesh.visible = isVisible && !(isAbove && mesh.name.endsWith(':overhead'));
    }

    const open = [...this.offices.values()].filter(({ isShown }) => isShown).map(({ unit }) => unit);
    const shut = [...this.offices.values()].filter(({ isShown, zone }) => !isShown && this.sightlines.canSee(zone)).map(({ unit }) => unit);
    // Without see-through film the front stays closed, and people look in through the door.
    this.closedFilm.show(this.clearFilm ? shut : [...open, ...shut]);
    this.clearFilm?.show(open);
    this.darkness.show(shut);
  }

  /** Draw closed doors that do not move, for these offices. */
  showClosedDoors(units) { this.closedDoors.show(units); }

  #furnish({ unit, zone }) {
    const { sheet, signs } = this.materials;
    const batch = new GeometryBatch();
    layFloor(() => batch, zone);
    FLOORPLAN.furniture.forEach((item, index) => {
      if (item.unit === unit) buildPiece(batch, item, { sheet, signs, dice: createDice(index * 131 + 7) });
    });
    hangLamps(batch, zone);
    hangPosters(batch, unit, { sheet, signs });
    const meshes = batch.build(this.materials.get, { name: `office${unit}`, castShadow: this.quality.insideShadows });
    for (const mesh of meshes) this.place(mesh);
    return meshes;
  }
}

/** Flat square lamps in even rows. */
function hangLamps(batch, zone) {
  for (const { x1, x2, z1, z2 } of zone.rects) {
    const columns = Math.max(1, Math.round((x2 - x1) / LAMP_SPACING));
    const rows = Math.max(1, Math.round((z2 - z1) / LAMP_SPACING));
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        const x = x1 + ((column + 0.5) * (x2 - x1)) / columns;
        const z = z1 + ((row + 0.5) * (z2 - z1)) / rows;
        if (!zone.outlines.some((outline) => isInOutline(outline, { x, z }))) continue;
        batch.box(x, CEILING_HEIGHT - 0.04, z, 0.62, 0.04, 0.62, { colour: '#fff6e0', finish: 'glow', group: 'overhead', bevel: 0.01 });
      }
    }
  }
}

/** One or two posters on every longer wall. */
function hangPosters(batch, unit, { sheet, signs }) {
  const dice = createDice(unit * 17);
  // Mottos come from another sheet and cost one more drawing call, so only every third company has them.
  const hasMottos = unit % 3 === 0;
  for (const wall of FLOORPLAN.walls) {
    const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
    if (wall.kind !== 'solid' || length < 2.6) continue;
    const heading = Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) - Math.PI / 2;
    const [x, z] = [(wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2];
    for (const direction of [heading, heading + Math.PI]) {
      if (zoneAt({ x: x + Math.sin(direction) * 0.4, z: z + Math.cos(direction) * 0.4 })?.unit !== unit) continue;
      batch.inside(x, 0, z, direction, () => {
        for (const share of length > 5 ? [-0.28, 0.2] : [0.05]) hangPoster(batch, share * length, dice, { sheet, signs, hasMottos });
      });
    }
  }
}

function hangPoster(batch, x, dice, { sheet, signs, hasMottos }) {
  const isMotto = hasMottos && dice.next() > 0.3;
  const uv = isMotto
    ? signs.uv(dice.pick(['motto1', 'motto2', 'motto3', 'motto4']))
    : sheet.uv(dice.pick(['art1', 'art2', 'art3', 'art4', 'poster1', 'poster2', 'poster5']));
  const width = 0.56;
  const height = width / uv.ratio;
  batch.box(x, 1.84 - height / 2 - 0.03, 0.078, width + 0.06, height + 0.06, 0.025, { colour: INK, finish: 'satin' });
  batch.panel(x, 1.84, 0.092, width, height, { group: isMotto ? 'signs' : 'print', uv });
}

/** Distance from a point to the nearest part of a zone, 0 inside. */
function gapTo(zone, { x, z }) {
  return Math.min(...zone.rects.map((rect) => Math.hypot(Math.max(rect.x1 - x, 0, x - rect.x2), Math.max(rect.z1 - z, 0, z - rect.z2))));
}

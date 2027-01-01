import { FLOORPLAN, findObject, findSeat, zoneAt } from '../../../shared/floorplan.js';
import { findCompany } from '../../../shared/floor/companies.js';
import { getWorld } from '../../../shared/GameSimulation.js';
import { LAYOUTS, drawFloorPlan } from './floorPlanDrawing.js';
import { el, setText, svg } from './dom.js';
import { iconButton } from './parts.js';

const CLOSEST = 5;
/** Movement of a finger that still counts as a tap, in pixels. */
const TAP_PIXELS = 9;
const REDRAW_SECONDS = 0.1;
const PEOPLE_COLOURS = { coworker: '#14786f', peon: '#14786f', hr: '#8a4fbf', player: '#2459b8' };

/** The map of the whole floor, with everybody who matters on it. It can be dragged and zoomed. */
export class FloorMap {
  constructor(game, onclose) {
    this.game = game;
    this.layoutName = innerWidth >= innerHeight ? 'wide' : 'tall';
    this.layout = LAYOUTS[this.layoutName];
    this.plan = drawFloorPlan(this.layoutName);
    this.marks = this.plan.querySelector('.plan-marks');
    this.marksById = new Map();
    this.fingers = new Map();
    this.info = el('p.map-info', { 'aria-live': 'polite' });
    this.node = el('div.map-screen', { role: 'dialog', 'aria-label': 'Map of the floor' }, [
      this.plan,
      el('div.map-tools', {}, [iconButton('pin', 'Find me', () => this.findMe()), iconButton('close', 'Close the map', onclose)]),
      this.info,
    ]);
    this.view = [...this.layout.box];
    this.#listen();
    this.#drawRoute();
    this.#describe(null);
    this.#follow();
  }

  // ---- People and places ------------------------------------------------------------------------

  /** Keeps the marks up to date for as long as the map is open. */
  #follow() {
    let last = -Infinity;
    const step = (now) => {
      if (!this.node.isConnected && last > 0) return;
      if (now - last > REDRAW_SECONDS * 1000) { last = now; this.#drawMarks(); }
      requestAnimationFrame(step);
    };
    this.#drawMarks();
    requestAnimationFrame(step);
  }

  /** Marks keep their size on the screen, however close the map is. */
  get markSize() { return 1 / this.zoom ** 0.75; }
  get zoom() { return this.layout.box[2] / this.view[2]; }

  #drawMarks() {
    const { world, controller, portraits } = this.game;
    const seen = new Set();
    const put = (id, place, draw, yaw = null) => {
      seen.add(id);
      if (!this.marksById.has(id)) { const mark = svg('g', { class: 'mark' }, draw()); this.marks.append(mark); this.marksById.set(id, mark); }
      const [left, top] = this.layout.toPaper(place);
      let turn = 0;
      if (yaw !== null) { const [dx, dy] = this.layout.toPaper({ x: Math.sin(yaw), z: Math.cos(yaw) }); turn = (Math.atan2(dx, -dy) * 180) / Math.PI; }
      this.marksById.get(id).setAttribute('transform', `translate(${left.toFixed(2)} ${top.toFixed(2)}) scale(${this.markSize.toFixed(3)}) rotate(${turn.toFixed(0)})`);
    };

    for (const target of this.#targets()) put(`target ${target.key}`, target, drawTarget);
    for (const person of world.people.values()) {
      if (person.id === world.playerId || person.kind === 'boss' || !PEOPLE_COLOURS[person.kind]) continue;
      if (person.kind === 'player') put(person.id, person, () => drawArrow(PEOPLE_COLOURS.player, 1.1), person.yaw);
      else put(person.id, person, () => [svg('circle', { r: 0.42, fill: PEOPLE_COLOURS[person.kind], stroke: '#ffffff', 'stroke-width': 0.14 })]);
    }
    if (world.boss) put('boss', world.boss, () => drawFace(portraits.get('boss')));
    put('me', controller.position, () => drawArrow('#f5b81c', 1.5), controller.yaw);

    for (const [id, mark] of this.marksById) if (!seen.has(id)) { mark.remove(); this.marksById.delete(id); }
  }

  /** Where the mission wants the player to go. */
  #targets() {
    const { world } = this.game;
    const mission = world.hud?.mission;
    const focus = mission?.status === 'running' ? mission.focus : null;
    if (!focus) return [];
    const places = focus.targets.map((key) => {
      const id = key.slice(key.indexOf(':') + 1);
      const place = { object: () => findObject(id), person: () => world.people.get(id), drop: () => world.drops.get(id) }[key.split(':')[0]]?.();
      return place && { key, x: place.x, z: place.z };
    });
    for (const [index, point] of (focus.points ?? [focus.point]).entries()) if (point) places.push({ key: `point ${index}`, ...point });
    if (focus.desk) { const seat = findSeat(world.me.deskId); places.push({ key: 'desk', x: seat.x, z: seat.z }); }
    return places.filter(Boolean);
  }

  /** A dotted line to the nearest place of the mission. */
  #drawRoute() {
    const from = this.game.controller.position;
    const gap = ({ x, z }) => Math.hypot(x - from.x, z - from.z);
    const [target] = this.#targets().sort((a, b) => gap(a) - gap(b));
    if (!target) return;
    const { navigation } = getWorld();
    const path = navigation.findPath(from, navigation.placeBeside(target, from) ?? target);
    if (!path) return;
    const points = [from, ...path].map((place) => this.layout.toPaper(place).map((value) => value.toFixed(2)).join(' '));
    this.marks.before(svg('path', { class: 'plan-route', d: `M${points.join('L')}` }));
  }

  /** What is written below the map. */
  #describe(zone) {
    this.chosen?.classList.remove('is-chosen');
    this.chosen = zone ? this.plan.querySelector(`[data-zone="${zone.id}"]`) : null;
    this.chosen?.classList.add('is-chosen');
    if (!zone) {
      const here = zoneAt(this.game.controller.position);
      setText(this.info, here ? `You are here: ${here.name}. Tap an office to see who works there.` : 'Tap an office to see who works there.');
      return;
    }
    const company = findCompany(zone.unit);
    setText(this.info, company ? `${zone.unit} ${company.name}: “${company.does}”` : zone.name);
  }

  // ---- Moving the map ----------------------------------------------------------------------------

  findMe() {
    const [left, top] = this.layout.toPaper(this.game.controller.position);
    this.#zoomTo(3, left, top);
    this.view[0] = left - this.view[2] / 2;
    this.view[1] = top - this.view[3] / 2;
    this.#showView();
    this.#describe(null);
  }

  /** Point on the paper under a point on the screen. */
  #paperAt(clientX, clientY) {
    const place = new DOMPoint(clientX, clientY).matrixTransform(this.plan.getScreenCTM().inverse());
    return [place.x, place.y];
  }

  /** Zoom, but keep one point of the paper where it is. */
  #zoomTo(zoom, left, top) {
    const [, , width, height] = this.layout.box;
    const wanted = Math.min(CLOSEST, Math.max(1, zoom));
    const share = [(left - this.view[0]) / this.view[2], (top - this.view[1]) / this.view[3]];
    this.view[2] = width / wanted;
    this.view[3] = height / wanted;
    this.view[0] = left - share[0] * this.view[2];
    this.view[1] = top - share[1] * this.view[3];
    this.#showView();
  }

  #showView() {
    const [left, top, width, height] = this.layout.box;
    // At least a part of the floor stays on the screen.
    this.view[0] = Math.min(left + width - this.view[2] * 0.6, Math.max(left - this.view[2] * 0.4, this.view[0]));
    this.view[1] = Math.min(top + height - this.view[3] * 0.6, Math.max(top - this.view[3] * 0.4, this.view[1]));
    if (this.zoom < 1.02) this.view = [...this.layout.box];
    this.plan.setAttribute('viewBox', this.view.map((value) => value.toFixed(3)).join(' '));
    this.#drawMarks();
  }

  #listen() {
    const { plan, fingers } = this;
    plan.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.#zoomTo(this.zoom * Math.exp(-event.deltaY * 0.0016), ...this.#paperAt(event.clientX, event.clientY));
    }, { passive: false });
    plan.addEventListener('pointerdown', (event) => {
      plan.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.wandered = fingers.size > 1 ? Infinity : 0;
    });
    plan.addEventListener('pointermove', (event) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const before = this.#grip();
      this.wandered += Math.hypot(event.clientX - finger.x, event.clientY - finger.y);
      const from = this.#paperAt(before.x, before.y);
      Object.assign(finger, { x: event.clientX, y: event.clientY });
      const after = this.#grip();
      if (before.size > 0 && after.size > 0) this.#zoomTo((this.zoom * after.size) / before.size, ...from);
      const to = this.#paperAt(after.x, after.y);
      this.view[0] += from[0] - to[0];
      this.view[1] += from[1] - to[1];
      this.#showView();
    });
    const release = (event) => {
      const wasTap = event.type === 'pointerup' && fingers.size === 1 && this.wandered < TAP_PIXELS;
      fingers.delete(event.pointerId);
      if (wasTap) this.#describe(zoneAt(this.layout.toWorld(...this.#paperAt(event.clientX, event.clientY))));
    };
    plan.addEventListener('pointerup', release);
    plan.addEventListener('pointercancel', release);
  }

  /** The middle of all fingers on the map, and how far they are apart. */
  #grip() {
    const all = [...this.fingers.values()];
    const [x, y] = ['x', 'y'].map((axis) => all.reduce((sum, finger) => sum + finger[axis], 0) / all.length);
    return { x, y, size: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
  }
}

// ---------------------------------------------------------------------------
// Marks. Each is drawn around its own middle, about two metres wide.
// ---------------------------------------------------------------------------

const INK = '#23262f';

/** Points up; the map turns it. */
function drawArrow(colour, size) {
  const d = `M0 ${-size}L${size * 0.78} ${size * 0.85}L0 ${size * 0.45}L${-size * 0.78} ${size * 0.85}Z`;
  return [svg('path', { d, fill: colour, stroke: INK, 'stroke-width': 0.22, 'stroke-linejoin': 'round' })];
}

function drawFace(source) {
  return [
    svg('clipPath', { id: 'boss-face' }, [svg('circle', { r: 1.35 })]),
    svg('circle', { r: 1.6, fill: '#cf3529', stroke: '#ffffff', 'stroke-width': 0.2 }),
    svg('image', { href: source, x: -1.45, y: -1.45, width: 2.9, height: 3.4, preserveAspectRatio: 'xMidYMin slice', 'clip-path': 'url(#boss-face)' }),
  ];
}

function drawTarget() {
  return [
    svg('circle', { class: 'mark-ring', r: 1.5, fill: 'none', stroke: '#cf3529', 'stroke-width': 0.3 }),
    svg('path', { d: 'M0 0C-1.5 -1.7 -1.2 -3.1 0 -3.1S1.5 -1.7 0 0Z', fill: '#cf3529', stroke: '#ffffff', 'stroke-width': 0.18 }),
    svg('circle', { cy: -2, r: 0.45, fill: '#ffffff' }),
  ];
}

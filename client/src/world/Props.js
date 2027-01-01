import * as THREE from 'three';
import { FLOORPLAN, HEADING, findObject, zoneAt } from '../../../shared/floorplan.js';
import { GeometryBatch } from './GeometryBatch.js';
import { monitor, mug } from './furniture.js';
import { createDice } from './canvas.js';

const DARK = '#23262d';
const STEEL = '#c3c8ce';
const { sin, cos, PI } = Math;

/**
 * Everything that can be used or pranked.
 *
 * `fixed` parts never change and are added to the office itself. `parts` appear and disappear
 * with the state of the object, and may move. `pictures` are screens and boards.
 */
export class Props {
  constructor({ office, materials, scene, particles }) {
    this.office = office;
    this.materials = materials;
    this.particles = particles;
    this.root = new THREE.Group();
    this.root.name = 'props';
    scene.add(this.root);
    this.parts = [];
    this.time = 0;
    this.kickedAt = -10;
    this.ringUntil = 0;
    this.#build();
  }

  #build() {
    const { sheet } = this.materials;
    const { panels } = this.office;
    for (const object of FLOORPLAN.objects) {
      const model = MODELS[object.type];
      if (!model) continue;
      const heading = model.heading ?? HEADING[object.face] ?? 0;
      const context = { object, sheet, dice: createDice(object.id.length * 31 + Math.round(object.x * 10)) };
      const batch = this.office.batchAt(object.x, object.z);
      if (model.fixed) batch.inside(object.x, 0, object.z, heading, () => model.fixed(batch, context));
      for (const [index, picture] of (model.pictures ?? []).entries()) {
        const { x = 0, y, z = 0, width, height, print, turn = 0, finish } = picture;
        const place = local(object, heading, x, z);
        panels.add(`${object.id}:${index}`, print, place.x, y, place.z, width, height, heading + turn, { finish });
      }
      for (const part of model.parts ?? []) this.#addPart(object, heading, part, context);
    }
    this.#addDesks(panels);
  }

  #addPart(object, heading, part, context) {
    const batch = new GeometryBatch();
    part.draw(batch, context);
    const group = new THREE.Group();
    const pivot = part.pivot ?? [0, 0, 0];
    const place = local(object, heading, pivot[0], pivot[2]);
    group.position.set(place.x, pivot[1], place.z);
    group.rotation.y = heading;
    for (const mesh of batch.build(this.materials.get, { name: object.id })) { mesh.matrixAutoUpdate = true; group.add(mesh); }
    this.root.add(group);
    this.parts.push({ object, zone: zoneAt(object), group, heading, home: group.position.clone(), when: part.when ?? null, animate: part.animate ?? null, isWanted: true });
  }

  /** Coworkers' desks: a live screen, a stapler and, sometimes, far too many sticky notes. */
  #addDesks(panels) {
    for (const object of FLOORPLAN.objects) {
      if (object.type !== 'deskComputer') continue;
      const desk = FLOORPLAN.furniture.find((item) => item.type === 'desk' && item.id === object.desk);
      const isTurned = Math.abs(sin(desk.heading)) > 0.5;
      const [width, depth] = isTurned ? [desk.d, desk.w] : [desk.w, desk.d];
      const place = local(desk, desk.heading, 0, depth * 0.2 - 0.004);
      panels.add(`${object.id}:0`, SCREENS[object.owner], place.x, desk.h + 0.11 + 0.168, place.z, 0.53, 0.306, desk.heading + PI);
      const context = { sheet: this.materials.sheet, dice: createDice(object.id.length * 7), width, depth };
      const anchor = { id: object.id, type: 'deskComputer', x: desk.x, z: desk.z };
      this.#addPart(anchor, desk.heading, { when: (effects) => !effects.missingStapler, draw: (b) => stapler(b, width / 2 - 0.34, 0.75, depth * 0.3) }, context);
      this.#addPart(anchor, desk.heading, { when: (effects) => effects.framedCoworker, draw: (b) => stapler(b, -0.32, 0.75, -0.02, '#f5b81c') }, context);
      this.#addPart(anchor, desk.heading, { when: (effects) => effects.stickyWrapped, draw: stickyNotes }, context);
    }
  }

  // ---- During the game -----------------------------------------------------------------------------

  /** Show the state the host has sent. */
  apply(objects, people) {
    this.objects = objects;
    const effectsOf = (id) => objects.get(id)?.effects ?? {};
    const isTrayOut = [...people.values()].some((person) => person.kind === 'peon' && person.held === 'teaTray');
    for (const part of this.parts) {
      const state = objects.get(part.object.id);
      part.effects = state?.effects ?? {};
      part.isWanted = !part.when || Boolean(part.when(part.effects, state ?? {}));
      if (part.object.type === 'teaTray') part.isWanted &&= !isTrayOut;
    }

    const { panels } = this.office;
    const boss = effectsOf('bossComputer');
    panels.show('bossComputer:0', boss.wallpaper ? 'screenGoat' : 'screenBoss', { upsideDown: Boolean(boss.flippedScreen) });
    panels.show('bossTv:0', effectsOf('bossTv').cartoons ? 'tvCartoon' : 'tvStocks');
    panels.show('meetingTv:0', effectsOf('meetingTv').wrongSlides ? 'slidesCats' : 'slidesGood');
    const ac = effectsOf('acPanel');
    panels.show('acPanel:0', ac.freezing ? 'acCold' : ac.boiling ? 'acHot' : 'acNormal');
    panels.show('microwave:0', effectsOf('microwave').popcorn ? 'microwavePopcorn' : 'microwaveClock');
    panels.show('whiteboard:0', effectsOf('whiteboard').doodle ? 'whiteboardDoodle' : 'whiteboardPlan');
    panels.show('bossNameplate:0', effectsOf('bossNameplate').renamedBoss ? 'nameplateRenamed' : 'nameplateBoss');
    const board = effectsOf('noticeboard');
    panels.show('noticeboard:0', board.fakeNotice ? 'noticeFake' : board.jumbledNotices ? 'noticeJumbled' : 'noticeNormal');
    for (const [owner, screen] of Object.entries(SCREENS)) {
      const effects = effectsOf(`pc-${owner}`);
      panels.show(`pc-${owner}:0`, effects.fakeNotification ? 'screenWon' : effects.coworkerWallpaper ? 'screenPotato' : screen);
    }
    this.office.chairs.setDrop('boss', effectsOf('bossChair').lowChair ? 0.16 : 0);
  }

  update(dt, camera) {
    this.time += dt;
    for (const part of this.parts) {
      part.group.visible = part.isWanted && this.office.isInView(part.object, part.zone, camera);
      if (part.group.visible && part.animate) part.animate(part.group, this.time, part, this);
    }
    if (!this.objects) return;
    this.steamIn = (this.steamIn ?? 0) - dt;
    if (this.steamIn > 0) return;
    this.steamIn = 0.22;
    const kettle = findObject('teaStation');
    this.particles.steam(kettle.x - 0.1, 1.25, kettle.z);
    const coffee = this.objects.get('coffeeMachine')?.effects ?? {};
    if (coffee.gurgling) { const { x, z } = findObject('coffeeMachine'); this.particles.steam(x, 1.4, z, '#d9c2a5', 0.3); }
    const oven = this.objects.get('microwave')?.effects ?? {};
    if (oven.popcorn) { const { x, z } = findObject('microwave'); this.particles.popcorn(x - 0.15, 1.2, z, 4); }
  }

  /** Short reactions to things that have just happened. */
  onSound(name) {
    if (name === 'use:football') this.kickedAt = this.time;
    if (name === 'phoneRing' || name === 'chicken') this.ringUntil = this.time + 2.2;
    if (name === 'printer' || name === 'use:printer') { const { x, z } = findObject('printer'); this.particles.papers(x, 1.1, z - 0.2, 3); }
    if (name === 'squeak' || name === 'whoopee' || name === 'slideDown') this.office.chairs.shake('boss');
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((child) => child.geometry?.dispose());
  }
}

/** World position of a point given in an object's own directions. */
function local(origin, heading, x, z) {
  return { x: origin.x + cos(heading) * x + sin(heading) * z, z: origin.z - sin(heading) * x + cos(heading) * z };
}

const SCREENS = { arvind: 'screenSheet', pinky: 'screenMail', bunty: 'screenLogin', kavya: 'screenSlides', harish: 'screenLogin', joy: 'screenCode', nitin: 'screenSheet', usha: 'screenMail', rehan: 'screenSlides', tara: 'screenLogin' };

// ---------------------------------------------------------------------------
// Small shapes
// ---------------------------------------------------------------------------

function stapler(b, x, y, z, colour = '#e5533d') {
  b.inside(x, y, z, 0.5, () => {
    b.box(0, 0, 0, 0.034, 0.014, 0.13, { colour: DARK, finish: 'satin' });
    b.box(0, 0.02, -0.004, 0.036, 0.03, 0.12, { colour, finish: 'gloss' });
  });
}

function stickyNotes(b, { sheet, dice, width, depth }) {
  const names = ['stickyYellow', 'stickyPink', 'stickyBlue'];
  for (let i = 0; i < 34; i++) b.inside(dice.range(-width / 2 + 0.08, width / 2 - 0.08), 0.757 + i * 0.0004, dice.range(-depth / 2 + 0.06, depth / 2 - 0.06), dice.range(-0.5, 0.5), () => b.panel(0, 0, 0, 0.13, 0.13, { facing: 'up', group: 'print', uv: sheet.uv(names[i % 3]) }));
  for (let i = 0; i < 16; i++) b.inside(dice.range(-0.24, 0.24), 0.75 + 0.14 + dice.range(0, 0.27), depth * 0.2 - 0.012, PI, () => b.panel(0, 0, 0, 0.13, 0.13, { group: 'print', uv: sheet.uv(names[i % 3]) }), { z: dice.range(-0.3, 0.3) });
}

function trophy(b, x, y, colour) {
  b.box(x, y, 0, 0.1, 0.035, 0.1, { colour: DARK, finish: 'gloss' });
  b.turned(x, y + 0.035, 0, [[0.03, 0], [0.012, 0.03], [0.012, 0.07], [0.05, 0.11], [0.06, 0.17], [0.054, 0.17], [0, 0.12]], { colour, finish: 'metal', sides: 16 });
  for (const side of [-1, 1]) b.pipe([[x + side * 0.055, y + 0.19, 0], [x + side * 0.09, y + 0.17, 0], [x + side * 0.075, y + 0.13, 0], [x + side * 0.045, y + 0.13, 0]], 0.007, { colour, finish: 'metal', sides: 5 });
  // A star on the front, so that everybody can see which way it looks.
  b.box(x, y + 0.13, 0.06, 0.03, 0.03, 0.006, { colour: '#ffffff', finish: 'gloss' });
}

function telephone(b, y, { colour = '#2b2e36' } = {}) {
  b.box(0, y, 0, 0.2, 0.045, 0.2, { colour, finish: 'satin', bevel: 0.015 });
  for (let i = 0; i < 12; i++) b.box(0.03 + (i % 3) * 0.03 - 0.005, y + 0.045, -0.05 + Math.floor(i / 3) * 0.032, 0.02, 0.008, 0.02, { colour: '#e9ecef' });
  b.box(0.045, y + 0.045, 0.072, 0.09, 0.006, 0.03, { colour: '#9be7ff', finish: 'softGlow' });
}

const receiver = (b, y) => b.pipe([[-0.06, y, -0.085], [-0.06, y + 0.032, -0.06], [-0.06, y + 0.032, 0.06], [-0.06, y, 0.085]], 0.02, { colour: DARK, finish: 'satin' });

function jar(b, x, y, z, content, lid) {
  b.cylinder(x, y, z, 0.05, 0.12, { colour: content, finish: 'gloss', sides: 14 });
  b.cylinder(x, y + 0.12, z, 0.053, 0.025, { colour: lid, finish: 'satin', sides: 14 });
}

function football(b) {
  b.sphere(0, 0, 0, 0.115, { colour: '#ffffff', finish: 'gloss', sides: 18 });
  for (const [x, y, z] of [[0, 1, 0], [0, -1, 0], [0.89, 0.45, 0], [-0.72, 0.45, 0.53], [0.28, 0.45, 0.85], [0.28, 0.45, -0.85], [-0.72, 0.45, -0.53], [-0.89, -0.45, 0], [0.72, -0.45, 0.53], [-0.28, -0.45, 0.85]]) b.sphere(x * 0.083, y * 0.083, z * 0.083, 0.038, { colour: DARK, finish: 'gloss', sides: 6 });
}

const standeeCard = (b, { sheet }) => {
  b.panel(0, 0.86, 0.012, 0.84, 1.68, { group: 'print', uv: sheet.uv('standee') });
  b.inside(0, 0, -0.012, PI, () => b.panel(0, 0.86, 0, 0.84, 1.68, { group: 'print', uv: sheet.uv('standee', { mirrored: true }) }));
  b.box(0, 0, 0, 0.6, 0.03, 0.26, { colour: '#c98f56' });
};

const duck = (b, x, y, z) => {
  b.sphere(x, y + 0.09, z, 0.12, { colour: '#ffd21f', finish: 'gloss', stretch: 0.8 });
  b.sphere(x, y + 0.24, z + 0.05, 0.08, { colour: '#ffd21f', finish: 'gloss' });
  b.box(x, y + 0.215, z + 0.13, 0.065, 0.025, 0.07, { colour: '#f08a24', finish: 'gloss' });
  for (const side of [-0.035, 0.035]) b.sphere(x + side, y + 0.27, z + 0.115, 0.013, { colour: DARK, finish: 'gloss', sides: 6 });
};

const shakeWith = (effect, amount = 0.012) => (group, t, part) => { group.position.x = part.home.x + (part.effects[effect] ? sin(t * 47) * amount : 0); };

// ---------------------------------------------------------------------------
// One model per object type. Origin: on the floor below the object, front towards +z.
// ---------------------------------------------------------------------------
const MODELS = {
  // ---- Boss's cabin ---------------------------------------------------------------------------
  bossComputer: {
    heading: HEADING.W,
    fixed(b, { sheet }) {
      monitor(b, 0, 0.76, 0, { sheet, width: 0.66, heading: 0 });
      b.box(0, 0.76, 0.3, 0.42, 0.018, 0.14, { colour: '#2b2e36', finish: 'satin' });
      b.panel(0, 0.7795, 0.3, 0.41, 0.13, { facing: 'up', group: 'print', uv: sheet.uv('keyboard') });
      b.sphere(-0.31, 0.772, 0.3, 0.034, { colour: '#d9a441', finish: 'metal', stretch: 0.5, sides: 10 });
    },
    pictures: [{ y: 0.76 + 0.11 + 0.198, z: 0.004, width: 0.63, height: 0.366, print: 'screenBoss' }],
  },
  bossMug: { parts: [{ draw: (b) => { mug(b, 0, 0.76, 0, '#c1121f', 1.35); b.cylinder(0, 0.76 + 0.095, 0, 0.044, 0.006, { colour: '#b06a2c', finish: 'gloss', sides: 14 }); b.cylinder(0, 0.76, 0, 0.075, 0.008, { colour: '#8a5a30', sides: 18 }); } }] },
  bossChair: { heading: HEADING.E, parts: [{ when: (effects, state) => effects.whoopee && !state.shown?.whoopee, draw: (b) => { b.sphere(0, 0.5, 0.02, 0.15, { colour: '#ff5a7a', finish: 'gloss', stretch: 0.32 }); b.box(0, 0.485, 0.17, 0.07, 0.02, 0.09, { colour: '#e0405f', finish: 'gloss' }); } }] },
  // The duck only shows itself when he opens the drawer.
  bossDrawer: { heading: HEADING.E, parts: [{ when: (effects, state) => state.shown?.duckDrawer, draw: (b) => duck(b, 0, 0.92, 0), animate: (group, t, part) => { group.position.y = part.home.y + Math.abs(sin(t * 9)) * 0.05; } }] },
  bossPhone: {
    heading: HEADING.W,
    fixed: (b) => telephone(b, 0.76, { colour: '#7a2e24' }),
    parts: [
      { draw: (b) => receiver(b, 0.81), animate: (group, t, part, props) => { const rings = props.ringUntil > t; group.position.y = rings ? 0.02 + Math.abs(sin(t * 40)) * 0.02 : 0; group.rotation.z = rings ? sin(t * 50) * 0.12 : 0; } },
      { when: (effects) => effects.tapedPhone, draw: (b) => { for (const z of [-0.045, 0.045]) b.box(-0.05, 0.805, z, 0.15, 0.052, 0.025, { colour: '#e8dcb8', finish: 'gloss' }); } },
    ],
  },
  bossFiles: {
    heading: HEADING.W,
    parts: [
      { when: (effects) => !effects.shuffledFiles, draw: (b, { sheet }) => { ['#c98f56', '#2f6fd6', '#e5533d'].forEach((colour, i) => b.box(0, 0.76 + i * 0.022, 0, 0.25, 0.02, 0.33, { colour, finish: 'satin' })); b.panel(0, 0.829, 0, 0.2, 0.27, { facing: 'up', group: 'print', uv: sheet.uv('report') }); } },
      { when: (effects) => effects.shuffledFiles, draw: (b, { sheet, dice }) => { for (let i = 0; i < 12; i++) b.inside(dice.range(-0.14, 0.14), 0.763 + i * 0.0035, dice.range(-0.13, 0.13), dice.range(-1.6, 1.6), () => b.panel(0, 0, 0, 0.2, 0.27, { facing: 'up', group: 'print', uv: sheet.uv(i % 3 ? 'paper' : 'report') })); } },
      { when: (effects) => effects.comicReport, draw: (b, { sheet }) => b.inside(0.02, 0.834, 0, 0.12, () => b.panel(0, 0, 0, 0.21, 0.28, { facing: 'up', group: 'print', uv: sheet.uv('comic') })) },
    ],
  },
  acPanel: { fixed: (b) => { b.box(0, 1.36, 0.075, 0.24, 0.17, 0.03, { colour: '#f7f7f4', finish: 'satin' }); b.box(0.9, 2.35, 0.17, 1.15, 0.32, 0.24, { colour: '#fbfbf9', finish: 'satin', bevel: 0.05 }); b.box(0.9, 2.37, 0.285, 1.0, 0.05, 0.03, { colour: '#5a606b' }); }, pictures: [{ y: 1.45, z: 0.092, width: 0.17, height: 0.105, print: 'acNormal' }] },
  awardShelf: {
    fixed: (b) => { b.box(0, 1.42, 0.08, 1.05, 0.035, 0.24, { colour: '#6f4326', finish: 'gloss' }); for (const x of [-0.42, 0.42]) b.box(x, 1.32, 0.05, 0.03, 0.1, 0.16, { colour: '#d9a441', finish: 'metal' }); },
    parts: [
      { pivot: [0, 1.455, 0.09], draw: (b) => { trophy(b, -0.34, 0, '#ffd45e'); trophy(b, 0.34, 0, '#d9dee3'); }, animate: (group, t, part) => { group.rotation.y = part.heading + (part.effects.backwardAwards ? PI : 0); } },
      { pivot: [0, 1.455, 0.09], when: (effects) => !effects.spoonAward, draw: (b) => trophy(b, 0, 0, '#ffd45e'), animate: (group, t, part) => { group.rotation.y = part.heading + (part.effects.backwardAwards ? PI : 0); } },
      { pivot: [0, 1.455, 0.09], when: (effects) => effects.spoonAward, draw: (b) => { b.box(0, 0, 0, 0.12, 0.05, 0.1, { colour: DARK, finish: 'gloss' }); b.bar([0, 0.05, 0], [0, 0.2, 0], 0.012, { colour: STEEL, finish: 'metal' }); b.sphere(0, 0.25, 0, 0.05, { colour: STEEL, finish: 'metal', stretch: 1.4 }); } },
    ],
  },
  bossTv: { fixed: (b) => b.box(0, 1.36, 0.07, 1.08, 0.68, 0.045, { colour: '#17181c', finish: 'gloss' }), pictures: [{ y: 1.7, z: 0.096, width: 1.02, height: 0.62, print: 'tvStocks', finish: 'glow' }] },
  bossNameplate: { pictures: [{ y: 1.76, z: 0.02, width: 0.6, height: 0.206, print: 'nameplateBoss', finish: 'satin' }] },
  bossDoorway: { parts: [{ when: (effects) => effects.standeeAmbush, draw: (b, context) => b.inside(0, 0, 0, HEADING.W, () => standeeCard(b, context)) }] },

  // ---- Office floor ------------------------------------------------------------------------------
  wallClock: {
    fixed: (b, { sheet }) => { b.panel(0, 2.25, 0.035, 0.52, 0.52, { group: 'print', uv: sheet.uv('clockOffice') }); },
    parts: [
      { pivot: [0, 2.25, 0.05], draw: (b) => b.box(0, -0.02, 0, 0.022, 0.15, 0.008, { colour: DARK }), animate: (group, t, { effects }) => { group.rotation.z = -clockTime(effects, t).hours * (PI / 6); } },
      { pivot: [0, 2.25, 0.058], draw: (b) => b.box(0, -0.02, 0, 0.014, 0.21, 0.008, { colour: '#c1121f' }), animate: (group, t, { effects }) => { group.rotation.z = -clockTime(effects, t).minutes * (PI / 30); } },
    ],
  },
  noticeboard: { fixed: (b) => b.box(0, 1.12, 0.085, 1.32, 0.98, 0.035, { colour: '#8a5a30', finish: 'satin' }), pictures: [{ y: 1.61, z: 0.106, width: 1.24, height: 0.912, print: 'noticeNormal', finish: 'matte' }] },
  lightSwitch: { fixed: (b) => { b.box(0, 1.22, 0.02, 0.2, 0.14, 0.02, { colour: '#fafafa', finish: 'satin' }); for (const x of [-0.045, 0.045]) b.box(x, 1.25, 0.035, 0.05, 0.08, 0.015, { colour: '#e9ecef', finish: 'satin' }); } },
  speaker: { parts: [{ draw: (b) => { b.box(0, 1.5, 0.12, 0.26, 0.42, 0.2, { colour: DARK, finish: 'satin', bevel: 0.03 }); for (const [y, r] of [[1.62, 0.085], [1.8, 0.05]]) { b.inside(0, y, 0.222, 0, () => b.cylinder(0, -0.01, 0, r, 0.02, { colour: '#5a606b', finish: 'metal' }), { x: PI / 2 }); b.sphere(0, y, 0.232, r * 0.45, { colour: DARK, finish: 'gloss', stretch: 0.6 }); } }, animate: (group, t, part) => { const beat = part.effects.loudSong ? Math.abs(sin(t * 7)) : 0; group.scale.setScalar(1 + beat * 0.07); group.position.y = -1.6 * beat * 0.07; } }] },
  whiteboard: { fixed: (b) => { b.box(0, 0.86, 0.0, 0.96, 0.68, 0.03, { colour: STEEL, finish: 'metal' }); b.box(0, 0.83, 0.03, 0.8, 0.02, 0.06, { colour: STEEL, finish: 'metal' }); }, pictures: [{ y: 1.2, z: 0.017, width: 0.92, height: 0.613, print: 'whiteboardPlan', finish: 'gloss' }] },
  dustbin: { parts: [{ when: (effects) => effects.spilledBin, draw: (b, { dice }) => { for (let i = 0; i < 16; i++) { const a = dice.range(0, 6.28); const r = dice.range(0.25, 0.75); b.sphere(cos(a) * r, 0.05, sin(a) * r, dice.range(0.035, 0.06), { colour: dice.pick(['#fdfdf8', '#f5e9c8', '#d9dee3', '#ffe066']), sides: 6 }); } b.inside(0.42, 0.06, 0.1, 0.4, () => b.box(0, 0, 0, 0.09, 0.13, 0.09, { colour: '#c1121f', finish: 'satin' }), { z: 1.4 }); } }] },
  tree: {
    parts: [{
      pivot: [0, 0.75, 0],
      draw(b, { dice }) {
        b.cylinder(0, 0, 0, 0.11, 0.12, { colour: '#c1121f', finish: 'satin', sides: 14 });
        b.cylinder(0, 0.1, 0, 0.03, 0.12, { colour: '#8a5a30', sides: 8 });
        for (let i = 0; i < 5; i++) b.turned(0, 0.17 + i * 0.13, 0, [[0.27 - i * 0.05, 0], [0.15 - i * 0.03, 0.1], [0.05 - i * 0.008, 0.19]], { colour: i % 2 ? '#2f7a3a' : '#3f8f45', sides: 12 });
        for (let i = 0; i < 24; i++) { const level = i / 24; const a = i * 2.4; const r = (0.27 - level * 0.21) * 0.95; b.sphere(cos(a) * r, 0.2 + level * 0.6, sin(a) * r, dice.range(0.018, 0.028), { colour: ['#ff5a5f', '#f5b81c', '#58b4e8', '#ffffff'][i % 4], finish: i % 2 ? 'glow' : 'gloss', sides: 7 }); }
        b.sphere(0, 0.93, 0, 0.045, { colour: '#ffe066', finish: 'glow', sides: 8 });
      },
      animate: (group, t, part) => { const sings = part.effects.singingTree; group.rotation.z = sings ? sin(t * 7) * 0.13 : 0; group.scale.y = sings ? 1 + Math.abs(sin(t * 14)) * 0.07 : 1; },
    }],
  },
  deskPhone: { heading: PI, fixed: (b) => { telephone(b, 0.75); receiver(b, 0.8); } },
  meetingTv: { fixed: (b) => { b.box(0, 1.0, 0.1, 1.95, 1.18, 0.05, { colour: '#17181c', finish: 'gloss' }); }, pictures: [{ y: 1.59, z: 0.128, width: 1.87, height: 1.1, print: 'slidesGood', finish: 'glow' }] },
  supplyShelf: {
    fixed(b, { sheet }) {
      const [low, high] = [0.92, 1.34];
      b.turned(-1.1, low, 0.02, [[0, 0], [0.1, 0.02], [0.11, 0.04], [0.07, 0.07], [0, 0.075]], { colour: '#ff5a7a', finish: 'gloss' });
      b.sphere(-0.75, low + 0.06, 0.03, 0.07, { colour: '#ffd21f', finish: 'gloss', stretch: 0.85 }); b.sphere(-0.75, low + 0.15, 0.06, 0.045, { colour: '#ffd21f', finish: 'gloss' }); b.box(-0.75, low + 0.135, 0.11, 0.035, 0.014, 0.03, { colour: '#f08a24' });
      for (let i = 0; i < 4; i++) b.bar([-0.45 + i * 0.035, low, 0.02], [-0.45 + i * 0.035, low + 0.15, 0.02], 0.012, { colour: ['#e5533d', '#2f6fd6', '#23262d', '#3f8f45'][i], finish: 'satin' });
      b.pipe(Array.from({ length: 14 }, (_, i) => [cos((i / 14) * 2 * PI) * 0.05 - 0.05, low + 0.055 + sin((i / 14) * 2 * PI) * 0.05, 0.03]), 0.018, { colour: '#e8c98a', finish: 'gloss', closed: true });
      ['#ffe066', '#ff9ecd', '#9bdcff'].forEach((colour, i) => b.box(0.22, low + i * 0.03, 0.02, 0.12, 0.028, 0.12, { colour }));
      b.inside(0.6, low + 0.15, 0.03, 0, () => b.panel(0, 0, 0, 0.2, 0.27, { group: 'print', uv: sheet.uv('comic') }), { x: -0.2 });
      b.box(1.0, low, 0.02, 0.12, 0.04, 0.1, { colour: DARK }); b.bar([1.0, low + 0.04, 0.02], [1.0, low + 0.17, 0.02], 0.011, { colour: '#ffd45e', finish: 'metal' }); b.sphere(1.0, low + 0.22, 0.02, 0.045, { colour: '#ffd45e', finish: 'metal', stretch: 1.4 });
      b.sphere(-0.9, high + 0.04, 0.04, 0.05, { colour: '#62b862', finish: 'gloss', stretch: 0.7 }); for (const x of [-0.92, -0.88]) b.sphere(x, high + 0.075, 0.08, 0.012, { colour: '#ffffff', sides: 6 });
      b.turned(0.1, high, 0.03, [[0.07, 0], [0.065, 0.03], [0.004, 0.12]], { colour: '#f2a0a8', sides: 3, smooth: false });
    },
  },

  // ---- Corridors and reception -----------------------------------------------------------------------
  waterDispenser: {
    parts: [{ draw: (b) => { b.cylinder(0, 0.94, 0, 0.13, 0.32, { colour: '#8ccff5', finish: 'gloss', sides: 18 }); b.turned(0, 1.26, 0, [[0.13, 0], [0.09, 0.06], [0.05, 0.07]], { colour: '#a9dcf8', finish: 'gloss' }); }, animate: shakeWith('burpingWater', 0.006) }],
  },
  standee: { parts: [{ when: (effects, state) => !state.taken, draw: standeeCard }] },
  football: {
    fixed: (b) => { b.inside(0.42, 0.115, -0.1, 0.8, () => football(b)); b.box(0.18, 0, -0.22, 0.75, 0.03, 0.05, { colour: '#f5b81c' }); },
    parts: [{ pivot: [0, 0.115, 0], draw: football, animate(group, t, part, props) { const since = t - props.kickedAt; const away = since < 1.6 ? Math.abs(sin((since / 1.6) * PI * 2)) * (1 - since / 1.6) : 0; group.position.set(part.home.x, part.home.y + away * 0.7, part.home.z - away * 0.62); group.rotation.x = since < 1.6 ? since * 14 : 0; } }],
  },
  receptionBell: { fixed: (b) => { b.cylinder(0, 1.05, 0, 0.055, 0.015, { colour: DARK, finish: 'satin' }); b.sphere(0, 1.065, 0, 0.048, { colour: '#ffd45e', finish: 'metal', stretch: 0.8 }); b.cylinder(0, 1.1, 0, 0.008, 0.025, { colour: '#ffd45e', finish: 'metal' }); } },
  receptionMic: { fixed: (b) => { b.cylinder(0, 1.05, 0, 0.06, 0.02, { colour: DARK, finish: 'satin' }); b.pipe([[0, 1.06, 0], [0.01, 1.2, 0], [-0.05, 1.32, 0]], 0.009, { colour: STEEL, finish: 'metal' }); b.sphere(-0.06, 1.335, 0, 0.03, { colour: DARK, finish: 'satin' }); } },

  // ---- Pantry -------------------------------------------------------------------------------------------
  coffeeMachine: {
    heading: 0,
    parts: [{
      draw(b) {
        b.box(0, 0.92, 0, 0.42, 0.46, 0.34, { colour: '#c1121f', finish: 'gloss', bevel: 0.04 });
        b.box(0, 0.95, 0.12, 0.32, 0.22, 0.14, { colour: '#17181c', finish: 'satin' });
        b.box(0, 1.22, 0.165, 0.34, 0.11, 0.02, { colour: STEEL, finish: 'metal' });
        for (const [x, colour] of [[-0.1, '#3ddc84'], [0, '#f5b81c'], [0.1, '#58b4e8']]) b.sphere(x, 1.275, 0.18, 0.016, { colour, finish: 'glow', sides: 8 });
        for (const x of [-0.06, 0.06]) b.cylinder(x, 1.12, 0.17, 0.014, 0.06, { colour: STEEL, finish: 'metal', sides: 8 });
        mug(b, 0, 0.955, 0.17, '#ffffff', 0.95);
        b.box(0, 1.38, 0, 0.3, 0.05, 0.24, { colour: '#7a0d16', finish: 'satin' });
      },
      animate: shakeWith('gurgling'),
    }],
  },
  teaStation: {
    fixed(b) {
      b.box(-0.05, 0.92, 0, 0.5, 0.05, 0.36, { colour: '#3a3e46', finish: 'satin' });
      for (const x of [-0.17, 0.09]) b.ring(x, 0.975, 0.02, 0.07, 0.008, { colour: '#17181c' });
      b.turned(-0.17, 0.98, 0.02, [[0.085, 0], [0.105, 0.04], [0.09, 0.13], [0.045, 0.16], [0.02, 0.165], [0.018, 0.19]], { colour: '#f5b81c', finish: 'gloss' });
      b.pipe([[-0.1, 1.05, 0.03], [-0.04, 1.08, 0.05], [-0.02, 1.14, 0.06]], 0.016, { colour: '#f5b81c', finish: 'gloss' });
      b.pipe([[-0.24, 1.12, 0.02], [-0.19, 1.24, 0.02], [-0.12, 1.22, 0.02], [-0.1, 1.12, 0.02]], 0.011, { colour: '#23262d' });
      b.turned(0.09, 0.98, 0.02, [[0.075, 0], [0.08, 0.1], [0.075, 0.1], [0.07, 0.01], [0, 0.01]], { colour: STEEL, finish: 'metal', smooth: false });
      b.bar([0.17, 1.06, 0.02], [0.32, 1.09, 0.06], 0.01, { colour: '#23262d' });
    },
  },
  jars: { fixed: (b) => { jar(b, -0.08, 0.92, 0.05, '#ffffff', '#2f6fd6'); jar(b, 0.06, 0.92, 0.05, '#fff0d8', '#e5533d'); jar(b, 0.2, 0.92, 0.03, '#8a4b2a', '#3f8f45'); } },
  teaTray: {
    parts: [{ when: (effects) => !effects.missingTray, draw: (b) => { b.box(0, 0.925, 0, 0.46, 0.012, 0.32, { colour: STEEL, finish: 'metal' }); for (const [x, z, colour] of [[-0.14, 0.05, '#ffffff'], [0, 0.07, '#c1121f'], [0.14, 0.04, '#ffffff'], [-0.07, -0.08, '#f5b81c'], [0.08, -0.08, '#ffffff']]) mug(b, x, 0.937, z, colour); } }],
  },
  cupShelf: { heading: HEADING.W, parts: [{ when: (effects) => !effects.missingCups, draw: (b) => { for (const x of [-0.16, 0, 0.16]) for (let i = 0; i < 4; i++) mug(b, x, 0.92 + i * 0.066, 0.02, ['#ffffff', '#f5b81c', '#58b4e8'][(i + Math.round(x * 6) + 3) % 3], 1.05); } }] },
  microwave: { heading: HEADING.W, fixed: (b) => { b.box(0, 0.92, 0, 0.5, 0.3, 0.36, { colour: '#e9ecef', finish: 'brushed', bevel: 0.02 }); b.box(-0.06, 0.955, 0.182, 0.33, 0.23, 0.012, { colour: '#17181c', finish: 'gloss' }); b.box(0.1, 0.98, 0.195, 0.015, 0.18, 0.02, { colour: STEEL, finish: 'metal' }); }, pictures: [{ x: 0.185, y: 1.15, z: 0.184, width: 0.1, height: 0.062, print: 'microwaveClock', finish: 'glow' }] },
  snackShelf: {
    fixed: (b) => { b.turned(0, 0.98, 0.04, [[0.1, 0], [0.19, 0.03], [0, 0.02]], { colour: '#ffffff', finish: 'gloss' }); for (const [x, z] of [[-0.07, 0.02], [0.06, 0], [0, 0.09]]) b.turned(x, 1.0, z, [[0.055, 0], [0.05, 0.025], [0.004, 0.09]], { colour: '#d99a45', sides: 3, smooth: false }); },
    parts: [{ when: (effects) => effects.rubberBreakfast, draw: (b) => b.turned(0.01, 1.06, 0.03, [[0.055, 0], [0.05, 0.025], [0.004, 0.09]], { colour: '#f2a0a8', sides: 3, smooth: false }) }],
  },
};

function clockTime(effects, t) {
  if (effects.clockFast) return { hours: 13, minutes: 0 };
  if (effects.clockSlow) return { hours: 9, minutes: 0 };
  const minutes = 8 + t / 20;
  return { hours: 10 + minutes / 60, minutes };
}

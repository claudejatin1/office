import { findMission } from './missions/index.js';
import { STEP_KINDS } from './missions/steps.js';
import { FLOORPLAN, findObject } from './floorplan.js';
import { OBJECT_TYPES } from './objects.js';
import { ITEMS } from './items.js';
import { STRIKES_ALLOWED } from './constants.js';

/** Objects where an item can be picked up. */
export function sourcesOf(item) {
  return FLOORPLAN.objects
    .filter((object) => Object.values(OBJECT_TYPES[object.type].actions).some((action) => action.gives === item))
    .map((object) => object.id);
}

/** The item a step cannot be done without. */
function itemNeededFor(step) {
  if (step.kind === 'take') return null;
  if (step.item) return step.item;
  if (step.kind !== 'prank') return null;
  return OBJECT_TYPES[findObject(step.objects[0]).type].actions[step.action].needs ?? null;
}

/** Runs one mission at a time: steps, clock, rules, and the result. */
export class MissionManager {
  constructor(sim) {
    this.sim = sim;
    this.current = null;
  }

  get isRunning() { return this.current?.status === 'running'; }

  start(missionId) {
    const mission = findMission(missionId);
    if (!mission) return false;
    this.current = {
      mission,
      index: 0,
      state: {},
      status: 'running',
      startedAt: this.sim.time,
      endsAt: this.sim.time + mission.timeLimit,
      witnesses: 0,
      caught: 0,
      result: null,
    };
    this.sim.touchHud();
    return true;
  }

  /** The clock stands still while players watch a scene. */
  extendTime(seconds) {
    if (!this.isRunning || seconds <= 0) return;
    this.current.endsAt += seconds;
    this.sim.touchHud();
  }

  stop() {
    this.current = null;
    this.sim.touchHud();
  }

  /** What the boss says when the last step has just happened to him. */
  get finale() { return this.current?.status === 'won' ? this.current.mission.finale ?? null : null; }

  get step() {
    return this.isRunning ? this.current.mission.steps[this.current.index] : null;
  }

  /** Something happened in the office. */
  handle(event) {
    if (!this.isRunning) return;
    const { current, sim } = this;
    if (event.type === 'witnessed' && event.reaction !== 'ignore') {
      current.witnesses++;
      const limit = current.mission.maxWitnesses;
      if (limit !== undefined && current.witnesses > limit) return this.fail('Too many people saw you.');
    }
    if (event.type === 'caught') {
      current.caught++;
      if (current.mission.noCatch) return this.fail('You were caught. So much for the perfect crime.');
      const allowed = STRIKES_ALLOWED + (sim.players.size - 1) * 2;
      if (current.caught >= allowed) return this.fail('Caught too many times. The boss has had enough.');
    }
    const kind = STEP_KINDS[this.step.kind];
    if (kind.onEvent?.(this.step, current.state, sim, event)) this.#advance();
    else sim.touchHud();
    return undefined;
  }

  update(dt) {
    if (!this.isRunning) return;
    const kind = STEP_KINDS[this.step.kind];
    if (kind.update?.(this.step, this.current.state, this.sim, dt)) this.#advance();
    if (this.isRunning && this.sim.time > this.current.endsAt) this.fail('Time is up. The office wins today.');
  }

  #advance() {
    const { current, sim } = this;
    const finished = this.step;
    current.index++;
    current.state = {};
    sim.touchHud();
    if (current.index >= current.mission.steps.length) this.#succeed();
    else sim.tellEveryone('stepDone', { label: finished.label, next: this.step.label });
  }

  #succeed() {
    const { current, sim } = this;
    const { mission } = current;
    const timeLeft = Math.max(0, current.endsAt - sim.time);
    const bonuses = [
      ['Mission reward', mission.reward],
      ['Speed bonus', Math.round(mission.reward * 0.4 * (timeLeft / mission.timeLimit))],
      ['Never caught', current.caught === 0 ? Math.round(mission.reward * 0.2) : 0],
      ['Unseen', current.witnesses === 0 ? Math.round(mission.reward * 0.15) : 0],
    ].filter(([, points]) => points > 0);
    const total = bonuses.reduce((sum, [, points]) => sum + points, 0);
    const stars = 1 + (current.caught === 0 ? 1 : 0) + (timeLeft > mission.timeLimit * 0.35 && current.witnesses <= 2 ? 1 : 0);
    current.status = 'won';
    current.result = { won: true, stars, bonuses, total, seconds: Math.round(sim.time - current.startedAt) };
    for (const player of sim.players.values()) {
      sim.awardPoints(player, total, null);
      sim.emote(player, 'cheer');
    }
    sim.tellEveryone('missionEnded', { missionId: mission.id, ...current.result });
    sim.touchHud();
  }

  fail(reason) {
    if (!this.isRunning) return;
    const { current, sim } = this;
    current.status = 'lost';
    current.result = { won: false, stars: 0, bonuses: [], total: 0, reason, seconds: Math.round(sim.time - current.startedAt) };
    sim.tellEveryone('missionEnded', { missionId: current.mission.id, ...current.result });
    sim.touchHud();
  }

  /** What the HUD shows. */
  view() {
    if (!this.current) return null;
    const { mission, index, state, status, endsAt, result } = this.current;
    return {
      id: mission.id,
      name: mission.name,
      status,
      result,
      endsAt: Math.round(endsAt * 10) / 10,
      steps: mission.steps.map((step, i) => ({
        label: step.label,
        done: i < index,
        active: i === index && status === 'running',
        progress: i === index ? STEP_KINDS[step.kind].progress?.(step, state) ?? null : null,
      })),
      missing: this.missingItem()?.name ?? null,
      /** The item or action to highlight when there are several to choose from. */
      wantedItem: this.missingItem()?.item ?? (this.step?.kind === 'take' ? this.step.item : null),
      wantedAction: ['prank', 'talk'].includes(this.step?.kind) ? this.step.action : null,
      /** Who has to be hit with the toy hammer. */
      victims: this.step?.victims ?? null,
      focus: this.focus(),
      delivery: this.delivery,
    };
  }

  /** What has to be put down in which room right now, if the current step is about that. */
  get delivery() {
    const { step } = this;
    return step?.kind === 'hide' && step.zone ? { item: step.item, zone: step.zone } : null;
  }

  /** The step needs an item that nobody is carrying any more, e.g. because it was confiscated. */
  missingItem() {
    const item = this.step && itemNeededFor(this.step);
    if (!item || [...this.sim.players.values()].some((player) => player.held === item)) return null;
    const dropped = [...this.sim.drops.values()].filter((drop) => drop.item === item).map((drop) => `drop:${drop.id}`);
    return { item, name: ITEMS[item].name, targets: [...dropped, ...sourcesOf(item).map((id) => `object:${id}`)] };
  }

  /** Where the players should look next. */
  focus() {
    if (!this.step) return null;
    const missing = this.missingItem();
    if (missing) return { targets: missing.targets, point: null, points: null, boss: false, desk: false };
    const { targets = [], zone, points, boss, desk } = STEP_KINDS[this.step.kind].focus?.(this.step, this.current.state) ?? {};
    const area = zone && FLOORPLAN.zones.find((candidate) => candidate.id === zone);
    const point = area
      ? { x: (area.rects[0].x1 + area.rects[0].x2) / 2, z: (area.rects[0].z1 + area.rects[0].z2) / 2 }
      : points?.[0] ?? null;
    return { targets, point, points: points ?? null, boss: Boolean(boss), desk: Boolean(desk) };
  }
}

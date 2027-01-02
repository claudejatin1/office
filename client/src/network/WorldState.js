import { lerp, lerpAngle } from '../../../shared/geometry.js';
import { BOSS, COWORKERS, HR, PEON } from '../../../shared/roster.js';
import { NEIGHBOURS } from '../../../shared/neighbours.js';

const STAFF = new Map([
  [BOSS.id, { kind: 'boss', profile: BOSS }],
  [PEON.id, { kind: 'peon', profile: PEON }],
  [HR.id, { kind: 'hr', profile: HR }],
  ...COWORKERS.map((profile) => [profile.id, { kind: 'coworker', profile }]),
  ...NEIGHBOURS.map((profile) => [profile.id, { kind: 'neighbour', profile }]),
]);
const KEEP_SAMPLES = 8;

/**
 * The browser's copy of the game: where everybody is, what is on the floor, what the HUD shows.
 *
 * Positions arrive ten to twenty times a second. They are shown a fraction of a second late, so
 * that there is always a position before and after the moment being drawn to move between.
 */
export class WorldState {
  constructor() {
    this.playerId = null;
    this.people = new Map();
    this.objects = new Map();
    this.drops = new Map();
    this.seatOccupants = new Map();
    this.hud = null;
    this.meters = { irritation: 0, alert: false, endless: 60 };
    this.team = new Map();
    this.me = null;
    this.serverTime = 0;
    this.offset = null;
    this.delay = 0.1;
  }

  // ---- Messages -------------------------------------------------------------------------------

  /** Replace everything at the start of a game. */
  reset(message, delay) {
    this.playerId = message.you;
    this.delay = delay;
    this.offset = null;
    this.people.clear();
    this.seatOccupants.clear();
    this.hud = message.hud;
    this.setObjects(message.objects);
    this.#addSnapshot(message.snapshot);
    this.me = message.player;
  }

  apply(message) {
    if (message.hud) this.hud = message.hud;
    if (message.objects) this.setObjects(message.objects);
    if (message.meters) this.meters = message.meters;
    this.#addSnapshot(message.snapshot);
    if (message.you) this.me = message.you;
  }

  setObjects({ objects, drops }) {
    this.objects.clear();
    for (const [id, state] of Object.entries(objects)) {
      // A prank that has just gone off can still be seen for a while.
      const shown = state.shown ?? [];
      this.objects.set(id, {
        effects: Object.fromEntries([...state.effects, ...shown].map((effect) => [effect, true])),
        shown: Object.fromEntries(shown.map((effect) => [effect, true])),
        taken: state.taken,
      });
    }
    this.drops = new Map(drops.map((drop) => [drop.id, drop]));
  }

  #addSnapshot({ t, people, team, gone = [] }) {
    this.serverTime = t;
    const now = performance.now() / 1000;
    const offset = t - now;
    // Follow the server's clock gently; jump only when it is far off.
    if (this.offset === null || Math.abs(offset - this.offset) > 0.5) this.offset = offset;
    else this.offset += (offset - this.offset) * (offset > this.offset ? 0.2 : 0.02);

    for (const [id, x, z, yaw, anim, held, seatId, state, hat] of people) {
      if (!this.people.has(id)) this.people.set(id, this.#createPerson(id));
      const person = this.people.get(id);
      Object.assign(person, { latest: { x, z, yaw }, anim, held: held || null, seatId: seatId || null, state: state || null, hat: hat ?? null });
    }
    for (const id of gone) this.people.delete(id);
    for (const person of this.people.values()) {
      person.samples.push({ t, ...person.latest });
      if (person.samples.length > KEEP_SAMPLES) person.samples.shift();
    }
    this.seatOccupants.clear();
    for (const person of this.people.values()) if (person.seatId) this.seatOccupants.set(person.seatId, person.id);
    for (const [id, points, suspicion, strikes] of team) this.team.set(id, { points, suspicion, strikes });
    for (const id of this.team.keys()) if (!team.some(([other]) => other === id)) this.team.delete(id);
  }

  #createPerson(id) {
    const staff = STAFF.get(id);
    const player = this.hud?.players.find((candidate) => candidate.id === id);
    return {
      id, kind: staff?.kind ?? 'player', name: staff?.profile.name ?? player?.name ?? '…', profile: staff?.profile ?? null,
      samples: [], latest: null, x: 0, z: 0, yaw: 0, anim: 'idle', held: null, seatId: null, state: null, hat: null,
    };
  }

  // ---- Every frame ---------------------------------------------------------------------------------

  /** Work out where everybody is at the moment being drawn. */
  update() {
    if (this.offset === null) return;
    const time = performance.now() / 1000 + this.offset - this.delay;
    for (const person of this.people.values()) {
      const { samples } = person;
      let index = samples.length - 1;
      while (index > 0 && samples[index].t > time) index--;
      const before = samples[index];
      const after = samples[index + 1];
      if (!after || before.t > time) { Object.assign(person, { x: before.x, z: before.z, yaw: before.yaw }); continue; }
      const amount = (time - before.t) / (after.t - before.t);
      // Being sent back to a desk is a jump, not a walk.
      const jumped = Math.hypot(after.x - before.x, after.z - before.z) > 1.6;
      person.x = jumped ? after.x : lerp(before.x, after.x, amount);
      person.z = jumped ? after.z : lerp(before.z, after.z, amount);
      person.yaw = jumped ? after.yaw : lerpAngle(before.yaw, after.yaw, amount);
    }
  }

  get boss() { return this.people.get('boss') ?? null; }
  /** Position and details of the player at this device, as the server knows them. */
  get myself() { return this.people.get(this.playerId) ?? null; }
  get myTeamEntry() { return this.team.get(this.playerId) ?? { points: 0, suspicion: 0, strikes: 0 }; }
  playerInfo(id) { return this.hud?.players.find((player) => player.id === id) ?? null; }
}

import { BOSS_SENSES, COWORKER_SENSES } from './constants.js';
import { clamp, distance, headingTo, wrapAngle } from './geometry.js';
import { isLockedIn, sayPlace } from './floorplan.js';
import { ITEMS } from './items.js';

const WARNING_LEVEL = 45;

/**
 * Decides who sees what, and how suspicious the boss is of every player.
 *
 * A player is only interesting while doing something odd: using an object they should not,
 * standing in the boss's cabin, holding the toy hammer or something shady, or running near the boss.
 */
export class SuspicionSystem {
  constructor(sim) {
    this.sim = sim;
    this.records = new Map();
  }

  #record(playerId) {
    if (!this.records.has(playerId)) {
      this.records.set(playerId, { level: 0, offences: 0, lastSeenX: 0, lastSeenZ: 0, warned: false, noticed: new Set(), seenNow: false });
    }
    return this.records.get(playerId);
  }

  level(playerId) { return this.#record(playerId).level; }
  offences(playerId) { return this.#record(playerId).offences; }
  isWatched(playerId) { return this.#record(playerId).seenNow; }
  forget(playerId) { this.records.delete(playerId); }

  countOffence(playerId) {
    const record = this.#record(playerId);
    record.offences++;
    record.level = 0;
    record.warned = false;
  }

  /** Raise or lower the meter directly (reports, blame, bribes). */
  add(player, amount, reason) {
    const record = this.#record(player.id);
    record.level = clamp(record.level + amount, 0, 99);
    if (amount > 0) this.sim.tell(player, 'suspicion', { amount: Math.round(amount), reason });
  }

  /** The player the boss would check first. */
  mostSuspected() {
    let best = null;
    for (const [id, record] of this.records) {
      if (record.level > 20 && (!best || record.level > best.level)) best = { id, ...record };
    }
    return best;
  }

  /** What is odd about this player right now? Null when everything looks normal. */
  currentAct(player) {
    const place = this.sim.zoneOf(player);
    const placeName = sayPlace(place);
    const busy = player.busy;
    if (busy && busy.action.suspicion > 0) {
      return { level: busy.action.suspicion, label: busy.action.label, key: `busy-${busy.startedAt}`, place: placeName };
    }
    if (this.sim.hammer.isOut(player)) return { level: 1.5, label: 'swinging a toy hammer', key: `hammer-${player.hammerSince}`, place: placeName };
    if (place?.id === 'bossCabin' && !player.invited) {
      return { level: 1, label: 'being in the cabin', key: `cabin-${player.enteredZoneAt}`, place: placeName };
    }
    const shady = ITEMS[player.held]?.shady ?? 0;
    if (shady >= 0.5) return { level: shady * 0.8, label: `carrying: ${ITEMS[player.held].name}`, key: `item-${player.held}-${player.heldSince}`, place: placeName };
    if (player.anim === 'run' && distance(player, this.sim.boss) < 6) {
      return { level: 0.5, label: 'running', key: `run-${Math.floor(this.sim.time / 5)}`, place: placeName };
    }
    return null;
  }

  /** Can this observer see this player? */
  canSee(observer, player, senses, attention = 1) {
    if (isLockedIn(observer) || isLockedIn(player)) return false;
    const gap = distance(observer, player);
    let range = senses.viewDistance * Math.min(1.25, 0.6 + attention * 0.4);
    if (player.crouching) range *= 0.55;
    if (this.sim.isDark(player)) range *= 0.5;
    range *= player.perks.stealth ?? 1;
    if (gap > range) return false;
    if (gap > senses.awareRadius) {
      const angle = Math.abs(wrapAngle(headingTo(observer, player) - observer.yaw));
      if (angle > senses.viewHalfAngle) return false;
    }
    return this.sim.collision.canSee(observer, player, player.crouching, this.sim.isDoorOpen);
  }

  update(dt) {
    for (const player of this.sim.players.values()) {
      const record = this.#record(player.id);
      if (this.sim.isCaught(player) || this.sim.isWatching(player)) { record.seenNow = false; continue; }
      const act = this.currentAct(player);
      this.#bossWatches(player, record, act, dt);
      if (act && act.level >= 1) this.#coworkersWatch(player, record, act);
      player.suspicion = record.level;
    }
  }

  #bossWatches(player, record, act, dt) {
    const { boss, difficulty } = this.sim;
    const blind = boss.state === 'dizzy' || (['scolding', 'arriving'].includes(boss.state) && !boss.arrived);
    const attention = boss.attention;
    const sees = !blind && this.canSee(boss, player, BOSS_SENSES, attention);
    record.seenNow = sees && Boolean(act);
    if (sees) {
      record.lastSeenX = player.x;
      record.lastSeenZ = player.z;
    }

    if (sees && act) {
      const closeness = clamp(1.45 - distance(boss, player) / BOSS_SENSES.viewDistance, 0.45, 1.4);
      const memory = 1 + record.offences * 0.12 + boss.wariness / 150;
      record.level += act.level * 24 * attention * closeness * memory * difficulty * dt;
      if (act.label === 'running' && this.sim.time - boss.lastSpoke > 8) boss.say('bossRunning');
      if (record.level > WARNING_LEVEL && !record.warned) {
        record.warned = true;
        boss.growSuspicious(player);
        this.sim.tell(player, 'warning', { text: 'The boss is getting suspicious!' });
      }
      if (record.level >= 100) this.sim.catchPlayer(player, act.label);
      return;
    }

    const workingHard = player.seatId && player.anim === 'type';
    const calm = (workingHard ? 15 : 5) * (player.perks.calm ?? 1);
    record.level = Math.max(0, record.level - calm * dt);
    if (record.level < WARNING_LEVEL * 0.6) record.warned = false;
  }

  #coworkersWatch(player, record, act) {
    for (const observer of this.sim.witnesses()) {
      const key = `${observer.id}:${act.key}`;
      if (record.noticed.has(key) || ['sleeping', 'dizzy'].includes(observer.state)) continue;
      if (!this.canSee(observer, player, COWORKER_SENSES)) continue;
      record.noticed.add(key);
      // Everybody is a little busy, so not everything gets noticed.
      if (this.sim.random.chance(0.3 + act.level * 0.17)) observer.witness(player, act);
    }
    if (record.noticed.size > 200) record.noticed.clear();
  }
}

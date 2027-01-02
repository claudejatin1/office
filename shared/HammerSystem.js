import { PLAYER } from './constants.js';
import { clamp, distance, headingTo, wrapAngle } from './geometry.js';
import { isLockedIn, seatOf } from './floorplan.js';

/** Whoever is this close can be hit. The last bit is one quick step. */
const REACH = 1.85;
/** From this far away the hammer lands right on top of a head. */
const BEST_GAP = 0.9;
/** How far to the side of where the player looks somebody can stand. Very close people always count. */
const MOST_TURN = 2;
const VERY_CLOSE = 1;

/** A quick blow, and the slow and careful one for the back of the boss's head. Seconds. */
const BLOW = { lands: 0.25, ends: 0.55 };
export const BIG_BLOW = { lands: 1.15, ends: 1.6 };
/** The hammer stays in the hand for a while, where everybody can see it. */
const HAMMER_SHOWS = 2.5;
/** How long a player sees stars, and how long nobody can hit them again. */
const STUN_SECONDS = 1.3;
const SAFE_SECONDS = 3.5;
/** How far the sound of a blow can be heard. */
const NOISE_METRES = 6;

/** Points for hitting somebody, the boss only from behind. The same person counts again after a while. */
const POINTS = { boss: 150, hr: 40, coworker: 15, peon: 15, neighbour: 10 };
const COUNTS_AGAIN_AFTER = 40;

/**
 * The person a blow would hit: in front of the player, and not behind a wall.
 *
 * @param {Iterable} people
 * @param {object} player
 * @param {number} yaw  where the player looks
 * @param {CollisionWorld} collision
 */
export function findVictim(people, player, yaw, collision) {
  let best = null;
  for (const person of people) {
    if (person.id === player.id || isLockedIn(person)) continue;
    const gap = distance(person, player);
    if (gap > REACH) continue;
    const turn = Math.abs(wrapAngle(headingTo(player, person) - yaw));
    if ((turn > MOST_TURN && gap > VERY_CLOSE) || collision.isWallBetween(player, person)) continue;
    const score = gap + turn * 0.5;
    if (!best || score < best.score) best = { person, score };
  }
  return best?.person ?? null;
}

/** What protects the head of this person, or null. */
export const hatOf = (person) => person.hat ?? (person.held === 'helmet' ? 'hardHat' : null);
/** Is the head of this person lower than usual? */
const isLow = (person) => { const seat = seatOf(person); return Boolean(seat) && !seat.isStanding; };
/** How somebody has to swing the hammer to hit this person. */
export const blowAnimation = (victim, isBig = false) => (isBig ? 'bigSwing' : 'swing') + (victim && isLow(victim) ? 'Low' : '');

/**
 * The toy hammer: who is hit, and what that means.
 *
 * It squeaks, it hurts nobody, and everybody takes it personally. What somebody does about it is
 * up to them, see `getHit` in ai/Agent.js and in the classes that follow from it.
 */
export class HammerSystem {
  constructor(sim) {
    this.sim = sim;
    /** Player id → the blow that is on its way. */
    this.blows = new Map();
    /** When a player last got points for somebody. */
    this.countedAt = new Map();
  }

  // ---- What others want to know ----------------------------------------------------------

  /** Is the hammer in the hand of this player? */
  isOut(player) { return player.hammerUntil > this.sim.time; }
  isStunned(player) { return player.stunnedUntil > this.sim.time; }
  /** Nobody walks away in the middle of a blow, or with stars around their head. */
  standsStill(player) { return this.blows.has(player.id) || this.isStunned(player); }

  animationOf(player) {
    if (this.isStunned(player)) return isLow(player) ? 'bonkedSit' : 'bonked';
    return this.blows.get(player.id)?.anim ?? null;
  }

  canBeHit(person) {
    if (isLockedIn(person)) return false;
    if (person.kind !== 'player') return true;
    const { sim } = this;
    return sim.playerById(person.id) === person && !sim.isCaught(person) && !sim.isWatching(person) && person.safeUntil < sim.time;
  }

  // ---- A player swings it -------------------------------------------------------------------

  /** @param {number} yaw  where the player looks */
  swing(player, yaw) {
    const { sim } = this;
    if (sim.phase !== 'playing' || player.busy || sim.isCaught(player) || sim.isWatching(player) || this.standsStill(player)) return;
    if (player.seatId) sim.standUp(player);
    Object.assign(player, { crouching: false, emoteUntil: 0, yaw });

    const victim = findVictim([...sim.people()].filter((person) => this.canBeHit(person)), player, yaw, sim.collision);
    if (victim) this.#stepUpTo(player, victim);
    const isBig = victim === sim.boss && sim.boss.suspectsNothing(player);
    const { lands, ends } = isBig ? BIG_BLOW : BLOW;
    this.blows.set(player.id, { victim, isBig, anim: blowAnimation(victim, isBig), landsAt: sim.time + lands, endsAt: sim.time + ends });
    if (!this.isOut(player)) player.hammerSince = sim.time;
    player.hammerUntil = sim.time + ends + HAMMER_SHOWS;
    sim.playSound('swing', player);
    victim?.holdStill?.(lands);
    if (isBig) this.#startScene(player);
  }

  #stepUpTo(player, victim) {
    player.yaw = headingTo(player, victim);
    const step = clamp(distance(player, victim) - BEST_GAP, -0.35, 1) / 3;
    for (let i = 0; i < 3; i++) {
      player.x += Math.sin(player.yaw) * step;
      player.z += Math.cos(player.yaw) * step;
      this.sim.collision.resolve(player, PLAYER.radius);
    }
  }

  /** Nobody wants to miss this one. */
  #startScene(player) {
    this.sim.tellEveryone('bonkScene', { by: player.id, lands: BIG_BLOW.lands, watchers: this.sim.startShow(player.id) });
    player.stats.pranks++;
    this.#reward(player, this.sim.boss);
  }

  update() {
    const { sim } = this;
    for (const [id, blow] of this.blows) {
      const player = sim.playerById(id);
      if (!player || sim.isCaught(player)) { this.blows.delete(id); continue; }
      if (!blow.hasLanded && sim.time >= blow.landsAt) {
        blow.hasLanded = true;
        if (blow.victim && this.canBeHit(blow.victim) && distance(player, blow.victim) < REACH + 0.3) this.hit(player, blow.victim, blow.isBig);
      }
      if (sim.time < blow.endsAt) continue;
      this.blows.delete(id);
      // Hands behind the back, eyes on the ceiling. Nobody saw anything.
      if (blow.isBig) Object.assign(player, { emoteName: 'innocent', emoteUntil: sim.time + 4 });
    }
  }

  // ---- It lands on a head ----------------------------------------------------------------------

  /**
   * Players hit people, and some people hit back.
   * @param {boolean} isSurprise  the boss did not see it coming
   */
  hit(by, victim, isSurprise = false) {
    const { sim } = this;
    const hat = hatOf(victim);
    sim.tellEveryone('bonk', { id: victim.id, by: by.id, hat });
    sim.emit('bonked', { playerId: by.id, victimId: victim.id, isSurprise });
    if (sim.players.has(victim.id)) {
      if (!hat) this.#stun(victim, by);
      return;
    }
    if (victim === sim.boss) {
      sim.freeCaughtPlayers(by);
    } else {
      this.#reward(by, victim);
      sim.makeNoise({ x: victim.x, z: victim.z, radius: NOISE_METRES, kind: 'bonk', source: by.id });
    }
    victim.getHit(by, isSurprise);
  }

  /** Players see stars for a moment and drop what they carry. */
  #stun(player, by) {
    const { sim } = this;
    if (player.busy) sim.interactions.cancel(player);
    this.blows.delete(player.id);
    sim.interactions.drop(player);
    Object.assign(player, { stunnedUntil: sim.time + STUN_SECONDS, safeUntil: sim.time + SAFE_SECONDS, emoteUntil: 0, hammerUntil: 0 });
    if (!player.seatId) {
      const away = headingTo(by, player);
      player.x += Math.sin(away) * 0.35;
      player.z += Math.cos(away) * 0.35;
      sim.collision.resolve(player, PLAYER.radius);
    }
    sim.say(player, 'ouch');
    sim.tell(player, 'hint', { text: `${by.name} hit you with a toy hammer!` });
  }

  #reward(player, victim) {
    const key = `${player.id}:${victim.id}`;
    if (this.sim.time - (this.countedAt.get(key) ?? -COUNTS_AGAIN_AFTER) < COUNTS_AGAIN_AFTER) return;
    this.countedAt.set(key, this.sim.time);
    this.sim.awardPoints(player, POINTS[victim.kind] ?? 0, victim === this.sim.boss ? 'BONKED THE BOSS' : `bonked ${victim.name}`);
  }
}

import { AGENT, BEAT_SECONDS, SHOW_SECONDS } from '../constants.js';
import { distance, headingTo, lerp, lerpAngle, turnTowards } from '../geometry.js';
import { LINES, MOODS } from '../dialogue.js';
import { blowAnimation } from '../HammerSystem.js';

/** Somebody who is hit this often within this many seconds has to sit down for a while. */
const HITS_TO_PASS_OUT = 3;
const REMEMBERS_HITS = 12;
const PASSED_OUT_SECONDS = 5;

/**
 * A character controlled by the computer.
 *
 * Behaviour is written as "scripts": generator functions that read like a to-do list.
 * Every `yield` waits for the next simulation step and returns the time that passed.
 *
 *   *goForWater() {
 *     yield* this.walkTo(spots.waterDispenser);
 *     yield* this.wait(3, 'drink');
 *   }
 *
 * `start()` drops whatever the agent is doing, `interrupt()` pauses it for a moment.
 */
export class Agent {
  constructor(sim, profile, position) {
    this.sim = sim;
    this.profile = profile;
    this.id = profile.id;
    this.name = profile.name;
    this.kind = 'coworker';
    this.x = position.x;
    this.z = position.z;
    this.yaw = 0;
    this.anim = 'idle';
    this.held = null;
    this.seat = null;
    this.state = 'idle';
    this.busyUntil = 0;
    this.scripts = [];
    this.running = null;
    this.walkCount = 0;
    this.lastSpoke = -10;
    /** When this person was hit with a toy hammer lately, and how many hits are too many. */
    this.hits = [];
    this.hitsToPassOut = HITS_TO_PASS_OUT;
    this.hitReaction = null;
  }

  /** Override: what the agent does when nothing else is going on. */
  *routine() {
    yield* this.wait(1);
  }

  /** Stop everything and do this instead. */
  start(script) {
    const dropped = this.scripts;
    this.scripts = [script];
    // The script that is running right now is tidied up at the end of update().
    for (const old of dropped) if (old !== this.running) old.return();
  }

  /** Do this first, then carry on. Only for things done on the spot. */
  interrupt(script) {
    this.scripts.push(script);
  }

  update(dt) {
    for (let guard = 0; guard < 6; guard++) {
      if (this.scripts.length === 0) this.scripts.push(this.routine());
      const current = this.scripts.at(-1);
      this.running = current;
      const { done } = current.next(dt);
      this.running = null;
      const index = this.scripts.indexOf(current);
      if (index < 0) {
        // It was replaced by start() while it was running.
        if (!done) current.return();
        return;
      }
      if (!done) return;
      this.scripts.splice(index, 1);
    }
  }

  // ---- Building blocks for scripts -------------------------------------------

  /** Stay here for a while, optionally with an animation. */
  *wait(seconds, anim = null) {
    const before = this.anim;
    let left = seconds;
    if (anim) this.anim = anim;
    try {
      while (left > 0) {
        left -= yield;
        if (anim) this.anim = anim;
      }
    } finally {
      if (anim) this.anim = this.seat && !this.seat.isStanding ? 'sit' : before === anim || this.seat ? 'idle' : before;
    }
  }

  /** Turn on the spot to look at something. */
  *face(target, seconds = 0.35) {
    if (this.seat) return;
    let left = seconds;
    while (left > 0) {
      const dt = yield;
      left -= dt;
      this.yaw = turnTowards(this.yaw, headingTo(this, target), 9 * dt);
    }
  }

  /**
   * Walk somewhere around walls, furniture and other people.
   * @returns {boolean} false when the place cannot be reached
   */
  *walkTo(target, { speed = AGENT.walkSpeed, anim = 'walk', near = 0.12 } = {}) {
    if (this.seat) yield* this.standUp();
    let path = this.sim.navigation.findPath(this, target);
    if (!path) return false;
    const walk = ++this.walkCount;
    let index = 0;
    let stuckFor = 0;
    let retries = 0;

    while (index < path.length) {
      const dt = yield;
      if (walk !== this.walkCount) return false;
      const point = path[index];
      const gap = distance(this, point);
      const isLast = index === path.length - 1;
      if (gap < (isLast ? near : 0.22)) { index++; continue; }

      const before = { x: this.x, z: this.z };
      this.#stepTowards(point, Math.min(speed * dt, gap), dt);
      this.anim = this.held && anim === 'walk' ? 'walk' : anim;

      const moved = distance(before, this);
      stuckFor = moved < speed * dt * 0.25 ? stuckFor + dt : 0;
      if (stuckFor > 0.7) {
        if (++retries > 3) return distance(this, target) < 1;
        path = this.sim.navigation.findPath(this, target) ?? [target];
        index = 0;
        stuckFor = 0;
      }
    }
    this.anim = 'idle';
    return true;
  }

  /** Keep walking after something that moves. Ends when close enough or out of time. */
  *chase(getTarget, { speed = AGENT.hurrySpeed, near = 1.1, seconds = 8, anim = 'run' } = {}) {
    if (this.seat) yield* this.standUp();
    let left = seconds;
    let path = null;
    let index = 0;
    let refresh = 0;
    while (left > 0) {
      const dt = yield;
      left -= dt;
      refresh -= dt;
      const target = getTarget();
      if (!target) return false;
      if (distance(this, target) <= near) { this.anim = 'idle'; return true; }
      if (refresh <= 0 || !path || index >= path.length) {
        path = this.sim.navigation.findPath(this, target);
        index = 0;
        refresh = 0.5;
        if (!path) return false;
      }
      const point = path[index];
      const gap = distance(this, point);
      if (gap < 0.25) { index++; continue; }
      this.#stepTowards(point, Math.min(speed * dt, gap), dt);
      this.anim = anim;
    }
    this.anim = 'idle';
    return false;
  }

  #stepTowards(point, step, dt) {
    let dx = (point.x - this.x) || 1e-6;
    let dz = point.z - this.z;
    const length = Math.hypot(dx, dz) || 1;
    dx /= length;
    dz /= length;

    // Keep to the right when somebody is in the way.
    let side = 0;
    for (const other of this.sim.people()) {
      if (other === this || other.seat) continue;
      const ox = other.x - this.x;
      const oz = other.z - this.z;
      // Most people are far away. Sort them out quickly.
      if (ox > 1 || ox < -1 || oz > 1 || oz < -1) continue;
      const gap = Math.hypot(ox, oz);
      if (gap > 1 || gap < 1e-6) continue;
      if ((ox * dx + oz * dz) / gap > 0.3) side = Math.max(side, 1 - gap);
    }
    const moveX = dx - dz * side * 1.4;
    const moveZ = dz + dx * side * 1.4;
    const moveLength = Math.hypot(moveX, moveZ) || 1;
    this.x += (moveX / moveLength) * step;
    this.z += (moveZ / moveLength) * step;
    this.sim.collision.resolve(this, AGENT.radius);
    this.yaw = turnTowards(this.yaw, Math.atan2(moveX, moveZ), 8 * dt);
  }

  /** Walk to a seat and sit down. Returns false when somebody else is in it. */
  *sitAt(seat, anim = 'sit') {
    if (this.seat === seat) { this.anim = anim; return true; }
    yield* this.walkTo(seat.approach);
    const occupant = this.sim.seatOccupants.get(seat.id);
    if (occupant && occupant !== this.id) return false;
    this.sim.seatOccupants.set(seat.id, this.id);
    this.seat = seat;
    this.anim = anim;
    yield* this.slide(seat, seat.heading, 0.45);
    return true;
  }

  *standUp() {
    const seat = this.seat;
    if (!seat) return;
    this.anim = 'idle';
    yield* this.slide(seat.approach, seat.heading, 0.35);
    this.leaveSeat();
  }

  leaveSeat() {
    if (!this.seat) return;
    if (this.sim.seatOccupants.get(this.seat.id) === this.id) this.sim.seatOccupants.delete(this.seat.id);
    this.seat = null;
  }

  /** Move a short way without walking: onto a chair, or up from it. */
  *slide(target, heading, seconds) {
    const from = { x: this.x, z: this.z, yaw: this.yaw };
    let time = 0;
    try {
      while (time < seconds) {
        time += yield;
        const amount = Math.min(1, time / seconds);
        this.x = lerp(from.x, target.x, amount);
        this.z = lerp(from.z, target.z, amount);
        this.yaw = lerpAngle(from.yaw, heading, amount);
      }
    } finally {
      this.x = target.x;
      this.z = target.z;
      this.yaw = heading;
    }
  }

  // ---- Talking ------------------------------------------------------------------

  /**
   * Say something. `key` picks a random line from dialogue.js, or pass the line itself.
   * @returns {number} seconds it takes to say it
   */
  say(key, words = {}, mood = MOODS[key]) {
    this.lastSpoke = this.sim.time;
    return this.sim.speak(this, LINES[key] ? this.sim.random.pick(LINES[key]) : key, words, mood);
  }

  /** Mutter something now and then, but not all the time. */
  mutter(key, chance = 0.35, words = {}) {
    if (this.sim.time - this.lastSpoke < 7 || !this.sim.random.chance(chance)) return;
    this.say(key, words);
  }

  /** Stand still and listen to somebody. */
  *listenTo(speaker, seconds) {
    let left = seconds;
    while (left > 0) {
      const dt = yield;
      left -= dt;
      if (!this.seat) {
        this.yaw = turnTowards(this.yaw, headingTo(this, speaker), 7 * dt);
        this.anim = 'talk';
      }
    }
    if (!this.seat) this.anim = 'idle';
  }

  /** A prank set by a player has just gone off on this agent. */
  onPrank(effect) {
    this.interrupt(this.reactOnTheSpot(effect));
  }

  *reactOnTheSpot(effect) {
    if (effect.id) {
      // First everything seems normal…
      const isMoving = this.anim === 'walk' || this.anim === 'run';
      yield* this.wait(BEAT_SECONDS, isMoving ? 'idle' : this.anim);
    }
    if (effect.sound) this.sim.playSound(effect.sound, this);
    const seconds = this.say(this.sim.random.pick(effect.lines), {}, 'surprised');
    yield* this.wait(effect.id ? SHOW_SECONDS - BEAT_SECONDS - 0.3 : seconds, effect.pose);
  }

  // ---- The toy hammer -------------------------------------------------------------

  get isSitting() { return Boolean(this.seat) && !this.seat.isStanding; }
  get starPose() { return this.isSitting ? 'bonkedSit' : 'bonked'; }

  /** Somebody is about to hit this person, who does not see it coming. */
  holdStill(seconds) {
    const isMoving = this.anim === 'walk' || this.anim === 'run';
    this.interrupt(this.wait(seconds, isMoving ? 'idle' : this.anim));
  }

  /** … and there it was. After too many of them, people forget what they were doing. */
  getHit(by) {
    const { time } = this.sim;
    this.nextWitnessAt = time + 9;
    if (this.state === 'dizzy') return;
    this.hits = [...this.hits.filter((at) => time - at < REMEMBERS_HITS), time];
    if (this.hits.length >= this.hitsToPassOut) {
      this.hits = [];
      this.start(this.passOut(by));
    } else {
      // Somebody who is still holding their head starts again from the beginning.
      const earlier = this.scripts.indexOf(this.hitReaction);
      if (earlier >= 0) for (const script of this.scripts.splice(earlier)) script.return();
      this.hitReaction = this.holdHead(by);
      this.interrupt(this.hitReaction);
    }
    this.anim = this.starPose;
  }

  *holdHead(by) {
    yield* this.seeStars(by);
    yield* this.answerHit(by);
  }

  /** The moment after a hit. Whoever stands stumbles a little. */
  *seeStars(by, seconds = 1.2) {
    this.anim = this.starPose;
    if (!this.seat) yield* this.stumbleFrom(by);
    this.say('ouch');
    yield* this.wait(seconds, this.starPose);
  }

  *stumbleFrom(other, metres = 0.4, seconds = 0.25) {
    const away = headingTo(other, this);
    for (let left = seconds; left > 0;) {
      const dt = yield;
      left -= dt;
      this.x += Math.sin(away) * metres * (dt / seconds);
      this.z += Math.cos(away) * metres * (dt / seconds);
      this.sim.collision.resolve(this, AGENT.radius);
    }
  }

  /** Sit on the floor and count the stars. */
  *passOut(by) {
    const before = this.state;
    this.state = 'dizzy';
    try {
      yield* this.seeStars(by, 0.5);
      this.sim.playSound('thud', this);
      const pose = this.isSitting ? 'bonkedSit' : 'dizzy';
      yield* this.wait(1, pose);
      this.say('dizzy');
      yield* this.wait(PASSED_OUT_SECONDS, pose);
    } finally {
      this.state = before;
    }
  }

  /** Override: what this person does about it. */
  *answerHit() {}

  /** They have toy hammers, too. */
  *hitBack(player) {
    const { hammer } = this.sim;
    this.held = 'toyHammer';
    try {
      this.say('hitBack');
      const isThere = yield* this.chase(() => (hammer.canBeHit(player) ? player : null), { speed: AGENT.hurrySpeed * 1.25, near: 1, seconds: 5 });
      if (!isThere) { yield* this.wait(1.2, 'angry'); return; }
      yield* this.face(player, 0.15);
      const swing = blowAnimation(player);
      yield* this.wait(0.25, swing);
      if (!hammer.canBeHit(player) || distance(this, player) > 1.7) { yield* this.wait(0.6, swing); return; }
      hammer.hit(this, player);
      yield* this.wait(0.35, swing);
      yield* this.wait(this.say('hitBackDone'), 'laugh');
    } finally {
      this.held = null;
    }
  }

  /** Zone the agent is in right now. */
  get place() {
    return this.sim.zoneOf(this);
  }
}

import { PLAYER } from '../../../shared/constants.js';
import { movePlayer } from '../../../shared/PlayerMotion.js';
import { clamp, distance, lerpAngle } from '../../../shared/geometry.js';
import { ITEMS } from '../../../shared/items.js';
import { findCharacter } from '../../../shared/roster.js';

const SEND_SECONDS = 1 / 20;
const TELEPORT_METRES = 1.6;
const MOVING = new Set(['walk', 'run', 'sneak']);
/** A blow with the toy hammer starts at once, before the host has answered. */
const SWING_SECONDS = 0.5;
const KNOWN_BY_HOST = new Set(['swing', 'swingLow', 'bigSwing', 'bigSwingLow', 'bonked', 'bonkedSit', 'caught']);

/**
 * Moves the player at this device.
 *
 * Movement is applied straight away and also sent to the host. When the host answers, its
 * position is taken as the truth and all steps it has not seen yet are done again on top of it.
 */
export class PlayerController {
  constructor({ world, collision, send }) {
    this.world = world;
    this.collision = collision;
    this.send = send;
    this.body = { x: 0, z: 0, yaw: 0 };
    this.reset();
  }

  /**
   * Start of a game, or the host has put the player somewhere else: forget everything that was not
   * confirmed. The steps are never counted from the start again, because the host ignores every
   * step with a number it has already seen. The player would be stuck until the count catches up.
   */
  reset() {
    this.sequence = Math.max(this.sequence ?? 0, this.world.me?.seq ?? 0);
    this.pending = [];
    this.unsent = [];
    this.sendIn = 0;
    this.error = { x: 0, z: 0 };
    this.isCrouching = false;
    this.moving = null;
    this.speed = 0;
    this.isBusy = false;
    this.swingUntil = 0;
    const { me } = this.world;
    if (me) Object.assign(this.body, { x: me.x, z: me.z, yaw: me.yaw });
    const info = this.world.playerInfo(this.world.playerId);
    const character = findCharacter(info?.characterId);
    this.perks = character.perks;
    this.body.washroom = character.washroom;
  }

  /** The host's view of this player has arrived. */
  confirm() {
    const { me } = this.world;
    if (!me) return;
    const shown = this.position;
    this.pending = this.pending.filter((command) => command.seq > me.seq);
    Object.assign(this.body, { x: me.x, z: me.z });
    if (me.seatId || me.busy || me.caught) {
      this.body.yaw = me.yaw;
    } else {
      const { yaw } = this.body;
      this.body.yaw = me.yaw;
      for (const command of this.pending) movePlayer(this.#loadedBody(), command, this.collision);
      if (this.pending.length === 0 && !this.moving) this.body.yaw = lerpAngle(yaw, me.yaw, 0.5);
    }
    // Hide small corrections by sliding, but follow big jumps at once.
    const gap = { x: shown.x - this.body.x, z: shown.z - this.body.z };
    const isJump = Math.hypot(gap.x, gap.z) > TELEPORT_METRES;
    this.error = isJump ? { x: 0, z: 0 } : gap;
  }

  #loadedBody() {
    const { me, people } = this.world;
    const isHeavy = ITEMS[me.held]?.heavy;
    this.body.speed = this.perks.speed ?? 1;
    this.body.heavy = isHeavy && ![...people.values()].some((person) => person.kind === 'player' && person.id !== this.world.playerId && distance(person, this.body) < 2.2);
    return this.body;
  }

  /** Swing the toy hammer at once. What it hits is up to the host. */
  swing(anim) {
    this.swingAnim = anim;
    this.swingUntil = performance.now() + SWING_SECONDS * 1000;
  }
  get isSwinging() { return performance.now() < this.swingUntil; }

  /** Where the player is drawn. */
  get position() { return { x: this.body.x + this.error.x, z: this.body.z + this.error.z }; }
  get yaw() { return this.body.yaw; }

  /**
   * @param {{x:number, y:number, run:boolean, crouch:boolean}} input  x right, y forwards
   * @param {number} cameraYaw  direction the camera looks
   */
  update(dt, input, cameraYaw) {
    const { me } = this.world;
    if (!me) return;
    const canMove = !me.caught && !this.isBusy && !this.isSwinging && this.world.hud?.phase !== 'ended';
    const strength = canMove ? Math.min(1, Math.hypot(input.x, input.y)) : 0;
    this.moving = null;
    this.speed = 0;

    if (strength > 0.08) {
      const [sin, cos] = [Math.sin(cameraYaw), Math.cos(cameraYaw)];
      const length = Math.hypot(input.x, input.y);
      const [right, forward] = [(input.x / length) * strength, (input.y / length) * strength];
      const direction = { mx: sin * forward - cos * right, mz: cos * forward + sin * right };
      for (let left = Math.min(dt, 0.2); left > 0.0005; left -= PLAYER.maxCommandSeconds) {
        const command = { seq: ++this.sequence, dt: Math.min(left, PLAYER.maxCommandSeconds), ...direction, run: input.run, crouch: input.crouch };
        this.unsent.push(command);
        if (me.seatId) continue;
        this.pending.push(command);
        this.speed = movePlayer(this.#loadedBody(), command, this.collision);
      }
      if (!me.seatId) this.moving = input.crouch ? 'sneak' : this.speed > PLAYER.walkSpeed * 1.25 ? 'run' : 'walk';
    } else if (input.crouch !== this.isCrouching && canMove) {
      this.unsent.push({ seq: ++this.sequence, dt: 0, mx: 0, mz: 0, run: false, crouch: input.crouch });
    }
    this.isCrouching = input.crouch;

    this.sendIn -= dt;
    if (this.unsent.length > 0 && this.sendIn <= 0) {
      this.send({ type: 'move', commands: this.unsent });
      this.unsent = [];
      this.sendIn = SEND_SECONDS;
    }
    const fade = clamp(1 - dt * 12, 0, 1);
    this.error.x *= fade;
    this.error.z *= fade;
  }

  /** The animation to show right now. */
  get anim() {
    if (this.moving) return this.moving;
    const known = this.world.myself?.anim ?? 'idle';
    if (this.isSwinging && !KNOWN_BY_HOST.has(known)) return this.swingAnim;
    if (!MOVING.has(known)) return known === 'crouch' && !this.isCrouching ? 'idle' : known === 'idle' && this.isCrouching ? 'crouch' : known;
    return this.isCrouching ? 'crouch' : 'idle';
  }
}

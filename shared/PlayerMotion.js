import { PLAYER } from './constants.js';
import { clamp, headingTo, turnTowards } from './geometry.js';
import { zoneAt } from './floorplan.js';

/**
 * Moves a player by one command.
 *
 * The browser runs this straight away so movement feels instant, and the server runs the
 * same code to decide where the player really is. Both get the same answer.
 *
 * @param {{x:number,z:number,yaw:number,speed?:number,heavy?:boolean,washroom?:string}} body
 * @param {{dt:number,mx:number,mz:number,run?:boolean,crouch?:boolean}} command
 *   mx/mz is the walking direction in the world, at most length 1.
 */
export function movePlayer(body, command, collision) {
  const seconds = clamp(command.dt, 0, PLAYER.maxCommandSeconds);
  const push = Math.hypot(command.mx, command.mz);
  if (push < 0.05) return 0;

  const strength = Math.min(1, push);
  let speed = PLAYER.walkSpeed;
  if (command.crouch) speed = PLAYER.crouchSpeed;
  else if (command.run) speed = PLAYER.runSpeed * (body.speed ?? 1);
  if (body.heavy) speed *= 0.55;

  const before = { x: body.x, z: body.z };
  const step = speed * strength * seconds;
  body.x += (command.mx / push) * step;
  body.z += (command.mz / push) * step;
  collision.resolve(body, PLAYER.radius);

  // Nobody walks into the other washroom.
  const zone = zoneAt(body);
  if ((zone?.id === 'ladies' || zone?.id === 'gents') && body.washroom && zone.id !== body.washroom) {
    body.x = before.x;
    body.z = before.z;
  }

  const wanted = headingTo({ x: 0, z: 0 }, { x: command.mx, z: command.mz });
  body.yaw = turnTowards(body.yaw, wanted, 14 * seconds);
  return speed * strength;
}

/** Keep numbers from the network sensible. Returns null when the command is unusable. */
export function cleanCommand(raw) {
  const number = (value) => (Number.isFinite(value) ? value : 0);
  if (!raw || !Number.isInteger(raw.seq)) return null;
  const mx = clamp(number(raw.mx), -1, 1);
  const mz = clamp(number(raw.mz), -1, 1);
  const length = Math.hypot(mx, mz);
  return {
    seq: raw.seq,
    dt: clamp(number(raw.dt), 0, PLAYER.maxCommandSeconds),
    mx: length > 1 ? mx / length : mx,
    mz: length > 1 ? mz / length : mz,
    run: Boolean(raw.run),
    crouch: Boolean(raw.crouch),
  };
}

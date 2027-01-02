import { PLAYER } from './constants.js';
import { distance, headingTo, wrapAngle } from './geometry.js';
import { FLOORPLAN, findSeat, isLockedIn, zoneAt } from './floorplan.js';
import { ITEMS } from './items.js';
import { OBJECT_TYPES, isActionAvailable } from './objects.js';
import { peopleActions } from './people.js';
import { placeToPut } from './surfaces.js';

const TALK_METRES = 1.3;
const PUT_DOWN = { id: 'putDown', label: 'Put it down here', game: 'instant', seconds: 0.25, suspicion: 0 };
const KNOCK = { id: 'knock', label: 'Knock on the door', game: 'instant', seconds: 0.5, suspicion: 0, cooldown: 4 };

/** What the prompt says at each kind of seat, before and while it is used. */
const SEAT_PROMPTS = {
  desk: { name: 'Desk', start: 'Sit and pretend to work', stop: 'Stand up' },
  toilet: { name: 'Free cubicle', start: 'Go in and lock the door', nameInUse: 'Locked cubicle', stop: 'Flush and go' },
  urinal: { name: 'Urinal', start: 'Use it', nameInUse: 'Urinal', stop: 'Flush and go' },
  basin: { name: 'Basin', start: 'Wash your hands', nameInUse: 'Basin', stop: 'Done' },
  dryer: { name: 'Warm air', start: 'Dry your hands', nameInUse: 'Warm air', stop: 'Done' },
};
const OTHER_SEAT = { name: 'Seat', start: 'Sit down', stop: 'Stand up' };

/**
 * Works out what a player can do from where they stand.
 *
 * The browser uses this to show the prompt, the server uses it to check the request.
 *
 * @param {object} view
 *   objects        Map of object id → { effects, taken }
 *   people         everybody in the office
 *   drops          items lying on the floor
 *   seatOccupants  Map of seat id → person id
 *   collision      CollisionWorld
 *   focus          Set of target ids the current mission points at (optional)
 *   delivery       { item, zone } when the current mission wants something put down in a room (optional)
 * @returns {Array<{target:string,name:string,x:number,y:number,z:number,actions:Array}>} best first
 */
export function listInteractions(view, player) {
  const found = [];
  const consider = (target, name, position, height, actions, bias = 0) => {
    if (actions.length === 0) return;
    const gap = distance(player, position);
    if (gap > PLAYER.reach) return;
    if (gap > 0.6 && !view.collision.canSee(player, position, false, () => true)) return;
    const turn = Math.abs(wrapAngle(headingTo(player, position) - player.yaw));
    const wanted = view.focus?.has(target) ? -1.2 : 0;
    found.push({ target, name, x: position.x, z: position.z, y: height, actions, score: gap + turn * 0.35 + bias + wanted });
  };

  for (const object of FLOORPLAN.objects) {
    if (Math.abs(object.x - player.x) > PLAYER.reach || Math.abs(object.z - player.z) > PLAYER.reach) continue;
    const type = OBJECT_TYPES[object.type];
    const state = view.objects.get(object.id);
    if (state?.taken || (type.hiddenUnless && player.held !== type.hiddenUnless)) continue;
    if (object.washroom && object.washroom !== player.washroom) continue;
    const actions = Object.entries(type.actions)
      .filter(([, action]) => isActionAvailable(action, state, player.held))
      .map(([id, action]) => ({ id, ...action }));
    consider(`object:${object.id}`, type.name, object, object.y, actions);
  }

  // What the mission wants in this room can be put down right here. That comes before everything else.
  const { delivery } = view;
  if (delivery && player.held === delivery.item && zoneAt(player)?.id === delivery.zone && !player.seatId) {
    const { x, y, z } = placeToPut(player, view.drops, view.collision);
    found.push({ target: 'here:', name: ITEMS[delivery.item].name, x, z, y: y + 0.35, actions: [PUT_DOWN], score: -Infinity });
  }

  for (const drop of view.drops) {
    if (!player.held && !drop.isDelivered) consider(`drop:${drop.id}`, ITEMS[drop.item].name, drop, 0.4, [{ id: 'pickUp', label: 'Pick up', game: 'instant', seconds: 0.4, suspicion: 0 }], -0.1);
  }

  for (const person of view.people) {
    if (person.id === player.id) continue;
    // Talking needs a little less distance, unless the mission is about this person.
    if (distance(person, player) > TALK_METRES && !view.focus?.has(`person:${person.id}`)) continue;
    consider(`person:${person.id}`, person.name, person, 1.5, isLockedIn(person) ? [KNOCK] : peopleActions(person, player), 0.15);
  }

  for (const seat of FLOORPLAN.seats) {
    if (view.seatOccupants.has(seat.id) || player.seatId) continue;
    if (seat.washroom && seat.washroom !== player.washroom) continue;
    const { name, start } = SEAT_PROMPTS[seat.kind] ?? OTHER_SEAT;
    consider(`seat:${seat.id}`, name, seat, 0.9, [{ id: 'sit', label: start, game: 'instant', seconds: 0.2, suspicion: seat.id === 'boss' ? 2 : 0 }], 0.55);
  }

  // Whoever sits can always get up again. This comes last, so that it never hides anything else.
  const ownSeat = player.seatId && findSeat(player.seatId);
  if (ownSeat) {
    const { nameInUse = 'Your seat', stop } = SEAT_PROMPTS[ownSeat.kind] ?? OTHER_SEAT;
    found.push({
      target: `seat:${ownSeat.id}`, name: nameInUse, x: ownSeat.x, z: ownSeat.z, y: 0.9, score: Infinity,
      actions: [{ id: 'stand', label: stop, game: 'instant', seconds: 0.1, suspicion: 0 }],
    });
  }

  return found.sort((a, b) => a.score - b.score);
}

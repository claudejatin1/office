import { PLAYER } from './constants.js';
import { distance, headingTo, wrapAngle } from './geometry.js';
import { FLOORPLAN, findSeat } from './floorplan.js';
import { ITEMS } from './items.js';
import { OBJECT_TYPES, isActionAvailable } from './objects.js';
import { peopleActions } from './people.js';

const TALK_METRES = 1.3;
const STAND_UP = { id: 'stand', label: 'Stand up', game: 'instant', seconds: 0.1, suspicion: 0 };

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

  for (const drop of view.drops) {
    if (!player.held) consider(`drop:${drop.id}`, ITEMS[drop.item].name, drop, 0.4, [{ id: 'pickUp', label: 'Pick up', game: 'instant', seconds: 0.4, suspicion: 0 }], -0.1);
  }

  for (const person of view.people) {
    if (person.id === player.id) continue;
    // Talking needs a little less distance, unless the mission is about this person.
    if (distance(person, player) > TALK_METRES && !view.focus?.has(`person:${person.id}`)) continue;
    consider(`person:${person.id}`, person.name, person, 1.5, peopleActions(person, player), 0.15);
  }

  for (const seat of FLOORPLAN.seats) {
    if (view.seatOccupants.has(seat.id) || player.seatId) continue;
    const label = seat.kind === 'desk' ? 'Sit and pretend to work' : 'Sit down';
    consider(`seat:${seat.id}`, seat.kind === 'desk' ? 'Desk' : 'Seat', seat, 0.9, [{ id: 'sit', label, game: 'instant', seconds: 0.2, suspicion: seat.id === 'boss' ? 2 : 0 }], 0.55);
  }

  // Whoever sits can always get up again. This comes last, so that it never hides anything else.
  const ownSeat = player.seatId && findSeat(player.seatId);
  if (ownSeat) found.push({ target: `seat:${ownSeat.id}`, name: 'Your seat', x: ownSeat.x, z: ownSeat.z, y: 0.9, actions: [STAND_UP], score: Infinity });

  return found.sort((a, b) => a.score - b.score);
}

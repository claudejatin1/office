/**
 * Messages between players and the game host.
 *
 * Player → host
 *   move        { commands: [{ seq, dt, mx, mz, run, crouch }] }
 *   interact    { target, action }      start using something
 *   finish      { success }             result of a mini-game
 *   cancel, drop
 *   hit         { yaw }                 swing the toy hammer in this direction
 *   emote       { emote }
 *   quick       { index }               quick chat
 *   chat        { text }
 *   startGame   { mode, missionId }     only the room's host may do this
 *   signal      { to, data }            passed on to another player (for WebRTC voice)
 *   ping        { t }
 *
 * Host → player
 *   newGame     everything about the game that is starting
 *   update      { snapshot, you, events, objects, hud, meters }  only the parts that changed
 *   chat, signal, pong, refused { reason }
 */
export const PROTOCOL_VERSION = 1;

export const MAX_CHAT_LENGTH = 120;
export const MAX_NAME_LENGTH = 14;
const ROOM_CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 5;

/** Text typed by a person: one line, no control characters, limited length. */
export function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export const cleanName = (value, fallback = 'New joiner') => cleanText(value, MAX_NAME_LENGTH) || fallback;

export function createRoomCode(random = Math.random) {
  return Array.from({ length: ROOM_CODE_LENGTH }, () => ROOM_CODE_LETTERS[Math.floor(random() * ROOM_CODE_LETTERS.length)]).join('');
}

/** Returns the tidy code, or null when it cannot be a room code. */
export function cleanRoomCode(value) {
  const code = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === ROOM_CODE_LENGTH ? code : null;
}

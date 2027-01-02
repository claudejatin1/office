/**
 * Who speaks with which voice. Every voice is a folder in client/voices.
 *
 * Everybody in our office and everybody who works for the building has a voice of their own.
 * The people of the other companies share six, played a little faster or slower.
 */
const SHARED_VOICES = { ladies: ['woman1', 'woman2', 'woman3'], gents: ['man1', 'man2', 'man3'] };

/** How much faster or slower than recorded the shared voices can be. */
const SHARED_PACES = [0.95, 0.98, 1, 1.03, 1.06];

/**
 * @param {{id:string, washroom:string, unit?:number, body?:string}} profile  from roster.js or neighbours.js
 * @returns {{voice:string, pace:number}}
 */
export function voiceOf({ id, body, washroom }) {
  const isNeighbour = body !== undefined;
  if (!isNeighbour || body === id) return { voice: id, pace: 1 };
  const number = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
  const voices = SHARED_VOICES[washroom];
  return { voice: voices[number % voices.length], pace: SHARED_PACES[Math.floor(number / 7) % SHARED_PACES.length] };
}

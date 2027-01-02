/**
 * How written lines become speech. Used by the characters who talk, by the phones that play
 * their voices, and by the recorder in tools/voices.
 */

/** What people call somebody whose name was never recorded. */
export const STRANGER = 'You there';

/** Short silence between two recorded phrases, and between two people who talk. Seconds. */
export const PAUSE = { phrases: 0.1, people: 0.35 };

/** Fill {words} in a line. */
export const fill = (line, words = {}) => line.replace(/\{(\w+)\}/g, (match, key) => words[key] ?? match);

/**
 * The parts of a line that are recorded separately. A sentence with a {word} in it stands alone,
 * because it is needed once for every name or place:
 *
 *   '{name}! Is the report done?' → ['{name}!', 'Is the report done?']
 */
export const phrasesOf = (line) => line.split(/([^.!?]*\{\w+\}[^.!?]*[.!?]+)/).map((part) => part.trim()).filter(Boolean);

/** File name of a recorded phrase: 'In the café!' → 'in-the-cafe' */
export function clipName(phrase) {
  const words = phrase.toLowerCase().normalize('NFD').replace(/['’\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? ['silence'];
  let name = words[0];
  for (const word of words.slice(1)) {
    if (name.length + word.length > 50) break;
    name += `-${word}`;
  }
  return name;
}

/** About how long it takes to say something, including a short breath. */
export const secondsToSay = (text) => 0.5 + text.length * 0.066;

/** The speech bubble stays this much longer, for slow speakers and slow readers. Seconds. */
export const BUBBLE_STAYS = 0.8;

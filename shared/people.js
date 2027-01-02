import { ITEMS } from './items.js';
import { isBehind } from './geometry.js';

/**
 * What a player can do with other people.
 * Same fields as object actions, plus:
 *   who       only for this character id
 *   when      extra condition on (person, player)
 *   cooldown  seconds before the same person falls for it again
 */
export const PEOPLE_ACTIONS = Object.freeze({
  boss: {
    distract: { label: 'Ask a pointless question', game: 'instant', seconds: 0.4, cooldown: 10, when: (boss) => !['scolding', 'meeting', 'listening', 'dizzy'].includes(boss.state) },
    takeHelmet: { label: 'Take the helmet off his head', game: 'hold', seconds: 1, suspicion: 0.6, when: (boss, player) => Boolean(boss.hat) && isBehind(boss, player) },
    serve: { label: 'Serve him this drink', game: 'instant', seconds: 0.6, when: (boss, player) => Boolean(ITEMS[player.held]?.drink) },
  },
  peon: {
    chat: { label: 'Chat with Shankar', game: 'instant', seconds: 0.6, cooldown: 6 },
    misdirect: { label: "Say: \"Harish's tea first!\"", game: 'instant', seconds: 0.8, cooldown: 20, suspicion: 1, when: (peon) => ['brewing', 'loading', 'serving', 'break'].includes(peon.state) },
  },
  coworker: {
    bribe: { label: 'Offer this treat', game: 'instant', seconds: 0.6, when: (person, player) => Boolean(ITEMS[player.held]?.treat) },
    rumour: { label: 'Tell her a juicy rumour', who: 'rosy', game: 'instant', seconds: 1, cooldown: 20 },
    tour: { label: 'Give her the office tour', who: 'tara', game: 'instant', seconds: 0.8, cooldown: 15 },
    chat: { label: 'Chat', game: 'instant', seconds: 0.6, cooldown: 5 },
    wires: { label: 'Say: "Somebody is looking for you"', game: 'instant', seconds: 0.8, cooldown: 12 },
  },
  neighbour: {
    chat: { label: 'Say hello', game: 'instant', seconds: 0.4, cooldown: 4 },
    askBoss: { label: 'Ask: "Have you seen our boss?"', game: 'instant', seconds: 0.5, cooldown: 4 },
  },
  hr: {
    chat: { label: 'Ask about the handbook', game: 'instant', seconds: 0.6, cooldown: 8 },
  },
  player: {
    give: { label: 'Hand this over', game: 'instant', seconds: 0.4, when: (other, player) => Boolean(player.held) && !other.held },
    highFive: { label: 'High five', game: 'instant', seconds: 0.4, cooldown: 3 },
    blame: { label: 'Blame them!', game: 'instant', seconds: 0.4, cooldown: 25, when: (other, player) => (player.suspicion ?? 0) >= 20 },
  },
});

/** Actions possible with this person right now. */
export function peopleActions(person, player) {
  const table = PEOPLE_ACTIONS[person.kind] ?? {};
  return Object.entries(table)
    .filter(([, action]) => (!action.who || action.who === person.id) && (!action.when || action.when(person, player)))
    .map(([id, action]) => ({ id, ...action }));
}

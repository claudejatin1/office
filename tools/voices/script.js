import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ANNOUNCEMENTS, CONFUSION, CONVERSATIONS, LINES, MOODS, QUICK_MESSAGES } from '../../shared/dialogue.js';
import { EFFECTS } from '../../shared/effects.js';
import { FLOORPLAN, sayPlace } from '../../shared/floorplan.js';
import { findCompany, introductionOf } from '../../shared/floor/companies.js';
import { NEIGHBOURS } from '../../shared/neighbours.js';
import { COWORKERS, PLAYABLE_CHARACTERS } from '../../shared/roster.js';
import { STRANGER, clipName, fill, phrasesOf } from '../../shared/speech.js';
import { voiceOf } from '../../client/src/audio/cast.js';

/**
 * The recording script: which voice says which phrases, and in which mood.
 *
 *   node tools/voices/script.js    prints it as JSON for record.py
 *
 * It follows from the lines in shared/dialogue.js and shared/effects.js, and from what everybody
 * does all day, so a new line turns up here by itself. tests/voices.test.js makes sure of it.
 */

// ---------------------------------------------------------------------------
// Who says which group of lines
// ---------------------------------------------------------------------------

const idsOf = (people) => people.map(({ id }) => id);
const players = idsOf(PLAYABLE_CHARACTERS);
const everyone = idsOf(COWORKERS);
/** Coworkers who spend a part of their day like this. */
const doing = (activity) => idsOf(COWORKERS.filter(({ routine }) => routine[activity]));
/** Coworkers who can react like this when they see mischief, or when somebody hits them. */
const reacting = (reaction) => idsOf(COWORKERS.filter(({ witness, whenHit }) => witness[reaction] || whenHit[reaction]));

const voicesOf = (people) => [...new Set(people.map((person) => voiceOf(person).voice))];
const neighbours = voicesOf(NEIGHBOURS);
const withDuty = (...duties) => voicesOf(NEIGHBOURS.filter(({ duty }) => duties.includes(duty)));
const officeWorkers = withDuty('work', 'manager', 'meeting', 'lounge');

const WITH_OWN_WORK_LINES = ['arvind', 'kavya', 'rehan', 'tara'];

export const SPEAKERS = {
  work: everyone.filter((id) => !WITH_OWN_WORK_LINES.includes(id)),
  workSerious: ['arvind'], workKavya: ['kavya'], phoneCall: ['rehan'], askHelp: ['tara'], lost: ['tara'],
  sleep: doing('nap'), wakeUp: doing('nap'),
  pantry: doing('pantry'), water: doing('water'), window: doing('window'), dance: doing('dance'), print: doing('print'), impress: doing('impress'),
  coldAc: everyone, hotAc: everyone, ownChair: everyone,

  ...Object.fromEntries(['laugh', 'ignore', 'ask', 'warn', 'scold', 'report', 'panic', 'gossip', 'help'].map((reaction) => [`witness_${reaction}`, reacting(reaction)])),
  reportToBoss: reacting('report'), reportStopped: reacting('report'),
  bossComing: everyone, bribeThanks: everyone, chatReply: everyone, hint: everyone,
  trickedNews: ['rosy'], trickedWait: everyone, tourStart: ['tara'], tourStop: ['tara'],
  drill: [...everyone, 'boss'], urgentTask: everyone, birthday: everyone,

  ouch: [...everyone, ...neighbours, ...players, 'hr'], dizzy: [...everyone, ...neighbours],
  hitBack: [...reacting('hitBack'), ...neighbours], hitBackDone: [...reacting('hitBack'), ...neighbours], neighbourHit: neighbours,

  washroomSeat: [...everyone, ...officeWorkers], washroomSorry: [...everyone, ...officeWorkers], washroomWait: [...everyone, ...officeWorkers],
  washroomMirror: [...everyone, ...officeWorkers, 'boss'], washroomBusy: [...everyone, ...officeWorkers, ...players, 'boss'],

  neighbourHello: withDuty('work', 'meeting', 'lounge'), neighbourWork: withDuty('work'), neighbourPantry: withDuty('work'),
  neighbourPhone: withDuty('work', 'lounge'), neighbourMeeting: withDuty('meeting'),
  neighbourWitness: neighbours, neighbourChair: officeWorkers, neighbourBossCabin: neighbours, neighbourBossNear: neighbours, neighbourBossAway: neighbours,
  neighbourManager: withDuty('manager'), neighbourManagerWork: withDuty('manager'),
  neighbourReception: ['reception'], neighbourReceptionWork: ['reception'], neighbourGuard: ['guard'], neighbourCleaner: ['cleaner'], neighbourCourier: ['courier'],

  playerDistract: [...players, ...reacting('help')],
};

/** The voices for a group of lines. Most belong to the person the name starts with. */
export function speakersOf(group) {
  if (SPEAKERS[group]) return SPEAKERS[group];
  if (group.startsWith('boss')) return ['boss'];
  if (group.startsWith('peon')) return ['peon'];
  if (group.startsWith('hr')) return ['hr'];
  if (group.startsWith('player') || group.startsWith('emote_')) return players;
  return [];
}

/** Who can be the victim of a prank with this trigger. Everything else happens to the boss. */
const VICTIMS = {
  now: ['boss', ...everyone], coworkerComputer: everyone, fridge: doing('pantry'),
  water: ['boss', ...doing('water')],
  brew: ['peon'], serve: ['peon'], cups: ['peon'], tray: ['peon'],
};
export const victimsOf = (trigger) => VICTIMS[trigger] ?? ['boss'];

// ---------------------------------------------------------------------------
// Names and places
// ---------------------------------------------------------------------------

const names = JSON.parse(readFileSync(new URL('./names.json', import.meta.url)));
const familiar = [...Object.keys(names.familiar), 'New joiner', STRANGER];
const colleagues = Object.keys(names.colleagues);
/** The boss and HR have the list of all employees. */
const NAMES_KNOWN_BY = {
  boss: [...familiar, ...colleagues, ...Object.keys(names.staffList)],
  peon: colleagues,
  ...Object.fromEntries(players.map((id) => [id, colleagues])),
};
/** Only places where the boss walks around or where players get into trouble. */
const places = [...new Set(FLOORPLAN.zones.filter(({ unit }) => !unit || unit === 324).map(sayPlace))];

// ---------------------------------------------------------------------------
// The script
// ---------------------------------------------------------------------------

/** @returns {Map<string, Map<string, string>>} voice → phrase → mood */
export function writeScript() {
  const script = new Map();

  const give = (voices, line, mood = 'talk') => {
    for (const voice of voices) {
      if (!script.has(voice)) script.set(voice, new Map());
      const spoken = script.get(voice);
      for (const phrase of phrasesOf(line)) {
        let versions = [phrase];
        if (phrase.includes('{name}')) versions = (NAMES_KNOWN_BY[voice] ?? familiar).map((name) => fill(phrase, { name }));
        if (phrase.includes('{place}')) versions = places.map((place) => fill(phrase, { place }));
        for (const version of versions) if (!spoken.has(version)) spoken.set(version, mood);
      }
    }
  };

  for (const [group, lines] of Object.entries(LINES)) for (const line of lines) give(speakersOf(group), line, MOODS[group]);
  for (const { trigger, lines } of Object.values(EFFECTS)) for (const line of lines) give(victimsOf(trigger), line, 'surprised');
  for (const line of [...CONVERSATIONS.flat(), ...CONFUSION]) give(everyone, line);
  for (const line of ANNOUNCEMENTS) give(players, line);
  for (const line of QUICK_MESSAGES) give(players, line, 'shout');
  for (const person of NEIGHBOURS) if (person.unit) give([voiceOf(person).voice], introductionOf(findCompany(person.unit)));
  return script;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const clipsOf = (phrases) => Object.fromEntries([...phrases].map(([phrase, mood]) => [clipName(phrase), [phrase, mood]]));
  console.log(JSON.stringify(Object.fromEntries([...writeScript()].map(([voice, phrases]) => [voice, clipsOf(phrases)]))));
}

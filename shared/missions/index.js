import { BOSS_PRANKS } from './bossPranks.js';
import { COWORKER_PRANKS } from './coworkerPranks.js';
import { PANTRY_MISSIONS } from './pantryMissions.js';
import { TEAM_MISSIONS } from './teamMissions.js';
import { CHAOS_MISSIONS } from './chaosMissions.js';

export const CATEGORIES = [
  { id: 'boss', name: 'Boss pranks', missions: BOSS_PRANKS },
  { id: 'coworkers', name: 'Coworker pranks', missions: COWORKER_PRANKS },
  { id: 'pantry', name: 'Pantry missions', missions: PANTRY_MISSIONS },
  { id: 'chaos', name: 'Office chaos', missions: CHAOS_MISSIONS },
  { id: 'team', name: 'Team missions (online)', missions: TEAM_MISSIONS },
];

export const MISSIONS = CATEGORIES.flatMap((category) =>
  category.missions.map((mission) => ({ players: 1, category: category.id, ...mission })));

const byId = new Map(MISSIONS.map((mission) => [mission.id, mission]));
export const findMission = (id) => byId.get(id) ?? null;

/** Story mode: five working days, each a little harder than the last. */
export const STORY_DAYS = [
  { name: 'Monday: First Steps', missions: ['squeaky-throne', 'golden-stapler', 'fridge-tetris', 'desktop-masterpiece', 'burp-alert'] },
  { name: 'Tuesday: Tea Time', missions: ['tea-chaos', 'wrong-tea', 'missing-pen', 'duck-invasion', 'extra-sugar'] },
  { name: 'Wednesday: Office Politics', missions: ['rumour-mill', 'crossed-wires', 'framed-stapler', 'paper-shuffle', 'cluck-hello', 'whoopee-wednesday'] },
  { name: 'Thursday: Escalation', missions: ['wrong-presentation', 'salty-situation', 'pyjama-day', 'disco-audit', 'haunted-computer', 'corridor-football'] },
  { name: 'Friday: Mayhem', missions: ['baby-boss', 'cup-heist', 'bonk-oclock', 'cartoon-hour', 'perfect-crime', 'full-house'] },
];
export const STORY_MISSIONS = STORY_DAYS.flatMap((day) => day.missions);

/** How sharp the boss is on each story day. 1 is his normal self. */
const STORY_DIFFICULTY = [0.6, 0.72, 0.84, 0.95, 1.05];
export function storyDifficulty(missionId) {
  const day = STORY_DAYS.findIndex(({ missions }) => missions.includes(missionId));
  return STORY_DIFFICULTY[day] ?? 1;
}

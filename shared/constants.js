/**
 * Numbers that both the browser and the server must agree on.
 * Distances are metres, times are seconds, angles are radians.
 */

/** The real office is drawn 25% larger than life so the third-person camera fits. */
export const WORLD_SCALE = 1.25;

/** The simulation always advances in fixed steps. */
export const TICK_SECONDS = 1 / 20;

export const CEILING_HEIGHT = 3.0;
export const MAX_PLAYERS = 8;
export const STRIKES_ALLOWED = 3;

export const MODES = Object.freeze({
  STORY: 'story',
  MISSION: 'mission',
  COOP: 'coop',
  COMPETE: 'compete',
  ENDLESS: 'endless',
  SANDBOX: 'sandbox',
});

export const PLAYER = Object.freeze({
  radius: 0.24,
  walkSpeed: 2.3,
  runSpeed: 4.8,
  crouchSpeed: 1.35,
  /** How far away an object can be and still be used. */
  reach: 1.55,
  /** Longest slice of time one movement command may cover. */
  maxCommandSeconds: 0.05,
});

export const AGENT = Object.freeze({
  radius: 0.24,
  walkSpeed: 1.7,
  hurrySpeed: 3.0,
});

/** What the boss can see and hear before difficulty is applied. */
export const BOSS_SENSES = Object.freeze({
  viewDistance: 11,
  viewHalfAngle: (56 * Math.PI) / 180,
  /** Inside this distance he notices people beside him too. */
  awareRadius: 1.3,
  hearing: 1,
});

export const COWORKER_SENSES = Object.freeze({
  viewDistance: 7,
  viewHalfAngle: (60 * Math.PI) / 180,
  awareRadius: 1.0,
});

/** Length of a competition round. */
export const COMPETE_SECONDS = 6 * 60;

/**
 * When somebody falls for a prank, the players get to see it full screen.
 *   SHOW_SECONDS  length of that scene. Nobody can be caught while watching.
 *   BEAT_SECONDS  the quiet moment before the victim notices, which makes it funny
 */
export const SHOW_SECONDS = 5.6;
export const BEAT_SECONDS = 1.3;

/**
 * The sound of everything. Each entry gets a Synth and where to send the sound.
 * `reach` is how many metres away it can still be heard (default 14).
 */
const notes = (list, step, extra) => (s, out) => list.forEach((frequency, i) => frequency && s.tone(out, { from: frequency, length: step * 1.7, delay: i * step, volume: 0.22, type: 'triangle', ...extra }));

const click = (s, out) => { s.noise(out, { from: 2600, length: 0.03, volume: 0.25, quality: 2 }); s.tone(out, { from: 320, to: 180, length: 0.04, volume: 0.12 }); };
const paper = (s, out) => { for (let i = 0; i < 4; i++) s.noise(out, { filter: 'highpass', from: 2400, length: 0.09, volume: 0.13, delay: i * 0.07 }); };
const keys = (s, out) => { for (let i = 0; i < 5; i++) s.noise(out, { from: 1800 + Math.random() * 1500, length: 0.025, volume: 0.17, quality: 3, delay: i * 0.075 + Math.random() * 0.02 }); };
const clink = (s, out) => { for (const [f, d] of [[2300, 0], [3150, 0.012], [2780, 0.07]]) s.tone(out, { from: f, length: 0.22, volume: 0.09, delay: d }); };
const knock = (s, out) => { s.tone(out, { from: 170, to: 70, length: 0.12, volume: 0.4 }); s.noise(out, { from: 500, length: 0.05, volume: 0.2 }); };
const ding = (s, out) => { for (const f of [1760, 2637, 3520]) s.tone(out, { from: f, length: 1.1, volume: 0.12 }); };

export const SOUNDS = {
  // ---- Office ------------------------------------------------------------------------------------
  phoneRing: { reach: 20, play: (s, out) => { for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9; i++) s.tone(out, { from: i % 2 ? 1180 : 940, length: 0.055, delay: ring * 0.95 + i * 0.05, volume: 0.17, type: 'triangle' }); } },
  printer: { reach: 16, play: (s, out) => { for (let i = 0; i < 6; i++) { s.noise(out, { from: 700 + (i % 2) * 500, length: 0.14, volume: 0.17, delay: i * 0.17, quality: 4 }); s.tone(out, { from: 150 + (i % 2) * 40, length: 0.13, volume: 0.08, type: 'square', delay: i * 0.17 }); } } },
  chair: { play: (s, out) => { s.noise(out, { from: 420, to: 240, length: 0.22, volume: 0.2 }); s.tone(out, { from: 260, to: 210, length: 0.12, volume: 0.07, type: 'triangle' }); } },
  doorOpen: { play: (s, out) => { click(s, out); s.tone(out, { from: 210, to: 330, length: 0.32, volume: 0.045, type: 'sawtooth', delay: 0.04 }); } },
  doorClose: { play: (s, out) => { s.tone(out, { from: 130, to: 65, length: 0.13, volume: 0.3 }); click(s, out); } },
  alarm: { reach: 90, play: (s, out) => { for (let i = 0; i < 6; i++) s.tone(out, { from: i % 2 ? 640 : 880, length: 0.32, delay: i * 0.33, volume: 0.17, type: 'square' }); } },
  announcement: { reach: 90, play: notes([523, 659, 784, 1046], 0.16) },
  bell: { reach: 40, play: (s, out) => { ding(s, out); s.tone(out, { from: 1760, length: 0.8, volume: 0.1, delay: 0.16 }); } },
  clap: { play: (s, out) => { s.noise(out, { from: 1500, length: 0.06, volume: 0.6, quality: 0.8 }); } },
  thud: { reach: 40, play: (s, out) => { s.tone(out, { from: 150, to: 46, length: 0.26, volume: 0.6 }); s.noise(out, { from: 320, length: 0.1, volume: 0.3 }); } },
  crash: { reach: 24, play: (s, out) => { s.noise(out, { filter: 'highpass', from: 1800, length: 0.4, volume: 0.3 }); for (const [f, d] of [[2600, 0], [3400, 0.06], [2100, 0.13], [2900, 0.2]]) s.tone(out, { from: f, length: 0.16, volume: 0.1, delay: d }); } },

  // ---- Pantry and washrooms --------------------------------------------------------------------------
  lock: { reach: 9, play: (s, out) => { s.noise(out, { from: 1900, length: 0.03, volume: 0.3, quality: 3 }); s.noise(out, { from: 1200, length: 0.04, volume: 0.35, quality: 3, delay: 0.09 }); } },
  cubicleDoor: { reach: 9, play: (s, out) => { s.noise(out, { from: 700, length: 0.07, volume: 0.2 }); s.tone(out, { from: 320, to: 410, length: 0.28, volume: 0.02, type: 'sawtooth', delay: 0.05 }); } },
  knock: { play: (s, out) => { for (const d of [0, 0.2, 0.38]) { s.tone(out, { from: 210, to: 110, length: 0.09, volume: 0.45, delay: d }); s.noise(out, { from: 800, length: 0.04, volume: 0.28, delay: d }); } } },
  zip: { reach: 6, play: (s, out) => s.noise(out, { from: 1800, to: 5200, length: 0.24, volume: 0.13, quality: 2.5, attack: 0.03 }) },
  flush: { reach: 16, play: (s, out) => {
    s.noise(out, { from: 900, length: 0.05, volume: 0.3 });
    s.noise(out, { filter: 'lowpass', from: 2600, to: 420, length: 2.7, volume: 0.5, attack: 0.18, delay: 0.05 });
    s.noise(out, { from: 1500, to: 600, length: 2.2, volume: 0.22, quality: 1.4, attack: 0.25, delay: 0.1 });
    for (let i = 0; i < 6; i++) s.tone(out, { from: 150 + Math.random() * 60, to: 90, length: 0.16, volume: 0.1, delay: 1.9 + i * 0.17 });
    s.noise(out, { from: 3600, length: 2.4, volume: 0.05, attack: 0.5, delay: 2.2 });
  } },
  trickle: { reach: 5, play: (s, out) => s.noise(out, { from: 2700, to: 2300, length: 1.5, volume: 0.05, quality: 1.6, attack: 0.15 }) },
  warmAir: { reach: 12, play: (s, out) => { s.noise(out, { filter: 'lowpass', from: 1500, length: 1.35, volume: 0.28, attack: 0.16 }); s.tone(out, { from: 212, length: 1.3, volume: 0.02, type: 'sawtooth', attack: 0.15 }); } },
  /** Somebody whistles a tune that nobody knows. */
  whistle: { reach: 9, play: (s, out) => [[1318, 0.16], [1568, 0.16], [1760, 0.34], [1568, 0.17], [1318, 0.17], [1174, 0.42], [1318, 0.18], [1174, 0.18], [1046, 0.5]].reduce((at, [pitch, length]) => {
    s.tone(out, { from: pitch * 0.97, to: pitch, length: length * 1.15, volume: 0.07, vibrato: [5.5, 9], attack: 0.03, delay: at });
    s.noise(out, { from: pitch * 2, length, volume: 0.012, quality: 4, delay: at });
    return at + length;
  }, 0) },
  tap: { play: (s, out) => s.noise(out, { from: 2300, length: 1.5, volume: 0.1, quality: 0.6, attack: 0.1 }) },
  kettle: { play: (s, out) => { s.noise(out, { from: 900, to: 2600, length: 1.3, volume: 0.09, attack: 0.3 }); s.tone(out, { from: 1300, to: 1900, length: 1.1, volume: 0.05, delay: 0.3, attack: 0.3 }); } },
  cup: { play: clink },
  gurgle: { play: (s, out) => { for (let i = 0; i < 9; i++) s.tone(out, { from: 130 + Math.random() * 160, to: 260 + Math.random() * 240, length: 0.1, delay: i * 0.09, volume: 0.16 }); } },
  popcorn: { play: (s, out) => { for (let i = 0; i < 15; i++) s.tone(out, { from: 520, to: 130, length: 0.05, delay: i * 0.09 + Math.random() * 0.07, volume: 0.25 }); } },
  dryer: { reach: 18, play: (s, out) => s.noise(out, { filter: 'lowpass', from: 700, to: 2800, length: 2.4, volume: 0.32, attack: 0.3 }) },
  burp: { play: (s, out) => { s.tone(out, { from: 105, to: 58, length: 0.62, volume: 0.42, type: 'sawtooth', vibrato: [27, 24] }); for (let i = 0; i < 4; i++) s.tone(out, { from: 260, to: 480, length: 0.07, volume: 0.13, delay: 0.55 + i * 0.09 }); } },

  // ---- Pranks ------------------------------------------------------------------------------------------
  squeak: { play: (s, out) => { s.tone(out, { from: 900, to: 1700, length: 0.16, volume: 0.2, type: 'triangle' }); s.tone(out, { from: 1650, to: 800, length: 0.22, volume: 0.2, type: 'triangle', delay: 0.18 }); } },
  swing: { reach: 8, play: (s, out) => s.noise(out, { from: 500, to: 1900, length: 0.2, volume: 0.28, quality: 1.3, attack: 0.07 }) },
  /** A toy hammer: a dull knock, and the air that squeaks out of the bellows and back in. */
  bonk: { reach: 20, play: (s, out) => {
    s.tone(out, { from: 260, to: 84, length: 0.13, volume: 0.55 });
    s.noise(out, { from: 900, length: 0.04, volume: 0.35 });
    s.tone(out, { from: 1250, to: 2050, length: 0.075, volume: 0.26, type: 'triangle', delay: 0.012 });
    s.tone(out, { from: 1850, to: 1060, length: 0.15, volume: 0.2, type: 'triangle', delay: 0.12 });
  } },
  /** The same on a helmet. */
  tock: { reach: 20, play: (s, out) => { for (const [f, v] of [[880, 0.4], [1420, 0.2], [2310, 0.1]]) s.tone(out, { from: f, to: f * 0.97, length: 0.16, volume: v, type: 'triangle' }); s.noise(out, { from: 2200, length: 0.03, volume: 0.35 }); } },
  helmet: { reach: 12, play: (s, out) => { s.tone(out, { from: 420, to: 260, length: 0.1, volume: 0.35 }); click(s, out); s.noise(out, { from: 1900, length: 0.04, volume: 0.35, quality: 3, delay: 0.22 }); } },
  slideDown: { play: (s, out) => s.tone(out, { from: 1050, to: 150, length: 0.95, volume: 0.24, type: 'triangle', vibrato: [7, 24] }) },
  whoopee: { reach: 22, play: (s, out) => { s.tone(out, { from: 190, to: 74, length: 0.85, volume: 0.45, type: 'sawtooth', vibrato: [34, 52] }); s.noise(out, { from: 240, length: 0.8, volume: 0.25, quality: 3 }); } },
  spit: { play: (s, out) => { s.noise(out, { from: 3000, to: 900, length: 0.35, volume: 0.42, quality: 0.7 }); s.noise(out, { from: 600, length: 0.12, volume: 0.2, delay: 0.32 }); } },
  boing: { play: (s, out) => s.tone(out, { from: 150, to: 460, length: 0.6, volume: 0.28, type: 'triangle', vibrato: [15, 85] }) },
  chicken: { reach: 24, play: (s, out) => { for (const [d, f, l] of [[0, 520, 0.09], [0.14, 560, 0.09], [0.28, 540, 0.09], [0.46, 640, 0.36]]) s.tone(out, { from: f, to: f * 1.65, length: l, volume: 0.2, type: 'sawtooth', delay: d, vibrato: [30, 60] }); } },
  quack: { play: (s, out) => { for (const d of [0, 0.24]) s.tone(out, { from: 420, to: 240, length: 0.17, volume: 0.28, type: 'sawtooth', delay: d, vibrato: [48, 70] }); } },
  cartoon: { play: notes([784, 988, 1175, 988, 1319, 1175, 1568], 0.11, { type: 'square', volume: 0.07 }) },
  song: { reach: 26, play: (s, out) => { for (let i = 0; i < 16; i++) { if (i % 4 === 0) s.tone(out, { from: 120, to: 48, length: 0.14, volume: 0.5, delay: i * 0.15 }); if (i % 4 === 2) s.noise(out, { filter: 'highpass', from: 5000, length: 0.05, volume: 0.14, delay: i * 0.15 }); const melody = [523, 0, 659, 784, 0, 784, 659, 0, 587, 0, 698, 880, 0, 784, 659, 523][i]; if (melody) s.tone(out, { from: melody, length: 0.16, volume: 0.11, type: 'square', delay: i * 0.15 }); } } },
  jingle: { reach: 18, play: notes([659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659], 0.17, { volume: 0.14, type: 'sine' }) },
  cricket: { play: (s, out) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) s.tone(out, { from: 4300, length: 0.02, volume: 0.09, delay: i * 0.34 + k * 0.034 }); } },
  caught: { reach: 60, play: (s, out) => { for (const [i, f] of [392, 370, 349, 294].entries()) s.tone(out, { from: f, to: i === 3 ? f * 0.86 : f, length: i === 3 ? 0.9 : 0.2, volume: 0.22, type: 'sawtooth', delay: i * 0.22, vibrato: i === 3 ? [6, 12] : null }); } },
  fail: { play: (s, out) => { s.tone(out, { from: 220, to: 130, length: 0.3, volume: 0.22, type: 'square' }); s.noise(out, { from: 900, length: 0.12, volume: 0.2 }); } },

  // ---- Hands on things -----------------------------------------------------------------------------------
  'use:bossComputer': { play: keys }, 'use:deskComputer': { play: keys },
  'use:bossChair': { play: (s, out) => { for (let i = 0; i < 4; i++) s.noise(out, { from: 1500, length: 0.05, volume: 0.17, delay: i * 0.09, quality: 5 }); } },
  'use:bossMug': { play: clink }, 'use:cupShelf': { play: clink }, 'use:teaTray': { play: clink }, 'use:jars': { play: clink },
  'use:bossPhone': { play: click }, 'use:deskPhone': { play: click }, 'use:acPanel': { play: (s, out) => { s.tone(out, { from: 1400, length: 0.07, volume: 0.13 }); s.tone(out, { from: 1800, length: 0.09, volume: 0.13, delay: 0.09 }); } },
  'use:bossFiles': { play: paper }, 'use:noticeboard': { play: paper }, 'use:supplyShelf': { play: click }, 'use:snackShelf': { play: click },
  'use:bossDrawer': { play: (s, out) => { s.noise(out, { from: 380, to: 620, length: 0.22, volume: 0.24 }); knock(s, out); } },
  'use:awardShelf': { play: clink }, 'use:bossTv': { play: (s, out) => { click(s, out); s.noise(out, { filter: 'highpass', from: 3500, length: 0.25, volume: 0.08 }); } },
  'use:printer': { reach: 16, play: (s, out) => SOUNDS.printer.play(s, out) }, 'use:wallClock': { play: (s, out) => { for (let i = 0; i < 6; i++) s.tone(out, { from: 1900, length: 0.02, volume: 0.12, delay: i * 0.05, type: 'square' }); } },
  'use:lightSwitch': { play: click }, 'use:speaker': { play: click }, 'use:whiteboard': { play: (s, out) => { for (let i = 0; i < 4; i++) s.tone(out, { from: 1500 + i * 130, to: 1300, length: 0.07, volume: 0.06, delay: i * 0.09 }); } },
  'use:putDown': { play: knock }, 'use:bossNameplate': { play: click }, 'use:bossDoorway': { play: knock }, 'use:standee': { play: knock }, 'use:dustbin': { play: (s, out) => { s.noise(out, { from: 480, length: 0.3, volume: 0.3 }); knock(s, out); } },
  'use:tree': { play: notes([880, 1175, 1568], 0.08, { volume: 0.12 }) }, 'use:meetingTv': { play: click },
  'use:waterDispenser': { play: (s, out) => { for (let i = 0; i < 4; i++) s.tone(out, { from: 240, to: 520, length: 0.08, volume: 0.16, delay: i * 0.1 }); } },
  'use:football': { reach: 40, play: (s, out) => { knock(s, out); s.tone(out, { from: 130, to: 50, length: 0.2, volume: 0.5, delay: 0.34 }); } },
  'use:receptionBell': { reach: 60, play: (s, out) => { for (let i = 0; i < 4; i++) s.tone(out, { from: 2093, length: 0.7, volume: 0.13, delay: i * 0.13 }); } },
  'use:receptionMic': { play: click }, 'use:coffeeMachine': { play: (s, out) => { s.noise(out, { from: 1700, length: 0.9, volume: 0.16, attack: 0.08 }); s.tone(out, { from: 95, length: 0.8, volume: 0.13, type: 'square' }); } },
  'use:teaStation': { play: (s, out) => SOUNDS.kettle.play(s, out) }, 'use:fridge': { play: (s, out) => { s.noise(out, { from: 260, length: 0.16, volume: 0.3 }); clink(s, out); } },
  'use:microwave': { play: (s, out) => { for (let i = 0; i < 3; i++) s.tone(out, { from: 1980, length: 0.1, volume: 0.11, delay: i * 0.15 }); } }, 'use:handDryer': { play: click },

  // ---- Emotes ------------------------------------------------------------------------------------------------
  'emote:wave': { play: notes([660, 880], 0.09, { volume: 0.1 }) }, 'emote:dance': { reach: 18, play: notes([523, 659, 784, 659, 523, 659, 784, 1046], 0.13, { type: 'square', volume: 0.06 }) },
  'emote:cheer': { play: notes([523, 659, 784, 1046], 0.08, { volume: 0.14 }) }, 'emote:facepalm': { play: (s, out) => s.noise(out, { from: 1100, length: 0.06, volume: 0.45 }) },
  'emote:innocent': { play: (s, out) => { for (const [f, t, d] of [[1500, 1900, 0], [1900, 1600, 0.2], [1600, 2100, 0.42]]) s.tone(out, { from: f, to: t, length: 0.2, volume: 0.09, delay: d }); } },
  'emote:highFive': { play: (s, out) => s.noise(out, { from: 1500, length: 0.06, volume: 0.6, quality: 0.8, delay: 0.28 }) }, 'emote:point': { play: click },

  // ---- Interface (always close by) ---------------------------------------------------------------------------------
  uiClick: { play: (s, out) => { s.tone(out, { from: 620, to: 840, length: 0.06, volume: 0.13, type: 'triangle' }); } },
  uiBack: { play: (s, out) => { s.tone(out, { from: 640, to: 430, length: 0.07, volume: 0.13, type: 'triangle' }); } },
  uiType: { play: (s, out) => s.noise(out, { from: 2200, length: 0.02, volume: 0.2, quality: 3 }) },
  good: { play: (s, out) => { s.tone(out, { from: 700, length: 0.09, volume: 0.15, type: 'triangle' }); s.tone(out, { from: 1050, length: 0.16, volume: 0.15, type: 'triangle', delay: 0.08 }); } },
  bad: { play: (s, out) => s.tone(out, { from: 260, to: 170, length: 0.2, volume: 0.18, type: 'square' }) },
  points: { play: (s, out) => { s.tone(out, { from: 980, length: 0.07, volume: 0.1 }); s.tone(out, { from: 1470, length: 0.18, volume: 0.1, delay: 0.06 }); } },
  whoosh: { play: (s, out) => s.noise(out, { from: 300, to: 3200, length: 0.32, volume: 0.22, quality: 1.2, attack: 0.12 }) },
  rimshot: { play: (s, out) => { for (const [d, f] of [[0, 190], [0.13, 150]]) { s.tone(out, { from: f, to: f * 0.5, length: 0.13, volume: 0.42, delay: d }); s.noise(out, { from: 1500, length: 0.06, volume: 0.2, delay: d }); } s.noise(out, { filter: 'highpass', from: 6000, length: 0.7, volume: 0.17, delay: 0.32 }); } },
  warning: { play: (s, out) => { for (const d of [0, 0.17]) s.tone(out, { from: 340, to: 300, length: 0.13, volume: 0.2, type: 'square', delay: d }); } },
  stamp: { play: (s, out) => { s.tone(out, { from: 120, to: 45, length: 0.2, volume: 0.8 }); s.noise(out, { from: 700, length: 0.09, volume: 0.45 }); } },
  win: { play: notes([523, 659, 784, 1046, 784, 1046, 1319], 0.12, { volume: 0.17 }) },
  lose: { play: notes([392, 349, 311, 262], 0.22, { volume: 0.17, type: 'sawtooth' }) },
  event: { play: notes([784, 0, 784, 1046], 0.1, { volume: 0.16 }) },
  message: { play: notes([1046, 1319], 0.07, { volume: 0.09 }) },
  heartbeat: { play: (s, out) => { s.tone(out, { from: 62, to: 40, length: 0.13, volume: 0.7 }); s.tone(out, { from: 56, to: 36, length: 0.14, volume: 0.5, delay: 0.19 }); } },
  step: { reach: 9, play: (s, out) => { s.noise(out, { from: 300 + Math.random() * 160, length: 0.055, volume: 0.24 }); } },
  softStep: { reach: 5, play: (s, out) => s.noise(out, { from: 210, length: 0.05, volume: 0.1 }) },
  keyboard: { reach: 7, play: (s, out) => { for (let i = 0; i < 3; i++) s.noise(out, { from: 2100 + Math.random() * 1400, length: 0.02, volume: 0.07, quality: 3, delay: i * (0.07 + Math.random() * 0.05) }); } },
};

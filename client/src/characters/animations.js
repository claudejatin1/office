/**
 * All body animations, written as small functions.
 *
 *   (p, t, who) => …
 *     p    the Pose to fill in
 *     t    seconds since this animation started
 *     who  { phase, seated, seed, talk }  phase follows the distance walked
 *
 * `standing` or `seated` is applied first, so most animations only move the upper body.
 */
const { sin, cos, PI, abs, max, min } = Math;
const wave = (t, speed, amount = 1, shift = 0) => sin(t * speed + shift) * amount;
const ease = (t) => { const x = min(1, max(0, t)); return x * x * (3 - 2 * x); };
/** 0 → 1 → 0 bumps, for claps, stabs and knocks. */
const pulse = (t, speed) => max(0, sin(t * speed)) ** 2;

export function standing(p, t, who) {
  const breath = wave(t, 1.7, 1, who.seed);
  p.lift = -0.004 + breath * 0.003;
  p.leg('L', 0.03, 0.05, 0.04).leg('R', -0.02, 0.05, 0.04);
  p.bend(0.01 + breath * 0.01, breath * 0.012);
  p.arms(0.03 + breath * 0.02, 0.11, 0.22);
  p.head(-0.01 + wave(t, 0.6, 0.02, who.seed), wave(t, 0.43, 0.14, who.seed * 2));
}

export function seated(p, t, who) {
  const breath = wave(t, 1.6, 1, who.seed);
  p.lift = -0.205;
  p.push = -0.02;
  p.leg('L', 1.34, 1.38, 0.1).leg('R', 1.34, 1.38, 0.1);
  p.bend(0.02 + breath * 0.01, 0.03);
  p.arms(0.42, 0.12, 0.75).foldIn('L', 0.25).foldIn('R', 0.25);
  p.head(0.02, wave(t, 0.4, 0.12, who.seed * 3));
}

/** One step of walking. `size` is how far the legs swing. */
function stride(p, phase, { swing, knee, armSwing, elbow, bounce, lean, out = 0.02 }) {
  for (const [side, shift] of [['L', 0], ['R', PI]]) {
    const s = sin(phase + shift);
    const c = cos(phase + shift);
    p.leg(side, s * swing + 0.06, 0.12 + knee * max(0, c) ** 1.4, out);
    p.turn[`foot${side}`].x += s > 0 ? -0.25 * s : 0.35 * -s;
    p.arm(side, -s * armSwing + 0.05, 0.1, elbow + max(0, -s) * 0.35);
  }
  p.lift = bounce * (cos(phase * 2) - 0.7);
  p.turn.hips.y = sin(phase) * -0.12;
  p.turn.hips.z = cos(phase) * 0.03;
  p.bend(lean, lean * 0.4, sin(phase) * 0.26);
  p.head(-lean * 0.8, 0);
}

export const ANIMATIONS = {
  // ---- Moving -------------------------------------------------------------------------------
  idle() {},

  walk(p, t, who) {
    stride(p, who.phase, { swing: 0.58, knee: 0.85, armSwing: 0.5, elbow: 0.32, bounce: 0.018, lean: 0.05 });
  },

  run(p, t, who) {
    stride(p, who.phase, { swing: 0.95, knee: 1.5, armSwing: 1.0, elbow: 1.35, bounce: 0.04, lean: 0.2 });
    p.face({ brows: 0.35, mouth: 0.25 });
  },

  /** Tiptoeing like a cartoon burglar. */
  sneak(p, t, who) {
    const s = sin(who.phase);
    p.squat(0.17 + abs(s) * 0.02, 0.06);
    for (const [side, shift] of [['L', 0], ['R', PI]]) {
      const step = sin(who.phase + shift);
      const up = max(0, cos(who.phase + shift));
      p.turn[`leg${side}`].x -= step * 0.42 + up * 0.35;
      p.turn[`shin${side}`].x += up * 0.6;
      p.turn[`foot${side}`].x += 0.35;
    }
    p.bend(0.42, 0.24, s * 0.12);
    p.arm('L', 1.0 + s * 0.2, 0.28, 1.75).arm('R', 1.0 - s * 0.2, 0.28, 1.75);
    p.wrist('L', 0.9).wrist('R', 0.9);
    p.head(-0.5, s * 0.25);
    p.face({ brows: 0.4, smile: 0.9, x: wave(t, 2.2, 0.7) });
  },

  crouch(p, t, who) {
    p.squat(0.2, 0.08);
    p.bend(0.4, 0.24);
    p.arms(0.95, 0.25, 1.75).wrist('L', 0.9).wrist('R', 0.9);
    p.head(-0.48, wave(t, 1.1, 0.4, who.seed));
    p.face({ brows: 0.4, smile: 0.7, x: wave(t, 1.6, 0.8) });
  },

  phoneWalk(p, t, who) {
    ANIMATIONS.walk(p, t, who);
    ANIMATIONS.phone(p, t, who);
  },

  // ---- At a desk ------------------------------------------------------------------------------
  type(p, t, who) {
    p.bend(0.12, 0.08);
    for (const [side, shift] of [['L', 0], ['R', 1.9]]) {
      p.arm(side, 0.62 + wave(t, 13, 0.02, shift + who.seed), 0.06, 1.0 + wave(t, 17, 0.04, shift)).foldIn(side, 0.22);
      p.wrist(side, -0.1 + abs(wave(t, 11, 0.24, shift)));
    }
    p.head(0.06 + wave(t, 0.9, 0.05), wave(t, 0.55, 0.12, who.seed));
    p.face({ y: -0.3, x: wave(t, 1.8, 0.35), smile: 0.15 });
  },
  think(p, t) {
    p.arm('R', 1.0, 0.05, 2.25).foldIn('R', 0.35).arm('L', 0.45, 0.02, 1.35).foldIn('L', 0.7);
    p.head(-0.08, 0.25, 0.12);
    p.face({ brows: 0.35, smile: 0, x: 0.5, y: 0.7 + wave(t, 1.3, 0.2) });
  },
  sit() {},
  sleep(p, t) {
    const breath = wave(t, 1.4);
    p.bend(0.42 + breath * 0.03, 0.34 + breath * 0.02);
    p.arms(0.95, 0.18, 1.45).foldIn('L', 0.8).foldIn('R', 0.8);
    p.head(0.42 + breath * 0.04, 0.3, 0.32);
    p.face({ lids: 1, brows: 0.1, smile: 0.2, mouth: 0.16 + breath * 0.1 });
  },
  relax(p, t) {
    p.bend(-0.22, -0.08);
    p.arms(2.5, 0.5, 2.15).foldIn('L', 0.4).foldIn('R', 0.4);
    p.leg('L', 1.5, 0.5, 0.05).leg('R', 1.45, 0.55, 0.05);
    p.head(-0.12, wave(t, 0.7, 0.2));
    p.face({ lids: 0.62, smile: 1, brows: 0.2 });
    p.canHold = false;
  },
  read(p, t) {
    p.arms(0.75, 0.1, 1.35).foldIn('L', 0.25).foldIn('R', 0.25);
    p.head(0.26, wave(t, 1.5, 0.12));
    p.face({ y: -0.7, x: wave(t, 2.4, 0.7), smile: 0, brows: -0.15 });
  },
  reachSit(p, t) {
    p.bend(0.2, 0.1, -0.55);
    p.arm('R', 0.7, 0.35, 0.4 + pulse(t, 5) * 0.3).arm('L', 0.35, 0.1, 0.9);
    p.head(0.3, -0.45);
  },
  phoneSit(p, t, who) {
    ANIMATIONS.phone(p, t, who);
    p.arm('L', 0.6 + wave(t, 2.3, 0.2), 0.2, 1.2 + wave(t, 3.1, 0.3));
  },
  drinkSit(p, t) { ANIMATIONS.drink(p, t); },
  talkSit(p, t, who) { ANIMATIONS.talk(p, t, who); },

  // ---- Everyday things ------------------------------------------------------------------------------
  look(p, t) {
    p.head(-0.06, wave(t, 2.1, 0.75));
    p.bend(0.02, 0.02, wave(t, 2.1, 0.2));
    p.arms(-0.15, 0.32, 1.15).foldIn('L', 0.9).foldIn('R', 0.9);
    p.face({ brows: -0.35, smile: -0.2, x: wave(t, 2.1, 0.9, 0.5) });
  },
  talk(p, t, who) {
    const beat = t * 3.1 + who.seed;
    p.arm('R', 0.65 + sin(beat) * 0.25, 0.22 + sin(beat * 0.7) * 0.12, 1.35 + sin(beat * 1.3) * 0.35);
    p.arm('L', 0.4 + sin(beat * 0.8 + 2) * 0.25, 0.18, 1.1 + sin(beat * 1.1 + 1) * 0.35);
    p.wrist('R', 0, 0, sin(beat) * 0.3);
    p.head(sin(beat * 1.2) * 0.07, sin(beat * 0.5) * 0.18, sin(beat * 0.6) * 0.06);
    p.face({ brows: 0.25 + sin(beat * 0.9) * 0.3 });
  },
  listen(p, t) {
    p.arms(0.35, 0.02, 1.45).foldIn('L', 1.0).foldIn('R', 1.0);
    p.head(0.04 + max(0, wave(t, 2.6, 0.1)), 0.05, 0.1);
    p.face({ smile: 0.1, brows: -0.05 });
  },
  drink(p, t) {
    const sip = ease(sin(t * 1.5) * 1.6);
    p.arm('R', 0.55 + sip * 0.85, 0.08, 1.45 + sip * 0.6).foldIn('R', 0.2 + sip * 0.25);
    p.head(-0.22 * sip + 0.04);
    p.face({ lids: 0.1 + sip * 0.5, smile: 0.6 });
  },
  mop(p, t) {
    const sweep = sin(t * 2.6);
    p.bend(0.2, 0.06);
    p.arm('R', 0.72 + sweep * 0.05, 0.02, 0.95).foldIn('R', 0.34).arm('L', 0.5 - sweep * 0.05, 0.02, 0.8).foldIn('L', 0.34);
    p.head(0.16, sweep * 0.22);
    p.face({ y: -0.4, smile: 0.5, brows: 0.2 });
  },
  phone(p, t) {
    p.arm('R', 1.05, 0.3, 2.42).foldIn('R', 0.12);
    p.head(0.02 + wave(t, 1.9, 0.05), -0.12, -0.12);
    p.face({ brows: wave(t, 1.3, 0.4) });
  },
  press(p, t) {
    p.arm('R', 1.05 + pulse(t, 4.4) * 0.14, 0.06, 0.75).wrist('R', -0.2);
    p.head(0.32);
    p.face({ y: -0.6, smile: 0 });
  },
  reach(p, t) {
    p.bend(0.18, 0.12);
    p.arm('R', 1.15 + wave(t, 9, 0.09), 0.02, 0.62 + wave(t, 11, 0.1)).arm('L', 1.05 + wave(t, 8, 0.09, 2), 0.02, 0.72 + wave(t, 10, 0.1, 1));
    p.wrist('R', wave(t, 12, 0.3)).wrist('L', wave(t, 13, 0.3, 1));
    p.head(0.28, wave(t, 2.3, 0.22));
    p.face({ y: -0.6, brows: -0.2, smile: 0.95 });
  },
  crouchReach(p, t, who) {
    ANIMATIONS.reach(p, t, who);
    p.squat(0.2, 0.08);
    p.bend(0.3, 0.2);
  },
  wash(p, t) {
    // Palms first, then the back of each hand, like on the poster.
    const rub = wave(t, 11, 0.09);
    const over = wave(t, 1.3, 0.16);
    p.bend(0.26, 0.12);
    p.arm('L', 0.9 + rub + over, 0, 0.82).foldIn('L', 0.42).arm('R', 0.9 - rub - over, 0, 0.82).foldIn('R', 0.42);
    p.wrist('L', -0.15, 0, rub * 2).wrist('R', -0.15, 0, rub * 2);
    p.head(0.34, wave(t, 0.8, 0.08));
    p.face({ y: -0.6, smile: 0.4 });
    p.canHold = false;
  },
  write(p, t) {
    p.arm('R', 1.5 + wave(t, 5, 0.12), 0.05, 0.75 + wave(t, 7, 0.12)).wrist('R', wave(t, 9, 0.2));
    p.head(-0.05, -0.1);
  },
  serve(p, t) {
    p.bend(0.16 * ease(t * 3), 0.08);
    p.arms(1.1, 0.05, 0.85);
    p.head(0.14);
    p.face({ smile: 1 });
  },
  search(p, t) {
    p.bend(0.5, 0.2, wave(t, 2.6, 0.5));
    p.arm('L', 1.0 + wave(t, 8, 0.35), 0.2, 0.7).arm('R', 1.0 - wave(t, 8, 0.35), 0.2, 0.7);
    p.head(0.2, wave(t, 5, 0.5));
    p.face({ brows: 0.6, smile: -0.6, mouth: 0.2, x: wave(t, 7) });
    p.canHold = false;
  },
  present(p, t) {
    p.arm('L', 1.5 + wave(t, 1.8, 0.25), 0.55 + wave(t, 1.3, 0.2), 0.25).arm('R', 0.6 + wave(t, 2.4, 0.2), 0.15, 1.35);
    p.bend(0, 0, wave(t, 0.9, 0.35));
    p.head(0, wave(t, 0.8, 0.45));
    p.face({ brows: 0.3 });
  },

  // ---- In the washroom ---------------------------------------------------------------------------------
  knock(p, t) {
    const hit = pulse(t, 9);
    p.arm('R', 1.5 + hit * 0.16, 0.06, 1.25 - hit * 0.3).arm('L', 0.05, 0.1, 0.2);
    p.head(-0.02, -0.15, -0.14);
    p.face({ brows: 0.5, smile: 0.1 });
  },
  /** Waiting for a free cubicle. Urgently. */
  holdIt(p, t) {
    const hop = abs(sin(t * 7));
    p.squat(0.07 + hop * 0.02, -0.07);
    p.sway = sin(t * 7) * 0.02;
    p.bend(0.22, 0.06, sin(t * 7) * 0.16);
    p.arms(0.3, 0.02, 1.0).foldIn('L', 0.62).foldIn('R', 0.62);
    p.head(-0.14, sin(t * 2.3) * 0.3);
    p.face({ brows: 0.95, lids: 0, smile: -0.8, mouth: 0.14 });
    p.canHold = false;
  },
  /** In front of the toilet: open the belt, then push everything down. */
  pantsDown(p, t) {
    const down = ease((t - 0.3) * 2.4) * (1 - ease((t - 0.95) * 3));
    p.squat(0.03 + down * 0.14, 0.03);
    p.push = 0.44;
    p.bend(0.08 + down * 0.72, 0.05 + down * 0.3);
    p.arms(0.12 + down * 0.75, 0.16 - down * 0.06, 1.2 - down * 0.95).foldIn('L', 0.6 * (1 - down)).foldIn('R', 0.6 * (1 - down));
    p.head(0.34 - down * 0.2);
    p.face({ y: -0.7, smile: 0.1 });
    p.canHold = false;
  },
  pantsUp(p, t) {
    const down = 1 - ease((t - 0.15) * 2.2);
    // A little hop, and everything sits where it belongs.
    p.squat(0.03 + down * 0.14, 0.03);
    p.lift += t > 0.6 ? pulse(t - 0.6, 7) * 0.03 : 0;
    p.push = 0.44;
    p.bend(0.06 + down * 0.74, 0.04 + down * 0.3);
    p.arms(0.1 + down * 0.77, 0.16 - down * 0.06, 1.2 - down * 0.95).foldIn('L', 0.6 * (1 - down)).foldIn('R', 0.6 * (1 - down));
    p.head(0.3 - down * 0.15);
    p.face({ y: -0.6, smile: 0.7, lids: 0.25 });
    p.canHold = false;
  },
  /** Elbows on the knees, and now and then it needs all of one's strength. */
  toilet(p, t) {
    const push = pulse(t, 1.5);
    onTheToilet(p, 0.4 + push * 0.08);
    p.arms(0.55 + push * 0.12, 0.13, 0.95 + push * 0.5).foldIn('L', 0.38).foldIn('R', 0.38);
    p.wrist('L', 0.5 * push).wrist('R', 0.5 * push);
    p.head(0.05 + wave(t, 24, 0.02 * push));
    p.face({ lids: 0.12 + push * 0.9, brows: 0.2 - push * 1.1, smile: -0.1 - push * 0.7 });
  },
  toiletPhone(p, t) {
    onTheToilet(p, 0.3);
    p.arm('R', 0.72, 0.06, 1.38).foldIn('R', 0.3).arm('L', 0.72, 0.08, 1.28).foldIn('L', 0.5);
    // The thumb scrolls.
    p.wrist('R', -0.5, 0, 0).wrist('L', -0.2 + pulse(t, 2.6) * 0.25);
    p.head(0.26 + wave(t, 0.7, 0.03), -0.05);
    p.face({ y: -0.6, x: wave(t, 2.6, 0.25), smile: 0.5 + wave(t, 0.5, 0.4), brows: 0.15 });
  },
  toiletThink(p, t) {
    onTheToilet(p, 0.36);
    p.arm('R', 0.86, 0.02, 2.05).foldIn('R', 0.32).arm('L', 0.5, 0.08, 0.95).foldIn('L', 0.75);
    p.head(-0.1 + wave(t, 0.9, 0.03), wave(t, 0.5, 0.2), 0.12);
    p.face({ brows: 0.4, smile: 0, x: wave(t, 0.5, 0.6), y: 0.7 });
  },
  /** The roll hangs on the wall on the left. */
  toiletPaper(p, t) {
    const pull = pulse(t, 6);
    onTheToilet(p, 0.16);
    p.bend(0.16, 0.08, 0.35);
    p.arm('L', 0.62 - pull * 0.15, 0.62 - pull * 0.22, 0.35 + pull * 0.55).arm('R', 0.5, 0.1, 0.9).foldIn('R', 0.4);
    p.head(0.12, 0.6);
    p.face({ smile: 0.3, brows: 0.2 });
  },
  flushToilet(p, t) {
    const down = ease((t - 0.35) * 3);
    p.bend(0.12 + down * 0.3, 0.06 + down * 0.1);
    p.arm('R', 0.3 + down * 0.85, 0.06, 0.25).arm('L', 0.05, 0.12, 0.25);
    p.head(0.28);
    p.face({ y: -0.6, smile: 0.6 });
  },
  /** With the back to the room, looking at nothing in particular. */
  urinal(p, t, who) {
    p.leg('L', 0.02, 0.05, 0.08).leg('R', 0.02, 0.05, 0.08);
    p.sway = wave(t, 1.1, 0.012, who.seed);
    p.bend(-0.05, -0.02);
    p.arms(0.1, 0.07, 0.95).foldIn('L', 0.52).foldIn('R', 0.52);
    p.head(-0.2 + wave(t, 0.5, 0.1), wave(t, 0.7, 0.22, who.seed));
    p.face({ smile: 0, mouth: 0.25, brows: 0.6, y: 0.7, x: wave(t, 0.9, 0.5) });
    p.canHold = false;
  },
  shakeOff(p, t, who) {
    ANIMATIONS.urinal(p, t, who);
    p.squat(0.035 + abs(wave(t, 13, 0.02)), 0.1);
    p.head(0.18);
    p.face({ lids: 0.5, smile: 0.6, mouth: 0 });
  },
  flush(p, t) {
    p.arm('R', 1.35 + pulse(t, 4) * 0.12, 0.04, 0.35).arm('L', 0.05, 0.1, 0.2);
    p.head(0.08);
    p.face({ smile: 0.6 });
  },
  soap(p, t) {
    p.bend(0.2, 0.1);
    p.arm('R', 1.0 - pulse(t, 7) * 0.1, 0.3, 0.5).arm('L', 0.85, -0.02, 0.85).foldIn('L', 0.62);
    p.wrist('R', 0.5).wrist('L', -0.4);
    p.head(0.34, -0.2);
    p.face({ y: -0.6 });
    p.canHold = false;
  },
  /** First the hair, then two fingers for that good-looking person in the mirror. */
  groom(p, t) {
    if (t < 1.7) {
      p.arm('R', 2.3 + wave(t, 5.5, 0.14), 0.3, 1.75 + wave(t, 5.5, 0.28)).foldIn('R', 0.25).arm('L', 0.5, 0.1, 0.85);
      p.head(-0.02, wave(t, 2.4, 0.3), 0.14);
      p.face({ smile: 0.5, brows: 0.4 });
    } else {
      p.arms(1.05, 0.12, 0.75 - pulse(t, 6) * 0.15);
      p.bend(-0.06, -0.04);
      p.head(-0.06, 0.08, -0.14);
      p.face({ smile: 1, brows: 0.7, lids: 0.25 });
    }
    p.canHold = false;
  },
  dryHands(p, t) {
    const rub = wave(t, 10, 0.1);
    p.bend(0.14, 0.06);
    p.arm('L', 0.95 + rub, 0, 0.8).foldIn('L', 0.48).arm('R', 0.95 - rub, 0, 0.8).foldIn('R', 0.48);
    p.wrist('L', -0.3 + rub * 3).wrist('R', -0.3 - rub * 3);
    p.head(0.2, wave(t, 0.9, 0.2));
    p.face({ smile: 0.6, lids: 0.3 });
    p.canHold = false;
  },
  /** All dryers are taken, so the trousers have to do. */
  wipeHands(p, t) {
    const wipe = wave(t, 9, 0.24);
    p.bend(0.1, 0.03);
    p.arm('L', 0.1 + wipe, 0.1, 0.3).arm('R', 0.1 - wipe, 0.1, 0.3);
    p.head(0.2, 0.1);
    p.face({ y: -0.4, smile: 0.4 });
    p.canHold = false;
  },

  // ---- Moods ----------------------------------------------------------------------------------------------
  angry(p, t) {
    p.arms(-0.2, 0.42, 1.3).foldIn('L', 0.9).foldIn('R', 0.9);
    p.bend(0.12, 0.05);
    p.lift += abs(wave(t, 9, 0.012));
    p.head(-0.02 + wave(t, 11, 0.03), wave(t, 3, 0.15));
    p.face({ brows: -1, smile: -1, lids: 0.2 });
  },
  scold(p, t) {
    // One finger wags, the other hand sits on the hip.
    p.arm('R', 1.35 + wave(t, 10, 0.1), 0.15, 0.95 + wave(t, 10, 0.3, 1)).arm('L', -0.2, 0.42, 1.35).foldIn('L', 0.95);
    p.wrist('R', 0, 0, wave(t, 10, 0.4));
    p.bend(0.22 + wave(t, 5, 0.05), 0.1);
    p.lift += abs(wave(t, 5, 0.018));
    p.head(-0.12 + wave(t, 7, 0.07), wave(t, 4, 0.08));
    p.face({ brows: -1, smile: -1, mouth: 0.55 + wave(t, 13, 0.4) });
  },
  scoldSmall(p, t, who) { ANIMATIONS.scold(p, t, who); p.face({ mouth: 0.25 + wave(t, 11, 0.2), brows: -0.7 }); },
  suspicious(p, t) {
    p.bend(0.2, 0.1);
    p.arms(0.35, 0.02, 1.45).foldIn('L', 1.0).foldIn('R', 1.0);
    p.head(-0.12, wave(t, 1.4, 0.12), 0.16);
    p.face({ brows: -0.85, lids: 0.5, smile: -0.5 });
  },
  confused(p, t) {
    p.arm('R', 2.0, 0.55, 2.0 + wave(t, 9, 0.18)).foldIn('R', 0.5).arm('L', 0.1, 0.12, 0.35);
    p.head(0, wave(t, 1.5, 0.3), 0.26);
    p.face({ brows: 0.55, smile: -0.35, x: wave(t, 2.1, 0.8), y: 0.4 });
    p.canHold = false;
  },
  shocked(p, t) {
    const jump = max(0, sin(min(PI, t * 7)));
    p.lift += jump * 0.16;
    p.arms(1.9 - ease(t * 1.2) * 0.4, 0.85, 1.05 + wave(t, 22, 0.08));
    p.bend(-0.18, -0.08);
    p.head(-0.12, wave(t, 20, 0.05));
    p.face({ brows: 1, lids: 0, smile: -0.2, mouth: 1 });
    p.canHold = false;
  },
  scared(p, t, who) { ANIMATIONS.shocked(p, t, who); p.push = -0.1 * ease(t * 4); p.arms(1.4, 0.35, 1.9 + wave(t, 26, 0.12)); },
  panic(p, t) {
    p.arm('L', 2.75 + wave(t, 15, 0.3), 0.35, 0.5).arm('R', 2.75 - wave(t, 15, 0.3), 0.35, 0.5);
    p.lift += abs(wave(t, 12, 0.03));
    p.bend(0, 0, wave(t, 7, 0.5));
    p.head(0, wave(t, 9, 0.5));
    p.face({ brows: 1, lids: 0, mouth: 0.9 });
    p.canHold = false;
  },
  facepalm(p, t) {
    p.arm('R', 1.45, 0.02, 2.35).foldIn('R', 0.55).wrist('R', 0.2);
    p.head(0.38 + wave(t, 1.2, 0.04), wave(t, 2.2, 0.16));
    p.bend(0.12, 0.08);
    p.face({ lids: 1, smile: -0.7, brows: -0.2 });
    p.canHold = false;
  },
  spit(p, t) {
    const burst = t < 0.35 ? 0 : 1 - ease((t - 0.35) * 1.4);
    p.bend(-0.12 + burst * 0.5, burst * 0.2);
    p.arm('R', 1.0, 0.25, 1.25).arm('L', 1.35, 0.3, 1.4 + wave(t, 18, 0.12));
    p.head(-0.18 + burst * 0.4);
    p.face({ brows: t < 0.35 ? 0.9 : -0.6, lids: burst > 0.2 ? 0.75 : 0.05, smile: -1, mouth: t < 0.35 ? 0 : 0.45 + burst * 0.5 });
  },
  jitter(p, t) {
    p.arms(0.9 + wave(t, 31, 0.12), 0.25, 1.5 + wave(t, 37, 0.14));
    p.head(wave(t, 41, 0.05), wave(t, 29, 0.1));
    p.lift += wave(t, 45, 0.006);
    p.face({ brows: 1, lids: 0, smile: 1, mouth: 0.35, x: wave(t, 17, 0.8), y: wave(t, 13, 0.6) });
  },
  shiver(p, t) {
    p.arms(0.75, -0.02, 1.95).foldIn('L', 0.95).foldIn('R', 0.95);
    p.bend(0.18 + wave(t, 33, 0.012), 0.12, wave(t, 31, 0.05));
    p.head(0.12 + wave(t, 35, 0.03), wave(t, 30, 0.05));
    p.face({ brows: 0.7, lids: 0.35, smile: -0.8, mouth: 0.2 + wave(t, 30, 0.12) });
    p.canHold = false;
  },
  sweat(p, t) {
    p.arm('R', 1.6 + wave(t, 6, 0.1), 0.2, 2.2 + wave(t, 6, 0.15)).foldIn('R', 0.4).arm('L', 0.9, 0.35, 1.7 + wave(t, 16, 0.3));
    p.bend(0.05, 0.02);
    p.head(-0.1, wave(t, 1.8, 0.15), 0.08);
    p.face({ lids: 0.45, smile: -0.6, brows: 0.4, mouth: 0.35 });
    p.canHold = false;
  },
  caught(p, t) {
    // Hands up, a guilty smile, and slowly shrinking.
    const small = ease(t * 0.8);
    p.squat(0.05 + small * 0.05, 0.02);
    p.arms(2.45 - small * 0.25, 0.42, 0.65 + wave(t, 17, 0.05));
    p.bend(0.06, 0.05);
    p.head(0.1 * small, wave(t, 3, 0.12), 0.06);
    p.face({ brows: 0.95, lids: 0, smile: 0.9, x: wave(t, 5, 0.9) });
    p.canHold = false;
  },

  // ---- The toy hammer -----------------------------------------------------------------------------------------
  /** A quick blow: up, and down on somebody's head. The low one is for people who sit. */
  swing(p, t) { quickBlow(p, t, 0); },
  swingLow(p, t) { quickBlow(p, t, 1); },
  bigSwing(p, t) { carefulBlow(p, t, 0); },
  bigSwingLow(p, t) { carefulBlow(p, t, 1); },
  /** Seeing stars. First the head disappears between the shoulders, then the knees become soft. */
  bonked(p, t) {
    p.squat(0.05 + 0.13 * Math.exp(-t * 6), 0.07);
    seeStars(p, t, 1);
    p.turn.hips.z = sin(t * 5.2) * 0.05;
  },
  bonkedSit(p, t) {
    p.lift -= 0.07 * Math.exp(-t * 6);
    seeStars(p, t, 0.7);
  },
  /** On the floor, legs stretched out. */
  dizzy(p, t) {
    p.lift = -0.575;
    p.leg('L', 1.52, 0.06, 0.2).leg('R', 1.5, 0.1, 0.17);
    p.turn.footL.x = 0.25;
    p.turn.footR.x = 0.3;
    seeStars(p, t, 0.8);
    p.turn.spine.x -= 0.16;
    p.arms(-0.52, 0.34, 0.12).wrist('L', -0.9).wrist('R', -0.9);
    p.canHold = false;
  },

  // ---- Gestures ----------------------------------------------------------------------------------------------
  laugh(p, t) {
    const beat = abs(sin(t * 9));
    p.bend(0.22 + beat * 0.1, 0.12);
    p.arms(0.8, 0.05, 1.55).foldIn('L', 0.7).foldIn('R', 0.7);
    p.lift += beat * 0.014;
    p.head(-0.32 + beat * 0.12, wave(t, 2, 0.15));
    p.face({ lids: 0.85, brows: 0.6, smile: 1, mouth: 0.6 + beat * 0.4 });
  },
  shrug(p, t) {
    const up = min(1, pulse(t, 1.9) * 1.5);
    p.arms(0.35, 0.35 + up * 0.12, 1.6).foldIn('L', -0.75).foldIn('R', -0.75);
    p.turn.chest.x -= up * 0.05;
    p.head(0, 0, 0.18 * up);
    p.face({ brows: 0.7, smile: -0.4 });
  },
  point(p, t) {
    p.arm('R', 1.52 + wave(t, 7, 0.05), 0.06, 0.05).arm('L', 0.1, 0.15, 0.3);
    p.bend(0.06, 0.02, 0.2);
    p.face({ brows: 0.5, mouth: 0.3 });
  },
  cheer(p, t) {
    const jump = abs(sin(t * 6));
    p.arms(2.75, 0.4, 0.35 + jump * 0.4);
    p.lift += jump * 0.09;
    p.leg('L', 0.1 + jump * 0.25, 0.1 + jump * 0.5, 0.05).leg('R', 0.1 + jump * 0.25, 0.1 + jump * 0.5, 0.05);
    p.head(-0.2);
    p.face({ smile: 1, mouth: 0.75, brows: 0.8 });
    p.canHold = false;
  },
  dance(p, t) {
    const beat = t * 6.4;
    p.lift = -0.03 + abs(sin(beat)) * 0.035;
    p.sway = sin(beat * 0.5) * 0.07;
    p.turn.hips.z = sin(beat * 0.5) * 0.14;
    p.turn.hips.y = sin(beat * 0.5) * 0.3;
    p.bend(0.05, 0, -sin(beat * 0.5) * 0.5);
    const isUp = Math.floor(beat / (PI * 4)) % 2 === 0;
    if (isUp) p.arm('R', 2.7, 0.35 + sin(beat) * 0.15, 0.3).arm('L', 0.5, 0.3, 1.7 + sin(beat) * 0.3);
    else p.arm('L', 1.3 + sin(beat) * 0.35, 0.15, 1.6).arm('R', 1.3 - sin(beat) * 0.35, 0.15, 1.6);
    p.leg('L', 0.16 + max(0, sin(beat * 0.5)) * 0.35, 0.25 + max(0, sin(beat * 0.5)) * 0.6, 0.12);
    p.leg('R', 0.16 + max(0, -sin(beat * 0.5)) * 0.35, 0.25 + max(0, -sin(beat * 0.5)) * 0.6, 0.12);
    p.head(sin(beat) * 0.12, sin(beat * 0.5) * 0.25, sin(beat * 0.5) * 0.15);
    p.face({ smile: 1, brows: 0.6, lids: 0.2, mouth: 0.3 });
    p.canHold = false;
  },
  emote_wave(p, t) {
    p.arm('R', 2.65, 0.45, 0.45).foldIn('R', wave(t, 10, 0.55));
    p.head(-0.06, 0, -0.1);
    p.face({ smile: 1, brows: 0.6, mouth: 0.3 });
    p.canHold = false;
  },
  emote_dance(p, t, who) { ANIMATIONS.dance(p, t, who); },
  emote_laugh(p, t, who) { ANIMATIONS.laugh(p, t, who); },
  emote_cheer(p, t, who) { ANIMATIONS.cheer(p, t, who); },
  emote_facepalm(p, t, who) { ANIMATIONS.facepalm(p, t, who); },
  emote_point(p, t, who) { ANIMATIONS.point(p, t, who); },
  emote_innocent(p, t) {
    // Hands behind the back, looking at the ceiling, whistling.
    p.arms(-0.55, 0.12, 0.75).foldIn('L', 0.7).foldIn('R', 0.7);
    p.sway = wave(t, 2.4, 0.03);
    p.head(-0.28, wave(t, 1.6, 0.4), wave(t, 2.4, 0.08));
    p.face({ smile: 0, mouth: 0.28, brows: 0.9, y: 0.9, x: wave(t, 1.6, 0.6) });
  },
  emote_highFive(p, t) {
    const swing = ease(t * 4);
    p.arm('R', 2.5 * swing - pulse(t, 5) * 0.4, 0.15, 0.25);
    p.lift += pulse(t, 5) * 0.05;
    p.face({ smile: 1, mouth: 0.5, brows: 0.6 });
    p.canHold = false;
  },
};

function quickBlow(p, t, low) { blow(p, low, ease(t * 11), ease((t - 0.12) * 12), ease((t - 0.38) * 5)); }

/** On tiptoe behind somebody's back, both hands on the hammer, and then … */
function carefulBlow(p, t, low) {
  const up = ease(t * 2.1);
  const down = ease((t - 1.02) * 11);
  blow(p, low, up, down, 0);
  const waiting = up * (1 - down);
  p.arm('L', p.turn.armR.x * -1, 0.02, 0.5).foldIn('L', 0.45);
  p.lift += waiting * 0.05;
  for (const side of ['L', 'R']) p.turn[`foot${side}`].x += waiting * 0.5;
  p.sway = waiting * wave(t, 21, 0.008);
  p.head(-0.1, waiting * wave(t, 6, 0.12));
  p.face({ brows: 0.9 - down * 0.4, smile: 1, lids: 0, mouth: 0.25 + down * 0.6 });
}

/**
 * The right arm with a hammer in the hand. The last three go from 0 to 1, one after the other:
 * up over the head, down onto a head, and back to where it was.
 */
function blow(p, low, up, down, back) {
  const isUp = up * (1 - down);
  const isDown = down * (1 - back);
  p.arm('R', 0.5 + isUp * 2.35 + isDown * (1.95 - low * 0.16), 0.1, 1.2 - isUp * 0.35 - isDown * 1.1).wrist('R', isDown * 0.8 - isUp * 0.35);
  p.arm('L', 0.3 + isUp * 0.5 - isDown * 0.5, 0.3, 0.9);
  p.bend(0.04 - isUp * 0.2 + isDown * (0.2 + low * 0.1), isDown * (0.06 + low * 0.07), isUp * -0.3 + isDown * 0.3);
  p.lift += isUp * 0.03 + isDown * (0.02 - low * 0.04);
  p.head(isDown * 0.1 - isUp * 0.05);
  p.face({ brows: isDown - 0.5, smile: 0.9, lids: isDown * 0.5, mouth: 0.3 + isDown * 0.5 });
}

/** The upper body goes round in circles, and the eyes do as well. */
function seeStars(p, t, amount) {
  const round = t * 5.2;
  p.sway = sin(round) * 0.045 * amount;
  p.push = cos(round) * 0.03 * amount;
  p.bend(0.06 + cos(round) * 0.09 * amount, 0.03, sin(round) * 0.14 * amount);
  p.turn.chest.z = sin(round) * -0.08 * amount;
  p.arms(0.16 + cos(round) * 0.1, 0.16 + sin(round) * 0.05, 0.3).wrist('L', 0.3).wrist('R', 0.3);
  p.head(0.1 + cos(round + 0.7) * 0.2, sin(round + 0.7) * 0.18, sin(round + 0.4) * 0.24);
  p.face({ brows: 0.7, smile: -0.2, mouth: 0.6, lids: 0.3, x: sin(t * 9), y: cos(t * 9) });
}

/** Sitting there takes a little more bend than on a chair, with the heels up. */
function onTheToilet(p, lean) {
  p.bend(lean, lean * 0.45);
  p.leg('L', 1.36, 1.5, 0.13).leg('R', 1.36, 1.5, 0.13);
  p.canHold = false;
}

/** Animations during which the trousers are down, and those that are done standing although the seat is taken. */
export const ON_THE_TOILET = new Set(['toilet', 'toiletPhone', 'toiletThink', 'toiletPaper']);
export const STANDS_UP = new Set(['pantsDown', 'pantsUp', 'flushToilet']);

/** Animations with stars around the head. */
export const SEES_STARS = new Set(['bonked', 'bonkedSit', 'dizzy']);
/** Animations that are over before a slow movement has begun. */
export const QUICK = new Set(['swing', 'swingLow', 'bigSwing', 'bigSwingLow', 'bonked', 'bonkedSit']);

/** Things that appear in a hand during an animation. */
export const ANIMATION_PROPS = { swing: 'toyHammer', swingLow: 'toyHammer', bigSwing: 'toyHammer', bigSwingLow: 'toyHammer', phone: 'mobile', phoneWalk: 'mobile', toiletPhone: 'mobile', phoneSit: 'receiver', read: 'document', drink: 'tea', drinkSit: 'tea', write: 'marker', mop: 'mop' };
/** Animations that move the legs by the distance walked: metres per full cycle. */
export const STRIDE_METRES = { walk: 1.3, phoneWalk: 1.15, run: 2.1, sneak: 1.05 };

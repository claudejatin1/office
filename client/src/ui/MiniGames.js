import { el, setText } from './dom.js';
import { iconButton } from './parts.js';

const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const AS_ARROW = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** What a dial shows on its way round, depending on what is wanted. */
const DIAL_STEPS = {
  '180°': ['0°', '30°', '60°', '90°', '120°', '150°', '180°', '210°', '240°', '270°', '300°', '330°'],
  '16°': ['24°', '23°', '22°', '20°', '18°', '17°', '16°', '15°', '28°', '27°', '26°', '25°'],
  '30°': ['24°', '25°', '26°', '27°', '28°', '29°', '30°', '31°', '20°', '21°', '22°', '23°'],
  'CH 7': ['CH 1', 'CH 2', 'CH 3', 'CH 4', 'CH 5', 'CH 6', 'CH 7', 'CH 8', 'CH 9', 'CH 10', 'CH 11', 'CH 12'],
  '1:00': ['10:00', '11:00', '12:00', '1:00', '2:00', '3:00', '4:00', '5:00', '6:00', '7:00', '8:00', '9:00'],
  '9:00': ['10:00', '11:00', '12:00', '1:00', '2:00', '3:00', '4:00', '5:00', '6:00', '7:00', '8:00', '9:00'],
  '9:99': ['1:00', '2:00', '3:00', '4:00', '5:00', '6:00', '7:00', '8:00', '9:00', '9:99', '0:10', '0:30'],
};

/**
 * The short games behind most pranks. The host only starts them and checks the time;
 * they are played here, and the result is sent back.
 */
export class MiniGames {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.node = null;
    this.play = null;
    addEventListener('keydown', (event) => this.#onKey(event), { capture: true });
  }

  get isOpen() { return this.play !== null; }

  start({ game: kind, label, seconds, dial }) {
    this.stop();
    if (kind === 'instant' && seconds < 0.7) return;
    this.body = el('div', { style: { display: 'grid', gap: '0.5rem' } });
    this.node = el('section.game', { 'aria-label': label }, [
      el('header', {}, [el('span', {}, [label]), iconButton('close', 'Stop', () => this.cancel())]), this.body,
    ]);
    this.root.append(this.node);
    this.startedAt = performance.now();
    this.seconds = seconds;
    this.play = GAMES[kind](this.body, { seconds, dial, tick: () => this.game.audio.play('uiType'), good: () => this.game.audio.play('good'), bad: () => this.game.audio.play('bad'), done: (success) => this.#finish(success) });
  }

  #finish(success) {
    if (!this.play) return;
    // The host does not accept results that come faster than hands can move.
    const wait = Math.max(0, this.seconds * 0.5 * 1000 - (performance.now() - this.startedAt));
    this.play = null;
    this.node.style.pointerEvents = 'none';
    setTimeout(() => this.game.send({ type: 'finish', success }), wait);
  }

  cancel() {
    this.game.send({ type: 'cancel' });
    this.stop();
  }

  stop() {
    this.node?.remove();
    this.node = null;
    this.play = null;
  }

  update(dt) { this.play?.update?.(dt); }

  #onKey(event) {
    if (!this.play) return;
    if (event.code === 'Escape') { event.stopPropagation(); this.cancel(); return; }
    const used = this.play.key?.(AS_ARROW[event.code] ?? event.code, event.repeat);
    if (used) { event.preventDefault(); event.stopPropagation(); }
  }
}

const isPress = (code) => code === 'Space' || code === 'KeyE' || code === 'Enter';

const GAMES = {
  /** Just wait. The host finishes it. */
  hold(body, { seconds }) {
    const bar = el('div.bar', {}, [el('i')]);
    body.append(bar);
    let time = 0;
    return { update(dt) { time += dt; bar.style.setProperty('--level', Math.min(1, time / seconds).toFixed(3)); } };
  },
  instant(body, options) { return GAMES.hold(body, options); },

  /** Tap as fast as possible. */
  mash(body, { seconds, tick, good, done }) {
    const bar = el('div.bar', {}, [el('i')]);
    let level = 0;
    const press = () => { level += 1 / (seconds * 5.2); tick(); };
    const big = el('button.button.main.big', { type: 'button', onpointerdown: (event) => { event.preventDefault(); press(); } }, ['Tap fast!']);
    body.append(bar, big);
    return {
      key(code, isRepeat) { if (isPress(code) && !isRepeat) press(); return isPress(code); },
      update(dt) {
        level = Math.max(0, level - dt * 0.16);
        bar.style.setProperty('--level', Math.min(1, level).toFixed(3));
        if (level >= 1) { good(); done(true); }
      },
    };
  },

  /** Stop the needle inside the green part. */
  timing(body, { seconds, good, bad, done }) {
    const needed = seconds > 1.4 ? 2 : 1;
    const needle = el('div.needle');
    const zone = el('div.zone');
    const bar = el('div.bar', {}, [zone, needle]);
    const text = el('p');
    let [hits, time, start, width] = [0, 0, 0.5, 0.24];
    const place = () => { start = 0.12 + Math.random() * (0.76 - width); zone.style.left = `${start * 100}%`; zone.style.width = `${width * 100}%`; setText(text, needed > 1 ? `Stop on green (${hits + 1} of ${needed})` : 'Stop on green'); };
    const at = () => 0.5 - Math.cos(time * 2.6) * 0.5;
    const press = () => {
      const position = at();
      if (position < start - 0.012 || position > start + width + 0.012) { bad(); done(false); return; }
      hits++;
      good();
      if (hits >= needed) { done(true); return; }
      width *= 0.82;
      place();
    };
    place();
    body.append(text, bar, el('button.button.main.big', { type: 'button', onpointerdown: (event) => { event.preventDefault(); press(); } }, ['Now!']));
    return {
      key(code, isRepeat) { if (isPress(code) && !isRepeat) press(); return isPress(code); },
      update(dt) { time += dt; needle.style.left = `${at() * 100}%`; },
    };
  },

  /** Press the arrows in the order shown. */
  sequence(body, { tick, good, bad, done }) {
    const codes = Array.from({ length: 5 }, () => pick(Object.keys(ARROWS)));
    let [index, mistakes] = [0, 0];
    const signs = codes.map((code) => el('span', {}, [ARROWS[code]]));
    const draw = () => signs.forEach((sign, i) => { sign.classList.toggle('is-done', i < index); sign.classList.toggle('is-next', i === index); });
    const press = (code) => {
      if (code === codes[index]) {
        index++;
        tick();
        draw();
        if (index === codes.length) { good(); done(true); }
        return;
      }
      bad();
      index = 0;
      draw();
      if (++mistakes > 2) done(false);
    };
    draw();
    body.append(el('p', {}, ['Copy the pattern']), el('div.arrows', {}, signs), el('div.keys', {}, ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'].map((code) => el('button', { type: 'button', 'aria-label': code.slice(5), onpointerdown: (event) => { event.preventDefault(); press(code); } }, [ARROWS[code]]))));
    return { key(code, isRepeat) { if (!(code in ARROWS)) return isPress(code); if (!isRepeat) press(code); return true; } };
  },

  /** Watch four keys light up, then repeat them. */
  memory(body, { tick, good, bad, done }) {
    const signs = ['◆', '●', '▲', '★'];
    const order = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
    const text = el('p', {}, ['Watch…']);
    let [time, index, mistakes, isWatching] = [0, 0, 0, true];
    const press = (number) => {
      if (isWatching) return;
      if (number === order[index]) {
        tick();
        index++;
        if (index === order.length) { good(); done(true); }
        return;
      }
      bad();
      if (++mistakes > 1) { done(false); return; }
      [time, index, isWatching] = [0, 0, true];
      setText(text, 'Not quite. Watch again…');
    };
    const buttons = signs.map((sign, i) => el('button', { type: 'button', 'aria-label': `Key ${i + 1}`, onpointerdown: (event) => { event.preventDefault(); press(i); } }, [sign]));
    body.append(text, el('div.keys', {}, buttons));
    return {
      key(code) { const number = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code); if (number >= 0) press(number); return number >= 0; },
      update(dt) {
        if (!isWatching) return;
        time += dt;
        const step = Math.floor((time - 0.35) / 0.48);
        const isLit = (time - 0.35) % 0.48 < 0.34;
        buttons.forEach((node, i) => node.classList.toggle('is-lit', isLit && step >= 0 && order[step] === i));
        if (step >= order.length) { isWatching = false; for (const node of buttons) node.classList.remove('is-lit'); setText(text, 'Now you'); }
      },
    };
  },

  /** Turn a knob until it shows the right value. */
  dial(body, { dial: wanted, tick, good, done }) {
    const steps = DIAL_STEPS[wanted] ?? DIAL_STEPS['180°'];
    const label = el('b');
    const knob = el('div.dial', { role: 'slider', tabindex: 0, 'aria-label': 'Knob' }, [el('i'), label]);
    let [angle, held, last, shown] = [0.02, 0, null, -1];
    const index = () => ((Math.round(angle / (Math.PI / 6)) % 12) + 12) % 12;
    const draw = () => { knob.style.setProperty('--turn', `${(angle + Math.PI).toFixed(3)}rad`); if (index() !== shown) { shown = index(); setText(label, steps[shown]); tick(); } };
    const angleOf = (event) => { const area = knob.getBoundingClientRect(); return Math.atan2(event.clientY - area.top - area.height / 2, event.clientX - area.left - area.width / 2); };
    knob.addEventListener('pointerdown', (event) => { event.preventDefault(); knob.setPointerCapture(event.pointerId); last = angleOf(event); });
    knob.addEventListener('pointermove', (event) => {
      if (last === null) return;
      const now = angleOf(event);
      angle += Math.atan2(Math.sin(now - last), Math.cos(now - last));
      last = now;
      draw();
    });
    for (const type of ['pointerup', 'pointercancel']) knob.addEventListener(type, () => { last = null; });
    draw();
    body.append(el('p', {}, [`Turn it to ${wanted}`]), knob);
    return {
      key(code) { const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[code]; if (step) { angle += step * (Math.PI / 6); draw(); } return Boolean(step) || isPress(code); },
      update(dt) {
        held = steps[index()] === wanted ? held + dt : 0;
        if (held > 0.55) { good(); done(true); }
      },
    };
  },
};

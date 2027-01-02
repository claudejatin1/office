import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

const STICK_RADIUS = 52;
/** Pushing the stick this far makes the player run. */
const RUN_ZONE = 1.28;

/**
 * Thumb controls: the left half of the screen is a joystick, the right half turns the camera.
 * Buttons sit on top of both.
 */
export class TouchControls {
  constructor(root, { onLook, onAction, onZoom }) {
    this.root = root;
    this.onLook = onLook;
    this.onAction = onAction;
    this.onZoom = onZoom;
    this.stick = { x: 0, y: 0 };
    this.isRunning = false;
    this.isCrouching = false;
    this.stickTouch = null;
    this.lookTouches = new Map();

    this.knob = el('div.stick-knob');
    this.base = el('div.stick', {}, [el('div.stick-ring'), this.knob]);
    this.leftPad = el('div.touch-pad.touch-pad-left', { 'aria-hidden': 'true' }, [this.base]);
    this.rightPad = el('div.touch-pad.touch-pad-right', { 'aria-hidden': 'true' });
    this.crouchButton = el('button.touch-button.touch-crouch', { type: 'button', 'aria-label': 'Crouch', 'aria-pressed': 'false' }, [icon('crouch')]);
    this.runButton = el('button.touch-button.touch-run', { type: 'button', 'aria-label': 'Run', 'aria-pressed': 'false' }, [icon('run')]);
    this.hitButton = el('button.touch-button.touch-hit', { type: 'button', 'aria-label': 'Hit with the toy hammer' }, [icon('hammer', 30)]);
    root.append(this.leftPad, this.rightPad, el('div.touch-buttons', {}, [this.crouchButton, this.hitButton, this.runButton]));

    this.#listenToStick();
    this.#listenToCamera();
    this.#listenToButtons();
  }

  setVisible(value) { this.root.hidden = !value; }

  release() {
    this.stickTouch = null;
    this.lookTouches.clear();
    this.stick = { x: 0, y: 0 };
    this.isRunning = false;
    this.runButton.setAttribute('aria-pressed', 'false');
    this.base.classList.remove('is-active');
    this.knob.style.transform = '';
  }

  /** The hammer lights up when somebody is close enough. */
  setHitReady(value) { this.hitButton.classList.toggle('is-ready', value); }

  setCrouching(value) {
    this.isCrouching = value;
    this.crouchButton.setAttribute('aria-pressed', String(value));
  }

  #listenToStick() {
    let origin = null;
    this.leftPad.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' || this.stickTouch !== null) return;
      event.preventDefault();
      this.leftPad.setPointerCapture(event.pointerId);
      this.stickTouch = event.pointerId;
      const area = this.leftPad.getBoundingClientRect();
      origin = { x: event.clientX, y: event.clientY };
      this.base.style.left = `${event.clientX - area.left}px`;
      this.base.style.top = `${event.clientY - area.top}px`;
      this.base.classList.add('is-active');
    });
    this.leftPad.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.stickTouch) return;
      const [dx, dy] = [event.clientX - origin.x, event.clientY - origin.y];
      const length = Math.hypot(dx, dy);
      const shown = Math.min(length, STICK_RADIUS);
      const [ux, uy] = length > 0 ? [dx / length, dy / length] : [0, 0];
      const strength = Math.max(0, (shown / STICK_RADIUS - 0.12) / 0.88);
      this.stick = { x: ux * strength, y: -uy * strength };
      this.knob.style.transform = `translate(${ux * shown}px, ${uy * shown}px)`;
      const pushedFar = length > STICK_RADIUS * RUN_ZONE;
      this.base.classList.toggle('is-running', pushedFar);
      this.stickRuns = pushedFar;
      this.isRunning = pushedFar || this.runHeld;
    });
    const end = (event) => {
      if (event.pointerId !== this.stickTouch) return;
      this.stickRuns = false;
      this.release();
      this.isRunning = Boolean(this.runHeld);
    };
    this.leftPad.addEventListener('pointerup', end);
    this.leftPad.addEventListener('pointercancel', end);
  }

  #listenToCamera() {
    let pinch = null;
    this.rightPad.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      event.preventDefault();
      this.rightPad.setPointerCapture(event.pointerId);
      this.lookTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      pinch = null;
    });
    this.rightPad.addEventListener('pointermove', (event) => {
      const last = this.lookTouches.get(event.pointerId);
      if (!last) return;
      const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
      last.x = event.clientX;
      last.y = event.clientY;
      if (this.lookTouches.size === 2) {
        const [a, b] = [...this.lookTouches.values()];
        const gap = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.onZoom((pinch - gap) / 220);
        pinch = gap;
        return;
      }
      this.onLook(dx, dy);
    });
    const end = (event) => { this.lookTouches.delete(event.pointerId); pinch = null; };
    this.rightPad.addEventListener('pointerup', end);
    this.rightPad.addEventListener('pointercancel', end);
  }

  #listenToButtons() {
    this.crouchButton.addEventListener('click', () => this.setCrouching(!this.isCrouching));
    this.hitButton.addEventListener('pointerdown', (event) => { event.preventDefault(); this.onAction('hit'); });
    this.hitButton.addEventListener('contextmenu', (event) => event.preventDefault());
    const hold = (value) => () => {
      this.runHeld = value;
      this.isRunning = value || Boolean(this.stickRuns);
      this.runButton.setAttribute('aria-pressed', String(value));
      if (value) this.setCrouching(false);
    };
    this.runButton.addEventListener('pointerdown', hold(true));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.runButton.addEventListener(type, hold(false));
    this.runButton.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}

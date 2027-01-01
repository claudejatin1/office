import { TouchControls } from './TouchControls.js';

const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
/** One-time key presses → action names. */
const ACTION_KEYS = {
  KeyE: 'interact', Enter: 'interact', KeyQ: 'nextAction', KeyG: 'drop', KeyV: 'view', KeyT: 'chat', KeyM: 'map', KeyF: 'emotes', KeyR: 'quickChat',
  Escape: 'pause', KeyP: 'pause', Tab: 'scores',
  Digit1: 'choice1', Digit2: 'choice2', Digit3: 'choice3', Digit4: 'choice4', Digit5: 'choice5', Digit6: 'choice6', Digit7: 'choice7', Digit8: 'choice8', Digit9: 'choice9',
};
const MOUSE_SPEED = 0.0023;
const DRAG_SPEED = 0.0052;

/**
 * Turns keyboard, mouse and touch into the same few signals.
 *
 *   move      { x, y } right and forwards, -1 … 1
 *   run, crouch
 *   onAction  called with a name from ACTION_KEYS
 *   onLook    called with (dx, dy) in radians
 *   onZoom    called with a factor
 */
export class InputManager {
  constructor({ surface, touchRoot }) {
    this.keys = new Set();
    this.isEnabled = false;
    this.crouchToggle = false;
    this.onAction = () => {};
    this.onLook = () => {};
    this.onZoom = () => {};
    this.hasTouch = false;
    this.touch = new TouchControls(touchRoot, {
      onLook: (dx, dy) => this.isEnabled && this.onLook(dx * DRAG_SPEED, dy * DRAG_SPEED),
      onAction: (name) => this.isEnabled && this.onAction(name),
      onZoom: (amount) => this.isEnabled && this.onZoom(amount),
    });
    this.#listenToKeyboard();
    this.#listenToMouse();
    this.useSurface(surface);
    this.#useTouch(matchMedia('(pointer: coarse)').matches);
    addEventListener('touchstart', () => this.#useTouch(true), { passive: true, once: true });
  }

  #useTouch(value) {
    this.hasTouch = value;
    document.documentElement.classList.toggle('has-touch', value);
  }

  setEnabled(value) {
    this.isEnabled = value;
    this.touch.setVisible(value);
    if (!value) {
      this.keys.clear();
      this.touch.release();
      this.releasePointer();
    }
  }

  // ---- What the player wants right now --------------------------------------------------------

  read() {
    if (!this.isEnabled) return { x: 0, y: 0, run: false, crouch: false };
    let [x, y] = [this.touch.stick.x, this.touch.stick.y];
    for (const key of this.keys) {
      const direction = MOVE_KEYS[key];
      if (direction) { x += direction[0]; y += direction[1]; }
    }
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    const crouch = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.touch.isCrouching;
    const run = !crouch && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.isRunning);
    return { x, y, run, crouch };
  }

  get isMovingByTouch() { return Math.hypot(this.touch.stick.x, this.touch.stick.y) > 0.1; }

  // ---- Keyboard ---------------------------------------------------------------------------------

  #listenToKeyboard() {
    addEventListener('keydown', (event) => {
      if (isTyping(event.target)) return;
      if (!this.isEnabled) {
        if (event.code === 'Escape' && !event.repeat) this.onAction('pause');
        if (event.code === 'KeyM' && !event.repeat) this.onAction('map');
        return;
      }
      if (event.code in MOVE_KEYS || event.code in ACTION_KEYS || event.code === 'Space') event.preventDefault();
      if (event.ctrlKey && event.code !== 'ControlLeft') return;
      this.keys.add(event.code);
      const action = ACTION_KEYS[event.code];
      if (action && !event.repeat) this.onAction(action);
      if (event.code === 'Space' && !event.repeat) this.onAction('tap');
    });
    addEventListener('keyup', (event) => this.keys.delete(event.code));
    addEventListener('blur', () => { this.keys.clear(); this.touch.release(); });
  }

  // ---- Mouse --------------------------------------------------------------------------------------

  get isPointerLocked() { return document.pointerLockElement === this.surface; }

  releasePointer() {
    if (!this.isPointerLocked) return;
    this.isReleasing = true;
    document.exitPointerLock();
  }

  #listenToMouse() {
    this.isDragging = false;
    this.canLock = 'requestPointerLock' in Element.prototype;
    addEventListener('mouseup', () => { this.isDragging = false; });
    // Escape gives the mouse back without telling the page, so this is how a pause is noticed.
    document.addEventListener('pointerlockchange', () => {
      if (this.isPointerLocked) return;
      if (!this.isReleasing && this.isEnabled) this.onAction('pause');
      this.isReleasing = false;
    });
    addEventListener('mousemove', (event) => {
      if (!this.isEnabled || this.hasTouch) return;
      if (this.isPointerLocked) this.onLook(event.movementX * MOUSE_SPEED, event.movementY * MOUSE_SPEED);
      else if (this.isDragging) this.onLook(event.movementX * DRAG_SPEED, event.movementY * DRAG_SPEED);
    });
  }

  /** The element that catches clicks and the mouse wheel. It is replaced when the graphics setting changes. */
  useSurface(surface) {
    this.surface = surface;
    surface.addEventListener('mousedown', (event) => {
      if (!this.isEnabled || this.hasTouch) return;
      this.isDragging = true;
      if (!this.canLock || this.isPointerLocked || event.button !== 0) return;
      // Some embedded pages do not allow this. Dragging works everywhere.
      Promise.resolve(surface.requestPointerLock()).catch(() => { this.canLock = false; });
    });
    surface.addEventListener('wheel', (event) => {
      event.preventDefault();
      if (this.isEnabled) this.onZoom(Math.sign(event.deltaY) * 0.12);
    }, { passive: false });
    surface.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}

export function isTyping(target) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

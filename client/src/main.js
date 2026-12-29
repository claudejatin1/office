import { Game } from './Game.js';

const box = document.getElementById('loading');

/** Tells the player in plain words when the game cannot start here. */
function showProblem(text) {
  box.hidden = false;
  box.querySelector('p').textContent = text;
  box.querySelector('progress').hidden = true;
}

const canDraw = () => {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(context);
};

if (!canDraw()) {
  showProblem('This browser cannot show 3D graphics (WebGL 2). Please try a newer browser or phone.');
} else {
  const game = new Game();
  // Handy in the browser's console, and used by the automatic browser tests.
  window.officeMayhem = game;
  game.start().catch((error) => {
    console.error(error);
    showProblem('Something went wrong while opening the office. Reload the page to try again.');
  });
}

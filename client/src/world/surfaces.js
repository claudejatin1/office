import * as THREE from 'three';
import { Pen, createCanvas, createDice } from './canvas.js';

/**
 * Repeating textures for floors, walls and ceilings.
 * `metres` is the real size one copy of the picture covers.
 */
export const SURFACES = {
  marble: { metres: 2.4, roughness: 0.16, draw: drawMarble },
  beigeTile: { metres: 1.5, roughness: 0.3, draw: drawBeigeTile },
  carpet: { metres: 2.5, roughness: 1, draw: drawCarpet },
  cafePattern: { metres: 1.6, roughness: 0.45, draw: drawCafePattern },
  terrazzo: { metres: 1.5, roughness: 0.35, draw: drawTerrazzo },
  ladiesTile: { metres: 1.2, roughness: 0.3, draw: (pen, size) => drawSmallTile(pen, size, '#f3e3e4', '#e9cdd2', '#d9b9bf') },
  gentsTile: { metres: 1.2, roughness: 0.3, draw: (pen, size) => drawSmallTile(pen, size, '#e2ebf1', '#cbdbe6', '#b4c8d6') },
  wallTile: { metres: 1.2, roughness: 0.2, draw: drawWallTile },
  pantryTile: { metres: 1.0, roughness: 0.25, draw: drawPantryTile },
  brick: { metres: 1.4, roughness: 0.95, draw: drawBrick },
  wood: { metres: 1.6, roughness: 0.5, draw: drawWood },
  woodSlats: { metres: 1.2, roughness: 0.6, draw: drawWoodSlats },
  grass: { metres: 1.4, roughness: 1, draw: drawGrass },
  greenDots: { metres: 1.5, roughness: 0.35, draw: (pen, size) => drawDotFilm(pen, size, '#dfe8d8', ['#8dbb3f', '#a9cf5c', '#6fa32e', '#c6dc8e']) },
  orangeDots: { metres: 1.5, roughness: 0.35, draw: (pen, size) => drawDotFilm(pen, size, '#f3e6d6', ['#f08a24', '#f6a94f', '#e56f12', '#f9c98c']) },
  yellowDots: { metres: 1.5, roughness: 0.35, draw: (pen, size) => drawDotFilm(pen, size, '#f4ecd0', ['#f2c21b', '#f7d65c', '#e0a90a', '#f9e59c']) },
  film: { metres: 1.5, roughness: 0.4, draw: drawFrostedFilm },
  orangeDotsClear: { metres: 1.5, roughness: 0.1, draw: (pen, size) => drawDotFilm(pen, size, null, ['#f08a24', '#f6a94f', '#e56f12', '#f9c98c']) },
  greenDotsClear: { metres: 1.5, roughness: 0.1, draw: (pen, size) => drawDotFilm(pen, size, null, ['#8dbb3f', '#a9cf5c', '#6fa32e', '#c6dc8e']) },
  yellowDotsClear: { metres: 1.5, roughness: 0.1, draw: (pen, size) => drawDotFilm(pen, size, null, ['#f2c21b', '#f7d65c', '#e0a90a', '#f9e59c']) },
  frost: { metres: 1.5, roughness: 0.2, draw: (pen, size) => { pen.context.clearRect(0, 0, size, size); pen.gradient('rgba(225,240,243,0.75)', 'rgba(235,246,248,0.45)', 0, 0, size, size); } },
  ceilingGrid: { metres: 1.5, roughness: 0.95, draw: drawCeilingGrid },
  darkCeiling: { metres: 1.5, roughness: 0.9, draw: drawDarkCeiling },
};

export function createSurfaceTexture(name, size, anisotropy) {
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  // Drawings use a 512-pixel grid whatever the real size is.
  context.scale(size / 512, size / 512);
  SURFACES[name].draw(new Pen(context), 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

// ---- Floors --------------------------------------------------------------------------------

function drawMarble(pen, size) {
  const dice = createDice(5);
  pen.fill('#f4ead8', 0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [dice.range(0, size), dice.range(0, size), dice.range(40, 120)];
    for (const [ox, oy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const glow = pen.context.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      glow.addColorStop(0, dice.next() > 0.5 ? 'rgba(255,250,240,0.55)' : 'rgba(221,204,178,0.35)');
      glow.addColorStop(1, 'rgba(240,230,212,0)');
      pen.context.fillStyle = glow;
      pen.context.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  pen.context.globalAlpha = 0.28;
  for (let i = 0; i < 9; i++) {
    let [x, y] = [dice.range(0, size), 0];
    const points = [[x, y]];
    while (y < size) { x += dice.range(-34, 34); y += dice.range(20, 46); points.push([x, y]); }
    pen.line(dice.pick(['#c4ad8a', '#d6c3a3', '#b89f7c']), points, dice.range(0.8, 2.4));
  }
  pen.context.globalAlpha = 0.5;
  for (const at of [0, 256]) pen.fill('#d9c8a9', at, 0, 1.6, size).fill('#d9c8a9', 0, at, size, 1.6);
  pen.context.globalAlpha = 1;
}

function drawBeigeTile(pen, size) {
  const dice = createDice(9);
  const half = size / 2;
  for (const x of [0, half]) {
    for (const y of [0, half]) {
      const tone = dice.int(-4, 4);
      pen.fill(`rgb(${222 + tone}, ${203 + tone}, ${174 + tone})`, x, y, half, half);
      pen.noise(dice, x, y, half, half, 500, ['rgba(255,245,225,0.5)', 'rgba(170,140,105,0.28)', 'rgba(120,95,70,0.16)'], 2.4);
      pen.outline('#b39a78', x + 1, y + 1, half - 2, half - 2, { line: 2 });
      pen.fill('rgba(255,255,255,0.35)', x + 3, y + 3, half - 6, 2);
    }
  }
}

function drawCarpet(pen, size) {
  const dice = createDice(21);
  pen.fill('#6f747b', 0, 0, size, size);
  pen.noise(dice, 0, 0, size, size, 9000, ['#7b8088', '#666b72', '#858a92', '#5d6269'], 3);
  // Carpet tiles with thin yellow lines, as in the photos.
  for (const at of [0, 128, 256, 384]) {
    pen.fill('rgba(40,44,50,0.16)', at, 0, 2, size).fill('rgba(40,44,50,0.16)', 0, at, size, 2);
  }
  for (const [x, width] of [[58, 7], [300, 11], [326, 4], [452, 5]]) {
    for (let y = 0; y < size; y += 4) {
      pen.fill(dice.pick(['#e8b524', '#f0c33c', '#d8a316']), x + dice.range(-0.8, 0.8), y, width, 4);
    }
  }
  pen.fill('#a9adb3', 190, 0, 3, size);
}

function drawCafePattern(pen, size) {
  // Encaustic-style tiles: four mirrored quarters make a star.
  const cell = size / 4;
  pen.fill('#f3f1ec', 0, 0, size, size);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      const { context } = pen;
      context.save();
      context.translate((column + 0.5) * cell, (row + 0.5) * cell);
      const dark = '#24262b';
      if ((column + row) % 2 === 0) {
        for (let turn = 0; turn < 4; turn++) {
          context.rotate(Math.PI / 2);
          pen.shape(dark, [[0, 0], [cell * 0.5, cell * 0.16], [cell * 0.5, -cell * 0.16]]);
          pen.shape('#8f949b', [[cell * 0.16, cell * 0.16], [cell * 0.44, cell * 0.44], [cell * 0.2, cell * 0.4]]);
        }
        pen.circle('#f3f1ec', 0, 0, cell * 0.12).circle(dark, 0, 0, cell * 0.06);
      } else {
        for (let turn = 0; turn < 4; turn++) {
          context.rotate(Math.PI / 2);
          pen.ellipse(dark, cell * 0.27, 0, cell * 0.2, cell * 0.09);
          pen.circle('#8f949b', cell * 0.36, cell * 0.36, cell * 0.08);
        }
        pen.outline(dark, -cell * 0.47, -cell * 0.47, cell * 0.94, cell * 0.94, { line: 3 });
      }
      context.restore();
    }
  }
  for (let i = 0; i < 4; i++) pen.fill('#c9c6bf', i * cell, 0, 2, size).fill('#c9c6bf', 0, i * cell, size, 2);
}

function drawTerrazzo(pen, size) {
  const dice = createDice(33);
  pen.fill('#eceae4', 0, 0, size, size);
  for (let i = 0; i < 520; i++) {
    const [x, y, r] = [dice.range(8, size - 8), dice.range(8, size - 8), dice.range(2, 8)];
    const corners = dice.int(4, 6);
    const start = dice.range(0, 6);
    pen.shape(dice.pick(['#f5b81c', '#7fa8a3', '#b8b3a8', '#8e99a6', '#d98e5f', '#d6d1c5']),
      Array.from({ length: corners }, (_, k) => {
        const angle = start + (k / corners) * Math.PI * 2;
        const length = r * dice.range(0.6, 1.1);
        return [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
      }));
  }
  for (const at of [0, 256]) pen.fill('#cbc7bd', at, 0, 3, size).fill('#cbc7bd', 0, at, size, 3);
}

function drawSmallTile(pen, size, light, dark, joint) {
  const dice = createDice(light.length + dark.charCodeAt(2));
  const cell = size / 8;
  pen.fill(joint, 0, 0, size, size);
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const isDark = (x % 4 === 0) !== (y % 4 === 0) || (x % 4 === 0 && y % 4 === 0);
      pen.rounded(isDark ? dark : light, x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3, 4);
      if (dice.next() > 0.6) pen.rounded('rgba(255,255,255,0.35)', x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3, 4);
    }
  }
}

// ---- Walls ------------------------------------------------------------------------------------

function drawWallTile(pen, size) {
  const height = size / 8;
  const width = size / 4;
  pen.fill('#cfd6da', 0, 0, size, size);
  for (let row = 0; row < 8; row++) {
    const shift = row % 2 ? width / 2 : 0;
    for (let column = -1; column < 5; column++) {
      const [x, y] = [column * width + shift + 2, row * height + 2];
      pen.rounded('#fafcfc', x, y, width - 4, height - 4, 4);
      pen.fill('rgba(255,255,255,0.9)', x + 6, y + 5, width - 16, 3);
      pen.fill('rgba(140,155,165,0.12)', x + 3, y + height - 12, width - 10, 6);
    }
  }
}

function drawPantryTile(pen, size) {
  const cell = size / 4;
  const colours = ['#fbf8f0', '#f9d66b', '#fbf8f0', '#bfe0da', '#fbf8f0', '#fbf8f0', '#f2b9a0'];
  pen.fill('#d8d3c6', 0, 0, size, size);
  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      pen.rounded(colours[(x * 3 + y * 5) % colours.length], x * cell + 3, y * cell + 3, cell - 6, cell - 6, 6);
      pen.fill('rgba(255,255,255,0.5)', x * cell + 10, y * cell + 8, cell - 22, 4);
    }
  }
}

function drawBrick(pen, size) {
  const dice = createDice(44);
  const height = size / 12;
  const width = size / 4;
  pen.fill('#c9b9a8', 0, 0, size, size);
  for (let row = 0; row < 12; row++) {
    for (let column = 0; column < 4; column++) {
      const x = (column * width + (row % 2 ? width / 2 : 0)) % size;
      const colour = dice.pick(['#a5512f', '#b05c37', '#97482a', '#bb6a43', '#8f4327']);
      for (const shift of [0, -size]) {
        pen.rounded(colour, x + shift + 3, row * height + 3, width - 6, height - 6, 3);
        pen.fill('rgba(255,220,190,0.16)', x + shift + 5, row * height + 4, width - 12, 4);
      }
    }
  }
  pen.noise(dice, 0, 0, size, size, 2600, ['rgba(60,20,8,0.22)', 'rgba(255,225,200,0.16)'], 3);
}

function drawWood(pen, size) {
  const dice = createDice(12);
  const plank = size / 4;
  for (let i = 0; i < 4; i++) {
    pen.fill(['#b57a43', '#bd834b', '#ad713b', '#b87e47'][i], i * plank, 0, plank, size);
    pen.context.globalAlpha = 0.35;
    for (let line = 0; line < 13; line++) {
      const x = i * plank + dice.range(4, plank - 4);
      const sway = dice.range(2, 7);
      const phase = dice.range(0, 6);
      const points = Array.from({ length: 17 }, (_, k) => [x + Math.sin((k / 16) * Math.PI * 2 + phase) * sway, (k / 16) * size]);
      pen.line(dice.pick(['#8f5a2b', '#9c6533', '#d29a62']), points, dice.range(1, 3));
    }
    pen.context.globalAlpha = 1;
    pen.fill('rgba(70,38,14,0.55)', i * plank, 0, 2, size);
  }
}

function drawWoodSlats(pen, size) {
  const dice = createDice(14);
  const slat = size / 12;
  pen.fill('#2a1c12', 0, 0, size, size);
  for (let i = 0; i < 12; i++) {
    pen.gradient(dice.pick(['#c98f56', '#bf8449', '#d19a63']), dice.pick(['#b87d44', '#c68c53']), i * slat + 6, 0, slat - 13, size);
    pen.fill('rgba(255,226,184,0.35)', i * slat + 6, 0, 3, size);
    pen.fill('rgba(60,32,12,0.35)', i * slat + slat - 11, 0, 4, size);
  }
}

function drawGrass(pen, size) {
  const dice = createDice(61);
  pen.fill('#2e5f22', 0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const [x, y] = [dice.range(-10, size), dice.range(-10, size)];
    const angle = dice.range(0, Math.PI * 2);
    const length = dice.range(10, 24);
    pen.line(dice.pick(['#4f8f34', '#5fa53e', '#3f7a2a', '#77bb4f', '#366b25']), [[x, y], [x + Math.cos(angle) * length, y + Math.sin(angle) * length]], dice.range(2, 4.5));
  }
}

function drawDotFilm(pen, size, ground, colours) {
  const dice = createDice(colours[0].charCodeAt(3) * 7);
  if (ground) {
    pen.gradient(ground, '#f6f7f3', 0, 0, size, size * 0.5);
    pen.gradient('#f6f7f3', ground, 0, size * 0.5, size, size * 0.5);
  } else {
    pen.context.clearRect(0, 0, size, size);
    pen.fill('rgba(214,234,240,0.22)', 0, 0, size, size);
  }
  const step = size / 10;
  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 10; column++) {
      const wave = 0.5 + 0.5 * Math.sin((row / 10) * Math.PI * 2 + (column / 10) * Math.PI * 4);
      const radius = 4 + wave * step * 0.36;
      pen.circle(dice.pick(colours), (column + 0.5) * step, (row + 0.5) * step, radius);
    }
  }
}

function drawFrostedFilm(pen, size) {
  pen.gradient('#e6edf0', '#f5f8f9', 0, 0, size, size);
  for (let y = 0; y < size; y += 32) pen.fill('rgba(255,255,255,0.75)', 0, y, size, 14);
  pen.fill('rgba(170,190,200,0.3)', 0, 0, 2, size);
}

// ---- Ceilings -----------------------------------------------------------------------------------

function drawCeilingGrid(pen, size) {
  const dice = createDice(71);
  pen.fill('#f4f4f1', 0, 0, size, size);
  pen.noise(dice, 0, 0, size, size, 1600, ['rgba(160,160,155,0.35)', 'rgba(255,255,255,0.8)'], 2.5);
  for (const at of [0, 256]) pen.fill('#d9dad6', at, 0, 7, size).fill('#d9dad6', 0, at, size, 7);
}

function drawDarkCeiling(pen, size) {
  const dice = createDice(72);
  pen.fill('#34373d', 0, 0, size, size);
  pen.noise(dice, 0, 0, size, size, 900, ['rgba(80,84,92,0.4)', 'rgba(25,27,31,0.4)'], 3);
}

import * as THREE from 'three';
import { PRINTS } from './prints.js';
import { Pen, createCanvas } from './canvas.js';

const SHEET_SIZE = 2048;
const MARGIN = 4;

/** Draws a set of pictures onto one texture and knows where each of them is. */
export class PrintSheet {
  constructor(quality, anisotropy, prints = PRINTS, size = SHEET_SIZE) {
    const scale = quality.textureScale;
    const canvas = createCanvas(size * scale, size * scale);
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    const pen = new Pen(context);
    this.places = new Map();

    for (const [name, x, y] of arrange(prints, size)) {
      const [width, height, draw] = prints[name];
      context.save();
      context.translate(x, y);
      context.beginPath();
      context.rect(-1, -1, width + 2, height + 2);
      context.clip();
      draw(pen, width, height);
      context.restore();
      this.places.set(name, {
        u1: (x + 1) / size,
        u2: (x + width - 1) / size,
        v1: 1 - (y + height - 1) / size,
        v2: 1 - (y + 1) / size,
        ratio: width / height,
      });
    }

    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
  }

  /** Texture coordinates of a picture. */
  uv(name, { mirrored = false, upsideDown = false } = {}) {
    const place = this.places.get(name);
    if (!place) throw new Error(`There is no print called "${name}"`);
    let { u1, u2, v1, v2 } = place;
    if (mirrored || upsideDown) [u1, u2] = [u2, u1];
    if (upsideDown) [v1, v2] = [v2, v1];
    return { u1, u2, v1, v2, ratio: place.ratio };
  }
}

/**
 * Finds a place for every picture. The biggest go first; each one takes the free gap it fits
 * best, and what is left of that gap is cut into two smaller ones.
 */
function arrange(prints, size) {
  const gaps = [{ x: MARGIN, y: MARGIN, width: size - MARGIN * 2, height: size - MARGIN * 2 }];
  const bySize = Object.entries(prints).sort(([, a], [, b]) => b[1] * 1.5 + b[0] - (a[1] * 1.5 + a[0]));
  return bySize.map(([name, [w, h]]) => {
    const [width, height] = [w + MARGIN * 2, h + MARGIN * 2];
    const fitting = gaps.filter((gap) => gap.width >= width && gap.height >= height);
    if (fitting.length === 0) throw new Error(`The print sheet is full at "${name}"`);
    const spare = (gap) => Math.min(gap.width - width, gap.height - height);
    const gap = fitting.reduce((best, candidate) => (spare(candidate) < spare(best) ? candidate : best));
    gaps.splice(gaps.indexOf(gap), 1);
    const isWide = gap.width - width > gap.height - height;
    gaps.push(
      { x: gap.x + width, y: gap.y, width: gap.width - width, height: isWide ? gap.height : height },
      { x: gap.x, y: gap.y + height, width: isWide ? width : gap.width, height: gap.height - height },
    );
    return [name, gap.x, gap.y];
  });
}

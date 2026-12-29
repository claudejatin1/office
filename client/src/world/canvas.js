/** Small helpers for drawing textures and signs with a 2D canvas. */

export const FONT = '"Baloo 2", "Trebuchet MS", sans-serif';

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Repeatable random numbers, so the office looks the same every time. */
export function createDice(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (from, to) => from + next() * (to - from),
    int: (from, to) => Math.floor(from + next() * (to - from + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

/** A pen that remembers its canvas context and makes the drawing code short. */
export class Pen {
  constructor(context) {
    this.context = context;
  }

  fill(colour, x, y, width, height) {
    this.context.fillStyle = colour;
    this.context.fillRect(x, y, width, height);
    return this;
  }

  rounded(colour, x, y, width, height, radius = 8) {
    const { context } = this;
    context.fillStyle = colour;
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
    return this;
  }

  outline(colour, x, y, width, height, { line = 3, radius = 0 } = {}) {
    const { context } = this;
    context.strokeStyle = colour;
    context.lineWidth = line;
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.stroke();
    return this;
  }

  circle(colour, x, y, radius) {
    return this.ellipse(colour, x, y, radius, radius);
  }

  ellipse(colour, x, y, radiusX, radiusY, turn = 0) {
    const { context } = this;
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x, y, Math.abs(radiusX), Math.abs(radiusY), turn, 0, Math.PI * 2);
    context.fill();
    return this;
  }

  arc(colour, x, y, radius, from, to, line = 4) {
    const { context } = this;
    context.strokeStyle = colour;
    context.lineWidth = line;
    context.lineCap = 'round';
    context.beginPath();
    context.arc(x, y, radius, from, to);
    context.stroke();
    return this;
  }

  line(colour, points, width = 4, closed = false) {
    const { context } = this;
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    if (closed) context.closePath();
    context.stroke();
    return this;
  }

  shape(colour, points) {
    const { context } = this;
    context.fillStyle = colour;
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
    context.fill();
    return this;
  }

  /** Text that shrinks to fit `max`. x/y is the middle of the text unless `align` says otherwise. */
  text(value, x, y, size, colour = '#23262f', { align = 'center', weight = 800, max = Infinity, turn = 0 } = {}) {
    const { context } = this;
    context.save();
    context.translate(x, y);
    context.rotate(turn);
    context.fillStyle = colour;
    context.textAlign = align;
    context.textBaseline = 'middle';
    let fontSize = size;
    context.font = `${weight} ${fontSize}px ${FONT}`;
    const width = context.measureText(value).width;
    if (width > max) {
      fontSize *= max / width;
      context.font = `${weight} ${fontSize}px ${FONT}`;
    }
    context.fillText(value, 0, fontSize * 0.06);
    context.restore();
    return this;
  }

  /** Several centred lines. */
  lines(values, x, y, size, colour, options = {}) {
    const step = size * (options.spacing ?? 1.02);
    values.forEach((value, i) => this.text(value, x, y + (i - (values.length - 1) / 2) * step, size, colour, options));
    return this;
  }

  gradient(from, to, x, y, width, height, { across = false } = {}) {
    const { context } = this;
    const fill = across ? context.createLinearGradient(x, 0, x + width, 0) : context.createLinearGradient(0, y, 0, y + height);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    context.fillStyle = fill;
    context.fillRect(x, y, width, height);
    return this;
  }

  /** Fine speckles, for stone and fabric. */
  noise(dice, x, y, width, height, amount, colours, size = 2) {
    for (let i = 0; i < amount; i++) {
      this.context.fillStyle = dice.pick(colours);
      this.context.fillRect(x + dice.next() * width, y + dice.next() * height, size * dice.range(0.5, 1.4), size * dice.range(0.5, 1.4));
    }
    return this;
  }
}

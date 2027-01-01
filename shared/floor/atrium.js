/** The round atrium outside the main gate, with its curved walkway. */
export const ATRIUM = { x: -8.5, y: -5.6, inner: 6.7, outer: 9.5, start: -55, end: 72, gateAngle: 18 };

/** Plan point on a circle around the atrium. */
export const onArc = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return [ATRIUM.x + radius * Math.cos(angle), ATRIUM.y + radius * Math.sin(angle)];
};

export const arcPoints = (radius, from, to, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => onArc(radius, from + ((to - from) * i) / pieces));

/** Angle of a point `metres` along the outer wall, measured from the gate. Positive is to the left when leaving. */
const alongWall = (metres) => ATRIUM.gateAngle - (metres / ATRIUM.outer) * (180 / Math.PI);

/** @param {ReturnType<import('./drawing.js').createDrawing>} drawing */
export function drawAtrium({ wall, door, zone, spot }) {
  const { inner, outer, start, end } = ATRIUM;
  const outerWall = (kind, look, from, to, pieces = 3) => wall(kind, look, ...arcPoints(outer, alongWall(from), alongWall(to), pieces));
  const outerDoor = (id, look, from, to) => door(id, look, onArc(outer, alongWall(from)), onArc(outer, alongWall(to)), { locked: true });

  wall('rail', 'atriumRail', ...arcPoints(inner, start, end, 22));
  outerWall('solid', 'white', 12.1, 10.45, 2);
  outerDoor('atriumDoor', 'woodGlass', 10.45, 9.05);
  outerWall('solid', 'white', 9.05, 5.75, 5);
  outerWall('solid', 'wood', 5.75, 4.75, 2);
  outerDoor('electricRoom', 'dark', 4.75, 4.15);
  outerWall('solid', 'wood', 4.15, 1.95, 4);
  outerWall('glass', 'orangeDots', 1.95, 0.92, 1);
  // The gate is the gap here.
  outerWall('glass', 'orangeDots', -0.92, -1.95, 1);
  outerWall('solid', 'wood', -1.95, -3.08, 2);
  wall('solid', 'lift', onArc(inner, start), onArc(outer, start));
  wall('solid', 'white', onArc(inner, end), onArc(outer, end));

  zone('atrium', 'Atrium corridor', { lights: 'atrium', circle: [ATRIUM.x, ATRIUM.y, outer] }, [-18.2, -15.2, 1.1, 4]);
  spot('lift', ...onArc(8.1, -51));
}

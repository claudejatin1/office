import { CEILING_HEIGHT, WORLD_SCALE } from '../constants.js';

/**
 * Tools for drawing the floor plan.
 *
 * Every position is in PLAN metres, read from the drawing of the third floor turned on its side:
 *   x runs from the curved window front (negative) across the main corridor to the straight one
 *   y runs along the main corridor, from the entrance to the far end
 * N, S, E and W are directions on this plan: N = along +y, E = along +x.
 */
export const toWorld = (x, y) => ({ x: x * WORLD_SCALE, z: -y * WORLD_SCALE });

/** Direction on the plan → heading in the world. */
export const HEADING = Object.freeze({ N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 });
/** Direction on the plan → step in plan metres. */
export const STEP = Object.freeze({ N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] });

const WALL_KINDS = {
  solid: { opaque: true, height: CEILING_HEIGHT, half: 0.07 },
  glass: { opaque: false, height: CEILING_HEIGHT, half: 0.04 },
  /** Office fronts with patterned film. You can look through a little, but nobody recognises you. */
  frosted: { opaque: true, height: CEILING_HEIGHT, half: 0.04 },
  window: { opaque: false, height: CEILING_HEIGHT, half: 0.07 },
  rail: { opaque: false, height: 1.1, half: 0.06 },
  slats: { opaque: false, height: CEILING_HEIGHT, half: 0.06 },
  wave: { opaque: true, height: 1.7, half: 0.06 },
};

/** People walk to a point this far behind a chair, then slide into it. World metres. */
const BEHIND_CHAIR = 0.62;

/** An empty sheet of paper and the pens to draw on it. */
export function createDrawing() {
  const plan = { walls: [], doors: [], furniture: [], seats: [], objects: [], zones: [], spots: {} };
  let shift = { x: 0, y: 0 };
  const at = (x, y) => toWorld(x + shift.x, y + shift.y);

  return {
    plan,
    at,

    /** Draw a whole part of the floor somewhere else than its own numbers say. */
    moved(x, y, draw) {
      const before = shift;
      shift = { x: before.x + x, y: before.y + y };
      draw();
      shift = before;
    },

    /** Connected wall pieces through the given points. */
    wall(kind, look, ...points) {
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b] = [at(...points[i]), at(...points[i + 1])];
        plan.walls.push({ kind, look, x1: a.x, z1: a.z, x2: b.x, z2: b.z, ...WALL_KINDS[kind] });
      }
    },

    /** A door from its hinge to its closing edge. Locked doors never open. */
    door(id, look, hinge, end, { opaque = true, locked = false, swing = 1, sign = null, unit = null } = {}) {
      const [a, b] = [at(...hinge), at(...end)];
      plan.doors.push({ id, look, x1: a.x, z1: a.z, x2: b.x, z2: b.z, opaque, locked, swing, sign, unit });
    },

    /** A piece of furniture. `w` runs along plan x, `d` along plan y. */
    place(type, x, y, { w = 0.5, d = 0.5, h = 0.75, face = 'S', solid = true, ...details } = {}) {
      const centre = at(x, y);
      plan.furniture.push({ type, x: centre.x, z: centre.z, w: w * WORLD_SCALE, d: d * WORLD_SCALE, h, heading: HEADING[face], solid, ...details });
    },

    /**
     * A seat, or another place that only one person uses at a time. `chair` names the 3D model; null
     * means that the seat is part of other furniture. `approach` is where people stand before they
     * sit down. In front of a basin they keep standing: `isStanding`.
     */
    seat(id, kind, x, y, face, { approach = null, chair = 'office', unit = null, ...details } = {}) {
      const position = at(x, y);
      const heading = HEADING[face];
      plan.seats.push({
        id, kind, chair, unit, ...details, ...position, heading,
        approach: approach
          ? at(...approach)
          : { x: position.x - Math.sin(heading) * BEHIND_CHAIR, z: position.z - Math.cos(heading) * BEHIND_CHAIR },
      });
    },

    /** Something people can use. `height` is where its prompt floats above the floor. */
    object(id, type, x, y, height, details = {}) {
      plan.objects.push({ id, type, ...at(x, y), y: height, ...details });
    },

    /** A place the characters know by name, and the way they look when they work there. */
    spot(name, x, y, face = null) { plan.spots[name] = face ? { ...at(x, y), yaw: HEADING[face] } : at(x, y); },

    /**
     * A named area. Used for the HUD, the lights, access rules, missions, and to lay the floor.
     * @param {object} looks
     *   lights   which lamps belong to it
     *   floor    surface underfoot, null when the floor is laid by hand
     *   ceiling  surface overhead
     *   outline  plan points, for areas that are not made of rectangles
     *   unit     number of the office unit it belongs to
     *   circle   [x, y, radius], when only the part inside a circle counts
     * @param {number[][]} rects  [x1, y1, x2, y2]
     */
    zone(id, name, { lights = 'office', floor = null, floorColour = '#dcd8d0', ceiling = 'ceilingGrid', ceilingColour = '#ffffff', outline = null, circle = null, unit = null, ...details }, ...rects) {
      plan.zones.push({
        id, name, lights, unit,
        floor, floorColour, ceiling, ceilingColour,
        circle: circle && { ...at(circle[0], circle[1]), radius: circle[2] * WORLD_SCALE },
        rects: rects.map(([x1, y1, x2, y2]) => {
          const [a, b] = [at(x1, y2), at(x2, y1)];
          return { x1: a.x, x2: b.x, z1: a.z, z2: b.z };
        }),
        outlines: outline
          ? [outline.map(([x, y]) => at(x, y))]
          : rects.map(([x1, y1, x2, y2]) => [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)]),
        ...details,
      });
    },
  };
}

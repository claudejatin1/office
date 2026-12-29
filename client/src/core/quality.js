/**
 * Graphics presets.
 *   pixelRatio     sharpest picture the screen may ask for
 *   renderScale    share of that resolution that is really drawn
 *   shadows        size of the shadow map, 0 = only soft blobs under things
 *   textureScale   size of drawn textures
 *   shiny          realistic materials with reflections
 *   detail         roundness of characters (0-2)
 *   drawDistance   metres
 *   effects        ambient occlusion, bloom and colour grading after drawing
 */
export const QUALITY = {
  low: { name: 'Low', pixelRatio: 1.15, renderScale: 1, shadows: 0, textureScale: 0.5, shiny: false, detail: 0, drawDistance: 26, antialias: false, effects: null },
  medium: { name: 'Medium', pixelRatio: 1.35, renderScale: 1, shadows: 1024, textureScale: 0.75, shiny: true, detail: 1, drawDistance: 42, antialias: true, effects: null },
  high: { name: 'High', pixelRatio: 1.75, renderScale: 1, shadows: 2048, textureScale: 1, shiny: true, detail: 2, drawDistance: 70, antialias: true, effects: { occlusion: true, bloom: false } },
  ultra: { name: 'Ultra', pixelRatio: 2, renderScale: 1, shadows: 4096, textureScale: 1, shiny: true, detail: 2, drawDistance: 120, antialias: true, effects: { occlusion: true, bloom: true } },
};
export const QUALITY_LEVELS = Object.keys(QUALITY);

/** A sensible first guess. The game lowers it by itself when the picture stutters. */
export function guessQuality() {
  const isPhone = matchMedia('(pointer: coarse)').matches;
  const memory = navigator.deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (isPhone) return memory <= 3 || cores <= 4 ? 'low' : 'medium';
  return memory >= 8 && cores >= 8 ? 'high' : 'medium';
}

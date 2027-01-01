import * as THREE from 'three';
import { PrintSheet } from './PrintSheet.js';
import { COMPANY_PRINTS, COMPANY_SHEET_SIZE } from './companyPrints.js';
import { SURFACES, createSurfaceTexture } from './surfaces.js';
import { createCanvas } from './canvas.js';

/**
 * Hides what stands between the camera and the player: a round hole towards the player, and
 * when a wall is in the way (uOpen) everything on the camera's side above waist height.
 */
const cutaway = (isPerson) => /* glsl */ `
  {
    vec3 toFocus = uFocus - cameraPosition;
    float reach = max(length(toFocus), 0.01);
    vec3 ray = toFocus / reach;
    vec3 fromCamera = vWorldPlace - cameraPosition;
    float along = dot(fromCamera, ray);
    float aside = length(fromCamera - ray * along);
    float radius = mix(0.4, uCutaway, clamp(along / reach, 0.0, 1.0));
    float hidden = step(0.0, along)
      * (1.0 - smoothstep(reach - ${isPerson ? '1.1' : '0.65'}, reach - ${isPerson ? '0.7' : '0.32'}, along))
      * (1.0 - smoothstep(radius * 0.72, radius, aside))
      * smoothstep(0.95, 1.2, vWorldPlace.y);
    ${isPerson ? '' : `
    vec2 flatRay = uFocus.xz - cameraPosition.xz;
    float flatReach = max(length(flatRay), 0.01);
    float ahead = dot(vWorldPlace.xz - cameraPosition.xz, flatRay / flatReach);
    hidden = max(hidden, uOpen * (1.0 - smoothstep(flatReach - 0.7, flatReach - 0.34, ahead)) * smoothstep(0.95, 1.12, vWorldPlace.y));`}
    hidden = max(hidden, 1.0 - smoothstep(0.3, 0.62, length(fromCamera)));
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    // The small margin keeps single dots from falling out of things that are hardly hidden.
    if (hidden * min(uCutaway, 1.0) > grain * 0.92 + 0.06) discard;
  }
`;

/**
 * Creates every material once and shares it.
 *
 * Names used by GeometryBatch groups:
 *   solid            painted shapes; roughness, metal and glow are stored per vertex
 *   overhead         the same, for things on the ceiling (hidden when looking from above)
 *   person           characters: like solid, with a soft bright edge
 *   print            pictures from the print sheet
 *   signs            signs of the other companies, from a sheet of their own
 *   floor:<surface>  repeating textures (see surfaces.js), also wall: and ceiling:
 *   glass            see-through panes, glass:<surface> with a pattern
 *   shade, light     soft dark and bright patches on the floor
 */
export class MaterialLibrary {
  constructor({ quality, anisotropy, environment }) {
    this.quality = quality;
    this.anisotropy = anisotropy;
    this.environment = quality.shiny ? environment : null;
    this.sheet = new PrintSheet(quality, anisotropy);
    this.signs = new PrintSheet(quality, anisotropy, COMPANY_PRINTS, COMPANY_SHEET_SIZE);
    this.materials = new Map();
    this.textures = new Map();
    this.uniforms = {
      uFocus: { value: new THREE.Vector3(0, -50, 0) },
      /** Size of the hole cut into walls, in metres. 0 switches it off. */
      uCutaway: { value: 1 },
      /** 1 while a wall is between the camera and the player. */
      uOpen: { value: 0 },
      /** Brightness of lamps and screens. */
      uGlow: { value: 1 },
    };
    this.get = this.get.bind(this);
  }

  get(name) {
    if (!this.materials.has(name)) this.materials.set(name, this.#create(name));
    return this.materials.get(name);
  }

  dispose() {
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures.values()) texture.dispose();
    this.sheet.texture.dispose();
    this.signs.texture.dispose();
  }

  #create(name) {
    const [kind, surface] = name.split(':');
    switch (kind) {
      case 'solid':
      case 'overhead': return this.#patch(this.#base({ vertexColors: true }), { perVertex: true });
      case 'person': return this.#patch(this.#base({ vertexColors: true }), { perVertex: true, isPerson: true });
      case 'print':
      case 'signs': return this.#patch(this.#base({ map: this[kind === 'print' ? 'sheet' : 'signs'].texture, vertexColors: true, alphaTest: 0.5, roughness: 0.6 }), { perVertex: true });
      case 'floor': return this.#base({ map: this.texture(surface), vertexColors: true, roughness: SURFACES[surface].roughness });
      case 'wall': return this.#patch(this.#base({ map: this.texture(surface), vertexColors: true, roughness: SURFACES[surface].roughness }), {});
      // Ceilings face away from the light, so they glow a little by themselves.
      case 'ceiling': return this.#patch(this.#base({ map: this.texture(surface), vertexColors: true, roughness: 1, emissive: '#ffffff', emissiveMap: this.texture(surface), emissiveIntensity: 0.32 }), {});
      case 'glass': return this.#glass(surface);
      case 'shade': return this.#decal('#000000', THREE.NormalBlending, 0.5);
      case 'light': return this.#decal('#fff1cf', THREE.AdditiveBlending, 0.11);
      default: throw new Error(`Unknown material "${name}"`);
    }
  }

  texture(surface) {
    if (!this.textures.has(surface)) {
      this.textures.set(surface, createSurfaceTexture(surface, 512 * this.quality.textureScale, this.anisotropy));
    }
    return this.textures.get(surface);
  }

  #base({ roughness = 0.8, metalness = 0, ...options }) {
    if (!this.quality.shiny) return new THREE.MeshLambertMaterial(options);
    return new THREE.MeshStandardMaterial({ roughness, metalness, envMap: this.environment, envMapIntensity: 0.55, ...options });
  }

  #glass(surface) {
    const options = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    if (surface) return this.#base({ ...options, map: this.texture(surface), opacity: 0.8, roughness: 0.1 });
    return this.#base({ ...options, color: '#cfe6ee', opacity: 0.2, roughness: 0.05, metalness: 0.1 });
  }

  /** Soft patches: the left half of the texture is a round blob, the right half a straight fade. */
  #decal(colour, blending, opacity) {
    if (!this.textures.has('decal')) {
      const canvas = createCanvas(256, 128);
      const context = canvas.getContext('2d');
      const round = context.createRadialGradient(64, 64, 4, 64, 64, 62);
      round.addColorStop(0, 'rgba(255,255,255,1)');
      round.addColorStop(0.45, 'rgba(255,255,255,0.62)');
      round.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = round;
      context.fillRect(0, 0, 128, 128);
      const straight = context.createLinearGradient(0, 128, 0, 0);
      straight.addColorStop(0, 'rgba(255,255,255,0.9)');
      straight.addColorStop(0.4, 'rgba(255,255,255,0.32)');
      straight.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = straight;
      context.fillRect(128, 0, 128, 128);
      this.textures.set('decal', new THREE.CanvasTexture(canvas));
    }
    return new THREE.MeshBasicMaterial({
      color: colour, map: this.textures.get('decal'), transparent: true, opacity, blending, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    });
  }

  /** Adds the cutaway, and per-vertex roughness, metal and glow. */
  #patch(material, { perVertex = false, isPerson = false }) {
    const { shiny } = this.quality;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWorldPlace;
          ${perVertex ? 'attribute vec3 surface; varying vec3 vSurface;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          {
            vec4 place = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              place = instanceMatrix * place;
            #endif
            vWorldPlace = (modelMatrix * place).xyz;
          }
          ${perVertex ? 'vSurface = surface;' : ''}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWorldPlace;
          uniform vec3 uFocus;
          uniform float uCutaway;
          uniform float uOpen;
          uniform float uGlow;
          ${perVertex ? 'varying vec3 vSurface;' : ''}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          ${cutaway(isPerson)}`);
      if (perVertex) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * vSurface.z * uGlow;
            ${isPerson ? `{
              // A soft bright edge that lifts people off the background.
              float edge = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
              totalEmissiveRadiance += (diffuseColor.rgb * 0.5 + 0.12) * edge * edge * edge * 0.55;
            }` : ''}`);
        if (shiny) {
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
            .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;');
        }
      }
    };
    material.customProgramCacheKey = () => `office-${perVertex}-${isPerson}-${shiny}`;
    return material;
  }
}

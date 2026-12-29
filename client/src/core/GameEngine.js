import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons';
import { QUALITY } from './quality.js';
import { PostEffects } from './PostEffects.js';

/** Longest time one frame may count for, so nothing jumps after a pause. */
const MAX_FRAME_SECONDS = 0.1;

/** Owns the canvas, the renderer, the lights and the main loop. */
export class GameEngine {
  constructor(canvas, qualityName) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#d9e6ea');
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.12, 160);
    this.onFrame = null;
    this.fps = 60;
    this.isRunning = false;
    this.#createRenderer(qualityName);
    this.#createLights();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  get anisotropy() { return this.quality.shiny ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) : 2; }

  #createRenderer(qualityName) {
    this.qualityName = qualityName;
    this.quality = QUALITY[qualityName];
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality.antialias && !this.quality.effects, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = this.quality.shadows > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.effects = this.quality.effects ? new PostEffects(this.renderer, this.quality) : null;
    this.environment = null;
    if (this.quality.shiny) {
      const generator = new THREE.PMREMGenerator(this.renderer);
      this.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
      generator.dispose();
    }
  }

  #createLights() {
    this.skyLight = new THREE.HemisphereLight('#fff8ea', '#b7a48c', this.quality.shiny ? 1.6 : 2.2);
    this.lamp = new THREE.DirectionalLight('#fff0d6', this.quality.shiny ? 1.65 : 1.4);
    // Nearly straight down, like ceiling lamps, but tilted enough to shape faces and furniture.
    this.lampOffset = new THREE.Vector3(3.4, 11, 4.6);
    if (this.quality.shadows > 0) {
      const { shadow } = this.lamp;
      this.lamp.castShadow = true;
      shadow.mapSize.setScalar(this.quality.shadows);
      const reach = 11;
      Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 26 });
      shadow.bias = -0.0006;
      shadow.normalBias = 0.025;
      shadow.radius = 3;
      shadow.intensity = 0.78;
      this.shadowStep = (reach * 2) / this.quality.shadows;
    }
    this.scene.add(this.skyLight, this.lamp, this.lamp.target);
  }

  /** Keep the shadows around what the player looks at. */
  lightAround(position) {
    // Move in whole shadow pixels, otherwise the edges shimmer.
    const step = this.shadowStep ? this.shadowStep * 8 : 1;
    const x = Math.round(position.x / step) * step;
    const z = Math.round(position.z / step) * step;
    this.lamp.target.position.set(x, 0, z);
    this.lamp.position.copy(this.lampOffset).add(this.lamp.target.position);
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas.parentElement;
    if (width === 0 || height === 0) return;
    const ratio = Math.min(devicePixelRatio || 1, this.quality.pixelRatio) * this.quality.renderScale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.effects?.setSize(Math.floor(width * ratio), Math.floor(height * ratio));
    this.camera.aspect = width / height;
    this.isPortrait = height > width;
    this.camera.updateProjectionMatrix();
  }

  /** @param {(dt: number) => void} onFrame */
  start(onFrame) {
    this.onFrame = onFrame;
    if (this.isRunning) return;
    this.isRunning = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this.isRunning) return;
      this.frameRequest = requestAnimationFrame(loop);
      const elapsed = Math.max(0.001, (now - last) / 1000);
      last = now;
      this.fps += (1 / elapsed - this.fps) * 0.05;
      this.onFrame(Math.min(elapsed, MAX_FRAME_SECONDS), elapsed);
      this.render();
    };
    this.frameRequest = requestAnimationFrame(loop);
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.frameRequest);
  }

  render() {
    if (this.effects) this.effects.render(this.scene, this.camera);
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.effects?.dispose();
    this.environment?.dispose();
    this.renderer.dispose();
  }
}

import * as THREE from 'three';
import { BOSS, PLAYABLE_CHARACTERS } from '../../../shared/roster.js';
import { Character } from './Character.js';

const SIZE = { width: 220, height: 260 };

/** Takes a photo of the boss and all player characters, for badges and lists. */
export class PortraitStudio {
  constructor() {
    this.photos = new Map();
  }

  get(id) { return this.photos.get(id) ?? ''; }

  shoot({ renderer, materials, heldItems, quality }) {
    if (this.photos.size > 0) return;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9b89c', 2.2));
    const lamp = new THREE.DirectionalLight('#fff4e0', 2.2);
    lamp.position.set(1.5, 3, 3);
    scene.add(lamp);
    const camera = new THREE.PerspectiveCamera(26, SIZE.width / SIZE.height, 0.1, 10);
    const target = new THREE.WebGLRenderTarget(SIZE.width, SIZE.height, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const pixels = new Uint8Array(SIZE.width * SIZE.height * 4);
    const canvas = document.createElement('canvas');
    Object.assign(canvas, SIZE);
    const context = canvas.getContext('2d');
    materials.uniforms.uCutaway.value = 0;

    for (const profile of [BOSS, ...PLAYABLE_CHARACTERS]) {
      const character = new Character({ id: profile.id, look: { ...profile.look, washroom: profile.washroom }, quality, materials, heldItems });
      scene.add(character.group);
      character.setPlace(0, 0, 0.28);
      character.setState({ anim: profile === BOSS ? 'suspicious' : 'idle', held: null, isSeated: false });
      for (let i = 0; i < 12; i++) character.update(0.1);
      const height = 1.36 * character.height;
      camera.position.set(0, height + 0.04, 1.95);
      camera.lookAt(0, height, 0);
      renderer.setRenderTarget(target);
      renderer.setClearColor('#000000', 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, SIZE.width, SIZE.height, pixels);
      const image = context.createImageData(SIZE.width, SIZE.height);
      const row = SIZE.width * 4;
      for (let y = 0; y < SIZE.height; y++) image.data.set(pixels.subarray((SIZE.height - 1 - y) * row, (SIZE.height - y) * row), y * row);
      context.putImageData(image, 0, 0);
      this.photos.set(profile.id, canvas.toDataURL('image/png'));
      character.dispose();
    }
    renderer.setRenderTarget(null);
    target.dispose();
    materials.uniforms.uCutaway.value = 1;
  }
}

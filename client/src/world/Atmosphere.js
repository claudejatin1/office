import * as THREE from 'three';
import { FLOORPLAN, zoneAt } from '../../../shared/floorplan.js';

const DARK_ZONES = new Set(['office', 'cabin']);
const DISCO = ['#ff3d6e', '#3da5ff', '#ffd23d', '#5dff8f', '#c03dff'].map((colour) => new THREE.Color(colour));
const NIGHT = new THREE.Color('#7f94d6');

/** Light moods: normal lamps, power cut, disco, and the red edge when the boss is close to catching you. */
export class Atmosphere {
  constructor(engine, materials) {
    this.engine = engine;
    this.materials = materials;
    this.usual = {
      sky: engine.skyLight.intensity, lamp: engine.lamp.intensity,
      skyColour: engine.skyLight.color.clone(), lampColour: engine.lamp.color.clone(),
    };
    this.spots = [];
    this.time = 0;
    this.reset();
  }

  reset() {
    this.darkness = 0;
    this.party = 0;
  }

  update(dt, world, position) {
    this.time += dt;
    const effects = world.objects.get('lightSwitch')?.effects ?? {};
    const isInOffice = DARK_ZONES.has(zoneAt(position)?.lights);
    const soften = 1 - Math.exp(-dt * 6);
    this.darkness += ((effects.lightsOff && isInOffice ? 1 : 0) - this.darkness) * soften;
    this.party += ((effects.disco && isInOffice ? 1 : 0) - this.party) * soften;

    const { skyLight, lamp } = this.engine;
    skyLight.intensity = this.usual.sky * (1 - this.darkness * 0.72 - this.party * 0.45);
    lamp.intensity = this.usual.lamp * (1 - this.darkness * 0.86 - this.party * 0.5);
    skyLight.color.copy(this.usual.skyColour).lerp(NIGHT, this.darkness);
    lamp.color.copy(this.usual.lampColour);
    this.materials.uniforms.uGlow.value = 1 - this.darkness * 0.8;
    this.#updateDisco();

    const { effects: postEffects } = this.engine;
    postEffects?.setAlarm(Math.max(0, (world.myTeamEntry.suspicion - 30) / 70));
  }

  #updateDisco() {
    const isOn = this.party > 0.02;
    if (isOn && this.spots.length === 0) {
      const { officeMiddle, officeRear, windowView } = FLOORPLAN.spots;
      this.spots = [officeMiddle, officeRear, windowView].map(({ x, z }) => {
        const light = new THREE.PointLight('#ffffff', 0, 9, 1.4);
        light.position.set(x, 2.5, z);
        this.engine.scene.add(light);
        return light;
      });
    }
    this.spots.forEach((light, i) => {
      const beat = this.time * 1.9 + i * 1.3;
      const colour = Math.floor(beat);
      light.color.copy(DISCO[(colour + i) % DISCO.length]).lerp(DISCO[(colour + i + 1) % DISCO.length], beat % 1);
      light.intensity = this.party * (22 + Math.sin(this.time * 9 + i * 2) * 9);
    });
    if (!isOn && this.spots.length > 0) {
      for (const light of this.spots) light.removeFromParent();
      this.spots = [];
    }
  }
}

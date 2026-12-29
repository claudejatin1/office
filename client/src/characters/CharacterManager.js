import * as THREE from 'three';
import { Character } from './Character.js';
import { HeldItems } from './heldItems.js';
import { findCharacter } from '../../../shared/roster.js';

const FAR_METRES = 16;
/** Only people close to the camera cast a real shadow. The others have the soft spot under their feet. */
const SHADOW_METRES = 10;
/** Moods in which somebody looks at the player they are dealing with. */
const WATCHING = new Set(['listen', 'suspicious', 'scold', 'scoldSmall']);

/** Creates, moves and removes the visible characters. */
export class CharacterManager {
  constructor({ scene, materials, quality, chairs }) {
    this.root = new THREE.Group();
    this.root.name = 'people';
    scene.add(this.root);
    this.materials = materials;
    this.quality = quality;
    this.chairs = chairs;
    this.heldItems = new HeldItems(materials);
    this.characters = new Map();
    this.frame = 0;
  }

  get(id) { return this.characters.get(id) ?? null; }

  #create(person, world) {
    const profile = person.profile ?? findCharacter(world.playerInfo(person.id)?.characterId);
    const character = new Character({
      id: profile.id, look: { ...profile.look, washroom: profile.washroom },
      quality: this.quality, materials: this.materials, heldItems: this.heldItems,
    });
    character.profileId = profile.id;
    this.root.add(character.group);
    this.characters.set(person.id, character);
    return character;
  }

  /**
   * @param {WorldState} world
   * @param {PlayerController} [controller]  moves the own character without waiting for the host
   * @param {ShowCamera} [show]  the camera of a scene. It can turn the star and leave people out of the picture.
   */
  update(dt, world, camera, controller = null, show = null) {
    this.frame++;
    for (const id of this.characters.keys()) {
      if (!world.people.has(id)) { this.characters.get(id).dispose(); this.characters.delete(id); }
    }
    const own = controller && world.myself;
    const ownPlace = own ? controller.position : null;
    let index = 0;
    for (const person of world.people.values()) {
      const character = this.characters.get(person.id) ?? this.#create(person, world);
      const isOwn = person === own;
      const place = isOwn ? ownPlace : person;
      const anim = isOwn ? controller.anim : person.anim;
      if (isOwn) Object.assign(person, { shownX: ownPlace.x, shownZ: ownPlace.z });
      character.setState({ anim, held: isOwn ? world.me.held : person.held, isSeated: Boolean(isOwn ? world.me.seatId : person.seatId) });
      const seatId = isOwn ? world.me.seatId : person.seatId;
      const yaw = isOwn ? controller.yaw : person.yaw;
      const shownYaw = show ? show.turn(person, yaw) : yaw;
      if (seatId && shownYaw !== yaw) this.chairs.swivel(seatId, shownYaw);
      character.setPlace(place.x, place.z, shownYaw, seatId ? this.chairs.dropOf(seatId) : 0);
      character.lookTarget = ownPlace && !isOwn && WATCHING.has(anim) ? ownPlace : null;

      const gap = Math.hypot(camera.position.x - place.x, camera.position.z - place.z);
      const isFar = gap > FAR_METRES;
      character.group.visible = gap < this.quality.drawDistance && !show?.isInTheWay(person, camera);
      character.mesh.castShadow = this.quality.shadows > 0 && gap < SHADOW_METRES;
      // Far-away people are animated every third frame.
      character.skipped = (character.skipped ?? 0) + dt;
      if (!character.group.visible || (isFar && (this.frame + index) % 3 !== 0)) { index++; continue; }
      character.update(Math.min(0.1, character.skipped), { isFar });
      character.skipped = 0;
      index++;
    }
  }

  dispose() {
    for (const character of this.characters.values()) character.dispose();
    this.characters.clear();
    this.root.removeFromParent();
  }
}

import * as THREE from 'three';
import { BONE_NAMES, HEAD_SCALE, SKELETON, createBody } from './CharacterFactory.js';
import { ANIMATIONS, ANIMATION_PROPS, ON_THE_TOILET, QUICK, SEES_STARS, STANDS_UP, STRIDE_METRES, seated, standing } from './animations.js';
import { BODY_JOINTS, Pose } from './Pose.js';

const upright = new THREE.Quaternion();
const boneTurn = new THREE.Quaternion();
const TWO_PI = Math.PI * 2;
/** Items that follow the hand. Everything else is kept upright, so nothing is spilled. */
const FOLLOWS_HAND = new Set(['mobile', 'receiver', 'marker', 'bossPen']);
const AT_THE_EAR = new Set(['mobile', 'receiver']);
/** Seconds after which the trousers have slipped down, or are up again. */
const UNDRESSED_AFTER = 0.55;

/** One visible person: body, skeleton, expression and whatever they carry. */
export class Character {
  constructor({ id, look, quality, materials, heldItems }) {
    this.id = id;
    this.heldItems = heldItems;
    this.height = look.height ?? 1;
    this.hasLips = Boolean(look.lips);
    /** A face that is never impressed: eyelids a little lower, one brow higher, a crooked smile. */
    this.smirk = look.smirk ?? 0;
    this.group = new THREE.Group();
    this.group.scale.setScalar(this.height);

    this.bones = {};
    for (const name of BONE_NAMES) {
      const [parent, x, y, z] = SKELETON[name];
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.set(x, y, z);
      this.bones[name] = bone;
      if (parent) this.bones[parent].add(bone);
    }
    this.clothed = createBody(id, look, quality.detail);
    /** Made when it is needed. Skirts simply stay on. */
    this.undress = () => (look.bottom.toLowerCase().includes('skirt') ? this.clothed : createBody(`${id} lowered`, { ...look, bottom: 'lowered' }, quality.detail));
    this.mesh = new THREE.SkinnedMesh(this.clothed, materials.get('person'));
    this.mesh.castShadow = quality.shadows > 0;
    this.mesh.receiveShadow = quality.shadows > 0;
    this.mesh.add(this.bones.root);
    this.mesh.bind(new THREE.Skeleton(BONE_NAMES.map((name) => this.bones[name])));
    this.bones.head.scale.setScalar(HEAD_SCALE);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.35);
    this.group.add(this.mesh);

    this.seed = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 7;
    this.target = new Pose();
    this.current = new Pose();
    this.current.lift = 0;
    this.anim = 'idle';
    this.animTime = this.seed;
    this.phase = this.seed;
    this.isSeated = false;
    this.item = null;
    this.itemName = null;
    this.hat = null;
    /** The helmet was made for a head without hair. Everybody else needs a bigger one. */
    this.hatSize = look.hair === 'balding' ? 1 : 1.1;
    /** When a toy hammer last landed on this head. */
    this.bonkedAt = -10;
    this.talkUntil = 0;
    this.blinkAt = 1 + this.seed * 0.4;
    this.time = 0;
    /** Where to look: { x, z } in the world, or null. */
    this.lookTarget = null;
  }

  /** @param {number} drop  metres below the usual height, on a chair that has sunk */
  setPlace(x, z, yaw, drop = 0) {
    const moved = Math.hypot(x - this.group.position.x, z - this.group.position.z);
    this.group.position.set(x, -drop, z);
    this.group.rotation.y = yaw;
    const length = STRIDE_METRES[this.anim];
    if (length && moved < 1) this.phase = (this.phase + (moved / (length * this.height)) * TWO_PI) % (TWO_PI * 100);
  }

  setState({ anim, held, isSeated, hat = null }) {
    if (anim !== this.anim) {
      this.anim = ANIMATIONS[anim] ? anim : 'idle';
      this.animTime = 0;
    }
    this.isSeated = isSeated && !STANDS_UP.has(this.anim);
    this.#carry(ANIMATION_PROPS[this.anim] ?? held ?? null);
    this.#wear(hat);
  }

  get seesStars() { return SEES_STARS.has(this.anim); }

  /** A toy hammer lands on the head, which takes the shape of a pancake for a moment. */
  bonk() {
    this.bonkedAt = this.time;
    if (this.seesStars) this.animTime = 0;
  }

  talk(seconds) { this.talkUntil = this.time + seconds; }
  get isTalking() { return this.talkUntil > this.time; }

  /** World position of the top of the head, for names and speech bubbles. */
  headPosition(target) {
    return target.set(this.group.position.x, this.group.position.y + (1.78 + this.current.lift) * this.height, this.group.position.z);
  }

  /** The top of the head wherever it is, also when somebody sits on the floor and sways. */
  topOfHead(target) {
    this.bones.head.updateWorldMatrix(true, false);
    return target.set(0, 0.36, 0).applyMatrix4(this.bones.head.matrixWorld);
  }

  #carry(name) {
    if (name === this.itemName) return;
    this.itemName = name;
    this.item?.holder.removeFromParent();
    this.item = null;
    if (!name) return;
    const { meshes, hold, lift, swing } = this.heldItems.create(name);
    const holder = new THREE.Group();
    holder.add(...meshes);
    if (hold === 'both') this.group.add(holder);
    else this.bones.handR.add(holder);
    this.item = { holder, hold, lift, swing, name };
  }

  #wear(name) {
    if (name === (this.hat?.name ?? null)) return;
    this.hat?.holder.removeFromParent();
    this.hat = null;
    if (!name) return;
    const holder = new THREE.Group();
    holder.add(...this.heldItems.create(name).meshes);
    holder.scale.setScalar(this.hatSize);
    this.bones.head.add(holder);
    this.hat = { name, holder };
  }

  update(dt, { isFar = false } = {}) {
    this.time += dt;
    this.animTime += dt;
    const { target, current, item } = this;
    const who = { phase: this.phase, seed: this.seed, seated: this.isSeated };
    target.reset();
    (this.isSeated ? seated : standing)(target, this.time, who);
    ANIMATIONS[this.anim](target, this.animTime, who);
    this.#dress();
    if (item && target.canHold && !ANIMATION_PROPS[this.anim]) this.#holdPose(target, item);
    this.#lookAtTarget(target);

    // Everything moves smoothly towards the wanted pose, so animations blend by themselves.
    const follow = 1 - Math.exp(-dt * (STRIDE_METRES[this.anim] || QUICK.has(this.anim) ? 24 : 13));
    for (const name of BODY_JOINTS) {
      const [from, to] = [current.turn[name], target.turn[name]];
      from.x += (to.x - from.x) * follow;
      from.y += (to.y - from.y) * follow;
      from.z += (to.z - from.z) * follow;
      this.bones[name].rotation.set(from.x, from.y, from.z);
    }
    for (const key of ['lift', 'sway', 'push']) current[key] += (target[key] - current[key]) * follow;
    this.bones.root.position.set(current.sway, current.lift, current.push);
    this.#squashHead();

    if (!isFar) this.#updateFace(dt);
    if (item) this.#placeItem(item);
  }

  /** Flat, tall, flat … until it has its own shape again. */
  #squashHead() {
    const since = this.time - this.bonkedAt;
    const flat = since < 1.2 ? Math.exp(-since * 5) * Math.cos(since * 21) * 0.42 : 0;
    this.bones.head.scale.set(HEAD_SCALE * (1 + flat * 0.55), HEAD_SCALE * (1 - flat), HEAD_SCALE * (1 + flat * 0.55));
  }

  #dress() {
    const areDown = ON_THE_TOILET.has(this.anim) || (this.anim === 'pantsDown' && this.animTime > UNDRESSED_AFTER) || (this.anim === 'pantsUp' && this.animTime < UNDRESSED_AFTER);
    if (areDown === Boolean(this.isUndressed)) return;
    this.isUndressed = areDown;
    this.mesh.geometry = areDown ? this.undress() : this.clothed;
  }

  #holdPose(pose, item) {
    if (item.hold === 'both') {
      pose.arms(0.62, 0.02, 1.02).foldIn('L', 0.12).foldIn('R', 0.12);
    } else if (item.name === 'toyHammer') {
      // Hands that are behind the back stay there. In a chase the hammer is up in the air.
      if (this.anim === 'run') pose.arm('R', 2.5 + Math.sin(this.time * 12) * 0.15, 0.25, 0.5);
      else if (!this.anim.startsWith('emote_')) pose.arm('R', 0.5, 0.1, 1.2);
    } else {
      pose.arm('R', 0.42, 0.1, 1.2);
    }
  }

  #placeItem(item) {
    const { holder } = item;
    if (item.hold === 'both') {
      holder.position.set(0, 0.86 + item.lift + this.current.lift, 0.34);
      if (item.swing) holder.rotation.y = Math.sin(this.time * 2.6) * item.swing;
      return;
    }
    if (item.name === 'toyHammer') {
      // The handle leans away from the arm, as in a real hand.
      holder.position.set(0.004, -0.078, 0.01);
      holder.rotation.set(0.7, 0, 0);
      return;
    }
    if (FOLLOWS_HAND.has(item.name)) {
      holder.position.set(0.012, -0.075, AT_THE_EAR.has(item.name) ? 0.012 : 0.03);
      holder.rotation.set(0.3, 0, 0);
      return;
    }
    holder.position.set(0.004, -0.085, 0.035);
    this.bones.handR.updateWorldMatrix(true, false);
    this.bones.handR.getWorldQuaternion(boneTurn).invert();
    upright.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.group.rotation.y);
    holder.quaternion.copy(boneTurn).multiply(upright);
  }

  #lookAtTarget(pose) {
    if (!this.lookTarget) return;
    const { x, z } = this.group.position;
    let turn = Math.atan2(this.lookTarget.x - x, this.lookTarget.z - z) - this.group.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) > 1.9) return;
    const amount = Math.max(-1.05, Math.min(1.05, turn));
    pose.turn.neck.y = amount * 0.35;
    pose.turn.head.y = amount * 0.65;
    pose.lookX = Math.max(-1, Math.min(1, turn));
  }

  #updateFace(dt) {
    const { target, current, bones } = this;
    const quick = 1 - Math.exp(-dt * 18);
    if (this.isTalking) {
      const syllable = Math.abs(Math.sin(this.time * 11 + this.seed) * Math.sin(this.time * 6.3));
      target.mouth = Math.max(target.mouth * 0.6, 0.15 + syllable * 0.75);
    }
    if (this.time > this.blinkAt) {
      if (this.time > this.blinkAt + 0.13) this.blinkAt = this.time + 1.6 + ((this.time * 7.7 + this.seed) % 3.4);
      else target.lids = 1;
    }
    for (const key of ['brows', 'smile', 'mouth', 'lookX', 'lookY']) current[key] += (target[key] - current[key]) * quick;
    current.lids += (target.lids - current.lids) * Math.min(1, quick * 1.8);

    for (const side of ['L', 'R']) {
      const sign = side === 'L' ? 1 : -1;
      const joint = SKELETON[`eye${side}`];
      bones[`eye${side}`].position.set(joint[1] + current.lookX * 0.0095, joint[2] + current.lookY * 0.0095, joint[3] - Math.abs(current.lookX) * 0.0025);
      // Surprise opens even the sleepiest eyes.
      const lids = Math.max(current.lids, this.smirk * (1 - Math.max(0, current.brows)));
      bones[`lid${side}`].scale.set(1, 0.14 + 0.86 * Math.max(0, lids), 1);
      // Closed lids must cover the pupils completely.
      bones[`eye${side}`].scale.setScalar(current.lids > 0.8 ? 0.2 : 1);
      const brow = bones[`brow${side}`];
      brow.position.y = SKELETON[`brow${side}`][2] + (current.brows > 0 ? current.brows * 0.02 : current.brows * 0.014) + (side === 'L' ? this.smirk * 0.03 : 0);
      brow.rotation.z = -current.brows * 0.42 * sign * (current.brows < 0 ? 1 : 0.4);
    }
    const isOpen = current.mouth > 0.1;
    const hidden = 0.0001;
    if (isOpen) {
      bones.smile.scale.setScalar(hidden);
      bones.mouth.scale.set(0.72 + Math.max(0, current.smile) * 0.38, 0.12 + current.mouth * 0.95, 1);
    } else {
      bones.mouth.scale.setScalar(hidden);
      const curve = Math.abs(current.smile) < 0.12 ? 0.12 : current.smile;
      // A thin line may become flat, but lips stay as thick as they are.
      const bend = this.hasLips ? Math.sign(curve) * (0.72 + Math.abs(curve) * 0.4) : curve * 1.25;
      bones.smile.scale.set(0.82 + Math.abs(current.smile) * 0.22, bend, 1);
      bones.smile.rotation.z = this.smirk * 0.45 * Math.max(0, current.smile);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}

import * as THREE from 'three';

const PAPER_COUNT = 150;
const PUFF_COUNT = 50;
const CONFETTI = ['#f5b81c', '#e5533d', '#2f6fd6', '#1f9e93', '#ff7eb6', '#ffffff'];

const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const scale = new THREE.Vector3();
const colour = new THREE.Color();
const between = (from, to) => from + Math.random() * (to - from);

/** Small things that fly around for a moment: paper, confetti, popcorn, drops, steam. */
export class Particles {
  constructor(scene, materials) {
    const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
    this.bits = this.#pool(scene, new THREE.PlaneGeometry(1, 1), flat, PAPER_COUNT);

    const soft = new THREE.PlaneGeometry(1, 1);
    const { uv } = soft.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    materials.get('shade');
    const puff = new THREE.MeshBasicMaterial({ map: materials.textures.get('decal'), transparent: true, opacity: 0.4, depthWrite: false });
    this.puffs = this.#pool(scene, soft, puff, PUFF_COUNT);
    this.puffs.mesh.renderOrder = 4;
  }

  #pool(scene, geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0)); mesh.setColorAt(i, colour.set('#ffffff')); }
    scene.add(mesh);
    return { mesh, items: Array.from({ length: count }, () => ({ life: 0 })), next: 0, isActive: false };
  }

  #launch(pool, { x, y, z, vx = 0, vy = 0, vz = 0, size, life, gravity, drag = 0.6, spin = 0, tint, grow = 0, floor = 0.02 }) {
    const index = pool.next;
    pool.next = (pool.next + 1) % pool.items.length;
    Object.assign(pool.items[index], { x, y, z, vx, vy, vz, size, life, full: life, gravity, drag, grow, floor, rx: Math.random() * 6, ry: Math.random() * 6, sx: between(-spin, spin), sy: between(-spin, spin) });
    pool.mesh.setColorAt(index, colour.set(tint));
    pool.mesh.instanceColor.needsUpdate = true;
    pool.isActive = true;
  }

  papers(x, y, z, count = 18) {
    for (let i = 0; i < count; i++) this.#launch(this.bits, { x: x + between(-0.2, 0.2), y, z: z + between(-0.2, 0.2), vx: between(-1.6, 1.6), vy: between(1.6, 3.6), vz: between(-1.6, 1.6), size: between(0.15, 0.22), life: between(3.5, 6), gravity: 2.2, drag: 1.3, spin: 5, tint: '#fdfdf8' });
  }

  confetti(x, y, z, count = 40) {
    for (let i = 0; i < count; i++) this.#launch(this.bits, { x, y, z, vx: between(-2.4, 2.4), vy: between(2, 4.6), vz: between(-2.4, 2.4), size: between(0.035, 0.07), life: between(1.6, 3.2), gravity: 4.5, drag: 1.1, spin: 12, tint: CONFETTI[i % CONFETTI.length] });
  }

  /** Yellow sparks when something lands on a head. */
  stars({ x, y, z }, count = 12) {
    for (let i = 0; i < count; i++) this.#launch(this.bits, { x, y, z, vx: between(-2.6, 2.6), vy: between(0.6, 3), vz: between(-2.6, 2.6), size: between(0.04, 0.085), life: between(0.4, 0.8), gravity: 5, drag: 2.4, spin: 14, tint: i % 3 ? '#ffd83d' : '#ffffff' });
  }

  popcorn(x, y, z, count = 5) {
    for (let i = 0; i < count; i++) this.#launch(this.bits, { x, y, z, vx: between(-1.5, 1.5), vy: between(2, 4.2), vz: between(-1.5, 1.5), size: 0.055, life: 2.4, gravity: 8, drag: 0.3, spin: 8, tint: i % 3 ? '#fff3cf' : '#ffd45e' });
  }

  drops(x, y, z, yaw, tint = '#c98a4b', count = 16) {
    for (let i = 0; i < count; i++) { const turn = yaw + between(-0.45, 0.45); const speed = between(1.4, 3); this.#launch(this.bits, { x, y, z, vx: Math.sin(turn) * speed, vy: between(0.4, 1.8), vz: Math.cos(turn) * speed, size: between(0.02, 0.045), life: 0.9, gravity: 8, drag: 0.4, spin: 3, tint }); }
  }

  steam(x, y, z, tint = '#ffffff', size = 0.16) {
    this.#launch(this.puffs, { x: x + between(-0.04, 0.04), y, z: z + between(-0.04, 0.04), vy: between(0.25, 0.45), size, life: 1.8, gravity: 0, drag: 0.4, grow: 1.6, tint });
  }

  dust(x, z, count = 6) {
    for (let i = 0; i < count; i++) this.#launch(this.puffs, { x: x + between(-0.2, 0.2), y: 0.12, z: z + between(-0.2, 0.2), vx: between(-0.6, 0.6), vy: 0.2, vz: between(-0.6, 0.6), size: 0.22, life: 0.8, gravity: 0, drag: 2, grow: 1.6, tint: '#e9dcc3' });
  }

  update(dt, camera) {
    this.#move(this.bits, dt, null);
    this.#move(this.puffs, dt, camera);
  }

  #move(pool, dt, camera) {
    if (!pool.isActive) return;
    let isActive = false;
    pool.items.forEach((item, index) => {
      if (item.life <= 0) return;
      item.life -= dt;
      const slow = Math.max(0, 1 - item.drag * dt);
      item.vx *= slow;
      item.vz *= slow;
      item.vy = item.vy * slow - item.gravity * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;
      const isResting = item.y <= item.floor && item.gravity > 0;
      if (isResting) { item.y = item.floor; item.vx = 0; item.vz = 0; item.vy = 0; item.rx = Math.PI / 2; } else { item.rx += item.sx * dt; item.ry += item.sy * dt; }
      if (camera) rotation.copy(camera.quaternion);
      else rotation.setFromEuler(euler.set(item.rx, item.ry, 0));
      const age = 1 - item.life / item.full;
      const fade = Math.min(1, item.life * 2.5);
      const size = Math.max(0, item.size * (1 + age * item.grow) * fade);
      matrix.compose(new THREE.Vector3(item.x, item.y, item.z), rotation, scale.set(size, size * (item.size > 0.12 && !camera ? 1.35 : 1), size));
      pool.mesh.setMatrixAt(index, matrix);
      isActive = true;
    });
    pool.mesh.instanceMatrix.needsUpdate = true;
    pool.isActive = isActive;
  }

  dispose() {
    for (const { mesh } of [this.bits, this.puffs]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
  }
}

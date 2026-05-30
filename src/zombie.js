import * as THREE from 'three';
import { buildHumanoid, HumanoidAnimator } from './character.js';

const TMP = new THREE.Vector3();

export class Zombie {
  constructor(scene, world, opts = {}) {
    this.scene = scene;
    this.world = world;
    this.hp = opts.hp ?? 60;
    this.maxHp = this.hp;
    this.speed = opts.speed ?? 2.6;
    this.damage = opts.damage ?? 12;
    this.attackRange = 1.8;
    this.attackCooldown = 0;
    this.attackInterval = 1.0;
    this.radius = 0.5;
    this.dead = false;
    this.deathTimer = 0;
    this.runner = opts.runner ?? false;

    // Build mesh - greenish skin, ragged
    const palette = this.runner
      ? { skin: 0x88aa55, shirt: 0x442020, pants: 0x111111, shoes: 0x080808, hair: 0x111111 }
      : { skin: 0x6f8a4f, shirt: 0x303a2a, pants: 0x1a1815, shoes: 0x080808, hair: 0x141008 };

    this.group = buildHumanoid({ ...palette, scale: this.runner ? 1.0 : 1.05 });
    // Tilt them forward a little for the "shamble" silhouette
    this.group.parts.torso.rotation.x = 0.1;

    // Add red glowing eyes for dramatic effect
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), eyeMat);
    eL.position.set(-0.09, 0.02, 0.215);
    this.group.parts.headPivot.add(eL);
    const eR = eL.clone();
    eR.position.x = 0.09;
    this.group.parts.headPivot.add(eR);

    // Hide hands (claws look)
    this.group.parts.handL.scale.set(1.2, 1.2, 1.5);
    this.group.parts.handR.scale.set(1.2, 1.2, 1.5);

    this.animator = new HumanoidAnimator(this.group);
    this.animator.holdWeapon = false;

    this.scene.add(this.group);

    // Health bar (sprite-like billboard)
    const hbGroup = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthTest: false })
    );
    const fg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff3838, depthTest: false })
    );
    fg.position.z = 0.01;
    hbGroup.add(bg); hbGroup.add(fg);
    hbGroup.position.y = 2.4;
    hbGroup.renderOrder = 999;
    this.healthBar = { group: hbGroup, fg, bg };
    this.group.add(hbGroup);
  }

  setPosition(x, z) {
    this.group.position.set(x, 0, z);
  }

  takeDamage(dmg) {
    if (this.dead) return false;
    this.hp -= dmg;
    if (this.hp <= 0) { this.die(); return true; }
    return false;
  }

  die() {
    this.dead = true;
    this.deathTimer = 1.5;
    // Flop forward
    this.group.rotation.x = -Math.PI / 2 * 0.9;
    this.group.position.y = 0;
    if (this.healthBar) this.healthBar.group.visible = false;
  }

  // Returns true if the zombie should be removed from the scene
  update(dt, player) {
    if (this.dead) {
      this.deathTimer -= dt;
      // sink slightly
      this.group.position.y -= dt * 0.2;
      if (this.deathTimer <= 0) {
        this.scene.remove(this.group);
        return true;
      }
      return false;
    }

    // Move toward player
    const dx = player.position.x - this.group.position.x;
    const dz = player.position.z - this.group.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    let moving = 0;
    if (dist > this.attackRange - 0.1) {
      const inv = 1 / (dist || 1);
      this.group.position.x += dx * inv * this.speed * dt;
      this.group.position.z += dz * inv * this.speed * dt;
      moving = Math.min(1, this.speed / 4);
    }

    // Face player
    this.group.rotation.y = Math.atan2(dx, dz);

    // Attack
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (dist <= this.attackRange + 0.2 && this.attackCooldown <= 0) {
      player.takeDamage(this.damage);
      this.attackCooldown = this.attackInterval;
      // Lunge anim
      this.animator.punch();
    }

    // Collide with world (simple)
    this.world.resolveCollision(this.group.position, this.radius);

    // Animate
    this.animator.update(dt, moving);

    // Health bar billboard
    this.healthBar.group.lookAt(player.position.clone().setY(this.healthBar.group.getWorldPosition(TMP).y));
    const k = Math.max(0, this.hp / this.maxHp);
    this.healthBar.fg.scale.x = Math.max(0.001, k);
    this.healthBar.fg.position.x = -((1 - k) * 1.16) / 2;

    return false;
  }

  // Approximate top-of-head/center for hit detection (raycast)
  getHitPoints() {
    const p = this.group.position;
    return [
      new THREE.Vector3(p.x, 1.85, p.z), // head
      new THREE.Vector3(p.x, 1.35, p.z), // chest
      new THREE.Vector3(p.x, 0.8, p.z),  // hips
    ];
  }
}

// Spherical hit-test against a zombie's body capsule. Returns hit info or null.
export function intersectZombie(zombie, rayOrigin, rayDir, maxDist) {
  if (zombie.dead) return null;
  // Approximate body as 3 spheres
  const points = [
    { p: new THREE.Vector3(zombie.group.position.x, 1.85, zombie.group.position.z), r: 0.32, headshot: true },
    { p: new THREE.Vector3(zombie.group.position.x, 1.35, zombie.group.position.z), r: 0.55, headshot: false },
    { p: new THREE.Vector3(zombie.group.position.x, 0.8, zombie.group.position.z),  r: 0.45, headshot: false },
  ];
  let best = null;
  for (const sp of points) {
    const oc = rayOrigin.clone().sub(sp.p);
    const b = oc.dot(rayDir);
    const c = oc.dot(oc) - sp.r * sp.r;
    const disc = b * b - c;
    if (disc < 0) continue;
    const t = -b - Math.sqrt(disc);
    if (t < 0 || t > maxDist) continue;
    if (!best || t < best.t) {
      best = { t, headshot: sp.headshot, point: rayOrigin.clone().addScaledVector(rayDir, t) };
    }
  }
  return best;
}

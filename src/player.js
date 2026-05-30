import * as THREE from 'three';
import { buildHumanoid, HumanoidAnimator } from './character.js';
import { WEAPONS } from './weapon.js';

const UP = new THREE.Vector3(0, 1, 0);
const TMP = new THREE.Vector3();
const TMP2 = new THREE.Vector3();

export class Player {
  constructor(scene, camera, world) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;

    // Core state
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;       // body / camera horizontal
    this.pitch = -0.15; // camera vertical
    this.radius = 0.5;
    this.height = 1.85;

    this.maxHp = 100;
    this.hp = 100;
    this.dead = false;
    this.invuln = 0;

    this.onGround = true;
    this.jumpVel = 0;

    // Weapons
    this.weapons = {
      rifle: { ...WEAPONS.rifle, ammo: WEAPONS.rifle.mag, reserve: WEAPONS.rifle.reserveStart },
      pistol: { ...WEAPONS.pistol, ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserveStart },
      melee: { ...WEAPONS.melee, ammo: Infinity, reserve: Infinity },
    };
    this.currentWeaponKey = 'rifle';
    this.fireCooldown = 0;
    this.reloadTime = 0;
    this.reloading = false;
    this.recoilOffset = 0;

    // Camera shake / feedback
    this.shakeAmount = 0;
    this.shakeDecay = 6;

    // Build visual character (third person)
    this.humanoid = buildHumanoid({
      skin: 0xddc2a3,
      shirt: 0x224a78,
      pants: 0x202024,
      shoes: 0x0c0c0c,
      hair: 0x1a120a,
    });
    this.animator = new HumanoidAnimator(this.humanoid);
    this.scene.add(this.humanoid);

    // Weapon attached to right hand
    this.weaponMounts = new THREE.Group();
    // Mount roughly at right-hand height in front of chest, parented to torso so it bobs naturally.
    this.humanoid.parts.armR.add(this.weaponMounts);
    this.weaponMounts.position.set(0, -0.9, 0.0);
    this.weaponMounts.rotation.set(1.5, 0, 0); // align gun forward (along world +Z when arm faces forward)

    this.gunMeshes = {};
    for (const key of ['rifle', 'pistol']) {
      const g = WEAPONS[key].build();
      g.visible = key === this.currentWeaponKey;
      this.weaponMounts.add(g);
      this.gunMeshes[key] = g;
    }

    // Camera rig
    this.cameraTarget = new THREE.Vector3();
  }

  switchWeapon(key) {
    if (!this.weapons[key]) return;
    if (this.reloading) return;
    this.currentWeaponKey = key;
    for (const k of Object.keys(this.gunMeshes)) {
      this.gunMeshes[k].visible = (k === key);
    }
    this.animator.holdWeapon = key !== 'melee';
    this.fireCooldown = 0;
  }

  startReload(audio) {
    const w = this.weapons[this.currentWeaponKey];
    if (!w || w.melee) return;
    if (this.reloading) return;
    if (w.ammo === w.mag) return;
    if (w.reserve <= 0) return;
    this.reloading = true;
    this.reloadTime = w.reload;
    if (audio) audio.reload();
  }

  // Try to fire. Returns a 'shot' descriptor or null.
  tryFire(audio, effects) {
    const w = this.weapons[this.currentWeaponKey];
    if (this.dead) return null;
    if (this.fireCooldown > 0) return null;
    if (this.reloading) return null;

    if (!w.melee && w.ammo <= 0) {
      if (audio) audio.empty();
      this.fireCooldown = 0.25;
      return null;
    }

    this.fireCooldown = 1 / w.rate;
    if (!w.melee) w.ammo -= 1;

    // Aim direction = camera forward
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);

    // Add spread
    if (w.spread > 0) {
      const ang1 = (Math.random() - 0.5) * w.spread * 2;
      const ang2 = (Math.random() - 0.5) * w.spread * 2;
      // Build a basis around dir
      const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
      const up = new THREE.Vector3().crossVectors(right, dir).normalize();
      dir.addScaledVector(right, ang1).addScaledVector(up, ang2).normalize();
    }

    // Recoil + shake
    this.recoilOffset = Math.min(0.4, this.recoilOffset + w.recoil * 6);
    this.pitch -= w.recoil;
    this.shakeAmount = Math.min(0.5, this.shakeAmount + (w.melee ? 0.05 : 0.18));

    // Muzzle position (world)
    let origin;
    let muzzleWorld = null;
    const gun = this.gunMeshes[this.currentWeaponKey];
    if (gun && gun.visible) {
      muzzleWorld = gun.userData.flash.getWorldPosition(new THREE.Vector3());
      origin = muzzleWorld.clone();
    } else {
      // Punch from chest
      origin = this.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    }

    // Effects: muzzle flash visual (the plane on the gun)
    if (gun && gun.visible && gun.userData.flash) {
      const flash = gun.userData.flash;
      flash.material.opacity = 1;
      flash.scale.setScalar(0.8 + Math.random() * 0.7);
      flash.rotation.z = Math.random() * Math.PI * 2;
      // Schedule fade
      flash.userData._t = 0.05;
    }

    if (effects && muzzleWorld) {
      effects.muzzleSmoke(muzzleWorld, dir);
    }

    if (audio) {
      if (w.melee) audio.punch();
      else audio.shoot(this.currentWeaponKey);
    }

    // Trigger melee swing animation
    if (w.melee) this.animator.punch();

    return {
      origin,
      dir,
      damage: w.damage,
      range: w.range,
      melee: !!w.melee,
      headshotMul: 2.0,
    };
  }

  takeDamage(dmg) {
    if (this.dead || this.invuln > 0) return;
    this.hp -= dmg;
    this.invuln = 0.35;
    this.shakeAmount = Math.min(0.6, this.shakeAmount + 0.25);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
    }
  }

  // mouse delta is in pixels
  applyLook(dx, dy, sensitivity = 0.0024) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    this.pitch = Math.max(-1.2, Math.min(0.6, this.pitch));
  }

  // input is { forward, back, left, right, sprint, jump }
  update(dt, input) {
    if (this.invuln > 0) this.invuln -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.reloading) {
      this.reloadTime -= dt;
      if (this.reloadTime <= 0) {
        const w = this.weapons[this.currentWeaponKey];
        const need = w.mag - w.ammo;
        const give = Math.min(need, w.reserve);
        w.ammo += give;
        w.reserve -= give;
        this.reloading = false;
      }
    }

    // Recover recoil-induced flash and pitch slightly
    this.recoilOffset *= Math.max(0, 1 - dt * 8);
    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - this.shakeDecay * dt * 0.05);

    // Fade muzzle flash material
    for (const k of Object.keys(this.gunMeshes)) {
      const f = this.gunMeshes[k].userData.flash;
      if (f && f.material.opacity > 0) {
        f.material.opacity = Math.max(0, f.material.opacity - dt * 18);
      }
    }

    // Movement (relative to yaw, ignoring pitch)
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (input.forward) move.add(fwd);
    if (input.back) move.sub(fwd);
    if (input.right) move.add(right);
    if (input.left) move.sub(right);

    const moving = move.lengthSq() > 0;
    if (moving) move.normalize();

    const baseSpeed = input.sprint ? 7.5 : 4.8;
    const speed = this.dead ? 0 : baseSpeed;
    this.position.x += move.x * speed * dt;
    this.position.z += move.z * speed * dt;

    // Jump
    if (input.jump && this.onGround && !this.dead) {
      this.jumpVel = 6;
      this.onGround = false;
    }
    if (!this.onGround) {
      this.jumpVel -= 18 * dt;
      this.position.y += this.jumpVel * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.jumpVel = 0;
        this.onGround = true;
      }
    }

    // Collide
    this.world.resolveCollision(this.position, this.radius);

    // Place humanoid mesh
    this.humanoid.position.copy(this.position);
    this.humanoid.rotation.y = this.yaw;

    // Animate based on speed
    const speed01 = moving ? (input.sprint ? 1 : 0.6) : 0;
    this.animator.update(dt, speed01);

    // Update camera (third person, behind & slightly above)
    const camDist = 4.2;
    const camHeight = 1.7;
    const camOffset = new THREE.Vector3(0, camHeight, 0);
    const back = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(camDist);

    const desired = this.position.clone().add(camOffset).add(back);

    // Camera collision: pull camera toward player if blocked
    const lookAt = this.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    const camDir = desired.clone().sub(lookAt);
    const camLen = camDir.length();
    camDir.normalize();
    // Test against world meshes via raycaster
    const raycaster = new THREE.Raycaster(lookAt, camDir, 0.1, camLen);
    const hits = raycaster.intersectObjects(this.world.getColliderMeshes(), false);
    let finalLen = camLen;
    if (hits.length) finalLen = Math.max(1.5, hits[0].distance - 0.3);
    const finalCam = lookAt.clone().add(camDir.multiplyScalar(finalLen));

    // Shake
    const sh = this.shakeAmount;
    if (sh > 0.001) {
      finalCam.x += (Math.random() - 0.5) * sh * 0.2;
      finalCam.y += (Math.random() - 0.5) * sh * 0.2;
    }

    this.camera.position.copy(finalCam);

    // Aim point: where the camera looks. We make the body yaw match camera yaw, but
    // the camera itself can pitch independently.
    const aimPoint = lookAt.clone().add(new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch) * 50,
      Math.sin(this.pitch) * 50 + this.recoilOffset * 5,
      -Math.cos(this.yaw) * Math.cos(this.pitch) * 50
    ));
    this.camera.lookAt(aimPoint);
  }

  getCurrentWeapon() {
    return this.weapons[this.currentWeaponKey];
  }
}

import * as THREE from 'three';

// Generic particle pool using a single InstancedMesh per particle type.
class ParticleSystem {
  constructor(scene, geometry, material, max = 200) {
    this.scene = scene;
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);

    this.particles = []; // active
    this.dummy = new THREE.Object3D();
    this._color = new THREE.Color();
  }

  spawn(opts) {
    if (this.particles.length >= this.max) return;
    this.particles.push({
      pos: opts.pos.clone(),
      vel: opts.vel.clone(),
      life: opts.life,
      maxLife: opts.life,
      size: opts.size || 0.1,
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0,
      colorStart: opts.colorStart ? new THREE.Color(opts.colorStart) : null,
      colorEnd: opts.colorEnd ? new THREE.Color(opts.colorEnd) : null,
      rot: Math.random() * Math.PI * 2,
      rotVel: (Math.random() - 0.5) * 4,
    });
  }

  update(dt) {
    const arr = this.particles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); continue; }
      p.vel.y -= p.gravity * dt;
      if (p.drag) {
        const f = Math.max(0, 1 - p.drag * dt);
        p.vel.multiplyScalar(f);
      }
      p.pos.addScaledVector(p.vel, dt);
      p.rot += p.rotVel * dt;
    }

    // Write to instanced matrix
    const count = arr.length;
    this.mesh.count = count;
    for (let i = 0; i < count; i++) {
      const p = arr[i];
      const t = 1 - (p.life / p.maxLife);
      const s = p.size * (1 - t * 0.5);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(0, 0, p.rot);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);

      if (p.colorStart && p.colorEnd && this.mesh.instanceColor) {
        this._color.copy(p.colorStart).lerp(p.colorEnd, t);
        this.mesh.setColorAt(i, this._color);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.tracers = []; // { line, life, maxLife, mat }
    this._tmp = new THREE.Vector3();

    // Blood particles
    const bloodGeo = new THREE.PlaneGeometry(1, 1);
    const bloodMat = new THREE.MeshBasicMaterial({
      color: 0xff2222,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.blood = new ParticleSystem(scene, bloodGeo, bloodMat, 400);

    // Smoke particles
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x666666,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    this.smoke = new ParticleSystem(scene, bloodGeo.clone(), smokeMat, 200);

    // Sparks
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    this.sparks = new ParticleSystem(scene, bloodGeo.clone(), sparkMat, 200);

    // Flash light (reusable)
    this.flashLight = new THREE.PointLight(0xffd24a, 0, 12, 2);
    scene.add(this.flashLight);
    this.flashTimer = 0;
  }

  bloodBurst(pos, normal = new THREE.Vector3(0, 1, 0), amount = 14) {
    for (let i = 0; i < amount; i++) {
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        Math.random() * 4 + 1,
        (Math.random() - 0.5) * 6
      );
      this.blood.spawn({
        pos: pos.clone(),
        vel: v,
        life: 0.6 + Math.random() * 0.5,
        size: 0.18 + Math.random() * 0.18,
        gravity: 9,
        drag: 1.5,
      });
    }
  }

  hitSparks(pos) {
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 5,
        Math.random() * 3,
        (Math.random() - 0.5) * 5
      );
      this.sparks.spawn({
        pos: pos.clone(),
        vel: v,
        life: 0.25 + Math.random() * 0.15,
        size: 0.12,
        gravity: 6,
        drag: 1,
      });
    }
  }

  muzzleSmoke(pos, dir) {
    for (let i = 0; i < 4; i++) {
      const v = dir.clone().multiplyScalar(2 + Math.random() * 1.5);
      v.x += (Math.random() - 0.5) * 1;
      v.y += (Math.random() - 0.5) * 1 + 0.5;
      v.z += (Math.random() - 0.5) * 1;
      this.smoke.spawn({
        pos: pos.clone(),
        vel: v,
        life: 0.5 + Math.random() * 0.4,
        size: 0.4,
        gravity: -1.5,
        drag: 1.5,
      });
    }
    this.flashLight.position.copy(pos);
    this.flashLight.intensity = 8;
    this.flashTimer = 0.06;
  }

  // Bullet tracer line (visible for a few frames)
  tracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.07, maxLife: 0.07, mat });
  }

  update(dt) {
    this.blood.update(dt);
    this.smoke.update(dt);
    this.sparks.update(dt);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flashLight.intensity = 0;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      const k = Math.max(0, t.life / t.maxLife);
      t.mat.opacity = 0.9 * k;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.mat.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}

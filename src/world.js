import * as THREE from 'three';

// ----- Procedural noise helper (deterministic) -----
function pseudoRand(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export const WORLD_SIZE = 220; // half-extent

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // { mesh, box } AABBs for solid props
    this.groundMeshes = [];
    this.build();
  }

  build() {
    this.scene.background = new THREE.Color(0x0a0e14);
    this.scene.fog = new THREE.FogExp2(0x18202c, 0.012);

    this._addLights();
    this._addSky();
    this._addGround();
    this._addBuildings();
    this._addProps();
    this._addStreetLights();
  }

  _addLights() {
    const hemi = new THREE.HemisphereLight(0x6688aa, 0x221a14, 0.55);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd9a8, 0.9);
    sun.position.set(80, 140, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 120;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 400;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Cool fill from opposite side (moonlight)
    const moon = new THREE.DirectionalLight(0x7099ff, 0.25);
    moon.position.set(-80, 100, -60);
    this.scene.add(moon);
  }

  _addSky() {
    // Big inverted sphere for sky gradient
    const geo = new THREE.SphereGeometry(500, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x0b1220) },
        bottomColor: { value: new THREE.Color(0x3a2418) },
        offset: { value: 30 },
        exponent: { value: 0.7 },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(geo, mat));
  }

  _addGround() {
    // Main ground - large plane with vertex displacement for variation
    const size = WORLD_SIZE * 2;
    const seg = 80;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = pseudoRand(Math.floor(x * 0.3), Math.floor(z * 0.3));
      pos.setY(i, (n - 0.5) * 0.8);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a2620,
      roughness: 0.96,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.groundMeshes.push(ground);

    // Road grid (darker strips)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85 });
    for (let i = -2; i <= 2; i++) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(size, 8), roadMat);
      a.rotation.x = -Math.PI / 2;
      a.position.set(0, 0.02, i * 60);
      a.receiveShadow = true;
      this.scene.add(a);

      const b = new THREE.Mesh(new THREE.PlaneGeometry(8, size), roadMat);
      b.rotation.x = -Math.PI / 2;
      b.position.set(i * 60, 0.02, 0);
      b.receiveShadow = true;
      this.scene.add(b);
    }
  }

  _addBuildings() {
    const rng = (seed) => {
      let s = seed;
      return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
    };
    const r = rng(1337);

    const blockSize = 60;
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        // place 1-3 buildings per block, off the road
        const cx = gx * blockSize;
        const cz = gz * blockSize;
        const count = 1 + Math.floor(r() * 3);
        for (let i = 0; i < count; i++) {
          const w = 8 + r() * 14;
          const d = 8 + r() * 14;
          const h = 8 + r() * 26;
          const ox = (r() - 0.5) * (blockSize - 16 - w);
          const oz = (r() - 0.5) * (blockSize - 16 - d);
          const x = cx + ox;
          const z = cz + oz;
          // Skip if too close to origin (player spawn area)
          if (Math.abs(x) < 14 && Math.abs(z) < 14) continue;
          this._addBuilding(x, z, w, d, h, r());
        }
      }
    }

    // Outer walls
    this._addOuterWalls();
  }

  _addBuilding(x, z, w, d, h, hueRand) {
    const tones = [0x3a3a44, 0x4a3a32, 0x2e3a44, 0x4a4030, 0x383040];
    const color = tones[Math.floor(hueRand * tones.length)];

    // Body
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(x, h / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.scene.add(body);
    this._registerCollider(body);

    // Roof slab
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.9 })
    );
    roof.position.set(x, h + 0.3, z);
    roof.castShadow = true;
    this.scene.add(roof);

    // Glowing windows (emissive points)
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x223344,
      emissive: 0xffaa55,
      emissiveIntensity: hueRand > 0.5 ? 1.2 : 0.0,
      roughness: 0.4,
    });
    const cols = Math.max(2, Math.floor(w / 2.2));
    const rows = Math.max(2, Math.floor(h / 2.5));
    for (let cy = 1; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        if (Math.random() < 0.35) continue;
        const wx = -w / 2 + (cx + 0.5) * (w / cols);
        const wy = (cy + 0.2) * (h / rows);
        // front
        const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), winMat);
        wf.position.set(x + wx, wy, z + d / 2 + 0.01);
        this.scene.add(wf);
        // back
        const wb = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), winMat);
        wb.position.set(x + wx, wy, z - d / 2 - 0.01);
        wb.rotation.y = Math.PI;
        this.scene.add(wb);
      }
    }
  }

  _addOuterWalls() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.95 });
    const t = 2;
    const h = 8;
    const s = WORLD_SIZE * 2;
    const sides = [
      { x: 0, z: WORLD_SIZE,  w: s, d: t },
      { x: 0, z: -WORLD_SIZE, w: s, d: t },
      { x: WORLD_SIZE,  z: 0, w: t, d: s },
      { x: -WORLD_SIZE, z: 0, w: t, d: s },
    ];
    for (const s2 of sides) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s2.w, h, s2.d), wallMat);
      m.position.set(s2.x, h / 2, s2.z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      this._registerCollider(m);
    }
  }

  _addProps() {
    // Crates, barrels, cars, dead trees
    for (let i = 0; i < 60; i++) {
      const x = (Math.random() - 0.5) * WORLD_SIZE * 1.8;
      const z = (Math.random() - 0.5) * WORLD_SIZE * 1.8;
      if (Math.abs(x) < 8 && Math.abs(z) < 8) continue;

      const r = Math.random();
      if (r < 0.35) this._crate(x, z);
      else if (r < 0.55) this._barrel(x, z);
      else if (r < 0.75) this._deadTree(x, z);
      else this._car(x, z);
    }
  }

  _crate(x, z) {
    const s = 1.2 + Math.random() * 0.8;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(s, s, s),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.85 })
    );
    mesh.position.set(x, s / 2, z);
    mesh.rotation.y = Math.random() * Math.PI;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this._registerCollider(mesh);
  }

  _barrel(x, z) {
    const g = new THREE.CylinderGeometry(0.55, 0.55, 1.4, 14);
    const mesh = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ color: 0x884030, roughness: 0.7, metalness: 0.3 })
    );
    mesh.position.set(x, 0.7, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this._registerCollider(mesh);
  }

  _deadTree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.4, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 1 })
    );
    trunk.position.set(x, 2, z);
    trunk.castShadow = true;
    this.scene.add(trunk);
    this._registerCollider(trunk);

    // Branches
    const bMat = new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 1 });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 1.5, 6), bMat);
      b.position.set(x, 3 + i * 0.2, z);
      b.rotation.z = (i / 4) * Math.PI * 2 + Math.PI / 4;
      b.rotation.y = Math.random() * Math.PI;
      b.castShadow = true;
      this.scene.add(b);
    }
  }

  _car(x, z) {
    const group = new THREE.Group();
    const colors = [0x551515, 0x152544, 0x2c2c2c, 0x4a4a4a, 0x553300];
    const color = colors[Math.floor(Math.random() * colors.length)];

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 1.0, 2.0),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.5 })
    );
    body.position.y = 0.7;
    body.castShadow = true; body.receiveShadow = true;
    group.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.9, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, metalness: 0.4 })
    );
    cabin.position.set(-0.1, 1.65, 0);
    cabin.castShadow = true;
    group.add(cabin);

    // Wheels
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 });
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wPos = [[1.5, 0.45, 1], [1.5, 0.45, -1], [-1.5, 0.45, 1], [-1.5, 0.45, -1]];
    for (const p of wPos) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(p[0], p[1], p[2]);
      group.add(w);
    }

    group.position.set(x, 0, z);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);

    // Use body as the collider
    body.position.copy(group.position).add(new THREE.Vector3(0, 0.7, 0));
    const collider = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 2.2, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    collider.position.copy(group.position).setY(1.1);
    collider.rotation.y = group.rotation.y;
    this.scene.add(collider);
    this._registerCollider(collider);
  }

  _addStreetLights() {
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        if (gx === 0 && gz === 0) continue;
        const x = gx * 60 + 20;
        const z = gz * 60 + 20;
        this._streetLight(x, z);
      }
    }
  }

  _streetLight(x, z) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.6, metalness: 0.7 })
    );
    pole.position.set(x, 3, z);
    pole.castShadow = true;
    this.scene.add(pole);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x222226, metalness: 0.7 })
    );
    arm.position.set(x + 0.75, 5.9, z);
    this.scene.add(arm);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.2, 0.5),
      new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: 0xffcc55,
        emissiveIntensity: 1.4,
      })
    );
    head.position.set(x + 1.4, 5.85, z);
    this.scene.add(head);

    const pl = new THREE.PointLight(0xffaa55, 0.9, 16, 2);
    pl.position.set(x + 1.4, 5.5, z);
    this.scene.add(pl);
  }

  _registerCollider(mesh) {
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    this.colliders.push({ mesh, box });
  }

  // Resolve circular-vs-AABB collisions for a moving entity.
  // pos: THREE.Vector3 (will be mutated). radius: number.
  resolveCollision(pos, radius) {
    for (const c of this.colliders) {
      const b = c.box;
      // Find closest point on box to circle center (in XZ).
      const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2) || 0.0001;
        const push = (radius - d);
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }
    // Keep inside outer walls
    const limit = WORLD_SIZE - 2;
    pos.x = Math.max(-limit, Math.min(limit, pos.x));
    pos.z = Math.max(-limit, Math.min(limit, pos.z));
  }

  // Is point inside any collider AABB (used by raycasts via three's mesh raycast normally — kept for utility)
  isBlocked(point) {
    for (const c of this.colliders) {
      if (c.box.containsPoint(point)) return true;
    }
    return false;
  }

  getColliderMeshes() {
    return this.colliders.map(c => c.mesh).concat(this.groundMeshes);
  }
}

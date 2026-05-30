import * as THREE from 'three';

// Build a simple but expressive 3D humanoid using primitives, plus
// a skeleton of bone-like pivots so we can animate limbs procedurally.
// Returns a group with named parts on `.parts`.
export function buildHumanoid({
  skin = 0xddc2a3,
  shirt = 0x2c5fa0,
  pants = 0x222227,
  shoes = 0x111111,
  hair = 0x231b13,
  scale = 1,
} = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const matSkin = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.9 });
  const matShirt = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.85 });
  const matPants = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.9 });
  const matShoes = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.85 });
  const matHair = new THREE.MeshStandardMaterial({ color: hair, roughness: 1 });

  // Torso (centered at hips ~ y=1.0)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.42), matShirt);
  torso.position.y = 1.35;
  torso.castShadow = true;
  group.add(torso);

  // Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.45), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  belt.position.y = 0.92;
  belt.castShadow = true;
  group.add(belt);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.85, 0);
  group.add(headPivot);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), matSkin);
  head.castShadow = true;
  headPivot.add(head);

  // Hair cap
  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.44), matHair);
  hairMesh.position.y = 0.18;
  headPivot.add(hairMesh);

  // Eyes (emissive for readability)
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 0.2 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeMat);
  eyeL.position.set(-0.09, 0.02, 0.215);
  headPivot.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  headPivot.add(eyeR);

  // Arms — pivots at shoulders
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.42, 1.7, 0);
  group.add(armLPivot);
  const upperArmL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), matShirt);
  upperArmL.position.y = -0.25;
  upperArmL.castShadow = true;
  armLPivot.add(upperArmL);
  const lowerArmLPivot = new THREE.Group();
  lowerArmLPivot.position.y = -0.5;
  armLPivot.add(lowerArmLPivot);
  const lowerArmL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), matSkin);
  lowerArmL.position.y = -0.25;
  lowerArmL.castShadow = true;
  lowerArmLPivot.add(lowerArmL);
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), matSkin);
  handL.position.y = -0.55;
  lowerArmLPivot.add(handL);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.42, 1.7, 0);
  group.add(armRPivot);
  const upperArmR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), matShirt);
  upperArmR.position.y = -0.25;
  upperArmR.castShadow = true;
  armRPivot.add(upperArmR);
  const lowerArmRPivot = new THREE.Group();
  lowerArmRPivot.position.y = -0.5;
  armRPivot.add(lowerArmRPivot);
  const lowerArmR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), matSkin);
  lowerArmR.position.y = -0.25;
  lowerArmR.castShadow = true;
  lowerArmRPivot.add(lowerArmR);
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), matSkin);
  handR.position.y = -0.55;
  lowerArmRPivot.add(handR);

  // Legs — pivots at hips
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.18, 0.88, 0);
  group.add(legLPivot);
  const upperLegL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.24), matPants);
  upperLegL.position.y = -0.25;
  upperLegL.castShadow = true;
  legLPivot.add(upperLegL);
  const lowerLegLPivot = new THREE.Group();
  lowerLegLPivot.position.y = -0.5;
  legLPivot.add(lowerLegLPivot);
  const lowerLegL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), matPants);
  lowerLegL.position.y = -0.25;
  lowerLegL.castShadow = true;
  lowerLegLPivot.add(lowerLegL);
  const footL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.36), matShoes);
  footL.position.set(0, -0.55, 0.06);
  lowerLegLPivot.add(footL);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.18, 0.88, 0);
  group.add(legRPivot);
  const upperLegR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.24), matPants);
  upperLegR.position.y = -0.25;
  upperLegR.castShadow = true;
  legRPivot.add(upperLegR);
  const lowerLegRPivot = new THREE.Group();
  lowerLegRPivot.position.y = -0.5;
  legRPivot.add(lowerLegRPivot);
  const lowerLegR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), matPants);
  lowerLegR.position.y = -0.25;
  lowerLegR.castShadow = true;
  lowerLegRPivot.add(lowerLegR);
  const footR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.36), matShoes);
  footR.position.set(0, -0.55, 0.06);
  lowerLegRPivot.add(footR);

  group.parts = {
    torso, headPivot, belt,
    armL: armLPivot, armR: armRPivot,
    forearmL: lowerArmLPivot, forearmR: lowerArmRPivot,
    handL, handR,
    legL: legLPivot, legR: legRPivot,
    shinL: lowerLegLPivot, shinR: lowerLegRPivot,
  };

  return group;
}

// Procedural locomotion / weapon-hold poses
export class HumanoidAnimator {
  constructor(humanoid) {
    this.h = humanoid;
    this.t = 0;
    this.pose = 'idle';
    this.speed = 0;
    this.holdWeapon = true;
    this.punchT = 0; // 0..1
  }

  setPose(pose) { this.pose = pose; }

  punch() {
    if (this.punchT <= 0) this.punchT = 1;
  }

  update(dt, speed01) {
    this.t += dt;
    const p = this.h.parts;
    this.speed = speed01;

    // Run cycle
    const stride = 8 + speed01 * 6;
    const swing = 0.4 + speed01 * 0.9;
    const phase = this.t * stride;
    const s = Math.sin(phase);
    const sOff = Math.sin(phase + Math.PI);

    // Legs
    p.legL.rotation.x = s * swing * (speed01 * 0.95 + 0.05);
    p.legR.rotation.x = sOff * swing * (speed01 * 0.95 + 0.05);
    p.shinL.rotation.x = Math.max(0, -s) * 0.7 * speed01;
    p.shinR.rotation.x = Math.max(0, -sOff) * 0.7 * speed01;

    // Arms
    if (this.holdWeapon) {
      // Both hands forward in shooting stance, with subtle bob
      const bob = Math.sin(this.t * 4) * 0.03 * (0.5 + speed01);
      p.armR.rotation.x = -1.4 + bob;
      p.armR.rotation.y = -0.15;
      p.armR.rotation.z = 0.05;
      p.forearmR.rotation.x = -0.3;
      p.armL.rotation.x = -1.2 + bob * 0.6;
      p.armL.rotation.y = 0.35;
      p.armL.rotation.z = -0.1;
      p.forearmL.rotation.x = -0.6;
    } else {
      // Free swing
      p.armL.rotation.x = sOff * swing * 0.9 * (0.4 + speed01);
      p.armR.rotation.x = s * swing * 0.9 * (0.4 + speed01);
      p.forearmL.rotation.x = -0.2;
      p.forearmR.rotation.x = -0.2;
      p.armL.rotation.y = 0;
      p.armR.rotation.y = 0;
      p.armL.rotation.z = 0;
      p.armR.rotation.z = 0;
    }

    // Punch overrides right arm briefly
    if (this.punchT > 0) {
      const k = this.punchT;
      // attack curve
      const ext = Math.sin((1 - k) * Math.PI);
      p.armR.rotation.x = -1.6 - ext * 0.6;
      p.armR.rotation.y = -0.05;
      p.forearmR.rotation.x = -0.2 + ext * 0.4;
      this.punchT = Math.max(0, this.punchT - dt * 4.0);
    }

    // Vertical body bob while running
    p.torso.position.y = 1.35 + Math.abs(s) * 0.04 * speed01;
  }
}

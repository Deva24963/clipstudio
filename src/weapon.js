import * as THREE from 'three';

// Visual gun model attached to the player's right hand area.
export function buildRifle() {
  const g = new THREE.Group();

  const matBody = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.5, metalness: 0.6 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.4, metalness: 0.7 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x3a2515, roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.8), matBody);
  g.add(body);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), matAccent);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04, 0.6);
  g.add(barrel);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.12), matWood);
  grip.position.set(0, -0.18, -0.18);
  grip.rotation.x = -0.2;
  g.add(grip);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.34), matWood);
  stock.position.set(0, 0.0, -0.5);
  g.add(stock);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.14), matAccent);
  mag.position.set(0, -0.18, 0.05);
  g.add(mag);

  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.18), matAccent);
  sight.position.set(0, 0.13, 0.1);
  g.add(sight);

  // Muzzle flash placeholder
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0 });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), flashMat);
  flash.position.set(0, 0.04, 0.98);
  flash.userData.type = 'flash';
  g.add(flash);

  // Point at -Z by default in three; we keep barrel along +Z for gun look. We will rotate parent to aim.
  g.userData.muzzleOffset = new THREE.Vector3(0, 0.04, 0.98);
  g.userData.flash = flash;
  return g;
}

export function buildPistol() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.4, metalness: 0.7 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.85 });

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.34), mat);
  g.add(slide);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), mat);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.0, 0.0);
  g.add(barrel);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.12), grip);
  handle.position.set(0, -0.16, -0.05);
  handle.rotation.x = -0.2;
  g.add(handle);

  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0 });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), flashMat);
  flash.position.set(0, 0, 0.22);
  g.add(flash);

  g.userData.muzzleOffset = new THREE.Vector3(0, 0, 0.22);
  g.userData.flash = flash;
  return g;
}

// Weapon definitions: damage, fire rate (rounds/sec), spread (radians), magazine, reserve,
// reload time (sec), recoil amount, full auto, range
export const WEAPONS = {
  rifle: {
    name: 'RIFLE',
    damage: 24,
    rate: 9,
    spread: 0.018,
    mag: 30,
    reserveStart: 90,
    reload: 1.6,
    recoil: 0.025,
    auto: true,
    range: 200,
    sound: 'rifle',
    build: buildRifle,
  },
  pistol: {
    name: 'PISTOL',
    damage: 18,
    rate: 4.5,
    spread: 0.012,
    mag: 12,
    reserveStart: 60,
    reload: 1.1,
    recoil: 0.018,
    auto: false,
    range: 120,
    sound: 'pistol',
    build: buildPistol,
  },
  melee: {
    name: 'FISTS',
    damage: 35,
    rate: 2.2,
    spread: 0,
    mag: Infinity,
    reserveStart: Infinity,
    reload: 0,
    recoil: 0,
    auto: false,
    range: 2.2,
    sound: 'punch',
    build: null, // no model — uses fists
    melee: true,
  },
};

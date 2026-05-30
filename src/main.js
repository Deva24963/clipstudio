import * as THREE from 'three';
import { World, WORLD_SIZE } from './world.js';
import { Player } from './player.js';
import { Zombie, intersectZombie } from './zombie.js';
import { Effects } from './effects.js';
import { Audio } from './audio.js';

// ---------- DOM ----------
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const playBtn = document.getElementById('play-btn');
const restartBtn = document.getElementById('restart-btn');
const hud = document.getElementById('hud');
const loading = document.getElementById('loading');

const elWave = document.getElementById('wave-value');
const elScore = document.getElementById('score-value');
const elKills = document.getElementById('kills-value');
const elZombies = document.getElementById('zombies-value');
const elHealthFill = document.getElementById('health-fill');
const elHealthText = document.getElementById('health-text');
const elAmmoText = document.getElementById('ammo-text');
const elWeaponName = document.getElementById('weapon-name');
const elKillFeed = document.getElementById('kill-feed');
const elHitMarker = document.getElementById('hit-marker');
const elDamageVignette = document.getElementById('damage-vignette');
const elGoWave = document.getElementById('go-wave');
const elGoKills = document.getElementById('go-kills');
const elGoScore = document.getElementById('go-score');
const minimap = document.getElementById('minimap');
const mmCtx = minimap.getContext('2d');
minimap.width = 180; minimap.height = 180;

const canvas = document.getElementById('game-canvas');

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(0, 5, 8);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Game state ----------
let world, player, effects, audio;
let zombies = [];
let wave = 1;
let kills = 0;
let score = 0;
let waveActive = false;
let waveCountdown = 3;
let zombiesToSpawn = 0;
let spawnTimer = 0;

const input = {
  forward: false, back: false, left: false, right: false,
  sprint: false, jump: false, fire: false,
};

let pointerLocked = false;

function setHud(visible) {
  hud.classList.toggle('hidden', !visible);
}

function init() {
  // Clear any previous run
  while (scene.children.length > 0) scene.remove(scene.children[0]);
  zombies = [];
  wave = 1; kills = 0; score = 0;
  waveActive = false; waveCountdown = 2.5; zombiesToSpawn = 0; spawnTimer = 0;

  audio = audio || new Audio();
  effects = new Effects(scene);
  world = new World(scene);
  player = new Player(scene, camera, world);

  loading.classList.add('hidden');
  setHud(true);
  updateHud();
  flashKillFeed('SURVIVE THE NIGHT');
}

// ---------- Pointer lock & input ----------
function requestLock() {
  if (canvas.requestPointerLock) canvas.requestPointerLock();
}

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
});

canvas.addEventListener('click', () => {
  if (!pointerLocked && hud && !hud.classList.contains('hidden') && !player?.dead) requestLock();
});

document.addEventListener('mousemove', (e) => {
  if (!pointerLocked || !player) return;
  player.applyLook(e.movementX || 0, e.movementY || 0);
});

document.addEventListener('mousedown', (e) => {
  if (e.button === 0) input.fire = true;
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) input.fire = false;
});

document.addEventListener('keydown', (e) => {
  if (!player) return;
  switch (e.code) {
    case 'KeyW': input.forward = true; break;
    case 'KeyS': input.back = true; break;
    case 'KeyA': input.left = true; break;
    case 'KeyD': input.right = true; break;
    case 'ShiftLeft': case 'ShiftRight': input.sprint = true; break;
    case 'Space': input.jump = true; break;
    case 'KeyR': player.startReload(audio); break;
    case 'KeyF': // melee punch (quick action while keeping current gun is messy — we just trigger melee weapon swap+fire)
      // Quick melee: temporarily switch to melee, fire, switch back
      quickMelee();
      break;
    case 'Digit1': player.switchWeapon('rifle'); updateHud(); break;
    case 'Digit2': player.switchWeapon('pistol'); updateHud(); break;
    case 'Digit3': player.switchWeapon('melee'); updateHud(); break;
  }
});
document.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': input.forward = false; break;
    case 'KeyS': input.back = false; break;
    case 'KeyA': input.left = false; break;
    case 'KeyD': input.right = false; break;
    case 'ShiftLeft': case 'ShiftRight': input.sprint = false; break;
    case 'Space': input.jump = false; break;
  }
});

function quickMelee() {
  if (!player || player.dead) return;
  const prev = player.currentWeaponKey;
  player.switchWeapon('melee');
  performShot();
  player.switchWeapon(prev);
  updateHud();
}

// ---------- Combat ----------
function performShot() {
  if (!player) return;
  const shot = player.tryFire(audio, effects);
  if (!shot) return;

  // Find first zombie hit (sphere intersection) and limit by world ray hit distance
  // World ray test
  const origin = shot.origin.clone();
  const dir = shot.dir.clone().normalize();

  const worldRay = new THREE.Raycaster(origin, dir, 0, shot.range);
  const wallHits = worldRay.intersectObjects(world.getColliderMeshes(), false);
  let maxDist = shot.range;
  let wallPoint = null;
  if (wallHits.length) { maxDist = wallHits[0].distance; wallPoint = wallHits[0].point; }

  // Best zombie hit
  let bestZ = null;
  for (const z of zombies) {
    if (z.dead) continue;
    const hit = intersectZombie(z, origin, dir, maxDist);
    if (hit && (!bestZ || hit.t < bestZ.hit.t)) bestZ = { z, hit };
  }

  // Tracer (skip for melee)
  if (!shot.melee) {
    const tracerEnd = bestZ
      ? bestZ.hit.point
      : (wallPoint || origin.clone().addScaledVector(dir, Math.min(80, shot.range)));
    effects.tracer(origin, tracerEnd);
  }

  if (bestZ) {
    const dmg = bestZ.hit.headshot ? shot.damage * shot.headshotMul : shot.damage;
    const killed = bestZ.z.takeDamage(dmg);
    effects.bloodBurst(bestZ.hit.point, dir.clone().negate(), bestZ.hit.headshot ? 22 : 12);
    showHitMarker(bestZ.hit.headshot);
    audio.hit();
    if (killed) {
      kills += 1;
      score += bestZ.hit.headshot ? 150 : 100;
      flashKillFeed(bestZ.hit.headshot ? 'HEADSHOT +150' : 'KILL +100');
    }
  } else if (wallPoint) {
    effects.hitSparks(wallPoint);
  }

  updateHud();
}

function showHitMarker(headshot) {
  elHitMarker.style.background = headshot
    ? 'linear-gradient(45deg, transparent 47%, #ff3838 47%, #ff3838 53%, transparent 53%), linear-gradient(-45deg, transparent 47%, #ff3838 47%, #ff3838 53%, transparent 53%)'
    : 'linear-gradient(45deg, transparent 47%, #fff 47%, #fff 53%, transparent 53%), linear-gradient(-45deg, transparent 47%, #fff 47%, #fff 53%, transparent 53%)';
  elHitMarker.classList.add('show');
  clearTimeout(showHitMarker._t);
  showHitMarker._t = setTimeout(() => elHitMarker.classList.remove('show'), 140);
}

function flashKillFeed(text) {
  const item = document.createElement('div');
  item.className = 'kf-item';
  item.textContent = text;
  elKillFeed.appendChild(item);
  setTimeout(() => item.remove(), 2300);
}

// ---------- Wave system ----------
function startWave(n) {
  zombiesToSpawn = 4 + Math.floor(n * 2.4);
  waveActive = true;
  spawnTimer = 0;
  flashKillFeed(`WAVE ${n} INCOMING`);
}

function tickWave(dt) {
  if (!waveActive) {
    waveCountdown -= dt;
    if (waveCountdown <= 0 && zombies.length === 0) {
      startWave(wave);
    }
    return;
  }

  if (zombiesToSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnZombie();
      zombiesToSpawn -= 1;
      spawnTimer = 0.4 + Math.random() * 0.6 - Math.min(0.4, wave * 0.03);
    }
  }

  if (zombiesToSpawn === 0 && zombies.every(z => z.dead)) {
    waveActive = false;
    waveCountdown = 4;
    wave += 1;
    score += 250 + wave * 50;
    flashKillFeed(`WAVE CLEAR  +${250 + wave * 50}`);
    updateHud();
  }
}

function spawnZombie() {
  // Spawn at edge of map, but choose a side away from buildings
  const angle = Math.random() * Math.PI * 2;
  const r = WORLD_SIZE - 8;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;

  const isRunner = wave >= 3 && Math.random() < Math.min(0.5, 0.1 + wave * 0.04);
  const hp = (40 + wave * 8) * (isRunner ? 0.7 : 1.2);
  const speed = isRunner ? 4.6 + wave * 0.05 : 2.2 + wave * 0.05;
  const damage = isRunner ? 10 + wave : 12 + wave;

  const z2 = new Zombie(scene, world, { hp, speed, damage, runner: isRunner });
  z2.setPosition(x, z);
  zombies.push(z2);
}

// ---------- HUD ----------
function updateHud() {
  if (!player) return;
  elWave.textContent = wave;
  elScore.textContent = score;
  elKills.textContent = kills;
  elZombies.textContent = zombies.filter(z => !z.dead).length;

  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  elHealthFill.style.width = hpPct + '%';
  elHealthText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

  const w = player.getCurrentWeapon();
  elWeaponName.textContent = w.name + (player.reloading ? '  (RELOADING…)' : '');
  if (w.melee) elAmmoText.textContent = '∞';
  else elAmmoText.textContent = `${w.ammo} / ${w.reserve}`;
}

// ---------- Minimap ----------
function drawMinimap() {
  const c = mmCtx;
  const W = minimap.width, H = minimap.height;
  c.clearRect(0, 0, W, H);

  // Background
  c.fillStyle = 'rgba(10, 10, 14, 0.85)';
  c.beginPath();
  c.arc(W / 2, H / 2, W / 2 - 1, 0, Math.PI * 2);
  c.fill();

  // Map scale
  const scale = (W / 2 - 6) / WORLD_SIZE;
  const cx = W / 2, cy = H / 2;
  const ox = -player.position.x;
  const oz = -player.position.z;

  c.save();
  c.translate(cx, cy);
  c.rotate(-player.yaw + Math.PI); // align so forward is up

  // Draw colliders as faint rectangles
  c.fillStyle = 'rgba(255,255,255,0.12)';
  for (const col of world.colliders) {
    const b = col.box;
    const w = (b.max.x - b.min.x) * scale;
    const h = (b.max.z - b.min.z) * scale;
    const px = ((b.min.x + b.max.x) / 2 + ox) * scale;
    const py = ((b.min.z + b.max.z) / 2 + oz) * scale;
    c.fillRect(px - w / 2, py - h / 2, w, h);
  }

  // Zombies
  for (const z of zombies) {
    if (z.dead) continue;
    const px = (z.group.position.x + ox) * scale;
    const py = (z.group.position.z + oz) * scale;
    c.fillStyle = '#ff3838';
    c.beginPath();
    c.arc(px, py, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();

  // Player marker (always center, pointing up)
  c.fillStyle = '#ffd24a';
  c.beginPath();
  c.moveTo(cx, cy - 6);
  c.lineTo(cx - 4, cy + 4);
  c.lineTo(cx + 4, cy + 4);
  c.closePath();
  c.fill();

  // Border
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(W / 2, H / 2, W / 2 - 1, 0, Math.PI * 2);
  c.stroke();
}

// ---------- Game loop ----------
const clock = new THREE.Clock();
let lastDamageHp = 100;

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());

  if (player) {
    // Continuous fire if held & weapon is auto
    if (input.fire && pointerLocked && !player.dead) {
      const w = player.getCurrentWeapon();
      if (w.auto || (player.fireCooldown <= 0 && !player._wasFiringEdge)) {
        if (w.auto) performShot();
        else if (!player._wasFiringEdge) performShot();
      }
      player._wasFiringEdge = true;
    } else {
      player._wasFiringEdge = false;
    }

    player.update(dt, input);

    // Zombies
    let aliveCount = 0;
    for (let i = zombies.length - 1; i >= 0; i--) {
      const remove = zombies[i].update(dt, player);
      if (remove) zombies.splice(i, 1);
      else if (!zombies[i].dead) aliveCount++;
    }

    // Random growls
    if (Math.random() < 0.012 && aliveCount > 0) audio.zombieGrowl();

    tickWave(dt);
    effects.update(dt);
    updateHud();
    drawMinimap();

    // Damage feedback vignette
    if (player.hp < lastDamageHp - 0.5) {
      elDamageVignette.classList.add('show');
      setTimeout(() => elDamageVignette.classList.remove('show'), 220);
    }
    lastDamageHp = player.hp;

    // Game over
    if (player.dead && !gameOverScreen.classList.contains('shown')) {
      gameOverScreen.classList.remove('hidden');
      gameOverScreen.classList.add('shown');
      elGoWave.textContent = wave;
      elGoKills.textContent = kills;
      elGoScore.textContent = score;
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  renderer.render(scene, camera);
}

// ---------- Boot ----------
playBtn.addEventListener('click', () => {
  if (audio) {
    audio.init();
    audio.resume();
  } else {
    audio = new Audio(); audio.init();
  }
  startScreen.classList.add('hidden');
  init();
  // Click on canvas to lock pointer
  setTimeout(() => requestLock(), 50);
});

restartBtn.addEventListener('click', () => {
  gameOverScreen.classList.add('hidden');
  gameOverScreen.classList.remove('shown');
  init();
  setTimeout(() => requestLock(), 50);
});

// Hide loading after small delay (assets are procedural)
setTimeout(() => loading.classList.add('hidden'), 200);

loop();

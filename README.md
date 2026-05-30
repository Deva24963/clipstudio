# DEAD ZONE — 3D Zombie Shooter

A browser-based 3D third-person zombie shooter built with [Three.js](https://threejs.org/). Survive endless waves of undead in a procedurally-built city map.

> Pure HTML + ES Modules. **No build step**, no install — just open `index.html` from a local web server.

![type: game](https://img.shields.io/badge/type-3D%20game-red) ![tech: three.js](https://img.shields.io/badge/three.js-0.160-blue) ![no build](https://img.shields.io/badge/build-none-green)

## Features

- **3D third-person character** built from rigged primitives with procedural run / sprint / shoot / punch animations
- **3D map** with city blocks, buildings (with glowing windows), walls, cars, barrels, crates, dead trees, street lights, fog, and dynamic shadows
- **Three weapons** — Rifle (full-auto), Pistol (semi), Fists (melee). Each with its own damage, fire rate, spread, recoil, mag size, reload
- **Zombie AI** — they path toward you, swing on contact, two types (shamblers + faster runners on later waves), per-zombie health bars, ragdoll-flop death
- **Wave system** — escalating count, speed and damage; wave clear bonuses
- **Effects** — muzzle flash + smoke, bullet tracers, blood bursts, hit sparks, point-light flash, screen shake, damage vignette, hit markers (white / red for headshots)
- **HUD** — wave / score / kills / zombies counter, health bar, ammo, kill feed, animated crosshair, circular minimap with rotating compass and live zombie blips
- **Synthesized SFX** via WebAudio (no audio files shipped) — gunshots, punches, hits, zombie growls, reload clicks, dry-fire

## Controls

| Key            | Action                       |
| -------------- | ---------------------------- |
| `WASD`         | Move                         |
| `Mouse`        | Aim                          |
| `Left Click`   | Shoot (hold for full-auto)   |
| `Shift`        | Sprint                       |
| `Space`        | Jump                         |
| `R`            | Reload                       |
| `F`            | Quick melee punch            |
| `1` / `2` / `3`| Rifle / Pistol / Fists       |
| `Esc`          | Release mouse                |

## Run it locally

You need a tiny static server because ES modules and `importmap` won't load over `file://`.

```bash
# Python 3
python3 -m http.server 8080

# or Node
npx serve .
```

Then open <http://localhost:8080>.

## Project layout

```
index.html        Page shell, HUD, start / game-over screens
styles.css        All UI styling
src/main.js       Game loop, input, HUD, wave system, hit detection
src/world.js      Terrain, sky, fog, lighting, buildings, props, colliders
src/character.js  Reusable humanoid mesh + procedural animator
src/player.js     Player controller, third-person camera, weapon mounting
src/weapon.js     Gun models + weapon stat definitions
src/zombie.js     Zombie class, AI, hit-test sphere capsule
src/effects.js    Particle systems (blood, smoke, sparks), tracers, flash
src/audio.js      WebAudio-synthesized sound effects
```

## Notes & honest caveats

This is a fully playable 3D shooter, but it is **not** a Free Fire clone — that scale of game requires multi-GB asset pipelines, networked multiplayer, anti-cheat, and a full studio. What you have here is a single-player offline survival shooter built from primitives + procedural animation, designed to fit in a browser tab and run on a laptop. Everything is original code; no third-party assets are required.

Ideas to extend:

- Drop-in `GLTF` characters / weapons via `GLTFLoader`
- Pickups (med-kits, ammo crates, weapon swaps)
- Boss zombie every 5 waves
- Mobile touch controls
- WebSocket multiplayer co-op

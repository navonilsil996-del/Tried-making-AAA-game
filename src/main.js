import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { NoirAudio } from './audio.js';
import { KolkataWorld } from './world.js';
import { WetTrackSystem } from './tracks.js';
import { DetectivePlayer } from './player.js';
import { NoirMotorcycle } from './vehicle.js';
import { MinigameController } from './minigames.js';
import { NoirHUD } from './hud.js';

// Register Service Worker for GitHub Pages PWA
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070a12);
scene.fog = new THREE.FogExp2(0x090d17, 0.0175);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 220);
scene.add(camera);

// Post-processing Composer (Noir Bloom for RTX 2050/3050)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42, // strength
  0.55, // radius
  0.72  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Ambient moonlight & monsoon sky bounce
const hemiLight = new THREE.HemisphereLight(0x3a4d75, 0x0c0e14, 0.72);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0x6e8ec4, 0.85);
moonLight.position.set(-45, 75, 35);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.near = 10;
moonLight.shadow.camera.far = 180;
const d = 65;
moonLight.shadow.camera.left = -d;
moonLight.shadow.camera.right = d;
moonLight.shadow.camera.top = d;
moonLight.shadow.camera.bottom = -d;
scene.add(moonLight);

// Core Systems
const audio = new NoirAudio();
const world = new KolkataWorld(scene);
const tracks = new WetTrackSystem(scene);
const player = new DetectivePlayer(scene, camera, audio, tracks);
const bike = new NoirMotorcycle(scene, audio, tracks);
const minigames = new MinigameController(audio);
const hud = new NoirHUD();

await Promise.all([player.initModels(), bike.initModel()]);

// Game State
let started = false;
let paused = false;
let docOpen = false;
let useBloom = true;
let mouseSensitivity = 1.0;
let gameMinutes = 23 * 60; // 11:00 PM
let thunderTimer = 14;
const keys = {};

// Story Progression Flags (Act 1 Milestone 1)
const story = {
  readWarrant: false,
  cellUnlocked: false,
  gearRecovered: false,
  rodeBike: false
};

function applyQuality(preset) {
  if (preset === 'high') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    useBloom = true;
    world.setRainDensity(2600);
  } else if (preset === 'medium') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    useBloom = false;
    world.setRainDensity(1500);
  } else {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    useBloom = false;
    world.setRainDensity(700);
  }
}

function formatClock(totalMins) {
  const m = Math.floor(totalMins) % (24 * 60);
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;
}

function openDoc(title, body) {
  docOpen = true;
  document.getElementById('doc-title').textContent = title;
  document.getElementById('doc-body').textContent = body;
  document.getElementById('doc-modal').classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeDoc() {
  docOpen = false;
  document.getElementById('doc-modal').classList.add('hidden');
  if (started && !paused && !minigames.active) canvas.requestPointerLock();
}

// UI Bindings
const titleScreen = document.getElementById('title-screen');
const pauseMenu = document.getElementById('pause-menu');
const selectQuality = document.getElementById('select-quality');
const pauseQuality = document.getElementById('pause-quality');

document.getElementById('btn-start').addEventListener('click', () => {
  audio.init();
  applyQuality(selectQuality.value);
  pauseQuality.value = selectQuality.value;
  titleScreen.classList.add('hidden');
  hud.show();
  started = true;
  paused = false;
  canvas.requestPointerLock();
  const intro = '11:00 PM. Presidency Lockup, Cell 4. Someone pre-signed my arrest warrant before the ruby was even stolen. Check the cot.';
  hud.showSubtitle(intro, 7.5);
  audio.speak(intro);
});

document.getElementById('btn-resume').addEventListener('click', () => {
  paused = false;
  pauseMenu.classList.add('hidden');
  canvas.requestPointerLock();
});

document.getElementById('btn-respawn-bike').addEventListener('click', () => {
  if (!world.isIndoor(player.pos)) {
    bike.respawnNear(player.pos, player.yaw);
    hud.showSubtitle('Motorcycle parked in the alley ahead.', 3.0);
  } else {
    hud.showSubtitle('Step outside Presidency Lockup to call your motorcycle.', 3.0);
  }
  paused = false;
  pauseMenu.classList.add('hidden');
  canvas.requestPointerLock();
});

document.getElementById('sens-slider').addEventListener('input', (e) => {
  mouseSensitivity = parseFloat(e.target.value);
  document.getElementById('sens-val').textContent = mouseSensitivity.toFixed(1);
});

pauseQuality.addEventListener('change', (e) => applyQuality(e.target.value));
document.getElementById('voice-toggle').addEventListener('change', (e) => {
  audio.voiceEnabled = e.target.checked;
});
document.getElementById('doc-close').addEventListener('click', closeDoc);

canvas.addEventListener('click', () => {
  if (started && !paused && !minigames.active && !docOpen) {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    } else {
      player.fireGlock();
    }
  }
});

document.addEventListener('pointerlockchange', () => {
  if (started && document.pointerLockElement !== canvas && !minigames.active && !docOpen) {
    paused = true;
    pauseMenu.classList.remove('hidden');
  }
});

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || paused || minigames.active || docOpen) return;
  if (player.onBike) return;
  const sens = 0.0022 * mouseSensitivity;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - e.movementY * sens));
});

function findNearestInteractable() {
  if (player.onBike) return { type: 'dismount', label: 'Dismount Motorcycle' };

  // Check motorcycle proximity
  if (player.pos.distanceTo(bike.pos) < 2.8) {
    return {
      type: 'bike',
      label: bike.hotwired ? 'Ride Noir Motorcycle' : 'Hotwire & Kick-Start Motorcycle'
    };
  }

  let best = null;
  let bestDist = Infinity;
  for (const item of world.interactables) {
    if (item.done) continue;
    const dist = player.pos.distanceTo(item.pos);
    if (dist < item.radius && dist < bestDist) {
      best = item;
      bestDist = dist;
    }
  }
  return best;
}

function handleInteract() {
  if (docOpen) {
    closeDoc();
    return;
  }
  const target = findNearestInteractable();
  if (!target) return;

  if (target.type === 'warrant') {
    story.readWarrant = true;
    openDoc(
      'PRE-SIGNED ARREST WARRANT — CASE #409',
      'Signed by: Deputy Commissioner Office, 9:40 PM.\nIncident Time of Heritage Vault Heist: 10:18 PM.\n\nANOMALY: This warrant was stamped 38 minutes BEFORE the Sovereign Star Ruby disappeared.\nSomeone inside Lalbazar wanted me off the board tonight.'
    );
    hud.setObjective('Pick the Cell 4 iron latch [E] to escape during the blackout.');
  } else if (target.type === 'lockpick') {
    minigames.startLockpick(() => {
      target.done = true;
      story.cellUnlocked = true;
      world.openCellGate();
      audio.playGateCreak();
      const line = 'Latch is clear. Grab my service Glock from the duty desk and get into the rain.';
      hud.showSubtitle(line, 5.5);
      audio.speak(line);
      hud.setObjective('Recover your Glock 19 & Evidence Bag from the Duty Desk [E].');
      canvas.requestPointerLock();
    });
  } else if (target.type === 'gear') {
    target.done = true;
    story.gearRecovered = true;
    if (target.mesh) target.mesh.visible = false;
    player.giveGlock();
    const line = 'Six rounds in the mag, three spare. Keep it holstered past checkpoints—I am a detective, not a criminal.';
    hud.showSubtitle(line, 6.0);
    audio.speak(line);
    hud.setObjective('Exit Presidency Lockup and hotwire your Motorcycle in the alley [E].');
  } else if (target.type === 'bike') {
    if (!bike.hotwired) {
      minigames.startHotwire(() => {
        bike.hotwired = true;
        bike.mounted = true;
        player.onBike = true;
        story.rodeBike = true;
        const line = 'Engine is purring. Head north to the National Heritage Vault or explore Kolkata.';
        hud.showSubtitle(line, 6.0);
        audio.speak(line);
        hud.setObjective('Explore Kolkata: Heritage Vault, Howrah Locker #7, Shed 9, High Court.');
        canvas.requestPointerLock();
      });
    } else {
      bike.mounted = true;
      player.onBike = true;
    }
  } else if (target.type === 'dismount') {
    bike.mounted = false;
    player.onBike = false;
    player.pos.set(
      bike.pos.x + Math.cos(bike.yaw) * 1.4,
      0,
      bike.pos.z - Math.sin(bike.yaw) * 1.4
    );
    world.resolveCollision(player.pos, 0.45);
    if (player.mesh) player.mesh.rotation.z = 0;
  } else if (target.type === 'doc') {
    openDoc(target.docTitle, target.docBody);
  }
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!started) return;

  if (e.code === 'Escape') {
    if (minigames.active) {
      minigames.close();
      canvas.requestPointerLock();
    } else if (docOpen) {
      closeDoc();
    }
    return;
  }

  if (paused || minigames.active) return;

  if (e.code === 'KeyV') player.toggleCamera();
  if (e.code === 'KeyH') player.toggleHolster();
  if (e.code === 'KeyF') player.cycleLight();
  if (e.code === 'KeyR') player.reloadGlock();
  if (e.code === 'KeyE') handleInteract();
  if (e.code === 'KeyB' && !player.onBike && !world.isIndoor(player.pos)) {
    bike.respawnNear(player.pos, player.yaw);
    hud.showSubtitle('Motorcycle brought to your street.', 2.8);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Main Loop
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsAccum = 0;
let currentFps = 60;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.5) {
    currentFps = Math.round(fpsFrames / fpsAccum);
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if (started && !paused) {
    if (minigames.active) {
      minigames.update(dt, keys);
    } else if (!docOpen) {
      // Advance Night Clock slowly (1 in-game min per 6 real seconds)
      gameMinutes += dt / 6;

      // Occasional distant monsoon thunder
      thunderTimer -= dt;
      if (thunderTimer <= 0) {
        thunderTimer = 18 + Math.random() * 24;
        audio.playThunder();
      }

      player.update(dt, keys, world);
      bike.update(dt, keys, world, player, camera);
      const focusPos = player.onBike ? bike.pos : player.pos;
      world.update(dt, elapsed, focusPos, player.vel);
      tracks.update(dt);
      audio.setIndoor(world.isIndoor(focusPos));

      const nearest = findNearestInteractable();
      hud.setInteract(nearest ? nearest.label : null);

      hud.update(dt, {
        district: world.getDistrictName(focusPos),
        clockText: formatClock(gameMinutes),
        fps: currentFps,
        cameraMode: player.cameraMode,
        crouching: player.crouching,
        onBike: player.onBike,
        hasGlock: player.hasGlock,
        holstered: player.holstered,
        lightMode: player.lightMode,
        magAmmo: player.magAmmo,
        reserveAmmo: player.reserveAmmo,
        bikeKmh: bike.getSpeedKmh(),
        bikeGear: bike.getGear(),
        playerPos: focusPos,
        playerYaw: player.onBike ? bike.yaw : player.yaw,
        landmarks: world.landmarks,
        bikePos: player.onBike ? null : bike.pos
      });
    }
  } else {
    // Cinematic slow pan on Title Screen
    camera.position.set(Math.sin(elapsed * 0.15) * 18, 9.5, 28 + Math.cos(elapsed * 0.15) * 6);
    camera.lookAt(0, 2.5, 6);
    world.update(dt, elapsed, camera.position, null);
  }

  if (useBloom) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

animate();

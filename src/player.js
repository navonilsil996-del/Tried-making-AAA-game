import * as THREE from 'three';
import { createDetectiveModel, createGlockViewmodel } from './assetLoader.js';

export class DetectivePlayer {
  constructor(scene, camera, audio, tracks) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.tracks = tracks;

    // Start inside Presidency Lockup — Cell 4
    this.pos = new THREE.Vector3(-5.8, 0, 4.4);
    this.vel = new THREE.Vector3();
    this.yaw = -Math.PI * 0.5; // Facing the iron gate
    this.pitch = -0.05;
    this.crouching = false;
    this.cameraMode = '1P'; // '1P' or '3P'

    // Inventory & Glock state
    this.hasGlock = false;
    this.holstered = true;
    this.magAmmo = 0;
    this.reserveAmmo = 0;
    this.recoil = 0;
    this.flashTimer = 0;

    // Torch / UV mode: 0=OFF, 1=TORCH, 2=UV
    this.lightMode = 0;
    this.spotLight = new THREE.SpotLight(0xfff1d6, 0, 26, Math.PI / 5.5, 0.45, 1.4);
    this.spotLight.castShadow = false;
    this.spotTarget = new THREE.Object3D();
    this.scene.add(this.spotLight, this.spotTarget);
    this.spotLight.target = this.spotTarget;

    this.stepDist = 0;
    this.walkPhase = 0;
    this.mesh = null;
    this.viewmodel = null;
    this.onBike = false;
  }

  async initModels() {
    this.mesh = await createDetectiveModel();
    this.mesh.position.copy(this.pos);
    this.scene.add(this.mesh);

    this.viewmodel = await createGlockViewmodel();
    this.viewmodel.position.set(0.20, -0.17, -0.34);
    this.viewmodel.visible = false;
    this.camera.add(this.viewmodel);
  }

  toggleCamera() {
    this.cameraMode = this.cameraMode === '1P' ? '3P' : '1P';
    this.audio.playClick(760);
    return this.cameraMode;
  }

  toggleHolster() {
    if (!this.hasGlock) return false;
    this.holstered = !this.holstered;
    this.audio.playClick(this.holstered ? 480 : 680);
    return true;
  }

  cycleLight() {
    this.lightMode = (this.lightMode + 1) % 3;
    this.audio.playClick(950);
    if (this.lightMode === 0) {
      this.spotLight.intensity = 0;
    } else if (this.lightMode === 1) {
      this.spotLight.color.setHex(0xfff0d4);
      this.spotLight.intensity = 16;
    } else {
      this.spotLight.color.setHex(0x8b4dff);
      this.spotLight.intensity = 20;
    }
    return this.lightMode;
  }

  giveGlock() {
    this.hasGlock = true;
    this.magAmmo = 6;
    this.reserveAmmo = 3;
    this.holstered = true;
    this.audio.playClick(620);
  }

  fireGlock() {
    if (this.onBike || !this.hasGlock || this.holstered) return false;
    if (this.magAmmo <= 0) {
      this.audio.playClick(320);
      return false;
    }
    this.magAmmo--;
    this.recoil = 1.0;
    this.flashTimer = 0.06;
    this.pitch = Math.min(1.2, this.pitch + 0.045);
    this.audio.playGunshot();
    return true;
  }

  reloadGlock() {
    if (!this.hasGlock || this.magAmmo >= 6 || this.reserveAmmo <= 0) return;
    const needed = 6 - this.magAmmo;
    const take = Math.min(needed, this.reserveAmmo);
    this.magAmmo += take;
    this.reserveAmmo -= take;
    this.audio.playClick(540);
  }

  update(dt, keys, world) {
    if (this.onBike) {
      if (this.viewmodel) this.viewmodel.visible = false;
      this.spotLight.intensity = 0;
      return;
    }

    this.crouching = Boolean(keys['KeyC'] || keys['ControlLeft'] || keys['ControlRight']);
    const sprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && !this.crouching;
    const speed = this.crouching ? 2.6 : sprinting ? 7.4 : 4.5;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (keys['KeyW']) move.add(forward);
    if (keys['KeyS']) move.sub(forward);
    if (keys['KeyD']) move.add(right);
    if (keys['KeyA']) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
    }
    this.vel.lerp(move, Math.min(1, dt * 14));

    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    world.resolveCollision(this.pos, 0.42);

    const moved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
    if (moved > 0.002) {
      this.stepDist += moved;
      this.walkPhase += moved * 2.8;
      if (this.stepDist > (this.crouching ? 1.55 : 1.15)) {
        this.stepDist = 0;
        const indoor = world.isIndoor(this.pos);
        this.audio.playFootstep(!indoor);
        if (!indoor) {
          this.tracks.stampBoot(this.pos.x, this.pos.z, this.yaw);
        }
      }
    }

    // Update 3P detective mesh
    if (this.mesh) {
      this.mesh.visible = this.cameraMode === '3P';
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = this.yaw + Math.PI;
      this.mesh.scale.y = this.crouching ? 0.78 : 1.0;

      if (!this.mesh.userData.isCustomGLB) {
        const swing = moved > 0.002 ? Math.sin(this.walkPhase) * 0.55 : 0;
        this.mesh.userData.leftLeg.rotation.x = swing;
        this.mesh.userData.rightLeg.rotation.x = -swing;
        this.mesh.userData.leftArm.rotation.x = -swing * 0.6;
        this.mesh.userData.rightArm.rotation.x = this.holstered ? swing * 0.6 : -1.25;
      }
    }

    // Camera positioning (1P vs 3P with collision pullback)
    const eyeHeight = this.crouching ? 1.18 : 1.66;
    if (this.cameraMode === '1P') {
      const bob = moved > 0.002 ? Math.sin(this.walkPhase * 2) * 0.032 : 0;
      this.camera.position.set(this.pos.x, eyeHeight + bob, this.pos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    } else {
      // Smooth over-the-shoulder noir 3P camera
      const dist = 3.25;
      const shoulderOffset = 0.45;
      const camX = this.pos.x + Math.sin(this.yaw) * dist * Math.cos(this.pitch) + Math.cos(this.yaw) * shoulderOffset;
      const camZ = this.pos.z + Math.cos(this.yaw) * dist * Math.cos(this.pitch) - Math.sin(this.yaw) * shoulderOffset;
      const camY = Math.max(0.7, eyeHeight + 0.35 - Math.sin(this.pitch) * dist * 0.7);
      const camPos = new THREE.Vector3(camX, camY, camZ);
      world.resolveCollision(camPos, 0.38);
      this.camera.position.lerp(camPos, Math.min(1, dt * 16));
      const lookTarget = new THREE.Vector3(
        this.pos.x - Math.sin(this.yaw) * 6,
        eyeHeight + Math.sin(this.pitch) * 5,
        this.pos.z - Math.cos(this.yaw) * 6
      );
      this.camera.lookAt(lookTarget);
    }

    // Glock 1P Viewmodel recoil & muzzle flash
    if (this.viewmodel) {
      this.viewmodel.visible = this.cameraMode === '1P' && this.hasGlock && !this.holstered;
      this.recoil = Math.max(0, this.recoil - dt * 7);
      this.viewmodel.position.z = -0.34 + this.recoil * 0.06;
      this.viewmodel.rotation.x = this.recoil * 0.25;
      if (this.viewmodel.userData.muzzleFlash) {
        this.flashTimer = Math.max(0, this.flashTimer - dt);
        this.viewmodel.userData.muzzleFlash.material.opacity = this.flashTimer > 0 ? 0.95 : 0;
      }
    }

    // Flashlight / UV Beam follows camera look
    if (this.lightMode > 0) {
      this.spotLight.position.copy(this.camera.position);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.spotTarget.position.copy(this.camera.position).add(dir.multiplyScalar(12));
    }
  }
}

import * as THREE from 'three';
import { createMotorcycleModel } from './assetLoader.js';

export class NoirMotorcycle {
  constructor(scene, audio, tracks) {
    this.scene = scene;
    this.audio = audio;
    this.tracks = tracks;

    // Parked outside Presidency Lockup alley
    this.pos = new THREE.Vector3(7.2, 0, 19.5);
    this.yaw = -Math.PI * 0.5;
    this.speed = 0; // m/s
    this.maxSpeed = 24.5; // ~88 km/h
    this.lean = 0;
    this.hotwired = false;
    this.mounted = false;
    this.trackAccum = 0;

    this.mesh = null;
    this.headlight = new THREE.SpotLight(0xffe7b8, 22, 42, Math.PI / 5, 0.45, 1.25);
    this.headlight.castShadow = true;
    this.headlightTarget = new THREE.Object3D();
    this.scene.add(this.headlight, this.headlightTarget);
    this.headlight.target = this.headlightTarget;
  }

  async initModel() {
    this.mesh = await createMotorcycleModel();
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);
  }

  respawnNear(playerPos, playerYaw) {
    this.pos.set(
      playerPos.x - Math.sin(playerYaw) * 3.5,
      0,
      playerPos.z - Math.cos(playerYaw) * 3.5
    );
    this.speed = 0;
    if (this.mesh) {
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = this.yaw;
    }
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  getGear() {
    const kmh = this.getSpeedKmh();
    if (kmh < 2) return 'N';
    if (this.speed < 0) return 'R';
    if (kmh < 22) return '1';
    if (kmh < 42) return '2';
    if (kmh < 64) return '3';
    return '4';
  }

  update(dt, keys, world, player, camera) {
    if (!this.mesh) return;

    if (this.mounted) {
      const accel = keys['KeyW'] ? 1 : 0;
      const brake = keys['KeyS'] ? 1 : 0;
      const steerInput = (keys['KeyA'] ? 1 : 0) - (keys['KeyD'] ? 1 : 0);
      const drifting = Boolean(keys['Space']);

      if (accel) {
        const boost = keys['ShiftLeft'] ? 1.25 : 1.0;
        this.speed = Math.min(this.maxSpeed * boost, this.speed + 15.5 * boost * dt);
      } else if (brake) {
        if (this.speed > 0.5) {
          this.speed = Math.max(0, this.speed - 24 * dt);
        } else {
          this.speed = Math.max(-5.5, this.speed - 8 * dt);
        }
      } else {
        this.speed *= Math.pow(0.35, dt);
        if (Math.abs(this.speed) < 0.08) this.speed = 0;
      }

      if (drifting && Math.abs(this.speed) > 4) {
        this.speed *= Math.pow(0.55, dt);
      }

      const speedFactor = Math.min(1, Math.abs(this.speed) / 6);
      const turnRate = (drifting ? 2.85 : 2.05) * speedFactor * (this.speed >= 0 ? 1 : -1);
      this.yaw += steerInput * turnRate * dt;

      // Chassis lean into corners
      const targetLean = steerInput * speedFactor * (drifting ? 0.42 : 0.30);
      this.lean += (targetLean - this.lean) * Math.min(1, dt * 8);

      const prevX = this.pos.x;
      const prevZ = this.pos.z;
      this.pos.x -= Math.sin(this.yaw) * this.speed * dt;
      this.pos.z -= Math.cos(this.yaw) * this.speed * dt;
      world.resolveCollision(this.pos, 0.95);

      const actualMove = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
      if (actualMove < Math.abs(this.speed) * dt * 0.45 && Math.abs(this.speed) > 2) {
        this.speed *= -0.25; // Bump bounce off wall
      }

      // Stamp wet tire tracks
      this.trackAccum += actualMove;
      if (this.trackAccum > 0.72 && !world.isIndoor(this.pos)) {
        this.trackAccum = 0;
        this.tracks.stampTire(this.pos.x, this.pos.z, this.yaw);
      }

      // Spin procedural wheels
      if (this.mesh.userData.frontWheel) {
        this.mesh.userData.frontWheel.rotation.x -= this.speed * dt * 3;
        this.mesh.userData.rearWheel.rotation.x -= this.speed * dt * 3;
      }

      // Keep player synced on saddle
      player.pos.copy(this.pos);
      player.yaw = this.yaw;
      if (player.mesh) {
        player.mesh.visible = player.cameraMode === '3P';
        player.mesh.position.set(this.pos.x, 0.42, this.pos.z);
        player.mesh.rotation.y = this.yaw + Math.PI;
        player.mesh.rotation.z = -this.lean * 0.7;
      }

      // Camera: 1P Handlebar Cam vs 3P Chase Cam
      if (player.cameraMode === '1P') {
        camera.position.set(
          this.pos.x - Math.sin(this.yaw) * 0.08,
          1.42,
          this.pos.z - Math.cos(this.yaw) * 0.08
        );
        camera.rotation.order = 'YXZ';
        camera.rotation.y = this.yaw;
        camera.rotation.x = -0.06;
        camera.rotation.z = this.lean * 0.35;
      } else {
        const camDist = 5.4 + Math.abs(this.speed) * 0.06;
        const desired = new THREE.Vector3(
          this.pos.x + Math.sin(this.yaw) * camDist,
          2.65,
          this.pos.z + Math.cos(this.yaw) * camDist
        );
        world.resolveCollision(desired, 0.45);
        camera.position.lerp(desired, Math.min(1, dt * 9));
        camera.lookAt(
          this.pos.x - Math.sin(this.yaw) * 5,
          1.2,
          this.pos.z - Math.cos(this.yaw) * 5
        );
      }

      this.audio.updateBikeEngine(true, this.speed / this.maxSpeed);
    } else {
      this.lean *= Math.pow(0.05, dt);
      this.audio.updateBikeEngine(false, 0);
    }

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    if (this.mesh.userData.leanGroup) {
      this.mesh.userData.leanGroup.rotation.z = this.lean;
    }

    // Update Headlight
    this.headlight.intensity = this.mounted || this.hotwired ? 24 : 5;
    this.headlight.position.set(
      this.pos.x - Math.sin(this.yaw) * 0.85,
      1.05,
      this.pos.z - Math.cos(this.yaw) * 0.85
    );
    this.headlightTarget.position.set(
      this.pos.x - Math.sin(this.yaw) * 18,
      0.2,
      this.pos.z - Math.cos(this.yaw) * 18
    );
  }
}

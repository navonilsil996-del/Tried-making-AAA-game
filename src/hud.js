export class NoirHUD {
  constructor() {
    this.elHud = document.getElementById('hud');
    this.elClock = document.getElementById('hud-clock');
    this.elDistrict = document.getElementById('hud-district');
    this.elObjective = document.getElementById('hud-objective-text');
    this.elInteract = document.getElementById('interact-prompt');
    this.elInteractText = document.getElementById('interact-text');
    this.elSubtitle = document.getElementById('subtitle-box');
    this.elFps = document.getElementById('hud-fps');

    this.pillCam = document.getElementById('pill-cam');
    this.pillStance = document.getElementById('pill-stance');
    this.pillWeapon = document.getElementById('pill-weapon');
    this.pillUv = document.getElementById('pill-uv');

    this.weaponHud = document.getElementById('weapon-hud');
    this.ammoMag = document.getElementById('ammo-mag');
    this.ammoRes = document.getElementById('ammo-res');

    this.speedoHud = document.getElementById('speedo-hud');
    this.speedoCanvas = document.getElementById('speedo-canvas');
    this.speedoCtx = this.speedoCanvas.getContext('2d');
    this.speedoKmh = document.getElementById('speedo-kmh');
    this.speedoGear = document.getElementById('speedo-gear');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.subtitleTimer = 0;
  }

  show() {
    this.elHud.classList.remove('hidden');
  }

  setObjective(text) {
    this.elObjective.textContent = text;
  }

  showSubtitle(text, seconds = 5.5) {
    this.elSubtitle.textContent = text;
    this.elSubtitle.classList.remove('hidden');
    this.subtitleTimer = seconds;
  }

  setInteract(label) {
    if (!label) {
      this.elInteract.classList.add('hidden');
    } else {
      this.elInteractText.textContent = label;
      this.elInteract.classList.remove('hidden');
    }
  }

  update(dt, state) {
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.elSubtitle.classList.add('hidden');
    }

    this.elDistrict.textContent = state.district;
    this.elClock.textContent = state.clockText;
    this.elFps.textContent = `${state.fps} FPS`;

    this.pillCam.textContent = state.cameraMode === '1P' ? 'CAM: 1ST PERSON' : 'CAM: 3RD PERSON';
    this.pillStance.textContent = state.onBike ? 'RIDING BIKE' : state.crouching ? 'STEALTH CROUCH' : 'STANDING';

    if (!state.hasGlock) {
      this.pillWeapon.textContent = 'UNARMED';
      this.pillWeapon.className = 'pill';
    } else if (state.holstered) {
      this.pillWeapon.textContent = 'HOLSTERED • BLENDING';
      this.pillWeapon.className = 'pill pill-safe';
    } else {
      this.pillWeapon.textContent = 'GLOCK DRAWN • ALERT';
      this.pillWeapon.className = 'pill pill-alert';
    }

    const lightNames = ['LIGHT: OFF', 'TORCH: ON', 'UV SCAN: ON'];
    this.pillUv.textContent = lightNames[state.lightMode];
    this.pillUv.className = state.lightMode === 2 ? 'pill pill-uv' : 'pill';

    // Weapon vs Speedometer HUD
    if (state.onBike) {
      this.weaponHud.classList.add('hidden');
      this.speedoHud.classList.remove('hidden');
      this.speedoKmh.textContent = state.bikeKmh;
      this.speedoGear.textContent = state.bikeGear;
      this._drawSpeedo(state.bikeKmh / 100);
    } else {
      this.speedoHud.classList.add('hidden');
      this.weaponHud.classList.remove('hidden');
      this.ammoMag.textContent = state.magAmmo;
      this.ammoRes.textContent = state.reserveAmmo;
    }

    this._drawMinimap(state.playerPos, state.playerYaw, state.landmarks, state.bikePos);
  }

  _drawSpeedo(ratio) {
    const ctx = this.speedoCtx;
    const w = this.speedoCanvas.width;
    const h = this.speedoCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h - 14;
    const r = 68;

    // Background arc
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Active amber arc
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.strokeStyle = clamped > 0.78 ? '#f0544f' : '#f5c25c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + clamped * Math.PI);
    ctx.stroke();

    // Needle
    const ang = Math.PI + clamped * Math.PI;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * (r - 10), cy + Math.sin(ang) * (r - 10));
    ctx.stroke();
  }

  _drawMinimap(pPos, pYaw, landmarks, bikePos) {
    const ctx = this.minimapCtx;
    const size = this.minimapCanvas.width;
    const half = size / 2;
    const scale = 0.85;

    ctx.fillStyle = '#0b1018';
    ctx.fillRect(0, 0, size, size);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(218, 165, 64, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, 36, 0, Math.PI * 2);
    ctx.arc(half, half, 72, 0, Math.PI * 2);
    ctx.stroke();

    // Landmarks relative to player
    for (const lm of landmarks) {
      const lx = half + (lm.x - pPos.x) * scale;
      const ly = half + (lm.z - pPos.z) * scale;
      if (lx < 4 || lx > size - 4 || ly < 4 || ly > size - 4) continue;
      ctx.fillStyle = lm.color;
      ctx.fillRect(lx - 4, ly - 4, 8, 8);
    }

    // Motorcycle marker (cyan dot)
    if (bikePos) {
      const bx = half + (bikePos.x - pPos.x) * scale;
      const by = half + (bikePos.z - pPos.z) * scale;
      if (bx > 4 && bx < size - 4 && by > 4 && by < size - 4) {
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player directional chevron
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-pYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

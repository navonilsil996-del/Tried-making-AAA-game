export class MinigameController {
  constructor(audio) {
    this.audio = audio;
    this.active = null; // 'lockpick' | 'hotwire' | null

    // Lockpick state
    this.lpModal = document.getElementById('lockpick-modal');
    this.lpCanvas = document.getElementById('lockpick-canvas');
    this.lpCtx = this.lpCanvas.getContext('2d');
    this.lpStatus = document.getElementById('lockpick-status');
    this.lpCancel = document.getElementById('lockpick-cancel');
    this.lpAngle = 0;
    this.lpSweetSpot = 0;
    this.lpPin = 1;
    this.lpTension = 0;
    this.lpOnSuccess = null;

    // Hotwire state
    this.hwModal = document.getElementById('hotwire-modal');
    this.hwStatus = document.getElementById('hotwire-status');
    this.hwCancel = document.getElementById('hotwire-cancel');
    this.wireRed = document.getElementById('wire-red');
    this.wireAmber = document.getElementById('wire-amber');
    this.wireGreen = document.getElementById('wire-green');
    this.kickNeedle = document.getElementById('kick-needle');
    this.hwStage = 0; // 0..2 wires, 3 kick-start bar
    this.hwNeedlePos = 0;
    this.hwNeedleDir = 1;
    this.hwOnSuccess = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.lpCancel.addEventListener('click', () => this.close());
    this.hwCancel.addEventListener('click', () => this.close());

    this.wireRed.addEventListener('click', () => {
      if (this.hwStage !== 0) return;
      this.audio.playClick(720);
      this.hwStage = 1;
      this.wireRed.disabled = true;
      this.wireAmber.disabled = false;
      this.hwStatus.textContent = 'Steering lock bypassed! Now click AMBER COIL...';
    });

    this.wireAmber.addEventListener('click', () => {
      if (this.hwStage !== 1) return;
      this.audio.playClick(840);
      this.hwStage = 2;
      this.wireAmber.disabled = true;
      this.wireGreen.disabled = false;
      this.hwStatus.textContent = 'Ignition live! Click STARTER to prime kick-bar...';
    });

    this.wireGreen.addEventListener('click', () => {
      if (this.hwStage !== 2) return;
      this.audio.playClick(960);
      this.hwStage = 3;
      this.wireGreen.disabled = true;
      this.hwStatus.textContent = 'Tap SPACE when the white needle crosses the AMBER zone!';
    });

    window.addEventListener('keydown', (e) => {
      if (this.active === 'hotwire' && this.hwStage === 3 && e.code === 'Space') {
        e.preventDefault();
        if (this.hwNeedlePos >= 60 && this.hwNeedlePos <= 82) {
          this.audio.playClick(1200);
          const cb = this.hwOnSuccess;
          this.close();
          if (cb) cb();
        } else {
          this.audio.playClick(240);
          this.hwStatus.textContent = 'Engine sputtered! Try tapping SPACE inside the amber zone.';
        }
      }
    });
  }

  startLockpick(onSuccess) {
    this.active = 'lockpick';
    this.lpPin = 1;
    this.lpAngle = 0;
    this.lpTension = 0;
    this.lpSweetSpot = (Math.random() - 0.5) * 2.2;
    this.lpOnSuccess = onSuccess;
    this.lpStatus.textContent = 'Pin 1 of 3 — Rotate pick (A/D) and hold SPACE to test tension.';
    this.lpModal.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  startHotwire(onSuccess) {
    this.active = 'hotwire';
    this.hwStage = 0;
    this.hwNeedlePos = 5;
    this.hwNeedleDir = 1;
    this.hwOnSuccess = onSuccess;
    this.wireRed.disabled = false;
    this.wireAmber.disabled = true;
    this.wireGreen.disabled = true;
    this.hwStatus.textContent = 'Click RED LEAD to bypass steering lock...';
    this.hwModal.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close() {
    this.active = null;
    this.lpModal.classList.add('hidden');
    this.hwModal.classList.add('hidden');
  }

  update(dt, keys) {
    if (this.active === 'lockpick') {
      if (keys['KeyA'] || keys['ArrowLeft']) this.lpAngle = Math.max(-1.45, this.lpAngle - 1.9 * dt);
      if (keys['KeyD'] || keys['ArrowRight']) this.lpAngle = Math.min(1.45, this.lpAngle + 1.9 * dt);

      const diff = Math.abs(this.lpAngle - this.lpSweetSpot);
      if (keys['Space']) {
        const closeness = Math.max(0, 1 - diff / 0.55);
        if (closeness > 0.45) {
          this.lpTension = Math.min(1, this.lpTension + dt * (0.9 + closeness));
          if (this.lpTension >= 1) {
            this.audio.playClick(1050 + this.lpPin * 120);
            this.lpPin++;
            this.lpTension = 0;
            if (this.lpPin > 3) {
              const cb = this.lpOnSuccess;
              this.close();
              if (cb) cb();
              return;
            }
            this.lpSweetSpot = (Math.random() - 0.5) * 2.3;
            this.lpStatus.textContent = `Pin ${this.lpPin} of 3 — Tumbler clicked! Find the next sweet spot.`;
          }
        } else {
          this.lpTension = Math.max(0, this.lpTension - dt * 2.2);
          this.lpStatus.textContent = `Pin ${this.lpPin} of 3 — Jammed! Adjust pick angle with A / D.`;
        }
      } else {
        this.lpTension = Math.max(0, this.lpTension - dt * 1.8);
      }

      this._drawLockpick(diff);
    }

    if (this.active === 'hotwire' && this.hwStage === 3) {
      this.hwNeedlePos += this.hwNeedleDir * dt * 105;
      if (this.hwNeedlePos >= 98) { this.hwNeedlePos = 98; this.hwNeedleDir = -1; }
      if (this.hwNeedlePos <= 2) { this.hwNeedlePos = 2; this.hwNeedleDir = 1; }
      this.kickNeedle.style.left = `${this.hwNeedlePos}%`;
    }
  }

  _drawLockpick(diff) {
    const ctx = this.lpCtx;
    const w = this.lpCanvas.width;
    const h = this.lpCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 12;

    // Outer brass cylinder
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();

    // Inner keyhole rotated by tension
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.lpTension * 1.25);
    ctx.fillStyle = '#1b2130';
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07090e';
    ctx.fillRect(-7, -26, 14, 52);
    ctx.restore();

    // Subtle proximity glow ring when close to sweet spot
    const warm = Math.max(0, 1 - diff / 0.55);
    if (warm > 0.25) {
      ctx.strokeStyle = `rgba(245, 194, 92, ${warm * 0.75})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 58, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lockpick needle
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.lpAngle);
    ctx.strokeStyle = '#e8edf5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -84);
    ctx.stroke();
    ctx.restore();

    // Pin indicator dots
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = i < this.lpPin ? '#68d89b' : i === this.lpPin ? '#f5c25c' : '#323a4a';
      ctx.beginPath();
      ctx.arc(cx - 32 + (i - 1) * 32, 24, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

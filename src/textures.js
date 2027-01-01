import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createWetCobblestoneMaps() {
  const size = 512;
  const col = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const cCtx = col.getContext('2d');
  const rCtx = rough.getContext('2d');
  const bCtx = bump.getContext('2d');

  // Dark wet asphalt/mortar base
  cCtx.fillStyle = '#11151d';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#1f1f1f'; // glossy puddles in mortar
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 2;
      const y = r * rh + 2;
      const w = cw - 4;
      const h = rh - 4;
      const v = 24 + Math.floor(Math.random() * 18);
      cCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
      cCtx.fillRect(x, y, w, h);

      // Vary roughness so puddles mirror streetlamps
      const rv = 45 + Math.floor(Math.random() * 95);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);

      const bv = 160 + Math.floor(Math.random() * 65);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, w, h);
    }
  }

  // Glossy rain puddles
  for (let i = 0; i < 6; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const pr = 35 + Math.random() * 75;
    const grad = rCtx.createRadialGradient(px, py, 6, px, py, pr);
    grad.addColorStop(0, 'rgba(10,10,10,0.95)');
    grad.addColorStop(1, 'rgba(10,10,10,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(px, py, pr, 0, Math.PI * 2);
    rCtx.fill();
  }

  const map = new THREE.CanvasTexture(col);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const bumpMap = new THREE.CanvasTexture(bump);
  [map, roughnessMap, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(34, 34);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap, bumpMap };
}

export function createColonialFacadeTexture(baseHex = '#2a2621', accentHex = '#191714', litWindows = true) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  // Monsoon damp streaks
  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 256, 0, 2 + Math.random() * 14, 512);
  }

  // Cornices
  ctx.fillStyle = accentHex;
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(0, y, 256, 10);
  }

  // Louvered colonial windows
  for (let floor = 0; floor < 4; floor++) {
    for (let col = 0; col < 3; col++) {
      const wx = 22 + col * 78;
      const wy = 24 + floor * 128;
      ctx.fillStyle = '#0e1116';
      ctx.fillRect(wx - 4, wy - 4, 56, 84);
      const isLit = litWindows && Math.random() < 0.38;
      ctx.fillStyle = isLit ? '#d99b43' : '#18212c';
      ctx.fillRect(wx, wy, 48, 76);
      // Shutters / bars
      ctx.fillStyle = 'rgba(12,14,18,0.65)';
      ctx.fillRect(wx + 22, wy, 4, 76);
      for (let b = 12; b < 76; b += 14) {
        ctx.fillRect(wx, wy + b, 48, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConcreteTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 28 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title, subtitle = '', color = '#f2b84b') {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = color;
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 50 : 66);

  if (subtitle) {
    ctx.fillStyle = '#d4d9e3';
    ctx.font = '600 18px monospace';
    ctx.fillText(subtitle, 256, 92);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

import * as THREE from 'three';

// Procedural PBR CanvasTextures following threejs-textures colorSpace contract:
// Color maps -> SRGBColorSpace, scalar bump/roughness maps -> NoColorSpace.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createBattlefieldTextures(maxAnisotropy = 4, palette = null) {
  const pal = palette || {
    gradTop: '#446b38',
    gradMid: '#558241',
    gradBot: '#4b733b',
    patchWarm: 'rgba(116, 158, 72, 0.22)',
    patchCool: 'rgba(46, 84, 44, 0.24)',
    plazaCore: 'rgba(180, 152, 114, 0.88)',
    plazaMid: 'rgba(156, 130, 96, 0.52)',
    trail: 'rgba(168, 141, 104, 0.42)',
    specks: ['#f6d96b', '#f5f0dc', '#eb96b4', '#94c8f5'],
  };
  const size = 1024;
  const colorCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');

  // Rich biome base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, pal.gradTop);
  grad.addColorStop(0.55, pal.gradMid);
  grad.addColorStop(1, pal.gradBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly biome patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 14 + Math.random() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = Math.random() > 0.45;
    g.addColorStop(0, warm ? pal.patchWarm : pal.patchCool);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Approach plaza + worn road leading directly to the drawbridge corridor (bottom-center)
  const cx = size * 0.5;
  const cz = size * 0.78;
  const plaza = ctx.createRadialGradient(cx, cz, 25, cx, cz, 250);
  plaza.addColorStop(0, pal.plazaCore);
  plaza.addColorStop(0.45, pal.plazaMid);
  plaza.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = plaza;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.strokeStyle = pal.trail;
  ctx.lineWidth = 86;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cz);
  ctx.bezierCurveTo(cx - 28, size * 0.54, cx + 32, size * 0.32, cx - 8, size * 0.08);
  ctx.stroke();
  ctx.restore();

  // Individual flagstones near bridge mouth
  for (let i = 0; i < 240; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.random() * 145;
    const sx = cx + Math.cos(a) * dist;
    const sy = cz + Math.sin(a) * dist * 0.72;
    const rw = 6 + Math.random() * 8;
    const rh = 4 + Math.random() * 6;
    ctx.fillStyle = pal.plazaMid;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rw, rh, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine surface grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? pal.patchWarm : pal.patchCool;
    ctx.fillRect(x, y, 2, 5);
  }

  // Biome accent specks (wildflowers / frost glints / volcanic embers / glowing spores)
  const specks = pal.specks || ['#f6d96b'];
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size * 0.72;
    ctx.fillStyle = specks[i % specks.length];
    ctx.fillRect(x, y, 3, 3);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Scalar bump texture (NoColorSpace)
  const bumpCanvas = makeCanvas(512, 512);
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 100 + Math.floor(Math.random() * 55);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createCastleStoneTexture(maxAnisotropy = 4) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8beae';
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = r * rowH;
      const shade = 196 + Math.floor((Math.random() - 0.5) * 28);
      const warm = shade - 10;
      const cool = shade - 22;
      ctx.fillStyle = `rgb(${shade}, ${warm}, ${cool})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
      // Top bevel highlight
      ctx.fillStyle = 'rgba(255,250,240,0.22)';
      ctx.fillRect(bx + 2, by + 2, colW - 4, 4);
      // Mortar groove
      ctx.strokeStyle = 'rgba(72, 62, 52, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 1, by + 1, colW - 2, rowH - 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAnisotropy;

  return { map, bumpMap: bump };
}

export function createRoofTileTexture(maxAnisotropy = 4) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d4761';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col <= cols; col++) {
      const x = col * cw + (r % 2 ? cw * 0.5 : 0);
      const y = r * rh;
      const d = Math.floor((Math.random() - 0.5) * 22);
      ctx.fillStyle = `rgb(${44 + d}, ${74 + d}, ${106 + d})`;
      ctx.beginPath();
      ctx.arc(x, y + rh * 0.5, cw * 0.52, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(18, 30, 44, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;
  return map;
}

export function createCatFaceTexture(furHex, eyeHex, stripeHex) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = furHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle forehead tabby stripes
  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(120, 48, 16, 40);
    ctx.fillRect(94, 56, 12, 30);
    ctx.fillRect(150, 56, 12, 30);
  }

  // Soft cream muzzle cheek pads
  ctx.fillStyle = '#fff5e6';
  ctx.beginPath();
  ctx.ellipse(110, 164, 24, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(146, 164, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive stylized feline eyes (centered on front UV)
  const drawEye = (cx) => {
    ctx.fillStyle = '#1b1412';
    ctx.beginPath();
    ctx.ellipse(cx, 126, 19, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.ellipse(cx, 128, 15, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141010';
    ctx.beginPath();
    ctx.ellipse(cx, 128, 7, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 5, 121, 5, 0, Math.PI * 2);
    ctx.arc(cx + 5, 134, 2.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(92);
  drawEye(164);

  // Cute pink nose
  ctx.fillStyle = '#f28b9c';
  ctx.beginPath();
  ctx.moveTo(118, 150);
  ctx.lineTo(138, 150);
  ctx.lineTo(128, 161);
  ctx.closePath();
  ctx.fill();

  // Determined little cat mouth
  ctx.strokeStyle = '#3a251d';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 161);
  ctx.quadraticCurveTo(120, 173, 110, 168);
  ctx.moveTo(128, 161);
  ctx.quadraticCurveTo(136, 173, 146, 168);
  ctx.stroke();

  // Whiskers
  ctx.strokeStyle = 'rgba(42, 30, 24, 0.7)';
  ctx.lineWidth = 2.2;
  for (const dy of [-5, 3, 11]) {
    ctx.beginPath();
    ctx.moveTo(86, 158 + dy);
    ctx.lineTo(54, 154 + dy * 1.2);
    ctx.moveTo(170, 158 + dy);
    ctx.lineTo(202, 154 + dy * 1.2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(12, 18, 10, 0.56)');
  g.addColorStop(0.55, 'rgba(12, 18, 10, 0.25)');
  g.addColorStop(1, 'rgba(12, 18, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodTexture(maxAnisotropy = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7c5334';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const tone = Math.floor((Math.random() - 0.5) * 20);
    ctx.fillStyle = `rgb(${124 + tone}, ${82 + tone}, ${50 + tone})`;
    ctx.fillRect(0, y + 1, 256, 30);
    ctx.fillStyle = 'rgba(42, 24, 12, 0.45)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

import * as THREE from 'three';

// Stylized Painterly PBR Procedural Texture Pipeline (threejs-textures compliant):
// - Albedo/Color maps -> SRGBColorSpace
// - Sobel Normal Maps & Scalar Roughness Maps -> NoColorSpace (linear)
// - Adaptive resolution (1024 desktop / 512 mobile low) so visuals stay rich without hurting mobile VRAM.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Fast deterministic PRNG + 2D value-noise FBM for smooth organic painterly gradients (zero blocky pixel noise!)
function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x, y, seed = 17, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    val += valueNoise2D(x * freq, y * freq, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return val / norm;
}

// Converts a grayscale height canvas into a true tangent-space normal map canvas via Sobel filter
function createNormalTextureFromCanvas(heightCanvas, strength = 2.2, maxAniso = 4, repeat = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  if (repeat > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBattlefieldTextures(maxAnisotropy = 4, palette = null, texSize = 1024) {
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
  const size = texSize;
  const scale = size / 1024;
  const colorCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');

  // Height & Roughness canvases (half-res for fast startup + smooth filtering)
  const auxSize = Math.max(256, size >> 1);
  const auxScale = auxSize / 1024;
  const heightCanvas = makeCanvas(auxSize, auxSize);
  const hctx = heightCanvas.getContext('2d');
  const roughCanvas = makeCanvas(auxSize, auxSize);
  const rctx = roughCanvas.getContext('2d');

  // 1. Rich Painterly Base Biome Gradient + FBM Organic Variation
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, pal.gradTop);
  grad.addColorStop(0.52, pal.gradMid);
  grad.addColorStop(1, pal.gradBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, auxSize, auxSize);
  rctx.fillStyle = '#e6e6e6'; // Matte grass/earth baseline (~0.90)
  rctx.fillRect(0, 0, auxSize, auxSize);

  // Smooth multi-octave organic meadow/dirt/moss mottling (replaces random circles!)
  const fbmStep = Math.max(4, Math.round(8 * scale));
  for (let y = 0; y < size; y += fbmStep) {
    for (let x = 0; x < size; x += fbmStep) {
      const nx = (x / size) * 9.5;
      const ny = (y / size) * 9.5;
      const n1 = fbm2D(nx, ny, 23, 3);
      const n2 = fbm2D(nx * 2.1 + 5.2, ny * 2.1 - 3.1, 71, 2);
      if (n1 > 0.56) {
        ctx.fillStyle = pal.patchWarm;
        ctx.globalAlpha = Math.min(0.65, (n1 - 0.56) * 2.2);
        ctx.fillRect(x, y, fbmStep + 1, fbmStep + 1);
      } else if (n1 < 0.44) {
        ctx.fillStyle = pal.patchCool;
        ctx.globalAlpha = Math.min(0.65, (0.44 - n1) * 2.2);
        ctx.fillRect(x, y, fbmStep + 1, fbmStep + 1);
      }
      if (n2 > 0.64) {
        // Subtle organic soil/rock micro-patch
        ctx.fillStyle = pal.plazaMid;
        ctx.globalAlpha = (n2 - 0.64) * 0.65;
        ctx.fillRect(x, y, fbmStep + 1, fbmStep + 1);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Fill organic heightfield + roughness variation
  const hImg = hctx.getImageData(0, 0, auxSize, auxSize);
  const rImg = rctx.getImageData(0, 0, auxSize, auxSize);
  for (let y = 0; y < auxSize; y++) {
    for (let x = 0; x < auxSize; x++) {
      const n = fbm2D((x / auxSize) * 14, (y / auxSize) * 14, 41, 3);
      const fine = hash2(x, y, 99) * 12;
      const hv = Math.max(0, Math.min(255, Math.round(98 + n * 58 + fine)));
      const rv = Math.max(175, Math.min(248, Math.round(215 + (0.5 - n) * 44)));
      const i = (y * auxSize + x) * 4;
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  hctx.putImageData(hImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  // 2. Riverbank Damp Earth & Pebble Shoreline Transition along moat (z ~ 9.4 -> UV y ~ 0.581)
  const moatY = size * ((9.4 + 58) / 116);
  ctx.save();
  ctx.beginPath();
  for (let x = 0; x <= size; x += 16) {
    const wx = (x / size) * 116 - 58;
    const wy = moatY + (Math.sin(wx * 0.14) * 0.7 / 116) * size;
    if (x === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.strokeStyle = 'rgba(42, 36, 28, 0.45)';
  ctx.lineWidth = 46 * scale;
  ctx.stroke();
  ctx.strokeStyle = pal.plazaMid;
  ctx.lineWidth = 34 * scale;
  ctx.stroke();
  ctx.restore();

  // Damp shoreline is noticeably smoother/glossier in roughness map!
  rctx.save();
  rctx.beginPath();
  for (let x = 0; x <= auxSize; x += 8) {
    const wx = (x / auxSize) * 116 - 58;
    const wy = auxSize * ((9.4 + 58) / 116) + (Math.sin(wx * 0.14) * 0.7 / 116) * auxSize;
    if (x === 0) rctx.moveTo(x, wy);
    else rctx.lineTo(x, wy);
  }
  rctx.strokeStyle = 'rgb(118, 118, 118)';
  rctx.lineWidth = 42 * auxScale;
  rctx.stroke();
  rctx.restore();

  // 3. Hand-Crafted Winding Royal Cobblestone Road leading cleanly to Bridge Mouth
  // Bridge mouth in world coords is (x=0, z=6.2 -> UV y = (6.2+58)/116 = 0.553)
  const cx = size * 0.5;
  const bridgeUvY = size * ((6.4 + 58) / 116);
  const roadPath = (t) => {
    // t=0 at bridge mouth -> t=1 at far top spawn ridge (z = -24 -> UV y = 0.29)
    const y = bridgeUvY - t * (bridgeUvY - size * 0.24);
    const x = cx + Math.sin(t * Math.PI * 1.35) * 32 * scale * Math.sin(t * Math.PI);
    return { x, y };
  };

  // Soft dirt road shoulder & carved plaza apron at bridge entrance
  const plaza = ctx.createRadialGradient(cx, bridgeUvY, 10 * scale, cx, bridgeUvY, 82 * scale);
  plaza.addColorStop(0, pal.plazaCore);
  plaza.addColorStop(0.55, pal.plazaMid);
  plaza.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = plaza;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const pt = roadPath(i / 48);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(34, 28, 22, 0.28)';
  ctx.lineWidth = 54 * scale;
  ctx.stroke();
  ctx.strokeStyle = pal.trail;
  ctx.lineWidth = 44 * scale;
  ctx.stroke();
  ctx.strokeStyle = pal.plazaCore;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 30 * scale;
  ctx.stroke();
  ctx.restore();

  // Individual sculpted cobblestones painted along the royal road & bridge apron (color + height + gloss!)
  const drawCobble = (x, y, rw, rh, ang, shadeShift) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(28, 22, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(1 * scale, 1.5 * scale, rw + 1 * scale, rh + 1 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadeShift > 0 ? pal.plazaCore : pal.plazaMid;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 248, 232, 0.16)';
    ctx.beginPath();
    ctx.ellipse(-rw * 0.2, -rh * 0.22, rw * 0.55, rh * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Matching raised stone in height & smoother stone roughness
    const hx = x * (auxSize / size);
    const hy = y * (auxSize / size);
    const hrw = rw * (auxSize / size);
    const hrh = rh * (auxSize / size);
    hctx.save();
    hctx.translate(hx, hy);
    hctx.rotate(ang);
    hctx.fillStyle = '#cfcfcf';
    hctx.beginPath();
    hctx.ellipse(0, 0, hrw, hrh, 0, 0, Math.PI * 2);
    hctx.fill();
    hctx.restore();

    rctx.save();
    rctx.translate(hx, hy);
    rctx.rotate(ang);
    rctx.fillStyle = '#a8a8a8';
    rctx.beginPath();
    rctx.ellipse(0, 0, hrw, hrh, 0, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  };

  for (let i = 0; i < 310; i++) {
    const t = hash2(i, 3, 55);
    const pt = roadPath(t);
    const lateral = (hash2(i, 7, 55) - 0.5) * 34 * scale;
    const rw = (3.4 + hash2(i, 11, 55) * 4.4) * scale;
    const rh = (2.4 + hash2(i, 13, 55) * 3.1) * scale;
    const ang = (hash2(i, 17, 55) - 0.5) * 1.4;
    drawCobble(pt.x + lateral, pt.y + (hash2(i, 19, 55) - 0.5) * 6 * scale, rw, rh, ang, hash2(i, 23, 55) - 0.45);
  }

  // Flagstone apron right in front of the bridge entrance
  for (let i = 0; i < 95; i++) {
    const ang = hash2(i, 29, 88) * Math.PI * 2;
    const dist = Math.sqrt(hash2(i, 31, 88)) * 54 * scale;
    const sx = cx + Math.cos(ang) * dist;
    const sy = bridgeUvY + Math.sin(ang) * dist * 0.62;
    drawCobble(sx, sy, (4.2 + hash2(i, 37, 88) * 4.2) * scale, (3 + hash2(i, 41, 88) * 3) * scale, ang, hash2(i, 43, 88) - 0.4);
  }

  // 4. Subtle Painterly Grass Brushstrokes & Soft Botanical Accent Dots (NO harsh pixel squares!)
  ctx.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 2, 101) * size;
    const y = hash2(i, 5, 101) * size;
    const len = (5 + hash2(i, 8, 101) * 7) * scale;
    const tilt = (hash2(i, 12, 101) - 0.5) * 0.6;
    ctx.strokeStyle = i % 2 === 0 ? pal.patchWarm : pal.patchCool;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(tilt) * len, y - Math.cos(tilt) * len);
    ctx.stroke();
  }

  const specks = pal.specks || ['#f6d96b'];
  for (let i = 0; i < 120; i++) {
    const x = hash2(i, 4, 211) * size;
    const y = hash2(i, 9, 211) * size * 0.54;
    const r = (1.6 + hash2(i, 14, 211) * 1.8) * scale;
    ctx.fillStyle = specks[i % specks.length];
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normalMap = createNormalTextureFromCanvas(heightCanvas, 2.6, maxAnisotropy, 1);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createCastleStoneTexture(maxAnisotropy = 4, texSize = 512) {
  const size = texSize;
  const sc = size / 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hc = makeCanvas(size, size);
  const hctx = hc.getContext('2d');
  const rc = makeCanvas(size, size);
  const rctx = rc.getContext('2d');

  // Deep recessed mortar background
  ctx.fillStyle = '#6e6459';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#323232';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f2f2f2'; // Mortar very rough
  rctx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 5;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const seed = r * 31 + col * 17 + 7;
      const bx = col * colW + offset;
      const by = r * rowH;
      const pad = 2.5 * sc;
      const bw = colW - pad * 2;
      const bh = rowH - pad * 2;

      const shade = 194 + Math.floor((hash2(col, r, 11) - 0.5) * 34);
      const warm = shade - 9 + Math.floor((hash2(col, r, 13) - 0.5) * 10);
      const cool = shade - 20;

      // Hand-dressed stone gradient (sunlit top bevel -> weathered lower face)
      const g = ctx.createLinearGradient(bx, by, bx, by + rowH);
      g.addColorStop(0, `rgb(${Math.min(255, shade + 14)}, ${Math.min(255, warm + 12)}, ${Math.min(255, cool + 10)})`);
      g.addColorStop(0.55, `rgb(${shade}, ${warm}, ${cool})`);
      g.addColorStop(1, `rgb(${shade - 22}, ${warm - 22}, ${cool - 20})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(bx + pad, by + pad, bw, bh, 4 * sc);
      ctx.fill();

      // Subtle painted stone weathering & moss fleck on occasional stones
      if (hash2(col, r, 29) > 0.72) {
        ctx.fillStyle = 'rgba(72, 92, 62, 0.16)';
        ctx.fillRect(bx + pad + 2, by + bh - 6 * sc, bw * 0.55, 6 * sc);
      }

      // Chiseled specular top highlight
      ctx.fillStyle = 'rgba(255, 250, 238, 0.24)';
      ctx.fillRect(bx + pad + 3 * sc, by + pad + 1.5 * sc, bw - 6 * sc, 3 * sc);

      // Height block (beveled bright core)
      const hv = 175 + Math.floor(hash2(col, r, seed) * 42);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.beginPath();
      hctx.roundRect(bx + pad + 1.5 * sc, by + pad + 1.5 * sc, bw - 3 * sc, bh - 3 * sc, 4 * sc);
      hctx.fill();

      // Roughness per stone block (0.64..0.82)
      const rv = 165 + Math.floor(hash2(col, r, 51) * 46);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(bx + pad, by + pad, bw, bh);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const normalMap = createNormalTextureFromCanvas(hc, 2.8, maxAnisotropy, 2);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createRoofTileTexture(maxAnisotropy = 4, texSize = 512) {
  const size = texSize;
  const sc = size / 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hc = makeCanvas(size, size);
  const hctx = hc.getContext('2d');
  const rc = makeCanvas(size, size);
  const rctx = rc.getContext('2d');

  ctx.fillStyle = '#253c54';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#383838';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#a0a0a0';
  rctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + (r % 2 ? cw * 0.5 : 0);
      const y = r * rh;
      const d = Math.floor((hash2(col, r, 73) - 0.5) * 28);
      const tileG = ctx.createLinearGradient(x, y, x, y + rh * 1.1);
      tileG.addColorStop(0, `rgb(${62 + d}, ${98 + d}, ${134 + d})`);
      tileG.addColorStop(0.7, `rgb(${44 + d}, ${74 + d}, ${106 + d})`);
      tileG.addColorStop(1, `rgb(${28 + d}, ${48 + d}, ${72 + d})`);

      // Drop shadow under scalloped edge
      ctx.fillStyle = 'rgba(12, 20, 32, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y + rh * 0.55 + 3 * sc, cw * 0.54, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = tileG;
      ctx.beginPath();
      ctx.arc(x, y + rh * 0.45, cw * 0.53, 0, Math.PI);
      ctx.fill();

      // Glazed ceramic edge sheen highlight
      ctx.strokeStyle = 'rgba(195, 224, 250, 0.24)';
      ctx.lineWidth = 2 * sc;
      ctx.beginPath();
      ctx.arc(x, y + rh * 0.45, cw * 0.46, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Height & roughness per shingle
      const hg = hctx.createLinearGradient(x, y, x, y + rh);
      hg.addColorStop(0, '#c8c8c8');
      hg.addColorStop(1, '#ffffff');
      hctx.fillStyle = hg;
      hctx.beginPath();
      hctx.arc(x, y + rh * 0.45, cw * 0.5, 0, Math.PI);
      hctx.fill();

      const rv = 112 + Math.floor(hash2(col, r, 81) * 44);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.beginPath();
      rctx.arc(x, y + rh * 0.45, cw * 0.5, 0, Math.PI);
      rctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const normalMap = createNormalTextureFromCanvas(hc, 2.5, maxAnisotropy, 2);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createWoodTexture(maxAnisotropy = 4, texSize = 512) {
  const size = texSize;
  const sc = size / 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hc = makeCanvas(size, size);
  const hctx = hc.getContext('2d');
  const rc = makeCanvas(size, size);
  const rctx = rc.getContext('2d');

  ctx.fillStyle = '#4e311d';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#303030';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);

  const planks = 8;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const tone = Math.floor((hash2(i, 1, 33) - 0.5) * 26);
    ctx.fillStyle = `rgb(${128 + tone}, ${86 + tone}, ${54 + tone})`;
    ctx.fillRect(0, y + 2 * sc, size, ph - 4 * sc);

    // Painterly organic timber grain waves
    ctx.strokeStyle = 'rgba(58, 34, 18, 0.24)';
    ctx.lineWidth = 1.6 * sc;
    for (let g = 0; g < 6; g++) {
      const gy = y + (g + 0.7) * (ph / 6.5);
      ctx.beginPath();
      for (let x = 0; x <= size; x += 24 * sc) {
        const wy = gy + Math.sin(x * 0.03 + i * 2 + g) * 2.5 * sc;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Iron stud nails near plank ends
    for (const nx of [22 * sc, size - 22 * sc]) {
      ctx.fillStyle = '#353840';
      ctx.beginPath();
      ctx.arc(nx, y + ph * 0.5, 4.5 * sc, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#ffffff';
      hctx.beginPath();
      hctx.arc(nx, y + ph * 0.5, 4.5 * sc, 0, Math.PI * 2);
      hctx.fill();
    }

    const hv = 185 + Math.floor(hash2(i, 3, 33) * 24);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y + 3 * sc, size, ph - 6 * sc);

    const rv = 190 + Math.floor(hash2(i, 5, 33) * 35);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y + 2 * sc, size, ph - 4 * sc);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = createNormalTextureFromCanvas(hc, 2.2, maxAnisotropy, 1);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

// Reusable sculpted rock / bark micro-detail normal & roughness texture
export function createRockDetailMaps(maxAnisotropy = 4) {
  const size = 256;
  const hc = makeCanvas(size, size);
  const hctx = hc.getContext('2d');
  const img = hctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = fbm2D((x / size) * 8, (y / size) * 8, 131, 4);
      const n2 = Math.abs(fbm2D((x / size) * 16 + 4, (y / size) * 16 - 2, 177, 2) - 0.5) * 2;
      const v = Math.max(0, Math.min(255, Math.round((n1 * 0.72 + (1 - n2) * 0.28) * 255)));
      const idx = (y * size + x) * 4;
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  hctx.putImageData(img, 0, 0);
  const normalMap = createNormalTextureFromCanvas(hc, 2.4, maxAnisotropy, 2);
  const roughnessMap = new THREE.CanvasTexture(hc);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;
  return { normalMap, roughnessMap };
}

export function createCatFaceTexture(furHex, eyeHex, stripeHex) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = furHex;
  ctx.fillRect(0, 0, 256, 256);

  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(120, 48, 16, 40);
    ctx.fillRect(94, 56, 12, 30);
    ctx.fillRect(150, 56, 12, 30);
  }

  ctx.fillStyle = '#fff5e6';
  ctx.beginPath();
  ctx.ellipse(110, 164, 24, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(146, 164, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();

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
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 5, 121, 5, 0, Math.PI * 2);
    ctx.arc(cx + 5, 134, 2.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(92);
  drawEye(164);

  ctx.fillStyle = '#f28b9c';
  ctx.beginPath();
  ctx.moveTo(118, 150);
  ctx.lineTo(138, 150);
  ctx.lineTo(128, 161);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#3a251d';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 161);
  ctx.quadraticCurveTo(120, 173, 110, 168);
  ctx.moveTo(128, 161);
  ctx.quadraticCurveTo(136, 173, 146, 168);
  ctx.stroke();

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
  g.addColorStop(0, 'rgba(12, 18, 10, 0.62)');
  g.addColorStop(0.55, 'rgba(12, 18, 10, 0.28)');
  g.addColorStop(1, 'rgba(12, 18, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

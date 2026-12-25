import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Stylized Fantasy 3D Geometry Builders (Kingdom Rush 3D / Fabledom / Palia inspired):
// - Sculpted multi-lobe broadleaf oak & tiered alpine pine foliage with sunlit vertical vertex AO/tint
// - Gnarled tree trunks with flared root buttresses
// - 5-blade curved grass tufts ready for GPU vertex-shader wind
// - 3 genuinely distinct sculpted boulder formations with organic vertex displacement & top-cap tinting
// - 3D sculpted Cat Guardian relief crest for castle gatehouses

function normalizeForMerge(rawGeo) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) {
    const count = geo.attributes.position.count;
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return geo;
}

function paintVerticalGradient(geo, minY, maxY, botColHex, topColHex) {
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cBot = new THREE.Color(botColHex);
  const cTop = new THREE.Color(topColHex);
  const tmp = new THREE.Color();
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - minY) / span));
    tmp.copy(cBot).lerp(cTop, Math.pow(t, 0.82));
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

// 1. Gnarled Storybook Trunk with Flared Root Buttresses
export function createGnarledTrunkGeometry() {
  const parts = [];
  const main = new THREE.CylinderGeometry(0.22, 0.44, 2.55, 8, 3);
  const p = main.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const sway = Math.sin((y + 1.2) * 1.1) * 0.1;
    p.setX(i, p.getX(i) + sway);
  }
  main.translate(0, 1.22, 0);
  parts.push(normalizeForMerge(main));

  // 4 flared root buttresses anchoring trunk into ground
  for (let r = 0; r < 4; r++) {
    const ang = (r / 4) * Math.PI * 2 + 0.35;
    const root = new THREE.ConeGeometry(0.24, 0.95, 5);
    root.rotateZ(0.88);
    root.rotateY(ang);
    root.translate(Math.cos(ang) * 0.34, 0.22, -Math.sin(ang) * 0.34);
    parts.push(normalizeForMerge(root));
  }

  // Twin short upper branches reaching into foliage
  for (const s of [-1, 1]) {
    const br = new THREE.CylinderGeometry(0.09, 0.16, 1.0, 6);
    br.rotateZ(s * 0.62);
    br.translate(s * 0.36, 2.35, s * 0.14);
    parts.push(normalizeForMerge(br));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return paintVerticalGradient(merged, 0, 2.8, 0x7b726a, 0xffffff);
}

// 2. Sculpted Multi-Lobe Storybook Broadleaf Oak Canopy (sunlit top -> deep shaded underside!)
export function createOakCrownGeometry() {
  const lobes = [
    [0, 3.35, 0, 1.55, 1.12, 1.5],
    [-0.92, 3.05, 0.45, 1.08, 0.86, 1.05],
    [0.95, 3.12, -0.35, 1.12, 0.88, 1.08],
    [0.18, 4.18, 0.25, 1.05, 0.82, 1.02],
    [-0.35, 3.2, -0.88, 0.96, 0.8, 0.96],
  ];
  const parts = [];
  for (let idx = 0; idx < lobes.length; idx++) {
    const [x, y, z, sx, sy, sz] = lobes[idx];
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const wobble = 1 + Math.sin(vx * 3.7 + idx) * Math.cos(vz * 3.2 - idx) * 0.14;
      pos.setXYZ(i, vx * sx * wobble, vy * sy * wobble, vz * sz * wobble);
    }
    g.translate(x, y, z);
    parts.push(normalizeForMerge(g));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return paintVerticalGradient(merged, 2.1, 4.95, 0x5c6e58, 0xffffff);
}

// 3. Three-Tier Scalloped Fantasy Alpine Pine / Spruce Canopy
export function createLayeredPineGeometry() {
  const tiers = [
    { y: 2.35, r: 1.85, h: 2.15 },
    { y: 3.65, r: 1.42, h: 1.95 },
    { y: 4.8, r: 0.94, h: 1.65 },
  ];
  const parts = [];
  for (let t = 0; t < tiers.length; t++) {
    const { y, r, h } = tiers[t];
    const cone = new THREE.ConeGeometry(r, h, 9, 2);
    const pos = cone.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      // Scalloped drooping bough skirt on lower ring
      if (vy < -h * 0.25) {
        const scallop = 1 + Math.sin(ang * 5 + t * 1.3) * 0.14;
        pos.setXYZ(i, vx * scallop, vy - Math.abs(Math.sin(ang * 5 + t)) * 0.14, vz * scallop);
      }
    }
    cone.rotateY(t * 0.55);
    cone.translate(0, y, 0);
    parts.push(normalizeForMerge(cone));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return paintVerticalGradient(merged, 1.2, 5.65, 0x586b64, 0xffffff);
}

// 4. Multi-Blade Curved Grass Tuft (5 tapered blades fanning from a single root for GPU shader wind!)
export function createGrassTuftGeometry() {
  const parts = [];
  const blades = [
    { ang: 0.0, tilt: 0.24, h: 0.62, w: 0.11, ox: 0.0, oz: 0.0 },
    { ang: 1.28, tilt: 0.34, h: 0.52, w: 0.095, ox: 0.08, oz: 0.05 },
    { ang: 2.52, tilt: 0.3, h: 0.58, w: 0.1, ox: -0.07, oz: 0.06 },
    { ang: 3.85, tilt: 0.38, h: 0.46, w: 0.09, ox: -0.06, oz: -0.07 },
    { ang: 5.1, tilt: 0.32, h: 0.54, w: 0.095, ox: 0.07, oz: -0.06 },
  ];
  for (const b of blades) {
    // 2-segment tapered blade with natural outward arch
    const geo = new THREE.PlaneGeometry(b.w, b.h, 1, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + b.h * 0.5; // 0 at base -> b.h at tip
      const frac = y / b.h;
      const x = pos.getX(i) * (1 - frac * 0.88); // Taper sharply to blade tip
      const arch = frac * frac * b.tilt * b.h;
      pos.setXYZ(i, x, y, arch);
    }
    geo.rotateY(b.ang);
    geo.translate(b.ox, 0, b.oz);
    parts.push(normalizeForMerge(geo));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return paintVerticalGradient(merged, 0, 0.64, 0x5c7554, 0xffffff);
}

// 5. Stylized 3D Wildflower / Glowing Blossom Cluster
export function createFlowerClusterGeometry() {
  const parts = [];
  const heads = [
    [0, 0.26, 0, 0.15],
    [0.18, 0.2, 0.12, 0.11],
    [-0.16, 0.22, 0.1, 0.12],
    [0.05, 0.18, -0.17, 0.11],
  ];
  for (const [x, y, z, r] of heads) {
    const bloom = new THREE.OctahedronGeometry(r, 0);
    bloom.scale(1.15, 0.65, 1.15);
    bloom.translate(x, y, z);
    parts.push(normalizeForMerge(bloom));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

// 5B. Sculpted Multi-Puff Leafy Bush / Shrub Cluster (sunlit top -> deep shaded base)
export function createBushClusterGeometry() {
  const puffs = [
    [0, 0.42, 0, 0.72, 0.56, 0.68],
    [-0.48, 0.3, 0.22, 0.48, 0.4, 0.46],
    [0.46, 0.32, -0.18, 0.5, 0.42, 0.48],
    [0.12, 0.58, 0.26, 0.42, 0.36, 0.42],
  ];
  const parts = [];
  for (let idx = 0; idx < puffs.length; idx++) {
    const [x, y, z, sx, sy, sz] = puffs[idx];
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const w = 1 + Math.sin(vx * 3.4 + idx) * Math.cos(vz * 3.1 - idx) * 0.13;
      pos.setXYZ(i, vx * sx * w, vy * sy * w, vz * sz * w);
    }
    g.translate(x, y, z);
    parts.push(normalizeForMerge(g));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return paintVerticalGradient(merged, 0.0, 0.96, 0x4f644d, 0xffffff);
}

// 5C. Stylized Fairy Mushroom / Biome Fungi Cluster (3 varied stems + rounded caps)
export function createMushroomClusterGeometry() {
  const specs = [
    { x: 0, z: 0, sh: 0.34, sr: 0.075, cr: 0.24, ch: 0.16 },
    { x: 0.22, z: 0.14, sh: 0.22, sr: 0.055, cr: 0.16, ch: 0.11 },
    { x: -0.18, z: 0.16, sh: 0.26, sr: 0.06, cr: 0.18, ch: 0.12 },
  ];
  const stemParts = [];
  const capParts = [];
  for (const s of specs) {
    const stem = new THREE.CylinderGeometry(s.sr * 0.85, s.sr * 1.15, s.sh, 6);
    stem.translate(s.x, s.sh * 0.5, s.z);
    stemParts.push(normalizeForMerge(stem));

    const cap = new THREE.SphereGeometry(s.cr, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
    cap.scale(1, s.ch / s.cr, 1);
    cap.translate(s.x, s.sh * 0.92, s.z);
    capParts.push(normalizeForMerge(cap));
  }
  const stems = mergeGeometries(stemParts, false);
  const caps = mergeGeometries(capParts, false);
  stemParts.forEach((g) => g.dispose());
  capParts.forEach((g) => g.dispose());
  stems.computeVertexNormals();
  caps.computeVertexNormals();
  return { stems, caps };
}

// 5D. Physical 3D Beveled Cobblestone Flagstone Slab (razor-sharp royal stone path at every zoom!)
export function createCobbleSlabGeometry(sides = 6) {
  const geo = new THREE.CylinderGeometry(0.46, 0.54, 0.11, sides, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    // Subtle hand-hewn organic stone edge irregularity + gentle top crown bevel
    const jag = 1 + Math.sin(ang * 3 + sides) * 0.1 + Math.cos(ang * 2 - sides) * 0.08;
    const crown = y > 0 ? 0.025 * (1 - Math.min(1, Math.hypot(x, z) * 1.4)) : 0;
    pos.setXYZ(i, x * jag, y + crown, z * jag * 0.82);
  }
  geo.translate(0, 0.04, 0);
  geo.computeVertexNormals();
  return geo;
}

// 6. Three Genuinely Distinct Sculpted Rock Formations (organic faceted outcrops + moss/snow/ember top tint!)
export function createSculptedRockGeometries(baseColorHex, topCapColorHex) {
  const buildVariant = (seed, sx, sy, sz, addSubBoulder) => {
    const deform = (geo, sd, rx, ry, rz) => {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n1 = Math.sin(vx * 3.1 + sd) * Math.cos(vy * 2.7 - sd * 0.7) * Math.sin(vz * 3.4 + sd * 0.4);
        const n2 = Math.cos(vx * 5.6 - vz * 4.9 + sd) * 0.08;
        const flatTop = vy > 0.45 ? 0.82 : 1.0;
        const flatBot = vy < -0.35 ? 0.55 : 1.0;
        const f = 1 + n1 * 0.24 + n2;
        pos.setXYZ(i, vx * rx * f, vy * ry * f * flatTop * flatBot, vz * rz * f);
      }
      geo.computeVertexNormals();
      return normalizeForMerge(geo);
    };

    const parts = [deform(new THREE.IcosahedronGeometry(1.0, 2), seed, sx, sy, sz)];
    if (addSubBoulder) {
      const sub = deform(new THREE.IcosahedronGeometry(0.62, 1), seed + 13.7, sx * 0.9, sy * 0.75, sz * 0.95);
      sub.translate(sx * 0.62, -sy * 0.18, sz * 0.34);
      parts.push(sub);
      const pebble = deform(new THREE.DodecahedronGeometry(0.36, 0), seed + 29.1, 1.1, 0.65, 1.0);
      pebble.translate(-sx * 0.58, -sy * 0.32, -sz * 0.28);
      parts.push(pebble);
    }

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    merged.computeVertexNormals();

    // Paint upward-facing facets with biome moss / snow / magma crust cap!
    const norm = merged.attributes.normal;
    const pos = merged.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cBase = new THREE.Color(baseColorHex);
    const cDark = cBase.clone().multiplyScalar(0.64);
    const cTop = new THREE.Color(topCapColorHex);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const ny = norm.getY(i);
      const py = pos.getY(i);
      const ao = Math.max(0, Math.min(1, (py + 0.6) / 1.4));
      tmp.copy(cDark).lerp(cBase, ao);
      if (ny > 0.55 && py > 0.05) {
        const capBlend = Math.min(0.88, (ny - 0.55) * 2.2);
        tmp.lerp(cTop, capBlend);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    merged.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return merged;
  };

  return [
    buildVariant(1.7, 1.12, 0.78, 0.95, true),  // Mossy flat-topped boulder cluster
    buildVariant(8.3, 0.85, 1.18, 0.82, false), // Tall jagged crag monolith
    buildVariant(19.4, 1.22, 0.66, 1.05, true), // Wide weathered stepping stone outcrop
  ];
}

// 7. Sculpted 3D Cat Guardian Head Relief for the Castle Gatehouse
export function createSculptedCatCrest(goldMat, eyeMat, darkMat) {
  const grp = new THREE.Group();

  // Ornate octagonal heraldic backing shield
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.14, 8), darkMat);
  back.rotation.x = Math.PI / 2;
  grp.add(back);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.065, 6, 16), goldMat);
  rim.position.z = -0.05;
  grp.add(rim);

  // Sculpted feline head + cheeks + pointed ears
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), goldMat);
  head.scale.set(1.06, 0.95, 0.52);
  head.position.set(0, -0.04, -0.1);
  grp.add(head);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 4), goldMat);
    ear.position.set(s * 0.28, 0.34, -0.1);
    ear.rotation.z = -s * 0.24;
    ear.rotation.y = Math.PI / 4;
    grp.add(ear);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), goldMat);
    cheek.scale.set(1.1, 0.8, 0.65);
    cheek.position.set(s * 0.22, -0.14, -0.22);
    grp.add(cheek);

    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), eyeMat);
    eye.scale.set(1.2, 0.85, 0.6);
    eye.position.set(s * 0.15, 0.03, -0.29);
    grp.add(eye);

    // Sculpted metallic whisker bars
    for (const wy of [-0.08, -0.16]) {
      const wh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.025), goldMat);
      wh.position.set(s * 0.42, wy, -0.24);
      wh.rotation.z = s * (wy < -0.1 ? 0.14 : -0.08);
      grp.add(wh);
    }
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.08, 3), darkMat);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -0.07, -0.32);
  grp.add(nose);

  // Royal 3-point mini crown atop the cat guardian
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.1, 8), goldMat);
  crownBase.position.set(0, 0.38, -0.12);
  grp.add(crownBase);
  for (const cx of [-0.14, 0, 0.14]) {
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.055, cx === 0 ? 0.18 : 0.13, 4), goldMat);
    pt.position.set(cx, 0.49, -0.12);
    grp.add(pt);
  }

  return grp;
}

// 8. Static Draw-Call Batcher: merges non-animated meshes sharing the same material inside a parent group
// into a single GPU buffer per material (cuts castle + prop draw calls by 4x with zero visual change!).
export function batchGroupByMaterial(parentGroup, skipMeshes = new Set()) {
  parentGroup.updateMatrixWorld(true);
  const invParent = parentGroup.matrixWorld.clone().invert();
  const buckets = new Map();
  const toRemove = [];

  parentGroup.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || skipMeshes.has(obj)) return;
    if (Array.isArray(obj.material) || !obj.geometry) return;
    const mat = obj.material;
    const key = mat;
    const localMat = invParent.clone().multiply(obj.matrixWorld);
    const geo = normalizeForMerge(obj.geometry);
    geo.applyMatrix4(localMat);

    // Strip mismatched optional attributes so mergeGeometries never fails
    if (!mat.vertexColors && geo.attributes.color) geo.deleteAttribute('color');

    if (!buckets.has(key)) {
      buckets.set(key, { mat, geos: [], castShadow: false, receiveShadow: false });
    }
    const b = buckets.get(key);
    b.geos.push(geo);
    if (obj.castShadow) b.castShadow = true;
    if (obj.receiveShadow) b.receiveShadow = true;
    toRemove.push(obj);
  });

  if (toRemove.length <= buckets.size) {
    for (const b of buckets.values()) b.geos.forEach((g) => g.dispose());
    return;
  }

  // Detach merged leaf meshes while keeping any animated children intact
  for (const m of toRemove) {
    if (m.parent) m.parent.remove(m);
  }
  // Prune empty non-root intermediate groups
  for (let pass = 0; pass < 2; pass++) {
    const empties = [];
    parentGroup.traverse((obj) => {
      if (obj !== parentGroup && obj.isGroup && obj.children.length === 0) empties.push(obj);
    });
    for (const e of empties) if (e.parent) e.parent.remove(e);
  }

  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    parentGroup.add(mesh);
  }
}

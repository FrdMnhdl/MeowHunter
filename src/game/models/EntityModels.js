import * as THREE from 'three';
import { ENEMY_TYPES } from '../data/enemies.js';
import { getSeasonalCatDef } from '../config/catRoster.js';
import { AssetLibrary } from '../utils/AssetLibrary.js';

// Stage 8 Character & Enemy Models:
// - Expressive Cat Warriors equipped with real CC0 Quaternius medieval weapons (golden bow, arrow, broadsword, celtic shield)
// - Rigged, animated CC0 GLB Enemies & Bosses (KayKit Skeletons + Quaternius Monsters/Knight) driven via AnimationMixer + SkeletonUtils
// - Bespoke seasonal archetypes (Golems, Mushrooms, Boars, Treant, Ice Queen, etc.) retain unique distinct silhouettes!

const RIGGED_ENEMY_MAP = {
  goblin: { key: 'enemies/skeleton_minion', height: 1.72, tint: 0.42, attackStyle: 'melee' },
  goblin_slinger: { key: 'enemies/skeleton_minion', height: 1.68, tint: 0.48, attackStyle: 'ranged' },
  archer: { key: 'enemies/skeleton_rogue', height: 1.88, tint: 0.36, attackStyle: 'ranged' },
  shaman: { key: 'enemies/skeleton_mage', height: 1.96, tint: 0.38, attackStyle: 'magic' },
  ranged: { key: 'enemies/skeleton_mage', height: 1.94, tint: 0.42, attackStyle: 'magic' },
  orc: { key: 'enemies/skeleton_warrior', height: 2.35, tint: 0.35, attackStyle: 'melee' },
  dark_knight: { key: 'enemies/knight_enemy', height: 2.28, tint: 0.52, attackStyle: 'melee' },
  slime: { key: 'enemies/slime', height: 1.28, tint: 0.35, attackStyle: 'melee' },
  spider: { key: 'enemies/spider', height: 1.52, tint: 0.38, attackStyle: 'melee' },
  bat: { key: 'enemies/bat', height: 1.48, tint: 0.48, attackStyle: 'melee' },
  magma_imp: { key: 'enemies/wasp', height: 1.62, tint: 0.52, attackStyle: 'ranged' },
  wyvern: { key: 'enemies/dragon', height: 2.45, tint: 0.45, attackStyle: 'ranged' },
  boss_verdant_dragon: { key: 'enemies/dragon', height: 6.45, tint: 0.52, attackStyle: 'magic', bossAura: 0x6bff7b },
  boss_inferno_dragon: { key: 'enemies/dragon', height: 6.65, tint: 0.62, attackStyle: 'magic', bossAura: 0xff6224 },
  boss_shadow_sovereign: { key: 'enemies/dragon', height: 6.85, tint: 0.65, attackStyle: 'magic', bossAura: 0xd84cff },
};

const sharedCache = {
  initialized: false,
  geo: {},
  mat: {},
};

function initSharedAssets() {
  if (sharedCache.initialized) return;
  sharedCache.initialized = true;

  const g = sharedCache.geo;
  const m = sharedCache.mat;

  // Cat anatomy shared geometries (sculpted 3D feline face, never stretched sphere UVs!)
  g.catHead = new THREE.SphereGeometry(0.42, 18, 16);
  g.catMuzzle = new THREE.SphereGeometry(0.14, 12, 10);
  g.catNose = new THREE.ConeGeometry(0.055, 0.065, 3);
  g.catNose.rotateX(Math.PI);
  g.catEyeSocket = new THREE.SphereGeometry(0.088, 12, 10);
  g.catEyeIris = new THREE.SphereGeometry(0.074, 12, 10);
  g.catEyePupil = new THREE.SphereGeometry(0.046, 10, 8);
  g.catEyeGlint = new THREE.SphereGeometry(0.022, 8, 6);
  g.catBlush = new THREE.SphereGeometry(0.062, 8, 6);
  g.catMouthArc = new THREE.TorusGeometry(0.045, 0.012, 6, 10, Math.PI);
  g.catWhisker = new THREE.CylinderGeometry(0.008, 0.005, 0.28, 4);
  g.catWhisker.rotateZ(Math.PI / 2);
  g.catStripe = new THREE.BoxGeometry(0.055, 0.14, 0.05);
  g.catEarOuter = new THREE.ConeGeometry(0.165, 0.34, 5);
  g.catEarInner = new THREE.ConeGeometry(0.095, 0.22, 5);
  g.catTorso = new THREE.CapsuleGeometry(0.32, 0.36, 6, 12);
  g.catPaw = new THREE.SphereGeometry(0.13, 8, 8);
  g.catTail = new THREE.CapsuleGeometry(0.065, 0.48, 4, 8);
  g.ringAura = new THREE.RingGeometry(0.55, 0.72, 24);
  g.ringAura.rotateX(-Math.PI / 2);

  // Shared materials
  m.earInner = new THREE.MeshStandardMaterial({ color: 0xf6a2b4, roughness: 0.72 });
  m.muzzleCream = new THREE.MeshStandardMaterial({ color: 0xfff3e2, roughness: 0.74 });
  m.nosePink = new THREE.MeshStandardMaterial({ color: 0xf47a94, roughness: 0.42 });
  m.blushPink = new THREE.MeshStandardMaterial({ color: 0xf599ad, roughness: 0.85, transparent: true, opacity: 0.55 });
  m.eyeDark = new THREE.MeshStandardMaterial({ color: 0x161216, roughness: 0.2 });
  m.eyeGlint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  m.whiskerMat = new THREE.MeshStandardMaterial({ color: 0x453024, roughness: 0.8 });
  m.gold = new THREE.MeshStandardMaterial({ color: 0xf0be4a, roughness: 0.22, metalness: 0.88 });
  m.steel = new THREE.MeshStandardMaterial({ color: 0xd0d9e6, roughness: 0.28, metalness: 0.86 });
  m.darkSteel = new THREE.MeshStandardMaterial({ color: 0x3b4250, roughness: 0.36, metalness: 0.84 });
  m.wood = new THREE.MeshStandardMaterial({ color: 0x7c502c, roughness: 0.86, metalness: 0.03 });
  m.leather = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.72, metalness: 0.06 });
  m.crimson = new THREE.MeshStandardMaterial({ color: 0xc22a38, roughness: 0.82, metalness: 0.02 });
  m.emeraldCloth = new THREE.MeshStandardMaterial({ color: 0x266b46, roughness: 0.84, metalness: 0.02 });
  m.indigoCloth = new THREE.MeshStandardMaterial({ color: 0x2f2d6e, roughness: 0.82, metalness: 0.04 });
  m.brass = new THREE.MeshStandardMaterial({ color: 0xd99f3c, roughness: 0.24, metalness: 0.86 });
  m.arcaneCrystal = new THREE.MeshStandardMaterial({
    color: 0x76e9ff,
    emissive: new THREE.Color(0x36c7ff),
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });
  m.evoAura = new THREE.MeshBasicMaterial({
    color: 0xffd15c,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  // Cat class fur, stripes & glossy physical iris colors
  const pal = {
    archer: { furHex: 0xeb9844, eyeHex: 0x3ec95c, stripeHex: 0xb85e16 },
    knight: { furHex: 0xf2f4f8, eyeHex: 0x3d94f5, stripeHex: 0xcfd7e3 },
    mage: { furHex: 0x34364a, eyeHex: 0xffcf40, stripeHex: 0x222334 },
    cannon: { furHex: 0xdfb888, eyeHex: 0xe67c2e, stripeHex: 0x7c4b24 },
  };
  for (const [k, p] of Object.entries(pal)) {
    m[`fur_${k}`] = new THREE.MeshStandardMaterial({ color: p.furHex, roughness: 0.7 });
    m[`stripe_${k}`] = new THREE.MeshStandardMaterial({ color: p.stripeHex, roughness: 0.75 });
    m[`iris_${k}`] = new THREE.MeshPhysicalMaterial({
      color: p.eyeHex,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
  }

  // Enemy shared geometries & materials
  g.slimeBody = new THREE.SphereGeometry(0.62, 16, 12);
  g.slimeCore = new THREE.SphereGeometry(0.28, 10, 8);
  g.smallEye = new THREE.SphereGeometry(0.085, 8, 6);
  g.goblinBody = new THREE.CapsuleGeometry(0.28, 0.32, 5, 10);
  g.goblinHead = new THREE.SphereGeometry(0.32, 12, 10);
  g.beetleShell = new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
  g.batBody = new THREE.SphereGeometry(0.34, 10, 8);
  g.batWing = new THREE.BufferGeometry();
  g.batWing.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, 1.05, 0.25, -0.15, 0.85, -0.25, 0.2, 0, 0, 0, 0.85, -0.25, 0.2, 0.3, -0.18, 0.22], 3)
  );
  g.batWing.computeVertexNormals();
  g.mushStem = new THREE.CylinderGeometry(0.24, 0.34, 0.55, 10);
  g.mushCap = new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  g.orcTorso = new THREE.BoxGeometry(1.15, 1.1, 0.78);
  g.orcHead = new THREE.BoxGeometry(0.62, 0.58, 0.58);
  // Shared Dark Knight & Knight armor/weapon geometries (cached once for zero per-spawn allocation)
  g.dkBoot = new THREE.BoxGeometry(0.24, 0.16, 0.34);
  g.dkLeg = new THREE.CylinderGeometry(0.12, 0.1, 0.54, 8);
  g.dkCuirass = new THREE.CylinderGeometry(0.46, 0.36, 0.78, 8);
  g.dkTasset = new THREE.BoxGeometry(0.26, 0.32, 0.1);
  g.dkPauldron = new THREE.SphereGeometry(0.27, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  g.dkHelm = new THREE.CylinderGeometry(0.27, 0.3, 0.44, 10);
  g.dkHelmDome = new THREE.SphereGeometry(0.275, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  g.dkHorn = new THREE.ConeGeometry(0.065, 0.34, 6);
  g.dkSwordBlade = new THREE.BoxGeometry(0.11, 1.12, 0.045);
  g.dkSwordTip = new THREE.ConeGeometry(0.08, 0.28, 4);
  g.dkShieldTop = new THREE.BoxGeometry(0.1, 0.52, 0.54);
  g.dkShieldBot = new THREE.ConeGeometry(0.28, 0.42, 4);
  g.catPauldron = new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  g.catShieldTop = new THREE.BoxGeometry(0.1, 0.38, 0.44);
  g.catShieldBot = new THREE.ConeGeometry(0.23, 0.32, 4);
  g.catBlade = new THREE.BoxGeometry(0.075, 0.72, 0.14);
  g.catBladeTip = new THREE.ConeGeometry(0.095, 0.24, 4);
  g.rangedRobe = new THREE.ConeGeometry(0.54, 1.25, 10);
  g.bossTorso = new THREE.DodecahedronGeometry(1.35, 0);
  g.bossCore = new THREE.OctahedronGeometry(0.62, 0);
  g.bossFist = new THREE.BoxGeometry(0.78, 0.92, 0.78);
  g.eliteCrown = new THREE.TorusGeometry(0.45, 0.08, 6, 14);
  g.eliteCrown.rotateX(Math.PI / 2);

  // Enemy materials
  m.eyeDark = new THREE.MeshBasicMaterial({ color: 0x161214 });
  m.eyeGlowRed = new THREE.MeshBasicMaterial({ color: 0xff4568, toneMapped: false });
  m.eyeGlowCyan = new THREE.MeshBasicMaterial({ color: 0x5ef0ff, toneMapped: false });
  m.eyeGlowYellow = new THREE.MeshBasicMaterial({ color: 0xffe45c, toneMapped: false });
  m.slimeOuter = new THREE.MeshPhysicalMaterial({
    color: 0x35d664,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.84,
  });
  m.slimeInner = new THREE.MeshStandardMaterial({
    color: 0xa6ff8c,
    emissive: new THREE.Color(0x2cd45b),
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  m.goblinSkin = new THREE.MeshStandardMaterial({ color: 0x5c9638, roughness: 0.75 });
  m.goblinCloth = new THREE.MeshStandardMaterial({ color: 0x8f4328, roughness: 0.82 });
  m.beetleCarapace = new THREE.MeshStandardMaterial({ color: 0x2f384a, roughness: 0.28, metalness: 0.78 });
  m.batFur = new THREE.MeshStandardMaterial({ color: 0x4b2969, roughness: 0.74 });
  m.batWingMat = new THREE.MeshStandardMaterial({ color: 0x733280, roughness: 0.68, side: THREE.DoubleSide });
  m.mushStemMat = new THREE.MeshStandardMaterial({ color: 0xeadec9, roughness: 0.82 });
  m.mushCapMat = new THREE.MeshStandardMaterial({ color: 0x8d2b9e, roughness: 0.55 });
  m.mushSpore = new THREE.MeshStandardMaterial({
    color: 0x9bff4d,
    emissive: new THREE.Color(0x69e625),
    emissiveIntensity: 1.25,
    roughness: 0.3,
  });
  m.orcSkin = new THREE.MeshStandardMaterial({ color: 0x4c6e3b, roughness: 0.78 });
  m.rangedRobeMat = new THREE.MeshStandardMaterial({ color: 0x2c1d40, roughness: 0.76 });
  m.rangedOrbMat = new THREE.MeshStandardMaterial({
    color: 0x62f2ff,
    emissive: new THREE.Color(0x36c7ff),
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  m.bossStone = new THREE.MeshStandardMaterial({ color: 0x241e2e, roughness: 0.65, metalness: 0.32, flatShading: true });
  m.bossMagma = new THREE.MeshStandardMaterial({
    color: 0xff6e2b,
    emissive: new THREE.Color(0xff4c1a),
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  m.eliteGold = new THREE.MeshStandardMaterial({
    color: 0xffcf4a,
    emissive: new THREE.Color(0xd98a1c),
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.85,
  });
}

// Helper to cache per-season cat materials cleanly without per-spawn allocations
function getSeasonalMat(key, factory) {
  if (!sharedCache.mat[key]) sharedCache.mat[key] = factory();
  return sharedCache.mat[key];
}

// Build a charming, expressive stylized Cat Warrior with distinct 3D seasonal armor, headgear & weapons!
export function createCatModel(catClass, seasonId = 1) {
  initSharedAssets();
  const g = sharedCache.geo;
  const m = sharedCache.mat;
  const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));
  const sDef = getSeasonalCatDef(sid, catClass);
  const pal = sDef.palette;

  const root = new THREE.Group();
  root.scale.setScalar(1.16);
  const rig = new THREE.Group();
  root.add(rig);

  const furMat = sid === 1
    ? m[`fur_${catClass}`]
    : getSeasonalMat(`fur_s${sid}_${catClass}`, () => new THREE.MeshStandardMaterial({ color: pal.fur, roughness: 0.7 }));
  const stripeMat = sid === 1
    ? m[`stripe_${catClass}`]
    : getSeasonalMat(`stripe_s${sid}_${catClass}`, () => new THREE.MeshStandardMaterial({ color: pal.stripe, roughness: 0.75 }));
  const irisMat = sid === 1
    ? m[`iris_${catClass}`]
    : getSeasonalMat(
        `iris_s${sid}_${catClass}`,
        () => new THREE.MeshPhysicalMaterial({ color: pal.eye, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.08 })
      );
  const clothMat = getSeasonalMat(`cloth_s${sid}_${catClass}`, () => new THREE.MeshStandardMaterial({ color: pal.cloth, roughness: 0.82 }));
  const trimMat = getSeasonalMat(
    `trim_s${sid}_${catClass}`,
    () => new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.24, metalness: sid === 2 ? 0.55 : 0.82 })
  );
  const accentGlowMat = getSeasonalMat(
    `accent_s${sid}_${catClass}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: pal.accent,
        emissive: new THREE.Color(pal.accent),
        emissiveIntensity: sid === 1 ? 0.45 : 1.35,
        roughness: 0.22,
      })
  );
  const snowFurTrimMat = getSeasonalMat('snowFurTrim', () => new THREE.MeshStandardMaterial({ color: 0xf4f9fc, roughness: 0.92 }));
  const obsidianMat = getSeasonalMat('obsidianArmor', () => new THREE.MeshStandardMaterial({ color: 0x261c1e, roughness: 0.42, metalness: 0.58 }));
  const icePlateMat = getSeasonalMat('icePlateMat', () => new THREE.MeshPhysicalMaterial({ color: 0x9ef4ff, roughness: 0.14, metalness: 0.15, clearcoat: 1.0 }));

  // Torso
  const torso = new THREE.Mesh(g.catTorso, furMat);
  torso.position.set(0, 0.54, 0);
  torso.castShadow = true;
  rig.add(torso);

  // Feet / Paws (returned for Knight Cat marching/walking stride animation)
  const feet = [];
  for (const sx of [-0.18, 0.18]) {
    const foot = new THREE.Mesh(g.catPaw, furMat);
    foot.position.set(sx, 0.13, 0.08);
    foot.scale.set(1, 0.72, 1.25);
    rig.add(foot);
    feet.push(foot);
  }

  // Animated Curved Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.34, 0.28);
  const tailMesh = new THREE.Mesh(g.catTail, furMat);
  tailMesh.position.set(0, 0.22, 0.16);
  tailMesh.rotation.x = 0.65;
  tailPivot.add(tailMesh);
  rig.add(tailPivot);

  // Sculpted Cute 3D Feline Head (faces -Z toward enemies with crisp 3D anatomy!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.12, 0);
  const head = new THREE.Mesh(g.catHead, furMat);
  head.scale.set(1.08, 0.96, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Cute forehead tabby stripes
  for (let s = -1; s <= 1; s++) {
    const st = new THREE.Mesh(g.catStripe, stripeMat);
    st.position.set(s * 0.095, 0.24, -0.34);
    st.rotation.x = -0.45;
    st.scale.y = s === 0 ? 1.15 : 0.8;
    headGroup.add(st);
  }

  // Soft 3D cream muzzle cheek puffs + pink nose + curved smiling cat mouth + articulated Ear Pivots
  const earPivots = [];
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(g.catMuzzle, m.muzzleCream);
    cheek.position.set(side * 0.095, -0.10, -0.34);
    cheek.scale.set(1.05, 0.82, 0.78);
    headGroup.add(cheek);

    // Subtle rosy blush under eyes
    const blush = new THREE.Mesh(g.catBlush, m.blushPink);
    blush.position.set(side * 0.24, -0.06, -0.32);
    blush.scale.set(1.2, 0.65, 0.4);
    headGroup.add(blush);

    // Smiling mouth curve
    const mouth = new THREE.Mesh(g.catMouthArc, m.whiskerMat);
    mouth.position.set(side * 0.048, -0.13, -0.425);
    mouth.rotation.z = Math.PI;
    headGroup.add(mouth);

    // Expressive glossy 3D feline eyes (dark rim + clearcoat colored iris + pupil + specular catchlight)
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.165, 0.045, -0.355);
    const rim = new THREE.Mesh(g.catEyeSocket, m.eyeDark);
    rim.scale.set(1.05, 1.15, 0.65);
    const iris = new THREE.Mesh(g.catEyeIris, irisMat);
    iris.position.set(0, 0, -0.028);
    iris.scale.set(1.02, 1.12, 0.6);
    const pupil = new THREE.Mesh(g.catEyePupil, m.eyeDark);
    pupil.position.set(0, 0, -0.056);
    pupil.scale.set(0.68, 1.25, 0.5);
    const glint = new THREE.Mesh(g.catEyeGlint, m.eyeGlint);
    glint.position.set(-0.025, 0.032, -0.072);
    eyeGrp.add(rim, iris, pupil, glint);
    headGroup.add(eyeGrp);

    // Crisp 3D whiskers (2 per cheek)
    for (const wy of [-0.07, -0.125]) {
      const wh = new THREE.Mesh(g.catWhisker, m.whiskerMat);
      wh.position.set(side * 0.29, wy, -0.34);
      wh.rotation.z = side * (wy > -0.1 ? 0.14 : -0.14);
      wh.rotation.y = side * 0.25;
      headGroup.add(wh);
    }

    // Pointed cat ears inside articulated earPivot (allows lively feline ear twitches!)
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.27, 0.34, 0.0);
    earPivot.rotation.z = -side * 0.26;
    earPivot.rotation.y = Math.PI / 5;
    earPivot.userData.baseRotZ = -side * 0.26;
    earPivot.userData.baseRotX = 0;

    const ear = new THREE.Mesh(g.catEarOuter, furMat);
    ear.castShadow = true;
    earPivot.add(ear);

    const earIn = new THREE.Mesh(g.catEarInner, m.earInner);
    earIn.position.set(0, -0.025, -0.075);
    earPivot.add(earIn);
    headGroup.add(earPivot);
    earPivots.push(earPivot);
  }

  // Cute 3D pink triangular nose
  const nose = new THREE.Mesh(g.catNose, m.nosePink);
  nose.position.set(0, -0.055, -0.43);
  headGroup.add(nose);

  rig.add(headGroup);

  // Class-specific armor, headwear, and weapon pivot
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.32, 0.66, -0.2);
  rig.add(weaponPivot);

  let cannonBarrel = null;
  let crystalMesh = null;
  let orbitOrb = null;
  let bowArrow = null;
  let bowGroup = null;
  let handFishGroup = null;
  let castSparkMesh = null;
  let armorParts = null;
  let muscleGroup = null;
  let nineTailsGroup = null;
  let spiritBowAura = null;
  let fortressParts = null;
  let capeMesh = null;
  let shieldPivot = null;
  let swordArmPivot = null;
  let leftArmPivot = null;
  let rightArmPivot = null;

  if (catClass === 'archer') {
    // Seasonal Tunic & Shoulder Gear (Forest Ranger / Frost Parka / Flame Hunter / Lunar / Shadow)
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.56, 12), sid === 1 ? m.emeraldCloth : clothMat);
    tunic.position.set(0, 0.5, 0);
    rig.add(tunic);
    const mantle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.44, 0.2, 12),
      sid === 2 ? snowFurTrimMat : sid === 3 ? obsidianMat : m.leather
    );
    mantle.position.set(0, 0.74, 0);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 6, 14), sid === 2 ? trimMat : m.leather);
    strap.rotation.set(0.65, 0.4, 0.75);
    strap.position.set(0, 0.56, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), sid === 1 ? m.gold : accentGlowMat);
    buckle.position.set(0, 0.56, -0.35);
    rig.add(mantle, strap, buckle);

    // Distinct Seasonal Headgear Silhouettes (NOT recolors!)
    if (sid === 2) {
      // Snow Season: Fluffy Fur-Trimmed Parka Hood + Twin Ice-Crystal Ear Tufts
      const hoodDome = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), clothMat);
      hoodDome.position.set(0, 0.06, 0.04);
      const furRuff = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.095, 8, 16), snowFurTrimMat);
      furRuff.position.set(0, 0.04, -0.14);
      const iceBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentGlowMat);
      iceBrooch.position.set(0, 0.48, -0.18);
      headGroup.add(hoodDome, furRuff, iceBrooch);
    } else if (sid === 3) {
      // Lava Season: Obsidian Horned Hunter Visor + Swept Volcanic Horns + Blazing Crest
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), obsidianMat);
      visor.position.set(0, 0.08, 0.02);
      const brow = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.036, 6, 16), accentGlowMat);
      brow.rotation.x = Math.PI / 2;
      brow.position.set(0, 0.14, 0.02);
      headGroup.add(visor, brow);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.46, 6), obsidianMat);
        horn.position.set(sx * 0.34, 0.44, -0.02);
        horn.rotation.z = -sx * 0.52;
        horn.rotation.x = -0.25;
        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), accentGlowMat);
        hornTip.position.set(sx * 0.46, 0.64, -0.08);
        hornTip.rotation.z = -sx * 0.52;
        headGroup.add(horn, hornTip);
      }
    } else if (sid === 4) {
      // Moonlit Season: Crescent Moon Tiara Hood
      const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.46, 10), clothMat);
      cowl.position.set(0, 0.48, 0.1);
      cowl.rotation.x = 0.28;
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 14, Math.PI * 1.35), accentGlowMat);
      crescent.position.set(0, 0.52, -0.22);
      crescent.rotation.z = Math.PI * 0.85;
      headGroup.add(cowl, crescent);
    } else if (sid === 5) {
      // Shadow Season: Pointed Assassin Shadow Cowl + Amethyst Pin
      const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.54, 8), clothMat);
      cowl.position.set(0, 0.46, 0.08);
      cowl.rotation.x = 0.22;
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), accentGlowMat);
      pin.position.set(0, 0.38, -0.34);
      headGroup.add(cowl, pin);
    } else {
      // Forest Season: Sculpted Ranger Hat with Folded Brim, Gold Hatband & Arched Golden Feather Plume
      const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 6, 14), m.emeraldCloth);
      hatBrim.rotation.x = Math.PI / 2 + 0.2;
      hatBrim.position.set(-0.02, 0.31, 0.05);
      const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 14), m.gold);
      hatBand.rotation.x = Math.PI / 2 + 0.2;
      hatBand.position.set(-0.02, 0.35, 0.06);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.42, 10), m.emeraldCloth);
      hat.position.set(-0.04, 0.49, 0.1);
      hat.rotation.x = 0.32;
      hat.rotation.z = 0.14;
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.44, 5), m.gold);
      feather.scale.set(0.55, 1, 1.25);
      feather.position.set(0.22, 0.54, 0.06);
      feather.rotation.z = -0.58;
      feather.rotation.x = 0.2;
      headGroup.add(hatBrim, hatBand, hat, feather);
    }

    // Back Quiver with Seasonal Fletching
    const quiverGrp = new THREE.Group();
    quiverGrp.position.set(-0.2, 0.62, 0.3);
    quiverGrp.rotation.z = -0.32;
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.48, 8), sid === 2 ? clothMat : m.leather);
    const qTrim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 10).rotateX(Math.PI / 2), trimMat);
    qTrim.position.y = 0.23;
    quiverGrp.add(quiver, qTrim);
    for (const [ax, az] of [[-0.04, 0.02], [0.04, 0.01], [0, -0.04]]) {
      const aShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 5), m.wood);
      aShaft.position.set(ax, 0.32, az);
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), sid === 1 ? m.crimson : accentGlowMat);
      fletch.position.set(ax, 0.44, az);
      quiverGrp.add(aShaft, fletch);
    }
    rig.add(quiverGrp);

    // Seasonal Bow Silhouettes inside bowGroup (stowed cleanly when Archer throws Fish by hand!)
    bowGroup = new THREE.Group();
    weaponPivot.add(bowGroup);
    if (sid === 2 || sid === 3) {
      const bowMat = sid === 2 ? icePlateMat : obsidianMat;
      const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 6, 14, Math.PI), bowMat);
      bowArc.rotation.y = Math.PI / 2;
      bowArc.rotation.z = -Math.PI / 2;
      bowArc.position.set(0, 0.06, -0.2);
      for (const ty of [-0.42, 0.42]) {
        const limbTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), accentGlowMat);
        limbTip.position.set(0, 0.06 + ty, -0.22);
        bowGroup.add(limbTip);
      }
      const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.88, 4), accentGlowMat);
      bowString.position.set(0, 0.06, -0.18);
      bowGroup.add(bowArc, bowString);
    } else {
      const glbBow = AssetLibrary.instantiateStatic('weapons/bow_golden', 0.96, { fitAxis: 'max', castShadow: true, receiveShadow: false });
      if (glbBow) {
        glbBow.position.set(0.02, -0.42, -0.22);
        glbBow.rotation.y = Math.PI / 2;
        bowGroup.add(glbBow);
      } else {
        const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 16, Math.PI), m.wood);
        bowArc.rotation.y = Math.PI / 2;
        bowArc.rotation.z = -Math.PI / 2;
        bowArc.position.set(0, 0.05, -0.18);
        bowGroup.add(bowArc);
      }
    }
    bowArrow = new THREE.Group();
    const glbArrow = sid === 1 ? AssetLibrary.instantiateStatic('weapons/arrow', 0.76, { fitAxis: 'max', castShadow: false }) : null;
    if (glbArrow) {
      glbArrow.rotation.y = Math.PI;
      glbArrow.position.set(0, 0.04, -0.36);
      bowArrow.add(glbArrow);
    } else {
      const nockShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 5).rotateX(Math.PI / 2), trimMat);
      nockShaft.position.set(0, 0.05, -0.36);
      const nockTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 4).rotateX(-Math.PI / 2), accentGlowMat);
      nockTip.position.set(0, 0.05, -0.74);
      bowArrow.add(nockShaft, nockTip);
    }
    bowGroup.add(bowArrow);

    // Articulated Archer Balance Arm (Left) & Throwing Arm + Held 3D Fish (Right) for Fish Throw & Idle!
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.34, 0.66, -0.06);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.28, 8), sid === 1 ? m.emeraldCloth : clothMat);
    lArm.rotation.x = Math.PI * 0.35;
    lArm.position.set(-0.02, -0.06, -0.1);
    const lPaw = new THREE.Mesh(g.catPaw, furMat);
    lPaw.scale.setScalar(0.84);
    lPaw.position.set(-0.02, -0.1, -0.22);
    leftArmPivot.add(lArm, lPaw);
    rig.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.36, 0.68, -0.05);
    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.3, 8), sid === 1 ? m.emeraldCloth : clothMat);
    rArm.rotation.x = Math.PI * 0.35;
    rArm.position.set(0.02, -0.06, -0.11);
    const rPaw = new THREE.Mesh(g.catPaw, furMat);
    rPaw.scale.setScalar(0.86);
    rPaw.position.set(0.03, -0.1, -0.24);
    rightArmPivot.add(rArm, rPaw);

    // Sculpted 3D Fish gripped directly inside Archer's right paw during Fish Throw!
    handFishGroup = new THREE.Group();
    handFishGroup.position.set(0.03, -0.08, -0.34);
    const fishBodyMat = getSeasonalMat('handFishBody', () => new THREE.MeshPhysicalMaterial({ color: 0x4fd4f5, roughness: 0.18, metalness: 0.25, clearcoat: 1.0 }));
    const fishFinMat = getSeasonalMat('handFishFin', () => new THREE.MeshStandardMaterial({ color: 0x1d7ca8, roughness: 0.42 }));
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), fishBodyMat);
    fBody.scale.set(0.68, 0.92, 1.85);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 4), fishFinMat);
    fTail.rotation.x = Math.PI / 2;
    fTail.position.set(0, 0, 0.28);
    const fDorsal = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), fishFinMat);
    fDorsal.position.set(0, 0.14, 0.02);
    const fEyeL = new THREE.Mesh(g.catEyeGlint, m.eyeDark);
    fEyeL.position.set(-0.07, 0.03, -0.16);
    const fEyeR = new THREE.Mesh(g.catEyeGlint, m.eyeDark);
    fEyeR.position.set(0.07, 0.03, -0.16);
    handFishGroup.add(fBody, fTail, fDorsal, fEyeL, fEyeR);
    handFishGroup.visible = false;
    rightArmPivot.add(handFishGroup);
    rig.add(rightArmPivot);

    // Stage 17 Archer Ultimate Rig: Nine-Tailed Spectral Fox Predator (9 glowing energy tails + spiritual bow aura)
    nineTailsGroup = new THREE.Group();
    nineTailsGroup.position.set(0, 0.56, 0.34);
    nineTailsGroup.visible = false;
    const spiritTailMat = getSeasonalMat(
      'archerSpiritTailMat',
      () =>
        new THREE.MeshBasicMaterial({
          color: 0x62f5ff,
          transparent: true,
          opacity: 0.88,
          toneMapped: false,
        })
    );
    const spiritTipMat = getSeasonalMat(
      'archerSpiritTipMat',
      () =>
        new THREE.MeshBasicMaterial({
          color: 0xe29cff,
          transparent: true,
          opacity: 0.94,
          toneMapped: false,
        })
    );
    const tailParts = [];
    const tailGeo = new THREE.ConeGeometry(0.11, 1.05, 6);
    tailGeo.translate(0, 0.52, 0);
    const tipGeo = new THREE.ConeGeometry(0.068, 0.42, 6);
    tipGeo.translate(0, 1.02, 0);
    for (let ti = 0; ti < 9; ti++) {
      const frac = (ti - 4) / 4; // -1 .. +1
      const tPivot = new THREE.Group();
      const baseZ = -frac * 1.18;
      const baseX = 0.46 + (1 - Math.abs(frac)) * 0.24;
      tPivot.rotation.set(baseX, frac * 0.22, baseZ);
      tPivot.userData.baseRotX = baseX;
      tPivot.userData.baseRotZ = baseZ;
      const bodyM = new THREE.Mesh(tailGeo, spiritTailMat);
      const tipM = new THREE.Mesh(tipGeo, spiritTipMat);
      tPivot.add(bodyM, tipM);
      tPivot.scale.setScalar(0.01);
      nineTailsGroup.add(tPivot);
      tailParts.push(tPivot);
    }
    nineTailsGroup.userData.tails = tailParts;
    rig.add(nineTailsGroup);

    spiritBowAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.045, 6, 20),
      spiritTailMat
    );
    spiritBowAura.rotation.y = Math.PI / 2;
    spiritBowAura.position.set(0, 0.06, -0.2);
    spiritBowAura.visible = false;
    bowGroup.add(spiritBowAura);
  } else if (catClass === 'knight') {
    // Distinct Seasonal Knight Armor & Weapons + Stage 17 Detachable Armor & Buff Muscle Rig for Berserk Ultimate!
    armorParts = [];
    const registerArmorPart = (obj, popX, popY, popZ, spinX, spinZ) => {
      armorParts.push({
        obj,
        basePos: obj.position.clone(),
        baseRot: obj.rotation.clone(),
        baseScale: obj.scale.clone(),
        popDir: new THREE.Vector3(popX, popY, popZ),
        spinX,
        spinZ,
      });
    };

    const plateMat = sid === 2 ? icePlateMat : sid === 3 ? obsidianMat : m.steel;
    const armor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.54, 10), plateMat);
    armor.position.set(0, 0.55, 0);
    rig.add(armor);
    registerArmorPart(armor, 0, 0.9, 0.95, 2.2, 1.4);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.24), plateMat);
    chestPlate.position.set(0, 0.58, -0.2);
    rig.add(chestPlate);
    registerArmorPart(chestPlate, 0, 0.85, -1.35, -3.4, 0.6);

    const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 6, 14), sid === 2 ? snowFurTrimMat : trimMat);
    gorget.rotation.x = Math.PI / 2;
    gorget.position.set(0, 0.78, 0);
    rig.add(gorget);
    registerArmorPart(gorget, 0.45, 1.25, -0.5, 2.8, -2.2);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 14), m.leather);
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, 0.36, 0);
    rig.add(belt);
    for (const sx of [-0.36, 0.36]) {
      const pauldron = new THREE.Mesh(g.catPauldron, plateMat);
      pauldron.position.set(sx, 0.74, -0.02);
      pauldron.rotation.z = sx < 0 ? 0.32 : -0.32;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 12), trimMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.01;
      pauldron.add(trim);
      if (sid === 3 || sid === 5) {
        const spk = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), accentGlowMat);
        spk.position.set(0, 0.16, 0);
        pauldron.add(spk);
      }
      rig.add(pauldron);
      registerArmorPart(pauldron, sx * 3.8, 1.15, -0.2, 2.4, sx * 6.5);
    }
    capeMesh = new THREE.Group();
    capeMesh.position.set(0, 0.52, 0.16);
    capeMesh.rotation.x = 0.22;
    const capeBodyMat = sid === 1 ? m.crimson : clothMat.clone();
    capeBodyMat.side = THREE.DoubleSide;
    const capeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.39, 0.66, 8, 1, true, Math.PI * 0.72, Math.PI * 0.56), capeBodyMat);
    const capeHem = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.08, 8, 1, true, Math.PI * 0.72, Math.PI * 0.56), trimMat);
    capeHem.position.y = -0.3;
    capeMesh.add(capeBody, capeHem);
    rig.add(capeMesh);
    registerArmorPart(capeMesh, 0, 0.95, 1.55, 3.2, 0.4);

    // Sculpted Cartoony Buff Muscle Cat Body (hidden until Berserk Muscle Cat Ultimate!)
    muscleGroup = new THREE.Group();
    muscleGroup.visible = false;
    const buffTorso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), furMat);
    buffTorso.scale.set(1.24, 1.02, 0.92);
    buffTorso.position.set(0, 0.62, -0.04);
    muscleGroup.add(buffTorso);
    for (const sx of [-1, 1]) {
      // Sculpted pecs, huge deltoids & flexing biceps!
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), furMat);
      pec.scale.set(1.08, 0.85, 0.72);
      pec.position.set(sx * 0.2, 0.69, -0.35);
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), furMat);
      delt.position.set(sx * 0.52, 0.76, -0.02);
      const bicep = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), furMat);
      bicep.scale.set(0.95, 1.15, 0.95);
      bicep.position.set(sx * 0.64, 0.62, -0.14);
      muscleGroup.add(pec, delt, bicep);
    }
    // 6-pack abs silhouette on belly
    for (let row = 0; row < 3; row++) {
      for (const sx of [-0.09, 0.09]) {
        const ab = new THREE.Mesh(new THREE.SphereGeometry(0.072, 6, 6), m.muzzleCream);
        ab.scale.set(1.05, 0.78, 0.55);
        ab.position.set(sx, 0.52 - row * 0.1, -0.36);
        muscleGroup.add(ab);
      }
    }
    // Heroic crimson berserk headband wrapped over brow!
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 6, 16).rotateX(Math.PI / 2), m.crimson);
    headband.position.set(0, 1.18, 0.01);
    muscleGroup.add(headband);
    rig.add(muscleGroup);

    // Distinct Seasonal Helmets (grouped so helmet cartoon-pops upward during Berserk Muscle Cat!)
    const helmGroup = new THREE.Group();
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), plateMat);
    helm.position.set(0, 0.07, 0.02);
    helmGroup.add(helm);
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.028, 6, 16), trimMat);
    helmRim.rotation.x = Math.PI / 2;
    helmRim.position.set(0, 0.12, 0.02);
    helmGroup.add(helmRim);

    if (sid === 2) {
      // Ice Guardian: Swept Glacial Crystal Horns + Frost Brow Gem
      for (const sx of [-1, 1]) {
        const hMesh = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 5), accentGlowMat);
        hMesh.position.set(sx * 0.36, 0.42, 0.02);
        hMesh.rotation.z = -sx * 0.58;
        helmGroup.add(hMesh);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentGlowMat);
      gem.position.set(0, 0.22, -0.4);
      helmGroup.add(gem);
    } else if (sid === 3) {
      // Magma Berserker: Heavy Curved Volcanic Bull Horns + Glowing Ridge Crest
      for (const sx of [-1, 1]) {
        const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 6), obsidianMat);
        h1.position.set(sx * 0.38, 0.42, 0);
        h1.rotation.z = -sx * 0.72;
        helmGroup.add(h1);
      }
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.46), accentGlowMat);
      crest.position.set(0, 0.46, 0.04);
      helmGroup.add(crest);
    } else {
      for (const sx of [-0.38, 0.38]) {
        const cheekGuard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.18), plateMat);
        cheekGuard.position.set(sx, 0.02, -0.14);
        cheekGuard.rotation.z = sx < 0 ? 0.18 : -0.18;
        helmGroup.add(cheekGuard);
      }
      const plume = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.068, 7, 12, Math.PI * 0.85), sid === 1 ? m.crimson : accentGlowMat);
      plume.rotation.y = Math.PI / 2;
      plume.rotation.z = 0.25;
      plume.position.set(0, 0.44, 0.06);
      helmGroup.add(plume);
    }
    headGroup.add(helmGroup);
    registerArmorPart(helmGroup, 0.15, 1.85, 0.35, -3.8, 2.4);

    // Distinct Seasonal Shield + Articulated Shoulder-to-Wrist Sword Arm Hierarchy!
    shieldPivot = new THREE.Group();
    shieldPivot.position.set(-0.44, 0.58, -0.18);
    shieldPivot.rotation.y = 0.42;
    const leftGauntlet = new THREE.Mesh(g.catPaw, plateMat);
    leftGauntlet.position.set(0.04, -0.02, 0.04);
    shieldPivot.add(leftGauntlet);
    if (sid === 2) {
      // Ice Guardian: Hexagonal Crystalline Ice Tower Shield
      const hexShield = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.12, 6).rotateX(Math.PI / 2), icePlateMat);
      const hexCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), accentGlowMat);
      hexCore.position.z = -0.08;
      shieldPivot.add(hexShield, hexCore);
    } else if (sid === 3) {
      // Magma Berserker: Spiked Round Basalt Buckler with Molten Boss
      const buckler = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 10).rotateX(Math.PI / 2), obsidianMat);
      const bossSpike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 6).rotateX(-Math.PI / 2), accentGlowMat);
      bossSpike.position.z = -0.14;
      shieldPivot.add(buckler, bossSpike);
    } else {
      const glbShield = AssetLibrary.instantiateStatic('weapons/shield_celtic', 0.72, { castShadow: true, receiveShadow: false });
      if (glbShield) {
        glbShield.position.set(0, -0.34, 0);
        glbShield.rotation.y = Math.PI;
        shieldPivot.add(glbShield);
      } else {
        const shieldTop = new THREE.Mesh(g.catShieldTop, plateMat);
        shieldTop.position.y = 0.12;
        shieldPivot.add(shieldTop);
      }
    }
    rig.add(shieldPivot);
    registerArmorPart(shieldPivot, -1.65, 0.75, -0.45, 1.8, -3.6);

    // Shoulder pivot -> Forearm + Gauntlet Grip -> Wrist Weapon Pivot (natural weighted sword arcs!)
    swordArmPivot = new THREE.Group();
    swordArmPivot.position.set(0.42, 0.68, -0.06);
    rig.add(swordArmPivot);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.28, 8), plateMat);
    upperArm.rotation.x = Math.PI * 0.38;
    upperArm.position.set(0.03, -0.05, -0.1);
    const rightGauntlet = new THREE.Mesh(g.catPaw, trimMat);
    rightGauntlet.position.set(0.04, -0.08, -0.2);
    swordArmPivot.add(upperArm, rightGauntlet);

    // Reparent weaponPivot cleanly onto the Knight's right gauntlet hand!
    rig.remove(weaponPivot);
    weaponPivot.position.set(0.04, -0.08, -0.22);
    swordArmPivot.add(weaponPivot);
    if (sid === 3) {
      // Magma Berserker: Twin-Edged Molten Battle-Axe!
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.15, 6), obsidianMat);
      haft.position.y = 0.32;
      const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.56), obsidianMat);
      axeHead.position.y = 0.76;
      const axeEdge = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 8, 1, false, -0.8, 1.6).rotateZ(Math.PI / 2), accentGlowMat);
      axeEdge.position.set(0, 0.76, -0.12);
      weaponPivot.add(haft, axeHead, axeEdge);
    } else if (sid === 2) {
      // Ice Guardian: Glowing Crystal Frost Greatsword!
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.1), trimMat);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.88, 0.18), icePlateMat);
      blade.position.y = 0.48;
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 4), accentGlowMat);
      bladeTip.position.y = 1.04;
      weaponPivot.add(hilt, blade, bladeTip);
    } else {
      const glbSword = AssetLibrary.instantiateStatic('weapons/sword_golden', 1.22, { castShadow: true, receiveShadow: false });
      if (glbSword) {
        glbSword.position.set(0, -0.14, 0);
        weaponPivot.add(glbSword);
      } else {
        const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.09), m.gold);
        const blade = new THREE.Mesh(g.catBlade, m.steel);
        blade.position.set(0, 0.4, 0);
        weaponPivot.add(hilt, blade);
      }
    }
    // Natural battle-ready guard angle (blade angled upward & slightly forward-right)
    swordArmPivot.rotation.set(0.14, -0.18, -0.12);
    weaponPivot.rotation.set(-0.34, 0, -0.16);
  } else if (catClass === 'mage') {
    // Distinct Seasonal Mage Robe, Hat/Crown & Staff!
    const robeMat = sid === 1 ? m.indigoCloth : clothMat;
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.88, 12), robeMat);
    robe.position.set(0, 0.44, 0);
    const capelet = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 12), sid === 2 ? snowFurTrimMat : robeMat);
    capelet.position.set(0, 0.72, 0);
    const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.032, 6, 14).rotateX(Math.PI / 2), trimMat);
    capeTrim.position.set(0, 0.56, 0);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.042, 6, 14).rotateX(Math.PI / 2), trimMat);
    sash.position.set(0, 0.42, 0);
    rig.add(robe, capelet, capeTrim, sash);

    if (sid === 2) {
      // Snow Sorcerer: 5-Spike Crystalline Snowflake Diadem Crown!
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 6, 16).rotateX(Math.PI / 2), icePlateMat);
      crownRing.position.set(0, 0.34, 0);
      headGroup.add(crownRing);
      for (let sp = 0; sp < 5; sp++) {
        const ang = (sp / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, sp === 0 ? 0.56 : 0.38, 4), accentGlowMat);
        spike.position.set(Math.sin(ang) * 0.33, 0.54 + (sp === 0 ? 0.08 : 0), -Math.cos(ang) * 0.33);
        headGroup.add(spike);
      }
    } else if (sid === 3) {
      // Ember Wizard: Blazing Flame-Crest Crown!
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.045, 6, 16).rotateX(Math.PI / 2), obsidianMat);
      circlet.position.set(0, 0.34, 0);
      headGroup.add(circlet);
      for (const [fx, fy, fz, h] of [[0, 0.62, -0.34, 0.52], [-0.26, 0.52, -0.22, 0.36], [0.26, 0.52, -0.22, 0.36]]) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, h, 5), accentGlowMat);
        fl.position.set(fx, fy, fz);
        headGroup.add(fl);
      }
    } else {
      // Forest / Moonlit / Shadow Wizard Hat
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.6, 0.06, 16), robeMat);
      brim.position.set(0, 0.34, 0.02);
      const coneLow = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.44, 12), robeMat);
      coneLow.position.set(0, 0.56, 0.04);
      coneLow.rotation.x = 0.14;
      const coneTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 10), robeMat);
      coneTip.position.set(0.08, 0.92, 0.18);
      coneTip.rotation.x = 0.58;
      coneTip.rotation.z = -0.24;
      const tipStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), trimMat);
      tipStar.position.set(0.16, 1.12, 0.34);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.042, 6, 16).rotateX(Math.PI / 2), trimMat);
      band.position.set(0, 0.38, 0.02);
      const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), accentGlowMat);
      buckle.position.set(0, 0.4, -0.35);
      headGroup.add(brim, coneLow, coneTip, tipStar, band, buckle);
    }

    // Seasonal Magic Staff
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.38, 8), sid === 2 ? icePlateMat : sid === 3 ? obsidianMat : m.wood);
    staff.position.set(0, 0.25, -0.15);
    const cradle = new THREE.Mesh(
      sid === 3 ? new THREE.TorusGeometry(0.26, 0.045, 6, 14) : new THREE.TorusGeometry(0.24, 0.036, 6, 14, Math.PI * 1.35),
      trimMat
    );
    cradle.position.set(0, 1.0, -0.15);
    cradle.rotation.z = Math.PI * 0.82;
    crystalMesh = new THREE.Mesh(
      sid === 3 ? new THREE.DodecahedronGeometry(0.2, 0) : new THREE.OctahedronGeometry(0.24, 0),
      sid === 1 ? m.arcaneCrystal : accentGlowMat
    );
    crystalMesh.position.set(0, 1.02, -0.15);
    orbitOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), trimMat);
    orbitOrb.position.set(-0.34, 0.95, -0.2);
    weaponPivot.position.set(0.42, 0.52, -0.1);
    weaponPivot.add(staff, cradle, crystalMesh, orbitOrb);

    // Mage Free Spellcasting Left Arm + Subtle Arcane Hand Spark for expressive idle & cast!
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.36, 0.66, -0.06);
    const mSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 8), robeMat);
    mSleeve.rotation.x = Math.PI * 0.38;
    mSleeve.position.set(-0.02, -0.06, -0.11);
    const mPaw = new THREE.Mesh(g.catPaw, furMat);
    mPaw.scale.setScalar(0.82);
    mPaw.position.set(-0.02, -0.1, -0.22);
    castSparkMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), sid === 1 ? m.arcaneCrystal : accentGlowMat);
    castSparkMesh.position.set(-0.02, -0.02, -0.3);
    castSparkMesh.scale.setScalar(0.01);
    leftArmPivot.add(mSleeve, mPaw, castSparkMesh);
    rig.add(leftArmPivot);
  } else if (catClass === 'cannon') {
    // Distinct Seasonal Artillery Engineer & Cannon!
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.54, 10), sid === 1 ? m.leather : clothMat);
    vest.position.set(0, 0.52, 0);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.038, 6, 12).rotateX(Math.PI / 2), trimMat);
    belt.position.set(0, 0.38, 0);
    rig.add(vest, belt);

    const engCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
      sid === 2 ? snowFurTrimMat : sid === 3 ? obsidianMat : m.leather
    );
    engCap.position.set(0, 0.1, 0.02);
    const capBrim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 14).rotateX(Math.PI / 2), trimMat);
    capBrim.position.set(0, 0.15, 0.02);
    headGroup.add(engCap, capBrim);
    for (const gx of [-0.15, 0.15]) {
      const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.034, 6, 12), trimMat);
      goggle.position.set(gx, 0.22, -0.37);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 8), sid === 1 ? m.arcaneCrystal : accentGlowMat);
      lens.position.set(gx, 0.22, -0.38);
      lens.rotation.y = Math.PI;
      headGroup.add(goggle, lens);
    }

    const torchStick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.62, 6), m.wood);
    torchStick.position.set(0, 0.22, -0.1);
    const torchEmber = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshBasicMaterial({ color: sid === 2 ? 0x7ef6ff : 0xffa638, toneMapped: false })
    );
    torchEmber.position.set(0, 0.56, -0.1);
    weaponPivot.position.set(-0.34, 0.55, -0.2);
    weaponPivot.add(torchStick, torchEmber);

    // Cannon Engineer Right Arm (checks breech / balances recoil!)
    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.36, 0.64, -0.06);
    const cArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.28, 8), sid === 1 ? m.leather : clothMat);
    cArm.rotation.x = Math.PI * 0.32;
    cArm.position.set(0.02, -0.06, -0.1);
    const cPaw = new THREE.Mesh(g.catPaw, furMat);
    cPaw.scale.setScalar(0.84);
    cPaw.position.set(0.02, -0.1, -0.21);
    rightArmPivot.add(cArm, cPaw);
    rig.add(rightArmPivot);

    rig.position.set(0.64, 0, 0.18);

    // Distinct Seasonal Cannon Barrel & Carriage Geometry
    const cannonGroup = new THREE.Group();
    const carriageMat = sid === 2 ? icePlateMat : sid === 3 ? obsidianMat : m.wood;
    const barrelMat = sid === 2 ? icePlateMat : sid === 3 ? obsidianMat : m.darkSteel;
    const bandMat = sid === 1 ? m.brass : accentGlowMat;
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.98), carriageMat);
    carriage.position.set(0, 0.32, 0);
    carriage.castShadow = true;
    cannonGroup.add(carriage);
    for (const wx of [-0.46, 0.46]) {
      const wheelGrp = new THREE.Group();
      wheelGrp.position.set(wx, 0.32, 0.05);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 6, 14).rotateY(Math.PI / 2), barrelMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 8).rotateZ(Math.PI / 2), bandMat);
      const sp1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.06), carriageMat);
      const sp2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.54), carriageMat);
      wheelGrp.add(rim, hub, sp1, sp2);
      cannonGroup.add(wheelGrp);
      const trun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.24), bandMat);
      trun.position.set(wx * 0.78, 0.56, 0.04);
      cannonGroup.add(trun);
    }
    cannonBarrel = new THREE.Group();
    cannonBarrel.position.set(0, 0.7, 0);
    // Hexagonal Glacier Mortar (Snow) vs Flanged Dragon-Jaw Magma Cannon (Lava) vs Round Brass Bombard (Forest)
    const tubeSegs = sid === 2 ? 6 : sid === 3 ? 8 : 14;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 1.42, tubeSegs), barrelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0, -0.2);
    tube.castShadow = true;
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 8, tubeSegs), bandMat);
    muzzleRing.position.set(0, 0, -0.88);
    const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.044, 6, tubeSegs), bandMat);
    midRing.position.set(0, 0, -0.24);
    const breechRing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.058, 8, tubeSegs), bandMat);
    breechRing.position.set(0, 0, 0.38);
    const cascabel = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bandMat);
    cascabel.position.set(0, 0, 0.58);
    cannonBarrel.add(tube, muzzleRing, midRing, breechRing, cascabel);
    if (sid === 3) {
      // Volcanic Dragon-Jaw Horns on barrel muzzle!
      for (const sx of [-0.26, 0.26]) {
        const jawSpike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 5), accentGlowMat);
        jawSpike.rotation.x = -Math.PI / 2;
        jawSpike.position.set(sx, 0.16, -0.95);
        cannonBarrel.add(jawSpike);
      }
    } else if (sid === 2) {
      // Floating frost crystal fins on glacier mortar
      for (const sx of [-0.32, 0.32]) {
        const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentGlowMat);
        fin.scale.set(0.5, 1.0, 2.2);
        fin.position.set(sx, 0.06, -0.3);
        cannonBarrel.add(fin);
      }
    }
    cannonGroup.add(cannonBarrel);

    // Stage 17 Cannon Ultimate Rig: Catastrophe Walking Fortress (4 deployable stabilizer legs + 2 armor cheek wings + muzzle core)
    const fLegs = [];
    const legGeo = new THREE.BoxGeometry(0.14, 0.56, 0.22);
    const footGeo = new THREE.BoxGeometry(0.24, 0.1, 0.3);
    const legAngles = [
      { x: -0.48, z: -0.42, outX: -0.34, outZ: -0.28 },
      { x: 0.48, z: -0.42, outX: 0.34, outZ: -0.28 },
      { x: -0.48, z: 0.42, outX: -0.34, outZ: 0.28 },
      { x: 0.48, z: 0.42, outX: 0.34, outZ: 0.28 },
    ];
    for (let li = 0; li < legAngles.length; li++) {
      const cfgL = legAngles[li];
      const legPiv = new THREE.Group();
      legPiv.position.set(cfgL.x, 0.32, cfgL.z);
      const strut = new THREE.Mesh(legGeo, barrelMat);
      strut.position.set(0, -0.18, 0);
      const pad = new THREE.Mesh(footGeo, bandMat);
      pad.position.set(0, -0.44, 0);
      legPiv.add(strut, pad);
      legPiv.visible = false;
      cannonGroup.add(legPiv);
      fLegs.push({ obj: legPiv, baseX: cfgL.x, baseZ: cfgL.z, outX: cfgL.outX, outZ: cfgL.outZ });
    }
    const fWings = [];
    const wingGeo = new THREE.BoxGeometry(0.12, 0.48, 0.88);
    for (const sx of [-1, 1]) {
      const wMesh = new THREE.Mesh(wingGeo, barrelMat);
      const wTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.92), bandMat);
      wTrim.position.y = 0.2;
      wMesh.add(wTrim);
      wMesh.position.set(sx * 0.46, 0.62, -0.05);
      wMesh.visible = false;
      cannonGroup.add(wMesh);
      fWings.push({ obj: wMesh, side: sx });
    }
    const muzzleChargeMat = getSeasonalMat(
      'cannonMuzzleChargeMat',
      () => new THREE.MeshBasicMaterial({ color: 0xffa838, toneMapped: false })
    );
    const muzzleCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), muzzleChargeMat);
    muzzleCore.position.set(0, 0, -1.0);
    muzzleCore.scale.setScalar(0.01);
    muzzleCore.visible = false;
    cannonBarrel.add(muzzleCore);
    fortressParts = { legs: fLegs, wings: fWings, muzzleCore, cannonGroup };

    root.add(cannonGroup);
  }

  // Evolution Aura Ring (sits cleanly flat above ground at y=0.08, spins on Y so NEVER clips terrain!)
  const evoRing = new THREE.Mesh(g.ringAura, m.evoAura);
  evoRing.position.set(0, 0.08, 0);
  evoRing.visible = false;
  root.add(evoRing);

  let auraRing = null;
  if (catClass === 'knight') {
    const auraMat = getSeasonalMat(
      'knightGuardianRing',
      () =>
        new THREE.MeshBasicMaterial({
          color: 0x7ef6d8,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
    );
    auraRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.38, 28).rotateX(-Math.PI / 2), auraMat);
    auraRing.position.set(0, 0.09, 0);
    auraRing.visible = false;
    root.add(auraRing);
  }

  // Keep shadow silhouette crisp on torso/head/weapon while skipping tiny micro facial details from shadow pass
  headGroup.traverse((c) => {
    if (c.isMesh && c.geometry) {
      if (!c.geometry.boundingSphere) c.geometry.computeBoundingSphere();
      if (c.geometry.boundingSphere && c.geometry.boundingSphere.radius < 0.22) {
        c.castShadow = false;
      }
    }
  });

  return {
    root,
    rig,
    rigBasePos: rig.position.clone(),
    headGroup,
    earPivots,
    tailPivot,
    weaponPivot,
    bowGroup,
    handFishGroup,
    castSparkMesh,
    cannonBarrel,
    crystalMesh,
    orbitOrb,
    bowArrow,
    capeMesh,
    shieldPivot,
    swordArmPivot,
    leftArmPivot,
    rightArmPivot,
    feet,
    evoRing,
    auraRing,
    armorParts,
    muscleGroup,
    nineTailsGroup,
    spiritBowAura,
    fortressParts,
  };
}

// Build stylized procedural 3D Enemy & Boss meshes with distinct silhouettes and animation hooks
export function createEnemyModel(type, isElite = false) {
  initSharedAssets();
  const g = sharedCache.geo;
  const m = sharedCache.mat;
  const def = ENEMY_TYPES[type] || {};
  const arch = def.archetype || type;
  const primaryHex = def.color ?? 0x5c8f36;
  const accentHex = def.accent ?? 0xffb833;
  const isRangedBehavior = def.behavior === 'ranged';

  const makeMat = (hex, rough = 0.62, metal = 0.12, emissiveHex = null, emissiveInt = 0) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: rough,
      metalness: metal,
      ...(emissiveHex !== null ? { emissive: new THREE.Color(emissiveHex), emissiveIntensity: emissiveInt } : {}),
    });

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Stage 8 Rigged Animated CC0 GLB Path (KayKit Skeletons + Quaternius Monsters/Dragon/Knight with AnimationMixer!)
  const rigSpec = RIGGED_ENEMY_MAP[arch];
  if (rigSpec && AssetLibrary.hasModel(rigSpec.key)) {
    const rigged = AssetLibrary.instantiateRigged(rigSpec.key, rigSpec.height, {
      tintColor: rigSpec.tint ? primaryHex : undefined,
      tintStrength: rigSpec.tint ?? 0,
      emissiveHex: accentHex,
      emissiveIntensity: 1.5,
      attackStyle: rigSpec.attackStyle || 'melee',
      facingYaw: rigSpec.facingYaw || 0,
    });
    if (rigged) {
      bodyGroup.add(rigged.root);
      const flashMeshes = [];
      rigged.root.traverse((obj) => {
        if (obj.isMesh) flashMeshes.push(obj);
      });
      const animRefs = {
        bodyGroup,
        flashMeshes,
        rigged,
        isRigged: true,
        chargeRing: null,
        eliteCrown: null,
        auraRing: null,
      };
      if (rigSpec.bossAura) {
        const aura = new THREE.Mesh(
          new THREE.RingGeometry(2.15, 2.75, 32).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: rigSpec.bossAura,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        aura.position.y = 0.08;
        root.add(aura);
        animRefs.auraRing = aura;
      }
      if (isRangedBehavior) {
        const chargeRing = new THREE.Mesh(
          new THREE.RingGeometry(0.58, 0.86, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
          })
        );
        chargeRing.position.y = 0.12;
        chargeRing.visible = false;
        root.add(chargeRing);
        animRefs.chargeRing = chargeRing;
      }
      if (isElite) {
        const eliteCrown = new THREE.Mesh(g.eliteCrown, m.eliteGold);
        eliteCrown.position.y = rigSpec.height + 0.25;
        bodyGroup.add(eliteCrown);
        animRefs.eliteCrown = eliteCrown;
      }
      return { root, animRefs };
    }
  }

  const animRefs = {
    bodyGroup,
    wings: null,
    weapon: null,
    core: null,
    legs: null,
    halo: null,
    auraRing: null,
    chargeRing: null,
    flashMeshes: [],
  };

  if (arch === 'slime') {
    const outer = new THREE.Mesh(g.slimeBody, makeMat(primaryHex, 0.2, 0.05));
    outer.position.y = 0.5;
    outer.scale.set(1.08, 0.85, 1.08);
    outer.castShadow = true;
    const inner = new THREE.Mesh(g.slimeCore, makeMat(accentHex, 0.25, 0, accentHex, 0.5));
    inner.position.y = 0.42;
    for (const ex of [-0.2, 0.2]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeDark);
      eye.position.set(ex, 0.56, 0.48);
      bodyGroup.add(eye);
    }
    bodyGroup.add(outer, inner);
    animRefs.flashMeshes.push(outer);
  } else if (arch === 'goblin') {
    const skinMat = makeMat(primaryHex, 0.72, 0.04);
    const clothMat = makeMat(accentHex, 0.82, 0.05);
    const torso = new THREE.Mesh(g.goblinBody, clothMat);
    torso.position.y = 0.48;
    torso.castShadow = true;
    const head = new THREE.Mesh(g.goblinHead, skinMat);
    head.position.y = 0.96;
    head.castShadow = true;
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(g.catEarOuter, skinMat);
      ear.position.set(sx * 0.32, 0.98, 0);
      ear.rotation.z = -sx * 1.15;
      bodyGroup.add(ear);
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.position.set(sx * 0.12, 0.98, 0.27);
      bodyGroup.add(eye);
    }
    // Distinct seasonal headgear: fur hood for snow_goblin, crystal horns for void_gremlin, leaf cap for forest_goblin
    if (type === 'snow_goblin') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 6, 12).rotateX(Math.PI / 2), m.muzzleCream);
      collar.position.y = 0.74;
      bodyGroup.add(collar);
    } else if (type === 'void_gremlin') {
      const hornMat = makeMat(accentHex, 0.2, 0.2, accentHex, 1.4);
      for (const sx of [-0.15, 0.15]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 5), hornMat);
        horn.position.set(sx, 1.32, 0);
        bodyGroup.add(horn);
      }
    }
    const dagger = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.12), m.steel);
    dagger.position.set(0.36, 0.6, 0.25);
    dagger.rotation.x = 0.8;
    bodyGroup.add(torso, head, dagger);
    animRefs.weapon = dagger;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'golem') {
    // Broad Stone / Rune-Moss Golem with boulder pauldrons and glowing core
    const rockMat = makeMat(primaryHex, 0.88, 0.08);
    const runeMat = makeMat(accentHex, 0.22, 0.15, accentHex, 1.35);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), rockMat);
    torso.position.y = 0.96;
    torso.scale.set(1.12, 1.1, 0.9);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.54), rockMat);
    head.position.set(0, 1.66, 0.12);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
    core.position.set(0, 1.0, 0.58);
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
      sh.position.set(sx * 0.85, 1.32, 0);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), rockMat);
      fist.position.set(sx * 0.96, 0.62, 0.25);
      fist.castShadow = true;
      const eye = new THREE.Mesh(g.smallEye, runeMat);
      eye.scale.setScalar(1.3);
      eye.position.set(sx * 0.15, 1.68, 0.41);
      bodyGroup.add(sh, fist, eye);
    }
    bodyGroup.add(torso, head, core);
    animRefs.core = core;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'archer') {
    // Distinct Ranged Archer Monster with hooded cloak, quiver, recurve longbow, and glowing arrow
    const cloakMat = makeMat(primaryHex, 0.78, 0.06);
    const trimMat = makeMat(accentHex, 0.35, 0.35, accentHex, 0.65);
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.05, 8), cloakMat);
    cloak.position.y = 0.54;
    cloak.castShadow = true;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.54, 7), cloakMat);
    hood.position.set(0, 1.24, -0.04);
    hood.rotation.x = -0.25;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), m.eyeDark);
    face.position.set(0, 1.08, 0.08);
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.56, 7), m.leather);
    quiver.position.set(-0.22, 0.92, -0.28);
    quiver.rotation.z = 0.3;
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 6, 14, Math.PI), trimMat);
    bow.position.set(0.36, 0.85, 0.34);
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = -Math.PI / 2;
    for (const sx of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(g.smallEye, trimMat);
      eye.position.set(sx, 1.1, 0.28);
      bodyGroup.add(eye);
    }
    bodyGroup.add(cloak, hood, face, quiver, bow);
    animRefs.weapon = bow;
    animRefs.flashMeshes.push(cloak, hood);
  } else if (arch === 'boar') {
    // Charging Quadrupedal Wild Boar / Lava Hound / Abyss Hound with curved tusks & bristled crest
    const hideMat = makeMat(primaryHex, 0.76, 0.08);
    const tuskMat = makeMat(accentHex, 0.32, 0.15, accentHex, type === 'wild_boar' ? 0 : 0.9);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.72, 6, 10), hideMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.58), hideMat);
    head.position.set(0, 0.62, 0.66);
    head.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.96), tuskMat);
    ridge.position.set(0, 1.02, 0.04);
    for (const sx of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 5), tuskMat);
      tusk.position.set(sx * 0.24, 0.58, 1.04);
      tusk.rotation.x = 0.65;
      tusk.rotation.z = -sx * 0.35;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowRed);
      eye.position.set(sx * 0.2, 0.74, 0.96);
      bodyGroup.add(tusk, eye);
      for (const sz of [-0.36, 0.32]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.44, 6), hideMat);
        leg.position.set(sx * 0.28, 0.22, sz);
        bodyGroup.add(leg);
      }
    }
    bodyGroup.add(torso, head, ridge);
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'spider') {
    // 8-Legged Giant Arachnid with bulbous abdomen, articulated legs & cluster of glowing eyes
    const shellMat = makeMat(primaryHex, 0.46, 0.28);
    const venomMat = makeMat(accentHex, 0.2, 0.1, accentHex, 1.5);
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), shellMat);
    abdomen.position.set(0, 0.54, -0.44);
    abdomen.scale.set(1.05, 0.85, 1.25);
    abdomen.castShadow = true;
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), venomMat);
    mark.position.set(0, 0.94, -0.46);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), shellMat);
    head.position.set(0, 0.46, 0.36);
    head.castShadow = true;
    const legRefs = [];
    for (const sx of [-1, 1]) {
      for (let l = 0; l < 4; l++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(sx * 0.32, 0.48, 0.28 - l * 0.24);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.65, 5), shellMat);
        upper.position.set(sx * 0.28, 0.14, 0);
        upper.rotation.z = -sx * 0.95;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.68, 5), shellMat);
        lower.position.set(sx * 0.62, -0.18, 0);
        lower.rotation.z = sx * 0.28;
        legPivot.add(upper, lower);
        bodyGroup.add(legPivot);
        legRefs.push(legPivot);
      }
      for (let eIdx = 0; eIdx < 2; eIdx++) {
        const eye = new THREE.Mesh(g.smallEye, venomMat);
        eye.position.set(sx * (0.12 + eIdx * 0.1), 0.54 - eIdx * 0.05, 0.68);
        bodyGroup.add(eye);
      }
    }
    bodyGroup.add(abdomen, mark, head);
    animRefs.legs = legRefs;
    animRefs.core = mark;
    animRefs.flashMeshes.push(abdomen, head);
  } else if (arch === 'shaman') {
    // Masked Tribal / Cryo / Void Shaman with antlered totem mask & orbiting spell staff
    const robeMat = makeMat(primaryHex, 0.72, 0.12);
    const glowMat = makeMat(accentHex, 0.18, 0.2, accentHex, 1.7);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 1.24, 9), robeMat);
    robe.position.y = 0.62;
    robe.castShadow = true;
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.32), m.muzzleCream);
    mask.position.set(0, 1.38, 0.14);
    for (const sx of [-1, 1]) {
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.52, 5), m.wood);
      antler.position.set(sx * 0.28, 1.72, 0.08);
      antler.rotation.z = -sx * 0.42;
      const eye = new THREE.Mesh(g.smallEye, glowMat);
      eye.scale.setScalar(1.25);
      eye.position.set(sx * 0.12, 1.44, 0.32);
      bodyGroup.add(antler, eye);
    }
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.75, 6), m.wood);
    staff.position.set(0.5, 0.92, 0.2);
    const totem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
    totem.position.set(0.5, 1.88, 0.2);
    bodyGroup.add(robe, mask, staff, totem);
    animRefs.core = totem;
    animRefs.flashMeshes.push(robe);
  } else if (arch === 'wyvern') {
    // Sweeping Winged Wyvern / Drake (distinct elongated dragon silhouette flying freely!)
    const scaleMat = makeMat(primaryHex, 0.44, 0.25);
    const wingMat = makeMat(accentHex, 0.5, 0.1, accentHex, 0.45);
    wingMat.side = THREE.DoubleSide;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.9, 6, 10), scaleMat);
    torso.rotation.x = Math.PI / 2;
    torso.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.65, 7), scaleMat);
    neck.position.set(0, 0.28, 0.66);
    neck.rotation.x = 0.65;
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.64, 6), scaleMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.46, 1.05);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.15, 6), scaleMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, -0.05, -0.96);
    const leftWing = new THREE.Mesh(g.batWing, wingMat);
    leftWing.position.set(-0.3, 0.18, 0.05);
    leftWing.scale.set(-1.95, 1.55, 1.3);
    const rightWing = new THREE.Mesh(g.batWing, wingMat);
    rightWing.position.set(0.3, 0.18, 0.05);
    rightWing.scale.set(1.95, 1.55, 1.3);
    for (const sx of [-0.14, 0.14]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 5), wingMat);
      horn.position.set(sx, 0.68, 0.8);
      horn.rotation.x = -0.5;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.position.set(sx, 0.5, 1.06);
      bodyGroup.add(horn, eye);
    }
    bodyGroup.add(torso, neck, snout, tail, leftWing, rightWing);
    animRefs.wings = [leftWing, rightWing];
    animRefs.flashMeshes.push(torso, snout);
  } else if (arch === 'yeti') {
    // Hulking Snow Yeti with shaggy white shoulders, blue frost horns & jagged ice club
    const furMat = makeMat(primaryHex, 0.86, 0.04);
    const iceMat = makeMat(accentHex, 0.2, 0.15, accentHex, 0.8);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 1), furMat);
    torso.position.y = 1.06;
    torso.scale.set(1.22, 1.18, 0.96);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), furMat);
    head.position.set(0, 1.95, 0.18);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 5), iceMat);
      horn.position.set(sx * 0.34, 2.22, 0.14);
      horn.rotation.z = -sx * 0.48;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.position.set(sx * 0.15, 1.98, 0.58);
      bodyGroup.add(horn, eye);
    }
    const club = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 5), iceMat);
    club.position.set(0.88, 1.1, 0.46);
    club.rotation.x = 0.72;
    bodyGroup.add(torso, head, club);
    animRefs.weapon = club;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'beetle') {
    const shell = new THREE.Mesh(g.beetleShell, makeMat(primaryHex, 0.36, 0.65));
    shell.position.y = 0.24;
    shell.scale.set(1.05, 0.85, 1.32);
    shell.castShadow = true;
    const trimMat = makeMat(accentHex, 0.3, 0.6, accentHex, 0.55);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.55), trimMat);
    trim.position.set(0, 0.72, 0);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 5), trimMat);
      horn.position.set(sx * 0.24, 0.34, 0.96);
      horn.rotation.x = Math.PI * 0.45;
      horn.rotation.z = sx * 0.2;
      bodyGroup.add(horn);
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowRed);
      eye.position.set(sx * 0.34, 0.4, 0.72);
      bodyGroup.add(eye);
    }
    bodyGroup.add(shell, trim);
    animRefs.flashMeshes.push(shell);
  } else if (arch === 'bat') {
    const body = new THREE.Mesh(g.batBody, makeMat(primaryHex, 0.72, 0.1));
    body.castShadow = true;
    const wingMat = makeMat(accentHex, 0.52, 0.08, accentHex, 0.35);
    wingMat.side = THREE.DoubleSide;
    const leftWing = new THREE.Mesh(g.batWing, wingMat);
    leftWing.position.set(-0.22, 0.05, 0);
    leftWing.scale.x = -1;
    const rightWing = new THREE.Mesh(g.batWing, wingMat);
    rightWing.position.set(0.22, 0.05, 0);
    for (const sx of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowRed);
      eye.position.set(sx, 0.08, 0.29);
      bodyGroup.add(eye);
    }
    bodyGroup.add(body, leftWing, rightWing);
    animRefs.wings = [leftWing, rightWing];
    animRefs.flashMeshes.push(body);
  } else if (arch === 'mushroom') {
    const stem = new THREE.Mesh(g.mushStem, m.mushStemMat.clone());
    stem.position.y = 0.3;
    stem.castShadow = true;
    const cap = new THREE.Mesh(g.mushCap, makeMat(primaryHex, 0.48, 0.08));
    cap.position.y = 0.56;
    cap.castShadow = true;
    const sporeMat = makeMat(accentHex, 0.2, 0, accentHex, 1.4);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spot = new THREE.Mesh(g.smallEye, sporeMat);
      spot.scale.setScalar(1.3);
      spot.position.set(Math.cos(a) * 0.38, 0.86, Math.sin(a) * 0.38);
      bodyGroup.add(spot);
    }
    for (const sx of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeDark);
      eye.position.set(sx, 0.42, 0.25);
      bodyGroup.add(eye);
    }
    bodyGroup.add(stem, cap);
    animRefs.flashMeshes.push(stem, cap);
  } else if (arch === 'orc') {
    const skinMat = makeMat(primaryHex, 0.7, 0.12);
    const accMat = makeMat(accentHex, 0.36, 0.5, accentHex, 0.4);
    const torso = new THREE.Mesh(g.orcTorso, skinMat);
    torso.position.y = 0.95;
    torso.castShadow = true;
    const head = new THREE.Mesh(g.orcHead, skinMat);
    head.position.y = 1.72;
    head.castShadow = true;
    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), accMat);
    pauldronL.position.set(-0.68, 1.38, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.68;
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 1.3, 7), m.wood);
    club.position.set(0.75, 1.05, 0.42);
    club.rotation.x = 0.65;
    for (const sx of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowRed);
      eye.position.set(sx, 1.76, 0.3);
      bodyGroup.add(eye);
    }
    bodyGroup.add(torso, head, pauldronL, pauldronR, club);
    animRefs.weapon = club;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'dark_knight') {
    // Dedicated Armored Dark Knight (Ksatria Kelam): Greathelm with horns & glowing visor,
    // articulated greaves, breastplate with chest rune, spiked pauldrons, cape, kite shield & runed greatsword!
    const plateColor = new THREE.Color(primaryHex).lerp(new THREE.Color(0x5c5378), 0.42).getHex();
    const plateMat = makeMat(plateColor, 0.42, 0.38, 0x1a132c, 0.35);
    const trimMat = makeMat(0xa5b1cf, 0.32, 0.46, 0x262b3d, 0.2);
    const bladeMat = makeMat(0xe2ecf8, 0.24, 0.45, 0x3b4963, 0.28);
    const capeMat = makeMat(0x461c3d, 0.78, 0.08, 0x1c0a18, 0.22);
    capeMat.side = THREE.DoubleSide;
    const runeMat = makeMat(accentHex, 0.15, 0.2, accentHex, 1.85);

    // Articulated armored legs (bipedal stride animation in EnemySystem)
    const strideLegs = [];
    for (const sx of [-0.24, 0.24]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(sx, 0.62, 0);
      const greave = new THREE.Mesh(g.dkLeg, plateMat);
      greave.position.y = -0.28;
      greave.castShadow = true;
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trimMat);
      knee.position.set(0, -0.16, 0.1);
      const boot = new THREE.Mesh(g.dkBoot, trimMat);
      boot.position.set(0, -0.54, 0.05);
      legPivot.add(greave, knee, boot);
      bodyGroup.add(legPivot);
      strideLegs.push(legPivot);
    }
    animRefs.strideLegs = strideLegs;

    // Armored Cuirass, Tassets & Glowing Chest Rune Core
    const cuirass = new THREE.Mesh(g.dkCuirass, plateMat);
    cuirass.position.y = 1.04;
    cuirass.castShadow = true;
    const chestRidge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.22), trimMat);
    chestRidge.position.set(0, 1.1, 0.34);
    const chestRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), runeMat);
    chestRune.scale.set(0.85, 1.4, 0.55);
    chestRune.position.set(0, 1.14, 0.45);
    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 6, 12), trimMat);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.position.y = 0.72;
    for (const sx of [-0.28, 0, 0.28]) {
      const tasset = new THREE.Mesh(g.dkTasset, plateMat);
      tasset.position.set(sx, 0.62, 0.32);
      tasset.rotation.x = -0.18;
      bodyGroup.add(tasset);
    }
    bodyGroup.add(cuirass, chestRidge, chestRune, waistBelt);

    // Layered Spiked Pauldrons
    for (const sx of [-0.56, 0.56]) {
      const pGrp = new THREE.Group();
      pGrp.position.set(sx, 1.38, 0);
      pGrp.rotation.z = sx < 0 ? 0.35 : -0.35;
      const dome = new THREE.Mesh(g.dkPauldron, plateMat);
      dome.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.032, 6, 12), trimMat);
      rim.rotation.x = Math.PI / 2;
      const spike = new THREE.Mesh(g.dkHorn, trimMat);
      spike.scale.set(0.85, 0.85, 0.85);
      spike.position.set(sx < 0 ? -0.14 : 0.14, 0.22, 0);
      spike.rotation.z = sx < 0 ? 0.55 : -0.55;
      pGrp.add(dome, rim, spike);
      bodyGroup.add(pGrp);
    }

    // Billowing Tattered Shadow Cape
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 1.38, -0.34);
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.15, 2, 2), capeMat);
    cape.position.set(0, -0.55, -0.08);
    cape.rotation.x = 0.2;
    capePivot.add(cape);
    bodyGroup.add(capePivot);
    animRefs.cape = capePivot;

    // Horned Knight Greathelm with Glowing Visor Slit
    const helmGrp = new THREE.Group();
    helmGrp.position.set(0, 1.66, 0.02);
    const helmBody = new THREE.Mesh(g.dkHelm, plateMat);
    helmBody.castShadow = true;
    const helmDome = new THREE.Mesh(g.dkHelmDome, plateMat);
    helmDome.position.y = 0.21;
    const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.44), runeMat);
    helmCrest.position.set(0, 0.42, -0.02);
    const browBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.14), trimMat);
    browBar.position.set(0, 0.12, 0.26);
    const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.08), runeMat);
    visorGlow.position.set(0, 0.04, 0.275);
    const nasalGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.09), trimMat);
    nasalGuard.position.set(0, -0.02, 0.29);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(g.dkHorn, trimMat);
      horn.position.set(sx * 0.26, 0.34, 0.04);
      horn.rotation.z = -sx * 0.62;
      horn.rotation.x = 0.25;
      helmGrp.add(horn);
    }
    helmGrp.add(helmBody, helmDome, helmCrest, browBar, visorGlow, nasalGuard);
    bodyGroup.add(helmGrp);

    // Left-Arm Sculpted Dark Kite Shield with Glowing Emblem
    const shieldArm = new THREE.Group();
    shieldArm.position.set(-0.62, 1.04, 0.24);
    shieldArm.rotation.y = -0.52;
    const shTop = new THREE.Mesh(g.dkShieldTop, plateMat);
    shTop.position.y = 0.14;
    shTop.castShadow = true;
    const shBot = new THREE.Mesh(g.dkShieldBot, plateMat);
    shBot.rotation.x = Math.PI;
    shBot.rotation.y = Math.PI / 4;
    shBot.scale.set(0.32, 1, 1.36);
    shBot.position.y = -0.32;
    const shRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.44), trimMat);
    shRim.position.set(0.01, 0.1, 0);
    const shGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), runeMat);
    shGem.scale.set(0.6, 1.35, 0.9);
    shGem.position.set(0.08, 0.08, 0);
    shieldArm.add(shTop, shBot, shRim, shGem);
    bodyGroup.add(shieldArm);

    // Right-Arm Articulated Runed Greatsword (pivoted at shoulder for smooth cleave swing)
    const swordPivot = new THREE.Group();
    swordPivot.position.set(0.66, 1.24, 0.16);
    swordPivot.rotation.set(0.58, 0, -0.2);
    const armGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.42, 7), trimMat);
    armGauntlet.position.set(0, -0.12, 0.16);
    armGauntlet.rotation.x = 0.72;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), trimMat);
    pommel.position.set(0, -0.34, 0.34);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.26, 6), m.leather);
    grip.position.set(0, -0.18, 0.34);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.095, 0.11), trimMat);
    guard.position.set(0, -0.02, 0.34);
    const blade = new THREE.Mesh(g.dkSwordBlade, bladeMat);
    blade.position.set(0, 0.56, 0.34);
    blade.castShadow = true;
    const bladeRune = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.065), runeMat);
    bladeRune.position.set(0, 0.52, 0.34);
    const bladeTip = new THREE.Mesh(g.dkSwordTip, bladeMat);
    bladeTip.rotation.y = Math.PI / 4;
    bladeTip.scale.set(0.95, 1, 0.42);
    bladeTip.position.set(0, 1.25, 0.34);
    swordPivot.add(armGauntlet, pommel, grip, guard, blade, bladeRune, bladeTip);
    bodyGroup.add(swordPivot);
    animRefs.weapon = swordPivot;
    animRefs.flashMeshes.push(cuirass, helmBody, shTop);
  } else if (arch === 'ranged') {
    const robeMat = makeMat(primaryHex, 0.72, 0.12);
    const orbMat = makeMat(accentHex, 0.18, 0.15, accentHex, 1.75);
    const robe = new THREE.Mesh(g.rangedRobe, robeMat);
    robe.position.y = 0.65;
    robe.castShadow = true;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), robeMat);
    hood.position.y = 1.34;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), orbMat);
    orb.position.set(0.45, 1.15, 0.35);
    for (const sx of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(g.smallEye, orbMat);
      eye.position.set(sx, 1.34, 0.25);
      bodyGroup.add(eye);
    }
    bodyGroup.add(robe, hood, orb);
    animRefs.core = orb;
    animRefs.flashMeshes.push(robe);
  } else if (arch === 'goblin_slinger') {
    const bodyMat = makeMat(primaryHex, 0.74, 0.06);
    const accMat = makeMat(accentHex, 0.32, 0.2, accentHex, 0.6);
    const torso = new THREE.Mesh(g.goblinBody, m.leather.clone());
    torso.position.y = 0.48;
    torso.castShadow = true;
    const head = new THREE.Mesh(g.goblinHead, bodyMat);
    head.position.y = 0.96;
    head.castShadow = true;
    const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 6, 12).rotateX(Math.PI / 2), accMat);
    bandana.position.y = 1.08;
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(g.catEarOuter, bodyMat);
      ear.position.set(sx * 0.32, 0.98, 0);
      ear.rotation.z = -sx * 1.1;
      bodyGroup.add(ear);
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.position.set(sx * 0.12, 0.96, 0.27);
      bodyGroup.add(eye);
    }
    const slingStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), accMat);
    slingStone.position.set(0.4, 0.85, 0.28);
    bodyGroup.add(torso, head, bandana, slingStone);
    animRefs.weapon = slingStone;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'frost_wolf') {
    const wolfMat = makeMat(primaryHex, 0.46, 0.14);
    const crystalMat = makeMat(accentHex, 0.2, 0.15, accentHex, 0.85);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.72, 6, 10), wolfMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.52, 0);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.56), wolfMat);
    head.position.set(0, 0.72, 0.62);
    head.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.34), m.muzzleCream);
    snout.position.set(0, 0.64, 0.96);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 6), crystalMat);
    tail.position.set(0, 0.66, -0.68);
    tail.rotation.x = -0.75;
    for (const sx of [-0.16, 0.16]) {
      const ear = new THREE.Mesh(g.catEarOuter, crystalMat);
      ear.position.set(sx, 1.0, 0.54);
      bodyGroup.add(ear);
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.position.set(sx, 0.78, 0.91);
      bodyGroup.add(eye);
      for (const sz of [-0.32, 0.34]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.44, 6), wolfMat);
        leg.position.set(sx * 1.2, 0.22, sz);
        bodyGroup.add(leg);
      }
    }
    bodyGroup.add(torso, head, snout, tail);
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'ice_golem') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: primaryHex,
      roughness: 0.18,
      metalness: 0.15,
      clearcoat: 1.0,
      flatShading: true,
    });
    const coreMat = makeMat(accentHex, 0.15, 0.1, accentHex, 1.85);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), iceMat);
    torso.position.y = 1.05;
    torso.scale.set(1.1, 1.15, 0.9);
    torso.castShadow = true;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
    core.position.set(0, 1.08, 0.56);
    for (const sx of [-1, 1]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 5), iceMat);
      spike.position.set(sx * 0.75, 1.72, 0);
      spike.rotation.z = -sx * 0.35;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 0.45), iceMat);
      fist.position.set(sx * 1.05, 0.72, 0.25);
      fist.castShadow = true;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.scale.setScalar(1.4);
      eye.position.set(sx * 0.24, 1.56, 0.62);
      bodyGroup.add(spike, fist, eye);
    }
    bodyGroup.add(torso, core);
    animRefs.core = core;
    animRefs.flashMeshes.push(torso);
  } else if (arch === 'magma_imp') {
    const impBodyMat = makeMat(0x451a18, 0.65, 0.1);
    const impWingMat = makeMat(primaryHex, 0.45, 0.1, primaryHex, 0.95);
    impWingMat.side = THREE.DoubleSide;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), impBodyMat);
    body.scale.set(0.95, 1.15, 0.95);
    body.castShadow = true;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), m.bossMagma);
    core.position.set(0, 0, 0.34);
    const leftWing = new THREE.Mesh(g.batWing, impWingMat);
    leftWing.position.set(-0.28, 0.12, 0);
    leftWing.scale.set(-1.15, 1.1, 1.0);
    const rightWing = new THREE.Mesh(g.batWing, impWingMat);
    rightWing.position.set(0.28, 0.12, 0);
    rightWing.scale.set(1.15, 1.1, 1.0);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 5), m.bossMagma);
      horn.position.set(sx * 0.2, 0.48, 0.05);
      horn.rotation.z = -sx * 0.35;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.position.set(sx * 0.15, 0.14, 0.36);
      bodyGroup.add(horn, eye);
    }
    bodyGroup.add(body, core, leftWing, rightWing);
    animRefs.wings = [leftWing, rightWing];
    animRefs.core = core;
    animRefs.flashMeshes.push(body);
  } else if (arch === 'shadow_wraith') {
    const cloakMat = makeMat(primaryHex, 0.5, 0.1, primaryHex, 0.55);
    cloakMat.transparent = true;
    cloakMat.opacity = 0.92;
    const shardMat = makeMat(accentHex, 0.15, 0.1, accentHex, 1.9);
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.4, 8), cloakMat);
    cloak.position.y = 0.25;
    cloak.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloakMat);
    head.position.y = 0.95;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), shardMat);
    core.position.set(0, 0.5, 0.48);
    for (const sx of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.position.set(sx, 0.96, 0.28);
      bodyGroup.add(eye);
    }
    bodyGroup.add(cloak, head, core);
    animRefs.core = core;
    animRefs.flashMeshes.push(cloak, head);
  }
  // =========================================================================
  // 10 COMPLETELY UNIQUE BOSS MODELS (5 MIDDLE BOSSES + 5 MAJOR BOSSES)
  // =========================================================================
  else if (arch === 'boss_treant') {
    // Lv 5 Middle Boss: Penjaga Treant Purba (Gnarled Oak Colossus with Antler Branches & Canopy Crown)
    const barkMat = makeMat(0x523620, 0.92, 0.04);
    const leafMat = makeMat(0x2f7a38, 0.8, 0.02);
    const heartMat = makeMat(0x78ff6b, 0.2, 0.1, 0x4ae84a, 1.85);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.38, 3.2, 9), barkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), leafMat);
    canopy.position.set(0, 3.55, -0.1);
    canopy.scale.set(1.25, 0.78, 1.1);
    canopy.castShadow = true;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), heartMat);
    core.position.set(0, 1.85, 0.98);
    for (const sx of [-1, 1]) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.2, 7), barkMat);
      branch.position.set(sx * 1.45, 2.1, 0.35);
      branch.rotation.z = -sx * 0.65;
      branch.castShadow = true;
      const rootLeg = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 6), barkMat);
      rootLeg.position.set(sx * 0.85, 0.4, 0.45);
      rootLeg.rotation.x = 0.55;
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 5), barkMat);
      antler.position.set(sx * 1.15, 4.15, 0.2);
      antler.rotation.z = -sx * 0.55;
      const eye = new THREE.Mesh(g.smallEye, heartMat);
      eye.scale.setScalar(2.2);
      eye.position.set(sx * 0.4, 2.6, 1.02);
      bodyGroup.add(branch, rootLeg, antler, eye);
      if (sx === 1) animRefs.weapon = branch;
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.15, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x62d95c, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(trunk, canopy, core);
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(trunk, canopy);
  } else if (arch === 'boss_verdant_dragon') {
    // Lv 10 Major Boss: Naga Zamrud Purba (Massive Winged Forest Dragon with Emerald Crest & Spiked Tail)
    const scaleMat = makeMat(0x1a5c3a, 0.42, 0.34);
    const wingMat = makeMat(0x4cb852, 0.48, 0.1, 0x267a34, 0.55);
    wingMat.side = THREE.DoubleSide;
    const jadeMat = makeMat(0x8cff7a, 0.18, 0.2, 0x4ce85c, 2.0);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.18, 1.8, 8, 12), scaleMat);
    torso.rotation.x = Math.PI / 2.6;
    torso.position.set(0, 2.1, -0.1);
    torso.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.68, 1.65, 8), scaleMat);
    neck.position.set(0, 3.35, 0.85);
    neck.rotation.x = 0.48;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.82, 1.65), scaleMat);
    head.position.set(0, 4.15, 1.55);
    head.castShadow = true;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.6, 7), scaleMat);
    tail.rotation.x = -Math.PI / 2.2;
    tail.position.set(0, 1.2, -2.1);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), jadeMat);
    core.position.set(0, 2.3, 1.18);
    const leftWing = new THREE.Mesh(g.batWing, wingMat);
    leftWing.position.set(-1.15, 2.85, -0.2);
    leftWing.scale.set(-3.8, 2.9, 2.3);
    const rightWing = new THREE.Mesh(g.batWing, wingMat);
    rightWing.position.set(1.15, 2.85, -0.2);
    rightWing.scale.set(3.8, 2.9, 2.3);
    for (const sx of [-1, 1]) {
      const frill = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 5), jadeMat);
      frill.position.set(sx * 0.72, 4.65, 0.95);
      frill.rotation.z = -sx * 0.55;
      frill.rotation.x = -0.35;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.scale.setScalar(2.4);
      eye.position.set(sx * 0.38, 4.28, 2.26);
      bodyGroup.add(frill, eye);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.68, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7eff7a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, neck, head, tail, core, leftWing, rightWing);
    animRefs.wings = [leftWing, rightWing];
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'boss_frost_colossus') {
    // Lv 15 Middle Boss: Raksasa Glasier (Jagged Crystalline Ice Titan with Twin Glacier Spires)
    const iceMat = new THREE.MeshPhysicalMaterial({ color: 0x5abae6, roughness: 0.14, metalness: 0.15, clearcoat: 1.0, flatShading: true });
    const coreMat = makeMat(0xc4fbff, 0.12, 0.1, 0x38d8ff, 2.1);
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(1.58, 0), iceMat);
    torso.position.y = 2.15;
    torso.scale.set(1.22, 1.35, 0.95);
    torso.castShadow = true;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), coreMat);
    core.position.set(0, 2.15, 1.15);
    for (const sx of [-1, 1]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 5), iceMat);
      spire.position.set(sx * 1.45, 3.45, -0.1);
      spire.rotation.z = -sx * 0.32;
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 0.85), iceMat);
      hammer.position.set(sx * 1.82, 1.2, 0.45);
      hammer.castShadow = true;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.scale.setScalar(2.3);
      eye.position.set(sx * 0.42, 3.0, 0.96);
      bodyGroup.add(spire, hammer, eye);
      if (sx === 1) animRefs.weapon = hammer;
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.28, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.56, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, core);
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso);
  } else if (arch === 'boss_ice_queen') {
    // Lv 20 Major Boss: Ratu Es Abadi (Levitating Crystal Empress with 6-Shard Rotating Halo)
    const gownMat = new THREE.MeshPhysicalMaterial({ color: 0x22689c, roughness: 0.22, metalness: 0.25, clearcoat: 0.9, flatShading: true });
    const crystalMat = makeMat(0xc4fbff, 0.12, 0.15, 0x52e0ff, 2.0);
    const gown = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.65, 8), gownMat);
    gown.position.y = 0.45;
    gown.castShadow = true;
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 1.15, 8), gownMat);
    bodice.position.y = 1.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), m.muzzleCream);
    head.position.y = 2.85;
    const halo = new THREE.Group();
    halo.position.set(0, 2.35, -0.45);
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const lance = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.18, 4), crystalMat);
      lance.position.set(Math.cos(ang) * 1.95, Math.sin(ang) * 1.95, 0);
      lance.rotation.z = ang - Math.PI / 2;
      halo.add(lance);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), crystalMat);
    core.position.set(0, 1.95, 0.68);
    for (const sx of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowCyan);
      eye.scale.setScalar(1.8);
      eye.position.set(sx, 2.88, 0.48);
      bodyGroup.add(eye);
    }
    bodyGroup.add(gown, bodice, head, halo, core);
    animRefs.halo = halo;
    animRefs.core = core;
    animRefs.flashMeshes.push(gown, bodice);
  } else if (arch === 'boss_magma_behemoth') {
    // Lv 25 Middle Boss: Behemoth Magma (Horned Caldera Titan with Twin Smoking Volcano Vents)
    const rockMat = makeMat(0x2e1a1a, 0.85, 0.25);
    const lavaMat = makeMat(0xff741f, 0.2, 0.1, 0xff4c12, 2.2);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.52, 0), rockMat);
    torso.position.y = 1.95;
    torso.scale.set(1.25, 1.15, 1.05);
    torso.castShadow = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), lavaMat);
    core.position.set(0, 1.95, 0.96);
    for (const sx of [-1, 1]) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.35, 7), rockMat);
      chimney.position.set(sx * 0.95, 3.25, -0.35);
      chimney.rotation.z = -sx * 0.22;
      const glowTop = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lavaMat);
      glowTop.position.set(sx * 1.05, 3.92, -0.35);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 5), lavaMat);
      horn.position.set(sx * 0.72, 2.95, 0.65);
      horn.rotation.x = 0.65;
      horn.rotation.z = -sx * 0.45;
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), lavaMat);
      fist.position.set(sx * 1.78, 1.15, 0.48);
      bodyGroup.add(chimney, glowTop, horn, fist);
      if (sx === 1) animRefs.weapon = fist;
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.32, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, core);
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso);
  } else if (arch === 'boss_inferno_dragon') {
    // Lv 30 Major Boss: Naga Neraka Vulkanik (Colossal Obsidian-and-Lava Dragon with Ram Horns & Blazing Wings)
    const obsMat = makeMat(0x211418, 0.36, 0.72);
    const blazeMat = makeMat(0xff8424, 0.16, 0.15, 0xff4f14, 2.3);
    const wingMat = makeMat(0xb82e14, 0.42, 0.1, 0xff5a1f, 0.85);
    wingMat.side = THREE.DoubleSide;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 1), obsMat);
    torso.position.y = 2.35;
    torso.scale.set(1.25, 1.32, 1.05);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 1.5), obsMat);
    head.position.set(0, 4.18, 0.45);
    head.castShadow = true;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 0), blazeMat);
    core.position.set(0, 2.45, 1.32);
    const leftWing = new THREE.Mesh(g.batWing, wingMat);
    leftWing.position.set(-1.4, 3.05, -0.5);
    leftWing.scale.set(-3.9, 3.0, 2.3);
    const rightWing = new THREE.Mesh(g.batWing, wingMat);
    rightWing.position.set(1.4, 3.05, -0.5);
    rightWing.scale.set(3.9, 3.0, 2.3);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.15, 6, 12, Math.PI * 1.15), blazeMat);
      horn.position.set(sx * 0.92, 4.55, 0.1);
      horn.rotation.y = sx * 0.7;
      const eye = new THREE.Mesh(g.smallEye, m.eyeGlowYellow);
      eye.scale.setScalar(2.6);
      eye.position.set(sx * 0.4, 4.22, 1.22);
      bodyGroup.add(horn, eye);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.75, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff6e1f, transparent: true, opacity: 0.64, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, head, core, leftWing, rightWing);
    animRefs.wings = [leftWing, rightWing];
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'boss_lunar_stag') {
    // Lv 35 Middle Boss: Rusa Bulan Purba (Tall Celestial Quadruped Stag with Crescent Crown & Antlers)
    const bodyMat = makeMat(0x2c4875, 0.35, 0.35);
    const moonMat = makeMat(0x8ef7ff, 0.15, 0.2, 0x56e8e0, 2.1);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 1.55, 8, 12), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.85, 0);
    torso.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.45, 8), bodyMat);
    neck.position.set(0, 2.78, 0.85);
    neck.rotation.x = 0.3;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.96), bodyMat);
    head.position.set(0, 3.55, 1.15);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.11, 6, 16, Math.PI * 1.25), moonMat);
    crescent.position.set(0, 4.45, 0.95);
    crescent.rotation.z = Math.PI * 0.88;
    for (const sx of [-1, 1]) {
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.65, 5), moonMat);
      antler.position.set(sx * 0.68, 4.45, 0.92);
      antler.rotation.z = -sx * 0.42;
      for (const sz of [-0.72, 0.68]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 1.65, 6), bodyMat);
        leg.position.set(sx * 0.48, 0.82, sz);
        bodyGroup.add(leg);
      }
      const eye = new THREE.Mesh(g.smallEye, moonMat);
      eye.scale.setScalar(1.9);
      eye.position.set(sx * 0.24, 3.62, 1.58);
      bodyGroup.add(antler, eye);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.2, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7ef6e8, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, neck, head, crescent);
    animRefs.core = crescent;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso, head);
  } else if (arch === 'boss_eclipse_empress') {
    // Lv 40 Major Boss: Permaisuri Gerhana (Levitating Astral Sovereign framed by a Giant Eclipse Ring)
    const robeMat = makeMat(0x1d295c, 0.38, 0.3);
    const goldMat = makeMat(0xffd86b, 0.2, 0.85, 0xffb833, 1.2);
    const cyanMat = makeMat(0x8ef7ff, 0.15, 0.15, 0x5ae8ff, 2.1);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.8, 10), robeMat);
    robe.position.y = 0.5;
    robe.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), robeMat);
    head.position.y = 2.6;
    const halo = new THREE.Group();
    halo.position.set(0, 2.2, -0.55);
    const eclipseRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 8, 28), goldMat);
    halo.add(eclipseRing);
    for (let o = 0; o < 4; o++) {
      const ang = (o / 4) * Math.PI * 2;
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cyanMat);
      moon.position.set(Math.cos(ang) * 2.1, Math.sin(ang) * 2.1, 0);
      halo.add(moon);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), cyanMat);
    core.position.set(0, 1.8, 0.82);
    bodyGroup.add(robe, head, halo, core);
    animRefs.halo = halo;
    animRefs.core = core;
    animRefs.flashMeshes.push(robe, head);
  } else if (arch === 'boss_shadow_reaper') {
    // Lv 45 Middle Boss: Pencabut Bayangan (Hooded Phantom Lord wielding a Giant Curved Energy Scythe)
    const cloakMat = makeMat(0x1b102b, 0.56, 0.2, 0x3b126b, 0.45);
    const scytheMat = makeMat(0xff52a8, 0.16, 0.25, 0xff2e88, 2.2);
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.2, 8), cloakMat);
    cloak.position.y = 1.65;
    cloak.castShadow = true;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 7), cloakMat);
    hood.position.set(0, 3.55, 0.12);
    hood.rotation.x = 0.28;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), scytheMat);
    core.position.set(0, 2.15, 0.72);
    const scytheGroup = new THREE.Group();
    scytheGroup.position.set(1.38, 2.2, 0.45);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 7), m.darkSteel);
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 6, 16, Math.PI * 0.85), scytheMat);
    blade.position.set(-0.65, 1.45, 0);
    blade.rotation.z = 0.35;
    scytheGroup.add(pole, blade);
    for (const sx of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(g.smallEye, scytheMat);
      eye.scale.setScalar(2.1);
      eye.position.set(sx, 3.22, 0.55);
      bodyGroup.add(eye);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.35, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff4da6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(cloak, hood, core, scytheGroup);
    animRefs.weapon = scytheGroup;
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(cloak, hood);
  } else {
    // Lv 50 Final Major Boss: Penguasa Naga Bayangan (4-Winged Void-Crystal Dragon Sovereign with Floating Runic Halo)
    const armorMat = makeMat(0x160d24, 0.32, 0.78);
    const voidMat = makeMat(0xff4da8, 0.14, 0.2, 0xd438ff, 2.4);
    const wingMat = makeMat(0x5a1c78, 0.38, 0.15, 0xa832d9, 0.85);
    wingMat.side = THREE.DoubleSide;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.78, 1), armorMat);
    torso.position.y = 2.45;
    torso.scale.set(1.26, 1.38, 1.06);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.12, 1.56), armorMat);
    head.position.set(0, 4.35, 0.42);
    head.castShadow = true;
    // Triple-spired obsidian crown
    for (let c = -1; c <= 1; c++) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, c === 0 ? 1.55 : 1.15, 5), voidMat);
      spire.position.set(c * 0.52, 5.25, 0.2);
      spire.rotation.z = -c * 0.25;
      bodyGroup.add(spire);
    }
    const leftWing = new THREE.Mesh(g.batWing, wingMat);
    leftWing.position.set(-1.35, 3.25, -0.5);
    leftWing.scale.set(-4.1, 3.1, 2.4);
    const rightWing = new THREE.Mesh(g.batWing, wingMat);
    rightWing.position.set(1.35, 3.25, -0.5);
    rightWing.scale.set(4.1, 3.1, 2.4);
    // Second lower pair of crystal wings!
    const lowL = new THREE.Mesh(g.batWing, voidMat);
    lowL.position.set(-1.15, 1.95, -0.55);
    lowL.scale.set(-2.6, 1.8, 1.6);
    const lowR = new THREE.Mesh(g.batWing, voidMat);
    lowR.position.set(1.15, 1.95, -0.55);
    lowR.scale.set(2.6, 1.8, 1.6);
    const halo = new THREE.Group();
    halo.position.set(0, 3.6, -1.05);
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.12, 6, 28), voidMat));
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.84, 0), voidMat);
    core.position.set(0, 2.55, 1.38);
    for (const sx of [-0.42, 0.42]) {
      const eye = new THREE.Mesh(g.smallEye, voidMat);
      eye.scale.setScalar(2.7);
      eye.position.set(sx, 4.38, 1.24);
      bodyGroup.add(eye);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.9, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff4ca8, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 0.08;
    root.add(aura);
    bodyGroup.add(torso, head, core, leftWing, rightWing, lowL, lowR, halo);
    animRefs.wings = [leftWing, rightWing];
    animRefs.halo = halo;
    animRefs.core = core;
    animRefs.auraRing = aura;
    animRefs.flashMeshes.push(torso, head);
  }

  // Ranged telegraph charge ring for ALL ranged enemies across all 5 seasons!
  if (isRangedBehavior) {
    const chargeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      })
    );
    chargeRing.position.y = 0.12;
    chargeRing.visible = false;
    root.add(chargeRing);
    animRefs.chargeRing = chargeRing;
  }

  // Elite Golden Halo Crown
  let eliteCrown = null;
  if (isElite) {
    eliteCrown = new THREE.Mesh(g.eliteCrown, m.eliteGold);
    eliteCrown.position.y = arch === 'orc' || arch === 'yeti' || arch === 'golem' ? 2.32 : 1.62;
    bodyGroup.add(eliteCrown);
  }
  animRefs.eliteCrown = eliteCrown;

  return { root, animRefs };
}

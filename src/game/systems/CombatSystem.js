import * as THREE from 'three';
import { CAT_CLASSES, getSeasonalCatDef } from '../data/gameData.js';
import { createCatModel } from '../models/EntityModels.js';
import { KNIGHT_ANIM_CONFIG } from '../config/animationConfig.js';
import { SKILL_BALANCE } from '../config/skillBalanceConfig.js';
import {
  createCatAnimState,
  startCatAttackAction,
  triggerVictoryCheer,
  updateCatNaturalAnimation,
} from './CatAnimator.js';

// Automatic Cat Combat System, Pooled Projectiles, Seasonal Cat Rosters, Expanded 26 Skills & 12 Synergies.

export class CombatSystem {
  constructor(scene, spatialGrid, vfx, audio) {
    this.scene = scene;
    this.spatialGrid = spatialGrid;
    this.vfx = vfx;
    this.audio = audio;

    this.cats = [];
    this.projectiles = [];
    this.groundHazards = []; // Persistent Magma Fissure / Burning Ground zones
    this._queryBuf = [];
    this._shotCounter = 0;
    this._knightStrikeCounter = 0;
    this._mageCastCounter = 0;
    this._blizzardTimer = 0;
    this._starfallTimer = 0;
    this._chainIcd = 0;
    this._formationHasteTimer = 0;
    this._seasonId = 1;
    this.quality = 'high';

    this._initProjectilePool();
  }

  setQuality(q) {
    this.quality = q;
  }

  _initProjectilePool() {
    const arrowGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.05, 6);
    arrowGeo.rotateX(Math.PI / 2);
    const tipGeo = new THREE.ConeGeometry(0.11, 0.28, 5);
    tipGeo.rotateX(Math.PI / 2);
    tipGeo.translate(0, 0, 0.56);
    const arrowTrailGeo = new THREE.ConeGeometry(0.14, 1.85, 5, 1, true);
    arrowTrailGeo.rotateX(-Math.PI / 2);
    arrowTrailGeo.translate(0, 0, -1.22);

    // 1. Mage Cat Signature Celestial Star-Sigil Bolt (radiant turquoise/gold prism + twin counter-rotating rune rings)
    const starShardGeo = new THREE.OctahedronGeometry(0.24, 0);
    starShardGeo.scale(1.0, 1.0, 2.2);
    const starCrossGeo = new THREE.OctahedronGeometry(0.22, 0);
    starCrossGeo.scale(2.1, 0.5, 0.5);
    const haloGeo = new THREE.TorusGeometry(0.44, 0.04, 6, 18);
    const innerRingGeo = new THREE.TorusGeometry(0.29, 0.032, 6, 14);
    const tailGeo = new THREE.ConeGeometry(0.22, 1.45, 6);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.translate(0, 0, -0.82);

    // 2. Distinct Enemy Ranged Silhouettes (ZERO visual overlap with Mage Cat!)
    // - Cursed Void Hex-Shard (dark obsidian core + 3 jagged orbiting spikes)
    const hexCoreGeo = new THREE.TetrahedronGeometry(0.32, 0);
    const hexSpikeGeo = new THREE.ConeGeometry(0.09, 0.42, 4);
    // - Toxic Spore Cluster (lumpy cluster of bulbous acid pods)
    const sporePodGeo = new THREE.DodecahedronGeometry(0.22, 0);
    // - Molten Basalt Ember Slag (jagged charred rock + glowing magma core)
    const slagShellGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const slagCoreGeo = new THREE.OctahedronGeometry(0.2, 0);
    // - Glacial Icicle Lance (sharp elongated crystal spear)
    const icicleGeo = new THREE.ConeGeometry(0.15, 1.15, 5);
    icicleGeo.rotateX(Math.PI / 2);
    // - Craggy Thrown Stone Boulder
    const stoneRockGeo = new THREE.DodecahedronGeometry(0.29, 0);

    // 3. Royal Iron Mortar Cannonball + 4. Flying Fish Projectile (Fish Arrow!) + 5. Homing Arcane Orb!
    const cannonGeo = new THREE.SphereGeometry(0.34, 12, 10);
    const cannonBandGeo = new THREE.TorusGeometry(0.33, 0.038, 6, 14);
    const fuseSparkGeo = new THREE.OctahedronGeometry(0.12, 0);
    const meteorGeo = new THREE.DodecahedronGeometry(1.05, 0);
    const fishBodyGeo = new THREE.SphereGeometry(0.24, 10, 8);
    fishBodyGeo.scale(0.62, 0.92, 2.35);
    const fishTailGeo = new THREE.ConeGeometry(0.22, 0.38, 4);
    fishTailGeo.rotateX(Math.PI / 2);
    fishTailGeo.scale(0.35, 1.0, 1.0);
    const fishFinGeo = new THREE.ConeGeometry(0.12, 0.24, 3);
    const fishEyeGeo = new THREE.SphereGeometry(0.052, 6, 5);
    const orbCoreGeo = new THREE.SphereGeometry(0.34, 14, 12);
    const orbRingGeo = new THREE.TorusGeometry(0.54, 0.048, 6, 18);

    const ironShellMat = new THREE.MeshStandardMaterial({ color: 0x2a2e38, roughness: 0.34, metalness: 0.85 });
    const brassBandMat = new THREE.MeshStandardMaterial({ color: 0xe6b44c, roughness: 0.28, metalness: 0.82 });
    const fuseSparkMat = new THREE.MeshBasicMaterial({ color: 0xffd15c, toneMapped: false });
    const fishFinMat = new THREE.MeshStandardMaterial({ color: 0xff9838, roughness: 0.35, metalness: 0.15 });
    const fishEyeMat = new THREE.MeshBasicMaterial({ color: 0x11151d });
    const darkHexMat = new THREE.MeshStandardMaterial({ color: 0x1d0f2b, roughness: 0.4, metalness: 0.3, emissive: new THREE.Color(0x5a177a), emissiveIntensity: 0.9 });
    const hexSpikeMat = new THREE.MeshBasicMaterial({ color: 0xff3d8b, toneMapped: false });
    const sporePodMat = new THREE.MeshStandardMaterial({ color: 0x62b82e, roughness: 0.52, emissive: new THREE.Color(0x49d428), emissiveIntensity: 0.85 });
    const sporeBubbleMat = new THREE.MeshBasicMaterial({ color: 0xb8ff54, toneMapped: false });
    const slagShellMat = new THREE.MeshStandardMaterial({ color: 0x261a18, roughness: 0.86, flatShading: true });
    const slagCoreMat = new THREE.MeshBasicMaterial({ color: 0xff7024, toneMapped: false });
    const frostLanceMat = new THREE.MeshStandardMaterial({ color: 0xb8f6ff, roughness: 0.14, metalness: 0.22, emissive: new THREE.Color(0x3ec5ff), emissiveIntensity: 1.05 });
    const stoneRockMat = new THREE.MeshStandardMaterial({ color: 0x7d7668, roughness: 0.92, flatShading: true });
    const meteorMat = new THREE.MeshBasicMaterial({ color: 0xff6e24, toneMapped: false });

    this.projGeo = {
      arrowGeo, tipGeo, starShardGeo, starCrossGeo, haloGeo, innerRingGeo, tailGeo,
      hexCoreGeo, hexSpikeGeo, sporePodGeo, slagShellGeo, slagCoreGeo, icicleGeo, stoneRockGeo,
      cannonGeo, cannonBandGeo, fuseSparkGeo, meteorGeo,
    };

    this.poolSize = 180;
    for (let i = 0; i < this.poolSize; i++) {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe69c, toneMapped: false });
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x9cf4ff, transparent: true, opacity: 0.9, toneMapped: false });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0x5be8ff, transparent: true, opacity: 0.52, depthWrite: false, toneMapped: false });

      const shaft = new THREE.Mesh(arrowGeo, mat);
      const tip = new THREE.Mesh(tipGeo, mat);
      const arrowTrail = new THREE.Mesh(arrowTrailGeo, tailMat);

      // Mage Cat Celestial Rune-Star Bolt (exclusively for Mage Cat!)
      const spellGroup = new THREE.Group();
      const spellCore = new THREE.Mesh(starShardGeo, mat);
      const spellCross = new THREE.Mesh(starCrossGeo, mat);
      const spellRingOuter = new THREE.Mesh(haloGeo, ringMat);
      const spellRingInner = new THREE.Mesh(innerRingGeo, ringMat);
      spellRingInner.rotation.x = Math.PI / 2;
      const spellTail = new THREE.Mesh(tailGeo, tailMat);
      spellGroup.add(spellCore, spellCross, spellRingOuter, spellRingInner, spellTail);

      // Enemy Arcane/Void Cursed Hex-Shard (jagged dark obsidian tetrahedron + 3 rotating crimson spikes)
      const enemyHexGroup = new THREE.Group();
      const hexCore = new THREE.Mesh(hexCoreGeo, darkHexMat);
      enemyHexGroup.add(hexCore);
      for (let s = 0; s < 3; s++) {
        const ang = (s / 3) * Math.PI * 2;
        const sp = new THREE.Mesh(hexSpikeGeo, hexSpikeMat);
        sp.position.set(Math.cos(ang) * 0.34, Math.sin(ang) * 0.34, 0);
        sp.rotation.z = ang - Math.PI / 2;
        enemyHexGroup.add(sp);
      }

      // Enemy Toxic Spore Pod Cluster
      const enemySporeGroup = new THREE.Group();
      const spMain = new THREE.Mesh(sporePodGeo, sporePodMat);
      const spB1 = new THREE.Mesh(sporePodGeo, sporeBubbleMat);
      spB1.scale.setScalar(0.58);
      spB1.position.set(0.18, 0.12, 0.08);
      const spB2 = new THREE.Mesh(sporePodGeo, sporePodMat);
      spB2.scale.setScalar(0.68);
      spB2.position.set(-0.16, -0.1, 0.12);
      const spB3 = new THREE.Mesh(sporePodGeo, sporeBubbleMat);
      spB3.scale.setScalar(0.48);
      spB3.position.set(0.02, 0.16, -0.15);
      enemySporeGroup.add(spMain, spB1, spB2, spB3);

      // Enemy Molten Basalt Ember Slag
      const enemyEmberGroup = new THREE.Group();
      const slagRock = new THREE.Mesh(slagShellGeo, slagShellMat);
      const slagGlow = new THREE.Mesh(slagCoreGeo, slagCoreMat);
      slagGlow.scale.setScalar(1.18);
      enemyEmberGroup.add(slagRock, slagGlow);

      // Enemy Glacial Icicle Lance
      const enemyFrostMesh = new THREE.Mesh(icicleGeo, frostLanceMat);

      // Enemy Craggy Thrown Stone
      const enemyStoneMesh = new THREE.Mesh(stoneRockGeo, stoneRockMat);

      // Royal Iron Cannonball with Brass Collar & Sizzling Fuse Spark
      const cannonGroup = new THREE.Group();
      const cannonBall = new THREE.Mesh(cannonGeo, ironShellMat);
      const cannonBand = new THREE.Mesh(cannonBandGeo, brassBandMat);
      const fuseSpark = new THREE.Mesh(fuseSparkGeo, fuseSparkMat);
      fuseSpark.position.set(0, 0.38, 0);
      cannonGroup.add(cannonBall, cannonBand, fuseSpark);

      // Archer Character-Specific 3D Flying Fish Projectile (Fish Arrow!)
      const fishGroup = new THREE.Group();
      const fishBodyMat = new THREE.MeshStandardMaterial({ color: 0x4cc8f0, roughness: 0.24, metalness: 0.28, emissive: new THREE.Color(0x145070), emissiveIntensity: 0.45 });
      const fishBody = new THREE.Mesh(fishBodyGeo, fishBodyMat);
      const fishTail = new THREE.Mesh(fishTailGeo, fishFinMat);
      fishTail.position.set(0, 0, -0.62);
      const fishDorsal = new THREE.Mesh(fishFinGeo, fishFinMat);
      fishDorsal.position.set(0, 0.26, -0.05);
      fishDorsal.rotation.x = -0.35;
      const fishEyeL = new THREE.Mesh(fishEyeGeo, fishEyeMat);
      fishEyeL.position.set(0.11, 0.06, 0.34);
      const fishEyeR = new THREE.Mesh(fishEyeGeo, fishEyeMat);
      fishEyeR.position.set(-0.11, 0.06, 0.34);
      fishGroup.add(fishBody, fishTail, fishDorsal, fishEyeL, fishEyeR);

      // Mage Character-Specific Homing Arcane Orb Projectile
      const arcaneOrbGroup = new THREE.Group();
      const orbCore = new THREE.Mesh(orbCoreGeo, mat);
      const orbRingA = new THREE.Mesh(orbRingGeo, ringMat);
      const orbRingB = new THREE.Mesh(orbRingGeo, ringMat);
      orbRingB.rotation.x = Math.PI / 2;
      arcaneOrbGroup.add(orbCore, orbRingA, orbRingB);

      const meteor = new THREE.Mesh(meteorGeo, meteorMat);
      group.add(
        shaft, tip, arrowTrail,
        fishGroup, arcaneOrbGroup,
        spellGroup, enemyHexGroup, enemySporeGroup, enemyEmberGroup, enemyFrostMesh, enemyStoneMesh,
        cannonGroup, meteor
      );
      group.visible = false;
      this.scene.add(group);

      this.projectiles.push({
        active: false,
        group,
        mat,
        ringMat,
        tailMat,
        fishBodyMat,
        shaft,
        tip,
        arrowTrail,
        fishGroup,
        fishTail,
        arcaneOrbGroup,
        orbRingA,
        orbRingB,
        spellGroup,
        spellCore,
        spellCross,
        spellRingOuter,
        spellRingInner,
        enemyHexGroup,
        enemySporeGroup,
        enemyEmberGroup,
        enemyFrostMesh,
        enemyStoneMesh,
        cannon: cannonGroup,
        fuseSpark,
        meteor,
        kind: 'arrow',
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        speed: 24,
        damage: 15,
        isCrit: false,
        pierceLeft: 0,
        ricochetLeft: 0,
        cannonBounceLeft: 0,
        homing: 0,
        isFire: false,
        isLightning: false,
        isIce: false,
        isPoison: false,
        isFrostbite: false,
        isHeavyShell: false,
        isExplosive: false,
        isMagic: false,
        isFish: false,
        orbPulseTimer: 0,
        splashRadius: 0,
        life: 0,
        hitSet: new Set(),
        target: null,
        fromEnemy: false,
      });
    }
    this._projCursor = 0;
  }

  syncCatRoster(catCounts, catLevels, seasonId = 1) {
    const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));
    if (this._seasonId !== sid) {
      // Season changed: rebuild cat models with the new season's distinct armor & weapons!
      for (const c of this.cats) this.scene.remove(c.model.root);
      this.cats.length = 0;
      this._seasonId = sid;
    }

    // Ensure scene matches exact counts of each seasonal cat class on their designated castle slots
    for (const classId of Object.keys(CAT_CLASSES)) {
      const def = getSeasonalCatDef(sid, classId) || CAT_CLASSES[classId];
      const desired = Math.min(def.maxCount, catCounts[classId] || 0);
      const existing = this.cats.filter((c) => c.classId === classId);

      for (let i = existing.length; i < desired; i++) {
        const slot = def.slots[i];
        const model = createCatModel(classId, sid);
        model.root.position.set(slot.x, slot.y, slot.z);
        model.root.scale.setScalar(1.42);
        this.scene.add(model.root);
        this.cats.push({
          classId,
          def,
          seasonId: sid,
          slotIndex: i,
          homeX: slot.x,
          homeY: slot.y,
          homeZ: slot.z,
          x: slot.x,
          y: slot.y,
          z: slot.z,
          vx: 0,
          vz: 0,
          aiState: 'idle', // 'idle' | 'chase' | 'engage' | 'return'
          targetEnemy: null,
          walkPhase: i * 1.4,
          isMoving: false,
          dustTimer: 0,
          model,
          animState: createCatAnimState(classId, i * 2.13 + classId.charCodeAt(0) * 0.37),
          cooldown: Math.random() * 0.35,
          attackAnim: 0,
          aimYaw: 0,
          swing: null, // 4-phase Knight sword attack state { kind, t, duration, impactAt, hitApplied, swingSfxPlayed, payload }
        });
        this.vfx.spawnRing(slot.x, slot.y + 0.1, slot.z, def.projectileTint || 0xffd15c, 1.8, 0.4, 1.5);
      }
    }

    // Update visual evolution aura (Lv 3+ glows)
    for (let i = 0; i < this.cats.length; i++) {
      const c = this.cats[i];
      const lv = catLevels[c.classId] || 1;
      c.model.evoRing.visible = lv >= 3;
      c.model.evoRing.scale.setScalar(lv >= 5 ? 1.25 : 1.0);
    }
  }

  spawnGroundHazard(x, z, radius, dps, duration, color = 0xff641c, slowFactor = 1.0, explodeOnEnd = false) {
    if (this.groundHazards.length >= 10) this.groundHazards.shift();
    this.groundHazards.push({
      x,
      z,
      radius,
      dps,
      life: duration,
      tickTimer: 0.1,
      vfxTimer: 0,
      color,
      slowFactor,
      explodeOnEnd,
    });
    this.vfx.spawnRing(x, 0.16, z, color, radius, 0.55, 1.6);
  }

  _acquireProjectile() {
    for (let n = 0; n < this.poolSize; n++) {
      const idx = (this._projCursor + n) % this.poolSize;
      if (!this.projectiles[idx].active) {
        this._projCursor = (idx + 1) % this.poolSize;
        return this.projectiles[idx];
      }
    }
    const p = this.projectiles[this._projCursor];
    this._projCursor = (this._projCursor + 1) % this.poolSize;
    return p;
  }

  spawnProjectile(opts) {
    const p = this._acquireProjectile();
    p.active = true;
    p.kind = opts.kind || 'arrow';
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx;
    p.vy = opts.vy || 0;
    p.vz = opts.vz;
    p.speed = Math.hypot(opts.vx, opts.vz) || 20;
    p.damage = opts.damage || 15;
    p.isCrit = !!opts.isCrit;
    p.pierceLeft = opts.pierceLeft || 0;
    p.ricochetLeft = opts.ricochetLeft || 0;
    p.cannonBounceLeft = opts.cannonBounceLeft || 0;
    p.homing = opts.homing || 0;
    p.isFire = !!opts.isFire;
    p.isLightning = !!opts.isLightning;
    p.isIce = !!opts.isIce;
    p.isPoison = !!opts.isPoison;
    p.isFrostbite = !!opts.isFrostbite;
    p.isHeavyShell = !!opts.isHeavyShell;
    p.isExplosive = !!opts.isExplosive;
    p.isMagic = !!opts.isMagic;
    p.isFish = p.kind === 'fish';
    p.isThornSub = !!opts.isThornSub;
    p.isArcaneInfused = !!opts.isArcaneInfused;
    p.isClusterSub = !!opts.isClusterSub;
    p.fromClass = opts.fromClass || '';
    p.splashRadius = opts.splashRadius || 0;
    p.orbPulseTimer = 0.16;
    p.life = opts.life || 2.6;
    p.hitSet.clear();
    p.target = opts.target || null;
    p.fromEnemy = !!opts.fromEnemy;

    // Configure completely distinct 3D mesh per projectile type (including Fish Arrow & Homing Arcane Orb!)
    p.shaft.visible = p.kind === 'arrow' || p.kind === 'enemyArrow';
    p.tip.visible = p.kind === 'arrow' || p.kind === 'enemyArrow';
    p.arrowTrail.visible = p.kind === 'arrow' || p.kind === 'enemyArrow' || p.kind === 'fish';
    p.fishGroup.visible = p.kind === 'fish';
    p.arcaneOrbGroup.visible = p.kind === 'arcaneOrb';
    p.spellGroup.visible = p.kind === 'mageOrb';
    p.enemyHexGroup.visible = p.kind === 'enemyOrb';
    p.enemySporeGroup.visible = p.kind === 'enemySpore';
    p.enemyEmberGroup.visible = p.kind === 'enemyEmber';
    p.enemyFrostMesh.visible = p.kind === 'enemyFrost';
    p.enemyStoneMesh.visible = p.kind === 'enemyStone';
    p.cannon.visible = p.kind === 'cannonball';
    p.cannon.scale.setScalar(p.isHeavyShell ? 1.38 : p.isClusterSub ? 0.68 : 1.0);
    p.meteor.visible = p.kind === 'meteor';
    if (p.kind === 'fish') {
      const fishHex = p.isIce || p.isFrostbite ? 0x8ef6ff : p.isFire ? 0xff8a38 : p.isPoison ? 0x6ef254 : 0x4cc8f0;
      p.fishBodyMat.color.setHex(fishHex);
      p.fishBodyMat.emissive.setHex(fishHex).multiplyScalar(0.32);
    }

    let hex = 0xfce69c;
    let ringHex = 0xffe08c;
    let hdr = 1.25;
    if (p.fromEnemy) {
      if (p.kind === 'enemyArrow') {
        hex = 0x9cf06b;
        ringHex = 0xffe07d;
        hdr = 1.45;
      } else {
        hex = 0xff428a;
        ringHex = 0x9b30ff;
        hdr = 1.5;
      }
    } else if (p.kind === 'mageOrb') {
      if (p.isFire) {
        hex = 0xffc04c;
        ringHex = 0xff6324;
      } else if (p.isIce) {
        hex = 0xd6fcff;
        ringHex = 0x45d2ff;
      } else {
        hex = 0x7ef8ff;
        ringHex = 0xffdf6b;
      }
      hdr = 1.72;
    } else if (p.isFire && p.isLightning) {
      hex = 0xffc842;
      ringHex = 0x70ecff;
      hdr = 1.85;
    } else if (p.isFire) {
      hex = 0xff6924;
      ringHex = 0xff9933;
      hdr = 1.75;
    } else if (p.isLightning) {
      hex = 0x70ecff;
      ringHex = 0x70ecff;
      hdr = 1.8;
    } else if (p.isIce) {
      hex = 0x8af6ff;
      ringHex = 0x62dcff;
      hdr = 1.6;
    } else if (p.isExplosive) {
      hex = 0xff9238;
      ringHex = 0xff6a24;
      hdr = 1.6;
    } else if (p.isCrit) {
      hex = 0xffe45c;
      ringHex = 0xffd24c;
      hdr = 1.65;
    }

    p.mat.color.setHex(hex).multiplyScalar(hdr);
    p.ringMat.color.setHex(ringHex).multiplyScalar(hdr * 0.9);
    p.tailMat.color.setHex(ringHex).multiplyScalar(hdr * 0.75);
    p.group.position.set(p.x, p.y, p.z);
    p.group.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
    p.isUltimate = Boolean(opts.isUltimate);
    p.group.visible = true;
    return p;
  }

  triggerVictoryCheerAll(duration = 2.6) {
    for (let i = 0; i < this.cats.length; i++) {
      triggerVictoryCheer(this.cats[i].animState, duration);
    }
  }

  updateVictoryCheer(dt, elapsed) {
    for (let i = 0; i < this.cats.length; i++) {
      const cat = this.cats[i];
      updateCatNaturalAnimation(cat.model, cat.animState, dt, elapsed, {
        isMoving: false,
        isSwingingKnight: false,
        isUltimateActive: false,
        lowDetail: this.quality === 'low',
      });
    }
  }

  spawnEnemyOrb(enemy, spreadCount = 1) {
    const tx = 0;
    const tz = 10.8;
    const dx = tx - enemy.x;
    const dz = tz - enemy.z;
    const baseAngle = Math.atan2(dx, dz);
    const profile = enemy.def.rangedProfile || 'arcane';
    const projKind =
      profile === 'stone'
        ? 'enemyStone'
        : profile === 'spore'
          ? 'enemySpore'
          : profile === 'ember'
            ? 'enemyEmber'
            : profile === 'frost'
              ? 'enemyFrost'
              : profile === 'arrow'
                ? 'enemyArrow'
                : 'enemyOrb';
    const spd = enemy.isBoss ? 13.0 : profile === 'stone' ? 14.2 : profile === 'spore' ? 9.8 : 11.8;
    const step = 0.22;
    const dist = Math.hypot(dx, dz) || 1;
    const flightTime = Math.max(0.35, dist / spd);
    const arcVy = profile === 'stone' || profile === 'spore' ? 0.5 * 11 * flightTime : 0;

    for (let i = 0; i < spreadCount; i++) {
      const ang = baseAngle + (i - (spreadCount - 1) / 2) * step;
      this.spawnProjectile({
        kind: projKind,
        fromEnemy: true,
        x: enemy.x,
        y: enemy.y + (enemy.isBoss ? 1.8 : 1.25),
        z: enemy.z,
        vx: Math.sin(ang) * spd,
        vy: arcVy,
        vz: Math.cos(ang) * spd,
        damage: Math.round(enemy.damage * (spreadCount > 1 ? 0.55 : 1)),
        life: 3.0,
      });
    }
    const muzzleCol = profile === 'spore' ? 0x82ff47 : profile === 'ember' ? 0xff7b29 : profile === 'stone' ? 0xe6c89c : 0xc47dff;
    this.vfx.burst(enemy.x, enemy.y + 1.2, enemy.z, muzzleCol, 5, 3.2, 0.65, 1.5, 1.2);
  }

  // Trigger Active Special Abilities
  castAbility(abilityId, game) {
    const enemies = game.enemySystem.active;
    if (abilityId === 'arrowRain') {
      // Find densest enemy cluster or center arena
      let cx = 0;
      let cz = -4;
      if (enemies.length > 0) {
        const pick = enemies[Math.floor(enemies.length * 0.4)];
        cx = pick.x;
        cz = pick.z;
      }
      const baseDmg = Math.round(22 * game.state.globalDamageMult * (1 + game.state.catLevels.archer * 0.16));
      for (let i = 0; i < 22; i++) {
        const ox = cx + (Math.random() - 0.5) * 10;
        const oz = cz + (Math.random() - 0.5) * 10;
        this.spawnProjectile({
          kind: 'arrow',
          x: ox + (Math.random() - 0.5) * 2,
          y: 12 + Math.random() * 8,
          z: oz - 3,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -26,
          vz: 5,
          damage: baseDmg,
          isFire: game.state.skills.fireArrows > 0,
          isIce: game.state.skills.iceArrows > 0,
          isLightning: game.state.skills.lightningArrows > 0,
          isExplosive: true,
          splashRadius: 1.9,
          life: 1.3,
        });
      }
      this.vfx.spawnRing(cx, 0.14, cz, 0xffd15c, 6.0, 0.55, 1.5);
      this.audio.play('arrow');
    } else if (abilityId === 'fireMeteor') {
      let target = game.enemySystem.activeBoss || enemies[0];
      const tx = target ? target.x : 0;
      const tz = target ? target.z : -4;
      const dmg = Math.round(145 * game.state.globalDamageMult * (1 + game.state.wave * 0.14));
      this.spawnProjectile({
        kind: 'meteor',
        x: tx - 4,
        y: 19,
        z: tz - 5,
        vx: 6.5,
        vy: -31,
        vz: 8.2,
        damage: dmg,
        isFire: true,
        isExplosive: true,
        splashRadius: 5.2,
        life: 1.2,
      });
      this.audio.play('boss');
    } else if (abilityId === 'lionRoar') {
      game.state.roarBuffTimer = 7.0;
      game.healCastle(110);
      this.vfx.spawnRing(0, 0.25, 11.5, 0xffcf4a, 14, 0.65, 1.8);
      this.vfx.burst(0, 2.5, 12.0, 0xffe478, 22, 8.5, 1.2, 1.7);
      this.audio.play('levelup');
    }
  }

  _triggerChainLightning(originEnemy, baseDamage, maxJumps, game, onDamageEnemy) {
    const visited = new Set([originEnemy]);
    let cur = originEnemy;
    for (let j = 0; j < maxJumps; j++) {
      const next = this.spatialGrid.findNearest(cur.x, cur.z, 6.8, (e) => !visited.has(e));
      if (!next) break;
      visited.add(next);
      this.vfx.spawnLightning(cur.x, cur.y + 0.9, cur.z, next.x, next.y + 0.9, next.z, 0x70ecff);
      onDamageEnemy(next, Math.max(1, Math.round(baseDamage * 0.46)), {
        isMagic: true,
        isLightning: true,
        color: 0x70ecff,
      });
      cur = next;
    }
    this.audio.playAt('lightning', originEnemy.x, originEnemy.y + 0.9, originEnemy.z);
  }

  update(dt, elapsed, game, onDamageEnemy, onCastleProjectileHit) {
    const st = game.state;
    const sk = st.skills;
    const syn = game.activeSynergies;
    const hasRelic = (eff) => st.relics.some((r) => r.effect === eff);
    if (this._chainIcd > 0) this._chainIcd = Math.max(0, this._chainIcd - dt);
    if (this._formationHasteTimer > 0) this._formationHasteTimer = Math.max(0, this._formationHasteTimer - dt);

    // Update persistent ground hazards (Magma Fissure & Meteor Burning Ground synergy!)
    for (let h = this.groundHazards.length - 1; h >= 0; h--) {
      const hz = this.groundHazards[h];
      hz.life -= dt;
      hz.tickTimer -= dt;
      hz.vfxTimer -= dt;
      if (hz.vfxTimer <= 0) {
        hz.vfxTimer = 0.42;
        this.vfx.spawnRing(hz.x, 0.14, hz.z, hz.color, hz.radius * 0.96, 0.42, 1.35);
        this.vfx.burst(hz.x, 0.3, hz.z, hz.color, 3, 2.4, 0.65, 1.4, -2.2);
      }
      if (hz.tickTimer <= 0) {
        hz.tickTimer = 0.45;
        this.spatialGrid.queryRadius(hz.x, hz.z, hz.radius, this._queryBuf);
        const snap = this._queryBuf.slice();
        for (let k = 0; k < snap.length; k++) {
          const e = snap[k];
          if (!e.active || e.flying) continue;
          onDamageEnemy(e, Math.max(2, Math.round(hz.dps * 0.45)), {
            isFire: true,
            isMagic: true,
            color: hz.color,
          });
          if (hz.slowFactor < 1.0) {
            e.slowTimer = Math.max(e.slowTimer, 0.65);
            e.slowMult = Math.min(e.slowMult, hz.slowFactor);
          }
        }
      }
      if (hz.life <= 0) {
        if (hz.explodeOnEnd) {
          this.vfx.spawnRing(hz.x, 0.18, hz.z, 0xff922b, hz.radius * 1.25, 0.4, 1.8);
          this.vfx.burst(hz.x, 0.6, hz.z, 0xff7024, 12, 6.2, 1.0, 1.6);
          this.spatialGrid.queryRadius(hz.x, hz.z, hz.radius * 1.15, this._queryBuf);
          const endSnap = this._queryBuf.slice();
          for (let k = 0; k < endSnap.length; k++) {
            if (endSnap[k].active) {
              onDamageEnemy(endSnap[k], Math.round(hz.dps * 1.1), { isFire: true, isExplosive: true });
            }
          }
        }
        this.groundHazards.splice(h, 1);
      }
    }

    // Season 2 Exclusive: Glacier Blizzard periodic icy shard barrage on leading enemies!
    const blizLv = sk.glacierBlizzard || 0;
    if (blizLv > 0 && game.enemySystem.active.length > 0) {
      this._blizzardTimer -= dt;
      if (this._blizzardTimer <= 0) {
        this._blizzardTimer = Math.max(2.6, 4.4 - blizLv * 0.28);
        const target = game.enemySystem.active[0];
        const shardCount = Math.min(7, 3 + blizLv);
        const baseShDmg = Math.round((20 + blizLv * 7 + st.wave * 2.5) * st.globalDamageMult);
        for (let s = 0; s < shardCount; s++) {
          const sx = target.x + (Math.random() - 0.5) * 4.5;
          const sz = target.z + (Math.random() - 0.5) * 4.5;
          this.spawnProjectile({
            kind: 'arrow',
            fromClass: 'season',
            x: sx,
            y: 11 + Math.random() * 4,
            z: sz - 2,
            vx: 0,
            vy: -25,
            vz: 3.5,
            damage: baseShDmg,
            isIce: true,
            isMagic: true,
            isExplosive: blizLv >= 5,
            splashRadius: blizLv >= 5 ? 2.4 : 1.5,
            life: 1.0,
          });
        }
        this.vfx.spawnRing(target.x, 0.16, target.z, 0x7ef6ff, 3.8, 0.5, 1.6);
      }
    }

    // Season 4 Exclusive: Starfall Pulse periodic celestial burst on enemy clusters!
    const starLv = sk.starfallPulse || 0;
    if (starLv > 0 && game.enemySystem.active.length > 0) {
      this._starfallTimer -= dt;
      if (this._starfallTimer <= 0) {
        this._starfallTimer = Math.max(3.0, 4.7 - starLv * 0.28);
        const picks = starLv >= 6 ? 2 : 1;
        for (let sp = 0; sp < picks; sp++) {
          const target = game.enemySystem.active[Math.min(sp, game.enemySystem.active.length - 1)];
          if (!target) break;
          const rad = 2.7 + starLv * 0.22;
          const sDmg = Math.round((28 + starLv * 9 + st.wave * 3) * st.globalDamageMult);
          this.vfx.spawnRing(target.x, 0.2, target.z, 0x9ef8ff, rad, 0.42, 1.85);
          this.vfx.burst(target.x, 1.0, target.z, 0xb8faff, 10, 5.4, 0.95, 1.65, 2);
          this.spatialGrid.queryRadius(target.x, target.z, rad, this._queryBuf);
          const sSnap = this._queryBuf.slice();
          for (let k = 0; k < sSnap.length; k++) {
            if (sSnap[k].active) {
              if (starLv >= 3) sSnap[k].manaPrimedTimer = Math.max(sSnap[k].manaPrimedTimer, 3.5);
              onDamageEnemy(sSnap[k], sDmg, { isMagic: true, color: 0x9ef8ff });
            }
          }
        }
      }
    }

    // Balanced 6-level skill scaling + Cross-Cat Team Buffs + Hard Balance Caps (SKILL_BALANCE)
    const atkSpdTable = [0, 0.10, 0.18, 0.26, 0.34, 0.42, 0.48];
    const critChanceTable = [0, 0.06, 0.11, 0.16, 0.21, 0.26, 0.32];
    const critMultTable = [0, 0.14, 0.26, 0.38, 0.50, 0.62, 0.74];
    const auraDmgTable = [0, 0.06, 0.11, 0.16, 0.21, 0.26, 0.32];

    const activeKnights = st.catCounts.knight || 0;
    const formLv = sk.battleFormation || 0;
    const formSpeedBonus = Math.min(0.32, activeKnights * ([0, 0.04, 0.05, 0.07, 0.09, 0.11, 0.12][formLv] || 0));
    const formDmgBonus = Math.min(0.45, activeKnights * ([0, 0.05, 0.07, 0.10, 0.12, 0.15, 0.18][formLv] || 0));
    const guardLv = sk.guardianAura || 0;
    const guardSpeedBonus = [0, 0.06, 0.09, 0.12, 0.15, 0.18, 0.22][guardLv] || 0;
    const guardCritBonus = [0, 0.04, 0.07, 0.10, 0.12, 0.14, 0.17][guardLv] || 0;
    const resLv = sk.manaResonance || 0;
    const resSpeedBonus = resLv >= 6 ? 0.15 : resLv >= 4 ? 0.10 : resLv >= 2 ? 0.05 : 0;
    const wildSpdBonus = [0, 0.06, 0.10, 0.14, 0.18, 0.22, 0.26][sk.wildRegen || 0] || 0;
    const starSpdBonus = starLv >= 5 ? 0.12 : starLv >= 2 ? 0.06 : 0;

    const speedMult = Math.min(
      SKILL_BALANCE.caps.maxSpeedMult,
      st.globalSpeedMult *
        (1 + (atkSpdTable[sk.attackSpeed] || 0) + guardSpeedBonus + resSpeedBonus + wildSpdBonus + starSpdBonus + (this._formationHasteTimer > 0 ? 0.22 : 0)) *
        (st.roarBuffTimer > 0 ? 1.38 : 1.0)
    );
    const critChance = Math.min(
      SKILL_BALANCE.caps.maxCritChance,
      0.06 +
        (critChanceTable[sk.critMastery] || 0) +
        guardCritBonus +
        (sk.lightningArrows >= 3 ? 0.05 : 0) +
        (formLv >= 6 ? 0.06 : 0) +
        ((sk.lunarEclipse || 0) >= 3 ? 0.07 : 0) +
        (hasRelic('windQuiver') ? 0.08 : 0)
    );
    const critMult = Math.min(SKILL_BALANCE.caps.maxCritMult, 1.55 + (critMultTable[sk.critMastery] || 0));
    const auraDmgBonus = (auraDmgTable[sk.fortressAura] || 0) + formDmgBonus;
    const projSpeedBonus = Math.min(
      SKILL_BALANCE.caps.maxProjSpeedMult,
      (syn.has('pierce_speed') ? 1.3 : 1.0) *
        (sk.attackSpeed >= 3 ? 1.1 : 1.0) *
        (sk.multishot >= 2 ? 1.1 : 1.0) *
        (sk.piercing >= 2 ? 1.1 : 1.0) *
        (sk.homing >= 2 ? 1.1 : 1.0) *
        (hasRelic('windQuiver') ? 1.18 : 1.0)
    );

    // 1. Update all Cat Defenders (natural multi-state idle, flat spinning rings, Knight AI, 5-phase Fish Throw, synchronized combat!)
    const hasFishSkill = (sk.fishArrow || 0) > 0;
    for (let i = 0; i < this.cats.length; i++) {
      const cat = this.cats[i];
      const lv = st.catLevels[cat.classId] || 1;

      if (cat.model.auraRing) {
        cat.model.auraRing.visible = guardLv > 0 || formLv > 0;
        if (cat.model.auraRing.visible) {
          const pulse = 1 + Math.sin(elapsed * 3.6 + i) * 0.05;
          cat.model.auraRing.scale.setScalar(pulse);
        }
      }

      const isUltActive = Boolean(game.ultimates && game.ultimates.isActiveForCat(cat));

      if (cat.classId === 'knight' && !isUltActive) {
        this._updateKnightSwordAnimation(cat, dt, elapsed, game, onDamageEnemy);
      }

      const classSpdMult = cat.classId !== 'knight' ? speedMult * (1 + formSpeedBonus) * (cat.def.speedBonus || 1) : speedMult * (cat.def.speedBonus || 1);
      cat.cooldown -= dt * classSpdMult;

      // Update unified natural multi-state idle, flat Y-spinning aura rings, & active attack actions!
      updateCatNaturalAnimation(cat.model, cat.animState, dt, elapsed, {
        hasFishSkill: cat.classId === 'archer' && hasFishSkill,
        isMoving: cat.classId === 'knight' && cat.isMoving && !isUltActive,
        isSwingingKnight: cat.classId === 'knight' && Boolean(cat.swing) && !isUltActive,
        isUltimateActive: isUltActive,
        lowDetail: this.quality === 'low',
        aimLocked: Boolean(cat.targetEnemy && cat.targetEnemy.active),
      });

      if (isUltActive) continue;

      // Zero-Jitter Bridge-Aware Knight Cat State Machine ('idle' | 'chase' | 'engage' | 'return')
      // Supports full 2-way Drawbridge Corridor Navigation (meadow <-> bridge <-> castle gate),
      // sticky targeting, hysteresis deadband, alternate flank lane under dense crowds, and zero moat traps!
      if (cat.classId === 'knight') {
        const BRIDGE_ENTRY_Z = 6.25;
        const BRIDGE_MAX_Z = 9.75;
        const BRIDGE_HALF_W = 1.44;
        const aggroRange = cat.def.baseRange + (lv - 1) * 1.0;
        const maxSpeed = (6.5 + (lv - 1) * 0.34) * (st.roarBuffTimer > 0 ? 1.22 : 1.0);
        const laneOffset = cat.slotIndex === 1 ? -0.95 : cat.slotIndex === 2 ? 0.95 : 0;

        // Validate sticky target (prioritize enemies crossing the bridge or close to gate!)
        let target = cat.targetEnemy;
        if (
          !target ||
          !target.active ||
          target.flying ||
          target.z < -12.5 ||
          Math.hypot(target.x - cat.homeX, target.z - cat.homeZ) > aggroRange + 6.0
        ) {
          target =
            this.spatialGrid.findNearest(cat.x, cat.z, aggroRange, (e) => !e.flying && e.z > -11.5) ||
            this.spatialGrid.findNearest(0, 7.6, aggroRange + 3.0, (e) => !e.flying && e.z > -11.5);
          cat.targetEnemy = target;
        }

        let desiredVx = 0;
        let desiredVz = 0;
        let desiredYaw = cat.aimYaw;
        const onBridge = cat.z > BRIDGE_ENTRY_Z;

        // Helper: 2-way bridge corridor waypoint so Knights never slam into moat banks or rails
        const computeCorridorWaypoint = (destX, destZ) => {
          const destOnBridge = destZ > BRIDGE_ENTRY_Z;
          if (!onBridge && destOnBridge) {
            if (Math.abs(cat.x) > BRIDGE_HALF_W - 0.14) {
              return { x: Math.max(-1.05, Math.min(1.05, laneOffset * 0.8)), z: BRIDGE_ENTRY_Z - 0.3 };
            }
            return {
              x: Math.max(-BRIDGE_HALF_W + 0.08, Math.min(BRIDGE_HALF_W - 0.08, destX)),
              z: Math.min(BRIDGE_MAX_Z, destZ),
            };
          }
          if (onBridge && !destOnBridge) {
            if (Math.abs(destX) > BRIDGE_HALF_W) {
              return { x: Math.max(-1.05, Math.min(1.05, cat.x)), z: BRIDGE_ENTRY_Z - 0.45 };
            }
            return { x: destX, z: destZ };
          }
          if (onBridge && destOnBridge) {
            return {
              x: Math.max(-BRIDGE_HALF_W + 0.08, Math.min(BRIDGE_HALF_W - 0.08, destX)),
              z: Math.min(BRIDGE_MAX_Z, destZ),
            };
          }
          return { x: destX, z: destZ };
        };

        if (target) {
          const dx = target.x - cat.x;
          const dz = target.z - cat.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          const idealRange = 2.15 + target.radius * 0.58;
          const resumeChaseRange = idealRange + 0.9; // Hysteresis deadband prevents oscillation
          const minSep = 1.2 + target.radius * 0.62;

          desiredYaw = Math.atan2(-dx, -dz);

          if (cat.aiState === 'engage') {
            if (dist > resumeChaseRange) cat.aiState = 'chase';
          } else {
            cat.aiState = dist <= idealRange ? 'engage' : 'chase';
          }

          if (cat.aiState === 'chase') {
            // If bridge is crowded by another engaged Knight, steer to an alternate valid flank spot
            let goalX = target.x;
            let goalZ = target.z;
            if (target.z > BRIDGE_ENTRY_Z - 0.4) {
              let bridgePeers = 0;
              for (let j = 0; j < this.cats.length; j++) {
                const other = this.cats[j];
                if (other !== cat && other.classId === 'knight' && other.z > BRIDGE_ENTRY_Z - 0.3 && other.aiState === 'engage') {
                  bridgePeers++;
                }
              }
              if (bridgePeers >= 2 && cat.z <= BRIDGE_ENTRY_Z + 0.2) {
                // Hold the bridge mouth flank rather than deadlocking behind 2 knights
                goalX = laneOffset * 1.15;
                goalZ = BRIDGE_ENTRY_Z - 0.45;
              } else {
                goalX = Math.max(-BRIDGE_HALF_W + 0.12, Math.min(BRIDGE_HALF_W - 0.12, target.x + laneOffset * 0.42));
                goalZ = Math.min(BRIDGE_MAX_Z, target.z);
              }
            }

            const wp = computeCorridorWaypoint(goalX, goalZ);
            const wx = wp.x - cat.x;
            const wz = wp.z - cat.z;
            const wDist = Math.hypot(wx, wz) || 0.001;
            const slowFactor = Math.min(1, Math.max(0.38, (dist - idealRange * 0.65) / 2.2));
            let dirX = wx / wDist;
            let dirZ = wz / wDist;

            // Gentle separation from fellow Knights (damped laterally on bridge so never pushed off rails!)
            for (let j = 0; j < this.cats.length; j++) {
              const other = this.cats[j];
              if (other === cat || other.classId !== 'knight') continue;
              const ox = cat.x - other.x;
              const oz = cat.z - other.z;
              const od = Math.hypot(ox, oz);
              const sepR = onBridge ? 1.35 : 1.85;
              if (od > 0.01 && od < sepR) {
                const push = (sepR - od) / sepR;
                dirX += (ox / od) * push * (onBridge ? 0.42 : 0.85);
                dirZ += (oz / od) * push * (onBridge ? 0.55 : 0.85);
              }
            }
            // Obstacle avoidance only on the open meadow (bridge is obstacle-free!)
            if (!onBridge) {
              const obs = game.env.obstacles;
              for (let o = 0; o < obs.length; o++) {
                const ob = obs[o];
                const ox = cat.x - ob.x;
                const oz = cat.z - ob.z;
                const od = Math.hypot(ox, oz);
                const avoidR = ob.radius + 0.85;
                if (od > 0.01 && od < avoidR) {
                  const push = (avoidR - od) / avoidR;
                  dirX += (ox / od) * push * 1.4;
                  dirZ += (oz / od) * push * 1.4;
                }
              }
            }
            const mLen = Math.hypot(dirX, dirZ) || 1;
            desiredVx = (dirX / mLen) * maxSpeed * slowFactor;
            desiredVz = (dirZ / mLen) * maxSpeed * slowFactor;
          } else if (cat.aiState === 'engage') {
            // Plant feet in combat stance; only apply gentle backstep if enemy physically overlaps minSep
            if (dist < minSep) {
              const pushFrac = Math.min(1, (minSep - dist) / 0.75);
              desiredVx = -(dx / dist) * (maxSpeed * (onBridge ? 0.16 : 0.34) * pushFrac);
              desiredVz = -(dz / dist) * (maxSpeed * 0.34 * pushFrac);
            }
          }
        } else {
          const wp = computeCorridorWaypoint(cat.homeX, cat.homeZ);
          const hx = wp.x - cat.x;
          const hz = wp.z - cat.z;
          const hDist = Math.hypot(hx, hz);
          if (hDist > 0.32) {
            cat.aiState = 'return';
            const slowHome = Math.min(1, hDist / 1.8);
            desiredVx = (hx / hDist) * 4.8 * slowHome;
            desiredVz = (hz / hDist) * 4.8 * slowHome;
            desiredYaw = Math.atan2(-hx, -hz);
          } else {
            cat.aiState = 'idle';
            desiredYaw = 0;
          }
        }

        // Smooth acceleration & damping eliminates sudden velocity flips and micro-jitter
        const accelLambda = cat.aiState === 'engage' ? 14 : 9.5;
        cat.vx = THREE.MathUtils.damp(cat.vx, desiredVx, accelLambda, dt);
        cat.vz = THREE.MathUtils.damp(cat.vz, desiredVz, accelLambda, dt);
        if (Math.hypot(cat.vx, cat.vz) < 0.08 && Math.hypot(desiredVx, desiredVz) < 0.08) {
          cat.vx = 0;
          cat.vz = 0;
        }

        let nextX = Math.max(-15.5, Math.min(15.5, cat.x + cat.vx * dt));
        let nextZ = Math.max(-10.5, Math.min(BRIDGE_MAX_Z, cat.z + cat.vz * dt));

        // Safe Bridge & Moat Guardrail: Knights walk freely across the drawbridge corridor (z in 6.25..9.75),
        // and slide cleanly toward the bridge mouth if approaching the moat bank from the sides!
        if (nextZ > BRIDGE_ENTRY_Z) {
          if (Math.abs(nextX) > BRIDGE_HALF_W + 0.18 && !onBridge) {
            nextZ = BRIDGE_ENTRY_Z;
            nextX -= Math.sign(nextX) * Math.min(Math.abs(nextX), maxSpeed * 0.48 * dt);
          } else {
            nextX = Math.max(-BRIDGE_HALF_W, Math.min(BRIDGE_HALF_W, nextX));
          }
        }

        cat.x = nextX;
        cat.z = nextZ;
        cat.model.root.position.set(cat.x, cat.y, cat.z);

        // Smooth angular turn toward target or travel heading
        let yawDiff = desiredYaw - cat.aimYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        cat.aimYaw += yawDiff * Math.min(1, dt * 10);
        cat.model.root.rotation.y = cat.aimYaw;

        const curSpeed = Math.hypot(cat.vx, cat.vz);
        cat.isMoving = curSpeed > 0.55 && (cat.aiState === 'chase' || cat.aiState === 'return');

        if (cat.isMoving) {
          cat.walkPhase += dt * (9.5 + curSpeed * 0.7);
          const stride = Math.sin(cat.walkPhase);
          cat.model.rig.position.y = Math.abs(stride) * 0.13;
          cat.model.rig.rotation.x = THREE.MathUtils.damp(cat.model.rig.rotation.x, -0.09, 10, dt);
          cat.model.rig.rotation.z = stride * 0.05;
          if (cat.model.feet && cat.model.feet.length === 2) {
            cat.model.feet[0].position.z = 0.08 + stride * 0.21;
            cat.model.feet[0].position.y = 0.13 + Math.max(0, stride) * 0.07;
            cat.model.feet[1].position.z = 0.08 - stride * 0.21;
            cat.model.feet[1].position.y = 0.13 + Math.max(0, -stride) * 0.07;
          }
          if (cat.model.capeMesh) {
            cat.model.capeMesh.rotation.x = 0.34 + Math.abs(stride) * 0.18;
          }
          cat.dustTimer -= dt;
          if (cat.dustTimer <= 0) {
            cat.dustTimer = 0.26;
            this.vfx.burst(cat.x, 0.15, cat.z, 0xd9cfa8, 2, 1.6, 0.42, 0.85, 1.5);
          }
        }

        // Start 4-Phase Synchronized Knight Sword Swing (hit detection happens at EXACT blade contact frame!)
        if (target && target.active && cat.cooldown <= 0 && !cat.swing) {
          const strikeDist = Math.hypot(target.x - cat.x, target.z - cat.z);
          if (strikeDist <= 2.75 + target.radius * 0.65) {
            this._knightStrikeCounter++;
            const lvDmgScale = 1 + (lv - 1) * 0.24;
            const heavyLv = sk.heavyCleave || 0;
            const moltenLv = sk.moltenCore || 0;
            const moltenBonus = [0, 0, 0.14, 0.18, 0.22, 0.26, 0.30][moltenLv] || 0;
            const baseDmg = cat.def.baseDamage * lvDmgScale * (cat.def.damageBonus || 1) * st.globalDamageMult * (1 + auraDmgBonus + moltenBonus);
            const bashLv = sk.shieldBash || 0;
            const whirlLv = sk.whirlwindSlash || 0;
            const doWhirl = whirlLv > 0 && this._knightStrikeCounter % (whirlLv >= 4 ? 2 : 3) === 0;
            const doBash = !doWhirl && bashLv > 0 && this._knightStrikeCounter % (bashLv >= 3 ? 2 : 3) === 0;
            // Knight Level 3 unlocks innate Heavy Swing every 4th hit (every 3rd at Lv.6 MAX!)
            const innateHeavy = lv >= 3 && this._knightStrikeCounter % (lv >= 6 ? 3 : 4) === 0;
            const doHeavy = !doWhirl && !doBash && (heavyLv > 0 || innateHeavy);
            const swingKind = doWhirl ? 'whirlwind' : doBash ? 'shieldBash' : doHeavy ? 'heavyCleave' : 'basic';
            const animCfg = KNIGHT_ANIM_CONFIG[swingKind] || KNIGHT_ANIM_CONFIG.basic;

            const whirlCritBonus = doWhirl && syn.has('whirlwind_crit') ? 0.18 : doWhirl && whirlLv >= 5 ? 0.10 : 0;
            const lvCritBonus = lv >= 6 ? 0.12 : 0;
            const isCrit = Math.random() < Math.min(0.75, critChance + whirlCritBonus + lvCritBonus);
            const finalDmg = Math.round(baseDmg * (isCrit ? critMult : 1));
            const heavySlow = doHeavy && heavyLv > 0 ? 1.14 : 1.0;
            cat.cooldown = Math.max(cat.def.minCooldown || 0.44, cat.def.baseCooldown * Math.pow(0.95, lv - 1) * heavySlow);

            cat.swing = {
              kind: swingKind,
              t: 0,
              duration: animCfg.durationSec,
              impactAt: animCfg.impactAt,
              hitApplied: false,
              swingSfxPlayed: false,
              target,
              payload: {
                finalDmg,
                isCrit,
                lv,
                anvilMult: hasRelic('heavyAnvil') ? 1.22 : 1,
                doWhirl,
                doBash,
                doHeavy,
                bashLv,
                whirlLv,
                heavyLv,
                guardLv,
              },
            };
          }
        }
        continue;
      }

      // Stationary Tower Defenders (Archer, Mage, Cannon)
      if (cat.cooldown > 0 || cat.animState.action) continue;

      const range = cat.def.baseRange + (lv - 1) * 0.9 + (formLv >= 4 ? 1.2 : 0);
      const target = this.spatialGrid.findNearest(cat.x, cat.z, range);
      cat.targetEnemy = target;
      if (!target) continue;

      const dx = target.x - cat.x;
      const dz = target.z - cat.z;
      cat.aimYaw = Math.atan2(-dx, -dz);
      cat.model.root.rotation.y = cat.aimYaw;

      const lvDmgScale = 1 + (lv - 1) * 0.24;
      const baseDmg = cat.def.baseDamage * lvDmgScale * (cat.def.damageBonus || 1) * st.globalDamageMult * (1 + auraDmgBonus);
      const isCrit = Math.random() < critChance;
      const finalDmg = Math.round(baseDmg * (isCrit ? critMult : 1));
      cat.cooldown = Math.max(cat.def.minCooldown || 0.28, cat.def.baseCooldown * Math.pow(0.95, lv - 1));

      if (cat.classId === 'archer') {
        const fishLv = sk.fishArrow || 0;
        const fireActionKind = fishLv > 0 ? 'fishThrow' : 'bowShot';
        startCatAttackAction(cat.animState, fireActionKind, {
          speedScale: classSpdMult,
          onGrab:
            fishLv > 0
              ? () => {
                  this.audio.playAt('fish_grab', cat.x, cat.y + 1.0, cat.z);
                }
              : null,
          onRelease: (handPos) => {
            this._shotCounter++;
            const liveTarget = target && target.active ? target : this.spatialGrid.findNearest(cat.x, cat.z, range + 4) || target;
            const sx = fishLv > 0 && handPos ? handPos.x : cat.x;
            const sy = fishLv > 0 && handPos ? handPos.y : cat.y + 0.85;
            const sz = fishLv > 0 && handPos ? handPos.z : cat.z - 0.35;
            const tdx = liveTarget.x - sx;
            const tdz = liveTarget.z - sz;
            const baseAngle = Math.atan2(tdx, tdz);

            const baseEvoArrows = lv >= 5 ? 4 : lv >= 3 ? 3 : 1;
            const multiExtra = [0, 1, 1, 2, 2, 3, 3][sk.multishot] || 0;
            const arrowCount = Math.min(SKILL_BALANCE.caps.maxArrowCount, baseEvoArrows + multiExtra);
            const spreadNorm = 1 / (1 + (arrowCount - 1) * 0.26);
            const spreadStep = sk.multishot >= 3 ? 0.15 : arrowCount > 3 ? 0.13 : 0.16;
            const spd = (fishLv > 0 ? 22.5 : 26) * projSpeedBonus;
            const pierceTable = [0, 1, 2, 2, 3, 4, 4];
            const pierceCount = (pierceTable[sk.piercing] || 0) + (lv >= 4 ? 1 : 0) + (syn.has('pierce_speed') ? 1 : 0) + (fishLv >= 5 ? 1 : 0);
            const ricochetTable = [0, 1, 2, 2, 3, 3, 4];
            const ricochetCount = ricochetTable[sk.ricochet] || 0;

            const fireAdd = [0, 0.08, 0.14, 0.18, 0.22, 0.28, 0.32][sk.fireArrows] || 0;
            const fishAdd = [0, 0.22, 0.32, 0.36, 0.44, 0.50, 0.58][fishLv] || 0;
            const multiAdd = sk.multishot >= 6 ? 0.12 : sk.multishot >= 4 ? 0.08 : 0;
            const homingAdd = sk.homing >= 6 ? 0.20 : sk.homing >= 5 ? 0.15 : sk.homing >= 3 ? 0.10 : 0;
            const pierceAdd = sk.piercing >= 4 ? 0.08 : 0;
            const arrowCrit = isCrit || (fishLv >= 4 && Math.random() < 0.08) || (lv >= 6 && Math.random() < 0.10);
            const arrowDmg = Math.max(1, Math.round(finalDmg * (1 + fireAdd + fishAdd + multiAdd + homingAdd + pierceAdd) * spreadNorm));

            const hasFire = sk.fireArrows > 0 || (sk.inferno || 0) > 0 || cat.def.innateElement === 'fire';
            const hasIce = sk.iceArrows > 0 || (sk.frostbite || 0) > 0 || cat.def.innateElement === 'ice';
            const hasLight = sk.lightningArrows > 0 || cat.def.innateElement === 'lightning';
            const hasPoison = (sk.poisonCoating || 0) > 0;
            const hasFrostbite = (sk.frostbite || 0) > 0 || syn.has('fish_frostbite');
            const hasBlast = sk.explosiveArrows > 0 || sk.fireArrows >= 3 || (syn.has('fire_multishot') && hasFire) || fishLv >= 3;
            const expRadii = [0, 1.9, 2.2, 2.45, 2.6, 3.0, 3.3];
            let splashR = expRadii[sk.explosiveArrows] || 0;
            if (fishLv >= 3) splashR = Math.max(splashR, fishLv >= 6 ? 2.3 : 1.7);
            if (sk.fireArrows >= 3) splashR = Math.max(splashR, 1.65 + (sk.fireArrows - 2) * 0.26);
            if (syn.has('fire_multishot')) splashR = Math.max(splashR, 2.0 + sk.fireArrows * 0.2);

            const horizDist = Math.max(4, Math.hypot(tdx, tdz));
            for (let a = 0; a < arrowCount; a++) {
              const offset = (a - (arrowCount - 1) / 2) * spreadStep;
              const ang = baseAngle + offset;
              this.spawnProjectile({
                kind: fishLv > 0 ? 'fish' : 'arrow',
                fromClass: 'archer',
                x: sx,
                y: sy,
                z: sz,
                vx: Math.sin(ang) * spd,
                vy: (liveTarget.y + 0.7 - sy) * (spd / horizDist),
                vz: Math.cos(ang) * spd,
                damage: arrowDmg,
                isCrit: arrowCrit,
                pierceLeft: pierceCount,
                ricochetLeft: ricochetCount,
                homing: sk.homing > 0 ? 4.4 + sk.homing * 2.0 : 0,
                isFire: hasFire,
                isLightning: hasLight,
                isIce: hasIce,
                isPoison: hasPoison,
                isFrostbite: hasFrostbite,
                isArcaneInfused: (sk.arcaneInfusion || 0) > 0,
                isExplosive: hasBlast,
                splashRadius: splashR,
                target: liveTarget,
              });
            }

            // Archer Skill: Rain of Arrows Volley
            const rvLv = sk.rainVolley || 0;
            const rvEvery = rvLv >= 6 ? 3 : rvLv >= 4 ? 4 : rvLv >= 2 ? 5 : 6;
            if (rvLv > 0 && this._shotCounter % rvEvery === 0) {
              const dropCount = Math.min(9, 3 + rvLv);
              const dropDmg = Math.max(4, Math.round(arrowDmg * (0.72 + rvLv * 0.08)));
              for (let d = 0; d < dropCount; d++) {
                this.spawnProjectile({
                  kind: fishLv > 0 ? 'fish' : 'arrow',
                  fromClass: 'archer',
                  x: liveTarget.x + (Math.random() - 0.5) * 4.2,
                  y: 11 + Math.random() * 4,
                  z: liveTarget.z - 2.2 + (Math.random() - 0.5) * 4.2,
                  vx: 0,
                  vy: -26,
                  vz: 3.6,
                  damage: dropDmg,
                  isFire: hasFire,
                  isIce: hasIce,
                  isLightning: hasLight,
                  isExplosive: true,
                  splashRadius: 1.75,
                  life: 1.0,
                });
              }
              this.vfx.spawnRing(liveTarget.x, 0.16, liveTarget.z, 0xffe478, 3.6, 0.42, 1.5);
            }

            if (hasRelic('crown_thunder') && this._shotCounter % 5 === 0) {
              this._triggerChainLightning(liveTarget, arrowDmg, 3, game, onDamageEnemy);
            }
            // Unique Fish Throw SFX (NEVER play arrow SFX when throwing fish!)
            if (fishLv > 0) {
              this.vfx.burst(sx, sy, sz, 0x72ebff, 4, 2.8, 0.55, 1.2, 4);
              this.audio.playAt('fish_throw', sx, sy, sz);
            } else {
              this.audio.playAt('arrow', cat.x, cat.y + 1.0, cat.z);
            }
          },
        });
      } else if (cat.classId === 'mage') {
        startCatAttackAction(cat.animState, 'mageCast', {
          speedScale: classSpdMult,
          onRelease: () => {
            this._mageCastCounter++;
            const liveTarget = target && target.active ? target : this.spatialGrid.findNearest(cat.x, cat.z, range + 4) || target;
            const tdx = liveTarget.x - cat.x;
            const tdz = liveTarget.z - cat.z;
            const manaLv = sk.manaOverload || 0;
            const boltCount = Math.min(4, (lv >= 4 ? 3 : lv >= 2 ? 2 : 1) + (sk.multishot >= 4 ? 1 : 0) + (manaLv >= 3 ? 1 : 0));
            const boltNorm = 1 / (1 + (boltCount - 1) * 0.30);
            const manaDmgMult = 1 + ([0, 0.15, 0.24, 0.30, 0.36, 0.48, 0.62][manaLv] || 0);
            const baseAngle = Math.atan2(tdx, tdz);
            const spd = 20 * projSpeedBonus * ((sk.arcaneInfusion || 0) >= 5 ? 1.1 : 1.0);
            const mageDmg = Math.max(1, Math.round(finalDmg * manaDmgMult * boltNorm));
            const hasFire = sk.fireArrows > 0 || cat.def.innateElement === 'fire';
            const hasIce = sk.iceArrows > 0 || (sk.frostNova || 0) > 0 || cat.def.innateElement === 'ice';
            const hasLight = sk.lightningArrows > 0 || cat.def.innateElement === 'lightning';

            for (let b = 0; b < boltCount; b++) {
              const ang = baseAngle + (b - (boltCount - 1) / 2) * 0.26;
              this.spawnProjectile({
                kind: 'mageOrb',
                fromClass: 'mage',
                x: cat.x,
                y: cat.y + 1.25,
                z: cat.z - 0.3,
                vx: Math.sin(ang) * spd,
                vy: 0,
                vz: Math.cos(ang) * spd,
                damage: mageDmg,
                isCrit,
                isMagic: true,
                homing: 8.5 + sk.homing * 1.4,
                isFire: hasFire,
                isLightning: hasLight,
                isIce: hasIce,
                magePenetrate: lv >= 5,
                isExplosive: lv >= 3 || sk.explosiveArrows > 0 || sk.fireArrows >= 3 || manaLv >= 2,
                splashRadius: Math.max(lv >= 6 ? 2.2 : lv >= 3 ? 1.6 : 0, (sk.explosiveArrows > 0 ? 2.1 + sk.explosiveArrows * 0.25 : 1.55) * (manaLv >= 2 ? 1.25 : 1.0)),
                target: liveTarget,
              });
            }

            // Mage Skill: Arcane Orb Character Modifier
            const orbLv = sk.arcaneOrb || 0;
            const orbEvery = orbLv >= 3 ? 2 : 3;
            if (orbLv > 0 && this._mageCastCounter % orbEvery === 0) {
              const orbDmg = Math.round(mageDmg * (1.45 + orbLv * 0.14));
              const orbSpd = 14.5 * projSpeedBonus;
              this.spawnProjectile({
                kind: 'arcaneOrb',
                fromClass: 'mage',
                x: cat.x,
                y: cat.y + 1.35,
                z: cat.z - 0.35,
                vx: Math.sin(baseAngle) * orbSpd,
                vy: 0,
                vz: Math.cos(baseAngle) * orbSpd,
                damage: orbDmg,
                isCrit,
                isMagic: true,
                homing: 11.5,
                isFire: hasFire,
                isLightning: hasLight,
                isIce: hasIce || syn.has('arcane_blizzard'),
                isFrostbite: (sk.frostbite || 0) > 0,
                isExplosive: true,
                splashRadius: 2.2 + orbLv * 0.22 + (syn.has('arcane_blizzard') ? 0.9 : 0),
                target: liveTarget,
                life: 3.0,
              });
              this.audio.playAt('arcane_orb', cat.x, cat.y + 1.35, cat.z);
            }

            // Mage Skill: Frost Nova periodic freezing explosion on target cluster!
            const fnLv = sk.frostNova || 0;
            if (fnLv > 0 && this._mageCastCounter % (fnLv >= 4 ? 2 : 3) === 0) {
              const fnRad = 3.0 + fnLv * 0.26;
              const fnDmg = Math.round(mageDmg * (0.8 + fnLv * 0.15));
              this.vfx.spawnRing(liveTarget.x, 0.18, liveTarget.z, 0x8ef6ff, fnRad, 0.45, 1.85);
              this.vfx.burst(liveTarget.x, 0.85, liveTarget.z, 0xb8fbff, 14, 6.2, 1.0, 1.6, 3);
              this.audio.playAt('frost_nova', liveTarget.x, 0.85, liveTarget.z);
              this.spatialGrid.queryRadius(liveTarget.x, liveTarget.z, fnRad, this._queryBuf);
              const fSnap = this._queryBuf.slice();
              for (let k = 0; k < fSnap.length; k++) {
                const e = fSnap[k];
                if (!e.active) continue;
                onDamageEnemy(e, fnDmg, { isIce: true, isMagic: true, slowFactor: 0.54 });
                if (fnLv >= 3 && !e.isBoss && (e.stunImmuneTimer || 0) <= 0) {
                  e.stunTimer = Math.max(e.stunTimer, fnLv >= 6 ? 0.8 : 0.55);
                }
              }
            }

            // Mage Skill: Arcane Meteor periodic sky meteor onto densest target!
            const metLv = sk.arcaneMeteor || 0;
            const metEvery = metLv >= 6 ? 2 : metLv >= 3 ? 3 : 4;
            if (metLv > 0 && this._mageCastCounter % metEvery === 0) {
              const metDmg = Math.round(mageDmg * (1.75 + metLv * 0.24));
              this.spawnProjectile({
                kind: 'meteor',
                fromClass: 'mage',
                x: liveTarget.x - 3.2,
                y: 16,
                z: liveTarget.z - 4.0,
                vx: 5.8,
                vy: -28,
                vz: 7.2,
                damage: metDmg,
                isFire: true,
                isMagic: true,
                isExplosive: true,
                splashRadius: 3.1 + metLv * 0.26,
                life: 1.15,
              });
            }

            this.vfx.burst(cat.x, cat.y + 1.3, cat.z - 0.3, cat.def.projectileTint || 0x62f2ff, 5, 3.4, 0.72, 1.6, 2);
            const mageSfx = hasFire && !hasIce ? 'fire_spell' : hasIce && !hasFire ? 'frost_hit' : 'magic';
            this.audio.playAt(mageSfx, cat.x, cat.y + 1.3, cat.z);
          },
        });
      } else if (cat.classId === 'cannon') {
        startCatAttackAction(cat.animState, 'cannonFire', {
          speedScale: classSpdMult,
          onRelease: () => {
            const liveTarget = target && target.active ? target : this.spatialGrid.findNearest(cat.x, cat.z, range + 4) || target;
            const tdx = liveTarget.x - cat.x;
            const tdz = liveTarget.z - cat.z;
            const anvilDmg = hasRelic('heavyAnvil') ? 1.22 : 1;
            const anvilRad = hasRelic('heavyAnvil') ? 1.15 : 1;
            const abLv = sk.armorBreaker || 0;
            const swLv = sk.shockwaveShell || 0;
            const eaLv = sk.elementalAmmo || 0;
            const hsLv = sk.heavyShell || 0;
            const rcLv = sk.ricochetCannon || 0;
            const mcLv = sk.moltenCore || 0;
            const cannonDmgMult =
              1 +
              ([0, 0.12, 0.18, 0.22, 0.28, 0.34, 0.40][abLv] || 0) +
              ([0, 0.14, 0.22, 0.26, 0.28, 0.35, 0.42][eaLv] || 0) +
              (hsLv >= 5 ? 0.24 : hsLv >= 2 ? 0.12 : 0) +
              ([0, 0, 0.14, 0.18, 0.22, 0.26, 0.30][mcLv] || 0);
            const swRadMult = 1 + ([0, 0.18, 0.26, 0.31, 0.36, 0.46, 0.56][swLv] || 0);
            const hsRadMult = 1 + ([0, 0.22, 0.30, 0.35, 0.40, 0.45, 0.50][hsLv] || 0);
            const dist = Math.hypot(tdx, tdz) || 1;
            const flightTime = Math.max(0.38, dist / 20);
            const inheritFire = sk.fireArrows > 0 || (sk.inferno || 0) > 0 || mcLv > 0 || cat.def.innateElement === 'fire' || (eaLv > 0 && (sk.fireArrows > 0 || st.seasonId === 3));
            const inheritIce = sk.iceArrows > 0 || (sk.frostbite || 0) > 0 || cat.def.innateElement === 'ice' || (eaLv > 0 && ((sk.frostNova || 0) > 0 || st.seasonId === 2));
            const inheritLight = eaLv >= 3 && sk.lightningArrows > 0;
            const bounceCount = rcLv >= 6 ? 3 : rcLv >= 3 ? 2 : rcLv >= 1 ? 1 : 0;

            this.spawnProjectile({
              kind: 'cannonball',
              fromClass: 'cannon',
              x: cat.x,
              y: cat.y + 0.95,
              z: cat.z - 0.9,
              vx: tdx / flightTime,
              vy: (liveTarget.y - (cat.y + 0.95) + 0.5 * 18 * flightTime * flightTime) / flightTime,
              vz: tdz / flightTime,
              damage: Math.round(finalDmg * anvilDmg * cannonDmgMult),
              isCrit,
              isExplosive: true,
              cannonLevel: lv,
              isHeavyShell: hsLv > 0,
              cannonBounceLeft: bounceCount,
              isMagic: eaLv >= 6,
              isFire: inheritFire,
              isIce: inheritIce,
              isLightning: inheritLight,
              splashRadius: (3.3 + (lv - 1) * 0.35 + sk.explosiveArrows * 0.2) * anvilRad * swRadMult * hsRadMult,
              life: flightTime + 0.25,
            });
            this.vfx.burst(cat.x, cat.y + 0.95, cat.z - 1.1, cat.def.projectileTint || 0xffa642, 10, 6.5, 1.05, 1.65, 5);
            this.vfx.burst(cat.x, cat.y + 1.05, cat.z - 1.0, 0x5c5854, 6, 3.2, 0.95, 1.2, -1.5);
            this.audio.playAt('cannon', cat.x, cat.y + 1.0, cat.z);
            if (hsLv > 0) {
              this.audio.playAt('heavy_shell', cat.x, cat.y + 1.0, cat.z, { volumeScale: 0.6 });
            }
          },
        });
      }
    }

    // 2. Simulate all active pooled projectiles + SpatialGrid collision detection
    for (let i = 0; i < this.poolSize; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.group.visible = false;
        continue;
      }

      // Ballistic gravity for cannonballs & lobbed enemy stones/spores
      if (p.kind === 'cannonball') {
        p.vy -= 18 * dt;
      } else if (p.kind === 'enemyStone' || p.kind === 'enemySpore') {
        p.vy -= 11 * dt;
      }

      // Homing steering toward live target (or re-acquire nearest enemy)
      if (p.homing > 0 && !p.fromEnemy) {
        if (!p.target || !p.target.active) {
          p.target = this.spatialGrid.findNearest(p.x, p.z, 12, (e) => !p.hitSet.has(e));
        }
        if (p.target && p.target.active) {
          const tx = p.target.x - p.x;
          const ty = p.target.y + 0.7 - p.y;
          const tz = p.target.z - p.z;
          const len = Math.hypot(tx, ty, tz) || 1;
          const blend = Math.min(1, p.homing * dt);
          p.vx += ((tx / len) * p.speed - p.vx) * blend;
          p.vy += ((ty / len) * p.speed - p.vy) * blend;
          p.vz += ((tz / len) * p.speed - p.vz) * blend;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.group.position.set(p.x, p.y, p.z);
      if (p.kind === 'arrow' || p.kind === 'enemyArrow' || p.kind === 'enemyFrost' || p.kind === 'fish') {
        p.group.rotation.y = Math.atan2(p.vx, p.vz);
        p.group.rotation.x = -Math.atan2(p.vy, Math.hypot(p.vx, p.vz));
        if (p.kind === 'fish') {
          p.group.rotation.z = Math.sin(elapsed * 16 + i) * 0.34;
          if (p.fishTail) p.fishTail.rotation.y = Math.sin(elapsed * 28 + i) * 0.48;
        }
      } else if (p.kind === 'arcaneOrb') {
        p.group.rotation.y += dt * 4;
        p.orbRingA.rotation.x += dt * 6;
        p.orbRingA.rotation.y += dt * 5;
        p.orbRingB.rotation.z -= dt * 7;
        // Arcane Orb Lv 2+ pulses arcane sparks onto enemies along its flight path!
        if ((sk.arcaneOrb || 0) >= 2) {
          p.orbPulseTimer -= dt;
          if (p.orbPulseTimer <= 0) {
            p.orbPulseTimer = 0.26;
            const nearFoe = this.spatialGrid.findNearest(p.x, p.z, 3.0, (e) => !p.hitSet.has(e));
            if (nearFoe) {
              this.vfx.spawnLightning(p.x, p.y, p.z, nearFoe.x, nearFoe.y + 0.8, nearFoe.z, p.isIce ? 0x8ef6ff : 0xd48aff);
              onDamageEnemy(nearFoe, Math.max(4, Math.round(p.damage * 0.34)), { isMagic: true, isIce: p.isIce });
            }
          }
        }
      } else if (p.kind === 'mageOrb') {
        // Mage Cat Star-Sigil Comet: aligned ribbon tail + celestial spinning star prism & twin rune halos
        p.group.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
        p.spellCore.rotation.z += dt * 11;
        p.spellCross.rotation.z -= dt * 13;
        p.spellRingOuter.rotation.x += dt * 7;
        p.spellRingOuter.rotation.y += dt * 5;
        p.spellRingInner.rotation.y -= dt * 9;
        p.spellRingInner.rotation.z += dt * 6;
      } else if (p.kind === 'enemyOrb') {
        // Enemy Cursed Hex-Shard: rapid sinister erratic tumble
        p.group.rotation.x += dt * 9.5;
        p.group.rotation.y -= dt * 12.0;
        p.group.rotation.z += dt * 6.5;
      } else if (p.kind === 'cannonball') {
        p.group.rotation.x += dt * 8.5;
        p.group.rotation.z += dt * 3.5;
        if (p.fuseSpark) p.fuseSpark.scale.setScalar(0.85 + Math.sin(elapsed * 32 + i) * 0.3);
      } else {
        p.group.rotation.y += dt * 7;
        p.group.rotation.x += dt * 5;
      }

      // Distinct trail particles per unit family (Mage starlight != Enemy cursed smoke/spores/cinders!)
      const trailRate = this.quality === 'low' ? 4 : this.quality === 'medium' ? 10 : (p.fromEnemy ? 13 : 18);
      if ((p.kind === 'mageOrb' || p.kind === 'cannonball' || p.fromEnemy || p.isFire || p.isLightning || p.isIce || p.kind === 'meteor') && Math.random() < dt * trailRate) {
        if (p.kind === 'cannonball') {
          this.vfx.burst(p.x, p.y + 0.15, p.z, Math.random() < 0.4 ? 0xffb84c : 0x595550, 1, 1.4, 0.55, 1.2, -1.2);
        } else if (p.kind === 'mageOrb') {
          const mCol = p.isFire ? 0xffa838 : p.isIce ? 0xbef9ff : (Math.random() < 0.5 ? 0x7ef8ff : 0xffe478);
          this.vfx.burst(p.x, p.y, p.z, mCol, 1, 2.2, 0.45, 1.75, -0.5);
        } else if (p.fromEnemy) {
          const eCol =
            p.kind === 'enemySpore'
              ? 0x78e838
              : p.kind === 'enemyEmber'
                ? (Math.random() < 0.55 ? 0xff6a24 : 0x382826)
                : p.kind === 'enemyFrost'
                  ? 0xb8f6ff
                  : p.kind === 'enemyStone'
                    ? 0xa89b84
                    : (Math.random() < 0.5 ? 0xd92677 : 0x45125c);
          this.vfx.burst(p.x, p.y, p.z, eCol, 1, 1.6, 0.5, 1.35, p.kind === 'enemySpore' ? 2.2 : 0.4);
        } else {
          const trailCol = p.isFire || p.kind === 'meteor' ? 0xff6e2b : p.isLightning ? 0x70ecff : 0x8af6ff;
          this.vfx.burst(p.x, p.y, p.z, trailCol, 1, 1.8, 0.55, 1.5, 0.5);
        }
      }

      // Enemy ranged projectile hitting castle wall
      if (p.fromEnemy) {
        if (p.z >= 10.5 || p.y <= 0.15) {
          p.active = false;
          p.group.visible = false;
          if (p.z >= 9.2) onCastleProjectileHit(p.damage, p.x, p.z);
          const impCol = p.kind === 'enemySpore' ? 0x82ff47 : p.kind === 'enemyEmber' ? 0xff7b29 : p.kind === 'enemyStone' ? 0xd9c29c : 0xaa52ff;
          this.vfx.burst(p.x, Math.max(0.4, p.y), p.z, impCol, 8, 5, 0.9, 1.6);
          if (p.kind === 'enemySpore') {
            this.vfx.spawnRing(p.x, 0.18, p.z, 0x82ff47, 2.8, 0.55, 1.5);
          } else if (p.kind === 'enemyEmber') {
            this.vfx.spawnRing(p.x, 0.18, p.z, 0xff7b29, 2.2, 0.35, 1.5);
          }
        }
        continue;
      }

      // Ground impact for cannonball / meteor / arrow rain (+ Ricochet Cannonball bounce!)
      if ((p.kind === 'cannonball' || p.kind === 'meteor' || p.vy < -15) && p.y <= 0.35) {
        this._detonateSplash(p, game, onDamageEnemy);
        if (p.kind === 'cannonball' && p.cannonBounceLeft > 0) {
          p.cannonBounceLeft--;
          const rcLv = sk.ricochetCannon || 1;
          const bRange = rcLv >= 5 ? 11.5 : 9.2;
          const nextT = this.spatialGrid.findNearest(p.x, p.z, bRange, (e) => Math.hypot(e.x - p.x, e.z - p.z) > 1.8);
          if (nextT) {
            const ft = 0.42;
            p.y = 0.45;
            p.vx = (nextT.x - p.x) / ft;
            p.vz = (nextT.z - p.z) / ft;
            p.vy = (0.5 * 18 * ft * ft) / ft;
            p.life = ft + 0.25;
            const bMult = rcLv >= 6 ? 0.88 : rcLv >= 4 ? 0.82 : rcLv >= 2 ? 0.78 : 0.65;
            p.damage = Math.max(8, Math.round(p.damage * bMult));
            p.hitSet.clear();
            this.audio.playAt('cannon_ricochet', p.x, 0.6, p.z);
            continue;
          }
        }
        p.active = false;
        p.group.visible = false;
        continue;
      }

      // SpatialGrid fast collision query around projectile
      this.spatialGrid.queryRadius(p.x, p.z, 1.65, this._queryBuf);
      let hitEnemy = null;
      for (let j = 0; j < this._queryBuf.length; j++) {
        const e = this._queryBuf[j];
        if (p.hitSet.has(e)) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const hitR = e.radius + 0.42;
        if (dx * dx + dz * dz <= hitR * hitR) {
          hitEnemy = e;
          break;
        }
      }

      if (!hitEnemy) continue;
      p.hitSet.add(hitEnemy);

      // Apply direct impact damage & elemental/status effects
      onDamageEnemy(hitEnemy, p.damage, {
        isCrit: p.isCrit,
        isFire: p.isFire,
        isLightning: p.isLightning,
        isIce: p.isIce,
        isPoison: p.isPoison,
        isFrostbite: p.isFrostbite,
        isHeavyShell: p.isHeavyShell,
        cannonLevel: p.cannonLevel || 1,
        magePenetrate: p.magePenetrate || false,
        isMagic: p.isMagic,
        isArcaneInfused: p.isArcaneInfused,
        isExplosive: p.isExplosive,
        isUltimate: p.isUltimate,
        fromClass: p.fromClass,
      });

      // Fish Arrow playful water-splash burst & knockback + Fish Frostbite chill!
      if (p.kind === 'fish') {
        const splCol = p.isIce || p.isFrostbite ? 0x9ef6ff : 0x5ce0ff;
        this.vfx.burst(hitEnemy.x, hitEnemy.y + 0.85, hitEnemy.z, splCol, p.isCrit ? 12 : 8, 5.4, 0.85, 1.5, 8);
        this.vfx.spawnRing(hitEnemy.x, 0.16, hitEnemy.z, splCol, p.isCrit ? 2.2 : 1.85, 0.26, 1.55);
        this.audio.playAt(p.isCrit ? 'fish_crit' : 'fish_splash', hitEnemy.x, hitEnemy.y + 0.85, hitEnemy.z);
        if ((sk.fishArrow || 0) >= 2 && !hitEnemy.isBoss && !hitEnemy.flying) {
          hitEnemy.z -= 0.38;
        }
      } else if (p.kind === 'arrow') {
        this.audio.playAt(p.isIce ? 'frost_hit' : 'arrow_hit', hitEnemy.x, hitEnemy.y + 0.7, hitEnemy.z);
      } else if (p.kind === 'mageOrb' || p.kind === 'arcaneOrb') {
        const impactKey = p.isIce && !p.isFire ? 'frost_hit' : p.isFire && !p.isIce ? 'fire_spell' : 'magic_impact';
        this.audio.playAt(impactKey, hitEnemy.x, hitEnemy.y + 0.85, hitEnemy.z);
      }

      // Season 1 Exclusive: Thorn Arrow splits into barbed forest splinters behind impact!
      const taLv = sk.thornArrow || 0;
      if (taLv > 0 && p.fromClass === 'archer' && !p.isThornSub) {
        const thornCount = taLv >= 5 ? 4 : taLv >= 3 ? 3 : 2;
        const baseA = Math.atan2(p.vx, p.vz);
        const tDmg = Math.max(4, Math.round(p.damage * (0.32 + taLv * 0.04)));
        for (let t = 0; t < thornCount; t++) {
          const ang = baseA + (t - (thornCount - 1) / 2) * 0.42;
          const sp = this.spawnProjectile({
            kind: 'arrow',
            fromClass: 'archer',
            isThornSub: true,
            x: hitEnemy.x,
            y: hitEnemy.y + 0.7,
            z: hitEnemy.z,
            vx: Math.sin(ang) * 18,
            vy: 0,
            vz: Math.cos(ang) * 18,
            damage: tDmg,
            isPoison: taLv >= 2,
            isIce: taLv >= 4,
            pierceLeft: taLv >= 6 ? 1 : 0,
            life: 0.45,
          });
          sp.hitSet.add(hitEnemy);
        }
      }

      // Mage Cat signature starburst halo on hit + Mana Resonance priming!
      if (p.kind === 'mageOrb' || p.kind === 'arcaneOrb') {
        const starCol = p.isFire ? 0xff9a38 : p.isIce ? 0x9cf7ff : 0x7ef8ff;
        this.vfx.spawnRing(hitEnemy.x, 0.16, hitEnemy.z, starCol, p.kind === 'arcaneOrb' ? 2.6 : 1.75, 0.26, 1.75);
        if ((sk.manaResonance || 0) > 0) {
          hitEnemy.manaPrimedTimer = 4.2;
        }
      }

      // Explosive AoE or Fire+Multishot / Arcane Blizzard synergy blast
      if (p.isExplosive && p.splashRadius > 0) {
        this._detonateSplash(p, game, onDamageEnemy, hitEnemy);
      }

      // SYNERGY + 6-level Lightning skill chain triggers (Chain Lightning + Piercing adds +2 jumps!)
      const lLv = sk.lightningArrows;
      const chainChance = lLv > 0 ? [0, 0.18, 0.26, 0.32, 0.38, 0.46, 0.54][lLv] : 0;
      const baseJumps = syn.has('lightning_crit')
        ? Math.min(5, 2 + Math.ceil(lLv / 2))
        : Math.min(4, 1 + Math.ceil(lLv / 2));
      const chainJumps = Math.min(6, baseJumps + (syn.has('pierce_lightning') ? 2 : 0));
      const pierceZap = p.pierceLeft > 0 && syn.has('pierce_lightning');
      const chainTrigger =
        this._chainIcd <= 0 &&
        (pierceZap || (p.isCrit && syn.has('lightning_crit')) || (p.isLightning && lLv > 0 && Math.random() < chainChance));
      if (chainTrigger) {
        this._chainIcd = SKILL_BALANCE.caps.chainLightningIcdSec;
        const boltMult = lLv >= 6 ? 1.26 : lLv >= 4 ? 1.14 : 1.0;
        this._triggerChainLightning(hitEnemy, Math.round(p.damage * boltMult), pierceZap ? 3 : chainJumps, game, onDamageEnemy);
      }

      // Ice Lv.4+ splash frost burst on hit
      if (p.isIce && sk.iceArrows >= 4 && !p.isExplosive) {
        this.vfx.spawnRing(hitEnemy.x, 0.14, hitEnemy.z, 0x7ef2ff, 2.2, 0.26, 1.4);
      }

      // Piercing vs Ricochet vs Despawn
      if (p.pierceLeft > 0) {
        p.pierceLeft--;
        p.damage = Math.max(1, Math.round(p.damage * 0.88));
      } else if (p.ricochetLeft > 0) {
        p.ricochetLeft--;
        const bounceRange = sk.ricochet >= 4 ? 11.0 : 9.0;
        const bounceTarget = this.spatialGrid.findNearest(p.x, p.z, bounceRange, (e) => !p.hitSet.has(e));
        if (bounceTarget) {
          const bx = bounceTarget.x - p.x;
          const by = bounceTarget.y + 0.7 - p.y;
          const bz = bounceTarget.z - p.z;
          const blen = Math.hypot(bx, by, bz) || 1;
          p.vx = (bx / blen) * p.speed;
          p.vy = (by / blen) * p.speed;
          p.vz = (bz / blen) * p.speed;
          p.target = bounceTarget;
          const ricMult = (sk.ricochet >= 5 ? 0.96 : sk.ricochet >= 3 ? 0.9 : 0.82) * (syn.has('ricochet_homing') ? 1.18 : 1.0);
          p.damage = Math.max(1, Math.round(p.damage * ricMult));
          if (syn.has('ricochet_homing')) {
            p.homing = Math.max(p.homing, 9.5);
          }
        } else {
          p.active = false;
          p.group.visible = false;
        }
      } else {
        p.active = false;
        p.group.visible = false;
      }
    }
  }

  _detonateSplash(p, game, onDamageEnemy, skipDirect = null) {
    const r = p.splashRadius || 2.8;
    const isMeteor = p.kind === 'meteor';
    const isFrostBlast = p.isIce && game.activeSynergies.has('ice_explosion');
    const blastColor = isFrostBlast ? 0x70f0ff : p.isFire || isMeteor ? 0xff6a24 : 0xffb84d;

    this.vfx.spawnRing(p.x, 0.16, p.z, blastColor, r * 1.15, isMeteor ? 0.58 : 0.38, 1.55);
    this.vfx.spawnBurstSphere(p.x, Math.max(0.45, p.y), p.z, blastColor, r * (isMeteor ? 0.72 : 0.52), isMeteor ? 0.48 : 0.32);
    this.vfx.burst(p.x, Math.max(0.4, p.y), p.z, blastColor, isMeteor ? 28 : 14, isMeteor ? 11 : 6.5, isMeteor ? 1.7 : 1.15, 1.7);
    if (isMeteor || p.kind === 'cannonball') {
      game.addCameraShake(isMeteor ? 0.65 : p.isClusterSub ? 0.14 : 0.28);
      const blastSfx = p.kind === 'cannonball' ? (p.isClusterSub ? 'cluster_boom' : 'cannon_impact') : 'explosion';
      this.audio.playAt(blastSfx, p.x, Math.max(0.5, p.y), p.z);
    }

    this.spatialGrid.queryRadius(p.x, p.z, r, this._queryBuf);
    const sk = game.state.skills;
    const syn = game.activeSynergies;
    const isCannon = p.kind === 'cannonball';
    const blastMult = isMeteor ? 0.95 : isCannon ? 0.76 + sk.explosiveArrows * 0.04 : 0.36 + sk.explosiveArrows * 0.04;
    const splashDmg = Math.max(1, Math.round(p.damage * blastMult));
    if (sk.explosiveArrows >= 5 && !isMeteor) {
      this.vfx.spawnRing(p.x, 0.18, p.z, 0xffe478, r * 1.3, 0.4, 1.75);
    }

    // Persistent Ground Hazards: Meteor + Fire, Heavy Shell + Magma synergy, OR Season 3 Magma Fissure!
    const mfLv = sk.magmaFissure || 0;
    const heavyMagma = isCannon && p.isHeavyShell && syn.has('heavy_magma');
    if ((isMeteor && syn.has('meteor_burn')) || heavyMagma || (mfLv > 0 && (isCannon || isMeteor || p.isFire))) {
      const hzRad = isMeteor || heavyMagma ? 3.3 : 2.3 + mfLv * 0.18;
      const hzDur = isMeteor || heavyMagma ? 3.8 : 3.2 + mfLv * 0.22;
      const hzDps = Math.max(12, Math.round(p.damage * (0.26 + mfLv * 0.045)));
      this.spawnGroundHazard(p.x, p.z, hzRad, hzDps, hzDur, 0xff5a1c, mfLv >= 3 ? 0.76 : 1.0, mfLv >= 5);
    }

    // Cannon Skill: Cluster Bomb splits into 3-5 arcing mini-bomblets (+ Cluster Explosive synergy!)
    const cbLv = sk.clusterBomb || 0;
    if (isCannon && !p.isClusterSub && cbLv > 0) {
      const subCount = cbLv >= 5 ? 5 : cbLv >= 3 ? 4 : 3;
      const synBonus = syn.has('cluster_explosive') ? 1.24 : 1.0;
      const subDmg = Math.max(6, Math.round(p.damage * (0.34 + cbLv * 0.048) * synBonus));
      const subRad = (2.0 + cbLv * 0.12) * (syn.has('cluster_explosive') ? 1.28 : 1.0);
      for (let c = 0; c < subCount; c++) {
        const ang = (c / subCount) * Math.PI * 2 + Math.random() * 0.4;
        const outSpd = 4.2 + Math.random() * 1.8;
        this.spawnProjectile({
          kind: 'cannonball',
          fromClass: 'cannon',
          isClusterSub: true,
          x: p.x,
          y: 0.7,
          z: p.z,
          vx: Math.cos(ang) * outSpd,
          vy: 6.8,
          vz: Math.sin(ang) * outSpd,
          damage: subDmg,
          isExplosive: true,
          isFire: p.isFire,
          isIce: p.isIce,
          splashRadius: subRad,
          life: 0.9,
        });
      }
    }

    const abLv = sk.armorBreaker || 0;
    const swLv = sk.shockwaveShell || 0;
    const snap = this._queryBuf.slice();
    for (let j = 0; j < snap.length; j++) {
      const e = snap[j];
      if (!e.active || e === skipDirect) continue;
      const wasChilled = e.slowTimer > 0;
      const wasManaPrimed = e.manaPrimedTimer > 0;

      // Cannon Armor Breaker (or Cannon Lv 3+ innate Peluru Penghancur!) shreds enemy armor!
      if (isCannon && (abLv > 0 || (p.cannonLevel || 1) >= 3)) {
        const shredTable = [0, 0.30, 0.40, 0.50, 0.60, 0.70, 0.85];
        const innateShred = (p.cannonLevel || 1) >= 3 ? 0.20 : 0;
        e.armorShredTimer = Math.max(e.armorShredTimer, abLv > 0 ? 4.5 + abLv * 0.3 : 3.0);
        e.armorShredAmt = Math.max(e.armorShredAmt, Math.max(innateShred, shredTable[abLv] || 0));
      }

      onDamageEnemy(e, splashDmg, {
        isFire: p.isFire,
        isIce: p.isIce,
        isLightning: p.isLightning,
        isExplosive: true,
        isMagic: p.isMagic,
        magePenetrate: p.magePenetrate || false,
        cannonLevel: p.cannonLevel || 1,
        fromClass: p.fromClass,
      });

      // Cannon Shockwave Shell (or Cannon Lv 4+ innate Gelombang Kejut!) knocks back ground foes!
      if (isCannon && (swLv > 0 || (p.cannonLevel || 1) >= 4) && !e.flying) {
        if (swLv > 0) {
          e.slowTimer = Math.max(e.slowTimer, 1.8 + swLv * 0.15);
          e.slowMult = Math.min(e.slowMult, Math.max(SKILL_BALANCE.caps.minGroundSlowMult, 0.75 - swLv * 0.03));
        }
        if (!e.isBoss) {
          e.z -= swLv > 0 ? 0.52 + swLv * 0.07 : 0.42;
          if (swLv >= 4 && (e.stunImmuneTimer || 0) <= 0) {
            e.stunTimer = Math.max(e.stunTimer, swLv >= 6 ? 0.65 : 0.45);
          }
        }
      }
      // Heavy Shell Lv 3+ & Molten Core shred armor on impact!
      if (isCannon && (p.isHeavyShell && (sk.heavyShell || 0) >= 3 || (sk.moltenCore || 0) > 0)) {
        const melt = Math.max((sk.heavyShell || 0) >= 3 ? 0.35 : 0, [0, 0.20, 0.28, 0.32, 0.36, 0.42, 0.48][sk.moltenCore || 0] || 0);
        e.armorShredTimer = Math.max(e.armorShredTimer, 3.8);
        e.armorShredAmt = Math.max(e.armorShredAmt, melt);
      }

      // SYNERGY: Frost Nova / Ice + Cannon -> Shatter icy shrapnel blast on chilled foes!
      if (isCannon && wasChilled && syn.has('frost_cannon')) {
        this.vfx.spawnRing(e.x, 0.18, e.z, 0x8ef6ff, 3.0, 0.34, 1.75);
        onDamageEnemy(e, Math.round(splashDmg * 0.42), { isIce: true, isMagic: true, color: 0x9ef8ff });
      }

      // SYNERGY: Elemental Ammo + Mana Resonance -> Chain Elemental Burst when Cannon hits Mana-Primed foes!
      if (isCannon && wasManaPrimed && syn.has('elemental_resonance')) {
        e.manaPrimedTimer = 0;
        this.vfx.spawnRing(e.x, 0.2, e.z, 0xd88aff, 3.4, 0.4, 1.85);
        this._triggerChainLightning(e, Math.round(splashDmg * 0.55), 3, game, onDamageEnemy);
      }

      // Explosive Lv.3+ pushes light ground monsters back away from castle!
      if (sk.explosiveArrows >= 3 && !e.isBoss && !e.flying) {
        e.z -= 0.45;
      }
    }
  }

  // =========================================================================
  // 4-PHASE WEIGHTED KNIGHT SWORD ANIMATOR & IMPACT SYNCHRONIZER (Stage 10)
  // Phases: 1. Anticipation -> 2. Strike (impact at exact contact frame!) -> 3. Follow-through -> 4. Recovery
  // =========================================================================
  _updateKnightSwordAnimation(cat, dt, elapsed, game, onDamageEnemy) {
    const rig = cat.model.rig;
    const arm = cat.model.swordArmPivot || cat.model.weaponPivot;
    const wp = cat.model.weaponPivot;
    const sh = cat.model.shieldPivot;

    if (!cat.swing) {
      // Smooth damped battle-ready guard recovery
      rig.rotation.y = THREE.MathUtils.damp(rig.rotation.y, 0, 12, dt);
      rig.position.z = THREE.MathUtils.damp(rig.position.z, 0, 12, dt);
      arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0.14, 12, dt);
      arm.rotation.y = THREE.MathUtils.damp(arm.rotation.y, -0.18, 12, dt);
      arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, -0.12, 12, dt);
      if (wp !== arm) {
        wp.rotation.x = THREE.MathUtils.damp(wp.rotation.x, -0.34, 12, dt);
        wp.rotation.y = THREE.MathUtils.damp(wp.rotation.y, 0, 12, dt);
        wp.rotation.z = THREE.MathUtils.damp(wp.rotation.z, -0.16, 12, dt);
      }
      if (sh) {
        sh.rotation.y = THREE.MathUtils.damp(sh.rotation.y, 0.42, 12, dt);
        sh.position.z = THREE.MathUtils.damp(sh.position.z, -0.18, 12, dt);
      }
      return;
    }

    const sw = cat.swing;
    sw.t += dt / Math.max(0.18, sw.duration);
    const p = Math.min(1, sw.t);

    if (sw.kind === 'whirlwind') {
      // WHIRLING SWORD: Synchronized 360-degree full-body + extended blade spin!
      const cfg = KNIGHT_ANIM_CONFIG.whirlwind;
      if (p < cfg.anticipationEnd) {
        const u = p / cfg.anticipationEnd;
        const ease = u * u;
        rig.rotation.y = ease * 0.72;
        arm.rotation.set(0.1, -0.4 * ease, -1.25 * ease);
        if (wp !== arm) wp.rotation.set(-0.85 * ease, 0, -0.45 * ease);
        if (sh) sh.rotation.y = 0.42 + ease * 0.5;
      } else if (p < cfg.spinEnd) {
        if (!sw.swingSfxPlayed) {
          sw.swingSfxPlayed = true;
          this.audio.playAt('whirlwind_swing', cat.x, cat.y + 0.9, cat.z);
        }
        const u = (p - cfg.anticipationEnd) / (cfg.spinEnd - cfg.anticipationEnd);
        // Smooth S-curve acceleration through full 360-deg spin
        const spinEase = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        rig.rotation.y = 0.72 - spinEase * Math.PI * 2;
        arm.rotation.set(0.05, 0.15, -1.45);
        if (wp !== arm) wp.rotation.set(-1.35, 0, -0.2);
        if (sh) sh.rotation.y = 0.92;
      } else {
        const u = (p - cfg.spinEnd) / (1 - cfg.spinEnd);
        rig.rotation.y = THREE.MathUtils.lerp(0.72 - Math.PI * 2, -Math.PI * 2, u);
        arm.rotation.z = THREE.MathUtils.lerp(-1.45, -0.12, u);
        if (wp !== arm) wp.rotation.x = THREE.MathUtils.lerp(-1.35, -0.34, u);
      }
    } else if (sw.kind === 'heavyCleave') {
      // HEAVY CLEAVE: Deliberate high two-handed overhead lift -> crushing downward slam!
      const cfg = KNIGHT_ANIM_CONFIG.heavyCleave;
      if (p < cfg.anticipationEnd) {
        const u = p / cfg.anticipationEnd;
        const ease = 1 - Math.pow(1 - u, 2);
        rig.rotation.y = ease * 0.42;
        rig.position.z = ease * 0.14;
        arm.rotation.set(ease * 1.48, -0.25, -0.05);
        if (wp !== arm) wp.rotation.set(0.35 * ease, 0, 0);
      } else if (p < cfg.strikeEnd) {
        if (!sw.swingSfxPlayed) {
          sw.swingSfxPlayed = true;
          this.audio.playAt('heavy_cleave', cat.x, cat.y + 0.9, cat.z);
        }
        const u = (p - cfg.anticipationEnd) / (cfg.strikeEnd - cfg.anticipationEnd);
        const snap = 1 - Math.pow(1 - u, 3);
        rig.rotation.y = THREE.MathUtils.lerp(0.42, -0.58, snap);
        rig.position.z = THREE.MathUtils.lerp(0.14, -0.22, snap);
        arm.rotation.set(THREE.MathUtils.lerp(1.48, -1.42, snap), THREE.MathUtils.lerp(-0.25, 0.35, snap), -0.1);
        if (wp !== arm) wp.rotation.set(THREE.MathUtils.lerp(0.35, -1.2, snap), 0, -0.1);
      } else {
        const u = (p - cfg.strikeEnd) / (1 - cfg.strikeEnd);
        rig.rotation.y = THREE.MathUtils.lerp(-0.58, 0, u);
        rig.position.z = THREE.MathUtils.lerp(-0.22, 0, u);
        arm.rotation.x = THREE.MathUtils.lerp(-1.42, 0.14, u);
        arm.rotation.y = THREE.MathUtils.lerp(0.35, -0.18, u);
        if (wp !== arm) wp.rotation.x = THREE.MathUtils.lerp(-1.2, -0.34, u);
      }
    } else if (sw.kind === 'shieldBash') {
      // SHIELD BASH: Pull shield back, lunge forward shoulder-first, recover!
      const cfg = KNIGHT_ANIM_CONFIG.shieldBash;
      if (p < cfg.anticipationEnd) {
        const u = p / cfg.anticipationEnd;
        rig.rotation.y = -u * 0.45;
        rig.position.z = u * 0.14;
        if (sh) sh.position.z = -0.18 + u * 0.12;
      } else if (p < cfg.strikeEnd) {
        if (!sw.swingSfxPlayed) {
          sw.swingSfxPlayed = true;
          this.audio.playAt('shield_bash', cat.x, cat.y + 0.9, cat.z);
        }
        const u = (p - cfg.anticipationEnd) / (cfg.strikeEnd - cfg.anticipationEnd);
        const lunge = 1 - Math.pow(1 - u, 3);
        rig.rotation.y = THREE.MathUtils.lerp(-0.45, 0.55, lunge);
        rig.position.z = THREE.MathUtils.lerp(0.14, -0.34, lunge);
        if (sh) {
          sh.position.z = THREE.MathUtils.lerp(-0.06, -0.42, lunge);
          sh.rotation.y = THREE.MathUtils.lerp(0.42, 0.08, lunge);
        }
      } else {
        const u = (p - cfg.strikeEnd) / (1 - cfg.strikeEnd);
        rig.rotation.y = THREE.MathUtils.lerp(0.55, 0, u);
        rig.position.z = THREE.MathUtils.lerp(-0.34, 0, u);
        if (sh) {
          sh.position.z = THREE.MathUtils.lerp(-0.42, -0.18, u);
          sh.rotation.y = THREE.MathUtils.lerp(0.08, 0.42, u);
        }
      }
    } else {
      // BASIC SWORD ATTACK: 4-Phase Weighted Diagonal Slash (Anticipation -> Strike -> Follow-Through -> Recovery)
      const cfg = KNIGHT_ANIM_CONFIG.basic;
      if (p < cfg.anticipationEnd) {
        const u = p / cfg.anticipationEnd;
        const ease = 1 - Math.pow(1 - u, 2);
        rig.rotation.y = ease * 0.58; // Twist torso right to wind up shoulder
        rig.position.z = ease * 0.1; // Shift weight slightly back
        arm.rotation.set(0.14 + ease * 0.82, -0.18 - ease * 0.65, -0.12 - ease * 0.35);
        if (wp !== arm) wp.rotation.set(-0.34 + ease * 0.55, 0, -0.16 - ease * 0.25);
        if (sh) sh.rotation.y = 0.42 + ease * 0.28;
      } else if (p < cfg.strikeEnd) {
        if (!sw.swingSfxPlayed) {
          sw.swingSfxPlayed = true;
          this.audio.playAt('sword_swing', cat.x, cat.y + 0.9, cat.z);
        }
        const u = (p - cfg.anticipationEnd) / (cfg.strikeEnd - cfg.anticipationEnd);
        const snap = 1 - Math.pow(1 - u, 3); // Fast weighty acceleration into impact!
        rig.rotation.y = THREE.MathUtils.lerp(0.58, -0.68, snap);
        rig.position.z = THREE.MathUtils.lerp(0.1, -0.18, snap);
        arm.rotation.set(
          THREE.MathUtils.lerp(0.96, -1.08, snap),
          THREE.MathUtils.lerp(-0.83, 0.92, snap),
          THREE.MathUtils.lerp(-0.47, 0.42, snap)
        );
        if (wp !== arm) {
          wp.rotation.set(THREE.MathUtils.lerp(0.21, -1.18, snap), 0, THREE.MathUtils.lerp(-0.41, 0.35, snap));
        }
        if (sh) sh.rotation.y = THREE.MathUtils.lerp(0.7, 0.24, snap);
      } else if (p < cfg.followThroughEnd) {
        const u = (p - cfg.strikeEnd) / (cfg.followThroughEnd - cfg.strikeEnd);
        rig.rotation.y = THREE.MathUtils.lerp(-0.68, -0.76, u);
        rig.position.z = THREE.MathUtils.lerp(-0.18, -0.14, u);
        arm.rotation.y = THREE.MathUtils.lerp(0.92, 1.02, u);
      } else {
        const u = (p - cfg.followThroughEnd) / (1 - cfg.followThroughEnd);
        rig.rotation.y = THREE.MathUtils.lerp(-0.76, 0, u);
        rig.position.z = THREE.MathUtils.lerp(-0.14, 0, u);
        arm.rotation.set(
          THREE.MathUtils.lerp(-1.08, 0.14, u),
          THREE.MathUtils.lerp(1.02, -0.18, u),
          THREE.MathUtils.lerp(0.42, -0.12, u)
        );
        if (wp !== arm) {
          wp.rotation.set(THREE.MathUtils.lerp(-1.18, -0.34, u), 0, THREE.MathUtils.lerp(0.35, -0.16, u));
        }
        if (sh) sh.rotation.y = THREE.MathUtils.lerp(0.24, 0.42, u);
      }
    }

    // EXACT FRAME-SYNCED HIT DETECTION + BLADE TRAIL + METALLIC IMPACT SFX!
    if (!sw.hitApplied && p >= sw.impactAt) {
      sw.hitApplied = true;
      this._executeKnightImpact(cat, sw, game, onDamageEnemy);
    }

    if (p >= 1) {
      cat.swing = null;
      rig.rotation.y = 0;
      rig.position.z = 0;
    }
  }

  _executeKnightImpact(cat, sw, game, onDamageEnemy) {
    const st = game.state;
    const sk = st.skills;
    const syn = game.activeSynergies;
    const { finalDmg, isCrit, lv, anvilMult, doWhirl, doBash, doHeavy, bashLv, whirlLv, heavyLv, guardLv } = sw.payload;
    const target = sw.target && sw.target.active ? sw.target : null;

    const whirlRadius = 3.5 + whirlLv * 0.25;
    const heavyRadMult = doHeavy ? 1 + ([0, 0.30, 0.38, 0.45, 0.52, 0.58, 0.65][heavyLv] || 0.3) : 1;
    const cleaveRadius = doWhirl ? whirlRadius : (2.95 + (lv - 1) * 0.18 + (doBash ? 0.55 : 0)) * heavyRadMult;
    const heavyDmgMult = doHeavy ? 1 + ([0, 0.38, 0.52, 0.66, 0.80, 0.95, 1.12][heavyLv] || 0.38) : 1;
    const strikeMult = doWhirl ? 1.15 + whirlLv * 0.1 : doBash ? 1.0 + (bashLv >= 4 ? 0.30 : 0.14) : heavyDmgMult;

    const fx = cat.x - Math.sin(cat.aimYaw) * 1.45;
    const fz = cat.z - Math.cos(cat.aimYaw) * 1.45;
    const queryX = doWhirl ? cat.x : target ? target.x : fx;
    const queryZ = doWhirl ? cat.z : target ? target.z : fz;

    const isFire = sk.fireArrows > 0 || (sk.inferno || 0) > 0 || (sk.moltenCore || 0) > 0 || (doWhirl && syn.has('whirlwind_inferno')) || cat.def.innateElement === 'fire';
    const isIce = sk.iceArrows > 0 || (sk.frostbite || 0) > 0 || (sk.frozenArmor || 0) >= 3 || cat.def.innateElement === 'ice';
    const isArcaneInf = (sk.arcaneInfusion || 0) > 0;
    const isPoison = (sk.poisonCoating || 0) > 0;

    this.spatialGrid.queryRadius(queryX, queryZ, cleaveRadius, this._queryBuf);
    const snap = this._queryBuf.slice();
    let hitAny = false;
    for (let k = 0; k < snap.length; k++) {
      const e = snap[k];
      if (!e.active || e.flying) continue;
      hitAny = true;

      // Heavy Cleave (skill Lv 2+ or innate Knight Lv 3+) or Molten Core melts enemy armor!
      if ((doHeavy && (heavyLv >= 2 || lv >= 3)) || (sk.moltenCore || 0) > 0) {
        const heavyShred = heavyLv >= 4 ? 0.40 : heavyLv >= 2 ? 0.25 : lv >= 3 ? 0.20 : 0;
        const shred = Math.max(heavyShred, [0, 0.20, 0.28, 0.32, 0.36, 0.42, 0.48][sk.moltenCore || 0] || 0);
        e.armorShredTimer = Math.max(e.armorShredTimer, 3.8);
        e.armorShredAmt = Math.max(e.armorShredAmt, shred);
      }

      onDamageEnemy(e, Math.round(finalDmg * anvilMult * strikeMult), {
        isCrit,
        isFire,
        isIce,
        isPoison,
        isFrostbite: (sk.frostbite || 0) > 0,
        isLightning: sk.lightningArrows > 0,
        isArcaneInfused: isArcaneInf,
        fromClass: 'knight',
        color: doWhirl && syn.has('whirlwind_inferno') ? 0xff5a1c : doWhirl ? 0xffb84c : doBash ? 0xffe478 : cat.def.projectileTint || 0xffe29c,
      });

      if (doBash && (e.stunImmuneTimer || 0) <= 0) {
        const stunDur = e.isBoss ? 0.24 : 0.72 + bashLv * 0.13;
        e.stunTimer = Math.max(e.stunTimer, stunDur);
        if (syn.has('bash_thorns')) {
          const thornBurst = Math.round(finalDmg * (0.42 + (sk.counterThorns || 1) * 0.07));
          this.vfx.spawnRing(e.x, 0.2, e.z, 0xf5b84c, 2.5, 0.3, 1.7);
          onDamageEnemy(e, thornBurst, { isMagic: true, color: 0xffd24c });
        }
      }
      if (!e.isBoss && e.z < 6.1) {
        const lvPush = lv >= 4 ? 0.25 : 0;
        e.z -= (doBash ? 0.85 : doHeavy && heavyLv >= 3 ? 0.72 : doWhirl ? 0.62 : 0.42) + lvPush;
      }
    }

    // Guardian Aura heals castle with STRICT wave healing cap & internal cooldown!
    if (guardLv > 0 && hitAny) {
      const gHeal = [0, 5, 7, 8, 9, 10, 11][guardLv] || 5;
      game.healCastleFromSkill(gHeal, 'hit');
    }

    // SYNERGY: Battle Formation + Whirlwind Slash -> radial morale haste wave!
    if (doWhirl && syn.has('formation_whirlwind')) {
      this._formationHasteTimer = 3.0;
      this.vfx.spawnRing(cat.x, 0.22, cat.z, 0xffd25a, 7.0, 0.48, 1.85);
    }

    // SYNERGY: Whirling Sword + Inferno/Fire -> blazing fire ring eruption!
    if (doWhirl && syn.has('whirlwind_inferno')) {
      this.vfx.spawnRing(cat.x, 0.26, cat.z, 0xff5a1c, cleaveRadius * 1.15, 0.44, 1.95);
      this.vfx.burst(cat.x, 0.75, cat.z, 0xff6e24, 18, 7.0, 1.15, 1.75, -1.5);
    }

    const slashCol =
      doWhirl && syn.has('whirlwind_inferno')
        ? 0xff5a1c
        : doWhirl && syn.has('whirlwind_crit')
          ? 0xffe86b
          : doWhirl
            ? 0xff9d3b
            : isFire
              ? 0xff7b33
              : isIce
                ? 0x7ef2ff
                : cat.def.projectileTint || 0xffe07d;

    if (doWhirl) {
      this.vfx.spawnRing(cat.x, 0.42, cat.z, slashCol, cleaveRadius, 0.34, 1.85);
      this.vfx.spawnSlashArc(cat.x, 0.56, cat.z, cat.aimYaw, slashCol, cleaveRadius, 0.34);
      this.vfx.spawnSlashArc(cat.x, 0.56, cat.z, cat.aimYaw + Math.PI, slashCol, cleaveRadius, 0.34);
    } else {
      this.vfx.spawnSlashArc(cat.x, 0.56, cat.z, cat.aimYaw, slashCol, cleaveRadius * 0.92, doHeavy ? 0.34 : 0.26);
    }
    if (doBash) {
      this.vfx.spawnRing(queryX, 0.2, queryZ, 0xffe478, 3.4, 0.34, 1.75);
    }
    if (doHeavy && heavyLv >= 5) {
      this.vfx.spawnRing(queryX, 0.18, queryZ, 0xffb84c, cleaveRadius * 0.9, 0.36, 1.7);
    }
    if (hitAny) {
      this.vfx.burst(queryX, 0.85, queryZ, slashCol, doWhirl ? 16 : doHeavy ? 14 : 10, 5.8, 1.15, 1.55);
      this.audio.playAt('sword_hit', queryX, 0.85, queryZ);
    }
  }

  sinkTowerCats(dt) {
    for (let i = 0; i < this.cats.length; i++) {
      const c = this.cats[i];
      if (c.classId === 'knight') continue;
      c.y -= dt * 3.4;
      c.model.root.position.y = Math.max(-1.2, c.y);
      c.model.root.rotation.z += dt * (c.x < 0 ? 1.1 : -1.1);
    }
  }

  clear() {
    for (const c of this.cats) {
      this.scene.remove(c.model.root);
    }
    this.cats.length = 0;
    this.groundHazards.length = 0;
    this._formationHasteTimer = 0;
    this._blizzardTimer = 0;
    this._starfallTimer = 0;
    for (const p of this.projectiles) {
      p.active = false;
      p.group.visible = false;
    }
    this._shotCounter = 0;
  }
}

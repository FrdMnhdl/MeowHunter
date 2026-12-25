import * as THREE from 'three';
import { ENEMY_TYPES, RARITY } from '../data/gameData.js';
import { createEnemyModel } from '../models/EntityModels.js';
import { createContactShadowTexture } from '../utils/textures.js';

// Pooled Enemy System with dynamic steering (separation, obstacle avoidance, zigzag, flanking, ranged, boss)
// plus physical 3D Loot Drops with rarity pillars and magnet pickup.

export class EnemySystem {
  constructor(scene, obstacles, spatialGrid, vfx, audio) {
    this.scene = scene;
    this.obstacles = obstacles;
    this.spatialGrid = spatialGrid;
    this.vfx = vfx;
    this.audio = audio;

    this.active = [];
    this.dying = [];
    this.pools = new Map(); // key: `${type}_${elite?1:0}` -> array of inactive enemy records
    this._neighbors = [];
    this._dummy = new THREE.Object3D();

    // Instanced contact shadows beneath every active enemy (cheap grounded look per threejs-lighting)
    this.maxShadows = 260;
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, this.maxShadows);
    this.shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    scene.add(this.shadowMesh);

    // 3D Loot drops on the battlefield
    this.loots = [];
    this._initLootAssets();

    this.activeBoss = null;
  }

  _initLootAssets() {
    // High-craft multi-part shared geometries & materials for 3D monster drops (zero per-drop geometry allocs)
    this.lootGeo = {
      coinDisc: new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18),
      coinRim: new THREE.TorusGeometry(0.42, 0.055, 8, 18),
      coinSat: new THREE.CylinderGeometry(0.2, 0.2, 0.07, 12),
      crystalMain: new THREE.OctahedronGeometry(0.42, 0),
      crystalSide: new THREE.OctahedronGeometry(0.24, 0),
      filigreeHalo: new THREE.TorusGeometry(0.62, 0.045, 6, 20),
      chestBase: new THREE.BoxGeometry(0.95, 0.48, 0.68),
      chestLid: new THREE.CylinderGeometry(0.34, 0.34, 0.95, 10, 1, false, 0, Math.PI),
      chestBand: new THREE.BoxGeometry(0.12, 0.52, 0.72),
      chestClasp: new THREE.BoxGeometry(0.2, 0.22, 0.14),
      chestGem: new THREE.OctahedronGeometry(0.22, 0),
      groundRing: new THREE.RingGeometry(0.48, 0.76, 20).rotateX(-Math.PI / 2),
      beam: new THREE.CylinderGeometry(0.08, 0.42, 4.4, 12, 1, true),
    };
    this.lootGeo.coinDisc.rotateX(Math.PI / 2);
    this.lootGeo.coinSat.rotateX(Math.PI / 2);
    this.lootGeo.crystalMain.scale(0.82, 1.55, 0.82);
    this.lootGeo.crystalSide.scale(0.75, 1.35, 0.75);
    this.lootGeo.chestLid.rotateZ(Math.PI / 2);
    this.lootGeo.beam.translate(0, 2.2, 0);

    this.lootMat = {
      gold: new THREE.MeshStandardMaterial({
        color: 0xffd147,
        emissive: new THREE.Color(0xc47b0e),
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.9,
      }),
      goldBright: new THREE.MeshStandardMaterial({
        color: 0xffe88c,
        emissive: new THREE.Color(0xffb833),
        emissiveIntensity: 1.35,
        roughness: 0.16,
        metalness: 0.85,
      }),
      chestOak: new THREE.MeshStandardMaterial({
        color: 0x6b3b1e,
        roughness: 0.72,
        metalness: 0.08,
      }),
      byRarity: {},
    };
    // Cache rarity loot materials once to prevent per-drop GPU shader/material allocations on mobile
    for (const [rid, rar] of Object.entries(RARITY)) {
      this.lootMat.byRarity[rid] = {
        gem: new THREE.MeshStandardMaterial({
          color: rar.hex,
          emissive: new THREE.Color(rar.hex),
          emissiveIntensity: 1.9,
          roughness: 0.12,
        }),
        crystal: new THREE.MeshStandardMaterial({
          color: rar.hex,
          emissive: new THREE.Color(rar.hex),
          emissiveIntensity: 1.65,
          roughness: 0.14,
          metalness: 0.25,
        }),
        ring: new THREE.MeshBasicMaterial({
          color: rar.hex,
          transparent: true,
          opacity: rid === 'legendary' ? 0.72 : 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
        beam: new THREE.MeshBasicMaterial({
          color: rar.hex,
          transparent: true,
          opacity: rid === 'legendary' ? 0.45 : 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      };
    }
  }

  _acquire(type, isElite) {
    const key = `${type}_${isElite ? 1 : 0}`;
    let bucket = this.pools.get(key);
    if (bucket && bucket.length > 0) {
      return bucket.pop();
    }
    const { root, animRefs } = createEnemyModel(type, isElite);
    this.scene.add(root);
    return {
      poolKey: key,
      type,
      isElite,
      root,
      animRefs,
      active: false,
    };
  }

  spawn(spec, hpScale, speedScale) {
    const def = ENEMY_TYPES[spec.type] || ENEMY_TYPES.slime;
    const isElite = !!spec.isElite;
    const isBoss = !!spec.isBoss || def.isBoss;
    const e = this._acquire(spec.type, isElite);

    // Open battlefield entry: top edge + wide upper left/right flanks (no fixed 3 lanes!)
    let sx, sz;
    if (isBoss) {
      sx = (Math.random() - 0.5) * 6;
      sz = -22.5;
    } else if (def.behavior === 'flank' || Math.random() < 0.34) {
      const side = Math.random() < 0.5 ? -1 : 1;
      sx = side * (17.5 + Math.random() * 4.5);
      sz = -18 + Math.random() * 14;
    } else {
      sx = (Math.random() - 0.5) * 34;
      sz = -21.5 - Math.random() * 3.5;
    }

    const eliteHpMult = isElite ? 1.85 : 1.0;
    const eliteSpdMult = isElite ? 1.1 : 1.0;
    const visualScale = isBoss ? 1.15 : isElite ? 1.3 : 0.94 + Math.random() * 0.16;
    const effHpScale = isBoss && spec.hpScaleOverride ? spec.hpScaleOverride : hpScale;

    e.active = true;
    e.def = def;
    e.isBoss = isBoss;
    e.bossTitle = spec.bossTitle || def.name;
    e.x = sx;
    e.z = sz;
    e.y = def.flying ? def.flyHeight : 0;
    e.vx = 0;
    e.vz = 0;
    e.maxHp = Math.round(def.hp * effHpScale * eliteHpMult);
    e.hp = e.maxHp;
    e.speed = def.speed * speedScale * eliteSpdMult;
    e.damage = Math.round(def.damage * (1 + (effHpScale - 1) * 0.22) * (isElite ? 1.28 : 1));
    e.armor = Math.min(0.42, def.armor + (isElite ? 0.05 : 0));
    e.gold = Math.max(2, Math.round(def.gold * 0.48 * (isElite ? 1.55 : 1)));
    e.xp = Math.max(5, Math.round(def.xp * 1.4 * (isElite ? 1.7 : 1)));
    e.radius = def.radius * visualScale;
    e.flying = !!def.flying;
    e.scale = visualScale;

    // Bridge corridor lane assignment for ground enemies vs free aerial target for flyers
    e.bridgeLaneX = (Math.random() - 0.5) * (isBoss ? 0.6 : 2.3);
    e.targetX = def.flying ? (Math.random() - 0.5) * 16 : e.bridgeLaneX;
    e.targetZ = def.flying ? 11.0 : 10.15;
    e.navStage = 0; // 0: approach bridge entry, 1: cross bridge, 2: attack gate
    e.phase = Math.random() * Math.PI * 2;
    e.flankSign = sx < 0 ? -1 : 1;

    // Dedicated Ranged Enemy 6-state machine ('SPAWN'|'APPROACH'|'FIND_POSITION'|'AIM'|'ATTACK'|'REPOSITION')
    e.rangedState = def.behavior === 'ranged' ? 'SPAWN' : null;
    e.rangedTimer = 0.35;
    e.rangedShotsLeft = 2 + Math.floor(Math.random() * 2);
    e.attackSpotX = 0;
    e.attackSpotZ = 0;

    // Status effects & Boss phase tracking
    e.burnTimer = 0;
    e.burnDps = 0;
    e.poisonTimer = 0;
    e.poisonDps = 0;
    e.frostbiteTimer = 0;
    e.frostbiteDps = 0;
    e.slowTimer = 0;
    e.slowMult = 1;
    e.stunTimer = 0;
    e.stunImmuneTimer = 0;
    e.armorShredTimer = 0;
    e.armorShredAmt = 0;
    e.manaPrimedTimer = 0;
    e.hitFlash = 0;
    e.attackTimer = 0.6 + Math.random() * 0.6;
    e.summonTimer = isBoss ? 7.0 : 0;
    e.bossPhase = 1;
    e.shieldTimer = 0;
    e.entranceTimer = isBoss ? (def.bossCategory === 'major' ? 0.95 : 0.72) : 0;
    e.entranceDur = e.entranceTimer;
    e._attackAnimTimer = 0;
    e._wasHitFlash = false;

    if (e.animRefs.chargeRing) e.animRefs.chargeRing.visible = false;
    if (e.animRefs.rigged) e.animRefs.rigged.resetPose();

    e.root.visible = true;
    e.root.scale.setScalar(isBoss && def.bossCategory !== 'major' ? visualScale * 0.25 : visualScale);
    e.root.rotation.set(0, 0, 0);
    const spawnY = isBoss ? (def.bossCategory === 'major' ? 12.5 : -1.8) : e.y;
    e.root.position.set(e.x, spawnY, e.z);
    if (e.animRefs.bodyGroup) {
      e.animRefs.bodyGroup.scale.set(1, 1, 1);
      e.animRefs.bodyGroup.rotation.set(0, 0, 0);
    }
    this._resetEmissive(e);

    this.active.push(e);
    if (isBoss) {
      this.activeBoss = e;
      this.vfx.spawnRing(e.x, 0.18, e.z, def.accent || 0xff6b24, def.bossCategory === 'major' ? 8.8 : 6.2, e.entranceDur, 1.9);
      this.audio.playAt('boss_roar', e.x, e.y + 2.0, e.z);
    }
    return e;
  }

  // Line-of-sight check against battlefield boulders so Ranged enemies pick clear firing positions
  _hasClearShot(x, z, tx, tz) {
    const dx = tx - x;
    const dz = tz - z;
    const lenSq = dx * dx + dz * dz || 1;
    for (let o = 0; o < this.obstacles.length; o++) {
      const obs = this.obstacles[o];
      const t = Math.max(0, Math.min(1, ((obs.x - x) * dx + (obs.z - z) * dz) / lenSq));
      const px = x + dx * t;
      const pz = z + dz * t;
      const d = Math.hypot(px - obs.x, pz - obs.z);
      if (d < obs.radius + 0.45) return false;
    }
    return true;
  }

  // Pick a clear, ideal firing spot for a Ranged Enemy without hugging the castle or standing behind boulders
  _chooseRangedSpot(e) {
    const range = e.def.attackRange || 11.5;
    const gateX = 0;
    const gateZ = 10.6;
    const desiredDist = range * (0.76 + Math.random() * 0.16);
    const maxZ = e.flying ? 6.2 : 5.2;
    const minZ = Math.max(-9.0, gateZ - range + 1.2);

    for (let tries = 0; tries < 8; tries++) {
      const spreadX = e.flying ? 13.0 : 8.5;
      const cx = Math.max(-spreadX, Math.min(spreadX, (tries === 0 ? e.x * 0.55 : (Math.random() - 0.5) * spreadX * 2)));
      const dzNeed = Math.sqrt(Math.max(16, desiredDist * desiredDist - cx * cx));
      const cz = Math.max(minZ, Math.min(maxZ, gateZ - dzNeed + (Math.random() - 0.5) * 1.6));
      if (e.flying || this._hasClearShot(cx, cz, gateX, gateZ)) {
        e.attackSpotX = cx;
        e.attackSpotZ = cz;
        return;
      }
    }
    e.attackSpotX = Math.max(-4.5, Math.min(4.5, e.bridgeLaneX * 2.2));
    e.attackSpotZ = Math.min(maxZ, gateZ - range * 0.78);
  }

  _resetEmissive(e) {
    const meshes = e.animRefs.flashMeshes;
    for (let i = 0; i < meshes.length; i++) {
      if (meshes[i].material && meshes[i].material.emissive) {
        meshes[i].material.emissive.setHex(0x000000);
      }
    }
  }

  // Play juicy pooled death animation (real skeletal Death clip on rigged GLBs, or knockback tumble on procedural models!)
  killWithAnimation(enemy) {
    enemy.active = false;
    if (this.activeBoss === enemy) this.activeBoss = null;
    if (enemy.animRefs.chargeRing) enemy.animRefs.chargeRing.visible = false;
    if (enemy.animRefs.rigged) {
      enemy.animRefs.rigged.playState('death', 0.06, 1.35);
      enemy.deathTimer = enemy.isBoss ? 0.92 : 0.62;
      enemy.deathDur = enemy.deathTimer;
      enemy.deathVx = (Math.random() - 0.5) * 1.1;
      enemy.deathVy = 0;
      enemy.deathVz = -0.9;
      enemy.deathSpinX = 0;
      enemy.deathSpinZ = 0;
    } else {
      enemy.deathTimer = enemy.isBoss ? 0.55 : 0.34;
      enemy.deathDur = enemy.deathTimer;
      enemy.deathVx = (Math.random() - 0.5) * 2.8;
      enemy.deathVy = enemy.flying ? 1.2 : 4.2;
      enemy.deathVz = -(2.2 + Math.random() * 1.8);
      enemy.deathSpinX = (Math.random() < 0.5 ? -1 : 1) * 5.2;
      enemy.deathSpinZ = (Math.random() - 0.5) * 6.5;
    }
    this.dying.push(enemy);
  }

  release(enemy) {
    enemy.active = false;
    enemy.root.visible = false;
    enemy.root.rotation.set(0, 0, 0);
    if (this.activeBoss === enemy) this.activeBoss = null;
    let bucket = this.pools.get(enemy.poolKey);
    if (!bucket) {
      bucket = [];
      this.pools.set(enemy.poolKey, bucket);
    }
    bucket.push(enemy);
  }

  // Spawn high-craft animated 3D monster drops with parabolic pop-out bounce & rarity effects
  spawnLoot(x, z, kind, rarityId, value) {
    const rar = RARITY[rarityId] || RARITY.common;
    const g = this.lootGeo;
    const lm = this.lootMat;

    const group = new THREE.Group();
    const spinGroup = new THREE.Group();
    group.add(spinGroup);

    let haloMesh = null;
    const disposableMats = [];
    const rarMats = lm.byRarity[rarityId] || lm.byRarity.common;

    if (kind === 'relic' || kind === 'chest') {
      // Ornate Royal Treasure Chest with cracked lid revealing glowing treasure inside
      const base = new THREE.Mesh(g.chestBase, lm.chestOak);
      base.position.y = 0.24;
      base.castShadow = true;
      const lid = new THREE.Mesh(g.chestLid, lm.chestOak);
      lid.position.set(0, 0.52, -0.14);
      lid.rotation.x = -0.35; // Slightly cracked open!
      const bandL = new THREE.Mesh(g.chestBand, lm.gold);
      bandL.position.set(-0.34, 0.26, 0);
      const bandR = new THREE.Mesh(g.chestBand, lm.gold);
      bandR.position.set(0.34, 0.26, 0);
      const clasp = new THREE.Mesh(g.chestClasp, lm.goldBright);
      clasp.position.set(0, 0.34, 0.36);

      const innerGem = new THREE.Mesh(g.chestGem, rarMats.gem);
      innerGem.position.set(0, 0.52, 0.04);
      spinGroup.add(base, lid, bandL, bandR, clasp, innerGem);
    } else if (kind === 'crystal') {
      // Multi-faceted Arcane Crystal Cluster inside a rotating golden filigree halo
      const mainC = new THREE.Mesh(g.crystalMain, rarMats.crystal);
      mainC.position.y = 0.45;
      const sideL = new THREE.Mesh(g.crystalSide, rarMats.crystal);
      sideL.position.set(-0.28, 0.32, 0.08);
      sideL.rotation.z = 0.42;
      const sideR = new THREE.Mesh(g.crystalSide, rarMats.crystal);
      sideR.position.set(0.28, 0.3, -0.06);
      sideR.rotation.z = -0.38;
      haloMesh = new THREE.Mesh(g.filigreeHalo, lm.goldBright);
      haloMesh.position.y = 0.45;
      spinGroup.add(mainC, sideL, sideR, haloMesh);
    } else {
      // Sculpted Embossed 3D Royal Gold Coin + 2 orbiting mini coins
      const disc = new THREE.Mesh(g.coinDisc, lm.gold);
      disc.position.y = 0.42;
      disc.castShadow = true;
      const rim = new THREE.Mesh(g.coinRim, lm.goldBright);
      rim.position.y = 0.42;
      const sat1 = new THREE.Mesh(g.coinSat, lm.goldBright);
      sat1.position.set(0.55, 0.26, 0.12);
      const sat2 = new THREE.Mesh(g.coinSat, lm.gold);
      sat2.position.set(-0.48, 0.58, -0.15);
      spinGroup.add(disc, rim, sat1, sat2);
    }

    // Ground glow aura ring beneath every loot drop
    const groundRing = new THREE.Mesh(g.groundRing, rarMats.ring);
    groundRing.position.y = 0.06;
    group.add(groundRing);

    // Tall vertical rarity light pillar for rare/epic/legendary drops & chests
    if (rarityId !== 'common' || kind === 'relic' || kind === 'chest' || kind === 'crystal') {
      const beam = new THREE.Mesh(g.beam, rarMats.beam);
      group.add(beam);
    }

    // Parabolic pop-out impulse from defeated monster
    const popAng = Math.random() * Math.PI * 2;
    const popSpd = 1.6 + Math.random() * 1.8;
    group.position.set(x, 0.45, z);
    this.scene.add(group);

    this.loots.push({
      group,
      spinGroup,
      groundRing,
      haloMesh,
      disposableMats,
      x,
      y: 0.45,
      z,
      vx: Math.cos(popAng) * popSpd,
      vy: 5.4 + Math.random() * 1.8,
      vz: Math.sin(popAng) * popSpd,
      grounded: false,
      kind,
      rarityId,
      value,
      age: 0,
      magnetized: false,
    });
  }

  collectLootNear(worldX, worldZ, radius, onCollect) {
    const rSq = radius * radius;
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i];
      const dx = l.x - worldX;
      const dz = l.z - worldZ;
      if (dx * dx + dz * dz <= rSq) {
        l.magnetized = true;
      }
    }
    this._finishCollected(onCollect);
  }

  magnetAllLoot() {
    for (let i = 0; i < this.loots.length; i++) {
      this.loots[i].magnetized = true;
    }
  }

  _finishCollected(onCollect) {
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i];
      if (l.collected) {
        this.scene.remove(l.group);
        if (l.disposableMats) {
          for (let m = 0; m < l.disposableMats.length; m++) l.disposableMats[m].dispose();
        }
        this.loots.splice(i, 1);
        onCollect(l);
      }
    }
  }

  update(dt, elapsed, callbacks) {
    const { onCastleHit, onRangedShoot, onEnemyKilled, onBossSummon, onLootCollect, onBossLand } = callbacks;

    // 1. Rebuild spatial hash grid for O(1) neighbor, combat & trap queries
    this.spatialGrid.clear();
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      if (!e.active) {
        this.active.splice(i, 1);
        continue;
      }
      this.spatialGrid.insert(e);
    }

    // 2. Update every active enemy with dynamic steering, status effects, and animations
    let shadowCount = 0;
    const dummy = this._dummy;

    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      if (!e.active) continue;

      // Dramatic Boss 3D Entrance Choreography (Major sky-drop slam / Middle ground-vortex surge!)
      if (e.entranceTimer > 0) {
        if (e.animRefs.rigged) e.animRefs.rigged.mixer.update(dt);
        e.entranceTimer = Math.max(0, e.entranceTimer - dt);
        const p = 1 - e.entranceTimer / Math.max(0.01, e.entranceDur);
        const isMajor = e.def.bossCategory === 'major';
        if (isMajor) {
          const dropY = (1 - p * p * p) * 12.5;
          e.root.position.set(e.x, e.y + dropY, e.z);
          e.root.scale.setScalar(e.scale);
        } else {
          const rise = 1 - Math.pow(1 - p, 3);
          e.root.position.set(e.x, e.y - (1 - rise) * 1.8, e.z);
          e.root.scale.setScalar(e.scale * (0.25 + rise * 0.75));
        }
        e.root.rotation.y = Math.atan2(-e.x, 10 - e.z);
        if (e.entranceTimer <= 0) {
          e.root.position.set(e.x, e.y, e.z);
          e.root.scale.setScalar(e.scale);
          this.vfx.spawnRing(e.x, 0.22, e.z, e.def.accent || 0xff7b29, isMajor ? 11.5 : 7.5, 0.62, 2.0);
          this.vfx.burst(e.x, e.y + 1.0, e.z, e.def.accent || 0xffbe3d, isMajor ? 34 : 20, isMajor ? 10.5 : 7.5, 1.45, 1.8);
          this.audio.playAt('boss_impact', e.x, e.y + 0.6, e.z);
          if (onBossLand) onBossLand(e, isMajor);
        }
        continue;
      }

      // Burn, Poison & Frostbite DoTs (distinct spark colors & clean death handling)
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (Math.random() < dt * 4.5) {
          this.vfx.burst(e.x, e.y + 0.7, e.z, 0xff6e2b, 1, 2.2, 0.65, 1.5, -2);
        }
        if (e.hp <= 0) {
          onEnemyKilled(e, true);
          this.active.splice(i, 1);
          continue;
        }
      }
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.hp -= e.poisonDps * dt;
        if (Math.random() < dt * 3.4) {
          this.vfx.burst(e.x, e.y + 0.65, e.z, 0x6ef246, 1, 1.8, 0.55, 1.4, -1.6);
        }
        if (e.hp <= 0) {
          onEnemyKilled(e, false);
          this.active.splice(i, 1);
          continue;
        }
      }
      if (e.frostbiteTimer > 0) {
        e.frostbiteTimer -= dt;
        e.hp -= e.frostbiteDps * dt;
        if (Math.random() < dt * 3.2) {
          this.vfx.burst(e.x, e.y + 0.75, e.z, 0x8ef6ff, 1, 1.6, 0.55, 1.45, -1.2);
        }
        if (e.hp <= 0) {
          onEnemyKilled(e, false);
          this.active.splice(i, 1);
          continue;
        }
      }

      // Frost Slow, Stun (+ post-stun immunity), Armor Shred & Mana Prime decay
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowMult = 1;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        if (e.stunTimer <= 0) {
          e.stunImmuneTimer = Math.max(e.stunImmuneTimer, 2.4);
        }
      } else if (e.stunImmuneTimer > 0) {
        e.stunImmuneTimer = Math.max(0, e.stunImmuneTimer - dt);
      }
      if (e.armorShredTimer > 0) {
        e.armorShredTimer = Math.max(0, e.armorShredTimer - dt);
        if (e.armorShredTimer <= 0) e.armorShredAmt = 0;
      }
      if (e.manaPrimedTimer > 0) {
        e.manaPrimedTimer = Math.max(0, e.manaPrimedTimer - dt);
      }

      // Hit flash decay + tactile squash-stretch hit reaction
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        const meshes = e.animRefs.flashMeshes;
        for (let m = 0; m < meshes.length; m++) {
          const mat = meshes[m].material;
          if (!mat || !mat.emissive) continue;
          if (e.hitFlash > 0) {
            mat.emissive.setRGB(0.85, 0.78, 0.72);
          } else if (e.slowTimer > 0) {
            mat.emissive.setRGB(0.12, 0.42, 0.65);
          } else if (e.burnTimer > 0) {
            mat.emissive.setRGB(0.55, 0.18, 0.04);
          } else {
            mat.emissive.setHex(0x000000);
          }
        }
      }

      // Boss multi-phase state transitions for all 5 Middle Bosses & 5 Major Bosses
      // Each boss triggers unique phase VFX, shields, speed surges, barrages, and seasonal summons!
      if (e.isBoss) {
        if (e.shieldTimer > 0) e.shieldTimer = Math.max(0, e.shieldTimer - dt);
        const hpRatio = e.hp / Math.max(1, e.maxHp);
        const isMajor = e.def.bossCategory === 'major';
        const kind = e.def.bossKind || 'treant';
        const accent = e.def.accent || 0xffb833;

        if (isMajor) {
          if (e.bossPhase === 1 && hpRatio <= 0.65) {
            e.bossPhase = 2;
            e.shieldTimer = kind === 'ice_queen' || kind === 'eclipse_empress' ? 5.0 : 6.5;
            this.vfx.spawnRing(e.x, 0.2, e.z, accent, 7.2, 0.58, 2.0);
            this.vfx.burst(e.x, 2.2, e.z, accent, 24, 9.5, 1.4, 1.8);
            this.audio.setBossPhase(2);
            this.audio.playAt('boss_phase', e.x, e.y + 2.0, e.z);
            onRangedShoot(e, kind === 'shadow_sovereign' ? 5 : 4);
          } else if (e.bossPhase === 2 && hpRatio <= 0.32) {
            e.bossPhase = 3;
            e.speed = e.def.speed * (kind === 'shadow_sovereign' ? 1.48 : 1.38);
            this.vfx.spawnRing(e.x, 0.2, e.z, 0xff3b5c, 8.2, 0.65, 2.0);
            this.vfx.burst(e.x, 2.4, e.z, accent, 28, 10.5, 1.5, 1.9);
            this.audio.setBossPhase(3);
            this.audio.playAt('boss_phase', e.x, e.y + 2.0, e.z);
            onRangedShoot(e, 5);
            onBossSummon(e);
          }
        } else if (e.bossPhase === 1 && hpRatio <= 0.52) {
          // Middle Boss Phase 2: signature mechanic (root/frost/magma/lunar/shadow burst + summon)
          e.bossPhase = 2;
          e.speed *= kind === 'lunar_stag' || kind === 'shadow_reaper' ? 1.36 : 1.26;
          if (kind === 'frost_colossus' || kind === 'treant') e.shieldTimer = 4.5;
          this.vfx.spawnRing(e.x, 0.2, e.z, accent, 6.4, 0.55, 1.9);
          this.vfx.burst(e.x, 1.8, e.z, accent, 18, 8.2, 1.2, 1.6);
          this.audio.setBossPhase(2);
          this.audio.playAt('boss_phase', e.x, e.y + 1.8, e.z);
          if (kind === 'magma_behemoth' || kind === 'lunar_stag' || kind === 'shadow_reaper') {
            onRangedShoot(e, 3);
          }
          onBossSummon(e);
        }
      }

      const effSpeed = e.stunTimer > 0 ? 0 : e.speed * e.slowMult;
      const isRangedUnit = e.def.behavior === 'ranged';
      const isBossRanged = e.def.behavior === 'boss_ranged';
      let faceX = e.targetX;
      let faceZ = e.targetZ;

      // Final Boss fires ranged barrages while marching across the battlefield & bridge
      if (e.def.behavior === 'boss_final' && e.z > -16 && e.z < 9.4) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.bossPhase >= 3 ? 1.85 : 2.65;
          onRangedShoot(e, e.bossPhase >= 2 ? 5 : 3);
        }
      }

      if (isRangedUnit) {
        // =====================================================================
        // DEDICATED 6-STATE RANGED ENEMY AI:
        // SPAWN -> APPROACH -> FIND_POSITION -> AIM -> ATTACK -> REPOSITION
        // =====================================================================
        const chargeRing = e.animRefs.chargeRing;
        if (chargeRing) chargeRing.visible = false;

        const gateX = 0;
        const gateZ = 10.6;
        const distToGate = Math.hypot(gateX - e.x, gateZ - e.z);
        const attackRange = e.def.attackRange || 11.5;

        if (e.rangedState === 'SPAWN') {
          e.rangedTimer -= dt;
          e.z += effSpeed * 0.55 * dt;
          if (e.rangedTimer <= 0) e.rangedState = 'APPROACH';
        } else if (e.rangedState === 'APPROACH') {
          // Ground ranged enemies move toward bridge corridor entrance until entering attack radius
          const wpX = e.flying ? e.targetX : e.bridgeLaneX * 1.4;
          const wpZ = e.flying ? 5.0 : 5.2;
          const dx = wpX - e.x;
          const dz = wpZ - e.z;
          const d = Math.hypot(dx, dz) || 0.001;
          let dirX = dx / d;
          let dirZ = dz / d;
          if (!e.flying) {
            for (let o = 0; o < this.obstacles.length; o++) {
              const obs = this.obstacles[o];
              const ox = e.x - obs.x;
              const oz = e.z - obs.z;
              const od = Math.hypot(ox, oz) || 0.01;
              const avoidR = obs.radius + e.radius + 0.7;
              if (od < avoidR) {
                const str = ((avoidR - od) / avoidR) * 2.4;
                dirX += (ox / od) * str;
                dirZ += (oz / od) * str;
              }
            }
          }
          const l = Math.hypot(dirX, dirZ) || 1;
          e.vx = (dirX / l) * effSpeed;
          e.vz = (dirZ / l) * effSpeed;
          e.x = Math.max(-19.5, Math.min(19.5, e.x + e.vx * dt));
          e.z = Math.min(e.flying ? 6.2 : 5.6, e.z + e.vz * dt);
          faceX = e.x + e.vx;
          faceZ = e.z + e.vz;

          if (distToGate <= attackRange + 1.2 || e.z >= 3.2) {
            this._chooseRangedSpot(e);
            e.rangedState = 'FIND_POSITION';
            e.rangedTimer = 3.5; // Safety timeout so unit never stalls
          }
        } else if (e.rangedState === 'FIND_POSITION' || e.rangedState === 'REPOSITION') {
          e.rangedTimer -= dt;
          const dx = e.attackSpotX - e.x;
          const dz = e.attackSpotZ - e.z;
          const d = Math.hypot(dx, dz) || 0.001;
          if (d <= 0.75 || e.rangedTimer <= 0) {
            e.vx = 0;
            e.vz = 0;
            e.rangedState = 'AIM';
            e.rangedTimer = e.def.aimDuration || 0.65;
          } else {
            let dirX = dx / d;
            let dirZ = dz / d;
            if (!e.flying) {
              for (let o = 0; o < this.obstacles.length; o++) {
                const obs = this.obstacles[o];
                const ox = e.x - obs.x;
                const oz = e.z - obs.z;
                const od = Math.hypot(ox, oz) || 0.01;
                const avoidR = obs.radius + e.radius + 0.65;
                if (od < avoidR) {
                  dirX += (ox / od) * 2.1;
                  dirZ += (oz / od) * 2.1;
                }
              }
            }
            const l = Math.hypot(dirX, dirZ) || 1;
            const spd = e.rangedState === 'REPOSITION' ? effSpeed * 0.9 : effSpeed;
            e.vx = (dirX / l) * spd;
            e.vz = (dirZ / l) * spd;
            e.x = Math.max(-19.5, Math.min(19.5, e.x + e.vx * dt));
            e.z = Math.max(-12, Math.min(e.flying ? 6.4 : 5.6, e.z + e.vz * dt));
            faceX = e.attackSpotX;
            faceZ = e.attackSpotZ;
          }
        } else if (e.rangedState === 'AIM') {
          // Stop cleanly, face castle gate, and display pulsing charge telegraph!
          e.vx *= 0.5;
          e.vz *= 0.5;
          faceX = gateX;
          faceZ = gateZ;
          e.rangedTimer -= dt;
          const totalAim = e.def.aimDuration || 0.65;
          const chargeFrac = 1 - Math.max(0, e.rangedTimer / totalAim);
          if (chargeRing) {
            chargeRing.visible = true;
            chargeRing.scale.setScalar(0.55 + chargeFrac * 0.75);
            chargeRing.rotation.z = elapsed * 4.5;
          }
          if (e.rangedTimer <= 0) {
            e.rangedState = 'ATTACK';
          }
        } else if (e.rangedState === 'ATTACK') {
          faceX = gateX;
          faceZ = gateZ;
          const spread = e.isElite ? 2 : 1;
          onRangedShoot(e, spread);
          e.rangedShotsLeft -= 1;
          if (e.rangedShotsLeft <= 0) {
            e.rangedShotsLeft = 2 + Math.floor(Math.random() * 2);
            this._chooseRangedSpot(e);
            e.rangedState = 'REPOSITION';
            e.rangedTimer = 2.4;
          } else {
            e.rangedState = 'AIM';
            // Respect full balanced attack cooldown before next shot!
            e.rangedTimer = Math.max(1.1, (e.def.attackCooldown || 2.2) / (e.isElite ? 1.15 : 1));
          }
        }
      } else if (e.flying) {
        // =====================================================================
        // FLYING ENEMIES (Bats, Bat Queen, Shadow Wraith):
        // Free flight over forest, rocks, and moat straight toward castle ramparts!
        // =====================================================================
        const dxT = e.targetX - e.x;
        const dzT = e.targetZ - e.z;
        const distT = Math.hypot(dxT, dzT) || 0.001;
        const stopRange = isBossRanged ? e.def.attackRange : 1.5;

        if (distT > stopRange) {
          let dirX = dxT / distT;
          let dirZ = dzT / distT;
          if (e.def.behavior === 'flank' || e.def.bossKind === 'batqueen') {
            const curve = Math.max(0, (8 - e.z) / 26) * e.flankSign * 0.58;
            dirX += curve;
          }
          // Soft separation among flying units
          this.spatialGrid.queryRadius(e.x, e.z, e.radius * 2.4, this._neighbors);
          for (let n = 0; n < this._neighbors.length; n++) {
            const other = this._neighbors[n];
            if (other === e || !other.flying) continue;
            const ox = e.x - other.x;
            const oz = e.z - other.z;
            const d = Math.hypot(ox, oz) || 0.01;
            const minSep = e.radius + other.radius + 0.35;
            if (d < minSep) {
              const push = (minSep - d) / minSep;
              dirX += (ox / d) * push * 1.25;
              dirZ += (oz / d) * push * 1.25;
            }
          }
          const len = Math.hypot(dirX, dirZ) || 1;
          e.vx = (dirX / len) * effSpeed;
          e.vz = (dirZ / len) * effSpeed;
          e.x = Math.max(-21, Math.min(21, e.x + e.vx * dt));
          e.z += e.vz * dt;
        } else {
          e.vx *= 0.6;
          e.vz *= 0.6;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            if (isBossRanged) {
              e.attackTimer = e.bossPhase >= 2 ? 1.6 : e.def.attackCooldown;
              onRangedShoot(e, e.bossPhase >= 2 ? 5 : 3);
            } else {
              e.attackTimer = 1.25;
              onCastleHit(e);
            }
            if (e.animRefs.rigged) {
              e._attackAnimTimer = 0.52;
              e.animRefs.rigged.playState('attack', 0.08, 1.2);
            }
          }
        }
      } else {
        // =====================================================================
        // MANDATORY BRIDGE CORRIDOR NAVIGATION FOR ALL GROUND MELEE ENEMIES & BOSSES:
        // Stage 0: Approach bridge mouth (z ~ 6.1) with natural flank/zigzag variation
        // Stage 1: Cross the wooden drawbridge corridor (x clamped strictly inside rails!)
        // Stage 2: Attack Castle Gate (z >= 9.65)
        // =====================================================================
        const bridgeHalfW = Math.max(0.45, 1.66 - e.radius * 0.32);
        const gateStopZ = e.isBoss ? 9.1 : 9.7;

        if (e.z >= gateStopZ && Math.abs(e.x) <= 2.15) {
          e.navStage = 2;
        } else if (e.z >= 5.75 && Math.abs(e.x) <= 2.1) {
          e.navStage = 1;
        } else {
          e.navStage = 0;
        }

        if (e.navStage === 2) {
          // Attacking Castle Gatehouse
          e.vx *= 0.55;
          e.vz *= 0.55;
          faceX = 0;
          faceZ = 11.2;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.isBoss ? (e.bossPhase >= 2 ? 1.35 : 1.8) : 1.25;
            onCastleHit(e);
            if (e.animRefs.rigged) {
              e._attackAnimTimer = 0.52;
              e.animRefs.rigged.playState('attack', 0.08, 1.2);
            }
            if (e.isBoss) {
              this.vfx.spawnRing(e.x, 0.14, e.z + 1.2, e.def.accent || 0xff5a26, 4.8, 0.45, 1.8);
              this.audio.playAt('boss_impact', e.x, 1.0, e.z);
            }
          }
        } else {
          // Choose waypoint: Bridge Entrance (Stage 0) or Gate across Bridge (Stage 1)
          const wpX = e.navStage === 0
            ? Math.max(-bridgeHalfW, Math.min(bridgeHalfW, e.bridgeLaneX))
            : Math.max(-bridgeHalfW * 0.8, Math.min(bridgeHalfW * 0.8, e.bridgeLaneX * 0.7));
          const wpZ = e.navStage === 0 ? 6.25 : 10.25;

          const dxT = wpX - e.x;
          const dzT = wpZ - e.z;
          const distT = Math.hypot(dxT, dzT) || 0.001;
          let dirX = dxT / distT;
          let dirZ = dzT / distT;

          // Organic movement variety on open meadow (smoothly tapers to 0 near bridge mouth!)
          const openWeight = e.navStage === 0 ? Math.max(0, Math.min(1, (3.2 - e.z) / 5.5)) : 0;
          if (openWeight > 0.01) {
            if (e.def.behavior === 'zigzag') {
              const weave = Math.sin(elapsed * 4.2 + e.phase) * 0.72 * openWeight;
              dirX += -dirZ * weave;
            } else if (e.def.behavior === 'spread') {
              dirX += Math.sin(elapsed * 1.6 + e.phase) * 0.32 * openWeight;
            }
          }

          // Soft flocking separation (bounded so dense crowds & large bosses flow smoothly across the bridge without deadlock)
          this.spatialGrid.queryRadius(e.x, e.z, Math.min(2.6, e.radius * 2.0), this._neighbors);
          let sepX = 0;
          let sepZ = 0;
          for (let n = 0; n < this._neighbors.length; n++) {
            const other = this._neighbors[n];
            if (other === e || other.flying) continue;
            const ox = e.x - other.x;
            const oz = e.z - other.z;
            const d = Math.hypot(ox, oz) || 0.01;
            const minSep = Math.min(2.1, e.radius + other.radius + 0.14);
            if (d < minSep) {
              const push = (minSep - d) / minSep;
              sepX += (ox / d) * push * (e.navStage === 1 ? 0.55 : 1.15);
              sepZ += (oz / d) * push * (e.navStage === 1 ? 0.32 : 0.95);
            }
          }
          // On bridge approach/crossing, enforce forward momentum so crowds never jam or deadlock
          if (e.z > 4.2) sepZ = Math.max(-0.15, sepZ);
          dirX += sepX;
          dirZ += sepZ;

          // Boulder obstacle avoidance on open meadow (before bridge)
          if (e.navStage === 0) {
            for (let o = 0; o < this.obstacles.length; o++) {
              const obs = this.obstacles[o];
              const ox = e.x - obs.x;
              const oz = e.z - obs.z;
              const d = Math.hypot(ox, oz) || 0.01;
              const avoidR = obs.radius + e.radius + 0.65;
              if (d < avoidR) {
                const strength = ((avoidR - d) / avoidR) * 2.5;
                dirX += (ox / d) * strength;
                dirZ += (oz / d) * strength;
              }
            }
          }

          const len = Math.hypot(dirX, dirZ) || 1;
          e.vx = (dirX / len) * effSpeed;
          e.vz = (dirZ / len) * effSpeed;
          e.x += e.vx * dt;
          e.z += e.vz * dt;

          // HARD MOAT & BRIDGE CORRIDOR GUARDRAIL:
          // Ground enemies NEVER step into the moat water or bypass around the sides of the castle!
          if (e.z > 6.35) {
            if (Math.abs(e.x) > bridgeHalfW + 0.35 && e.navStage === 0) {
              // Blocked by moat bank: slide smoothly inward toward bridge entrance!
              e.z = 6.35;
              e.x -= Math.sign(e.x) * effSpeed * 0.55 * dt;
            } else {
              // On the drawbridge: clamp strictly within the stone railings!
              e.x = Math.max(-bridgeHalfW, Math.min(bridgeHalfW, e.x));
            }
          } else {
            e.x = Math.max(-20.5, Math.min(20.5, e.x));
          }

          faceX = wpX;
          faceZ = wpZ;
        }
      }

      // Boss minion summoning mechanic
      if (e.isBoss) {
        e.summonTimer -= dt;
        if (e.summonTimer <= 0 && e.z > -18) {
          e.summonTimer = e.bossPhase >= 2 ? 6.8 : 9.0;
          this.vfx.spawnRing(e.x, 0.15, e.z, e.def.accent || 0xff8c2b, 5.4, 0.5, 1.7);
          onBossSummon(e);
        }
      }

      // Skeletal AnimationMixer playback for Rigged CC0 GLB enemies OR procedural locomotion for bespoke archetypes!
      const body = e.animRefs.bodyGroup;
      const arch = e.def.archetype || e.type;
      if (e.animRefs.isRigged && e.animRefs.rigged) {
        const rigCtrl = e.animRefs.rigged;
        rigCtrl.mixer.update(dt);
        if (e.rangedState === 'ATTACK' && e._attackAnimTimer <= 0) {
          e._attackAnimTimer = 0.55;
          rigCtrl.playState('attack', 0.08, 1.2);
        }
        if (e._attackAnimTimer > 0) {
          e._attackAnimTimer = Math.max(0, e._attackAnimTimer - dt);
        } else if (e.rangedState === 'AIM' || (e.navStage === 2 && !e.flying)) {
          rigCtrl.playState('idle', 0.14, 1.0);
        } else {
          const speedRatio = Math.max(0.85, Math.min(1.65, Math.hypot(e.vx, e.vz) / 3.1));
          rigCtrl.playState('walk', 0.15, e.flying ? 1.1 : speedRatio);
        }
        if (e.flying) {
          body.position.y = Math.sin(elapsed * (e.isBoss ? 4.2 : 6.4) + e.phase) * 0.24;
        }
      } else if (arch === 'slime') {
        const hop = Math.abs(Math.sin(elapsed * 6.5 + e.phase));
        body.position.y = hop * 0.42;
        body.scale.set(1 + (1 - hop) * 0.14, 0.86 + hop * 0.24, 1 + (1 - hop) * 0.14);
      } else if (e.flying && e.animRefs.wings) {
        body.position.y = Math.sin(elapsed * (e.isBoss ? 4.8 : 7.8) + e.phase) * (e.isBoss ? 0.35 : 0.26);
        const flap = Math.sin(elapsed * (e.isBoss ? 10 : 16) + e.phase) * 0.62;
        e.animRefs.wings[0].rotation.z = flap;
        e.animRefs.wings[1].rotation.z = -flap;
      } else if (arch === 'shadow_wraith' || arch === 'boss_ice_queen' || arch === 'boss_eclipse_empress' || arch === 'boss_shadow_reaper') {
        body.position.y = Math.sin(elapsed * 3.8 + e.phase) * (e.isBoss ? 0.34 : 0.28);
        body.rotation.z = Math.sin(elapsed * 2.4 + e.phase) * 0.08;
      } else if (arch === 'frost_wolf' || arch === 'boar' || arch === 'boss_lunar_stag') {
        const gallop = Math.sin(elapsed * (e.isBoss ? 7.5 : 13) + e.phase);
        body.position.y = Math.abs(gallop) * (e.isBoss ? 0.26 : 0.2);
        body.rotation.x = gallop * 0.11;
      } else {
        const stride = Math.sin(elapsed * (e.isBoss ? 4.5 : 9.5) + e.phase);
        const movingAmt = Math.hypot(e.vx, e.vz) > 0.3 ? 1 : 0.15;
        body.position.y = Math.abs(stride) * (e.isBoss ? 0.18 : 0.12) * movingAmt;
        body.rotation.z = stride * 0.08 * movingAmt;
        if (e.animRefs.wings) {
          const flap = Math.sin(elapsed * 6.5 + e.phase) * 0.34;
          e.animRefs.wings[0].rotation.z = flap;
          e.animRefs.wings[1].rotation.z = -flap;
        }
      }

      // Spider articulated 8-leg scuttle animation
      if (e.animRefs.legs) {
        for (let l = 0; l < e.animRefs.legs.length; l++) {
          const leg = e.animRefs.legs[l];
          leg.rotation.y = Math.sin(elapsed * 15 + e.phase + l * 1.45) * 0.26;
        }
      }
      // Bipedal armored march stride & cape sway (Dark Knight)
      if (e.animRefs.strideLegs) {
        const moveAmt = Math.hypot(e.vx, e.vz) > 0.25 ? 1 : 0;
        const swing = Math.sin(elapsed * 7.8 + e.phase) * 0.52 * moveAmt;
        e.animRefs.strideLegs[0].rotation.x = swing;
        e.animRefs.strideLegs[1].rotation.x = -swing;
      }
      if (e.animRefs.cape) {
        const moveAmt = Math.hypot(e.vx, e.vz) > 0.25 ? 1 : 0.3;
        e.animRefs.cape.rotation.x = 0.14 + Math.sin(elapsed * 6.2 + e.phase) * 0.14 * moveAmt;
      }
      // Boss floating celestial / ice-lance / void halo rotation
      if (e.animRefs.halo) {
        e.animRefs.halo.rotation.z = elapsed * 1.45;
      }
      if (e.animRefs.weapon) {
        if (e.isBoss) {
          e.animRefs.weapon.rotation.x = Math.sin(elapsed * 3.8 + e.phase) * 0.22;
        } else if (e.navStage === 2) {
          // Rhythmic sword/club windup and downward cleave against castle gate
          const strikePhase = Math.max(0, Math.min(1, 1 - e.attackTimer / 1.25));
          const cleave = strikePhase > 0.72
            ? 0.42 + ((strikePhase - 0.72) / 0.28) * 1.18
            : 0.42 - Math.sin((strikePhase / 0.72) * Math.PI) * 0.65;
          e.animRefs.weapon.rotation.x = cleave;
        } else {
          const moveAmt = Math.hypot(e.vx, e.vz) > 0.25 ? 1 : 0.2;
          e.animRefs.weapon.rotation.x = 0.42 + Math.sin(elapsed * 7.8 + e.phase) * 0.24 * moveAmt;
        }
      }

      if (e.animRefs.core) {
        e.animRefs.core.rotation.y = elapsed * 2.8;
        e.animRefs.core.rotation.x = elapsed * 1.9;
      }
      if (e.animRefs.eliteCrown) {
        e.animRefs.eliteCrown.rotation.z = elapsed * 2.0;
      }

      // Tactile hit recoil squash-stretch & non-cumulative stagger tilt when struck
      const isGalloper = arch === 'frost_wolf' || arch === 'boar' || arch === 'boss_lunar_stag';
      if (e.hitFlash > 0) {
        const hitAmt = Math.min(1, e.hitFlash / 0.1);
        const squash = 1 + hitAmt * 0.16;
        const stretch = 1 - hitAmt * 0.14;
        if (arch !== 'slime') {
          body.scale.set(squash, stretch, squash);
        }
        body.rotation.x = (isGalloper ? body.rotation.x : 0) - hitAmt * 0.26;
      } else {
        if (arch !== 'slime') body.scale.set(1, 1, 1);
        if (!isGalloper) body.rotation.x = 0;
      }

      // Face movement / target direction
      const faceYaw = Math.atan2(faceX - e.x, faceZ - e.z);
      e.root.rotation.y = faceYaw;
      e.root.position.set(e.x, e.y, e.z);

      // Update instanced contact shadow
      if (shadowCount < this.maxShadows) {
        dummy.position.set(e.x, 0.03, e.z);
        dummy.rotation.set(0, 0, 0);
        const sSize = e.radius * (e.flying ? 0.85 : 1.25);
        dummy.scale.set(sSize, 1, sSize);
        dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shadowCount, dummy.matrix);
        shadowCount++;
      }
    }

    this.shadowMesh.count = shadowCount;
    if (shadowCount > 0) this.shadowMesh.instanceMatrix.needsUpdate = true;

    // 2B. Update pooled death knockback / topple / squash-shrink animations (zero GC!)
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.deathTimer -= dt;
      if (d.deathTimer <= 0) {
        this.dying.splice(i, 1);
        this.release(d);
        continue;
      }
      const p = 1 - d.deathTimer / d.deathDur; // 0 -> 1
      if (d.animRefs.isRigged && d.animRefs.rigged) {
        d.animRefs.rigged.mixer.update(dt);
        d.x += d.deathVx * dt * (1 - p);
        d.z += d.deathVz * dt * (1 - p);
        if (d.flying) d.y = Math.max(0, d.y - 6.5 * dt);
        d.root.position.set(d.x, d.y, d.z);
        const fadeStart = 0.68;
        const shrink = p > fadeStart ? Math.max(0.05, d.scale * (1 - ((p - fadeStart) / (1 - fadeStart)) ** 2)) : d.scale;
        d.root.scale.setScalar(shrink);
      } else {
        d.deathVy -= 16 * dt;
        d.x += d.deathVx * dt;
        d.z += d.deathVz * dt;
        d.y = Math.max(0, d.y + d.deathVy * dt);
        d.root.position.set(d.x, d.y, d.z);
        d.root.rotation.x += d.deathSpinX * dt;
        d.root.rotation.z += d.deathSpinZ * dt;
        const shrink = Math.max(0.05, d.scale * (1 - p * p));
        d.root.scale.set(shrink * (1 + p * 0.25), shrink * (1 - p * 0.45), shrink * (1 + p * 0.25));
      }
    }

    // 3. Animate parabolic pop-out bounce, spin, sparkles & magnetize 3D loot drops
    for (let i = 0; i < this.loots.length; i++) {
      const l = this.loots[i];
      l.age += dt;

      if (!l.grounded && !l.magnetized) {
        l.vy -= 16.5 * dt;
        l.x = Math.max(-19.5, Math.min(19.5, l.x + l.vx * dt));
        l.z = Math.max(-20, Math.min(8.2, l.z + l.vz * dt));
        l.y += l.vy * dt;
        if (l.y <= 0.08) {
          l.y = 0.08;
          if (Math.abs(l.vy) > 1.8) {
            l.vy *= -0.42;
            l.vx *= 0.55;
            l.vz *= 0.55;
          } else {
            l.grounded = true;
            l.vy = 0;
          }
        }
        l.group.position.set(l.x, l.y, l.z);
      } else if (!l.magnetized) {
        l.group.position.set(l.x, 0.08, l.z);
      }

      l.spinGroup.rotation.y = elapsed * (l.kind === 'gold' ? 3.2 : 2.1) + i;
      l.spinGroup.position.y = Math.sin(elapsed * 3.6 + i) * 0.12;
      if (l.haloMesh) {
        l.haloMesh.rotation.x = elapsed * 2.5;
        l.haloMesh.rotation.z = elapsed * 1.9;
      }
      if (l.groundRing) {
        const pulse = 0.92 + Math.sin(elapsed * 4.5 + i) * 0.12;
        l.groundRing.scale.setScalar(pulse);
      }

      // Subtle rising sparkle on rare/epic/legendary loot
      if (l.rarityId !== 'common' && Math.random() < dt * 3.5) {
        const rHex = (RARITY[l.rarityId] || RARITY.rare).hex;
        this.vfx.burst(l.x, l.y + 0.65, l.z, rHex, 1, 2.0, 0.45, 1.5, -2.5);
      }

      // Auto-magnetize gold coins after 5.5s so battlefield stays clean & rewarding
      if (l.kind === 'gold' && l.age > 5.5) l.magnetized = true;

      if (l.magnetized) {
        const tx = 0;
        const tz = 12.6;
        const dx = tx - l.x;
        const dz = tz - l.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.15) {
          l.collected = true;
        } else {
          const spd = 23 * dt;
          l.x += (dx / d) * spd;
          l.z += (dz / d) * spd;
          l.y += (1.1 - l.y) * Math.min(1, dt * 8);
          l.group.position.set(l.x, l.y, l.z);
        }
      }
    }
    this._finishCollected(onLootCollect);
  }

  clear() {
    for (let i = this.active.length - 1; i >= 0; i--) {
      this.release(this.active[i]);
    }
    this.active.length = 0;
    for (let i = this.dying.length - 1; i >= 0; i--) {
      this.release(this.dying[i]);
    }
    this.dying.length = 0;
    this.activeBoss = null;
    this.shadowMesh.count = 0;

    for (const l of this.loots) {
      this.scene.remove(l.group);
    }
    this.loots.length = 0;
  }
}

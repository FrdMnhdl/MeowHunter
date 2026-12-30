import * as THREE from 'three';
import {
  CAT_ULTIMATES,
  ULTIMATE_CHARGE_MAX,
  ULTIMATE_CHARGE_RULES,
  ULTIMATE_CLASS_ORDER,
} from '../config/ultimateConfig.js';

// Stage 17 Centralized Unique Cat Ultimate Manager
// - 4 Distinct Class Ultimates:
//   1. Knight: Amuk Kucing Berotot (Anticipation -> Muscle Pop + Cartoon Armor Burst -> 360 Spin -> Re-Equip)
//   2. Archer: Perburuan Ekor Sembilan (9 Spectral Fox Tails -> Hunting Marks -> Homing Split Execution)
//   3. Mage: Singularitas Arkan (Levitate -> Living Singularity Pull + DoT -> Compress -> Elemental Cataclysm)
//   4. Cannon: Benteng Artileri Raksasa (Player Target Reticle -> Deploy Legs & Armor -> Siege Shell -> Molten Crater)
// - Zero runtime geometry/material leaks: reuses pooled 3D singularity, reticle, phantom arrows, and cat rig parts!

const easeOutCubic = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const easeInOutQuad = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
};

export class UltimateManager {
  constructor(scene = null) {
    this.scene = scene;
    this.charge = { knight: 0, archer: 0, mage: 0, cannon: 0 };
    this.cooldown = { knight: 0, archer: 0, mage: 0, cannon: 0 };
    this.active = new Map(); // classId -> active execution state
    this._queryBuf = [];

    // Player targeting state (used by Cannon Walking Fortress!)
    this.targeting = null; // { classId, cat, x, z }
    this._reticleGroup = null;
    this._singularityGroup = null;
    this._phantomArrows = [];
    this._phantomPoolInit = false;
  }

  attachScene(scene) {
    if (!scene) return;
    this.scene = scene;
    this._ensureSceneObjects();
  }

  _ensureSceneObjects() {
    if (!this.scene) return;

    // 1. Reusable Cannon Siege Targeting Reticle
    if (!this._reticleGroup) {
      const grp = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(5.05, 5.4, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
      );
      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(2.5, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff5e2b, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
      );
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.35, 2.55, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
      );
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.8, depthWrite: false });
      const ch1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.04, 0.14), crossMat);
      const ch2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 5.2), crossMat);
      outer.position.y = 0.14;
      innerDisc.position.y = 0.12;
      innerRing.position.y = 0.15;
      ch1.position.y = 0.15;
      ch2.position.y = 0.15;
      grp.add(outer, innerDisc, innerRing, ch1, ch2);
      grp.visible = false;
      this.scene.add(grp);
      this._reticleGroup = grp;
    }

    // 2. Reusable Mage Living Singularity 3D Mesh (Event horizon + accretion ring + rotating ground rune)
    if (!this._singularityGroup) {
      const sGrp = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 16, 14),
        new THREE.MeshBasicMaterial({ color: 0x160728 })
      );
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.14, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xc98eff, transparent: true, opacity: 0.92, toneMapped: false })
      );
      rim.rotation.x = Math.PI * 0.36;
      const outerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.06, 6, 32),
        new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.82, toneMapped: false })
      );
      outerHalo.rotation.x = -Math.PI * 0.34;
      const groundRune = new THREE.Mesh(
        new THREE.RingGeometry(4.8, 5.3, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xb57cff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
      );
      groundRune.position.y = -1.35;
      sGrp.add(core, rim, outerHalo, groundRune);
      sGrp.userData = { core, rim, outerHalo, groundRune };
      sGrp.visible = false;
      this.scene.add(sGrp);
      this._singularityGroup = sGrp;
    }

    // 3. Reusable Archer 9-Tail Homing Phantom Arrow Pool (strictly capped at 9!)
    if (!this._phantomPoolInit) {
      this._phantomPoolInit = true;
      const shaftGeo = new THREE.CylinderGeometry(0.065, 0.025, 1.35, 6).rotateX(Math.PI / 2);
      const headGeo = new THREE.ConeGeometry(0.15, 0.36, 5).rotateX(Math.PI / 2);
      headGeo.translate(0, 0, 0.72);
      const matBody = new THREE.MeshBasicMaterial({ color: 0x62f5ff, toneMapped: false });
      const matTip = new THREE.MeshBasicMaterial({ color: 0xeba8ff, toneMapped: false });
      for (let i = 0; i < 9; i++) {
        const g = new THREE.Group();
        const s = new THREE.Mesh(shaftGeo, matBody);
        const h = new THREE.Mesh(headGeo, matTip);
        g.add(s, h);
        g.visible = false;
        this.scene.add(g);
        this._phantomArrows.push({
          active: false,
          mesh: g,
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          target: null,
          life: 0,
          damage: 0,
          hitCountMap: null,
        });
      }
    }
  }

  reset(initialCharge = 0) {
    this.cancelTargeting();
    for (const cid of ULTIMATE_CLASS_ORDER) {
      this._restoreCatVisuals(this.active.get(cid)?.cat);
      this.charge[cid] = Math.max(0, Math.min(ULTIMATE_CHARGE_MAX, initialCharge));
      this.cooldown[cid] = 0;
    }
    this.active.clear();
    if (this._singularityGroup) this._singularityGroup.visible = false;
    for (let i = 0; i < this._phantomArrows.length; i++) {
      this._phantomArrows[i].active = false;
      this._phantomArrows[i].mesh.visible = false;
      this._phantomArrows[i].target = null;
    }
  }

  isTargeting() {
    return Boolean(this.targeting);
  }

  beginTargeting(classId, game, preferredCat = null) {
    if (!game || !this.isClassReady(classId, game.state)) return false;
    this._ensureSceneObjects();
    const lead = preferredCat && preferredCat.classId === classId
      ? preferredCat
      : this._selectLeadCat(classId, game.combatSystem.cats);
    if (!lead) return false;
    const spot = this._findDensestCluster(game.enemySystem.active, game.spatialGrid, true);
    this.targeting = {
      classId,
      cat: lead,
      x: Math.max(-18, Math.min(18, spot.x)),
      z: Math.max(-18, Math.min(7.5, spot.z)),
    };
    if (this._reticleGroup) {
      this._reticleGroup.position.set(this.targeting.x, 0, this.targeting.z);
      this._reticleGroup.visible = true;
    }
    if (game.hooks?.onUltimateTargetingChange) {
      game.hooks.onUltimateTargetingChange(true, classId);
    }
    return true;
  }

  updateTargetPreview(x, z) {
    if (!this.targeting) return;
    this.targeting.x = Math.max(-18, Math.min(18, x));
    this.targeting.z = Math.max(-18, Math.min(8.2, z));
    if (this._reticleGroup) {
      this._reticleGroup.position.set(this.targeting.x, 0, this.targeting.z);
      this._reticleGroup.visible = true;
    }
  }

  confirmTarget(x, z, game) {
    if (!this.targeting) return false;
    const { classId, cat } = this.targeting;
    const tx = Math.max(-18, Math.min(18, x ?? this.targeting.x));
    const tz = Math.max(-18, Math.min(8.2, z ?? this.targeting.z));
    this.cancelTargeting(game);
    return this.activate(classId, game, { preferredCat: cat, targetPos: { x: tx, z: tz }, bypassTargeting: true });
  }

  cancelTargeting(game = null) {
    const was = Boolean(this.targeting);
    this.targeting = null;
    if (this._reticleGroup) this._reticleGroup.visible = false;
    if (was && game?.hooks?.onUltimateTargetingChange) {
      game.hooks.onUltimateTargetingChange(false, null);
    }
  }

  isActiveForCat(cat) {
    if (!cat) return false;
    const act = this.active.get(cat.classId);
    return Boolean(act && act.cat === cat);
  }

  isClassReady(classId, gameState) {
    const def = CAT_ULTIMATES[classId];
    if (!def || !gameState) return false;
    if ((gameState.catCounts?.[classId] || 0) <= 0) return false;
    if (this.active.has(classId)) return false;
    return this.cooldown[classId] <= 0 && this.charge[classId] >= def.chargeRequired;
  }

  getClassStatus(classId, gameState) {
    const def = CAT_ULTIMATES[classId];
    const deployed = (gameState?.catCounts?.[classId] || 0) > 0;
    const isAct = this.active.has(classId);
    const isTgt = Boolean(this.targeting && this.targeting.classId === classId);
    const cd = this.cooldown[classId] || 0;
    const ch = this.charge[classId] || 0;
    const ready = deployed && !isAct && cd <= 0 && ch >= def.chargeRequired;
    return {
      id: classId,
      def,
      deployed,
      active: isAct,
      targeting: isTgt,
      ready,
      charge: ch,
      chargePct: Math.min(1, ch / def.chargeRequired),
      cooldown: cd,
    };
  }

  addCharge(classId, amount, gameState) {
    if (!CAT_ULTIMATES[classId] || !gameState) return;
    if ((gameState.catCounts?.[classId] || 0) <= 0) return;
    if (this.active.has(classId) || this.cooldown[classId] > 0) return;
    this.charge[classId] = Math.min(ULTIMATE_CHARGE_MAX, this.charge[classId] + amount);
  }

  addTeamCharge(amount, gameState) {
    for (const cid of ULTIMATE_CLASS_ORDER) {
      this.addCharge(cid, amount, gameState);
    }
  }

  _selectLeadCat(classId, cats) {
    let best = null;
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      if (c.classId !== classId) continue;
      if (!best) best = c;
      else if (classId === 'knight' && c.z < best.z) best = c;
      else if (classId !== 'knight' && Math.abs(c.x) < Math.abs(best.x)) best = c;
    }
    return best;
  }

  _findDensestCluster(enemies, spatialGrid, preferGround = false) {
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active || (preferGround && e.flying)) continue;
      spatialGrid.queryRadius(e.x, e.z, 4.5, this._queryBuf);
      const score = this._queryBuf.length + (e.isBoss ? 5 : e.isElite ? 2.5 : 0) + Math.max(0, (e.z + 18) * 0.14);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best ? { x: best.x, z: best.z } : { x: 0, z: 1.5 };
  }

  _selectPriorityTargets(enemies, maxCount = 5) {
    const scored = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active) continue;
      const score = (e.isBoss ? 1000 : e.isElite ? 250 : 0) + e.hp * 0.15 + (e.z + 20) * 6;
      scored.push({ e, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxCount).map((s) => s.e);
  }

  activate(classId, game, opts = {}) {
    if (!game || game.gameOver || game.victory || game.paused || game.modalPaused) return false;
    if (!this.isClassReady(classId, game.state)) return false;
    this._ensureSceneObjects();

    const def = CAT_ULTIMATES[classId];
    const lead = opts.preferredCat && opts.preferredCat.classId === classId && game.combatSystem.cats.includes(opts.preferredCat)
      ? opts.preferredCat
      : this._selectLeadCat(classId, game.combatSystem.cats);
    if (!lead) return false;

    // Cannon Walking Fortress opens interactive battlefield targeting reticle unless targetPos/bypassTargeting provided!
    if (def.requiresTarget && !opts.bypassTargeting && !opts.targetPos) {
      if (this.targeting && this.targeting.classId === classId) {
        return this.confirmTarget(this.targeting.x, this.targeting.z, game);
      }
      return this.beginTargeting(classId, game, lead);
    }

    this.charge[classId] = 0;
    this.cooldown[classId] = def.cooldownSec;

    const cluster = opts.targetPos || this._findDensestCluster(game.enemySystem.active, game.spatialGrid, classId === 'knight' || classId === 'cannon');
    const act = {
      classId,
      def,
      cat: lead,
      elapsed: 0,
      duration: def.durationSec,
      targetX: cluster.x,
      targetZ: cluster.z,
      origX: lead.x,
      origY: lead.y,
      origZ: lead.z,
      origYaw: lead.aimYaw || 0,
      baseScale: lead.model.root.scale.x || 1,
      stepCount: 0,
      tickAccum: 0,
      popBurstFired: false,
      burstFired: false,
      firedShell: false,
      impactFired: false,
      recoverSfxFired: false,
      markedTargets: [],
      hitCountMap: new Map(),
      elementType: 'arcane',
    };

    if (classId === 'mage') {
      const sk = game.state.skills || {};
      if ((sk.fireArrows || 0) > 0 && (sk.fireArrows >= (sk.iceArrows || 0)) && (sk.fireArrows >= (sk.lightningArrows || 0))) {
        act.elementType = 'fire';
      } else if ((sk.iceArrows || 0) > 0 && (sk.iceArrows >= (sk.lightningArrows || 0))) {
        act.elementType = 'ice';
      } else if ((sk.lightningArrows || 0) > 0) {
        act.elementType = 'lightning';
      }
    }

    this.active.set(classId, act);

    // Immediate class-specific activation feedback
    game.audio.play(def.sfxActivate || def.sfxTransform || 'upgrade');
    game.addCameraShake(classId === 'cannon' ? 0.3 : 0.22);
    game.vfx.spawnRing(lead.x, lead.y + 0.18, lead.z, def.hex, 3.8, 0.52, 1.9);
    game.vfx.burst(lead.x, lead.y + 1.1, lead.z, def.hex, 14, 6.2, 1.0, 1.6);

    if (game.hooks?.onUltimateActivated) {
      game.hooks.onUltimateActivated(classId, def, lead);
    }
    if (game.hooks?.onHudUpdate) {
      game.hooks.onHudUpdate(game);
    }
    return true;
  }

  _restoreCatVisuals(cat) {
    if (!cat || !cat.model) return;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };
    m.rig.position.set(basePos.x, basePos.y, basePos.z);
    m.rig.rotation.set(0, 0, 0);
    m.rig.scale.set(1, 1, 1);

    if (m.muscleGroup) m.muscleGroup.visible = false;
    if (m.armorParts) {
      for (let i = 0; i < m.armorParts.length; i++) {
        const ap = m.armorParts[i];
        ap.obj.visible = true;
        ap.obj.position.copy(ap.basePos);
        ap.obj.rotation.copy(ap.baseRot);
        ap.obj.scale.copy(ap.baseScale);
      }
    }
    if (m.nineTailsGroup) {
      m.nineTailsGroup.visible = false;
      const tails = m.nineTailsGroup.userData?.tails || [];
      for (let i = 0; i < tails.length; i++) tails[i].scale.setScalar(0.01);
    }
    if (m.spiritBowAura) m.spiritBowAura.visible = false;
    if (m.fortressParts) {
      const fp = m.fortressParts;
      for (let i = 0; i < fp.legs.length; i++) {
        fp.legs[i].obj.visible = false;
        fp.legs[i].obj.position.set(fp.legs[i].baseX, 0.32, fp.legs[i].baseZ);
      }
      for (let i = 0; i < fp.wings.length; i++) {
        fp.wings[i].obj.visible = false;
        fp.wings[i].obj.rotation.set(0, 0, 0);
      }
      if (fp.muzzleCore) {
        fp.muzzleCore.visible = false;
        fp.muzzleCore.scale.setScalar(0.01);
      }
    }
    if (m.cannonBarrel) {
      m.cannonBarrel.rotation.set(0, 0, 0);
      m.cannonBarrel.position.set(0, 0.7, 0);
      m.cannonBarrel.scale.set(1, 1, 1);
    }
    if (m.crystalMesh) m.crystalMesh.scale.setScalar(1);
    if (m.swordArmPivot) m.swordArmPivot.rotation.set(0.14, -0.18, -0.12);
    if (m.leftArmPivot) m.leftArmPivot.rotation.set(0, 0, 0);
    if (m.rightArmPivot) m.rightArmPivot.rotation.set(0, 0, 0);
    if (m.weaponPivot && cat.classId === 'archer') {
      m.weaponPivot.rotation.set(0, 0, 0);
    }
  }

  _computeBaseClassDamage(cat, game) {
    const lv = game.state.catLevels[cat.classId] || 1;
    const lvDmgScale = 1 + (lv - 1) * 0.24;
    return cat.def.baseDamage * lvDmgScale * (cat.def.damageBonus || 1) * game.state.globalDamageMult;
  }

  update(dt, elapsed, game, onDamageEnemy) {
    // Pulse targeting reticle smoothly while player chooses Cannon blast zone
    if (this.targeting && this._reticleGroup) {
      this._reticleGroup.visible = true;
      this._reticleGroup.rotation.y = elapsed * 1.4;
      const pulse = 1 + Math.sin(elapsed * 7) * 0.04;
      this._reticleGroup.scale.set(pulse, 1, pulse);
    }

    // 1. Cooldown decay & organic charge gain
    for (const cid of ULTIMATE_CLASS_ORDER) {
      if (this.cooldown[cid] > 0) {
        this.cooldown[cid] = Math.max(0, this.cooldown[cid] - dt);
      } else if (!this.active.has(cid) && (game.state.catCounts[cid] || 0) > 0 && game.enemySystem.active.length > 0) {
        this.charge[cid] = Math.min(ULTIMATE_CHARGE_MAX, this.charge[cid] + ULTIMATE_CHARGE_RULES.passivePerSec * dt);
      }
    }

    // 2. Update homing Phantom Arrows (Archer Nine-Tailed Predator)
    this._updatePhantomArrows(dt, game, onDamageEnemy);

    // 3. Drive active Ultimate animations & synchronized effects
    for (const [classId, act] of this.active) {
      act.elapsed += dt;
      const p = Math.min(1, act.elapsed / act.duration);

      if (classId === 'knight') this._updateKnightBerserk(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'archer') this._updateArcherNineTails(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'mage') this._updateMageSingularity(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'cannon') this._updateCannonFortress(act, p, dt, elapsed, game, onDamageEnemy);

      if (p >= 1) {
        this._finishUltimate(classId, act);
      }
    }
  }

  _finishUltimate(classId, act) {
    if (act.cat) {
      act.cat.model.root.scale.setScalar(act.baseScale);
      this._restoreCatVisuals(act.cat);
    }
    if (classId === 'mage' && this._singularityGroup) {
      this._singularityGroup.visible = false;
    }
    this.active.delete(classId);
  }

  // =========================================================================
  // A. KNIGHT: AMUK KUCING BEROTOT (Anticipation -> Muscle Pop + Armor Burst -> 360 Spin -> Re-Equip)
  // =========================================================================
  _updateKnightBerserk(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };

    if (p < def.anticipationEnd) {
      const u = easeInOutQuad(p / def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y - 0.16 * u, basePos.z);
      m.rig.scale.set(1 + 0.14 * u, 1 - 0.14 * u, 1 + 0.1 * u);
      if (m.swordArmPivot) m.swordArmPivot.rotation.set(-0.4 * u, 0.35 * u, -0.55 * u);
      if (m.headGroup) m.headGroup.rotation.x = 0.22 * u;
    } else if (p < def.transformEnd) {
      const u = (p - def.anticipationEnd) / (def.transformEnd - def.anticipationEnd);
      const pop = easeOutBack(u);
      const sc = THREE.MathUtils.lerp(1.0, def.maxScale, Math.min(1.12, pop));
      m.rig.scale.set(sc * 1.06, sc * 0.98, sc);
      m.rig.position.set(basePos.x, basePos.y + Math.sin(u * Math.PI) * 0.36, basePos.z);
      if (m.muscleGroup) m.muscleGroup.visible = true;

      if (!act.popBurstFired) {
        act.popBurstFired = true;
        game.addCameraShake(0.45);
        game.vfx.spawnRing(cat.x, 0.24, cat.z, 0xff6e38, 5.2, 0.45, 2.1);
        game.vfx.burst(cat.x, 1.0, cat.z, 0xffd15c, 20, 8.2, 1.15, 1.7);
        game.audio.play('heavy_cleave');
      }

      if (m.armorParts) {
        for (let i = 0; i < m.armorParts.length; i++) {
          const ap = m.armorParts[i];
          const arcY = Math.sin(u * Math.PI) * 0.95;
          ap.obj.position.set(
            ap.basePos.x + ap.popDir.x * u * 1.35,
            ap.basePos.y + ap.popDir.y * u * 1.1 + arcY,
            ap.basePos.z + ap.popDir.z * u * 1.35
          );
          ap.obj.rotation.set(ap.baseRot.x + ap.spinX * u, ap.baseRot.y, ap.baseRot.z + ap.spinZ * u);
          const fadeSc = Math.max(0.01, 1 - Math.max(0, (u - 0.55) / 0.45));
          ap.obj.scale.copy(ap.baseScale).multiplyScalar(fadeSc);
          ap.obj.visible = u < 0.96;
        }
      }
      if (m.swordArmPivot) m.swordArmPivot.rotation.set(-0.35, -0.5, -1.25 * u);
    } else if (p < def.spinEnd) {
      const u = (p - def.transformEnd) / (def.spinEnd - def.transformEnd);
      m.rig.scale.set(def.maxScale * 1.05, def.maxScale, def.maxScale);
      if (m.muscleGroup) m.muscleGroup.visible = true;
      if (m.armorParts) {
        for (let i = 0; i < m.armorParts.length; i++) m.armorParts[i].obj.visible = false;
      }

      const cluster = this._findDensestCluster(game.enemySystem.active, game.spatialGrid, true);
      const tx = Math.max(-2.6, Math.min(2.6, cluster.x));
      const tz = Math.max(-4.5, Math.min(10.0, cluster.z));
      const dx = tx - cat.x;
      const dz = tz - cat.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.35) {
        const moveStep = Math.min(dist, 5.4 * dt);
        cat.x += (dx / dist) * moveStep;
        cat.z += (dz / dist) * moveStep;
        cat.model.root.position.set(cat.x, cat.y, cat.z);
      }

      const spinSpeed = 22.0 * (1 - u * 0.15);
      m.rig.rotation.y += spinSpeed * dt;
      m.rig.position.set(basePos.x, basePos.y + 0.14 + Math.abs(Math.sin(elapsed * 16)) * 0.1, basePos.z);
      if (m.swordArmPivot) m.swordArmPivot.rotation.set(-0.15, -0.1, -1.42);

      act.tickAccum += dt;
      if (act.tickAccum >= def.tickIntervalSec) {
        act.tickAccum -= def.tickIntervalSec;
        game.audio.playAt(def.sfxTick, cat.x, 1.0, cat.z);
        game.vfx.spawnRing(cat.x, 0.24, cat.z, 0xff7043, def.radius, 0.28, 2.0);
        game.vfx.burst(cat.x, 0.95, cat.z, 0xffc857, 8, 6.8, 0.75, 1.4);

        const baseDmg = this._computeBaseClassDamage(cat, game) * def.damageMultPerTick;
        game.spatialGrid.queryRadius(cat.x, cat.z, def.radius, this._queryBuf);
        const snap = this._queryBuf.slice();
        for (let i = 0; i < snap.length; i++) {
          const e = snap[i];
          if (!e.active || e.flying) continue;
          const dmg = Math.max(6, Math.round(baseDmg * (e.isBoss ? def.bossDamageMult : 1.0)));
          onDamageEnemy(e, dmg, { isCrit: act.stepCount % 2 === 0, isUltimate: true, fromClass: 'knight', color: 0xff7043 });
          if (!e.isBoss && e.active) {
            const kx = e.x - cat.x;
            const kz = e.z - cat.z;
            const kd = Math.hypot(kx, kz) || 1;
            e.x += (kx / kd) * def.knockbackDist * 0.45;
            e.z -= def.knockbackDist;
          }
        }
        act.stepCount++;
      }
    } else {
      const u = easeInOutQuad((p - def.spinEnd) / Math.max(0.01, 1 - def.spinEnd));
      if (!act.recoverSfxFired) {
        act.recoverSfxFired = true;
        game.audio.playAt(def.sfxRecover, cat.x, 1.0, cat.z);
      }
      const sc = THREE.MathUtils.lerp(def.maxScale, 1.0, u);
      m.rig.scale.setScalar(sc);
      m.rig.rotation.y = THREE.MathUtils.damp(m.rig.rotation.y, 0, 11, dt);
      m.rig.position.set(basePos.x, basePos.y + (1 - u) * 0.08, basePos.z);
      if (m.muscleGroup) m.muscleGroup.visible = u < 0.48;
      if (m.armorParts) {
        const inv = 1 - u;
        for (let i = 0; i < m.armorParts.length; i++) {
          const ap = m.armorParts[i];
          ap.obj.visible = true;
          ap.obj.position.set(
            ap.basePos.x + ap.popDir.x * inv * 1.0,
            ap.basePos.y + ap.popDir.y * inv * 0.85,
            ap.basePos.z + ap.popDir.z * inv * 1.0
          );
          ap.obj.rotation.set(ap.baseRot.x + ap.spinX * inv * 0.6, ap.baseRot.y, ap.baseRot.z + ap.spinZ * inv * 0.6);
          ap.obj.scale.copy(ap.baseScale).multiplyScalar(0.25 + u * 0.75);
        }
      }
    }
  }

  // =========================================================================
  // B. ARCHER: PHANTOM HUNT - THE NINE-TAILED PREDATOR
  //    (Draw spiritual bow -> 9 tails bloom -> Hunting runes mark priority targets -> 9 homing split arrows + execution!)
  // =========================================================================
  _updateArcherNineTails(act, p, dt, elapsed, game) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };
    const tails = m.nineTailsGroup?.userData?.tails || [];

    if (m.nineTailsGroup) m.nineTailsGroup.visible = true;
    if (m.spiritBowAura) m.spiritBowAura.visible = p < 0.88;

    if (p < def.transformEnd) {
      // Phase 1: Spiritual transformation - draw bow, unfurl 9 glowing fox tails sequentially, mark priority targets!
      const u = p / def.transformEnd;
      m.rig.position.set(basePos.x, basePos.y + 0.24 * easeOutCubic(u), basePos.z);
      m.rig.rotation.set(-0.18 * u, 0, 0);
      if (m.weaponPivot) m.weaponPivot.rotation.set(-0.42 * u, 0, 0);
      if (m.rightArmPivot) m.rightArmPivot.rotation.set(-0.9 * u, 0.25 * u, 0);
      if (m.spiritBowAura) {
        m.spiritBowAura.rotation.z = elapsed * 6;
        m.spiritBowAura.scale.setScalar(0.5 + 0.7 * easeOutBack(u));
      }
      for (let i = 0; i < tails.length; i++) {
        const tailU = Math.max(0, Math.min(1, (u * 1.45) - i * 0.06));
        const sc = Math.max(0.01, easeOutBack(tailU));
        tails[i].scale.set(sc, sc * 1.15, sc);
        tails[i].rotation.x = tails[i].userData.baseRotX + Math.sin(elapsed * 6 + i * 0.65) * 0.14;
      }

      // Mark up to 5 priority enemies with glowing spiritual hunting runes!
      if (!act.popBurstFired && u > 0.55) {
        act.popBurstFired = true;
        act.markedTargets = this._selectPriorityTargets(game.enemySystem.active, def.maxTargets);
        for (let i = 0; i < act.markedTargets.length; i++) {
          const t = act.markedTargets[i];
          game.vfx.spawnRing(t.x, 0.22, t.z, 0x62f5ff, 1.85, 0.72, 2.0);
          game.vfx.burst(t.x, 1.1, t.z, 0xe29cff, 6, 4.0, 0.6, 1.2);
        }
      }
    } else if (p < def.huntEnd) {
      // Phase 2: Release spiritual arrow that splits into 9 homing phantom predators!
      for (let i = 0; i < tails.length; i++) {
        tails[i].scale.set(1.05, 1.2, 1.05);
        tails[i].rotation.x = tails[i].userData.baseRotX + Math.sin(elapsed * 8.5 + i * 0.7) * 0.22;
      }
      if (m.spiritBowAura) m.spiritBowAura.rotation.z = elapsed * 9;

      if (!act.burstFired) {
        act.burstFired = true;
        game.audio.playAt(def.sfxRelease, cat.x, cat.y + 1.2, cat.z);
        game.audio.play(def.sfxActivate);
        game.addCameraShake(0.24);
        game.vfx.burst(cat.x, cat.y + 1.3, cat.z - 0.6, 0x62f5ff, 16, 7.2, 0.9, 1.5);

        const targets = act.markedTargets.filter((e) => e && e.active);
        const fallbackTargets = targets.length > 0 ? targets : this._selectPriorityTargets(game.enemySystem.active, def.maxTargets);
        const baseDmg = this._computeBaseClassDamage(cat, game) * def.damageMultPerArrow;

        for (let i = 0; i < def.phantomArrowCount && i < this._phantomArrows.length; i++) {
          const pa = this._phantomArrows[i];
          const spreadAng = ((i - 4) / 4) * 1.15;
          pa.active = true;
          pa.x = cat.x + Math.sin(spreadAng) * 0.7;
          pa.y = cat.y + 1.65 + (i % 3) * 0.28;
          pa.z = cat.z - 0.5;
          pa.vx = Math.sin(spreadAng) * 11.5;
          pa.vy = 4.2 + (i % 3) * 1.1;
          pa.vz = -13.5 - Math.cos(spreadAng) * 4.0;
          pa.target = fallbackTargets.length > 0 ? fallbackTargets[i % fallbackTargets.length] : null;
          pa.life = 2.0;
          pa.damage = baseDmg;
          pa.hitCountMap = act.hitCountMap;
          pa.mesh.position.set(pa.x, pa.y, pa.z);
          pa.mesh.visible = true;
        }
      }
    } else {
      // Phase 3: Smooth spectral tail fade-out and return to idle
      const u = easeInOutQuad((p - def.huntEnd) / Math.max(0.01, 1 - def.huntEnd));
      m.rig.position.set(basePos.x, THREE.MathUtils.lerp(basePos.y + 0.24, basePos.y, u), basePos.z);
      m.rig.rotation.set(THREE.MathUtils.lerp(-0.18, 0, u), 0, 0);
      if (m.weaponPivot) m.weaponPivot.rotation.set(THREE.MathUtils.lerp(-0.42, 0, u), 0, 0);
      if (m.rightArmPivot) m.rightArmPivot.rotation.set(THREE.MathUtils.lerp(-0.9, 0, u), 0, 0);
      const tailSc = Math.max(0.01, 1 - u);
      for (let i = 0; i < tails.length; i++) tails[i].scale.setScalar(tailSc);
      if (u >= 0.96 && m.nineTailsGroup) m.nineTailsGroup.visible = false;
    }
  }

  _updatePhantomArrows(dt, game, onDamageEnemy) {
    const def = CAT_ULTIMATES.archer;
    for (let i = 0; i < this._phantomArrows.length; i++) {
      const pa = this._phantomArrows[i];
      if (!pa.active) continue;
      pa.life -= dt;
      if (pa.life <= 0) {
        pa.active = false;
        pa.mesh.visible = false;
        continue;
      }

      // If marked target died, dynamically retarget nearest alive enemy!
      if (!pa.target || !pa.target.active) {
        let nearest = null;
        let bestD = Infinity;
        for (let j = 0; j < game.enemySystem.active.length; j++) {
          const e = game.enemySystem.active[j];
          if (!e.active) continue;
          const d = (e.x - pa.x) * (e.x - pa.x) + (e.z - pa.z) * (e.z - pa.z);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        pa.target = nearest;
      }

      if (pa.target && pa.target.active) {
        const tx = pa.target.x;
        const ty = pa.target.y + 0.85;
        const tz = pa.target.z;
        const dx = tx - pa.x;
        const dy = ty - pa.y;
        const dz = tz - pa.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const spd = 24.5;
        const turn = Math.min(1, dt * 11.5);
        pa.vx = THREE.MathUtils.lerp(pa.vx, (dx / dist) * spd, turn);
        pa.vy = THREE.MathUtils.lerp(pa.vy, (dy / dist) * spd, turn);
        pa.vz = THREE.MathUtils.lerp(pa.vz, (dz / dist) * spd, turn);

        if (dist < 1.15) {
          const e = pa.target;
          const prevHits = pa.hitCountMap ? (pa.hitCountMap.get(e) || 0) : 0;
          if (pa.hitCountMap) pa.hitCountMap.set(e, prevHits + 1);
          const multiMult = 1 + Math.min(3, prevHits) * def.multiHitBonusMult;
          const dmg = Math.max(10, Math.round(pa.damage * multiMult * (e.isBoss ? def.bossDamageMult : 1.0)));

          onDamageEnemy(e, dmg, {
            isCrit: prevHits >= 1,
            isUltimate: true,
            fromClass: 'archer',
            color: prevHits >= 1 ? 0xe29cff : 0x62f5ff,
          });
          game.audio.playAt(def.sfxExec, e.x, e.y + 0.9, e.z);
          game.vfx.burst(e.x, e.y + 0.95, e.z, prevHits >= 1 ? 0xe29cff : 0x62f5ff, 8, 5.4, 0.72, 1.35);
          if (prevHits >= 1) {
            game.vfx.spawnRing(e.x, 0.2, e.z, 0xe29cff, 1.7, 0.3, 1.6);
          }

          pa.active = false;
          pa.mesh.visible = false;
          continue;
        }
      }

      pa.x += pa.vx * dt;
      pa.y += pa.vy * dt;
      pa.z += pa.vz * dt;
      pa.mesh.position.set(pa.x, pa.y, pa.z);
      pa.mesh.lookAt(pa.x + pa.vx, pa.y + pa.vy, pa.z + pa.vz);
    }
  }

  // =========================================================================
  // C. MAGE: ARCANE CATACLYSM - THE LIVING SINGULARITY
  //    (Levitate + Staff Raise -> Singularity Pull + DoT -> Compress -> Elemental Cataclysm Burst -> Land)
  // =========================================================================
  _updateMageSingularity(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };
    const sGrp = this._singularityGroup;
    const elColor = act.elementType === 'fire' ? 0xff6b2b : act.elementType === 'ice' ? 0x66ebff : act.elementType === 'lightning' ? 0xffe066 : def.hex;

    if (p < def.anticipationEnd) {
      const u = easeOutCubic(p / def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y + 0.64 * u, basePos.z);
      m.rig.rotation.set(-0.14 * u, 0, 0);
      if (m.leftArmPivot) m.leftArmPivot.rotation.set(-1.42 * u, 0, 0.32 * u);
      if (m.crystalMesh) m.crystalMesh.scale.setScalar(1 + 0.45 * u);

      if (sGrp) {
        sGrp.visible = true;
        sGrp.position.set(act.targetX, 1.45, act.targetZ);
        const sc = Math.max(0.05, easeOutBack(u));
        sGrp.scale.setScalar(sc);
        sGrp.userData.rim.material.color.setHex(elColor);
        sGrp.userData.groundRune.material.color.setHex(elColor);
      }
      if (!act.popBurstFired && u > 0.5) {
        act.popBurstFired = true;
        game.vfx.spawnRing(act.targetX, 0.2, act.targetZ, elColor, def.pullRadius, 0.9, 2.0);
      }
    } else if (p < def.pullEnd) {
      // Phase 2: Living Singularity pulls non-boss enemies inward + periodic arcane DoT (bosses get limited slow!)
      m.rig.position.set(basePos.x, basePos.y + 0.64 + Math.sin(elapsed * 8) * 0.08, basePos.z);
      if (m.crystalMesh) m.crystalMesh.scale.setScalar(1.45 + Math.sin(elapsed * 18) * 0.16);
      if (sGrp) {
        sGrp.visible = true;
        sGrp.position.set(act.targetX, 1.45 + Math.sin(elapsed * 6) * 0.12, act.targetZ);
        sGrp.scale.setScalar(1.12 + Math.sin(elapsed * 12) * 0.08);
        sGrp.userData.rim.rotation.z = elapsed * 4.5;
        sGrp.userData.outerHalo.rotation.y = -elapsed * 5.2;
        sGrp.userData.groundRune.rotation.z = elapsed * 2.2;
      }

      game.spatialGrid.queryRadius(act.targetX, act.targetZ, def.pullRadius, this._queryBuf);
      for (let i = 0; i < this._queryBuf.length; i++) {
        const e = this._queryBuf[i];
        if (!e.active) continue;
        if (e.isBoss) {
          e.slowTimer = Math.max(e.slowTimer || 0, 0.4);
          e.slowMult = Math.min(e.slowMult || 1, def.bossSlowMult);
          continue;
        }
        const dx = act.targetX - e.x;
        const dz = act.targetZ - e.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.45) {
          e.x += (dx / d) * def.pullStrength * dt;
          e.z += (dz / d) * def.pullStrength * dt;
        }
      }

      act.tickAccum += dt;
      if (act.tickAccum >= def.pullTickSec) {
        act.tickAccum -= def.pullTickSec;
        game.vfx.burst(act.targetX, 1.2, act.targetZ, elColor, 6, 4.5, 0.55, 1.2);
        const dotDmg = this._computeBaseClassDamage(cat, game) * def.pullDamageMult;
        const snap = this._queryBuf.slice();
        for (let i = 0; i < snap.length; i++) {
          const e = snap[i];
          if (!e.active) continue;
          const dmg = Math.max(5, Math.round(dotDmg * (e.isBoss ? def.bossDamageMult : 1.0)));
          onDamageEnemy(e, dmg, { isMagic: true, isUltimate: true, fromClass: 'mage', color: elColor });
        }
      }
    } else if (p < def.burstAt) {
      // Phase 3a: Rapid high-pressure implosion compression before detonation!
      const u = (p - def.pullEnd) / Math.max(0.01, def.burstAt - def.pullEnd);
      if (sGrp) {
        sGrp.visible = true;
        sGrp.scale.setScalar(Math.max(0.18, 1.18 * (1 - u * 0.82)));
        sGrp.userData.rim.rotation.z = elapsed * 14;
        sGrp.userData.outerHalo.rotation.y = -elapsed * 16;
      }
    } else {
      // Phase 3b & 4: Elemental Cataclysm Explosion (center deals 1.35x, outer 0.85x) -> Mage lands cleanly!
      if (!act.burstFired) {
        act.burstFired = true;
        if (sGrp) sGrp.visible = false;
        game.audio.playAt(def.sfxBurst, act.targetX, 1.2, act.targetZ);
        game.addCameraShake(0.46);
        game.vfx.spawnBurstSphere(act.targetX, 1.25, act.targetZ, elColor, def.burstRadius * 0.72, 0.48);
        game.vfx.spawnRing(act.targetX, 0.22, act.targetZ, elColor, def.burstRadius, 0.56, 2.2);
        game.vfx.burst(act.targetX, 1.2, act.targetZ, elColor, 28, 9.5, 1.25, 1.9);

        const baseBurst = this._computeBaseClassDamage(cat, game) * def.burstDamageMult;
        game.spatialGrid.queryRadius(act.targetX, act.targetZ, def.burstRadius, this._queryBuf);
        const snap = this._queryBuf.slice();
        for (let i = 0; i < snap.length; i++) {
          const e = snap[i];
          if (!e.active) continue;
          const dist = Math.hypot(e.x - act.targetX, e.z - act.targetZ);
          const distMult = dist <= def.burstCenterRadius ? 1.35 : 0.85;
          const dmg = Math.max(16, Math.round(baseBurst * distMult * (e.isBoss ? def.bossDamageMult : 1.0)));
          onDamageEnemy(e, dmg, {
            isMagic: true,
            isCrit: dist <= def.burstCenterRadius,
            isFire: act.elementType === 'fire',
            isIce: act.elementType === 'ice',
            isLightning: act.elementType === 'lightning',
            isUltimate: true,
            fromClass: 'mage',
            color: elColor,
          });
        }
      }

      const u = easeInOutQuad((p - def.burstAt) / Math.max(0.01, 1 - def.burstAt));
      m.rig.position.set(basePos.x, THREE.MathUtils.lerp(basePos.y + 0.64, basePos.y, u), basePos.z);
      m.rig.rotation.set(THREE.MathUtils.lerp(-0.14, 0, u), 0, 0);
      if (m.crystalMesh) m.crystalMesh.scale.setScalar(THREE.MathUtils.lerp(1.45, 1.0, u));
      if (m.leftArmPivot) m.leftArmPivot.rotation.set(THREE.MathUtils.lerp(-1.42, 0, u), 0, 0);
    }
  }

  // =========================================================================
  // D. CANNON: CATASTROPHE - THE WALKING FORTRESS
  //    (Deploy stabilizer legs & open armor -> Barrel expands & charges -> Recoil fire giant siege shell -> Crater shockwave & hazard -> Fold back)
  // =========================================================================
  _updateCannonFortress(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };
    const fp = m.fortressParts;

    // Aim Cannon smoothly toward player-chosen siege target!
    const aimYaw = Math.atan2(cat.x - act.targetX, cat.z - act.targetZ);
    cat.model.root.rotation.y = THREE.MathUtils.damp(cat.model.root.rotation.y, aimYaw, 9, dt);

    if (p < def.deployEnd) {
      // Phase 1: Lock stabilizer legs, open armor wings, expand heavy siege barrel & charge glowing core!
      const u = easeOutCubic(p / def.deployEnd);
      if (fp) {
        for (let i = 0; i < fp.legs.length; i++) {
          const lg = fp.legs[i];
          lg.obj.visible = true;
          lg.obj.position.set(lg.baseX + lg.outX * u, 0.32 - 0.14 * u, lg.baseZ + lg.outZ * u);
        }
        for (let i = 0; i < fp.wings.length; i++) {
          const w = fp.wings[i];
          w.obj.visible = true;
          w.obj.rotation.z = -w.side * 0.58 * u;
        }
        if (fp.muzzleCore) {
          fp.muzzleCore.visible = true;
          fp.muzzleCore.scale.setScalar(0.1 + 1.15 * u + Math.sin(elapsed * 24) * 0.08);
        }
      }
      if (m.cannonBarrel) {
        const bSc = THREE.MathUtils.lerp(1.0, def.maxBarrelScale, u);
        m.cannonBarrel.scale.set(bSc * 1.08, bSc * 1.08, bSc);
        m.cannonBarrel.rotation.x = 0.34 * u;
      }
      if (!act.popBurstFired && u > 0.35) {
        act.popBurstFired = true;
        game.vfx.spawnRing(act.targetX, 0.18, act.targetZ, 0xffb84d, def.outerRadius, 0.72, 2.0);
        game.vfx.spawnRing(act.targetX, 0.2, act.targetZ, 0xff5a28, def.epicenterRadius, 0.72, 2.1);
      }
    } else if (p < def.recoverStart) {
      // Phase 2 & 3: Heavy firing recoil -> Giant Siege Shell impact -> Shockwave + Molten Crater Hazard!
      if (!act.firedShell) {
        act.firedShell = true;
        if (fp?.muzzleCore) fp.muzzleCore.visible = false;
        if (m.cannonBarrel) m.cannonBarrel.position.z = 0.55; // Massive siege kickback!
        game.audio.playAt(def.sfxFire, cat.x, cat.y + 1.1, cat.z);
        game.addCameraShake(0.42);
        game.vfx.burst(cat.x, cat.y + 1.25, cat.z - 0.9, 0xffa838, 18, 7.5, 0.95, 1.7);

        const flightSec = Math.max(0.28, (def.impactAt - def.deployEnd) * def.durationSec);
        const vx = (act.targetX - cat.x) / flightSec;
        const vz = (act.targetZ - cat.z) / flightSec;
        game.combatSystem.spawnProjectile({
          kind: 'meteor',
          fromClass: 'cannon',
          isUltimate: true,
          x: cat.x,
          y: cat.y + 2.0,
          z: cat.z - 0.6,
          vx,
          vy: 5.5,
          vz,
          gravity: 28,
          damage: 1, // Synced epicenter/outer impact handles fair damage below
          isExplosive: false,
          life: flightSec + 0.05,
        });
      }

      if (m.cannonBarrel) {
        m.cannonBarrel.position.z = THREE.MathUtils.damp(m.cannonBarrel.position.z, 0, 7, dt);
      }

      if (p >= def.impactAt && !act.impactFired) {
        act.impactFired = true;
        game.audio.playAt(def.sfxImpact, act.targetX, 0.9, act.targetZ);
        game.addCameraShake(0.58);
        game.vfx.spawnBurstSphere(act.targetX, 1.2, act.targetZ, 0xff7828, def.outerRadius * 0.72, 0.52);
        game.vfx.spawnRing(act.targetX, 0.22, act.targetZ, 0xff4c24, def.outerRadius, 0.62, 2.3);
        game.vfx.burst(act.targetX, 1.15, act.targetZ, 0xffcf5c, 32, 10.5, 1.35, 2.0);

        const baseDmg = this._computeBaseClassDamage(cat, game);
        game.spatialGrid.queryRadius(act.targetX, act.targetZ, def.outerRadius, this._queryBuf);
        const snap = this._queryBuf.slice();
        for (let i = 0; i < snap.length; i++) {
          const e = snap[i];
          if (!e.active) continue;
          const dist = Math.hypot(e.x - act.targetX, e.z - act.targetZ);
          const isCenter = dist <= def.epicenterRadius;
          const mult = isCenter ? def.damageMultCenter : def.damageMultOuter;
          e.armorShredTimer = Math.max(e.armorShredTimer || 0, def.armorShredSec);
          e.armorShredAmt = Math.max(e.armorShredAmt || 0, def.armorShredAmt);
          const dmg = Math.max(18, Math.round(baseDmg * mult * (e.isBoss ? def.bossDamageMult : 1.0)));
          onDamageEnemy(e, dmg, {
            isExplosive: true,
            isHeavyShell: true,
            isCrit: isCenter,
            isUltimate: true,
            fromClass: 'cannon',
            color: isCenter ? 0xff5a28 : 0xffb84d,
          });
          // Outer radial knockback on non-boss enemies only (boss takes fair damage without excessive knockback!)
          if (!e.isBoss && e.active) {
            const kd = dist || 1;
            const kb = isCenter ? 0.9 : 0.45;
            e.x += ((e.x - act.targetX) / kd) * kb;
            e.z -= kb * 0.75;
          }
        }

        // Leave temporary burning Molten Crater area-denial hazard zone!
        const craterDps = Math.max(10, Math.round(baseDmg * def.hazardDpsMult));
        game.combatSystem.spawnGroundHazard(
          act.targetX,
          act.targetZ,
          def.hazardRadius,
          craterDps,
          def.hazardDurationSec,
          0xff641c,
          0.78,
          false
        );
      }
    } else {
      // Phase 4: Retract stabilizer legs, close armor wings, shrink barrel back to normal!
      const u = easeInOutQuad((p - def.recoverStart) / Math.max(0.01, 1 - def.recoverStart));
      const inv = 1 - u;
      if (fp) {
        for (let i = 0; i < fp.legs.length; i++) {
          const lg = fp.legs[i];
          lg.obj.position.set(lg.baseX + lg.outX * inv, 0.32 - 0.14 * inv, lg.baseZ + lg.outZ * inv);
          lg.obj.visible = u < 0.95;
        }
        for (let i = 0; i < fp.wings.length; i++) {
          const w = fp.wings[i];
          w.obj.rotation.z = -w.side * 0.58 * inv;
          w.obj.visible = u < 0.95;
        }
      }
      if (m.cannonBarrel) {
        const bSc = THREE.MathUtils.lerp(def.maxBarrelScale, 1.0, u);
        m.cannonBarrel.scale.set(bSc, bSc, bSc);
        m.cannonBarrel.rotation.x = 0.34 * inv;
      }
      m.rig.position.set(basePos.x, basePos.y, basePos.z);
    }
  }
}

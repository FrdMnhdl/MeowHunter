import * as THREE from 'three';
import {
  CAT_ULTIMATES,
  ULTIMATE_CHARGE_MAX,
  ULTIMATE_CHARGE_RULES,
  ULTIMATE_CLASS_ORDER,
} from '../config/ultimateConfig.js';

// Stage 17 Centralized Unique Cat Ultimate Manager
// - Cleanly separated from CombatSystem & UIManager
// - Zero runtime geometry/material allocations (reuses existing Knight armorParts/muscleGroup, VfxSystem, and pooled projectiles!)
// - Strict anti-infinite-loop guards: charges pause while active, hard cooldowns, boss multipliers, and guaranteed cleanup on reset!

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
  constructor() {
    this.charge = { knight: 0, archer: 0, mage: 0, cannon: 0 };
    this.cooldown = { knight: 0, archer: 0, mage: 0, cannon: 0 };
    this.active = new Map(); // classId -> active execution state
    this._queryBuf = [];
  }

  reset(initialCharge = 0) {
    for (const cid of ULTIMATE_CLASS_ORDER) {
      this._restoreCatVisuals(this.active.get(cid)?.cat);
      this.charge[cid] = Math.max(0, Math.min(ULTIMATE_CHARGE_MAX, initialCharge));
      this.cooldown[cid] = 0;
    }
    this.active.clear();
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
    const cd = this.cooldown[classId] || 0;
    const ch = this.charge[classId] || 0;
    const ready = deployed && !isAct && cd <= 0 && ch >= def.chargeRequired;
    return {
      id: classId,
      def,
      deployed,
      active: isAct,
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

  // Pick lead deployed cat of class (front-most knight or central wall cat) so multi-unit activation is always clear!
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

  // Find densest enemy cluster on battlefield for targeted Ultimates (Archer / Mage / Cannon)
  _findDensestCluster(enemies, spatialGrid, preferGround = false) {
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active || (preferGround && e.flying)) continue;
      spatialGrid.queryRadius(e.x, e.z, 4.2, this._queryBuf);
      let score = this._queryBuf.length + (e.isBoss ? 5 : e.isElite ? 2 : 0) + Math.max(0, (e.z + 18) * 0.12);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best ? { x: best.x, z: best.z } : { x: 0, z: 1.5 };
  }

  activate(classId, game) {
    if (!game || game.gameOver || game.victory || game.paused || game.modalPaused) return false;
    if (!this.isClassReady(classId, game.state)) return false;

    const lead = this._selectLeadCat(classId, game.combatSystem.cats);
    if (!lead) return false;

    const def = CAT_ULTIMATES[classId];
    this.charge[classId] = 0;
    this.cooldown[classId] = def.cooldownSec;

    const cluster = this._findDensestCluster(game.enemySystem.active, game.spatialGrid, classId === 'knight');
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
      recoverSfxFired: false,
      pendingImpacts: [],
    };
    this.active.set(classId, act);

    // Immediate activation audiovisual punch!
    game.audio.play(def.sfxActivate);
    game.addCameraShake(classId === 'cannon' ? 0.34 : 0.24);
    game.vfx.spawnRing(lead.x, lead.y + 0.18, lead.z, def.hex, 3.8, 0.52, 1.9);
    game.vfx.burst(lead.x, lead.y + 1.1, lead.z, def.hex, 14, 6.2, 1.0, 1.6);

    if (game.hooks?.onUltimateActivated) {
      game.hooks.onUltimateActivated(classId, def);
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
    if (m.cannonBarrel) {
      m.cannonBarrel.rotation.set(0, 0, 0);
      m.cannonBarrel.position.set(0, 0.7, 0);
    }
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
    // 1. Passive cooldown decay & organic trickle charge for deployed classes
    for (const cid of ULTIMATE_CLASS_ORDER) {
      if (this.cooldown[cid] > 0) {
        this.cooldown[cid] = Math.max(0, this.cooldown[cid] - dt);
      } else if (!this.active.has(cid) && (game.state.catCounts[cid] || 0) > 0 && game.enemySystem.active.length > 0) {
        this.charge[cid] = Math.min(ULTIMATE_CHARGE_MAX, this.charge[cid] + ULTIMATE_CHARGE_RULES.passivePerSec * dt);
      }
    }

    // 2. Drive active Ultimate animations, pending sky impacts, and synchronized AoE damage!
    for (const [classId, act] of this.active) {
      act.elapsed += dt;
      const p = Math.min(1, act.elapsed / act.duration);

      // Process delayed sky/mortar impacts cleanly
      for (let i = act.pendingImpacts.length - 1; i >= 0; i--) {
        const imp = act.pendingImpacts[i];
        imp.delay -= dt;
        if (imp.delay <= 0) {
          act.pendingImpacts.splice(i, 1);
          imp.fire();
        }
      }

      if (classId === 'knight') this._updateKnightBerserk(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'archer') this._updateArcherSkyVolley(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'mage') this._updateMageArcaneComets(act, p, dt, elapsed, game, onDamageEnemy);
      else if (classId === 'cannon') this._updateCannonBarrage(act, p, dt, elapsed, game, onDamageEnemy);

      if (p >= 1 && act.pendingImpacts.length === 0) {
        this._finishUltimate(classId, act);
      }
    }
  }

  _finishUltimate(classId, act) {
    if (act.cat) {
      act.cat.model.root.scale.setScalar(act.baseScale);
      this._restoreCatVisuals(act.cat);
    }
    this.active.delete(classId);
  }

  // =========================================================================
  // A. KNIGHT: BERSERK MUSCLE CAT (Anticipation -> Buff Pop + Armor Burst -> 360 Spin -> Re-Equip Recovery)
  // =========================================================================
  _updateKnightBerserk(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };

    if (p < def.anticipationEnd) {
      // Phase 1: Power-up crouch anticipation & trembling chest flex
      const u = easeInOutQuad(p / def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y - 0.16 * u, basePos.z);
      m.rig.scale.set(1 + 0.14 * u, 1 - 0.14 * u, 1 + 0.1 * u);
      if (m.swordArmPivot) m.swordArmPivot.rotation.set(-0.4 * u, 0.35 * u, -0.55 * u);
      if (m.headGroup) m.headGroup.rotation.x = 0.22 * u;
    } else if (p < def.transformEnd) {
      // Phase 2: Dramatic Buff Muscle Pop + Cartoon Armor Pieces Bursting Off!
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

      // Cartoonishly launch each armor piece outward & tumble, shrinking out cleanly at end of burst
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
      // Phase 3: Brutal 360-Degree Cyclone Spin charging into densest ground cluster!
      const u = (p - def.transformEnd) / (def.spinEnd - def.transformEnd);
      m.rig.scale.set(def.maxScale * 1.05, def.maxScale, def.maxScale);
      if (m.muscleGroup) m.muscleGroup.visible = true;
      if (m.armorParts) {
        for (let i = 0; i < m.armorParts.length; i++) m.armorParts[i].obj.visible = false;
      }

      // Steer smoothly toward nearest live ground cluster while respecting drawbridge corridor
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

      // High-momentum cyclone spin with horizontal sword sweep!
      const spinSpeed = 22.0 * (1 - u * 0.15);
      m.rig.rotation.y += spinSpeed * dt;
      m.rig.position.set(basePos.x, basePos.y + 0.14 + Math.abs(Math.sin(elapsed * 16)) * 0.1, basePos.z);
      if (m.swordArmPivot) m.swordArmPivot.rotation.set(-0.15, -0.1, -1.42);

      // Synced AoE cyclone damage + knockback pulse every tickIntervalSec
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
          // Playful radial knockback on non-boss enemies only!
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
      // Phase 4: Smooth shrink back to normal + armor pieces swooping back onto Knight!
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
  // B. ARCHER: HUJAN PANAH LANGIT (Skyward Kneel Draw -> 4 Precision Sky Volleys)
  // =========================================================================
  _updateArcherSkyVolley(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };
    const hasFish = (game.state.skills.fishArrow || 0) > 0;

    if (p < def.anticipationEnd) {
      const u = easeOutCubic(p / def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y - 0.12 * u, basePos.z);
      m.rig.rotation.set(-0.42 * u, 0, 0); // Tilt skyward!
      if (m.weaponPivot) m.weaponPivot.rotation.set(-0.95 * u, 0, 0);
      if (m.rightArmPivot) m.rightArmPivot.rotation.set(-1.35 * u, 0, -0.2 * u);
    } else if (p < def.volleyEnd) {
      const u = (p - def.anticipationEnd) / (def.volleyEnd - def.anticipationEnd);
      const expectedVolley = Math.min(def.volleyCount, Math.floor(u * def.volleyCount) + 1);
      m.rig.rotation.set(-0.36 + Math.sin(elapsed * 22) * 0.08, 0, 0);
      if (m.weaponPivot) m.weaponPivot.rotation.set(-0.95 + Math.sin(elapsed * 22) * 0.12, 0, 0);

      while (act.stepCount < expectedVolley) {
        act.stepCount++;
        const spot = this._findDensestCluster(game.enemySystem.active, game.spatialGrid, false);
        // Fire visible upward arrows/fish from Archer into the sky + telegraph target zone!
        game.audio.playAt(hasFish ? 'fish_throw' : def.sfxVolley, cat.x, cat.y + 1.2, cat.z);
        game.vfx.burst(cat.x, cat.y + 1.4, cat.z, def.hex, 7, 5.5, 0.65, 1.3);
        game.vfx.spawnRing(spot.x, 0.18, spot.z, def.hex, def.areaRadius, 0.42, 1.8);

        const baseDmg = this._computeBaseClassDamage(cat, game) * def.damageMultPerArrow;
        for (let k = 0; k < def.arrowsPerVolley; k++) {
          const ang = (k / def.arrowsPerVolley) * Math.PI * 2 + act.stepCount * 0.7;
          const rad = (0.35 + (k % 3) * 0.3) * (def.areaRadius * 0.85);
          const ix = spot.x + Math.cos(ang) * rad;
          const iz = spot.z + Math.sin(ang) * rad;
          game.combatSystem.spawnProjectile({
            kind: hasFish ? 'fish' : 'arrow',
            fromClass: 'archer',
            isUltimate: true,
            x: ix + (Math.random() - 0.5) * 0.8,
            y: 13.5 + Math.random() * 2.5,
            z: iz - 1.4,
            vx: 0,
            vy: -31,
            vz: 3.1,
            damage: Math.max(8, Math.round(baseDmg)),
            isCrit: k === 0,
            isExplosive: true,
            splashRadius: 1.55,
            life: 0.95,
          });
        }
        // Guaranteed synced center precision strike (boss damage strictly capped!)
        act.pendingImpacts.push({
          delay: 0.32,
          fire: () => {
            game.vfx.burst(spot.x, 0.7, spot.z, def.hex, 10, 5.8, 0.75, 1.4);
            game.spatialGrid.queryRadius(spot.x, spot.z, def.areaRadius, this._queryBuf);
            const snap = this._queryBuf.slice();
            for (let j = 0; j < snap.length; j++) {
              const e = snap[j];
              if (!e.active) continue;
              const dmg = Math.max(8, Math.round(baseDmg * 1.1 * (e.isBoss ? def.bossDamageMult : 1.0)));
              onDamageEnemy(e, dmg, { isUltimate: true, fromClass: 'archer', color: def.hex });
            }
          },
        });
      }
    } else {
      const u = easeInOutQuad((p - def.volleyEnd) / Math.max(0.01, 1 - def.volleyEnd));
      m.rig.position.set(basePos.x, THREE.MathUtils.lerp(basePos.y - 0.12, basePos.y, u), basePos.z);
      m.rig.rotation.set(THREE.MathUtils.lerp(-0.36, 0, u), 0, 0);
      if (m.weaponPivot) m.weaponPivot.rotation.set(THREE.MathUtils.lerp(-0.95, 0, u), 0, 0);
      if (m.rightArmPivot) m.rightArmPivot.rotation.set(THREE.MathUtils.lerp(-1.35, 0, u), 0, 0);
    }
  }

  // =========================================================================
  // C. MAGE: BADAI KOMET ARKAN (Levitate Staff Raise -> Singularity Pull + 3 Starfall Comets)
  // =========================================================================
  _updateMageArcaneComets(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };

    if (p < def.anticipationEnd) {
      const u = easeOutCubic(p / def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y + 0.56 * u, basePos.z);
      m.rig.rotation.set(-0.12 * u, 0, 0);
      if (m.weaponPivot) m.weaponPivot.position.y = 0.45 + 0.36 * u;
      if (m.leftArmPivot) m.leftArmPivot.rotation.set(-1.35 * u, 0, 0.35 * u);
      if (!act.popBurstFired && u > 0.6) {
        act.popBurstFired = true;
        game.vfx.spawnRing(act.targetX, 0.2, act.targetZ, def.hex, def.pullRadius, 0.85, 2.1);
      }
    } else if (p < def.singularityEnd) {
      const u = (p - def.anticipationEnd) / (def.singularityEnd - def.anticipationEnd);
      m.rig.position.set(basePos.x, basePos.y + 0.56 + Math.sin(elapsed * 8) * 0.08, basePos.z);
      if (m.crystalMesh) m.crystalMesh.scale.setScalar(1.38 + Math.sin(elapsed * 18) * 0.16);

      // Gentle gravitational pull toward singularity center (non-boss enemies only!)
      game.spatialGrid.queryRadius(act.targetX, act.targetZ, def.pullRadius, this._queryBuf);
      for (let i = 0; i < this._queryBuf.length; i++) {
        const e = this._queryBuf[i];
        if (!e.active || e.isBoss) continue;
        const dx = act.targetX - e.x;
        const dz = act.targetZ - e.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.5) {
          e.x += (dx / d) * def.pullStrength * dt;
          e.z += (dz / d) * def.pullStrength * dt;
        }
      }

      // Drop 3 staggered Arcane Starfall Comets into the singularity!
      const expectedComet = Math.min(def.cometCount, Math.floor(u * def.cometCount) + 1);
      while (act.stepCount < expectedComet) {
        act.stepCount++;
        const cx = act.targetX + (act.stepCount - 2) * 1.15;
        const cz = act.targetZ + ((act.stepCount % 2) - 0.5) * 0.9;
        const baseDmg = this._computeBaseClassDamage(cat, game) * def.damageMultPerComet;

        game.combatSystem.spawnProjectile({
          kind: 'meteor',
          fromClass: 'mage',
          isUltimate: true,
          x: cx - 2.6,
          y: 16.5,
          z: cz - 3.2,
          vx: 6.2,
          vy: -32,
          vz: 7.5,
          damage: Math.max(12, Math.round(baseDmg * 0.5)),
          isMagic: true,
          isFire: (game.state.skills.fireArrows || 0) > 0,
          isIce: (game.state.skills.iceArrows || 0) > 0,
          isExplosive: true,
          splashRadius: def.cometRadius,
          life: 0.72,
        });

        act.pendingImpacts.push({
          delay: 0.44,
          fire: () => {
            game.audio.playAt(def.sfxImpact, cx, 1.0, cz);
            game.addCameraShake(0.28);
            game.vfx.spawnRing(cx, 0.22, cz, def.hex, def.cometRadius, 0.44, 2.0);
            game.vfx.burst(cx, 0.95, cz, 0x9ef6ff, 16, 7.6, 1.05, 1.7);
            game.spatialGrid.queryRadius(cx, cz, def.cometRadius, this._queryBuf);
            const snap = this._queryBuf.slice();
            for (let j = 0; j < snap.length; j++) {
              const e = snap[j];
              if (!e.active) continue;
              const dmg = Math.max(12, Math.round(baseDmg * (e.isBoss ? def.bossDamageMult : 1.0)));
              onDamageEnemy(e, dmg, {
                isMagic: true,
                isCrit: true,
                isUltimate: true,
                fromClass: 'mage',
                color: def.hex,
              });
            }
          },
        });
      }
    } else {
      const u = easeInOutQuad((p - def.singularityEnd) / Math.max(0.01, 1 - def.singularityEnd));
      m.rig.position.set(basePos.x, THREE.MathUtils.lerp(basePos.y + 0.56, basePos.y, u), basePos.z);
      m.rig.rotation.set(THREE.MathUtils.lerp(-0.12, 0, u), 0, 0);
      if (m.crystalMesh) m.crystalMesh.scale.setScalar(THREE.MathUtils.lerp(1.38, 1.0, u));
      if (m.leftArmPivot) m.leftArmPivot.rotation.set(THREE.MathUtils.lerp(-1.35, 0, u), 0, 0);
    }
  }

  // =========================================================================
  // D. CANNON: BARAGE MORTIR KERAJAAN (High Barrel Elevation -> 4 Siege Shells + Armor Shred)
  // =========================================================================
  _updateCannonBarrage(act, p, dt, elapsed, game, onDamageEnemy) {
    const { cat, def } = act;
    const m = cat.model;
    const basePos = m.rigBasePos || { x: 0, y: 0, z: 0 };

    if (p < def.anticipationEnd) {
      const u = easeOutCubic(p / def.anticipationEnd);
      if (m.cannonBarrel) m.cannonBarrel.rotation.x = 0.42 * u; // Crank mortar high!
      m.rig.position.set(basePos.x, basePos.y - 0.06 * u, basePos.z);
      if (m.weaponPivot) m.weaponPivot.rotation.x = -0.75 * u;
    } else if (p < def.salvoEnd) {
      const u = (p - def.anticipationEnd) / (def.salvoEnd - def.anticipationEnd);
      const expectedShell = Math.min(def.shellCount, Math.floor(u * def.shellCount) + 1);
      if (m.cannonBarrel) {
        m.cannonBarrel.position.z = THREE.MathUtils.damp(m.cannonBarrel.position.z, 0, 10, dt);
        m.cannonBarrel.rotation.x = 0.42;
      }

      while (act.stepCount < expectedShell) {
        act.stepCount++;
        const spot = this._findDensestCluster(game.enemySystem.active, game.spatialGrid, true);
        const sx = spot.x + (Math.random() - 0.5) * 2.2;
        const sz = spot.z + (Math.random() - 0.5) * 1.8;

        if (m.cannonBarrel) m.cannonBarrel.position.z = 0.34; // Heavy barrel kick recoil!
        game.audio.playAt('cannon', cat.x, cat.y + 1.0, cat.z);
        game.addCameraShake(0.28);
        game.vfx.burst(cat.x, cat.y + 1.15, cat.z - 0.7, 0xffaa38, 12, 6.2, 0.85, 1.5);
        game.vfx.spawnRing(sx, 0.18, sz, def.hex, def.splashRadius, 0.48, 1.85);

        const baseDmg = this._computeBaseClassDamage(cat, game) * def.damageMultPerShell;
        act.pendingImpacts.push({
          delay: 0.46,
          fire: () => {
            game.audio.playAt(def.sfxImpact, sx, 0.8, sz);
            game.addCameraShake(0.36);
            game.vfx.spawnBurstSphere(sx, 0.9, sz, 0xff8a30, def.splashRadius * 0.65, 0.42);
            game.vfx.spawnRing(sx, 0.22, sz, 0xff5a28, def.splashRadius, 0.45, 2.0);
            game.vfx.burst(sx, 1.0, sz, 0xffc857, 18, 8.2, 1.15, 1.7);

            game.spatialGrid.queryRadius(sx, sz, def.splashRadius, this._queryBuf);
            const snap = this._queryBuf.slice();
            for (let j = 0; j < snap.length; j++) {
              const e = snap[j];
              if (!e.active) continue;
              // Armor-shredding siege blast!
              e.armorShredTimer = Math.max(e.armorShredTimer || 0, def.armorShredSec);
              e.armorShredAmt = Math.max(e.armorShredAmt || 0, def.armorShredAmt);
              const dmg = Math.max(15, Math.round(baseDmg * (e.isBoss ? def.bossDamageMult : 1.0)));
              onDamageEnemy(e, dmg, {
                isExplosive: true,
                isHeavyShell: true,
                isCrit: true,
                isUltimate: true,
                fromClass: 'cannon',
                color: def.hex,
              });
            }
          },
        });
      }
    } else {
      const u = easeInOutQuad((p - def.salvoEnd) / Math.max(0.01, 1 - def.salvoEnd));
      if (m.cannonBarrel) {
        m.cannonBarrel.rotation.x = THREE.MathUtils.lerp(0.42, 0, u);
        m.cannonBarrel.position.z = THREE.MathUtils.lerp(m.cannonBarrel.position.z, 0, u);
      }
      m.rig.position.set(basePos.x, THREE.MathUtils.lerp(basePos.y - 0.06, basePos.y, u), basePos.z);
    }
  }
}

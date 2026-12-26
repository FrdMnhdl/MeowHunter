import * as THREE from 'three';
import {
  ARCHER_BOW_ANIM_CONFIG,
  CANNON_FIRE_ANIM_CONFIG,
  CAT_IDLE_STATES,
  FISH_THROW_ANIM_CONFIG,
  MAGE_CAST_ANIM_CONFIG,
} from '../config/animationConfig.js';

// Stage 15 Natural Multi-State Cat Animator & Direct Hand Fish Throw Controller
// Shared by BOTH live CombatSystem and the 3D Full-Body Character Menu Showcase!
// - Zero per-frame object allocations (reuses scratch vector)
// - Weighted non-repeating 6-state idle micro-behaviors per class (Knight, Archer, Mage, Cannon)
// - Smooth damped transitions across head, ears, torso weight-shift, paws, arms, tail & weapons
// - 5-Phase Direct Hand Fish Throw synced to exact paw world release coordinates!

const _worldScratch = new THREE.Vector3();

function easeOutCubic(u) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
}

function easeInOutQuad(u) {
  const t = Math.max(0, Math.min(1, u));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function createCatAnimState(classId, seed = 0) {
  const states = CAT_IDLE_STATES[classId] || CAT_IDLE_STATES.archer;
  const first = states[Math.floor(Math.abs(seed)) % states.length];
  return {
    classId,
    seed,
    idleId: first.id,
    idleTimer: first.minDur + Math.random() * (first.maxDur - first.minDur),
    idleElapsed: 0,
    idleDur: first.minDur + 1.0,
    flourishTimer: 0,
    victoryCheerTimer: 0,
    action: null, // { kind: 'fishThrow'|'bowShot'|'mageCast'|'cannonFire', t, duration, grabFired, releaseFired, onGrab, onRelease }
  };
}

export function triggerVictoryCheer(animState, duration = 2.4) {
  if (!animState) return;
  animState.victoryCheerTimer = duration;
  animState.action = null;
}

function pickNextIdleState(animState) {
  const list = CAT_IDLE_STATES[animState.classId] || CAT_IDLE_STATES.archer;
  const candidates = list.filter((s) => s.id !== animState.idleId);
  const pool = candidates.length > 0 ? candidates : list;
  let totalW = 0;
  for (let i = 0; i < pool.length; i++) totalW += pool[i].weight;
  let r = Math.random() * totalW;
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) {
    r -= pool[i].weight;
    if (r <= 0) {
      chosen = pool[i];
      break;
    }
  }
  const dur = chosen.minDur + Math.random() * (chosen.maxDur - chosen.minDur);
  animState.idleId = chosen.id;
  animState.idleElapsed = 0;
  animState.idleDur = dur;
  animState.idleTimer = dur;
}

export function triggerMenuFlourish(animState) {
  if (!animState) return;
  animState.flourishTimer = 0.72;
  // Also advance into a signature weapon-interaction idle immediately after flourish
  const sig = {
    knight: 'inspect_sword',
    archer: 'half_draw_test',
    mage: 'channel_spark',
    cannon: 'tinker_torch',
  };
  animState.idleId = sig[animState.classId] || animState.idleId;
  animState.idleElapsed = 0;
  animState.idleDur = 2.6;
  animState.idleTimer = 2.6;
}

export function startCatAttackAction(animState, kind, { onGrab = null, onRelease = null, speedScale = 1.0 } = {}) {
  const cfg =
    kind === 'fishThrow'
      ? FISH_THROW_ANIM_CONFIG
      : kind === 'mageCast'
        ? MAGE_CAST_ANIM_CONFIG
        : kind === 'cannonFire'
          ? CANNON_FIRE_ANIM_CONFIG
          : ARCHER_BOW_ANIM_CONFIG;
  animState.action = {
    kind,
    t: 0,
    duration: Math.max(0.24, cfg.durationSec / Math.max(0.7, Math.min(1.65, speedScale))),
    cfg,
    grabFired: false,
    releaseFired: false,
    onGrab,
    onRelease,
  };
}

// Update natural multi-state idle & synchronized combat actions for any Cat model
export function updateCatNaturalAnimation(model, animState, dt, elapsed, opts = {}) {
  const {
    hasFishSkill = false,
    isMoving = false,
    isSwingingKnight = false,
    isUltimateActive = false,
    lowDetail = false,
    aimLocked = false,
  } = opts;

  const rig = model.rig;
  const basePos = model.rigBasePos || { x: 0, y: 0, z: 0 };
  const head = model.headGroup;
  const tail = model.tailPivot;
  const wp = model.weaponPivot;
  const lArm = model.leftArmPivot;
  const rArm = model.rightArmPivot;
  const sh = model.shieldPivot;
  const swArm = model.swordArmPivot;
  const ears = model.earPivots;
  const feet = model.feet;

  // Toggle Bow vs Hand-Throw presentation cleanly when Archer owns Fish Arrow skill!
  if (model.bowGroup) {
    model.bowGroup.visible = !hasFishSkill;
  }

  // Flat-ground spinning rings (ALWAYS rotation.y so rings NEVER tilt/clip into ground!)
  if (model.evoRing && model.evoRing.visible) {
    model.evoRing.rotation.y = elapsed * 1.4;
    model.evoRing.rotation.x = 0;
    model.evoRing.rotation.z = 0;
  }
  if (model.auraRing && model.auraRing.visible) {
    model.auraRing.rotation.y = -elapsed * 1.15;
    model.auraRing.rotation.x = 0;
    model.auraRing.rotation.z = 0;
  }

  // Subtle ambient crystal & orbiting orb for Mage
  if (model.crystalMesh) {
    model.crystalMesh.rotation.y = elapsed * 2.3;
    model.crystalMesh.position.y = 1.02 + Math.sin(elapsed * 3.4 + animState.seed) * 0.055;
  }
  if (model.orbitOrb) {
    const oa = elapsed * 2.8 + animState.seed;
    model.orbitOrb.position.set(Math.cos(oa) * 0.34, 0.96 + Math.sin(oa * 2) * 0.07, -0.15 + Math.sin(oa) * 0.34);
    model.orbitOrb.rotation.y = oa * 2;
  }

  // Advance multi-state idle timer when not locked in an attack action
  if (!animState.action && !isSwingingKnight && !isMoving) {
    animState.idleTimer -= dt;
    animState.idleElapsed += dt;
    if (animState.idleTimer <= 0) {
      pickNextIdleState(animState);
    }
  }

  if (animState.flourishTimer > 0) {
    animState.flourishTimer = Math.max(0, animState.flourishTimer - dt);
  }

  // While a class Ultimate owns the rig, keep rings/crystals alive but don't fight the Ultimate pose!
  if (isUltimateActive) return;

  // Joyful Victory Celebration Hop & Weapon Cheer during Level Completion!
  if (animState.victoryCheerTimer > 0) {
    animState.victoryCheerTimer = Math.max(0, animState.victoryCheerTimer - dt);
    const hop = Math.abs(Math.sin(elapsed * 7.8 + animState.seed));
    rig.position.set(basePos.x, basePos.y + hop * 0.34, basePos.z);
    rig.rotation.set(-0.08 * hop, Math.sin(elapsed * 4.2 + animState.seed) * 0.28, Math.sin(elapsed * 7.8 + animState.seed) * 0.1);
    head.rotation.set(-0.14 * hop, 0, 0);
    if (swArm) swArm.rotation.set(-1.15 - hop * 0.45, 0, -0.35);
    if (rArm) rArm.rotation.set(-1.1 - hop * 0.45, 0, -0.25);
    if (lArm) lArm.rotation.set(-1.05 - hop * 0.4, 0, 0.25);
    tail.rotation.z = Math.sin(elapsed * 12 + animState.seed) * 0.55;
    return;
  }

  // =========================================================================
  // 1. ACTIVE SYNCHRONIZED COMBAT ACTION (5-Phase Fish Throw / Bow / Mage / Cannon)
  // =========================================================================
  if (animState.action && !isSwingingKnight) {
    const act = animState.action;
    act.t += dt / act.duration;
    const p = Math.min(1, act.t);
    const cfg = act.cfg;

    if (act.kind === 'fishThrow') {
      // 5-PHASE DIRECT HAND FISH THROW (Zero bow animation!)
      if (!act.grabFired && p >= cfg.grabAt) {
        act.grabFired = true;
        if (act.onGrab) act.onGrab();
      }
      if (!act.releaseFired && p >= cfg.releaseAt) {
        act.releaseFired = true;
        if (model.handFishGroup) {
          model.root.updateMatrixWorld(true);
          model.handFishGroup.getWorldPosition(_worldScratch);
          model.handFishGroup.visible = false;
        }
        if (act.onRelease) act.onRelease(_worldScratch);
      }

      if (p < cfg.anticipationEnd) {
        // Phase 1: Anticipation (twist body right, reach back to grab fish, left arm balances)
        const u = easeInOutQuad(p / cfg.anticipationEnd);
        rig.rotation.set(0.06 * u, 0.52 * u, -0.08 * u);
        rig.position.set(basePos.x + 0.05 * u, basePos.y - 0.04 * u, basePos.z + 0.08 * u);
        head.rotation.set(-0.04 * u, -0.34 * u, 0.05 * u);
        if (rArm) rArm.rotation.set(-0.75 * u, -0.45 * u, -0.45 * u);
        if (lArm) lArm.rotation.set(0.45 * u, 0.35 * u, 0.28 * u);
        if (model.handFishGroup) {
          model.handFishGroup.visible = p >= cfg.grabAt;
          const sc = p >= cfg.grabAt ? 0.45 + ((p - cfg.grabAt) / Math.max(0.02, cfg.anticipationEnd - cfg.grabAt)) * 0.55 : 0.01;
          model.handFishGroup.scale.setScalar(sc);
        }
      } else if (p < cfg.prepEnd) {
        // Phase 2: Fish Preparation (cock throwing arm high back overhead with fish gripped cleanly in hand!)
        const u = easeOutCubic((p - cfg.anticipationEnd) / (cfg.prepEnd - cfg.anticipationEnd));
        rig.rotation.set(-0.08 * u, THREE.MathUtils.lerp(0.52, 0.68, u), -0.1 * u);
        rig.position.set(basePos.x + 0.06, basePos.y + 0.04 * u, basePos.z + 0.1);
        head.rotation.set(-0.06, THREE.MathUtils.lerp(-0.34, -0.52, u), 0.04);
        if (rArm) rArm.rotation.set(THREE.MathUtils.lerp(-0.75, 1.55, u), -0.32, THREE.MathUtils.lerp(-0.45, -0.22, u));
        if (lArm) lArm.rotation.set(0.55, 0.42, 0.36);
        if (model.handFishGroup) {
          model.handFishGroup.visible = true;
          model.handFishGroup.scale.setScalar(1.05);
          model.handFishGroup.rotation.set(0.25, 0, Math.sin(u * Math.PI * 2) * 0.14);
        }
      } else if (p < cfg.throwEnd) {
        // Phase 3: Explosive Arm Throw (shoulder & body whip forward, fish releases at releaseAt=0.50!)
        const u = easeOutCubic((p - cfg.prepEnd) / (cfg.throwEnd - cfg.prepEnd));
        rig.rotation.set(THREE.MathUtils.lerp(-0.08, 0.16, u), THREE.MathUtils.lerp(0.68, -0.58, u), THREE.MathUtils.lerp(-0.1, 0.1, u));
        rig.position.set(basePos.x - 0.04 * u, basePos.y + Math.sin(u * Math.PI) * 0.08, THREE.MathUtils.lerp(basePos.z + 0.1, basePos.z - 0.14, u));
        head.rotation.set(0.06 * u, THREE.MathUtils.lerp(-0.52, 0.44, u), -0.04 * u);
        if (rArm) rArm.rotation.set(THREE.MathUtils.lerp(1.55, -1.25, u), THREE.MathUtils.lerp(-0.32, 0.45, u), THREE.MathUtils.lerp(-0.22, 0.25, u));
        if (lArm) lArm.rotation.set(THREE.MathUtils.lerp(0.55, -0.45, u), THREE.MathUtils.lerp(0.42, -0.2, u), 0.18);
        if (model.handFishGroup) model.handFishGroup.visible = p < cfg.releaseAt;
      } else if (p < cfg.followThroughEnd) {
        // Phase 4: Follow Through (carry throwing momentum + track flying fish with head!)
        const u = (p - cfg.throwEnd) / (cfg.followThroughEnd - cfg.throwEnd);
        rig.rotation.set(THREE.MathUtils.lerp(0.16, 0.12, u), THREE.MathUtils.lerp(-0.58, -0.66, u), 0.08);
        rig.position.set(basePos.x - 0.04, basePos.y, basePos.z - 0.12);
        head.rotation.set(0.06, THREE.MathUtils.lerp(0.44, 0.5, u), -0.04);
        if (rArm) rArm.rotation.set(THREE.MathUtils.lerp(-1.25, -1.35, u), 0.5, 0.28);
        if (lArm) lArm.rotation.set(-0.45, -0.22, 0.14);
        if (model.handFishGroup) model.handFishGroup.visible = false;
      } else {
        // Phase 5: Smooth Recovery back to balanced ranger stance
        const u = easeInOutQuad((p - cfg.followThroughEnd) / (1 - cfg.followThroughEnd));
        rig.rotation.set(THREE.MathUtils.lerp(0.12, 0, u), THREE.MathUtils.lerp(-0.66, 0, u), THREE.MathUtils.lerp(0.08, 0, u));
        rig.position.set(THREE.MathUtils.lerp(basePos.x - 0.04, basePos.x, u), basePos.y, THREE.MathUtils.lerp(basePos.z - 0.12, basePos.z, u));
        head.rotation.set(THREE.MathUtils.lerp(0.06, 0, u), THREE.MathUtils.lerp(0.5, 0, u), THREE.MathUtils.lerp(-0.04, 0, u));
        if (rArm) rArm.rotation.set(THREE.MathUtils.lerp(-1.35, 0, u), THREE.MathUtils.lerp(0.5, 0, u), THREE.MathUtils.lerp(0.28, 0, u));
        if (lArm) lArm.rotation.set(THREE.MathUtils.lerp(-0.45, 0, u), THREE.MathUtils.lerp(-0.22, 0, u), THREE.MathUtils.lerp(0.14, 0, u));
        if (model.handFishGroup) model.handFishGroup.visible = false;
      }
      tail.rotation.z = Math.sin(elapsed * 8.5 + animState.seed) * 0.42;
    } else if (act.kind === 'bowShot') {
      // Synchronized 4-phase Bow Draw -> Exact Release -> Recoil -> Recovery
      if (!act.releaseFired && p >= cfg.releaseAt) {
        act.releaseFired = true;
        if (act.onRelease) act.onRelease();
      }
      if (p < cfg.drawEnd) {
        const u = easeOutCubic(p / cfg.drawEnd);
        rig.rotation.set(-0.04 * u, -0.22 * u, 0);
        wp.position.z = -0.2 + u * 0.14;
        if (model.bowArrow) {
          model.bowArrow.visible = true;
          model.bowArrow.position.z = u * 0.24;
        }
        if (rArm) rArm.rotation.set(0.35 * u, -0.45 * u, -0.15 * u);
        head.rotation.set(0.05 * u, 0.14 * u, 0);
      } else if (p < cfg.followThroughEnd) {
        const u = easeOutCubic((p - cfg.drawEnd) / (cfg.followThroughEnd - cfg.drawEnd));
        const kick = Math.sin(u * Math.PI);
        rig.rotation.set(0.06 * kick, THREE.MathUtils.lerp(-0.22, 0.08, u), 0);
        wp.position.z = -0.2 - kick * 0.08;
        if (model.bowArrow) {
          model.bowArrow.visible = false;
          model.bowArrow.position.z = 0;
        }
        if (rArm) rArm.rotation.set(-0.25 * kick, 0.25 * kick, 0);
        head.rotation.set(-0.08 * kick, THREE.MathUtils.lerp(0.14, 0, u), 0);
      } else {
        const u = easeInOutQuad((p - cfg.followThroughEnd) / (1 - cfg.followThroughEnd));
        rig.rotation.set(0, THREE.MathUtils.lerp(0.08, 0, u), 0);
        wp.position.z = -0.2;
        if (model.bowArrow) model.bowArrow.visible = u > 0.45;
        if (rArm) rArm.rotation.set(0, 0, 0);
        head.rotation.set(0, 0, 0);
      }
      tail.rotation.z = Math.sin(elapsed * 5.6 + animState.seed) * 0.3;
    } else if (act.kind === 'mageCast') {
      // Synchronized Staff Raise + Free Hand Arcane Surge -> Forward Release -> Settle
      if (!act.releaseFired && p >= cfg.releaseAt) {
        act.releaseFired = true;
        if (act.onRelease) act.onRelease();
      }
      if (p < cfg.chargeEnd) {
        const u = easeOutCubic(p / cfg.chargeEnd);
        rig.rotation.set(-0.08 * u, 0.2 * u, 0);
        wp.position.y = 0.52 + u * 0.24;
        wp.rotation.x = 0.26 * u;
        if (lArm) lArm.rotation.set(0.95 * u, 0.25 * u, 0.2 * u);
        if (model.crystalMesh) model.crystalMesh.scale.setScalar(1 + u * 0.34);
        if (model.castSparkMesh) model.castSparkMesh.scale.setScalar(0.1 + u * 1.15);
      } else if (p < cfg.followThroughEnd) {
        const u = easeOutCubic((p - cfg.chargeEnd) / (cfg.followThroughEnd - cfg.chargeEnd));
        const thrust = Math.sin(u * Math.PI);
        rig.rotation.set(0.12 * thrust, THREE.MathUtils.lerp(0.2, -0.24, u), 0);
        wp.position.y = 0.52 + (1 - u) * 0.16;
        wp.rotation.x = THREE.MathUtils.lerp(0.26, -0.52, u);
        if (lArm) lArm.rotation.set(THREE.MathUtils.lerp(0.95, -0.45, u), -0.18 * u, 0.1);
        if (model.crystalMesh) model.crystalMesh.scale.setScalar(1 + thrust * 0.42);
        if (model.castSparkMesh) model.castSparkMesh.scale.setScalar(Math.max(0.01, (1 - u) * 1.1));
        head.rotation.x = -0.12 * thrust;
      } else {
        const u = easeInOutQuad((p - cfg.followThroughEnd) / (1 - cfg.followThroughEnd));
        rig.rotation.set(0, THREE.MathUtils.lerp(-0.24, 0, u), 0);
        wp.position.y = 0.52;
        wp.rotation.x = THREE.MathUtils.lerp(-0.52, 0, u);
        if (lArm) lArm.rotation.set(THREE.MathUtils.lerp(-0.45, 0, u), 0, 0);
        if (model.crystalMesh) model.crystalMesh.scale.setScalar(1);
        if (model.castSparkMesh) model.castSparkMesh.scale.setScalar(0.01);
        head.rotation.x = 0;
      }
      tail.rotation.z = Math.sin(elapsed * 5.0 + animState.seed) * 0.28;
    } else if (act.kind === 'cannonFire') {
      // Torch Dip -> Synchronized Cannon Ignition & Recoil Kick -> Brace Recovery
      if (!act.releaseFired && p >= cfg.fireAt) {
        act.releaseFired = true;
        if (act.onRelease) act.onRelease();
      }
      if (p < cfg.igniteEnd) {
        const u = easeOutCubic(p / cfg.igniteEnd);
        wp.rotation.x = -0.68 * u;
        wp.rotation.z = -0.22 * u;
        rig.rotation.set(0.08 * u, 0.24 * u, 0.08 * u);
        if (rArm) rArm.rotation.set(0.32 * u, 0, -0.18 * u);
      } else if (p < cfg.recoilEnd) {
        const u = (p - cfg.igniteEnd) / (cfg.recoilEnd - cfg.igniteEnd);
        const kick = Math.sin(u * Math.PI);
        if (model.cannonBarrel) {
          model.cannonBarrel.position.z = kick * 0.42;
          model.cannonBarrel.rotation.x = kick * 0.16;
        }
        rig.rotation.set(-0.1 * kick, THREE.MathUtils.lerp(0.24, -0.12, u), -0.14 * kick);
        wp.rotation.x = THREE.MathUtils.lerp(-0.68, 0.28, u);
        head.rotation.x = -0.12 * kick;
      } else {
        const u = easeInOutQuad((p - cfg.recoilEnd) / (1 - cfg.recoilEnd));
        if (model.cannonBarrel) {
          model.cannonBarrel.position.z = THREE.MathUtils.lerp(0.04, 0, u);
          model.cannonBarrel.rotation.x = 0;
        }
        rig.rotation.set(0, THREE.MathUtils.lerp(-0.12, 0, u), 0);
        wp.rotation.x = THREE.MathUtils.lerp(0.28, 0, u);
        wp.rotation.z = 0;
        if (rArm) rArm.rotation.set(0, 0, 0);
        head.rotation.x = 0;
      }
      tail.rotation.z = Math.sin(elapsed * 5.8 + animState.seed) * 0.34;
    }

    if (p >= 1) {
      animState.action = null;
      if (model.handFishGroup) model.handFishGroup.visible = false;
    }
    return;
  }

  // Ensure handFish stays stowed outside fishThrow
  if (model.handFishGroup) model.handFishGroup.visible = false;

  // If Knight is currently swinging or walking, let Knight's dedicated stride/sword controller own body/arms
  if (isSwingingKnight || isMoving) {
    tail.rotation.z = Math.sin(elapsed * (isMoving ? 7.8 : 6.2) + animState.seed) * 0.36;
    return;
  }

  // =========================================================================
  // 2. NATURAL MULTI-STATE CLASS-SPECIFIC IDLE ANIMATIONS (Smooth Blended!)
  // =========================================================================
  const s = animState.seed;
  const breath = Math.sin(elapsed * 2.35 + s);
  const breathY = breath * 0.024;
  const u = Math.min(1, animState.idleElapsed / Math.max(0.2, animState.idleDur));
  const wave = Math.sin(u * Math.PI); // Smooth bell envelope 0 -> 1 -> 0 for current idle gesture
  const flourish = animState.flourishTimer > 0 ? Math.sin((animState.flourishTimer / 0.72) * Math.PI) : 0;

  let targetRigY = basePos.y + breathY + flourish * 0.07;
  let targetRigX = basePos.x;
  let targetRigZ = basePos.z;
  let targetRigRotX = breath * 0.015;
  let targetRigRotY = 0;
  let targetRigRotZ = 0;

  let targetHeadX = -breath * 0.025;
  let targetHeadY = Math.sin(elapsed * 0.9 + s) * 0.06;
  let targetHeadZ = 0;

  let targetWpX = 0;
  let targetWpY = wp ? wp.position.y : 0.66;
  let targetWpZ = wp ? wp.position.z : -0.2;
  let targetWpRotX = 0;
  let targetWpRotY = 0;
  let targetWpRotZ = 0;

  let targetLArmX = 0;
  let targetLArmY = 0;
  let targetLArmZ = 0;
  let targetRArmX = 0;
  let targetRArmY = 0;
  let targetRArmZ = 0;

  let earTwitchL = 0;
  let earTwitchR = 0;
  let tailSpeed = 2.6;
  let tailAmp = 0.24;
  let footShift = 0;
  let sparkScale = 0.01;

  const id = animState.idleId;

  if (animState.classId === 'knight') {
    if (id === 'look_around') {
      targetHeadY = Math.sin(u * Math.PI * 2) * 0.34;
      targetHeadZ = -Math.sin(u * Math.PI * 2) * 0.06;
      targetRigRotY = targetHeadY * 0.22;
    } else if (id === 'shift_stance') {
      footShift = wave * 0.07;
      targetRigX = basePos.x + wave * 0.04;
      targetRigRotZ = -wave * 0.05;
      targetRigRotY = wave * 0.14;
    } else if (id === 'adjust_shield') {
      targetRigRotY = -wave * 0.16;
      targetHeadY = -wave * 0.14;
    } else if (id === 'inspect_sword') {
      targetHeadY = wave * 0.28;
      targetHeadX = -wave * 0.14;
      targetRigRotY = wave * 0.12;
    } else if (id === 'ear_tail_flick') {
      earTwitchL = Math.sin(u * Math.PI * 4) * 0.26;
      earTwitchR = -Math.sin(u * Math.PI * 3) * 0.22;
      tailSpeed = 6.2;
      tailAmp = 0.44;
    }
    if (sh) {
      const shLift = id === 'adjust_shield' ? wave * 0.14 : flourish * 0.12;
      sh.position.y = THREE.MathUtils.damp(sh.position.y, 0.58 + shLift, 8, dt);
      sh.rotation.y = THREE.MathUtils.damp(sh.rotation.y, 0.42 - (id === 'adjust_shield' ? wave * 0.22 : 0), 8, dt);
    }
    if (swArm) {
      const insp = id === 'inspect_sword' ? wave : flourish;
      swArm.rotation.x = THREE.MathUtils.damp(swArm.rotation.x, 0.14 + insp * 0.52 + breath * 0.03, 7, dt);
      swArm.rotation.y = THREE.MathUtils.damp(swArm.rotation.y, -0.18 + insp * 0.25, 7, dt);
      swArm.rotation.z = THREE.MathUtils.damp(swArm.rotation.z, -0.12 - insp * 0.14, 7, dt);
    }
    if (wp && wp !== swArm) {
      const insp = id === 'inspect_sword' ? wave : flourish;
      wp.rotation.x = THREE.MathUtils.damp(wp.rotation.x, -0.34 + insp * 0.22, 7, dt);
      wp.rotation.z = THREE.MathUtils.damp(wp.rotation.z, -0.16 + Math.sin(u * Math.PI * 2) * insp * 0.18, 7, dt);
    }
    if (model.capeMesh) {
      model.capeMesh.rotation.x = THREE.MathUtils.damp(model.capeMesh.rotation.x, 0.18 + breath * 0.04 + flourish * 0.12, 6, dt);
    }
  } else if (animState.classId === 'archer') {
    targetWpX = 0.32;
    targetWpY = 0.66 + breath * 0.015;
    targetWpZ = -0.2;
    if (id === 'scan_horizon') {
      targetHeadY = Math.sin(u * Math.PI * 2) * 0.36;
      targetHeadX = -wave * 0.08;
      targetRigRotY = targetHeadY * 0.2;
    } else if (id === 'adjust_bow') {
      targetWpRotX = wave * 0.18;
      targetWpRotZ = -wave * 0.16;
      targetLArmX = wave * 0.24;
      targetRArmX = wave * 0.18;
    } else if (id === 'check_quiver') {
      targetHeadY = -wave * 0.42;
      targetHeadX = -wave * 0.1;
      targetRigRotY = -wave * 0.26;
      targetRArmX = wave * 0.68;
      targetRArmY = -wave * 0.35;
    } else if (id === 'half_draw_test') {
      targetRigRotY = -wave * 0.18;
      targetWpZ = -0.2 + wave * 0.08;
      targetRArmX = wave * 0.38;
      targetRArmY = -wave * 0.35;
      if (model.bowArrow && !hasFishSkill) {
        model.bowArrow.visible = true;
        model.bowArrow.position.z = wave * 0.14;
      }
    } else if (id === 'ear_tail_flick') {
      earTwitchL = Math.sin(u * Math.PI * 4) * 0.28;
      earTwitchR = Math.sin(u * Math.PI * 3 + 0.8) * 0.24;
      tailSpeed = 6.4;
      tailAmp = 0.46;
    }
    if (flourish > 0.01) {
      targetWpRotX -= flourish * 0.25;
      targetRArmX += flourish * 0.45;
    }
    if (id !== 'half_draw_test' && model.bowArrow && !hasFishSkill) {
      model.bowArrow.visible = true;
      model.bowArrow.position.z = THREE.MathUtils.damp(model.bowArrow.position.z, 0, 10, dt);
    }
  } else if (animState.classId === 'mage') {
    targetWpX = 0.42;
    targetWpY = 0.52 + breath * 0.03;
    targetWpZ = -0.1;
    if (id === 'inspect_crystal') {
      targetHeadY = wave * 0.32;
      targetHeadX = -wave * 0.22;
      targetWpY = 0.52 + wave * 0.1;
      targetWpRotZ = wave * 0.12;
    } else if (id === 'channel_spark') {
      targetLArmX = wave * 0.78;
      targetLArmY = wave * 0.22;
      targetHeadY = -wave * 0.18;
      sparkScale = 0.15 + wave * 0.95;
      if (model.crystalMesh) model.crystalMesh.scale.setScalar(1 + wave * 0.18);
    } else if (id === 'scan_field') {
      targetHeadY = Math.sin(u * Math.PI * 2) * 0.34;
      targetRigRotY = targetHeadY * 0.2;
    } else if (id === 'shift_robe') {
      footShift = wave * 0.05;
      targetRigRotZ = Math.sin(u * Math.PI * 2) * 0.045;
    } else if (id === 'ear_tail_flick') {
      earTwitchL = Math.sin(u * Math.PI * 4) * 0.24;
      earTwitchR = -Math.sin(u * Math.PI * 4) * 0.22;
      tailSpeed = 5.4;
      tailAmp = 0.38;
    }
    if (flourish > 0.01) {
      targetWpY += flourish * 0.18;
      targetLArmX += flourish * 0.85;
      sparkScale = Math.max(sparkScale, flourish * 1.15);
    }
    if (model.castSparkMesh) {
      model.castSparkMesh.scale.setScalar(THREE.MathUtils.damp(model.castSparkMesh.scale.x, sparkScale, 9, dt));
      model.castSparkMesh.rotation.y = elapsed * 4.5;
    }
  } else if (animState.classId === 'cannon') {
    targetWpX = -0.34;
    targetWpY = 0.55 + breath * 0.016;
    targetWpZ = -0.2;
    if (id === 'check_breech') {
      targetHeadY = -wave * 0.42;
      targetHeadX = wave * 0.16;
      targetRigRotY = -wave * 0.24;
      targetRigRotZ = wave * 0.07;
      targetRArmX = wave * 0.36;
    } else if (id === 'tinker_torch') {
      targetWpRotX = -wave * 0.28;
      targetWpRotZ = Math.sin(u * Math.PI * 3) * 0.16;
      targetHeadY = -wave * 0.18;
    } else if (id === 'brace_footing') {
      footShift = wave * 0.07;
      targetRigY -= wave * 0.035;
      targetRArmX = wave * 0.24;
    } else if (id === 'scan_targets') {
      targetHeadY = Math.sin(u * Math.PI * 2) * 0.32;
      targetHeadX = -wave * 0.06;
    } else if (id === 'ear_tail_flick') {
      earTwitchL = Math.sin(u * Math.PI * 4) * 0.25;
      earTwitchR = -Math.sin(u * Math.PI * 3) * 0.22;
      tailSpeed = 5.8;
      tailAmp = 0.42;
    }
    if (flourish > 0.01) {
      targetWpRotX -= flourish * 0.45;
      targetRArmX += flourish * 0.35;
    }
    if (model.cannonBarrel) {
      model.cannonBarrel.position.z = THREE.MathUtils.damp(model.cannonBarrel.position.z, 0, 10, dt);
      model.cannonBarrel.rotation.x = THREE.MathUtils.damp(model.cannonBarrel.rotation.x, 0, 10, dt);
    }
  }

  // Smooth damped pose blending (ZERO sudden snaps!)
  rig.position.x = THREE.MathUtils.damp(rig.position.x, targetRigX, 8, dt);
  rig.position.y = THREE.MathUtils.damp(rig.position.y, targetRigY, 9, dt);
  rig.position.z = THREE.MathUtils.damp(rig.position.z, targetRigZ, 8, dt);
  rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, targetRigRotX, 8, dt);
  if (!aimLocked) {
    rig.rotation.y = THREE.MathUtils.damp(rig.rotation.y, targetRigRotY, 7, dt);
  } else {
    rig.rotation.y = THREE.MathUtils.damp(rig.rotation.y, targetRigRotY * 0.35, 8, dt);
  }
  rig.rotation.z = THREE.MathUtils.damp(rig.rotation.z, targetRigRotZ, 8, dt);

  head.rotation.x = THREE.MathUtils.damp(head.rotation.x, targetHeadX, 8, dt);
  head.rotation.y = THREE.MathUtils.damp(head.rotation.y, aimLocked ? targetHeadY * 0.35 : targetHeadY, 7, dt);
  head.rotation.z = THREE.MathUtils.damp(head.rotation.z, targetHeadZ, 8, dt);

  if (wp && animState.classId !== 'knight') {
    wp.position.x = THREE.MathUtils.damp(wp.position.x, targetWpX, 8, dt);
    wp.position.y = THREE.MathUtils.damp(wp.position.y, targetWpY, 8, dt);
    wp.position.z = THREE.MathUtils.damp(wp.position.z, targetWpZ, 8, dt);
    wp.rotation.x = THREE.MathUtils.damp(wp.rotation.x, targetWpRotX, 8, dt);
    wp.rotation.y = THREE.MathUtils.damp(wp.rotation.y, targetWpRotY, 8, dt);
    wp.rotation.z = THREE.MathUtils.damp(wp.rotation.z, targetWpRotZ, 8, dt);
  }
  if (lArm) {
    lArm.rotation.x = THREE.MathUtils.damp(lArm.rotation.x, targetLArmX + breath * 0.03, 8, dt);
    lArm.rotation.y = THREE.MathUtils.damp(lArm.rotation.y, targetLArmY, 8, dt);
    lArm.rotation.z = THREE.MathUtils.damp(lArm.rotation.z, targetLArmZ, 8, dt);
  }
  if (rArm) {
    rArm.rotation.x = THREE.MathUtils.damp(rArm.rotation.x, targetRArmX - breath * 0.03, 8, dt);
    rArm.rotation.y = THREE.MathUtils.damp(rArm.rotation.y, targetRArmY, 8, dt);
    rArm.rotation.z = THREE.MathUtils.damp(rArm.rotation.z, targetRArmZ, 8, dt);
  }

  // Organic coordinated feline tail sway (primary + secondary harmonic so never robotic)
  const tailSway = Math.sin(elapsed * tailSpeed + s) * tailAmp + Math.sin(elapsed * tailSpeed * 0.53 + s * 1.7) * (tailAmp * 0.32);
  tail.rotation.z = THREE.MathUtils.damp(tail.rotation.z, tailSway, 7, dt);
  tail.rotation.x = THREE.MathUtils.damp(tail.rotation.x, Math.cos(elapsed * tailSpeed * 0.7 + s) * 0.08, 6, dt);

  // Subtle foot weight shift & independent ear twitches (skipped on far/low-detail LOD!)
  if (!lowDetail) {
    if (feet && feet.length === 2) {
      feet[0].position.z = THREE.MathUtils.damp(feet[0].position.z, 0.08 + footShift, 8, dt);
      feet[1].position.z = THREE.MathUtils.damp(feet[1].position.z, 0.08 - footShift, 8, dt);
      feet[0].position.y = THREE.MathUtils.damp(feet[0].position.y, 0.13 + Math.max(0, footShift) * 0.25, 8, dt);
      feet[1].position.y = THREE.MathUtils.damp(feet[1].position.y, 0.13 + Math.max(0, -footShift) * 0.25, 8, dt);
    }
    if (ears && ears.length === 2) {
      const microL = Math.sin(elapsed * 1.9 + s) > 0.94 ? 0.14 : 0;
      const microR = Math.sin(elapsed * 2.3 + s + 2.1) > 0.95 ? -0.14 : 0;
      ears[0].rotation.z = THREE.MathUtils.damp(ears[0].rotation.z, (ears[0].userData.baseRotZ || 0.26) + earTwitchL + microL, 12, dt);
      ears[1].rotation.z = THREE.MathUtils.damp(ears[1].rotation.z, (ears[1].userData.baseRotZ || -0.26) + earTwitchR + microR, 12, dt);
    }
  }
}

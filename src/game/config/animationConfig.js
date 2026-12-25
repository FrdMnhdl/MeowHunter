// Animation Timing & Motion Curve Registry (Stage 10)
// Keeps tree wind cantilever deformation and Knight 4-phase sword combat cleanly synchronized.

export const TREE_WIND_CONFIG = {
  // Unified cantilever curve: root (y=0) locked strictly at 0, trunk bends gently, canopy follows smoothly
  bendExponent: 1.58,
  defaultSwayStrength: 0.058,
  foliageMicroFlutter: 0.008, // Ultra-subtle leaf rustle that NEVER detaches foliage from branches
  gustSpeed: 1.45,
  gustSecondarySpeed: 2.35,
  // Tall trees sway slower and stiffer than saplings
  refHeight: 5.2,
  minHeightStiffness: 0.58,
  maxHeightStiffness: 1.25,
};

export const KNIGHT_ANIM_CONFIG = {
  // Basic Sword Slash (4-Phase Weighted Combat Swing)
  basic: {
    durationSec: 0.44,
    anticipationEnd: 0.24, // 0..0.24: draw sword back, twist torso right, raise shield
    strikeEnd: 0.54, // 0.24..0.54: explosive slash arc across target
    impactAt: 0.36, // Exact normalized time when blade contacts enemy + triggers hit SFX/VFX!
    followThroughEnd: 0.74, // 0.54..0.74: follow-through weight transfer
    // 0.74..1.00: smooth recovery back to battle-ready stance
  },

  // Heavy Cleave (Slow Deliberate Overhead Slam)
  heavyCleave: {
    durationSec: 0.62,
    anticipationEnd: 0.36,
    strikeEnd: 0.62,
    impactAt: 0.48,
    followThroughEnd: 0.80,
  },

  // Whirling Sword (Synchronized 360-Degree Spin Attack!)
  whirlwind: {
    durationSec: 0.54,
    anticipationEnd: 0.16,
    spinEnd: 0.82,
    impactAt: 0.44, // Mid-spin radial blade contact!
  },

  // Shield Bash (Forward Shield Lunge + Recoil)
  shieldBash: {
    durationSec: 0.46,
    anticipationEnd: 0.22,
    strikeEnd: 0.52,
    impactAt: 0.35,
    followThroughEnd: 0.72,
  },
};

// Stage 15: 5-Phase Direct Hand Fish Throw Sequence (Anticipation -> Grab/Prep -> Throw -> Follow-Through -> Recovery)
export const FISH_THROW_ANIM_CONFIG = {
  durationSec: 0.56,
  anticipationEnd: 0.22,
  grabAt: 0.16, // Fish appears in paw + Fish Grab SFX
  prepEnd: 0.38, // Cock arm back overhead holding 3D fish
  releaseAt: 0.50, // Exact hand throw apex: release 3D fish from paw world pos + Fish Throw SFX
  throwEnd: 0.58,
  followThroughEnd: 0.78,
};

// Synchronized Bow, Mage Cast & Cannon Fire Curves
export const ARCHER_BOW_ANIM_CONFIG = {
  durationSec: 0.38,
  drawEnd: 0.42,
  releaseAt: 0.44,
  followThroughEnd: 0.72,
};

export const MAGE_CAST_ANIM_CONFIG = {
  durationSec: 0.44,
  chargeEnd: 0.38,
  releaseAt: 0.44,
  followThroughEnd: 0.74,
};

export const CANNON_FIRE_ANIM_CONFIG = {
  durationSec: 0.52,
  igniteEnd: 0.28,
  fireAt: 0.30,
  recoilEnd: 0.62,
};

// Per-Class Weighted Non-Repeating Idle Micro-Behaviors (6 distinct poses per class!)
export const CAT_IDLE_STATES = {
  knight: [
    { id: 'guard_breathe', weight: 3.0, minDur: 2.4, maxDur: 4.0 },
    { id: 'look_around', weight: 2.2, minDur: 2.0, maxDur: 3.2 },
    { id: 'shift_stance', weight: 1.8, minDur: 2.0, maxDur: 3.0 },
    { id: 'adjust_shield', weight: 1.7, minDur: 1.8, maxDur: 2.8 },
    { id: 'inspect_sword', weight: 1.4, minDur: 2.2, maxDur: 3.2 },
    { id: 'ear_tail_flick', weight: 1.6, minDur: 1.4, maxDur: 2.2 },
  ],
  archer: [
    { id: 'ranger_watch', weight: 3.0, minDur: 2.3, maxDur: 3.8 },
    { id: 'scan_horizon', weight: 2.2, minDur: 2.0, maxDur: 3.2 },
    { id: 'adjust_bow', weight: 1.8, minDur: 1.9, maxDur: 2.8 },
    { id: 'check_quiver', weight: 1.5, minDur: 1.8, maxDur: 2.6 },
    { id: 'half_draw_test', weight: 1.3, minDur: 2.0, maxDur: 2.9 },
    { id: 'ear_tail_flick', weight: 1.7, minDur: 1.4, maxDur: 2.2 },
  ],
  mage: [
    { id: 'arcane_meditate', weight: 3.0, minDur: 2.5, maxDur: 4.1 },
    { id: 'inspect_crystal', weight: 1.9, minDur: 2.1, maxDur: 3.2 },
    { id: 'channel_spark', weight: 1.7, minDur: 2.0, maxDur: 3.0 },
    { id: 'scan_field', weight: 2.0, minDur: 2.0, maxDur: 3.0 },
    { id: 'shift_robe', weight: 1.5, minDur: 1.8, maxDur: 2.7 },
    { id: 'ear_tail_flick', weight: 1.5, minDur: 1.4, maxDur: 2.2 },
  ],
  cannon: [
    { id: 'crew_ready', weight: 3.0, minDur: 2.4, maxDur: 3.9 },
    { id: 'check_breech', weight: 1.9, minDur: 2.0, maxDur: 3.1 },
    { id: 'tinker_torch', weight: 1.8, minDur: 1.8, maxDur: 2.8 },
    { id: 'brace_footing', weight: 1.6, minDur: 1.9, maxDur: 2.8 },
    { id: 'scan_targets', weight: 2.0, minDur: 2.0, maxDur: 3.1 },
    { id: 'ear_tail_flick', weight: 1.5, minDur: 1.4, maxDur: 2.2 },
  ],
};

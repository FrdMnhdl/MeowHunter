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

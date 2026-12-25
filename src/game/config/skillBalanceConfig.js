// Centralized Skill & Combat Balance Configuration (Stage 10)
// Enforces hard caps on castle healing, attack speed, crit chance, damage reduction,
// crowd control, and proc cooldowns so no single skill or combo breaks gameplay balance.

export const SKILL_BALANCE = {
  // Hard Castle Healing Caps (prevents infinite HP sustain from high-kill waves!)
  healing: {
    maxWaveHealPct: 0.14, // Max 14% of castleMaxHp recoverable from skills/passives per wave
    diminishingThresholdPct: 0.55, // Past 55% of wave cap, healing scales down to 45% effectiveness
    diminishingFactor: 0.45,
    onKillCooldownSec: 0.9, // Internal cooldown between kill-triggered heals
    onHitCooldownSec: 1.4, // Internal cooldown between attack-triggered heals (e.g. Guardian Aura)
    regenMaxPerSec: 10, // Hard cap on passive HP/sec regeneration
  },

  // Combat Multiplier & Stat Caps
  caps: {
    maxSpeedMult: 2.3,
    maxCritChance: 0.55,
    maxCritMult: 2.45,
    maxDamageReduction: 0.38, // Total gate damage mitigation cap
    maxProjSpeedMult: 1.7,
    maxArrowCount: 7,
    maxMageBolts: 4,
    minGroundSlowMult: 0.48, // Ground enemies never slower than 48% base speed
    minBossSlowMult: 0.72, // Bosses never slower than 72% base speed
    stunImmuneSec: 2.4, // Post-stun immunity window prevents infinite stunlock
    maxGroundHazards: 8,
    chainLightningIcdSec: 0.13,
    emergencyBarrierCooldownSec: 26, // Cooldown for Emergency Barrier shield proc
  },

  // Weighted Random Skill Draft Probabilities
  draft: {
    rarityWeights: {
      common: 100,
      rare: 74,
      epic: 48,
      legendary: 26,
    },
    categoryWeights: {
      universal: 1.0,
      seasonal: 1.28, // Slightly boosted in its matching season so each season feels distinct
      character: 1.22, // Strong presence of gameplay-transforming cat abilities
    },
    upgradeBias: 1.08,
    synergyReadyBonus: 1.38,
    repeatPenalty: 0.56,
    maxUpgradesWhenNotFull: 2,
  },
};

// Compute effective skill heal amount respecting wave cap, ICD, and diminishing returns
export function computeCappedSkillHeal(rawAmount, waveHealState, castleMaxHp, sourceKind, nowSec) {
  if (!rawAmount || rawAmount <= 0 || !waveHealState || castleMaxHp <= 0) return 0;
  const cfg = SKILL_BALANCE.healing;

  if (sourceKind === 'kill') {
    if (nowSec - (waveHealState.lastKillHealAt || -99) < cfg.onKillCooldownSec) return 0;
  } else if (sourceKind === 'hit') {
    if (nowSec - (waveHealState.lastHitHealAt || -99) < cfg.onHitCooldownSec) return 0;
  }

  const waveCap = Math.max(40, Math.round(castleMaxHp * cfg.maxWaveHealPct));
  const used = waveHealState.healedThisWave || 0;
  if (used >= waveCap) return 0;

  let effective = rawAmount;
  if (used >= waveCap * cfg.diminishingThresholdPct) {
    effective = Math.max(1, rawAmount * cfg.diminishingFactor);
  }
  const granted = Math.min(waveCap - used, effective);
  if (granted <= 0) return 0;

  waveHealState.healedThisWave = used + granted;
  if (sourceKind === 'kill') waveHealState.lastKillHealAt = nowSec;
  if (sourceKind === 'hit') waveHealState.lastHitHealAt = nowSec;
  return granted;
}

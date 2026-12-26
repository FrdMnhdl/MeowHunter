import * as THREE from 'three';

// Zero-dependency delta-time 3D Cinematic Camera & Timing Director (Ponytail + threejs-animation).
// Drives smooth camera sweeps, lookAt interpolation, boss focus reveals, and victory slow-motion
// inside GameEngine's single RAF tick with clean cancellation and Reduced Motion support.

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);

export class CinematicDirector {
  constructor() {
    this.active = null; // null | { kind, elapsed, duration, ... }
    this.victorySlowTimer = 0;
    this.victorySlowDur = 0;
    this._onVictoryReady = null;
    this._tmpPos = new THREE.Vector3();
    this._tmpLook = new THREE.Vector3();
  }

  get isCameraLocked() {
    return this.active !== null && this.active.lockSim;
  }

  get isDrivingCamera() {
    return this.active !== null;
  }

  // Smooth sweeping panorama from distant high vista down into default top-down gameplay framing!
  playLevelIntro(
    defaultTarget,
    defaultZoom,
    camDir,
    { reducedMotion = false, isNewSeason = false, startDelay = 0, onHudReveal = null, onComplete = null } = {}
  ) {
    this.cancel();
    const endPos = defaultTarget.clone().addScaledVector(camDir, defaultZoom);
    const startPos = reducedMotion
      ? endPos.clone().add(new THREE.Vector3(0, 4.5, -3.5))
      : isNewSeason
        ? new THREE.Vector3(-8.5, 42.5, -14.0)
        : new THREE.Vector3(0, 41.0, -11.5);
    const startLook = reducedMotion
      ? defaultTarget.clone().add(new THREE.Vector3(0, 0, 2.0))
      : new THREE.Vector3(0, 1.8, 12.2); // Focus hero Cat Castle first, then glide to battlefield center!

    const duration = reducedMotion ? 0.42 : isNewSeason ? 2.15 : 1.75;
    this.active = {
      kind: 'intro',
      lockSim: true,
      delay: Math.max(0, startDelay),
      elapsed: 0,
      duration,
      startPos,
      endPos,
      startLook,
      endLook: defaultTarget.clone(),
      arcLift: reducedMotion ? 0 : isNewSeason ? 5.2 : 3.6,
      hudRevealed: false,
      onHudReveal,
      onComplete,
    };
  }

  // Brief non-blocking cinematic focus toward incoming Boss spawn, then smooth glide back to player camera!
  playBossFocus(bossX, bossZ, currentTarget, currentZoom, camDir, { isMajor = false, reducedMotion = false, onComplete = null } = {}) {
    if (this.active && this.active.kind === 'intro') return;
    const basePos = currentTarget.clone().addScaledVector(camDir, currentZoom);
    if (reducedMotion) {
      if (onComplete) onComplete();
      return;
    }
    const focusLook = new THREE.Vector3(
      Math.max(-8, Math.min(8, bossX * 0.6)),
      1.2,
      Math.max(-16.5, Math.min(-8.5, bossZ + 4.5))
    );
    const focusZoom = Math.max(25.5, currentZoom - (isMajor ? 10.5 : 7.2));
    const focusPos = focusLook.clone().addScaledVector(camDir, focusZoom);

    this.active = {
      kind: 'boss_focus',
      lockSim: false, // Gameplay & UI stay responsive; only camera glides cleanly!
      elapsed: 0,
      duration: isMajor ? 1.85 : 1.45,
      inFrac: 0.36,
      holdFrac: 0.66,
      basePos,
      baseLook: currentTarget.clone(),
      focusPos,
      focusLook,
      onComplete,
    };
  }

  // Dramatic victory slowdown + smooth celebratory camera sweep toward Cat Castle before Victory screen
  playVictorySlowMo(duration, onReady, cameraOpts = null) {
    this.victorySlowDur = Math.max(0.25, duration);
    this.victorySlowTimer = this.victorySlowDur;
    this._onVictoryReady = onReady || null;

    if (cameraOpts && !cameraOpts.reducedMotion && cameraOpts.currentTarget && cameraOpts.camDir) {
      const { currentTarget, currentZoom, camDir, isMajor = false } = cameraOpts;
      const basePos = currentTarget.clone().addScaledVector(camDir, currentZoom);
      const castleLook = new THREE.Vector3(0, 1.4, 9.6);
      const victoryZoom = Math.max(24.5, currentZoom - (isMajor ? 10.5 : 7.5));
      const victoryDir = camDir.clone();
      victoryDir.x += isMajor ? 0.14 : 0.08;
      victoryDir.normalize();
      const endPos = castleLook.clone().addScaledVector(victoryDir, victoryZoom);
      this.active = {
        kind: 'victory_sweep',
        lockSim: false,
        elapsed: 0,
        duration: Math.max(0.95, duration * 1.1),
        startPos: basePos,
        endPos,
        startLook: currentTarget.clone(),
        endLook: castleLook,
      };
    }
  }

  getTimeScale() {
    if (this.victorySlowTimer <= 0) return 1.0;
    const p = 1 - this.victorySlowTimer / Math.max(0.01, this.victorySlowDur);
    return Math.max(0.22, 1.0 - easeOutCubic(p) * 0.78);
  }

  update(rawDt, camera) {
    // 1. Victory slow-mo countdown
    if (this.victorySlowTimer > 0) {
      this.victorySlowTimer = Math.max(0, this.victorySlowTimer - rawDt);
      if (this.victorySlowTimer <= 0 && this._onVictoryReady) {
        const cb = this._onVictoryReady;
        this._onVictoryReady = null;
        cb();
      }
    }

    // 2. Active camera sequence
    const seq = this.active;
    if (!seq) return false;

    if (seq.delay > 0) {
      seq.delay = Math.max(0, seq.delay - rawDt);
      camera.position.copy(seq.startPos);
      camera.lookAt(seq.startLook);
      return true;
    }

    seq.elapsed += rawDt;
    const t = Math.min(1, seq.elapsed / Math.max(0.01, seq.duration));

    if (seq.kind === 'intro') {
      const ePos = easeInOutCubic(t);
      const eLook = easeOutQuint(t);
      this._tmpPos.lerpVectors(seq.startPos, seq.endPos, ePos);
      this._tmpPos.y += Math.sin(t * Math.PI) * seq.arcLift;
      this._tmpLook.lerpVectors(seq.startLook, seq.endLook, eLook);
      camera.position.copy(this._tmpPos);
      camera.lookAt(this._tmpLook);

      if (!seq.hudRevealed && t >= 0.62) {
        seq.hudRevealed = true;
        if (seq.onHudReveal) seq.onHudReveal();
      }
      if (t >= 1) {
        const done = seq.onComplete;
        this.active = null;
        if (done) done();
      }
      return true;
    }

    if (seq.kind === 'boss_focus') {
      if (t < seq.inFrac) {
        const k = easeOutCubic(t / seq.inFrac);
        this._tmpPos.lerpVectors(seq.basePos, seq.focusPos, k);
        this._tmpLook.lerpVectors(seq.baseLook, seq.focusLook, k);
      } else if (t < seq.holdFrac) {
        const drift = Math.sin(((t - seq.inFrac) / (seq.holdFrac - seq.inFrac)) * Math.PI) * 0.45;
        this._tmpPos.copy(seq.focusPos);
        this._tmpPos.y -= drift;
        this._tmpLook.copy(seq.focusLook);
      } else {
        const k = easeInOutCubic((t - seq.holdFrac) / Math.max(0.01, 1 - seq.holdFrac));
        this._tmpPos.lerpVectors(seq.focusPos, seq.basePos, k);
        this._tmpLook.lerpVectors(seq.focusLook, seq.baseLook, k);
      }
      camera.position.copy(this._tmpPos);
      camera.lookAt(this._tmpLook);

      if (t >= 1) {
        const done = seq.onComplete;
        this.active = null;
        if (done) done();
      }
      return true;
    }

    if (seq.kind === 'victory_sweep') {
      const k = easeOutCubic(t);
      this._tmpPos.lerpVectors(seq.startPos, seq.endPos, k);
      this._tmpLook.lerpVectors(seq.startLook, seq.endLook, k);
      camera.position.copy(this._tmpPos);
      camera.lookAt(this._tmpLook);
      return true;
    }

    return false;
  }

  cancel() {
    this.active = null;
    this.victorySlowTimer = 0;
    this.victorySlowDur = 0;
    this._onVictoryReady = null;
  }
}

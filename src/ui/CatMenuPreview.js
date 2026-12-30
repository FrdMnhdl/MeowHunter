import * as THREE from 'three';
import { createCatModel } from '../game/models/EntityModels.js';
import { createCatAnimState, triggerMenuFlourish, updateCatNaturalAnimation } from '../game/systems/CatAnimator.js';

// Stage 15 Full-Body 3D Character Menu Preview Renderer
// Uses ONE shared WebGLRenderer to both:
// 1. Capture crisp full-body 3D thumbnails (cached per class+season) for all 4 Character Menu cards
// 2. Drive a live interactive 3D full-body hero stage with CatAnimator natural multi-state idle + selection flourish!

const CAMERA_FRAMING = {
  archer: { camPos: [0.86, 1.56, -4.18], lookAt: [0.02, 0.94, 0], modelRotY: 0.3 },
  knight: { camPos: [0.96, 1.62, -4.45], lookAt: [-0.04, 1.0, 0], modelRotY: 0.36 },
  mage: { camPos: [0.92, 1.68, -4.55], lookAt: [0.06, 1.08, 0], modelRotY: 0.3 },
  cannon: { camPos: [1.08, 1.64, -4.65], lookAt: [0.18, 0.86, 0], modelRotY: 0.42 },
};

const SEASON_BG = {
  1: { sky: 0x1e2c21, rim: 0x7ef2a6, ped: 0x454139 },
  2: { sky: 0x16293d, rim: 0x7ef4ff, ped: 0x4b5c6e },
  3: { sky: 0x301712, rim: 0xff8a36, ped: 0x3b2c2a },
  4: { sky: 0x151e38, rim: 0x9ef8ff, ped: 0x383f54 },
  5: { sky: 0x22142b, rim: 0xd87dff, ped: 0x33283b },
};

export class CatMenuPreview {
  constructor() {
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.stageRoot = null;
    this.pedestal = null;
    this.rimLight = null;
    this.activeModel = null;
    this.activeAnimState = null;
    this.activeClassId = 'archer';
    this.activeSeasonId = 1;
    this.hasFishSkill = false;
    this.thumbCache = new Map();
    this._raf = 0;
    this._lastTime = 0;
    this._elapsed = 0;
    this._camTargetPos = new THREE.Vector3(0.65, 1.38, -3.25);
    this._camLook = new THREE.Vector3(0, 0.95, 0);
    this._canvas = null;
    this._persistentCanvas = null;
    this._contextLost = false;
  }

  _disposeObject3D(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData?.sharedAsset) {
        // EntityModels shares cached geometries internally; avoid disposing sharedCache primitives,
        // only detach from scene cleanly.
      }
    });
  }

  _ensureScene() {
    if (this.scene) return;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1.5, 0.1, 30);

    const hemi = new THREE.HemisphereLight(0xfff5e0, 0x2b2420, 1.25);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.9);
    key.position.set(2.8, 4.6, -3.6);
    this.rimLight = new THREE.DirectionalLight(0x7ef2a6, 0.95);
    this.rimLight.position.set(-3.2, 2.8, 2.6);
    this.scene.add(hemi, key, this.rimLight);

    // Subtle stone display plinth + soft contact shadow disc beneath feet
    this.pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x454139, roughness: 0.82, metalness: 0.1 })
    );
    this.pedestal.position.set(0, -0.11, 0);
    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.19, 0.032, 6, 28).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.3, metalness: 0.78 })
    );
    pedRim.position.set(0, 0.0, 0);
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x090706, transparent: true, opacity: 0.36, depthWrite: false })
    );
    shadowDisc.position.set(0, 0.012, 0);
    this.scene.add(this.pedestal, pedRim, shadowDisc);

    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);
  }

  // Reuse ONE persistent canvas & ONE WebGLRenderer across the entire session so opening/closing
  // the character menu never leaks WebGL contexts or evicts the main battlefield canvas!
  _ensureRenderer(targetCanvasOrSlot) {
    this._ensureScene();
    if (!this._persistentCanvas) {
      this._persistentCanvas = document.createElement('canvas');
      this._persistentCanvas.id = 'cat-hero-3d-canvas';
      this._persistentCanvas.className = 'cat-hero-3d-canvas';
      this._persistentCanvas.setAttribute('aria-label', 'Pratinjau 3D tubuh penuh karakter kucing');
      this._persistentCanvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
        this._contextLost = true;
      });
      this._persistentCanvas.addEventListener('webglcontextrestored', () => {
        this._contextLost = false;
      });
    }

    if (targetCanvasOrSlot && targetCanvasOrSlot !== this._persistentCanvas) {
      if (targetCanvasOrSlot.tagName === 'CANVAS' && targetCanvasOrSlot.parentNode) {
        targetCanvasOrSlot.parentNode.replaceChild(this._persistentCanvas, targetCanvasOrSlot);
      } else if (targetCanvasOrSlot.appendChild) {
        targetCanvasOrSlot.appendChild(this._persistentCanvas);
      }
    }
    this._canvas = this._persistentCanvas;

    if (!this.renderer) {
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: this._persistentCanvas,
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      } catch {
        this.renderer = null;
      }
    }
    return this.renderer;
  }

  _applySeasonLighting(seasonId) {
    const theme = SEASON_BG[seasonId] || SEASON_BG[1];
    if (this.rimLight) this.rimLight.color.setHex(theme.rim);
    if (this.pedestal) this.pedestal.material.color.setHex(theme.ped);
  }

  // Capture crisp full-body 3D snapshot for a class card (cached per class+season!)
  renderFullBodyThumb(classId, seasonId = 1) {
    const key = `${classId}_${seasonId}`;
    if (this.thumbCache.has(key)) return this.thumbCache.get(key);
    if (!this.renderer) return null;

    this._ensureScene();
    this._applySeasonLighting(seasonId);

    const prevModel = this.activeModel;
    if (prevModel) prevModel.root.visible = false;

    const tmpModel = createCatModel(classId, seasonId);
    const frame = CAMERA_FRAMING[classId] || CAMERA_FRAMING.archer;
    tmpModel.root.rotation.y = frame.modelRotY;
    tmpModel.root.position.set(classId === 'cannon' ? -0.14 : 0, 0, 0);
    this.stageRoot.add(tmpModel.root);

    const prevW = this._canvas.width;
    const prevH = this._canvas.height;
    this.renderer.setSize(168, 168, false);
    this.camera.aspect = 1;
    this.camera.position.set(...frame.camPos);
    this.camera.lookAt(...frame.lookAt);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    let dataUrl = null;
    try {
      dataUrl = this._canvas.toDataURL('image/png');
    } catch {
      dataUrl = null;
    }

    this.stageRoot.remove(tmpModel.root);
    if (prevModel) prevModel.root.visible = true;
    const pr = this.renderer.getPixelRatio() || 1;
    if (prevW > 0 && prevH > 0) {
      this.renderer.setSize(Math.round(prevW / pr), Math.round(prevH / pr), false);
    }

    if (dataUrl) this.thumbCache.set(key, dataUrl);
    return dataUrl;
  }

  mount(canvas, classId = 'archer', seasonId = 1, { level = 1, hasFishSkill = false } = {}) {
    if (!canvas) return;
    if (!this._ensureRenderer(canvas)) return;
    this.hasFishSkill = hasFishSkill;
    this.selectCat(classId, seasonId, { level, hasFishSkill, instant: true });
    this._startLoop();
  }

  selectCat(classId, seasonId = 1, { level = 1, hasFishSkill = false, instant = false } = {}) {
    this._ensureScene();
    this.activeClassId = classId;
    this.activeSeasonId = seasonId;
    this.hasFishSkill = hasFishSkill;
    this._applySeasonLighting(seasonId);

    if (this.activeModel) {
      this.stageRoot.remove(this.activeModel.root);
      this.activeModel = null;
    }

    const model = createCatModel(classId, seasonId);
    const frame = CAMERA_FRAMING[classId] || CAMERA_FRAMING.archer;
    model.root.rotation.y = frame.modelRotY;
    model.root.position.set(classId === 'cannon' ? -0.14 : 0, 0, 0);
    if (model.evoRing) {
      model.evoRing.visible = level >= 3;
      model.evoRing.scale.setScalar(level >= 5 ? 1.2 : 1.0);
    }
    this.stageRoot.add(model.root);
    this.activeModel = model;
    this.activeAnimState = createCatAnimState(classId, classId.charCodeAt(0) * 1.17);
    if (!instant) {
      triggerMenuFlourish(this.activeAnimState);
    }

    this._camTargetPos.set(...frame.camPos);
    this._camLook.set(...frame.lookAt);
    if (instant && this.camera) {
      this.camera.position.copy(this._camTargetPos);
      this.camera.lookAt(this._camLook);
    }
  }

  playFlourish() {
    if (this.activeAnimState) triggerMenuFlourish(this.activeAnimState);
  }

  _startLoop() {
    this.stop();
    this._lastTime = performance.now();
    const tick = (now) => {
      if (!this.renderer || this._contextLost || !this._canvas || !document.body.contains(this._canvas)) {
        this._raf = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
      this._lastTime = now;
      this._elapsed += dt;

      const rect = this._canvas.getBoundingClientRect();
      const cw = Math.max(160, Math.round(rect.width || 320));
      const ch = Math.max(140, Math.round(rect.height || 220));
      if (this._canvas.width !== cw || this._canvas.height !== ch) {
        this.renderer.setSize(cw, ch, false);
        this.camera.aspect = cw / ch;
        this.camera.updateProjectionMatrix();
      }

      try {
        if (this.activeModel && this.activeAnimState) {
          updateCatNaturalAnimation(this.activeModel, this.activeAnimState, dt, this._elapsed, {
            hasFishSkill: this.activeClassId === 'archer' && this.hasFishSkill,
            isMoving: false,
            isSwingingKnight: false,
            lowDetail: false,
            aimLocked: false,
          });
          // Gentle slow display turntable sway so weapon silhouette catches studio rim light naturally
          const frame = CAMERA_FRAMING[this.activeClassId] || CAMERA_FRAMING.archer;
          this.activeModel.root.rotation.y = frame.modelRotY + Math.sin(this._elapsed * 0.72) * 0.22;
        }

        this.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 7));
        this.camera.lookAt(this._camLook);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        console.warn('[CatMenuPreview] render error:', err?.message || err);
        this._raf = 0;
        return;
      }
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  stop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }
}

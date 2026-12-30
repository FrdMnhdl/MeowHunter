import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { TREE_WIND_CONFIG } from '../config/animationConfig.js';

// Stage 8 Unified CC0 3D Asset & PBR Texture Library:
// - GLTFLoader + MeshoptDecoder + HDRLoader + WebP PBR texture caching
// - Automatic bounding-box normalization (bottom strictly at y=0, centered XZ)
// - Multi-primitive InstancedMesh extraction for 100+ real GLB trees/rocks/props in ~2-3 draw calls
// - SkeletonUtils.clone + semantic AnimationMixer controller for rigged animated GLB enemies
// - Graceful fallback if any asset fails to load

const BASE = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');

const CORE_MODELS = [
  // Forest / Core nature
  'env/tree_oak_1',
  'env/tree_oak_2',
  'env/tree_oak_3',
  'env/tree_pine_1',
  'env/tree_pine_2',
  'env/tree_birch_1',
  'env/tree_willow_1',
  'env/bush_1',
  'env/bush_2',
  'env/rock_moss_1',
  'env/rock_moss_2',
  'env/rock_moss_3',
  'env/rock_1',
  'env/rock_2',
  'env/stump_moss',
  'env/log_moss',
  'env/flowers',
  'env/plant_1',
  'env/plant_2',
  'env/grass_clump',
  'env/lilypad',
  // Fantasy Village & Castle Architecture
  'props/fence',
  'props/cart',
  'props/barrel',
  'props/crate',
  'props/well',
  'props/bonfire_lit',
  'props/target_arrows',
  'props/dummy',
  'props/watchtower',
  'props/mountain_single',
  'castle/pointy_tower',
  'castle/square_tower',
  'castle/small_tower',
  'castle/wall_bricks',
  'castle/wall_entrance',
  'castle/bridge',
  'castle/banner_medieval',
  'castle/pillar_decorated',
  'castle/rubble_large',
  'castle/torch_mounted',
  'castle/torch_lit',
  'castle/chest_gold',
  'castle/banner_blue',
  'castle/banner_red',
  'castle/banner_green',
  'castle/banner_yellow',
  // Cat Warrior Medieval Weapons
  'weapons/bow_wooden',
  'weapons/bow_golden',
  'weapons/sword_golden',
  'weapons/shield_heater',
  'weapons/shield_celtic',
  'weapons/arrow',
  // Rigged Animated Enemies & Bosses
  'enemies/slime',
  'enemies/bat',
  'enemies/dragon',
  'enemies/spider',
  'enemies/wasp',
  'enemies/knight_enemy',
  'enemies/skeleton_warrior',
  'enemies/skeleton_mage',
  'enemies/skeleton_rogue',
  'enemies/skeleton_minion',
];

const SEASON_EXTRA_MODELS = [
  'env/tree_snow_pine_1',
  'env/tree_snow_pine_2',
  'env/tree_snow_oak_1',
  'env/bush_snow_1',
  'env/rock_snow_1',
  'env/rock_snow_2',
  'env/stump_snow',
  'env/log_snow',
  'env/tree_dead_1',
  'env/tree_dead_2',
  'env/tree_autumn_1',
];

const PBR_SETS = ['grass', 'cobble', 'castle_stone', 'wood_plank', 'snow', 'volcanic'];

function isFoliageMaterialName(name = '') {
  return /green|leaf|leaves|foliage|orange|berry|flower|plant|grass/i.test(name);
}

function tuneStylizedMaterial(mat, opts = {}) {
  if (!mat || !mat.isMaterial) return mat;
  const out = mat.clone();
  const n = (out.name || '').toLowerCase();

  // Eliminate flat plastic look: calibrate physical roughness & subtle roughness variance per material class
  if (out.isMeshStandardMaterial || out.isMeshPhysicalMaterial) {
    if (/gold|brass|metal|armor|blade|sword|shield|iron/i.test(n)) {
      out.roughness = opts.roughnessOverride ?? Math.min(0.42, Math.max(0.24, out.roughness || 0.34));
      out.metalness = Math.max(0.62, out.metalness || 0.72);
    } else if (/rock|stone|brick|wall|rubble|pillar|slate/i.test(n)) {
      out.roughness = opts.roughnessOverride ?? 0.88;
      out.metalness = 0.04;
    } else if (/wood|bark|trunk|plank|log|stump|fence|crate|barrel/i.test(n)) {
      out.roughness = opts.roughnessOverride ?? 0.85;
      out.metalness = 0.03;
    } else if (/snow|ice|frost/i.test(n)) {
      out.roughness = opts.roughnessOverride ?? 0.56;
      out.metalness = 0.06;
    } else if (isFoliageMaterialName(n)) {
      out.roughness = opts.roughnessOverride ?? 0.78;
      out.metalness = 0.0;
    } else {
      out.roughness = opts.roughnessOverride ?? Math.max(0.55, out.roughness ?? 0.74);
      out.metalness = Math.min(0.25, out.metalness ?? 0.05);
    }

    if (opts.tintColor !== undefined && out.color) {
      const tint = new THREE.Color(opts.tintColor);
      out.color.lerp(tint, opts.tintStrength ?? 0.45);
    }
    if (opts.multiplyColor !== undefined && out.color) {
      out.color.multiply(new THREE.Color(opts.multiplyColor));
    }
    if (opts.colorOverrides) {
      for (const [pattern, hex] of Object.entries(opts.colorOverrides)) {
        if (new RegExp(pattern, 'i').test(n)) {
          out.color.set(hex);
          break;
        }
      }
    }
    if (opts.flatShading !== undefined) {
      out.flatShading = opts.flatShading;
    }
    if (opts.emissiveHex !== undefined && /glow|fire|flame|ember|eye|crystal/i.test(n)) {
      out.emissive = new THREE.Color(opts.emissiveHex);
      out.emissiveIntensity = opts.emissiveIntensity ?? 1.4;
    }
    out.needsUpdate = true;
  }
  return out;
}

// Unified Tree/Plant Cantilever Wind Shader:
// Applies the EXACT SAME root-locked bending curve to BOTH trunk/bark and foliage sub-meshes
// so canopies and branches NEVER detach from the trunk! Height-dependent stiffness makes
// large trees sway steadier than saplings, with only an ultra-tiny cohesive leaf micro-flutter.
function injectUnifiedTreeWindShader(material, windUniforms, swayStrength = TREE_WIND_CONFIG.defaultSwayStrength, isFoliage = false) {
  if (!windUniforms) return;
  const microAmp = isFoliage ? TREE_WIND_CONFIG.foliageMicroFlutter : 0.0;
  const bendExp = TREE_WIND_CONFIG.bendExponent.toFixed(2);
  const gSpeed = TREE_WIND_CONFIG.gustSpeed.toFixed(2);
  const g2Speed = TREE_WIND_CONFIG.gustSecondarySpeed.toFixed(2);
  const refH = TREE_WIND_CONFIG.refHeight.toFixed(2);
  const minStiff = TREE_WIND_CONFIG.minHeightStiffness.toFixed(2);
  const maxStiff = TREE_WIND_CONFIG.maxHeightStiffness.toFixed(2);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindAmp = windUniforms.uWindAmp;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uWindAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 wpInst = vec3(0.0);
        float instScaleY = ${refH};
        #ifdef USE_INSTANCING
          wpInst = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          instScaleY = length(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]));
        #endif
        float hNorm = clamp(transformed.y, 0.0, 1.0);
        // Root vertices near y=0 stay 100% anchored; upper trunk & canopy share identical cantilever curve!
        float bend = pow(hNorm, ${bendExp});
        float stiff = clamp(${refH} / max(2.2, instScaleY), ${minStiff}, ${maxStiff});
        float phase = uWindTime * ${gSpeed} * (0.85 + 0.15 * stiff) + wpInst.x * 0.24 + wpInst.z * 0.19;
        float gustX = sin(phase) * 0.72 + sin(phase * ${g2Speed} + 1.1) * 0.28;
        float gustZ = cos(phase * 0.82 + 0.6) * 0.62;
        float bendDisp = bend * ${swayStrength.toFixed(4)} * stiff * uWindAmp;
        transformed.x += gustX * bendDisp;
        transformed.z += gustZ * bendDisp * 0.65;
        // Preserve arc length slightly so crown dips naturally instead of stretching vertically
        transformed.y -= (gustX * gustX + gustZ * gustZ) * bendDisp * bendDisp * 0.35;
        ${
          microAmp > 0
            ? `float leafMask = smoothstep(0.32, 0.95, hNorm);
        float flutter = sin(uWindTime * 3.8 + wpInst.x * 0.5 + transformed.x * 4.0 + transformed.z * 4.0);
        transformed.x += flutter * ${microAmp.toFixed(4)} * leafMask * uWindAmp;`
            : ''
        }`
      );
  };
  material.customProgramCacheKey = () => `tree-wind-unified-${swayStrength.toFixed(3)}-${isFoliage ? 'leaf' : 'wood'}`;
}

// Extract normalized sub-mesh geometries (baked with each child's local node transform!)
// Normalized so height === 1.0, bottom sits at y === 0, and XZ is centered at (0, 0).
function bakeNormalizedSubmeshes(sceneRoot) {
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  if (box.isEmpty()) return [];

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const normScale = 1 / Math.max(0.0001, size.y);
  const normMat = new THREE.Matrix4()
    .makeScale(normScale, normScale, normScale)
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

  const parts = [];
  sceneRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    const bakedGeo = child.geometry.clone();
    const worldMat = new THREE.Matrix4().multiplyMatrices(normMat, child.matrixWorld);
    bakedGeo.applyMatrix4(worldMat);
    bakedGeo.computeBoundingSphere();
    bakedGeo.computeBoundingBox();
    bakedGeo.userData.sharedAsset = true;

    const mat = Array.isArray(child.material) ? child.material[0] : child.material;
    parts.push({
      geometry: bakedGeo,
      material: mat,
      name: child.name || '',
      matName: mat?.name || '',
    });
  });

  return parts;
}

class AssetLibraryImpl {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    this.texLoader = new THREE.TextureLoader();
    this.hdrLoader = new HDRLoader();

    this.models = new Map(); // key -> { gltf, box, size, center, minY, parts }
    this.textures = new Map(); // setName -> { map, normalMap, roughnessMap }
    this.hdri = null;
    this.ready = false;
    this._corePromise = null;
    this._extraPromise = null;
    this._maxAniso = 4;
  }

  hasModel(key) {
    return this.models.has(key);
  }

  hasTextureSet(name) {
    return this.textures.has(name);
  }

  async _loadGlb(key) {
    if (this.models.has(key)) return this.models.get(key);
    const url = `${BASE}assets/models/${key}.glb`;
    const gltf = await this.gltfLoader.loadAsync(url);
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const record = {
      key,
      gltf,
      box,
      size,
      center,
      minY: box.min.y,
      parts: null, // lazily baked for instanced static meshes
    };
    this.models.set(key, record);
    return record;
  }

  async _loadPbrSet(name) {
    if (this.textures.has(name)) return this.textures.get(name);
    const loadTex = async (suffix, isColor) => {
      const t = await this.texLoader.loadAsync(`${BASE}assets/textures/${name}_${suffix}.webp`);
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = this._maxAniso;
      t.userData.sharedAsset = true;
      return t;
    };
    const [map, normalMap, roughnessMap] = await Promise.all([
      loadTex('diff', true),
      loadTex('nor', false),
      loadTex('rough', false),
    ]);
    const set = { map, normalMap, roughnessMap };
    this.textures.set(name, set);
    return set;
  }

  async _loadHdri() {
    if (this.hdri) return this.hdri;
    const hdr = await this.hdrLoader.loadAsync(`${BASE}assets/hdri/meadow_sky_1k.hdr`);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    hdr.userData.sharedAsset = true;
    this.hdri = hdr;
    return hdr;
  }

  preloadCore(renderer, onProgress = null) {
    if (this._corePromise) return this._corePromise;
    if (renderer) {
      this._maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }

    const totalTasks = CORE_MODELS.length + PBR_SETS.length + 1;
    let completed = 0;
    const tickProgress = (label) => {
      completed++;
      if (onProgress) onProgress(Math.min(1, completed / totalTasks), label);
    };

    this._corePromise = (async () => {
      // Load PBR textures + HDRI + GLB models in controlled concurrent batches
      const tasks = [
        ...PBR_SETS.map((name) => () =>
          this._loadPbrSet(name)
            .catch((e) => console.warn(`[AssetLibrary] texture ${name}:`, e?.message || e))
            .finally(() => tickProgress(`Tekstur ${name}`))
        ),
        () =>
          this._loadHdri()
            .catch((e) => console.warn('[AssetLibrary] HDRI:', e?.message || e))
            .finally(() => tickProgress('Pencahayaan Langit')),
        ...CORE_MODELS.map((key) => () =>
          this._loadGlb(key)
            .catch((e) => console.warn(`[AssetLibrary] model ${key}:`, e?.message || e))
            .finally(() => tickProgress('Model 3D'))
        ),
      ];

      const CONCURRENCY = 10;
      let cursor = 0;
      const worker = async () => {
        while (cursor < tasks.length) {
          const idx = cursor++;
          await tasks[idx]();
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
      this.ready = true;

      // Kick off background lazy preload of Season 2-5 seasonal nature models
      this.preloadSeasonExtras();
      return this;
    })();

    return this._corePromise;
  }

  preloadSeasonExtras() {
    if (this._extraPromise) return this._extraPromise;
    this._extraPromise = Promise.all(
      SEASON_EXTRA_MODELS.map((key) =>
        this._loadGlb(key).catch((e) => console.warn(`[AssetLibrary] extra ${key}:`, e?.message || e))
      )
    );
    return this._extraPromise;
  }

  setAnisotropy(aniso) {
    this._maxAniso = Math.max(1, Math.min(8, aniso || 4));
    for (const set of this.textures.values()) {
      set.map.anisotropy = this._maxAniso;
      set.normalMap.anisotropy = this._maxAniso;
      set.roughnessMap.anisotropy = this._maxAniso;
    }
  }

  // Returns a cloned texture set sharing underlying ImageBitmaps with custom repeat tiling
  getPbrTextures(name, repeatX = 1, repeatY = 1) {
    const base = this.textures.get(name);
    if (!base) return null;
    const cloneWithRepeat = (src) => {
      const t = src.clone();
      t.repeat.set(repeatX, repeatY);
      t.userData.sharedAsset = true;
      t.needsUpdate = true;
      return t;
    };
    return {
      map: cloneWithRepeat(base.map),
      normalMap: cloneWithRepeat(base.normalMap),
      roughnessMap: cloneWithRepeat(base.roughnessMap),
    };
  }

  // Create a single normalized static GLB instance whose base sits cleanly at y = 0
  // fitAxis: 'y' (default for upright trees/towers/characters) or 'max' (for flat/horizontal weapons, arrows, lilypads, logs)
  instantiateStatic(key, targetSize = 2.0, opts = {}) {
    const rec = this.models.get(key);
    if (!rec) return null;

    const wrapper = new THREE.Group();
    const clone = rec.gltf.scene.clone(true);

    const refDim = opts.fitAxis === 'max'
      ? Math.max(0.0001, rec.size.x, rec.size.y, rec.size.z)
      : Math.max(0.0001, rec.size.y);
    const scale = targetSize / refDim;
    clone.scale.multiplyScalar(scale);
    clone.position.set(
      -rec.center.x * scale,
      -rec.minY * scale,
      -rec.center.z * scale
    );

    clone.traverse((child) => {
      if (!child.isMesh) return;
      if (child.geometry) child.geometry.userData.sharedAsset = true;
      child.castShadow = opts.castShadow ?? true;
      child.receiveShadow = opts.receiveShadow ?? true;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => tuneStylizedMaterial(m, opts));
      } else {
        child.material = tuneStylizedMaterial(child.material, opts);
      }
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m) {
          for (const val of Object.values(m)) {
            if (val && val.isTexture) val.userData.sharedAsset = true;
          }
        }
      }
      if (opts.windUniforms && !opts.disableWind) {
        const isLeaf = isFoliageMaterialName(child.material?.name);
        injectUnifiedTreeWindShader(child.material, opts.windUniforms, opts.swayStrength ?? TREE_WIND_CONFIG.defaultSwayStrength, isLeaf);
      }
    });

    wrapper.add(clone);
    return wrapper;
  }

  // Batch N instances of a multi-material static GLB into 1 InstancedMesh per sub-material (ultra-low draw calls!)
  // transforms: array of { x, y, z, rotY, scale, colorHex? }
  // opts.fitAxis === 'max' rescales horizontal/flat assets (lilypads, logs) by max(x,y,z) instead of tiny Y thickness!
  createInstancedGroup(key, transforms, opts = {}) {
    const rec = this.models.get(key);
    if (!rec || !transforms || transforms.length === 0) return null;

    if (!rec.parts) {
      rec.parts = bakeNormalizedSubmeshes(rec.gltf.scene);
    }
    if (rec.parts.length === 0) return null;

    const maxToYRatio = opts.fitAxis === 'max'
      ? Math.max(0.0001, rec.size.y) / Math.max(0.0001, rec.size.x, rec.size.y, rec.size.z)
      : 1.0;

    const group = new THREE.Group();
    group.name = `instanced-${key}`;
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    for (const part of rec.parts) {
      if (part.geometry) part.geometry.userData.sharedAsset = true;
      const mat = tuneStylizedMaterial(part.material, opts);
      if (mat) {
        for (const val of Object.values(mat)) {
          if (val && val.isTexture) val.userData.sharedAsset = true;
        }
      }
      const foliage = isFoliageMaterialName(part.matName);
      // Apply the SAME cantilever bend to BOTH trunk/wood AND foliage sub-meshes so leaves never separate from trunks!
      if (opts.windUniforms && !opts.disableWind) {
        injectUnifiedTreeWindShader(mat, opts.windUniforms, opts.swayStrength ?? TREE_WIND_CONFIG.defaultSwayStrength, foliage);
      }

      const inst = new THREE.InstancedMesh(part.geometry, mat, transforms.length);
      inst.castShadow = opts.castShadow ?? true;
      inst.receiveShadow = opts.receiveShadow ?? true;

      const hasAnyTint = transforms.some((tf) => tf.tint !== undefined);
      const allowPerInstanceTint =
        hasAnyTint &&
        opts.perInstanceColor !== false &&
        (foliage || /rock|stone|snow|wood/i.test(part.matName || ''));

      for (let i = 0; i < transforms.length; i++) {
        const tf = transforms[i];
        dummy.position.set(tf.x, tf.y ?? 0, tf.z);
        dummy.rotation.set(tf.rotX || 0, tf.rotY || 0, tf.rotZ || 0);
        const sy = (tf.scale ?? 1) * maxToYRatio;
        const sx = (tf.scaleX ?? (tf.scale ?? 1)) * maxToYRatio;
        const sz = (tf.scaleZ ?? (tf.scale ?? 1)) * maxToYRatio;
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        if (allowPerInstanceTint) {
          tmpColor.setHex(tf.tint !== undefined ? tf.tint : 0xffffff);
          inst.setColorAt(i, tmpColor);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }

    return group;
  }

  // Instantiate a rigged, animated GLB enemy using SkeletonUtils.clone() + semantic AnimationMixer!
  instantiateRigged(key, targetHeight = 1.6, opts = {}) {
    const rec = this.models.get(key);
    if (!rec) return null;

    const root = new THREE.Group();
    const rigHolder = new THREE.Group();
    const clone = SkeletonUtils.clone(rec.gltf.scene);

    const scale = targetHeight / Math.max(0.0001, rec.size.y);
    clone.scale.multiplyScalar(scale);
    clone.position.set(
      -rec.center.x * scale,
      -rec.minY * scale,
      -rec.center.z * scale
    );
    if (opts.facingYaw) {
      clone.rotation.y += opts.facingYaw;
    }

    let shadowMeshes = 0;
    clone.traverse((child) => {
      if (!child.isMesh) return;
      const vertCount = child.geometry?.attributes?.position?.count || 0;
      // Only main body/limb meshes cast shadows (skips tiny eye/pouch/buckle submeshes to cut combat shadow draw calls ~60%!)
      child.castShadow = (opts.castShadow ?? true) && (shadowMeshes < 2 || vertCount >= 420);
      if (child.castShadow) shadowMeshes++;
      child.receiveShadow = opts.receiveShadow ?? true;
      child.frustumCulled = false; // Skinned bounding boxes deform with bones
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => tuneStylizedMaterial(m, opts));
      } else {
        child.material = tuneStylizedMaterial(child.material, opts);
      }
    });

    rigHolder.add(clone);
    root.add(rigHolder);

    // Wire AnimationMixer + semantic action map (idle, walk, attack, hit, death)
    const mixer = new THREE.AnimationMixer(clone);
    const clips = rec.gltf.animations || [];
    const findClip = (patterns) => {
      for (const re of patterns) {
        const match = clips.find((c) => re.test(c.name));
        if (match) return match;
      }
      return null;
    };

    const attackPatterns =
      opts.attackStyle === 'ranged'
        ? [/ranged_shoot/i, /spellcast_shoot/i, /attack2/i, /attack/i, /chop/i]
        : opts.attackStyle === 'magic'
          ? [/spellcast_shoot/i, /attack2/i, /ranged_shoot/i, /attack/i, /chop/i]
          : [/1h_melee_attack_chop/i, /run_swordattack/i, /spider_attack/i, /wasp_attack/i, /attack2/i, /attack/i, /chop/i];

    const semanticClips = {
      idle: findClip([/^idle$/i, /spider_idle/i, /wasp_flying/i, /idle/i]),
      walk: findClip([/^walking_a$/i, /^running_a$/i, /spider_walk/i, /wasp_flying/i, /walking/i, /run$/i, /^idle$/i]),
      attack: findClip(attackPatterns),
      hit: findClip([/^hit_a$/i, /_hit$/i, /hit/i]),
      death: findClip([/^death_a$/i, /spider_death/i, /wasp_death/i, /death/i]),
    };

    const actions = {};
    for (const [k, clip] of Object.entries(semanticClips)) {
      if (!clip) continue;
      const act = mixer.clipAction(clip);
      if (k === 'death' || k === 'hit' || k === 'attack') {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = k === 'death';
      } else {
        act.setLoop(THREE.LoopRepeat, Infinity);
      }
      actions[k] = act;
    }

    let currentState = null;
    const playState = (stateName, fadeSec = 0.14, speed = 1.0) => {
      const next = actions[stateName] || actions.walk || actions.idle;
      if (!next) return;
      if (currentState === stateName && (stateName === 'walk' || stateName === 'idle')) {
        next.timeScale = speed;
        return;
      }
      const prev = currentState ? actions[currentState] : null;
      currentState = stateName;
      next.reset();
      next.timeScale = speed;
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev && prev !== next) {
        prev.crossFadeTo(next, fadeSec, false);
      }
      next.play();
    };

    // Start smoothly in walk/idle cycle
    playState('walk', 0, 1.0);

    return {
      root,
      rigHolder,
      mixer,
      actions,
      playState,
      resetPose() {
        currentState = null;
        mixer.stopAllAction();
        playState('walk', 0, 1.0);
      },
    };
  }
}

export const AssetLibrary = new AssetLibraryImpl();

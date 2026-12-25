import * as THREE from 'three';
import { getLevelConfig } from '../data/levelConfigs.js';
import {
  createBattlefieldTextures,
  createCastleStoneTexture,
  createRockDetailMaps,
  createRoofTileTexture,
  createWoodTexture,
} from '../utils/textures.js';
import {
  batchGroupByMaterial,
  createFlowerClusterGeometry,
  createGnarledTrunkGeometry,
  createGrassTuftGeometry,
  createLayeredPineGeometry,
  createOakCrownGeometry,
  createSculptedCatCrest,
  createSculptedRockGeometries,
} from './StylizedGeometry.js';

// Stage 6 Stylized 3D Fantasy Environment & Storybook Cat Castle Builder:
// - Full Sobel PBR textures (albedo + normalMap + roughnessMap) with adaptive resolution
// - Sculpted meadow terrain, riverbank stone curbs, cobblestone approach, waterfall bends
// - Upgraded stylized water/ice/lava/moon/void shader with Voronoi caustics & bridge-pier eddies
// - Multi-species instanced trees (broadleaf oaks + scalloped pines + biome flora), 3 sculpted rock variants
// - GPU vertex-shader wind-swaying 5-blade grass tufts (zero per-frame CPU matrix updates!)
// - Environmental storytelling props (lantern posts, fallen logs, mossy stumps, stone ruins, butterflies)
// - Detailed storybook Cat Castle (arched portcullis, sculpted 3D Cat Guardian relief, drawbridge chains & piers,
//   leaded-glass framed windows, corner quoins, fluttering pennants) preserving all gameplay coordinates & collapse!

export function buildEnvironment(scene, renderer, quality = 'high', levelId = 1) {
  const cfg = getLevelConfig(levelId);
  const envCfg = cfg.env;
  const style = cfg.castleStyle || 'kingdom';

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texResGround = quality === 'low' ? 512 : 1024;
  const texResDetail = quality === 'low' ? 256 : 512;

  const envRoot = new THREE.Group();
  envRoot.name = `level-env-${cfg.id}`;
  scene.add(envRoot);

  const animatedBanners = [];
  const animatedTorches = [];
  const animatedOrnaments = [];
  const animatedButterflies = [];
  const waterfallUniforms = { uTime: { value: 0 } };
  const windUniforms = { uWindTime: { value: 0 }, uWindAmp: { value: quality === 'low' ? 0.0 : 1.0 } };
  const obstacles = []; // { x, z, radius } for ground enemy obstacle avoidance

  // Deterministic PRNG per level/season so environment composition stays artistic & reproducible
  let rngState = (cfg.seasonId * 7919 + 1337) >>> 0;
  const rand = () => {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  // 1. Level-specific Sky backdrop + Atmospheric depth fog + Single-Sun Coherent PMREM IBL
  scene.background = new THREE.Color(envCfg.skyBg);
  scene.fog = new THREE.FogExp2(envCfg.fogColor, envCfg.fogDensity);

  const sunDirVec = new THREE.Vector3(22, 34, 18).normalize();
  const envScene = new THREE.Scene();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(envCfg.skyTop) },
        horizonColor: { value: new THREE.Color(envCfg.skyHorizon) },
        groundColor: { value: new THREE.Color(envCfg.skyGround) },
        sunColor: { value: new THREE.Color(envCfg.sunColor) },
        sunDir: { value: sunDirVec.clone() },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        varying vec3 vPos;
        void main() {
          float y = vPos.y;
          vec3 col = y > 0.0
            ? mix(horizonColor, topColor, pow(y, 0.52))
            : mix(horizonColor, groundColor, pow(-y, 0.42));
          float sunAmt = max(dot(vPos, sunDir), 0.0);
          col += sunColor * (pow(sunAmt, 48.0) * 1.65 + pow(sunAmt, 8.0) * 0.28);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(skyDome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  scene.environmentIntensity = Math.min(0.92, (envCfg.envIntensity || 0.65) + 0.14);
  skyDome.geometry.dispose();
  skyDome.material.dispose();
  pmrem.dispose();

  // 2. Calibrated 3-Point Stylized Fantasy Lighting (single-sun key + bounce hemisphere + crisp rim)
  const hemi = new THREE.HemisphereLight(envCfg.hemiSky, envCfg.hemiGround, envCfg.hemiIntensity * 1.05);
  envRoot.add(hemi);

  const sunLight = new THREE.DirectionalLight(envCfg.sunColor, envCfg.sunIntensity);
  sunLight.position.set(22, 34, 18);
  sunLight.target.position.set(0, 0, 2);
  sunLight.castShadow = quality !== 'low';
  const shadowRes = quality === 'high' ? 2048 : 1024;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.camera.near = 12;
  sunLight.shadow.camera.far = 76;
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.038;
  sunLight.shadow.radius = 2.6;
  sunLight.shadow.intensity = 0.78;
  envRoot.add(sunLight);
  envRoot.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(envCfg.rimColor, envCfg.rimIntensity * 1.08);
  rimLight.position.set(-20, 16, -26);
  envRoot.add(rimLight);

  // 3. Sculpted Stylized Battlefield Terrain (84x84 grid + Painterly Albedo/Normal/Roughness PBR maps)
  const { map: groundMap, normalMap: groundNormal, roughnessMap: groundRough } = createBattlefieldTextures(
    maxAniso,
    envCfg.terrainPalette,
    texResGround
  );
  const groundGeo = new THREE.PlaneGeometry(116, 116, 84, 84);
  groundGeo.rotateX(-Math.PI / 2);

  const terrainHeightAt = (x, z) => {
    let y = 0;
    const moatCenterZ = 9.4 + Math.sin(x * 0.14) * 0.7;
    const moatDist = Math.abs(z - moatCenterZ);
    if (moatDist < 2.55 && Math.abs(x) > 2.15 && Math.abs(x) < 42) {
      const t = 1 - moatDist / 2.55;
      y -= t * t * 1.28;
    }
    // Gentle organic hillside relief framing the outer battlefield (combat arena center stays clean & readable!)
    const edgeDist = Math.max(Math.abs(x) - 20.5, Math.abs(z + 1.5) - 21.5);
    if (edgeDist > 0) {
      const ridgeBoost = style === 'frost_citadel' || style === 'volcano_bastion' ? 1.5 : 1.08;
      const terraceWave = Math.sin(x * 0.19) * Math.cos(z * 0.17) * 0.85 + Math.sin(x * 0.08 - z * 0.09) * 0.65;
      y += Math.min(7.2, edgeDist * 0.25 * ridgeBoost) + terraceWave * Math.min(1, edgeDist / 5);
    } else if (moatDist >= 3.2 && z < 6.0 && Math.abs(x) > 5.5) {
      // Very subtle meadow contour undulations outside the central road so flat grass feels alive
      y += (Math.sin(x * 0.28 + z * 0.22) * 0.12 + Math.cos(x * 0.16 - z * 0.31) * 0.08);
    }
    return y;
  };

  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, terrainHeightAt(x, z));
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMap,
    normalMap: groundNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: groundRough,
    roughness: style === 'frost_citadel' ? 0.74 : 0.94,
    metalness: style === 'frost_citadel' ? 0.08 : 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'battlefield-ground';
  envRoot.add(ground);

  // 4. Upgraded Stylized Fantasy Moat Shader (Caustics, Bridge-Pier Eddies, Current Streaks & Shore Foam)
  const waterGeo = new THREE.PlaneGeometry(82, 4.6, 120, 18);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    wPos.setZ(i, wz + Math.sin(wx * 0.14) * 0.7);
  }
  waterGeo.computeVertexNormals();

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirVec.clone() },
    uSunColor: { value: new THREE.Color(envCfg.sunColor) },
    uSkyHorizon: { value: new THREE.Color(envCfg.skyHorizon) },
    uSkyZenith: { value: new THREE.Color(envCfg.skyTop) },
    uShallowColor: { value: new THREE.Color(envCfg.moat.shallow) },
    uDeepColor: { value: new THREE.Color(envCfg.moat.deep) },
    uFoamColor: { value: new THREE.Color(envCfg.moat.foam) },
    uGlow: { value: envCfg.moat.emissiveGlow },
    uBiomeMode: { value: style === 'volcano_bastion' ? 2.0 : style === 'frost_citadel' ? 1.0 : 0.0 },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vCrest;
      varying vec3 vWaveNormal;

      void evalWaves(vec2 xz, float t, out float h, out vec3 n, out float crest) {
        h = 0.0;
        vec3 nAcc = vec3(0.0);
        crest = 0.0;

        vec2 d0 = normalize(vec2(1.0, 0.22));
        vec2 d1 = normalize(vec2(0.84, -0.54));
        vec2 d2 = normalize(vec2(-0.62, 0.78));
        vec2 d3 = normalize(vec2(0.96, 0.28));

        float lam[4]; lam[0] = 3.6; lam[1] = 2.05; lam[2] = 1.3; lam[3] = 0.82;
        float amp[4]; amp[0] = 0.044; amp[1] = 0.028; amp[2] = 0.017; amp[3] = 0.01;
        float q[4];   q[0] = 0.45; q[1] = 0.42; q[2] = 0.35; q[3] = 0.3;
        vec2 dirs[4]; dirs[0] = d0; dirs[1] = d1; dirs[2] = d2; dirs[3] = d3;

        for (int i = 0; i < 4; i++) {
          float k = 6.283185 / lam[i];
          float w = sqrt(9.81 * k) * 0.74;
          float ph = k * dot(dirs[i], xz) - w * t;
          float s = sin(ph);
          float c = cos(ph);
          h += amp[i] * s;
          nAcc.x += dirs[i].x * k * amp[i] * c;
          nAcc.z += dirs[i].y * k * amp[i] * c;
          nAcc.y += q[i] * k * amp[i] * s;
          crest += max(0.0, s) * (amp[i] / 0.099);
        }
        n = normalize(vec3(-nAcc.x, 1.0 - nAcc.y, -nAcc.z));
      }

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float h;
        vec3 n;
        float crest;
        evalWaves(worldPos.xz, uTime, h, n, crest);
        worldPos.y += h;
        vWorldPos = worldPos.xyz;
        vWaveNormal = n;
        vCrest = crest;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform float uGlow;
      uniform float uBiomeMode;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vCrest;
      varying vec3 vWaveNormal;

      // Stylized cellular caustic interference pattern
      float causticPattern(vec2 p, float t) {
        float c1 = sin(p.x * 2.4 + t * 1.4 + sin(p.y * 2.1 - t * 1.1));
        float c2 = cos(p.x * 1.9 - t * 1.2 + cos(p.y * 2.7 + t * 1.5));
        return pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 4.0);
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float footprint = length(fwidth(vWorldPos.xz));
        float microFilter = 1.0 - smoothstep(0.02, 0.25, footprint * 2.2);

        // Directional flow drift from left to right along river channel
        vec2 flowUv = vWorldPos.xz - vec2(uTime * (uBiomeMode > 1.5 ? 0.35 : 0.85), 0.0);
        float r1 = sin(flowUv.x * 4.8 + flowUv.y * 2.9);
        float r2 = cos(flowUv.x * 3.4 - flowUv.y * 5.6 + uTime * 1.6);
        vec3 N = normalize(vWaveNormal + vec3(r1, 0.0, r2) * 0.085 * microFilter);

        float ndv = max(dot(N, V), 0.001);
        float F0 = uBiomeMode > 0.5 && uBiomeMode < 1.5 ? 0.06 : 0.024;
        float fresnel = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);

        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.35, 0.0, 1.0));

        float bankEdge = abs(vUv.y - 0.5) * 2.0;
        float estDepth = max(0.08, (1.0 - bankEdge * bankEdge) * 1.2);
        vec3 transmittance = exp(-vec3(0.72, 0.26, 0.21) * estDepth * 1.75);
        vec3 bedColor = mix(vec3(0.46, 0.42, 0.33), vec3(0.16, 0.28, 0.24), 0.5 + 0.5 * r1);

        // Crisp stylized sunlit caustics & flowing current ribbons
        float caust = causticPattern(flowUv * 0.72, uTime) * (1.0 - bankEdge * 0.65) * 0.42;
        float streak = smoothstep(0.78, 0.96, sin(flowUv.x * 1.35 + sin(flowUv.y * 2.5) * 1.4)) * (1.0 - bankEdge) * 0.16;
        vec3 bodyColor = mix(uDeepColor, uShallowColor, transmittance.g) + bedColor * transmittance * 0.36 + (caust + streak) * uSunColor;

        // Sun specular sparkle
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 150.0) * 1.45;

        // Shoreline lapping foam + bridge-pier whitewater eddies (around x = +-1.9)
        float shoreWave = sin(vWorldPos.x * 2.4 - uTime * 2.6) * 0.06;
        float shoreFoam = smoothstep(0.74, 0.96, bankEdge + shoreWave + vCrest * 0.12);
        float pierDist = min(abs(vWorldPos.x - 1.95), abs(vWorldPos.x + 1.95));
        float pierEddy = exp(-pierDist * pierDist * 1.4) * smoothstep(0.15, 0.75, 0.5 + 0.5 * sin(vWorldPos.z * 5.2 - uTime * 4.5)) * 0.78;
        float crestFoam = smoothstep(0.74, 0.96, vCrest) * 0.32;
        float foam = clamp(shoreFoam * 0.72 + pierEddy + crestFoam, 0.0, 1.0);

        // Volcanic magma crust contrast vs liquid water/ice (rich molten veins + dark basalt plates, zero white washout!)
        vec3 col = mix(bodyColor, skyRefl, clamp(fresnel * (1.15 - uGlow * 0.7), 0.06, 0.84)) + uSunColor * spec;
        if (uBiomeMode > 1.5) {
          float crackA = abs(sin(flowUv.x * 1.15 + sin(flowUv.y * 1.9 + uTime * 0.4) * 1.3));
          float crackB = abs(cos(flowUv.x * 0.85 - flowUv.y * 2.1 + uTime * 0.32));
          float vein = smoothstep(0.36, 0.04, min(crackA, crackB));
          float heatPulse = 0.78 + 0.22 * sin(uTime * 2.2 + flowUv.x * 1.4);
          vec3 basaltCrust = vec3(0.11, 0.055, 0.055);
          vec3 magmaRed = vec3(0.76, 0.16, 0.03);
          vec3 magmaHot = vec3(1.12, 0.56, 0.12);
          col = mix(basaltCrust, magmaRed, smoothstep(0.15, 0.65, 1.0 - crackA * crackB));
          col = mix(col, magmaHot * heatPulse, clamp(vein * 0.88 + pierEddy * 0.45, 0.0, 1.0));
          col = mix(col, vec3(0.22, 0.09, 0.06), smoothstep(0.82, 1.0, bankEdge) * 0.65);
        } else {
          col = mix(col, uFoamColor, foam * 0.78);
          col += uShallowColor * uGlow * (0.55 + 0.45 * vCrest);
        }

        float alpha = smoothstep(1.0, 0.84, bankEdge) * (uBiomeMode > 1.5 ? 0.98 : 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const moatWater = new THREE.Mesh(waterGeo, waterMat);
  moatWater.position.set(0, -0.22, 9.4);
  moatWater.renderOrder = 2;
  envRoot.add(moatWater);

  // 5. Full Sobel PBR Materials for Cat Castle & Stonework
  const stoneTex = createCastleStoneTexture(maxAniso, texResDetail);
  const roofTex = createRoofTileTexture(maxAniso, texResDetail);
  const woodTex = createWoodTexture(maxAniso, texResDetail);
  const rockMaps = createRockDetailMaps(maxAniso);

  const castlePalette = {
    kingdom: {
      stone: 0xffffff, trim: 0xebe0cc, dark: 0x72695e, floor: 0xc2ae93,
      roof: 0xffffff, tile: 0x304a63, gold: 0xf0be4a, banner: 0xb82934,
      winCol: 0xffe6a8, winEm: 0xffb444, bridge: 0xc4a482, rail: 0xb6ab9a, bush: 0x3b7d42,
      rockTop: 0x5c8c42,
    },
    frost_citadel: {
      stone: 0xd9ecfa, trim: 0xf2f9ff, dark: 0x5c7c96, floor: 0xb5d4e8,
      roof: 0x62d0f5, tile: 0x26658c, gold: 0xaef4ff, banner: 0x2578b8,
      winCol: 0xbcf6ff, winEm: 0x45d6ff, bridge: 0x99b8cf, rail: 0xd0e6f5, bush: 0x62b8c9,
      rockTop: 0xe6f5ff,
    },
    volcano_bastion: {
      stone: 0x52464a, trim: 0x736166, dark: 0x2b2326, floor: 0x5e4d4b,
      roof: 0x942f20, tile: 0x471d18, gold: 0xff9238, banner: 0xd93a1a,
      winCol: 0xffb44c, winEm: 0xff5514, bridge: 0x4b4044, rail: 0x735952, bush: 0xb8471c,
      rockTop: 0x9e3b1b,
    },
    moonveil_sanctuary: {
      stone: 0xb2c0dc, trim: 0xdce7ff, dark: 0x465475, floor: 0x8299bd,
      roof: 0x389499, tile: 0x1e4c63, gold: 0x7ef6e8, banner: 0x5a3da8,
      winCol: 0x9efcf0, winEm: 0x46e6d6, bridge: 0x7c8db0, rail: 0xb8c8e8, bush: 0x38b8a8,
      rockTop: 0x3ab8a6,
    },
    shadowclaw_keep: {
      stone: 0x524863, trim: 0x75668f, dark: 0x281f36, floor: 0x5c4f70,
      roof: 0x612878, tile: 0x321445, gold: 0xd882ff, banner: 0x9e1b5c,
      winCol: 0xff85c8, winEm: 0xc43dff, bridge: 0x473d57, rail: 0x73638c, bush: 0x783ca1,
      rockTop: 0x69348f,
    },
  }[style];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: stoneTex.roughnessMap,
    color: castlePalette.stone,
    roughness: style === 'frost_citadel' ? 0.56 : 0.86,
    metalness: style === 'volcano_bastion' ? 0.2 : 0.05,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: castlePalette.trim,
    roughness: style === 'frost_citadel' ? 0.48 : 0.72,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: roofTex.roughnessMap,
    color: castlePalette.roof,
    roughness: style === 'frost_citadel' ? 0.36 : 0.62,
    metalness: style === 'frost_citadel' ? 0.24 : 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: castlePalette.gold,
    emissive: style === 'moonveil_sanctuary' || style === 'shadowclaw_keep' ? new THREE.Color(castlePalette.gold) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' || style === 'shadowclaw_keep' ? 0.35 : 0,
    roughness: 0.25,
    metalness: 0.84,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    normalMap: woodTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: woodTex.roughnessMap,
    color: style === 'volcano_bastion' ? 0x6b4c45 : 0xffffff,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b404a,
    roughness: 0.38,
    metalness: 0.84,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: castlePalette.winCol,
    emissive: new THREE.Color(castlePalette.winEm),
    emissiveIntensity: 1.55,
    roughness: 0.18,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: castlePalette.banner,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: castlePalette.dark,
    roughness: 0.84,
    metalness: 0.08,
  });
  const warmFloorMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: stoneTex.roughnessMap,
    color: castlePalette.floor,
    roughness: 0.84,
    metalness: 0.05,
  });
  const royalTileMat = new THREE.MeshStandardMaterial({
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    color: castlePalette.tile,
    roughness: 0.52,
    metalness: 0.22,
  });
  const bushMat = new THREE.MeshStandardMaterial({
    color: castlePalette.bush,
    emissive: style === 'moonveil_sanctuary' || style === 'volcano_bastion' ? new THREE.Color(castlePalette.bush) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' ? 0.5 : style === 'volcano_bastion' ? 0.38 : 0,
    roughness: 0.78,
  });

  // 5B. Carved Stone Riverbank Embankment Curbs & Outer Waterfall Cascades (frames moat cleanly!)
  const curbGeo = new THREE.BoxGeometry(2.4, 0.48, 0.56);
  const curbPositions = [];
  for (let x = -22; x <= 22; x += 2.3) {
    if (Math.abs(x) < 2.9) continue; // Keep drawbridge opening clear
    const waveZ = Math.sin(x * 0.14) * 0.7;
    curbPositions.push({ x, z: 7.25 + waveZ, rot: -Math.cos(x * 0.14) * 0.1 });
    if (Math.abs(x) > 12.6) {
      curbPositions.push({ x, z: 11.45 + waveZ, rot: -Math.cos(x * 0.14) * 0.1 });
    }
  }
  const curbInst = new THREE.InstancedMesh(curbGeo, darkStoneMat, curbPositions.length);
  curbInst.receiveShadow = true;
  curbInst.castShadow = quality === 'high';
  const dummy = new THREE.Object3D();
  curbPositions.forEach((cp, i) => {
    dummy.position.set(cp.x, 0.02, cp.z);
    dummy.rotation.set(0, cp.rot, 0);
    dummy.scale.set(1, 0.85 + (i % 3) * 0.12, 1);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  });
  envRoot.add(curbInst);

  // Twin Mini Waterfall Cascade Outcrops at outer hillside river entry bends (x = ±23.8)
  const waterfallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: waterfallUniforms.uTime,
      uWaterCol: { value: new THREE.Color(envCfg.moat.shallow) },
      uFoamCol: { value: new THREE.Color(envCfg.moat.foam) },
      uGlow: { value: envCfg.moat.emissiveGlow },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterCol;
      uniform vec3 uFoamCol;
      uniform float uGlow;
      varying vec2 vUv;
      void main() {
        float flow = sin(vUv.y * 14.0 + uTime * 6.5 + sin(vUv.x * 9.0) * 1.1) * 0.5 + 0.5;
        float mist = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float splash = smoothstep(0.28, 0.0, vUv.y);
        vec3 col = mix(uWaterCol, uFoamCol, clamp(flow * 0.55 + splash * 0.75, 0.0, 1.0));
        col += uWaterCol * uGlow * 0.6;
        gl_FragColor = vec4(col, (0.62 + splash * 0.3) * mist);
      }
    `,
  });
  for (const side of [-1, 1]) {
    const wfGroup = new THREE.Group();
    const wx = side * 24.0;
    const wz = 9.4 + Math.sin(wx * 0.14) * 0.7;
    wfGroup.position.set(wx, 0, wz);
    const cliffRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), darkStoneMat);
    cliffRock.scale.set(1.1, 1.25, 1.4);
    cliffRock.position.set(side * 1.4, 1.4, 0);
    cliffRock.castShadow = true;
    const fallSheet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.7), waterfallMat);
    fallSheet.position.set(side * 0.15, 0.95, 0);
    fallSheet.rotation.y = side * (Math.PI / 2 - 0.12);
    fallSheet.rotation.x = 0.22;
    wfGroup.add(cliffRock, fallSheet);
    envRoot.add(wfGroup);
  }

  // =========================================================================
  // 6. STORYBOOK FANTASY CAT CASTLE (5 Architectural Styles + Sculpted Details)
  // =========================================================================
  const castleGroup = new THREE.Group();
  castleGroup.position.set(0, 0, 15.2);
  envRoot.add(castleGroup);

  const collapseChunks = [];
  const registerChunk = (pivotX, pivotY, pivotZ, collapseOpts) => {
    const grp = new THREE.Group();
    grp.position.set(pivotX, pivotY, pivotZ);
    castleGroup.add(grp);
    collapseChunks.push({
      group: grp,
      basePos: new THREE.Vector3(pivotX, pivotY, pivotZ),
      tiltX: collapseOpts.tiltX || 0,
      tiltZ: collapseOpts.tiltZ || 0,
      sinkY: collapseOpts.sinkY || -2.2,
      shiftX: collapseOpts.shiftX || 0,
      shiftZ: collapseOpts.shiftZ || 0,
      delay: collapseOpts.delay || 0,
    });
    return grp;
  };

  // Helper: Framed Leaded-Glass Fantasy Window with Stone Sill & Mullion Bars
  const addFramedWindow = (parent, x, y, z, w, h, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.22, 0.16), darkStoneMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.19), windowGlowMat);
    glass.position.z = -0.015;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.14, 0.3), trimStoneMat);
    sill.position.set(0, -h * 0.5 - 0.08, -0.06);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.22), ironMat);
    mullionV.position.z = -0.02;
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.22), ironMat);
    mullionH.position.set(0, h * 0.08, -0.02);
    wg.add(frame, glass, sill, mullionV, mullionH);
    parent.add(wg);
  };

  // Two-tier Stone Foundation Plinth + Paved Courtyard Terrace
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.72, 10.8), darkStoneMat);
  plinth.position.set(0, 0.36, 1.1);
  plinth.receiveShadow = true;
  castleGroup.add(plinth);

  const terrace = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.36, 9.6), warmFloorMat);
  terrace.position.set(0, 0.88, 1.0);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  castleGroup.add(terrace);

  // Left & Right Front Curtain Wall Wings (x: -9.1..-2.5 and +2.5..+9.1, z: -4.3..-1.9)
  const merlonGeo = new THREE.BoxGeometry(0.88, 0.56, 0.44);
  const earGeo = new THREE.ConeGeometry(0.2, 0.34, 4);
  const corbelGeo = new THREE.BoxGeometry(0.32, 0.26, 0.34);
  for (const side of [-1, 1]) {
    const wallChunk = registerChunk(side * 5.8, 1.06, -3.1, {
      tiltX: -0.45,
      tiltZ: side * 0.28,
      sinkY: -1.65,
      shiftX: side * 0.55,
      shiftZ: -0.45,
      delay: 0.22,
    });

    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.32, 2.4), stoneMat);
    wing.position.set(0, 0.66, 0);
    wing.castShadow = true;
    wing.receiveShadow = true;
    wallChunk.add(wing);

    const wallStringCourse = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.16, 2.58), trimStoneMat);
    wallStringCourse.position.set(0, 1.24, 0);
    wallChunk.add(wallStringCourse);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 2.15), warmFloorMat);
    deck.position.set(0, 1.36, 0);
    deck.receiveShadow = true;
    wallChunk.add(deck);

    // Tapered stone buttresses + under-battlement corbels along front face
    for (const bx of [-1.8, 0, 1.8]) {
      const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
      corbel.position.set(bx, 1.06, -1.32);
      wallChunk.add(corbel);
    }
    for (const bx of [-1.6, 1.6]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.52), darkStoneMat);
      buttress.position.set(bx, 0.42, -1.36);
      buttress.castShadow = true;
      const bCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.6), trimStoneMat);
      bCap.position.set(bx, 1.42, -1.36);
      wallChunk.add(buttress, bCap);
    }

    for (const mx of [-2.4, -0.8, 0.8, 2.4]) {
      const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
      merlon.position.set(mx, 1.68, -1.0);
      merlon.castShadow = true;
      const mCap = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.5), darkStoneMat);
      mCap.position.set(mx, 1.98, -1.0);
      wallChunk.add(merlon, mCap);
      if (Math.abs(mx) > 1.5) {
        for (const es of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, trimStoneMat);
          ear.position.set(mx + es * 0.22, 2.16, -1.0);
          ear.rotation.y = Math.PI / 4;
          wallChunk.add(ear);
        }
      }
    }

    // Low rear curtain wall connecting Keep cleanly to Rear Spire Turrets
    const rearWall = registerChunk(side * 5.85, 1.06, 3.3, {
      tiltX: 0.35,
      tiltZ: side * 0.22,
      sinkY: -1.45,
      shiftZ: 0.4,
      delay: 0.42,
    });
    const rWallMesh = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.55, 1.15), stoneMat);
    rWallMesh.position.set(0, 0.78, 0);
    rWallMesh.castShadow = true;
    rWallMesh.receiveShadow = true;
    rearWall.add(rWallMesh);
    const rCap = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.3), darkStoneMat);
    rCap.position.set(0, 1.62, 0);
    rearWall.add(rCap);
  }

  // Central Arched Gatehouse (x: -2.5..+2.5, z: -4.4..-1.6)
  const gateChunk = registerChunk(0, 0.7, -3.0, {
    tiltX: -0.52,
    tiltZ: 0.08,
    sinkY: -2.15,
    shiftZ: -0.65,
    delay: 0.08,
  });

  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.95, 2.8), trimStoneMat);
  gateFrame.position.set(0, 1.475, 0);
  gateFrame.castShadow = true;
  gateFrame.receiveShadow = true;
  gateChunk.add(gateFrame);

  // Corner stone quoins framing gatehouse pilasters
  for (const sx of [-2.42, 2.42]) {
    for (let q = 0; q < 4; q++) {
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.34), darkStoneMat);
      quoin.position.set(sx, 0.45 + q * 0.68, -1.36);
      gateChunk.add(quoin);
    }
  }

  const gateCornice = new THREE.Mesh(new THREE.BoxGeometry(5.38, 0.26, 3.06), darkStoneMat);
  gateCornice.position.set(0, 3.02, 0);
  gateChunk.add(gateCornice);

  // Ornate Royal Gatehouse Roof Deck & Golden Cat-Emblem Mosaic (clearly visible from top-down gameplay view!)
  const gateDeck = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.1, 2.55), royalTileMat);
  gateDeck.position.set(0, 3.16, 0);
  gateDeck.receiveShadow = true;
  const gateGoldBorder = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 1.95), goldMat);
  gateGoldBorder.position.set(0, 3.21, 0);
  const gateDeckInner = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.08, 1.62), warmFloorMat);
  gateDeckInner.position.set(0, 3.22, 0);
  const gateCrestDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.08, 16), goldMat);
  gateCrestDisc.position.set(0, 3.27, 0);
  for (const es of [-1, 1]) {
    const roofEar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 4), goldMat);
    roofEar.position.set(es * 0.3, 3.3, -0.45);
    roofEar.rotation.x = -Math.PI / 2;
    gateChunk.add(roofEar);
  }
  gateChunk.add(gateDeck, gateGoldBorder, gateDeckInner, gateCrestDisc);

  for (const gx of [-1.85, 0, 1.85]) {
    const gm = new THREE.Mesh(merlonGeo, trimStoneMat);
    gm.position.set(gx, 3.4, -1.25);
    gm.castShadow = true;
    gateChunk.add(gm);
  }

  // Arched Stone Portal Voussoirs + Timber Double Gate + Iron Portcullis Bars
  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.1, 0.26), woodMat);
  gateDoor.position.set(0, 1.06, -1.42);
  gateChunk.add(gateDoor);

  const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.2, 7, 14, Math.PI), darkStoneMat);
  archRing.position.set(0, 1.05, -1.46);
  gateChunk.add(archRing);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.36), goldMat);
  keystone.position.set(0, 2.48, -1.46);
  gateChunk.add(keystone);

  // Iron portcullis lattice bars across gate face
  for (const px of [-1.05, -0.52, 0, 0.52, 1.05]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.02, 6), ironMat);
    bar.position.set(px, 1.08, -1.55);
    gateChunk.add(bar);
  }
  for (const gy of [0.55, 1.15, 1.75]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.09, 0.14), ironMat);
    band.position.set(0, gy, -1.55);
    gateChunk.add(band);
  }

  // Sculpted 3D Cat Guardian Head Relief mounted proudly above the arched portal!
  const catCrest = createSculptedCatCrest(goldMat, windowGlowMat, darkStoneMat);
  catCrest.position.set(0, 2.66, -1.52);
  catCrest.scale.setScalar(0.95);
  gateChunk.add(catCrest);

  // Animated Royal Banners + Wall-mounted Lantern Brackets on Gatehouse Pilasters
  const bannerGeo = new THREE.PlaneGeometry(0.92, 1.95, 4, 8);
  for (const bx of [-2.12, 2.12]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.6, 6), goldMat);
    pole.position.set(bx, 2.48, -1.54);
    const poleFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), goldMat);
    poleFinial.position.set(bx, 3.82, -1.54);
    gateChunk.add(pole, poleFinial);

    const banner = new THREE.Mesh(bannerGeo.clone(), bannerMat);
    banner.position.set(bx, 1.66, -1.6);
    gateChunk.add(banner);
    animatedBanners.push({
      mesh: banner,
      basePositions: banner.geometry.attributes.position.array.slice(),
      phase: bx > 0 ? 1.4 : 0,
    });

    // Iron drawbridge winch rings near top of gate piers
    const winchRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 10), ironMat);
    winchRing.position.set(Math.sign(bx) * 1.76, 2.55, -1.52);
    gateChunk.add(winchRing);
  }

  // Stepped Royal Central Keep (x: -3.8..+3.8, z: +1.2..+5.0)
  const keepChunk = registerChunk(0, 1.06, 3.1, {
    tiltX: 0.32,
    tiltZ: -0.18,
    sinkY: -4.2,
    shiftZ: 0.55,
    delay: 0.45,
  });

  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.1, 3.8), stoneMat);
  keepBase.position.set(0, 1.55, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  keepChunk.add(keepBase);

  // Corner stone quoins on Keep
  for (const sx of [-3.76, 3.76]) {
    for (let q = 0; q < 4; q++) {
      const kq = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.34), darkStoneMat);
      kq.position.set(sx, 0.45 + q * 0.72, -1.86);
      keepChunk.add(kq);
    }
  }

  const keepCornice = new THREE.Mesh(new THREE.BoxGeometry(8.05, 0.3, 4.24), darkStoneMat);
  keepCornice.position.set(0, 3.22, 0);
  keepChunk.add(keepCornice);

  const keepUpper = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.48, 3.2), trimStoneMat);
  keepUpper.position.set(0, 4.1, 0);
  keepUpper.castShadow = true;
  keepChunk.add(keepUpper);

  const roofCollar = new THREE.Mesh(new THREE.BoxGeometry(6.58, 0.22, 3.58), goldMat);
  roofCollar.position.set(0, 4.9, 0);
  keepChunk.add(roofCollar);

  // Structural Keep Roof & Signature Silhouette per Season
  if (style === 'moonveil_sanctuary') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.25, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), roofMat);
    dome.position.set(0, 4.92, 0);
    dome.scale.set(1.05, 0.92, 0.62);
    dome.castShadow = true;
    keepChunk.add(dome);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 28).rotateX(Math.PI / 2), windowGlowMat);
    halo.position.set(0, 8.35, 0);
    keepChunk.add(halo);
    animatedOrnaments.push({ mesh: halo, kind: 'spinFloat', baseY: 8.35 });
    const moonOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), windowGlowMat);
    moonOrb.position.set(0, 8.45, 0);
    keepChunk.add(moonOrb);
    animatedOrnaments.push({ mesh: moonOrb, kind: 'spinFloat', baseY: 8.45 });
  } else if (style === 'volcano_bastion') {
    const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.65, 3.5), darkStoneMat);
    roofPlate.position.set(0, 5.25, 0);
    roofPlate.castShadow = true;
    keepChunk.add(roofPlate);
    for (const side of [-1, 1]) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 2.75, 8), ironMat);
      chimney.position.set(side * 2.1, 6.85, 0.25);
      chimney.castShadow = true;
      const glowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.18, 8), windowGlowMat);
      glowCap.position.set(side * 2.1, 8.26, 0.25);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 5), roofMat);
      horn.position.set(side * 2.9, 6.45, -1.1);
      horn.rotation.z = -side * 0.35;
      keepChunk.add(chimney, glowCap, horn);
    }
    const forgeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), windowGlowMat);
    forgeCore.position.set(0, 7.1, 0);
    keepChunk.add(forgeCore);
    animatedOrnaments.push({ mesh: forgeCore, kind: 'spinFloat', baseY: 7.1 });
  } else if (style === 'frost_citadel') {
    const steepRoof = new THREE.Mesh(new THREE.ConeGeometry(4.65, 4.3, 4).rotateY(Math.PI / 4), roofMat);
    steepRoof.position.set(0, 7.05, 0);
    steepRoof.scale.set(1.0, 1.0, 0.56);
    steepRoof.castShadow = true;
    keepChunk.add(steepRoof);
    for (const side of [-1, 1]) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), windowGlowMat);
      crystal.scale.set(0.65, 2.1, 0.65);
      crystal.position.set(side * 2.55, 6.45, 0);
      keepChunk.add(crystal);
      animatedOrnaments.push({ mesh: crystal, kind: 'spinFloat', baseY: 6.45 });
    }
    const iceStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), windowGlowMat);
    iceStar.position.set(0, 9.65, 0);
    keepChunk.add(iceStar);
    animatedOrnaments.push({ mesh: iceStar, kind: 'spinFloat', baseY: 9.65 });
  } else if (style === 'shadowclaw_keep') {
    const gothRoof = new THREE.Mesh(new THREE.ConeGeometry(4.7, 3.6, 4).rotateY(Math.PI / 4), roofMat);
    gothRoof.position.set(0, 6.72, 0);
    gothRoof.scale.set(1.0, 1.0, 0.56);
    gothRoof.castShadow = true;
    keepChunk.add(gothRoof);
    for (const side of [-1, 1]) {
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.4, 6), darkStoneMat);
      needle.position.set(side * 2.65, 6.65, 0);
      needle.castShadow = true;
      keepChunk.add(needle);
    }
    const obelisk = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), windowGlowMat);
    obelisk.scale.set(0.7, 1.8, 0.7);
    obelisk.position.set(0, 9.6, 0);
    keepChunk.add(obelisk);
    animatedOrnaments.push({ mesh: obelisk, kind: 'spinFloat', baseY: 9.6 });
  } else {
    // Classic Whiskerwood Kingdom: Hipped slate roof + Cat-Ear Spire Gables + Storybook Dormer + Chimney
    const keepRoofGeo = new THREE.ConeGeometry(4.78, 2.8, 4);
    keepRoofGeo.rotateY(Math.PI / 4);
    const keepRoof = new THREE.Mesh(keepRoofGeo, roofMat);
    keepRoof.position.set(0, 6.36, 0);
    keepRoof.scale.set(1.0, 1.0, 0.56);
    keepRoof.castShadow = true;
    keepChunk.add(keepRoof);

    // Front dormer gable window poking out of keep roof
    const dormerBody = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 1.15), trimStoneMat);
    dormerBody.position.set(0, 5.55, -1.15);
    const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.72, 4).rotateY(Math.PI / 4), roofMat);
    dormerRoof.position.set(0, 6.32, -1.15);
    keepChunk.add(dormerBody, dormerRoof);
    addFramedWindow(keepChunk, 0, 5.55, -1.72, 0.62, 0.62);

    // Cozy stone hearth chimney on right roof slope
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.9, 0.72), darkStoneMat);
    chimney.position.set(2.35, 6.2, 0.65);
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.88), trimStoneMat);
    chimneyCap.position.set(2.35, 7.2, 0.65);
    keepChunk.add(chimney, chimneyCap);

    for (const side of [-1, 1]) {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 2.15, 5.75, 0);
      earGrp.rotation.z = -side * 0.14;
      const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.38, 4), roofMat);
      earOuter.position.set(0, 1.15, 0);
      earOuter.rotation.y = Math.PI / 4;
      earOuter.castShadow = true;
      const earTrim = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), goldMat);
      earTrim.position.set(0, 2.38, 0);
      earGrp.add(earOuter, earTrim);
      keepChunk.add(earGrp);
    }

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.075, 6, 14).rotateX(Math.PI / 2), goldMat);
    crownRing.position.set(0, 7.76, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 1.35, 8), goldMat);
    spire.position.set(0, 8.38, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), goldMat);
    orb.position.set(0, 9.14, 0);
    keepChunk.add(crownRing, spire, orb);
  }

  // Framed Leaded-Glass Keep Windows with Stone Sills & Mullions
  for (const wx of [-2.15, 0, 2.15]) {
    addFramedWindow(keepChunk, wx, 1.85, -1.91, 0.84, 1.18);
  }
  for (const wx of [-1.45, 1.45]) {
    addFramedWindow(keepChunk, wx, 4.08, -1.61, 0.68, 0.82);
  }

  // Flanking Round Watchtowers (strictly preserving exact gameplay tower slot coords!)
  const towerSpecs = [
    { x: -6.3, z: 0.5, r: 1.62, h: 3.35, roofH: 0, kind: 'mage', side: -1, delay: 0.34 },
    { x: 6.3, z: 0.5, r: 1.62, h: 3.35, roofH: 0, kind: 'mage', side: 1, delay: 0.38 },
    { x: -10.9, z: -2.8, r: 1.92, h: 2.65, roofH: 0, kind: 'cannon', side: -1, delay: 0.14 },
    { x: 10.9, z: -2.8, r: 1.92, h: 2.65, roofH: 0, kind: 'cannon', side: 1, delay: 0.18 },
    { x: -9.6, z: 3.3, r: 1.72, h: 4.25, roofH: 2.75, kind: 'turret', side: -1, delay: 0.52 },
    { x: 9.6, z: 3.3, r: 1.72, h: 4.25, roofH: 2.75, kind: 'turret', side: 1, delay: 0.56 },
  ];

  const towerMerlonGeo = new THREE.BoxGeometry(0.46, 0.42, 0.34);
  const pennantGeo = new THREE.PlaneGeometry(1.15, 0.48, 4, 2);
  for (const t of towerSpecs) {
    const tChunk = registerChunk(t.x, 0.7, t.z, {
      tiltX: t.z < 0 ? -0.46 : 0.38,
      tiltZ: -t.side * 0.55,
      sinkY: -(t.h * 0.65 + 0.8),
      shiftX: t.side * 1.15,
      shiftZ: t.z < 0 ? -0.6 : 0.55,
      delay: t.delay,
    });

    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.1, t.r * 1.2, 0.5, 16), darkStoneMat);
    basePlinth.position.set(0, 0.25, 0);
    tChunk.add(basePlinth);

    const bodyH = t.h - 0.7;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 1.06, bodyH, 18), stoneMat);
    body.position.set(0, bodyH * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    tChunk.add(body);

    // Mid-height stone belt ring for architectural depth
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(t.r * 1.03, 0.065, 6, 18).rotateX(Math.PI / 2), trimStoneMat);
    midBand.position.set(0, bodyH * 0.52, 0);
    tChunk.add(midBand);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.13, t.r * 1.04, 0.34, 18), darkStoneMat);
    rim.position.set(0, bodyH + 0.06, 0);
    tChunk.add(rim);

    if (t.roofH > 0) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(t.r * 1.14, 0.08, 6, 18).rotateX(Math.PI / 2), goldMat);
      collar.position.set(0, bodyH + 0.22, 0);
      tChunk.add(collar);

      let tipY = bodyH + 0.24 + t.roofH;
      if (style === 'moonveil_sanctuary') {
        const domeCap = new THREE.Mesh(new THREE.SphereGeometry(t.r * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), roofMat);
        domeCap.position.set(0, bodyH + 0.24, 0);
        domeCap.castShadow = true;
        tChunk.add(domeCap);
        tipY = bodyH + t.r * 1.18 + 0.32;
        const moonTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), windowGlowMat);
        moonTip.position.set(0, tipY, 0);
        tChunk.add(moonTip);
      } else if (style === 'volcano_bastion') {
        const brazierCap = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.18, t.r * 0.96, 0.72, 8), darkStoneMat);
        brazierCap.position.set(0, bodyH + 0.58, 0);
        const emberBowl = new THREE.Mesh(new THREE.SphereGeometry(t.r * 0.72, 10, 6), windowGlowMat);
        emberBowl.position.set(0, bodyH + 0.92, 0);
        emberBowl.scale.set(1, 0.45, 1);
        tChunk.add(brazierCap, emberBowl);
        tipY = bodyH + 1.2;
      } else {
        const spireHeight = style === 'frost_citadel' || style === 'shadowclaw_keep' ? t.roofH * 1.38 : t.roofH;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.22, spireHeight, style === 'shadowclaw_keep' ? 6 : 18), roofMat);
        cap.position.set(0, bodyH + 0.24 + spireHeight * 0.5, 0);
        cap.castShadow = true;
        tChunk.add(cap);
        tipY = bodyH + 0.24 + spireHeight + 0.14;
        const tip = new THREE.Mesh(
          style === 'frost_citadel' ? new THREE.OctahedronGeometry(0.28, 0) : new THREE.SphereGeometry(0.22, 10, 8),
          style === 'frost_citadel' ? windowGlowMat : goldMat
        );
        tip.position.set(0, tipY, 0);
        tChunk.add(tip);
      }

      // Fluttering Royal Pennant atop Rear Turret Spires
      if (style !== 'volcano_bastion') {
        const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6), goldMat);
        flagPole.position.set(0, tipY + 0.65, 0);
        const pennant = new THREE.Mesh(pennantGeo.clone(), bannerMat);
        pennant.position.set(0.58, tipY + 1.05, 0);
        tChunk.add(flagPole, pennant);
        animatedBanners.push({
          mesh: pennant,
          basePositions: pennant.geometry.attributes.position.array.slice(),
          phase: t.side * 2.1,
          horizontal: true,
        });
      }

      addFramedWindow(tChunk, 0, bodyH * 0.62, -(t.r + 0.03), 0.58, 0.88);
    } else {
      const floorDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(t.r * 0.94, t.r * 0.94, 0.12, 18),
        t.kind === 'mage' ? royalTileMat : warmFloorMat
      );
      floorDisc.position.set(0, bodyH + 0.2, 0);
      floorDisc.receiveShadow = true;
      tChunk.add(floorDisc);

      const inlayRing = new THREE.Mesh(
        new THREE.TorusGeometry(t.r * 0.68, 0.058, 6, 18).rotateX(Math.PI / 2),
        goldMat
      );
      inlayRing.position.set(0, bodyH + 0.27, 0);
      tChunk.add(inlayRing);

      const mCount = t.kind === 'cannon' ? 8 : 6;
      for (let m = 0; m < mCount; m++) {
        const ang = (m / mCount) * Math.PI * 2;
        const tm = new THREE.Mesh(towerMerlonGeo, trimStoneMat);
        tm.position.set(Math.cos(ang) * (t.r * 0.96), bodyH + 0.4, Math.sin(ang) * (t.r * 0.96));
        tm.rotation.y = -ang;
        tm.castShadow = true;
        tChunk.add(tm);
      }
    }
  }

  // Lush castle terrace shrubbery planters in clear courtyard corners
  const shrubGeo = new THREE.IcosahedronGeometry(0.58, 1);
  for (const [sx, sz] of [[-11.2, 0.4], [11.2, 0.4], [-4.8, 4.9], [4.8, 4.9]]) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.34, 8), darkStoneMat);
    planter.position.set(sx, 1.18, sz);
    const shrub = new THREE.Mesh(shrubGeo, bushMat);
    shrub.position.set(sx, 1.52, sz);
    shrub.scale.set(1.12, 0.78, 1.12);
    shrub.castShadow = true;
    castleGroup.add(planter, shrub);
  }

  // Upgraded Storybook Drawbridge (raised timber planks, stone piers in moat, iron winch chains & stone bollards)
  const bridgeWoodMat = new THREE.MeshStandardMaterial({
    map: style === 'kingdom' ? woodTex.map : stoneTex.map,
    normalMap: style === 'kingdom' ? woodTex.normalMap : stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: style === 'kingdom' ? woodTex.roughnessMap : stoneTex.roughnessMap,
    color: castlePalette.bridge,
    roughness: 0.9,
    metalness: style === 'volcano_bastion' ? 0.32 : 0.05,
  });
  const bridgeRailMat = new THREE.MeshStandardMaterial({
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: castlePalette.rail,
    roughness: 0.84,
    metalness: style === 'volcano_bastion' ? 0.42 : 0.06,
  });
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.32, 4.08), bridgeWoodMat);
  bridgeDeck.position.set(0, 0.2, -6.4);
  bridgeDeck.receiveShadow = true;
  bridgeDeck.castShadow = true;
  castleGroup.add(bridgeDeck);

  // Subtle individual raised timber planks / iron cross-straps along bridge deck
  for (let p = 0; p < 7; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.05, 0.42), woodMat);
    plank.position.set(0, 0.37, -8.1 + p * 0.56);
    plank.receiveShadow = true;
    castleGroup.add(plank);
  }

  // Stone bridge piers anchored down into the river water (creates crisp visual anchor + eddy pair!)
  for (const bx of [-1.86, 1.86]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.64, 4.08), bridgeRailMat);
    rail.position.set(bx, 0.52, -6.4);
    rail.castShadow = true;
    rail.receiveShadow = true;
    castleGroup.add(rail);

    for (const pz of [-7.9, -5.2]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.65, 8), darkStoneMat);
      pier.position.set(bx, -0.55, pz);
      castleGroup.add(pier);
    }

    // Carved stone bridge-end bollards with golden orbs
    const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.42), trimStoneMat);
    bollard.position.set(bx, 0.62, -8.35);
    bollard.castShadow = true;
    const bollardCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), goldMat);
    bollardCap.position.set(bx, 1.18, -8.35);
    castleGroup.add(bollard, bollardCap);

    // Taut diagonal iron drawbridge chain linking outer bridge rail to gatehouse winch ring!
    const chainLen = Math.hypot(3.45, 2.38);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, chainLen, 6), ironMat);
    chain.position.set(bx * 0.96, 1.98, -6.28);
    chain.rotation.x = Math.atan2(3.45, 2.38);
    castleGroup.add(chain);
  }

  // Twin Biome Torch Braziers flanking outer drawbridge entry
  const flameMat = new THREE.MeshStandardMaterial({
    color: envCfg.torchFlame,
    emissive: new THREE.Color(envCfg.torchColor),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  for (const tx of [-2.52, 2.52]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.55, 8), ironMat);
    post.position.set(tx, 0.78, -8.22);
    post.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.26, 8), darkStoneMat);
    bowl.position.set(tx, 1.52, -8.22);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 7), flameMat);
    flame.position.set(tx, 1.82, -8.22);
    castleGroup.add(post, bowl, flame);

    const light = new THREE.PointLight(envCfg.torchColor, 11, 9.5, 2);
    light.position.set(tx, 2.2, -8.22);
    castleGroup.add(light);
    animatedTorches.push({ light, flame, phase: tx * 1.7 });
  }

  // Pre-pooled 3D Stone Rubble Chunks for Castle Collapse on Defeat
  const rubbleGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rubblePieces = [];
  for (let i = 0; i < 26; i++) {
    const rm = new THREE.Mesh(rubbleGeo, i % 3 === 0 ? darkStoneMat : i % 3 === 1 ? trimStoneMat : roofMat);
    rm.visible = false;
    rm.castShadow = true;
    castleGroup.add(rm);
    rubblePieces.push({ mesh: rm, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0 });
  }

  // Batch static sub-meshes inside each collapse chunk & castle base so draw calls drop by ~4x!
  const animatedSet = new Set([
    ...animatedBanners.map((b) => b.mesh),
    ...animatedOrnaments.map((o) => o.mesh),
    ...animatedTorches.map((t) => t.flame),
    ...rubblePieces.map((r) => r.mesh),
  ]);
  for (const ch of collapseChunks) {
    batchGroupByMaterial(ch.group, animatedSet);
  }
  const staticCastleGroup = new THREE.Group();
  const chunkRoots = new Set(collapseChunks.map((c) => c.group));
  const staticChildren = castleGroup.children.filter(
    (c) => !chunkRoots.has(c) && !animatedSet.has(c) && !c.isLight
  );
  for (const c of staticChildren) {
    castleGroup.remove(c);
    staticCastleGroup.add(c);
  }
  castleGroup.add(staticCastleGroup);
  batchGroupByMaterial(staticCastleGroup, animatedSet);

  // =========================================================================
  // 7. MULTI-SPECIES STYLIZED VEGETATION, SCULPTED ROCKS & LIVING PROPS
  // =========================================================================
  const propStyle = envCfg.propStyle || 'pine';
  const [ch, cs, cl] = envCfg.treeCrownHsl || [0.32, 0.44, 0.28];
  const colorTmp = new THREE.Color();

  // Helper: Inject lightweight GPU vertex-shader wind sway onto stylized foliage/grass materials!
  const applyGpuWind = (mat, strength = 0.14, speed = 2.1, heightFloor = 0.05) => {
    mat.onBeforeCompile = (shader) => {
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
           float windMask = max(0.0, transformed.y - ${heightFloor.toFixed(2)});
           vec4 instW = vec4(0.0, 0.0, 0.0, 1.0);
           #ifdef USE_INSTANCING
             instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           #endif
           float wPhase = uWindTime * ${speed.toFixed(2)} + instW.x * 0.34 + instW.z * 0.28;
           float gust = sin(wPhase) * 0.72 + sin(wPhase * 1.85 + 1.3) * 0.28;
           transformed.x += gust * windMask * ${strength.toFixed(3)} * uWindAmp;
           transformed.z += cos(wPhase * 0.85) * windMask * ${(strength * 0.55).toFixed(3)} * uWindAmp;`
        );
    };
  };

  // A. Multi-Species Stylized Trees framing all 4 sides (Broadleaf Oaks + 3-Tier Scalloped Pines / Biome Flora)
  const treePositionsA = []; // Species A: Broadleaf Oaks (or primary biome flora)
  const treePositionsB = []; // Species B: Layered Scalloped Pines (or secondary crystal/spire flora)
  for (let i = 0; i < 84; i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) {
      x = -20.8 - rand() * 17;
      z = -28 + rand() * 52;
    } else if (side === 1) {
      x = 20.8 + rand() * 17;
      z = -28 + rand() * 52;
    } else if (side === 2) {
      x = -34 + rand() * 68;
      z = -23.5 - rand() * 13;
    } else {
      x = -32 + rand() * 64;
      z = 21.8 + rand() * 10;
    }
    // Keep clear of waterfall rocks at river bends
    if (Math.abs(z - 9.4) < 3.6 && Math.abs(Math.abs(x) - 24) < 3.5) continue;
    const s = 0.8 + rand() * 0.78;
    const entry = { x, y: terrainHeightAt(x, z) - 0.12, z, s, rot: rand() * Math.PI * 2 };
    if ((propStyle === 'pine' || propStyle === 'frost_spruce') && i % 2 === 0) {
      treePositionsA.push(entry);
    } else {
      treePositionsB.push(entry);
    }
  }

  const trunkGeo =
    propStyle === 'volcano_spire' || propStyle === 'shadow_monolith'
      ? new THREE.ConeGeometry(0.95, 5.4, 6)
      : createGnarledTrunkGeometry();
  if (propStyle === 'volcano_spire' || propStyle === 'shadow_monolith') {
    trunkGeo.translate(0, 2.5, 0);
  }
  const trunkMat = new THREE.MeshStandardMaterial({
    color: envCfg.treeTrunk,
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.9,
    vertexColors: propStyle !== 'volcano_spire' && propStyle !== 'shadow_monolith',
    flatShading: propStyle === 'volcano_spire' || propStyle === 'shadow_monolith',
  });

  const oakCrownGeo = createOakCrownGeometry();
  const pineCrownGeo =
    propStyle === 'moon_shroom'
      ? new THREE.SphereGeometry(1.85, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)
      : propStyle === 'volcano_spire' || propStyle === 'shadow_monolith'
        ? new THREE.OctahedronGeometry(0.86, 0)
        : createLayeredPineGeometry();
  if (propStyle === 'moon_shroom') pineCrownGeo.translate(0, 2.55, 0);
  if (propStyle === 'volcano_spire' || propStyle === 'shadow_monolith') pineCrownGeo.translate(0, 5.1, 0);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: propStyle !== 'moon_shroom' && propStyle !== 'volcano_spire' && propStyle !== 'shadow_monolith',
    emissive: propStyle === 'moon_shroom' ? new THREE.Color(0x3ad6cc) : propStyle === 'volcano_spire' ? new THREE.Color(0xff521a) : propStyle === 'shadow_monolith' ? new THREE.Color(0x8838cc) : new THREE.Color(0x000000),
    emissiveIntensity: propStyle === 'moon_shroom' ? 0.52 : propStyle === 'volcano_spire' || propStyle === 'shadow_monolith' ? 0.68 : 0,
    roughness: propStyle === 'frost_spruce' ? 0.64 : 0.82,
    flatShading: propStyle === 'volcano_spire' || propStyle === 'shadow_monolith',
  });
  if (propStyle === 'pine' || propStyle === 'frost_spruce') {
    applyGpuWind(foliageMat, 0.042, 1.35, 1.4);
  }

  const allTrees = [...treePositionsA, ...treePositionsB];
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, allTrees.length);
  trunksInst.castShadow = true;
  trunksInst.receiveShadow = true;
  allTrees.forEach((tp, i) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.setScalar(tp.s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);
  });
  envRoot.add(trunksInst);

  if (treePositionsA.length > 0) {
    const oakInst = new THREE.InstancedMesh(oakCrownGeo, foliageMat, treePositionsA.length);
    oakInst.castShadow = true;
    oakInst.receiveShadow = true;
    treePositionsA.forEach((tp, i) => {
      dummy.position.set(tp.x, tp.y, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.set(tp.s * (0.94 + rand() * 0.14), tp.s * (0.92 + rand() * 0.16), tp.s * (0.94 + rand() * 0.14));
      dummy.updateMatrix();
      oakInst.setMatrixAt(i, dummy.matrix);
      if (propStyle === 'frost_spruce') {
        colorTmp.setHSL(0.55 + (rand() - 0.5) * 0.04, 0.34, 0.68 + rand() * 0.16);
      } else {
        // Warm autumn-gold to lush emerald variation across storybook oaks!
        const hueShift = i % 7 === 0 ? -0.18 : (rand() - 0.5) * 0.06;
        colorTmp.setHSL(ch + hueShift, cs + 0.08, cl + 0.05 + rand() * 0.11);
      }
      oakInst.setColorAt(i, colorTmp);
    });
    envRoot.add(oakInst);
  }

  if (treePositionsB.length > 0) {
    const pineInst = new THREE.InstancedMesh(pineCrownGeo, foliageMat, treePositionsB.length);
    pineInst.castShadow = true;
    pineInst.receiveShadow = true;
    treePositionsB.forEach((tp, i) => {
      dummy.position.set(tp.x, tp.y, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.setScalar(tp.s);
      dummy.updateMatrix();
      pineInst.setMatrixAt(i, dummy.matrix);
      colorTmp.setHSL(ch + (rand() - 0.5) * 0.05, cs, cl + rand() * 0.1);
      pineInst.setColorAt(i, colorTmp);
    });
    envRoot.add(pineInst);
  }

  // B. Three Genuinely Distinct Sculpted Rock Formations (tactical arena + decorative hill outcrops!)
  const rockSpots = [
    { x: -11.5, z: -8.5, r: 1.55, v: 0 },
    { x: 12.2, z: -7.0, r: 1.45, v: 2 },
    { x: -6.5, z: -14.0, r: 1.25, v: 1 },
    { x: 7.4, z: -13.2, r: 1.3, v: 0 },
    { x: -14.5, z: 2.2, r: 1.5, v: 2 },
    { x: 14.8, z: 1.8, r: 1.4, v: 1 },
    { x: 0.4, z: -6.2, r: 1.1, v: 2 },
  ];
  const decoRocks = [
    { x: -19.2, z: -16.5, r: 1.8, v: 1 },
    { x: 19.6, z: -14.2, r: 1.75, v: 0 },
    { x: -18.5, z: 6.2, r: 1.25, v: 2 },
    { x: 18.8, z: 6.0, r: 1.3, v: 0 },
    { x: -21.0, z: -2.0, r: 1.65, v: 1 },
    { x: 21.5, z: -3.2, r: 1.6, v: 2 },
  ];
  const rockGeos = createSculptedRockGeometries(envCfg.rockColor, castlePalette.rockTop);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: rockMaps.roughnessMap,
    roughness: style === 'frost_citadel' ? 0.42 : 0.9,
    metalness: style === 'frost_citadel' ? 0.16 : 0.05,
    flatShading: true,
  });

  for (let i = 0; i < rockSpots.length; i++) {
    const rk = rockSpots[i];
    const mesh = new THREE.Mesh(rockGeos[rk.v], rockMat);
    mesh.position.set(rk.x, terrainHeightAt(rk.x, rk.z) + rk.r * 0.34, rk.z);
    mesh.rotation.set(0.05 * i, i * 1.4, 0.04);
    mesh.scale.setScalar(rk.r);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    envRoot.add(mesh);
    obstacles.push({ x: rk.x, z: rk.z, radius: rk.r + 0.55 });
  }
  for (let i = 0; i < decoRocks.length; i++) {
    const rk = decoRocks[i];
    const mesh = new THREE.Mesh(rockGeos[rk.v], rockMat);
    mesh.position.set(rk.x, terrainHeightAt(rk.x, rk.z) + rk.r * 0.32, rk.z);
    mesh.rotation.set(0, i * 2.1, 0);
    mesh.scale.setScalar(rk.r);
    mesh.castShadow = quality === 'high';
    mesh.receiveShadow = true;
    envRoot.add(mesh);
  }

  // C. GPU Vertex-Shader Wind-Swaying 5-Blade Grass Tufts (zero CPU matrix loop per frame!)
  const maxGrass = 520;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    color: envCfg.grassColor,
    vertexColors: true,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  applyGpuWind(grassMat, 0.24, 2.25, 0.05);

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, maxGrass);
  const [gh, gs, gl] = envCfg.grassHsl || [0.27, 0.45, 0.38];
  for (let i = 0; i < maxGrass; i++) {
    let gx = (rand() - 0.5) * 44;
    let gz = -22 + rand() * 30;
    // Keep clear of water moat, drawbridge apron, and cobblestone road center
    const roadCenterX = Math.sin(Math.max(0, Math.min(1, (6.4 - gz) / 30)) * Math.PI * 1.35) * 3.6;
    if (Math.abs(gz - 9.4) < 2.8 || (Math.abs(gx - roadCenterX) < 2.6 && gz > -20) || (Math.abs(gx) < 3.6 && gz > 5.0)) {
      gx = (rand() < 0.5 ? -1 : 1) * (4.8 + rand() * 16.5);
      gz = -20 + rand() * 25.5;
    }
    const gScale = 0.72 + rand() * 0.82;
    dummy.position.set(gx, terrainHeightAt(gx, gz) - 0.02, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(gScale, gScale * (0.85 + rand() * 0.35), gScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(gh + (rand() - 0.5) * 0.05, gs + 0.06, gl + (rand() - 0.5) * 0.14);
    grassMesh.setColorAt(i, colorTmp);
  }
  envRoot.add(grassMesh);

  // D. 3D Stylized Wildflower / Crystal / Bioluminescent Spore Clusters (InstancedMesh)
  const flowerCount = 96;
  const flowerGeo = createFlowerClusterGeometry();
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: style === 'moonveil_sanctuary' || style === 'shadowclaw_keep' || style === 'volcano_bastion' ? new THREE.Color(envCfg.weatherColor) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' ? 0.65 : style === 'volcano_bastion' || style === 'shadowclaw_keep' ? 0.45 : 0,
    roughness: 0.58,
  });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = (envCfg.terrainPalette && envCfg.terrainPalette.specks) || ['#f6d96b', '#f5f0dc', '#eb96b4', '#94c8f5'];
  for (let i = 0; i < flowerCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const fx = side * (4.2 + rand() * 17.0);
    const fz = -20 + rand() * 25.5;
    const fs = 0.78 + rand() * 0.65;
    dummy.position.set(fx, terrainHeightAt(fx, fz), fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(fs);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    colorTmp.set(flowerPalette[i % flowerPalette.length]);
    flowerMesh.setColorAt(i, colorTmp);
  }
  envRoot.add(flowerMesh);

  // E. Environmental Storytelling Props (Lantern Road Posts, Fallen Mossy Logs, Tree Stumps, Ancient Stone Ruins)
  const propGroup = new THREE.Group();
  envRoot.add(propGroup);

  // 1) Carved Wooden Lantern Posts lining the cobblestone approach road (zero dynamic lights — emissive glow only!)
  const lanternCoords = [
    [-4.1, 4.4], [4.1, 4.4],
    [-4.8, -3.5], [4.8, -3.5],
    [-4.2, -12.5], [4.4, -12.5],
  ];
  const postGeo = new THREE.CylinderGeometry(0.09, 0.12, 1.85, 6);
  const armGeo = new THREE.BoxGeometry(0.55, 0.09, 0.09);
  const lampGeo = new THREE.OctahedronGeometry(0.2, 0);
  for (const [lx, lz] of lanternCoords) {
    const lg = new THREE.Group();
    const ly = terrainHeightAt(lx, lz);
    lg.position.set(lx, ly, lz);
    const dir = lx < 0 ? 1 : -1;
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.y = 0.92;
    post.castShadow = quality === 'high';
    const arm = new THREE.Mesh(armGeo, woodMat);
    arm.position.set(dir * 0.24, 1.72, 0);
    const lamp = new THREE.Mesh(lampGeo, windowGlowMat);
    lamp.position.set(dir * 0.45, 1.48, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 4), ironMat);
    cap.position.set(dir * 0.45, 1.66, 0);
    lg.add(post, arm, lamp, cap);
    propGroup.add(lg);
  }

  // 2) Fallen Mossy Logs & Carved Tree Stumps on meadow flanks (dedicated non-vertexColor bark material so never black!)
  const barkPropMat = new THREE.MeshStandardMaterial({
    color: envCfg.treeTrunk,
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.9,
  });
  const stumpTopMat = new THREE.MeshStandardMaterial({
    color: style === 'volcano_bastion' ? 0x523934 : 0xc7a070,
    roughness: 0.85,
  });
  const logSpots = [
    [-16.8, -4.2, 0.65],
    [16.4, -12.4, -0.82],
    [-17.2, -13.6, 1.15],
  ];
  for (const [lx, lz, rot] of logSpots) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.6, 8), barkPropMat);
    log.position.set(lx, terrainHeightAt(lx, lz) + 0.22, lz);
    log.rotation.set(0, rot, Math.PI / 2);
    log.castShadow = quality === 'high';
    propGroup.add(log);
  }
  const stumpSpots = [[-13.8, -1.6], [13.6, -15.4], [-10.2, 3.8], [11.5, 4.1]];
  for (const [sx, sz] of stumpSpots) {
    const sy = terrainHeightAt(sx, sz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.56, 8), barkPropMat);
    st.position.set(sx, sy + 0.24, sz);
    st.castShadow = quality === 'high';
    const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 8), stumpTopMat);
    topRing.position.set(sx, sy + 0.52, sz);
    propGroup.add(st, topRing);
  }

  // 3) Ancient Weathered Stone Ruin Pillars & Broken Arch framing the upper flanks
  for (const [rx, rz, rot] of [[-18.2, -18.8, 0.4], [18.4, -18.2, -0.45]]) {
    const rg = new THREE.Group();
    rg.position.set(rx, terrainHeightAt(rx, rz), rz);
    rg.rotation.y = rot;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.9, 0.75), stoneMat);
    p1.position.set(-1.15, 1.45, 0);
    p1.castShadow = quality === 'high';
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.25, 0.75), stoneMat);
    p2.position.set(1.15, 1.12, 0);
    p2.castShadow = quality === 'high';
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.52, 0.85), trimStoneMat);
    lintel.position.set(-0.15, 2.95, 0);
    lintel.rotation.z = -0.14;
    lintel.castShadow = quality === 'high';
    rg.add(p1, p2, lintel);
    propGroup.add(rg);
  }

  // Batch all static environmental storytelling props into 1 draw call per material!
  batchGroupByMaterial(propGroup);

  // 4) Animated Ambient Butterflies fluttering gracefully over Forest & Moonlit meadows!
  if (style === 'kingdom' || style === 'moonveil_sanctuary') {
    const wingGeo = new THREE.PlaneGeometry(0.24, 0.16);
    wingGeo.translate(0.12, 0, 0);
    const bColors = style === 'moonveil_sanctuary' ? [0x8ef7ff, 0xd8a8ff, 0x7ef6d8] : [0xffe066, 0xff9ec4, 0x9ce2ff, 0xfff5dc];
    for (let b = 0; b < 8; b++) {
      const bg = new THREE.Group();
      const bMat = new THREE.MeshBasicMaterial({
        color: bColors[b % bColors.length],
        side: THREE.DoubleSide,
      });
      const wL = new THREE.Mesh(wingGeo, bMat);
      const wR = new THREE.Mesh(wingGeo, bMat);
      wR.scale.x = -1;
      bg.add(wL, wR);
      const cx = (b % 2 === 0 ? -1 : 1) * (5.5 + (b * 1.9) % 10);
      const cz = -12 + b * 2.5;
      bg.position.set(cx, 1.6, cz);
      envRoot.add(bg);
      animatedButterflies.push({
        group: bg,
        wL,
        wR,
        cx,
        cz,
        rx: 2.2 + (b % 3) * 0.9,
        rz: 1.6 + (b % 2) * 1.1,
        speed: 0.75 + (b % 4) * 0.18,
        phase: b * 1.37,
      });
    }
  }

  // F. Level-Specific Weather Particles (Pollen / Falling Snow / Rising Volcanic Ash / Fireflies / Shadow Wisps)
  const weatherMode = envCfg.weather || 'pollen';
  const moteCount = weatherMode === 'snow' || weatherMode === 'ash' ? 140 : 75;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (rand() - 0.5) * 44;
    motePositions[i * 3 + 1] = 0.6 + rand() * 11.0;
    motePositions[i * 3 + 2] = -20 + rand() * 36;
    moteSeeds[i] = rand() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: envCfg.weatherColor,
    size: weatherMode === 'snow' ? 0.28 : 0.24,
    transparent: true,
    opacity: weatherMode === 'snow' ? 0.84 : 0.72,
    depthWrite: false,
    blending: weatherMode === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  envRoot.add(motes);

  // Castle hit flash + dramatic 3D collapse state machine
  let castleDamageFlash = 0;
  let collapsing = false;
  let collapseTime = 0;

  const flashCastle = () => {
    castleDamageFlash = 0.22;
  };

  const startCollapse = () => {
    collapsing = true;
    collapseTime = 0;
    for (let i = 0; i < rubblePieces.length; i++) {
      const rp = rubblePieces[i];
      rp.x = (Math.random() - 0.5) * 18;
      rp.y = 2.0 + Math.random() * 4.5;
      rp.z = -3.0 + Math.random() * 6.5;
      rp.vx = (Math.random() - 0.5) * 9.5;
      rp.vy = 3.5 + Math.random() * 6.5;
      rp.vz = -2.5 + Math.random() * 6.0;
      rp.rx = (Math.random() - 0.5) * 7;
      rp.ry = (Math.random() - 0.5) * 7;
      rp.rz = (Math.random() - 0.5) * 7;
      rp.mesh.scale.setScalar(0.55 + Math.random() * 0.9);
      rp.mesh.position.set(rp.x, rp.y, rp.z);
      rp.mesh.visible = true;
    }
  };

  const resetCastle = () => {
    collapsing = false;
    collapseTime = 0;
    castleDamageFlash = 0;
    stoneMat.emissive.setRGB(0, 0, 0);
    for (let i = 0; i < collapseChunks.length; i++) {
      const ch = collapseChunks[i];
      ch.group.position.copy(ch.basePos);
      ch.group.rotation.set(0, 0, 0);
    }
    for (let i = 0; i < rubblePieces.length; i++) {
      rubblePieces[i].mesh.visible = false;
    }
  };

  let currentQuality = quality;
  let activeMoteCount = quality === 'low' ? Math.floor(moteCount * 0.35) : quality === 'medium' ? Math.floor(moteCount * 0.65) : moteCount;
  moteGeo.setDrawRange(0, activeMoteCount);

  function update(dt, elapsed) {
    waterUniforms.uTime.value = elapsed;
    waterfallUniforms.uTime.value = elapsed;
    windUniforms.uWindTime.value = elapsed;

    // 1. Animate 3D Castle Collapse
    if (collapsing) {
      collapseTime += dt;
      for (let i = 0; i < collapseChunks.length; i++) {
        const ch = collapseChunks[i];
        const localT = Math.max(0, collapseTime - ch.delay);
        const shudder = localT < 0.35 ? Math.sin(collapseTime * 52 + i * 2.1) * 0.14 : 0;
        const fallP = Math.min(1, Math.max(0, (localT - 0.12) / 1.45));
        const ease = fallP * fallP;
        ch.group.position.set(
          ch.basePos.x + ch.shiftX * ease + shudder,
          ch.basePos.y + ch.sinkY * ease,
          ch.basePos.z + ch.shiftZ * ease + shudder * 0.6
        );
        ch.group.rotation.set(ch.tiltX * ease, 0, ch.tiltZ * ease);
      }

      for (let i = 0; i < rubblePieces.length; i++) {
        const rp = rubblePieces[i];
        rp.vy -= 18 * dt;
        rp.x += rp.vx * dt;
        rp.y += rp.vy * dt;
        rp.z += rp.vz * dt;
        if (rp.y < 0.95) {
          rp.y = 0.95;
          rp.vy *= -0.32;
          rp.vx *= 0.68;
          rp.vz *= 0.68;
        }
        rp.mesh.position.set(rp.x, rp.y, rp.z);
        rp.mesh.rotation.x += rp.rx * dt;
        rp.mesh.rotation.y += rp.ry * dt;
        rp.mesh.rotation.z += rp.rz * dt;
      }
    }

    // 2. Flicker warm castle torches gently
    for (let i = 0; i < animatedTorches.length; i++) {
      const t = animatedTorches[i];
      const f = Math.sin(elapsed * 9.5 + t.phase) * 0.5 + Math.sin(elapsed * 16.3 + t.phase) * 0.5;
      if (t.light.visible) {
        t.light.intensity = collapsing ? Math.max(0, 11.0 * (1 - collapseTime * 0.55)) : 11.0 + f * 2.4;
      }
      const flameScale = collapsing ? Math.max(0.01, 1 - collapseTime * 0.5) : 1;
      t.flame.scale.set((1 + f * 0.08) * flameScale, (1 + f * 0.14) * flameScale, (1 + f * 0.08) * flameScale);
    }

    // 3. Wind-flutter royal banners & spire pennants (skipped on low tier)
    if (currentQuality !== 'low') {
      for (let i = 0; i < animatedBanners.length; i++) {
        const b = animatedBanners[i];
        const pos = b.mesh.geometry.attributes.position;
        const base = b.basePositions;
        for (let v = 0; v < pos.count; v++) {
          if (b.horizontal) {
            const bx = base[v * 3];
            const factor = Math.max(0, (bx + 0.575) / 1.15);
            const wave = Math.sin(elapsed * 5.4 - bx * 4.2 + b.phase) * 0.18 * factor;
            pos.setZ(v, base[v * 3 + 2] + wave);
          } else {
            const by = base[v * 3 + 1];
            const factor = Math.max(0, (1.25 - by) / 2.5);
            const wave = Math.sin(elapsed * 3.8 + by * 2.4 + b.phase) * 0.22 * factor;
            pos.setZ(v, base[v * 3 + 2] + wave);
          }
        }
        pos.needsUpdate = true;
      }
    }

    // 4. Animate floating magical castle ornaments
    for (let i = 0; i < animatedOrnaments.length; i++) {
      const o = animatedOrnaments[i];
      o.mesh.rotation.y = elapsed * 1.4 + i;
      o.mesh.position.y = o.baseY + Math.sin(elapsed * 2.3 + i) * 0.18;
    }

    // 5. Animate ambient butterflies
    if (currentQuality !== 'low') {
      for (let i = 0; i < animatedButterflies.length; i++) {
        const bf = animatedButterflies[i];
        const a = elapsed * bf.speed + bf.phase;
        const nx = bf.cx + Math.cos(a) * bf.rx;
        const nz = bf.cz + Math.sin(a * 1.35) * bf.rz;
        const ny = 1.15 + Math.sin(a * 2.7) * 0.45;
        bf.group.rotation.y = Math.atan2(nx - bf.group.position.x, nz - bf.group.position.z);
        bf.group.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * 18 + bf.phase) * 0.85;
        bf.wL.rotation.y = flap;
        bf.wR.rotation.y = -flap;
      }
    }

    // 6. Animate biome weather motes
    const mArr = moteGeo.attributes.position.array;
    for (let i = 0; i < activeMoteCount; i++) {
      const s = moteSeeds[i];
      if (weatherMode === 'snow') {
        mArr[i * 3 + 1] -= dt * (2.6 + (s % 1.4));
        mArr[i * 3] += Math.sin(elapsed * 1.2 + s) * dt * 1.1;
        if (mArr[i * 3 + 1] < 0.2) {
          mArr[i * 3 + 1] = 11.5;
          mArr[i * 3] = (Math.random() - 0.5) * 44;
        }
      } else if (weatherMode === 'ash' || weatherMode === 'wisps') {
        mArr[i * 3 + 1] += dt * (1.8 + (s % 1.2));
        mArr[i * 3] += Math.sin(elapsed * 1.6 + s) * dt * 0.9;
        if (mArr[i * 3 + 1] > 11.5) {
          mArr[i * 3 + 1] = 0.4;
          mArr[i * 3] = (Math.random() - 0.5) * 44;
        }
      } else {
        mArr[i * 3 + 1] = 1.2 + (Math.sin(elapsed * 0.7 + s) * 0.5 + 0.5) * 3.8;
        mArr[i * 3] += Math.sin(elapsed * 0.4 + s) * dt * 0.35;
      }
    }
    moteGeo.attributes.position.needsUpdate = true;

    // 7. Castle red damage tint decay
    if (castleDamageFlash > 0) {
      castleDamageFlash = Math.max(0, castleDamageFlash - dt);
      stoneMat.emissive.setRGB(castleDamageFlash * 1.4, castleDamageFlash * 0.15, 0);
    }
  }

  function setQuality(q) {
    currentQuality = q;
    const enableShadow = q !== 'low';
    sunLight.castShadow = enableShadow;
    const res = q === 'high' ? 2048 : 1024;
    if (enableShadow && sunLight.shadow.mapSize.x !== res) {
      sunLight.shadow.mapSize.set(res, res);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    castleGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.boundingSphere === null) obj.geometry.computeBoundingSphere();
      if (obj.isMesh && obj.geometry?.boundingSphere && obj.geometry.boundingSphere.radius < 1.1) {
        obj.castShadow = q === 'high';
      }
    });
    for (let i = 0; i < animatedTorches.length; i++) {
      animatedTorches[i].light.visible = q !== 'low';
    }
    for (let i = 0; i < animatedButterflies.length; i++) {
      animatedButterflies[i].group.visible = q !== 'low';
    }
    windUniforms.uWindAmp.value = q === 'low' ? 0.0 : q === 'medium' ? 0.72 : 1.0;
    grassMesh.count = q === 'low' ? 95 : q === 'medium' ? 240 : maxGrass;
    flowerMesh.count = q === 'low' ? 28 : q === 'medium' ? 56 : flowerCount;
    activeMoteCount = q === 'low' ? Math.floor(moteCount * 0.35) : q === 'medium' ? Math.floor(moteCount * 0.65) : moteCount;
    moteGeo.setDrawRange(0, activeMoteCount);
  }
  setQuality(quality);

  function dispose() {
    scene.remove(envRoot);
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    envRoot.traverse((obj) => {
      if (obj.geometry && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || seenMat.has(mat)) continue;
          seenMat.add(mat);
          for (const val of Object.values(mat)) {
            if (val && val.isTexture && !seenTex.has(val)) {
              seenTex.add(val);
              val.dispose();
            }
          }
          mat.dispose();
        }
      }
      if (typeof obj.dispose === 'function' && obj.isInstancedMesh) {
        obj.dispose();
      }
    });
    if (scene.environment === envRT.texture) scene.environment = null;
    envRT.dispose();
  }

  return {
    levelId: cfg.id,
    seasonId: cfg.seasonId,
    castleGroup,
    obstacles,
    sunLight,
    flashCastle,
    startCollapse,
    resetCastle,
    setQuality,
    update,
    dispose,
  };
}

import * as THREE from 'three';
import { getLevelConfig } from '../data/levelConfigs.js';
import { AssetLibrary } from '../utils/AssetLibrary.js';
import {
  createBattlefieldTextures,
  createCastleStoneTexture,
  createContactShadowTexture,
  createRockDetailMaps,
  createRoofTileTexture,
  createWoodTexture,
} from '../utils/textures.js';
import {
  batchGroupByMaterial,
  createBushClusterGeometry,
  createCobbleSlabGeometry,
  createFlowerClusterGeometry,
  createGnarledTrunkGeometry,
  createGrassTuftGeometry,
  createLayeredPineGeometry,
  createMushroomClusterGeometry,
  createOakCrownGeometry,
  createSculptedCatCrest,
  createSculptedRockGeometries,
} from './StylizedGeometry.js';

// Stage 8 Commercial-Grade Stylized 3D Fantasy Environment & Cat Castle Builder:
// - Real CC0 Poly Haven PBR textures (albedo + normalGL + roughness) for grass, snow, volcanic rock, cobblestone, castle brick, and oak planks
// - Real CC0 Poly Haven 1K HDRI IBL calibrated against single-sun directional shadows (crisp warm-key vs cool-shadow contrast)
// - Curved ribbon Royal Cobblestone Road with dirt-to-grass feathered transition & beveled border curbstones
// - Sculpted CC0 Quaternius & KayKit GLB architecture integrated into the Cat Castle (spires, decorated pillars, royal banners, wall torches, treasury)
// - InstancedMesh CC0 Quaternius multi-branch trees, mountain ridges, mossy boulders, bushes, flowers, stumps, logs, lilypads, fences & village landmarks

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
  const animatedLeaves = [];
  const waterfallUniforms = { uTime: { value: 0 } };
  const windUniforms = { uWindTime: { value: 0 }, uWindAmp: { value: quality === 'low' ? 0.0 : 1.0 } };
  const obstacles = []; // { x, z, radius } for ground enemy obstacle avoidance

  // Deterministic PRNG per level/season so environment composition stays artistic & reproducible
  let rngState = (cfg.seasonId * 7919 + 1337) >>> 0;
  const rand = () => {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  // 1. Level-specific Sky backdrop + Atmospheric depth fog + Real Poly Haven 1K HDRI IBL (or PMREM fallback)
  scene.background = new THREE.Color(envCfg.skyBg);
  scene.fog = new THREE.FogExp2(envCfg.fogColor, Math.max(0.0085, (envCfg.fogDensity || 0.0075) * 1.15));

  const sunDirVec = new THREE.Vector3(24, 32, 17).normalize();
  let envRT = null;
  if (AssetLibrary.hdri && style !== 'shadowclaw_keep' && style !== 'volcano_bastion') {
    scene.environment = AssetLibrary.hdri;
    // Calibrated IBL fill: rich reflections on gold/steel/water without washing out shadow depth!
    scene.environmentIntensity = style === 'frost_citadel' ? 0.52 : style === 'moonveil_sanctuary' ? 0.34 : 0.44;
    if (scene.environmentRotation) scene.environmentRotation.set(0, 0.72, 0);
  } else {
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
            col += sunColor * (pow(sunAmt, 36.0) * 0.65 + pow(sunAmt, 8.0) * 0.16);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    envScene.add(skyDome);
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = Math.min(0.68, (envCfg.envIntensity || 0.55));
    skyDome.geometry.dispose();
    skyDome.material.dispose();
    pmrem.dispose();
  }

  // 2. Calibrated 3-Point Stylized Fantasy Lighting (strong sunlit key vs cool shadowed bounce!)
  const hemi = new THREE.HemisphereLight(envCfg.hemiSky, envCfg.hemiGround, envCfg.hemiIntensity * 0.78);
  envRoot.add(hemi);

  const sunLight = new THREE.DirectionalLight(envCfg.sunColor, envCfg.sunIntensity * 1.18);
  sunLight.position.set(24, 32, 17);
  sunLight.target.position.set(0, 0, 2);
  sunLight.castShadow = quality !== 'low';
  const shadowRes = quality === 'high' ? 2048 : 1024;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 82;
  sunLight.shadow.bias = -0.00024;
  sunLight.shadow.normalBias = 0.042;
  sunLight.shadow.radius = 2.5;
  sunLight.shadow.intensity = 0.86;
  envRoot.add(sunLight);
  envRoot.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(envCfg.rimColor, envCfg.rimIntensity * 0.92);
  rimLight.position.set(-22, 15, -26);
  envRoot.add(rimLight);

  // Shared road spline function (used for terrain dirt-blending, royal road ribbon, curbstones & vegetation clearance!)
  const roadCenterXAt = (z) => {
    const t = Math.max(0, Math.min(1, (6.4 - z) / 31.0));
    return Math.sin(t * Math.PI * 1.35) * 3.62 * Math.sin(t * Math.PI);
  };

  // 3. Sculpted Stylized Battlefield Terrain (84x84 grid + Real CC0 Poly Haven PBR Maps + Vertex Color Blending!)
  const groundPbrKey =
    style === 'frost_citadel'
      ? 'snow'
      : style === 'volcano_bastion'
        ? 'volcanic'
        : 'grass';
  const polyGround = AssetLibrary.getPbrTextures(groundPbrKey, 14, 14);
  const fallbackGround = polyGround
    ? null
    : createBattlefieldTextures(maxAniso, envCfg.terrainPalette, texResGround);
  const groundMap = polyGround ? polyGround.map : fallbackGround.map;
  const groundNormal = polyGround ? polyGround.normalMap : fallbackGround.normalMap;
  const groundRough = polyGround ? polyGround.roughnessMap : fallbackGround.roughnessMap;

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
      // Subtle organic meadow undulations outside the central road
      y += Math.sin(x * 0.28 + z * 0.22) * 0.14 + Math.cos(x * 0.16 - z * 0.31) * 0.09;
    }
    return y;
  };

  // Biome-calibrated vertex color blending over Poly Haven PBR maps (vibrant fantasy meadow warmth, dirt roadbed shoulder, mossy shade!)
  const terrainTintCfg = {
    kingdom: { base: new THREE.Color(0x7ac758), warm: new THREE.Color(0xa8db68), shade: new THREE.Color(0x3f7344), dirt: new THREE.Color(0xb89668) },
    frost_citadel: { base: new THREE.Color(0xe6f2fc), warm: new THREE.Color(0xf4f9ff), shade: new THREE.Color(0xa6c4de), dirt: new THREE.Color(0xb8c8d8) },
    volcano_bastion: { base: new THREE.Color(0x705852), warm: new THREE.Color(0x8c6352), shade: new THREE.Color(0x3b2c2a), dirt: new THREE.Color(0x543c36) },
    moonveil_sanctuary: { base: new THREE.Color(0x4a8a96), warm: new THREE.Color(0x66aba8), shade: new THREE.Color(0x284b63), dirt: new THREE.Color(0x647896) },
    shadowclaw_keep: { base: new THREE.Color(0x62507a), warm: new THREE.Color(0x7a6294), shade: new THREE.Color(0x362a48), dirt: new THREE.Color(0x564866) },
  }[style];

  const posAttr = groundGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const vCol = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = terrainHeightAt(x, z);
    posAttr.setY(i, y);

    if (polyGround) {
      const macroNoise = 0.5 + 0.5 * (Math.sin(x * 0.11 + z * 0.09) * 0.6 + Math.cos(x * 0.21 - z * 0.17) * 0.4);
      vCol.copy(terrainTintCfg.base).lerp(terrainTintCfg.warm, macroNoise * 0.45);
      // Darker mossy shade on outer hills & riverbank slopes
      const moatCenterZ = 9.4 + Math.sin(x * 0.14) * 0.7;
      const bankShade = Math.max(0, 1 - Math.abs(z - moatCenterZ) / 4.2);
      const ridgeShade = Math.min(1, Math.max(0, (Math.max(Math.abs(x) - 16, Math.abs(z + 2) - 18)) / 10));
      vCol.lerp(terrainTintCfg.shade, Math.min(0.62, bankShade * 0.38 + ridgeShade * 0.52));
      // Warm worn dirt roadbed shoulder framing the curved cobblestone road
      if (z < 7.2 && z > -25.5) {
        const rd = Math.abs(x - roadCenterXAt(z));
        const dirtFactor = Math.max(0, 1 - Math.max(0, rd - 1.7) / 2.2);
        vCol.lerp(terrainTintCfg.dirt, dirtFactor * 0.75);
      }
      // Subtle courtyard shadow halo around Castle plinth
      if (z > 10.5 && Math.abs(x) < 16) {
        vCol.lerp(terrainTintCfg.shade, 0.22);
      }
    } else {
      vCol.setRGB(1, 1, 1);
    }
    colArr[i * 3] = vCol.r;
    colArr[i * 3 + 1] = vCol.g;
    colArr[i * 3 + 2] = vCol.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMap,
    normalMap: groundNormal,
    normalScale: new THREE.Vector2(style === 'frost_citadel' ? 0.55 : 0.95, style === 'frost_citadel' ? 0.55 : 0.95),
    roughnessMap: groundRough,
    roughness: style === 'frost_citadel' ? 0.72 : 0.95,
    metalness: style === 'frost_citadel' ? 0.05 : 0.0,
    vertexColors: true,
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
        float estDepth = max(0.06, (1.0 - bankEdge * bankEdge) * 1.25);
        vec3 transmittance = exp(-vec3(0.68, 0.25, 0.21) * estDepth * 1.65);

        // Visible dappled riverbed pebbles through translucent shallow water
        float pebblePat = sin(vWorldPos.x * 4.2 + sin(vWorldPos.z * 3.8)) * cos(vWorldPos.z * 4.6 - vWorldPos.x * 2.1);
        vec3 bedColor = mix(vec3(0.32, 0.30, 0.23), vec3(0.54, 0.48, 0.36), 0.5 + 0.5 * pebblePat);
        bedColor = mix(bedColor, vec3(0.14, 0.24, 0.20), smoothstep(0.3, 0.9, estDepth));

        // Crisp stylized sunlit caustics & delicate flowing current ribbons
        float caust = causticPattern(flowUv * 0.78, uTime) * (1.0 - bankEdge * 0.55) * 0.38;
        float streak = smoothstep(0.80, 0.97, sin(flowUv.x * 1.45 + sin(flowUv.y * 2.7) * 1.35)) * (1.0 - bankEdge) * 0.14;
        vec3 bodyColor = mix(uDeepColor, uShallowColor, transmittance.g * 0.82) * 0.84 + bedColor * transmittance * 0.44 + (caust + streak) * uSunColor;

        // Sun specular sparkle + subtle reflected bank-canopy warmth near shoreline
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 165.0) * 1.55;
        vec3 envRefl = mix(skyRefl, skyRefl * vec3(0.76, 0.88, 0.74), smoothstep(0.55, 0.95, bankEdge) * 0.45);

        // Multi-scale organic lapping shoreline foam + bridge-pier whitewater eddies
        float shoreRipple = sin(vWorldPos.x * 2.2 - uTime * 2.4) * 0.055 + sin(vWorldPos.x * 5.7 + uTime * 1.8) * 0.028;
        float shoreFoam = smoothstep(0.77, 0.96, bankEdge + shoreRipple + vCrest * 0.10);
        float pierDist = min(abs(vWorldPos.x - 1.95), abs(vWorldPos.x + 1.95));
        float pierEddy = exp(-pierDist * pierDist * 1.45) * smoothstep(0.18, 0.78, 0.5 + 0.5 * sin(vWorldPos.z * 5.4 - uTime * 4.5)) * 0.8;
        float crestFoam = smoothstep(0.76, 0.96, vCrest) * 0.26;
        float foam = clamp(shoreFoam * 0.68 + pierEddy + crestFoam, 0.0, 1.0);

        // Volcanic magma crust contrast vs translucent natural river water / glacial ice
        vec3 col = mix(bodyColor, envRefl, clamp(fresnel * (1.22 - uGlow * 0.7) + 0.08, 0.08, 0.84)) + uSunColor * spec;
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
          col = mix(col, uFoamColor, foam * 0.74);
          col += uShallowColor * uGlow * (0.52 + 0.42 * vCrest);
        }

        float shoreTrans = mix(0.92, 0.62, smoothstep(0.52, 0.92, bankEdge));
        float alpha = smoothstep(1.0, 0.86, bankEdge) * (uBiomeMode > 1.5 ? 0.98 : max(shoreTrans, foam * 0.88));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const moatWater = new THREE.Mesh(waterGeo, waterMat);
  moatWater.position.set(0, -0.22, 9.4);
  moatWater.renderOrder = 2;
  envRoot.add(moatWater);

  // 5. Real CC0 Poly Haven PBR Materials for Cat Castle Stonework & Oak Timber (with procedural fallback)
  const stoneTex = AssetLibrary.getPbrTextures('castle_stone', 2.6, 1.8) || createCastleStoneTexture(maxAniso, texResDetail);
  const roofTex = createRoofTileTexture(maxAniso, texResDetail);
  const woodTex = AssetLibrary.getPbrTextures('wood_plank', 2.0, 2.0) || createWoodTexture(maxAniso, texResDetail);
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

  // 5C. Continuous Poly Haven PBR Cobblestone Royal Highway with Feathered Dirt Edges + Sculpted 3D Curbstones
  const cobbleBaseHex =
    style === 'frost_citadel'
      ? 0xb8cede
      : style === 'volcano_bastion'
        ? 0x695652
        : style === 'moonveil_sanctuary'
          ? 0x7e96ba
          : style === 'shadowclaw_keep'
            ? 0x675a7d
            : 0xc2b090;

  // Build curved ribbon mesh along roadCenterXAt(z) with real Poly Haven cobblestone_floor_001 PBR + smooth feathered sides!
  const polyCobble = AssetLibrary.getPbrTextures('cobble', 1.4, 9.5);
  if (polyCobble) {
    const segLen = 48;
    const segWid = 8;
    const rVerts = [];
    const rUvs = [];
    const rIndices = [];
    for (let i = 0; i <= segLen; i++) {
      const v = i / segLen;
      const z = 6.75 - v * 31.0;
      const cx = roadCenterXAt(z);
      const flare = z > 4.2 ? 1.0 + ((z - 4.2) / 2.55) * 0.42 : 1.0;
      const halfW = 2.65 * flare;
      for (let j = 0; j <= segWid; j++) {
        const u = j / segWid;
        const x = cx + (u - 0.5) * 2 * halfW;
        const y = terrainHeightAt(x, z) + 0.035;
        rVerts.push(x, y, z);
        rUvs.push(u, v);
      }
    }
    for (let i = 0; i < segLen; i++) {
      for (let j = 0; j < segWid; j++) {
        const a = i * (segWid + 1) + j;
        const b = a + 1;
        const c = a + (segWid + 1);
        const d = c + 1;
        // Counter-clockwise winding facing +Y so road ribbon renders cleanly upward!
        rIndices.push(a, b, c, b, d, c);
      }
    }
    const roadRibbonGeo = new THREE.BufferGeometry();
    roadRibbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
    roadRibbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    roadRibbonGeo.setIndex(rIndices);
    roadRibbonGeo.computeVertexNormals();

    const roadRibbonMat = new THREE.MeshStandardMaterial({
      map: polyCobble.map,
      normalMap: polyCobble.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: polyCobble.roughnessMap,
      color: cobbleBaseHex,
      roughness: style === 'frost_citadel' ? 0.62 : 0.88,
      metalness: 0.03,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    roadRibbonMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRoadRawUv;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRoadRawUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRoadRawUv;')
        .replace(
          '#include <dithering_fragment>',
          `float edgeDist = abs(vRoadRawUv.x - 0.5) * 2.0;
          float organicEdge = edgeDist + sin(vRoadRawUv.y * 54.0) * 0.07 + cos(vRoadRawUv.y * 23.0) * 0.05;
          float sideFade = 1.0 - smoothstep(0.68, 0.99, organicEdge);
          float endFade = smoothstep(0.0, 0.04, vRoadRawUv.y) * smoothstep(1.0, 0.90, vRoadRawUv.y);
          gl_FragColor.a *= sideFade * endFade;
          #include <dithering_fragment>`
        );
    };
    const roadRibbon = new THREE.Mesh(roadRibbonGeo, roadRibbonMat);
    roadRibbon.receiveShadow = true;
    roadRibbon.renderOrder = 1;
    envRoot.add(roadRibbon);
  }

  // Sculpted 3D Border Curbstones & Weathered Cobble Accent Slabs framing road shoulders & bridge plaza!
  const cobbleGeoHex = createCobbleSlabGeometry(6);
  const cobbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: polyCobble ? polyCobble.normalMap : rockMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: polyCobble ? polyCobble.roughnessMap : rockMaps.roughnessMap,
    roughness: style === 'frost_citadel' ? 0.6 : 0.88,
    metalness: style === 'volcano_bastion' ? 0.12 : 0.04,
  });
  const cobbleSpots = [];
  for (let row = 0; row < 32; row++) {
    const z = 5.4 - row * 0.88;
    const cx = roadCenterXAt(z);
    const halfSpan = row < 3 ? 2.55 : 2.15;
    // Irregular weathered curb boulders lining both sides of the royal cobblestone road
    for (const side of [-1, 1]) {
      if ((row + (side > 0 ? 1 : 0)) % 3 === 0) continue;
      const ex = cx + side * (halfSpan + 0.15 + (rand() - 0.3) * 0.36);
      const ez = z + (rand() - 0.5) * 0.36;
      cobbleSpots.push({ x: ex, z: ez, sx: 0.56 + rand() * 0.42, sz: 0.44 + rand() * 0.3, sy: 0.95 + rand() * 0.4, rot: (rand() - 0.5) * 0.9 });
    }
    // Only fill central slabs if Poly Haven road ribbon failed to load
    if (!polyCobble) {
      const fx = cx + (rand() - 0.5) * 2.2;
      cobbleSpots.push({ x: fx, z: z + (rand() - 0.5) * 0.25, sx: 0.72 + rand() * 0.36, sz: 0.58 + rand() * 0.3, sy: 0.65, rot: (rand() - 0.5) * 0.5 });
    }
  }
  // Fanned bridge-mouth stone plaza border
  for (let a = 0; a < 18; a++) {
    const ang = -Math.PI * 0.92 + (a / 17) * Math.PI * 0.84;
    const ring = 2.95 + (a % 2) * 0.45;
    const sx = Math.cos(ang) * ring * 1.15;
    const sz = 6.72 + Math.sin(ang) * ring * 0.65;
    if (sz > 6.7) continue;
    cobbleSpots.push({ x: sx, z: sz, sx: 0.74 + rand() * 0.32, sz: 0.56 + rand() * 0.26, sy: 0.85, rot: -ang });
  }

  const cobbleInst = new THREE.InstancedMesh(cobbleGeoHex, cobbleMat, cobbleSpots.length);
  cobbleInst.receiveShadow = true;
  const baseCobbleCol = new THREE.Color(cobbleBaseHex);
  const cobbleTmpCol = new THREE.Color();
  const cobbleHsl = { h: 0, s: 0, l: 0 };
  baseCobbleCol.getHSL(cobbleHsl);
  cobbleSpots.forEach((st, i) => {
    dummy.position.set(st.x, terrainHeightAt(st.x, st.z) - 0.015, st.z);
    dummy.rotation.set(0, st.rot, 0);
    dummy.scale.set(st.sx, st.sy, st.sz);
    dummy.updateMatrix();
    cobbleInst.setMatrixAt(i, dummy.matrix);
    cobbleTmpCol.setHSL(
      cobbleHsl.h + (rand() - 0.5) * 0.04,
      Math.max(0.04, cobbleHsl.s + (rand() - 0.5) * 0.08),
      Math.max(0.14, Math.min(0.84, cobbleHsl.l + (rand() - 0.5) * 0.14))
    );
    cobbleInst.setColorAt(i, cobbleTmpCol);
  });
  envRoot.add(cobbleInst);

  // Twin Mini Waterfall Cascade Outcrops + Animated Frothy Splash Pools at outer hillside bends (x = ±23.8)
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
    const splashPool = new THREE.Mesh(new THREE.CircleGeometry(1.55, 16).rotateX(-Math.PI / 2), waterfallMat);
    splashPool.position.set(-side * 0.45, -0.14, 0);
    wfGroup.add(cliffRock, fallSheet, splashPool);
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

  // Two-tier Stone Foundation Plinth + Grounded Contact AO Skirt + Paved Courtyard Terrace
  const contactAoTex = createContactShadowTexture();
  const aoSkirtMat = new THREE.MeshBasicMaterial({
    map: contactAoTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const castleAo = new THREE.Mesh(new THREE.PlaneGeometry(31.5, 14.8).rotateX(-Math.PI / 2), aoSkirtMat);
  castleAo.position.set(0, 0.04, 1.1);
  castleGroup.add(castleAo);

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

    // Heavy oak catwalk timber beams framing the curtain wall walkway (crisp architectural contrast from above!)
    for (const tz of [-0.72, 0.78]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(6.25, 0.08, 0.2), woodMat);
      beam.position.set(0, 1.43, tz);
      wallChunk.add(beam);
    }
    // Sculpted KayKit Heraldic Banner draped down outer curtain wall masonry face
    const seasonBannerKey =
      style === 'frost_citadel' || style === 'moonveil_sanctuary'
        ? 'castle/banner_blue'
        : style === 'volcano_bastion' || style === 'shadowclaw_keep'
          ? 'castle/banner_yellow'
          : 'castle/banner_red';
    const glbWallBanner = AssetLibrary.instantiateStatic(seasonBannerKey, 1.48, { castShadow: false, receiveShadow: true });
    if (glbWallBanner) {
      glbWallBanner.position.set(0, -0.08, -1.28);
      glbWallBanner.rotation.y = Math.PI;
      wallChunk.add(glbWallBanner);
    } else {
      const wallBanner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.18, 0.08), bannerMat);
      wallBanner.position.set(0, 0.62, -1.24);
      const wallBannerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.1), goldMat);
      wallBannerTrim.position.set(0, 1.18, -1.24);
      wallChunk.add(wallBanner, wallBannerTrim);
    }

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

  // Corner sculpted stone pillars framing gatehouse pilasters (KayKit CC0!)
  const pillarTint = style === 'kingdom' ? undefined : castlePalette.stone;
  for (const sx of [-2.48, 2.48]) {
    const gPillar = AssetLibrary.instantiateStatic('castle/pillar_decorated', 3.02, {
      tintColor: pillarTint,
      tintStrength: 0.55,
      castShadow: true,
      receiveShadow: true,
    });
    if (gPillar) {
      gPillar.position.set(sx, 0, -1.36);
      gPillar.scale.multiply(new THREE.Vector3(0.55, 1.0, 0.55));
      gateChunk.add(gPillar);
    } else {
      for (let q = 0; q < 4; q++) {
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.34), darkStoneMat);
        quoin.position.set(sx, 0.45 + q * 0.68, -1.36);
        gateChunk.add(quoin);
      }
    }
    const sconce = AssetLibrary.instantiateStatic('castle/torch_mounted', 0.92, { castShadow: false });
    if (sconce) {
      sconce.position.set(sx * 0.72, 1.65, -1.52);
      sconce.rotation.y = Math.PI;
      gateChunk.add(sconce);
    }
  }

  const gateCornice = new THREE.Mesh(new THREE.BoxGeometry(5.38, 0.26, 3.06), darkStoneMat);
  gateCornice.position.set(0, 3.02, 0);
  gateChunk.add(gateCornice);

  // Ornate Storybook Gatehouse Watch-Pavilion Crown: timber rafters, stone corner pinnacles,
  // stepped octagonal parapet collar & sculpted 3D Golden Cat Crown Medallion (stunning from top-down!)
  const gateDeck = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.12, 2.55), royalTileMat);
  gateDeck.position.set(0, 3.16, 0);
  gateDeck.receiveShadow = true;
  const gateGoldBorder = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.08, 2.04), goldMat);
  gateGoldBorder.position.set(0, 3.22, 0);
  const gateDeckInner = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.09, 1.66), warmFloorMat);
  gateDeckInner.position.set(0, 3.24, 0);
  // Exposed heavy oak timber ceiling beams framing the gatehouse deck
  for (const bx of [-2.18, 2.18]) {
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 2.58), woodMat);
    gBeam.position.set(bx, 3.26, 0);
    gateChunk.add(gBeam);
  }
  for (const bz of [-1.18, 1.18]) {
    const gCross = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.16, 0.18), woodMat);
    gCross.position.set(0, 3.26, bz);
    gateChunk.add(gCross);
  }
  // 4 Carved Stone Corner Pinnacles with golden orb finials anchoring the gatehouse silhouette
  for (const px of [-2.38, 2.38]) {
    for (const pz of [-1.25, 1.25]) {
      const pinn = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.72, 6), trimStoneMat);
      pinn.position.set(px, 3.48, pz);
      const pOrb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), goldMat);
      pOrb.position.set(px, 3.9, pz);
      gateChunk.add(pinn, pOrb);
    }
  }
  // Raised octagonal stone plinth + sculpted 3D Golden Cat Guardian Crown on top of gatehouse
  const gateCrestBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.12, 8), darkStoneMat);
  gateCrestBase.position.set(0, 3.31, 0);
  const gateCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 6, 16).rotateX(Math.PI / 2), goldMat);
  gateCrestRing.position.set(0, 3.38, 0);
  const gateCrestDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.1, 16), goldMat);
  gateCrestDisc.position.set(0, 3.38, 0);
  for (const es of [-1, 1]) {
    const roofEar = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 4), goldMat);
    roofEar.position.set(es * 0.34, 3.44, -0.44);
    roofEar.rotation.x = -Math.PI / 2;
    const roofEye = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), windowGlowMat);
    roofEye.position.set(es * 0.18, 3.45, -0.1);
    gateChunk.add(roofEar, roofEye);
  }
  gateChunk.add(gateDeck, gateGoldBorder, gateDeckInner, gateCrestBase, gateCrestRing, gateCrestDisc);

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
      // Rear Corner Spire Turrets: unified Poly Haven brick masonry + sculpted royal slate spire roof + golden finial & pennant!
      const collar = new THREE.Mesh(new THREE.TorusGeometry(t.r * 1.14, 0.09, 6, 18).rotateX(Math.PI / 2), goldMat);
      collar.position.set(0, bodyH + 0.22, 0);
      tChunk.add(collar);

      // 4 carved stone buttress pilasters around each rear turret for deep architectural silhouette!
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + Math.PI / 4;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, bodyH * 0.92, 0.36), darkStoneMat);
        rib.position.set(Math.cos(ang) * (t.r * 1.02), bodyH * 0.46, Math.sin(ang) * (t.r * 1.02));
        rib.rotation.y = -ang;
        tChunk.add(rib);
      }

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
        const spireHeight = style === 'frost_citadel' || style === 'shadowclaw_keep' ? t.roofH * 1.38 : t.roofH * 1.12;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.24, spireHeight, style === 'shadowclaw_keep' ? 6 : 18), roofMat);
        cap.position.set(0, bodyH + 0.24 + spireHeight * 0.5, 0);
        cap.castShadow = true;
        tChunk.add(cap);
        tipY = bodyH + 0.24 + spireHeight + 0.14;
        const tip = new THREE.Mesh(
          style === 'frost_citadel' ? new THREE.OctahedronGeometry(0.28, 0) : new THREE.SphereGeometry(0.24, 10, 8),
          style === 'frost_citadel' ? windowGlowMat : goldMat
        );
        tip.position.set(0, tipY, 0);
        tChunk.add(tip);
      }

      if (style !== 'volcano_bastion') {
        const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 6), goldMat);
        flagPole.position.set(0, tipY + 0.62, 0);
        const pennant = new THREE.Mesh(pennantGeo.clone(), bannerMat);
        pennant.position.set(0.58, tipY + 1.02, 0);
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
        // Carved stone machicolation corbel + timber bracket supporting upper tower gallery
        const mach = new THREE.Mesh(corbelGeo, darkStoneMat);
        mach.position.set(Math.cos(ang) * (t.r * 1.07), bodyH - 0.12, Math.sin(ang) * (t.r * 1.07));
        mach.rotation.y = -ang;
        tChunk.add(tm, mach);
      }

      // Tall fluttering royal war-standard mounted on outer rim of Cannon Towers (clear of cat unit!)
      if (t.kind === 'cannon') {
        const stdPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.45, 6), goldMat);
        stdPole.position.set(t.side * (t.r * 0.92), bodyH + 1.35, 0.25);
        const stdTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), goldMat);
        stdTip.position.set(t.side * (t.r * 0.92), bodyH + 2.62, 0.25);
        const stdFlag = new THREE.Mesh(pennantGeo.clone(), bannerMat);
        stdFlag.position.set(t.side * (t.r * 0.92) + 0.58, bodyH + 2.25, 0.25);
        tChunk.add(stdPole, stdTip, stdFlag);
        animatedBanners.push({
          mesh: stdFlag,
          basePositions: stdFlag.geometry.attributes.position.array.slice(),
          phase: t.side * 3.1,
          horizontal: true,
        });
      }
    }
  }

  // Sculpted GLB Courtyard Foliage, Royal Treasury Chest & Supply Barrels (zero primitive blobs!)
  const courtyardGlbs = new THREE.Group();
  castleGroup.add(courtyardGlbs);
  const courtBushKey = style === 'frost_citadel' ? 'env/bush_snow_1' : 'env/bush_2';
  for (const [sx, sz] of [[-11.2, 0.4], [11.2, 0.4], [-4.8, 4.9], [4.8, 4.9]]) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.34, 8), darkStoneMat);
    planter.position.set(sx, 1.18, sz);
    castleGroup.add(planter);
    const glbShrub = AssetLibrary.instantiateStatic(courtBushKey, 1.12, { castShadow: true, receiveShadow: true });
    if (glbShrub) {
      glbShrub.position.set(sx, 1.24, sz);
      glbShrub.rotation.y = sx * 0.7;
      courtyardGlbs.add(glbShrub);
    } else {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), bushMat);
      shrub.position.set(sx, 1.52, sz);
      shrub.scale.set(1.12, 0.78, 1.12);
      shrub.castShadow = true;
      castleGroup.add(shrub);
    }
  }
  const royalChest = AssetLibrary.instantiateStatic('castle/chest_gold', 0.92, { castShadow: true, receiveShadow: true });
  if (royalChest) {
    royalChest.position.set(4.5, 1.06, -0.35);
    royalChest.rotation.y = -0.55;
    courtyardGlbs.add(royalChest);
  }
  for (const [bx, bz, key] of [[-4.4, -0.35, 'props/barrel'], [-3.65, -0.55, 'props/crate'], [3.75, -0.7, 'props/barrel']]) {
    const prop = AssetLibrary.instantiateStatic(key, 0.86, { castShadow: true, receiveShadow: true });
    if (prop) {
      prop.position.set(bx, 1.06, bz);
      prop.rotation.y = bx * 0.9;
      courtyardGlbs.add(prop);
    }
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

    // Carved stone bridge-end bollards with golden orbs + curved stone abutment wing-walls into riverbank
    const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.42), trimStoneMat);
    bollard.position.set(bx, 0.62, -8.35);
    bollard.castShadow = true;
    const bollardCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), goldMat);
    bollardCap.position.set(bx, 1.18, -8.35);
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.54, 0.44), darkStoneMat);
    wingWall.position.set(bx + Math.sign(bx) * 0.85, 0.28, -8.25);
    wingWall.rotation.y = Math.sign(bx) * 0.24;
    castleGroup.add(bollard, bollardCap, wingWall);

    // Taut diagonal iron drawbridge chain linking outer bridge rail to gatehouse winch ring!
    const chainLen = Math.hypot(3.45, 2.38);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, chainLen, 6), ironMat);
    chain.position.set(bx * 0.96, 1.98, -6.28);
    chain.rotation.x = Math.atan2(3.45, 2.38);
    castleGroup.add(chain);
  }

  // Twin Sculpted Medieval Torch Braziers flanking outer drawbridge entry (KayKit torch_lit + real warm flame light)
  const flameMat = new THREE.MeshStandardMaterial({
    color: envCfg.torchFlame,
    emissive: new THREE.Color(envCfg.torchColor),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  for (const tx of [-2.58, 2.58]) {
    const torchGlb = AssetLibrary.instantiateStatic('castle/torch_lit', 1.85, { castShadow: true, receiveShadow: true });
    if (torchGlb) {
      torchGlb.position.set(tx, 0.12, -8.22);
      courtyardGlbs.add(torchGlb);
    } else {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.55, 8), ironMat);
      post.position.set(tx, 0.78, -8.22);
      post.castShadow = true;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.26, 8), darkStoneMat);
      bowl.position.set(tx, 1.52, -8.22);
      castleGroup.add(post, bowl);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.48, 7), flameMat);
    flame.position.set(tx, 1.98, -8.22);
    castleGroup.add(flame);

    const light = new THREE.PointLight(envCfg.torchColor, 12.5, 10.5, 2);
    light.position.set(tx, 2.3, -8.22);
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

  // Batch static procedural sub-meshes inside each collapse chunk & castle base (skipping GLB subtrees to keep their textures/materials intact!)
  const animatedSet = new Set([
    ...animatedBanners.map((b) => b.mesh),
    ...animatedOrnaments.map((o) => o.mesh),
    ...animatedTorches.map((t) => t.flame),
    ...rubblePieces.map((r) => r.mesh),
    courtyardGlbs,
  ]);
  // Mark every GLB mesh inside collapse chunks so batchGroupByMaterial leaves shared GLB geometries untouched!
  for (const ch of collapseChunks) {
    ch.group.traverse((obj) => {
      if (obj.isMesh && obj.geometry?.userData?.sharedAsset) animatedSet.add(obj);
    });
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

  // A. Composed Multi-Species Groves using REAL CC0 Quaternius Multi-Branch GLB Trees (InstancedMesh!)
  // Every tree has sculpted branching trunks, layered canopies, natural color warmth variation, and GPU wind sway!
  const heroGroves = [
    // Curated framing groves clearly visible on left & right battlefield flanks (outside combat/bridge lanes!)
    { x: -18.0, z: -15.4, h: 6.4, sp: 0 },
    { x: -19.8, z: -10.8, h: 5.2, sp: 3 },
    { x: -17.4, z: -3.2, h: 6.1, sp: 1 },
    { x: -19.2, z: 3.4, h: 5.5, sp: 4 },
    { x: -16.6, z: 5.0, h: 4.3, sp: 2 },
    { x: 18.2, z: -15.0, h: 6.2, sp: 3 },
    { x: 19.6, z: -9.6, h: 5.8, sp: 0 },
    { x: 17.6, z: -2.2, h: 6.3, sp: 2 },
    { x: 19.0, z: 3.6, h: 5.4, sp: 4 },
    { x: 16.8, z: 5.2, h: 4.4, sp: 1 },
    { x: -11.4, z: -19.4, h: 6.0, sp: 1 },
    { x: 11.8, z: -19.2, h: 6.2, sp: 3 },
    { x: -14.8, z: -18.6, h: 4.8, sp: 5 },
    { x: 15.2, z: -18.2, h: 5.0, sp: 6 },
  ];

  // Pick biome-appropriate CC0 Quaternius tree species roster
  const treeRosterByStyle = {
    kingdom: [
      'env/tree_oak_1',
      'env/tree_oak_2',
      'env/tree_oak_3',
      'env/tree_pine_1',
      'env/tree_pine_2',
      'env/tree_birch_1',
      'env/tree_willow_1',
    ],
    frost_citadel: ['env/tree_snow_pine_1', 'env/tree_snow_pine_2', 'env/tree_snow_oak_1'],
    volcano_bastion: ['env/tree_dead_1', 'env/tree_dead_2'],
    moonveil_sanctuary: ['env/tree_willow_1', 'env/tree_birch_1', 'env/tree_pine_2'],
    shadowclaw_keep: ['env/tree_dead_1', 'env/tree_dead_2', 'env/tree_autumn_1'],
  }[style];

  const heroTreeBuckets = new Map();
  const outerTreeBuckets = new Map();
  const addTreePlacement = (map, key, tf) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(tf);
  };
  const aoDiscTransforms = [];

  // Subtle sunlit-to-cool-shade per-instance multipliers around 0xffffff (never crushes GLB palette!)
  const treeTintPool =
    style === 'kingdom'
      ? [0xffffff, 0xf8ffd8, 0xe8f5cf, 0xfff5d4, 0xdcebd0, 0xf4ecd0]
      : style === 'frost_citadel'
        ? [0xffffff, 0xe8f5ff, 0xd6ecff, 0xf2f9ff]
        : style === 'volcano_bastion'
          ? [0x9e827a, 0x7a625c, 0xb58874]
          : style === 'moonveil_sanctuary'
            ? [0x78d8e6, 0x90c8f5, 0x6ce8cf, 0x9fa8f0]
            : [0x826ca8, 0x6b528c, 0x9c72b8];

  for (let i = 0; i < heroGroves.length; i++) {
    const hg = heroGroves[i];
    const key = treeRosterByStyle[hg.sp % treeRosterByStyle.length];
    const ty = terrainHeightAt(hg.x, hg.z) - 0.14;
    addTreePlacement(heroTreeBuckets, key, {
      x: hg.x,
      y: ty,
      z: hg.z,
      rotY: rand() * Math.PI * 2,
      scale: hg.h,
      tint: treeTintPool[i % treeTintPool.length],
    });
    aoDiscTransforms.push({ x: hg.x, y: ty + 0.17, z: hg.z, sx: hg.h * 0.85, sz: hg.h * 0.85 });
  }

  for (let i = 0; i < 60; i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) {
      x = -20.6 - rand() * 16;
      z = -26 + rand() * 48;
    } else if (side === 1) {
      x = 20.6 + rand() * 16;
      z = -26 + rand() * 48;
    } else if (side === 2) {
      x = -32 + rand() * 64;
      z = -22.8 - rand() * 11;
    } else {
      x = -30 + rand() * 60;
      z = 21.8 + rand() * 9;
    }
    if (Math.abs(z - 9.4) < 3.6 && Math.abs(Math.abs(x) - 24) < 3.5) continue;
    if (Math.abs(x - roadCenterXAt(z)) < 4.5 && z > -24.5 && z < 8) continue;
    const key = treeRosterByStyle[i % treeRosterByStyle.length];
    const h = 4.2 + rand() * 3.3;
    addTreePlacement(outerTreeBuckets, key, {
      x,
      y: terrainHeightAt(x, z) - 0.14,
      z,
      rotY: rand() * Math.PI * 2,
      scale: h,
      tint: treeTintPool[(i + 2) % treeTintPool.length],
    });
  }

  let builtGlbTrees = false;
  const baseTreeOpts = {
    windUniforms,
    swayStrength: style === 'volcano_bastion' ? 0.015 : 0.056,
    receiveShadow: true,
    tintColor: style === 'moonveil_sanctuary' ? 0x4ca8b8 : style === 'shadowclaw_keep' ? 0x5c427a : style === 'volcano_bastion' ? 0x523934 : undefined,
    tintStrength: style === 'kingdom' || style === 'frost_citadel' ? 0 : 0.55,
  };
  for (const [key, list] of heroTreeBuckets.entries()) {
    const instGrp = AssetLibrary.createInstancedGroup(key, list, { ...baseTreeOpts, castShadow: true });
    if (instGrp) {
      envRoot.add(instGrp);
      builtGlbTrees = true;
    }
  }
  // Outer forest backdrop skips shadow-map pass & scales down cleanly on mobile (cuts ~100k+ backdrop triangles!)
  const outerTreeInstMeshes = [];
  for (const [key, list] of outerTreeBuckets.entries()) {
    const instGrp = AssetLibrary.createInstancedGroup(key, list, { ...baseTreeOpts, castShadow: false });
    if (instGrp) {
      envRoot.add(instGrp);
      instGrp.traverse((c) => {
        if (c.isInstancedMesh) outerTreeInstMeshes.push({ mesh: c, max: list.length });
      });
      builtGlbTrees = true;
    }
  }

  // Fallback procedural trees ONLY if GLB preload was unavailable (e.g., offline)
  if (!builtGlbTrees) {
    const allTrees = [...heroTreeBuckets.values(), ...outerTreeBuckets.values()].flat();
    const trunkGeo = createGnarledTrunkGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({ color: envCfg.treeTrunk, roughness: 0.9, vertexColors: true });
    const crownGeo = createOakCrownGeometry();
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82 });
    const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, allTrees.length);
    const crownsInst = new THREE.InstancedMesh(crownGeo, foliageMat, allTrees.length);
    allTrees.forEach((tp, i) => {
      dummy.position.set(tp.x, tp.y, tp.z);
      dummy.rotation.set(0, tp.rotY, 0);
      dummy.scale.setScalar(tp.scale / 5.0);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(i, dummy.matrix);
      crownsInst.setMatrixAt(i, dummy.matrix);
      colorTmp.setHSL(ch, cs, cl + rand() * 0.1);
      crownsInst.setColorAt(i, colorTmp);
    });
    envRoot.add(trunksInst, crownsInst);
  }

  // A2. Distant Valley Framing Mountain Peaks (Quaternius MountainLarge_Single GLB around far horizon!)
  const mountainSpots = [
    { x: -34, z: -34, h: 14.5, rotY: 0.4 },
    { x: -17, z: -37, h: 16.0, rotY: 1.8 },
    { x: 3, z: -39, h: 17.5, rotY: 2.9 },
    { x: 21, z: -36, h: 15.2, rotY: 0.9 },
    { x: 36, z: -32, h: 13.8, rotY: 4.2 },
    { x: -39, z: -12, h: 12.6, rotY: 2.1 },
    { x: 39, z: -10, h: 13.0, rotY: 5.1 },
  ].map((m) => ({
    x: m.x,
    y: terrainHeightAt(m.x, m.z) - 0.8,
    z: m.z,
    rotY: m.rotY,
    scale: m.h,
    scaleX: m.h * 1.35,
    scaleZ: m.h * 1.25,
  }));
  const mtnInst = AssetLibrary.createInstancedGroup('props/mountain_single', mountainSpots, {
    castShadow: false,
    receiveShadow: true,
    disableWind: true,
    tintColor: style === 'frost_citadel' ? 0xd9ecfa : style === 'volcano_bastion' ? 0x453230 : style === 'shadowclaw_keep' ? 0x4b3863 : style === 'moonveil_sanctuary' ? 0x4a6988 : undefined,
    tintStrength: style === 'kingdom' ? 0 : 0.62,
  });
  if (mtnInst) envRoot.add(mtnInst);

  // B. Real Sculpted CC0 Quaternius Boulders & Rock Outcrops (tactical obstacles + hillside crags!)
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
    { x: -19.2, z: -16.5, r: 1.9, v: 1 },
    { x: 19.6, z: -14.2, r: 1.85, v: 0 },
    { x: -18.5, z: 6.2, r: 1.35, v: 2 },
    { x: 18.8, z: 6.0, r: 1.4, v: 0 },
    { x: -21.0, z: -2.0, r: 1.75, v: 1 },
    { x: 21.5, z: -3.2, r: 1.7, v: 2 },
    { x: -9.2, z: -20.5, r: 1.6, v: 0 },
    { x: 9.8, z: -20.2, r: 1.55, v: 1 },
  ];

  const rockKeysByStyle =
    style === 'frost_citadel'
      ? ['env/rock_snow_1', 'env/rock_snow_2', 'env/rock_snow_1']
      : style === 'volcano_bastion' || style === 'shadowclaw_keep'
        ? ['env/rock_1', 'env/rock_2', 'env/rock_1']
        : ['env/rock_moss_1', 'env/rock_moss_2', 'env/rock_moss_3'];

  const rockBuckets = new Map();
  const pushRock = (rk, isTactical, idx) => {
    const ry = terrainHeightAt(rk.x, rk.z);
    const key = rockKeysByStyle[rk.v % rockKeysByStyle.length];
    if (!rockBuckets.has(key)) rockBuckets.set(key, []);
    const h = rk.r * 1.02;
    rockBuckets.get(key).push({
      x: rk.x,
      y: ry - 0.12,
      z: rk.z,
      rotY: idx * 1.47,
      scale: h,
      scaleX: h * (1.58 + (idx % 3) * 0.16),
      scaleZ: h * (1.42 + ((idx + 1) % 3) * 0.16),
      tint: idx % 2 === 0 ? 0xf5f2e6 : 0xe2dfd2,
    });
    if (isTactical) {
      aoDiscTransforms.push({ x: rk.x, y: ry + 0.04, z: rk.z, sx: rk.r * 3.1, sz: rk.r * 2.8 });
      obstacles.push({ x: rk.x, z: rk.z, radius: rk.r + 0.55 });
    }
  };
  rockSpots.forEach((rk, i) => pushRock(rk, true, i));
  decoRocks.forEach((rk, i) => pushRock(rk, false, i + 20));

  // Single InstancedMesh for ALL hero tree & tactical boulder ground contact AO shadows (1 draw call instead of 21!)
  if (aoDiscTransforms.length > 0) {
    const aoDiscGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const aoDiscInst = new THREE.InstancedMesh(aoDiscGeo, aoSkirtMat, aoDiscTransforms.length);
    aoDiscTransforms.forEach((ad, i) => {
      dummy.position.set(ad.x, ad.y, ad.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(ad.sx, 1, ad.sz);
      dummy.updateMatrix();
      aoDiscInst.setMatrixAt(i, dummy.matrix);
    });
    envRoot.add(aoDiscInst);
  }

  let builtGlbRocks = false;
  for (const [key, list] of rockBuckets.entries()) {
    const grp = AssetLibrary.createInstancedGroup(key, list, {
      castShadow: true,
      receiveShadow: true,
      disableWind: true,
      tintColor: style === 'volcano_bastion' ? 0x3b2c2c : style === 'shadowclaw_keep' ? 0x44355e : style === 'moonveil_sanctuary' ? 0x5c7596 : undefined,
      tintStrength: style === 'kingdom' || style === 'frost_citadel' ? 0 : 0.62,
    });
    if (grp) {
      envRoot.add(grp);
      builtGlbRocks = true;
    }
  }
  if (!builtGlbRocks) {
    const rockGeos = createSculptedRockGeometries(envCfg.rockColor, castlePalette.rockTop);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, flatShading: true });
    [...rockSpots, ...decoRocks].forEach((rk, i) => {
      const mesh = new THREE.Mesh(rockGeos[rk.v], rockMat);
      mesh.position.set(rk.x, terrainHeightAt(rk.x, rk.z) + rk.r * 0.34, rk.z);
      mesh.scale.setScalar(rk.r);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      envRoot.add(mesh);
    });
  }

  // B2. Real CC0 Quaternius Bushes, Ground Plants, Wildflowers, Floating Lilypads & 3D Mushroom Rings!
  const bushAnchors = [
    ...heroGroves.map((h) => ({ x: h.x + (h.x < 0 ? 1.55 : -1.55), z: h.z + 0.95, s: 1.15 + rand() * 0.55 })),
    ...rockSpots.map((rk) => ({ x: rk.x + (rk.x < 0 ? -rk.r * 0.92 : rk.r * 0.92), z: rk.z - rk.r * 0.45, s: 0.88 + rand() * 0.42 })),
    { x: -14.2, z: -11.6, s: 1.25 }, { x: -16.6, z: -14.1, s: 1.35 },
    { x: 14.3, z: -10.8, s: 1.18 }, { x: 16.9, z: -13.4, s: 1.28 },
    { x: -12.6, z: 5.8, s: 1.12 }, { x: 12.8, z: 5.7, s: 1.12 },
    { x: -6.8, z: 5.9, s: 0.95 }, { x: 6.9, z: 5.8, s: 0.95 },
  ];
  const bushKeyA = style === 'frost_citadel' ? 'env/bush_snow_1' : 'env/bush_1';
  const bushKeyB = style === 'frost_citadel' ? 'env/bush_snow_1' : 'env/bush_2';
  const bushTfA = [];
  const bushTfB = [];
  bushAnchors.forEach((ba, i) => {
    const tf = {
      x: ba.x,
      y: terrainHeightAt(ba.x, ba.z) - 0.05,
      z: ba.z,
      rotY: rand() * Math.PI * 2,
      scale: ba.s,
      tint: treeTintPool[i % treeTintPool.length],
    };
    if (i % 2 === 0) bushTfA.push(tf);
    else bushTfB.push(tf);
  });
  const bushInstMeshes = [];
  for (const [key, list] of [[bushKeyA, bushTfA], [bushKeyB, bushTfB]]) {
    const grp = AssetLibrary.createInstancedGroup(key, list, {
      windUniforms,
      swayStrength: 0.07,
      castShadow: quality === 'high',
      receiveShadow: true,
      tintColor: style === 'volcano_bastion' ? 0x6e3628 : style === 'moonveil_sanctuary' ? 0x4ab5ad : style === 'shadowclaw_keep' ? 0x633b85 : undefined,
      tintStrength: style === 'kingdom' || style === 'frost_citadel' ? 0 : 0.6,
    });
    if (grp) {
      envRoot.add(grp);
      grp.traverse((c) => { if (c.isInstancedMesh) bushInstMeshes.push({ mesh: c, max: list.length }); });
    }
  }
  let bushInst = null;
  if (bushInstMeshes.length === 0) {
    const bushGeo = createBushClusterGeometry();
    const bushInstMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.84 });
    bushInst = new THREE.InstancedMesh(bushGeo, bushInstMat, bushAnchors.length);
    bushAnchors.forEach((ba, i) => {
      dummy.position.set(ba.x, terrainHeightAt(ba.x, ba.z) - 0.04, ba.z);
      dummy.scale.setScalar(ba.s * 0.75);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
    });
    envRoot.add(bushInst);
  }

  // 3D Mushroom Clusters tucked organically beside boulders, stumps, and tree roots
  const { stems: shroomStemsGeo, caps: shroomCapsGeo } = createMushroomClusterGeometry();
  const shroomStemMat = new THREE.MeshStandardMaterial({ color: style === 'shadowclaw_keep' ? 0x6b5c82 : 0xede0c8, roughness: 0.8 });
  const shroomCapColor =
    style === 'frost_citadel' ? 0x6ee4ff : style === 'volcano_bastion' ? 0xff6b24 : style === 'moonveil_sanctuary' ? 0x52f7e8 : style === 'shadowclaw_keep' ? 0xc84cff : 0xd63b36;
  const shroomCapMat = new THREE.MeshStandardMaterial({
    color: shroomCapColor,
    emissive: style === 'moonveil_sanctuary' || style === 'volcano_bastion' || style === 'shadowclaw_keep' ? new THREE.Color(shroomCapColor) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' ? 0.85 : style === 'volcano_bastion' || style === 'shadowclaw_keep' ? 0.65 : 0,
    roughness: 0.52,
  });
  const shroomSpots = [
    [-12.8, -7.8], [13.2, -6.4], [-15.2, 1.4], [15.4, 1.2],
    [-14.3, -12.6], [14.8, -11.4], [-10.7, 3.6], [12.0, 3.9],
    [-16.4, -3.5], [16.8, -12.9], [-7.4, -13.6], [8.2, -12.8],
  ];
  const shroomStemsInst = new THREE.InstancedMesh(shroomStemsGeo, shroomStemMat, shroomSpots.length);
  const shroomCapsInst = new THREE.InstancedMesh(shroomCapsGeo, shroomCapMat, shroomSpots.length);
  shroomSpots.forEach(([mx, mz], i) => {
    const ms = 0.85 + rand() * 0.55;
    dummy.position.set(mx, terrainHeightAt(mx, mz), mz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(ms);
    dummy.updateMatrix();
    shroomStemsInst.setMatrixAt(i, dummy.matrix);
    shroomCapsInst.setMatrixAt(i, dummy.matrix);
  });
  envRoot.add(shroomStemsInst, shroomCapsInst);

  // Floating Moat Lilypads along Forest & Moonlit riverbanks (fitAxis: 'max' so delicate flat pads never stretch!)
  if (style === 'kingdom' || style === 'moonveil_sanctuary') {
    const lilySpots = [
      -17.5, -14.2, -11.8, -8.4, -5.6, 5.8, 8.9, 12.4, 15.1, 18.2,
    ].map((lx, i) => ({
      x: lx,
      y: -0.17,
      z: 9.4 + Math.sin(lx * 0.14) * 0.7 + (i % 2 === 0 ? -1.15 : 1.05),
      rotY: rand() * Math.PI * 2,
      scale: 0.78 + rand() * 0.34,
    }));
    const lilyGrp = AssetLibrary.createInstancedGroup('env/lilypad', lilySpots, {
      fitAxis: 'max',
      castShadow: false,
      receiveShadow: true,
      disableWind: true,
    });
    if (lilyGrp) envRoot.add(lilyGrp);
  }

  // C. Area-Driven GPU Wind-Swaying 5-Blade Grass Tufts + Sculpted Quaternius Fern/Plant Clumps!
  const maxGrass = 520;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    color: envCfg.grassColor,
    vertexColors: true,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  applyGpuWind(grassMat, 0.22, 2.2, 0.05);

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, maxGrass);
  const [gh, gs, gl] = envCfg.grassHsl || [0.27, 0.45, 0.38];
  const grassClusterAnchors = [
    ...rockSpots.map((rk) => ({ x: rk.x, z: rk.z, r: rk.r + 1.4 })),
    ...heroGroves.map((h) => ({ x: h.x * 0.9, z: h.z, r: 2.8 })),
    { x: -15.5, z: -13.0, r: 2.6 }, { x: 15.6, z: -12.0, r: 2.6 },
  ];
  for (let i = 0; i < maxGrass; i++) {
    let gx, gz;
    if (i < maxGrass * 0.42) {
      const anc = grassClusterAnchors[i % grassClusterAnchors.length];
      const ang = rand() * Math.PI * 2;
      const dist = 0.75 + rand() * anc.r;
      gx = anc.x + Math.cos(ang) * dist;
      gz = anc.z + Math.sin(ang) * dist;
    } else if (i < maxGrass * 0.66) {
      if (i % 2 === 0) {
        gz = -21 + rand() * 26;
        const rcx = roadCenterXAt(gz);
        gx = rcx + (rand() < 0.5 ? -1 : 1) * (2.65 + rand() * 1.4);
      } else {
        gx = (rand() < 0.5 ? -1 : 1) * (3.6 + rand() * 17.5);
        gz = 6.1 + Math.sin(gx * 0.14) * 0.7 - rand() * 1.2;
      }
    } else {
      gx = (rand() - 0.5) * 40;
      gz = -21 + rand() * 26;
    }
    const rcx = roadCenterXAt(gz);
    if (Math.abs(gz - 9.4) < 2.6 || (Math.abs(gx - rcx) < 2.45 && gz > -22) || (Math.abs(gx) < 3.4 && gz > 5.0)) {
      gx = (rand() < 0.5 ? -1 : 1) * (4.6 + rand() * 15.5);
      gz = -19 + rand() * 23.5;
    }
    const gScale = 0.72 + rand() * 0.85;
    dummy.position.set(gx, terrainHeightAt(gx, gz) - 0.02, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(gScale, gScale * (0.85 + rand() * 0.35), gScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(gh + (rand() - 0.5) * 0.05, gs + 0.06, gl + (rand() - 0.5) * 0.14);
    grassMesh.setColorAt(i, colorTmp);
  }
  envRoot.add(grassMesh);

  // D. Real CC0 Quaternius Wildflower Patches & Forest Ferns clustered around groves, rocks & riverbanks!
  const flowerCount = 56;
  const flowerTfs = [];
  const plantTfs = [];
  for (let i = 0; i < flowerCount; i++) {
    const anc = grassClusterAnchors[i % grassClusterAnchors.length];
    const ang = rand() * Math.PI * 2;
    const dist = 1.15 + rand() * (anc.r + 1.1);
    let fx = anc.x + Math.cos(ang) * dist;
    let fz = Math.min(6.0, anc.z + Math.sin(ang) * dist);
    if (Math.abs(fx - roadCenterXAt(fz)) < 2.8) fx += fx < 0 ? -2.8 : 2.8;
    const tf = {
      x: fx,
      y: terrainHeightAt(fx, fz) - 0.02,
      z: fz,
      rotY: rand() * Math.PI * 2,
      scale: 0.55 + rand() * 0.42,
      tint: treeTintPool[i % treeTintPool.length],
    };
    if (i % 2 === 0) flowerTfs.push(tf);
    else plantTfs.push(tf);
  }
  const floraInstMeshes = [];
  if (style !== 'volcano_bastion') {
    const flGrp = AssetLibrary.createInstancedGroup('env/flowers', flowerTfs, {
      windUniforms,
      swayStrength: 0.09,
      castShadow: false,
      receiveShadow: true,
    });
    if (flGrp) {
      envRoot.add(flGrp);
      flGrp.traverse((c) => { if (c.isInstancedMesh) floraInstMeshes.push({ mesh: c, max: flowerTfs.length }); });
    }
    const plGrp = AssetLibrary.createInstancedGroup('env/plant_1', plantTfs, {
      windUniforms,
      swayStrength: 0.09,
      castShadow: false,
      receiveShadow: true,
      tintColor: style === 'frost_citadel' ? 0xb5e2f5 : style === 'moonveil_sanctuary' ? 0x52d8cc : style === 'shadowclaw_keep' ? 0x7b56a8 : undefined,
      tintStrength: style === 'kingdom' ? 0 : 0.62,
    });
    if (plGrp) {
      envRoot.add(plGrp);
      plGrp.traverse((c) => { if (c.isInstancedMesh) floraInstMeshes.push({ mesh: c, max: plantTfs.length }); });
    }
  }
  let flowerMesh = null;
  if (floraInstMeshes.length === 0 && style !== 'volcano_bastion') {
    const flowerGeo = createFlowerClusterGeometry();
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 });
    flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerTfs.length);
    flowerTfs.forEach((tf, i) => {
      dummy.position.set(tf.x, tf.y, tf.z);
      dummy.scale.setScalar(tf.scale);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
    });
    envRoot.add(flowerMesh);
  }

  // E. Environmental Storytelling Props using REAL CC0 Quaternius & KayKit GLBs!
  // 1) Roadside Timber Fences lining the royal road approaches & bends (Quaternius Fence GLB!)
  const fencePlacements = [
    { x: -3.9, z: 4.8, rotY: 0.14 },
    { x: 3.9, z: 4.8, rotY: -0.14 },
    { x: -4.6, z: 1.5, rotY: 0.28 },
    { x: 4.5, z: 1.6, rotY: -0.22 },
    { x: -5.4, z: -5.6, rotY: 0.08 },
    { x: 4.8, z: -9.8, rotY: -0.26 },
    { x: -4.2, z: -15.4, rotY: 0.18 },
    { x: 4.9, z: -15.2, rotY: -0.18 },
  ].map((fp) => ({
    x: fp.x,
    y: terrainHeightAt(fp.x, fp.z) - 0.03,
    z: fp.z,
    rotY: Math.PI / 2 + fp.rotY,
    scale: 1.05,
    scaleX: 1.05,
    scaleZ: 2.2,
  }));
  const fenceGrp = AssetLibrary.createInstancedGroup('props/fence', fencePlacements, {
    castShadow: quality === 'high',
    receiveShadow: true,
    disableWind: true,
    tintColor: style === 'frost_citadel' ? 0xcce0f0 : style === 'volcano_bastion' ? 0x5c443e : undefined,
    tintStrength: style === 'kingdom' ? 0 : 0.45,
  });
  if (fenceGrp) envRoot.add(fenceGrp);

  // 2) Roadside Medieval Standing Torch Lanterns (KayKit torch_lit GLB, warm flame glow, zero extra dynamic lights!)
  const lanternCoords = [
    [-3.7, 3.6], [3.7, 3.6],
    [-4.5, -3.4], [4.5, -3.4],
    [-3.9, -12.2], [4.1, -12.2],
  ];
  const lanternTfs = lanternCoords.map(([lx, lz]) => ({
    x: lx,
    y: terrainHeightAt(lx, lz) - 0.02,
    z: lz,
    rotY: lx < 0 ? 0.3 : -0.3,
    scale: 1.72,
  }));
  const lanternGrp = AssetLibrary.createInstancedGroup('castle/torch_lit', lanternTfs, {
    castShadow: quality === 'high',
    receiveShadow: true,
    disableWind: true,
  });
  if (lanternGrp) envRoot.add(lanternGrp);

  // 3) Sculpted Mossy/Snow Fallen Logs & Tree Stumps (Quaternius WoodLog & TreeStump GLBs!)
  const logKey = style === 'frost_citadel' ? 'env/log_snow' : 'env/log_moss';
  const stumpKey = style === 'frost_citadel' ? 'env/stump_snow' : 'env/stump_moss';
  const logTfs = [
    [-16.4, -4.4, 0.65],
    [16.2, -12.6, -0.82],
    [-17.0, -13.8, 1.15],
  ].map(([lx, lz, rot]) => ({
    x: lx,
    y: terrainHeightAt(lx, lz) - 0.05,
    z: lz,
    rotY: rot,
    scale: 2.35,
  }));
  const logInstGrp = AssetLibrary.createInstancedGroup(logKey, logTfs, {
    fitAxis: 'max',
    castShadow: quality === 'high',
    receiveShadow: true,
    disableWind: true,
  });
  if (logInstGrp) envRoot.add(logInstGrp);

  const stumpTfs = [[-13.8, -1.6], [13.6, -15.4], [-10.2, 3.8], [11.5, 4.1]].map(([sx, sz], i) => ({
    x: sx,
    y: terrainHeightAt(sx, sz) - 0.04,
    z: sz,
    rotY: i * 1.4,
    scale: 0.78 + (i % 2) * 0.16,
  }));
  const stumpInstGrp = AssetLibrary.createInstancedGroup(stumpKey, stumpTfs, {
    castShadow: quality === 'high',
    receiveShadow: true,
    disableWind: true,
  });
  if (stumpInstGrp) envRoot.add(stumpInstGrp);

  // 4) Recognizable Fantasy Landmarks on Left & Right Flanks (Real CC0 KayKit + Quaternius GLBs!)
  // Landmark A (Upper-Left Knoll): Ancient Ruined Cat-Kingdom Guard Shrine (KayKit decorated pillars + stone rubble + floating crystal!)
  const shrineGrp = new THREE.Group();
  shrineGrp.position.set(-15.5, terrainHeightAt(-15.5, -13.2), -13.2);
  shrineGrp.rotation.y = 0.48;
  const rPillarL = AssetLibrary.instantiateStatic('castle/pillar_decorated', 3.1, { tintColor: pillarTint, tintStrength: 0.45, castShadow: quality === 'high' });
  const rPillarR = AssetLibrary.instantiateStatic('castle/pillar_decorated', 2.4, { tintColor: pillarTint, tintStrength: 0.45, castShadow: quality === 'high' });
  const rRubble = AssetLibrary.instantiateStatic('castle/rubble_large', 1.45, { tintColor: pillarTint, tintStrength: 0.45, castShadow: quality === 'high' });
  if (rPillarL && rPillarR && rRubble) {
    rPillarL.position.set(-1.05, 0, 0);
    rPillarR.position.set(1.05, 0, 0.15);
    rPillarR.rotation.z = -0.14;
    rRubble.position.set(0.2, 0, -0.75);
    rRubble.scale.multiplyScalar(0.75);
    shrineGrp.add(rPillarL, rPillarR, rRubble);
  }
  const shCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), windowGlowMat);
  shCrystal.scale.set(0.85, 1.55, 0.85);
  shCrystal.position.set(0, 1.55, 0);
  shrineGrp.add(shCrystal);
  animatedOrnaments.push({ mesh: shCrystal, kind: 'spinFloat', baseY: 1.55 });
  envRoot.add(shrineGrp);

  // Landmark B (Upper-Right Flank): Royal Medieval Supply Outpost (Quaternius Well, Supply Cart, Barrels, Crates & Lit Bonfire!)
  const campGrp = new THREE.Group();
  campGrp.position.set(15.4, terrainHeightAt(15.4, -12.0), -12.0);
  campGrp.rotation.y = -0.52;
  const campItems = [
    ['props/well', 2.35, -0.8, 0, -0.4, 0.3],
    ['props/cart', 1.55, 1.3, 0, 0.7, -0.85],
    ['props/barrel', 0.92, 0.35, 0, 1.05, 0.2],
    ['props/crate', 0.86, 1.05, 0, -0.75, 0.45],
    ['props/bonfire_lit', 0.72, -0.65, 0, 1.35, 0],
  ];
  for (const [key, h, cx, cy, cz, ry] of campItems) {
    const inst = AssetLibrary.instantiateStatic(key, h, { castShadow: quality === 'high', receiveShadow: true });
    if (inst) {
      inst.position.set(cx, cy, cz);
      inst.rotation.y = ry;
      campGrp.add(inst);
    }
  }
  envRoot.add(campGrp);

  // Landmark C (Forward Courtyard Training Corner & Distant Ridge Watchtowers!)
  const trainSpecs = [
    ['props/dummy', 1.52, -10.2, 4.9, 0.55],
    ['props/barrel', 0.92, -11.4, 4.6, 0.3],
    ['props/crate', 0.86, 10.6, 4.8, -0.45],
    ['props/watchtower', 6.4, -22.5, -18.5, 0.35],
    ['props/watchtower', 6.2, 22.8, -17.8, -0.42],
  ];
  for (const [key, h, tx, tz, ry] of trainSpecs) {
    const inst = AssetLibrary.instantiateStatic(key, h, {
      castShadow: quality === 'high',
      receiveShadow: true,
      colorOverrides: key === 'props/watchtower' ? { celing: castlePalette.tile } : undefined,
    });
    if (inst) {
      inst.position.set(tx, terrainHeightAt(tx, tz) - 0.04, tz);
      inst.rotation.y = ry;
      envRoot.add(inst);
    }
  }

  // 4B. Drifting 3D Floating Leaves / Luminous Petals across breeze (selective, subtle & hidden on Low!)
  if (style === 'kingdom' || style === 'moonveil_sanctuary') {
    const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
    const leafColors = style === 'moonveil_sanctuary' ? [0x7ef6e8, 0xb8a2ff] : [0x88c448, 0xd8a83c, 0xc96b32];
    for (let lf = 0; lf < 14; lf++) {
      const lMat = new THREE.MeshBasicMaterial({
        color: leafColors[lf % leafColors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const lm = new THREE.Mesh(leafGeo, lMat);
      const sx = (rand() - 0.5) * 34;
      const sz = -18 + rand() * 24;
      lm.position.set(sx, 2.2 + rand() * 4.5, sz);
      envRoot.add(lm);
      animatedLeaves.push({
        mesh: lm,
        baseX: sx,
        baseZ: sz,
        y: 2.2 + rand() * 4.5,
        speed: 0.45 + rand() * 0.4,
        phase: rand() * Math.PI * 2,
      });
    }
  }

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

    // 5. Animate ambient butterflies & gentle drifting leaves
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
      for (let i = 0; i < animatedLeaves.length; i++) {
        const lf = animatedLeaves[i];
        lf.y -= dt * (0.45 + lf.speed * 0.35);
        if (lf.y < 0.25) lf.y = 6.2;
        const driftX = lf.baseX + Math.sin(elapsed * lf.speed + lf.phase) * 2.8 + (6.2 - lf.y) * 0.55;
        const driftZ = lf.baseZ + Math.cos(elapsed * lf.speed * 0.7 + lf.phase) * 1.6;
        lf.mesh.position.set(driftX, lf.y, driftZ);
        lf.mesh.rotation.set(elapsed * 1.8 + lf.phase, elapsed * 1.4, Math.sin(elapsed * 2.2 + lf.phase) * 0.9);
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
    for (let i = 0; i < animatedLeaves.length; i++) {
      animatedLeaves[i].mesh.visible = q !== 'low';
    }
    windUniforms.uWindAmp.value = q === 'low' ? 0.0 : q === 'medium' ? 0.72 : 1.0;
    for (const ot of outerTreeInstMeshes) {
      ot.mesh.count = q === 'low' ? Math.max(1, Math.ceil(ot.max * 0.24)) : q === 'medium' ? Math.max(2, Math.ceil(ot.max * 0.44)) : ot.max;
    }
    for (const grp of [fenceGrp, lanternGrp, logInstGrp, stumpInstGrp, shrineGrp, campGrp, courtyardGlbs]) {
      if (!grp) continue;
      grp.traverse((c) => {
        if (c.isMesh) c.castShadow = q === 'high';
      });
    }
    grassMesh.count = q === 'low' ? 96 : q === 'medium' ? 220 : maxGrass;
    if (flowerMesh) flowerMesh.count = q === 'low' ? 14 : q === 'medium' ? 24 : flowerTfs.length;
    for (const fl of floraInstMeshes) {
      fl.mesh.count = q === 'low' ? Math.ceil(fl.max * 0.45) : q === 'medium' ? Math.ceil(fl.max * 0.75) : fl.max;
    }
    if (bushInst) bushInst.count = q === 'low' ? Math.min(bushAnchors.length, 12) : bushAnchors.length;
    for (const bs of bushInstMeshes) {
      bs.mesh.count = q === 'low' ? Math.ceil(bs.max * 0.55) : bs.max;
    }
    cobbleInst.count = q === 'low' ? Math.floor(cobbleSpots.length * 0.72) : cobbleSpots.length;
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
      if (obj.geometry && !obj.geometry.userData?.sharedAsset && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || seenMat.has(mat)) continue;
          seenMat.add(mat);
          for (const val of Object.values(mat)) {
            if (val && val.isTexture && !val.userData?.sharedAsset && !seenTex.has(val)) {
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
    if (envRT) {
      if (scene.environment === envRT.texture) scene.environment = null;
      envRT.dispose();
    }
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

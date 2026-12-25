import * as THREE from 'three';
import { getLevelConfig } from '../data/levelConfigs.js';
import {
  createBattlefieldTextures,
  createCastleStoneTexture,
  createRoofTileTexture,
  createWoodTexture,
} from '../utils/textures.js';

// Builds level-specific 3D biome environments, structurally distinct Cat Castles (5 architectures),
// themed water/ice/lava/void moat shaders, instanced biome vegetation, weather motes, and clean GPU disposal.

export function buildEnvironment(scene, renderer, quality = 'high', levelId = 1) {
  const cfg = getLevelConfig(levelId);
  const envCfg = cfg.env;
  const style = cfg.castleStyle || 'kingdom';

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const envRoot = new THREE.Group();
  envRoot.name = `level-env-${cfg.id}`;
  scene.add(envRoot);

  const animatedBanners = [];
  const animatedTorches = [];
  const animatedOrnaments = [];
  const obstacles = []; // { x, z, radius } for ground enemy obstacle avoidance

  // 1. Level-specific Sky backdrop + Atmospheric depth fog
  scene.background = new THREE.Color(envCfg.skyBg);
  scene.fog = new THREE.FogExp2(envCfg.fogColor, envCfg.fogDensity);

  // Procedural sky/ground IBL via PMREMGenerator.fromScene matching the level's lighting palette
  const envScene = new THREE.Scene();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(envCfg.skyTop) },
        horizonColor: { value: new THREE.Color(envCfg.skyHorizon) },
        groundColor: { value: new THREE.Color(envCfg.skyGround) },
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
        varying vec3 vPos;
        void main() {
          float y = vPos.y;
          vec3 col = y > 0.0
            ? mix(horizonColor, topColor, pow(y, 0.55))
            : mix(horizonColor, groundColor, pow(-y, 0.45));
          vec3 sunDir = normalize(vec3(0.42, 0.72, 0.35));
          float sunAmt = max(dot(vPos, sunDir), 0.0);
          col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 42.0) * 1.8;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(skyDome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = envCfg.envIntensity;
  skyDome.geometry.dispose();
  skyDome.material.dispose();
  pmrem.dispose();

  // 2. Level-specific Lighting setup (threejs-lighting rules)
  const hemi = new THREE.HemisphereLight(envCfg.hemiSky, envCfg.hemiGround, envCfg.hemiIntensity);
  envRoot.add(hemi);

  const sunLight = new THREE.DirectionalLight(envCfg.sunColor, envCfg.sunIntensity);
  sunLight.position.set(22, 34, 18);
  sunLight.target.position.set(0, 0, 2);
  sunLight.castShadow = quality !== 'low';
  const shadowRes = quality === 'high' ? 2048 : 1024;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -25;
  sunLight.shadow.camera.right = 25;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.camera.near = 12;
  sunLight.shadow.camera.far = 74;
  sunLight.shadow.bias = 0;
  sunLight.shadow.normalBias = 0.045;
  sunLight.shadow.radius = 2.4;
  sunLight.shadow.intensity = 0.78;
  envRoot.add(sunLight);
  envRoot.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(envCfg.rimColor, envCfg.rimIntensity);
  rimLight.position.set(-18, 14, -26);
  envRoot.add(rimLight);

  // 3. Detailed Biome Battlefield Terrain (116x116 so panning/zooming NEVER reveals empty void)
  const { map: groundMap, bumpMap: groundBump } = createBattlefieldTextures(maxAniso, envCfg.terrainPalette);
  const groundGeo = new THREE.PlaneGeometry(116, 116, 60, 60);
  groundGeo.rotateX(-Math.PI / 2);

  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    let y = 0;
    const moatDist = Math.abs(z - 9.4 - Math.sin(x * 0.14) * 0.7);
    if (moatDist < 2.2 && Math.abs(x) > 2.3 && Math.abs(x) < 42) {
      const t = 1 - moatDist / 2.2;
      y -= t * t * 1.15;
    }
    const edgeDist = Math.max(Math.abs(x) - 21, Math.abs(z + 1) - 22);
    if (edgeDist > 0) {
      const ridgeBoost = style === 'frost_citadel' || style === 'volcano_bastion' ? 1.45 : 1.0;
      y += Math.min(6.4, edgeDist * 0.24 * ridgeBoost) + Math.sin(x * 0.22) * Math.cos(z * 0.2) * 0.65;
    }
    posAttr.setY(i, y);
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMap,
    bumpMap: groundBump,
    bumpScale: 0.14,
    roughness: style === 'frost_citadel' ? 0.72 : 0.92,
    metalness: style === 'frost_citadel' ? 0.08 : 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'battlefield-ground';
  envRoot.add(ground);

  // 4. Biome Moat Shader (River Water / Frozen Ice / Glowing Molten Lava / Moon-Mist / Void River)
  const waterGeo = new THREE.PlaneGeometry(82, 4.4, 110, 16);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    wPos.setZ(i, wz + Math.sin(wx * 0.14) * 0.8);
  }
  waterGeo.computeVertexNormals();

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(22, 34, 18).normalize() },
    uSunColor: { value: new THREE.Color(envCfg.sunColor) },
    uSkyHorizon: { value: new THREE.Color(envCfg.skyHorizon) },
    uSkyZenith: { value: new THREE.Color(envCfg.skyTop) },
    uShallowColor: { value: new THREE.Color(envCfg.moat.shallow) },
    uDeepColor: { value: new THREE.Color(envCfg.moat.deep) },
    uFoamColor: { value: new THREE.Color(envCfg.moat.foam) },
    uGlow: { value: envCfg.moat.emissiveGlow },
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

      // Shared 4-band directional wave evaluation (displacement + analytic normal)
      void evalWaves(vec2 xz, float t, out float h, out vec3 n, out float crest) {
        h = 0.0;
        vec3 nAcc = vec3(0.0);
        crest = 0.0;

        vec2 d0 = normalize(vec2(1.0, 0.25));
        vec2 d1 = normalize(vec2(0.85, -0.52));
        vec2 d2 = normalize(vec2(-0.65, 0.76));
        vec2 d3 = normalize(vec2(0.95, 0.31));

        float lam[4]; lam[0] = 3.6; lam[1] = 2.1; lam[2] = 1.35; lam[3] = 0.85;
        float amp[4]; amp[0] = 0.045; amp[1] = 0.03; amp[2] = 0.018; amp[3] = 0.01;
        float q[4];   q[0] = 0.45; q[1] = 0.42; q[2] = 0.35; q[3] = 0.3;
        vec2 dirs[4]; dirs[0] = d0; dirs[1] = d1; dirs[2] = d2; dirs[3] = d3;

        for (int i = 0; i < 4; i++) {
          float k = 6.283185 / lam[i];
          float w = sqrt(9.81 * k) * 0.72;
          float ph = k * dot(dirs[i], xz) - w * t;
          float s = sin(ph);
          float c = cos(ph);
          h += amp[i] * s;
          nAcc.x += dirs[i].x * k * amp[i] * c;
          nAcc.z += dirs[i].y * k * amp[i] * c;
          nAcc.y += q[i] * k * amp[i] * s;
          crest += max(0.0, s) * (amp[i] / 0.103);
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

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vCrest;
      varying vec3 vWaveNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Derivative-filtered micro-ripple perturbation so distant water never aliases
        float footprint = length(fwidth(vWorldPos.xz));
        float microFilter = 1.0 - smoothstep(0.02, 0.25, footprint * 2.2);
        float r1 = sin(vWorldPos.x * 5.2 - uTime * 2.4 + vWorldPos.z * 3.1);
        float r2 = cos(vWorldPos.x * 3.8 + uTime * 1.9 - vWorldPos.z * 6.4);
        vec3 N = normalize(vWaveNormal + vec3(r1, 0.0, r2) * 0.08 * microFilter);

        // Side-aware Schlick Fresnel (air n1=1.0 -> water n2=1.333 => F0=0.02)
        float ndv = max(dot(N, V), 0.001);
        float F0 = 0.02;
        float fresnel = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);

        // Analytic sky reflection from reflected ray
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.4, 0.0, 1.0));

        // Explicit fallback path-length Beer-Lambert depth absorption across moat bank profile
        float bankEdge = abs(vUv.y - 0.5) * 2.0; // 0 center, 1 shoreline
        float estDepth = max(0.08, (1.0 - bankEdge * bankEdge) * 1.15);
        vec3 transmittance = exp(-vec3(0.75, 0.28, 0.22) * estDepth * 1.8);
        vec3 bedColor = mix(vec3(0.44, 0.42, 0.34), vec3(0.18, 0.28, 0.24), 0.5 + 0.5 * r1);
        // Subtle sunlit caustic shimmer on shallow bed derived from wave slope
        float caustic = pow(clamp(1.0 - length(N.xz) * 3.5, 0.0, 1.0), 3.0) * (1.0 - bankEdge) * 0.25;
        vec3 bodyColor = mix(uDeepColor, uShallowColor, transmittance.g) + bedColor * transmittance * 0.38 + caustic * uSunColor;

        // Sun specular glint
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.35;

        // Shoreline + shared-crest foam
        float shoreFoam = smoothstep(0.78, 0.98, bankEdge + vCrest * 0.14);
        float crestFoam = smoothstep(0.72, 0.96, vCrest) * 0.35;
        float foam = clamp(shoreFoam * 0.65 + crestFoam, 0.0, 1.0);

        vec3 col = mix(bodyColor, skyRefl, clamp(fresnel * (1.15 - uGlow * 0.7), 0.06, 0.85)) + uSunColor * spec;
        col = mix(col, uFoamColor, foam * 0.72);
        col += uShallowColor * uGlow * (0.55 + 0.45 * vCrest);

        float alpha = smoothstep(1.0, 0.84, bankEdge) * 0.94;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const moatWater = new THREE.Mesh(waterGeo, waterMat);
  moatWater.position.set(0, -0.22, 9.4);
  moatWater.renderOrder = 2;
  envRoot.add(moatWater);

  // 5. Structurally Distinct Cat Kingdom Castle per Level (5 Architectural Styles!)
  const { map: stoneMap, bumpMap: stoneBump } = createCastleStoneTexture(maxAniso);
  const roofMap = createRoofTileTexture(maxAniso);
  const woodMap = createWoodTexture(maxAniso);

  const castlePalette = {
    kingdom: {
      stone: 0xffffff, trim: 0xe3d8c5, dark: 0x7a7368, floor: 0xbda98e,
      roof: 0xffffff, tile: 0x304a63, gold: 0xe8b84b, banner: 0xb02833,
      winCol: 0xffe4a3, winEm: 0xffb444, bridge: 0xb89c80, rail: 0xafa596, bush: 0x3b7a42,
    },
    frost_citadel: {
      stone: 0xd9ecfa, trim: 0xf2f9ff, dark: 0x5c7c96, floor: 0xb5d4e8,
      roof: 0x62d0f5, tile: 0x26658c, gold: 0xaef4ff, banner: 0x2578b8,
      winCol: 0xbcf6ff, winEm: 0x45d6ff, bridge: 0x99b8cf, rail: 0xd0e6f5, bush: 0x62b8c9,
    },
    volcano_bastion: {
      stone: 0x4b4144, trim: 0x69595c, dark: 0x2b2326, floor: 0x594947,
      roof: 0x8f2d1e, tile: 0x471d18, gold: 0xff9238, banner: 0xd93a1a,
      winCol: 0xffb44c, winEm: 0xff5514, bridge: 0x473d40, rail: 0x6e554e, bush: 0xb8471c,
    },
    moonveil_sanctuary: {
      stone: 0xaab8d4, trim: 0xd7e3fa, dark: 0x465475, floor: 0x7e94b8,
      roof: 0x389499, tile: 0x1e4c63, gold: 0x7ef6e8, banner: 0x5a3da8,
      winCol: 0x9efcf0, winEm: 0x46e6d6, bridge: 0x7c8db0, rail: 0xb8c8e8, bush: 0x38b8a8,
    },
    shadowclaw_keep: {
      stone: 0x463d54, trim: 0x695b80, dark: 0x241c30, floor: 0x544866,
      roof: 0x5a246e, tile: 0x321445, gold: 0xd882ff, banner: 0x9e1b5c,
      winCol: 0xff85c8, winEm: 0xc43dff, bridge: 0x3f364d, rail: 0x6b5c82, bush: 0x6e3694,
    },
  }[style];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    color: castlePalette.stone,
    roughness: style === 'frost_citadel' ? 0.52 : 0.78,
    metalness: style === 'volcano_bastion' ? 0.22 : 0.06,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: castlePalette.trim,
    roughness: style === 'frost_citadel' ? 0.45 : 0.68,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofMap,
    color: castlePalette.roof,
    roughness: style === 'frost_citadel' ? 0.32 : 0.52,
    metalness: style === 'frost_citadel' ? 0.25 : 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: castlePalette.gold,
    emissive: style === 'moonveil_sanctuary' || style === 'shadowclaw_keep' ? new THREE.Color(castlePalette.gold) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' || style === 'shadowclaw_keep' ? 0.35 : 0,
    roughness: 0.26,
    metalness: 0.84,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: style === 'volcano_bastion' ? 0x5c423c : 0xffffff,
    roughness: 0.82,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e47,
    roughness: 0.42,
    metalness: 0.82,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: castlePalette.winCol,
    emissive: new THREE.Color(castlePalette.winEm),
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: castlePalette.banner,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });

  const castleGroup = new THREE.Group();
  castleGroup.position.set(0, 0, 15.2);
  envRoot.add(castleGroup);

  const darkStoneMat = new THREE.MeshStandardMaterial({ color: castlePalette.dark, roughness: 0.84, metalness: 0.08 });
  const warmFloorMat = new THREE.MeshStandardMaterial({ map: stoneMap, color: castlePalette.floor, roughness: 0.82, metalness: 0.05 });
  const royalTileMat = new THREE.MeshStandardMaterial({ color: castlePalette.tile, roughness: 0.54, metalness: 0.2 });
  const bushMat = new THREE.MeshStandardMaterial({
    color: castlePalette.bush,
    emissive: style === 'moonveil_sanctuary' || style === 'volcano_bastion' ? new THREE.Color(castlePalette.bush) : new THREE.Color(0x000000),
    emissiveIntensity: style === 'moonveil_sanctuary' ? 0.55 : style === 'volcano_bastion' ? 0.4 : 0,
    roughness: 0.78,
  });

  // Collapse choreography registry (every major structure is a clean non-overlapping chunk!)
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

  // Two-tier Stone Foundation Plinth + Paved Courtyard Terrace (wide enough to contain every tower & shrub cleanly)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.7, 10.6), darkStoneMat);
  plinth.position.set(0, 0.35, 1.1);
  plinth.receiveShadow = true;
  castleGroup.add(plinth);

  const terrace = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.36, 9.6), warmFloorMat);
  terrace.position.set(0, 0.88, 1.0);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  castleGroup.add(terrace);

  // Left & Right Front Curtain Wall Wings (x: -9.1..-2.5 and +2.5..+9.1, z: -4.3..-1.9)
  // Stops cleanly at Gatehouse (±2.5) and Outer Cannon Towers (±9.1) — ZERO overlap!
  const merlonGeo = new THREE.BoxGeometry(0.88, 0.56, 0.42);
  const earGeo = new THREE.ConeGeometry(0.2, 0.34, 4);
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

    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 2.15), warmFloorMat);
    deck.position.set(0, 1.36, 0);
    deck.receiveShadow = true;
    wallChunk.add(deck);

    // Flush stone buttresses outside front wall face (local z = -1.35 -> castle z = -4.45)
    for (const bx of [-1.6, 1.6]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.48), darkStoneMat);
      buttress.position.set(bx, 0.42, -1.36);
      buttress.castShadow = true;
      wallChunk.add(buttress);
    }

    // Merlons strictly inside each wing span (never intersecting gatehouse or cannon towers!)
    for (const mx of [-2.4, -0.8, 0.8, 2.4]) {
      const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
      merlon.position.set(mx, 1.68, -1.0);
      merlon.castShadow = true;
      wallChunk.add(merlon);
      if (Math.abs(mx) > 1.5) {
        for (const es of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, trimStoneMat);
          ear.position.set(mx + es * 0.22, 2.1, -1.0);
          ear.rotation.y = Math.PI / 4;
          wallChunk.add(ear);
        }
      }
    }

    // Low rear curtain wall connecting Keep (±3.8) cleanly to Rear Spire Turrets (±9.6)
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

  // Central Arched Gatehouse (x: -2.5..+2.5, z: -4.4..-1.6, flush with both curtain wall wings!)
  const gateChunk = registerChunk(0, 0.7, -3.0, {
    tiltX: -0.52,
    tiltZ: 0.08,
    sinkY: -2.15,
    shiftZ: -0.65,
    delay: 0.08,
  });

  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.85, 2.8), trimStoneMat);
  gateFrame.position.set(0, 1.425, 0);
  gateFrame.castShadow = true;
  gateFrame.receiveShadow = true;
  gateChunk.add(gateFrame);

  const gateCornice = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.24, 3.0), darkStoneMat);
  gateCornice.position.set(0, 2.94, 0);
  gateChunk.add(gateCornice);

  // Clean merlons crowning top of gatehouse (zero z-fighting!)
  for (const gx of [-1.8, 0, 1.8]) {
    const gm = new THREE.Mesh(merlonGeo, trimStoneMat);
    gm.position.set(gx, 3.32, -1.25);
    gm.castShadow = true;
    gateChunk.add(gm);
  }

  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.15, 0.28), woodMat);
  gateDoor.position.set(0, 1.08, -1.44);
  gateChunk.add(gateDoor);

  for (const gy of [0.55, 1.15, 1.75]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.12, 0.34), ironMat);
    band.position.set(0, gy, -1.46);
    gateChunk.add(band);
  }

  // Golden Cat Crest Medallion mounted cleanly above the oak door
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.16, 18), goldMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 2.48, -1.48);
  gateChunk.add(crest);
  for (const s of [-1, 1]) {
    const ce = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 4), goldMat);
    ce.position.set(s * 0.34, 2.96, -1.48);
    ce.rotation.z = -s * 0.2;
    gateChunk.add(ce);
  }

  // Animated Royal Banners mounted cleanly on outer gatehouse pilasters (zero overlap with archers/buttresses)
  const bannerGeo = new THREE.PlaneGeometry(0.92, 1.95, 4, 8);
  for (const bx of [-2.15, 2.15]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 6), goldMat);
    pole.position.set(bx, 2.45, -1.52);
    gateChunk.add(pole);

    const banner = new THREE.Mesh(bannerGeo.clone(), bannerMat);
    banner.position.set(bx, 1.62, -1.58);
    gateChunk.add(banner);
    animatedBanners.push({
      mesh: banner,
      basePositions: banner.geometry.attributes.position.array.slice(),
      phase: bx > 0 ? 1.4 : 0,
    });
  }

  // Stepped Royal Central Keep (x: -3.8..+3.8, z: +1.2..+5.0 — clear of Mage Towers & Rear Turrets!)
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

  const keepCornice = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.28, 4.2), darkStoneMat);
  keepCornice.position.set(0, 3.22, 0);
  keepChunk.add(keepCornice);

  const keepUpper = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.45, 3.2), trimStoneMat);
  keepUpper.position.set(0, 4.08, 0);
  keepUpper.castShadow = true;
  keepChunk.add(keepUpper);

  const roofCollar = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.2, 3.55), goldMat);
  roofCollar.position.set(0, 4.88, 0);
  keepChunk.add(roofCollar);

  // Structural Keep Roof & Signature Silhouette per Level Style (NOT just recolors!)
  if (style === 'moonveil_sanctuary') {
    // Domed Elven-Cat Moon Sanctuary with hovering luminous crescent & rotating rune halo!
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
    // Armored Flat-Topped Forge Keep with Twin Glowing Smelter Chimneys + Obsidian Horns!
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
    // Tall Steep Glacier-Crystal Cathedral Spire flanked by Twin Ice-Prism Finials!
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
    // Gothic Needle-Spired Keep with Floating Crimson-Violet Runic Obelisk Crown!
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
    // Classic Whiskerwood Kingdom: Proportion-matched rectangular hipped Keep Roof + Cat-Ear Spire Gables + Crown
    const keepRoofGeo = new THREE.ConeGeometry(4.75, 2.75, 4);
    keepRoofGeo.rotateY(Math.PI / 4);
    const keepRoof = new THREE.Mesh(keepRoofGeo, roofMat);
    keepRoof.position.set(0, 6.32, 0);
    keepRoof.scale.set(1.0, 1.0, 0.56);
    keepRoof.castShadow = true;
    keepChunk.add(keepRoof);

    for (const side of [-1, 1]) {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 2.15, 5.75, 0);
      earGrp.rotation.z = -side * 0.14;
      const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.35, 4), roofMat);
      earOuter.position.set(0, 1.15, 0);
      earOuter.rotation.y = Math.PI / 4;
      earOuter.castShadow = true;
      const earTrim = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), goldMat);
      earTrim.position.set(0, 2.36, 0);
      earGrp.add(earOuter, earTrim);
      keepChunk.add(earGrp);
    }

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.075, 6, 14).rotateX(Math.PI / 2), goldMat);
    crownRing.position.set(0, 7.72, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 1.35, 8), goldMat);
    spire.position.set(0, 8.35, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), goldMat);
    orb.position.set(0, 9.1, 0);
    keepChunk.add(crownRing, spire, orb);
  }

  // Warm Glowing Arched Keep Windows flush on the front face (local z = -1.94 for lower, -1.64 for upper!)
  for (const wx of [-2.15, 0, 2.15]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.42, 0.16), darkStoneMat);
    winFrame.position.set(wx, 1.85, -1.92);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.22, 0.18), windowGlowMat);
    win.position.set(wx, 1.85, -1.95);
    keepChunk.add(winFrame, win);
  }
  for (const wx of [-1.45, 1.45]) {
    const uWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.84, 0.16), windowGlowMat);
    uWin.position.set(wx, 4.08, -1.62);
    keepChunk.add(uWin);
  }

  // Flanking Round Watchtowers (strictly audited non-overlapping coordinates & radii!)
  // - Outer Cannon Towers: x=±10.9, z=-2.8, r=1.92 (seam meets curtain wall at ±9.1 cleanly!)
  // - Inner Mage Towers:   x=±6.3,  z=+0.5, r=1.62 (0.78m clear behind curtain wall & 0.88m clear of keep!)
  // - Rear Spire Turrets:  x=±9.6,  z=+3.3, r=1.72 (fits comfortably inside terrace & clear of mage towers!)
  const towerSpecs = [
    { x: -6.3, z: 0.5, r: 1.62, h: 3.35, roofH: 0, kind: 'mage', side: -1, delay: 0.34 },
    { x: 6.3, z: 0.5, r: 1.62, h: 3.35, roofH: 0, kind: 'mage', side: 1, delay: 0.38 },
    { x: -10.9, z: -2.8, r: 1.92, h: 2.65, roofH: 0, kind: 'cannon', side: -1, delay: 0.14 },
    { x: 10.9, z: -2.8, r: 1.92, h: 2.65, roofH: 0, kind: 'cannon', side: 1, delay: 0.18 },
    { x: -9.6, z: 3.3, r: 1.72, h: 4.25, roofH: 2.75, kind: 'turret', side: -1, delay: 0.52 },
    { x: 9.6, z: 3.3, r: 1.72, h: 4.25, roofH: 2.75, kind: 'turret', side: 1, delay: 0.56 },
  ];

  const towerMerlonGeo = new THREE.BoxGeometry(0.46, 0.42, 0.32);
  for (const t of towerSpecs) {
    const tChunk = registerChunk(t.x, 0.7, t.z, {
      tiltX: t.z < 0 ? -0.46 : 0.38,
      tiltZ: -t.side * 0.55,
      sinkY: -(t.h * 0.65 + 0.8),
      shiftX: t.side * 1.15,
      shiftZ: t.z < 0 ? -0.6 : 0.55,
      delay: t.delay,
    });

    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.1, t.r * 1.18, 0.48, 16), darkStoneMat);
    basePlinth.position.set(0, 0.24, 0);
    tChunk.add(basePlinth);

    const bodyH = t.h - 0.7;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 1.05, bodyH, 16), stoneMat);
    body.position.set(0, bodyH * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    tChunk.add(body);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.12, t.r * 1.03, 0.34, 16), darkStoneMat);
    rim.position.set(0, bodyH + 0.06, 0);
    tChunk.add(rim);

    if (t.roofH > 0) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(t.r * 1.13, 0.075, 6, 18).rotateX(Math.PI / 2), goldMat);
      collar.position.set(0, bodyH + 0.22, 0);
      tChunk.add(collar);

      if (style === 'moonveil_sanctuary') {
        const domeCap = new THREE.Mesh(new THREE.SphereGeometry(t.r * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), roofMat);
        domeCap.position.set(0, bodyH + 0.24, 0);
        domeCap.castShadow = true;
        tChunk.add(domeCap);
        const moonTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), windowGlowMat);
        moonTip.position.set(0, bodyH + t.r * 1.18 + 0.32, 0);
        tChunk.add(moonTip);
      } else if (style === 'volcano_bastion') {
        const brazierCap = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.18, t.r * 0.96, 0.72, 8), darkStoneMat);
        brazierCap.position.set(0, bodyH + 0.58, 0);
        const emberBowl = new THREE.Mesh(new THREE.SphereGeometry(t.r * 0.72, 10, 6), windowGlowMat);
        emberBowl.position.set(0, bodyH + 0.92, 0);
        emberBowl.scale.set(1, 0.45, 1);
        tChunk.add(brazierCap, emberBowl);
      } else {
        const spireHeight = style === 'frost_citadel' || style === 'shadowclaw_keep' ? t.roofH * 1.38 : t.roofH;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.2, spireHeight, style === 'shadowclaw_keep' ? 6 : 16), roofMat);
        cap.position.set(0, bodyH + 0.24 + spireHeight * 0.5, 0);
        cap.castShadow = true;
        tChunk.add(cap);

        const tip = new THREE.Mesh(
          style === 'frost_citadel' ? new THREE.OctahedronGeometry(0.28, 0) : new THREE.SphereGeometry(0.22, 10, 8),
          style === 'frost_citadel' ? windowGlowMat : goldMat
        );
        tip.position.set(0, bodyH + 0.24 + spireHeight + 0.14, 0);
        tChunk.add(tip);
      }

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.96, 0.16), windowGlowMat);
      win.position.set(0, bodyH * 0.62, -(t.r + 0.02));
      tChunk.add(win);
    } else {
      // Ornate paved slate/sandstone floor disc + golden inlay ring + sculpted perimeter battlements
      const floorDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(t.r * 0.94, t.r * 0.94, 0.12, 16),
        t.kind === 'mage' ? royalTileMat : warmFloorMat
      );
      floorDisc.position.set(0, bodyH + 0.2, 0);
      floorDisc.receiveShadow = true;
      tChunk.add(floorDisc);

      const inlayRing = new THREE.Mesh(
        new THREE.TorusGeometry(t.r * 0.66, 0.055, 6, 18).rotateX(Math.PI / 2),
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

  // Lush castle terrace shrubbery planters in strictly clear courtyard corners (zero overlap with walls/towers!)
  const shrubGeo = new THREE.DodecahedronGeometry(0.56, 1);
  for (const [sx, sz] of [[-11.2, 0.4], [11.2, 0.4], [-4.8, 4.9], [4.8, 4.9]]) {
    const shrub = new THREE.Mesh(shrubGeo, bushMat);
    shrub.position.set(sx, 1.32, sz);
    shrub.scale.set(1.1, 0.78, 1.1);
    shrub.castShadow = true;
    castleGroup.add(shrub);
  }

  // Biome-themed Drawbridge cleanly abutting gatehouse front (z: -8.4..-4.4)
  const bridgeWoodMat = new THREE.MeshStandardMaterial({
    map: style === 'kingdom' ? woodMap : stoneMap,
    color: castlePalette.bridge,
    roughness: 0.9,
    metalness: style === 'volcano_bastion' ? 0.35 : 0.05,
  });
  const bridgeRailMat = new THREE.MeshStandardMaterial({
    color: castlePalette.rail,
    roughness: 0.85,
    metalness: style === 'volcano_bastion' ? 0.45 : 0.05,
  });
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.32, 4.0), bridgeWoodMat);
  bridgeDeck.position.set(0, 0.2, -6.4);
  bridgeDeck.receiveShadow = true;
  bridgeDeck.castShadow = true;
  castleGroup.add(bridgeDeck);
  for (const bx of [-1.86, 1.86]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.66, 4.0), bridgeRailMat);
    rail.position.set(bx, 0.52, -6.4);
    rail.castShadow = true;
    rail.receiveShadow = true;
    castleGroup.add(rail);
  }

  // Twin Biome Torch Braziers flanking the outer drawbridge entry
  const flameMat = new THREE.MeshStandardMaterial({
    color: envCfg.torchFlame,
    emissive: new THREE.Color(envCfg.torchColor),
    emissiveIntensity: 1.35,
    roughness: 0.3,
  });
  for (const tx of [-2.45, 2.45]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.23, 1.45, 8), ironMat);
    post.position.set(tx, 0.72, -8.15);
    post.castShadow = true;
    castleGroup.add(post);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.48, 7), flameMat);
    flame.position.set(tx, 1.65, -8.15);
    castleGroup.add(flame);

    const light = new THREE.PointLight(envCfg.torchColor, 12, 9.5, 2);
    light.position.set(tx, 2.05, -8.15);
    castleGroup.add(light);
    animatedTorches.push({ light, flame, phase: tx * 1.7 });
  }

  // Pre-pooled 3D Stone Rubble Chunks for dramatic Castle Collapse on Defeat (zero alloc during collapse)
  const rubbleGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rubblePieces = [];
  for (let i = 0; i < 26; i++) {
    const rm = new THREE.Mesh(rubbleGeo, i % 3 === 0 ? darkStoneMat : i % 3 === 1 ? trimStoneMat : roofMat);
    rm.visible = false;
    rm.castShadow = true;
    castleGroup.add(rm);
    rubblePieces.push({
      mesh: rm,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
    });
  }

  // 6. Instanced Environment Props (Trees, Rocks, Grass Blades, Wildflowers)
  const dummy = new THREE.Object3D();

  // A. Stylized Fantasy Pine & Oak Trees framing all 4 sides of the open meadow (zero empty horizon!)
  const treePositions = [];
  for (let i = 0; i < 76; i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) {
      x = -21 - Math.random() * 16;
      z = -28 + Math.random() * 52;
    } else if (side === 1) {
      x = 21 + Math.random() * 16;
      z = -28 + Math.random() * 52;
    } else if (side === 2) {
      x = -34 + Math.random() * 68;
      z = -24 - Math.random() * 12;
    } else {
      x = -32 + Math.random() * 64;
      z = 21.5 + Math.random() * 10;
    }
    const s = 0.85 + Math.random() * 0.72;
    treePositions.push({ x, z, s, rot: Math.random() * Math.PI * 2 });
  }

  const propStyle = envCfg.propStyle || 'pine';
  const trunkGeo =
    propStyle === 'volcano_spire' || propStyle === 'shadow_monolith'
      ? new THREE.ConeGeometry(0.95, 5.2, 6)
      : new THREE.CylinderGeometry(0.24, 0.42, 2.2, 7);
  trunkGeo.translate(0, propStyle === 'volcano_spire' || propStyle === 'shadow_monolith' ? 2.4 : 1.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: envCfg.treeTrunk,
    roughness: 0.88,
    flatShading: propStyle === 'volcano_spire' || propStyle === 'shadow_monolith',
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  trunks.castShadow = true;

  const crown1Geo =
    propStyle === 'moon_shroom'
      ? new THREE.SphereGeometry(1.75, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
      : propStyle === 'volcano_spire' || propStyle === 'shadow_monolith'
        ? new THREE.OctahedronGeometry(0.75, 0)
        : new THREE.ConeGeometry(1.75, 3.1, 7);
  crown1Geo.translate(0, propStyle === 'moon_shroom' ? 2.4 : propStyle === 'volcano_spire' || propStyle === 'shadow_monolith' ? 4.8 : 3.2, 0);
  const crown2Geo =
    propStyle === 'moon_shroom'
      ? new THREE.SphereGeometry(0.85, 8, 6)
      : new THREE.ConeGeometry(1.25, 2.4, 7);
  crown2Geo.translate(0, propStyle === 'moon_shroom' ? 3.2 : 4.7, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: propStyle === 'moon_shroom' ? new THREE.Color(0x3ad6cc) : propStyle === 'volcano_spire' ? new THREE.Color(0xff521a) : propStyle === 'shadow_monolith' ? new THREE.Color(0x8838cc) : new THREE.Color(0x000000),
    emissiveIntensity: propStyle === 'moon_shroom' ? 0.5 : propStyle === 'volcano_spire' || propStyle === 'shadow_monolith' ? 0.65 : 0,
    roughness: propStyle === 'frost_spruce' ? 0.62 : 0.82,
  });
  const crowns1 = new THREE.InstancedMesh(crown1Geo, crownMat, treePositions.length);
  const crowns2 = new THREE.InstancedMesh(crown2Geo, crownMat, treePositions.length);
  crowns1.castShadow = true;
  crowns2.castShadow = propStyle !== 'volcano_spire' && propStyle !== 'shadow_monolith';
  crowns2.visible = propStyle !== 'volcano_spire' && propStyle !== 'shadow_monolith';

  const colorTmp = new THREE.Color();
  const [ch, cs, cl] = envCfg.treeCrownHsl || [0.32, 0.44, 0.28];
  treePositions.forEach((tp, i) => {
    dummy.position.set(tp.x, 0, tp.z);
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.setScalar(tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns1.setMatrixAt(i, dummy.matrix);
    crowns2.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(ch + (Math.random() - 0.5) * 0.05, cs, cl + Math.random() * 0.1);
    crowns1.setColorAt(i, colorTmp);
    crowns2.setColorAt(i, propStyle === 'frost_spruce' ? new THREE.Color(0xeef8ff) : colorTmp.clone().offsetHSL(0.01, 0.04, 0.06));
  });
  envRoot.add(trunks, crowns1, crowns2);

  // B. Tactical Biome Boulders inside open arena (enemies steer around these; flyers ignore them!)
  const rockSpots = [
    { x: -11.5, z: -8.5, r: 1.55 },
    { x: 12.2, z: -7.0, r: 1.45 },
    { x: -6.5, z: -14.0, r: 1.25 },
    { x: 7.4, z: -13.2, r: 1.3 },
    { x: -14.5, z: 2.2, r: 1.5 },
    { x: 14.8, z: 1.8, r: 1.4 },
    { x: 0.4, z: -6.2, r: 1.1 },
  ];
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: envCfg.rockColor,
    roughness: style === 'frost_citadel' ? 0.35 : 0.88,
    metalness: style === 'frost_citadel' ? 0.18 : 0.05,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  rockSpots.forEach((rk, i) => {
    dummy.position.set(rk.x, rk.r * 0.42, rk.z);
    dummy.rotation.set(i * 0.7, i * 1.3, 0.2);
    dummy.scale.set(rk.r, rk.r * 0.72, rk.r * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    obstacles.push({ x: rk.x, z: rk.z, radius: rk.r + 0.55 });
  });
  envRoot.add(rocks);

  // C. Instanced Wind-Swaying Biome Foliage / Grass / Frost Tufts / Volcanic Spikes
  const grassCount = quality === 'high' ? 420 : quality === 'medium' ? 200 : 90;
  const grassGeo = new THREE.ConeGeometry(0.11, 0.52, 3);
  grassGeo.translate(0, 0.26, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: envCfg.grassColor,
    roughness: 0.86,
  });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const grassData = [];
  const [gh, gs, gl] = envCfg.grassHsl || [0.27, 0.45, 0.38];
  for (let i = 0; i < grassCount; i++) {
    let gx = (Math.random() - 0.5) * 44;
    let gz = -22 + Math.random() * 31;
    if (Math.abs(gz - 10.6) < 2.6 || (Math.abs(gx) < 3.4 && gz > 5.5)) {
      gz = -18 + Math.random() * 20;
    }
    const gScale = 0.65 + Math.random() * 0.8;
    const rot = Math.random() * Math.PI * 2;
    grassData.push({ x: gx, z: gz, s: gScale, rot, phase: gx * 0.35 + gz * 0.25 });
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(gScale, gScale, gScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(gh + (Math.random() - 0.5) * 0.05, gs, gl + (Math.random() - 0.5) * 0.12);
    grassMesh.setColorAt(i, colorTmp);
  }
  envRoot.add(grassMesh);

  // D. Level-Specific Weather Particles (Pollen / Falling Snow / Rising Volcanic Ash / Fireflies / Shadow Wisps)
  const weatherMode = envCfg.weather || 'pollen';
  const moteCount = weatherMode === 'snow' || weatherMode === 'ash' ? 140 : 70;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 44;
    motePositions[i * 3 + 1] = 0.6 + Math.random() * 11.0;
    motePositions[i * 3 + 2] = -20 + Math.random() * 36;
    moteSeeds[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: envCfg.weatherColor,
    size: weatherMode === 'snow' ? 0.28 : 0.24,
    transparent: true,
    opacity: weatherMode === 'snow' ? 0.82 : 0.72,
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

  let grassUpdateTimer = 0;
  let currentQuality = quality;
  let activeMoteCount = quality === 'low' ? Math.floor(moteCount * 0.35) : quality === 'medium' ? Math.floor(moteCount * 0.65) : moteCount;
  moteGeo.setDrawRange(0, activeMoteCount);

  function update(dt, elapsed) {
    waterUniforms.uTime.value = elapsed;

    // Animate 3D Castle Collapse (shudder -> progressive topple & crumble + flying rubble)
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

    // Flicker warm castle torches gently (point lights disabled on low tier for mobile GPU savings)
    for (let i = 0; i < animatedTorches.length; i++) {
      const t = animatedTorches[i];
      const f = Math.sin(elapsed * 9.5 + t.phase) * 0.5 + Math.sin(elapsed * 16.3 + t.phase) * 0.5;
      if (t.light.visible) {
        t.light.intensity = collapsing ? Math.max(0, 11.5 * (1 - collapseTime * 0.55)) : 11.5 + f * 2.5;
      }
      const flameScale = collapsing ? Math.max(0.01, 1 - collapseTime * 0.5) : 1;
      t.flame.scale.set((1 + f * 0.08) * flameScale, (1 + f * 0.14) * flameScale, (1 + f * 0.08) * flameScale);
    }

    // Wind-flutter banners (skip vertex upload on low tier)
    if (currentQuality !== 'low') {
      for (let i = 0; i < animatedBanners.length; i++) {
        const b = animatedBanners[i];
        const pos = b.mesh.geometry.attributes.position;
        const base = b.basePositions;
        for (let v = 0; v < pos.count; v++) {
          const by = base[v * 3 + 1];
          const factor = Math.max(0, (1.25 - by) / 2.5);
          const wave = Math.sin(elapsed * 3.8 + by * 2.4 + b.phase) * 0.22 * factor;
          pos.setZ(v, base[v * 3 + 2] + wave);
        }
        pos.needsUpdate = true;
      }
    }

    // Gentle grass wind sway (20Hz on high, 10Hz on medium, static on low for mobile CPU budget)
    if (currentQuality !== 'low') {
      grassUpdateTimer += dt;
      const swayInterval = currentQuality === 'high' ? 0.05 : 0.1;
      if (grassUpdateTimer >= swayInterval) {
        grassUpdateTimer = 0;
        const activeGrass = grassMesh.count;
        for (let i = 0; i < activeGrass; i++) {
          const g = grassData[i];
          const sway = Math.sin(elapsed * 2.2 + g.phase) * 0.14;
          dummy.position.set(g.x, 0, g.z);
          dummy.rotation.set(sway, g.rot, sway * 0.5);
          dummy.scale.setScalar(g.s);
          dummy.updateMatrix();
          grassMesh.setMatrixAt(i, dummy.matrix);
        }
        grassMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Animate floating magical/crystal castle ornaments
    for (let i = 0; i < animatedOrnaments.length; i++) {
      const o = animatedOrnaments[i];
      o.mesh.rotation.y = elapsed * 1.4 + i;
      o.mesh.position.y = o.baseY + Math.sin(elapsed * 2.3 + i) * 0.18;
    }

    // Animate biome-specific weather particles (reduced count on medium/low mobile)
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

    // Castle red damage tint decay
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
    // Prune small castle detail shadow casters on medium/low to cut mobile shadow-pass draw calls
    castleGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.boundingSphere === null) obj.geometry.computeBoundingSphere();
      if (obj.isMesh && obj.geometry?.boundingSphere && obj.geometry.boundingSphere.radius < 1.1) {
        obj.castShadow = q === 'high';
      }
    });
    for (let i = 0; i < animatedTorches.length; i++) {
      animatedTorches[i].light.visible = q !== 'low';
    }
    grassMesh.count = q === 'low' ? Math.min(grassData.length, 90) : q === 'medium' ? Math.min(grassData.length, 200) : grassData.length;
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

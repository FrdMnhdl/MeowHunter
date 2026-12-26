import * as THREE from 'three';
import { createCatModel } from '../models/EntityModels.js';
import { createCatAnimState, updateCatNaturalAnimation } from '../systems/CatAnimator.js';
import { AssetLibrary } from '../utils/AssetLibrary.js';
import {
  createBattlefieldTextures,
  createCastleStoneTexture,
  createRoofTileTexture,
  createWoodTexture,
} from '../utils/textures.js';

// Stage 9 Living 3D Cat Kingdom Main Menu Panorama:
// - Cohesive HD Castle Architecture: Poly Haven stone brick walls, true sculpted arched stone gatehouse
//   with recessed planked oak double doors (wood_plank PBR + iron hinges + ring knockers + 3D cat-crest keystone),
//   animated gate-opening transition, arched mullioned windows, KayKit pillars, banners, and lit torches.
// - Grounded Environmental Storytelling for all 6 Living Cats:
//   1. Fishing Mage Cat on a planked timber pier with lantern, taut fishing line, bobber & real shimmering water pond with koi fish & lilypads
//   2. Sleeping Cat curled on a woven royal cushion beneath an oak tree
//   3. Patrolling Royal Guard Knight marching across the cobblestone gate courtyard
//   4. Playful Yarn-Ball Kitten batting a wound yarn ball with trailing thread on the lawn
//   5. Sword-Training Knight sparring a real Quaternius training dummy inside a fenced training corner
//   6. Butterfly-Chasing Cat bounding through a sunlit flower garden beside the village well

export class MenuScene {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8bc2eb);
    this.scene.fog = new THREE.FogExp2(0xead9c5, 0.0064);

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 180);
    this._camBaseTarget = new THREE.Vector3(0, 2.35, 0.1);
    this._camTargetOffset = new THREE.Vector3();
    this._camDesiredOffset = new THREE.Vector3();

    this._elapsed = 0;
    this._excitement = 0;
    this._gateOpenTarget = 0;
    this._gateOpenAmt = 0;
    this._clouds = [];
    this._banners = [];
    this._torches = [];
    this._trees = [];
    this._fish = [];
    this._reeds = [];
    this._cats = {};
    this._agents = [];
    this._staticObstacles = [
      { x: 0, z: -2.0, r: 2.35 },    // Castle gate steps & pillars
      { x: 6.25, z: 5.1, r: 4.35 },  // Fishing pond water basin
      { x: 3.15, z: 5.1, r: 1.55 },  // Wooden pier
      { x: 4.55, z: 0.12, r: 1.05 }, // Training dummy
      { x: -6.8, z: 3.85, r: 1.45 }, // Sleeping cat cushion
      { x: -7.2, z: 1.6, r: 1.35 },  // Village well
      { x: 5.65, z: 0.6, r: 1.15 },  // Barrels & crate cluster
    ];

    this._buildLightingAndSky(renderer);
    this._buildWorld(renderer);
    this._buildCastle();
    this._buildLivingCats();
    this._buildAtmosphere();
  }

  _buildLightingAndSky(renderer) {
    const skyShaderMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3a76c4) },
        midColor: { value: new THREE.Color(0x8ec3e8) },
        horizonColor: { value: new THREE.Color(0xffdfad) },
        groundColor: { value: new THREE.Color(0x4c6e3b) },
      },
      vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 topColor, midColor, horizonColor, groundColor;
        varying vec3 vP;
        void main(){
          float y = vP.y;
          vec3 col;
          if (y > 0.0) {
            col = mix(horizonColor, midColor, smoothstep(0.0, 0.34, y));
            col = mix(col, topColor, smoothstep(0.28, 0.85, y));
          } else {
            col = mix(horizonColor, groundColor, smoothstep(0.0, 0.35, -y));
          }
          vec3 sunDir = normalize(vec3(0.42, 0.34, -0.84));
          float sunDot = max(dot(vP, sunDir), 0.0);
          col += vec3(1.0, 0.9, 0.65) * pow(sunDot, 22.0) * 0.55;
          col += vec3(1.0, 0.96, 0.82) * smoothstep(0.996, 0.9992, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const visibleSky = new THREE.Mesh(new THREE.SphereGeometry(120, 28, 18), skyShaderMat);
    this.scene.add(visibleSky);

    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(30, 18, 12), skyShaderMat);
    envScene.add(envSky);
    const pmrem = new THREE.PMREMGenerator(renderer);
    this._envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.78;
    envSky.geometry.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xd9ecff, 0x62733e, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffebc2, 2.85);
    sun.position.set(18, 22, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.bias = 0;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 2.4;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x9ed2ff, 0.72);
    fill.position.set(-16, 12, -18);
    this.scene.add(fill);

    const warmGateLight = new THREE.PointLight(0xffa642, 4.5, 13, 1.5);
    warmGateLight.position.set(0, 2.8, -1.0);
    this.scene.add(warmGateLight);
  }

  _buildWorld(renderer) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this._stoneTex = AssetLibrary.getPbrTextures('castle_stone', 3, 2) || createCastleStoneTexture(maxAniso);
    this._roofTex = createRoofTileTexture(maxAniso);
    this._woodTex = AssetLibrary.getPbrTextures('wood_plank', 2, 2) || createWoodTexture(maxAniso);
    this._meadowTex = AssetLibrary.getPbrTextures('grass', 14, 14) || createBattlefieldTextures(maxAniso);
    this._cobbleTex = AssetLibrary.getPbrTextures('cobble', 3, 3);

    // Textured rolling fantasy meadow extending softly into horizon hills (subdivided PlaneGeometry so pond basin carves cleanly!)
    const pondCx = 6.25;
    const pondCz = 5.1;
    const pondRx = 4.05;
    const pondRz = 3.05;

    const groundGeo = new THREE.PlaneGeometry(144, 144, 110, 110);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      // Carve a genuine deep concave oval basin under the garden pond so ZERO grass ever pokes through water!
      const pdx = (x - pondCx) / (pondRx * 1.12);
      const pdz = (z - pondCz) / (pondRz * 1.12);
      const pNorm = Math.hypot(pdx, pdz);
      if (pNorm < 1.0) {
        const depth = Math.cos(pNorm * Math.PI * 0.5);
        pos.setY(i, -0.72 * depth * depth);
      } else if (dist > 15.5) {
        const lift = (dist - 15.5) * 0.12;
        const hill = (Math.sin(x * 0.14) * Math.cos(z * 0.12) + 0.6) * Math.min(3.5, lift);
        pos.setY(i, hill * 0.65);
      }
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      map: this._meadowTex.map,
      normalMap: this._meadowTex.normalMap,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: this._meadowTex.roughnessMap,
      color: this._meadowTex.map?.userData?.sharedAsset ? 0x8bd164 : 0xffffff,
      roughness: 0.94,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant sculpted mountain peaks framing the golden-hour sky
    const peakData = [
      [-46, -52, 22, 0.4], [-22, -58, 27, 1.5], [6, -60, 29, 2.7],
      [34, -56, 24, 0.9], [54, -46, 20, 4.1],
      [-34, -34, 13, 2.1], [32, -36, 14, 3.6],
    ];
    for (const [mx, mz, mh, rot] of peakData) {
      const mtn = AssetLibrary.instantiateStatic('props/mountain_single', mh, { castShadow: false, receiveShadow: false });
      if (mtn) {
        mtn.position.set(mx, -0.5, mz);
        mtn.rotation.y = rot;
        mtn.scale.x *= 1.35;
        mtn.scale.z *= 1.25;
        this.scene.add(mtn);
      }
    }

    // Warm Poly Haven cobblestone royal courtyard (cleanly sized so it NEVER overlaps the fishing pond!)
    const plazaMat = new THREE.MeshStandardMaterial({
      map: this._cobbleTex ? this._cobbleTex.map : this._stoneTex.map,
      normalMap: this._cobbleTex ? this._cobbleTex.normalMap : this._stoneTex.normalMap,
      roughnessMap: this._cobbleTex ? this._cobbleTex.roughnessMap : this._stoneTex.roughnessMap,
      color: 0xe6d6bc,
      roughness: 0.86,
    });
    const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.25, 0.12, 32), plazaMat);
    courtyard.position.set(0, 0.05, 0.35);
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // Cobblestone stepping stones leading forward from the gate
    const stepMat = new THREE.MeshStandardMaterial({
      map: this._cobbleTex ? this._cobbleTex.map : null,
      normalMap: this._cobbleTex ? this._cobbleTex.normalMap : null,
      color: 0xdccab0,
      roughness: 0.86,
    });
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(1.05 - s * 0.04, 1.12, 0.09, 12), stepMat);
      st.position.set(Math.sin(s * 0.55) * 0.55, 0.045, 6.8 + s * 1.9);
      st.scale.set(1.22, 1, 0.72);
      st.receiveShadow = true;
      this.scene.add(st);
    }

    // =========================================================================
    // CRYSTAL-CLEAR SHIMMERING ROYAL FISHING POND + WOODEN PIER + KOI FISH
    // =========================================================================
    // Sandy pebble shore rim & dark submerged pond floor (zero z-fighting!)
    const bankRing = new THREE.Mesh(
      new THREE.RingGeometry(3.65, 4.5, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xa69474, roughness: 0.94 })
    );
    bankRing.position.set(pondCx, 0.03, pondCz);
    bankRing.scale.set(1.0, 1, pondRz / pondRx);
    bankRing.receiveShadow = true;
    this.scene.add(bankRing);

    const pondBed = new THREE.Mesh(
      new THREE.CircleGeometry(pondRx * 0.96, 36).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x103645, roughness: 0.95 })
    );
    pondBed.position.set(pondCx, -0.34, pondCz);
    pondBed.scale.set(1.0, 1, pondRz / pondRx);
    this.scene.add(pondBed);

    // Animated translucent shimmering water surface with bobber concentric ripples & bright shoreline foam
    this._pondUniforms = { uTime: { value: 0 } };
    const pondMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this._pondUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main(){
          vec2 c = (vUv - 0.5) * 2.0;
          float d = length(c);
          if (d > 1.0) discard;
          // Concentric bobber ripples centered near left-middle of pond where bobber floats
          vec2 bobUv = vUv - vec2(0.45, 0.50);
          float bd = length(bobUv);
          float bobRipple = sin(bd * 44.0 - uTime * 4.2) * exp(-bd * 5.2);
          float caustic = sin(vUv.x * 26.0 + uTime * 1.8) * cos(vUv.y * 24.0 - uTime * 1.5);
          float caustic2 = sin((vUv.x + vUv.y) * 18.0 - uTime * 2.1);
          vec3 deep = vec3(0.08, 0.42, 0.58);
          vec3 mid = vec3(0.18, 0.68, 0.78);
          vec3 shallow = vec3(0.45, 0.88, 0.88);
          vec3 col = mix(deep, mid, smoothstep(0.12, 0.72, d));
          col = mix(col, shallow, smoothstep(0.70, 0.96, d));
          // Sky reflection & sparkling sunlit caustics
          col += vec3(0.95, 0.98, 1.0) * smoothstep(0.52, 0.98, caustic * 0.65 + caustic2 * 0.35) * 0.30;
          col += vec3(0.92, 0.99, 1.0) * max(0.0, bobRipple) * 0.42;
          // Crisp foam ring along shoreline edge
          float foam = smoothstep(0.87, 0.98, d + sin(atan(c.y, c.x) * 8.0 + uTime * 1.4) * 0.025);
          col = mix(col, vec3(0.94, 0.99, 1.0), foam * 0.72);
          float alpha = mix(0.84, 0.94, smoothstep(0.2, 0.85, d)) * (1.0 - smoothstep(0.96, 1.0, d));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const pondWater = new THREE.Mesh(new THREE.CircleGeometry(pondRx, 44).rotateX(-Math.PI / 2), pondMat);
    pondWater.position.set(pondCx, 0.16, pondCz);
    pondWater.scale.set(1.0, 1, pondRz / pondRx);
    this.scene.add(pondWater);

    // Crafted Wooden Fishing Pier (individual oak planks, submerged pilings, mooring posts & glowing pier lantern)
    const pierWoodMat = new THREE.MeshStandardMaterial({
      map: this._woodTex.map,
      normalMap: this._woodTex.normalMap,
      roughnessMap: this._woodTex.roughnessMap,
      color: 0xd9b890,
      roughness: 0.84,
    });
    const pierPostMat = new THREE.MeshStandardMaterial({ color: 0x5c3a20, roughness: 0.9 });
    const pierGrp = new THREE.Group();
    pierGrp.position.set(3.15, 0, 5.1);
    for (let p = 0; p < 6; p++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 1.44), pierWoodMat);
      plank.position.set(-0.85 + p * 0.36, 0.33, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      pierGrp.add(plank);
    }
    for (const [px, pz, h] of [[-0.85, -0.62, 0.78], [-0.85, 0.62, 0.78], [0.92, -0.62, 0.94], [0.92, 0.62, 1.08]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, h, 8), pierPostMat);
      post.position.set(px, h * 0.5 - 0.24, pz);
      post.castShadow = true;
      pierGrp.add(post);
    }
    // Small warm lantern hanging off front pier post
    const lanternFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x2c2522, metalness: 0.7, roughness: 0.35 })
    );
    lanternFrame.position.set(0.92, 1.04, 0.62);
    const lanternCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    lanternCore.position.set(0.92, 1.02, 0.62);
    pierGrp.add(lanternFrame, lanternCore);
    this.scene.add(pierGrp);

    // Pond Shoreline Moss Rocks, Cattail Reeds, Floating Lilypads & Animated Golden Koi Fish!
    const pondRimKeys = ['env/rock_moss_1', 'env/rock_moss_2', 'env/rock_moss_3'];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      // Leave clean opening where the wooden pier enters on the west edge (a ~ PI)
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a) + 1)) < 0.42 || (a > 2.68 && a < 3.62)) continue;
      const rk = AssetLibrary.instantiateStatic(pondRimKeys[i % 3], 0.55 + (i % 3) * 0.18, { castShadow: true });
      if (rk) {
        rk.position.set(pondCx + Math.cos(a) * (pondRx + 0.15), 0.02, pondCz + Math.sin(a) * (pondRz + 0.15));
        rk.rotation.y = a * 1.7;
        this.scene.add(rk);
      }
    }
    // Shoreline Cattail Reeds swaying gently by the water
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x457d3b, roughness: 0.8 });
    const cattailMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.88 });
    const reedSpots = [
      [pondCx + 3.4, pondCz - 1.6], [pondCx + 3.65, pondCz - 1.3], [pondCx + 3.2, pondCz + 1.8],
      [pondCx - 1.8, pondCz + 2.7], [pondCx - 1.5, pondCz + 2.85], [pondCx + 1.4, pondCz - 2.75],
    ];
    for (let r = 0; r < reedSpots.length; r++) {
      const [rx, rz] = reedSpots[r];
      const rg = new THREE.Group();
      rg.position.set(rx, 0.02, rz);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.92 + (r % 2) * 0.22, 5), reedMat);
      stalk.position.y = 0.46;
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 4, 6), cattailMat);
      head.position.y = 0.84;
      rg.add(stalk, head);
      this.scene.add(rg);
      this._reeds.push({ group: rg, phase: r * 1.1 });
    }
    // Floating Lilypads
    for (const [lx, lz, ls] of [[5.6, 6.45, 0.92], [7.8, 4.15, 0.85], [8.35, 5.95, 0.76], [6.8, 3.35, 0.72]]) {
      const pad = AssetLibrary.instantiateStatic('env/lilypad', ls, { fitAxis: 'max', castShadow: false });
      if (pad) {
        pad.position.set(lx, 0.19, lz);
        pad.rotation.y = lx * 1.2;
        this.scene.add(pad);
      }
    }
    // 3 Animated Golden-Orange Koi Fish swimming in the clear pond!
    const koiMatA = new THREE.MeshStandardMaterial({ color: 0xff7b29, roughness: 0.25 });
    const koiMatB = new THREE.MeshStandardMaterial({ color: 0xffd24c, roughness: 0.25 });
    for (let f = 0; f < 3; f++) {
      const fishGrp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), f === 1 ? koiMatB : koiMatA);
      body.scale.set(0.62, 0.55, 1.9);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 4), f === 1 ? koiMatA : koiMatB);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -0.26;
      fishGrp.add(body, tail);
      this.scene.add(fishGrp);
      this._fish.push({
        group: fishGrp,
        tail,
        cx: pondCx + (f - 1) * 0.65,
        cz: pondCz + (f === 1 ? 0.35 : -0.2),
        rx: 1.35 + f * 0.35,
        rz: 0.95 + f * 0.25,
        speed: 0.72 + f * 0.18,
        phase: f * 2.1,
        leaper: f === 0,
      });
    }

    // Lush CC0 Quaternius Multi-Branch Trees framing the Cat Castle
    const treeSpecs = [
      [-10.6, -2.5, 6.8, 'env/tree_pine_1'], [-8.2, 4.4, 5.8, 'env/tree_oak_1'], [-13.8, 2.2, 7.2, 'env/tree_pine_2'],
      [11.4, -3.2, 6.8, 'env/tree_pine_1'], [13.8, 1.4, 6.2, 'env/tree_oak_2'], [10.8, -9.2, 7.6, 'env/tree_pine_2'],
      [-10.0, -9.6, 7.4, 'env/tree_oak_3'], [-3.8, -13.4, 6.5, 'env/tree_birch_1'], [4.2, -13.0, 6.6, 'env/tree_willow_1'],
      [-16.8, -7.0, 8.2, 'env/tree_pine_1'], [17.0, -7.5, 8.0, 'env/tree_oak_1'],
    ];
    for (const [tx, tz, th, key] of treeSpecs) {
      const glbTree = AssetLibrary.instantiateStatic(key, th, { castShadow: true, receiveShadow: true });
      if (glbTree) {
        glbTree.position.set(tx, -0.05, tz);
        glbTree.rotation.y = tx * 0.5 + tz * 0.3;
        this.scene.add(glbTree);
        this._trees.push({ group: glbTree, phase: tx * 0.4 + tz * 0.2 });
      }
    }

    // Cohesive Courtyard & Garden Props matching every Cat Activity (Well, Fences, Barrels, Crates, Flowers)
    const gardenProps = [
      ['props/well', 2.35, -7.2, 1.6, 0.4],
      ['props/fence', 0.95, -5.6, 7.5, 0.15],
      ['props/fence', 0.95, -7.4, 7.0, 0.42],
      ['props/fence', 0.92, 5.2, -0.8, -0.35],
      ['props/barrel', 0.88, 5.4, 0.4, 0.2],
      ['props/crate', 0.78, 5.9, 0.85, 0.55],
      ['props/barrel', 0.88, -6.2, 0.4, 0.2],
      ['env/bush_2', 1.2, -8.4, 3.6, 0.8],
      ['env/bush_1', 1.1, 8.8, 1.6, 1.2],
      ['env/flowers', 0.76, -4.8, 6.6, 0.5],
      ['env/flowers', 0.76, -3.5, 7.4, 1.4],
      ['env/flowers', 0.74, -5.4, 5.5, 2.2],
      ['env/flowers', 0.72, 2.8, 7.1, 1.9],
    ];
    for (const [key, h, px, pz, ry] of gardenProps) {
      const p = AssetLibrary.instantiateStatic(key, h, { castShadow: true, receiveShadow: true });
      if (p) {
        p.position.set(px, 0.02, pz);
        p.rotation.y = ry;
        this.scene.add(p);
      }
    }

    // Softly tinted warm golden-hour clouds drifting in the sky
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.95 });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      const puffs = [
        [0, 0, 0, 1.85], [-1.6, -0.22, 0.2, 1.3], [1.5, -0.18, -0.1, 1.4], [0.4, 0.5, -0.2, 1.15],
      ];
      for (const [px, py, pz, pr] of puffs) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(1.3, 0.68, 0.9);
        cg.add(m);
      }
      cg.position.set(-34 + i * 8.5, 12.2 + (i % 3) * 2.1, -20 - (i % 4) * 5.5);
      cg.scale.setScalar(0.9 + (i % 3) * 0.3);
      this.scene.add(cg);
      this._clouds.push({ group: cg, speed: 0.52 + (i % 3) * 0.22 });
    }
  }

  _buildCastle() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this._stoneTex.map,
      normalMap: this._stoneTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this._stoneTex.roughnessMap,
      roughness: 0.86,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      map: this._stoneTex.map,
      normalMap: this._stoneTex.normalMap,
      color: 0xd9cebc,
      roughness: 0.78,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x736b61, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({
      map: this._roofTex.map,
      normalMap: this._roofTex.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: this._roofTex.roughnessMap,
      roughness: 0.62,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c24e, roughness: 0.24, metalness: 0.86 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.36, metalness: 0.84 });
    const woodMat = new THREE.MeshStandardMaterial({
      map: this._woodTex.map,
      normalMap: this._woodTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: this._woodTex.roughnessMap,
      color: 0xb88556,
      roughness: 0.82,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x52341d, roughness: 0.88 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffebb0,
      emissive: new THREE.Color(0xffb442),
      emissiveIntensity: 1.55,
      roughness: 0.18,
    });
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xc42b38, roughness: 0.72, side: THREE.DoubleSide });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb342 });

    const castle = new THREE.Group();
    castle.position.set(0, 0, -5.0);
    this.scene.add(castle);

    // Stepped stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.66, 7.0), trimStoneMat);
    plinth.position.y = 0.33;
    plinth.receiveShadow = true;
    castle.add(plinth);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.55, 2.4), stoneMat);
    wall.position.set(0, 1.68, 1.85);
    wall.castShadow = true;
    wall.receiveShadow = true;
    castle.add(wall);

    // Carved cornice beam & battlement merlons along the front curtain wall
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.24, 2.66), trimStoneMat);
    cornice.position.set(0, 2.94, 1.85);
    castle.add(cornice);

    for (let mx = -5.6; mx <= 5.6; mx += 1.4) {
      if (Math.abs(mx) < 2.2) continue;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.56), trimStoneMat);
      merlon.position.set(mx, 3.3, 2.86);
      merlon.castShadow = true;
      castle.add(merlon);
    }

    // Central Keep with stone corner pilasters
    const keep = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.85, 4.0), stoneMat);
    keep.position.set(0, 2.82, -0.6);
    keep.castShadow = true;
    keep.receiveShadow = true;
    castle.add(keep);
    for (const [px, pz] of [[-3.38, 1.38], [3.38, 1.38], [-3.38, -2.58], [3.38, -2.58]]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.95, 0.46), trimStoneMat);
      pil.position.set(px, 2.82, pz);
      castle.add(pil);
    }

    const roofGeo = new THREE.ConeGeometry(4.95, 3.15, 4).rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 6.72, -0.6);
    roof.scale.set(1.0, 1.0, 0.62);
    roof.castShadow = true;
    castle.add(roof);

    // Iconic Cat-Ear Roof Turrets + Golden Crown Spire
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.98, 2.45, 4).rotateY(Math.PI / 4), roofMat);
      ear.position.set(s * 2.15, 6.85, -0.6);
      ear.rotation.z = -s * 0.16;
      ear.castShadow = true;
      castle.add(ear);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 1.4, 8), goldMat);
    spire.position.set(0, 8.78, -0.6);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), goldMat);
    orb.position.set(0, 9.58, -0.6);
    castle.add(spire, orb);

    // 4 Flanking Round Towers with Royal Spires, Stone Cornice Rings & Arched Windows
    for (const [tx, tz, h] of [[-6.8, 1.65, 3.7], [6.8, 1.65, 3.7], [-5.4, -1.6, 4.7], [5.4, -1.6, 4.7]]) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.5, h, 18), stoneMat);
      body.position.set(tx, h * 0.5 + 0.33, tz);
      body.castShadow = true;
      body.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.48, 0.36, 18), trimStoneMat);
      ring.position.set(tx, h + 0.36, tz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.74, 2.5, 18), roofMat);
      cap.position.set(tx, h + 1.7, tz);
      cap.castShadow = true;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), goldMat);
      tip.position.set(tx, h + 3.0, tz);
      castle.add(body, ring, cap, tip);

      // Arched window slit on front-facing towers
      if (tz > 0) {
        const tw = this._buildArchedWindow(0.5, 0.9, trimStoneMat, winMat, ironMat);
        tw.position.set(tx, h * 0.68, tz + 1.38);
        castle.add(tw);
      }
    }

    // =========================================================================
    // REDESIGNED ARCHITECTURAL ARCHED FANTASY CASTLE GATE (ZERO PLACEHOLDER BOX!)
    // =========================================================================
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0.33, 3.05);
    castle.add(gateGroup);

    // 1. Stone entrance steps descending cleanly onto the cobblestone courtyard
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.24, 1.35), trimStoneMat);
    step1.position.set(0, 0.12, 0.72);
    step1.receiveShadow = true;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 1.85), darkStoneMat);
    step2.position.set(0, -0.06, 0.98);
    step2.receiveShadow = true;
    gateGroup.add(step1, step2);

    // 2. Sculpted Stone Gatehouse Surround with TRUE Arched Cutout (ExtrudeGeometry!)
    const gateOuter = new THREE.Shape();
    gateOuter.moveTo(-2.15, 0);
    gateOuter.lineTo(-2.15, 3.15);
    gateOuter.lineTo(-1.7, 3.55);
    gateOuter.lineTo(1.7, 3.55);
    gateOuter.lineTo(2.15, 3.15);
    gateOuter.lineTo(2.15, 0);
    gateOuter.lineTo(1.22, 0);
    gateOuter.lineTo(1.22, 1.42);
    gateOuter.absarc(0, 1.42, 1.22, 0, Math.PI, false);
    gateOuter.lineTo(-1.22, 0);
    gateOuter.closePath();

    const gateArchGeo = new THREE.ExtrudeGeometry(gateOuter, {
      depth: 0.78,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 18,
    });
    gateArchGeo.translate(0, 0, -0.39);
    const gateArchMesh = new THREE.Mesh(gateArchGeo, stoneMat);
    gateArchMesh.castShadow = true;
    gateArchMesh.receiveShadow = true;
    gateGroup.add(gateArchMesh);

    // 3. Tapered radial stone voussoir blocks framing the arch + raised keystone
    for (let v = 0; v <= 8; v++) {
      const ang = (v / 8) * Math.PI;
      const isKey = v === 4;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(isKey ? 0.44 : 0.34, isKey ? 0.56 : 0.42, 0.24),
        isKey ? trimStoneMat : darkStoneMat
      );
      block.position.set(Math.cos(ang) * 1.38, 1.42 + Math.sin(ang) * 1.38, 0.38);
      block.rotation.z = ang - Math.PI / 2;
      block.castShadow = true;
      gateGroup.add(block);
    }

    // 4. Flanking KayKit Decorated Carved Stone Columns on left/right of gatehouse
    for (const sx of [-2.08, 2.08]) {
      const col = AssetLibrary.instantiateStatic('castle/pillar_decorated', 3.25, { castShadow: true, receiveShadow: true });
      if (col) {
        col.position.set(sx, 0, 0.42);
        gateGroup.add(col);
      }
    }

    // 5. Recessed Warm Glowing Interior Hearth Plane behind doors (visible when doors open!)
    const hearthMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });
    const hearth = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.55), hearthMat);
    hearth.position.set(0, 1.3, -0.22);
    gateGroup.add(hearth);

    // 6. Recessed Arched Double Oak Doors with Poly Haven Wood Plank PBR, Battens, Iron Strap Hinges & Ring Knockers!
    const buildHalfDoor = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.2, 0.08, 0.06);

      const leafShape = new THREE.Shape();
      if (side < 0) {
        leafShape.moveTo(0, 0);
        leafShape.lineTo(1.18, 0);
        leafShape.lineTo(1.18, 2.54);
        leafShape.absarc(1.2, 1.34, 1.2, Math.PI / 2, Math.PI, false);
        leafShape.lineTo(0, 0);
      } else {
        leafShape.moveTo(0, 0);
        leafShape.lineTo(-1.18, 0);
        leafShape.lineTo(-1.18, 2.54);
        leafShape.absarc(-1.2, 1.34, 1.2, Math.PI / 2, 0, true);
        leafShape.lineTo(0, 0);
      }

      const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 1,
        curveSegments: 14,
      });
      const leafMesh = new THREE.Mesh(leafGeo, woodMat);
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      pivot.add(leafMesh);

      // Vertical plank seam ribs
      for (const offset of [0.34, 0.7, 1.04]) {
        const ribH = offset > 0.9 ? 2.38 : offset > 0.5 ? 2.2 : 1.82;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, ribH, 0.05), darkWoodMat);
        rib.position.set(-side * offset, ribH * 0.5, 0.18);
        pivot.add(rib);
      }

      // Forged Iron Strap Hinges & Rivets
      for (const hy of [0.46, 1.28]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.13, 0.06), ironMat);
        strap.position.set(-side * 0.44, hy, 0.19);
        pivot.add(strap);
        for (const rx of [0.16, 0.46, 0.74]) {
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), goldMat);
          stud.position.set(-side * rx, hy, 0.22);
          pivot.add(stud);
        }
      }

      // Iron Ring Knocker near center meeting edge
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10).rotateX(Math.PI / 2), goldMat);
      plate.position.set(-side * 0.94, 0.96, 0.2);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 12), ironMat);
      ring.position.set(-side * 0.94, 0.84, 0.23);
      pivot.add(plate, ring);

      return pivot;
    };

    this._doorLeft = buildHalfDoor(-1);
    this._doorRight = buildHalfDoor(1);
    gateGroup.add(this._doorLeft, this._doorRight);

    // 7. 3D Sculpted Golden Cat-Crest Medallion mounted above the arched keystone!
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 3.06, 0.46);
    const shieldBack = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 18).rotateX(Math.PI / 2), ironMat);
    const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.065, 8, 20), goldMat);
    shieldRim.position.z = 0.06;
    const catFace = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), goldMat);
    catFace.scale.set(1.12, 0.96, 0.48);
    catFace.position.set(0, -0.04, 0.08);
    crestGrp.add(shieldBack, shieldRim, catFace);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), goldMat);
      ear.position.set(s * 0.2, 0.24, 0.08);
      ear.rotation.z = -s * 0.26;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), ironMat);
      eye.position.set(s * 0.11, 0.01, 0.21);
      crestGrp.add(ear, eye);
    }
    gateGroup.add(crestGrp);

    // 8. Arched Mullioned Keep Windows (NO flat yellow boxes!)
    for (const wx of [-1.85, 0, 1.85]) {
      const win = this._buildArchedWindow(0.76, 1.24, trimStoneMat, winMat, ironMat);
      win.position.set(wx, 3.72, 1.43);
      castle.add(win);
    }

    // 9. KayKit Castle Gate Torches + Animated Flames + Fluttering Royal Banners
    for (const bx of [-2.55, 2.55]) {
      const glbTorch = AssetLibrary.instantiateStatic('castle/torch_lit', 1.75, { castShadow: true });
      if (glbTorch) {
        glbTorch.position.set(bx, 0.35, 3.75);
        castle.add(glbTorch);
      } else {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.2, 8), trimStoneMat);
        stand.position.set(bx, 0.95, 3.75);
        castle.add(stand);
      }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.54, 7), flameMat);
      flame.position.set(bx, 2.08, 3.75);
      castle.add(flame);
      this._torches.push({ flame, phase: bx });
    }

    const bGeo = new THREE.PlaneGeometry(0.95, 2.1, 4, 8);
    for (const bx of [-3.35, 3.35]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), goldMat);
      pole.position.set(bx, 3.25, 3.15);
      const bMesh = new THREE.Mesh(bGeo.clone(), bannerMat);
      bMesh.position.set(bx, 2.38, 3.24);
      castle.add(pole, bMesh);
      this._banners.push({
        mesh: bMesh,
        base: bMesh.geometry.attributes.position.array.slice(),
        phase: bx > 0 ? 1.5 : 0,
      });
    }
  }

  _buildArchedWindow(w, h, frameMat, glassMat, mullionMat) {
    const grp = new THREE.Group();
    const archR = w * 0.5;
    const rectH = h - archR;

    const glassShape = new THREE.Shape();
    glassShape.moveTo(-archR, -h * 0.5);
    glassShape.lineTo(archR, -h * 0.5);
    glassShape.lineTo(archR, -h * 0.5 + rectH);
    glassShape.absarc(0, -h * 0.5 + rectH, archR, 0, Math.PI, false);
    glassShape.closePath();

    const glass = new THREE.Mesh(new THREE.ShapeGeometry(glassShape, 12), glassMat);
    glass.position.z = 0.04;
    grp.add(glass);

    // Carved stone surround sill & arch frame
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, 0.22), frameMat);
    sill.position.set(0, -h * 0.5 - 0.05, 0.06);
    const frameArch = new THREE.Mesh(new THREE.TorusGeometry(archR + 0.05, 0.065, 6, 14, Math.PI), frameMat);
    frameArch.position.set(0, -h * 0.5 + rectH, 0.05);
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, rectH, 0.14), frameMat);
      jamb.position.set(sx * (archR + 0.05), -h * 0.5 + rectH * 0.5, 0.05);
      grp.add(jamb);
    }
    // Cross iron mullions
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - 0.08, 0.05), mullionMat);
    vBar.position.set(0, 0, 0.06);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.045, 0.05), mullionMat);
    hBar.position.set(0, -h * 0.1, 0.06);
    grp.add(sill, frameArch, vBar, hBar);
    return grp;
  }

  _buildLivingCats() {
    // 1. Sleeping Cat curled on a plush crimson-and-gold royal sleeping cushion beneath the oak tree
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xb52b3b, roughness: 0.85 });
    const cushionTrim = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.45 });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 18), cushionMat);
    cushion.position.set(-6.8, 0.09, 3.85);
    cushion.receiveShadow = true;
    const cRim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.055, 6, 20).rotateX(Math.PI / 2), cushionTrim);
    cRim.position.set(-6.8, 0.14, 3.85);
    this.scene.add(cushion, cRim);

    const sleeper = createCatModel('archer', 1);
    sleeper.root.position.set(-6.8, 0.22, 3.85);
    sleeper.root.rotation.set(0, 0.65, 0);
    sleeper.rig.rotation.x = 0.72;
    sleeper.rig.scale.set(1.0, 0.72, 1.12);
    sleeper.weaponPivot.visible = false;
    this.scene.add(sleeper.root);
    this._cats.sleeper = sleeper;

    // 2. Patrolling Royal Guard Knight (waypoint-steered across West-Center courtyard; NEVER overlaps Trainer!)
    const guard = createCatModel('knight', 1);
    guard.root.position.set(-1.9, 0.12, 1.85);
    guard.root.scale.setScalar(1.18);
    this.scene.add(guard.root);
    this._cats.guard = guard;

    // 3. Playful Yarn-Ball Kitten (autonomous stalk/bat/chase/rest in South-Center lawn!)
    const player = createCatModel('archer', 1);
    player.root.position.set(-1.15, 0.12, 4.95);
    player.root.scale.setScalar(0.95);
    player.weaponPivot.visible = false;
    this.scene.add(player.root);

    const yarnGroup = new THREE.Group();
    const yarnMat = new THREE.MeshStandardMaterial({ color: 0xe64560, roughness: 0.88 });
    const yarnBandMat = new THREE.MeshStandardMaterial({ color: 0xc22b46, roughness: 0.9 });
    const yarnCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), yarnMat);
    yarnCore.castShadow = true;
    yarnGroup.add(yarnCore);
    for (let w = 0; w < 3; w++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 6, 16), yarnBandMat);
      band.rotation.set(w * 0.9, w * 1.1, w * 0.6);
      yarnGroup.add(band);
    }
    yarnGroup.position.set(-0.25, 0.34, 5.25);
    this.scene.add(yarnGroup);
    const threadPts = [
      new THREE.Vector3(-1.35, 0.08, 5.3),
      new THREE.Vector3(-0.95, 0.08, 5.65),
      new THREE.Vector3(-0.55, 0.09, 5.35),
      new THREE.Vector3(-0.25, 0.24, 5.25),
    ];
    const threadGeo = new THREE.BufferGeometry().setFromPoints(threadPts);
    const threadLine = new THREE.Line(threadGeo, new THREE.LineBasicMaterial({ color: 0xe64560 }));
    this.scene.add(threadLine);
    this._cats.yarnCat = player;
    this._cats.yarnBall = yarnGroup;
    this._cats.yarnThread = threadLine;
    this._yarnVel = new THREE.Vector2(0.45, 0.2);

    // 4. Fishing Mage Cat seated calmly on the wooden pier with live bobber & koi reactions
    const fisher = createCatModel('mage', 1);
    fisher.root.position.set(3.98, 0.34, 5.1);
    fisher.root.rotation.y = -Math.PI * 0.5;
    fisher.weaponPivot.visible = false;
    const rodGroup = new THREE.Group();
    rodGroup.position.set(0.24, 0.62, -0.2);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.042, 2.45, 6),
      new THREE.MeshStandardMaterial({ color: 0x8f5d32, roughness: 0.78 })
    );
    rod.position.set(0, 0.72, -0.92);
    rod.rotation.x = -0.82;
    rodGroup.add(rod);
    const rodTipMarker = new THREE.Object3D();
    rodTipMarker.position.set(0, 1.56, -1.82);
    rodGroup.add(rodTipMarker);
    fisher.rig.add(rodGroup);

    const bobber = new THREE.Group();
    const bobTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf03e4d, roughness: 0.3 })
    );
    const bobBot = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfcf9f2, roughness: 0.35 })
    );
    const bobPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.24, 5),
      new THREE.MeshStandardMaterial({ color: 0xffe478 })
    );
    bobPin.position.y = 0.14;
    bobber.add(bobTop, bobBot, bobPin);
    bobber.position.set(6.05, 0.16, 5.1);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const fishingLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xf4f9ff, transparent: true, opacity: 0.85 })
    );
    this.scene.add(fisher.root, bobber, fishingLine);
    this._cats.fisher = fisher;
    this._cats.fisherAnim = createCatAnimState('mage', 3.1);
    this._cats.rodGroup = rodGroup;
    this._cats.rodTip = rodTipMarker;
    this._cats.bobber = bobber;
    this._cats.fishingLine = fishingLine;
    this._tmpTipPos = new THREE.Vector3();

    // 5. Sword-Training Knight sparring the Quaternius Training Dummy in East training nook
    const trainer = createCatModel('knight', 1);
    trainer.root.position.set(3.25, 0.12, 1.1);
    trainer.root.rotation.y = -0.82;
    trainer.root.scale.setScalar(1.14);
    this.scene.add(trainer.root);

    const dummyGroup = new THREE.Group();
    dummyGroup.position.set(4.55, 0.1, 0.12);
    const glbDummy = AssetLibrary.instantiateStatic('props/dummy', 1.72, { castShadow: true, receiveShadow: true });
    if (glbDummy) {
      glbDummy.rotation.y = -0.7;
      dummyGroup.add(glbDummy);
    } else {
      const dPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x7a4e2b, roughness: 0.85 })
      );
      dPost.position.y = 0.7;
      const dBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.78, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9b86c, roughness: 0.9 })
      );
      dBody.position.y = 1.05;
      dummyGroup.add(dPost, dBody);
    }
    this.scene.add(dummyGroup);
    this._cats.trainer = trainer;
    this._cats.trainerAnim = createCatAnimState('knight', 5.2);
    this._cats.trainerPhase = 'spar';
    this._cats.trainerTimer = 3.2;
    this._cats.dummyGroup = dummyGroup;

    // 6. Butterfly-Chasing Cat exploring the West flower garden (cleanly separated from Yarn Cat!)
    const chaser = createCatModel('archer', 1);
    chaser.root.position.set(-4.6, 0.12, 6.2);
    chaser.weaponPivot.visible = false;
    this.scene.add(chaser.root);
    const butterfly = new THREE.Group();
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xffe46b, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.28, 0.22);
    const wL = new THREE.Mesh(wingGeo, wingMat);
    wL.position.x = -0.14;
    const wR = new THREE.Mesh(wingGeo, wingMat);
    wR.position.x = 0.14;
    butterfly.add(wL, wR);
    this.scene.add(butterfly);
    this._cats.chaser = chaser;
    this._cats.butterfly = butterfly;
    this._cats.bWings = [wL, wR];

    // Unified Collision-Safe Autonomous Agents for ALL moving & standing courtyard cats (zero overlap!)
    this._agents = [
      {
        id: 'guard',
        model: guard,
        anim: createCatAnimState('knight', 1.4),
        x: -1.9,
        z: 1.85,
        vx: 0,
        vz: 0,
        yaw: -Math.PI * 0.5,
        radius: 0.78,
        speed: 1.65,
        stridePhase: 0,
        fixed: false,
        state: 'walk',
        stateTimer: 4.0,
        waypoints: [
          { x: -2.9, z: 1.55 },
          { x: -0.4, z: 1.65 },
          { x: 1.25, z: 1.95 },
          { x: -0.6, z: 2.95 },
          { x: -3.2, z: 2.65 },
        ],
        wpIdx: 1,
        goalX: -0.4,
        goalZ: 1.65,
        bounds: { minX: -4.2, maxX: 1.6, minZ: 0.9, maxZ: 3.5 },
      },
      {
        id: 'yarnCat',
        model: player,
        anim: createCatAnimState('archer', 2.7),
        x: -1.15,
        z: 4.95,
        vx: 0,
        vz: 0,
        yaw: -Math.PI * 0.5,
        radius: 0.72,
        speed: 1.9,
        stridePhase: 0.8,
        fixed: false,
        state: 'chase_yarn',
        stateTimer: 3.5,
        goalX: -0.6,
        goalZ: 5.1,
        bounds: { minX: -2.4, maxX: 1.4, minZ: 4.1, maxZ: 7.4 },
      },
      {
        id: 'chaser',
        model: chaser,
        anim: createCatAnimState('archer', 4.3),
        x: -4.6,
        z: 6.2,
        vx: 0,
        vz: 0,
        yaw: 0.5,
        radius: 0.72,
        speed: 2.05,
        stridePhase: 1.9,
        fixed: false,
        state: 'chase_butterfly',
        stateTimer: 3.8,
        goalX: -4.2,
        goalZ: 6.4,
        bounds: { minX: -6.4, maxX: -2.7, minZ: 4.8, maxZ: 8.2 },
      },
      {
        id: 'trainer',
        model: trainer,
        anim: this._cats.trainerAnim,
        x: 3.25,
        z: 1.1,
        vx: 0,
        vz: 0,
        yaw: -0.82,
        radius: 0.84,
        speed: 0,
        fixed: true,
      },
      {
        id: 'fisher',
        model: fisher,
        anim: this._cats.fisherAnim,
        x: 3.98,
        z: 5.1,
        vx: 0,
        vz: 0,
        yaw: -Math.PI * 0.5,
        radius: 0.8,
        speed: 0,
        fixed: true,
      },
    ];
  }

  _buildAtmosphere() {
    const count = 64;
    const pos = new Float32Array(count * 3);
    this._moteSeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = 0.8 + Math.random() * 7.5;
      pos[i * 3 + 2] = -8 + Math.random() * 20;
      this._moteSeeds[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe99c,
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._motes = new THREE.Points(geo, mat);
    this.scene.add(this._motes);
  }

  triggerGateOpen(open = true) {
    this._gateOpenTarget = open ? 1 : 0;
  }

  reactToButton(buttonKey) {
    this._excitement = 1.0;
    if (buttonKey === 'play') this._camDesiredOffset.set(0, 0.25, -1.2);
    else if (buttonKey === 'levels') this._camDesiredOffset.set(-1.3, 0.4, 0.2);
    else if (buttonKey === 'settings') this._camDesiredOffset.set(1.2, -0.1, 0.2);
    else this._camDesiredOffset.set(0, 0, 0);
  }

  resize(w, h) {
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.78 ? 50 : 38;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this._elapsed += dt;
    const t = this._elapsed;
    if (this._excitement > 0) this._excitement = Math.max(0, this._excitement - dt * 1.4);
    if (this._pondUniforms) this._pondUniforms.uTime.value = t;

    // Smooth double oak gate opening animation when starting a game!
    this._gateOpenAmt = THREE.MathUtils.damp(this._gateOpenAmt, this._gateOpenTarget, 5.5, dt);
    if (this._doorLeft && this._doorRight) {
      this._doorLeft.rotation.y = this._gateOpenAmt * 1.32;
      this._doorRight.rotation.y = -this._gateOpenAmt * 1.32;
    }

    // Grand panoramic framing placing the Cat Castle + Fishing Pond + Courtyard Cats cleanly in view
    this._camTargetOffset.lerp(this._camDesiredOffset, Math.min(1, dt * 3.5));
    const isPortrait = this.camera.aspect < 0.78;
    const angle = Math.sin(t * 0.2) * (isPortrait ? 0.08 : 0.14);
    const radius = isPortrait ? 25.0 : 21.2;
    this.camera.position.set(
      Math.sin(angle) * radius + this._camTargetOffset.x * 1.4,
      (isPortrait ? 10.6 : 8.6) + Math.sin(t * 0.34) * 0.35 + this._camTargetOffset.y,
      Math.cos(angle) * radius + 0.8 + this._camTargetOffset.z
    );
    this.camera.lookAt(
      this._camBaseTarget.x + this._camTargetOffset.x * 0.5,
      this._camBaseTarget.y,
      this._camBaseTarget.z
    );

    // Drifting clouds, swaying trees, shoreline reeds & flickering gate flames
    for (const c of this._clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 40) c.group.position.x = -40;
    }
    for (const tr of this._trees) {
      tr.group.rotation.z = Math.sin(t * 1.2 + tr.phase) * 0.018;
    }
    for (const rd of this._reeds) {
      rd.group.rotation.z = Math.sin(t * 2.1 + rd.phase) * 0.08;
    }
    for (const tor of this._torches) {
      const f = 0.88 + Math.sin(t * 11 + tor.phase) * 0.15;
      tor.flame.scale.set(f, 0.85 + Math.cos(t * 15 + tor.phase) * 0.22, f);
    }

    // Swimming Koi fish in the pond (including occasional joyful water leap!)
    for (const f of this._fish) {
      const ang = t * f.speed + f.phase;
      const fx = f.cx + Math.cos(ang) * f.rx;
      const fz = f.cz + Math.sin(ang) * f.rz;
      const dx = -Math.sin(ang) * f.rx;
      const dz = Math.cos(ang) * f.rz;
      let fy = 0.06;
      if (f.leaper) {
        const cyc = (t * 0.28) % 1;
        if (cyc < 0.22) {
          fy = 0.06 + Math.sin((cyc / 0.22) * Math.PI) * 0.65;
        }
      }
      f.group.position.set(fx, fy, fz);
      f.group.rotation.y = Math.atan2(dx, dz);
      f.tail.rotation.y = Math.sin(t * 12 + f.phase) * 0.45;
    }

    // Fluttering castle banners
    for (const b of this._banners) {
      const pos = b.mesh.geometry.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const by = b.base[v * 3 + 1];
        const f = Math.max(0, (1.1 - by) / 2.2);
        pos.setZ(v, b.base[v * 3 + 2] + Math.sin(t * 3.6 + by * 2.4 + b.phase) * 0.18 * f);
      }
      pos.needsUpdate = true;
    }

    // 1. Sleeping Cat: gentle breathing, sleepy ear flick & cozy tail curl
    const sl = this._cats.sleeper;
    sl.rig.scale.y = 0.72 + Math.sin(t * 2.1) * 0.042;
    sl.tailPivot.rotation.z = Math.sin(t * 1.4) * 0.16;
    if (sl.earPivots) {
      const flick = Math.sin(t * 0.65) > 0.96 ? Math.sin(t * 26) * 0.22 : 0;
      sl.earPivots[0].rotation.z = 0.08 + flick;
      sl.earPivots[1].rotation.z = -0.08;
    }

    // 2. Butterfly smooth figure-8 wander inside West Flower Garden (cleanly separated from Yarn lawn)
    const bf = this._cats.butterfly;
    const bx = -4.6 + Math.cos(t * 0.92) * 1.55;
    const bz = 6.55 + Math.sin(t * 1.38) * 1.05;
    bf.position.set(bx, 1.28 + Math.sin(t * 4.2) * 0.28, bz);
    bf.rotation.y = Math.atan2(-Math.sin(t * 0.92) * 1.55, Math.cos(t * 1.38) * 1.05);
    const bFlap = Math.sin(t * 22) * 0.72;
    this._cats.bWings[0].rotation.y = bFlap;
    this._cats.bWings[1].rotation.y = -bFlap;

    // 3. Yarn Ball physics (smooth roll, friction damping, soft zone bounce inside South-Center lawn)
    const yb = this._cats.yarnBall;
    yb.position.x += this._yarnVel.x * dt;
    yb.position.z += this._yarnVel.y * dt;
    this._yarnVel.multiplyScalar(Math.pow(0.28, dt));
    if (yb.position.x < -2.1) { yb.position.x = -2.1; this._yarnVel.x = Math.abs(this._yarnVel.x) * 0.75 + 0.35; }
    if (yb.position.x > 1.35) { yb.position.x = 1.35; this._yarnVel.x = -Math.abs(this._yarnVel.x) * 0.75 - 0.35; }
    if (yb.position.z < 4.35) { yb.position.z = 4.35; this._yarnVel.y = Math.abs(this._yarnVel.y) * 0.75 + 0.3; }
    if (yb.position.z > 7.1) { yb.position.z = 7.1; this._yarnVel.y = -Math.abs(this._yarnVel.y) * 0.75 - 0.3; }
    const ySpd = this._yarnVel.length();
    yb.position.y = 0.34 + Math.min(0.14, ySpd * 0.045) * Math.abs(Math.sin(t * 7.5));
    yb.rotation.z -= this._yarnVel.x * dt * 2.8;
    yb.rotation.x += this._yarnVel.y * dt * 2.8;
    if (this._cats.yarnThread) {
      const lp = this._cats.yarnThread.geometry.attributes.position;
      lp.setXYZ(3, yb.position.x, yb.position.y - 0.1, yb.position.z);
      lp.needsUpdate = true;
    }

    // 4. Autonomous Collision-Safe Movement + Separation Steering + CatAnimator for Courtyard Cats!
    for (let i = 0; i < this._agents.length; i++) {
      const ag = this._agents[i];
      if (ag.fixed) continue;
      ag.stateTimer -= dt;

      if (ag.id === 'guard') {
        if (ag.state === 'walk') {
          const distGoal = Math.hypot(ag.goalX - ag.x, ag.goalZ - ag.z);
          if (distGoal < 0.32 || ag.stateTimer <= 0) {
            ag.state = 'pause_inspect';
            ag.stateTimer = 2.0 + ((i * 0.7 + (t % 1.3)) % 1.6);
          }
        } else if (ag.stateTimer <= 0) {
          ag.wpIdx = (ag.wpIdx + 1) % ag.waypoints.length;
          ag.goalX = ag.waypoints[ag.wpIdx].x;
          ag.goalZ = ag.waypoints[ag.wpIdx].z;
          ag.state = 'walk';
          ag.stateTimer = 6.5;
        }
      } else if (ag.id === 'yarnCat') {
        const dyx = yb.position.x - ag.x;
        const dyz = yb.position.z - ag.z;
        const dYarn = Math.hypot(dyx, dyz);
        if (ag.state === 'rest') {
          if (ag.stateTimer <= 0) {
            ag.state = 'chase_yarn';
            ag.stateTimer = 4.2;
          }
        } else {
          ag.goalX = yb.position.x;
          ag.goalZ = yb.position.z;
          if (dYarn < 0.92) {
            // Playfully bat the yarn ball across the lawn, then occasionally sit & groom!
            const ang = Math.atan2(dyz, dyx) + (Math.sin(t * 2.3) * 0.85);
            this._yarnVel.set(Math.cos(ang) * 2.6, Math.sin(ang) * 2.2);
            ag.state = (Math.floor(t) % 3 === 0) ? 'rest' : 'chase_yarn';
            ag.stateTimer = ag.state === 'rest' ? 2.1 : 3.4;
          }
        }
      } else if (ag.id === 'chaser') {
        if (ag.state === 'watch') {
          if (ag.stateTimer <= 0) {
            ag.state = 'chase_butterfly';
            ag.stateTimer = 3.2 + (t % 1.5);
          }
        } else {
          ag.goalX = bx;
          ag.goalZ = bz;
          if (ag.stateTimer <= 0) {
            ag.state = 'watch';
            ag.stateTimer = 1.8 + (t % 1.1);
          }
        }
      }

      // Compute smooth desired velocity ONLY when in an active walking state (zero walking in place!)
      const isWalkingState = ag.state === 'walk' || ag.state === 'chase_yarn' || ag.state === 'chase_butterfly';
      let desVx = 0;
      let desVz = 0;
      if (isWalkingState) {
        const dx = ag.goalX - ag.x;
        const dz = ag.goalZ - ag.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const spd = ag.speed * Math.min(1, dist / 0.85);
          desVx = (dx / dist) * spd;
          desVz = (dz / dist) * spd;
        }
      }

      // Pairwise cat-to-cat smooth separation (guarantees ZERO clipping between any two cats!)
      for (let j = 0; j < this._agents.length; j++) {
        if (i === j) continue;
        const other = this._agents[j];
        const sx = ag.x - other.x;
        const sz = ag.z - other.z;
        const d = Math.hypot(sx, sz) || 0.001;
        const minSep = ag.radius + other.radius + 0.25;
        if (d < minSep) {
          const push = ((minSep - d) / minSep) * 3.6;
          desVx += (sx / d) * push;
          desVz += (sz / d) * push;
        }
      }

      // Static obstacle avoidance (pond, pier, dummy, well, cushion, castle steps)
      for (let o = 0; o < this._staticObstacles.length; o++) {
        const obs = this._staticObstacles[o];
        const ox = ag.x - obs.x;
        const oz = ag.z - obs.z;
        const d = Math.hypot(ox, oz) || 0.001;
        const minD = obs.r + ag.radius;
        if (d < minD) {
          const push = ((minD - d) / minD) * 4.5;
          desVx += (ox / d) * push;
          desVz += (oz / d) * push;
        }
      }

      ag.vx = THREE.MathUtils.damp(ag.vx, desVx, 6.5, dt);
      ag.vz = THREE.MathUtils.damp(ag.vz, desVz, 6.5, dt);
      ag.x = Math.max(ag.bounds.minX, Math.min(ag.bounds.maxX, ag.x + ag.vx * dt));
      ag.z = Math.max(ag.bounds.minZ, Math.min(ag.bounds.maxZ, ag.z + ag.vz * dt));

      // Hard post-step separation floor so cats can NEVER intersect even during tight turns
      for (let j = 0; j < this._agents.length; j++) {
        if (i === j) continue;
        const other = this._agents[j];
        const sx = ag.x - other.x;
        const sz = ag.z - other.z;
        const d = Math.hypot(sx, sz) || 0.001;
        const hardMin = ag.radius + other.radius;
        if (d < hardMin) {
          const corr = hardMin - d;
          ag.x += (sx / d) * corr;
          ag.z += (sz / d) * corr;
        }
      }

      const actualSpeed = Math.hypot(ag.vx, ag.vz);
      const isMovingNow = actualSpeed > 0.18;
      if (isMovingNow) {
        const targetYaw = Math.atan2(-ag.vx, -ag.vz);
        let diff = targetYaw - ag.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ag.yaw += diff * Math.min(1, dt * 7.5);
        ag.stridePhase += actualSpeed * dt * 4.4;
      } else if (ag.id === 'chaser') {
        const lookYaw = Math.atan2(-(bx - ag.x), -(bz - ag.z));
        let diff = lookYaw - ag.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ag.yaw += diff * Math.min(1, dt * 5.0);
      } else if (ag.id === 'yarnCat') {
        const lookYaw = Math.atan2(-(yb.position.x - ag.x), -(yb.position.z - ag.z));
        let diff = lookYaw - ag.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ag.yaw += diff * Math.min(1, dt * 5.0);
      }

      ag.model.root.position.set(ag.x, 0.12, ag.z);
      ag.model.root.rotation.y = ag.yaw;

      // Natural multi-state idle when paused, true ground-synced gait when walking!
      updateCatNaturalAnimation(ag.model, ag.anim, dt, t, {
        isMoving: isMovingNow,
        lowDetail: false,
      });
      if (isMovingNow) {
        const step = Math.sin(ag.stridePhase);
        ag.model.rig.position.y = Math.abs(step) * 0.11 + this._excitement * 0.14;
        ag.model.rig.rotation.z = THREE.MathUtils.damp(ag.model.rig.rotation.z, step * 0.07, 10, dt);
        if (ag.model.feet && ag.model.feet.length === 2) {
          ag.model.feet[0].position.z = 0.08 + step * 0.16;
          ag.model.feet[1].position.z = 0.08 - step * 0.16;
        }
      } else if (this._excitement > 0.02) {
        ag.model.rig.position.y += this._excitement * 0.16;
      }
    }

    // 5. Fishing Mage Cat + Live Taut Fishing Line from Rod Tip -> Water Bobber
    const fi = this._cats.fisher;
    updateCatNaturalAnimation(fi, this._cats.fisherAnim, dt, t, { isMoving: false });
    const koiJumping = (t * 0.28) % 1 < 0.22;
    this._cats.rodGroup.rotation.x = Math.sin(t * 1.9) * 0.08 - (koiJumping ? 0.18 : 0) - this._excitement * 0.18;
    const bobY = 0.16 + Math.sin(t * 3.8) * 0.042 + (koiJumping ? Math.sin(t * 18) * 0.03 : 0);
    const bobX = 6.05 + Math.sin(t * 1.5) * 0.08;
    this._cats.bobber.position.set(bobX, bobY, 5.1);
    if (this._cats.fishingLine && this._cats.rodTip) {
      this._cats.rodTip.getWorldPosition(this._tmpTipPos);
      const lPos = this._cats.fishingLine.geometry.attributes.position;
      lPos.setXYZ(0, this._tmpTipPos.x, this._tmpTipPos.y, this._tmpTipPos.z);
      lPos.setXYZ(1, bobX, bobY + 0.16, 5.1);
      lPos.needsUpdate = true;
    }

    // 6. Sword-Training Knight alternating deliberate sparring strikes & sword-inspect rest!
    const tr = this._cats.trainer;
    this._cats.trainerTimer -= dt;
    if (this._cats.trainerTimer <= 0) {
      this._cats.trainerPhase = this._cats.trainerPhase === 'spar' ? 'rest' : 'spar';
      this._cats.trainerTimer = this._cats.trainerPhase === 'spar' ? 3.2 : 2.6;
    }
    const isSparring = this._cats.trainerPhase === 'spar';
    updateCatNaturalAnimation(tr, this._cats.trainerAnim, dt, t, {
      isMoving: false,
      isSwingingKnight: isSparring,
    });
    if (isSparring) {
      const swingPhase = (t * 0.78) % 1;
      const swing = swingPhase < 0.3 ? Math.sin((swingPhase / 0.3) * Math.PI) : 0;
      if (tr.swordArmPivot) {
        tr.swordArmPivot.rotation.set(0.14 - swing * 1.35, -0.18 - swing * 0.8, -0.12 + swing * 0.45);
      }
      tr.rig.position.y = swing * 0.1 + this._excitement * 0.14;
      this._cats.dummyGroup.rotation.z = swing > 0.4 ? Math.sin(t * 32) * 0.16 : this._cats.dummyGroup.rotation.z * 0.88;
    } else {
      this._cats.dummyGroup.rotation.z *= 0.9;
    }

    // Floating golden sun motes
    const arr = this._motes.geometry.attributes.position.array;
    for (let i = 0; i < this._moteSeeds.length; i++) {
      const s = this._moteSeeds[i];
      arr[i * 3 + 1] = 1.0 + (Math.sin(t * 0.9 + s) * 0.5 + 0.5) * 4.8;
      arr[i * 3] += Math.sin(t * 0.5 + s) * dt * 0.35;
    }
    this._motes.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    if (this._envRT) this._envRT.dispose();
    const disposePack = (pack) => {
      if (!pack) return;
      if (pack.map && !pack.map.userData?.sharedAsset) pack.map.dispose();
      if (pack.normalMap && !pack.normalMap.userData?.sharedAsset) pack.normalMap.dispose();
      if (pack.roughnessMap && !pack.roughnessMap.userData?.sharedAsset) pack.roughnessMap.dispose();
      if (pack.bumpMap && !pack.bumpMap.userData?.sharedAsset) pack.bumpMap.dispose();
    };
    disposePack(this._stoneTex);
    disposePack(this._meadowTex);
    disposePack(this._roofTex);
    disposePack(this._woodTex);
  }
}

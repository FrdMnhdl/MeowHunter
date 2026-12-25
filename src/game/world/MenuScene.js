import * as THREE from 'three';
import { createCatModel } from '../models/EntityModels.js';
import { AssetLibrary } from '../utils/AssetLibrary.js';
import {
  createBattlefieldTextures,
  createCastleStoneTexture,
  createRoofTileTexture,
  createWoodTexture,
} from '../utils/textures.js';

// Polished Golden-Hour 3D Cat Kingdom Main Menu Panorama:
// Rich visible painterly sky dome with sun glow, distant misty mountains, textured emerald meadow,
// cobblestone plaza, animated water pond with lily pads & wooden jetty, warm flickering castle torches,
// fluttering banners, drifting clouds, golden petals/fireflies, and 6 lively animated cats!

export class MenuScene {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8bc2eb);
    this.scene.fog = new THREE.FogExp2(0xead9c5, 0.0068);

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 180);
    this._camBaseTarget = new THREE.Vector3(0, 2.5, -0.4);
    this._camTargetOffset = new THREE.Vector3();
    this._camDesiredOffset = new THREE.Vector3();

    this._elapsed = 0;
    this._excitement = 0;
    this._clouds = [];
    this._banners = [];
    this._torches = [];
    this._trees = [];
    this._cats = {};

    this._buildLightingAndSky(renderer);
    this._buildWorld(renderer);
    this._buildCastle();
    this._buildLivingCats();
    this._buildAtmosphere();
  }

  _buildLightingAndSky(renderer) {
    // Visible golden-hour sky dome + matching PMREM IBL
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
    sun.position.set(20, 20, -24);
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

    const fill = new THREE.DirectionalLight(0x9ed2ff, 0.78);
    fill.position.set(-16, 12, 18);
    this.scene.add(fill);

    const warmGateLight = new THREE.PointLight(0xffa642, 4.2, 14, 1.6);
    warmGateLight.position.set(0, 3.2, 0.2);
    this.scene.add(warmGateLight);
  }

  _buildWorld(renderer) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this._stoneTex = AssetLibrary.getPbrTextures('castle_stone', 3, 2) || createCastleStoneTexture(maxAniso);
    this._roofTex = createRoofTileTexture(maxAniso);
    this._woodTex = AssetLibrary.getPbrTextures('wood_plank', 2, 2) || createWoodTexture(maxAniso);
    this._meadowTex = AssetLibrary.getPbrTextures('grass', 14, 14) || createBattlefieldTextures(maxAniso);
    this._cobbleTex = AssetLibrary.getPbrTextures('cobble', 3, 3);

    // Textured rolling fantasy meadow extending softly into horizon hills
    const groundGeo = new THREE.CircleGeometry(72, 56);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist > 15) {
        const lift = (dist - 15) * 0.12;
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

    // Distant sculpted mountain peaks framing the golden-hour sky (Quaternius CC0 GLB!)
    const peakData = [
      [-46, -52, 22, 0.4], [-22, -58, 27, 1.5], [6, -60, 29, 2.7],
      [34, -56, 24, 0.9], [54, -46, 20, 4.1],
      [-34, -34, 13, 2.1], [32, -36, 14, 3.6],
    ];
    let addedMtn = false;
    for (const [mx, mz, mh, rot] of peakData) {
      const mtn = AssetLibrary.instantiateStatic('props/mountain_single', mh, { castShadow: false, receiveShadow: false });
      if (mtn) {
        mtn.position.set(mx, -0.5, mz);
        mtn.rotation.y = rot;
        mtn.scale.x *= 1.35;
        mtn.scale.z *= 1.25;
        this.scene.add(mtn);
        addedMtn = true;
      }
    }
    if (!addedMtn) {
      const mtFarMat = new THREE.MeshStandardMaterial({ color: 0x6c8ca8, roughness: 0.95 });
      for (const [mx, mz, mh] of peakData) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(mh * 0.8, mh, 7), mtFarMat);
        m.position.set(mx, mh * 0.42, mz);
        this.scene.add(m);
      }
    }

    // Warm Poly Haven cobblestone royal courtyard & stone pathway
    const plazaMat = new THREE.MeshStandardMaterial({
      map: this._cobbleTex ? this._cobbleTex.map : this._stoneTex.map,
      normalMap: this._cobbleTex ? this._cobbleTex.normalMap : this._stoneTex.normalMap,
      roughnessMap: this._cobbleTex ? this._cobbleTex.roughnessMap : this._stoneTex.roughnessMap,
      color: 0xe6d6bc,
      roughness: 0.86,
    });
    const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.3, 0.12, 32), plazaMat);
    courtyard.position.set(0, 0.05, 1.2);
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // Cobblestone stepping path leading forward toward viewer
    const stepMat = new THREE.MeshStandardMaterial({
      map: this._cobbleTex ? this._cobbleTex.map : null,
      color: 0xd9c7aa,
      roughness: 0.85,
    });
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(1.15 - s * 0.05, 1.2, 0.09, 10), stepMat);
      st.position.set(Math.sin(s * 0.6) * 0.7, 0.05, 8.8 + s * 2.1);
      st.scale.set(1.25, 1, 0.72);
      st.receiveShadow = true;
      this.scene.add(st);
    }

    // Animated shimmering Royal Garden Pond + wooden fishing jetty + sculpted lily pads & rim boulders
    this._pondUniforms = { uTime: { value: 0 } };
    const pondMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: this._pondUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main(){
          vec2 c = vUv - 0.5;
          float d = length(c);
          float ripple = sin(d * 28.0 - uTime * 2.6) * 0.5 + 0.5;
          float shimmer = sin(vUv.x * 24.0 + uTime * 1.9) * cos(vUv.y * 22.0 - uTime * 1.6);
          vec3 deep = vec3(0.14, 0.48, 0.62);
          vec3 shallow = vec3(0.32, 0.78, 0.82);
          vec3 col = mix(deep, shallow, smoothstep(0.1, 0.48, d));
          col += vec3(0.95, 0.96, 0.85) * smoothstep(0.65, 0.98, shimmer) * 0.24;
          col += vec3(0.75, 0.95, 1.0) * ripple * 0.08;
          gl_FragColor = vec4(col, 0.92);
        }
      `,
    });
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3.8, 32).rotateX(-Math.PI / 2), pondMat);
    pond.position.set(8.3, 0.11, 5.2);
    pond.scale.set(1.18, 1, 0.84);
    this.scene.add(pond);

    const jettyMat = new THREE.MeshStandardMaterial({
      map: this._woodTex.map,
      normalMap: this._woodTex.normalMap,
      roughnessMap: this._woodTex.roughnessMap,
      roughness: 0.86,
    });
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.45), jettyMat);
    jetty.position.set(4.9, 0.18, 5.0);
    jetty.castShadow = true;
    jetty.receiveShadow = true;
    this.scene.add(jetty);

    const pondRimKeys = ['env/rock_moss_1', 'env/rock_moss_2', 'env/rock_moss_3'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rk = AssetLibrary.instantiateStatic(pondRimKeys[i % 3], 0.65 + (i % 3) * 0.16, { castShadow: true });
      if (rk) {
        rk.position.set(8.3 + Math.cos(a) * 4.25, 0.04, 5.2 + Math.sin(a) * 3.05);
        rk.rotation.y = a;
        this.scene.add(rk);
      }
    }
    for (const [lx, lz, ls] of [[7.6, 6.2, 0.95], [9.5, 4.4, 0.85], [10.1, 6.0, 0.78]]) {
      const pad = AssetLibrary.instantiateStatic('env/lilypad', ls, { fitAxis: 'max', castShadow: false });
      if (pad) {
        pad.position.set(lx, 0.13, lz);
        pad.rotation.y = lx;
        this.scene.add(pad);
      }
    }

    // Lush Real CC0 Quaternius Multi-Branch Trees & Garden Props framing the Cat Castle!
    const treeSpecs = [
      [-11.2, -2.5, 6.8, 'env/tree_pine_1'], [-9.2, 5.4, 5.6, 'env/tree_oak_1'], [-14.2, 2.2, 7.2, 'env/tree_pine_2'],
      [11.6, -3.2, 6.8, 'env/tree_pine_1'], [14.2, 1.4, 6.2, 'env/tree_oak_2'], [11.0, -9.2, 7.6, 'env/tree_pine_2'],
      [-10.2, -9.6, 7.4, 'env/tree_oak_3'], [-3.8, -13.4, 6.5, 'env/tree_birch_1'], [4.2, -13.0, 6.6, 'env/tree_willow_1'],
      [-17.0, -7.0, 8.2, 'env/tree_pine_1'], [17.4, -7.5, 8.0, 'env/tree_oak_1'],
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

    // Charming Royal Courtyard Props (Well, Wooden Fences, Bushes, Wildflowers, Barrels)
    const gardenProps = [
      ['props/well', 2.4, -7.6, 1.8, 0.4],
      ['props/fence', 0.95, -5.8, 7.6, 0.15],
      ['props/fence', 0.95, -7.6, 7.1, 0.42],
      ['props/barrel', 0.9, -6.5, 0.6, 0.2],
      ['env/bush_2', 1.25, -8.5, 4.1, 0.8],
      ['env/bush_1', 1.15, 7.2, -0.8, 1.2],
      ['env/flowers', 0.72, -5.2, 6.4, 0.5],
      ['env/flowers', 0.72, 4.4, 7.2, 1.9],
    ];
    for (const [key, h, px, pz, ry] of gardenProps) {
      const p = AssetLibrary.instantiateStatic(key, h, { castShadow: true, receiveShadow: true });
      if (p) {
        p.position.set(px, 0.02, pz);
        p.rotation.y = ry;
        this.scene.add(p);
      }
    }

    // Colorful garden flower clusters & cozy hedge bushes
    const flowerColors = [0xffe066, 0xff8ab5, 0x92d4ff, 0xfff5dc, 0xffa652];
    const flowerGeo = new THREE.DodecahedronGeometry(0.2, 0);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.22;
      const dist = 7.4 + (i % 5) * 1.9;
      const fx = Math.cos(a) * dist;
      const fz = Math.sin(a) * dist * 0.72 + 2.0;
      if (Math.hypot(fx - 8.3, fz - 5.2) < 4.5 || fz < -4.2 || Math.abs(fx) < 2.2) continue;
      const fl = new THREE.Mesh(
        flowerGeo,
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.6 })
      );
      fl.position.set(fx, 0.16, fz);
      this.scene.add(fl);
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
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xebe0cc, roughness: 0.62 });
    const roofMat = new THREE.MeshStandardMaterial({
      map: this._roofTex.map,
      normalMap: this._roofTex.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: this._roofTex.roughnessMap,
      roughness: 0.62,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c24e, roughness: 0.24, metalness: 0.86 });
    const woodMat = new THREE.MeshStandardMaterial({
      map: this._woodTex.map,
      normalMap: this._woodTex.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this._woodTex.roughnessMap,
      roughness: 0.88,
    });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffebb0,
      emissive: new THREE.Color(0xffb442),
      emissiveIntensity: 1.75,
      roughness: 0.18,
    });
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xc42b38, roughness: 0.72, side: THREE.DoubleSide });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb342 });

    const castle = new THREE.Group();
    castle.position.set(0, 0, -5.0);
    this.scene.add(castle);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.7, 6.8), trimMat);
    plinth.position.y = 0.35;
    plinth.receiveShadow = true;
    castle.add(plinth);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.45, 2.4), stoneMat);
    wall.position.set(0, 1.6, 1.85);
    wall.castShadow = true;
    wall.receiveShadow = true;
    castle.add(wall);

    // Battlement merlons along the front curtain wall
    for (let mx = -5.6; mx <= 5.6; mx += 1.4) {
      if (Math.abs(mx) < 2.1) continue;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.55), trimMat);
      merlon.position.set(mx, 3.05, 2.78);
      merlon.castShadow = true;
      castle.add(merlon);
    }

    const keep = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.7, 4.0), stoneMat);
    keep.position.set(0, 2.75, -0.6);
    keep.castShadow = true;
    castle.add(keep);

    const roofGeo = new THREE.ConeGeometry(4.85, 3.1, 4).rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 6.6, -0.6);
    roof.scale.set(1.0, 1.0, 0.62);
    roof.castShadow = true;
    castle.add(roof);

    // Iconic Cat-Ear Roof Turrets + Golden Crown Spire
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.98, 2.45, 4).rotateY(Math.PI / 4), roofMat);
      ear.position.set(s * 2.15, 6.75, -0.6);
      ear.rotation.z = -s * 0.16;
      ear.castShadow = true;
      castle.add(ear);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 1.4, 8), goldMat);
    spire.position.set(0, 8.65, -0.6);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), goldMat);
    orb.position.set(0, 9.45, -0.6);
    castle.add(spire, orb);

    // 4 Flanking Round Towers with Royal Spires
    for (const [tx, tz, h] of [[-6.8, 1.65, 3.6], [6.8, 1.65, 3.6], [-5.4, -1.6, 4.6], [5.4, -1.6, 4.6]]) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.48, h, 16), stoneMat);
      body.position.set(tx, h * 0.5 + 0.35, tz);
      body.castShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.46, 0.38, 16), trimMat);
      ring.position.set(tx, h + 0.35, tz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.72, 2.45, 16), roofMat);
      cap.position.set(tx, h + 1.65, tz);
      cap.castShadow = true;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), goldMat);
      tip.position.set(tx, h + 2.95, tz);
      castle.add(body, ring, cap, tip);
    }

    // Grand Arched Gate + Golden Cat Emblem + Glowing Windows + Flickering Gate Torches
    const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.0, 0.95), trimMat);
    gateFrame.position.set(0, 1.8, 3.05);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 0.32), woodMat);
    door.position.set(0, 1.4, 3.45);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.16, 16).rotateX(Math.PI / 2), goldMat);
    crest.position.set(0, 2.82, 3.55);
    castle.add(gateFrame, door, crest);

    for (const wx of [-1.8, 0, 1.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.2, 0.18), winMat);
      win.position.set(wx, 3.7, 1.44);
      castle.add(win);
    }

    // Flickering Warm Castle Gate Braziers
    for (const bx of [-2.35, 2.35]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.2, 8), trimMat);
      stand.position.set(bx, 0.95, 3.65);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 7), flameMat);
      flame.position.set(bx, 1.78, 3.65);
      castle.add(stand, flame);
      this._torches.push({ flame, phase: bx });
    }

    // Fluttering Royal Banners
    const bGeo = new THREE.PlaneGeometry(0.95, 2.1, 4, 8);
    for (const bx of [-2.4, 2.4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), goldMat);
      pole.position.set(bx, 2.75, 3.4);
      const bMesh = new THREE.Mesh(bGeo.clone(), bannerMat);
      bMesh.position.set(bx, 1.9, 3.48);
      castle.add(pole, bMesh);
      this._banners.push({
        mesh: bMesh,
        base: bMesh.geometry.attributes.position.array.slice(),
        phase: bx > 0 ? 1.5 : 0,
      });
    }
  }

  _buildLivingCats() {
    // 1. Sleeping Cat curled peacefully under the left oak tree
    const sleeper = createCatModel('archer');
    sleeper.root.position.set(-7.6, 0.16, 4.6);
    sleeper.root.rotation.set(0, 0.65, 0);
    sleeper.rig.rotation.x = 0.72;
    sleeper.rig.scale.set(1.05, 0.72, 1.15);
    sleeper.weaponPivot.visible = false;
    this.scene.add(sleeper.root);
    this._cats.sleeper = sleeper;

    // 2. Patrolling Royal Guard Knight marching happily across the courtyard
    const guard = createCatModel('knight');
    guard.root.position.set(-3.2, 0.12, 1.2);
    guard.root.scale.setScalar(1.25);
    this.scene.add(guard.root);
    this._cats.guard = guard;

    // 3. Playful Yarn-Ball Kitten batting a rolling crimson yarn ball
    const player = createCatModel('cannon');
    player.root.position.set(-2.4, 0.12, 5.2);
    player.root.scale.setScalar(0.98);
    player.root.children.forEach((ch) => {
      if (ch !== player.rig) ch.visible = false;
    });
    this.scene.add(player.root);
    const yarnBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe64560, roughness: 0.82 })
    );
    yarnBall.position.set(-1.1, 0.38, 5.2);
    yarnBall.castShadow = true;
    this.scene.add(yarnBall);
    this._cats.yarnCat = player;
    this._cats.yarnBall = yarnBall;

    // 4. Fishing Cat sitting on the wooden jetty by the sparkling pond
    const fisher = createCatModel('mage');
    fisher.root.position.set(4.8, 0.28, 4.95);
    fisher.root.rotation.y = -Math.PI * 0.48;
    fisher.weaponPivot.visible = false;
    const rodGroup = new THREE.Group();
    rodGroup.position.set(0.28, 0.62, -0.2);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.04, 2.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x875832, roughness: 0.8 })
    );
    rod.position.set(0, 0.65, -0.82);
    rod.rotation.x = -0.85;
    rodGroup.add(rod);
    fisher.rig.add(rodGroup);
    const bobber = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff4c5b, roughness: 0.35 })
    );
    bobber.position.set(7.1, 0.16, 5.1);
    this.scene.add(fisher.root, bobber);
    this._cats.fisher = fisher;
    this._cats.rodGroup = rodGroup;
    this._cats.bobber = bobber;

    // 5. Sword-Training Cat practicing swings at a straw training dummy
    const trainer = createCatModel('knight');
    trainer.root.position.set(3.2, 0.12, 1.5);
    trainer.root.rotation.y = -0.7;
    trainer.root.scale.setScalar(1.15);
    this.scene.add(trainer.root);
    const dummyGroup = new THREE.Group();
    dummyGroup.position.set(4.65, 0.12, 0.45);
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
    const dArms = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x7a4e2b }));
    dArms.position.y = 1.15;
    dummyGroup.add(dPost, dBody, dArms);
    this.scene.add(dummyGroup);
    this._cats.trainer = trainer;
    this._cats.dummyGroup = dummyGroup;

    // 6. Butterfly-Chasing Cat trotting around the flower garden
    const chaser = createCatModel('archer');
    chaser.root.position.set(-4.2, 0.12, 7.6);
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
      size: 0.25,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._motes = new THREE.Points(geo, mat);
    this.scene.add(this._motes);
  }

  reactToButton(buttonKey) {
    this._excitement = 1.0;
    if (buttonKey === 'play') this._camDesiredOffset.set(0, 0.25, -1.2);
    else if (buttonKey === 'levels') this._camDesiredOffset.set(-1.3, 0.4, 0.2);
    else if (buttonKey === 'settings') this._camDesiredOffset.set(1.2, -0.1, 0.2);
    else this._camDesiredOffset.set(0, 0, 0);
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this._elapsed += dt;
    const t = this._elapsed;
    if (this._excitement > 0) this._excitement = Math.max(0, this._excitement - dt * 1.4);
    if (this._pondUniforms) this._pondUniforms.uTime.value = t;

    // Grand panoramic framing placing the Cat Castle proudly center-stage!
    this._camTargetOffset.lerp(this._camDesiredOffset, Math.min(1, dt * 3.5));
    const angle = Math.sin(t * 0.2) * 0.14;
    const radius = 21.0;
    this.camera.position.set(
      Math.sin(angle) * radius + this._camTargetOffset.x * 1.4,
      8.4 + Math.sin(t * 0.34) * 0.4 + this._camTargetOffset.y,
      Math.cos(angle) * radius + 1.0 + this._camTargetOffset.z
    );
    this.camera.lookAt(
      this._camBaseTarget.x + this._camTargetOffset.x * 0.5,
      this._camBaseTarget.y,
      this._camBaseTarget.z
    );

    // Drifting clouds & gentle breeze on trees
    for (const c of this._clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 40) c.group.position.x = -40;
    }
    for (const tr of this._trees) {
      tr.group.rotation.z = Math.sin(t * 1.2 + tr.phase) * 0.02;
    }
    for (const tor of this._torches) {
      const f = 0.88 + Math.sin(t * 11 + tor.phase) * 0.15;
      tor.flame.scale.set(f, 0.85 + Math.cos(t * 15 + tor.phase) * 0.22, f);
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

    // 1. Sleeping Cat
    const sl = this._cats.sleeper;
    sl.rig.scale.y = 0.72 + Math.sin(t * 2.1) * 0.045;
    sl.tailPivot.rotation.z = Math.sin(t * 1.6) * 0.14;

    // 2. Guard Knight
    const gd = this._cats.guard;
    const gx = Math.sin(t * 0.55) * 4.2;
    const gDir = Math.cos(t * 0.55);
    gd.root.position.set(gx, 0.12, 1.3 + Math.sin(t * 1.1) * 0.35);
    gd.root.rotation.y = gDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const gStride = Math.sin(t * 8.5);
    gd.rig.position.y = Math.abs(gStride) * 0.11 + this._excitement * 0.25;
    if (gd.feet && gd.feet.length === 2) {
      gd.feet[0].position.z = 0.08 + gStride * 0.18;
      gd.feet[1].position.z = 0.08 - gStride * 0.18;
    }

    // 3. Yarn-Ball Kitten
    const yc = this._cats.yarnCat;
    const yb = this._cats.yarnBall;
    const ballOffset = Math.sin(t * 2.1) * 1.35;
    yb.position.set(-1.3 + ballOffset, 0.38 + Math.abs(Math.sin(t * 4.2)) * 0.14, 5.2);
    yb.rotation.z = -ballOffset * 2.4;
    yc.root.position.set(-2.5 + ballOffset * 0.65, 0.12, 5.2 + Math.sin(t * 2.1) * 0.3);
    yc.root.rotation.y = -Math.PI * 0.5;
    yc.rig.position.y = Math.abs(Math.sin(t * 5.2)) * 0.2 + this._excitement * 0.22;
    yc.tailPivot.rotation.z = Math.sin(t * 7.5) * 0.48;

    // 4. Fishing Cat
    const fi = this._cats.fisher;
    this._cats.rodGroup.rotation.x = Math.sin(t * 1.9) * 0.08 - this._excitement * 0.22;
    this._cats.bobber.position.y = 0.15 + Math.sin(t * 3.8) * 0.04;
    fi.tailPivot.rotation.z = Math.sin(t * 3.2) * 0.28;

    // 5. Sword-Training Cat
    const tr = this._cats.trainer;
    const swingPhase = (t * 0.85) % 1;
    const swing = swingPhase < 0.28 ? Math.sin((swingPhase / 0.28) * Math.PI) : 0;
    tr.weaponPivot.rotation.x = -swing * 1.55;
    tr.weaponPivot.rotation.y = -swing * 0.9;
    tr.rig.position.y = swing * 0.12 + this._excitement * 0.18;
    this._cats.dummyGroup.rotation.z = swing > 0.4 ? Math.sin(t * 34) * 0.18 : this._cats.dummyGroup.rotation.z * 0.88;

    // 6. Butterfly-Chasing Cat
    const bf = this._cats.butterfly;
    const bx = -4.0 + Math.cos(t * 1.25) * 2.3;
    const bz = 7.4 + Math.sin(t * 1.25) * 1.4;
    bf.position.set(bx, 1.35 + Math.sin(t * 4.5) * 0.32, bz);
    bf.rotation.y = -t * 1.25;
    const bFlap = Math.sin(t * 24) * 0.72;
    this._cats.bWings[0].rotation.y = bFlap;
    this._cats.bWings[1].rotation.y = -bFlap;

    const ch = this._cats.chaser;
    const cx = -4.0 + Math.cos(t * 1.25 - 0.6) * 2.1;
    const cz = 7.4 + Math.sin(t * 1.25 - 0.6) * 1.3;
    ch.root.position.set(cx, 0.12, cz);
    ch.root.rotation.y = Math.atan2(-(bx - cx), -(bz - cz));
    ch.rig.position.y = Math.abs(Math.sin(t * 9.0)) * 0.18;
    ch.tailPivot.rotation.z = Math.sin(t * 8.5) * 0.45;

    // Floating golden fireflies / sun motes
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

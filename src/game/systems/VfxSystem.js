import * as THREE from 'three';

// High-craft pooled GLSL Shader VFX system (threejs-shaders + threejs-animation):
// 1. Soft radial glow-spark billboard particles (Points ShaderMaterial, zero boxy triangles)
// 2. Turbulent GLSL energy shockwaves (replaces flat plastic rings)
// 3. Volumetric Fresnel + noise-dissolve explosion/frost spheres
// 4. Thick glowing plasma ribbon Chain Lightning bolts (replaces 1px lines)
// 5. Sweeping crescent blade-wave slash arcs for Knight Cats
// 6. Pooled screen-space floating damage numbers

export class VfxSystem {
  constructor(scene, camera, damageLayerEl, quality = 'high') {
    this.scene = scene;
    this.camera = camera;
    this.damageLayer = damageLayerEl;
    this.quality = quality;
    this.maxParticles = 420;
    this.activeLimit = quality === 'low' ? 110 : quality === 'medium' ? 200 : 420;
    this.burstScale = quality === 'low' ? 0.42 : quality === 'medium' ? 0.68 : 1.0;
    this.ringLimit = quality === 'low' ? 10 : quality === 'medium' ? 18 : 28;
    this.sphereLimit = quality === 'low' ? 5 : quality === 'medium' ? 10 : 14;

    this._color = new THREE.Color();
    this._projVec = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._segDir = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._elapsed = 0;

    this._initGlowParticles();
    this._initShockwaves();
    this._initBurstSpheres();
    this._initLightningRibbons();
    this._initSlashArcs();
    this._initDamagePopups();
  }

  _initGlowParticles() {
    const n = this.maxParticles;
    this._pPos = new Float32Array(n * 3);
    this._pCol = new Float32Array(n * 3);
    this._pSize = new Float32Array(n);
    this._pAlpha = new Float32Array(n);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._pPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this._pCol, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this._pSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this._pAlpha, 1).setUsage(THREE.DynamicDrawUsage));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp((aSize * 290.0 * uPixelRatio) / max(1.0, -mvPosition.z), 2.0, 96.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          // Soft Gaussian energy halo + crisp hot star core
          float glow = exp(-d * d * 18.0);
          float core = smoothstep(0.18, 0.0, d);
          float crossFlare = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 5.0);
          vec3 col = vColor * (glow * 1.15 + crossFlare * 0.35) + vec3(1.0, 0.97, 0.9) * core * 0.85;
          float alpha = clamp((glow + crossFlare * 0.25) * vAlpha, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.particlePoints.renderOrder = 6;
    this.scene.add(this.particlePoints);

    this.particles = [];
    for (let i = 0; i < n; i++) {
      this.particles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.4,
        scale: 1, gravity: 9.8,
        r: 1, g: 1, b: 1,
      });
    }
    this._pCursor = 0;
  }

  _initShockwaves() {
    // Soft turbulent radial energy shockwave shader (NO flat plastic rings!)
    const planeGeo = new THREE.PlaneGeometry(2, 2);
    planeGeo.rotateX(-Math.PI / 2);

    const shockVert = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const shockFrag = /* glsl */ `
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float turb = sin(ang * 9.0 + uSeed + uProgress * 6.0) * 0.035 + cos(ang * 15.0 - uSeed * 2.0) * 0.02;
        float wavePos = mix(0.18, 0.92, uProgress);
        float distFromCrest = abs((r + turb) - wavePos);

        // Crisp glowing leading crest + soft inner energy wash + delicate radial rays
        float crest = exp(-distFromCrest * distFromCrest * 95.0);
        float innerHalo = smoothstep(wavePos, wavePos * 0.25, r) * (1.0 - uProgress) * 0.36;
        float rays = (0.5 + 0.5 * sin(ang * 18.0 + uSeed)) * smoothstep(wavePos + 0.06, wavePos - 0.22, r) * 0.22;
        float fade = pow(1.0 - uProgress, 1.35);

        float intensity = (crest * 1.35 + innerHalo + rays * (1.0 - uProgress)) * fade;
        if (intensity <= 0.01) discard;

        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(crest * 0.65, 0.0, 1.0));
        gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 0.95));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;

    this.rings = [];
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0xffb040) },
          uProgress: { value: 0 },
          uSeed: { value: i * 1.73 },
        },
        vertexShader: shockVert,
        fragmentShader: shockFrag,
      });
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      this.rings.push({ active: false, mesh, mat, life: 0, maxLife: 0.4, maxScale: 3.2 });
    }
  }

  _initBurstSpheres() {
    // Volumetric Fresnel + animated noise-dissolve fireball/nova spheres
    const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
    const vert = /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `;
    const frag = /* glsl */ `
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;

      float hash3(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }

      void main() {
        float n = sin(vLocal.x * 5.0 + uTime * 7.0) * cos(vLocal.y * 5.0 - uTime * 5.0) * sin(vLocal.z * 5.0 + uTime * 6.0);
        float noiseVal = 0.5 + 0.5 * n;
        // Erode sphere cleanly into glowing fiery/icy wisps as uProgress -> 1
        float cutoff = uProgress * 1.15 - 0.15;
        if (noiseVal < cutoff) discard;

        float edge = smoothstep(cutoff, cutoff + 0.24, noiseVal);
        float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.2);
        float fade = pow(1.0 - uProgress, 1.15);

        vec3 hotCore = vec3(1.0, 0.96, 0.85);
        vec3 col = mix(hotCore, uColor, clamp(fresnel * 0.85 + uProgress * 0.55, 0.0, 1.0));
        col += hotCore * (1.0 - edge) * 0.9;
        float alpha = clamp((0.32 + fresnel * 0.72) * fade, 0.0, 0.92);
        gl_FragColor = vec4(col * 1.35, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;

    this.burstSpheres = [];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(0xff6b24) },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: vert,
        fragmentShader: frag,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.burstSpheres.push({ active: false, mesh, mat, life: 0, maxLife: 0.36, maxRadius: 2.4 });
    }
  }

  _initLightningRibbons() {
    // Thick camera-aligned plasma ribbon bolts for Chain Lightning (replaces 1px lines!)
    const segs = 10;
    const vertCount = (segs + 1) * 2;
    const indices = [];
    for (let s = 0; s < segs; s++) {
      const a = s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const boltVert = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const boltFrag = /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float distCenter = abs(vUv.y - 0.5) * 2.0; // 0 = center core, 1 = outer ribbon edge
        float core = exp(-distCenter * distCenter * 22.0);
        float halo = exp(-distCenter * distCenter * 3.8);
        float flicker = 0.8 + 0.2 * sin(vUv.x * 28.0 - uTime * 60.0);
        vec3 col = mix(uColor, vec3(1.0, 0.99, 1.0), clamp(core * 1.1, 0.0, 1.0));
        float alpha = clamp((core * 1.1 + halo * 0.65) * uAlpha * flicker, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.85, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;

    this.bolts = [];
    for (let i = 0; i < 18; i++) {
      const pos = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        uvs[s * 4] = u;
        uvs[s * 4 + 1] = 0;
        uvs[s * 4 + 2] = u;
        uvs[s * 4 + 3] = 1;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0x66efff) },
          uAlpha: { value: 1 },
          uTime: { value: 0 },
        },
        vertexShader: boltVert,
        fragmentShader: boltFrag,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      this.scene.add(mesh);
      this.bolts.push({ active: false, mesh, geo, mat, segs, life: 0, maxLife: 0.22 });
    }
  }

  _initSlashArcs() {
    // Sweeping crescent blade-wave shader for Knight Cat cleave
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    const vert = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const frag = /* glsl */ `
      uniform vec3 uColor;
      uniform float uProgress;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0 || r < 0.35) discard;

        // Forward crescent facing -Z (p.y < 0 in UV plane)
        float ang = atan(p.x, -p.y); // 0 directly forward
        float arcWidth = 1.18;
        if (abs(ang) > arcWidth) discard;

        float sweep = smoothstep(-arcWidth, arcWidth, ang);
        float tipTaper = cos((ang / arcWidth) * 1.5707);
        float bladePos = mix(0.55, 0.92, uProgress);
        float bladeThickness = 0.16 * tipTaper;
        float distBlade = abs(r - bladePos);
        float edge = exp(-(distBlade * distBlade) / max(0.002, bladeThickness * bladeThickness * 0.4));
        float trail = smoothstep(bladePos - 0.32, bladePos, r) * step(r, bladePos) * tipTaper * 0.45;
        float fade = pow(1.0 - uProgress, 1.25);

        float alpha = clamp((edge * 1.2 + trail) * fade * (0.65 + 0.35 * sweep), 0.0, 0.96);
        if (alpha <= 0.01) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), clamp(edge * 0.75, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.45, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;

    this.slashes = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0xffe07d) },
          uProgress: { value: 0 },
        },
        vertexShader: vert,
        fragmentShader: frag,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.slashes.push({ active: false, mesh, mat, life: 0, maxLife: 0.28, scale: 3.4 });
    }
  }

  _initDamagePopups() {
    this.popups = [];
    for (let i = 0; i < 36; i++) {
      const el = document.createElement('span');
      el.className = 'dmg-num';
      el.style.display = 'none';
      if (this.damageLayer) this.damageLayer.appendChild(el);
      this.popups.push({
        active: false,
        el,
        x: 0, y: 0, z: 0,
        life: 0, maxLife: 0.65,
      });
    }
    this._popupCursor = 0;
  }

  setQuality(q, pixelRatio = null) {
    this.quality = q;
    this.activeLimit = q === 'low' ? 110 : q === 'medium' ? 200 : this.maxParticles;
    this.burstScale = q === 'low' ? 0.42 : q === 'medium' ? 0.68 : 1.0;
    this.ringLimit = q === 'low' ? 10 : q === 'medium' ? 18 : 28;
    this.sphereLimit = q === 'low' ? 5 : q === 'medium' ? 10 : 14;
    if (pixelRatio && this.particlePoints?.material?.uniforms?.uPixelRatio) {
      this.particlePoints.material.uniforms.uPixelRatio.value = pixelRatio;
    }
  }

  burst(x, y, z, hexColor, count = 8, speed = 5.5, scale = 1.0, hdrGain = 1.35, gravity = 10) {
    this._color.setHex(hexColor).multiplyScalar(hdrGain);
    const n = Math.max(1, Math.min(Math.round(count * this.burstScale), 26));
    for (let i = 0; i < n; i++) {
      const p = this.particles[this._pCursor];
      this._pCursor = (this._pCursor + 1) % this.activeLimit;
      const a = Math.random() * Math.PI * 2;
      const elev = 0.2 + Math.random() * 0.85;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y;
      p.z = z + (Math.random() - 0.5) * 0.25;
      p.vx = Math.cos(a) * spd;
      p.vy = elev * spd;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.26 + Math.random() * 0.36;
      p.life = p.maxLife;
      p.scale = scale * (0.75 + Math.random() * 0.75);
      p.gravity = gravity;
      p.r = this._color.r;
      p.g = this._color.g;
      p.b = this._color.b;
    }
  }

  spawnRing(x, y, z, hexColor, maxRadius = 3.2, duration = 0.4, hdrGain = 1.35) {
    const lim = Math.min(this.ringLimit, this.rings.length);
    for (let i = 0; i < lim; i++) {
      const r = this.rings[i];
      if (!r.active) {
        r.active = true;
        r.life = duration;
        r.maxLife = duration;
        r.maxScale = maxRadius;
        r.mesh.position.set(x, Math.max(0.1, y), z);
        r.mesh.scale.setScalar(maxRadius);
        r.mat.uniforms.uColor.value.setHex(hexColor).multiplyScalar(hdrGain);
        r.mat.uniforms.uProgress.value = 0;
        r.mat.uniforms.uSeed.value = Math.random() * 20;
        r.mesh.visible = true;
        return;
      }
    }
  }

  spawnBurstSphere(x, y, z, hexColor, maxRadius = 2.6, duration = 0.38) {
    const lim = Math.min(this.sphereLimit, this.burstSpheres.length);
    for (let i = 0; i < lim; i++) {
      const s = this.burstSpheres[i];
      if (!s.active) {
        s.active = true;
        s.life = duration;
        s.maxLife = duration;
        s.maxRadius = maxRadius;
        s.mesh.position.set(x, y, z);
        s.mesh.scale.setScalar(0.35);
        s.mat.uniforms.uColor.value.setHex(hexColor);
        s.mat.uniforms.uProgress.value = 0;
        s.mesh.visible = true;
        return;
      }
    }
  }

  spawnSlashArc(x, y, z, yaw, hexColor = 0xffe07d, radius = 3.5, duration = 0.28) {
    for (let i = 0; i < this.slashes.length; i++) {
      const sl = this.slashes[i];
      if (!sl.active) {
        sl.active = true;
        sl.life = duration;
        sl.maxLife = duration;
        sl.scale = radius;
        sl.mesh.position.set(x, Math.max(0.22, y), z);
        sl.mesh.rotation.set(0, yaw, 0);
        sl.mesh.scale.setScalar(radius);
        sl.mat.uniforms.uColor.value.setHex(hexColor);
        sl.mat.uniforms.uProgress.value = 0;
        sl.mesh.visible = true;
        return;
      }
    }
  }

  spawnLightning(ax, ay, az, bx, by, bz, hexColor = 0x70ecff) {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) {
        b.active = true;
        b.life = 0.22;
        b.maxLife = 0.22;
        b.mat.uniforms.uColor.value.setHex(hexColor);
        b.mat.uniforms.uAlpha.value = 1;

        const arr = b.geo.attributes.position.array;
        const segs = b.segs;
        this._segDir.set(bx - ax, by - ay, bz - az).normalize();
        this.camera.getWorldDirection(this._camDir);
        this._side.crossVectors(this._segDir, this._camDir);
        if (this._side.lengthSq() < 0.001) this._side.set(1, 0, 0);
        else this._side.normalize();

        const halfWidth = 0.28;
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const jitter = s === 0 || s === segs ? 0 : 0.56;
          const px = ax + (bx - ax) * t + (Math.random() - 0.5) * jitter;
          const py = ay + (by - ay) * t + (Math.random() - 0.5) * jitter * 0.65 + Math.sin(t * Math.PI) * 0.42;
          const pz = az + (bz - az) * t + (Math.random() - 0.5) * jitter;
          const w = halfWidth * (0.55 + Math.sin(t * Math.PI) * 0.65);

          const vIdx = s * 6;
          arr[vIdx] = px - this._side.x * w;
          arr[vIdx + 1] = py - this._side.y * w;
          arr[vIdx + 2] = pz - this._side.z * w;
          arr[vIdx + 3] = px + this._side.x * w;
          arr[vIdx + 4] = py + this._side.y * w;
          arr[vIdx + 5] = pz + this._side.z * w;
        }
        b.geo.attributes.position.needsUpdate = true;
        b.mesh.visible = true;
        return;
      }
    }
  }

  spawnDamageNumber(x, y, z, text, kind = 'normal') {
    if (!this.damageLayer) return;
    // On low mobile tier, show only crit & gold numbers to eliminate DOM layout overhead
    if (this.quality === 'low' && kind !== 'crit' && kind !== 'gold') return;
    if (this.quality === 'medium' && kind === 'normal' && Math.random() < 0.45) return;
    const pop = this.popups[this._popupCursor];
    this._popupCursor = (this._popupCursor + 1) % this.popups.length;
    pop.active = true;
    pop.x = x + (Math.random() - 0.5) * 0.6;
    pop.y = y + 0.6;
    pop.z = z;
    pop.maxLife = kind === 'crit' ? 0.78 : 0.56;
    pop.life = pop.maxLife;
    pop.el.textContent = text;
    pop.el.className = `dmg-num dmg-${kind}`;
    pop.el.style.display = 'block';
  }

  update(dt) {
    this._elapsed += dt;

    // 1. Update luminous glow particles
    let activeCount = 0;
    for (let i = 0; i < this.activeLimit; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
      const frac = p.life / p.maxLife;
      const i3 = activeCount * 3;
      this._pPos[i3] = p.x;
      this._pPos[i3 + 1] = p.y;
      this._pPos[i3 + 2] = p.z;
      this._pCol[i3] = p.r;
      this._pCol[i3 + 1] = p.g;
      this._pCol[i3 + 2] = p.b;
      this._pSize[activeCount] = p.scale * (0.45 + frac * 0.85);
      this._pAlpha[activeCount] = Math.min(1, frac * 1.45);
      activeCount++;
    }
    this.particlePoints.geometry.setDrawRange(0, activeCount);
    if (activeCount > 0) {
      this.particlePoints.geometry.attributes.position.needsUpdate = true;
      this.particlePoints.geometry.attributes.aColor.needsUpdate = true;
      this.particlePoints.geometry.attributes.aSize.needsUpdate = true;
      this.particlePoints.geometry.attributes.aAlpha.needsUpdate = true;
    }

    // 2. Update turbulent GLSL shockwaves
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      r.mat.uniforms.uProgress.value = 1 - r.life / r.maxLife;
    }

    // 3. Update volumetric explosion / nova spheres
    for (let i = 0; i < this.burstSpheres.length; i++) {
      const s = this.burstSpheres[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.6);
      s.mesh.scale.setScalar(0.35 + eased * s.maxRadius);
      s.mat.uniforms.uProgress.value = prog;
      s.mat.uniforms.uTime.value = this._elapsed;
    }

    // 4. Update glowing plasma lightning ribbons
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.mat.uniforms.uAlpha.value = Math.pow(b.life / b.maxLife, 0.75);
      b.mat.uniforms.uTime.value = this._elapsed;
    }

    // 5. Update Knight crescent slash arcs
    for (let i = 0; i < this.slashes.length; i++) {
      const sl = this.slashes[i];
      if (!sl.active) continue;
      sl.life -= dt;
      if (sl.life <= 0) {
        sl.active = false;
        sl.mesh.visible = false;
        continue;
      }
      sl.mat.uniforms.uProgress.value = 1 - sl.life / sl.maxLife;
    }

    // 6. Update floating damage popups
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.life -= dt;
      if (pop.life <= 0) {
        pop.active = false;
        pop.el.style.display = 'none';
        continue;
      }
      pop.y += dt * 1.9;
      this._projVec.set(pop.x, pop.y, pop.z).project(this.camera);
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 2.2);
      pop.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      pop.el.style.opacity = alpha.toFixed(2);
    }
  }

  clear() {
    for (const p of this.particles) p.active = false;
    this.particlePoints.geometry.setDrawRange(0, 0);
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const s of this.burstSpheres) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const b of this.bolts) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const sl of this.slashes) {
      sl.active = false;
      sl.mesh.visible = false;
    }
    for (const pop of this.popups) {
      pop.active = false;
      pop.el.style.display = 'none';
    }
  }
}

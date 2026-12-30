import * as THREE from 'three';
import { TRAPS } from '../data/gameData.js';

// Free-placement battlefield traps with 3D ghost preview, validation, and combat triggers.

export class TrapSystem {
  constructor(scene, obstacles, vfx, audio) {
    this.scene = scene;
    this.obstacles = obstacles;
    this.vfx = vfx;
    this.audio = audio;

    this.placed = [];
    this.placingType = null;
    this.previewValid = false;
    this.previewPos = new THREE.Vector3();
    this._queryBuf = [];

    // Shared geometries/materials for traps
    this.matSteel = new THREE.MeshStandardMaterial({ color: 0xbac4d1, roughness: 0.32, metalness: 0.82 });
    this.matDark = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.72, metalness: 0.25 });
    this.matFireCore = new THREE.MeshStandardMaterial({
      color: 0xff702b,
      emissive: new THREE.Color(0xff4a12),
      emissiveIntensity: 1.75,
      roughness: 0.25,
    });
    this.matFrostRune = new THREE.MeshStandardMaterial({
      color: 0x62e8ff,
      emissive: new THREE.Color(0x28b8ff),
      emissiveIntensity: 1.55,
      roughness: 0.2,
      transparent: true,
      opacity: 0.85,
    });

    // Placement ghost preview ring
    this.ghostGroup = new THREE.Group();
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0x4be37d,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), this.ghostMat);
    this.ghostDisc.position.y = 0.08;
    this.ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.02, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    this.ghostRing.position.y = 0.09;
    this.ghostGroup.add(this.ghostDisc, this.ghostRing);
    this.ghostGroup.visible = false;
    scene.add(this.ghostGroup);
  }

  startPlacement(trapId) {
    const def = TRAPS[trapId];
    if (!def) return;
    this.placingType = trapId;
    this.ghostGroup.scale.setScalar(def.radius);
    this.ghostGroup.visible = true;
  }

  cancelPlacement() {
    this.placingType = null;
    this.ghostGroup.visible = false;
  }

  isValidSpot(x, z) {
    // Must stay inside playable open meadow north of moat and inside bounds
    if (x < -19 || x > 19 || z < -20 || z > 7.4) return false;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      const dx = x - o.x;
      const dz = z - o.z;
      if (dx * dx + dz * dz < (o.radius + 1.1) * (o.radius + 1.1)) return false;
    }
    for (let i = 0; i < this.placed.length; i++) {
      const p = this.placed[i];
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < 2.2 * 2.2) return false;
    }
    return true;
  }

  updatePreview(worldX, worldZ) {
    if (!this.placingType) return;
    this.previewPos.set(worldX, 0, worldZ);
    this.ghostGroup.position.set(worldX, 0, worldZ);
    this.previewValid = this.isValidSpot(worldX, worldZ);
    this.ghostMat.color.setHex(this.previewValid ? 0x4be37d : 0xff4d4d);
  }

  placeAt(x, z, trapId) {
    const def = TRAPS[trapId];
    if (!def || !this.isValidSpot(x, z)) return false;

    const group = new THREE.Group();
    group.position.set(x, 0.03, z);

    let animPart = null;
    if (trapId === 'spikes') {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.12, 8), this.matDark);
      group.add(plate);
      const spikes = new THREE.Group();
      const sGeo = new THREE.ConeGeometry(0.11, 0.56, 5);
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.65;
        const sp = new THREE.Mesh(sGeo, this.matSteel);
        sp.position.set(Math.cos(a) * r, 0.25, Math.sin(a) * r);
        spikes.add(sp);
      }
      group.add(spikes);
      animPart = spikes;
    } else if (trapId === 'fireMine') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.18, 12), this.matDark);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.matFireCore.clone());
      core.position.y = 0.34;
      group.add(ring, core);
      animPart = core;
    } else if (trapId === 'frostRune') {
      const sigil = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.55, 6).rotateX(-Math.PI / 2), this.matFrostRune.clone());
      sigil.position.y = 0.06;
      const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), this.matFrostRune.clone());
      center.position.y = 0.32;
      group.add(sigil, center);
      animPart = center;
    }

    this.scene.add(group);
    this.placed.push({
      id: trapId,
      def,
      x,
      z,
      group,
      animPart,
      cooldown: 0,
      animTimer: 0,
    });
    this.vfx.spawnRing(x, 0.12, z, def.color, def.radius, 0.32, 1.3);
    this.audio.play('upgrade');
    return true;
  }

  getTrapCost(trapId) {
    const def = TRAPS[trapId];
    if (!def) return 0;
    let count = 0;
    for (let i = 0; i < this.placed.length; i++) {
      if (this.placed[i].id === trapId) count++;
    }
    return Math.round(def.cost * Math.pow(def.costScale || 1.24, count));
  }

  update(dt, elapsed, spatialGrid, onDamageEnemy, damageMult = 1) {
    for (let i = 0; i < this.placed.length; i++) {
      const trap = this.placed[i];
      if (trap.cooldown > 0) trap.cooldown = Math.max(0, trap.cooldown - dt);
      if (trap.animTimer > 0) trap.animTimer = Math.max(0, trap.animTimer - dt);

      // Subtle idle animation
      if (trap.id === 'spikes' && trap.animPart) {
        trap.animPart.position.y = trap.animTimer > 0 ? 0.22 : -0.14;
      } else if (trap.id === 'fireMine' && trap.animPart) {
        trap.animPart.rotation.y = elapsed * 2.2;
        const ready = trap.cooldown <= 0;
        trap.animPart.scale.setScalar(ready ? 1 + Math.sin(elapsed * 5) * 0.12 : 0.45);
      } else if (trap.id === 'frostRune' && trap.animPart) {
        trap.animPart.rotation.y = -elapsed * 1.8;
        trap.animPart.position.y = 0.32 + Math.sin(elapsed * 3) * 0.08;
      }

      if (trap.cooldown > 0) continue;

      spatialGrid.queryRadius(trap.x, trap.z, trap.def.radius, this._queryBuf);
      // Traps affect ground enemies only (flying bats soar over them!)
      let triggered = false;
      for (let j = 0; j < this._queryBuf.length; j++) {
        const e = this._queryBuf[j];
        if (e.flying) continue;
        if (!triggered) {
          triggered = true;
          trap.cooldown = trap.def.cooldown;
          trap.animTimer = 0.32;
        }
        const trapDmg = Math.round(trap.def.damage * damageMult);
        if (trap.id === 'spikes') {
          onDamageEnemy(e, trapDmg, { source: 'trap', color: 0xe6edf5 });
        } else if (trap.id === 'fireMine') {
          onDamageEnemy(e, trapDmg, { source: 'trap', isFire: true, isExplosive: true, color: 0xff6b2b });
        } else if (trap.id === 'frostRune') {
          onDamageEnemy(e, trapDmg, { source: 'trap', isIce: true, slowFactor: 0.52, color: 0x62e8ff });
        }
      }

      if (triggered) {
        if (trap.id === 'fireMine') {
          this.vfx.spawnRing(trap.x, 0.14, trap.z, 0xff6229, trap.def.radius * 1.25, 0.4, 1.8);
          this.vfx.burst(trap.x, 0.5, trap.z, 0xff7b33, 18, 8.2, 1.25, 1.7);
          this.audio.playAt('explosion', trap.x, 0.5, trap.z);
        } else if (trap.id === 'frostRune') {
          this.vfx.spawnRing(trap.x, 0.12, trap.z, 0x52dcff, trap.def.radius, 0.38, 1.5);
          this.vfx.burst(trap.x, 0.35, trap.z, 0x7ef2ff, 10, 4.5, 0.9, 1.4, 4);
          this.audio.playAt('frost_nova', trap.x, 0.4, trap.z);
        } else {
          this.vfx.burst(trap.x, 0.3, trap.z, 0xd8e2ec, 8, 5.0, 0.8, 1.2);
          this.audio.playAt('trap_trigger', trap.x, 0.3, trap.z);
        }
      }
    }
  }

  removeTrap(trap) {
    const idx = this.placed.indexOf(trap);
    if (idx < 0) return false;
    this.placed.splice(idx, 1);
    if (trap.group) this.scene.remove(trap.group);
    return true;
  }

  clear() {
    this.cancelPlacement();
    for (const t of this.placed) {
      this.scene.remove(t.group);
    }
    this.placed.length = 0;
  }
}

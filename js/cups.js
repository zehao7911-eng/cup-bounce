import * as THREE from '../vendor/three.module.min.js';
import { TABLE_Y } from './rooftop.js?v=2';

export const CUP_R_TOP = 0.37;
export const CUP_R_BOT = 0.25;
export const CUP_H = 0.72;
const v2 = (x, y) => new THREE.Vector2(x, y);

// Authentic Ribbed Solo Party Cup Profile (LatheGeometry!)
function createCupOuterGeo() {
  const pts = [
    v2(0.01, 0.0), v2(CUP_R_BOT, 0.0),
    v2(0.275, 0.18), v2(0.295, 0.24),
    v2(0.305, 0.34), v2(0.328, 0.44),
    v2(0.342, 0.56), v2(CUP_R_TOP, CUP_H),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

// 6-Cup Triangle Rack Layout (classic 3-2-1 party pong pyramid!)
function rackCoords(zSign) {
  const rowGap = 0.76;
  const colGap = 0.84;
  const baseZ = zSign * 2.15;
  return [
    // Front tip (1 cup)
    { x: 0.0,      z: baseZ,                  gold: false },
    // Middle row (2 cups)
    { x: -colGap * 0.5, z: baseZ + zSign * rowGap, gold: false },
    { x:  colGap * 0.5, z: baseZ + zSign * rowGap, gold: false },
    // Back row (3 cups — center back is the gleaming GOLDEN STAR CUP!)
    { x: -colGap,  z: baseZ + zSign * rowGap * 2, gold: false },
    { x:  0.0,     z: baseZ + zSign * rowGap * 2, gold: true },
    { x:  colGap,  z: baseZ + zSign * rowGap * 2, gold: false },
  ];
}

export class CupRackManager {
  constructor(parent, tex) {
    this.parent = parent;
    this.t = tex;
    this.outerGeo = createCupOuterGeo();
    this.innerGeo = new THREE.CylinderGeometry(CUP_R_TOP - 0.012, CUP_R_BOT - 0.012, CUP_H - 0.02, 24, 1, true);
    this.rimGeo = new THREE.TorusGeometry(CUP_R_TOP, 0.028, 10, 28);
    this.liqGeo = new THREE.CircleGeometry(CUP_R_TOP - 0.04, 24);
    this.iceGeo = new THREE.BoxGeometry(0.11, 0.08, 0.11);

    this.m = {
      red: new THREE.MeshPhysicalMaterial({ map: tex.cupRed, roughness: 0.20, clearcoat: 0.92, clearcoatRoughness: 0.12, envMapIntensity: 0.85 }),
      blue: new THREE.MeshPhysicalMaterial({ map: tex.cupBlue, roughness: 0.20, clearcoat: 0.92, clearcoatRoughness: 0.12, envMapIntensity: 0.85 }),
      gold: new THREE.MeshPhysicalMaterial({ map: tex.cupGold, emissive: '#784a08', emissiveIntensity: 0.28, metalness: 0.45, roughness: 0.18, clearcoat: 1.0, envMapIntensity: 1.25 }),
      whiteIn: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, side: THREE.BackSide }),
      rimWhite: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 0.85 }),
      lemonade: new THREE.MeshPhysicalMaterial({ color: '#ffd94a', roughness: 0.08, transparent: true, opacity: 0.86, clearcoat: 1.0 }),
      berrySoda: new THREE.MeshPhysicalMaterial({ color: '#ff6e96', roughness: 0.08, transparent: true, opacity: 0.86, clearcoat: 1.0 }),
      ice: new THREE.MeshPhysicalMaterial({ color: '#e6fcff', roughness: 0.08, transparent: true, opacity: 0.72, clearcoat: 1.0 }),
      shadow: new THREE.MeshBasicMaterial({ map: tex.glow, color: '#0c3b46', transparent: true, opacity: 0.34, depthWrite: false }),
    };

    this.cups = [];
    this.time = 0;
  }

  reset() {
    for (const c of this.cups) {
      if (c.group.parent) c.group.parent.remove(c.group);
    }
    this.cups = [];
    this._spawnSide('enemy', -1); // Far Red Pyramid (Target for Player 1!)
    this._spawnSide('player', 1); // Near Blue Pyramid (Target for Rival AI / Player 2!)
  }

  _spawnSide(side, zSign) {
    const coords = rackCoords(zSign);
    coords.forEach((pt, idx) => {
      const g = new THREE.Group();
      g.position.set(pt.x, TABLE_Y, pt.z);

      // Soft contact shadow directly under cup base
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), this.m.shadow);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.008;
      g.add(sh);

      const bodyGroup = new THREE.Group();
      g.add(bodyGroup);

      const mat = pt.gold ? this.m.gold : (side === 'enemy' ? this.m.red : this.m.blue);
      const outer = new THREE.Mesh(this.outerGeo, mat);
      outer.castShadow = true;
      outer.receiveShadow = true;
      bodyGroup.add(outer);

      const inner = new THREE.Mesh(this.innerGeo, this.m.whiteIn);
      inner.position.y = CUP_H * 0.5;
      bodyGroup.add(inner);

      const rim = new THREE.Mesh(this.rimGeo, this.m.rimWhite);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = CUP_H;
      bodyGroup.add(rim);

      // Shimmering fizzy soda liquid inside cup + 2 bobbing ice cubes!
      const liq = new THREE.Mesh(this.liqGeo, pt.gold ? this.m.lemonade : (side === 'enemy' ? this.m.lemonade : this.m.berrySoda));
      liq.rotation.x = -Math.PI / 2;
      liq.position.y = CUP_H - 0.16;
      bodyGroup.add(liq);

      const ices = [];
      [[-0.08, -0.05], [0.09, 0.06]].forEach(([ix, iz], k) => {
        const ice = new THREE.Mesh(this.iceGeo, this.m.ice);
        ice.position.set(ix, CUP_H - 0.14, iz);
        ice.rotation.set(0.25, k * 1.1, 0.2);
        bodyGroup.add(ice);
        ices.push(ice);
      });

      this.parent.add(g);
      this.cups.push({
        id: `${side}_${idx}`,
        side,
        x: pt.x,
        z: pt.z,
        isGold: pt.gold,
        alive: true,
        popping: false,
        popT: 0,
        wobble: 0,
        group: g,
        body: bodyGroup,
        ices,
      });
    });
  }

  getAliveCups(side) {
    return this.cups.filter((c) => c.side === side && c.alive && !c.popping);
  }

  popCup(cup) {
    if (!cup || cup.popping || !cup.alive) return;
    cup.popping = true;
    cup.popT = 0;
  }

  // Find nearest surviving neighbor cup on the same side (for BOUNCE ×2 or ON FIRE cluster splash!)
  getNearestAlive(side, x, z, excludeCup = null) {
    let best = null;
    let bestD = 99;
    for (const c of this.getAliveCups(side)) {
      if (c === excludeCup) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // Test 3D ball collision against all alive cups (returns { type: 'sink'|'rim'|'wall', cup } or null)
  testBallCollision(ballPos, ballVel, ballR, targetSide) {
    for (const c of this.cups) {
      if (!c.alive || c.popping) continue;
      const dx = ballPos.x - c.x;
      const dz = ballPos.z - c.z;
      const dist = Math.hypot(dx, dz);

      // 1. Clean Mouth Sink Check (only scores on targetSide cups, or realistic sink on any descending entry!)
      if (c.side === targetSide && dist < CUP_R_TOP - 0.045 && ballPos.y >= CUP_H - 0.22 && ballPos.y <= CUP_H + ballR * 0.85 && ballVel.y < 0.8) {
        return { type: 'sink', cup: c };
      }

      // 2. Cup Rim Ring Collision (exciting rim rattle!)
      if (Math.abs(ballPos.y - CUP_H) < ballR + 0.045 && dist >= CUP_R_TOP - 0.05 && dist <= CUP_R_TOP + ballR + 0.03) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        // Slight lip bounce upward + rattle!
        ballVel.y = Math.abs(ballVel.y) * 0.52 + 1.8;
        ballVel.x = ballVel.x * 0.45 + nx * 1.9;
        ballVel.z = ballVel.z * 0.45 + nz * 1.9;
        ballPos.y = CUP_H + ballR + 0.04;
        c.wobble = 1.0;
        return { type: 'rim', cup: c };
      }

      // 3. Outer Cup Wall Deflection
      if (ballPos.y > 0.05 && ballPos.y < CUP_H - 0.04) {
        const frac = ballPos.y / CUP_H;
        const wallR = CUP_R_BOT + (CUP_R_TOP - CUP_R_BOT) * frac + ballR;
        if (dist < wallR && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          ballPos.x = c.x + nx * wallR;
          ballPos.z = c.z + nz * wallR;
          const dot = ballVel.x * nx + ballVel.z * nz;
          if (dot < 0) {
            ballVel.x -= 1.65 * dot * nx;
            ballVel.z -= 1.65 * dot * nz;
          }
          c.wobble = 1.0;
          return { type: 'wall', cup: c };
        }
      }
    }
    return null;
  }

  update(dt) {
    this.time += dt;
    const t = this.time;

    for (const c of this.cups) {
      if (!c.alive) continue;

      if (c.popping) {
        c.popT += dt * 2.4;
        const k = Math.min(1, c.popT);
        // Joyful celebratory pop-up & spin vanish!
        c.body.position.y = Math.sin(k * Math.PI) * 0.95;
        c.body.rotation.y += dt * 11;
        const sc = k < 0.25 ? 1 + k * 0.6 : Math.max(0, 1.15 * (1 - (k - 0.25) / 0.75));
        c.body.scale.setScalar(sc);
        if (k >= 1) {
          c.alive = false;
          c.group.visible = false;
        }
        continue;
      }

      if (c.wobble > 0) {
        c.wobble = Math.max(0, c.wobble - dt * 3.8);
        c.body.rotation.z = Math.sin(t * 36) * c.wobble * 0.14;
        c.body.rotation.x = Math.cos(t * 30) * c.wobble * 0.10;
      } else {
        c.body.rotation.set(0, 0, 0);
      }

      // Gentle bobbing ice cubes + subtle shimmer on Golden Cup
      c.ices.forEach((ice, idx) => {
        ice.position.y = CUP_H - 0.14 + Math.sin(t * 3.2 + idx * 2 + c.x) * 0.015;
        ice.rotation.y += dt * 0.45;
      });
    }
  }
}

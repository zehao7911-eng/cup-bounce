import * as THREE from '../vendor/three.module.min.js';
import { TABLE_Y } from './rooftop.js?v=3';

export const CUP_R_TOP = 0.37;
export const CUP_R_BOT = 0.25;
export const CUP_H = 0.72;
const v2 = (x, y) => new THREE.Vector2(x, y);

function createCupOuterGeo() {
  const pts = [
    v2(0.01, 0.0), v2(CUP_R_BOT, 0.0),
    v2(0.275, 0.18), v2(0.295, 0.24),
    v2(0.305, 0.34), v2(0.328, 0.44),
    v2(0.342, 0.56), v2(CUP_R_TOP, CUP_H),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function rackCoords(zSign) {
  const rowGap = 0.76;
  const colGap = 0.84;
  const baseZ = zSign * 2.15;
  return [
    { x: 0.0,           z: baseZ,                  gold: false },
    { x: -colGap * 0.5, z: baseZ + zSign * rowGap, gold: false },
    { x:  colGap * 0.5, z: baseZ + zSign * rowGap, gold: false },
    { x: -colGap,       z: baseZ + zSign * rowGap * 2, gold: false },
    { x:  0.0,          z: baseZ + zSign * rowGap * 2, gold: true },
    { x:  colGap,       z: baseZ + zSign * rowGap * 2, gold: false },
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
    this.bubbleGeo = new THREE.SphereGeometry(0.024, 8, 6);

    this.m = {
      red: new THREE.MeshPhysicalMaterial({ map: tex.cupRed, roughness: 0.18, clearcoat: 0.94, clearcoatRoughness: 0.10, envMapIntensity: 0.90 }),
      blue: new THREE.MeshPhysicalMaterial({ map: tex.cupBlue, roughness: 0.18, clearcoat: 0.94, clearcoatRoughness: 0.10, envMapIntensity: 0.90 }),
      gold: new THREE.MeshPhysicalMaterial({ map: tex.cupGold, emissive: '#884e06', emissiveIntensity: 0.34, metalness: 0.52, roughness: 0.16, clearcoat: 1.0, envMapIntensity: 1.35 }),
      whiteIn: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, side: THREE.BackSide }),
      rimWhite: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.16, clearcoat: 0.88 }),
      lemonade: new THREE.MeshPhysicalMaterial({ color: '#ffd942', roughness: 0.08, transparent: true, opacity: 0.88, clearcoat: 1.0 }),
      berrySoda: new THREE.MeshPhysicalMaterial({ color: '#ff5c8a', roughness: 0.08, transparent: true, opacity: 0.88, clearcoat: 1.0 }),
      ice: new THREE.MeshPhysicalMaterial({ color: '#e6fcff', roughness: 0.06, transparent: true, opacity: 0.78, clearcoat: 1.0 }),
      lemonRind: new THREE.MeshStandardMaterial({ color: '#ffcf24', roughness: 0.42 }),
      lemonPulp: new THREE.MeshStandardMaterial({ color: '#fff3a4', roughness: 0.35 }),
      bubble: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 }),
      goldAura: new THREE.MeshBasicMaterial({ color: '#ffe04d', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
      shadow: new THREE.MeshBasicMaterial({ map: tex.glow, color: '#08323e', transparent: true, opacity: 0.40, depthWrite: false }),
    };

    this.cups = [];
    this.time = 0;
  }

  reset() {
    for (const c of this.cups) {
      if (c.group.parent) c.group.parent.remove(c.group);
    }
    this.cups = [];
    this._spawnSide('enemy', -1);
    this._spawnSide('player', 1);
  }

  _spawnSide(side, zSign) {
    const coords = rackCoords(zSign);
    coords.forEach((pt, idx) => {
      const g = new THREE.Group();
      g.position.set(pt.x, TABLE_Y, pt.z);

      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.38, 20), this.m.shadow);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.008;
      g.add(sh);

      // Rotating Golden Jackpot Floor Halo beneath Golden Star Cups!
      let aura = null;
      if (pt.gold) {
        aura = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.43, 28), this.m.goldAura);
        aura.rotation.x = -Math.PI / 2;
        aura.position.y = 0.015;
        g.add(aura);
      }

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

      const liq = new THREE.Mesh(this.liqGeo, pt.gold ? this.m.lemonade : (side === 'enemy' ? this.m.lemonade : this.m.berrySoda));
      liq.rotation.x = -Math.PI / 2;
      liq.position.y = CUP_H - 0.16;
      bodyGroup.add(liq);

      // Adorable 3D Sliced Lemon Wedge perched on the rim of Golden Star Cups!
      if (pt.gold) {
        const wedge = new THREE.Group();
        const rind = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16, 1, false, 0, Math.PI), this.m.lemonRind);
        const pulp = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.056, 16, 1, false, 0, Math.PI), this.m.lemonPulp);
        wedge.add(rind, pulp);
        wedge.rotation.set(0.35, 0.4, Math.PI * 0.5);
        wedge.position.set(CUP_R_TOP - 0.02, CUP_H + 0.03, 0);
        bodyGroup.add(wedge);
      }

      // Bobbing translucent 3D Ice Cubes
      const ices = [];
      [[-0.08, -0.05], [0.09, 0.06]].forEach(([ix, iz], k) => {
        const ice = new THREE.Mesh(this.iceGeo, this.m.ice);
        ice.position.set(ix, CUP_H - 0.14, iz);
        ice.rotation.set(0.25, k * 1.1, 0.2);
        bodyGroup.add(ice);
        ices.push(ice);
      });

      // Tiny Fizzy Soda Carbonation Bubbles rising softly from the liquid!
      const bubbles = [];
      for (let b = 0; b < 3; b++) {
        const bm = new THREE.Mesh(this.bubbleGeo, this.m.bubble);
        bodyGroup.add(bm);
        bubbles.push({ mesh: bm, ph: b * 2.1 + idx, r: 0.06 + b * 0.06, ang: b * 2.2 });
      }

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
        aura,
        ices,
        bubbles,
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

  testBallCollision(ballPos, ballVel, ballR, targetSide) {
    for (const c of this.cups) {
      if (!c.alive || c.popping) continue;
      const dx = ballPos.x - c.x;
      const dz = ballPos.z - c.z;
      const dist = Math.hypot(dx, dz);

      if (c.side === targetSide && dist < CUP_R_TOP - 0.04 && ballPos.y >= CUP_H - 0.22 && ballPos.y <= CUP_H + ballR * 0.88 && ballVel.y < 0.85) {
        return { type: 'sink', cup: c };
      }

      if (Math.abs(ballPos.y - CUP_H) < ballR + 0.045 && dist >= CUP_R_TOP - 0.05 && dist <= CUP_R_TOP + ballR + 0.03) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        ballVel.y = Math.abs(ballVel.y) * 0.52 + 1.85;
        ballVel.x = ballVel.x * 0.45 + nx * 1.9;
        ballVel.z = ballVel.z * 0.45 + nz * 1.9;
        ballPos.y = CUP_H + ballR + 0.04;
        c.wobble = 1.0;
        return { type: 'rim', cup: c };
      }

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
        c.popT += dt * 2.5;
        const k = Math.min(1, c.popT);
        c.body.position.y = Math.sin(k * Math.PI) * 1.05;
        c.body.rotation.y += dt * 13;
        const sc = k < 0.25 ? 1 + k * 0.72 : Math.max(0, 1.18 * (1 - (k - 0.25) / 0.75));
        c.body.scale.setScalar(sc);
        if (c.aura) c.aura.visible = false;
        if (k >= 1) {
          c.alive = false;
          c.group.visible = false;
        }
        continue;
      }

      if (c.wobble > 0) {
        c.wobble = Math.max(0, c.wobble - dt * 3.8);
        c.body.rotation.z = Math.sin(t * 38) * c.wobble * 0.16;
        c.body.rotation.x = Math.cos(t * 32) * c.wobble * 0.12;
      } else {
        c.body.rotation.set(0, 0, 0);
      }

      if (c.aura) {
        c.aura.scale.setScalar(0.95 + Math.sin(t * 5.2) * 0.10);
        c.aura.material.opacity = 0.55 + Math.sin(t * 5.2) * 0.28;
      }

      c.ices.forEach((ice, idx) => {
        ice.position.y = CUP_H - 0.14 + Math.sin(t * 3.2 + idx * 2 + c.x) * 0.015;
        ice.rotation.y += dt * 0.5;
      });

      for (const b of c.bubbles) {
        const prog = (t * 0.85 + b.ph) % 1;
        b.mesh.position.set(
          Math.cos(b.ang + t) * b.r,
          CUP_H - 0.14 + prog * 0.26,
          Math.sin(b.ang + t) * b.r
        );
        b.mesh.scale.setScalar(0.5 + Math.sin(prog * Math.PI) * 0.7);
      }
    }
  }
}

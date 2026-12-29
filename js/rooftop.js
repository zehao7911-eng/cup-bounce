import * as THREE from '../vendor/three.module.min.js';

export const TABLE_Y = 0.0;
export const TABLE_W = 4.4;
export const TABLE_L = 8.8;
export const GRAVITY = -18.5;

class SpritePool {
  constructor(parent, count, texture, additive = false) {
    this.items = [];
    this.cursor = 0;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const s = new THREE.Sprite(mat);
      s.visible = false;
      parent.add(s);
      this.items.push({ s, vel: new THREE.Vector3(), life: 0, ttl: 1, grav: -10, size0: 0.16, size1: 0.02, alpha: 1, active: false });
    }
  }

  spawn(pos, vel, { ttl = 0.65, grav = -10, size0 = 0.18, size1 = 0.03, color = '#ffffff', alpha = 1 } = {}) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.active = true;
    it.s.visible = true;
    it.s.position.copy(pos);
    it.vel.copy(vel);
    it.life = 0;
    it.ttl = ttl;
    it.grav = grav;
    it.size0 = size0;
    it.size1 = size1;
    it.alpha = alpha;
    it.s.material.color.set(color);
    it.s.material.opacity = alpha;
    it.s.scale.setScalar(size0);
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.active) continue;
      it.life += dt;
      if (it.life >= it.ttl) { it.active = false; it.s.visible = false; continue; }
      const k = it.life / it.ttl;
      it.vel.y += it.grav * dt;
      it.s.position.addScaledVector(it.vel, dt);
      it.s.scale.setScalar(it.size0 + (it.size1 - it.size0) * k);
      it.s.material.opacity = it.alpha * (1 - k * k);
    }
  }
}

class ConfettiPool {
  constructor(parent, count = 180) {
    const geo = new THREE.BoxGeometry(0.11, 0.015, 0.07);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.data = [];
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    const palette = ['#ff4d6a', '#ffd447', '#35d4c8', '#4fa8ff', '#ff8c42', '#ffffff'];
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      col.set(palette[i % palette.length]);
      this.mesh.setColorAt(i, col);
      this.data.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), life: 0, active: false });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceColor.needsUpdate = true;
    parent.add(this.mesh);
  }

  burst(origin, count = 44, power = 4.6) {
    for (let i = 0; i < count; i++) {
      const d = this.data[this.cursor];
      this.cursor = (this.cursor + 1) % this.data.length;
      d.active = true;
      d.life = 0;
      d.p.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.75) * power;
      d.v.set(Math.cos(a) * sp, 2.2 + Math.random() * power * 1.1, Math.sin(a) * sp);
      d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.rv.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    }
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i];
      if (!d.active) continue;
      any = true;
      d.life += dt;
      d.v.y -= 7.5 * dt;
      d.v.x *= Math.exp(-0.9 * dt);
      d.v.z *= Math.exp(-0.9 * dt);
      d.p.addScaledVector(d.v, dt);
      d.r.x += d.rv.x * dt;
      d.r.y += d.rv.y * dt;
      const s = d.life > 1.7 ? Math.max(0, 1 - (d.life - 1.7) / 0.45) : 1;
      if (s <= 0.01 || d.p.y < -2.2) {
        d.active = false;
        this.dummy.scale.setScalar(0);
      } else {
        this.dummy.position.copy(d.p);
        this.dummy.rotation.copy(d.r);
        this.dummy.scale.setScalar(s);
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any || this._wasAny) this.mesh.instanceMatrix.needsUpdate = true;
    this._wasAny = any;
  }
}

export class RooftopScene {
  constructor(scene, tex) {
    this.scene = scene;
    this.t = tex;
    this.time = 0;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.ripples = [];
    this.clouds = [];
    this.bulbs = [];

    this._initMaterials();
    this._buildSkyAndLighting();
    this._buildTerraceAndTable();
    this._buildPreviewArc();

    this.dropPool = new SpritePool(this.root, 140, tex.drop, false);
    this.sparkPool = new SpritePool(this.root, 140, tex.spark, true);
    this.confetti = new ConfettiPool(this.root, 200);
  }

  _initMaterials() {
    const t = this.t;
    this.m = {
      tableTop: new THREE.MeshPhysicalMaterial({ map: t.table.map, roughness: 0.34, metalness: 0.02, clearcoat: 0.42, clearcoatRoughness: 0.28, envMapIntensity: 0.62 }),
      birch: new THREE.MeshStandardMaterial({ color: '#e8c494', roughness: 0.56, envMapIntensity: 0.35 }),
      deck: new THREE.MeshStandardMaterial({ map: t.deck, roughness: 0.72, envMapIntensity: 0.25 }),
      whiteMatte: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.48, envMapIntensity: 0.35 }),
      terracotta: new THREE.MeshStandardMaterial({ color: '#df7852', roughness: 0.68, envMapIntensity: 0.25 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#42a874', roughness: 0.58, envMapIntensity: 0.35 }),
      foliageLight: new THREE.MeshStandardMaterial({ color: '#68cc8e', roughness: 0.55, envMapIntensity: 0.35 }),
      coralHill: new THREE.MeshStandardMaterial({ color: '#8ac2dc', roughness: 0.92 }),
      bulbGlow: new THREE.MeshBasicMaterial({ color: '#fff2be' }),
      wire: new THREE.MeshBasicMaterial({ color: '#3b4a58' }),
    };
  }

  _buildSkyAndLighting() {
    this.scene.environment = this.t.env;

    // Vibrant California Coastal Blue Sky Dome (calibrated in linear RGB, fog: false -> zero pale grey washout!)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vP;
        void main() {
          float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 sea = vec3(0.06, 0.36, 0.58);
          vec3 warmHor = vec3(0.84, 0.72, 0.58);
          vec3 skyLow = vec3(0.26, 0.62, 0.94);
          vec3 skyMid = vec3(0.08, 0.38, 0.84);
          vec3 skyTop = vec3(0.03, 0.18, 0.62);
          vec3 col = mix(sea, warmHor, smoothstep(0.45, 0.505, h));
          col = mix(col, skyLow, smoothstep(0.505, 0.56, h));
          col = mix(col, skyMid, smoothstep(0.56, 0.72, h));
          col = mix(col, skyTop, smoothstep(0.72, 0.94, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(62, 32, 20), skyMat));

    // Sparkling Distant Coastal Sea Strip & Sunlit Pastel Hills visible right through the glass patio railing!
    const seaStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 26),
      new THREE.MeshBasicMaterial({ color: '#1a98c8', fog: false })
    );
    seaStrip.rotation.x = -Math.PI / 2;
    seaStrip.position.set(0, -2.6, -24);
    this.root.add(seaStrip);

    // Distant sunlit Mediterranean coastal hills framing the ocean horizon!
    [[-10.5, -2.5, -28, 12, 3.6, '#48a4a6'], [11.0, -2.5, -30, 13, 4.2, '#3d929e'], [0.5, -2.6, -34, 15, 3.0, '#62b2b8']].forEach(([hx, hy, hz, hw, hh, col]) => {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: col, fog: false }));
      hill.position.set(hx, hy, hz);
      hill.scale.set(hw, hh, 4.5);
      this.root.add(hill);
    });

    // Crisp Fluffy White Cumulus Clouds framed cleanly INSIDE the upper 9:16 portrait sky!
    [[-4.2, 4.2, -20, 1.05], [4.5, 4.8, -22, 1.15], [0.2, 5.8, -24, 1.10], [-7.5, 2.8, -22, 0.92], [7.8, 3.0, -23, 0.96]].forEach(([x, y, z, s], idx) => {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(s);
      const cMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, envMapIntensity: 0.2, fog: false });
      [[0, 0, 0, 1.25], [-1.05, -0.22, 0.1, 0.88], [1.1, -0.18, 0.05, 0.96], [0.35, 0.40, -0.1, 0.82]].forEach(([px, py, pz, pr]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 16, 12), cMat);
        puff.position.set(px, py, pz);
        puff.scale.set(1.25, 0.72, 0.85);
        cg.add(puff);
      });
      this.root.add(cg);
      this.clouds.push({ g: cg, x0: x, ph: idx * 1.4 });
    });

    // Clean Coastal Daylight 3-Point Lighting (crisp contrast, zero blown-out white!)
    this.hemi = new THREE.HemisphereLight('#a8dcff', '#c99b6d', 0.72);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff2d6', 1.65);
    this.sun.position.set(6.5, 12.5, 5.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -6.5;
    this.sun.shadow.camera.right = 6.5;
    this.sun.shadow.camera.top = 7.5;
    this.sun.shadow.camera.bottom = -6.5;
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 28;
    this.sun.shadow.bias = -0.00045;
    this.scene.add(this.sun);

    // Crisp cool sky bounce fill from left
    this.fill = new THREE.DirectionalLight('#b2e4ff', 0.62);
    this.fill.position.set(-7.5, 5.5, -2.5);
    this.scene.add(this.fill);
  }

  _buildTerraceAndTable() {
    const m = this.m;

    // Warm Pale-Birch Rooftop Terrace Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 18), m.deck);
    floor.position.set(0, -1.95, 0);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Clean Modern White Architectural Patio Railing behind the table
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 0.18), m.whiteMatte);
    railTop.position.set(0, 0.35, -7.8);
    this.root.add(railTop);
    const railGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 2.0),
      new THREE.MeshPhysicalMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.24, roughness: 0.1, clearcoat: 1.0 })
    );
    railGlass.position.set(0, -0.72, -7.8);
    this.root.add(railGlass);
    [-6.5, -3.25, 0, 3.25, 6.5].forEach((rx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), m.whiteMatte);
      post.position.set(rx, -0.72, -7.8);
      this.root.add(post);
    });

    // Twin Terracotta Patio Planters with Lush Tropical Leaves cleanly framed inside 390x844!
    [[-3.05, -6.4], [3.05, -6.4]].forEach(([px, pz], idx) => {
      const pg = new THREE.Group();
      pg.position.set(px, -1.75, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.48, 0.98, 20), m.terracotta);
      pot.position.y = 0.49;
      pg.add(pot);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.065, 10, 20), m.terracotta);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.96;
      pg.add(rim);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + idx;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 10), k % 2 ? m.foliage : m.foliageLight);
        leaf.scale.set(0.55, 1.45, 0.28);
        leaf.position.set(Math.cos(a) * 0.45, 1.45 + (k % 3) * 0.18, Math.sin(a) * 0.45);
        leaf.rotation.set(Math.sin(a) * 0.55, a, -Math.cos(a) * 0.55);
        pg.add(leaf);
      }
      this.root.add(pg);
    });

    // Festive Overhead Café String Lights swooping cleanly BELOW the top HUD pills across the blue sky!
    const stringCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.6, 3.65, -7.2),
      new THREE.Vector3(-2.1, 2.75, -7.2),
      new THREE.Vector3(0.0, 2.48, -7.2),
      new THREE.Vector3(2.1, 2.75, -7.2),
      new THREE.Vector3(4.6, 3.65, -7.2),
    ]);
    this.root.add(new THREE.Mesh(new THREE.TubeGeometry(stringCurve, 28, 0.025, 6, false), m.wire));
    for (let i = 1; i <= 9; i++) {
      const pt = stringCurve.getPoint(i / 10);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), m.bulbGlow);
      bulb.position.copy(pt).add(new THREE.Vector3(0, -0.14, 0));
      this.root.add(bulb);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.t.glow,
        color: '#ffe078',
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.position.copy(bulb.position);
      halo.scale.setScalar(0.56);
      this.root.add(halo);
      this.bulbs.push({ halo, ph: i * 0.9 });
    }

    // HERO MODERN DESIGNER PARTY PONG TABLE (`TABLE_Y = 0`!)
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.24, TABLE_L),
      [m.birch, m.birch, m.tableTop, m.birch, m.birch, m.birch]
    );
    top.position.y = -0.12;
    top.receiveShadow = true;
    top.castShadow = true;
    this.root.add(top);

    // Sleek White Tapered Scandinavian Table Legs & Apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W - 0.4, 0.22, TABLE_L - 0.5), m.whiteMatte);
    apron.position.y = -0.32;
    this.root.add(apron);
    [[-1.85, -3.9], [1.85, -3.9], [-1.85, 3.9], [1.85, 3.9]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 1.65, 14), m.whiteMatte);
      leg.position.set(lx, -1.02, lz);
      leg.castShadow = true;
      this.root.add(leg);
    });
  }

  _buildPreviewArc() {
    this.arcGroup = new THREE.Group();
    this.arcDots = [];
    const dotGeo = new THREE.SphereGeometry(0.075, 12, 10);
    for (let i = 0; i < 26; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false });
      const m = new THREE.Mesh(dotGeo, mat);
      this.arcGroup.add(m);
      this.arcDots.push(m);
    }
    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.28, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe45c', side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
    );
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.visible = false;
    this.arcGroup.add(this.bounceRing);

    this.arcGroup.visible = false;
    this.root.add(this.arcGroup);
  }

  updatePreview(visible, points = [], bouncePt = null, isFire = false) {
    this.arcGroup.visible = visible && points.length > 0;
    if (!this.arcGroup.visible) return;
    const col = isFire ? '#ff7c28' : bouncePt ? '#ffe04d' : '#ffffff';
    for (let i = 0; i < this.arcDots.length; i++) {
      const d = this.arcDots[i];
      if (i < points.length) {
        d.visible = true;
        d.position.copy(points[i]);
        d.material.color.set(col);
        d.material.opacity = 0.94 - (i / points.length) * 0.45;
        d.scale.setScalar(1.0 - (i / points.length) * 0.35);
      } else {
        d.visible = false;
      }
    }
    if (bouncePt) {
      this.bounceRing.visible = true;
      this.bounceRing.position.set(bouncePt.x, TABLE_Y + 0.018, bouncePt.z);
      this.bounceRing.scale.setScalar(0.92 + Math.sin(this.time * 12) * 0.12);
    } else {
      this.bounceRing.visible = false;
    }
  }

  spawnBounceRipple(x, z, color = '#ffffff') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.10, 0.18, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, TABLE_Y + 0.016, z);
    this.root.add(ring);
    this.ripples.push({ mesh: ring, t: 0 });
  }

  spawnCupSplash(pos, color = '#ffe570', golden = false) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.0 + Math.random() * 2.2;
      this.dropPool.spawn(pos, new THREE.Vector3(Math.cos(a) * sp, 2.8 + Math.random() * 3.0, Math.sin(a) * sp), {
        ttl: 0.58 + Math.random() * 0.2,
        grav: -12,
        size0: 0.22,
        size1: 0.04,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 0.95,
      });
    }
    if (golden) {
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 2.8;
        this.sparkPool.spawn(pos, new THREE.Vector3(Math.cos(a) * sp, 2.2 + Math.random() * 3.2, Math.sin(a) * sp), {
          ttl: 0.65,
          grav: -6,
          size0: 0.30,
          size1: 0.03,
          color: '#ffe466',
          alpha: 1,
        });
      }
      this.confetti.burst(pos, 52, 4.8);
    } else {
      this.confetti.burst(pos, 22, 3.6);
    }
  }

  burstConfetti(pos, count = 64) {
    this.confetti.burst(pos, count, 5.2);
  }

  update(dt) {
    this.time += dt;
    const t = this.time;

    for (const c of this.clouds) {
      c.g.position.x = c.x0 + Math.sin(t * 0.12 + c.ph) * 1.4;
    }
    for (const b of this.bulbs) {
      b.halo.scale.setScalar(0.54 + Math.sin(t * 4 + b.ph) * 0.06);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.t += dt * 2.6;
      if (r.t >= 1) { this.root.remove(r.mesh); this.ripples.splice(i, 1); continue; }
      r.mesh.scale.setScalar(1 + r.t * 3.2);
      r.mesh.material.opacity = (1 - r.t) * 0.9;
    }

    this.dropPool.update(dt);
    this.sparkPool.update(dt);
    this.confetti.update(dt);
  }
}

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

// Real Tumbling 3D Translucent Ice Cubes Flying Out of Sunk Cups!
class IceSplashPool {
  constructor(parent, count = 40) {
    const geo = new THREE.BoxGeometry(0.13, 0.11, 0.13);
    const mat = new THREE.MeshPhysicalMaterial({ color: '#e6fcff', roughness: 0.06, transparent: true, opacity: 0.78, clearcoat: 1.0 });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.data = [];
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      this.data.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), life: 0, active: false });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    parent.add(this.mesh);
  }

  burst(origin, count = 6) {
    for (let i = 0; i < count; i++) {
      const d = this.data[this.cursor];
      this.cursor = (this.cursor + 1) % this.data.length;
      d.active = true;
      d.life = 0;
      d.p.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const sp = 1.1 + Math.random() * 1.9;
      d.v.set(Math.cos(a) * sp, 3.4 + Math.random() * 2.6, Math.sin(a) * sp);
      d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.rv.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
    }
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i];
      if (!d.active) continue;
      any = true;
      d.life += dt;
      d.v.y -= 13.5 * dt;
      d.p.addScaledVector(d.v, dt);
      d.r.x += d.rv.x * dt;
      d.r.y += d.rv.y * dt;
      if (d.p.y < TABLE_Y + 0.06 && Math.abs(d.p.x) < TABLE_W * 0.5 && Math.abs(d.p.z) < TABLE_L * 0.5 && d.v.y < 0) {
        d.p.y = TABLE_Y + 0.06;
        d.v.y = -d.v.y * 0.42;
        d.v.x *= 0.72;
        d.v.z *= 0.72;
      }
      const s = d.life > 0.9 ? Math.max(0, 1 - (d.life - 0.9) / 0.35) : 1;
      if (s <= 0.01) { d.active = false; this.dummy.scale.setScalar(0); }
      else { this.dummy.position.copy(d.p); this.dummy.rotation.copy(d.r); this.dummy.scale.setScalar(s); }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any || this._wasAny) this.mesh.instanceMatrix.needsUpdate = true;
    this._wasAny = any;
  }
}

class ConfettiPool {
  constructor(parent, count = 260) {
    const geo = new THREE.BoxGeometry(0.115, 0.015, 0.075);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.14 });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.data = [];
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    const palette = ['#ff4260', '#ffd844', '#26dfd2', '#389cff', '#ff8c38', '#ffffff', '#c87aff'];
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

  burst(origin, count = 52, power = 4.8) {
    for (let i = 0; i < count; i++) {
      const d = this.data[this.cursor];
      this.cursor = (this.cursor + 1) % this.data.length;
      d.active = true;
      d.life = 0;
      d.p.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * power;
      d.v.set(Math.cos(a) * sp, 2.5 + Math.random() * power * 1.15, Math.sin(a) * sp);
      d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.rv.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
    }
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i];
      if (!d.active) continue;
      any = true;
      d.life += dt;
      d.v.y -= 6.8 * dt;
      d.v.x *= Math.exp(-0.9 * dt);
      d.v.z *= Math.exp(-0.9 * dt);
      d.p.addScaledVector(d.v, dt);
      d.r.x += d.rv.x * dt;
      d.r.y += d.rv.y * dt;
      const s = d.life > 1.9 ? Math.max(0, 1 - (d.life - 1.9) / 0.5) : 1;
      if (s <= 0.01 || d.p.y < -2.4) { d.active = false; this.dummy.scale.setScalar(0); }
      else { this.dummy.position.copy(d.p); this.dummy.rotation.copy(d.r); this.dummy.scale.setScalar(s); }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any || this._wasAny) this.mesh.instanceMatrix.needsUpdate = true;
    this._wasAny = any;
  }
}

// Smooth Tapered 3D Motion Ribbon Trail Behind the Flying Ping-Pong Ball!
class BallTrail {
  constructor(parent, count = 20) {
    this.count = count;
    this.pts = [];
    const geo = new THREE.SphereGeometry(0.105, 10, 8);
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
    this.nodes = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, this.mat.clone());
      m.visible = false;
      parent.add(m);
      this.nodes.push(m);
    }
  }

  clear() {
    this.pts.length = 0;
    for (const n of this.nodes) n.visible = false;
  }

  push(pos, color = '#ffffff') {
    this.pts.unshift(pos.clone());
    if (this.pts.length > this.count) this.pts.pop();
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (i < this.pts.length) {
        const k = 1 - i / this.count;
        n.visible = true;
        n.position.copy(this.pts[i]);
        n.scale.setScalar(0.18 + k * 0.92);
        n.material.color.set(color);
        n.material.opacity = k * k * 0.72;
      } else {
        n.visible = false;
      }
    }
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
    this.shockwaves = [];
    this.clouds = [];
    this.bulbs = [];
    this.pennants = [];
    this.palms = [];

    this._initMaterials();
    this._buildSkyOceanAndVillas();
    this._buildTerraceAndTable();
    this._buildPreviewArc();

    this.dropPool = new SpritePool(this.root, 180, tex.drop, false);
    this.sparkPool = new SpritePool(this.root, 280, tex.spark, true);
    this.icePool = new IceSplashPool(this.root, 48);
    this.confetti = new ConfettiPool(this.root, 260);
    this.ballTrail = new BallTrail(this.root, 20);
  }

  _initMaterials() {
    const t = this.t;
    this.m = {
      tableTop: new THREE.MeshPhysicalMaterial({ map: t.table.map, bumpMap: t.table.bumpMap, bumpScale: 0.015, roughness: 0.30, metalness: 0.02, clearcoat: 0.48, clearcoatRoughness: 0.24, envMapIntensity: 0.65 }),
      birch: new THREE.MeshStandardMaterial({ color: '#e6c08e', roughness: 0.54, envMapIntensity: 0.35 }),
      brassTrim: new THREE.MeshPhysicalMaterial({ color: '#f4c658', metalness: 0.85, roughness: 0.22, envMapIntensity: 1.25 }),
      deck: new THREE.MeshStandardMaterial({ map: t.deck, roughness: 0.72, envMapIntensity: 0.25 }),
      whiteMatte: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.46, envMapIntensity: 0.35 }),
      terracotta: new THREE.MeshStandardMaterial({ color: '#df724a', roughness: 0.64, envMapIntensity: 0.25 }),
      terracottaDark: new THREE.MeshStandardMaterial({ color: '#c45838', roughness: 0.68 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#2ea068', roughness: 0.52, side: THREE.DoubleSide, envMapIntensity: 0.35 }),
      foliageLight: new THREE.MeshStandardMaterial({ color: '#54cc82', roughness: 0.48, side: THREE.DoubleSide, envMapIntensity: 0.35 }),
      trunk: new THREE.MeshStandardMaterial({ color: '#9c724c', roughness: 0.82 }),
      villaWall: new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.55 }),
      villaRoof: new THREE.MeshStandardMaterial({ color: '#ee6a4c', roughness: 0.52 }),
      villaDome: new THREE.MeshPhysicalMaterial({ color: '#2494f2', roughness: 0.22, clearcoat: 0.85 }),
      bulbGlow: new THREE.MeshBasicMaterial({ color: '#fff2b6' }),
      wire: new THREE.MeshBasicMaterial({ color: '#334656' }),
    };
  }

  _buildSkyOceanAndVillas() {
    this.scene.environment = this.t.env;

    // 1. Vibrant California / Santorini Coastal Blue Sky Dome + Radiant Warm Sun-Glow!
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vP;
        void main() {
          float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 sea = vec3(0.04, 0.34, 0.58);
          vec3 hor = vec3(0.42, 0.76, 0.96);
          vec3 mid = vec3(0.08, 0.42, 0.86);
          vec3 top = vec3(0.025, 0.19, 0.64);
          vec3 col = mix(sea, hor, smoothstep(0.46, 0.53, h));
          col = mix(col, mid, smoothstep(0.53, 0.70, h));
          col = mix(col, top, smoothstep(0.70, 0.94, h));

          // Radiant warm sunlit glow from upper-right coastal sun!
          vec3 sunDir = normalize(vec3(0.45, 0.36, -0.82));
          float s = max(0.0, dot(vP, sunDir));
          col += vec3(1.0, 0.88, 0.62) * pow(s, 10.0) * 0.42;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(66, 32, 20), skyMat));

    // 2. Animated Custom-GLSL Sparkling Coastal Ocean Shader!
    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec3 vPos; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: `
        uniform float uTime;
        varying vec3 vPos;
        void main() {
          vec2 p = vPos.xz * 0.42;
          float w1 = sin(p.x * 2.2 + uTime * 1.45 + sin(p.y * 1.5 - uTime * 0.8));
          float w2 = cos(p.y * 2.8 - uTime * 1.15 + cos(p.x * 1.8 + uTime * 0.6));
          float wave = (w1 + w2) * 0.5;
          vec3 deep = vec3(0.02, 0.36, 0.64);
          vec3 turq = vec3(0.06, 0.62, 0.78);
          vec3 col = mix(deep, turq, smoothstep(-0.55, 0.85, wave));

          // Dancing white-gold sunlight glints across the ocean!
          float glint = pow(max(0.0, wave * 0.5 + 0.5), 6.0);
          float sunLane = exp(-pow((vPos.x - 4.5) * 0.14, 2.0));
          col += vec3(1.0, 0.96, 0.82) * glint * (0.35 + sunLane * 0.75);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(88, 32), this.oceanMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -2.5, -24);
    this.root.add(sea);

    // 3. Sculpted Sunlit Santorini Limestone Headlands + Coastal Olive Hills + Whitewashed Villas!
    const cliffMatL = new THREE.MeshStandardMaterial({ color: '#e6cfa8', roughness: 0.84, flatShading: true });
    const cliffMatR = new THREE.MeshStandardMaterial({ color: '#d8be92', roughness: 0.84, flatShading: true });
    const hillMat = new THREE.MeshStandardMaterial({ color: '#4cb67a', roughness: 0.78, flatShading: true });

    const cliffL = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMatL);
    cliffL.position.set(-10.4, -2.55, -31);
    cliffL.scale.set(5.8, 2.25, 3.8);
    this.root.add(cliffL);
    const hillL = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), hillMat);
    hillL.position.set(-11.4, -1.25, -31.8);
    hillL.scale.set(4.2, 1.35, 3.0);
    this.root.add(hillL);

    const cliffR = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMatR);
    cliffR.position.set(10.8, -2.45, -32);
    cliffR.scale.set(6.2, 2.45, 4.0);
    this.root.add(cliffR);
    const hillR = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), hillMat);
    hillR.position.set(11.8, -1.05, -32.6);
    hillR.scale.set(4.5, 1.45, 3.2);
    this.root.add(hillR);

    // Adorable Stylized Whitewashed Santorini Villas perched cleanly on both coastal headlands!
    [[-7.8, -0.75, -29.2, 0.95], [-9.4, -0.35, -30.0, 0.85], [8.0, -0.55, -29.8, 1.0], [9.8, -0.15, -30.5, 0.88]].forEach(([vx, vy, vz, vs], idx) => {
      const vg = new THREE.Group();
      vg.position.set(vx, vy, vz);
      vg.scale.setScalar(vs);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.2), this.m.villaWall);
      box.position.y = 0.55;
      vg.add(box);
      if (idx % 2 === 0) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), this.m.villaDome);
        dome.position.y = 1.08;
        vg.add(dome);
      } else {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.65, 4), this.m.villaRoof);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 1.42;
        vg.add(roof);
      }
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), this.m.bulbGlow);
      win.position.set(0, 0.55, 0.62);
      vg.add(win);
      this.root.add(vg);
    });

    // 4. Sculpted Fluffy White Stylized Cumulus Clouds floating in the bright open coastal sky!
    [[-3.6, 3.5, -22, 0.92], [3.9, 4.1, -24, 1.02], [0.2, 4.9, -26, 0.96]].forEach(([x, y, z, s], idx) => {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(s);
      const cMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, envMapIntensity: 0.25 });
      [[0, 0, 0, 1.22], [-1.05, -0.20, 0.1, 0.86], [1.08, -0.18, 0.05, 0.94], [0.35, 0.38, -0.1, 0.80]].forEach(([px, py, pz, pr]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 16, 12), cMat);
        puff.position.set(px, py, pz);
        puff.scale.set(1.25, 0.72, 0.85);
        cg.add(puff);
      });
      this.root.add(cg);
      this.clouds.push({ g: cg, x0: x, ph: idx * 1.4 });
    });

    // 5. Crisp Sunlit Coastal Daylight Lighting
    this.hemi = new THREE.HemisphereLight('#b2e0ff', '#cfa072', 0.74);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff2d4', 1.72);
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

    this.fill = new THREE.DirectionalLight('#9edcff', 0.64);
    this.fill.position.set(-7.5, 5.5, -2.5);
    this.scene.add(this.fill);
  }

  _buildPalmLeafGeo() {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.28, 0.45, 0.16, 1.15);
    s.quadraticCurveTo(0.05, 1.48, 0, 1.62);
    s.quadraticCurveTo(-0.05, 1.48, -0.16, 1.15);
    s.quadraticCurveTo(-0.28, 0.45, 0, 0);
    const geo = new THREE.ShapeGeometry(s, 8);
    // Curve the palm frond gracefully outward!
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setZ(i, -y * y * 0.24);
    }
    geo.computeVertexNormals();
    return geo;
  }

  _buildTerraceAndTable() {
    const m = this.m;

    // Warm Pale-Birch Rooftop Terrace Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 18), m.deck);
    floor.position.set(0, -1.95, 0);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Clean Modern White Architectural Patio Railing + Glass Balustrade
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 0.18), m.whiteMatte);
    railTop.position.set(0, 0.35, -7.8);
    this.root.add(railTop);
    const railGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 2.0),
      new THREE.MeshPhysicalMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.20, roughness: 0.08, clearcoat: 1.0 })
    );
    railGlass.position.set(0, -0.72, -7.8);
    this.root.add(railGlass);
    [-6.5, -3.25, 0, 3.25, 6.5].forEach((rx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), m.whiteMatte);
      post.position.set(rx, -0.72, -7.8);
      this.root.add(post);
    });

    // Twin Ribbed Terracotta Planters with Curved Sculpted Tropical Palm Fronds (ZERO sphere blobs!)
    const frondGeo = this._buildPalmLeafGeo();
    [[-3.08, -6.35], [3.08, -6.35]].forEach(([px, pz], idx) => {
      const pg = new THREE.Group();
      pg.position.set(px, -1.75, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.48, 0.98, 20), m.terracotta);
      pot.position.y = 0.49;
      pg.add(pot);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.07, 10, 22), m.terracottaDark);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.96;
      pg.add(band);

      const crown = new THREE.Group();
      crown.position.y = 0.95;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + idx * 0.6;
        const leaf = new THREE.Mesh(frondGeo, k % 2 ? m.foliage : m.foliageLight);
        leaf.rotation.set(0.32 + (k % 2) * 0.22, a, 0);
        leaf.scale.setScalar(0.75 + (k % 3) * 0.14);
        crown.add(leaf);
      }
      pg.add(crown);
      this.root.add(pg);
      this.palms.push({ g: crown, ph: idx * 2.0 });
    });

    // Festive Overhead Café String Lights alternating cleanly with Swaying Party Pennant Flags!
    const stringCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.6, 3.48, -7.2),
      new THREE.Vector3(-2.1, 2.66, -7.2),
      new THREE.Vector3(0.0, 2.40, -7.2),
      new THREE.Vector3(2.1, 2.66, -7.2),
      new THREE.Vector3(4.6, 3.48, -7.2),
    ]);
    this.root.add(new THREE.Mesh(new THREE.TubeGeometry(stringCurve, 28, 0.024, 6, false), m.wire));

    const flagGeo = new THREE.ConeGeometry(0.18, 0.34, 3);
    const flagCols = ['#ff4b62', '#ffd238', '#22d4c8', '#3898ff', '#ff8636'];
    for (let i = 1; i <= 11; i++) {
      const pt = stringCurve.getPoint(i / 12);
      if (i % 2 === 1) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), m.bulbGlow);
        bulb.position.copy(pt).add(new THREE.Vector3(0, -0.14, 0));
        this.root.add(bulb);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.t.glow,
          color: '#ffe078',
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        halo.position.copy(bulb.position);
        halo.scale.setScalar(0.56);
        this.root.add(halo);
        this.bulbs.push({ halo, ph: i * 0.9 });
      } else {
        const fMesh = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: flagCols[Math.floor(i / 2) % flagCols.length], roughness: 0.45 }));
        fMesh.rotation.x = Math.PI;
        fMesh.scale.set(1, 1, 0.15);
        fMesh.position.copy(pt).add(new THREE.Vector3(0, -0.18, 0.04));
        this.root.add(fMesh);
        this.pennants.push({ mesh: fMesh, ph: i * 0.8 });
      }
    }

    // HERO MODERN DESIGNER PARTY PONG TABLE + BRASS CORNER CAPS (`TABLE_Y = 0`)!
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.24, TABLE_L),
      [m.birch, m.birch, m.tableTop, m.birch, m.birch, m.birch]
    );
    top.position.y = -0.12;
    top.receiveShadow = true;
    top.castShadow = true;
    this.root.add(top);

    // Subtle brass corner accent brackets on the birch frame
    [[-TABLE_W / 2, -TABLE_L / 2], [TABLE_W / 2, -TABLE_L / 2], [-TABLE_W / 2, TABLE_L / 2], [TABLE_W / 2, TABLE_L / 2]].forEach(([cx, cz]) => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), m.brassTrim);
      cap.position.set(cx - Math.sign(cx) * 0.08, -0.12, cz - Math.sign(cz) * 0.08);
      this.root.add(cap);
    });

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
    const dotGeo = new THREE.SphereGeometry(0.078, 12, 10);
    for (let i = 0; i < 26; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.94, depthWrite: false });
      const m = new THREE.Mesh(dotGeo, mat);
      this.arcGroup.add(m);
      this.arcDots.push(m);
    }
    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.30, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe45c', side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false })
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
    const col = isFire ? '#ff7a22' : bouncePt ? '#ffe04d' : '#ffffff';
    for (let i = 0; i < this.arcDots.length; i++) {
      const d = this.arcDots[i];
      if (i < points.length) {
        d.visible = true;
        d.position.copy(points[i]);
        d.material.color.set(col);
        d.material.opacity = 0.95 - (i / points.length) * 0.45;
        d.scale.setScalar(1.05 - (i / points.length) * 0.38);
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

  // -------- EXTREME 3D JUICE & REWARD VFX API --------
  spawnBounceImpact(x, z, color = '#ffe45e') {
    // Double concentric table ripples + crisp sparkling bounce bursts!
    [0, 0.14].forEach((delay, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.10, 0.20, 28),
        new THREE.MeshBasicMaterial({ color: idx === 0 ? color : '#ffffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, TABLE_Y + 0.018, z);
      this.root.add(ring);
      this.ripples.push({ mesh: ring, t: -delay, maxScale: idx === 0 ? 3.8 : 2.5 });
    });
    const p = new THREE.Vector3(x, TABLE_Y + 0.06, z);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      this.sparkPool.spawn(p, new THREE.Vector3(Math.cos(a) * 1.8, 1.4 + Math.random() * 1.2, Math.sin(a) * 1.8), {
        ttl: 0.38, grav: -8, size0: 0.22, size1: 0.02, color, alpha: 0.95,
      });
    }
  }

  spawnShockwave3D(pos, color = '#54f0ff', maxR = 2.8) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.44, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    mesh.position.copy(pos);
    this.root.add(mesh);
    this.shockwaves.push({ mesh, t: 0, maxR });
  }

  spawnCupSplash(pos, color = '#ffe570', jackpot = false) {
    // 1. Crown splash of 24 fizzy soda droplets!
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 1.2 + Math.random() * 2.4;
      this.dropPool.spawn(pos, new THREE.Vector3(Math.cos(a) * sp, 3.0 + Math.random() * 3.4, Math.sin(a) * sp), {
        ttl: 0.62 + Math.random() * 0.22,
        grav: -12.5,
        size0: 0.24,
        size1: 0.04,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 0.96,
      });
    }
    // 2. Real tumbling 3D Ice Cubes exploding out of the cup!
    this.icePool.burst(pos, jackpot ? 8 : 5);
    // 3. Expanding 3D water/gold splash ring + radiant sparks + confetti!
    this.spawnShockwave3D(pos, jackpot ? '#ffe04d' : color, jackpot ? 3.2 : 2.1);
    for (let i = 0; i < (jackpot ? 30 : 14); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 3.4;
      this.sparkPool.spawn(pos, new THREE.Vector3(Math.cos(a) * sp, 2.2 + Math.random() * 3.6, Math.sin(a) * sp), {
        ttl: 0.68, grav: -6, size0: jackpot ? 0.36 : 0.24, size1: 0.03, color: jackpot ? '#ffe45e' : '#ffffff', alpha: 1,
      });
    }
    this.confetti.burst(pos, jackpot ? 68 : 30, jackpot ? 5.2 : 3.9);
  }

  // Blossoming 3D Aerial Rooftop Firework Burst over the coastal ocean sky!
  spawnRooftopFirework(x = 0, y = 3.6, z = -10.5) {
    const pos = new THREE.Vector3(x, y, z);
    const cols = ['#ff4868', '#ffe04a', '#36f0e6', '#ff8e38', '#ffffff'];
    const mainCol = cols[Math.floor(Math.random() * cols.length)];
    for (let i = 0; i < 34; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = 3.2 + Math.random() * 3.4;
      this.sparkPool.spawn(pos, new THREE.Vector3(Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + 1.2, Math.sin(ph) * Math.sin(th) * sp), {
        ttl: 0.85 + Math.random() * 0.35,
        grav: -4.2,
        size0: 0.42,
        size1: 0.04,
        color: i % 3 === 0 ? '#ffffff' : mainCol,
        alpha: 1,
      });
    }
    this.spawnShockwave3D(pos, mainCol, 4.2);
  }

  burstConfetti(pos, count = 88) {
    this.confetti.burst(pos, count, 5.4);
  }

  update(dt, camera = null) {
    this.time += dt;
    const t = this.time;

    this.oceanMat.uniforms.uTime.value = t;
    for (const c of this.clouds) c.g.position.x = c.x0 + Math.sin(t * 0.14 + c.ph) * 1.4;
    for (const b of this.bulbs) b.halo.scale.setScalar(0.52 + Math.sin(t * 4.5 + b.ph) * 0.07);
    for (const p of this.pennants) p.mesh.rotation.z = Math.sin(t * 3.2 + p.ph) * 0.12;
    for (const pl of this.palms) pl.g.rotation.z = Math.sin(t * 1.6 + pl.ph) * 0.055;

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.t += dt * 2.5;
      if (r.t < 0) continue;
      if (r.t >= 1) { this.root.remove(r.mesh); this.ripples.splice(i, 1); continue; }
      r.mesh.scale.setScalar(1 + r.t * r.maxScale);
      r.mesh.material.opacity = (1 - r.t) * 0.92;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.t += dt * 2.8;
      if (sw.t >= 1) { this.root.remove(sw.mesh); this.shockwaves.splice(i, 1); continue; }
      sw.mesh.scale.setScalar(1 + sw.t * sw.maxR * 2.2);
      sw.mesh.material.opacity = (1 - sw.t) * 0.92;
      if (camera) sw.mesh.lookAt(camera.position);
    }

    this.dropPool.update(dt);
    this.sparkPool.update(dt);
    this.icePool.update(dt);
    this.confetti.update(dt);
  }
}

import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(c, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Bright, Crisp Sunlit California Rooftop Studio PMREM Reflection Map (Apple Arcade / Nintendo clean look!)
function createRooftopEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const s = new THREE.Scene();

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vP;
      void main() {
        float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 ground = vec3(0.76, 0.68, 0.58);
        vec3 hor = vec3(0.86, 0.94, 1.00);
        vec3 top = vec3(0.28, 0.62, 0.96);
        vec3 col = mix(ground, hor, smoothstep(0.42, 0.54, h));
        col = mix(col, top, smoothstep(0.54, 0.94, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(28, 28, 16), skyMat));

  // Clean sunlit studio softboxes so glossy cups & ping-pong balls get crisp modern catchlights!
  const panels = [
    { pos: [10, 12, 8], size: [10, 8], color: '#ffffff', mult: 2.6 },
    { pos: [-11, 10, 4], size: [9, 7], color: '#d4f2ff', mult: 1.9 },
    { pos: [0, 14, -10], size: [12, 8], color: '#fff2d8', mult: 1.8 },
  ];
  for (const p of panels) {
    const col = new THREE.Color(p.color).multiplyScalar(p.mult);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    m.position.set(...p.pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  }

  const rt = pmrem.fromScene(s, 0.032);
  pmrem.dispose();
  return rt.texture;
}

// Clean Scandinavian Pale Birch / Modern Designer Party Pong Tabletop with Crisp Court Lines!
function createPongTableTex() {
  const W = 512;
  const H = 1024;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const b = makeCanvas(W, H);
  const bg = b.getContext('2d');

  // Fresh modern teal-slate designer court surface framed by warm birch wood border!
  g.fillStyle = '#e7c496';
  g.fillRect(0, 0, W, H);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, W, H);

  // Subtle pale birch woodgrain along outer frame
  for (let i = 0; i < 60; i++) {
    const x = (i / 60) * W;
    g.strokeStyle = i % 2 ? 'rgba(176, 124, 72, 0.18)' : 'rgba(255, 244, 224, 0.22)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + (hash(i) - 0.5) * 14, H);
    g.stroke();
  }

  // Crisp inset matte Mediterranean-teal tabletop court (rich deep contrast for white ball & red/blue cups!)
  const pad = 28;
  const grad = g.createLinearGradient(0, pad, 0, H - pad);
  grad.addColorStop(0, '#126e82');
  grad.addColorStop(0.5, '#188296');
  grad.addColorStop(1, '#106276');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(pad, pad, W - pad * 2, H - pad * 2, 18);
  g.fill();

  // Crisp bright white athletic court markings & center circle!
  g.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2, 10);
  g.stroke();

  // Center line & bounce-zone diamond ring!
  g.beginPath();
  g.moveTo(pad + 14, H / 2);
  g.lineTo(W - pad - 14, H / 2);
  g.stroke();

  g.fillStyle = 'rgba(255, 255, 255, 0.14)';
  g.beginPath();
  g.arc(W / 2, H / 2, 68, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Subtle dashed bounce target arc on mid-court so players naturally discover BOUNCE SHOTS!
  g.save();
  g.setLineDash([12, 10]);
  g.strokeStyle = 'rgba(255, 232, 126, 0.65)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(W / 2, H / 2, 102, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Subtle triangle cup-rack placement guides at both ends
  g.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  g.lineWidth = 3;
  [[W / 2, 178, 1], [W / 2, H - 178, -1]].forEach(([cx, cy, dir]) => {
    g.beginPath();
    g.moveTo(cx, cy + dir * 108);
    g.lineTo(cx - 115, cy - dir * 82);
    g.lineTo(cx + 115, cy - dir * 82);
    g.closePath();
    g.stroke();
  });

  return { map: toTex(c), bumpMap: toTex(b, { srgb: false }) };
}

// Warm Sunlit Pale-Birch Deck Wood Texture for Rooftop Terrace Floor
function createDeckWoodTex() {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#e5c49b';
  g.fillRect(0, 0, S, S);
  for (let row = 0; row < 6; row++) {
    const y = (row / 6) * S;
    const shade = (hash(row * 17) - 0.5) * 14;
    g.fillStyle = `rgb(${226 + shade}, ${192 + shade * 0.8}, ${148 + shade * 0.6})`;
    g.fillRect(0, y + 2, S, S / 6 - 4);
    g.fillStyle = 'rgba(132, 86, 48, 0.30)';
    g.fillRect(0, y, S, 3);
  }
  return toTex(c, { repeat: [4, 4] });
}

// Glossy Ribbed Party Cup Texture (Iconic Red Solo / Cobalt Blue / Golden Star Cup!)
function createCupTex(topCol, midCol, botCol, isGold = false) {
  const W = 256;
  const H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.55, midCol);
  grad.addColorStop(1, botCol);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Authentic molded horizontal grip ribs!
  [44, 62, 134, 152, 170].forEach((y) => {
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.fillRect(0, y, W, 5);
    g.fillStyle = 'rgba(0, 0, 0, 0.14)';
    g.fillRect(0, y + 5, W, 4);
  });

  if (isGold) {
    // Crisp white-gold star emblem around Golden Bonus Cup!
    [64, 192].forEach((cx) => {
      g.fillStyle = '#fff9d6';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 28 : 12;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        if (k === 0) g.moveTo(cx + Math.cos(a) * r, 102 + Math.sin(a) * r);
        else g.lineTo(cx + Math.cos(a) * r, 102 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    });
  }
  return toTex(c);
}

// Crisp Glossy Tournament Ping-Pong Ball with Iconic Coral-Orange Ring & 3-Star Stamp
function createBallTex() {
  const S = 256;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#fff9eb';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#ff6a28';
  g.fillRect(0, 114, S, 28);
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px sans-serif';
  g.textAlign = 'center';
  g.fillText('★★★', 128, 135);
  return toTex(c);
}

function createRadialTex(stops) {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  stops.forEach(([o, col]) => rad.addColorStop(o, col));
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  return toTex(c);
}

function createSparkTex() {
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 0, 32, 32, 28);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.3, 'rgba(255,244,180,0.6)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(32, 2); g.lineTo(36, 28); g.lineTo(62, 32); g.lineTo(36, 36);
  g.lineTo(32, 62); g.lineTo(28, 36); g.lineTo(2, 32); g.lineTo(28, 28);
  g.closePath();
  g.fill();
  return toTex(c);
}

export function createBounceTextures(renderer) {
  return {
    env: createRooftopEnvMap(renderer),
    table: createPongTableTex(),
    deck: createDeckWoodTex(),
    cupRed: createCupTex('#f42c44', '#d4122c', '#9c0a1e', false),
    cupBlue: createCupTex('#2888ff', '#1260d8', '#0a3ea0', false),
    cupGold: createCupTex('#ffcf32', '#ea9612', '#b86806', true),
    ball: createBallTex(),
    glow: createRadialTex([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,245,210,0.55)'], [1, 'rgba(255,255,255,0)']]),
    drop: createRadialTex([[0, 'rgba(255,255,255,0.95)'], [0.6, 'rgba(220,250,255,0.55)'], [1, 'rgba(220,250,255,0)']]),
    spark: createSparkTex(),
  };
}

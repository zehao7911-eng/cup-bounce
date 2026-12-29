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

// Vibrant Mediterranean Rooftop Studio PMREM Map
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
        vec3 ground = vec3(0.45, 0.52, 0.56);
        vec3 hor = vec3(0.75, 0.88, 0.96);
        vec3 top = vec3(0.14, 0.46, 0.88);
        vec3 col = mix(ground, hor, smoothstep(0.42, 0.54, h));
        col = mix(col, top, smoothstep(0.54, 0.94, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(28, 28, 16), skyMat));

  const panels = [
    { pos: [10, 12, 8], size: [10, 8], color: '#fff8ea', mult: 2.5 },
    { pos: [-11, 10, 4], size: [9, 7], color: '#b4ecff', mult: 1.9 },
    { pos: [0, 14, -10], size: [12, 8], color: '#ffe8c2', mult: 2.0 },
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

// Designer Scandinavian White-Oak & Rich Mediterranean-Teal Party Pong Court Texture (with Golden Bounce Star!)
function createPongTableTex() {
  const W = 1024;
  const H = 2048;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const b = makeCanvas(W, H);
  const bg = b.getContext('2d');

  // Warm pale Scandinavian oak border with authentic subtle woodgrain
  g.fillStyle = '#e8c494';
  g.fillRect(0, 0, W, H);
  bg.fillStyle = '#828282';
  bg.fillRect(0, 0, W, H);
  for (let i = 0; i < 110; i++) {
    const x = (i / 110) * W;
    g.strokeStyle = i % 2 ? 'rgba(166, 112, 60, 0.20)' : 'rgba(255, 246, 228, 0.25)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (hash(i) - 0.5) * 26, H * 0.35, x - (hash(i + 5) - 0.5) * 26, H * 0.7, x, H);
    g.stroke();
  }

  // Rich Matte Coastal-Teal Court Surface (high-contrast runway for glossy red/blue/gold cups!)
  const pad = 54;
  const grad = g.createLinearGradient(0, pad, 0, H - pad);
  grad.addColorStop(0, '#0d5e74');
  grad.addColorStop(0.5, '#13788e');
  grad.addColorStop(1, '#0b546a');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(pad, pad, W - pad * 2, H - pad * 2, 34);
  g.fill();

  // Subtle woven satin diagonal texture across court
  g.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  g.lineWidth = 2;
  for (let y = pad; y < H - pad; y += 22) {
    g.beginPath();
    g.moveTo(pad, y);
    g.lineTo(W - pad, y);
    g.stroke();
  }

  // Crisp bright ivory athletic border + double accent inset
  g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  g.lineWidth = 11;
  g.beginPath();
  g.roundRect(pad + 26, pad + 26, W - (pad + 26) * 2, H - (pad + 26) * 2, 18);
  g.stroke();

  g.strokeStyle = 'rgba(255, 226, 128, 0.38)';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(pad + 44, pad + 44, W - (pad + 44) * 2, H - (pad + 44) * 2, 12);
  g.stroke();

  // Center court line & Radiant Golden Bounce-Zone Target Medallion!
  g.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(pad + 26, H / 2);
  g.lineTo(W - pad - 26, H / 2);
  g.stroke();

  // Glowing soft turquoise center disc
  const cRad = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 210);
  cRad.addColorStop(0, 'rgba(255, 232, 118, 0.30)');
  cRad.addColorStop(0.6, 'rgba(92, 240, 236, 0.14)');
  cRad.addColorStop(1, 'rgba(92, 240, 236, 0)');
  g.fillStyle = cRad;
  g.beginPath();
  g.arc(W / 2, H / 2, 210, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = 'rgba(255, 255, 255, 0.90)';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(W / 2, H / 2, 134, 0, Math.PI * 2);
  g.stroke();

  // Golden Dashed Bounce-Zone Ring + Crisp Central Star Emblem
  g.save();
  g.setLineDash([22, 18]);
  g.strokeStyle = 'rgba(255, 218, 84, 0.86)';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(W / 2, H / 2, 198, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Center Star inside circle
  g.fillStyle = 'rgba(255, 236, 148, 0.45)';
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 58 : 26;
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    if (k === 0) g.moveTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    else g.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();

  // Subtle geometric cup rack triangles at both ends
  g.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  g.lineWidth = 6;
  [[W / 2, 355, 1], [W / 2, H - 355, -1]].forEach(([cx, cy, dir]) => {
    g.beginPath();
    g.moveTo(cx, cy + dir * 215);
    g.lineTo(cx - 228, cy - dir * 162);
    g.lineTo(cx + 228, cy - dir * 162);
    g.closePath();
    g.stroke();
  });

  // Subtle recessed court bevel bump
  bg.strokeStyle = '#383838';
  bg.lineWidth = 10;
  bg.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  return { map: toTex(c), bumpMap: toTex(b, { srgb: false }) };
}

function createDeckWoodTex() {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#e5c192';
  g.fillRect(0, 0, S, S);
  for (let row = 0; row < 6; row++) {
    const y = (row / 6) * S;
    const shade = (hash(row * 17) - 0.5) * 16;
    g.fillStyle = `rgb(${224 + shade}, ${188 + shade * 0.8}, ${142 + shade * 0.6})`;
    g.fillRect(0, y + 2, S, S / 6 - 4);
    g.fillStyle = 'rgba(128, 82, 44, 0.34)';
    g.fillRect(0, y, S, 3);
  }
  return toTex(c, { repeat: [4, 4] });
}

// High-Craft Glossy Ribbed Party Cup Texture with Subtle Condensation Sparkle & Gold Star Badge!
function createCupTex(topCol, midCol, botCol, isGold = false) {
  const W = 512;
  const H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.55, midCol);
  grad.addColorStop(1, botCol);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Authentic molded horizontal grip ribs
  [84, 118, 266, 302, 338].forEach((y) => {
    g.fillStyle = 'rgba(255, 255, 255, 0.24)';
    g.fillRect(0, y, W, 9);
    g.fillStyle = 'rgba(0, 0, 0, 0.16)';
    g.fillRect(0, y + 9, W, 7);
  });

  // Subtle chilled condensation droplets across the plastic cup!
  for (let i = 0; i < 65; i++) {
    const x = hash(i * 7) * W;
    const y = 70 + hash(i * 13) * 340;
    const r = 2 + hash(i * 19) * 3.5;
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  if (isGold) {
    [128, 384].forEach((cx) => {
      g.fillStyle = '#fff9d8';
      g.strokeStyle = '#9e5406';
      g.lineWidth = 4;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 54 : 24;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        if (k === 0) g.moveTo(cx + Math.cos(a) * r, 200 + Math.sin(a) * r);
        else g.lineTo(cx + Math.cos(a) * r, 200 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();
    });
  }
  return toTex(c);
}

// Crisp Tournament Ping-Pong Ball with Coral-Orange Equatorial Stripe & 3-Star Graphic
function createBallTex() {
  const S = 256;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#fffaf2';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#ff5422';
  g.fillRect(0, 104, S, 48);
  g.fillStyle = '#ffe052';
  g.fillRect(0, 100, S, 5);
  g.fillRect(0, 151, S, 5);
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px sans-serif';
  g.textAlign = 'center';
  g.fillText('★★★', 64, 136);
  g.fillText('★★★', 192, 136);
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
  rad.addColorStop(0.3, 'rgba(255,244,180,0.65)');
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
    cupRed: createCupTex('#f82844', '#d60e2a', '#98081c', false),
    cupBlue: createCupTex('#2688ff', '#0f5cd8', '#083a9e', false),
    cupGold: createCupTex('#ffd438', '#ee9410', '#b86204', true),
    ball: createBallTex(),
    glow: createRadialTex([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,245,210,0.55)'], [1, 'rgba(255,255,255,0)']]),
    drop: createRadialTex([[0, 'rgba(255,255,255,0.98)'], [0.55, 'rgba(210,250,255,0.62)'], [1, 'rgba(210,250,255,0)']]),
    spark: createSparkTex(),
  };
}

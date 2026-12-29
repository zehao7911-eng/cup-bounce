import * as THREE from '../vendor/three.module.min.js';
import { createBounceTextures } from './textures.js?v=2';
import { DaylightPostFX } from './postfx.js?v=2';
import { BounceAudio } from './audio.js?v=2';
import { TABLE_Y, TABLE_W, TABLE_L, GRAVITY, RooftopScene } from './rooftop.js?v=2';
import { CUP_H, CupRackManager } from './cups.js?v=2';

const BALL_R = 0.125;

const stageEl = document.getElementById('portrait-stage');
const glCanvas = document.getElementById('gl-canvas');
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

const modeBtn = document.getElementById('mode-btn');
const modeLabel = document.getElementById('mode-label');
const scorePill = document.getElementById('score-pill');
const scoreVal = document.getElementById('score-val');
const fireTag = document.getElementById('fire-tag');
const soundBtn = document.getElementById('sound-btn');
const p1Card = document.getElementById('p1-card');
const p2Card = document.getElementById('p2-card');
const p1Label = document.getElementById('p1-label');
const p2Label = document.getElementById('p2-label');
const p1CupsEl = document.getElementById('p1-cups');
const p2CupsEl = document.getElementById('p2-cups');
const turnBadge = document.getElementById('turn-badge');
const rewardLayer = document.getElementById('reward-layer');
const calloutEl = document.getElementById('callout');
const swatBtn = document.getElementById('swat-btn');
const coachText = document.getElementById('coach-text');
const shotBtns = [...document.querySelectorAll('.shot-btn')];
const resultPanel = document.getElementById('result-panel');
const resultEmblem = document.getElementById('result-emblem');
const resultTitle = document.getElementById('result-title');
const resultSub = document.getElementById('result-sub');
const resScore = document.getElementById('res-score');
const resSinks = document.getElementById('res-sinks');
const resSwats = document.getElementById('res-swats');
const replayBtn = document.getElementById('replay-btn');

// -------- THREE.JS SETUP --------
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#388ee6');

const camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.1, 90);
const tex = createBounceTextures(renderer);
const audio = new BounceAudio();
const rooftop = new RooftopScene(scene, tex);
const cups = new CupRackManager(rooftop.root, tex);
const postfx = new DaylightPostFX(renderer, 390, 694);
const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Glossy 3-Star Ping-Pong Ball Mesh + Ground Contact Shadow!
const ballMatNormal = new THREE.MeshPhysicalMaterial({ map: tex.ball, color: '#ffffff', roughness: 0.18, clearcoat: 0.9, envMapIntensity: 0.95 });
const ballMatFire = new THREE.MeshPhysicalMaterial({ color: '#ffae28', emissive: '#ff4e14', emissiveIntensity: 1.5, roughness: 0.14 });
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), ballMatNormal);
ballMesh.castShadow = true;
rooftop.root.add(ballMesh);

const ballShadow = new THREE.Mesh(
  new THREE.CircleGeometry(BALL_R * 1.45, 20),
  new THREE.MeshBasicMaterial({ map: tex.glow, color: '#0c3a44', transparent: true, opacity: 0.36, depthWrite: false })
);
ballShadow.rotation.x = -Math.PI / 2;
ballShadow.position.y = TABLE_Y + 0.012;
rooftop.root.add(ballShadow);

// -------- CAMERA & GAME STATE --------
const cam = {
  sideAngle: 0,       // 0 = P1 side (+Z looking -Z), PI = P2 side (-Z looking +Z)
  targetAngle: 0,
  dist: 9.8,
  height: 4.85,
  shake: 0,
};

const state = {
  mode: 'ai',         // 'ai' (VS ALEX) | '2p' (2P PARTY PASS & PLAY)
  turn: 0,            // 0 = YOU / P1, 1 = ALEX AI / P2
  shotStyle: 'lob',   // 'lob' (Direct Arc) | 'bounce' (Bounce ×2!)
  phase: 'aim',       // 'aim' | 'flying' | 'aiThink' | 'ended'
  score: 0,
  displayScore: 0,
  streak: [0, 0],
  sinks: 0,
  swats: 0,
  fx: { fire: 0, splash: 0 },
  ball: {
    pos: new THREE.Vector3(0, 1.35, 4.35),
    vel: new THREE.Vector3(),
    bounces: 0,
    age: 0,
    swattable: false,
    swatted: false,
    sunk: false,
  },
  drag: { active: false, id: null, x0: 0, y0: 0, cx: 0, cy: 0, launchVel: new THREE.Vector3() },
  aiTimer: null,
};

const tmpV = new THREE.Vector3();
const popups = [];
const flyingStars = [];

let stageW = 390;
let stageH = 694;

function resize() {
  const rect = stageEl.getBoundingClientRect();
  stageW = Math.max(260, Math.round(rect.width));
  stageH = Math.max(380, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setSize(stageW, stageH, false);
  postfx.resize(Math.round(stageW * dpr), Math.round(stageH * dpr));

  fxCanvas.width = Math.round(stageW * dpr);
  fxCanvas.height = Math.round(stageH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  camera.aspect = stageW / stageH;
  const narrow = Math.max(0, 0.56 - camera.aspect);
  cam.dist = 9.4 + narrow * 8.5;
  cam.height = 4.65 + narrow * 2.2;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// -------- UI & JUICE HELPERS --------
function worldToScreen(wx, wy, wz) {
  tmpV.set(wx, wy, wz).project(camera);
  return {
    x: (tmpV.x * 0.5 + 0.5) * stageW,
    y: (-tmpV.y * 0.5 + 0.5) * stageH,
  };
}

function addPopup(wx, wy, wz, text, color = '#ffe552', scale = 1) {
  const p = worldToScreen(wx, wy, wz);
  const padX = Math.min(stageW * 0.34, Math.max(76, text.length * 6.2 * scale));
  popups.push({
    x: Math.max(padX, Math.min(stageW - padX, p.x)),
    y: Math.max(118, Math.min(stageH - 124, p.y)),
    vy: -46,
    text,
    color,
    scale,
    life: 0,
    ttl: 1.0,
  });
}

function spawnFlyingStars(wx, wy, wz, count = 8) {
  const start = worldToScreen(wx, wy, wz);
  const sRect = scorePill.getBoundingClientRect();
  const stRect = stageEl.getBoundingClientRect();
  const tx = sRect.left - stRect.left + sRect.width * 0.42;
  const ty = sRect.top - stRect.top + sRect.height * 0.5;
  for (let i = 0; i < count; i++) {
    flyingStars.push({
      x0: start.x + (Math.random() - 0.5) * 32,
      y0: start.y + (Math.random() - 0.5) * 20,
      cx: start.x + (Math.random() - 0.5) * 145,
      cy: Math.min(start.y, ty) - 38 - Math.random() * 60,
      tx,
      ty,
      t: -i * 0.045,
      dur: 0.50 + Math.random() * 0.14,
      idx: i,
    });
  }
}

function showRewardBanner(text, cls = 'gold') {
  const el = document.createElement('div');
  el.className = `reward-banner ${cls}`;
  el.textContent = text;
  rewardLayer.appendChild(el);
  while (rewardLayer.children.length > 2) rewardLayer.removeChild(rewardLayer.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1550);
}

let calloutTimer = null;
function showCallout(text, cls = 'gold') {
  calloutEl.textContent = text;
  calloutEl.className = cls;
  void calloutEl.offsetWidth;
  if (calloutTimer) clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => calloutEl.classList.add('hidden'), 1020);
}

function setCoach(msg) {
  if (coachText.textContent !== msg) coachText.textContent = msg;
}

function isOnFire(turnIdx = state.turn) {
  return state.streak[turnIdx] >= 2;
}

function getShooterSign() {
  return state.turn === 0 ? 1 : -1;
}

function getTargetSide() {
  return state.turn === 0 ? 'enemy' : 'player';
}

function placeBallAtTee() {
  const zSign = getShooterSign();
  state.ball.pos.set(0, 1.56, zSign * 4.48);
  state.ball.vel.set(0, 0, 0);
  state.ball.bounces = 0;
  state.ball.age = 0;
  state.ball.swattable = false;
  state.ball.swatted = false;
  state.ball.sunk = false;
  ballMesh.visible = true;
  ballMesh.position.copy(state.ball.pos);
  ballMesh.material = isOnFire(state.turn) ? ballMatFire : ballMatNormal;
  swatBtn.classList.add('hidden');
}

function updateUI() {
  const enemyLeft = cups.getAliveCups('enemy').length;
  const playerLeft = cups.getAliveCups('player').length;
  p1CupsEl.textContent = String(playerLeft);
  p2CupsEl.textContent = String(enemyLeft);
  p1Label.textContent = state.mode === 'ai' ? 'YOU' : 'P1';
  p2Label.textContent = state.mode === 'ai' ? 'ALEX' : 'P2';

  p1Card.classList.toggle('active', state.turn === 0);
  p2Card.classList.toggle('active', state.turn === 1);
  p2Card.classList.toggle('enemy', state.turn === 1);

  const label = state.mode === 'ai'
    ? (state.turn === 0 ? (isOnFire(0) ? '🔥 FIRE SHOT!' : 'YOUR SHOT') : "ALEX'S SHOT")
    : (state.turn === 0 ? 'P1 SHOT' : 'P2 SHOT');
  turnBadge.textContent = label;
  turnBadge.classList.toggle('rival', state.turn === 1);

  fireTag.classList.toggle('hidden', !isOnFire(0));
  shotBtns.forEach((b) => b.classList.toggle('active', b.dataset.shot === state.shotStyle));
}

// -------- TRAJECTORY PREVIEW & BALLISTICS --------
function computeLaunchVelFromDrag(dxPx, dyPx) {
  // Pull-down slingshot: dragging DOWN pulls ball back to shoot forward across table!
  const pullY = Math.max(18, Math.min(220, dyPx));
  const power = (pullY - 18) / 182; // 0 .. 1.1
  const dirZ = -getShooterSign(); // P1 shoots toward -Z, P2 shoots toward +Z
  const dirX = getShooterSign();  // Mirror X smoothly when P2 orbits 180°!
  const aimX = THREE.MathUtils.clamp((-dxPx / 135) * 2.55, -2.6, 2.6) * dirX;

  if (state.shotStyle === 'bounce') {
    // Crisp low bounce trajectory hitting mid-table (~z = 0..-0.6) and rebounding right into the cups!
    const speedZ = (5.4 + power * 4.4) * dirZ;
    const speedY = 2.0 + power * 1.1;
    const speedX = aimX * 0.92;
    return new THREE.Vector3(speedX, speedY, speedZ);
  }
  // Smooth high direct swish arc over the table right into the cup rack!
  const speedZ = (4.8 + power * 3.85) * dirZ;
  const speedY = 6.2 + power * 3.45;
  const speedX = aimX * 0.85;
  return new THREE.Vector3(speedX, speedY, speedZ);
}

function simulatePreview(startPos, launchVel) {
  const pts = [];
  let bouncePt = null;
  const p = startPos.clone();
  const v = launchVel.clone();
  const dt = 0.042;
  let bounced = false;
  for (let i = 0; i < 25; i++) {
    v.y += GRAVITY * dt;
    p.addScaledVector(v, dt);
    if (p.y <= TABLE_Y + BALL_R && Math.abs(p.x) < TABLE_W * 0.5 && Math.abs(p.z) < TABLE_L * 0.5 && v.y < 0) {
      p.y = TABLE_Y + BALL_R;
      v.y = -v.y * 0.82;
      v.x *= 0.96;
      v.z *= 0.96;
      if (!bounced) {
        bounced = true;
        bouncePt = p.clone();
      }
    }
    pts.push(p.clone());
    if (p.y < -0.5) break;
  }
  return { pts, bouncePt };
}

// -------- MATCH LIFECYCLE --------
function resetMatch() {
  if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
  cups.reset();
  popups.length = 0;
  flyingStars.length = 0;
  rewardLayer.innerHTML = '';
  calloutEl.classList.add('hidden');
  resultPanel.classList.add('hidden');
  rooftop.updatePreview(false);

  state.turn = 0;
  state.phase = 'aim';
  state.score = 0;
  state.displayScore = 0;
  state.streak = [0, 0];
  state.sinks = 0;
  state.swats = 0;
  state.fx.fire = 0;
  state.fx.splash = 0;
  cam.targetAngle = 0;
  cam.sideAngle = 0;

  scoreVal.textContent = '0';
  placeBallAtTee();
  setCoach('DRAG DOWN & RELEASE TO SINK RED CUPS!');
  updateUI();
}

function handOverTurn(keepTurn = false) {
  const enemyLeft = cups.getAliveCups('enemy').length;
  const playerLeft = cups.getAliveCups('player').length;
  if (enemyLeft === 0 || playerLeft === 0) {
    finishMatch(enemyLeft === 0 ? 0 : 1);
    return;
  }

  if (!keepTurn) state.turn = 1 - state.turn;
  cam.targetAngle = state.mode === '2p' && state.turn === 1 ? Math.PI : 0;
  placeBallAtTee();
  updateUI();

  if (state.mode === 'ai' && state.turn === 1) {
    startAlexAITurn();
  } else {
    state.phase = 'aim';
    const who = state.mode === '2p' ? `PLAYER ${state.turn + 1}` : (isOnFire(0) ? '🔥 ON FIRE!' : 'YOUR TURN');
    setCoach(`${who}: DRAG DOWN & RELEASE — BOUNCE SHOTS CLEAR 2 CUPS!`);
  }
}

function finishMatch(winnerIdx) {
  state.phase = 'ended';
  ballMesh.visible = false;
  swatBtn.classList.add('hidden');
  rooftop.updatePreview(false);
  const playerWon = state.mode === 'ai' ? winnerIdx === 0 : true;
  audio.victory(playerWon);
  rooftop.burstConfetti(new THREE.Vector3(0, 1.5, 0), 95);

  if (playerWon) state.score += 1000;

  if (state.mode === 'ai') {
    resultEmblem.textContent = playerWon ? '🏆' : '🥤';
    resultTitle.textContent = playerWon ? 'ROOFTOP CHAMP!' : 'ALEX WINS!';
    resultSub.textContent = playerWon ? 'ALL 6 RED CUPS CLEARED · +1000 BONUS!' : 'REMATCH ON THE ROOFTOP — TRY BOUNCE ×2!';
  } else {
    resultEmblem.textContent = '🏆';
    resultTitle.textContent = `PLAYER ${winnerIdx + 1} WINS!`;
    resultSub.textContent = `PLAYER ${winnerIdx + 1} CLEARED EVERY CUP ON THE TABLE!`;
  }

  resScore.textContent = String(state.score);
  resSinks.textContent = String(state.sinks);
  resSwats.textContent = String(state.swats);
  resultPanel.classList.remove('hidden');
}

// -------- CUP SINK & SWAT BLOCK RESOLUTION --------
function handleCupSink(cup) {
  state.ball.sunk = true;
  ballMesh.visible = false;
  swatBtn.classList.add('hidden');

  const actor = state.turn;
  const isHuman = state.mode === '2p' || actor === 0;
  const wasBounce = state.ball.bounces >= 1;
  const wasFire = isOnFire(actor);
  const sinkPos = new THREE.Vector3(cup.x, CUP_H + 0.1, cup.z);

  cups.popCup(cup);
  rooftop.spawnCupSplash(sinkPos, cup.isGold ? '#ffe45e' : (cup.side === 'enemy' ? '#ffd94a' : '#ff6e96'), cup.isGold || wasFire);
  state.streak[actor]++;
  audio.cupSplash(state.streak[actor], cup.isGold || wasBounce);
  cam.shake = Math.max(cam.shake, wasBounce || cup.isGold ? 0.34 : 0.18);
  state.fx.splash = 0.72;

  let extraCleared = 0;
  // REAL PARTY RULE: BOUNCE SHOT OR FIREBALL CLEARS A 2ND NEIGHBOR CUP!!
  if (wasBounce || wasFire) {
    const neighbor = cups.getNearestAlive(cup.side, cup.x, cup.z, cup);
    if (neighbor) {
      extraCleared = 1;
      cups.popCup(neighbor);
      rooftop.spawnCupSplash(new THREE.Vector3(neighbor.x, CUP_H + 0.1, neighbor.z), '#ffe45e', true);
    }
  }

  let keepTurn = false;
  if (isHuman) {
    state.sinks += 1 + extraCleared;
    const base = cup.isGold ? 600 : wasBounce ? 500 : 250;
    const pts = base + extraCleared * 250;
    state.score += pts;
    spawnFlyingStars(sinkPos.x, sinkPos.y, sinkPos.z, cup.isGold || wasBounce ? 12 : 7);
    const label = cup.isGold ? 'GOLD CUP!!' : wasBounce ? 'BOUNCE ×2!!' : wasFire ? 'FIRE SPLASH!!' : 'SPLASH!';
    addPopup(sinkPos.x, sinkPos.y + 0.45, sinkPos.z, `${label} +${pts}`, cup.isGold ? '#ffe45e' : '#ffffff', cup.isGold || wasBounce ? 1.2 : 1.05);
  } else {
    addPopup(sinkPos.x, sinkPos.y + 0.45, sinkPos.z, wasBounce ? 'ALEX: BOUNCE ×2!' : 'ALEX SANK ONE!', '#ff8494', 1.05);
  }

  if (cup.isGold) {
    keepTurn = true;
    state.fx.fire = 0.8;
    showCallout('GOLDEN CUP!!', 'gold');
    showRewardBanner('⭐ GOLDEN STAR CUP! BONUS POINTS & EXTRA SHOT!', 'gold');
  } else if (wasBounce) {
    showCallout('BOUNCE ×2!!', 'gold');
    showRewardBanner('⚡ BOUNCE SHOT! CLEARED 2 CUPS AT ONCE!', 'gold');
  } else if (state.streak[actor] === 2) {
    keepTurn = true;
    state.fx.fire = 0.85;
    showCallout('ON FIRE!!', 'gold');
    showRewardBanner('🔥 2 IN A ROW! HEATING UP — SHOOT AGAIN!', 'gold');
  } else if (state.streak[actor] >= 3) {
    keepTurn = true;
    state.fx.fire = 0.95;
    showCallout('UNSTOPPABLE!!', 'gold');
  } else {
    showCallout('SPLASH!!', 'cyan');
  }

  updateUI();
  setTimeout(() => handOverTurn(keepTurn), 1050);
}

function attemptSwatBlock() {
  if (state.phase !== 'flying' || state.turn !== 1 || state.mode !== 'ai') return;
  if (!state.ball.swattable || state.ball.swatted) return;
  state.ball.swatted = true;
  state.ball.swattable = false;
  swatBtn.classList.add('hidden');

  // Send Rival's bounced ping-pong ball flying dramatically off the rooftop!!
  state.ball.vel.set((Math.random() < 0.5 ? -1 : 1) * 9.5, 6.5, -8.5);
  state.swats++;
  state.score += 400;
  state.streak[1] = 0;
  cam.shake = 0.36;
  state.fx.splash = 0.85;
  audio.swatBlock();
  rooftop.spawnBounceRipple(state.ball.pos.x, state.ball.pos.z, '#54f0ff');
  spawnFlyingStars(state.ball.pos.x, state.ball.pos.y, state.ball.pos.z, 10);
  addPopup(state.ball.pos.x, state.ball.pos.y + 0.5, state.ball.pos.z, 'DENIED!! +400', '#74f8ff', 1.25);
  showCallout('SWAT BLOCK!!', 'cyan');
  showRewardBanner('✋ BOUNCE SHOT SWATTED OFF THE ROOFTOP! +400', 'swat');
  updateUI();
}

// -------- EXPRESSIVE RIVAL AI ("ALEX") --------
function startAlexAITurn() {
  state.phase = 'aiThink';
  setCoach("ALEX IS LINING UP A SHOT — WATCH FOR A BOUNCE TO SWAT!");
  updateUI();

  state.aiTimer = setTimeout(() => {
    const targets = cups.getAliveCups('player');
    if (!targets.length) { finishMatch(1); return; }
    const pick = targets[Math.floor(Math.random() * targets.length)];
    // 55% chance ALEX attempts an exciting BOUNCE shot (giving player the thrilling SWAT BLOCK reflex moment!)
    const tryBounce = Math.random() < 0.55;
    // Balanced fun accuracy (sinks ~45% of un-swatted shots, misses/rims others cleanly!)
    const missOffset = Math.random() < 0.45 ? (Math.random() < 0.5 ? -0.45 : 0.45) : (Math.random() - 0.5) * 0.16;
    const tx = pick.x + missOffset;
    const tz = pick.z + (Math.random() - 0.5) * 0.14;
    const start = state.ball.pos;

    let vel;
    if (tryBounce) {
      // Aim to bounce around mid-table (z ≈ -0.25) toward player's cup!
      const t1 = 0.48;
      const bx = (start.x + tx) * 0.5;
      const bz = -0.35;
      const vx = (bx - start.x) / t1;
      const vz = (bz - start.z) / t1;
      const vy = (TABLE_Y + BALL_R - start.y - 0.5 * GRAVITY * t1 * t1) / t1;
      vel = new THREE.Vector3(vx, vy, vz);
      setCoach('⚡ ALEX BOUNCE SHOT — TAP TO SWAT AFTER IT BOUNCES!!');
    } else {
      const dur = 0.92;
      const vx = (tx - start.x) / dur;
      const vz = (tz - start.z) / dur;
      const vy = (CUP_H + 0.12 - start.y - 0.5 * GRAVITY * dur * dur) / dur;
      vel = new THREE.Vector3(vx, vy, vz);
    }

    state.ball.vel.copy(vel);
    state.phase = 'flying';
    audio.flick(isOnFire(1));
  }, 880);
}

// -------- POINTER & UI CONTROLS --------
stageEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || state.phase === 'ended') return;
  audio.ensure();
  audio.startMusic();

  if (state.phase === 'flying' && state.ball.swattable) {
    attemptSwatBlock();
    return;
  }
  if (state.phase !== 'aim') return;
  if (state.mode === 'ai' && state.turn !== 0) return;

  state.drag.active = true;
  state.drag.id = e.pointerId;
  state.drag.x0 = e.clientX;
  state.drag.y0 = e.clientY;
  state.drag.cx = e.clientX;
  state.drag.cy = e.clientY;
  stageEl.setPointerCapture?.(e.pointerId);

  // Instant gentle preview even on initial press
  state.drag.launchVel.copy(computeLaunchVelFromDrag(0, 105));
  const sim = simulatePreview(state.ball.pos, state.drag.launchVel);
  rooftop.updatePreview(true, sim.pts, sim.bouncePt, isOnFire(state.turn));
});

stageEl.addEventListener('pointermove', (e) => {
  if (!state.drag.active || e.pointerId !== state.drag.id) return;
  state.drag.cx = e.clientX;
  state.drag.cy = e.clientY;
  const dx = state.drag.cx - state.drag.x0;
  const dy = state.drag.cy - state.drag.y0;
  // Support pulling DOWN (classic slingshot) — if user starts dragging slightly upward, keep comfortable baseline power
  const pullY = dy > 10 ? dy : 105;
  state.drag.launchVel.copy(computeLaunchVelFromDrag(dx, pullY));
  const sim = simulatePreview(state.ball.pos, state.drag.launchVel);
  rooftop.updatePreview(true, sim.pts, sim.bouncePt, isOnFire(state.turn));
});

function releaseShot(e) {
  if (!state.drag.active || (e && state.drag.id !== null && e.pointerId !== state.drag.id)) return;
  state.drag.active = false;
  state.drag.id = null;
  rooftop.updatePreview(false);

  if (state.phase !== 'aim') return;
  state.ball.vel.copy(state.drag.launchVel);
  state.phase = 'flying';
  audio.flick(isOnFire(state.turn));
}

stageEl.addEventListener('pointerup', releaseShot);
stageEl.addEventListener('pointercancel', releaseShot);

swatBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  attemptSwatBlock();
});

shotBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.ensure();
    state.shotStyle = btn.dataset.shot;
    updateUI();
    setCoach(state.shotStyle === 'bounce'
      ? '⚡ BOUNCE ×2 MODE: BOUNCE OFF THE TABLE TO CLEAR 2 CUPS!'
      : '🎯 DIRECT ARC MODE: DRAG DOWN & RELEASE TO SWISH A CUP!');
  });
});

modeBtn.addEventListener('click', () => {
  audio.ensure();
  state.mode = state.mode === 'ai' ? '2p' : 'ai';
  modeLabel.textContent = state.mode === 'ai' ? 'VS AI' : '2P PARTY';
  modeBtn.classList.toggle('p2', state.mode === '2p');
  resetMatch();
  showRewardBanner(state.mode === '2p' ? '🎉 2P PASS & PLAY — CAMERA ROTATES EACH TURN!' : '🏓 VS ALEX AI DUEL!', 'gold');
});

soundBtn.addEventListener('click', () => {
  audio.ensure();
  const muted = audio.toggleMute();
  soundBtn.innerHTML = muted
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>';
  soundBtn.setAttribute('aria-pressed', String(!muted));
});

replayBtn.addEventListener('click', () => {
  audio.ensure();
  resetMatch();
});

// -------- 2D FX OVERLAY --------
function draw2DOverlay(dt) {
  fxCtx.clearRect(0, 0, stageW, stageH);

  // Subtle pull-back elastic drag cue on screen
  if (state.drag.active) {
    const rect = stageEl.getBoundingClientRect();
    const x0 = state.drag.x0 - rect.left;
    const y0 = state.drag.y0 - rect.top;
    const cx = state.drag.cx - rect.left;
    const cy = state.drag.cy - rect.top;
    if (Math.hypot(cx - x0, cy - y0) > 10) {
      fxCtx.save();
      fxCtx.strokeStyle = state.shotStyle === 'bounce' ? 'rgba(255, 196, 40, 0.9)' : 'rgba(255, 255, 255, 0.9)';
      fxCtx.lineWidth = 4;
      fxCtx.setLineDash([7, 6]);
      fxCtx.beginPath();
      fxCtx.moveTo(x0, y0);
      fxCtx.lineTo(cx, cy);
      fxCtx.stroke();
      fxCtx.setLineDash([]);
      fxCtx.fillStyle = '#ffffff';
      fxCtx.beginPath();
      fxCtx.arc(x0, y0, 8, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.fillStyle = state.shotStyle === 'bounce' ? '#ff9f18' : '#ff465c';
      fxCtx.beginPath();
      fxCtx.arc(cx, cy, 11, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    }
  }

  // Flying golden stars into score pill
  for (let i = flyingStars.length - 1; i >= 0; i--) {
    const s = flyingStars[i];
    s.t += dt / s.dur;
    if (s.t < 0) continue;
    if (s.t >= 1) {
      flyingStars.splice(i, 1);
      audio.coinTick(s.idx);
      scorePill.classList.remove('bump');
      void scorePill.offsetWidth;
      scorePill.classList.add('bump');
      continue;
    }
    const u = 1 - s.t;
    const x = u * u * s.x0 + 2 * u * s.t * s.cx + s.t * s.t * s.tx;
    const y = u * u * s.y0 + 2 * u * s.t * s.cy + s.t * s.t * s.ty;
    fxCtx.save();
    fxCtx.translate(x, y);
    fxCtx.rotate(s.t * 6);
    fxCtx.fillStyle = '#ffe04d';
    fxCtx.strokeStyle = '#18344c';
    fxCtx.lineWidth = 2.2;
    fxCtx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 8.5 : 4;
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      if (k === 0) fxCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else fxCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    fxCtx.closePath();
    fxCtx.fill();
    fxCtx.stroke();
    fxCtx.restore();
  }

  // Crisp navy-stroked floating popups
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life += dt;
    if (p.life >= p.ttl) { popups.splice(i, 1); continue; }
    const k = p.life / p.ttl;
    p.y += p.vy * dt * (1 - k * 0.55);
    const alpha = k > 0.72 ? (1 - k) / 0.28 : 1;
    const pop = k < 0.16 ? 0.72 + (k / 0.16) * 0.38 : 1.0;

    fxCtx.save();
    fxCtx.globalAlpha = Math.max(0, alpha);
    fxCtx.font = `900 ${Math.round(18 * p.scale * pop)}px "Trebuchet MS", system-ui, sans-serif`;
    fxCtx.textAlign = 'center';
    fxCtx.lineJoin = 'round';
    fxCtx.lineWidth = 5.5;
    fxCtx.strokeStyle = 'rgba(18, 40, 62, 0.96)';
    fxCtx.strokeText(p.text, p.x, p.y);
    fxCtx.fillStyle = p.color;
    fxCtx.fillText(p.text, p.x, p.y);
    fxCtx.restore();
  }
}

// -------- MAIN 60 FPS PHYSICS & RENDER LOOP --------
let lastTime = performance.now();
let totalTime = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  totalTime += dt;

  state.fx.fire = Math.max(0, state.fx.fire - dt * 1.1);
  state.fx.splash = Math.max(0, state.fx.splash - dt * 1.8);
  cam.shake = Math.max(0, cam.shake - dt * 1.7);

  if (state.displayScore < state.score) {
    state.displayScore = Math.min(state.score, state.displayScore + Math.max(12, Math.ceil((state.score - state.displayScore) * dt * 12)));
    scoreVal.textContent = String(state.displayScore);
  }

  // Substepped 3D Ping-Pong Ball Physics!
  if (state.phase === 'flying' && !state.ball.sunk) {
    const b = state.ball;
    b.age += dt;
    const sub = 3;
    const sdt = dt / sub;
    const targetSide = getTargetSide();

    for (let s = 0; s < sub; s++) {
      b.vel.y += GRAVITY * sdt;
      b.pos.addScaledVector(b.vel, sdt);

      // Authentic elastic ping-pong bounce on the teal tabletop!
      const onTable = Math.abs(b.pos.x) < TABLE_W * 0.5 && Math.abs(b.pos.z) < TABLE_L * 0.5;
      if (onTable && b.pos.y <= TABLE_Y + BALL_R && b.vel.y < 0) {
        b.pos.y = TABLE_Y + BALL_R;
        const speed = Math.abs(b.vel.y);
        b.vel.y = speed * 0.82;
        b.vel.x *= 0.96;
        b.vel.z *= 0.96;
        b.bounces++;
        audio.pingPongBounce(Math.min(1, speed / 9));
        rooftop.spawnBounceRipple(b.pos.x, b.pos.z, b.bounces === 1 ? '#ffe45e' : '#ffffff');

        // Enable thrilling SWAT BLOCK window if ALEX bounced a shot on the table!
        if (state.mode === 'ai' && state.turn === 1 && !b.swatted && b.bounces === 1) {
          b.swattable = true;
          swatBtn.classList.remove('hidden');
        }
      }

      // Cup sink / rim rattle / wall bounce check!
      const hit = cups.testBallCollision(b.pos, b.vel, BALL_R, targetSide);
      if (hit) {
        if (hit.type === 'sink') {
          handleCupSink(hit.cup);
          break;
        } else if (hit.type === 'rim') {
          audio.rimClack();
        } else if (hit.type === 'wall') {
          audio.pingPongBounce(0.5);
        }
      }
    }

    if (!b.sunk) {
      ballMesh.position.copy(b.pos);
      ballMesh.rotation.x += b.vel.z * dt * 2.5;
      ballMesh.rotation.z -= b.vel.x * dt * 2.5;

      // Blazing spark trail when ON FIRE!
      if (isOnFire(state.turn) && Math.random() < dt * 45) {
        rooftop.sparkPool.spawn(b.pos, new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.5, (Math.random() - 0.5) * 0.8), {
          ttl: 0.25, grav: 0.5, size0: 0.28, size1: 0.04, color: '#ff9628', alpha: 0.95,
        });
      }

      // Out-of-bounds / missed shot cleanup
      if (b.pos.y < -1.8 || b.age > 2.6 || Math.abs(b.pos.z) > 8.5 || Math.abs(b.pos.x) > 6.5) {
        b.sunk = true;
        ballMesh.visible = false;
        swatBtn.classList.add('hidden');
        if (!b.swatted) {
          state.streak[state.turn] = 0;
          if (state.turn === 0 || state.mode === '2p') {
            addPopup(0, 1.2, -2.5 * getShooterSign(), 'SO CLOSE!', '#ffffff', 0.95);
          }
        }
        setTimeout(() => handOverTurn(false), 420);
      }
    }
  } else if (state.phase === 'aim') {
    // Gentle ready bob on tee ball
    ballMesh.position.set(0, 1.56 + Math.sin(totalTime * 3.8) * 0.045, getShooterSign() * 4.48);
    ballMesh.rotation.y += dt * 0.9;
  }

  // Ball ground contact shadow directly on tabletop
  const bPos = ballMesh.position;
  const overTable = ballMesh.visible && Math.abs(bPos.x) < TABLE_W * 0.5 && Math.abs(bPos.z) < TABLE_L * 0.5 && bPos.y >= TABLE_Y;
  ballShadow.visible = overTable;
  if (overTable) {
    ballShadow.position.set(bPos.x, TABLE_Y + 0.012, bPos.z);
    const s = Math.max(0.35, 1.0 - bPos.y * 0.14);
    ballShadow.scale.setScalar(s);
  }

  cups.update(dt);
  rooftop.update(dt);

  // Smooth Camera Orbit (rotates 180° in 2P mode + crisp shake on splashes/swats!)
  cam.sideAngle += (cam.targetAngle - cam.sideAngle) * Math.min(1, dt * 5.2);
  const sx = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.36 : 0;
  const sy = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.28 : 0;
  camera.position.set(
    Math.sin(cam.sideAngle) * cam.dist + sx,
    cam.height + sy,
    Math.cos(cam.sideAngle) * cam.dist
  );
  camera.lookAt(0, 0.35, -Math.cos(cam.sideAngle) * 0.85);

  postfx.render(scene, camera, state.fx, reducedMotion);
  draw2DOverlay(dt);
}

resetMatch();
requestAnimationFrame(tick);

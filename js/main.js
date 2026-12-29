import * as THREE from '../vendor/three.module.min.js';
import { createBounceTextures } from './textures.js?v=3';
import { DaylightPostFX } from './postfx.js?v=3';
import { BounceAudio } from './audio.js?v=3';
import { TABLE_Y, TABLE_W, TABLE_L, GRAVITY, RooftopScene } from './rooftop.js?v=3';
import { CUP_H, CupRackManager } from './cups.js?v=3';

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
const feverBar = document.getElementById('fever-bar');
const feverPip1 = document.getElementById('fp-1');
const feverPip2 = document.getElementById('fp-2');
const feverLabel = document.getElementById('fever-label');
const rewardLayer = document.getElementById('reward-layer');
const calloutEl = document.getElementById('callout');
const swatBtn = document.getElementById('swat-btn');
const coachText = document.getElementById('coach-text');
const shotBtns = [...document.querySelectorAll('.shot-btn')];
const resultPanel = document.getElementById('result-panel');
const resultEmblem = document.getElementById('result-emblem');
const resultStars = [...document.querySelectorAll('.res-star')];
const resultTitle = document.getElementById('result-title');
const resultMvp = document.getElementById('result-mvp');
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
scene.background = new THREE.Color('#2d84e4');

const camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.1, 90);
const tex = createBounceTextures(renderer);
const audio = new BounceAudio();
const rooftop = new RooftopScene(scene, tex);
const cups = new CupRackManager(rooftop.root, tex);
const postfx = new DaylightPostFX(renderer, 390, 694);
const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Glossy 3-Star Tournament Ping-Pong Ball Mesh + Contact Shadow
const ballMatNormal = new THREE.MeshPhysicalMaterial({ map: tex.ball, color: '#ffffff', roughness: 0.16, clearcoat: 0.94, envMapIntensity: 1.0 });
const ballMatFire = new THREE.MeshPhysicalMaterial({ color: '#ffae28', emissive: '#ff4e14', emissiveIntensity: 1.65, roughness: 0.12 });
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 26, 20), ballMatNormal);
ballMesh.castShadow = true;
rooftop.root.add(ballMesh);

const ballShadow = new THREE.Mesh(
  new THREE.CircleGeometry(BALL_R * 1.45, 20),
  new THREE.MeshBasicMaterial({ map: tex.glow, color: '#08323e', transparent: true, opacity: 0.38, depthWrite: false })
);
ballShadow.rotation.x = -Math.PI / 2;
ballShadow.position.y = TABLE_Y + 0.012;
rooftop.root.add(ballShadow);

// -------- CAMERA & GAME STATE --------
const cam = {
  sideAngle: 0,
  targetAngle: 0,
  dist: 9.8,
  height: 4.85,
  shake: 0,
  zoom: 0,
  focus: new THREE.Vector3(),
};

const state = {
  mode: 'ai',
  turn: 0,
  shotStyle: 'lob',
  phase: 'aim',
  score: 0,
  displayScore: 0,
  streak: [0, 0],
  bestStreak: 0,
  sinks: 0,
  swats: 0,
  bounceSinks: 0,
  goldSunk: false,
  hitStop: 0,
  ballSquash: 0,
  fx: { fire: 0, splash: 0, gold: 0 },
  ball: {
    pos: new THREE.Vector3(0, 1.35, 4.35),
    vel: new THREE.Vector3(),
    bounces: 0,
    age: 0,
    rimHit: false,
    swattable: false,
    swatted: false,
    sunk: false,
  },
  drag: { active: false, id: null, x0: 0, y0: 0, cx: 0, cy: 0, launchVel: new THREE.Vector3() },
  aiTimer: null,
  resultAnim: { active: false, cur: 0, target: 0 },
  victoryFw: { left: 0, timer: 0 },
  starTimers: [],
};

const tmpV = new THREE.Vector3();
const popups = [];
const flyingStars = [];
const screenBursts = [];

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

// -------- EXTREME JUICE & REWARD UI HELPERS --------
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
    y: Math.max(124, Math.min(stageH - 124, p.y)),
    vy: -52,
    text,
    color,
    scale,
    life: 0,
    ttl: 1.05,
  });
}

function addScreenBurst(wx, wy, wz, color = '#ffe04d', maxR = 76) {
  const p = worldToScreen(wx, wy, wz);
  screenBursts.push({ x: p.x, y: p.y, color, maxR, t: 0 });
}

function spawnFlyingStars(wx, wy, wz, count = 10) {
  const start = worldToScreen(wx, wy, wz);
  const sRect = scorePill.getBoundingClientRect();
  const stRect = stageEl.getBoundingClientRect();
  const tx = sRect.left - stRect.left + sRect.width * 0.42;
  const ty = sRect.top - stRect.top + sRect.height * 0.5;
  for (let i = 0; i < count; i++) {
    flyingStars.push({
      x0: start.x + (Math.random() - 0.5) * 42,
      y0: start.y + (Math.random() - 0.5) * 26,
      cx: start.x + (Math.random() - 0.5) * 165,
      cy: Math.min(start.y, ty) - 42 - Math.random() * 68,
      tx,
      ty,
      t: -i * 0.036,
      dur: 0.48 + Math.random() * 0.14,
      idx: i,
    });
  }
}

function showRewardMedal(icon, title, sub, pts = '', cls = 'gold') {
  const el = document.createElement('div');
  el.className = `reward-medal ${cls}`;
  el.innerHTML =
    `<span class="rm-ico">${icon}</span>` +
    `<span class="rm-body"><span class="rm-title">${title}</span><span class="rm-sub">${sub}</span></span>` +
    (pts ? `<span class="rm-pts">${pts}</span>` : '');
  rewardLayer.appendChild(el);
  while (rewardLayer.children.length > 2) rewardLayer.removeChild(rewardLayer.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1850);
}

let calloutTimer = null;
function showCallout(text, cls = 'gold') {
  calloutEl.textContent = text;
  calloutEl.className = cls;
  void calloutEl.offsetWidth;
  if (calloutTimer) clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => calloutEl.classList.add('hidden'), 1060);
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
  state.ball.rimHit = false;
  state.ball.swattable = false;
  state.ball.swatted = false;
  state.ball.sunk = false;
  state.ballSquash = 0;
  rooftop.ballTrail.clear();
  ballMesh.visible = true;
  ballMesh.scale.setScalar(1);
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

  const activeStreak = state.mode === '2p' ? state.streak[state.turn] : state.streak[0];
  const onFireNow = activeStreak >= 2;
  fireTag.classList.toggle('hidden', !onFireNow);
  audio.setFireMode(onFireNow);

  feverPip1.classList.toggle('lit', activeStreak >= 1);
  feverPip2.classList.toggle('lit', activeStreak >= 2);
  feverBar.classList.toggle('warming', activeStreak === 1);
  feverBar.classList.toggle('on-fire', activeStreak >= 2);
  if (activeStreak >= 2) {
    feverLabel.textContent = `🔥 ON FIRE (${activeStreak}×)! CLEARS 2 CUPS + EXTRA SHOT!`;
  } else if (activeStreak === 1) {
    feverLabel.textContent = '1/2 HEATING UP — SINK 1 MORE FOR FIREBALL!';
  } else {
    feverLabel.textContent = 'SINK 2 IN A ROW FOR 🔥 FIREBALL!';
  }

  shotBtns.forEach((b) => b.classList.toggle('active', b.dataset.shot === state.shotStyle));
}

// -------- TRAJECTORY PREVIEW & BALLISTICS --------
function computeLaunchVelFromDrag(dxPx, dyPx) {
  const pullY = Math.max(18, Math.min(220, dyPx));
  const power = (pullY - 18) / 182;
  const dirZ = -getShooterSign();
  const dirX = getShooterSign();
  const aimX = THREE.MathUtils.clamp((-dxPx / 135) * 2.55, -2.6, 2.6) * dirX;

  if (state.shotStyle === 'bounce') {
    const speedZ = (5.4 + power * 4.4) * dirZ;
    const speedY = 2.0 + power * 1.1;
    const speedX = aimX * 0.92;
    return new THREE.Vector3(speedX, speedY, speedZ);
  }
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
  state.starTimers.forEach((id) => clearTimeout(id));
  state.starTimers.length = 0;

  cups.reset();
  rooftop.ballTrail.clear();
  popups.length = 0;
  flyingStars.length = 0;
  screenBursts.length = 0;
  rewardLayer.innerHTML = '';
  calloutEl.classList.add('hidden');
  resultPanel.classList.add('hidden');
  scorePill.classList.remove('bump');
  resultStars.forEach((el) => el.classList.remove('lit'));
  rooftop.updatePreview(false);

  state.turn = 0;
  state.phase = 'aim';
  state.score = 0;
  state.displayScore = 0;
  state.streak = [0, 0];
  state.bestStreak = 0;
  state.sinks = 0;
  state.swats = 0;
  state.bounceSinks = 0;
  state.goldSunk = false;
  state.hitStop = 0;
  state.fx.fire = 0;
  state.fx.splash = 0;
  state.fx.gold = 0;
  state.resultAnim.active = false;
  state.victoryFw.left = 0;
  cam.targetAngle = 0;
  cam.sideAngle = 0;
  cam.zoom = 0;

  scoreVal.textContent = '0';
  placeBallAtTee();
  setCoach('DRAG DOWN & RELEASE TO SINK CUPS!');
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
    const who = state.mode === '2p' ? `P${state.turn + 1}` : (isOnFire(0) ? '🔥 FIREBALL' : 'YOUR SHOT');
    setCoach(`${who}: DRAG DOWN — BOUNCE CLEARS 2 CUPS!`);
  }
}

function finishMatch(winnerIdx) {
  state.phase = 'ended';
  ballMesh.visible = false;
  rooftop.ballTrail.clear();
  swatBtn.classList.add('hidden');
  rooftop.updatePreview(false);

  const playerWon = state.mode === 'ai' ? winnerIdx === 0 : true;
  audio.victory(playerWon);
  rooftop.burstConfetti(new THREE.Vector3(0, 1.6, -1.2), 115);

  if (playerWon) {
    state.score += 1000;
    state.fx.gold = 0.9;
    state.victoryFw.left = 4;
    state.victoryFw.timer = 0.05;
  }

  // Dynamic 1–3 Star Rating + MVP Title Ribbon!
  const starsEarned = playerWon
    ? ((state.bestStreak >= 2 || state.bounceSinks >= 1 || state.swats >= 1 || state.goldSunk || state.score >= 2500) ? 3 : 2)
    : (state.sinks >= 3 ? 2 : 1);

  let mvpTitle = '🎯 ROOFTOP SHARPSHOOTER';
  if (!playerWon) mvpTitle = '🏓 READY FOR REMATCH';
  else if (state.swats >= 1) mvpTitle = '✋ SWAT BLOCK KING';
  else if (state.bounceSinks >= 1) mvpTitle = '⚡ BOUNCE ×2 MASTER';
  else if (state.bestStreak >= 3) mvpTitle = '🔥 UNSTOPPABLE LEGEND';
  else if (state.goldSunk) mvpTitle = '⭐ GOLDEN CUP HUNTER';

  if (state.mode === 'ai') {
    resultEmblem.textContent = playerWon ? '🏆' : '🥤';
    resultTitle.textContent = playerWon ? 'ROOFTOP CHAMP!' : 'ALEX WINS!';
    resultSub.textContent = playerWon ? 'ALL 6 RED CUPS CLEARED · +1000 BONUS!' : 'TRY BOUNCE ×2 OR SWAT ALEX ON REMATCH!';
  } else {
    resultEmblem.textContent = '🏆';
    resultTitle.textContent = `PLAYER ${winnerIdx + 1} WINS!`;
    resultSub.textContent = `PLAYER ${winnerIdx + 1} CLEARED EVERY CUP ON THE TABLE!`;
  }

  resultMvp.textContent = mvpTitle;
  resSinks.textContent = String(state.sinks);
  resSwats.textContent = String(state.swats);
  resScore.textContent = '0';
  state.resultAnim = { active: true, cur: 0, target: state.score };

  resultStars.forEach((el) => el.classList.remove('lit'));
  resultPanel.classList.remove('hidden');

  for (let i = 0; i < starsEarned; i++) {
    const tid = setTimeout(() => {
      resultStars[i].classList.add('lit');
      audio.starStamp(i);
    }, 260 + i * 240);
    state.starTimers.push(tid);
  }
}

// -------- CUP SINK & SWAT BLOCK RESOLUTION --------
function handleCupSink(cup) {
  state.ball.sunk = true;
  ballMesh.visible = false;
  rooftop.ballTrail.clear();
  swatBtn.classList.add('hidden');

  const actor = state.turn;
  const isHuman = state.mode === '2p' || actor === 0;
  const wasBounce = state.ball.bounces >= 1;
  const wasRim = state.ball.rimHit;
  const wasFire = isOnFire(actor);
  const sinkPos = new THREE.Vector3(cup.x, CUP_H + 0.12, cup.z);

  const isJackpot = cup.isGold || wasBounce || wasFire || wasRim;
  state.hitStop = isJackpot ? 0.054 : 0.036;
  cam.zoom = isJackpot ? 1.15 : 0.62;
  cam.focus.copy(sinkPos);
  cam.shake = Math.max(cam.shake, isJackpot ? 0.38 : 0.20);

  cups.popCup(cup);
  rooftop.spawnCupSplash(sinkPos, cup.isGold ? '#ffe45e' : (cup.side === 'enemy' ? '#ffd94a' : '#ff6e96'), isJackpot);
  addScreenBurst(sinkPos.x, sinkPos.y, sinkPos.z, cup.isGold ? '#ffe04d' : (wasBounce ? '#ffae24' : '#74f8ff'), isJackpot ? 94 : 62);

  state.streak[actor]++;
  if (isHuman) state.bestStreak = Math.max(state.bestStreak, state.streak[actor]);
  audio.cupSplash(state.streak[actor], isJackpot);
  state.fx.splash = 0.78;

  // REAL PARTY RULE: BOUNCE SHOT OR FIREBALL CLEARS A 2ND NEIGHBOR CUP!!
  let extraCleared = 0;
  if (wasBounce || wasFire) {
    const neighbor = cups.getNearestAlive(cup.side, cup.x, cup.z, cup);
    if (neighbor) {
      extraCleared = 1;
      cups.popCup(neighbor);
      const nPos = new THREE.Vector3(neighbor.x, CUP_H + 0.12, neighbor.z);
      rooftop.spawnCupSplash(nPos, '#ffe45e', true);
      addScreenBurst(nPos.x, nPos.y, nPos.z, '#ffe45e', 72);
    }
  }

  let keepTurn = false;
  if (isHuman) {
    state.sinks += 1 + extraCleared;
    if (wasBounce) state.bounceSinks++;
    if (cup.isGold) state.goldSunk = true;

    const base = cup.isGold ? 600 : wasBounce ? 500 : wasRim ? 450 : 250;
    const pts = base + extraCleared * 250 + (state.streak[actor] >= 2 ? 150 : 0);
    state.score += pts;

    spawnFlyingStars(sinkPos.x, sinkPos.y, sinkPos.z, isJackpot ? 15 : 9);
    const label = cup.isGold ? 'GOLD CUP!!' : wasBounce ? 'BOUNCE ×2!!' : wasRim ? 'RIM-IN!!' : wasFire ? 'FIRE SPLASH!!' : 'SPLASH!';
    addPopup(sinkPos.x, sinkPos.y + 0.45, sinkPos.z, `${label} +${pts}`, cup.isGold || wasBounce ? '#ffe45e' : '#ffffff', isJackpot ? 1.24 : 1.06);

    // Celebratory 3D Aerial Rooftop Firework on every big shot!
    if (isJackpot || state.streak[actor] >= 2) {
      state.fx.gold = 0.85;
      rooftop.spawnRooftopFirework(THREE.MathUtils.clamp(sinkPos.x * 1.6, -3.2, 3.2), 3.3 + Math.random() * 0.9, -10.2);
      audio.fireworkPop();
    }

    if (cup.isGold) {
      keepTurn = true;
      state.fx.fire = 0.85;
      showCallout('GOLDEN CUP!!', 'gold');
      showRewardMedal('⭐', 'GOLDEN STAR JACKPOT!', 'BONUS SHOT EARNED', `+${pts}`, 'gold');
    } else if (wasBounce) {
      showCallout('BOUNCE ×2!!', 'gold');
      showRewardMedal('⚡', 'DOUBLE BOUNCE CLEAR!', extraCleared ? '2 CUPS WIPED AT ONCE' : 'TRICK BOUNCE SINK', `+${pts}`, 'gold');
    } else if (wasRim) {
      showCallout('TRICK RIM-IN!!', 'gold');
      showRewardMedal('🎩', 'LUCKY RIM BOUNCE!', 'CORKSCREW DROP-IN', `+${pts}`, 'trick');
    } else if (state.streak[actor] === 2) {
      keepTurn = true;
      state.fx.fire = 0.9;
      showCallout('ON FIRE!!', 'gold');
      showRewardMedal('🔥', 'HEATING UP — 2 IN A ROW!', 'FIREBALL ACTIVE + SHOOT AGAIN', `+${pts}`, 'fire');
    } else if (state.streak[actor] >= 3) {
      keepTurn = true;
      state.fx.fire = 1.0;
      showCallout('UNSTOPPABLE!!', 'gold');
      showRewardMedal('👑', `${state.streak[actor]}× ROOFTOP STREAK!`, 'CLEARING 2 CUPS PER SHOT', `+${pts}`, 'fire');
    } else {
      showCallout('SPLASH!!', 'cyan');
    }
  } else {
    addPopup(sinkPos.x, sinkPos.y + 0.45, sinkPos.z, wasBounce ? 'ALEX: BOUNCE ×2!' : 'ALEX SANK ONE!', '#ff8494', 1.05);
    showCallout(wasBounce ? 'ALEX BOUNCE!' : 'ALEX SCORES!', 'red');
  }

  updateUI();
  setTimeout(() => handOverTurn(keepTurn), 1080);
}

function attemptSwatBlock() {
  if (state.phase !== 'flying' || state.turn !== 1 || state.mode !== 'ai') return;
  if (!state.ball.swattable || state.ball.swatted) return;
  state.ball.swatted = true;
  state.ball.swattable = false;
  swatBtn.classList.add('hidden');

  state.ball.vel.set((Math.random() < 0.5 ? -1 : 1) * 10.2, 6.8, -9.2);
  state.swats++;
  state.score += 400;
  state.streak[1] = 0;
  state.hitStop = 0.056;
  cam.shake = 0.42;
  state.fx.splash = 0.95;
  audio.swatBlock();

  rooftop.spawnShockwave3D(state.ball.pos, '#54f0ff', 3.4);
  rooftop.spawnBounceImpact(state.ball.pos.x, state.ball.pos.z, '#54f0ff');
  addScreenBurst(state.ball.pos.x, state.ball.pos.y, state.ball.pos.z, '#54f0ff', 98);
  spawnFlyingStars(state.ball.pos.x, state.ball.pos.y, state.ball.pos.z, 13);
  addPopup(state.ball.pos.x, state.ball.pos.y + 0.5, state.ball.pos.z, 'DENIED!! +400', '#74f8ff', 1.28);
  showCallout('SWAT BLOCK!!', 'cyan');
  showRewardMedal('✋', 'SWAT DENIED!', 'BOUNCE SHOT SENT FLYING', '+400', 'swat');
  updateUI();
}

// -------- EXPRESSIVE RIVAL AI ("ALEX") --------
function startAlexAITurn() {
  state.phase = 'aiThink';
  setCoach('ALEX IS AIMING — WATCH TO SWAT A BOUNCE!');
  updateUI();

  state.aiTimer = setTimeout(() => {
    const targets = cups.getAliveCups('player');
    if (!targets.length) { finishMatch(1); return; }
    const pick = targets[Math.floor(Math.random() * targets.length)];
    const tryBounce = Math.random() < 0.58;
    const missOffset = Math.random() < 0.45 ? (Math.random() < 0.5 ? -0.45 : 0.45) : (Math.random() - 0.5) * 0.16;
    const tx = pick.x + missOffset;
    const tz = pick.z + (Math.random() - 0.5) * 0.14;
    const start = state.ball.pos;

    let vel;
    if (tryBounce) {
      const t1 = 0.48;
      const bx = (start.x + tx) * 0.5;
      const bz = -0.35;
      const vx = (bx - start.x) / t1;
      const vz = (bz - start.z) / t1;
      const vy = (TABLE_Y + BALL_R - start.y - 0.5 * GRAVITY * t1 * t1) / t1;
      vel = new THREE.Vector3(vx, vy, vz);
      setCoach('⚡ BOUNCE INCOMING — TAP TO SWAT IT!!');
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
  }, 850);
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
      ? '⚡ BOUNCE ×2: BOUNCE TABLE TO CLEAR 2 CUPS!'
      : '🎯 DIRECT ARC: DRAG DOWN TO SWISH A CUP!');
  });
});

modeBtn.addEventListener('click', () => {
  audio.ensure();
  state.mode = state.mode === 'ai' ? '2p' : 'ai';
  modeLabel.textContent = state.mode === 'ai' ? 'VS AI' : '2P PARTY';
  modeBtn.classList.toggle('p2', state.mode === '2p');
  resetMatch();
  showRewardMedal(
    state.mode === '2p' ? '🎉' : '🏓',
    state.mode === '2p' ? '2P PASS & PLAY!' : 'VS ALEX AI DUEL!',
    state.mode === '2p' ? 'CAMERA ROTATES EVERY TURN' : 'SWAT ALEX BOUNCE SHOTS',
    '',
    'gold'
  );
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

  // Crisp pull-back elastic drag cue
  if (state.drag.active) {
    const rect = stageEl.getBoundingClientRect();
    const x0 = state.drag.x0 - rect.left;
    const y0 = state.drag.y0 - rect.top;
    const cx = state.drag.cx - rect.left;
    const cy = state.drag.cy - rect.top;
    if (Math.hypot(cx - x0, cy - y0) > 10) {
      fxCtx.save();
      fxCtx.strokeStyle = state.shotStyle === 'bounce' ? 'rgba(255, 198, 42, 0.92)' : 'rgba(255, 255, 255, 0.92)';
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

  // Radiant expanding 2D impact bursts on cup sinks & SWATs!
  for (let i = screenBursts.length - 1; i >= 0; i--) {
    const b = screenBursts[i];
    b.t += dt * 2.6;
    if (b.t >= 1) { screenBursts.splice(i, 1); continue; }
    const ease = 1 - Math.pow(1 - b.t, 3);
    const r = 10 + ease * b.maxR;
    fxCtx.save();
    fxCtx.globalAlpha = (1 - b.t) * 0.85;
    fxCtx.strokeStyle = b.color;
    fxCtx.lineWidth = (1 - b.t) * 7 + 1.5;
    fxCtx.beginPath();
    fxCtx.arc(b.x, b.y, r, 0, Math.PI * 2);
    fxCtx.stroke();
    fxCtx.restore();
  }

  // Flying golden stars with sparkling tails into score pill!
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
      clearTimeout(scorePill._bt);
      scorePill._bt = setTimeout(() => scorePill.classList.remove('bump'), 230);
      continue;
    }
    const u = 1 - s.t;
    const x = u * u * s.x0 + 2 * u * s.t * s.cx + s.t * s.t * s.tx;
    const y = u * u * s.y0 + 2 * u * s.t * s.cy + s.t * s.t * s.ty;
    fxCtx.save();
    fxCtx.translate(x, y);
    fxCtx.rotate(s.t * 7);
    const sc = 0.85 + Math.sin(s.t * Math.PI) * 0.42;
    fxCtx.scale(sc, sc);
    fxCtx.fillStyle = '#ffe24d';
    fxCtx.strokeStyle = '#142b40';
    fxCtx.lineWidth = 2.2;
    fxCtx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 9 : 4.2;
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      if (k === 0) fxCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else fxCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    fxCtx.closePath();
    fxCtx.fill();
    fxCtx.stroke();
    fxCtx.restore();
  }

  // Crisp navy-stroked floating score popups
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life += dt;
    if (p.life >= p.ttl) { popups.splice(i, 1); continue; }
    const k = p.life / p.ttl;
    p.y += p.vy * dt * (1 - k * 0.55);
    const alpha = k > 0.72 ? (1 - k) / 0.28 : 1;
    const pop = k < 0.16 ? 0.68 + (k / 0.16) * 0.44 : 1.0;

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
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Crisp Hit-Stop Impact Freeze-Frame!
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - rawDt);
    postfx.render(scene, camera, state.fx, reducedMotion);
    draw2DOverlay(rawDt * 0.25);
    return;
  }

  const dt = rawDt;
  totalTime += dt;

  state.fx.fire = Math.max(0, state.fx.fire - dt * 1.0);
  state.fx.splash = Math.max(0, state.fx.splash - dt * 1.65);
  state.fx.gold = Math.max(0, state.fx.gold - dt * 1.15);
  cam.shake = Math.max(0, cam.shake - dt * 1.75);
  cam.zoom = Math.max(0, cam.zoom - dt * 1.85);
  state.ballSquash = Math.max(0, state.ballSquash - dt * 7.5);

  if (state.displayScore < state.score) {
    state.displayScore = Math.min(state.score, state.displayScore + Math.max(14, Math.ceil((state.score - state.displayScore) * dt * 13)));
    scoreVal.textContent = String(state.displayScore);
  }

  if (state.resultAnim.active) {
    const r = state.resultAnim;
    r.cur = Math.min(r.target, r.cur + Math.max(24, Math.ceil((r.target - r.cur) * dt * 7.5)));
    resScore.textContent = String(r.cur);
    if (r.cur >= r.target) r.active = false;
  }

  // Victory Aerial Fireworks Show over the Santorini Coastal Sky!
  if (state.victoryFw.left > 0) {
    state.victoryFw.timer -= dt;
    if (state.victoryFw.timer <= 0) {
      state.victoryFw.left--;
      state.victoryFw.timer = 0.42;
      const fx = (Math.random() - 0.5) * 6.8;
      const fy = 3.2 + Math.random() * 1.8;
      rooftop.spawnRooftopFirework(fx, fy, -10.5);
    }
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

      const onTable = Math.abs(b.pos.x) < TABLE_W * 0.5 && Math.abs(b.pos.z) < TABLE_L * 0.5;
      if (onTable && b.pos.y <= TABLE_Y + BALL_R && b.vel.y < 0) {
        b.pos.y = TABLE_Y + BALL_R;
        const speed = Math.abs(b.vel.y);
        b.vel.y = speed * 0.82;
        b.vel.x *= 0.96;
        b.vel.z *= 0.96;
        b.bounces++;
        state.ballSquash = 1.0;
        audio.pingPongBounce(Math.min(1, speed / 9));
        rooftop.spawnBounceImpact(b.pos.x, b.pos.z, b.bounces === 1 ? '#ffe45e' : '#ffffff');

        if (state.mode === 'ai' && state.turn === 1 && !b.swatted && b.bounces === 1) {
          b.swattable = true;
          swatBtn.classList.remove('hidden');
        }
      }

      const hit = cups.testBallCollision(b.pos, b.vel, BALL_R, targetSide);
      if (hit) {
        if (hit.type === 'sink') {
          handleCupSink(hit.cup);
          break;
        } else if (hit.type === 'rim') {
          b.rimHit = true;
          state.ballSquash = 0.7;
          cam.shake = Math.max(cam.shake, 0.10);
          audio.rimClack();
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2;
            rooftop.sparkPool.spawn(b.pos, new THREE.Vector3(Math.cos(a) * 1.8, 1.5, Math.sin(a) * 1.8), {
              ttl: 0.30, grav: -7, size0: 0.22, size1: 0.02, color: '#ffffff', alpha: 0.95,
            });
          }
        } else if (hit.type === 'wall') {
          state.ballSquash = 0.55;
          audio.pingPongBounce(0.5);
        }
      }
    }

    if (!b.sunk) {
      ballMesh.position.copy(b.pos);
      const sq = state.ballSquash;
      ballMesh.scale.set(1 + sq * 0.38, Math.max(0.62, 1 - sq * 0.36), 1 + sq * 0.38);
      ballMesh.rotation.x += b.vel.z * dt * 2.6;
      ballMesh.rotation.z -= b.vel.x * dt * 2.6;

      // Smooth Luminous 3D Ribbon Trail!
      const trailCol = b.swatted ? '#68f8ff' : (isOnFire(state.turn) ? '#ff7c24' : (b.bounces > 0 ? '#ffe45e' : '#ffffff'));
      rooftop.ballTrail.push(b.pos, trailCol);

      if (isOnFire(state.turn) && Math.random() < dt * 52) {
        rooftop.sparkPool.spawn(b.pos, new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.55, (Math.random() - 0.5) * 0.9), {
          ttl: 0.28, grav: 0.5, size0: 0.30, size1: 0.04, color: '#ff9628', alpha: 0.96,
        });
      }

      if (b.pos.y < -1.8 || b.age > 2.6 || Math.abs(b.pos.z) > 8.5 || Math.abs(b.pos.x) > 6.5) {
        b.sunk = true;
        ballMesh.visible = false;
        rooftop.ballTrail.clear();
        swatBtn.classList.add('hidden');
        if (!b.swatted) {
          state.streak[state.turn] = 0;
          updateUI();
          if (state.turn === 0 || state.mode === '2p') {
            addPopup(0, 1.2, -2.5 * getShooterSign(), 'SO CLOSE!', '#ffffff', 0.95);
          }
        }
        setTimeout(() => handOverTurn(false), 420);
      }
    }
  } else if (state.phase === 'aim') {
    ballMesh.scale.setScalar(1);
    ballMesh.position.set(0, 1.56 + Math.sin(totalTime * 3.8) * 0.045, getShooterSign() * 4.48);
    ballMesh.rotation.set(0.58, totalTime * 0.9, 0.32);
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
  rooftop.update(dt, camera);

  // Smooth Camera Orbit + Subtle Zoom Punch toward sunk cup + Shake!
  cam.sideAngle += (cam.targetAngle - cam.sideAngle) * Math.min(1, dt * 5.2);
  const sx = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.36 : 0;
  const sy = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 0.28 : 0;
  const zoomPull = cam.zoom * 0.65;
  const effDist = cam.dist - zoomPull;
  camera.position.set(
    Math.sin(cam.sideAngle) * effDist + sx + cam.focus.x * cam.zoom * 0.10,
    cam.height - zoomPull * 0.22 + sy,
    Math.cos(cam.sideAngle) * effDist
  );
  camera.lookAt(
    cam.focus.x * cam.zoom * 0.12,
    0.35 + cam.zoom * 0.06,
    -Math.cos(cam.sideAngle) * 0.85 + cam.focus.z * cam.zoom * 0.12
  );

  postfx.render(scene, camera, state.fx, reducedMotion);
  draw2DOverlay(dt);
}

resetMatch();
requestAnimationFrame(tick);

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// --- ЗВУКИ ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function playSound(t) {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(), now = audioCtx.currentTime;
  o.connect(g); g.connect(audioCtx.destination);
  if (t === 'shoot') { o.type = 'triangle'; o.frequency.setValueAtTime(520, now); o.frequency.exponentialRampToValueAtTime(140, now + 0.1); g.gain.setValueAtTime(0.1, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.1); o.start(now); o.stop(now + 0.1); }
  else if (t === 'jump') { o.type = 'square'; o.frequency.setValueAtTime(160, now); o.frequency.exponentialRampToValueAtTime(380, now + 0.13); g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.13); o.start(now); o.stop(now + 0.13); }
  else if (t === 'dash') { o.type = 'sawtooth'; o.frequency.setValueAtTime(280, now); o.frequency.exponentialRampToValueAtTime(70, now + 0.16); g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.16); o.start(now); o.stop(now + 0.16); }
}

// --- МИР И УПРАВЛЕНИЕ ---
const WORLD_W = 3200, GROUND_Y = 385, GRAVITY = 0.55;
let camX = 0, shake = 0;
const keys = {};
window.addEventListener('keydown', e => { keys[e.code] = true; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); });
window.addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('mousedown', e => { if (e.button === 0) keys.MouseL = true; if (e.button === 2) keys.MouseR = true; });
canvas.addEventListener('mouseup', e => { if (e.button === 0) keys.MouseL = false; if (e.button === 2) keys.MouseR = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// --- ОКРУЖЕНИЕ НОЧНОГО ЛЕСА ---
const stars = Array.from({length: 65}, () => ({x: Math.random()*800, y: Math.random()*240, s: Math.random()>0.7?2:1, a: Math.random()*0.6+0.3}));
const farTrees = Array.from({length: 42}, (_, i) => ({x: i*85 + Math.random()*30, w: 38+Math.random()*22, h: 190+Math.random()*85}));
const midTrees = Array.from({length: 34}, (_, i) => ({x: i*110 + Math.random()*40, w: 48+Math.random()*26, h: 240+Math.random()*95}));
const platforms = [
  {x: 260, y: 315, w: 120, h: 14, t: 'stone'}, {x: 450, y: 260, w: 140, h: 14, t: 'wood'},
  {x: 680, y: 300, w: 110, h: 14, t: 'stone'}, {x: 920, y: 320, w: 150, h: 14, t: 'wood'},
  {x: 1150, y: 255, w: 130, h: 14, t: 'stone'}, {x: 1420, y: 295, w: 160, h: 14, t: 'wood'},
  {x: 1700, y: 240, w: 140, h: 14, t: 'stone'}, {x: 1980, y: 310, w: 150, h: 14, t: 'wood'}
];
const campfires = [{x: 160, y: GROUND_Y}, {x: 840, y: GROUND_Y}, {x: 1620, y: GROUND_Y}, {x: 2450, y: GROUND_Y}];
const fireflies = Array.from({length: 45}, () => ({x: Math.random()*WORLD_W, y: 120+Math.random()*250, vx: (Math.random()-0.5)*0.4, vy: (Math.random()-0.5)*0.3, p: Math.random()*6, warm: Math.random()>0.65}));

// --- РЫЦАРЬ ---
const p = {x: 110, y: GROUND_Y-44, w: 26, h: 44, vx: 0, vy: 0, speed: 3.6, jump: -10.8, face: 1, ground: false, crouch: false, dashT: 0, dashCd: 0, shootCd: 0, anim: 0, hp: 4, maxHp: 4};
let bullets = [], parts = [];
function addParts(x, y, c, n = 8, sp = 2.5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random()*Math.PI*2, s = Math.random()*sp + 0.5;
    parts.push({x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s - 0.5, life: 1, dec: 0.03+Math.random()*0.03, sz: Math.random()>0.5?3:2, c});
  }
}

function shoot() {
  let dx = p.face, dy = 0;
  const u = keys.KeyW || keys.ArrowUp, d = keys.KeyS || keys.ArrowDown, l = keys.KeyA || keys.ArrowLeft, r = keys.KeyD || keys.ArrowRight;
  if (u && (l || r)) { dx = l ? -0.7 : 0.7; dy = -0.7; }
  else if (u) { dx = 0; dy = -1; }
  else if (d && !p.ground && (l || r)) { dx = l ? -0.7 : 0.7; dy = 0.7; }
  else if (d && !p.ground) { dx = 0; dy = 1; }
  const sx = p.x + p.w/2 + dx*14, sy = p.y + (p.crouch ? 26 : 18) + dy*10;
  bullets.push({x: sx, y: sy, vx: dx*9.5, vy: dy*9.5, life: 55});
  playSound('shoot'); shake = 2; addParts(sx, sy, '#ffb703', 4, 1.5);
}

function update() {
  if (shake > 0) shake *= 0.85;
  const l = keys.KeyA || keys.ArrowLeft, r = keys.KeyD || keys.ArrowRight, j = keys.Space || keys.KeyW || keys.ArrowUp;
  const d = keys.KeyS || keys.ArrowDown, sh = keys.KeyJ || keys.KeyZ || keys.MouseL, da = keys.ShiftLeft || keys.ShiftRight || keys.KeyK || keys.KeyX || keys.MouseR;

  if (p.dashCd > 0) p.dashCd--;
  if (p.shootCd > 0) p.shootCd--;

  if (da && p.dashCd === 0 && p.dashT === 0) {
    p.dashT = 11; p.dashCd = 36; p.vy = 0; playSound('dash');
    addParts(p.x + p.w/2, p.y + p.h/2, '#7fd8be', 10, 2.8);
  }

  if (p.dashT > 0) {
    p.dashT--; p.vx = p.face * 9.2;
    if (p.dashT % 2 === 0) addParts(p.x + p.w/2, p.y + p.h/2, '#4ea8de', 2, 0.8);
  } else {
    p.crouch = d && p.ground;
    if (l) { p.vx = -p.speed; p.face = -1; }
    else if (r) { p.vx = p.speed; p.face = 1; }
    else p.vx = 0;
    if (p.crouch) p.vx *= 0.4;
    if (j && p.ground) { p.vy = p.jump; p.ground = false; playSound('jump'); addParts(p.x + p.w/2, p.y + p.h, '#7fd8be', 6, 1.8); }
    p.vy += GRAVITY;
  }

  const prevBot = p.y + p.h;
  p.x = Math.max(10, Math.min(WORLD_W - p.w - 10, p.x + p.vx));
  p.y += p.vy;

  p.ground = false;
  if (p.vy >= 0 && !d) {
    for (const pl of platforms) {
      if (p.x + p.w - 4 > pl.x && p.x + 4 < pl.x + pl.w && prevBot <= pl.y + 6 && p.y + p.h >= pl.y) {
        p.y = pl.y - p.h; p.vy = 0; p.ground = true;
      }
    }
  }
  if (p.y + p.h >= GROUND_Y) { p.y = GROUND_Y - p.h; p.vy = 0; p.ground = true; }

  p.anim = (Math.abs(p.vx) > 0.2 && p.ground) ? p.anim + 0.22 : 0;
  if (sh && p.shootCd === 0) { shoot(); p.shootCd = 12; }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
    if (b.life <= 0) { addParts(b.x, b.y, '#ff7b00', 4, 1.2); bullets.splice(i, 1); }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const pt = parts[i]; pt.x += pt.vx; pt.y += pt.vy; pt.life -= pt.dec;
    if (pt.life <= 0) parts.splice(i, 1);
  }
  for (const f of fireflies) {
    f.x = (f.x + f.vx + WORLD_W) % WORLD_W;
    f.y += f.vy + Math.sin(Date.now()*0.003 + f.p)*0.15;
  }
  camX += (p.x - canvas.width * 0.35 - camX) * 0.12;
  camX = Math.max(0, Math.min(WORLD_W - canvas.width, camX));
}

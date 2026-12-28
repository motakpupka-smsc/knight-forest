const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function playSound(t) {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(), now = audioCtx.currentTime;
  o.connect(g); g.connect(audioCtx.destination);
  if (t === 'shoot') { o.type = 'triangle'; o.frequency.setValueAtTime(520, now); o.frequency.exponentialRampToValueAtTime(140, now + 0.1); g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.1); o.start(now); o.stop(now + 0.1); }
  else if (t === 'jump') { o.type = 'square'; o.frequency.setValueAtTime(160, now); o.frequency.exponentialRampToValueAtTime(380, now + 0.13); g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.13); o.start(now); o.stop(now + 0.13); }
  else if (t === 'dash') { o.type = 'sawtooth'; o.frequency.setValueAtTime(280, now); o.frequency.exponentialRampToValueAtTime(70, now + 0.16); g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.16); o.start(now); o.stop(now + 0.16); }
  else if (t === 'hit') { o.type = 'sawtooth'; o.frequency.setValueAtTime(140, now); o.frequency.exponentialRampToValueAtTime(45, now + 0.15); g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.15); o.start(now); o.stop(now + 0.15); }
  else if (t === 'parry') { o.type = 'sine'; o.frequency.setValueAtTime(440, now); o.frequency.exponentialRampToValueAtTime(880, now + 0.18); g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.18); o.start(now); o.stop(now + 0.18); }
}

const WORLD_W = 3200, GROUND_Y = 385, GRAVITY = 0.55;
let camX = 0, shake = 0, activeDialog = null, ePressed = false, jumpPressed = false;
const keys = {};

// Управление ПК (клавиатура и мышь)
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyE') ePressed = false;
  if (['Space','KeyW','ArrowUp'].includes(e.code)) jumpPressed = false;
});
canvas.addEventListener('mousedown', e => { if (e.button === 0) keys.MouseL = true; if (e.button === 2) keys.MouseR = true; });
canvas.addEventListener('mouseup', e => { if (e.button === 0) keys.MouseL = false; if (e.button === 2) keys.MouseR = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Управление Телефон (сенсорные кнопки)
document.querySelectorAll('.t-btn').forEach(btn => {
  const k = btn.dataset.key;
  btn.addEventListener('touchstart', e => { e.preventDefault(); keys[k] = true; }, {passive: false});
  btn.addEventListener('touchend', e => { e.preventDefault(); keys[k] = false; if (k==='KeyE') ePressed=false; if (k==='Space') jumpPressed=false; }, {passive: false});
  btn.addEventListener('touchcancel', e => { keys[k] = false; if (k==='KeyE') ePressed=false; if (k==='Space') jumpPressed=false; });
});

const stars = Array.from({length: 65}, () => ({x: Math.random()*800, y: Math.random()*240, s: Math.random()>0.7?2:1, a: Math.random()*0.6+0.3}));
const farTrees = Array.from({length: 42}, (_, i) => ({x: i*85 + Math.random()*30, w: 38+Math.random()*22, h: 190+Math.random()*85}));
const midTrees = Array.from({length: 34}, (_, i) => ({x: i*110 + Math.random()*40, w: 48+Math.random()*26, h: 240+Math.random()*95}));
const platforms = [
  {x: 260, y: 315, w: 120, h: 14, t: 'stone'}, {x: 450, y: 260, w: 140, h: 14, t: 'wood'},
  {x: 680, y: 300, w: 110, h: 14, t: 'stone'}, {x: 920, y: 320, w: 150, h: 14, t: 'wood'},
  {x: 1150, y: 255, w: 130, h: 14, t: 'stone'}, {x: 1420, y: 295, w: 160, h: 14, t: 'wood'},
  {x: 1700, y: 240, w: 140, h: 14, t: 'stone'}, {x: 1980, y: 310, w: 150, h: 14, t: 'wood'}
];
const campfires = [{x: 210, y: GROUND_Y}, {x: 1050, y: GROUND_Y}, {x: 1880, y: GROUND_Y}, {x: 2650, y: GROUND_Y}];
const fireflies = Array.from({length: 45}, () => ({x: Math.random()*WORLD_W, y: 120+Math.random()*250, vx: (Math.random()-0.5)*0.4, vy: (Math.random()-0.5)*0.3, p: Math.random()*6, warm: Math.random()>0.65}));

// --- NPC У КОСТРОВ ---
const npcs = [
  {x: 245, y: GROUND_Y - 40, name: 'Старый Лесничий', color: '#52796f', lines: [
    'Рыцарь: Приветствую, старик. Не проходил ли здесь воин в синем плаще?',
    'Лесничий: Твой товарищ? Видел его пару часов назад. Он спешил в глубь чащи...',
    'Лесничий: Будь осторожен, впереди проснулись лесные твари. Бей их рунами!'
  ]},
  {x: 1085, y: GROUND_Y - 40, name: 'Блуждающий Дух', color: '#7fd8be', lines: [
    'Рыцарь: Дух леса, подскажи — жив ли мой друг, что ушел вперед?',
    'Дух: Его след ведет к древнему алтарю на востоке. Он сражался храбро...',
    'Дух: Отбивай розовые сферы прыжком в воздухе — это вернет тебе силы!'
  ]},
  {x: 1915, y: GROUND_Y - 40, name: 'Раненый Разведчик', color: '#e07a5f', lines: [
    'Рыцарь: Держись, брат! Ты видел рыцаря с серебряным щитом?',
    'Разведчик: Он... он прорвался дальше к темным руинам, но там проснулся Древний Страж.',
    'Разведчик: Поторопись, он не выстоит в одиночку!'
  ]}
];

// --- ЛЕСНЫЕ ВРАГИ ---
let enemies = [], enemyShots = [];
function spawnEnemies() {
  const spots = '550,820,1320,1580,2150,2420,2850'.split(',').map(Number);
  enemies = spots.map((x, idx) => ({
    x, y: GROUND_Y - 42, w: 28, h: 42, startX: x,
    vx: idx % 2 === 0 ? 1.2 : -1.2, hp: 3, cd: 60 + idx * 15, flash: 0
  }));
}
spawnEnemies();

const p = {x: 110, y: GROUND_Y-44, w: 26, h: 44, vx: 0, vy: 0, speed: 3.6, jump: -10.8, face: 1, ground: false, crouch: false, dashT: 0, dashCd: 0, shootCd: 0, anim: 0, hp: 4, maxHp: 4, invuln: 0};
let bullets = [], parts = [];
function addParts(x, y, c, n = 8, sp = 2.5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random()*Math.PI*2, s = Math.random()*sp + 0.5;
    parts.push({x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s - 0.5, life: 1, dec: 0.03+Math.random()*0.03, sz: Math.random()>0.5?3:2, c});
  }
}

function hurtPlayer() {
  if (p.invuln > 0 || p.dashT > 0) return;
  p.hp--; p.invuln = 65; shake = 8; playSound('hit');
  addParts(p.x + p.w/2, p.y + p.h/2, '#ff2a55', 14, 3);
  if (p.hp <= 0) {
    p.hp = p.maxHp; p.x = 110; p.y = GROUND_Y - 44; p.vx = 0; p.vy = 0;
    enemyShots = []; spawnEnemies();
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
  if (p.invuln > 0) p.invuln--;

  // Обработка диалогов с NPC (клавиша E или кнопка E)
  if (keys.KeyE && !ePressed) {
    ePressed = true;
    if (activeDialog) {
      activeDialog.step++;
      if (activeDialog.step >= activeDialog.npc.lines.length) activeDialog = null;
    } else {
      const near = npcs.find(n => Math.abs((p.x + p.w/2) - (n.x + 12)) < 55);
      if (near) { activeDialog = {npc: near, step: 0}; p.vx = 0; }
    }
  }
  if (activeDialog) return;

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

    if (j && !jumpPressed) {
      jumpPressed = true;
      if (p.ground) {
        p.vy = p.jump; p.ground = false; playSound('jump');
        addParts(p.x + p.w/2, p.y + p.h, '#7fd8be', 6, 1.8);
      } else {
        // Парирование розовых сфер в воздухе (как в Cuphead)
        for (let i = enemyShots.length - 1; i >= 0; i--) {
          const s = enemyShots[i];
          if (s.pink && Math.hypot((p.x + p.w/2) - s.x, (p.y + p.h/2) - s.y) < 38) {
            enemyShots.splice(i, 1); p.vy = -10.5; p.hp = Math.min(p.maxHp, p.hp + 1);
            playSound('parry'); shake = 5; addParts(s.x, s.y, '#ff70a6', 14, 3);
            break;
          }
        }
      }
    }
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

  // Обновление снарядов игрока и попадания по врагам
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
    let hit = false;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const en = enemies[j];
      if (b.x > en.x && b.x < en.x + en.w && b.y > en.y && b.y < en.y + en.h) {
        en.hp--; en.flash = 6; hit = true; playSound('hit');
        addParts(b.x, b.y, '#ffb703', 6, 2);
        if (en.hp <= 0) { addParts(en.x + 14, en.y + 20, '#7fd8be', 14, 3); enemies.splice(j, 1); }
        break;
      }
    }
    if (hit || b.life <= 0) { if (!hit) addParts(b.x, b.y, '#ff7b00', 4, 1.2); bullets.splice(i, 1); }
  }

  // Обновление лесных врагов и их выстрелов
  for (const en of enemies) {
    if (en.flash > 0) en.flash--;
    en.x += en.vx;
    if (Math.abs(en.x - en.startX) > 75) en.vx *= -1;
    if (p.x + p.w > en.x && p.x < en.x + en.w && p.y + p.h > en.y && p.y < en.y + en.h) hurtPlayer();

    en.cd--;
    if (en.cd <= 0 && Math.abs(p.x - en.x) < 420) {
      en.cd = 115;
      const dir = p.x < en.x ? -1 : 1;
      enemyShots.push({x: en.x + 14, y: en.y + 18, vx: dir * 4.2, pink: Math.random() < 0.35, life: 130});
    }
  }

  for (let i = enemyShots.length - 1; i >= 0; i--) {
    const s = enemyShots[i]; s.x += s.vx; s.life--;
    if (Math.hypot((p.x + p.w/2) - s.x, (p.y + p.h/2) - s.y) < 16) { hurtPlayer(); enemyShots.splice(i, 1); continue; }
    if (s.life <= 0) enemyShots.splice(i, 1);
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

function drawPine(x, y, w, h, c) {
  ctx.fillStyle = c;
  for (let i = 0; i < 4; i++) {
    const ty = y - h*(0.25 + i*0.2), tw = w*(1 - i*0.18), th = h*0.35;
    ctx.beginPath(); ctx.moveTo(x, ty - th); ctx.lineTo(x - tw/2, ty); ctx.lineTo(x + tw/2, ty); ctx.fill();
  }
  ctx.fillRect(x - w*0.08, y - h*0.25, w*0.16, h*0.25);
}

function drawKnight(x, y) {
  if (p.invuln > 0 && Math.floor(p.invuln / 4) % 2 === 0) return;
  const px = Math.round(x), py = Math.round(y), bob = (p.ground && Math.abs(p.vx) > 0.2) ? Math.round(Math.sin(p.anim)*2) : 0, cr = p.crouch ? 10 : 0;
  ctx.save(); ctx.translate(px + p.w/2, py + cr); ctx.scale(p.face, 1);
  const wave = Math.sin(Date.now()*0.012)*3;
  ctx.fillStyle = '#1b4965'; ctx.fillRect(-13, 12+bob, 10, 22-cr); ctx.fillRect(-16, 18+bob+wave, 6, 14-cr);
  const leg = p.ground ? Math.round(Math.sin(p.anim)*4) : 3;
  ctx.fillStyle = '#2b2d42'; ctx.fillRect(-6+leg, 30-cr, 5, 14); ctx.fillRect(2-leg, 30-cr, 5, 14);
  ctx.fillStyle = '#8d99ae'; ctx.fillRect(-8, 13+bob, 16, 18-cr);
  ctx.fillStyle = '#edf2f4'; ctx.fillRect(-4, 15+bob, 6, 10-cr);
  ctx.fillStyle = '#adb5bd'; ctx.fillRect(-9, -2+bob, 18, 16);
  ctx.fillStyle = '#edf2f4'; ctx.fillRect(-7, bob, 10, 4);
  ctx.fillStyle = '#e0fbfc'; ctx.fillRect(-11, -6+bob, 3, 6); ctx.fillRect(6, -6+bob, 3, 6);
  ctx.fillStyle = '#ffb703'; ctx.fillRect(1, 5+bob, 7, 3);
  ctx.fillStyle = '#ff7b00'; ctx.fillRect(8, 18+bob, 14, 3);
  ctx.fillStyle = '#ffb703'; ctx.fillRect(6, 15+bob, 3, 9);
  ctx.restore();
}

function draw() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#040c10'); sky.addColorStop(0.55, '#091e26'); sky.addColorStop(1, '#12353b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const s of stars) { ctx.fillStyle = `rgba(216,243,220,${s.a})`; ctx.fillRect(s.x, s.y, s.s, s.s); }
  const mx = 620 - camX*0.04;
  ctx.beginPath(); ctx.arc(mx, 95, 68, 0, Math.PI*2); ctx.fillStyle = 'rgba(127,216,190,0.08)'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx, 95, 38, 0, Math.PI*2); ctx.fillStyle = '#d8f3dc'; ctx.fill();

  ctx.fillStyle = '#081920';
  for (let i = 0; i < 8; i++) { const gx = i*240 - (camX*0.1)%240; ctx.beginPath(); ctx.moveTo(gx-120, GROUND_Y); ctx.lineTo(gx+60, 170); ctx.lineTo(gx+240, GROUND_Y); ctx.fill(); }
  for (const t of farTrees) { const tx = t.x - camX*0.25; if (tx > -100 && tx < 900) drawPine(tx, GROUND_Y, t.w, t.h, '#0b252c'); }
  for (const t of midTrees) { const tx = t.x - camX*0.5; if (tx > -120 && tx < 920) drawPine(tx, GROUND_Y, t.w, t.h, '#0f333a'); }

  ctx.fillStyle = 'rgba(127,216,190,0.09)'; ctx.fillRect(0, GROUND_Y-55, canvas.width, 55);

  ctx.save();
  ctx.translate(-Math.round(camX) + (shake>0.3?(Math.random()-0.5)*shake:0), shake>0.3?(Math.random()-0.5)*shake:0);

  for (const cf of campfires) {
    const g = ctx.createRadialGradient(cf.x, cf.y-12, 4, cf.x, cf.y-12, 75);
    g.addColorStop(0, 'rgba(255,123,0,0.28)'); g.addColorStop(1, 'rgba(255,123,0,0)');
    ctx.fillStyle = g; ctx.fillRect(cf.x-75, cf.y-85, 150, 85);
    ctx.fillStyle = '#3d251e'; ctx.fillRect(cf.x-12, cf.y-5, 24, 5);
    const fl = Math.sin(Date.now()*0.02 + cf.x)*3;
    ctx.fillStyle = '#ff7b00'; ctx.fillRect(cf.x-7, cf.y-16-fl, 14, 11+fl);
    ctx.fillStyle = '#ffb703'; ctx.fillRect(cf.x-4, cf.y-12-fl*0.6, 8, 7);
  }

  for (const pl of platforms) {
    ctx.fillStyle = pl.t === 'stone' ? '#2b4141' : '#3d2b1f'; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = pl.t === 'stone' ? '#52796f' : '#583e2e'; ctx.fillRect(pl.x, pl.y, pl.w, 4);
  }

  ctx.fillStyle = '#061216'; ctx.fillRect(0, GROUND_Y, WORLD_W, canvas.height - GROUND_Y);
  ctx.fillStyle = '#1b4332'; ctx.fillRect(0, GROUND_Y, WORLD_W, 6);

  // Отрисовка NPC (путников у костров)
  for (const n of npcs) {
    ctx.fillStyle = n.color; ctx.fillRect(n.x, n.y + 12, 22, 28);
    ctx.fillStyle = '#d8f3dc'; ctx.fillRect(n.x + 4, n.y, 14, 12);
    ctx.fillStyle = '#ffb703'; ctx.fillRect(n.x + 6, n.y + 4, 3, 3); ctx.fillRect(n.x + 12, n.y + 4, 3, 3);
    if (Math.abs((p.x + p.w/2) - (n.x + 11)) < 55 && !activeDialog) {
      ctx.fillStyle = '#ffb703'; ctx.font = 'bold 12px monospace';
      ctx.fillText('[E] Спросить', n.x - 24, n.y - 10);
    }
  }

  // Отрисовка лесных врагов
  for (const en of enemies) {
    ctx.fillStyle = en.flash > 0 ? '#ffffff' : '#1b3a3a';
    ctx.fillRect(Math.round(en.x), Math.round(en.y), en.w, en.h);
    ctx.fillStyle = '#2d6a4f'; ctx.fillRect(Math.round(en.x + 4), Math.round(en.y - 5), 6, 5); ctx.fillRect(Math.round(en.x + 18), Math.round(en.y - 5), 6, 5);
    ctx.fillStyle = '#7fd8be'; ctx.fillRect(Math.round(en.x + 6), Math.round(en.y + 10), 4, 4); ctx.fillRect(Math.round(en.x + 18), Math.round(en.y + 10), 4, 4);
  }

  for (const s of enemyShots) {
    ctx.fillStyle = s.pink ? '#ff70a6' : '#7fd8be';
    ctx.beginPath(); ctx.arc(Math.round(s.x), Math.round(s.y), 6, 0, Math.PI*2); ctx.fill();
  }

  for (const f of fireflies) { ctx.fillStyle = f.warm ? '#ffb703' : '#7fd8be'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
  for (const b of bullets) {
    ctx.fillStyle = '#ff7b00'; ctx.fillRect(Math.round(b.x-6), Math.round(b.y-3), 12, 6);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(Math.round(b.x-3), Math.round(b.y-1), 6, 2);
  }
  for (const pt of parts) { ctx.globalAlpha = Math.max(0, pt.life); ctx.fillStyle = pt.c; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.sz, pt.sz); }
  ctx.globalAlpha = 1;

  drawKnight(p.x, p.y);
  ctx.restore();

  // HUD здоровья
  for (let i = 0; i < p.maxHp; i++) {
    ctx.fillStyle = i < p.hp ? '#ff7b00' : '#183d42'; ctx.fillRect(18 + i*24, 18, 16, 16);
    ctx.strokeStyle = '#ffb703'; ctx.strokeRect(18 + i*24, 18, 16, 16);
  }

  // Окно диалога с путником
  if (activeDialog) {
    ctx.fillStyle = 'rgba(4, 12, 16, 0.92)'; ctx.fillRect(40, 295, 720, 125);
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2; ctx.strokeRect(40, 295, 720, 125);
    ctx.fillStyle = '#ffb703'; ctx.font = 'bold 14px monospace';
    ctx.fillText(activeDialog.npc.name, 60, 320);
    ctx.fillStyle = '#d8f3dc'; ctx.font = '14px monospace';
    ctx.fillText(activeDialog.npc.lines[activeDialog.step], 60, 352);
    ctx.fillStyle = '#7fd8be'; ctx.font = '12px monospace';
    ctx.fillText('[Нажми E чтобы продолжить]', 540, 402);
  }
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();

'use strict';
/* ===== Kết xuất đồ họa ===== */
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const lightCv = document.createElement('canvas');
const lctx = lightCv.getContext('2d');
const amb = { a: 0, r: 10, g: 16, b: 42 };
const ambient = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  cv.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  G.cw = cv.width; G.ch = cv.height; G.dpr = dpr;
  lightCv.width = Math.max(1, Math.ceil(cv.width / 2));
  lightCv.height = Math.max(1, Math.ceil(cv.height / 2));
  G.cam.zoom = clamp(G.ch / 540, 0.9, 3.2);
}
window.addEventListener('resize', resize);

function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function shadow(g, x, y, rx, a = 0.3) { g.fillStyle = `rgba(0,0,0,${a})`; ell(g, x, y, rx, rx * 0.4); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), gg = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${gg},${b})`;
}

/* ----- Chân dung NPC trong hộp thoại ----- */
function drawNpcPortrait(canvas, id) {
  if (!canvas) return;
  const g = canvas.getContext('2d'), d = NPCS[id];
  if (!d) return;
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  // nền ánh sáng ấm phù hợp nhân vật
  const bg = g.createRadialGradient(w * 0.5, h * 0.38, 6, w * 0.5, h * 0.5, w * 0.7);
  bg.addColorStop(0, shade(d.body, 22)); bg.addColorStop(1, '#10121e');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h + 16); g.scale(2.35, 2.35);
  drawPerson(g, 0, 0, { flip: 1, body: d.body, hair: d.hair, hat: d.hat, beard: d.beard, apron: d.apron, cloak: d.cloak, accent: shade(d.body, -24), skin: '#e6bb94', walk: 0, moving: false, noShadow: true });
  g.restore();
  // viền tối dưới
  const vg = g.createLinearGradient(0, h - 18, 0, h);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,10,16,.75)');
  g.fillStyle = vg; g.fillRect(0, h - 18, w, 18);
}

/* ----- Nhân vật dạng người (chi tiết & rim light) ----- */
function drawPerson(g, x, y, o) {
  const f = o.flip || 1, wk = o.walk || 0, mvg = o.moving ? 1 : 0;
  const idleBreathe = mvg ? 0 : Math.sin(G.t * 3.2 + (o.seed || 0)) * 0.7;
  const bob = Math.abs(Math.sin(wk)) * 1.8 * mvg + idleBreathe;
  const l = Math.sin(wk) * 3.2 * mvg;
  g.save(); g.translate(x, y);
  if (!o.noShadow) shadow(g, 0, 1.5, 10.5, 0.34);
  g.translate(0, -bob);
  const col = (c) => (o.flash ? '#fff' : c);
  if (o.cape || o.cloak) {
    const cc = o.cape || o.cloak;
    const flutter = Math.sin(G.t * 5.2 + wk) * 2.2 * (mvg ? 1.5 : 0.7);
    g.fillStyle = col(cc);
    g.beginPath(); g.moveTo(-6, -21); g.lineTo(6, -21); g.lineTo(9 - f * 4 + flutter, -2); g.lineTo(-9 - f * 4 + flutter * 0.6, -2); g.closePath(); g.fill();
    g.fillStyle = col(shade(cc, -22));
    g.beginPath(); g.moveTo(-2, -21); g.lineTo(6, -21); g.lineTo(9 - f * 4 + flutter, -2); g.lineTo(0, -2); g.closePath(); g.fill();
  }
  // chân
  g.fillStyle = col(o.legs || '#3a2f2a');
  g.fillRect(-5 + l, -9, 4, 9); g.fillRect(1 - l, -9, 4, 9);
  g.fillStyle = col('#1e1916'); g.fillRect(-5 + l, -2.5, 4.6, 2.5); g.fillRect(1 - l, -2.5, 4.6, 2.5);
  // thân
  const bg = g.createLinearGradient(0, -22, 0, -8); bg.addColorStop(0, col(o.body)); bg.addColorStop(1, o.flash ? '#fff' : shade(o.body, -34));
  g.fillStyle = bg; g.beginPath(); g.roundRect(-7, -22, 14, 14, 3); g.fill();
  // đai lưng + khóa vàng
  g.fillStyle = col(shade(o.body, -48)); g.fillRect(-7, -12, 14, 2.4);
  if (!o.flash) { g.fillStyle = '#e8c15a'; g.fillRect(-1.5, -12.2, 3, 2.8); }
  if (o.apron) { g.fillStyle = col('#6b4524'); g.fillRect(-5, -18, 10, 10.5); }
  if (o.armor) {
    g.fillStyle = col('#c6ccd8');
    g.beginPath(); g.arc(-7.5, -20.5, 3.8, 0, TAU); g.arc(7.5, -20.5, 3.8, 0, TAU); g.fill();
    g.fillStyle = col('#eef2fa'); g.fillRect(-5, -19.5, 10, 2);
  }
  // tay
  g.fillStyle = col(o.skin || '#e8bf9a');
  g.beginPath(); g.arc(-8, -14 + l * 0.25, 2.6, 0, TAU); g.arc(8, -14 - l * 0.25, 2.6, 0, TAU); g.fill();
  // đầu
  g.fillStyle = col(o.skin || '#e8bf9a'); g.beginPath(); g.arc(0, -28, 6.7, 0, TAU); g.fill();
  if (o.beard) { g.fillStyle = col(o.hair); g.beginPath(); g.arc(0, -25, 6.3, 0, Math.PI); g.fill(); }
  g.fillStyle = col(o.hair || '#4a2f1a'); g.beginPath(); g.arc(0, -29.5, 7.1, Math.PI, 0); g.fill();
  if (o.hat === 'wizard') {
    g.fillStyle = col(o.accent || '#3a4fb0');
    g.beginPath(); g.moveTo(-10.5, -31); g.lineTo(10.5, -31); g.lineTo(2.5 * f, -49); g.closePath(); g.fill();
    g.fillRect(-10.5, -32.2, 21, 3.2);
    g.fillStyle = col('#ffd464'); g.fillRect(-10.5, -32.2, 21, 1.3);
  } else if (o.hat === 'hood') {
    g.fillStyle = col(o.accent || '#2a6a4a');
    g.beginPath(); g.arc(0, -29, 8.2, Math.PI * 0.92, Math.PI * 2.08); g.lineTo(5.5, -25.5); g.lineTo(-5.5, -25.5); g.fill();
  } else if (o.hat === 'cap') {
    g.fillStyle = col(o.accent || '#3a3a5a');
    g.beginPath(); g.arc(0, -30, 7.3, Math.PI, 0); g.fill();
    g.fillRect(f > 0 ? 0 : -9.5, -31.2, 9.5, 2.2);
  } else if (o.hat === 'helm') {
    g.fillStyle = col('#c8ced8'); g.beginPath(); g.arc(0, -29, 7.5, Math.PI, 0); g.fill();
    g.fillRect(-7.5, -29, 15, 3);
    g.fillStyle = col('#e85048');
    g.beginPath(); g.moveTo(-1, -36.5); g.quadraticCurveTo(-8.5 * f, -43, -10.5 * f, -33); g.lineTo(-3 * f, -34.5); g.fill();
  }
  // mắt (có chớp mắt nhẹ)
  const blink = !o.noShadow && (Math.sin(G.t * 0.9 + (o.seed || 0)) > 0.992);
  g.fillStyle = o.flash ? '#fff' : '#1a1410';
  if (blink) { g.fillRect(f * 1.2 - 1, -27.5, 2, 0.8); g.fillRect(f * 4.4 - 1, -27.5, 2, 0.8); }
  else { g.fillRect(f * 1.2 - 1, -28.6, 1.8, 2.4); g.fillRect(f * 4.4 - 1, -28.6, 1.8, 2.4); }

  // vũ khí (tô màu theo độ hiếm)
  const wt = o.wtint;
  g.translate(f * 8, -14);
  if (o.weapon === 'sword') {
    g.rotate(o.atk ? o.wang : (f > 0 ? -0.95 : Math.PI + 0.95));
    if (wt && wt !== '#c9ccd3' && !o.flash) { g.shadowColor = wt; g.shadowBlur = 9; }
    g.fillStyle = col(wt && wt !== '#c9ccd3' ? wt : '#dfe4ec');
    g.fillRect(2, -1.7, 23, 3.4);
    g.fillStyle = col('#fff'); g.fillRect(2, -1.7, 23, 1.1);
    g.beginPath(); g.moveTo(25, -1.7); g.lineTo(29, 0); g.lineTo(25, 1.7); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = col('#d8ad4c'); g.fillRect(0, -4.4, 3, 8.8);
    g.fillStyle = col('#5a3a1a'); g.fillRect(-5, -1.2, 5, 2.4);
  } else if (o.weapon === 'bow') {
    g.rotate(o.atk || o.aimed ? o.wang : (f > 0 ? 0.3 : Math.PI - 0.3));
    if (wt && wt !== '#c9ccd3' && !o.flash) { g.shadowColor = wt; g.shadowBlur = 8; }
    g.strokeStyle = col(wt && wt !== '#c9ccd3' ? wt : '#9a6532'); g.lineWidth = 2.6;
    g.beginPath(); g.arc(-2, 0, 13.5, -1.16, 1.16); g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(-2 + Math.cos(-1.16) * 13.5, Math.sin(-1.16) * 13.5);
    g.lineTo(o.atk ? -6 : -2 + Math.cos(1.16) * 13.5, o.atk ? 0 : Math.sin(1.16) * 13.5);
    g.lineTo(-2 + Math.cos(1.16) * 13.5, Math.sin(1.16) * 13.5);
    g.stroke();
  } else if (o.weapon === 'staff') {
    g.rotate(o.atk ? o.wang : (f > 0 ? -1.45 : Math.PI + 1.45));
    g.strokeStyle = col('#6e4c2a'); g.lineWidth = 2.7;
    g.beginPath(); g.moveTo(-8, 0); g.lineTo(26, 0); g.stroke();
    const orbCol = wt && wt !== '#c9ccd3' ? wt : (o.orb || '#72b8ff');
    g.shadowColor = orbCol; g.shadowBlur = 11;
    g.fillStyle = o.flash ? '#fff' : orbCol; g.beginPath(); g.arc(28.5, 0, 4.4, 0, TAU); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(27.2, -1.2, 1.6, 0, TAU); g.fill();
  }
  g.restore();
}

function drawHero(g, p) {
  const c = p.cls;
  const moving = !!(keys.w || keys.a || keys.s || keys.d || keys.arrowup || keys.arrowdown || keys.arrowleft || keys.arrowright || joy.x || joy.y) && p.roll <= 0;
  const o = {
    flip: p.flip, walk: p.walk, moving,
    flash: p.flash > 0 && Math.floor(p.flash * 40) % 2 === 0,
    atk: p.atkAnim > 0, wang: p.aim, aimed: mouse.down || btn.atk || keys.j,
    skin: '#ebc29c', wtint: weaponColor(p), seed: 1,
  };
  if (c === 'warrior') Object.assign(o, { body: '#943232', hair: '#3a2418', hat: 'helm', weapon: 'sword', armor: true, legs: '#282936', cape: '#6e1e20' });
  if (c === 'archer') Object.assign(o, { body: '#2e6d42', hair: '#6a4a2a', hat: 'hood', accent: '#204f2f', weapon: 'bow', legs: '#4a3a24', cape: '#1f4d2d' });
  if (c === 'mage') Object.assign(o, { body: '#3a50b8', hair: '#d2d8ff', hat: 'wizard', accent: '#26368a', weapon: 'staff', legs: '#28284a', orb: '#8ac0ff', cape: '#253282' });

  // vòng hào quang lửa khi bật Thiên Hỏa Trảm
  if (p.auraT > 0) {
    g.save();
    g.strokeStyle = `rgba(255,155,55,${0.48 + Math.sin(G.t * 10) * 0.2})`; g.lineWidth = 3;
    g.shadowColor = '#ff8a2a'; g.shadowBlur = 14;
    g.beginPath(); g.ellipse(p.x, p.y, 20 + Math.sin(G.t * 8) * 2, 10, 0, 0, TAU); g.stroke();
    g.restore();
  }
  g.save();
  if (p.roll > 0) {
    const u = 1 - p.roll / 0.3;
    g.translate(p.x, p.y - 12); g.rotate(u * TAU * p.flip); g.translate(-p.x, -(p.y - 12));
    g.globalAlpha = 0.88;
  }
  if (p.invuln > 0 && p.roll <= 0 && Math.floor(G.t * 20) % 2 === 0) g.globalAlpha = 0.62;
  if (p.leap) {
    const u = p.leap.t / p.leap.dur, h = Math.sin(u * Math.PI) * 52;
    shadow(g, p.x, p.y, 11, 0.28);
    drawPerson(g, p.x, p.y - h, { ...o, atk: true, wang: -1.2, noShadow: true });
    g.restore(); return;
  }
  drawPerson(g, p.x, p.y, o);
  g.restore();
}

function drawGhosts(g) {
  for (const gh of G.ghosts) {
    const a = (gh.life / gh.max) * 0.42;
    g.save(); g.globalAlpha = a; g.fillStyle = gh.color;
    g.beginPath(); g.roundRect(gh.x - 8, gh.y - 28, 16, 26, 7); g.fill();
    g.restore();
  }
}

/* ----- Kẻ địch ----- */
function drawEnemy(g, e) {
  const t = e.t, f = e.face, fl = e.flash > 0;
  g.save(); g.translate(e.x, e.y);
  if (e.stun > 0) {
    g.fillStyle = '#ffe27a';
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; g.beginPath(); g.arc(Math.cos(a) * 9, -e.r * 2 - 6 + Math.sin(a) * 3, 2, 0, TAU); g.fill(); }
  }
  if (e.slow > 0) {
    g.strokeStyle = 'rgba(130,210,255,.55)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, 0, e.r + 3, (e.r + 3) * 0.45, 0, 0, TAU); g.stroke();
  }
  switch (e.type) {
    case 'slime': {
      let sx = 1, sy = 1;
      if (e.state === 'windup') { sx = 1.25; sy = 0.7; } else if (e.state === 'lunge') { sx = 0.85; sy = 1.25; } else { const b = Math.sin(t * 5); sy = 1 + b * 0.1; sx = 1 - b * 0.07; }
      shadow(g, 0, 2, e.r * 1.15 * sx);
      g.scale(sx, sy);
      const gr = g.createRadialGradient(-3, -e.r - 3, 2, 0, -e.r * 0.6, e.r * 1.4);
      gr.addColorStop(0, fl ? '#fff' : '#bfffb0'); gr.addColorStop(0.65, fl ? '#fff' : '#4db448'); gr.addColorStop(1, fl ? '#fff' : '#2a6f2a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-e.r, 0); g.bezierCurveTo(-e.r, -e.r * 1.75, e.r, -e.r * 1.75, e.r, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(-4, -e.r * 1.25, 3.2, 1.8, -0.5, 0, TAU); g.fill();
      g.fillStyle = '#143a14'; g.beginPath(); g.arc(-4 + f, -e.r * 0.75, 1.9, 0, TAU); g.arc(4 + f, -e.r * 0.75, 1.9, 0, TAU); g.fill();
      break;
    }
    case 'wolf': {
      g.scale(f, 1);
      const run = e.state === 'chase' || e.state === 'lunge' ? Math.sin(t * 16) * 3.2 : 0;
      shadow(g, 0, 2, 15);
      const body = fl ? '#fff' : '#7e8492', dark = fl ? '#fff' : '#4a4f5b';
      g.fillStyle = dark; g.fillRect(-9 + run, -6, 3, 7); g.fillRect(6 - run, -6, 3, 7); g.fillRect(-4 - run, -6, 3, 7); g.fillRect(2 + run, -6, 3, 7);
      g.fillStyle = body; g.beginPath(); g.ellipse(0, -10, 13, 7, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-12, -11); g.quadraticCurveTo(-20, -16 + run, -18, -6); g.lineTo(-11, -8); g.fill();
      g.beginPath(); g.arc(12, -14, 6.4, 0, TAU); g.fill();
      g.fillStyle = dark; g.beginPath(); g.moveTo(15, -17); g.lineTo(22, -13); g.lineTo(15, -11); g.fill();
      g.beginPath(); g.moveTo(8, -19); g.lineTo(10, -25); g.lineTo(13, -19); g.fill();
      g.fillStyle = e.state === 'idle' ? '#e8e8a0' : '#ff3a3a'; g.fillRect(13, -16, 2.4, 2);
      if (e.state === 'windup') { g.fillStyle = '#fff'; g.fillRect(19, -12, 1.6, 2.6); }
      break;
    }
    case 'bat': {
      const fl2 = Math.sin(t * 22) * 0.7;
      shadow(g, 0, 2, 8, 0.22);
      g.translate(0, -18 + Math.sin(t * 5) * 3);
      g.fillStyle = fl ? '#fff' : '#4c2b5e';
      g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-14, -10 * (1 + fl2), -20, 2 + fl2 * 4); g.quadraticCurveTo(-12, 0, -9, 5); g.quadraticCurveTo(-6, 2, -3, 5); g.fill();
      g.beginPath(); g.moveTo(3, 0); g.quadraticCurveTo(14, -10 * (1 + fl2), 20, 2 + fl2 * 4); g.quadraticCurveTo(12, 0, 9, 5); g.quadraticCurveTo(6, 2, 3, 5); g.fill();
      g.fillStyle = fl ? '#fff' : '#2a1a38'; g.beginPath(); g.ellipse(0, 1, 5, 6, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-4, -4); g.lineTo(-3, -9); g.lineTo(-1, -5); g.moveTo(4, -4); g.lineTo(3, -9); g.lineTo(1, -5); g.fill();
      g.fillStyle = '#ff4a4a'; g.fillRect(-3, -1, 1.8, 1.8); g.fillRect(1.2, -1, 1.8, 1.8);
      break;
    }
    case 'skeleton': {
      const walk = e.state === 'chase' ? Math.sin(t * 9) * 2 : 0;
      shadow(g, 0, 1, 9);
      const bone = fl ? '#fff' : '#eae4d0';
      g.fillStyle = bone; g.fillRect(-4 + walk, -9, 2.4, 9); g.fillRect(1.6 - walk, -9, 2.4, 9);
      g.fillStyle = fl ? '#fff' : '#bdb8a0'; g.fillRect(-5, -11, 10, 3);
      g.fillStyle = bone; g.fillRect(-1, -21, 2, 10);
      g.strokeStyle = bone; g.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-6, -20 + i * 3.2); g.lineTo(6, -20 + i * 3.2); g.stroke(); }
      g.beginPath(); g.arc(0, -28, 6.2, 0, TAU); g.fill(); g.fillRect(-3.5, -25, 7, 4);
      g.fillStyle = '#1a1620'; g.beginPath(); g.arc(-2.3, -28.5, 1.8, 0, TAU); g.arc(2.3, -28.5, 1.8, 0, TAU); g.fill();
      if (e.state !== 'idle') { g.fillStyle = '#ff5a3a'; g.fillRect(-2.8, -29, 1, 1); g.fillRect(1.8, -29, 1, 1); }
      const a = e.state === 'windup' ? e.la : Math.atan2(G.p.y - e.y, G.p.x - e.x);
      g.save(); g.translate(0, -17); g.rotate(a);
      g.strokeStyle = '#7a5a30'; g.lineWidth = 2; g.beginPath(); g.arc(6, 0, 9, -1.2, 1.2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(6 + Math.cos(-1.2) * 9, Math.sin(-1.2) * 9); g.lineTo(e.state === 'windup' ? 0 : 6 + Math.cos(1.2) * 9, e.state === 'windup' ? 0 : Math.sin(1.2) * 9); g.lineTo(6 + Math.cos(1.2) * 9, Math.sin(1.2) * 9); g.stroke();
      g.restore();
      break;
    }
    case 'golem': {
      const up = e.state === 'windup' ? clamp(1 - e.st / 0.95, 0, 1) : 0;
      const stone = fl ? '#fff' : '#7d838e', dk = fl ? '#fff' : '#525864', lt = fl ? '#fff' : '#a0a8b5';
      shadow(g, 0, 3, 21, 0.36);
      g.fillStyle = dk; g.fillRect(-13, -12, 10, 12); g.fillRect(3, -12, 10, 12);
      g.fillStyle = stone; g.beginPath(); g.roundRect(-16, -38, 32, 28, 5); g.fill();
      g.fillStyle = lt; g.fillRect(-12, -35, 10, 8); g.fillRect(4, -30, 9, 9);
      g.fillStyle = '#ffa030'; g.fillRect(-4, -26, 8, 3);
      const ay = -30 - up * 18;
      g.fillStyle = stone; g.beginPath(); g.roundRect(-27, ay, 11, 22, 4); g.roundRect(16, ay, 11, 22, 4); g.fill();
      g.fillStyle = dk; g.beginPath(); g.roundRect(-29, ay + 16 - up * 4, 14, 12, 4); g.roundRect(15, ay + 16 - up * 4, 14, 12, 4); g.fill();
      g.fillStyle = stone; g.beginPath(); g.roundRect(-8, -50, 16, 14, 4); g.fill();
      g.fillStyle = e.state === 'idle' ? '#c98a3a' : '#ffad38'; g.fillRect(-5, -45, 3.5, 3); g.fillRect(2, -45, 3.5, 3);
      break;
    }
    case 'boss': drawBoss(g, e); break;
  }
  g.restore();
}
function drawBoss(g, e) {
  const t = e.t, fl = e.flash > 0, f = e.face;
  const glow = e.phase === 3 ? '#ff3a2a' : e.phase === 2 ? '#ff7a2a' : '#ffa84a';
  const wob = e.state === 'cast' ? Math.sin(t * 40) * 1.5 : 0;
  g.scale(1.65, 1.65);
  shadow(g, 0, 3, 19, 0.44);
  if (e.phase >= 2) {
    g.strokeStyle = glow; g.globalAlpha = 0.28 + Math.sin(t * 6) * 0.12; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, 1, 21 + Math.sin(t * 5) * 2, 9, 0, 0, TAU); g.stroke(); g.globalAlpha = 1;
  }
  g.translate(wob, 0);
  g.fillStyle = fl ? '#fff' : '#3a1020';
  g.beginPath(); g.moveTo(-11, -30); g.lineTo(11, -30); g.lineTo(15 - f * 5 + Math.sin(t * 3) * 2, -1); g.lineTo(-15 - f * 5 + Math.sin(t * 3 + 1) * 2, -1); g.closePath(); g.fill();
  g.fillStyle = fl ? '#fff' : '#26262e'; g.fillRect(-7, -10, 5, 10); g.fillRect(2, -10, 5, 10);
  const bg = g.createLinearGradient(0, -34, 0, -10); bg.addColorStop(0, fl ? '#fff' : '#505060'); bg.addColorStop(1, fl ? '#fff' : '#22222a');
  g.fillStyle = bg; g.beginPath(); g.roundRect(-10, -34, 20, 25, 4); g.fill();
  g.fillStyle = fl ? '#fff' : '#606072'; g.beginPath(); g.arc(-11, -32, 6, 0, TAU); g.arc(11, -32, 6, 0, TAU); g.fill();
  g.fillStyle = glow; g.shadowColor = glow; g.shadowBlur = 10;
  g.globalAlpha = 0.85 + Math.sin(t * 4) * 0.15;
  g.beginPath(); g.moveTo(0, -30); g.lineTo(3.2, -23); g.lineTo(0, -16); g.lineTo(-3.2, -23); g.closePath(); g.fill();
  g.shadowBlur = 0; g.globalAlpha = 1;
  g.fillStyle = fl ? '#fff' : '#3c3c48'; g.beginPath(); g.arc(0, -40, 8, 0, TAU); g.fill();
  g.fillStyle = fl ? '#fff' : '#2a2a34';
  g.beginPath(); g.moveTo(-8, -44); g.lineTo(-14, -56); g.lineTo(-4, -47); g.moveTo(8, -44); g.lineTo(14, -56); g.lineTo(4, -47); g.fill();
  g.fillStyle = glow; g.fillRect(-5, -41, 3.5, 2.5); g.fillRect(1.5, -41, 3.5, 2.5);
  for (let i = 0; i < 4; i++) {
    const fx = -6 + i * 4, fh = 8 + Math.sin(t * 9 + i * 2) * 3.5;
    g.fillStyle = i % 2 ? '#ffd23a' : glow;
    g.beginPath(); g.moveTo(fx - 2, -47); g.quadraticCurveTo(fx, -47 - fh, fx + 2, -47); g.fill();
  }
  const aa = e.state === 'cast' ? -1.7 : (e.state === 'charge' ? 0 : -0.5);
  g.save(); g.translate(f * 12, -20); g.rotate(f > 0 ? aa + (e.state === 'cast' ? 0 : 0.4) : Math.PI - aa - 0.4);
  g.fillStyle = fl ? '#fff' : '#9a9aa8'; g.fillRect(0, -2, 34, 4);
  g.fillStyle = glow; g.fillRect(4, -0.8, 28, 1.6);
  g.fillStyle = '#c8a24a'; g.fillRect(-2, -5, 4, 10);
  g.restore();
}

/* ----- NPC & Đạo cụ ----- */
function drawNpc(g, n) {
  const d = NPCS[n.id], p = G.p;
  const fl = p ? (p.x >= n.x ? 1 : -1) : 1;
  drawPerson(g, n.x, n.y, { flip: fl, body: d.body, hair: d.hair, hat: d.hat, beard: d.beard, apron: d.apron, cloak: d.cloak, accent: shade(d.body, -20), walk: 0, moving: false, skin: '#e4b790', seed: n.x * 0.01 });
  if (p) {
    const m = npcMarker(n.id);
    if (m) {
      const by = n.y - 54 + Math.sin(n.t * 4) * 2.5;
      g.save();
      g.fillStyle = m === '?' ? '#ffd23a' : m === '!' ? '#ffe484' : '#aeb2c8';
      g.shadowColor = g.fillStyle; g.shadowBlur = m === '…' ? 0 : 10;
      g.font = '800 20px "Be Vietnam Pro", sans-serif'; g.textAlign = 'center';
      g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(m, n.x, by);
      g.fillText(m, n.x, by);
      g.restore();
    }
  }
}
function drawProp(g, pr) {
  const t = G.t;
  switch (pr.kind) {
    case 'campfire': {
      shadow(g, pr.x, pr.y + 2, 18, 0.38);
      g.fillStyle = '#5a3a1e'; g.save(); g.translate(pr.x, pr.y); g.rotate(0.5); g.fillRect(-13, -2, 26, 5); g.rotate(-1); g.fillRect(-13, -2, 26, 5); g.restore();
      g.fillStyle = '#797d85'; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.arc(pr.x + Math.cos(a) * 15, pr.y + 2 + Math.sin(a) * 6.5, 3.3, 0, TAU); g.fill(); }
      for (let i = 0; i < 3; i++) {
        const h = 18 + Math.sin(t * 11 + i * 2) * 5 + i * -3.5, w = 8.5 - i * 2;
        g.fillStyle = ['#ff6022', '#ffa636', '#ffe682'][i];
        g.beginPath(); g.moveTo(pr.x - w, pr.y); g.quadraticCurveTo(pr.x - w * 0.4 + Math.sin(t * 8) * 2, pr.y - h * 0.6, pr.x + Math.sin(t * 6 + i) * 2, pr.y - h); g.quadraticCurveTo(pr.x + w * 0.4, pr.y - h * 0.6, pr.x + w, pr.y); g.fill();
      }
      if (Math.random() < 0.34 && G.parts.length < 850) G.parts.push({ x: pr.x + rand(-6, 6), y: pr.y - 10, vx: rand(-10, 10), vy: -rand(28, 60), life: 0.9, max: 0.9, size: 1.8, color: '#ffb84d', grav: 0, glow: true });
      break;
    }
    case 'brazier': {
      shadow(g, pr.x, pr.y + 2, 11, 0.35);
      g.fillStyle = '#2d2d36'; g.fillRect(pr.x - 4, pr.y - 14, 8, 14);
      g.fillStyle = '#454552'; g.beginPath(); g.moveTo(pr.x - 10, pr.y - 14); g.lineTo(pr.x + 10, pr.y - 14); g.lineTo(pr.x + 7, pr.y - 9); g.lineTo(pr.x - 7, pr.y - 9); g.closePath(); g.fill();
      for (let i = 0; i < 2; i++) {
        const h = 13 + Math.sin(t * 10 + pr.x + i * 2) * 4, w = 6 - i * 2;
        g.fillStyle = i ? '#ffe27a' : '#ff6c28';
        g.beginPath(); g.moveTo(pr.x - w, pr.y - 13); g.quadraticCurveTo(pr.x, pr.y - 13 - h, pr.x + w, pr.y - 13); g.fill();
      }
      break;
    }
    case 'lamp': {
      shadow(g, pr.x, pr.y, 6, 0.32);
      g.fillStyle = '#3a2f26'; g.fillRect(pr.x - 2, pr.y - 36, 4, 36); g.fillRect(pr.x - 7, pr.y - 40, 14, 4);
      const fl = 0.86 + Math.sin(t * 9 + pr.x) * 0.14;
      g.fillStyle = '#ffd88e'; g.beginPath(); g.ellipse(pr.x, pr.y - 46, 5, 6 * fl, 0, 0, TAU); g.fill();
      g.strokeStyle = '#3a2f26'; g.lineWidth = 1.5; g.strokeRect(pr.x - 6, pr.y - 53, 12, 13);
      break;
    }
    case 'signpost': {
      shadow(g, pr.x, pr.y + 1, 7, 0.3);
      g.fillStyle = '#53351d'; g.fillRect(pr.x - 2, pr.y - 26, 4, 26);
      g.fillStyle = '#8b6236'; g.beginPath(); g.moveTo(pr.x - 2, pr.y - 22); g.lineTo(pr.x + 15, pr.y - 22); g.lineTo(pr.x + 19, pr.y - 18.5); g.lineTo(pr.x + 15, pr.y - 15); g.lineTo(pr.x - 2, pr.y - 15); g.closePath(); g.fill();
      g.fillStyle = '#6c4928'; g.beginPath(); g.moveTo(pr.x + 2, pr.y - 13); g.lineTo(pr.x - 13, pr.y - 13); g.lineTo(pr.x - 16, pr.y - 9.5); g.lineTo(pr.x - 13, pr.y - 6); g.lineTo(pr.x + 2, pr.y - 6); g.closePath(); g.fill();
      break;
    }
    case 'bench': shadow(g, pr.x, pr.y + 1, 14, 0.28); g.fillStyle = '#4e321a'; g.fillRect(pr.x - 11, pr.y - 6, 3, 6); g.fillRect(pr.x + 8, pr.y - 6, 3, 6); g.fillStyle = '#8b5e36'; g.fillRect(pr.x - 14, pr.y - 9, 28, 4.5); g.fillStyle = 'rgba(255,230,190,.16)'; g.fillRect(pr.x - 14, pr.y - 9, 28, 1.4); break;
    case 'anvil': shadow(g, pr.x, pr.y, 12); g.fillStyle = '#33343c'; g.fillRect(pr.x - 8, pr.y - 6, 16, 6); g.fillRect(pr.x - 12, pr.y - 12, 24, 6); g.fillStyle = '#5f6270'; g.fillRect(pr.x - 12, pr.y - 12, 24, 2); break;
    case 'barrel': shadow(g, pr.x, pr.y, 11); g.fillStyle = '#7a5530'; g.beginPath(); g.roundRect(pr.x - 9, pr.y - 20, 18, 20, 4); g.fill(); g.fillStyle = '#4a3320'; g.fillRect(pr.x - 9, pr.y - 15, 18, 2); g.fillRect(pr.x - 9, pr.y - 6, 18, 2); break;
    case 'crate': shadow(g, pr.x, pr.y, 12); g.fillStyle = '#8a6a3a'; g.fillRect(pr.x - 10, pr.y - 18, 20, 18); g.strokeStyle = '#5a4020'; g.lineWidth = 2; g.strokeRect(pr.x - 10, pr.y - 18, 20, 18); g.beginPath(); g.moveTo(pr.x - 10, pr.y - 18); g.lineTo(pr.x + 10, pr.y); g.stroke(); break;
    case 'well': shadow(g, pr.x, pr.y, 18); g.fillStyle = '#7a7e88'; g.beginPath(); g.ellipse(pr.x, pr.y - 6, 16, 9, 0, 0, TAU); g.fill(); g.fillStyle = '#9a9ea8'; g.fillRect(pr.x - 16, pr.y - 6, 32, 10); g.fillStyle = '#2a5f8f'; g.beginPath(); g.ellipse(pr.x, pr.y - 8, 11, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#5a3a1e'; g.fillRect(pr.x - 16, pr.y - 30, 3, 24); g.fillRect(pr.x + 13, pr.y - 30, 3, 24); g.fillRect(pr.x - 18, pr.y - 33, 36, 4); break;
    case 'bush': {
      shadow(g, pr.x, pr.y + 1, 11, 0.28);
      g.fillStyle = '#2d5c2b'; g.beginPath(); g.arc(pr.x - 5, pr.y - 4, 6, 0, TAU); g.arc(pr.x + 5, pr.y - 4, 5.5, 0, TAU); g.arc(pr.x, pr.y - 8, 7, 0, TAU); g.fill();
      g.fillStyle = '#4e8a42'; g.beginPath(); g.arc(pr.x - 2, pr.y - 9, 4.5, 0, TAU); g.arc(pr.x + 4, pr.y - 6, 3.2, 0, TAU); g.fill();
      if (pr.v > 0.98) { g.fillStyle = '#f25a6a'; g.beginPath(); g.arc(pr.x - 4, pr.y - 7, 1.4, 0, TAU); g.arc(pr.x + 3, pr.y - 5, 1.4, 0, TAU); g.fill(); }
      break;
    }
    case 'mushroom': {
      g.fillStyle = '#e8dfc8'; g.fillRect(pr.x - 1.5, pr.y - 6, 3, 6);
      g.fillStyle = '#c84238'; g.beginPath(); g.arc(pr.x, pr.y - 6, 5, Math.PI, 0); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(pr.x - 2, pr.y - 8.5, 1, 0, TAU); g.arc(pr.x + 2, pr.y - 7.5, 0.9, 0, TAU); g.fill();
      break;
    }
    case 'spore': {
      g.fillStyle = '#2c584e'; g.fillRect(pr.x - 1.5, pr.y - 8, 3, 8);
      const gl = 0.65 + Math.sin(t * 3 + pr.x) * 0.25;
      g.fillStyle = `rgba(110,245,190,${gl})`; g.beginPath(); g.arc(pr.x, pr.y - 9, 4.2, 0, TAU); g.fill();
      break;
    }
    case 'bones': {
      g.fillStyle = '#ccc6b4';
      g.save(); g.translate(pr.x, pr.y - 2); g.rotate(pr.v * 6);
      g.fillRect(-7, -1, 14, 2); g.beginPath(); g.arc(-7, 0, 1.6, 0, TAU); g.arc(7, 0, 1.6, 0, TAU); g.fill();
      g.restore();
      g.fillStyle = '#d8d2be'; g.beginPath(); g.arc(pr.x + 4, pr.y - 3, 3.2, 0, TAU); g.fill();
      g.fillStyle = '#1d1a24'; g.fillRect(pr.x + 2.5, pr.y - 3.5, 1.2, 1.2); g.fillRect(pr.x + 4.8, pr.y - 3.5, 1.2, 1.2);
      break;
    }
  }
}
function drawChest(g, c) {
  shadow(g, c.x, c.y + 2, 14, 0.35);
  g.fillStyle = '#7a4a22'; g.beginPath(); g.roundRect(c.x - 13, c.y - 14, 26, 15, 3); g.fill();
  g.fillStyle = '#9a6030'; g.fillRect(c.x - 13, c.y - 14, 26, 3);
  if (c.open) {
    g.fillStyle = '#5a3818'; g.beginPath(); g.roundRect(c.x - 13, c.y - 26, 26, 10, 3); g.fill();
    g.fillStyle = '#ffd23a'; g.fillRect(c.x - 9, c.y - 14, 18, 3);
  } else {
    g.fillStyle = '#9a6030'; g.beginPath(); g.roundRect(c.x - 13, c.y - 22, 26, 9, [4, 4, 0, 0]); g.fill();
    g.fillStyle = '#f2cc64'; g.fillRect(c.x - 2, c.y - 16, 4, 6);
    if (c.bias >= 2) { g.fillStyle = `rgba(255,214,88,${0.22 + Math.sin(G.t * 4) * 0.14})`; g.beginPath(); g.arc(c.x, c.y - 10, 23, 0, TAU); g.fill(); }
  }
}
function drawHerb(g, h) {
  shadow(g, h.x, h.y + 1, 7, 0.22);
  g.strokeStyle = '#2f6a2a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.x - 3, h.y - 10); g.moveTo(h.x, h.y); g.lineTo(h.x + 4, h.y - 9); g.stroke();
  g.fillStyle = '#f03e52'; g.beginPath(); g.arc(h.x - 3, h.y - 11, 3.6, 0, TAU); g.arc(h.x + 4, h.y - 10, 3.1, 0, TAU); g.fill();
  g.fillStyle = `rgba(255,115,135,${0.32 + Math.sin(G.t * 3 + h.x) * 0.18})`; g.beginPath(); g.arc(h.x, h.y - 8, 13, 0, TAU); g.fill();
}
function drawTree(g, tx, ty, p) {
  const h = hash2(tx, ty, 9), z = World.zone[ty * MW + tx];
  let spr;
  if (z === 1) spr = h < 0.45 ? World.sprites.dead[Math.floor(h * 4) % 2] : World.sprites.swamp[Math.floor(h * 8) % 2];
  else spr = World.sprites.tree[Math.floor(h * 4) % 4];
  const bx = (tx + 0.5) * TS, by = (ty + 1) * TS - 3;
  // làm trong suốt cây khi nhân vật đi phía sau tán
  let alpha = 1;
  if (p && G.state !== 'title') {
    if (p.y < by && p.y > by - 92 && Math.abs(p.x - bx) < 34) alpha = 0.36;
  }
  const sway = Math.sin(G.t * 1.25 + tx * 0.7 + ty) * 0.013;
  g.save(); g.globalAlpha = alpha; g.translate(bx, by); g.rotate(sway); g.drawImage(spr, -39, -94); g.restore();
}

/* ----- Hiệu ứng ----- */
function drawFx(g) {
  for (const f of G.fx) {
    const u = f.t / f.dur, a = 1 - u;
    if (f.type === 'slash') {
      const tint = f.tint || (f.big ? '#ffaa44' : '#9ad0ff');
      g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
      const sweep = Math.min(1, u * 1.85), s0 = -f.half * f.flip, s1 = s0 + 2 * f.half * f.flip * sweep;
      g.lineCap = 'round'; g.shadowColor = tint; g.shadowBlur = 13;
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = (f.big ? 14 : 10) * a + 2;
      g.beginPath(); g.arc(0, 0, f.r * 0.8, Math.min(s0, s1), Math.max(s0, s1)); g.stroke();
      g.strokeStyle = tint; g.globalAlpha = a * 0.72; g.lineWidth = f.big ? 6 : 4;
      g.beginPath(); g.arc(0, 0, f.r * 0.96, Math.min(s0, s1), Math.max(s0, s1)); g.stroke();
      g.restore();
    } else if (f.type === 'spin') {
      const fx = f.follow && G.p ? G.p.x : f.x;
      const fy = (f.follow && G.p ? G.p.y : f.y) - 6;
      const tint = f.tint || '#ffbd5c';
      g.save(); g.translate(fx, fy); g.rotate(u * TAU * 2.8);
      g.lineCap = 'round'; g.shadowColor = tint; g.shadowBlur = 12;
      for (let i = 0; i < 3; i++) {
        g.rotate(TAU / 3);
        g.strokeStyle = `rgba(255,236,195,${a})`; g.lineWidth = 8.5 * a + 2;
        g.beginPath(); g.arc(0, 0, 62, 0, 1.45); g.stroke();
        g.strokeStyle = tint; g.globalAlpha = a * 0.55; g.lineWidth = 3.5;
        g.beginPath(); g.arc(0, 0, 74, 0, 1.15); g.stroke();
        g.globalAlpha = 1;
      }
      g.restore();
    } else if (f.type === 'ring') {
      const r = f.r * (1 - Math.pow(1 - u, 3));
      g.save(); g.strokeStyle = `rgba(${f.color},${a})`; g.lineWidth = (f.thick ? 10 : 5) * a + 1;
      g.shadowColor = `rgb(${f.color})`; g.shadowBlur = 14;
      g.beginPath(); g.ellipse(f.x, f.y, r, r * 0.8, 0, 0, TAU); g.stroke();
      g.fillStyle = `rgba(${f.color},${a * 0.16})`; g.fill();
      g.restore();
    } else if (f.type === 'bolt') {
      g.save(); g.strokeStyle = `rgba(205,235,255,${a})`; g.lineWidth = 5 * a + 1;
      g.shadowColor = '#7ab8ff'; g.shadowBlur = 20; g.lineJoin = 'round';
      g.beginPath(); let bx = f.x, by = f.y - 320; g.moveTo(bx, by);
      for (let i = 1; i <= 8; i++) { bx = f.x + (i === 8 ? 0 : (hash2(i, Math.floor(f.x), 5) - 0.5) * 42); by = f.y - 320 + (320 * i) / 8; g.lineTo(bx, by); }
      g.stroke();
      g.fillStyle = `rgba(220,242,255,${a * 0.55})`; g.beginPath(); g.arc(f.x, f.y, 40 * (1 - u * 0.5), 0, TAU); g.fill();
      g.restore();
    }
  }
}
function drawTele(g) {
  for (const t of G.tele) {
    const u = clamp(t.t / t.dur, 0, 1);
    g.save();
    g.fillStyle = `rgba(${t.color},${0.1 + u * 0.2})`; g.strokeStyle = `rgba(${t.color},${0.55 + u * 0.4})`; g.lineWidth = 2;
    g.beginPath(); g.ellipse(t.x, t.y, t.r, t.r * 0.8, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = `rgba(${t.color},${0.22 + u * 0.26})`;
    g.beginPath(); g.ellipse(t.x, t.y, t.r * u, t.r * u * 0.8, 0, 0, TAU); g.fill();
    // thiên thạch rơi xuống từ bầu trời
    if (t.meteor) {
      const mx = lerp(t.x + 150, t.x, u * u), my = lerp(t.y - 360, t.y - 8, u * u);
      const gr = g.createRadialGradient(mx, my, 4, mx, my, 36);
      gr.addColorStop(0, '#fff7cc'); gr.addColorStop(0.4, '#ff9436'); gr.addColorStop(1, 'rgba(255,60,20,0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = gr; g.beginPath(); g.arc(mx, my, 36, 0, TAU); g.fill();
      g.fillStyle = '#3a1a10'; g.beginPath(); g.arc(mx, my, 16, 0, TAU); g.fill();
      g.fillStyle = '#ffb84a'; g.beginPath(); g.arc(mx - 4, my + 4, 8, 0, TAU); g.fill();
    }
    g.restore();
  }
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.type === 'boss' && e.state === 'cast' && e.atk === 'charge') {
      g.save(); g.translate(e.x, e.y); g.rotate(e.la);
      g.fillStyle = `rgba(255,50,30,${0.14 + 0.12 * Math.sin(G.t * 25)})`; g.fillRect(0, -22, 360, 44);
      g.strokeStyle = 'rgba(255,80,50,.75)'; g.strokeRect(0, -22, 360, 44); g.restore();
    }
    if (e.type === 'skeleton' && e.state === 'windup') {
      g.strokeStyle = `rgba(255,80,60,${0.3 + (1 - e.st / 0.65) * 0.5})`; g.lineWidth = 1.5; g.setLineDash([6, 5]);
      g.beginPath(); g.moveTo(e.x, e.y - 17); g.lineTo(e.x + Math.cos(e.la) * 260, e.y - 17 + Math.sin(e.la) * 260); g.stroke(); g.setLineDash([]);
    }
  }
}
function drawProjs(g) {
  for (const pr of G.projs) {
    g.save();
    if (pr.owner === 'p' && pr.arrow) {
      g.translate(pr.x, pr.y); g.rotate(Math.atan2(pr.vy, pr.vx));
      const L = pr.big ? 34 : 18;
      g.strokeStyle = pr.big ? '#7affd0' : pr.color; g.lineWidth = pr.big ? 3.6 : 2.1;
      g.shadowColor = pr.color; g.shadowBlur = pr.big || pr.homing ? 14 : 6;
      g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, 0); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(5, 0); g.lineTo(-2, -3); g.lineTo(-2, 3); g.fill();
    } else {
      g.translate(pr.x, pr.y);
      const r = pr.r;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, pr.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(0, 0, r * 2.6, 0, TAU); g.fill();
    }
    g.restore();
  }
}
function drawParts(g) {
  for (const q of G.parts) {
    const a = clamp(q.life / q.max, 0, 1);
    g.globalAlpha = a;
    g.globalCompositeOperation = q.glow ? 'lighter' : 'source-over';
    g.fillStyle = q.color;
    g.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function drawPickups(g) {
  for (const k of G.pickups) {
    const bob = Math.sin(G.t * 4 + k.x) * 2 - (k.t < 0.6 ? 0 : 6);
    shadow(g, k.x, k.y + 4, 6, 0.28);
    if (k.kind === 'gold') {
      g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(k.x, k.y + bob, 4.3, 0, TAU); g.fill();
      g.fillStyle = '#fff6b0'; g.fillRect(k.x - 1.5, k.y + bob - 2.5, 2, 2);
      g.strokeStyle = '#a77a10'; g.lineWidth = 1; g.beginPath(); g.arc(k.x, k.y + bob, 4.3, 0, TAU); g.stroke();
    } else if (k.kind === 'hp' || k.kind === 'mp') {
      const c = k.kind === 'hp' ? '#ef4456' : '#4088ff';
      g.fillStyle = 'rgba(255,255,255,.78)'; g.fillRect(k.x - 2, k.y + bob - 12, 4, 4);
      g.fillStyle = c; g.beginPath(); g.arc(k.x, k.y + bob - 4, 6, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(k.x - 2, k.y + bob - 6, 2, 0, TAU); g.fill();
    } else if (k.kind === 'item') {
      const col = RARITY[k.it.rar].c;
      g.save(); g.globalCompositeOperation = 'lighter';
      const bh = 42 + Math.sin(G.t * 3) * 6;
      const lg = g.createLinearGradient(0, k.y - bh, 0, k.y);
      lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, col);
      g.globalAlpha = 0.55; g.fillStyle = lg; g.fillRect(k.x - 5.5, k.y - bh, 11, bh);
      g.restore();
      g.fillStyle = '#141622'; g.strokeStyle = col; g.lineWidth = 2;
      g.beginPath(); g.roundRect(k.x - 8, k.y + bob - 16, 16, 16, 4); g.fill(); g.stroke();
      g.fillStyle = col;
      if (k.it.slot === 'weapon') { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(k.x - 4, k.y + bob - 4); g.lineTo(k.x + 4, k.y + bob - 12); g.stroke(); }
      else if (k.it.slot === 'armor') { g.beginPath(); g.moveTo(k.x, k.y + bob - 13); g.lineTo(k.x + 4.5, k.y + bob - 10); g.lineTo(k.x + 3, k.y + bob - 4); g.lineTo(k.x, k.y + bob - 3); g.lineTo(k.x - 3, k.y + bob - 4); g.lineTo(k.x - 4.5, k.y + bob - 10); g.closePath(); g.fill(); }
      else { g.beginPath(); g.moveTo(k.x, k.y + bob - 13); g.lineTo(k.x + 4.2, k.y + bob - 8); g.lineTo(k.x, k.y + bob - 3); g.lineTo(k.x - 4.2, k.y + bob - 8); g.closePath(); g.fill(); }
    }
  }
}
function drawTexts(g) {
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const t of G.texts) {
    const u = 1 - t.life / t.max;
    const pop = t.crit && u < 0.2 ? 1 + (0.2 - u) * 2.2 : 1;
    const a = clamp((t.life / t.max) * 2, 0, 1);
    g.save(); g.globalAlpha = a; g.translate(t.x, t.y); g.scale(pop, pop);
    g.font = `800 ${t.size}px "Be Vietnam Pro", sans-serif`;
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.88)'; g.strokeText(t.text, 0, 0);
    g.fillStyle = t.color; g.fillText(t.text, 0, 0);
    g.restore();
  }
}
function drawBar(g, x, y, w, frac, col) {
  g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5.5);
  g.fillStyle = col; g.fillRect(x - w / 2, y, w * clamp(frac, 0, 1), 3.5);
}

/* ----- Mũi tên la bàn nhiệm vụ quanh nhân vật ----- */
function drawQuestCompass(g, p) {
  if (!p || !p.alive || G.state !== 'play') return;
  const tgt = getQuestTarget();
  if (!tgt) return;
  const dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy);
  if (d < 105) return;
  const a = Math.atan2(dy, dx), dist = 34 + Math.sin(G.t * 4.5) * 2.5;
  const ax = p.x + Math.cos(a) * dist, ay = p.y - 10 + Math.sin(a) * dist;
  g.save(); g.translate(ax, ay); g.rotate(a);
  g.shadowColor = tgt.color; g.shadowBlur = 10;
  g.fillStyle = tgt.color; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(8, 0); g.lineTo(-4, -5.5); g.lineTo(-1.5, 0); g.lineTo(-4, 5.5); g.closePath();
  g.fill(); g.stroke();
  g.restore();
}

/* ----- Tâm ngắm mảnh khi chơi trên máy tính ----- */
function drawReticle(g) {
  if (G.touch || G.state !== 'play') return;
  g.save(); g.translate(mouse.wx, mouse.wy);
  g.strokeStyle = 'rgba(255,222,140,.58)'; g.lineWidth = 1.2;
  g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,232,165,.9)'; g.beginPath(); g.arc(0, 0, 1.5, 0, TAU); g.fill();
  g.restore();
}

/* ----- Ánh sáng (ĐÃ SỬA lỗi quên clearRect!) ----- */
function updateAmbient(dt, z) {
  const nf = nightFactor();
  let ta = nf, tr = 14, tg = 20, tb = 52;
  if (z === 1) { ta = Math.max(nf, 0.24); tr = 10; tg = 34; tb = 28; }
  else if (z === 2) { ta = 0.66; tr = 8; tg = 6; tb = 20; }
  const k = clamp(dt * 2.2, 0, 1);
  amb.a = lerp(amb.a, ta, k); amb.r = lerp(amb.r, tr, k); amb.g = lerp(amb.g, tg, k); amb.b = lerp(amb.b, tb, k);
}
function drawLighting(g, vx, vy, vw, vh, sx, sy) {
  const z = G.cam.zoom;
  if (amb.a < 0.02) {
    // ban ngày: tia nắng xiên dịu nhẹ xuyên tán cây
    const p = G.p;
    if (p && zoneAt(p.x, p.y) !== 2) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'lighter';
      const sg = g.createLinearGradient(0, 0, G.cw * 0.65, G.ch * 0.85);
      sg.addColorStop(0, 'rgba(255,230,160,.085)'); sg.addColorStop(0.6, 'rgba(255,220,140,.025)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.fillRect(0, 0, G.cw, G.ch);
      g.restore();
    }
    return;
  }
  const lg = lctx, sc = 0.5;
  lg.setTransform(1, 0, 0, 1, 0, 0);
  lg.globalCompositeOperation = 'source-over';
  lg.clearRect(0, 0, lightCv.width, lightCv.height); // QUAN TRỌNG: xóa frame cũ!
  lg.fillStyle = `rgba(${amb.r | 0},${amb.g | 0},${amb.b | 0},${amb.a.toFixed(3)})`;
  lg.fillRect(0, 0, lightCv.width, lightCv.height);
  lg.globalCompositeOperation = 'destination-out';
  lg.setTransform(z * sc, 0, 0, z * sc, (-vx * z + sx) * sc, (-vy * z + sy) * sc);

  const light = (x, y, r, a = 1) => {
    if (x + r < vx || x - r > vx + vw || y + r < vy || y - r > vy + vh) return;
    const gr = lg.createRadialGradient(x, y, r * 0.08, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.58, `rgba(0,0,0,${a * 0.62})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = gr; lg.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const p = G.p;
  if (p && G.state !== 'title') light(p.x, p.y - 10, amb.a > 0.5 ? 235 : 290, 0.96);
  const tm = G.t;
  const warm = [];
  for (const l of World.lights) {
    if (l.night && amb.a < 0.08) continue;
    const r = l.r * (1 + Math.sin(tm * 8 + l.x) * 0.045 * l.fl);
    light(l.x, l.y, r, l.night ? clamp((amb.a - 0.02) * 3.5, 0, 1) : 1);
    if (l.x > vx - 220 && l.x < vx + vw + 220 && l.y > vy - 220 && l.y < vy + vh + 220) warm.push([l, r]);
  }
  for (const pr of G.projs) light(pr.x, pr.y, pr.owner === 'e' ? 86 : 98, 0.92);
  for (const f of G.fx) if (f.type === 'bolt') light(f.x, f.y, 175, 1);
  for (const t of G.tele) light(t.x, t.y, t.r + 50, t.meteor ? 0.95 : 0.55);
  if (G.boss && !G.boss.dead && G.boss.state !== 'idle') light(G.boss.x, G.boss.y, 165, 0.85);

  lg.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
  g.drawImage(lightCv, 0, 0, G.cw, G.ch);
  // quầng sáng ấm
  g.globalCompositeOperation = 'lighter';
  g.setTransform(z, 0, 0, z, Math.round(-vx * z + sx), Math.round(-vy * z + sy));
  for (const [l, r] of warm) {
    const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, r * 0.85);
    gr.addColorStop(0, `rgba(${l.col},${(0.22 * amb.a + 0.05).toFixed(3)})`); gr.addColorStop(1, `rgba(${l.col},0)`);
    g.fillStyle = gr; g.fillRect(l.x - r, l.y - r, r * 2, r * 2);
  }
  g.restore();
}

/* ----- Hạt môi trường ----- */
function updateAmbientParticles(dt, vx, vy, vw, vh, z) {
  const want = z === 2 ? 28 : z === 1 ? 42 : (amb.a > 0.14 ? 38 : 18);
  while (ambient.length < want) ambient.push({ x: vx + Math.random() * vw, y: vy + Math.random() * vh, ph: Math.random() * 10, s: 0.6 + Math.random() });
  if (ambient.length > want) ambient.length = want;
  for (const a of ambient) {
    a.ph += dt;
    if (z === 2) { a.y -= 14 * a.s * dt; a.x += Math.sin(a.ph) * 8 * dt; }
    else if (z === 1) { a.y -= 5 * a.s * dt; a.x += Math.sin(a.ph * 0.7) * 10 * dt; }
    else { a.x += Math.sin(a.ph * 0.8) * 14 * dt; a.y += Math.cos(a.ph * 0.6) * 10 * dt; }
    if (a.x < vx - 30 || a.x > vx + vw + 30 || a.y < vy - 30 || a.y > vy + vh + 30) { a.x = vx + Math.random() * vw; a.y = vy + Math.random() * vh; }
  }
}
function drawAmbientParticles(g, z) {
  g.globalCompositeOperation = 'lighter';
  for (const a of ambient) {
    const tw = 0.5 + 0.5 * Math.sin(a.ph * 3);
    if (z === 2) g.fillStyle = `rgba(255,152,62,${0.55 * tw})`;
    else if (z === 1) g.fillStyle = `rgba(145,255,185,${0.4 * tw})`;
    else if (amb.a > 0.14) g.fillStyle = `rgba(225,255,125,${0.82 * tw})`;
    else g.fillStyle = `rgba(255,244,200,${0.36 * tw})`;
    g.beginPath(); g.arc(a.x, a.y, z === 0 && amb.a <= 0.14 ? 1.4 : 2, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

/* ----- Khung hình chính ----- */
function render(dt) {
  const g = ctx, p = G.p, cam = G.cam, z = cam.zoom;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#07080d'; g.fillRect(0, 0, G.cw, G.ch);
  const vw = G.cw / z, vh = G.ch / z;
  let tx, ty;
  if (p && G.state !== 'title') {
    tx = p.x; ty = p.y - 10;
    if (G.state === 'play' && G.bossActive && G.boss) { tx = lerp(tx, G.boss.x, 0.3); ty = lerp(ty, G.boss.y, 0.3); }
  } else {
    const a = G.t * 0.055; tx = (VX + 0.5) * TS + Math.cos(a) * 145; ty = (VY + 0.2) * TS + Math.sin(a * 1.3) * 80;
  }
  if (!G.camInit) { cam.x = tx; cam.y = ty; G.camInit = true; }
  const k = 1 - Math.exp(-dt * 7.2);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  cam.x = clamp(cam.x, vw / 2, MW * TS - vw / 2); cam.y = clamp(cam.y, vh / 2, MH * TS - vh / 2);
  if (MW * TS < vw) cam.x = MW * TS / 2; if (MH * TS < vh) cam.y = MH * TS / 2;
  let sx = 0, sy = 0;
  if (G.shake > 0.3) { sx = rand(-1, 1) * G.shake; sy = rand(-1, 1) * G.shake; G.shake *= Math.exp(-dt * 9); } else G.shake = 0;
  const vx = cam.x - vw / 2, vy = cam.y - vh / 2;
  g.setTransform(z, 0, 0, z, Math.round(-vx * z + sx), Math.round(-vy * z + sy));
  g.imageSmoothingEnabled = true;

  // nền địa hình
  const bx0 = Math.max(0, Math.floor(vx)), by0 = Math.max(0, Math.floor(vy));
  const bx1 = Math.min(MW * TS, Math.ceil(vx + vw) + 1), by1 = Math.min(MH * TS, Math.ceil(vy + vh) + 1);
  g.drawImage(World.baked, bx0, by0, bx1 - bx0, by1 - by0, bx0, by0, bx1 - bx0, by1 - by0);

  // mặt nước lấp lánh
  const tx0 = Math.max(0, Math.floor(vx / TS) - 1), ty0 = Math.max(0, Math.floor(vy / TS) - 1);
  const tx1 = Math.min(MW - 1, Math.ceil((vx + vw) / TS) + 1), ty1 = Math.min(MH - 1, Math.ceil((vy + vh) / TS) + 1);
  g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 1.2;
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    if (World.tiles[y * MW + x] !== T.WATER) continue;
    const h = hash2(x, y, 33); if (h < 0.68) continue;
    const o = Math.sin(G.t * 1.6 + h * 20) * 4.5;
    g.beginPath(); g.moveTo(x * TS + 6 + o, y * TS + h * 20 + 4); g.lineTo(x * TS + 16 + o, y * TS + h * 20 + 4); g.stroke();
  }

  for (const d of G.decals) {
    g.globalAlpha = Math.min(1, d.life / 5); g.fillStyle = d.color;
    g.beginPath(); g.ellipse(d.x, d.y + 4, d.r, d.r * 0.55, 0, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  drawTele(g);
  drawGhosts(g);

  // sắp xếp theo trục Y
  const list = [];
  for (let y = ty0; y <= Math.min(MH - 1, ty1 + 3); y++) for (let x = tx0; x <= tx1; x++)
    if (World.tiles[y * MW + x] === T.TREE) list.push({ y: (y + 1) * TS - 3, k: 0, a: x, b: y });
  const inV = (o, m = 65) => o.x > vx - m && o.x < vx + vw + m && o.y > vy - m && o.y < vy + vh + m + 45;
  for (const pr of World.props) if (inV(pr, 85)) list.push({ y: pr.y, k: 1, o: pr });
  for (const c of World.chests) if (inV(c)) list.push({ y: c.y, k: 2, o: c });
  for (const h of World.herbs) if (!h.taken && inV(h)) list.push({ y: h.y, k: 3, o: h });
  for (const n of G.npcs) if (inV(n)) list.push({ y: n.y, k: 4, o: n });
  for (const e of G.enemies) if (!e.dead && inV(e, 100)) list.push({ y: e.y, k: 5, o: e });
  if (p && G.state !== 'title') list.push({ y: p.y, k: 6, o: p });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    switch (it.k) {
      case 0: drawTree(g, it.a, it.b, p); break;
      case 1: drawProp(g, it.o); break;
      case 2: drawChest(g, it.o); break;
      case 3: drawHerb(g, it.o); break;
      case 4: drawNpc(g, it.o); break;
      case 5: drawEnemy(g, it.o); break;
      case 6: drawHero(g, it.o); break;
    }
  }

  for (const e of G.enemies) {
    if (e.dead || e.type === 'boss' || !(e.showBar > 0 || (e.hp < e.maxhp * 0.999 && e.state !== 'idle'))) continue;
    if (!inV(e)) continue;
    const top = e.type === 'golem' ? 62 : e.type === 'bat' ? 38 : 40;
    drawBar(g, e.x, e.y - top, 32, e.hp / e.maxhp, e.type === 'golem' ? '#e59a3a' : '#ef4c3e');
    g.font = '700 8.5px "Be Vietnam Pro", sans-serif'; g.textAlign = 'center';
    g.fillStyle = '#eee'; g.lineWidth = 3; g.strokeStyle = '#000';
    g.strokeText(`C${e.lvl}`, e.x, e.y - top - 3); g.fillText(`C${e.lvl}`, e.x, e.y - top - 3);
  }
  drawPickups(g); drawFx(g); drawProjs(g); drawParts(g);
  const zCur = p && G.state !== 'title' ? zoneAt(p.x, p.y) : 3;
  updateAmbientParticles(dt, vx, vy, vw, vh, zCur);
  drawAmbientParticles(g, zCur);
  drawLighting(g, vx, vy, vw, vh, sx, sy);

  g.setTransform(z, 0, 0, z, Math.round(-vx * z + sx), Math.round(-vy * z + sy));
  drawQuestCompass(g, p);
  drawReticle(g);
  drawTexts(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

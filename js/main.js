'use strict';
/* ===== Khởi động, điều khiển (an toàn bộ gõ tiếng Việt), vòng lặp ===== */
function startAudio() { SFX.init(); SFX.resume(); }

function toTitle() {
  G.state = 'title'; G.p = null; G.enemies = []; G.projs = []; G.tele = []; G.ghosts = [];
  G.bossActive = false; G.boss = null; G.camInit = false;
  G.npcs = Object.keys(NPCS).map((id) => ({ id, x: World.npcPos[id].x, y: World.npcPos[id].y, t: rand(0, 10) }));
  UI.showHud(false);
  $('#title').classList.remove('hidden'); $('#select').classList.add('hidden');
  $('#death').classList.add('hidden'); $('#ending').classList.add('hidden');
  $('#dialog').classList.add('hidden'); $('#panel').classList.add('hidden');
  $('#btn-continue').style.display = hasSave() ? '' : 'none';
  SFX.music('title');
}
function enterGame() {
  $('#title').classList.add('hidden'); $('#select').classList.add('hidden');
  UI.showHud(true); UI.buildSkills(); UI.refreshQuest(); UI.updateTimeIcon();
  $('#fps').classList.toggle('hidden', !G.settings.fps);
  G.camInit = false; G.zoneId = -1;
  G.cam.x = G.p.x; G.cam.y = G.p.y;
  amb.a = nightFactor();
}

function buildSelect() {
  const box = $('#select .cards'); box.innerHTML = '';
  Object.entries(CLASSES).forEach(([id, c]) => {
    const card = el('div', 'card', `
      <div class="cic">${ico(c.icon)}</div>
      <h3>${c.name}</h3>
      <p>${c.desc}</p>
      <div class="st">
        <div><span>Sinh lực</span><b>${c.hp}</b></div>
        <div><span>Mana</span><b>${c.mp}</b></div>
        <div><span>Công</span><b>${c.atk}</b></div>
        <div><span>Thủ</span><b>${c.def}</b></div>
        <div><span>Kiểu đánh</span><b>${c.range}</b></div>
      </div>
      <div class="sk-prev">
        <b>Q:</b> ${c.skills.q.name}<br>
        <b>E:</b> ${c.skills.e.name}<br>
        <b>R:</b> ${c.skills.r.name}
      </div>`);
    card.style.setProperty('--c', c.color);
    card.onclick = () => { startAudio(); SFX.play('ui'); startNew(id); enterGame(); };
    box.appendChild(card);
  });
}

/* ----- Đầu vào (ánh xạ ev.code để không kẹt phím khi bật Telex/VNI) ----- */
function keyFromEvent(ev) {
  const c = ev.code;
  if (c === 'Space') return ' ';
  if (c === 'Escape') return 'escape';
  if (c === 'Enter') return 'enter';
  if (c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') return c.toLowerCase();
  if (c && c.startsWith('Key')) return c.slice(3).toLowerCase();
  if (c && c.startsWith('Digit')) return c.slice(5);
  return ev.key.toLowerCase();
}
window.addEventListener('keydown', (ev) => {
  const k = keyFromEvent(ev);
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) ev.preventDefault();
  if (ev.repeat) { keys[k] = true; return; }
  keys[k] = true;
  startAudio();
  if (G.state === 'dialog') {
    if (k === 'f' || k === 'enter' || k === ' ') UI.dialogAdvance();
    if (/^[1-9]$/.test(k)) UI.dialogKey(+k - 1);
    if (k === 'escape') UI.closeDialog();
    return;
  }
  if (G.state === 'panel') {
    if (k === 'escape') UI.closePanel();
    if (k === 'i' || k === 'c') UI.togglePanel('inv');
    if (k === 'l') UI.togglePanel('quest');
    if (k === 'm') UI.togglePanel('map');
    return;
  }
  if (G.state === 'title') {
    if (k === 'escape' && !$('#panel').classList.contains('hidden')) UI.closePanel();
    return;
  }
  if (G.state !== 'play') return;
  if (k === ' ') tryRoll();
  else if (k === 'q') useSkill('q');
  else if (k === 'e') useSkill('e');
  else if (k === 'r') useSkill('r');
  else if (k === 'f' || k === 'enter') interact();
  else if (k === '1') usePotion('hp');
  else if (k === '2') usePotion('mp');
  else if (k === 'i' || k === 'c') UI.openPanel('inv');
  else if (k === 'l') UI.openPanel('quest');
  else if (k === 'm') UI.openPanel('map');
  else if (k === 'escape' || k === 'p') UI.openPanel('pause');
});
window.addEventListener('keyup', (ev) => { keys[keyFromEvent(ev)] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; btn.atk = false; });

cv.addEventListener('mousemove', (ev) => { mouse.x = ev.clientX * G.dpr; mouse.y = ev.clientY * G.dpr; });
cv.addEventListener('mousedown', (ev) => {
  startAudio(); mouse.x = ev.clientX * G.dpr; mouse.y = ev.clientY * G.dpr;
  if (G.state === 'dialog') return UI.dialogAdvance();
  if (G.state !== 'play') return;
  if (ev.button === 0) mouse.down = true;
  if (ev.button === 2) useSkill('q');
});
window.addEventListener('mouseup', (ev) => { if (ev.button === 0) mouse.down = false; });
cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
$('#dialog').addEventListener('click', (ev) => { if (!ev.target.closest('button')) UI.dialogAdvance(); });
document.querySelectorAll('#quickbtns button').forEach((b) => (b.onclick = () => { startAudio(); UI.togglePanel(b.dataset.p); }));
$('#mini-wrap').onclick = () => { startAudio(); UI.togglePanel('map'); };
$('#btn-time').onclick = () => {
  startAudio();
  const order = ['auto', 'day', 'dusk', 'night'];
  const i = (order.indexOf(G.settings.timeMode) + 1) % order.length;
  G.settings.timeMode = order[i];
  UI.updateTimeIcon();
  UI.toast(`Ánh sáng: ${{ auto: 'Tự động', day: 'Ban ngày', dusk: 'Hoàng hôn', night: 'Ban đêm' }[G.settings.timeMode]}`, 'info');
  saveGame();
};
$('#btn-mute').onclick = () => {
  startAudio();
  const muted = SFX.toggleMute();
  $('#btn-mute').innerHTML = ico(muted ? 'mute' : 'sound', 'sm');
};
$('#btn-full').onclick = () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
};

/* Cảm ứng */
function setupTouch() {
  const joyEl = $('#joy'), stick = $('#stick');
  let jid = null;
  const jm = (t) => {
    const r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = t.clientX - cx, dy = t.clientY - cy; const d = Math.hypot(dx, dy), m = r.width / 2;
    if (d > m) { dx = (dx / d) * m; dy = (dy / d) * m; }
    joy.x = dx / m; joy.y = dy / m; joy.active = true;
    stick.style.transform = `translate(${dx}px,${dy}px)`;
    if (Math.hypot(joy.x, joy.y) < 0.15) { joy.x = 0; joy.y = 0; }
  };
  joyEl.addEventListener('touchstart', (e) => { e.preventDefault(); jid = e.changedTouches[0].identifier; jm(e.changedTouches[0]); }, { passive: false });
  joyEl.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === jid) jm(t); }, { passive: false });
  const jend = (e) => { for (const t of e.changedTouches) if (t.identifier === jid) { jid = null; joy.x = joy.y = 0; joy.active = false; stick.style.transform = ''; } };
  joyEl.addEventListener('touchend', jend); joyEl.addEventListener('touchcancel', jend);
  const bind = (id, down, up) => {
    const b = $(id);
    if (!b) return;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); startAudio(); if (G.state === 'dialog') return UI.dialogAdvance(); if (G.state === 'play') down(); }, { passive: false });
    if (up) { b.addEventListener('touchend', (e) => { e.preventDefault(); up(); }); b.addEventListener('touchcancel', up); }
  };
  bind('#tb-atk', () => (btn.atk = true), () => (btn.atk = false));
  bind('#tb-q', () => useSkill('q')); bind('#tb-e', () => useSkill('e')); bind('#tb-r', () => useSkill('r'));
  bind('#tb-roll', tryRoll); bind('#tb-f', interact);
  bind('#tb-hp', () => usePotion('hp')); bind('#tb-mp', () => usePotion('mp'));
}
window.addEventListener('touchstart', function once() {
  G.touch = true; $('#touch').classList.remove('hidden'); window.removeEventListener('touchstart', once);
}, { passive: true });
setupTouch();

/* ----- Nút menu ----- */
$('#btn-new').onclick = () => { startAudio(); SFX.play('ui'); $('#title').classList.add('hidden'); $('#select').classList.remove('hidden'); };
$('#btn-back').onclick = () => { SFX.play('ui'); $('#select').classList.add('hidden'); $('#title').classList.remove('hidden'); };
$('#btn-continue').onclick = () => { startAudio(); SFX.play('ui'); if (startContinue()) enterGame(); };
$('#btn-help').onclick = () => { startAudio(); SFX.play('ui'); UI.openPanel('help'); };
$('#btn-respawn').onclick = () => { SFX.play('ui'); respawnPlayer(); };
$('#btn-endcont').onclick = () => { $('#ending').classList.add('hidden'); G.state = 'play'; };
$('#btn-endtitle').onclick = () => { saveGame(); $('#ending').classList.add('hidden'); toTitle(); };
$('#vol-mus').oninput = (e) => { startAudio(); SFX.setVol('mus', +e.target.value); };
$('#vol-sfx').oninput = (e) => { startAudio(); SFX.setVol('sfx', +e.target.value); };
$('#title').addEventListener('pointerdown', () => { startAudio(); SFX.music('title'); }, { once: true });

/* ----- Vòng lặp & FPS ----- */
let last = performance.now(), fpsAcc = 0, fpsCnt = 0, fpsT = 0;
function frame(now) {
  const rawDt = (now - last) / 1000;
  let dt = Math.min(0.05, Math.max(0.001, rawDt)); last = now;
  G.t += dt;
  fpsAcc += rawDt; fpsCnt++; fpsT += rawDt;
  if (fpsT >= 0.4 && G.settings.fps) {
    $('#fps').textContent = `${Math.round(fpsCnt / fpsAcc)} FPS`;
    fpsAcc = fpsCnt = fpsT = 0;
  }
  try {
    if (G.state === 'play') {
      if (G.hitstop > 0) { G.hitstop -= dt; dt = 0; }
      if (dt > 0) updateWorld(dt);
    } else if (G.state === 'dead') {
      updateWorld(dt * 0.5);
    } else if (G.state === 'title' || G.state === 'select') {
      for (const q of G.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.grav * dt; q.vx *= 1 - 2 * dt; }
      G.parts = G.parts.filter((q) => q.life > 0);
      for (const ch of World.chimneys) {
        if (Math.random() < dt * 2.4 && G.parts.length < 300) {
          G.parts.push({ x: ch.x + rand(-2, 2), y: ch.y, vx: rand(6, 18), vy: rand(-28, -16), life: rand(1.4, 2.2), max: 2.2, size: rand(5, 9), color: 'rgba(225,220,210,.26)', grav: -3, glow: false });
        }
      }
      G.time += dt * 3;
    }
    updateAmbient(dt, G.p && G.state !== 'title' ? zoneAt(G.p.x, G.p.y) : 3);
    render(dt);
    UI.update(dt);
  } catch (err) {
    console.error(err);
    window.__err = (window.__err || 0) + 1;
    if (window.__err === 1) window.__firstErr = String(err && err.stack || err);
  }
  requestAnimationFrame(frame);
}

function boot() {
  resize(); genWorld(); bakeWorld(); buildSelect();
  G.time = 40;
  toTitle();
  requestAnimationFrame(frame);
}
boot();

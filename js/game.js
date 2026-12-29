'use strict';
/* ===== Trạng thái & logic game ===== */
const G = {
  state: 'title', t: 0, time: 0, p: null, enemies: [], projs: [], tele: [], parts: [], texts: [], fx: [], pickups: [],
  ghosts: [], npcs: [], decals: [], delayed: [], respawns: [],
  cam: { x: VX * TS, y: VY * TS, zoom: 2 }, shake: 0, hitstop: 0, flags: {},
  boss: null, bossActive: false, shop: [], shopLvl: 0, zoneId: 3, interact: null, touch: false, flash: 0,
  stats: { crits: 0, maxHit: 0, goldEarned: 0, chests: 0, upgrades: 0, deaths: 0 },
  settings: { timeMode: 'auto', shake: true, fps: false },
};
const INV_MAX = 24;
const MAX_UPG = 5;
const later = (sec, fn) => G.delayed.push({ t: sec, fn });
const xpNeed = (L) => Math.floor(30 * Math.pow(L, 1.58));
const itemValue = (it) => Math.round((10 + it.ilvl * 6) * (1 + it.rar * 1.1) * (1 + (it.upg || 0) * 0.35));
const upgradeCost = (it) => Math.round((30 + it.ilvl * 12 + it.rar * 22) * Math.pow(1.65, it.upg || 0));

/* ----- Vật phẩm & Cường hóa ----- */
function rollRarity(bias = 0) {
  const w = [58, 27, 10.5, 3.8, 0.7].map((v, i) => (i ? v * (1 + bias * 0.9) : Math.max(5, v - bias * 12)));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 5; i++) { r -= w[i]; if (r <= 0) return i; }
  return 0;
}
function itemStats(it) {
  const m = 1 + (it.upg || 0) * 0.18;
  return {
    atk: Math.round((it.atk || 0) * m),
    def: Math.round((it.def || 0) * m),
    hp: Math.round((it.hp || 0) * m),
    mp: Math.round((it.mp || 0) * m),
    crit: (it.crit || 0) * (1 + (it.upg || 0) * 0.1),
    spd: Math.round((it.spd || 0) * (1 + (it.upg || 0) * 0.1)),
    aspd: (it.aspd || 0) * (1 + (it.upg || 0) * 0.1),
  };
}
function makeItem(slot, ilvl, rar, cls) {
  cls = cls || (G.p ? G.p.cls : 'warrior');
  const c = CLASSES[cls];
  if (rar === undefined || rar === null) rar = rollRarity(0);
  const it = { id: Math.random().toString(36).slice(2), slot, rar, ilvl, upg: 0, atk: 0, def: 0, hp: 0, mp: 0, crit: 0, spd: 0, aspd: 0 };
  const mult = 1 + rar * 0.3, tier = Math.min(4, Math.floor(ilvl / 3));
  if (slot === 'weapon') {
    it.name = c.weapons[tier]; it.icon = c.wicon;
    it.atk = Math.round((3 + ilvl * 2.15) * mult * rand(0.92, 1.08));
    if (rar >= 1) it.crit = +(rand(0.01, 0.022) * rar).toFixed(3);
    if (rar >= 3) it.aspd = +(0.05 * (rar - 2)).toFixed(2);
  } else if (slot === 'armor') {
    it.name = ARMOR_NAMES[tier]; it.icon = 'armor';
    it.def = Math.round((2 + ilvl * 1.35) * mult * rand(0.92, 1.08));
    if (rar >= 1) it.hp = Math.round(ilvl * 3.2 * rar);
    if (rar >= 3) it.spd = 3 * (rar - 2);
  } else {
    it.name = pick(CHARM_NAMES); it.icon = pick(['ring', 'amulet', 'charm']);
    const stats = ['hp', 'mp', 'crit', 'spd', 'atk', 'def'].sort(() => Math.random() - 0.5).slice(0, 1 + (rar >= 2 ? 1 : 0) + (rar >= 4 ? 1 : 0));
    stats.forEach((s) => {
      if (s === 'hp') it.hp = Math.round((ilvl * 4 + 10) * mult);
      if (s === 'mp') it.mp = Math.round((ilvl * 3 + 8) * mult);
      if (s === 'crit') it.crit = +(0.02 + 0.012 * (rar + 1)).toFixed(3);
      if (s === 'spd') it.spd = 3 + rar * 2;
      if (s === 'atk') it.atk = Math.round((ilvl * 0.9 + 2) * mult);
      if (s === 'def') it.def = Math.round((ilvl * 0.6 + 1) * mult);
    });
  }
  if (rar >= 2) it.name += ' ' + pick(EPITHETS);
  it.value = itemValue(it);
  return it;
}
function itemDisplayName(it) { return it.upg ? `${it.name} +${it.upg}` : it.name; }
function itemLines(it) {
  const s = itemStats(it), l = [];
  if (s.atk) l.push(`+${s.atk} Công`);
  if (s.def) l.push(`+${s.def} Thủ`);
  if (s.hp) l.push(`+${s.hp} Máu`);
  if (s.mp) l.push(`+${s.mp} Mana`);
  if (s.crit) l.push(`+${(s.crit * 100).toFixed(1)}% Bạo kích`);
  if (s.spd) l.push(`+${s.spd}% Tốc chạy`);
  if (s.aspd) l.push(`+${Math.round(s.aspd * 100)}% Tốc đánh`);
  return l;
}
function upgradeItem(it) {
  if (!it || (it.upg || 0) >= MAX_UPG) return false;
  const cost = upgradeCost(it);
  if (G.p.gold < cost) { UI.toast('Không đủ vàng để cường hóa!', 'warn'); return false; }
  G.p.gold -= cost;
  it.upg = (it.upg || 0) + 1;
  it.value = itemValue(it);
  G.stats.upgrades++;
  recalc(G.p);
  SFX.play('forge');
  UI.toast(`Cường hóa thành công: <b style="color:${RARITY[it.rar].c}">${itemDisplayName(it)}</b>`, 'quest');
  burst(G.p.x, G.p.y - 12, 22, { color: '#ffdf80', speed: 120, life: 0.6, size: 2.8, glow: true });
  saveGame();
  return true;
}
function fixLegacyIcon(it) {
  if (!it) return it;
  const known = ['sword', 'bow', 'staff', 'armor', 'ring', 'amulet', 'charm'];
  if (!known.includes(it.icon)) {
    it.icon = it.slot === 'weapon' ? (CLASSES[G.p ? G.p.cls : 'warrior'].wicon) : it.slot === 'armor' ? 'armor' : 'amulet';
  }
  if (it.upg === undefined) it.upg = 0;
  return it;
}

function recalc(p) {
  const c = CLASSES[p.cls], L = p.lvl;
  const a = p.attr || (p.attr = { str: 0, agi: 0, int: 0, vit: 0 });
  const s = {
    atk: c.atk + (L - 1) * 2.2 + a.str * 2,
    def: c.def + (L - 1) + a.vit * 0.6,
    maxhp: c.hp + (L - 1) * 14 + a.vit * 16,
    maxmp: c.mp + (L - 1) * 4 + a.int * 8,
    crit: 0.06 + a.agi * 0.008,
    spd: c.speed + a.agi * 1.5,
    aspd: a.agi * 0.01,
    regen: c.mpRegen + a.int * 0.5,
  };
  for (const k of ['weapon', 'armor', 'charm']) {
    const it = p.eq[k]; if (!it) continue;
    const is = itemStats(it);
    s.atk += is.atk; s.def += is.def; s.maxhp += is.hp; s.maxmp += is.mp;
    s.crit += is.crit; s.spd *= 1 + is.spd / 100; s.aspd += is.aspd;
  }
  s.atk = Math.round(s.atk); s.def = Math.round(s.def); s.maxhp = Math.round(s.maxhp); s.maxmp = Math.round(s.maxmp);
  s.crit = Math.min(0.75, s.crit);
  p.s = s; p.hp = Math.min(p.hp, s.maxhp); p.mp = Math.min(p.mp, s.maxmp);
}
function addItem(it) {
  if (G.p.inv.length >= INV_MAX) return false;
  G.p.inv.push(it); return true;
}
function spendAttr(id) {
  const p = G.p;
  if (!p || p.attrPts <= 0 || !p.attr) return;
  p.attr[id] = (p.attr[id] || 0) + 1;
  p.attrPts--;
  const prevHp = p.s.maxhp, prevMp = p.s.maxmp;
  recalc(p);
  if (p.s.maxhp > prevHp) p.hp += p.s.maxhp - prevHp;
  if (p.s.maxmp > prevMp) p.mp += p.s.maxmp - prevMp;
  SFX.play('ui');
}

/* ----- Người chơi ----- */
function newPlayer(cls) {
  const c = CLASSES[cls];
  const p = {
    cls, x: (VX + 0.5) * TS, y: (VY + 2.5) * TS, vx: 0, vy: 0, kx: 0, ky: 0, r: 11, cr: 7, aim: 0, flip: 1,
    lvl: 1, xp: 0, hp: c.hp, mp: c.mp, gold: 30, herbs: 0,
    potions: { hp: 3, mp: 1 }, inv: [], eq: { weapon: null, armor: null, charm: null }, quests: {}, kills: 0,
    attr: { str: 0, agi: 0, int: 0, vit: 0 }, attrPts: 0,
    cd: { atk: 0, q: 0, e: 0, r: 0, roll: 0, pot: 0 }, roll: 0, rollA: 0, invuln: 0, combo: 0, comboT: 0,
    flash: 0, alive: true, walk: 0, atkAnim: 0, spin: 0, leap: null, auraT: 0, nearFire: false, fireTick: 0,
  };
  G.p = p;
  p.eq.weapon = makeItem('weapon', 1, 0, cls);
  recalc(p); p.hp = p.s.maxhp; p.mp = p.s.maxmp;
  return p;
}
function addXp(n) {
  const p = G.p; p.xp += n;
  while (p.xp >= xpNeed(p.lvl)) {
    p.xp -= xpNeed(p.lvl); p.lvl++; p.attrPts = (p.attrPts || 0) + 3;
    recalc(p); p.hp = p.s.maxhp; p.mp = p.s.maxmp;
    UI.toast(`Lên cấp ${p.lvl}! +3 điểm tiềm năng`, 'level'); SFX.play('level');
    burst(p.x, p.y - 10, 44, { color: '#ffe27a', speed: 170, life: 0.95, size: 3.2, grav: -35, glow: true });
    addFx({ type: 'ring', x: p.x, y: p.y, r: 128, dur: 0.72, color: '255,222,118', thick: true });
    refreshShop(true);
  }
}
function addShake(n) { if (G.settings.shake) G.shake = Math.max(G.shake, n); }
function hurtPlayer(dmg, sx, sy, kb = 180) {
  const p = G.p;
  if (!p.alive || p.invuln > 0 || p.roll > 0 || p.leap) return false;
  const auraMul = p.auraT > 0 ? 0.65 : 1;
  const real = Math.max(1, Math.round(dmg * auraMul * 60 / (60 + p.s.def * 2.5)));
  p.hp -= real; p.invuln = 0.55; p.flash = 0.22; addShake(9); G.flash = 0.28;
  const a = Math.atan2(p.y - sy, p.x - sx); p.kx = Math.cos(a) * kb; p.ky = Math.sin(a) * kb;
  floatText(p.x, p.y - 24, `-${real}`, '#ff6060', 17, false);
  burst(p.x, p.y - 8, 11, { color: '#d03434', speed: 145, life: 0.48, size: 2.6 });
  SFX.play('hurt');
  if (p.hp <= 0) killPlayer();
  return true;
}
function killPlayer() {
  const p = G.p;
  p.hp = 0; p.alive = false; G.state = 'dead'; G.stats.deaths++;
  SFX.play('death'); burst(p.x, p.y - 8, 44, { color: '#c03030', speed: 200, life: 1, size: 3 });
  G.bossActive = false;
  setTimeout(() => UI.showDeath(), 880);
}
function respawnPlayer() {
  const p = G.p;
  p.alive = true; p.hp = p.s.maxhp; p.mp = p.s.maxmp; p.gold = Math.floor(p.gold * 0.9);
  p.x = (VX + 0.5) * TS; p.y = (VY + 2.5) * TS; p.kx = p.ky = 0; p.invuln = 2; p.leap = null; p.roll = 0; p.auraT = 0;
  G.state = 'play'; spawnAllEnemies(); G.bossActive = false; if (G.boss && G.boss.dead) G.boss = null;
  UI.hideDeath(); saveGame();
}

/* ----- Hiệu ứng ----- */
function burst(x, y, n, o = {}) {
  for (let i = 0; i < n && G.parts.length < 950; i++) {
    const a = o.angle !== undefined ? o.angle + rand(-(o.spread || 0.4), o.spread || 0.4) : rand(0, TAU);
    const sp = rand(0.3, 1) * (o.speed || 100);
    G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.55, 1) * (o.life || 0.6), max: o.life || 0.6, size: o.size || 2, color: o.color || '#fff', grav: o.grav || 0, glow: o.glow || false });
  }
}
function floatText(x, y, text, color, size = 14, crit = false) {
  G.texts.push({ x: x + rand(-7, 7), y, text, color, size, life: crit ? 1.05 : 0.85, max: crit ? 1.05 : 0.85, crit });
}
function addFx(f) { f.t = 0; G.fx.push(f); }
function addDecal(x, y, color, r) { G.decals.push({ x, y, color, r, life: 25 }); if (G.decals.length > 120) G.decals.shift(); }
function addGhost(p, color) { G.ghosts.push({ x: p.x, y: p.y, flip: p.flip, life: 0.24, max: 0.24, color: color || CLASSES[p.cls].color }); }

/* ----- Kẻ địch ----- */
function spawnEnemy(type, x, y, lvl) {
  const d = ENEMIES[type];
  lvl = lvl || randi(d.lvl[0], d.lvl[1]);
  const sc = 1 + 0.18 * (lvl - 1);
  const e = {
    type, x, y, hx: x, hy: y, r: d.r, cr: d.r * 0.7, lvl, hp: d.hp * sc, maxhp: d.hp * sc, dmg: d.dmg * sc, speed: d.speed,
    state: 'idle', st: 0, t: rand(0, 10), kx: 0, ky: 0, flash: 0, stun: 0, slow: 0, burn: 0, burnTick: 0,
    dead: false, atkCd: rand(0.3, 1.5), hitCd: 0, wt: rand(0, 2), wa: 0, wm: false, face: 1, sd: Math.random() < 0.5 ? 1 : -1,
    did: false, la: 0, showBar: 0, atkT: 2, phase: 1, lastPhase: 1,
  };
  G.enemies.push(e);
  return e;
}
function spawnAllEnemies() {
  G.enemies = []; G.projs = []; G.tele = []; G.respawns = [];
  for (const s of World.spawns) {
    if (s.type === 'boss') { if (G.flags.bossDead) continue; G.boss = spawnEnemy('boss', s.x, s.y); continue; }
    spawnEnemy(s.type, s.x, s.y);
  }
}
function lootFor(e) {
  const d = ENEMIES[e.type];
  const g = randi(d.gold[0], d.gold[1]) + Math.floor(e.lvl * 0.8);
  const n = Math.min(5, 1 + Math.floor(g / 8));
  for (let i = 0; i < n; i++) G.pickups.push({ kind: 'gold', v: Math.ceil(g / n), x: e.x, y: e.y, vx: rand(-90, 90), vy: rand(-110, -30), t: 0, life: 40 });
  const chance = { slime: 0.08, wolf: 0.11, bat: 0.1, skeleton: 0.16, golem: 0.5, boss: 1 }[e.type];
  const bias = { golem: 1.2, boss: 3, skeleton: 0.35 }[e.type] || 0;
  const drops = [];
  if (Math.random() < chance) drops.push(makeItem(pick(['weapon', 'armor', 'charm', 'weapon', 'armor']), Math.max(1, e.lvl - 1 + randi(0, 1)), rollRarity(bias)));
  if (e.type === 'boss') { drops.push(makeItem('weapon', 13, 4)); drops.push(makeItem('armor', 12, 3)); }
  drops.forEach((it) => G.pickups.push({ kind: 'item', it, x: e.x, y: e.y, vx: rand(-60, 60), vy: rand(-90, -40), t: 0, life: 120 }));
  if (Math.random() < 0.15) G.pickups.push({ kind: 'hp', x: e.x, y: e.y, vx: rand(-60, 60), vy: rand(-80, -30), t: 0, life: 60 });
  if (Math.random() < 0.09) G.pickups.push({ kind: 'mp', x: e.x, y: e.y, vx: rand(-60, 60), vy: rand(-80, -30), t: 0, life: 60 });
}
function killEnemy(e) {
  if (e.dead) return;
  const p = G.p;
  e.dead = true; p.kills++;
  burst(e.x, e.y - 6, e.type === 'boss' ? 95 : 20, { color: e.type === 'slime' ? '#7bd36b' : e.type === 'skeleton' ? '#e8e4d0' : e.type === 'golem' ? '#9aa0a8' : '#c03838', speed: 180, life: 0.72, size: 3.1, glow: e.type === 'boss' });
  addDecal(e.x, e.y, e.type === 'slime' ? 'rgba(90,190,80,.42)' : e.type === 'skeleton' || e.type === 'golem' ? 'rgba(120,120,120,.38)' : 'rgba(120,22,22,.46)', e.r * 1.1);
  SFX.play('kill'); G.hitstop = Math.max(G.hitstop, e.type === 'boss' ? 0.36 : 0.045);
  lootFor(e);
  addXp(Math.round((6 + 4 * e.lvl) * ENEMIES[e.type].xp));
  questKill(e.type);
  if (e.type !== 'boss') G.respawns.push({ type: e.type, x: e.hx, y: e.hy, lvl: e.lvl, t: 95 });
  else {
    G.flags.bossDead = true; G.bossActive = false; addShake(28);
    UI.banner('LÃNH CHÚA TRO ĐÃ BỊ HẠ GỤC', '#ffd27a');
    G.enemies.forEach((x) => { if (x !== e && !x.dead && x.summoned) { x.hp = 0; x.dead = true; } });
    SFX.play('level'); saveGame();
    if (!p.quests.q_boss) setTimeout(() => UI.showEnding(), 1600);
  }
}
function damageEnemy(e, dmg, o = {}) {
  if (e.dead) return;
  const p = G.p;
  const crit = o.crit !== undefined ? o.crit : Math.random() < p.s.crit;
  const v = Math.max(1, Math.round(dmg * rand(0.92, 1.08) * (crit ? 1.9 : 1)));
  e.hp -= v; e.flash = 0.13; e.showBar = 4.5;
  if (crit) G.stats.crits++;
  if (v > G.stats.maxHit) G.stats.maxHit = v;
  if (e.state === 'idle') e.state = 'chase';
  floatText(e.x, e.y - e.r - 15, crit ? `${v}!` : `${v}`, o.color || (crit ? '#ffd447' : '#fff'), crit ? 20 : 14, crit);
  burst(e.x, e.y - 6, crit ? 12 : 6, { color: o.color || '#fff', speed: 125, life: 0.3, size: 2.2, angle: o.ang, spread: 1, glow: crit });
  if (!o.silent) SFX.play(crit ? 'crit' : 'hit');
  if (o.kb && e.type !== 'boss') {
    const a = Math.atan2(e.y - (o.sy !== undefined ? o.sy : p.y), e.x - (o.sx !== undefined ? o.sx : p.x));
    const k = e.type === 'golem' ? o.kb * 0.35 : o.kb;
    e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k;
  }
  if (o.stun && e.type !== 'boss') e.stun = Math.max(e.stun, o.stun);
  if (o.slow) e.slow = Math.max(e.slow, o.slow);
  if (o.burn) e.burn = Math.max(e.burn, o.burn);
  if (e.state === 'windup' && e.type !== 'golem' && e.type !== 'boss' && Math.random() < 0.35) { e.state = 'chase'; e.atkCd = 0.6; }
  if (!o.silent) { G.hitstop = Math.max(G.hitstop, crit ? 0.052 : 0.022); addShake(crit ? 4.5 : 1.8); }
  if (e.hp <= 0) killEnemy(e);
}
function aoeDamage(x, y, r, dmg, o = {}) {
  let n = 0;
  for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) <= r + e.r) { damageEnemy(e, dmg, { ...o, sx: x, sy: y }); n++; }
  return n;
}
function enemyShoot(e, ang, speed, dmg, color = '#e8e4d0', r = 4, life = 2.2) {
  G.projs.push({ owner: 'e', x: e.x, y: e.y - 6, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, dmg, life, color, ang });
}
function addTele(x, y, r, dur, dmg, owner, o = {}) {
  G.tele.push({ x, y, r, t: 0, dur, dmg, owner, color: o.color || '255,60,40', stun: o.stun, slow: o.slow, big: o.big, burn: o.burn, kind: o.kind || 'circle', meteor: o.meteor });
}
function lerpAngle(a, b, t) { return a + angDiff(b, a) * clamp(t, 0, 1); }

function updateEnemy(e, dt) {
  const p = G.p, D = ENEMIES[e.type];
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.showBar > 0) e.showBar -= dt;
  if (e.hitCd > 0) e.hitCd -= dt;
  if (e.atkCd > 0) e.atkCd -= dt;
  if (e.slow > 0) e.slow -= dt;
  if (e.burn > 0) {
    e.burn -= dt; e.burnTick -= dt;
    if (Math.random() < dt * 10) burst(e.x + rand(-8, 8), e.y - 6, 1, { color: '#ff8a3a', speed: 30, life: 0.35, size: 2.2, grav: -60, glow: true });
    if (e.burnTick <= 0 && !e.dead) { e.burnTick = 0.55; damageEnemy(e, Math.max(2, p.s.atk * 0.28), { crit: false, color: '#ff9a44', silent: true }); if (e.dead) return; }
  }
  if (e.kx || e.ky) {
    moveWithCollision(e, e.kx * dt, e.ky * dt);
    const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f;
    if (Math.abs(e.kx) + Math.abs(e.ky) < 4) e.kx = e.ky = 0;
  }
  if (e.stun > 0) { e.stun -= dt; return; }
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const sp = e.speed * (e.slow > 0 ? 0.5 : 1);
  const safe = zoneAt(p.x, p.y) === 3 || !p.alive;
  const mv = (a, s) => moveWithCollision(e, Math.cos(a) * s * dt, Math.sin(a) * s * dt);

  if (e.type === 'boss') return updateBoss(e, dt, d, ang);

  if (e.state === 'idle') {
    e.wt -= dt;
    if (e.wt <= 0) { e.wa = rand(0, TAU); e.wm = Math.random() < 0.5; e.wt = rand(1, 3); }
    if (Math.hypot(e.hx - e.x, e.hy - e.y) > 110) { e.wa = Math.atan2(e.hy - e.y, e.hx - e.x); e.wm = true; }
    if (e.wm) { mv(e.wa, sp * 0.3); if (Math.cos(e.wa) !== 0) e.face = Math.cos(e.wa) > 0 ? 1 : -1; }
    if (!safe && d < D.aggro) { e.state = 'chase'; floatText(e.x, e.y - e.r - 16, '!', '#ff6a5a', 17); SFX.play('alert'); }
    return;
  }
  if (e.state === 'chase' && (safe || d > D.aggro * 2.4)) { e.state = 'idle'; return; }
  if (Math.abs(dx) > 2) e.face = dx > 0 ? 1 : -1;

  switch (e.type) {
    case 'slime': case 'wolf': {
      const wolf = e.type === 'wolf';
      if (e.state === 'chase') {
        if (wolf) {
          const a2 = d > 120 ? ang : ang + e.sd * 1.2;
          mv(a2, sp * (d > 120 ? 1 : 0.7));
          if (d < 105 && e.atkCd <= 0) { e.state = 'windup'; e.st = 0.34; SFX.play('telegraph'); }
        } else {
          mv(ang, sp * (0.3 + 0.7 * Math.max(0, Math.sin(e.t * 5))));
          if (d < e.r + p.r + 26 && e.atkCd <= 0) { e.state = 'windup'; e.st = 0.45; SFX.play('telegraph'); }
        }
      } else if (e.state === 'windup') {
        e.st -= dt; e.la = ang;
        if (e.st <= 0) { e.state = 'lunge'; e.st = wolf ? 0.3 : 0.25; e.did = false; }
      } else if (e.state === 'lunge') {
        e.st -= dt; mv(e.la, wolf ? 430 : 270);
        if (!e.did && d < e.r + p.r * 0.7) e.did = hurtPlayer(e.dmg, e.x, e.y, 200) || e.did;
        if (e.st <= 0) { e.state = wolf ? 'recover' : 'chase'; e.st = 0.6; e.atkCd = wolf ? 0.8 : 1.3; e.sd = -e.sd; }
      } else if (e.state === 'recover') { e.st -= dt; mv(ang + Math.PI, sp * 0.5); if (e.st <= 0) e.state = 'chase'; }
      break;
    }
    case 'bat': {
      if (e.state === 'chase') {
        const perp = ang + Math.PI / 2, w = Math.sin(e.t * 7) * 0.9;
        moveWithCollision(e, (Math.cos(ang) * sp + Math.cos(perp) * sp * w) * dt, (Math.sin(ang) * sp + Math.sin(perp) * sp * w) * dt);
        if (d < e.r + p.r * 0.8 && e.hitCd <= 0) { if (hurtPlayer(e.dmg, e.x, e.y, 150)) { e.hitCd = 0.9; e.state = 'recover'; e.st = 0.7; } }
      } else if (e.state === 'recover') { e.st -= dt; mv(ang + Math.PI + Math.sin(e.t * 9) * 0.6, sp * 1.1); if (e.st <= 0) e.state = 'chase'; }
      break;
    }
    case 'skeleton': {
      if (e.state === 'chase') {
        if (d > 230) mv(ang, sp); else if (d < 140) mv(ang + Math.PI, sp * 0.9); else mv(ang + e.sd * Math.PI / 2, sp * 0.5);
        if (Math.random() < dt * 0.4) e.sd = -e.sd;
        if (e.atkCd <= 0 && d < 330 && rayClear(e.x, e.y, p.x, p.y)) { e.state = 'windup'; e.st = 0.65; SFX.play('telegraph'); }
      } else if (e.state === 'windup') {
        e.st -= dt; e.la = ang;
        if (e.st <= 0) { enemyShoot(e, e.la, 290, e.dmg); SFX.play('shoot'); e.state = 'chase'; e.atkCd = rand(1.6, 2.4); }
      }
      break;
    }
    case 'golem': {
      if (e.state === 'chase') {
        mv(ang, sp);
        if (d < e.r + p.r + 40 && e.atkCd <= 0) { e.state = 'windup'; e.st = 0.95; addTele(e.x, e.y, 74, 0.95, e.dmg, 'e', { big: true }); SFX.play('telegraph'); }
      } else if (e.state === 'windup') { e.st -= dt; if (e.st <= 0) { e.state = 'chase'; e.atkCd = 1.8; } }
      break;
    }
  }
}

function updateBoss(e, dt, d, ang) {
  const p = G.p, D = ENEMIES.boss;
  const hpf = e.hp / e.maxhp;
  e.phase = hpf > 0.66 ? 1 : hpf > 0.33 ? 2 : 3;
  if (e.phase > e.lastPhase && e.state !== 'idle') {
    e.lastPhase = e.phase;
    addShake(20); SFX.play('phase');
    addFx({ type: 'ring', x: e.x, y: e.y, r: 220, dur: 0.75, color: e.phase === 3 ? '255,60,40' : '255,150,50', thick: true });
    burst(e.x, e.y - 14, 52, { color: e.phase === 3 ? '#ff4a30' : '#ff9a3a', speed: 240, life: 0.9, size: 3.4, glow: true });
    UI.banner(e.phase === 3 ? 'CUỒNG NỘ TRO TÀN!' : 'NGỌN LỬA THỨC TỈNH', e.phase === 3 ? '#ff4a3a' : '#ff9a44');
  }
  const mv = (a, s) => moveWithCollision(e, Math.cos(a) * s * dt, Math.sin(a) * s * dt);
  if (e.state === 'idle') {
    if (p.alive && d < D.aggro && zoneAt(p.x, p.y) === 2) {
      e.state = 'roar'; e.st = 1.5; G.bossActive = true; SFX.play('roar'); addShake(22);
      UI.banner('LÃNH CHÚA TRO', '#ff8c52'); SFX.music('boss');
    }
    return;
  }
  if (!p.alive) { e.state = 'idle'; G.bossActive = false; e.hp = e.maxhp; e.phase = e.lastPhase = 1; return; }
  e.face = p.x >= e.x ? 1 : -1;
  const spMul = e.phase === 3 ? 1.35 : e.phase === 2 ? 1.15 : 1;
  const sp = e.speed * spMul * (e.slow > 0 ? 0.6 : 1);
  if (e.state === 'roar') { e.st -= dt; if (e.st <= 0) { e.state = 'fight'; e.atkT = 1.2; } return; }
  if (e.state === 'fight') {
    if (d > 170) mv(ang, sp); else if (d < 100) mv(ang + Math.PI, sp * 0.6); else mv(ang + (Math.sin(e.t * 0.6) > 0 ? 1 : -1) * Math.PI / 2, sp * 0.4);
    e.atkT -= dt;
    if (e.atkT <= 0) {
      const opts = ['ring', 'volley', 'charge', 'slam'];
      if (e.phase >= 2) opts.push('summon', 'ring');
      if (e.phase === 3) opts.push('slam', 'volley');
      let a = pick(opts);
      if (a === 'summon' && G.enemies.filter((x) => x.summoned && !x.dead).length >= 4) a = 'volley';
      e.atk = a;
      if (a === 'ring') { e.state = 'cast'; e.st = 0.8; SFX.play('telegraph'); }
      if (a === 'volley') { e.state = 'cast'; e.st = 0.6; e.la = ang; SFX.play('telegraph'); }
      if (a === 'charge') { e.state = 'cast'; e.st = 0.85; e.la = ang; SFX.play('roar'); }
      if (a === 'slam') {
        e.state = 'cast'; e.st = 0.5; SFX.play('telegraph');
        const n = e.phase === 3 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a2 = rand(0, TAU), rr = i === 0 ? 0 : rand(45, 145);
          const pos = findWalkablePx(p.x + Math.cos(a2) * rr, p.y + Math.sin(a2) * rr);
          addTele(pos.x, pos.y, 62, 0.9 + i * 0.14, e.dmg * 1.3, 'e');
        }
      }
      if (a === 'summon') { e.state = 'cast'; e.st = 0.9; SFX.play('roar'); addFx({ type: 'ring', x: e.x, y: e.y, r: 145, dur: 0.9, color: '175,85,255', thick: true }); }
    }
    return;
  }
  if (e.state === 'cast') {
    e.st -= dt;
    if (e.atk === 'charge') e.la = lerpAngle(e.la, ang, dt * 3);
    if (e.st <= 0) {
      if (e.atk === 'ring') {
        const n = e.phase === 3 ? 20 : 14;
        for (let i = 0; i < n; i++) enemyShoot(e, (i / n) * TAU + e.t, 170, e.dmg * 0.8, '#ff7a3a', 5, 4);
        if (e.phase === 3) later(0.45, () => { if (!e.dead) for (let i = 0; i < n; i++) enemyShoot(e, ((i + 0.5) / n) * TAU, 150, e.dmg * 0.8, '#ff7a3a', 5, 4); });
        SFX.play('boom'); addShake(10); e.state = 'fight'; e.atkT = rand(1.6, 2.4) / spMul;
      } else if (e.atk === 'volley') {
        const k = e.phase === 3 ? 4 : 3;
        for (let j = 0; j < k; j++) later(j * 0.22, () => {
          if (e.dead || !G.p.alive) return;
          const a = Math.atan2(G.p.y - e.y, G.p.x - e.x);
          for (let i = -2; i <= 2; i++) enemyShoot(e, a + i * 0.16, 260, e.dmg * 0.7, '#ffb05a', 5, 3);
          SFX.play('fire');
        });
        e.state = 'fight'; e.atkT = rand(2.2, 3) / spMul;
      } else if (e.atk === 'charge') { e.state = 'charge'; e.st = 0.6; e.did = false; SFX.play('boom'); }
      else if (e.atk === 'slam') { e.state = 'fight'; e.atkT = rand(1.8, 2.6) / spMul; }
      else if (e.atk === 'summon') {
        for (let i = 0; i < 2; i++) {
          const a = rand(0, TAU);
          const pos = findWalkablePx(e.x + Math.cos(a) * 76, e.y + Math.sin(a) * 76);
          const s = spawnEnemy('skeleton', pos.x, pos.y, 8);
          s.summoned = true; s.state = 'chase';
          burst(s.x, s.y, 16, { color: '#b574ff', speed: 110, life: 0.6, glow: true });
        }
        e.state = 'fight'; e.atkT = rand(2.4, 3.2) / spMul;
      }
    }
    return;
  }
  if (e.state === 'charge') {
    e.st -= dt;
    const hit = moveWithCollision(e, Math.cos(e.la) * 560 * dt, Math.sin(e.la) * 560 * dt);
    if (Math.random() < 0.85) burst(e.x, e.y + 8, 1, { color: '#ff8a3a', speed: 40, life: 0.4, size: 3.2, glow: true });
    if (!e.did && d < e.r + p.r * 0.7) e.did = hurtPlayer(e.dmg * 1.6, e.x, e.y, 320);
    if (e.st <= 0 || hit) { e.state = 'fight'; e.atkT = 1.2 / spMul; if (hit) { addShake(14); SFX.play('boom'); e.stun = 0.9; } }
  }
}

/* ----- Đạn & vùng báo hiệu ----- */
function updateProjs(dt) {
  const p = G.p;
  for (const pr of G.projs) {
    pr.life -= dt;
    if (pr.homing && pr.owner === 'p') {
      const target = nearestEnemy(pr.x, pr.y, 340);
      if (target) {
        const sp = Math.hypot(pr.vx, pr.vy);
        const curA = Math.atan2(pr.vy, pr.vx);
        const wantA = Math.atan2(target.y - 6 - pr.y, target.x - pr.x);
        const na = lerpAngle(curA, wantA, dt * 8);
        pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp; pr.ang = na;
      }
    }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.life <= 0) { pr.dead = true; if (pr.explode) explodeProj(pr); continue; }
    if (solidAt(pr.x, pr.y) && !pr.ghost) { pr.dead = true; burst(pr.x, pr.y, 6, { color: pr.color, speed: 80, life: 0.3, glow: true }); if (pr.explode) explodeProj(pr); continue; }
    if (Math.random() < 0.65 && G.parts.length < 900) G.parts.push({ x: pr.x, y: pr.y, vx: rand(-10, 10), vy: rand(-10, 10), life: 0.24, max: 0.24, size: pr.r * 0.72, color: pr.color, grav: 0, glow: true });
    if (pr.owner === 'e') {
      if (p.alive && Math.hypot(p.x - pr.x, p.y - (pr.y + 6)) < pr.r + 8) { if (hurtPlayer(pr.dmg, pr.x - pr.vx * 0.01, pr.y - pr.vy * 0.01, 150)) pr.dead = true; }
    } else {
      for (const e of G.enemies) {
        if (e.dead || (pr.hitList && pr.hitList.includes(e))) continue;
        if (Math.hypot(e.x - pr.x, e.y - 6 - pr.y) < e.r + pr.r) {
          if (pr.explode) { pr.dead = true; explodeProj(pr); break; }
          damageEnemy(e, pr.dmg, { kb: pr.kb || 60, sx: pr.x - pr.vx * 0.05, sy: pr.y - pr.vy * 0.05, ang: pr.ang, burn: pr.burn });
          if (pr.pierce) (pr.hitList = pr.hitList || []).push(e); else { pr.dead = true; break; }
        }
      }
    }
  }
  G.projs = G.projs.filter((x) => !x.dead);
}
function explodeProj(pr) {
  burst(pr.x, pr.y, 24, { color: '#ff9a3a', speed: 175, life: 0.5, size: 3, glow: true });
  addFx({ type: 'ring', x: pr.x, y: pr.y, r: pr.explode, dur: 0.32, color: '255,150,60' });
  SFX.play('boom');
  aoeDamage(pr.x, pr.y, pr.explode, pr.dmg, { kb: 120, burn: pr.burn });
  addShake(4);
}
function updateTele(dt) {
  const p = G.p;
  for (const t of G.tele) {
    t.t += dt;
    if (t.t < t.dur) continue;
    t.done = true;
    if (t.owner === 'e') {
      if (p.alive && Math.hypot(p.x - t.x, p.y - t.y) <= t.r + 4) hurtPlayer(t.dmg, t.x, t.y, 260);
      addFx({ type: 'ring', x: t.x, y: t.y, r: t.r, dur: 0.38, color: t.color });
      burst(t.x, t.y, 18, { color: '#ffb05a', speed: 165, life: 0.5, size: 3, glow: true });
      addShake(t.big ? 12 : 8); SFX.play('boom');
    } else if (t.meteor) {
      aoeDamage(t.x, t.y, t.r, t.dmg, { kb: 260, stun: 1.1, burn: 4.5 });
      addFx({ type: 'ring', x: t.x, y: t.y, r: t.r + 24, dur: 0.65, color: '255,120,40', thick: true });
      addFx({ type: 'ring', x: t.x, y: t.y, r: t.r * 0.7, dur: 0.4, color: '255,220,120', thick: true });
      addDecal(t.x, t.y, 'rgba(30,18,12,.68)', t.r * 0.75);
      burst(t.x, t.y, 58, { color: '#ff8a3a', speed: 260, life: 0.85, size: 4.2, glow: true });
      burst(t.x, t.y, 28, { color: '#ffe27a', speed: 180, life: 0.55, size: 3, glow: true });
      addShake(20); SFX.play('boom'); SFX.play('thunder');
    } else {
      aoeDamage(t.x, t.y, t.r, t.dmg, { kb: 160, stun: t.stun, slow: t.slow });
      addFx({ type: 'bolt', x: t.x, y: t.y, dur: 0.3 });
      burst(t.x, t.y, 20, { color: '#9ad0ff', speed: 180, life: 0.5, size: 2.5, glow: true });
      addShake(7); SFX.play('thunder');
    }
  }
  G.tele = G.tele.filter((t) => !t.done);
}

/* ----- Người chơi: tấn công & kỹ năng ----- */
const keys = {}, mouse = { x: 0, y: 0, wx: 0, wy: 0, down: false, right: false }, joy = { x: 0, y: 0, active: false };
const btn = { atk: false };
function nearestEnemy(x, y, maxd) {
  let best = null, bd = maxd;
  for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
  return best;
}
function weaponColor(p) {
  const it = p.eq.weapon;
  return it ? RARITY[it.rar].c : '#dce2ec';
}
function playerAttack() {
  const p = G.p, s = p.s, a = p.aim, c = p.cls;
  const aspd = 1 + s.aspd;
  const wcol = weaponColor(p);
  if (c === 'warrior') {
    p.comboT > 0 ? (p.combo = (p.combo + 1) % 3) : (p.combo = 0);
    const k = p.combo, mult = [1, 1.08, 1.65][k], range = [64, 64, 82][k], half = [0.95, 0.95, 1.32][k];
    p.cd.atk = (k === 2 ? 0.48 : 0.33) / aspd; p.comboT = 0.92; p.atkAnim = 0.22;
    p.kx += Math.cos(a) * 130; p.ky += Math.sin(a) * 130;
    addFx({ type: 'slash', x: p.x, y: p.y - 6, ang: a, r: range, half, dur: 0.2, flip: k % 2 ? -1 : 1, big: k === 2, tint: p.auraT > 0 ? '#ff9d35' : wcol });
    SFX.play('swing');
    let hit = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d - e.r > range) continue;
      if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > half + Math.atan2(e.r, Math.max(d, 1))) continue;
      damageEnemy(e, s.atk * mult * (p.auraT > 0 ? 1.25 : 1), { kb: k === 2 ? 260 : 150, ang: a, sx: p.x, sy: p.y, burn: p.auraT > 0 ? 2.5 : 0 }); hit++;
    }
    if (hit) addShake(k === 2 ? 6 : 3);
  } else if (c === 'archer') {
    p.cd.atk = 0.32 / aspd; p.atkAnim = 0.15;
    G.projs.push({ owner: 'p', x: p.x + Math.cos(a) * 14, y: p.y - 6 + Math.sin(a) * 14, vx: Math.cos(a) * 630, vy: Math.sin(a) * 630, r: 4, dmg: s.atk * 1.0, life: 0.92, color: wcol === '#c9ccd3' ? '#d8ffb0' : wcol, ang: a, kb: 90, arrow: true });
    SFX.play('shoot'); p.kx -= Math.cos(a) * 40; p.ky -= Math.sin(a) * 40;
  } else {
    p.cd.atk = 0.48 / aspd; p.atkAnim = 0.2;
    G.projs.push({ owner: 'p', x: p.x + Math.cos(a) * 16, y: p.y - 8 + Math.sin(a) * 16, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 7, dmg: s.atk * 1.12, life: 1.1, color: '#ff9a3a', ang: a, explode: 44, fire: true, burn: 1.6 });
    SFX.play('fire');
  }
}
function useSkill(k) {
  const p = G.p;
  if (!p || !p.alive) return;
  const sk = CLASSES[p.cls].skills[k], s = p.s, a = p.aim;
  if (!sk || p.cd[k] > 0 || p.mp < sk.mp || p.leap) return;
  p.mp -= sk.mp; p.cd[k] = sk.cd; p.atkAnim = 0.3;
  SFX.play(k === 'r' ? 'ult' : 'skill');
  const c = p.cls;
  if (c === 'warrior' && k === 'q') {
    p.spin = 0.52; SFX.play('swing');
    addFx({ type: 'spin', x: p.x, y: p.y, dur: 0.52, follow: true, tint: weaponColor(p) });
    [0, 0.22].forEach((d) => later(d, () => { if (p.alive) { aoeDamage(p.x, p.y, 88, s.atk * 1.35, { kb: 225, sx: p.x, sy: p.y }); addShake(6); SFX.play('hit'); } }));
  } else if (c === 'warrior' && k === 'e') {
    let dist = Math.min(185, Math.hypot(mouse.wx - p.x, mouse.wy - p.y));
    if (G.touch) dist = 155;
    let tx = p.x, ty = p.y;
    for (let d = 8; d <= dist; d += 8) { const nx = p.x + Math.cos(a) * d, ny = p.y + Math.sin(a) * d; if (blocked(nx, ny, p.cr)) break; tx = nx; ty = ny; }
    p.leap = { sx: p.x, sy: p.y, tx, ty, t: 0, dur: 0.36 };
  } else if (c === 'warrior' && k === 'r') {
    p.auraT = 6;
    addFx({ type: 'ring', x: p.x, y: p.y, r: 165, dur: 0.6, color: '255,140,40', thick: true });
    aoeDamage(p.x, p.y, 165, s.atk * 2.5, { kb: 280, burn: 4, sx: p.x, sy: p.y });
    for (let i = -1; i <= 1; i++) {
      const aa = a + i * 0.26;
      G.projs.push({ owner: 'p', x: p.x, y: p.y - 6, vx: Math.cos(aa) * 480, vy: Math.sin(aa) * 480, r: 11, dmg: s.atk * 2.1, life: 0.65, color: '#ff8a2a', ang: aa, pierce: true, burn: 3.5, kb: 190 });
    }
    burst(p.x, p.y - 8, 48, { color: '#ffaa44', speed: 240, life: 0.8, size: 3.6, glow: true });
    addShake(15); SFX.play('boom');
    UI.toast('Thiên Hỏa Trảm! Giảm 35% sát thương nhận (6s)', 'quest');
  } else if (c === 'archer' && k === 'q') {
    for (let i = -3; i <= 3; i++) {
      const aa = a + i * 0.13;
      G.projs.push({ owner: 'p', x: p.x, y: p.y - 6, vx: Math.cos(aa) * 610, vy: Math.sin(aa) * 610, r: 4, dmg: s.atk * 0.88, life: 0.82, color: '#d8ffb0', ang: aa, kb: 90, arrow: true });
    }
    SFX.play('shoot');
  } else if (c === 'archer' && k === 'e') {
    G.projs.push({ owner: 'p', x: p.x, y: p.y - 6, vx: Math.cos(a) * 1020, vy: Math.sin(a) * 1020, r: 7, dmg: s.atk * 3.25, life: 0.72, color: '#7affd0', ang: a, kb: 200, arrow: true, pierce: true, big: true });
    p.kx -= Math.cos(a) * 160; p.ky -= Math.sin(a) * 160; addShake(5);
  } else if (c === 'archer' && k === 'r') {
    for (let i = 0; i < 12; i++) later(i * 0.075, () => {
      if (!p.alive) return;
      const aa = p.aim + rand(-0.6, 0.6);
      G.projs.push({ owner: 'p', x: p.x, y: p.y - 8, vx: Math.cos(aa) * 560, vy: Math.sin(aa) * 560, r: 5, dmg: s.atk * 1.15, life: 1.35, color: '#c48bff', ang: aa, arrow: true, homing: true, kb: 80 });
      SFX.play('shoot');
    });
    addFx({ type: 'ring', x: p.x, y: p.y, r: 80, dur: 0.45, color: '190,120,255' });
    UI.toast('Bão Tên Bóng Đêm!', 'quest');
  } else if (c === 'mage' && k === 'q') {
    addFx({ type: 'ring', x: p.x, y: p.y, r: 140, dur: 0.52, color: '130,210,255', thick: true });
    aoeDamage(p.x, p.y, 140, s.atk * 1.55, { kb: 200, slow: 3.6, sx: p.x, sy: p.y }); SFX.play('ice'); addShake(5);
    burst(p.x, p.y, 38, { color: '#bfe9ff', speed: 220, life: 0.7, size: 3, glow: true });
  } else if (c === 'mage' && k === 'e') {
    const ne = nearestEnemy(p.x, p.y, 360);
    const tx = G.touch && ne ? ne.x : mouse.wx, ty = G.touch && ne ? ne.y : mouse.wy;
    for (let i = 0; i < 3; i++) {
      const aa = (i / 3) * TAU + rand(0, 1), rr = i === 0 ? 0 : 56;
      addTele(tx + Math.cos(aa) * rr, ty + Math.sin(aa) * rr, 48, 0.55 + i * 0.18, s.atk * 2.35, 'p', { color: '130,200,255', stun: 0.85 });
    }
    SFX.play('telegraph');
  } else if (c === 'mage' && k === 'r') {
    const ne = nearestEnemy(p.x, p.y, 400);
    const tx = G.touch && ne ? ne.x : mouse.wx, ty = G.touch && ne ? ne.y : mouse.wy;
    addTele(tx, ty, 120, 0.95, s.atk * 4.4, 'p', { color: '255,115,45', meteor: true });
    SFX.play('roar');
    UI.toast('Thiên Thạch Tro Tàn đang giáng xuống!', 'quest');
  }
}
function usePotion(kind) {
  const p = G.p;
  if (!p || p.cd.pot > 0 || p.potions[kind] <= 0 || !p.alive) return;
  if (kind === 'hp' && p.hp >= p.s.maxhp) return UI.toast('Máu đã đầy', 'info');
  if (kind === 'mp' && p.mp >= p.s.maxmp) return UI.toast('Mana đã đầy', 'info');
  p.potions[kind]--; p.cd.pot = 1.2;
  if (kind === 'hp') {
    const v = Math.round(p.s.maxhp * 0.45); p.hp = Math.min(p.s.maxhp, p.hp + v);
    floatText(p.x, p.y - 26, `+${v}`, '#6fe87e', 17);
    burst(p.x, p.y - 6, 16, { color: '#ff6a7a', speed: 75, life: 0.8, grav: -60, glow: true });
  } else {
    const v = Math.round(p.s.maxmp * 0.5); p.mp = Math.min(p.s.maxmp, p.mp + v);
    floatText(p.x, p.y - 26, `+${v}`, '#6aa8ff', 17);
    burst(p.x, p.y - 6, 16, { color: '#6aa8ff', speed: 75, life: 0.8, grav: -60, glow: true });
  }
  SFX.play('potion');
}
function tryRoll() {
  const p = G.p;
  if (!p || p.cd.roll > 0 || p.roll > 0 || p.leap || !p.alive) return;
  const ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
  const iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joy.y;
  p.rollA = ix || iy ? Math.atan2(iy, ix) : p.aim;
  p.roll = 0.3; p.cd.roll = 0.85; p.invuln = Math.max(p.invuln, 0.3);
  SFX.play('roll'); addGhost(p);
  burst(p.x, p.y + 8, 8, { color: '#cdb98a', speed: 70, life: 0.4, size: 3 });
}

function updatePlayer(dt) {
  const p = G.p, s = p.s;
  for (const k in p.cd) if (p.cd[k] > 0) p.cd[k] -= dt;
  if (p.comboT > 0) p.comboT -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.flash > 0) p.flash -= dt;
  if (p.atkAnim > 0) p.atkAnim -= dt;
  if (p.spin > 0) p.spin -= dt;
  if (p.auraT > 0) {
    p.auraT -= dt;
    if (Math.random() < dt * 14) burst(p.x + rand(-14, 14), p.y - 4, 1, { color: '#ff9d35', speed: 35, life: 0.45, size: 2.6, grav: -60, glow: true });
  }
  p.mp = Math.min(s.maxmp, p.mp + s.regen * dt);
  if (!p.alive) return;

  // hồi máu & mana êm dịu cạnh lửa trại làng Embervale
  const dFire = Math.hypot(p.x - World.campfire.x, p.y - World.campfire.y);
  p.nearFire = dFire < 98 && (p.hp < s.maxhp || p.mp < s.maxmp);
  if (dFire < 98) {
    p.fireTick += dt;
    if (p.fireTick > 0.65) {
      p.fireTick = 0;
      if (p.hp < s.maxhp || p.mp < s.maxmp) {
        const dh = Math.min(s.maxhp - p.hp, Math.ceil(s.maxhp * 0.05));
        const dm = Math.min(s.maxmp - p.mp, Math.ceil(s.maxmp * 0.08));
        p.hp += dh; p.mp += dm;
        if (dh > 0) floatText(p.x, p.y - 26, `+${dh}`, '#7ee787', 12);
        burst(p.x, p.y - 6, 4, { color: '#ffce6e', speed: 40, life: 0.55, grav: -45, glow: true });
      }
    }
  } else p.fireTick = 0;

  // hướng nhắm
  mouse.wx = G.cam.x + (mouse.x - G.cw / 2) / G.cam.zoom;
  mouse.wy = G.cam.y + (mouse.y - G.ch / 2) / G.cam.zoom;
  if (G.touch) {
    const t = nearestEnemy(p.x, p.y, 310);
    if (t) p.aim = Math.atan2(t.y - p.y, t.x - p.x); else if (joy.x || joy.y) p.aim = Math.atan2(joy.y, joy.x);
  } else p.aim = Math.atan2(mouse.wy - (p.y - 6), mouse.wx - p.x);
  p.flip = Math.cos(p.aim) >= 0 ? 1 : -1;

  if (p.leap) {
    const l = p.leap; l.t += dt;
    const u = Math.min(1, l.t / l.dur);
    p.x = lerp(l.sx, l.tx, u); p.y = lerp(l.sy, l.ty, u);
    if (Math.random() < 0.5) addGhost(p, '#ffcc74');
    if (u >= 1) {
      p.leap = null;
      aoeDamage(p.x, p.y, 92, s.atk * 2.45, { kb: 280, stun: 1.35, sx: p.x, sy: p.y });
      addFx({ type: 'ring', x: p.x, y: p.y, r: 94, dur: 0.42, color: '255,210,140', thick: true });
      burst(p.x, p.y + 6, 30, { color: '#cdb98a', speed: 210, life: 0.62, size: 4 });
      addShake(14); SFX.play('boom');
    }
    return;
  }
  let ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  ix += joy.x; iy += joy.y;
  const il = Math.hypot(ix, iy);
  if (il > 1) { ix /= il; iy /= il; }
  const tileT = tileAt(Math.floor(p.x / TS), Math.floor(p.y / TS));
  const mudMul = tileT === T.MUD ? 0.78 : 1;
  if (p.roll > 0) {
    p.roll -= dt;
    moveWithCollision(p, Math.cos(p.rollA) * 395 * dt, Math.sin(p.rollA) * 395 * dt);
    if (Math.random() < 0.6) addGhost(p);
    if (Math.random() < 0.5) burst(p.x, p.y + 8, 1, { color: '#cdb98a', speed: 30, life: 0.3, size: 3 });
  } else {
    const spd = s.spd * mudMul * (p.spin > 0 ? 0.52 : 1);
    moveWithCollision(p, ix * spd * dt, iy * spd * dt);
    if (il > 0.1) { p.walk += dt * 10; if (Math.random() < dt * 7) burst(p.x, p.y + 9, 1, { color: tileT === T.MUD ? '#4a3c28' : '#8a7a5a', speed: 18, life: 0.38, size: 2 }); }
  }
  if (p.kx || p.ky) {
    moveWithCollision(p, p.kx * dt, p.ky * dt);
    const f = Math.exp(-10 * dt); p.kx *= f; p.ky *= f;
  }
  if ((mouse.down || btn.atk || keys.j) && p.cd.atk <= 0 && p.roll <= 0 && G.state === 'play') playerAttack();
}

/* ----- Pickups & Thảo dược ----- */
function updatePickups(dt) {
  const p = G.p;
  for (const k of G.pickups) {
    k.t += dt; k.life -= dt;
    if (k.t < 0.6) {
      k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 300 * dt;
      if (k.vy > 0 && k.t > 0.3) k.vx *= 0.9;
      if (solidAt(k.x, k.y)) { k.x -= k.vx * dt; k.y -= k.vy * dt; k.vx = k.vy = 0; }
    }
    const d = Math.hypot(p.x - k.x, p.y - k.y);
    if (p.alive && k.t > 0.4) {
      if (d < 98 && k.kind !== 'item') { const a = Math.atan2(p.y - k.y, p.x - k.x), sp = 270; k.x += Math.cos(a) * sp * dt; k.y += Math.sin(a) * sp * dt; }
      if (d < 22) {
        if (k.kind === 'gold') { p.gold += k.v; G.stats.goldEarned += k.v; floatText(p.x, p.y - 26, `+${k.v}g`, '#ffd23a', 12); SFX.play('coin'); k.life = -1; }
        else if (k.kind === 'hp') { p.potions.hp++; UI.toast('Nhặt được Bình Máu', 'info'); SFX.play('pickup'); k.life = -1; }
        else if (k.kind === 'mp') { p.potions.mp++; UI.toast('Nhặt được Bình Mana', 'info'); SFX.play('pickup'); k.life = -1; }
        else if (k.kind === 'item') {
          if (addItem(k.it)) { UI.toast(`Nhặt: <b style="color:${RARITY[k.it.rar].c}">${itemDisplayName(k.it)}</b>`, 'info'); SFX.play('item'); k.life = -1; UI.refreshInv(); }
          else if (!k.warned) { k.warned = true; UI.toast('Túi đồ đã đầy!', 'warn'); }
        }
      }
    }
  }
  G.pickups = G.pickups.filter((k) => k.life > 0);
  for (const h of World.herbs) {
    if (h.taken) { h.respawn -= dt; if (h.respawn <= 0) h.taken = false; continue; }
    if (p.alive && Math.hypot(p.x - h.x, p.y - h.y) < 25) {
      h.taken = true; h.respawn = 120; p.herbs++; SFX.play('pickup');
      floatText(p.x, p.y - 26, '+1 Cỏ Huyết', '#ff6a7a', 13);
      burst(h.x, h.y, 12, { color: '#ff6a7a', speed: 60, life: 0.6, grav: -40, glow: true });
      questCheckAll(); UI.refreshQuest();
    }
  }
}

/* ----- Nhiệm vụ & La bàn dẫn đường ----- */
function questAvailable(id) {
  const q = QUESTS[id], p = G.p;
  return !p.quests[id] && q.requires.every((r) => p.quests[r] && p.quests[r].state === 'done');
}
function questProg(id) {
  const q = QUESTS[id], st = G.p.quests[id];
  return q.obj.map((o, i) => {
    if (o.type === 'collect') return Math.min(o.n, G.p.herbs);
    if (o.type === 'boss' && G.flags.bossDead) return o.n;
    return st ? Math.min(o.n, st.prog[i] || 0) : 0;
  });
}
function questCheck(id) {
  const q = QUESTS[id], st = G.p.quests[id];
  if (!st || st.state !== 'active') return;
  const pr = questProg(id);
  if (q.obj.every((o, i) => pr[i] >= o.n)) {
    st.state = 'ready'; UI.toast(`Hoàn thành: ${q.name} — về gặp ${NPCS[q.giver].name}`, 'quest'); SFX.play('quest');
  }
}
function questCheckAll() { for (const id in G.p.quests) questCheck(id); }
function questKill(type) {
  for (const id in G.p.quests) {
    const st = G.p.quests[id]; if (st.state !== 'active') continue;
    QUESTS[id].obj.forEach((o, i) => { if ((o.type === 'kill' && o.target === type) || (o.type === 'boss' && type === 'boss')) st.prog[i] = (st.prog[i] || 0) + 1; });
    questCheck(id);
  }
  UI.refreshQuest();
}
function acceptQuest(id) {
  G.p.quests[id] = { state: 'active', prog: QUESTS[id].obj.map(() => 0) };
  UI.toast(`Nhiệm vụ mới: ${QUESTS[id].name}`, 'quest'); SFX.play('quest');
  questCheck(id); UI.refreshQuest(); saveGame();
}
function completeQuest(id) {
  const q = QUESTS[id], p = G.p, r = q.reward;
  p.quests[id].state = 'done';
  q.obj.forEach((o) => { if (o.type === 'collect') p.herbs = Math.max(0, p.herbs - o.n); });
  p.gold += r.gold; G.stats.goldEarned += r.gold; addXp(r.xp);
  if (r.mp) p.potions.mp += r.mp;
  if (r.item) {
    const it = makeItem(r.item.slot, r.item.ilvl, r.item.rar);
    if (!addItem(it)) G.pickups.push({ kind: 'item', it, x: p.x, y: p.y, vx: 0, vy: 0, t: 1, life: 120 });
    UI.toast(`Nhận: <b style="color:${RARITY[it.rar].c}">${it.name}</b>`, 'info');
  }
  UI.toast(`Thưởng: +${r.xp} KN, +${r.gold} vàng`, 'quest'); SFX.play('item');
  for (const nid in QUESTS) if (questAvailable(nid)) { UI.toast('Có nhiệm vụ mới tại làng!', 'info'); break; }
  UI.refreshQuest(); UI.refreshInv(); saveGame();
  if (id === 'q_boss') setTimeout(() => UI.showEnding(), 550);
}
function getQuestTarget() {
  const p = G.p; if (!p) return null;
  for (const qid in p.quests) {
    if (p.quests[qid].state === 'ready') {
      const n = World.npcPos[QUESTS[qid].giver];
      return { x: n.x, y: n.y, color: '#ffd23a' };
    }
  }
  for (const qid in p.quests) {
    if (p.quests[qid].state !== 'active') continue;
    const o = QUESTS[qid].obj[0];
    if (o.type === 'kill') {
      let best = null, bd = 1e9;
      for (const e of G.enemies) if (!e.dead && e.type === o.target) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
      if (best) return { x: best.x, y: best.y, color: '#ff8a5a' };
    } else if (o.type === 'collect') {
      let best = null, bd = 1e9;
      for (const h of World.herbs) if (!h.taken) { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; best = h; } }
      if (best) return { x: best.x, y: best.y, color: '#ff6a8a' };
    } else if (o.type === 'boss') {
      if (G.boss && !G.boss.dead) {
        return zoneAt(p.x, p.y) === 2 ? { x: G.boss.x, y: G.boss.y, color: '#ff5242' } : { x: World.dungeonGate.x, y: World.dungeonGate.y, color: '#ff7a42' };
      }
    }
  }
  const av = Object.keys(QUESTS).find((q) => questAvailable(q));
  if (av) { const n = World.npcPos[QUESTS[av].giver]; return { x: n.x, y: n.y, color: '#ffe38e' }; }
  return null;
}
function npcMarker(id) {
  const p = G.p;
  for (const qid in QUESTS) if (QUESTS[qid].giver === id && p.quests[qid] && p.quests[qid].state === 'ready') return '?';
  for (const qid in QUESTS) if (QUESTS[qid].giver === id && questAvailable(qid)) return '!';
  for (const qid in QUESTS) if (QUESTS[qid].giver === id && p.quests[qid] && p.quests[qid].state === 'active') return '…';
  return '';
}
function talkTo(id) {
  const n = NPCS[id], p = G.p;
  for (const qid in QUESTS) {
    const q = QUESTS[qid], st = p.quests[qid];
    if (q.giver === id && st && st.state === 'ready') return UI.dialog(id, n.name, q.done, [{ label: 'Nhận phần thưởng', icon: 'gift', fn: () => completeQuest(qid) }]);
  }
  for (const qid in QUESTS) {
    const q = QUESTS[qid];
    if (q.giver === id && questAvailable(qid)) return UI.dialog(id, n.name, q.offer, [{ label: 'Nhận nhiệm vụ', icon: 'scroll', fn: () => acceptQuest(qid) }, { label: 'Để sau' }]);
  }
  const lines = [pick(n.lines)];
  for (const qid in QUESTS) { const q = QUESTS[qid]; if (q.giver === id && p.quests[qid] && p.quests[qid].state === 'active') lines.push(`<i>Nhiệm vụ "${q.name}":</i> ${q.hint}`); }
  const ch = [];
  if (n.role === 'shop') ch.push({ label: 'Mua bán & Cường hóa', icon: 'anvil', fn: () => UI.openShop() });
  if (id === 'mira') ch.push({ label: 'Chữa lành (miễn phí)', icon: 'heart', fn: () => { p.hp = p.s.maxhp; p.mp = p.s.maxmp; SFX.play('heal'); burst(p.x, p.y - 8, 26, { color: '#7affb0', speed: 85, life: 1, grav: -50, glow: true }); UI.toast('Bạn đã được chữa lành hoàn toàn', 'info'); } });
  ch.push({ label: 'Tạm biệt' });
  UI.dialog(id, n.name, lines, ch);
}
function nearestInteractable() {
  const p = G.p; let best = null, bd = 54;
  for (const n of G.npcs) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = { kind: 'npc', obj: n, label: `Nói chuyện với ${NPCS[n.id].name}` }; } }
  for (const c of World.chests) if (!c.open) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = { kind: 'chest', obj: c, label: 'Mở rương kho báu' }; } }
  return best;
}
function interact() {
  const t = G.interact; if (!t) return;
  if (t.kind === 'npc') talkTo(t.obj.id);
  else if (t.kind === 'chest') {
    const c = t.obj; c.open = true; c.openT = 0; G.stats.chests++; SFX.play('open');
    const n = randi(1, 2) + (c.bias >= 2 ? 1 : 0);
    for (let i = 0; i < n; i++) G.pickups.push({ kind: 'item', it: makeItem(pick(['weapon', 'armor', 'charm']), Math.max(1, G.p.lvl + randi(-1, 1) + c.bias), rollRarity(1 + c.bias)), x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-110, -60), t: 0, life: 200 });
    for (let i = 0; i < 4; i++) G.pickups.push({ kind: 'gold', v: randi(8, 16) * (1 + c.bias), x: c.x, y: c.y, vx: rand(-90, 90), vy: rand(-110, -40), t: 0, life: 60 });
    if (Math.random() < 0.65) G.pickups.push({ kind: Math.random() < 0.6 ? 'hp' : 'mp', x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-90, -40), t: 0, life: 100 });
    burst(c.x, c.y - 10, 18, { color: '#ffd23a', speed: 125, life: 0.65, grav: 120, glow: true });
    saveGame();
  }
}

/* ----- Cửa hàng ----- */
function refreshShop(force) {
  const p = G.p;
  if (!force && G.shopLvl === p.lvl && G.shop.length) return;
  G.shopLvl = p.lvl; G.shop = [];
  ['weapon', 'weapon', 'armor', 'armor', 'charm', 'charm'].forEach((s) => G.shop.push(makeItem(s, p.lvl + randi(0, 2), Math.min(3, rollRarity(0.55)))));
}

/* ----- Lưu / Tải ----- */
function saveGame() {
  const p = G.p; if (!p) return;
  try {
    const data = {
      v: 2, cls: p.cls, lvl: p.lvl, xp: p.xp, hp: p.hp, mp: p.mp, gold: p.gold, herbs: p.herbs, potions: p.potions,
      inv: p.inv, eq: p.eq, quests: p.quests, kills: p.kills, attr: p.attr, attrPts: p.attrPts,
      x: p.x, y: p.y, flags: G.flags, time: G.time, stats: G.stats, settings: G.settings,
      chests: World.chests.map((c) => (c.open ? 1 : 0)),
      exp: Array.from(World.explored).join(''),
    };
    localStorage.setItem('emberfall_save', JSON.stringify(data));
  } catch (e) { /* bỏ qua */ }
}
function hasSave() { try { return !!localStorage.getItem('emberfall_save'); } catch (e) { return false; } }
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem('emberfall_save'));
    if (!d) return false;
    const p = newPlayer(d.cls);
    Object.assign(p, {
      lvl: d.lvl, xp: d.xp, gold: d.gold, herbs: d.herbs || 0, potions: d.potions, inv: (d.inv || []).map(fixLegacyIcon),
      eq: { weapon: fixLegacyIcon(d.eq.weapon), armor: fixLegacyIcon(d.eq.armor), charm: fixLegacyIcon(d.eq.charm) },
      quests: d.quests || {}, kills: d.kills || 0, x: d.x, y: d.y,
      attr: d.attr || { str: 0, agi: 0, int: 0, vit: 0 }, attrPts: d.attrPts || 0,
    });
    recalc(p); p.hp = Math.min(d.hp, p.s.maxhp) || p.s.maxhp; p.mp = Math.min(d.mp, p.s.maxmp);
    if (p.hp <= 0) p.hp = p.s.maxhp;
    G.flags = d.flags || {}; G.time = d.time || 0;
    G.stats = Object.assign({ crits: 0, maxHit: 0, goldEarned: 0, chests: 0, upgrades: 0, deaths: 0 }, d.stats || {});
    G.settings = Object.assign({ timeMode: 'auto', shake: true, fps: false }, d.settings || {});
    if (d.chests && d.chests.length === World.chests.length) World.chests.forEach((c, i) => { c.open = !!d.chests[i]; });
    if (d.exp && d.exp.length === MW * MH) { for (let i = 0; i < d.exp.length; i++) World.explored[i] = d.exp.charCodeAt(i) - 48; rebuildExplored(); }
    return true;
  } catch (e) { return false; }
}

/* ----- Khởi tạo ván chơi ----- */
function initWorldEntities(keepChests) {
  G.npcs = Object.keys(NPCS).map((id) => ({ id, x: World.npcPos[id].x, y: World.npcPos[id].y, t: rand(0, 10) }));
  if (!keepChests) World.chests.forEach((c) => { c.open = false; });
  World.herbs.forEach((h) => { h.taken = false; h.respawn = 0; });
  G.pickups = []; G.parts = []; G.texts = []; G.fx = []; G.ghosts = []; G.decals = []; G.delayed = []; G.boss = null; G.bossActive = false;
  spawnAllEnemies();
}
function startNew(cls) {
  World.explored.fill(0); World.mini.getContext('2d').clearRect(0, 0, MW, MH);
  G.flags = {}; G.time = 40;
  G.stats = { crits: 0, maxHit: 0, goldEarned: 0, chests: 0, upgrades: 0, deaths: 0 };
  newPlayer(cls); initWorldEntities(false); refreshShop(true);
  G.state = 'play';
  UI.toast('Hãy gặp Trưởng Làng Aldric ở phía Tây Bắc!', 'quest');
  saveGame();
}
function startContinue() {
  World.explored.fill(0);
  World.chests.forEach((c) => { c.open = false; });
  if (!loadGame()) return false;
  initWorldEntities(true); refreshShop(true);
  G.state = 'play';
  return true;
}

/* ----- Cập nhật chính ----- */
function updateWorld(dt) {
  G.time += dt;
  const p = G.p;
  updatePlayer(dt);
  for (const e of G.enemies) {
    if (e.dead) continue;
    const far = Math.hypot(e.x - p.x, e.y - p.y);
    if (far > 920 && !(e.type === 'boss' && e.state !== 'idle')) { if (e.hp < e.maxhp) e.hp = Math.min(e.maxhp, e.hp + dt * 8); continue; }
    updateEnemy(e, dt);
  }
  G.enemies = G.enemies.filter((e) => !e.dead);
  updateProjs(dt); updateTele(dt); updatePickups(dt);
  for (const n of G.npcs) n.t += dt;
  for (const r of G.respawns) if (Math.hypot(r.x - p.x, r.y - p.y) > 500) r.t -= dt;
  const rs = G.respawns.filter((r) => r.t <= 0); G.respawns = G.respawns.filter((r) => r.t > 0);
  rs.forEach((r) => spawnEnemy(r.type, r.x, r.y, r.lvl));
  for (const d of G.delayed) { d.t -= dt; if (d.t <= 0) { d.done = true; try { d.fn(); } catch (e) { /* bỏ qua */ } } }
  G.delayed = G.delayed.filter((d) => !d.done);
  for (const q of G.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.grav * dt; q.vx *= 1 - 2 * dt; }
  G.parts = G.parts.filter((q) => q.life > 0);
  for (const g of G.ghosts) g.life -= dt;
  G.ghosts = G.ghosts.filter((g) => g.life > 0);
  for (const t of G.texts) { t.life -= dt; t.y -= (t.crit ? 42 : 34) * dt; }
  G.texts = G.texts.filter((t) => t.life > 0);
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter((f) => f.t < f.dur);
  for (const d of G.decals) d.life -= dt;
  G.decals = G.decals.filter((d) => d.life > 0);

  // khói ống khói nhà làng
  for (const ch of World.chimneys) {
    if (Math.random() < dt * 2.6 && Math.hypot(ch.x - p.x, ch.y - p.y) < 700 && G.parts.length < 900) {
      G.parts.push({ x: ch.x + rand(-2, 2), y: ch.y, vx: rand(6, 18), vy: rand(-28, -16), life: rand(1.4, 2.2), max: 2.2, size: rand(5, 9), color: 'rgba(225,220,210,.26)', grav: -3, glow: false });
    }
  }
  const z = zoneAt(p.x, p.y);
  if (z !== G.zoneId) { G.zoneId = z; UI.zone(z); }
  const night = nightFactor();
  if (G.state === 'play') {
    if (G.bossActive) SFX.music('boss');
    else SFX.music(z === 3 ? 'village' : z === 2 ? 'dungeon' : z === 1 ? 'swamp' : (night > 0.35 ? 'swamp' : 'field'));
  }
  if (G.bossActive && G.boss && (G.boss.dead || !p.alive)) G.bossActive = false;
  G.interact = nearestInteractable();
  revealAround(p.x, p.y);
  if (G.time - (G.lastSave || 0) > 45) { G.lastSave = G.time; saveGame(); }
}
function nightFactor() {
  const m = G.settings ? G.settings.timeMode : 'auto';
  if (m === 'day') return 0;
  if (m === 'dusk') return 0.28;
  if (m === 'night') return 0.48;
  const s = Math.sin(TAU * (G.time / 340 + 0.08));
  return clamp((-s + 0.15) * 1.15, 0, 1) * 0.46;
}

'use strict';
/* ===== Thế giới: sinh bản đồ, vẽ địa hình mượt, va chạm ===== */
const MW = 110, MH = 80, TS = 32, VX = 30, VY = 44;
const SEED = 7331;
const World = {
  w: MW, h: MH, tiles: new Uint8Array(MW * MH), zone: new Uint8Array(MW * MH),
  houses: [], spawns: [], herbs: [], chests: [], props: [], lights: [], chimneys: [], npcPos: {}, rooms: {},
  baked: null, mini: null, miniBase: null, sprites: null, explored: new Uint8Array(MW * MH),
  campfire: { x: (VX + 0.5) * TS, y: (VY + 0.5) * TS },
  dungeonGate: { x: 71.5 * TS, y: 34 * TS },
};
const tIdx = (x, y) => y * MW + x;
const tileAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? T.WATER : World.tiles[y * MW + x]);
const solidTile = (x, y) => SOLID[tileAt(x, y)] === 1;
function solidAt(px, py) { return solidTile(Math.floor(px / TS), Math.floor(py / TS)); }
function zoneAt(px, py) {
  const x = Math.floor(px / TS), y = Math.floor(py / TS);
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 0;
  return World.zone[y * MW + x];
}
function blocked(x, y, r) {
  return solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r);
}
function moveWithCollision(e, dx, dy) {
  const cr = e.cr !== undefined ? e.cr : e.r * 0.75;
  let hit = false;
  if (dx) { if (!blocked(e.x + dx, e.y, cr)) e.x += dx; else hit = true; }
  if (dy) { if (!blocked(e.x, e.y + dy, cr)) e.y += dy; else hit = true; }
  return hit;
}
function rayClear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 10);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (solidAt(lerp(x0, x1, t), lerp(y0, y1, t))) return false;
  }
  return true;
}
function findWalkable(tx, ty) {
  for (let r = 0; r < 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (!solidTile(tx + dx, ty + dy) && tileAt(tx + dx, ty + dy) !== T.WATER) return { x: (tx + dx + 0.5) * TS, y: (ty + dy + 0.5) * TS };
  return { x: (tx + 0.5) * TS, y: (ty + 0.5) * TS };
}
function findWalkablePx(px, py) {
  return findWalkable(clamp(Math.floor(px / TS), 1, MW - 2), clamp(Math.floor(py / TS), 1, MH - 2));
}

function genWorld() {
  const rng = mulberry32(SEED);
  const tiles = World.tiles, zone = World.zone;
  tiles.fill(0); zone.fill(0);
  World.houses = []; World.spawns = []; World.herbs = []; World.chests = [];
  World.props = []; World.lights = []; World.chimneys = [];

  // 1) địa hình cơ bản
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const edge = Math.min(1, Math.min(x, MW - 1 - x, y, MH - 1 - y) / 9);
    const e = fbm(x / 24, y / 24, SEED, 4) - (1 - edge) * 0.3;
    const m = fbm(x / 16 + 50, y / 16 + 50, SEED + 9, 3);
    const sw = Math.min(x - 46, y - 47) + (fbm(x / 8, y / 8, SEED + 3, 3) - 0.5) * 14;
    const swamp = sw > 0;
    const i = y * MW + x;
    zone[i] = swamp ? 1 : 0;
    let t;
    if (e < 0.35) t = T.WATER;
    else if (e < 0.395) t = swamp ? T.MUD : T.SAND;
    else {
      t = T.GRASS;
      if (swamp && fbm(x / 5, y / 5, SEED + 5, 3) > 0.5) t = T.MUD;
      const fo = fbm(x / 7, y / 7, SEED + 11, 3);
      if (!swamp && fo > 0.53 && m > 0.33 && hash2(x, y, 2) > 0.3) t = T.TREE;
      else if (swamp && fo > 0.57 && hash2(x, y, 3) > 0.45) t = T.TREE;
      else if (hash2(x, y, 4) > 0.987) t = T.ROCK;
    }
    if (edge < 0.1 && t !== T.WATER) t = T.WATER;
    tiles[i] = t;
  }

  // 2) hầm ngục
  const D = { x0: 72, y0: 4, x1: 107, y1: 42 };
  for (let y = D.y0; y <= D.y1; y++) for (let x = D.x0; x <= D.x1; x++) { tiles[tIdx(x, y)] = T.DWALL; zone[tIdx(x, y)] = 2; }
  const carve = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tiles[tIdx(i, j)] = T.DFLOOR; };
  const R = World.rooms = {
    r0: { x: 73, y: 31, w: 6, h: 6 }, r1: { x: 82, y: 32, w: 7, h: 7 }, r2: { x: 92, y: 30, w: 10, h: 10 },
    r3: { x: 84, y: 20, w: 8, h: 8 }, r4: { x: 96, y: 17, w: 9, h: 9 }, r5: { x: 76, y: 18, w: 6, h: 8 }, boss: { x: 76, y: 6, w: 26, h: 10 },
  };
  Object.values(R).forEach((r) => carve(r.x, r.y, r.w, r.h));
  carve(79, 34, 3, 2); carve(89, 34, 3, 2); carve(86, 28, 2, 4); carve(92, 21, 4, 2); carve(82, 21, 2, 2);
  carve(98, 26, 2, 4); carve(100, 16, 2, 1); carve(77, 16, 2, 2); carve(71, 33, 2, 2);
  [[80, 8], [88, 8], [96, 8], [80, 13], [88, 13], [96, 13], [96, 34], [97, 34], [96, 35], [97, 35], [100, 21], [86, 24], [78, 22]].forEach(([x, y]) => (tiles[tIdx(x, y)] = T.DWALL));

  // 3) làng Embervale
  const VRX = 14, VRY = 11;
  for (let y = VY - VRY; y <= VY + VRY; y++) for (let x = VX - VRX; x <= VX + VRX; x++) {
    const d = ((x - VX) / VRX) ** 2 + ((y - VY) / VRY) ** 2;
    if (d <= 1) { tiles[tIdx(x, y)] = T.GRASS; zone[tIdx(x, y)] = 3; }
  }
  const houseDefs = [
    { x: VX - 8, y: VY - 9, w: 6, h: 4, roof: '#8f3a2e', sign: 'banner', ch: 1 },
    { x: VX + 3, y: VY - 9, w: 6, h: 4, roof: '#3c5f8a', sign: 'anvil', ch: 4 },
    { x: VX - 9, y: VY + 3, w: 5, h: 4, roof: '#5a7d3f', sign: 'leaf', ch: 1 },
    { x: VX + 5, y: VY + 3, w: 5, h: 4, roof: '#8c692c', sign: 'mug', ch: 3 },
  ];
  houseDefs.forEach((h) => {
    for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) tiles[tIdx(x, y)] = T.HOUSE;
    h.door = { x: h.x + (h.w >> 1), y: h.y + h.h - 1 };
    tiles[tIdx(h.door.x, h.door.y)] = T.DOOR;
    World.houses.push(h);
    World.chimneys.push({ x: (h.x + h.ch + 0.5) * TS, y: (h.y - 0.15) * TS });
  });
  for (let y = VY - 4; y <= VY + 4; y++) for (let x = VX - 5; x <= VX + 5; x++)
    if (((x - VX) / 5) ** 2 + ((y - VY) / 3.6) ** 2 <= 1.0 && tiles[tIdx(x, y)] === T.GRASS) tiles[tIdx(x, y)] = T.PATH;

  // 4) đường mòn
  const carvePath = (x0, y0, x1, y1, wd) => {
    let x = x0, y = y0, guard = 0;
    while ((x !== x1 || y !== y1) && guard++ < 3000) {
      for (let j = 0; j < wd; j++) for (let i = 0; i < wd; i++) {
        const tx = x + i, ty = y + j;
        if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
        const t = tiles[tIdx(tx, ty)];
        if (t === T.DWALL || t === T.DFLOOR || t === T.HOUSE || t === T.DOOR) continue;
        tiles[tIdx(tx, ty)] = t === T.WATER ? T.BRIDGE : (t === T.BRIDGE ? T.BRIDGE : T.PATH);
      }
      const ddx = x1 - x, ddy = y1 - y;
      if (rng() < Math.abs(ddx) / (Math.abs(ddx) + Math.abs(ddy))) x += Math.sign(ddx); else y += Math.sign(ddy);
    }
  };
  houseDefs.forEach((h) => carvePath(h.door.x, h.door.y + 1, VX, VY, 1));
  carvePath(VX + 5, VY, 70, 33, 2);
  carvePath(VX, VY + 4, 62, 64, 2);
  carvePath(VX - 5, VY, 8, 20, 2);
  carvePath(VX, VY + 5, 14, 66, 2);
  for (let y = 31; y <= 36; y++) for (let x = 66; x <= 71; x++) if (tiles[tIdx(x, y)] === T.TREE || tiles[tIdx(x, y)] === T.ROCK) tiles[tIdx(x, y)] = T.GRASS;

  // 5) NPC, đạo cụ, nguồn sáng
  const hd = houseDefs;
  World.npcPos = {
    aldric: findWalkable(hd[0].door.x, hd[0].door.y + 1),
    borin: findWalkable(hd[1].door.x, hd[1].door.y + 1),
    mira: findWalkable(hd[2].door.x, hd[2].door.y + 1),
    rowan: findWalkable(68, 32),
  };
  World.campfire = { x: (VX + 0.5) * TS, y: (VY + 0.5) * TS };
  World.props.push({ kind: 'campfire', x: World.campfire.x, y: World.campfire.y });
  World.lights.push({ x: World.campfire.x, y: World.campfire.y - 4, r: 215, col: '255,160,65', night: true, fl: 1.0 });
  [[VX - 4, VY - 3], [VX + 4, VY - 3], [VX - 4, VY + 3], [VX + 4, VY + 2]].forEach(([x, y]) => {
    World.props.push({ kind: 'lamp', x: (x + 0.5) * TS, y: (y + 0.9) * TS });
    World.lights.push({ x: (x + 0.5) * TS, y: (y - 0.3) * TS, r: 140, col: '255,205,120', night: true, fl: 0.45 });
  });
  // đèn cổng hầm ngục
  World.props.push({ kind: 'brazier', x: 71.2 * TS, y: 32.8 * TS });
  World.props.push({ kind: 'brazier', x: 71.2 * TS, y: 35.4 * TS });
  World.lights.push({ x: 71.2 * TS, y: 32.6 * TS, r: 130, col: '255,130,50', night: false, fl: 1 });
  World.lights.push({ x: 71.2 * TS, y: 35.2 * TS, r: 130, col: '255,130,50', night: false, fl: 1 });
  World.props.push({ kind: 'signpost', x: (VX + 6.5) * TS, y: (VY - 1.2) * TS });

  houseDefs.forEach((h) => World.lights.push({ x: (h.door.x + 0.5) * TS, y: (h.door.y + 0.2) * TS, r: 105, col: '255,196,105', night: true, fl: 0.25 }));
  World.props.push({ kind: 'anvil', x: (hd[1].door.x + 2.5) * TS, y: (hd[1].door.y + 1.8) * TS });
  World.props.push({ kind: 'barrel', x: (hd[1].door.x - 2.2) * TS, y: (hd[1].door.y + 1.4) * TS });
  World.props.push({ kind: 'barrel', x: (hd[0].door.x + 2.4) * TS, y: (hd[0].door.y + 1.3) * TS });
  World.props.push({ kind: 'crate', x: (hd[3].door.x - 1.8) * TS, y: (hd[3].door.y + 1.3) * TS });
  World.props.push({ kind: 'well', x: (VX + 2.5) * TS, y: (VY + 8) * TS });
  World.props.push({ kind: 'bench', x: (VX - 1.8) * TS, y: (VY + 2.1) * TS });
  World.props.push({ kind: 'bench', x: (VX + 2.1) * TS, y: (VY - 1.6) * TS });

  // chi tiết thiên nhiên (bụi cây, nấm, cột đá hầm ngục)
  for (let y = 3; y < MH - 3; y++) for (let x = 3; x < MW - 3; x++) {
    const tl = tiles[tIdx(x, y)], z = zone[tIdx(x, y)], h = hash2(x, y, 77);
    if (tl === T.GRASS && z === 0 && h > 0.968 && Math.hypot(x - VX, y - VY) > 12) {
      World.props.push({ kind: h > 0.988 ? 'mushroom' : 'bush', x: (x + 0.5) * TS, y: (y + 0.72) * TS, v: h });
    } else if (tl === T.MUD && z === 1 && h > 0.962) {
      World.props.push({ kind: 'spore', x: (x + 0.5) * TS, y: (y + 0.65) * TS, v: h });
      World.lights.push({ x: (x + 0.5) * TS, y: (y + 0.45) * TS, r: 58, col: '95,235,175', night: false, fl: 0.6 });
    } else if (tl === T.DFLOOR && z === 2 && h > 0.972 && Math.hypot(x - 89, y - 10) > 6) {
      World.props.push({ kind: 'bones', x: (x + 0.5) * TS, y: (y + 0.6) * TS, v: h });
    }
  }
  // lò lửa trong phòng boss
  [[78, 8], [99, 8], [78, 13], [99, 13], [84, 7], [93, 7]].forEach(([bx, by]) => {
    World.props.push({ kind: 'brazier', x: (bx + 0.5) * TS, y: (by + 0.7) * TS });
    World.lights.push({ x: (bx + 0.5) * TS, y: (by + 0.45) * TS, r: 170, col: '255,120,45', night: false, fl: 1.0 });
  });
  // đuốc tường hầm ngục
  for (let y = D.y0; y < D.y1; y++) for (let x = D.x0; x < D.x1; x++) {
    if (tiles[tIdx(x, y)] === T.DWALL && tiles[tIdx(x, y + 1)] === T.DFLOOR && (x * 7 + y * 3) % 5 === 0 && hash2(x, y, 8) < 0.7) {
      World.lights.push({ x: (x + 0.5) * TS, y: (y + 0.85) * TS, r: 155, col: '255,142,58', night: false, fl: 1, torch: true });
    }
  }

  // 6) quái vật
  const used = [];
  const farFrom = (x, y, d) => used.every((u) => Math.hypot(u.x - x, u.y - y) > d);
  const okTile = (x, y) => !solidTile(x, y) && tileAt(x, y) !== T.WATER && tileAt(x, y) !== T.BRIDGE;
  const place = (type, count, zn, dmin, dmax, spacing) => {
    let n = 0, tries = 0;
    while (n < count && tries++ < 6000) {
      const x = 3 + Math.floor(rng() * (MW - 6)), y = 3 + Math.floor(rng() * (MH - 6));
      if (zone[tIdx(x, y)] !== zn || !okTile(x, y)) continue;
      const d = Math.hypot(x - VX, y - VY);
      if (d < dmin || d > dmax || !farFrom(x, y, spacing)) continue;
      if (tiles[tIdx(x, y)] === T.PATH && rng() < 0.7) continue;
      used.push({ x, y }); n++;
      World.spawns.push({ type, x: (x + 0.5) * TS, y: (y + 0.5) * TS });
    }
  };
  place('slime', 26, 0, 14, 28, 4);
  place('wolf', 18, 0, 28, 70, 5);
  place('bat', 15, 1, 5, 200, 5);
  const inRoom = (type, r, n) => {
    for (let i = 0, tries = 0; i < n && tries++ < 200;) {
      const x = r.x + 1 + Math.floor(rng() * (r.w - 2)), y = r.y + 1 + Math.floor(rng() * (r.h - 2));
      if (tiles[tIdx(x, y)] !== T.DFLOOR || !farFrom(x, y, 3)) continue;
      used.push({ x, y }); i++;
      World.spawns.push({ type, x: (x + 0.5) * TS, y: (y + 0.5) * TS });
    }
  };
  inRoom('skeleton', R.r0, 2); inRoom('skeleton', R.r1, 3); inRoom('skeleton', R.r2, 4); inRoom('skeleton', R.r3, 3);
  inRoom('skeleton', R.r4, 3); inRoom('skeleton', R.r5, 2); inRoom('skeleton', R.boss, 3);
  inRoom('golem', R.r2, 1); inRoom('golem', R.r3, 1); inRoom('golem', R.r4, 1); inRoom('golem', R.boss, 1);
  World.spawns.push({ type: 'boss', x: 89 * TS, y: 10.5 * TS });

  // 7) Cỏ Huyết & rương
  for (let n = 0, tries = 0; n < 8 && tries++ < 3000;) {
    const x = 48 + Math.floor(rng() * 55), y = 49 + Math.floor(rng() * 28);
    if (zone[tIdx(x, y)] !== 1 || !okTile(x, y) || !farFrom(x, y, 6)) continue;
    used.push({ x, y }); n++;
    World.herbs.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS, taken: false, respawn: 0 });
  }
  const chestAt = (x, y, bias) => { const p = findWalkable(x, y); World.chests.push({ x: p.x, y: p.y, open: false, bias }); };
  chestAt(R.r1.x + 5, R.r1.y + 5, 1); chestAt(R.r2.x + 8, R.r2.y + 2, 2); chestAt(R.r3.x + 6, R.r3.y + 5, 1);
  chestAt(R.r4.x + 7, R.r4.y + 6, 2); chestAt(R.r5.x + 4, R.r5.y + 6, 1); chestAt(R.boss.x + 22, R.boss.y + 2, 3);
  for (let n = 0, tries = 0; n < 5 && tries++ < 3000;) {
    const x = 5 + Math.floor(rng() * 60), y = 5 + Math.floor(rng() * 70);
    if (zone[tIdx(x, y)] !== 0 || !okTile(x, y) || Math.hypot(x - VX, y - VY) < 20 || !farFrom(x, y, 8)) continue;
    used.push({ x, y }); n++; chestAt(x, y, 0);
  }
  for (let n = 0, tries = 0; n < 3 && tries++ < 3000;) {
    const x = 50 + Math.floor(rng() * 55), y = 50 + Math.floor(rng() * 26);
    if (zone[tIdx(x, y)] !== 1 || !okTile(x, y) || !farFrom(x, y, 8)) continue;
    used.push({ x, y }); n++; chestAt(x, y, 1);
  }
}

/* ===== Vẽ nền bản đồ mượt (auto-tile + painted texture) ===== */
function bakeWorld() {
  const cv = document.createElement('canvas');
  cv.width = MW * TS; cv.height = MH * TS;
  const g = cv.getContext('2d');
  const t = (x, y) => tileAt(x, y);

  // 1) nền cỏ mượt liên tục (loại bỏ hoàn toàn ô vuông caro)
  const grassLow = document.createElement('canvas');
  const S = 4; // 8px mỗi pixel -> mượt khi phóng
  grassLow.width = MW * S; grassLow.height = MH * S;
  const gl = grassLow.getContext('2d');
  const img = gl.createImageData(MW * S, MH * S);
  const d = img.data;
  for (let py = 0; py < MH * S; py++) for (let px = 0; px < MW * S; px++) {
    const tx = px / S, ty = py / S;
    const sw = clamp((Math.min(tx - 46, ty - 47) + (fbm(tx / 8, ty / 8, SEED + 3, 3) - 0.5) * 14 + 5) / 10, 0, 1);
    const n1 = fbm(tx / 11, ty / 11, 13, 3);
    const n2 = fbm(tx / 3.5, ty / 3.5, 27, 2);
    const gr = n1 * 0.65 + n2 * 0.35;
    // màu cỏ xanh olive-lục ấm kiểu vẽ tay
    const r0 = lerp(52, 84, gr), g0 = lerp(84, 122, gr), b0 = lerp(38, 56, gr);
    // màu đầm lầy rêu sẫm
    const r1 = lerp(34, 52, gr), g1 = lerp(58, 78, gr), b1 = lerp(42, 54, gr);
    const idx = (py * MW * S + px) * 4;
    d[idx] = lerp(r0, r1, sw);
    d[idx + 1] = lerp(g0, g1, sw);
    d[idx + 2] = lerp(b0, b1, sw);
    d[idx + 3] = 255;
  }
  gl.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(grassLow, 0, 0, cv.width, cv.height);

  // thêm sợi cỏ, hoa nhỏ, rêu tự nhiên
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const tl = World.tiles[y * MW + x], z = World.zone[y * MW + x], px = x * TS, py = y * TS;
    if (tl === T.DWALL || tl === T.DFLOOR || tl === T.WATER) continue;
    const sw = z === 1;
    const cnt = sw ? 4 : 6;
    for (let i = 0; i < cnt; i++) {
      const rx = hash2(x, y, 20 + i), ry = hash2(x, y, 40 + i);
      g.strokeStyle = sw ? 'rgba(95,140,100,.24)' : 'rgba(130,175,85,.25)';
      g.lineWidth = 1.2;
      const gx = px + rx * TS, gy = py + ry * TS;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (rx - 0.5) * 4, gy - 4 - ry * 3); g.stroke();
    }
    if (!sw && tl === T.GRASS && hash2(x, y, 60) > 0.89) {
      g.fillStyle = ['#ffe27a', '#ffadbf', '#f8f8f0', '#c0adff'][Math.floor(hash2(x, y, 61) * 4)];
      const fx = px + 5 + hash2(x, y, 62) * 22, fy = py + 5 + hash2(x, y, 63) * 22;
      g.beginPath(); g.arc(fx, fy, 1.8, 0, TAU); g.fill();
    }
    if (sw && tl === T.GRASS && hash2(x, y, 64) > 0.88) {
      g.fillStyle = 'rgba(110,195,155,.28)';
      g.beginPath(); g.arc(px + 8 + hash2(x, y, 65) * 16, py + 8 + hash2(x, y, 66) * 16, 3.2, 0, TAU); g.fill();
    }
  }

  // helper vẽ mảng bo góc mượt (tránh ô vuông cứng)
  const paintBlob = (x, y, r, color) => {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  const isPath = (x, y) => { const tl = t(x, y); return tl === T.PATH || tl === T.BRIDGE || tl === T.DOOR; };

  // 2) bùn (đầm lầy) & cát (bờ nước) — nối mượt giữa các ô kế cận
  const isSand = (x, y) => { const tl = t(x, y); return tl === T.SAND || tl === T.WATER || tl === T.BRIDGE; };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const tl = World.tiles[y * MW + x], px = x * TS, py = y * TS, cx = px + 16, cy = py + 16, h = hash2(x, y, 1);
    if (tl === T.SAND) {
      const sc1 = `hsl(40,40%,${61 + h * 5}%)`;
      paintBlob(cx, cy, 20, sc1);
      if (isSand(x + 1, y)) paintBlob(cx + 16, cy, 19, sc1);
      if (isSand(x, y + 1)) paintBlob(cx, cy + 16, 19, sc1);
      if (isSand(x + 1, y) && isSand(x, y + 1) && isSand(x + 1, y + 1)) g.fillRect(cx, cy, TS, TS);
    } else if (tl === T.MUD) {
      paintBlob(cx, cy, 21 + h * 2.5, `hsl(36,24%,${21 + h * 4}%)`);
      if (t(x + 1, y) === T.MUD) paintBlob(cx + 16, cy, 19, `hsl(36,24%,${21 + h * 4}%)`);
      if (t(x, y + 1) === T.MUD) paintBlob(cx, cy + 16, 19, `hsl(36,24%,${21 + h * 4}%)`);
      if (h > 0.56) {
        g.fillStyle = 'rgba(55,115,105,.5)';
        g.beginPath(); g.ellipse(cx, cy + 1, 10 + h * 4, 5 + h * 2, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(180,235,220,.14)'; g.beginPath(); g.ellipse(px + 13, py + 15, 5, 1.5, -0.2, 0, TAU); g.fill();
      }
    }
  }

  // 3) đường đất mượt & nối giữa các ô kế cận
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (World.tiles[y * MW + x] !== T.PATH) continue;
    const cx = x * TS + 16, cy = y * TS + 16, h = hash2(x, y, 15);
    paintBlob(cx, cy, 20.5, `hsl(28,30%,${27 + h * 4}%)`);
    if (isPath(x + 1, y)) paintBlob(cx + 16, cy, 19, `hsl(28,30%,${27 + h * 4}%)`);
    if (isPath(x, y + 1)) paintBlob(cx, cy + 16, 19, `hsl(28,30%,${27 + h * 4}%)`);
    if (isPath(x + 1, y) && isPath(x, y + 1) && isPath(x + 1, y + 1)) g.fillRect(cx, cy, TS, TS);
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (World.tiles[y * MW + x] !== T.PATH) continue;
    const cx = x * TS + 16, cy = y * TS + 16, h = hash2(x, y, 16);
    paintBlob(cx, cy, 16.5, `hsl(32,34%,${40 + h * 6}%)`);
    if (isPath(x + 1, y)) paintBlob(cx + 16, cy, 15.5, `hsl(32,34%,${40 + h * 6}%)`);
    if (isPath(x, y + 1)) paintBlob(cx, cy + 16, 15.5, `hsl(32,34%,${40 + h * 6}%)`);
    if (isPath(x + 1, y) && isPath(x, y + 1) && isPath(x + 1, y + 1)) g.fillRect(cx, cy, TS, TS);
  }
  // sỏi & lát đá quảng trường làng Embervale
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (World.tiles[y * MW + x] !== T.PATH) continue;
    const px = x * TS, py = y * TS;
    const inPlaza = ((x - VX) / 5.4) ** 2 + ((y - VY) / 4) ** 2 <= 1;
    if (inPlaza) {
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const hh = hash2(x * 2 + sx, y * 2 + sy, 44);
        g.fillStyle = `hsl(34,12%,${42 + hh * 12}%)`;
        g.beginPath(); g.roundRect(px + sx * 16 + 1.5, py + sy * 16 + 1.5, 13, 13, 4); g.fill();
        g.fillStyle = 'rgba(255,245,220,.08)';
        g.fillRect(px + sx * 16 + 3, py + sy * 16 + 2.5, 10, 2);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const ox = hash2(x, y, 90 + i) * 26 + 3, oy = hash2(x, y, 100 + i) * 26 + 3;
        g.fillStyle = hash2(x, y, 110 + i) < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,232,190,.16)';
        g.beginPath(); g.ellipse(px + ox, py + oy, 2.2, 1.5, hash2(x, y, 120 + i) * 3, 0, TAU); g.fill();
      }
    }
  }

  // 4) nước (bờ cong mượt + bọt sóng mềm)
  const isWater = (x, y) => { const tl = t(x, y); return tl === T.WATER || tl === T.BRIDGE; };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!isWater(x, y)) continue;
    const sw = World.zone[y * MW + x] === 1;
    const cx = x * TS + 16, cy = y * TS + 16;
    const shoreCol = sw ? 'rgba(92,158,136,.52)' : 'rgba(135,205,238,.55)';
    paintBlob(cx, cy, 20.5, shoreCol);
    if (isWater(x + 1, y)) paintBlob(cx + 16, cy, 19.5, shoreCol);
    if (isWater(x, y + 1)) paintBlob(cx, cy + 16, 19.5, shoreCol);
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!isWater(x, y)) continue;
    const z = World.zone[y * MW + x], px = x * TS, py = y * TS, sw = z === 1;
    const cx = px + 16, cy = py + 16;
    const l = 28 + fbm(x / 5, y / 5, 12, 3) * 14;
    const wc = sw ? `hsl(168,32%,${l - 8}%)` : `hsl(208,58%,${l}%)`;
    paintBlob(cx, cy, 17.5, wc);
    if (isWater(x + 1, y)) paintBlob(cx + 16, cy, 17.5, wc);
    if (isWater(x, y + 1)) paintBlob(cx, cy + 16, 17.5, wc);
    if (isWater(x + 1, y) && isWater(x, y + 1) && isWater(x + 1, y + 1)) g.fillRect(cx, cy, TS, TS);
    if (sw && hash2(x, y, 52) > 0.9) {
      g.fillStyle = '#2d5c3b'; g.beginPath(); g.arc(cx, cy, 6.5, 0.4, TAU - 0.1); g.lineTo(cx, cy); g.fill();
      g.fillStyle = '#488856'; g.beginPath(); g.arc(cx - 1, cy - 1, 5, 0.4, TAU - 0.1); g.lineTo(cx - 1, cy - 1); g.fill();
    }
  }

  // 5) cầu gỗ có lan can
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (World.tiles[y * MW + x] !== T.BRIDGE) continue;
    const px = x * TS, py = y * TS;
    g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(px + 2, py + 4, TS, TS);
    g.fillStyle = '#7e5530'; g.fillRect(px, py, TS, TS);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#8b5e36' : '#734d2b';
      g.fillRect(px, py + i * 8, TS, 7);
      g.fillStyle = 'rgba(255,220,170,.08)'; g.fillRect(px, py + i * 8, TS, 1.5);
    }
    const vert = t(x - 1, y) === T.WATER || t(x + 1, y) === T.WATER;
    g.fillStyle = '#503219';
    if (vert) { g.fillRect(px, py, 4, TS); g.fillRect(px + TS - 4, py, 4, TS); }
    else { g.fillRect(px, py, TS, 4); g.fillRect(px, py + TS - 4, TS, 4); }
  }

  // 6) hầm ngục
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const tl = World.tiles[y * MW + x], px = x * TS, py = y * TS, h = hash2(x, y, 1);
    if (tl === T.DFLOOR) {
      g.fillStyle = `hsl(248,11%,${19 + h * 5}%)`; g.fillRect(px, py, TS, TS);
      g.strokeStyle = 'rgba(0,0,0,.46)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
      g.fillStyle = 'rgba(255,245,230,.045)'; g.fillRect(px + 2, py + 2, TS - 4, 3);
      if (h > 0.78) {
        g.strokeStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.moveTo(px + 6, py + 8); g.lineTo(px + 15, py + 17); g.lineTo(px + 12, py + 27); g.stroke();
      }
      if (h < 0.08) { g.fillStyle = 'rgba(130,30,22,.3)'; g.beginPath(); g.ellipse(px + 16, py + 16, 8, 5, 0.5, 0, TAU); g.fill(); }
    } else if (tl === T.DWALL) {
      const below = t(x, y + 1) !== T.DWALL;
      const th = below ? 19 : TS;
      g.fillStyle = `hsl(244,12%,${26 + h * 4}%)`; g.fillRect(px, py, TS, th);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(px, py, TS, 3);
      if (below) {
        g.fillStyle = `hsl(244,15%,${14 + h * 3}%)`; g.fillRect(px, py + th, TS, TS - th);
        g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px, py + th + 6.5); g.lineTo(px + TS, py + th + 6.5); g.moveTo(px + 11, py + th); g.lineTo(px + 11, py + th + 6.5); g.moveTo(px + 24, py + th + 6.5); g.lineTo(px + 24, py + TS); g.stroke();
        g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(px, py + TS - 5, TS, 5);
        // cờ rách đỏ trong phòng boss
        if (y === 5 && (x === 82 || x === 86 || x === 91 || x === 95)) {
          g.fillStyle = '#7a1c20'; g.fillRect(px + 9, py + 14, 14, 17);
          g.fillStyle = '#d4a240'; g.fillRect(px + 11, py + 16, 10, 2); g.fillRect(px + 15, py + 19, 2, 8);
        }
      } else {
        g.strokeStyle = 'rgba(0,0,0,.22)'; g.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
      }
    }
  }
  // thảm đỏ & vòng rune trong sảnh Lãnh Chúa Tro
  const bcx = 89 * TS, bcy = 10.5 * TS;
  g.save();
  g.fillStyle = 'rgba(130,28,28,.45)';
  g.fillRect(77 * TS, 10 * TS - 18, 24 * TS, 36);
  g.fillStyle = 'rgba(220,170,70,.42)';
  g.fillRect(77 * TS, 10 * TS - 18, 24 * TS, 3);
  g.fillRect(77 * TS, 10 * TS + 15, 24 * TS, 3);
  g.strokeStyle = 'rgba(255,130,50,.38)'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(bcx, bcy, 118, 86, 0, 0, TAU); g.stroke();
  g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(bcx, bcy, 88, 64, 0, 0, TAU); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.beginPath(); g.moveTo(bcx + Math.cos(a) * 88, bcy + Math.sin(a) * 64); g.lineTo(bcx + Math.cos(a) * 118, bcy + Math.sin(a) * 86); g.stroke();
  }
  g.restore();

  // 7) bóng cây, đá, cửa nhà
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const tl = World.tiles[y * MW + x], px = x * TS, py = y * TS;
    if (tl === T.DOOR) { g.fillStyle = '#7a5838'; g.fillRect(px, py, TS, TS); }
    if (tl === T.TREE) { g.fillStyle = 'rgba(10,16,8,.34)'; g.beginPath(); g.ellipse(px + 16, py + 28, 19, 8, 0, 0, TAU); g.fill(); }
    if (tl === T.ROCK) {
      g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(px + 16, py + 27, 16, 6.5, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(px, py + 4, px, py + 29); gr.addColorStop(0, '#a6aeb8'); gr.addColorStop(0.5, '#78808e'); gr.addColorStop(1, '#4b505c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(px + 2, py + 27); g.lineTo(px + 6, py + 11); g.lineTo(px + 16, py + 4); g.lineTo(px + 27, py + 9); g.lineTo(px + 30, py + 26); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.24)'; g.beginPath(); g.moveTo(px + 8, py + 12); g.lineTo(px + 16, py + 6); g.lineTo(px + 21, py + 10); g.lineTo(px + 12, py + 15); g.fill();
      g.fillStyle = 'rgba(80,125,65,.35)'; g.beginPath(); g.ellipse(px + 22, py + 24, 6, 3, -0.3, 0, TAU); g.fill();
    }
  }

  // 8) nhà Embervale (tường gỗ, cửa kính ấm sáng, ống khói, mái ngói, biển hiệu)
  for (const h of World.houses) {
    const px = h.x * TS, py = h.y * TS, w = h.w * TS, ht = h.h * TS, roofH = ht - TS;
    // bóng đổ
    g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(px + 4, py + ht - 1, w + 4, 11);
    // ống khói
    const cx = px + h.ch * TS + 8;
    g.fillStyle = '#5a5256'; g.fillRect(cx, py - 10, 14, 22);
    g.fillStyle = '#756c70'; g.fillRect(cx - 2, py - 12, 18, 5);
    // tường
    g.fillStyle = '#d6bf90'; g.fillRect(px + 4, py + roofH - 4, w - 8, TS + 4);
    g.fillStyle = '#4e351e';
    g.fillRect(px + 4, py + roofH - 4, 4, TS + 4);
    g.fillRect(px + w - 8, py + roofH - 4, 4, TS + 4);
    g.fillRect(px + 4, py + roofH + 14, w - 8, 2.5);
    // cửa sổ & ánh sáng đổ ra đất
    for (let i = 0; i < h.w; i++) {
      if (i === (h.w >> 1)) continue;
      if (i % 2 === 0 || h.w > 5) {
        const wx = px + i * TS + 9, wy = py + roofH + 6;
        g.fillStyle = '#3c2916'; g.fillRect(wx - 1.5, wy - 1.5, 17, 15);
        g.fillStyle = '#ffcf78'; g.fillRect(wx, wy, 14, 12);
        g.fillStyle = '#4c341d'; g.fillRect(wx + 6, wy, 2, 12); g.fillRect(wx, wy + 5, 14, 2);
        g.fillStyle = 'rgba(255,205,115,.16)'; g.beginPath(); g.ellipse(wx + 7, wy + 28, 16, 7, 0, 0, TAU); g.fill();
      }
    }
    // cửa chính
    const dx = (h.w >> 1) * TS;
    g.fillStyle = '#432814'; g.beginPath(); g.roundRect(px + dx + 4, py + roofH + 2, TS - 8, TS - 2, [6, 6, 0, 0]); g.fill();
    g.fillStyle = '#5a361a'; g.fillRect(px + dx + 8, py + roofH + 6, TS - 16, TS - 8);
    g.fillStyle = '#f2cc64'; g.beginPath(); g.arc(px + dx + 20, py + roofH + 19, 2.2, 0, TAU); g.fill();
    // mái ngói vát
    const rg = g.createLinearGradient(px, py, px, py + roofH + 8);
    rg.addColorStop(0, h.roof); rg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = h.roof; g.beginPath(); g.roundRect(px - 4, py, w + 8, roofH + 8, [6, 6, 2, 2]); g.fill();
    g.fillStyle = rg; g.globalAlpha = 0.55; g.beginPath(); g.roundRect(px - 4, py, w + 8, roofH + 8, [6, 6, 2, 2]); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1;
    for (let r = 0; r * 9 < roofH + 8; r++) {
      g.beginPath(); g.moveTo(px - 4, py + r * 9); g.lineTo(px + w + 4, py + r * 9); g.stroke();
      for (let c = (r % 2) * 8; c < w + 8; c += 16) { g.beginPath(); g.moveTo(px - 4 + c, py + r * 9); g.lineTo(px - 4 + c, py + 9 + r * 9); g.stroke(); }
    }
    // nóc mái sáng
    g.fillStyle = 'rgba(255,245,220,.26)'; g.fillRect(px - 4, py + 1, w + 8, 4);
    g.fillStyle = 'rgba(0,0,0,.36)'; g.fillRect(px - 4, py + roofH + 5, w + 8, 4);
    // biển hiệu
    const sx = px + dx + TS + 5, sy = py + roofH + 7;
    g.fillStyle = '#3a2414'; g.fillRect(sx - 4, sy, 14, 12);
    g.fillStyle = h.sign === 'anvil' ? '#c8ccd4' : h.sign === 'leaf' ? '#6be088' : h.sign === 'banner' ? '#b87cff' : '#f2c155';
    g.beginPath(); g.arc(sx + 3, sy + 6, 3.2, 0, TAU); g.fill();
  }

  World.baked = cv;

  // 9) dữ liệu bản đồ nhỏ
  const mc = document.createElement('canvas'); mc.width = MW; mc.height = MH;
  const mg = mc.getContext('2d');
  const cols = { [T.GRASS]: '#4c7a3b', [T.WATER]: '#2a5f90', [T.SAND]: '#c7b076', [T.TREE]: '#2d5728', [T.ROCK]: '#767b86', [T.PATH]: '#9e7d50', [T.DFLOOR]: '#56526d', [T.DWALL]: '#24222f', [T.MUD]: '#494530', [T.HOUSE]: '#a85640', [T.BRIDGE]: '#8a6038', [T.DOOR]: '#6a4a2a' };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { mg.fillStyle = cols[World.tiles[y * MW + x]]; mg.fillRect(x, y, 1, 1); }
  World.miniBase = mc;
  const fc = document.createElement('canvas'); fc.width = MW; fc.height = MH;
  World.mini = fc;
  World.explored.fill(0);

  // 10) sprite cây vẽ nhiều lớp (đẹp hơn hẳn)
  const mk = (kind, v) => {
    const c = document.createElement('canvas'); c.width = 78; c.height = 98;
    const s = c.getContext('2d');
    // rễ + thân có vân gỗ
    s.fillStyle = kind === 'dead' ? '#3a322f' : '#53351d';
    s.beginPath(); s.moveTo(29, 92); s.quadraticCurveTo(35, 86, 35, 52); s.lineTo(43, 52); s.quadraticCurveTo(43, 86, 49, 92); s.closePath(); s.fill();
    s.fillStyle = 'rgba(0,0,0,.28)'; s.fillRect(39, 52, 5, 38);
    s.fillStyle = 'rgba(255,220,170,.1)'; s.fillRect(35, 54, 2, 34);
    if (kind === 'dead') {
      s.strokeStyle = '#3a322f'; s.lineWidth = 3.2; s.lineCap = 'round';
      [[-1, 0], [1, 0.12], [-0.65, 0.35], [0.7, 0.45]].forEach(([dd, o], i) => {
        s.beginPath(); s.moveTo(39, 66 - i * 6); s.lineTo(39 + dd * (19 + v * 5), 40 - i * 5 - o * 12); s.stroke();
      });
      return c;
    }
    const palettes = [
      [104, 42, 24], [116, 38, 26], [90, 46, 28], [42, 54, 30], // thêm sắc thu vàng ấm
    ];
    const base = kind === 'swamp' ? [154, 28, 20] : palettes[v % palettes.length];
    const blobs = [[39, 44, 25], [22, 51, 17], [56, 51, 17], [39, 28, 20], [28, 36, 15], [50, 36, 15]];
    // tầng bóng tối dưới tán
    blobs.forEach(([bx, by, br]) => {
      s.fillStyle = `hsl(${base[0]},${base[1]}%,${base[2] - 9}%)`; s.beginPath(); s.arc(bx, by + 7, br, 0, TAU); s.fill();
    });
    // tầng giữa
    blobs.forEach(([bx, by, br], i) => {
      s.fillStyle = `hsl(${base[0] + 4},${base[1] + 5}%,${base[2] + 2 + (i % 3) * 2.5}%)`;
      s.beginPath(); s.arc(bx - 1.5, by + 1, br * 0.85, 0, TAU); s.fill();
    });
    // điểm sáng nắng
    s.fillStyle = `hsla(${base[0] + 12},${base[1] + 12}%,${base[2] + 17}%,.55)`;
    s.beginPath(); s.arc(32, 24, 9, 0, TAU); s.arc(47, 31, 6.5, 0, TAU); s.arc(24, 42, 5, 0, TAU); s.fill();
    if (kind === 'swamp') {
      s.strokeStyle = 'rgba(155,205,155,.55)'; s.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        s.beginPath(); s.moveTo(18 + i * 9, 54); s.lineTo(18 + i * 9 + (i % 2 ? 2 : -2), 70 + (i % 3) * 4); s.stroke();
      }
    }
    return c;
  };
  World.sprites = { tree: [0, 1, 2, 3].map((v) => mk('tree', v)), swamp: [0, 1].map((v) => mk('swamp', v)), dead: [0, 1].map((v) => mk('dead', v)) };
}

function revealAround(px, py) {
  const cx = Math.floor(px / TS), cy = Math.floor(py / TS), r = 11;
  const g = World.mini.getContext('2d');
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
    const i = y * MW + x;
    if (World.explored[i]) continue;
    World.explored[i] = 1;
    g.drawImage(World.miniBase, x, y, 1, 1, x, y, 1, 1);
  }
}
function rebuildExplored() {
  const g = World.mini.getContext('2d');
  g.clearRect(0, 0, MW, MH);
  for (let i = 0; i < MW * MH; i++) if (World.explored[i]) { const x = i % MW, y = (i / MW) | 0; g.drawImage(World.miniBase, x, y, 1, 1, x, y, 1, 1); }
}

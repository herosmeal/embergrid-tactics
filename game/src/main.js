import { W, H, TERRAIN, CLASSES, LEVELS, createGame, tile, unitAt, dist, reachable, targetsFrom, forecast, attack, useAbility, abilityTargets, endPlayerTurn, enemyTurn, turnOrder, maxRange } from './logic.js';
import { sfx } from './audio.js';

// Turn flow: on the player phase, select a unit, optionally move it within
// its reachable tiles, then attack or use an ability (or wait). Once every
// living player unit has acted — or the player ends the turn manually —
// control passes to the enemy phase, whose moves and attacks are animated
// before the next player phase begins.

const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const BX = 36, BY = 84, TS = 72;               // board origin + tile size (720x576)
const PX = 788;                                 // right panel x
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

let g = createGame(seed, 0);
let screen = 'title';                           // title | play | levelclear | victory | defeat
let sel = null, mode = 'idle';                  // idle | moved | ability
let reach = new Map(), hover = null, cursor = { x: 1, y: 6 };
let floaters = [], anims = [], busy = false, banner = '', bannerT = 0;
let totalTurns = 0;

const px = x => BX + x * TS, py = y => BY + y * TS;
const alive = t => g.units.filter(u => u.team === t && u.hp > 0);
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size = 16, color = '#f3e9d2', align = 'left', bold = false, font = 'Georgia,serif') {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function select(u) {
  sel = u; mode = 'idle';
  reach = u && !u.moved ? reachable(g, u) : new Map();
  if (u) { cursor = { x: u.x, y: u.y }; sfx.select(); }
}
function afterAction() {
  sel = null; mode = 'idle'; reach = new Map();
  if (g.over === 'victory') { totalTurns += g.turn; screen = g.level >= 2 ? 'victory' : 'levelclear'; sfx.win(); }
  else if (g.over === 'defeat') { screen = 'defeat'; sfx.lose(); }
  else if (alive('player').every(u => u.acted)) doEndTurn();
}
function spawnFloaters(events) {
  for (const e of events) {
    if (e.label) floaters.push({ x: px(e.x) + TS / 2, y: py(e.y) + 8, s: e.label, t: 0, color: e.type === 'heal' ? '#7ee787' : e.type === 'shield' ? '#7cc7ff' : '#ffd166' });
    if (e.type === 'damage') sfx.hit(); if (e.type === 'heal') sfx.heal(); if (e.type === 'shield') sfx.shield(); if (e.type === 'death') sfx.death();
  }
}
function doEndTurn() {
  if (busy || g.over) return;
  busy = true; sel = null; mode = 'idle'; reach = new Map();
  spawnFloaters(endPlayerTurn(g));
  banner = 'ENEMY PHASE'; bannerT = 1.1; sfx.turn();
  setTimeout(() => {
    const events = enemyTurn(g);
    let delay = 350;
    for (const e of events) {
      if (e.type === 'move') { anims.push({ unit: e.unit, fx: e.fromX, fy: e.fromY, tx: e.toX, ty: e.toY, t: -delay / 1000, dur: 0.32 }); delay += 340; }
      else if (e.label) { const ev = e; setTimeout(() => spawnFloaters([ev]), delay); delay += 130; }
    }
    setTimeout(() => {
      busy = false;
      if (g.over === 'defeat') { screen = 'defeat'; sfx.lose(); }
      else if (g.over === 'victory') { totalTurns += g.turn; screen = g.level >= 2 ? 'victory' : 'levelclear'; sfx.win(); }
      else { banner = 'YOUR PHASE — TURN ' + g.turn; bannerT = 1.0; sfx.turn(); const first = alive('player')[0]; if (first) select(first); }
    }, delay + 250);
  }, 650);
}
function clickTile(x, y) {
  if (screen !== 'play' || busy || g.phase !== 'player') return;
  const u = unitAt(g, x, y);
  if (sel && mode === 'ability') {
    const ts = abilityTargets(g, sel);
    if (sel.cls === 'knight') { spawnFloaters(useAbility(g, sel, sel)); if (sel.cls === 'archer') sel.cd = 3; afterAction(); return; }
    if (u && ts.includes(u)) {
      if (sel.cls === 'mage') sfx.fire();
      spawnFloaters(useAbility(g, sel, u));
      if (sel && sel.cls === 'archer') sel.cd = 3;
      afterAction(); return;
    }
    mode = sel.moved ? 'moved' : 'idle'; return;
  }
  if (sel && u && u.team === 'enemy' && targetsFrom(g, sel).includes(u)) {
    spawnFloaters(attack(g, sel, u)); afterAction(); return;
  }
  if (u && u.team === 'player' && !u.acted) { select(u); return; }
  if (sel && !sel.moved && reach.has(x + ',' + y) && !u) {
    anims.push({ unit: sel, fx: sel.x, fy: sel.y, tx: x, ty: y, t: 0, dur: 0.28 });
    sel.x = x; sel.y = y; sel.moved = true; mode = 'moved'; reach = new Map(); sfx.move();
    if (!targetsFrom(g, sel).length && !(sel.cd === 0 && abilityTargets(g, sel).length)) { /* player may still Wait */ }
    return;
  }
  if (u && u.team === 'enemy') { hover = { x, y }; }
}
const buttons = [
  { id: 'ability', label: () => sel ? `⚡ ${CLASSES[sel.cls].ability}${sel.cd ? ' (' + sel.cd + ')' : ''}` : '⚡ Ability', x: PX + 16, y: 470, w: 200, h: 42, enabled: () => sel && !sel.acted && sel.cd === 0 },
  { id: 'wait', label: () => '⏳ Wait', x: PX + 228, y: 470, w: 110, h: 42, enabled: () => sel && !sel.acted },
  { id: 'end', label: () => '▶ End Turn (E)', x: PX + 350, y: 470, w: 116, h: 42, enabled: () => !busy },
];
function pressButton(id) {
  if (screen !== 'play' || busy) return;
  if (id === 'end') doEndTurn();
  else if (id === 'wait' && sel) { sel.acted = true; sel.moved = true; g.log.push(sel.name + ' waits.'); afterAction(); }
  else if (id === 'ability' && sel && sel.cd === 0) {
    if (sel.cls === 'knight') { spawnFloaters(useAbility(g, sel, sel)); afterAction(); }
    else { mode = 'ability'; g.log.push('Choose a target for ' + CLASSES[sel.cls].ability + '.'); sfx.select(); }
  }
}
function toCanvas(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height }; }
cv.addEventListener('mousemove', e => {
  const p = toCanvas(e);
  const x = Math.floor((p.x - BX) / TS), y = Math.floor((p.y - BY) / TS);
  hover = (x >= 0 && x < W && y >= 0 && y < H) ? { x, y } : null;
});
cv.addEventListener('click', e => {
  const p = toCanvas(e);
  if (screen === 'title') { screen = 'play'; banner = 'YOUR PHASE — TURN 1'; bannerT = 1.1; select(alive('player')[0]); return; }
  if (screen === 'levelclear') { g = createGame(seed, g.level + 1); screen = 'play'; select(alive('player')[0]); return; }
  if (screen === 'victory' || screen === 'defeat') { g = createGame(seed, 0); totalTurns = 0; screen = 'title'; sel = null; return; }
  for (const b of buttons) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h && b.enabled()) { pressButton(b.id); return; }
  const x = Math.floor((p.x - BX) / TS), y = Math.floor((p.y - BY) / TS);
  if (x >= 0 && x < W && y >= 0 && y < H) { cursor = { x, y }; clickTile(x, y); }
});
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (screen === 'title' && (k === 'enter' || k === ' ')) { screen = 'play'; select(alive('player')[0]); return; }
  if ((screen === 'levelclear' || screen === 'victory' || screen === 'defeat') && k === 'enter') { cv.dispatchEvent(new MouseEvent('click')); return; }
  if (screen !== 'play') return;
  if (k === 'arrowleft') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright') cursor.x = Math.min(W - 1, cursor.x + 1);
  else if (k === 'arrowup') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown') cursor.y = Math.min(H - 1, cursor.y + 1);
  else if (k === 'enter' || k === ' ') clickTile(cursor.x, cursor.y);
  else if (k === 'e') pressButton('end');
  else if (k === 'a') pressButton('ability');
  else if (k === 'w') pressButton('wait');
  else if (k === 'escape') { mode = sel && sel.moved ? 'moved' : 'idle'; }
  else if (k === 'r') { g = createGame(seed, g.level); sel = null; select(alive('player')[0]); }
  else if (['1','2','3','4'].includes(k)) { const u = alive('player')[+k - 1]; if (u && !u.acted) select(u); }
  else if (k === 'tab') { e.preventDefault(); const ready = alive('player').filter(u => !u.acted); if (ready.length) select(ready[(ready.indexOf(sel) + 1) % ready.length]); }
});

// ---------- deterministic screenshot scenes ----------
function setupShot(name) {
  if (name === 'start') { screen = 'title'; }
  else if (name === 'play') {
    screen = 'play';
    g.turn = 2;
    const [knight, archer, mage, cleric] = alive('player');
    Object.assign(knight, { x: 3, y: 5 }); Object.assign(archer, { x: 4, y: 5 });
    Object.assign(mage, { x: 2, y: 6 }); Object.assign(cleric, { x: 2, y: 7 });
    select(archer); hover = { x: 7, y: 5 };
  } else if (name === 'battle') {
    screen = 'play'; g.turn = 3;
    const [knight, archer, mage, cleric] = alive('player');
    Object.assign(knight, { x: 5, y: 4, hp: 19, shield: 8 });
    Object.assign(archer, { x: 4, y: 6, hp: 14 });
    Object.assign(mage, { x: 4, y: 5, hp: 18 });
    Object.assign(cleric, { x: 3, y: 6, hp: 26, acted: true, moved: true });
    const foes = alive('enemy');
    Object.assign(foes[0], { x: 6, y: 4, hp: 9 });
    Object.assign(foes[1], { x: 7, y: 4, hp: 21 });
    Object.assign(foes[2], { x: 8, y: 3, hp: 12 });
    Object.assign(foes[3], { x: 6, y: 6, hp: 0 });
    Object.assign(foes[4], { x: 8, y: 5, hp: 18 });
    g.kills = 1;
    g.log.push('Ser Brann hits Raider 1 for 7.', 'Raider 1 counters for 2.', 'Ilse casts Fireball!', 'Raider 4 falls!');
    floaters.push({ x: px(6) + 36, y: py(4) + 4, s: '-7', t: -0.7, color: '#ffd166' },
                  { x: px(5) + 36, y: py(4) + 4, s: 'SHIELD +8', t: -0.7, color: '#7cc7ff' },
                  { x: px(8) + 36, y: py(3) + 4, s: 'FIRE -7', t: -0.7, color: '#ff9d5c' });
    select(mage); mode = 'ability'; hover = { x: 7, y: 4 };
  } else if (name === 'end') {
    screen = 'victory'; g.level = 2; g.turn = 6; totalTurns = 17; g.kills = 6;
    for (const u of alive('enemy')) u.hp = 0;
    const [knight, archer, mage, cleric] = alive('player');
    Object.assign(knight, { x: 6, y: 3, hp: 16 }); Object.assign(archer, { x: 5, y: 5, hp: 12 });
    Object.assign(mage, { x: 5, y: 4, hp: 9 }); Object.assign(cleric, { x: 4, y: 5, hp: 20 });
  }
}
if (shot) setupShot(shot);

// ---------- rendering ----------
function drawTerrain() {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tile(g, x, y), T = TERRAIN[t];
    ctx.fillStyle = (x + y) % 2 ? T.color : T.dark;
    ctx.fillRect(px(x), py(y), TS, TS);
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.strokeRect(px(x) + .5, py(y) + .5, TS - 1, TS - 1);
    const cx = px(x) + TS / 2, cy = py(y) + TS / 2;
    if (t === 'F') for (const [ox, oy, s] of [[-16, 8, 15], [14, 10, 17], [0, -12, 19]]) {
      ctx.fillStyle = '#2c5230'; ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy - s); ctx.lineTo(cx + ox - s * .62, cy + oy + s * .7); ctx.lineTo(cx + ox + s * .62, cy + oy + s * .7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4028'; ctx.fillRect(cx + ox - 2, cy + oy + s * .7, 4, 6);
    }
    if (t === '^') for (const [ox, s] of [[-14, 20], [14, 26]]) {
      ctx.fillStyle = '#8a764f'; ctx.beginPath(); ctx.moveTo(cx + ox, cy - s); ctx.lineTo(cx + ox - s, cy + s * .8); ctx.lineTo(cx + ox + s, cy + s * .8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.moveTo(cx + ox, cy - s); ctx.lineTo(cx + ox - 7, cy - s + 12); ctx.lineTo(cx + ox + 7, cy - s + 12); ctx.closePath(); ctx.fill();
    }
    if (t === '~') { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (const oy of [-14, 2, 18]) { ctx.beginPath(); ctx.arc(cx - 12, cy + oy, 10, Math.PI * .15, Math.PI * .85); ctx.arc(cx + 12, cy + oy, 10, Math.PI * .15, Math.PI * .85); ctx.stroke(); } ctx.lineWidth = 1; }
    if (t === 'T') {
      ctx.fillStyle = '#7d7260'; ctx.fillRect(cx - 22, cy - 18, 44, 38);
      ctx.fillStyle = '#978a72'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - 22 + i * 12, cy - 26, 8, 10);
      ctx.fillStyle = '#4a3f2e'; ctx.fillRect(cx - 7, cy + 2, 14, 18);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 16, cy - 20); ctx.lineTo(cx, cy - 14); ctx.fill();
      text('+4', cx + 24, cy + 24, 13, '#bff0c0', 'center', true);
    }
  }
}
function drawHighlights() {
  if (screen !== 'play' || !sel || busy) return;
  if (mode === 'ability') {
    for (const t of abilityTargets(g, sel)) {
      ctx.fillStyle = sel.cls === 'cleric' ? 'rgba(80,255,140,.4)' : 'rgba(255,120,40,.45)';
      ctx.fillRect(px(t.x) + 3, py(t.y) + 3, TS - 6, TS - 6);
      if (sel.cls === 'mage') for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = t.x + dx, ny = t.y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H) { ctx.fillStyle = 'rgba(255,120,40,.22)'; ctx.fillRect(px(nx) + 3, py(ny) + 3, TS - 6, TS - 6); }
      }
    }
    return;
  }
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    if (x === sel.x && y === sel.y) continue;
    ctx.fillStyle = 'rgba(70,150,255,.42)'; rr(px(x) + 4, py(y) + 4, TS - 8, TS - 8, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(px(x) + TS / 2, py(y) + TS / 2, 4, 0, 7); ctx.fill();
  }
  // attack range: from current tile (solid red) — targets get crosshairs
  for (const t of targetsFrom(g, sel)) {
    ctx.fillStyle = 'rgba(255,60,50,.45)'; rr(px(t.x) + 3, py(t.y) + 3, TS - 6, TS - 6, 8); ctx.fill();
    ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3; rr(px(t.x) + 3, py(t.y) + 3, TS - 6, TS - 6, 8); ctx.stroke(); ctx.lineWidth = 1;
  }
  ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; rr(px(sel.x) + 2, py(sel.y) + 2, TS - 4, TS - 4, 9); ctx.stroke(); ctx.lineWidth = 1;
}
const ICONS = { knight: '♞', archer: '➶', mage: '✦', cleric: '✚', brute: '♜', raider: '⚔', hexer: '☾', slinger: '◎', warlord: '♛' };
function drawUnits(now) {
  for (const u of g.units) {
    if (u.hp <= 0) { // fallen marker
      ctx.globalAlpha = .45; text('✕', px(u.x) + TS / 2, py(u.y) + TS / 2, 26, '#3a2f22', 'center', true); ctx.globalAlpha = 1; continue;
    }
    let ux = u.x, uy = u.y;
    const a = anims.find(a => a.unit === u && a.t >= 0 && a.t <= a.dur);
    if (a) { const k = a.t / a.dur, e = 1 - (1 - k) * (1 - k); ux = a.fx + (a.tx - a.fx) * e; uy = a.fy + (a.ty - a.fy) * e - Math.sin(k * Math.PI) * .12; }
    const cx = px(ux) + TS / 2, cy = py(uy) + TS / 2 - 2, r = 25;
    const bob = sel === u ? Math.sin(now / 220) * 2.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + r - 2, r * .85, 8, 0, 0, 7); ctx.fill();
    const grad = ctx.createRadialGradient(cx - 8, cy - 10 + bob, 6, cx, cy + bob, r + 4);
    if (u.team === 'player') { grad.addColorStop(0, '#5b8dd9'); grad.addColorStop(1, '#274b82'); }
    else { grad.addColorStop(0, '#c95f4a'); grad.addColorStop(1, '#7c2d1e'); }
    ctx.globalAlpha = u.acted && u.team === 'player' ? .55 : 1;
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(cx, cy + bob, r, 0, 7); ctx.fill();
    ctx.strokeStyle = u.team === 'player' ? '#bcd6ff' : '#ffc4b0'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineWidth = 1;
    text(ICONS[u.cls], cx, cy - 4 + bob, 30, '#fff7e6', 'center', true);
    ctx.globalAlpha = 1;
    if (u.shield > 0) text('🛡' + u.shield, cx + r - 2, cy - r + 2, 13, '#aee2ff', 'center', true);
    if (u.cd > 0 && u.team === 'player') text('⚡' + u.cd, cx - r + 2, cy - r + 2, 12, '#ffd166', 'center', true);
    // HP bar
    const bw = 52, bx = cx - bw / 2, by = py(uy) + TS - 11;
    ctx.fillStyle = 'rgba(0,0,0,.65)'; rr(bx - 1, by - 1, bw + 2, 9, 3); ctx.fill();
    const frac = u.hp / u.maxHp;
    ctx.fillStyle = frac > .5 ? '#58c96b' : frac > .25 ? '#e8b93e' : '#e04a3a';
    rr(bx, by, bw * frac, 7, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(cx - 21, by - 17, 42, 15, 7); ctx.fill();
    text(u.hp + '/' + u.maxHp, cx, by - 9, 11.5, '#fff', 'center', true);
  }
}
function drawPanel() {
  ctx.fillStyle = '#241b12'; rr(PX, 84, 456, 576, 14); ctx.fill();
  ctx.strokeStyle = '#6b543a'; rr(PX, 84, 456, 576, 14); ctx.stroke();
  text(LEVELS[g.level].name, PX + 16, 108, 21, '#ffd98a', 'left', true);
  text(`Turn ${g.turn} · ${g.phase === 'player' ? 'Your phase' : 'Enemy phase'} · Foes left ${alive('enemy').length}`, PX + 440, 108, 15, '#d8c9a8', 'right');
  // turn order
  text('TURN ORDER (speed)', PX + 16, 138, 12.5, '#a68f68', 'left', true);
  let ox = PX + 16;
  for (const u of turnOrder(g)) {
    const w = 40;
    ctx.fillStyle = u.team === 'player' ? '#2c4d7d' : '#7c3325';
    if (sel === u) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.5; }
    rr(ox, 150, w, 44, 8); ctx.fill(); if (sel === u) { ctx.stroke(); ctx.lineWidth = 1; }
    text(ICONS[u.cls], ox + w / 2, 165, 19, '#fff7e6', 'center', true);
    text(CLASSES[u.cls].spd + '', ox + w / 2, 185, 12, '#ffe9b8', 'center', true);
    ox += w + 5; if (ox > PX + 420) break;
  }
  // selected / hovered info
  const focus = (hover && unitAt(g, hover.x, hover.y)) || sel;
  let iy = 222;
  if (focus) {
    const c = CLASSES[focus.cls];
    text(`${focus.name} — ${c.label}`, PX + 16, iy, 19, focus.team === 'player' ? '#a9ccff' : '#ffb59d', 'left', true);
    text(`HP ${focus.hp}/${focus.maxHp}${focus.shield ? '  🛡' + focus.shield : ''}   ATK ${c.atk}  DEF ${c.def}  MOVE ${c.move}  RANGE ${c.minR}–${maxRange(g, focus)}`, PX + 16, iy + 26, 15.5, '#f3e9d2');
    if (focus.team === 'player') text(`⚡ ${c.ability}: ${c.abDesc}${focus.cd ? '  (cooldown ' + focus.cd + ')' : ''}`, PX + 16, iy + 50, 14, '#ffd98a');
    else text(`Standing on ${TERRAIN[tile(g, focus.x, focus.y)].name} (+${TERRAIN[tile(g, focus.x, focus.y)].def} DEF)`, PX + 16, iy + 50, 14, '#d8c9a8');
  } else text('Select a blue unit to move & attack.', PX + 16, iy, 16, '#d8c9a8');
  // forecast
  iy = 308;
  if (sel && hover) {
    const t = unitAt(g, hover.x, hover.y);
    if (t && t.team === 'enemy' && targetsFrom(g, sel).includes(t)) {
      const f = forecast(g, sel, t, mode === 'ability' && sel.cls === 'archer');
      ctx.fillStyle = '#3a2417'; rr(PX + 16, iy - 16, 424, 62, 10); ctx.fill();
      ctx.strokeStyle = '#c96a3a'; rr(PX + 16, iy - 16, 424, 62, 10); ctx.stroke();
      text(`⚔ ${sel.name} → ${t.name}:  ${f.dmg} dmg${f.lethal ? '  ☠ LETHAL' : ''}   counter ${f.counter}`, PX + 28, iy + 2, 16.5, '#ffd166', 'left', true);
      text(`Terrain DEF +${f.terrainDef} · 12% crit +4 · click to strike`, PX + 28, iy + 24, 13.5, '#d8c9a8');
    } else if (mode === 'ability') {
      ctx.fillStyle = '#33270f'; rr(PX + 16, iy - 16, 424, 40, 10); ctx.fill();
      text(`⚡ ${CLASSES[sel.cls].ability}: click a highlighted target (Esc to cancel)`, PX + 28, iy + 4, 15, '#ffd98a', 'left', true);
    }
  }
  if (hover) {
    const T = TERRAIN[tile(g, hover.x, hover.y)];
    text(`Tile: ${T.name}${T.def ? '  +' + T.def + ' DEF' : ''}${T.heal ? '  heals ' + T.heal + '/turn' : ''}${T.range ? '  +1 range' : ''}${T.cost >= 99 ? '  impassable' : '  move cost ' + T.cost}`, PX + 16, 372, 14, '#b7e3b0');
  }
  // squad status
  text('SQUAD', PX + 16, 398, 12.5, '#a68f68', 'left', true);
  alive('player').concat(g.units.filter(u => u.team === 'player' && u.hp <= 0)).forEach((u, i) => {
    const x = PX + 16 + i * 108;
    ctx.fillStyle = u.hp <= 0 ? '#3a2f28' : u.acted ? '#2e2a22' : '#2c4d7d'; rr(x, 410, 100, 44, 8); ctx.fill();
    text(`${ICONS[u.cls]} ${u.name.split(' ').pop()}`, x + 50, 424, 13.5, '#fff7e6', 'center', true);
    text(u.hp <= 0 ? 'FALLEN' : u.acted ? `HP ${u.hp} · done` : `HP ${u.hp} · ready`, x + 50, 442, 12, u.hp <= 0 ? '#e08a7a' : '#cfe3ff', 'center');
  });
  for (const b of buttons) {
    ctx.fillStyle = b.enabled() ? '#8a5a24' : '#3d332a'; rr(b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = b.enabled() ? '#e0aa55' : '#55483a'; rr(b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(b.label(), b.x + b.w / 2, b.y + b.h / 2, 15.5, b.enabled() ? '#fff3da' : '#8d7f6c', 'center', true);
  }
  // log
  text('BATTLE LOG', PX + 16, 534, 12.5, '#a68f68', 'left', true);
  g.log.slice(-4).forEach((s, i) => text('· ' + s, PX + 16, 556 + i * 22, 14.5, i === Math.min(3, g.log.length - 1) ? '#f3e9d2' : '#b3a284'));
  text('Click unit → blue tile moves → red foe attacks · 1–4 select · A ability · W wait · E end · R restart', 36, 692, 14.5, '#c9b891');
}
function drawHeader() {
  const grad = ctx.createLinearGradient(0, 0, 1280, 84);
  grad.addColorStop(0, '#2b1d10'); grad.addColorStop(1, '#171009');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 84);
  text('🔥 EMBERGRID TACTICS', 36, 34, 30, '#ffd98a', 'left', true);
  text('Lead 4 heroes across 3 battlefields. Terrain, counters & abilities decide every turn.', 36, 64, 15, '#c9b891');
  text(`Map ${g.level + 1}/3`, 1244, 34, 20, '#f3e9d2', 'right', true);
  text('seed ' + seed, 1244, 62, 13, '#a68f68', 'right');
}
function overlay(title, lines, btn) {
  ctx.fillStyle = 'rgba(16,10,5,.72)'; ctx.fillRect(0, 84, 1280, 636);
  ctx.fillStyle = '#2b1e11'; rr(340, 150, 600, 420, 18); ctx.fill();
  ctx.strokeStyle = '#c9963f'; ctx.lineWidth = 2; rr(340, 150, 600, 420, 18); ctx.stroke(); ctx.lineWidth = 1;
  text(title, 640, 215, 46, '#ffd98a', 'center', true);
  lines.forEach((s, i) => text(s, 640, 278 + i * 30, 17.5, '#f3e9d2', 'center'));
  ctx.fillStyle = '#8a5a24'; rr(490, 472, 300, 56, 12); ctx.fill();
  ctx.strokeStyle = '#e0aa55'; rr(490, 472, 300, 56, 12); ctx.stroke();
  text(btn, 640, 500, 20, '#fff3da', 'center', true);
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  for (const a of anims) a.t += dt;
  anims = anims.filter(a => a.t <= a.dur + .05);
  for (const f of floaters) { f.t += dt; f.y -= dt * 34; }
  floaters = floaters.filter(f => f.t < 1.5);
  if (bannerT > 0) bannerT -= dt;
  ctx.fillStyle = '#14100c'; ctx.fillRect(0, 0, 1280, 720);
  drawHeader();
  ctx.fillStyle = '#0e0a06'; rr(BX - 8, BY - 8, W * TS + 16, H * TS + 16, 12); ctx.fill();
  drawTerrain(); drawHighlights(); drawUnits(now);
  if (hover && screen === 'play') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; rr(px(hover.x) + 2, py(hover.y) + 2, TS - 4, TS - 4, 8); ctx.stroke(); ctx.lineWidth = 1; }
  drawPanel();
  for (const f of floaters) { ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5); text(f.s, f.x, f.y, 21, f.color, 'center', true); ctx.globalAlpha = 1; }
  if (bannerT > 0 && screen === 'play') {
    ctx.globalAlpha = Math.min(1, bannerT * 2);
    ctx.fillStyle = 'rgba(20,12,5,.78)'; rr(180, 320, 470, 64, 12); ctx.fill();
    text(banner, 415, 352, 28, '#ffd98a', 'center', true); ctx.globalAlpha = 1;
  }
  if (screen === 'title') overlay('EMBERGRID TACTICS', [
    'A turn-based tactics duel on a burning frontier.',
    '♞ Knight   ➶ Archer   ✦ Mage   ✚ Cleric',
    'Move on blue tiles, strike red foes, mind the counterattack.',
    'Forest +2 DEF · Hills +1 range · Fort heals · Water blocks.',
    'Abilities: Shield Wall · Piercing Shot · Fireball · Heal.',
    'Clear 3 maps: Ember Ford → Ashwood → the Warlord’s Fort.',
  ], '▶  Begin Battle');
  else if (screen === 'levelclear') overlay('VICTORY!', [
    LEVELS[g.level].name + ' is yours.',
    `Cleared in ${g.turn} turns · ${alive('player').length} heroes standing.`,
    'Your squad is restored for the next battlefield.',
    'Next: ' + LEVELS[g.level + 1].name,
  ], '▶  Next Map');
  else if (screen === 'victory') overlay('🏆 CAMPAIGN WON', [
    'The Warlord’s guard is broken and the Embergrid is free.',
    `3 maps cleared · ${totalTurns} total turns · seed ${seed}`,
    `${alive('player').length} of 4 heroes survived the final battle.`,
    'Try a new seed (?seed=42) for a different fight.',
  ], '↻  Play Again');
  else if (screen === 'defeat') overlay('☠ SQUAD FALLEN', [
    'Your heroes have fallen on ' + LEVELS[g.level].name + '.',
    `Survived ${g.turn} turns · ${g.kills} enemies defeated.`,
    'Tip: hold forests and forts, shield before charging,',
    'and let the cleric work from behind the knight.',
  ], '↻  Try Again');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Embergrid Tactics — pure game logic (no DOM), so it can be tested headlessly.
export const W = 10, H = 8;
export const TERRAIN = {
  '.': { name: 'Plains', cost: 1, def: 0, color: '#8fae5d', dark: '#7d9c50' },
  'F': { name: 'Forest', cost: 2, def: 2, color: '#4e7d46', dark: '#40693a' },
  '^': { name: 'Hills', cost: 2, def: 1, range: 1, color: '#b09a68', dark: '#9c875a' },
  '~': { name: 'Water', cost: 99, def: 0, color: '#3d7ea6', dark: '#346f92' },
  'T': { name: 'Fort', cost: 1, def: 2, heal: 4, color: '#a89a86', dark: '#94876f' },
};
export const CLASSES = {
  knight: { label: 'Knight', glyph: 'K', hp: 36, atk: 11, def: 5, move: 4, minR: 1, maxR: 1, spd: 5, ability: 'Shield Wall', abDesc: '+8 shield to self & adjacent allies' },
  archer: { label: 'Archer', glyph: 'A', hp: 24, atk: 10, def: 2, move: 5, minR: 2, maxR: 3, spd: 8, ability: 'Piercing Shot', abDesc: 'Attack ignores terrain defense' },
  mage: { label: 'Mage', glyph: 'M', hp: 22, atk: 12, def: 1, move: 4, minR: 1, maxR: 2, spd: 6, ability: 'Fireball', abDesc: 'AoE: target + adjacent enemies, range 3' },
  cleric: { label: 'Cleric', glyph: 'C', hp: 26, atk: 7, def: 2, move: 5, minR: 1, maxR: 2, spd: 7, ability: 'Heal', abDesc: 'Restore 14 HP to an ally, range 3' },
  brute: { label: 'Brute', glyph: 'B', hp: 32, atk: 10, def: 3, move: 3, minR: 1, maxR: 1, spd: 3 },
  raider: { label: 'Raider', glyph: 'R', hp: 20, atk: 8, def: 2, move: 5, minR: 1, maxR: 1, spd: 7 },
  hexer: { label: 'Hexer', glyph: 'H', hp: 17, atk: 9, def: 1, move: 4, minR: 1, maxR: 2, spd: 6 },
  slinger: { label: 'Slinger', glyph: 'S', hp: 18, atk: 7, def: 1, move: 5, minR: 2, maxR: 3, spd: 8 },
  warlord: { label: 'Warlord', glyph: 'W', hp: 38, atk: 11, def: 4, move: 4, minR: 1, maxR: 1, spd: 5 },
};
export const LEVELS = [
  { name: '1 · Ember Ford', objective: 'Defeat all enemies',
    map: ['..........', '.FF....^^.', '.FF..~~...', '....~~~.F.', '..T..~~.F.', '....F.....', '.^^...FF..', '..........'],
    player: [['knight',1,6],['archer',0,5],['mage',1,7],['cleric',0,7]],
    enemy: [['raider',8,1],['brute',8,3],['slinger',9,2],['raider',7,5],['hexer',9,5]] },
  { name: '2 · Ashwood Crossing', objective: 'Defeat all enemies',
    map: ['..FF......', '.FFFF..^^.', '....~~....', '.T..~~..F.', '....~~.FF.', '.^^....F..', '....FF....', '..T.......'],
    player: [['knight',1,6],['archer',0,6],['mage',1,7],['cleric',0,7]],
    enemy: [['raider',8,0],['brute',7,3],['hexer',9,2],['slinger',9,5],['raider',6,6],['raider',8,6]] },
  { name: '3 · The Warlord’s Fort', objective: 'Defeat the Warlord’s guard',
    map: ['....^^..TT', '.FF....T.T', '.FF..~~...', '.....~~.F.', '..^^......', '....F..FF.', '.T...FF...', '..........'],
    player: [['knight',1,6],['archer',0,5],['mage',1,7],['cleric',0,7]],
    enemy: [['warlord',8,1],['brute',7,2],['hexer',9,3],['slinger',6,0],['raider',7,5],['raider',9,6]] },
];
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
let uid = 1;
function mk(cls, team, x, y, name) { const c = CLASSES[cls]; return { id: uid++, cls, team, x, y, name, hp: c.hp, maxHp: c.hp, shield: 0, moved: false, acted: false, cd: 0 }; }
const NAMES = { knight: 'Ser Brann', archer: 'Wren', mage: 'Ilse', cleric: 'Mother Sefa' };
export function createGame(seed = 1, level = 0) {
  uid = 1;
  const L = LEVELS[level];
  const units = [
    ...L.player.map(([c, x, y]) => mk(c, 'player', x, y, NAMES[c])),
    ...L.enemy.map(([c, x, y], i) => mk(c, 'enemy', x, y, CLASSES[c].label + ' ' + (i + 1))),
  ];
  return { seed, rand: rng(seed * 7919 + level * 104729 + 13), level, turn: 1, phase: 'player', units, log: [`${L.name} — ${L.objective}.`], over: null, kills: 0 };
}
export const tile = (g, x, y) => LEVELS[g.level].map[y][x];
export const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const unitAt = (g, x, y) => g.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export function maxRange(g, u) { return CLASSES[u.cls].maxR + (tile(g, u.x, u.y) === '^' && CLASSES[u.cls].maxR > 1 ? 1 : 0); }
export function reachable(g, u) { // Dijkstra over terrain costs; enemies block, allies pass through
  const c = CLASSES[u.cls], best = new Map(), q = [[u.x, u.y, 0]];
  best.set(u.x + ',' + u.y, 0);
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [x, y, cost] = q.shift();
    if (cost > best.get(x + ',' + y)) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inB(nx, ny)) continue;
      const t = TERRAIN[tile(g, nx, ny)];
      if (t.cost >= 99) continue;
      const occ = unitAt(g, nx, ny);
      if (occ && occ.team !== u.team) continue;
      const nc = cost + t.cost;
      if (nc > c.move) continue;
      const k = nx + ',' + ny;
      if (nc < (best.get(k) ?? 1e9)) { best.set(k, nc); q.push([nx, ny, nc]); }
    }
  }
  const out = new Map();
  for (const [k, v] of best) { const [x, y] = k.split(',').map(Number); if (!unitAt(g, x, y) || (x === u.x && y === u.y)) out.set(k, v); }
  return out;
}
export function targetsFrom(g, u, x = u.x, y = u.y) {
  const c = CLASSES[u.cls], mr = c.maxR + (tile(g, x, y) === '^' && c.maxR > 1 ? 1 : 0);
  return g.units.filter(t => t.hp > 0 && t.team !== u.team && dist({x,y}, t) >= c.minR && dist({x,y}, t) <= mr);
}
export function forecast(g, att, def, pierce = false) {
  const a = CLASSES[att.cls], d = CLASSES[def.cls];
  const tDef = pierce ? 0 : TERRAIN[tile(g, def.x, def.y)].def;
  const dmg = Math.max(1, a.atk - d.def - tDef);
  const dd = dist(att, def);
  const canCounter = def.hp - dmg > 0 && dd >= d.minR && dd <= maxRange(g, def);
  const counter = canCounter ? Math.max(1, Math.floor((d.atk - a.def - TERRAIN[tile(g, att.x, att.y)].def) / 2)) : 0;
  return { dmg, counter, lethal: dmg >= def.hp + def.shield, terrainDef: tDef };
}
function hurt(g, u, dmg, events, label) {
  const absorbed = Math.min(u.shield, dmg); u.shield -= absorbed;
  const real = dmg - absorbed; u.hp = Math.max(0, u.hp - real);
  events.push({ type: 'damage', unit: u, amount: dmg, x: u.x, y: u.y, label });
  if (u.hp <= 0) { events.push({ type: 'death', unit: u }); g.log.push(`${u.name} falls!`); if (u.team === 'enemy') g.kills++; }
  checkOver(g);
  return real;
}
export function checkOver(g) {
  if (g.over) return g.over;
  if (!g.units.some(u => u.team === 'enemy' && u.hp > 0)) g.over = 'victory';
  else if (!g.units.some(u => u.team === 'player' && u.hp > 0)) g.over = 'defeat';
  return g.over;
}
export function attack(g, att, def, opts = {}) {
  const events = [], f = forecast(g, att, def, opts.pierce);
  const crit = g.rand() < 0.12, dmg = crit ? f.dmg + 4 : f.dmg;
  g.log.push(`${att.name} hits ${def.name} for ${dmg}${crit ? ' CRIT!' : ''}.`);
  hurt(g, def, dmg, events, crit ? 'CRIT ' + dmg : '-' + dmg);
  if (!g.over && def.hp > 0 && f.counter > 0) { g.log.push(`${def.name} counters for ${f.counter}.`); hurt(g, att, f.counter, events, '-' + f.counter); }
  att.acted = true; att.moved = true;
  return events;
}
export function useAbility(g, u, target) {
  const events = [];
  if (u.cd > 0 || u.acted) return events;
  if (u.cls === 'knight') {
    for (const a of g.units.filter(a => a.team === 'player' && a.hp > 0 && dist(u, a) <= 1)) { a.shield += 8; events.push({ type: 'shield', unit: a, amount: 8, x: a.x, y: a.y, label: 'SHIELD +8' }); }
    g.log.push(`${u.name} raises a Shield Wall.`);
  } else if (u.cls === 'cleric' && target) {
    const amt = Math.min(14, target.maxHp - target.hp); target.hp += amt;
    events.push({ type: 'heal', unit: target, amount: amt, x: target.x, y: target.y, label: '+' + amt });
    g.log.push(`${u.name} heals ${target.name} for ${amt}.`);
  } else if (u.cls === 'mage' && target) {
    const victims = g.units.filter(t => t.team === 'enemy' && t.hp > 0 && dist(target, t) <= 1);
    g.log.push(`${u.name} casts Fireball!`);
    for (const v of victims) hurt(g, v, Math.max(2, 9 - CLASSES[v.cls].def), events, 'FIRE -' + Math.max(2, 9 - CLASSES[v.cls].def));
  } else if (u.cls === 'archer' && target) {
    return attack(g, u, target, { pierce: true }).concat([{ type: 'cd', unit: u }]);
  } else return events;
  u.cd = 3; u.acted = true; u.moved = true;
  return events;
}
export function abilityTargets(g, u) {
  if (u.cls === 'knight') return [u];
  if (u.cls === 'cleric') return g.units.filter(a => a.team === 'player' && a.hp > 0 && a.hp < a.maxHp && dist(u, a) <= 3);
  if (u.cls === 'mage') return g.units.filter(t => t.team === 'enemy' && t.hp > 0 && dist(u, t) <= 3);
  if (u.cls === 'archer') return targetsFrom(g, u);
  return [];
}
export function endPlayerTurn(g) {
  const events = [];
  for (const u of g.units) if (u.team === 'player' && u.hp > 0 && tile(g, u.x, u.y) === 'T' && u.hp < u.maxHp) {
    const amt = Math.min(4, u.maxHp - u.hp); u.hp += amt;
    events.push({ type: 'heal', unit: u, amount: amt, x: u.x, y: u.y, label: 'FORT +' + amt });
  }
  g.phase = 'enemy';
  return events;
}
export function enemyTurn(g) { // one full enemy phase; returns animation events in order
  const events = [];
  const foes = g.units.filter(u => u.team === 'enemy' && u.hp > 0).sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  for (const e of foes) {
    if (g.over || e.hp <= 0) break;
    const players = g.units.filter(u => u.team === 'player' && u.hp > 0);
    if (!players.length) break;
    // pick reachable tile that lets it hit the weakest reachable player, else closes distance
    const reach = reachable(g, e);
    let best = null;
    for (const k of reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const p of players) {
        const c = CLASSES[e.cls], d = Math.abs(x - p.x) + Math.abs(y - p.y);
        const mr = c.maxR + (tile(g, x, y) === '^' && c.maxR > 1 ? 1 : 0);
        if (d >= c.minR && d <= mr) {
          const probe = { ...e, x, y }, f = forecast(g, probe, p);
          const score = f.dmg * 10 + (f.lethal ? 500 : 0) - p.hp - f.counter * 6 - reach.get(k);
          if (!best || score > best.score) best = { x, y, target: p, score };
        }
      }
    }
    if (best) {
      if (best.x !== e.x || best.y !== e.y) { events.push({ type: 'move', unit: e, fromX: e.x, fromY: e.y, toX: best.x, toY: best.y }); e.x = best.x; e.y = best.y; }
      events.push(...attack(g, e, best.target));
    } else {
      let dest = null, destScore = 1e9;
      for (const k of reach.keys()) {
        const [x, y] = k.split(',').map(Number);
        const nearest = Math.min(...players.map(p => Math.abs(x - p.x) + Math.abs(y - p.y)));
        const score = nearest * 10 - TERRAIN[tile(g, x, y)].def * 2 + reach.get(k) * 0.1;
        if (score < destScore) { destScore = score; dest = { x, y }; }
      }
      if (dest && (dest.x !== e.x || dest.y !== e.y)) { events.push({ type: 'move', unit: e, fromX: e.x, fromY: e.y, toX: dest.x, toY: dest.y }); e.x = dest.x; e.y = dest.y; }
      e.acted = true; e.moved = true;
    }
  }
  g.turn++; g.phase = 'player';
  for (const u of g.units) { u.moved = false; u.acted = false; if (u.cd > 0) u.cd--; }
  checkOver(g);
  return events;
}
export function turnOrder(g) { return g.units.filter(u => u.hp > 0).sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd || a.id - b.id); }

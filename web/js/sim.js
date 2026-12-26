import { GOODS, FOODS, BLD, UNIT, LORDS, RATION, RATION_M, TAX, TAX_M, MONTH, sellPrice, isSoldier } from './data.js';
import { makeMap, rng } from './map.js';
import { aiTick, aiInit, ringPlan } from './ai.js';

const DX = [1, 0, -1, 0, 1, -1, -1, 1], DY = [0, 1, 0, -1, 1, 1, -1, -1];
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode(...u8.subarray(i, i + 4096)); return btoa(s); };
const unb = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export class Sim {
  // cfg: seed, gold, foes[], ally, diff 0-2, horde, goal{}, free
  constructor(cfg, saved) {
    this.ev = []; this.fields = new Map(); this.navs = []; this.nav = 1; this.budget = 0;
    if (saved) {
      const S = this.S = JSON.parse(JSON.stringify(saved)); S.ter = unb(S.ter); S.tree = unb(S.tree); S.bt = new Int32Array(S.W * S.W); S.lad = unb(S.lad);
      this.uid = new Map(S.units.map((u) => [u.id, u])); this.bid = new Map(S.blds.map((b) => [b.id, b])); for (const b of S.blds) this.stamp(b, b.id);
    } else {
      const foes = cfg.foes || [], n = 1 + foes.length + (cfg.ally ? 1 : 0), m = makeMap(cfg.seed, Math.max(1, n));
      this.S = { v: 1, cfg, t: 0, W: m.W, ter: m.ter, tree: m.tree, bt: new Int32Array(m.W * m.W), lad: new Uint8Array(m.W * m.W), units: [], blds: [], proj: [], fires: [], next: 1, rs: cfg.seed * 7 + 3, sides: [], over: 0, starts: m.starts, seed: m.seed };
      this.uid = new Map(); this.bid = new Map();
      const S = this.S, who = [cfg.demo || null, ...(cfg.ally ? [cfg.ally] : []), ...foes];
      who.forEach((l, i) => S.sides.push(this.newSide(i, l, i === 0 || (cfg.ally && i === 1) ? 0 : cfg.ffa ? i : 1, m.starts[(i * (cfg.ally ? 1 : 1)) % n])));
      if (cfg.horde) S.sides.push(this.newSide(S.sides.length, null, 9, null));
      for (const s of S.sides) if (s.home) this.settle(s);
    }
    this.grid = new Map(); this.regrid();
  }
  save() { const S = this.S; return { ...S, ter: b64(S.ter), tree: b64(S.tree), lad: b64(S.lad), bt: 0 }; }
  rnd() { const S = this.S; S.rs = (S.rs + 0x6D2B79F5) | 0; let a = S.rs, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  newSide(i, lord, team, home) {
    const g = Object.fromEntries(Object.keys(GOODS).map((k) => [k, 0]));
    return { i, lord, team, home, g, gold: 0, mood: 60, ration: 2, tax: 1, pop: 0, cap: 0, sum: {}, alive: !!home, lost: 0, kills: 0, auto: {}, stats: { made: 0 }, fear: 0, tn: 0 };
  }
  settle(s) {
    const [x, y] = s.home, c = this.S.cfg, W = this.S.W;
    for (let dy = -13; dy <= 13; dy++) for (let dx = -13; dx <= 13; dx++) { const i = (y + dy) * W + x + dx; if (Math.hypot(dx, dy) < 13 && this.S.ter[i] !== undefined) { if (this.S.ter[i] > 1) this.S.ter[i] = 0; this.S.tree[i] = 0; } }
    const cx = Math.sign(W / 2 - x) || 1;
    s.keep = this.put(s.i, 'keep', x, y).id; this.put(s.i, 'stock', x - cx * 5, y + 2); this.put(s.i, 'food', x - cx * 5, y - 2);
    s.fire = [x + cx * 4, y];
    s.lordId = this.spawn(s.i, 'lord', x + cx * 3, y + 1).id; Object.assign(s.g, { wood: 90, stone: 40, dates: 40, bread: 20 }); s.gold = s.lord ? 900 + (c.diff || 0) * 500 : c.gold ?? 1000;
    if (c.free && !s.lord) { s.gold = 10000; for (const k of ['wood', 'stone', 'iron', 'pitch']) s.g[k] = 500; }
    for (let i = 0; i < 8; i++) this.spawn(s.i, 'peasant', s.fire[0], s.fire[1] + (i % 3) - 1);
    for (let i = 0; i < 4; i++) this.spawn(s.i, i % 2 ? 'spearman' : 'archer', s.fire[0] + cx, s.fire[1] + i - 2);
    if (s.lord) aiInit(this, s);
  }
  // ---- map helpers
  bAt(x, y) { const S = this.S; return x < 0 || y < 0 || x >= S.W || y >= S.W ? null : this.bid.get(S.bt[y * S.W + x]) || null; }
  rect(k, x, y) { const z = BLD[k].z, h = z >> 1; return [x - h, y - h, z]; }
  stamp(b, v) { const [x0, y0, z] = this.rect(b.k, b.x, b.y), S = this.S; for (let y = y0; y < y0 + z; y++) for (let x = x0; x < x0 + z; x++) S.bt[y * S.W + x] = v; }
  foe(a, b) { return this.S.sides[a].team !== this.S.sides[b].team; }
  cost(k) { return BLD[k].cost; }
  can(s, c, m = 1) { const g = s.g; return g.wood >= (c.w || 0) * m && g.stone >= (c.s || 0) * m && g.iron >= (c.i || 0) * m && g.pitch >= (c.p || 0) * m && s.gold >= (c.g || 0) * m; }
  pay(s, c, m = 1) { const g = s.g; g.wood -= (c.w || 0) * m; g.stone -= (c.s || 0) * m; g.iron -= (c.i || 0) * m; g.pitch -= (c.p || 0) * m; s.gold -= (c.g || 0) * m; }
  // returns '' when the spot is fine, else a reason
  why(si, k, x, y) {
    const S = this.S, d = BLD[k], [x0, y0, z] = this.rect(k, x, y); let good = 0;
    for (let j = y0; j < y0 + z; j++) for (let i = x0; i < x0 + z; i++) {
      if (i < 1 || j < 1 || i >= S.W - 1 || j >= S.W - 1) return 'edge';
      const t = j * S.W + i, te = S.ter[t]; if (te === 2 || te === 6) return 'ground';
      if (S.bt[t]) { const o = this.bid.get(S.bt[t]); if (!(o && o.s === si && (o.k === 'wall' || o.k === 'palisade') && d.cat === 'wall' && k !== o.k && !d.flat)) return 'taken'; }
      if (te === d.on) good++;
    }
    if (d.on === 1 && good < z * z * .75) return 'grass'; if (d.on > 1 && good < z * z * .5) return ['', '', '', 'rock', 'ore', 'seep'][d.on];
    for (const s of S.sides) if (s.alive && s.home && this.foe(si, s.i) && Math.hypot(s.home[0] - x, s.home[1] - y) < 16) return 'foe';
    const c = d.flat ? 1.2 : 2.2 + z / 2; if (this.near(x + (z % 2 ? .5 : 0), y + (z % 2 ? .5 : 0), c, (u) => this.foe(si, u.s))) return 'fight';
    return '';
  }
  put(si, k, x, y) {
    const S = this.S, d = BLD[k], b = { id: S.next++, s: si, k, x, y, hp: d.hp, on: 1, wk: [], t0: S.t };
    const [x0, y0, z] = this.rect(k, x, y);
    for (let j = y0; j < y0 + z; j++) for (let i = x0; i < x0 + z; i++) { const t = j * S.W + i, o = this.bid.get(S.bt[t]); if (o) this.remove(o); S.tree[t] = 0; S.lad[t] = 0; }
    S.blds.push(b); this.bid.set(b.id, b); this.stamp(b, b.id); this.bump(d.flat); if (S.tick0) this.ev.push({ e: 'built', b }); return b;
  }
  build(si, k, x, y) { const s = this.S.sides[si], w = this.why(si, k, x, y); if (w) return w; if (!this.can(s, BLD[k].cost)) return 'cost'; this.pay(s, BLD[k].cost); const b = this.put(si, k, x, y); this.ev.push({ e: 'built', b }); return ''; }
  remove(b) { const i = this.S.blds.indexOf(b); if (i < 0) return; this.S.blds.splice(i, 1); this.bid.delete(b.id); this.stamp(b, 0); b.gone = 1; const [x0, y0, z] = this.rect(b.k, b.x, b.y); for (let j = y0; j < y0 + z; j++) for (let q = x0; q < x0 + z; q++) this.S.lad[j * this.S.W + q] = 0; for (const id of b.wk) { const u = this.uid.get(id); if (u) this.idle(u); } this.bump(BLD[b.k].flat); }
  raze(si, id) { const b = this.bid.get(id); if (!b || b.s !== si || b.k === 'keep') return; const s = this.S.sides[si], c = BLD[b.k].cost, f = .5 * b.hp / BLD[b.k].hp; s.g.wood += Math.floor((c.w || 0) * f); s.g.stone += Math.floor((c.s || 0) * f); this.remove(b); this.ev.push({ e: 'fall', b, soft: 1 }); }
  repairCost(b) { const c = BLD[b.k].cost, f = (1 - b.hp / BLD[b.k].hp) * .7; return { w: Math.ceil((c.w || 0) * f), s: Math.ceil((c.s || 0) * f) }; }
  repair(si, id) { const s = this.S.sides[si]; let n = 0; for (const b of id ? [this.bid.get(id)] : this.S.blds) { if (!b || b.s !== si || b.hp >= BLD[b.k].hp || b.fire || this.S.t - (b.hit || -99) < 80) continue; const c = b.k === 'keep' ? { s: Math.ceil((1 - b.hp / 4000) * 40) } : this.repairCost(b); if (!this.can(s, c)) continue; this.pay(s, c); b.hp = BLD[b.k].hp; n++; } return n; }
  bump(flat) { if (!flat) { this.nav++; } this.navs.length = 0; }
  // ---- navigation
  // level per tile for a team: 0 ground 1 top 2 both 3 solid; brk is the price of breaking through
  layer(team, kind) {
    const key = team * 2 + kind; let L = this.navs[key]; if (L) return L;
    const S = this.S, n = S.W * S.W, lev = new Uint8Array(n), brk = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
      const te = S.ter[t]; if (te === 2 || te === 6) { lev[t] = 4; continue; } const id = S.bt[t]; if (!id) continue; const b = this.bid.get(id), d = BLD[b.k], foe = S.sides[b.s].team !== team;
      if (d.flat) { if (b.k === 'spikes' || b.k === 'pitch') lev[t] = 0; continue; }
      if (d.lev) { lev[t] = S.lad[t] ? 2 : b.k === 'gate' && foe ? 1 : d.lev; if (foe && lev[t] === 1) brk[t] = b.k === 'gate' ? 110 : b.k === 'wall' ? 140 : 220; } else { lev[t] = 3; if (foe) brk[t] = b.k === 'palisade' ? 45 : 90; }
    }
    return (this.navs[key] = { lev, brk });
  }
  edge(L, kind, a, b) { // cost added for a move, or -1
    const la = L.lev[a], lb = L.lev[b]; if (lb === 4) return -1; if (lb === 3) return kind && L.brk[b] && la !== 1 ? L.brk[b] : -1;
    if (la === 3) return lb === 1 ? (kind && L.brk[b] ? L.brk[b] : -1) : 0;
    if (la === 0 && lb === 1) return kind && L.brk[b] ? L.brk[b] : -1; if (la === 1 && lb === 0) return kind ? 40 : -1; return 0;
  }
  // flow field toward a tile ('t') or a building ('b')
  field(goal, team, kind, now) {
    const key = goal + '|' + team + '|' + kind; let f = this.fields.get(key);
    if (f && f.nav === this.nav) { f.used = this.S.t; return f; }
    if (f && !now && this.budget <= 0) return f; if (!f && !now && this.budget < -6) return null; this.budget--;
    const S = this.S, W = S.W, n = W * W, L = this.layer(team, kind);
    if (!f) { if (this.fields.size > 150) { let o = null, ot = 1e9; for (const [k, v] of this.fields) if (v.used < ot) { ot = v.used; o = k; } this.fields.delete(o); } f = { next: new Int16Array(n), dist: new Uint16Array(n) }; this.fields.set(key, f); }
    f.nav = this.nav; f.used = S.t; const { next, dist } = f; next.fill(-1); dist.fill(65535);
    const Q = Array.from({ length: 256 }, () => []), add = (t) => { dist[t] = 0; next[t] = t; Q[0].push(t); };
    let tb = 0; if (goal[0] === 'b') { tb = +goal.slice(1); const b = this.bid.get(tb); if (!b) return f; const [x0, y0, z] = this.rect(b.k, b.x, b.y); for (let y = y0; y < y0 + z; y++) for (let x = x0; x < x0 + z; x++) add(y * W + x); } else add(+goal.slice(1));
    let left = Q[0].length; const bt = S.bt;
    for (let d = 0; left > 0; d++) {
      const q = Q[d & 255]; for (let qi = 0; qi < q.length; qi++) {
        const b = q[qi]; left--; if (dist[b] !== d) continue; const bx = b % W, by = (b / W) | 0, tgt = tb && bt[b] === tb;
        for (let k = 0; k < 8; k++) {
          const ax = bx - DX[k], ay = by - DY[k]; if (ax < 0 || ay < 0 || ax >= W || ay >= W) continue; const a = ay * W + ax; if (L.lev[a] === 4) continue;
          let c; if (tgt) { if (k > 3 || bt[a] === tb) continue; c = L.lev[a] === 1 && L.lev[b] !== 1 ? -1 : 0; if (L.lev[a] === 3 && !(kind && L.brk[a])) c = -1; } else { if (L.lev[a] === 3 && !(kind && L.brk[a])) continue; c = this.edge(L, kind, a, b); }
          if (c < 0) continue;
          if (k > 3) { const o1 = by * W + ax, o2 = ay * W + bx; if (c > 0 || L.lev[a] === 3 || L.lev[o1] > 2 || L.lev[o2] > 2 || this.edge(L, 0, a, o1) < 0 || this.edge(L, 0, a, o2) < 0) continue; }
          const nd = d + (k > 3 ? 14 : 10) + c; if (nd < dist[a]) { dist[a] = nd; next[a] = b; Q[nd & 255].push(a); left++; }
        }
      }
      q.length = 0;
    }
    return f;
  }
  // short exact path
  path(from, to, team, kind = 0, max = 700) {
    if (from === to) return [to]; const W = this.S.W, L = this.layer(team, kind), came = new Map([[from, -1]]), g = new Map([[from, 0]]), tx = to % W, ty = (to / W) | 0, H = (t) => { const x = Math.abs(t % W - tx), y = Math.abs(((t / W) | 0) - ty); return 10 * Math.max(x, y) + 4 * Math.min(x, y); };
    const open = [[H(from), from]]; let n = 0;
    while (open.length && n++ < max) {
      let m = 0; if (open.length > 1) { const r = open[0], l = open.pop(); open[0] = l; for (;;) { let c = m * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= open[m][0]) break; [open[c], open[m]] = [open[m], open[c]]; m = c; } var cur = r[1]; } else cur = open.pop()[1];
      if (cur === to) { const p = []; for (let c = to; c !== from; c = came.get(c)) p.push(c); return p.reverse(); }
      const x = cur % W, y = (cur / W) | 0, gc = g.get(cur);
      for (let k = 0; k < 8; k++) { const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const t = ny * W + nx, c = this.edge(L, 0, cur, t); if (c < 0 || L.lev[t] === 3) continue; if (k > 3 && (this.edge(L, 0, cur, y * W + nx) < 0 || this.edge(L, 0, cur, ny * W + x) < 0)) continue; const ng = gc + (k > 3 ? 14 : 10); if (ng < (g.get(t) ?? 1e9)) { g.set(t, ng); came.set(t, cur); open.push([ng + H(t), t]); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } } }
    }
    return null;
  }
  // tiles around a point on the same level, for n soldiers
  slots(t0, n, team) {
    const W = this.S.W, L = this.layer(team, 0), out = [], seen = new Set([t0]), q = [t0]; if (L.lev[t0] === 4 || L.lev[t0] === 3) { let best = -1, bd = 99; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const x = t0 % W + dx, y = ((t0 / W) | 0) + dy; if (x < 1 || y < 1 || x >= W - 1 || y >= W - 1) continue; const l = L.lev[y * W + x], d = Math.hypot(dx, dy); if (l < 3 && d < bd) { bd = d; best = y * W + x; } } if (best < 0) return []; q[0] = best; seen.add(best); }
    const top = L.lev[q[0]] === 1; for (let i = 0; i < q.length && out.length < n; i++) { const c = q[i]; out.push(c); for (let k = 0; k < 8; k++) { const t = c + DX[k] + DY[k] * W; if (seen.has(t)) continue; const l = L.lev[t]; if (l > 2 || (top ? l === 0 : l === 1) || this.edge(L, 0, c, t) < 0) continue; seen.add(t); q.push(t); } }
    return out;
  }
  // ---- units
  spawn(si, k, x, y) { const S = this.S, d = UNIT[k], u = { id: S.next++, s: si, k, x: x + .5, y: y + .5, ct: y * S.W + x, hp: d.hp, cd: 0, f: 0, a: 0 }; const L = this.layer(S.sides[si].team, 0); if (L.lev[u.ct] >= 3) { const q = this.slots(u.ct, 1, S.sides[si].team)[0]; if (q !== undefined) { u.ct = q; u.x = q % S.W + .5; u.y = ((q / S.W) | 0) + .5; } } u.hm = u.ct; S.units.push(u); this.uid.set(u.id, u); return u; }
  idle(u) { if (u.k === 'worker') { u.k = 'peasant'; u.job = 0; u.ws = 0; u.cr = 0; u.path = null; u.hm = 0; } }
  regrid() { this.grid.clear(); for (const u of this.S.units) { const k = (u.x >> 2) * 64 + (u.y >> 2); const c = this.grid.get(k); if (c) c.push(u); else this.grid.set(k, [u]); } }
  near(x, y, r, ok, best = 1) { let b = null, bd = r * r; for (let i = Math.max(0, (x - r) >> 2); i <= (x + r) >> 2; i++) for (let j = Math.max(0, (y - r) >> 2); j <= (y + r) >> 2; j++) { const c = this.grid.get(i * 64 + j); if (c) for (const u of c) { if (u.hp <= 0) continue; const d = (u.x - x) ** 2 + (u.y - y) ** 2; if (d < bd && ok(u)) { b = u; bd = d; if (!best) return b; } } } return b; }
  level(u) { const t = u.ct, id = this.S.bt[t]; if (!id) return 0; const b = this.bid.get(id), d = b && BLD[b.k]; return !d || !d.lev || (b.k === 'gate' && !u.up) ? 0 : b.k === 'stairs' ? .5 : b.k === 'wall' ? 1 : b.k === 'gate' ? 1.2 : 1.7; }
  range(u) { const d = UNIT[u.k]; return d.rng && !d.eng ? d.r * (1 + .28 * this.level(u)) : d.r; }
  hurt(u, dmg, by, kind) {
    if (u.hp <= 0) return; const d = UNIT[u.k], a = d.arm || 0; let m = 1; if (kind === 'arrow') m = [1, .7, .32, .12][a]; else if (kind === 'bolt') m = [1, 1, .8, .3][a]; else if (kind === 'melee') m = [1, .9, .75, 1.6][a];
    if ((kind === 'arrow' || kind === 'bolt') && this.level(u)) m *= .5; u.hp -= dmg * m; u.ht = this.S.t; if (by) u.by = by.id;
    if (u.hp <= 0) { u.dead = this.S.t; const s = this.S.sides[u.s]; if (by) this.S.sides[by.s].kills++; s.lost++; this.ev.push({ e: 'die', u }); if (u.k === 'lord') this.fallen(s, by); }
  }
  hitB(b, dmg, by) { if (b.gone) return; b.hp -= dmg; b.hit = this.S.t; if (by) b.by = by.s; const s = this.S.sides[b.s]; if (b.s === 0 && this.S.t - (s.warn || -999) > 200) { s.warn = this.S.t; this.ev.push({ e: 'alarm', x: b.x, y: b.y }); } if (b.hp <= 0) { if (b.k === 'keep') { b.hp = 1; return; } this.ev.push({ e: 'fall', b }); this.remove(b); } }
  ignite(b) { if (b && !BLD[b.k].stone && !b.fire) { b.fire = 1; this.ev.push({ e: 'fire', x: b.x, y: b.y }); } }
  fallen(s, by) { s.alive = false; this.ev.push({ e: 'lord', s: s.i, by: by && by.s }); for (const u of this.S.units) if (u.s === s.i && u.hp > 0 && u.k !== 'lord') { u.hp = 0; u.dead = this.S.t; } for (const b of [...this.S.blds]) if (b.s === s.i && b.k !== 'keep' && !BLD[b.k].lev && this.rnd() < .5) { this.ev.push({ e: 'fall', b }); this.remove(b); } if (by) { const w = this.S.sides[by.s]; w.gold += 400; } this.check(); }
  check() {
    const S = this.S, c = S.cfg; if (S.over) return; const me = S.sides[0]; if (!me.alive) { S.over = -1; this.ev.push({ e: 'over', win: 0 }); return; } if (c.free) return;
    if (this.goals().every((g) => g.ok)) { S.over = 1; this.ev.push({ e: 'over', win: 1 }); }
  }
  goals() { const S = this.S, c = S.cfg, me = S.sides[0], out = []; if (c.foes && c.foes.length) for (const s of S.sides) if (s.lord && s.team) out.push({ k: 'foe', lord: s.lord, ok: !s.alive }); if (c.surv) out.push({ k: 'surv', a: Math.min(c.surv, Math.floor(S.t / MONTH)), b: c.surv, ok: S.t >= c.surv * MONTH }); if (c.res) for (const g in c.res) out.push({ k: 'res', g, a: Math.floor(me.g[g]), b: c.res[g], ok: me.g[g] >= c.res[g] }); if (c.pop) out.push({ k: 'pop', a: me.pop, b: c.pop, ok: me.pop >= c.pop }); if (c.endless) out.push({ k: 'wave', a: S.wave || 0, ok: false }); return out; }
  // price of one recruit: gold plus weapons still to be bought at the market
  price(si, k) { const s = this.S.sides[si], d = UNIT[k], miss = (d.w || []).filter((g) => s.g[g] < 1), wood = d.w0 || 0; return { gold: d.g + miss.reduce((a, g) => a + GOODS[g].buy, 0), miss, wood }; }
  recruit(si, k, bid) {
    const S = this.S, s = S.sides[si], p = this.price(si, k), has = (q) => S.blds.some((b) => b.s === si && b.k === q); if (p.miss.length && !s.lord && !has('market')) return 'arms'; if (s.gold < p.gold) return 'gold'; if (s.g.wood < p.wood) return 'wood';
    let u = null; for (const q of S.units) if (q.s === si && q.k === 'peasant' && q.hp > 0) { u = q; break; } if (!u) return 'people';
    s.gold -= p.gold; s.g.wood -= p.wood; for (const g of UNIT[k].w || []) if (!p.miss.includes(g)) s.g[g]--; const b = this.bid.get(bid) || this.bid.get(s.keep); u.hp = 0; u.gone = 1;
    const n = this.spawn(si, k, b.x, b.y + (BLD[b.k].z >> 1) + 1); const ra = s.rally; if (ra) { const q = this.slots(ra, 40, s.team); if (q.length) this.go([n], q[Math.floor(this.rnd() * Math.min(20, q.length))]); } else { const q = this.slots(n.ct, 24, s.team); if (q.length) this.go([n], q[Math.floor(this.rnd() * q.length)]); } this.ev.push({ e: 'recruit', u: n }); return '';
  }
  trade(si, g, n) { const s = this.S.sides[si]; if (n > 0) { n = Math.min(n, Math.floor(s.gold / GOODS[g].buy)); if (n <= 0) return 0; s.gold -= n * GOODS[g].buy; s.g[g] += n; } else { n = -Math.min(-n, Math.floor(s.g[g])); if (!n) return 0; s.g[g] += n; s.gold -= n * sellPrice(g); } return n; }
  // ---- orders. how: '' move, 'as' assault move
  go(us, t, how = '') { if (!us.length) return; const team = this.S.sides[us[0].s].team, q = this.slots(t, us.length, team); if (!q.length) return; const W = this.S.W, c = q[0]; const list = [...us].sort((a, b) => (UNIT[a.k].rng ? 1 : 0) - (UNIT[b.k].rng ? 1 : 0)); list.forEach((u, i) => { u.o = { t: how || 'mv', c, d: q[i % q.length] }; u.tg = 0; u.path = null; u.hm = q[i % q.length]; }); }
  attack(us, id) { for (const u of us) { u.o = { t: this.uid.has(id) ? 'au' : 'ab', id }; u.tg = 0; u.path = null; } }
  siege(us, si) { for (const u of us) { u.o = { t: 'sg', s: si }; u.tg = 0; u.path = null; } }
  man(si, us) { // send shooters to walls and towers
    const S = this.S, W = S.W, team = S.sides[si].team, tiles = [], used = new Set(); for (const u of S.units) if (u.s === si && !us.includes(u) && u.hp > 0 && isSoldier(u.k)) used.add(u.o ? u.o.d : u.ct);
    const L = this.layer(team, 0), [hx, hy] = S.sides[si].home || [W / 2, W / 2];
    for (const b of S.blds) if (b.s === si && ['wall', 'tower', 'ballista', 'gate'].includes(b.k)) { const [x0, y0, z] = this.rect(b.k, b.x, b.y); for (let y = y0; y < y0 + z; y++) for (let x = x0; x < x0 + z; x++) { const t = y * W + x; if (used.has(t)) continue; const e = S.sides.reduce((m, s) => s.alive && s.team !== team && s.home ? Math.min(m, Math.hypot(s.home[0] - x, s.home[1] - y)) : m, 200); tiles.push([t, e * .25 - (z > 1 ? 9 : 0) + ((x * 7 + y * 13) % 5) * 1.6]); } }
    tiles.sort((a, b) => a[1] - b[1]); let n = 0, tries = 0; for (const u of us) { while (tiles.length && tries < us.length + 24) { const [t] = tiles.shift(); tries++; const p = this.path(u.ct, t, team, 0, 4000); if (p) { u.o = { t: 'mv', c: t, d: t }; u.path = p; u.tg = 0; u.hm = t; u.wall = 1; n++; break; } } } return n;
  }
  // ---- one tick, 10 per second
  tick() {
    const S = this.S; S.tick0 = 1; S.t++; this.budget = 4; if (S.t % 2 === 0) this.regrid();
    for (const u of S.units) if (u.hp > 0) { if (u.cd > 0) u.cd--; if (isSoldier(u.k)) this.soldier(u); else this.civil(u); }
    if (S.t % 3 === 0) this.spread();
    this.shots(); if (S.t % 5 === 0) this.burn(); if (S.t % 10 === 0) this.towers();
    let dead = 0; for (const u of S.units) if (u.gone || (u.hp <= 0 && S.t - u.dead > 25)) { dead = 1; this.uid.delete(u.id); } if (dead) S.units = S.units.filter((u) => this.uid.has(u.id));
    for (const s of S.sides) if (s.alive && s.home) { if ((S.t + s.i * 3) % 10 === 0) this.town(s); if ((S.t + s.i * 7) % MONTH === 0) this.month(s); if (s.lord) aiTick(this, s); }
    if (S.cfg.horde) this.horde(); if (S.t % 50 === 0) { this.grow(); this.check(); }
  }
  step(u, sp) { // follow u.path one tile at a time; true at the end
    const W = this.S.W, p = u.path; if (!p || !p.length) return true; const t = p[0], j = u.o && u.o.d === t || u.k === 'lord' ? 0 : ((u.id * 37) % 11) / 11 - .5, tx = t % W + .5 + j * .5, ty = ((t / W) | 0) + .5 + (((u.id * 53) % 13) / 13 - .5) * (j ? .5 : 0), dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
    if (u.pc !== t) { const team = this.S.sides[u.s].team, L = this.layer(team, 0); if (t !== u.ct && this.edge(L, 1, u.ct, t) !== 0 && !(L.lev[u.ct] === 1 && L.lev[t] === 0)) { u.path = null; return false; } u.pc = t; const b = this.bid.get(this.S.bt[t]); if (b && b.k === 'gate') { const pb = this.bid.get(this.S.bt[u.ct]); if (pb && BLD[pb.k].lev && pb.k !== 'gate') u.up = 1; else if (p.length > 0) { const e = p.find((q) => { const o = this.bid.get(this.S.bt[q]); return !o || o.k !== 'gate'; }); if (e === undefined) u.up = u.up || (UNIT[u.k].rng ? 1 : 0); else { const o = this.bid.get(this.S.bt[e]); u.up = o && BLD[o.k].lev ? 1 : u.up && !o ? 0 : u.up || 0; } } } else u.up = 0; }
    if (d > .02) u.f = Math.atan2(dx, dy); if (d <= sp) { u.x = tx; u.y = ty; u.ct = t; p.shift(); return !p.length; } u.x += dx / d * sp; u.y += dy / d * sp; if (d < .55) u.ct = t; return false;
  }
  // travel along a field; returns 'at' when next to or on the goal, 'brk' when something must be broken, 'no' when cut off
  flow(u, goal, kind, sp) {
    if (u.path && u.path.length) { if (this.step(u, sp)) u.path = null; return ''; }
    const s = this.S.sides[u.s], f = this.field(goal, s.team, kind); if (!f) return ''; const n = f.next[u.ct]; if (n < 0) return 'no'; if (n === u.ct) return 'at'; u.fd = f.dist[u.ct];
    if (goal[0] === 'b' && this.S.bt[n] === +goal.slice(1)) return 'at'; const L = this.layer(s.team, kind); if (this.edge(L, kind, u.ct, n) >= 45 && L.brk[n]) { u.bk = n; return 'brk'; }
    u.path = [n]; u.pc = -1; if (this.step(u, sp)) u.path = null; return '';
  }
  civil(u) {
    const S = this.S, s = S.sides[u.s], sp = UNIT.worker.sp * .1; u.a = 0;
    if (u.k === 'peasant') { if (!s.fire) return; if (u.path) { u.a = 1; if (this.step(u, sp)) u.path = null; return; } const W = S.W, t = s.fire[1] * W + s.fire[0]; if (Math.hypot(u.x - s.fire[0], u.y - s.fire[1]) > 3.4) { u.a = 1; this.flow(u, 't' + t, 0, sp); } else if ((S.t + u.id * 7) % 90 === 0) { const q = this.slots(t, 14, s.team); if (q.length) u.path = this.path(u.ct, q[Math.floor(this.rnd() * q.length)], s.team, 0, 80); } return; }
    const b = this.bid.get(u.job); if (!b) { this.idle(u); return; } const j = BLD[b.k].job, out = b.mode || j.out;
    if (!b.on) { if (this.flow(u, 'b' + b.id, 0, sp) !== 'at') u.a = 1; return; }
    const toDepot = (at, done) => { if (!u.dp || !this.bid.has(u.dp)) { let m = 1e9; u.dp = 0; for (const o of S.blds) if (o.s === u.s && o.k === at) { const d = Math.hypot(o.x - u.x, o.y - u.y); if (d < m) { m = d; u.dp = o.id; } } if (!u.dp) return; } u.a = 1; const r = this.flow(u, 'b' + u.dp, 0, sp); if (r === 'at') { u.dp = 0; done(); } };
    switch (u.ws) {
      case 0: if (j.in && !u.got) { if (s.g[j.in] < j.ni) { if (this.flow(u, 'b' + b.id, 0, sp) === 'at') u.a = 0; else u.a = 1; return; } u.ws = 1; } else u.ws = j.tree ? 3 : 2; break;
      case 1: toDepot('stock', () => { if (s.g[j.in] >= j.ni) { s.g[j.in] -= j.ni; u.got = 1; u.cr = j.in; u.ws = 2; } else u.ws = 0; }); break;
      case 2: { u.a = 1; const r = this.flow(u, 'b' + b.id, 0, sp); if (r === 'at') { u.ws = 4; u.cr = 0; u.wt = Math.round(j.t * (1 - .06 * Math.max(-3, Math.min(5, s.fear)))); } break; }
      case 3: { // to a tree
        if (!u.tr || S.tree[u.tr] < 1) { let m = 1e9; u.tr = 0; const W = S.W; for (let t = 0; t < S.tree.length; t++) if (S.tree[t] >= 3) { const d = (t % W - b.x) ** 2 + (((t / W) | 0) - b.y) ** 2 + ((t * 31 + u.id) % 7); if (d < m) { m = d; u.tr = t; } } if (!u.tr) { u.a = 0; return; } }
        u.a = 1; const r = this.flow(u, 't' + u.tr, 0, sp); if (r === 'at' || (u.fd <= 14 && u.path && u.path[0] === u.tr)) { u.path = null; u.ws = 4; u.wt = j.t; } else if (r === 'no') { S.tree[u.tr] = 1; u.tr = 0; } break; }
      case 4: u.a = 2; if (--u.wt <= 0) { u.got = 0; if (u.tr) { if (S.tree[u.tr] > 0) { S.tree[u.tr]--; if (S.tree[u.tr] < 1) { S.tree[u.tr] = 0; this.ev.push({ e: 'tree', t: u.tr }); u.tr = 0; } } } if (j.serve) { b.act = S.t + j.serve; u.ws = 0; } else { u.cr = out; u.ws = 5; } } break;
      case 5: toDepot(GOODS[out].at === 'arms' && !S.blds.some((o) => o.s === u.s && o.k === 'arms') ? 'stock' : GOODS[out].at, () => { const n = j.n; s.g[out] += n; s.stats.made += n; if (u.s === 0) this.ev.push({ e: 'got', g: out, n, x: u.x, y: u.y }); u.cr = 0; u.ws = 0; }); break;
    }
  }
  town(s) {
    const S = this.S, si = s.i; let pop = 0, cap = 10, idle = [], mood = 0, fear = 0, tav = 0, sold = 0; for (const u of S.units) if (u.s === si && u.hp > 0) { if (!isSoldier(u.k)) { pop++; if (u.k === 'peasant') idle.push(u); } else sold++; }
    for (const b of S.blds) if (b.s === si) { if (b.k === 'house') cap += 8; const m = BLD[b.k].mood; if (m > 0) mood += m; if (m < 0) fear++; if (b.k === 'tavern' && b.act > S.t) tav++; }
    s.pop = pop; s.cap = cap; s.idle = idle.length; s.army = sold; s.fear = fear - Math.min(3, mood * .34);
    const fk = FOODS.filter((f) => s.g[f] >= 1), eat = fk.length ? s.ration : 0;
    s.sum = { food: RATION_M[eat], kinds: eat ? (fk.length - 1) * 2 : 0, tax: TAX_M[s.tax], drink: pop ? Math.min(8, Math.round(8 * tav * 24 / pop)) : 0, good: Math.min(6, mood), bad: -fear * 2, home: pop > cap ? -4 : 1 }; s.d = Object.values(s.sum).reduce((a, b) => a + b, 0);
    s.mood = Math.max(0, Math.min(100, s.mood + s.d * 10 / MONTH * 1.4));
    // food eaten continuously
    let need = pop * RATION[eat] * .55 * 10 / MONTH; for (const f of fk) s.g[f] = Math.max(0, s.g[f] - need / fk.length); if (s.tax) s.gold += pop * TAX[s.tax] * 10 / MONTH;
    s.arr = (s.arr || 0) + (s.mood >= 50 && pop < cap ? .35 + (s.mood - 50) / 60 : s.mood < 40 && pop > 4 ? -.4 : 0); if (s.arr >= 1) { s.arr = 0; this.spawn(si, 'peasant', ...s.fire); } else if (s.arr <= -1) { s.arr = 0; const u = idle[0] || S.units.find((q) => q.s === si && q.k === 'worker'); if (u) { const b = this.bid.get(u.job); if (b) b.wk = b.wk.filter((i) => i !== u.id); u.hp = 0; u.gone = 1; } }
    // hand out jobs, food first
    const pr = { food: 0, eco: 1, town: 2, war: 3 }; const open = S.blds.filter((b) => b.s === si && b.on && BLD[b.k].job && (b.wk = b.wk.filter((i) => { const u = this.uid.get(i); return u && u.hp > 0; })).length < (BLD[b.k].crew || 1)).sort((a, b) => a.wk.length - b.wk.length || pr[BLD[a.k].cat] - pr[BLD[b.k].cat]); for (const b of open) { const u = idle.pop(); if (!u) break; u.k = 'worker'; u.job = b.id; u.ws = 0; u.got = 0; u.tr = 0; u.dp = 0; u.path = null; b.wk.push(u.id); }
    s.jobs = open.length; if (s.plan) this.mason(s);
    if (S.t % 50 < 10) for (const g in s.auto) { const [lo, hi] = s.auto[g]; if (S.blds.some((b) => b.s === si && b.k === 'market')) { if (hi && s.g[g] > hi + 4) this.trade(si, g, -5); else if (lo && s.g[g] < lo) this.trade(si, g, 5); } }
  }
  // the mason builds a planned ring as stone comes in
  ring(si) { const s = this.S.sides[si]; s.plan = s.plan ? null : ringPlan(this, s, 9, 0).map((p) => p); return !!s.plan; }
  mason(s) { for (let q = 0; q < 2; q++) for (let i = 0; i < s.plan.length; i++) { const [k, x, y] = s.plan[i], b = this.bAt(x, y); if (b) { s.plan.splice(i--, 1); continue; } if (!this.can(s, BLD[k].cost)) return; const w = this.build(s.i, k, x, y); if (w === 'fight') continue; s.plan.splice(i, 1); break; } if (s.plan && !s.plan.length) { s.plan = null; if (s.i === 0) this.ev.push({ e: 'say', k: 'ringdone' }); return; } }
  month(s) { if (s.i === 0) this.ev.push({ e: 'month', n: Math.floor(this.S.t / MONTH) }); if (s.i === 0 && s.mood < 45) this.ev.push({ e: 'say', k: 'mood' }); if (s.i === 0 && FOODS.reduce((a, f) => a + s.g[f], 0) < 5) this.ev.push({ e: 'say', k: 'food' }); }
  grow() { const S = this.S, W = S.W; for (let q = 0; q < 14; q++) { const t = Math.floor(this.rnd() * S.tree.length); if (S.tree[t] > 0) { if (S.tree[t] < 5) S.tree[t]++; else if (this.rnd() < .5) { const n = t + Math.floor(this.rnd() * 5 - 2) + Math.floor(this.rnd() * 5 - 2) * W; if (n > 0 && n < S.tree.length && !S.tree[n] && !S.bt[n] && S.ter[n] < 2) { S.tree[n] = 1; this.ev.push({ e: 'tree', t: n }); } } } } }
  soldier(u) {
    const S = this.S, d = UNIT[u.k], s = S.sides[u.s], sp = d.sp * .1, o = u.o, W = S.W; u.a = 0; const R = this.range(u);
    let g = u.tg ? this.uid.get(u.tg) : null; if (g && (g.hp <= 0 || !this.foe(u.s, g.s))) { g = null; u.tg = 0; }
    if (o && o.t === 'au') { g = this.uid.get(o.id); if (!g || g.hp <= 0) { u.o = null; u.hm = u.ct; g = null; } else u.tg = g.id; }
    const moving = o && o.t === 'mv';
    if ((!g || (S.t + u.id) % 12 === 0) && (S.t + u.id) % 4 === 0 && (!moving || u.k === 'rider') && d.dmg && !(o && o.t === 'au')) { const ag = u.k === 'ram' ? 0 : d.rng ? R : u.st === 'hold' ? 1.6 : u.k === 'lord' ? 5 : 6.5, mn = d.min || 0; const n = ag && this.near(u.x, u.y, ag, (q) => this.foe(u.s, q.s) && q.k !== 'gone' && (!mn || Math.hypot(q.x - u.x, q.y - u.y) > mn && u.k !== 'catapult') && (d.rng || this.reach(u, q))); if (n) { if (!g || Math.hypot(g.x - u.x, g.y - u.y) > R) { u.tg = n.id; g = n; } } else if (g && Math.hypot(g.x - u.x, g.y - u.y) > ag * 1.5) { u.tg = 0; g = null; } }
    if (g && (!moving || u.k === 'rider')) {
      const dd = Math.hypot(g.x - u.x, g.y - u.y);
      if (dd <= R && (d.rng || this.touch(u, g))) { u.f = Math.atan2(g.x - u.x, g.y - u.y); if (!moving) u.a = 3; if (u.cd <= 0) { u.cd = d.cd; u.at = S.t; this.strike(u, g); } if (!moving) { if (u.path && u.path.length > 1) u.path.length = 1; if (u.path && this.step(u, sp)) u.path = null; return; } }
      else if (!moving && u.st !== 'hold' && !(d.rng && !(o && o.t === 'au') && !o)) { // chase
        u.a = 1; if (u.path && u.path.length && u.ch === g.id && S.t < u.rp) { this.step(u, sp); return; } if (dd < 11) { const p = this.path(u.ct, g.ct, s.team, 0, 260); if (p) { u.path = p; u.ch = g.id; u.rp = S.t + 8 + (u.id % 5); this.step(u, sp); return; } }
        if (o && o.t === 'au') { const r = this.flow(u, 't' + g.ct, d.rng ? 0 : 1, sp); if (r === 'brk') this.breach(u); return; } u.tg = 0;
      }
    }
    if (!o) { // stand guard, go home after a chase
      if (d.b >= 90) { const b = this.siegeAt(u, R); if (b) return; }
      if (u.path && u.path.length) { u.a = 1; if (this.step(u, sp)) u.path = null; return; }
      if (u.ct !== u.hm && u.st !== 'hold' && !g && (S.t + u.id) % 7 === 0) { const p = this.path(u.ct, u.hm, s.team, 0, 500); if (p) u.path = p; else u.hm = u.ct; } else if (u.ct === u.hm && !g && !u.ox) { const tx = u.ct % W + .5, ty = ((u.ct / W) | 0) + .5, q = Math.hypot(tx - u.x, ty - u.y); if (q > .06) { u.x += (tx - u.x) * .2; u.y += (ty - u.y) * .2; } } return;
    }
    if (o.t === 'mv' || o.t === 'as') {
      if (o.t === 'as' && d.b >= 90 && this.siegeAt(u, R)) return; u.a = 1;
      if (u.path && u.path.length) { if (this.step(u, sp)) { u.path = null; if (u.ct === o.d) { u.o = null; u.a = 0; } } return; } if (u.ct === o.d) { u.o = null; return; }
      const W2 = Math.abs(u.ct % W - o.d % W) + Math.abs(((u.ct / W) | 0) - ((o.d / W) | 0)); if (W2 < 9) { const p = this.path(u.ct, o.d, s.team, 0, 220); if (p) { u.path = p; return; } }
      const r = this.flow(u, 't' + o.c, o.t === 'as' ? 1 : 0, sp); if (r === 'brk') this.breach(u); else if (r === 'at') { u.o = null; u.hm = u.ct; } else if (r === 'no') { u.o = null; u.hm = u.ct; if (u.s === 0 && S.t - (this.np || -99) > 30) { this.np = S.t; this.ev.push({ e: 'say', k: 'nopath' }); } } return;
    }
    if (o.t === 'ab') { const b = this.bid.get(o.id); if (!b) { u.o = null; u.hm = u.ct; return; } this.onB(u, b, R, sp); return; }
    if (o.t === 'sg') {
      const e = S.sides[o.s]; if (!e || !e.alive) { u.o = null; u.hm = u.ct; return; } if (d.b >= 90 && this.siegeAt(u, R)) return; const l = this.uid.get(e.lordId); u.a = 1; const r = this.flow(u, 'b' + e.keep, 1, sp);
      if (r === 'brk') this.breach(u); else if (r === 'at' || r === 'no') { u.a = 0; if (l && d.dmg) { const p = this.path(u.ct, l.ct, s.team, 0, 300); if (p && u.k !== 'catapult') { u.path = p.slice(0, 3); u.pc = -1; u.tg = l.id; } } } else if (d.rng && !d.eng && (S.t + u.id) % 5 === 0) this.halt(u, s, 'b' + e.keep);
    }
  }
  halt(u, s, goal) { const f = this.fields.get(goal + '|' + s.team + '|1'); if (!f) return; const L = this.layer(s.team, 1); let t = u.ct; for (let i = 0; i < 6; i++) { const n = f.next[t]; if (n < 0 || n === t) return; if (this.edge(L, 1, t, n) >= 45) { u.path = null; u.rest = this.S.t + 5; break; } t = n; } if (u.rest > this.S.t && u.path) u.path = null; }
  reach(u, q) { const L = this.layer(this.S.sides[u.s].team, 0), a = L.lev[u.ct], b = L.lev[q.ct]; return a === b || a === 2 || b === 2 || b === 3; }
  touch(u, q) { return this.reach(u, q); }
  onB(u, b, R, sp) {
    const S = this.S, d = UNIT[u.k]; const [x0, y0, z] = this.rect(b.k, b.x, b.y), dx = Math.max(x0 - u.x, 0, u.x - x0 - z), dy = Math.max(y0 - u.y, 0, u.y - y0 - z), dd = Math.hypot(dx, dy);
    if (d.eng && d.rng && dd < d.min) { u.a = 0; return; }
    if (dd <= (d.rng ? R : 1.05)) { this.bash(u, b); return; } u.a = 1; const r = this.flow(u, 'b' + b.id, 1, sp); if (r === 'brk') this.breach(u); else if (r === 'at') this.bash(u, b);
  }
  bash(u, b) { const S = this.S, d = UNIT[u.k]; u.a = 3; u.f = Math.atan2(b.x + .5 - u.x, b.y + .5 - u.y); if (u.k === 'ladder') { this.ladder(u, b); return; } if (u.cd > 0 || !d.b) return; u.cd = d.cd; u.at = S.t; if (d.rng) this.shoot(u, b.x + (BLD[b.k].z % 2 ? .5 : 0), b.y + (BLD[b.k].z % 2 ? .5 : 0), 0, b); else { this.hitB(b, d.b, u); this.ev.push({ e: 'bash', x: u.x, y: u.y, k: u.k }); } }
  breach(u) { const n = u.bk, b = this.bid.get(this.S.bt[n]); if (!b) return; const d = UNIT[u.k]; if (u.k === 'ladder') { this.ladder(u, b); return; } if (d.rng && !d.eng && !d.fire) { u.a = 0; return; } if (this.foe(u.s, b.s)) this.bash(u, b); }
  ladder(u, b) { const S = this.S; if (BLD[b.k].lev !== 1 && b.k !== 'gate') { this.hitB(b, .3, u); return; } let t = -1; for (let k = 0; k < 4; k++) { const n = u.ct + DX[k] + DY[k] * S.W; if (S.bt[n] === b.id && !S.lad[n]) { t = n; break; } } if (t < 0) { u.a = 0; return; } S.lad[t] = 1; b.lad = [u.ct, t]; this.bump(); u.hp = 0; u.gone = 1; this.ev.push({ e: 'ladder', b }); }
  siegeAt(u, R) { // engines pick walls in reach by themselves
    const S = this.S, d = UNIT[u.k]; if (!d.b) return false; let b = u.sb && this.bid.get(u.sb); if (!b && (S.t + u.id) % 6 === 0) { let m = 1e9; for (const q of S.blds) if (this.foe(u.s, q.s) && S.sides[q.s].alive && q.k !== 'keep') { const x = q.x + .5 - u.x, y = q.y + .5 - u.y, r = Math.hypot(x, y); if (r > R || r < (d.min || 0)) continue; const v = r + (BLD[q.k].lev ? 0 : 6) - (q.k === 'ballista' || q.k === 'tower' ? 3 : 0); if (v < m) { m = v; b = q; } } u.sb = b ? b.id : 0; }
    if (!b) return false; const r = Math.hypot(b.x + .5 - u.x, b.y + .5 - u.y); if (r > R + 1 || r < (d.min || 0)) { u.sb = 0; return false; } this.bash(u, b); return true;
  }
  strike(u, g) { const d = UNIT[u.k]; if (d.rng) this.shoot(u, g.x, g.y, g.id); else { let m = 1; if (u.k === 'pikeman' && UNIT[g.k].cav) m = 2.6; if (u.k === 'spearman' && UNIT[g.k].cav) m = 1.8; this.hurt(g, d.dmg * m, u, 'melee'); this.ev.push({ e: 'clash', x: u.x, y: u.y }); } }
  shoot(u, x, y, tg, b) { const d = UNIT[u.k], S = this.S, dd = Math.hypot(x - u.x, y - u.y), k = u.k === 'catapult' ? 'rock' : d.fire ? 'fire' : d.bolt ? 'bolt' : u.k === 'slinger' ? 'stone' : 'arrow', j = k === 'rock' ? 1.1 : .25; S.proj.push({ k, s: u.s, by: u.id, x0: u.x, y0: u.y, h: this.level(u) * 1.6 + (k === 'rock' ? 1.2 : .7), x1: x + (this.rnd() - .5) * j, y1: y + (this.rnd() - .5) * j, t: 0, n: Math.max(3, Math.round(dd * (k === 'rock' ? 2 : 1.1))), dmg: d.dmg, b: d.b, tg, bid: b ? b.id : 0 }); this.ev.push({ e: 'shot', k, x: u.x, y: u.y }); }
  shots() {
    const S = this.S; let done = 0; for (const p of S.proj) if (++p.t >= p.n) {
      done = 1; const by = this.uid.get(p.by), src = by || { id: 0, s: p.s }; if (p.k === 'rock' || p.k === 'fire') { const r = p.k === 'rock' ? 1.3 : 1.2; for (const u of S.units) if (u.hp > 0 && this.foe(p.s, u.s) && Math.hypot(u.x - p.x1, u.y - p.y1) < r) this.hurt(u, p.dmg, src, 'x'); const b = this.bid.get(p.bid) || this.bAt(Math.floor(p.x1), Math.floor(p.y1)); if (b && this.foe(p.s, b.s)) { this.hitB(b, p.b, src); if (p.k === 'fire' && !b.gone) this.ignite(b); } if (p.k === 'fire') S.fires.push({ x: p.x1, y: p.y1, n: 25, s: p.s }); this.ev.push({ e: p.k === 'rock' ? 'crash' : 'fire', x: p.x1, y: p.y1 }); }
      else { let g = this.uid.get(p.tg); if (!g || g.hp <= 0 || Math.hypot(g.x - p.x1, g.y - p.y1) > 1.3) g = this.near(p.x1, p.y1, .7, (u) => this.foe(p.s, u.s)); if (g) this.hurt(g, p.dmg, src, p.k === 'bolt' ? 'bolt' : 'arrow'); else if (p.bid) { const b = this.bid.get(p.bid); if (b) this.hitB(b, p.b, src); } }
    } if (done) S.proj = S.proj.filter((p) => p.t < p.n);
  }
  towers() { const S = this.S; for (const b of S.blds) if (b.k === 'ballista' && !(b.cd > S.t)) { const G = BLD.ballista.gun, ok = (u) => this.foe(b.s, u.s) && isSoldier(u.k), x = b.x + .5, y = b.y + .5, g = this.near(x, y, G.r, (u) => ok(u) && (UNIT[u.k].eng || UNIT[u.k].cav)) || this.near(x, y, G.r, ok); if (g) { b.cd = S.t + G.cd; b.aim = Math.atan2(g.x - x, g.y - y); const dd = Math.hypot(g.x - x, g.y - y); S.proj.push({ k: 'spear', s: b.s, by: 0, x0: x, y0: y, h: 3.6, x1: g.x, y1: g.y, t: 0, n: Math.max(3, Math.round(dd * .8)), dmg: G.dmg * (UNIT[g.k].eng ? 7 : 1), tg: g.id }); this.ev.push({ e: 'shot', k: 'spear', x, y }); } } }
  burn() {
    const S = this.S; if (S.fires.length) { for (const f of S.fires) { f.n -= 5; for (const u of S.units) if (u.hp > 0 && this.foe(f.s, u.s) && Math.abs(u.x - f.x) < .8 && Math.abs(u.y - f.y) < .8) this.hurt(u, 9, null, 'x'); } S.fires = S.fires.filter((f) => f.n > 0); }
    for (const b of [...S.blds]) { if (!b.fire || b.gone) continue; b.fire += 1; let w = 0; for (const o of S.blds) if (o.k === 'well' && o.s === b.s && Math.hypot(o.x - b.x, o.y - b.y) < 12) w++; this.hitB(b, 2.2, null); if (b.gone) continue; if (b.fire > (w ? 12 : 90)) { b.fire = 0; continue; } if (this.rnd() < .012) { const a = this.rnd() * 6.28, z = BLD[b.k].z / 2 + 1.3, o = this.bAt(Math.round(b.x + Math.cos(a) * z), Math.round(b.y + Math.sin(a) * z)); if (o && o !== b && !o.fire) this.ignite(o); } }
    for (const u of S.units) { if (u.hp <= 0) continue; const id = S.bt[u.ct]; if (!id) continue; const b = this.bid.get(id); if (!b || !this.foe(b.s, u.s) || !BLD[b.k].flat) continue; if (b.k === 'spikes') { this.hurt(u, 160, { id: 0, s: b.s }, 'x'); b.hp -= 17; if (b.hp <= 0) this.remove(b); this.ev.push({ e: 'clash', x: u.x, y: u.y }); } else if (b.k === 'pitch') { const q = [b], seen = new Set([b.id]); for (let i = 0; i < q.length && i < 16; i++) for (let k = 0; k < 8; k++) { const o = this.bAt(q[i].x + DX[k], q[i].y + DY[k]); if (o && o.k === 'pitch' && o.s === b.s && !seen.has(o.id)) { seen.add(o.id); q.push(o); } } for (const o of q) { this.remove(o); S.fires.push({ x: o.x + .5, y: o.y + .5, n: 110, s: b.s }); } this.ev.push({ e: 'fire', x: b.x, y: b.y, big: 1 }); } else if (S.t % 20 === 0 && isSoldier(u.k)) this.hitB(b, 12, u); }
  }
  spread() { const S = this.S; for (const c of this.grid.values()) for (let i = 0; i < c.length; i++) { const a = c[i]; if (a.hp <= 0 || !isSoldier(a.k) || a.a === 1) continue; for (let j = i + 1; j < c.length; j++) { const b = c[j]; if (b.hp <= 0 || !isSoldier(b.k)) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > .55) continue; if (d < .01) { dx = .1 * ((a.id % 3) - 1) || .1; dy = .1 * ((b.id % 3) - 1); d = .14; } const p = (.55 - d) * .3; for (const [u, q] of [[a, -1], [b, 1]]) { if (u.a === 1) continue; const cx = u.ct % S.W + .5, cy = ((u.ct / S.W) | 0) + .5; u.x = Math.max(cx - .45, Math.min(cx + .45, u.x + dx / d * p * q)); u.y = Math.max(cy - .45, Math.min(cy + .45, u.y + dy / d * p * q)); } } } }
  horde() { const S = this.S, h = S.cfg.horde, si = S.sides.length - 1; S.nw = S.nw || h.first; if (S.t < S.nw || (S.cfg.surv && S.t > S.cfg.surv * MONTH - 100)) return; S.wave = (S.wave || 0) + 1; S.nw = S.t + h.every; const n = Math.min(90, Math.round(h.n + h.grow * (S.wave - 1))); const a = this.rnd() * 6.28, W = S.W; let bx = 0, by = 0; const [hx, hy] = S.sides[0].home, f = this.field('b' + S.sides[0].keep, 9, 1, 1); let best = -1; for (let q = 0; q < 200; q++) { const x = 2 + Math.floor(this.rnd() * (W - 4)), y = 2 + Math.floor(this.rnd() * (W - 4)); const t = y * W + x; if (f.next[t] < 0 || S.bt[t] || S.ter[t] > 1) continue; const v = Math.hypot(x - hx, y - hy) + Math.cos(Math.atan2(y - hy, x - hx) - a) * 14; if (v > best) { best = v; bx = x; by = y; } }
    const mix = { ...h.mix }; if (S.cfg.endless) { if (S.wave > 3) mix.archer = 3; if (S.wave > 4) { mix.ladder = 1; mix.raider = 3; } if (S.wave > 6) { mix.ram = .4; mix.swordsman = 2; } if (S.wave > 8) { mix.catapult = .5; mix.firepot = 1; } if (S.wave > 10) { mix.knight = 2; mix.xbowman = 3; } } const tot = Object.values(mix).reduce((x, y) => x + y, 0), us = [], sl = this.slots(by * W + bx, n, 9); for (const k in mix) { const c = Math.round(n * mix[k] / tot + (mix[k] < 1 ? this.rnd() * .6 : 0)); for (let i = 0; i < c; i++) { const t = sl[us.length % sl.length]; us.push(this.spawn(si, k, t % W, (t / W) | 0)); } } this.siege(us, 0); this.ev.push({ e: 'wave', n: S.wave, c: us.length, x: bx, y: by }); }
}

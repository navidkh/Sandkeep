// Rival lords: build a town, ring it with walls, then send growing armies.
import { BLD, UNIT, LORDS, GOODS, isSoldier } from './data.js';
export function aiInit(sim, s) {
  const L = LORDS[s.lord], [hx, hy] = s.home, W = sim.S.W, R = L.r, d = sim.S.cfg.diff || 0; s.ration = 2; s.tax = 1;
  const a = s.ai = { next: L.first - d * 500, wave: L.wave + d * 3, ring: [], raid: 1500 };
  a.gate = gateOf(sim, s, R); a.ring = ringPlan(sim, s, R, L.lv);
}
export function gateOf(sim, s, R) { const [hx, hy] = s.home, W = sim.S.W, dx = W / 2 - hx, dy = W / 2 - hy, gx = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) * R : 0; return [hx + gx, hy + (gx ? 0 : Math.sign(dy || 1) * R)]; }
// walls, towers and two gates in a square round the keep
export function ringPlan(sim, s, R, lv) {
  const [hx, hy] = s.home, gt = gateOf(sim, s, R), gx = gt[0] - hx, gy = gt[1] - hy;
  const ring = []; ring.push(['gate', hx + gx, hy + gy]); for (const [x, y] of [[-R, -R], [R, -R], [-R, R], [R, R]]) ring.push(['tower', hx + x, hy + y]);
  const back = [hx - gx, hy - gy]; if (lv > 2) ring.push([lv > 3 ? 'ballista' : 'tower', gx ? hx + gx : hx + 5, gx ? hy + 5 : hy + gy]);
  ring.push(['gate', ...back]);
  for (let i = -R; i <= R; i++) for (const [x, y] of [[i, -R], [i, R], [-R, i], [R, i]]) { if (ring.some(([k, X, Y]) => Math.abs(hx + x - X) <= BLD[k].z >> 1 && Math.abs(hy + y - Y) <= BLD[k].z >> 1)) continue; ring.push(['wall', hx + x, hy + y]); }
  const head = ring.slice(0, lv > 2 ? 7 : 6), walls = ring.slice(head.length).sort((p, q) => Math.atan2(p[2] - hy, p[1] - hx) - Math.atan2(q[2] - hy, q[1] - hx)); return [...head, ...walls];
}
const WANT = [['woodcutter', 2], ['dates', 2], ['house', 1], ['quarry', 1], ['goats', 1], ['house', 2], ['market', 1], ['barracks', 1], ['dates', 3], ['woodcutter', 3], ['RING', 1], ['garden', 1], ['house', 3], ['camp', 1], ['quarry', 2], ['goats', 2], ['guild', 1], ['well', 2], ['ironmine', 1], ['house', 4], ['dates', 4], ['garden', 2], ['fletcher', 1], ['smith', 1], ['naqqal', 1], ['house', 5], ['armourer', 1], ['goats', 3], ['stable', 1], ['house', 6], ['ironmine', 2], ['spearer', 1]];
export function aiTick(sim, s) {
  const S = sim.S, t = S.t + s.i * 5, L = LORDS[s.lord], a = s.ai, d = S.cfg.diff || 0; if (t % 10) return;
  s.gold += (.62 + L.lv * .16) * (.8 + d * .4); if (t % 100 === 0) { s.g.wood += 3; s.g.stone += 2 + d; if (s.g.dates < 25) s.g.dates += 8; if (s.g.pitch > 0) s.g.pitch = 0; }
  if (t % 20 === 0) build(sim, s, a, L); if (t % 60 === 0) sim.repair(s.i); if (t % 20 === 0) army(sim, s, a, L, d);
  if (t % 100 === 0) { if (s.g.wood > 160) sim.trade(s.i, 'wood', -40); if (s.g.stone > 170) sim.trade(s.i, 'stone', -40); if (s.g.wood < 14 && s.gold > 60) sim.trade(s.i, 'wood', 12); s.tax = s.mood > 75 ? 3 : s.mood > 58 ? 2 : s.mood < 48 ? 0 : 1; }
}
function build(sim, s, a, L) {
  const S = sim.S, n = {}; for (const b of S.blds) if (b.s === s.i) n[b.k] = (n[b.k] || 0) + 1;
  for (const [k, c] of WANT) {
    if (k === 'RING') { let i = 0; for (const [q, x, y] of a.ring) { const b = sim.bAt(x, y); if (b && (b.k === q || (b.k !== 'wall' && b.k !== 'palisade'))) continue; if (a.bad && a.bad[x + ',' + y] > S.t) continue; const c2 = BLD[q].cost; if (!sim.can(s, c2)) { if (q === 'wall' && s.gold > 260) sim.trade(s.i, 'stone', 12); else if (s.gold > 420) sim.trade(s.i, (c2.s || 0) > s.g.stone ? 'stone' : 'wood', 20); if (L.lv > 1 || S.t < 2500) return; break; } const w = sim.build(s.i, q, x, y); if (w) { (a.bad = a.bad || {})[x + ',' + y] = S.t + 300; continue; } if (++i >= 3) return; } continue; }
    if ((n[k] || 0) >= c) continue; if (a.no && a.no[k] > S.t) continue; if (k === 'house' && s.pop < s.cap - 5) continue; const cost = BLD[k].cost;
    if (!sim.can(s, cost)) { if ((cost.w || 0) > s.g.wood && s.gold > 120) sim.trade(s.i, 'wood', 10); if ((cost.s || 0) > s.g.stone && s.gold > 200) sim.trade(s.i, 'stone', 8); return; }
    const p = spot(sim, s, k, L); if (p) sim.build(s.i, k, ...p); else (a.no = a.no || {})[k] = S.t + 900; return;
  }
}
function spot(sim, s, k, L) { // nearest place that keeps a lane open around it
  const d = BLD[k], [hx, hy] = s.home, R = L.r, W = sim.S.W, inside = !d.on && !['woodcutter'].includes(k), h = d.z >> 1, bt = sim.S.bt; let best = null, m = 1e9;
  const max = d.on || k === 'woodcutter' ? 27 : 24; for (let y = -max; y <= max; y++) for (let x = -max; x <= max; x++) {
    const X = hx + x, Y = hy + y, c = Math.max(Math.abs(x), Math.abs(y)); if (X < 3 || Y < 3 || X > W - 4 || Y > W - 4) continue; if (c < 5 || (c > R - 2 - h && c < R + 3 + h)) continue; if (Math.abs(X - s.fire[0]) < 3 && Math.abs(Y - s.fire[1]) < 3) continue; const g = s.ai.gate; if (Math.abs(X - g[0]) < 4 && Math.abs(Y - g[1]) < 6 || (Math.abs(x) < 3 || Math.abs(y) < 3) && c < R) continue;
    let v = Math.hypot(x, y) + (inside && c > R ? 12 : 0); if (k === 'woodcutter') { v = Math.abs(c - 15) + 1; } if (v >= m) continue;
    const [x0, y0, z] = sim.rect(k, X, Y); let ok = 1; for (let j = y0 - 1; ok && j <= y0 + z; j++) for (let i = x0 - 1; i <= x0 + z; i++) if (bt[j * W + i]) { ok = 0; break; } if (!ok || sim.why(s.i, k, X, Y)) continue; m = v; best = [X, Y];
  } return best;
}
const pick = (sim, mix) => { let r = sim.rnd() * Object.values(mix).reduce((a, b) => a + b, 0); for (const k in mix) if ((r -= mix[k]) < 0) return k; };
function army(sim, s, a, L, d) {
  const S = sim.S; let garr = 0; const free = [], wallmen = []; for (const u of S.units) if (u.s === s.i && u.hp > 0 && isSoldier(u.k) && u.k !== 'lord') { if (u.wall) { garr++; if (!u.o && !sim.level(u)) wallmen.push(u); } else if (!u.o || u.o.t === 'mv') free.push(u); }
  const has = (k) => S.blds.find((b) => b.s === s.i && b.k === k), br = has('barracks'), cp = has('camp'), gd = has('guild'), room = (k) => BLD.barracks.troops.includes(k) ? br : BLD.camp.troops.includes(k) ? cp : gd;
  // defend: everyone free runs at intruders near home
  const [hx, hy] = s.home, foe = sim.near(hx + .5, hy + .5, L.r + 11, (u) => sim.foe(s.i, u.s) && isSoldier(u.k)); if (foe && free.length) { for (const u of free) if (!u.tg && !u.o && !UNIT[u.k].eng && u.k !== 'ladder') sim.go([u], foe.ct, 'as'); }
  if (wallmen.length && S.t % 200 < 20) sim.man(s.i, wallmen);
  if (s.idle > 0) {
    if (garr < L.garr + d * 3 && br && has('wall')) { const k = L.lv > 3 && sim.rnd() < .4 ? 'xbowman' : 'archer'; if (s.gold > sim.price(s.i, k).gold + 60 && !sim.recruit(s.i, k, br.id)) { const u = S.units[S.units.length - 1]; u.wall = 1; sim.man(s.i, [u]); return; } }
    const cap = Math.min(a.wave + 8, 70); if (free.length < cap && s.gold > 150) { let k = pick(sim, L.mix); if (!room(k)) k = br ? 'spearman' : cp ? 'slinger' : null; if (k && s.gold > sim.price(s.i, k).gold + 80) { const b = room(k); sim.recruit(s.i, k, b.id); } }
  }
  const foes = S.sides.filter((e) => e.alive && e.home && sim.foe(s.i, e.i)); if (!foes.length) return; const near = foes.sort((p, q) => Math.hypot(p.home[0] - hx, p.home[1] - hy) - Math.hypot(q.home[0] - hx, q.home[1] - hy)); const e = near[sim.rnd() < .7 ? 0 : near.length - 1];
  if (L.raid && S.t > a.raid + 1200 && free.length > 4 && !foe) { a.raid = S.t; const farms = S.blds.filter((b) => b.s === e.i && ['food', 'eco'].includes(BLD[b.k].cat) && !['stock', 'food'].includes(b.k)); if (farms.length) { const b = farms[Math.floor(sim.rnd() * farms.length)]; sim.go(free.filter((u) => ['rider', 'raider'].includes(u.k)).slice(0, 5), b.y * S.W + b.x, 'as'); return; } }
  if (S.t >= a.next && !foe) {
    if (free.length < a.wave * .75 && S.t < a.next + 1500) return; if (free.length < 4) { a.next = S.t + 400; return; }
    if (gd) for (const k in L.siege) for (let i = 0; i < L.siege[k] + d; i++) { const p = sim.price(s.i, k); if (s.gold < p.gold) break; s.gold -= p.gold; free.push(sim.spawn(s.i, k, gd.x, gd.y + 2)); }
    sim.siege(free, e.i); a.next = S.t + L.every - d * 250; a.wave = Math.min(60, a.wave + L.grow); sim.ev.push({ e: 'attack', s: s.i, to: e.i, n: free.length });
  }
}

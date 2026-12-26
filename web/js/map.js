// Map generator. Terrain: 0 sand 1 grass 2 water 3 stone 4 iron 5 pitch 6 cliff
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function noise(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }, s = (t) => t * t * (3 - 2 * t);
  const v = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), w = s(y - Y); return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - w) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * w; };
  return (x, y) => v(x, y) * .55 + v(x * 2.1 + 9, y * 2.1) * .3 + v(x * 4.3, y * 4.3 + 7) * .15;
}
export function makeMap(seed, nStarts) {
  for (let tryN = 0; ; tryN++) { const m = attempt(seed + tryN * 1000, nStarts); if (m.ok || tryN > 30) return m; }
}
function attempt(seed, k) {
  const W = [76, 86, 98, 108, 116][Math.min(4, k)], r = rng(seed), nz = noise(seed), n2 = noise(seed + 5), ter = new Uint8Array(W * W), tree = new Uint8Array(W * W);
  const starts = [], a0 = r() * 6.283, R = k === 1 ? 0 : W / 2 - 23;
  for (let i = 0; i < k; i++) { const a = a0 + i * 6.283 / k; starts.push([Math.round(W / 2 + Math.cos(a) * R), Math.round(W / 2 + Math.sin(a) * R)]); }
  const near = (x, y) => Math.min(...starts.map((s) => Math.hypot(x - s[0], y - s[1])));
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = near(x, y), v = nz(x / 15, y / 15), g = n2(x / 12, y / 12);
    if (g > .6) ter[i] = 1;
    if (d > 21) { if (v > .69) ter[i] = 6; else if (v < .29) ter[i] = 2; else if (v < .34) ter[i] = 1; }
    if (x < 1 || y < 1 || x >= W - 1 || y >= W - 1) ter[i] = 6;
  }
  const blob = (cx, cy, rad, t, keepOut) => { for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) { if (x < 2 || y < 2 || x >= W - 2 || y >= W - 2) continue; const d = Math.hypot(x - cx, y - cy) + (nz(x / 3, y / 3) - .5) * 2; if (d < rad && !(keepOut && near(x, y) < 13.5)) ter[y * W + x] = t; } };
  const spots = [];
  for (const [sx, sy] of starts) {
    const ca = Math.atan2(W / 2 - sy, W / 2 - sx) + (r() - .5) * .5, dir = r() < .5 ? 1 : -1;
    const at = (a, d) => { let x = sx + Math.cos(a) * d, y = sy + Math.sin(a) * d; return [Math.max(5, Math.min(W - 6, x)), Math.max(5, Math.min(W - 6, y))]; };
    // farmland on both flanks, rock behind and beside
    for (const [a, d, rad, t] of [[1.35, 18, 7.2, 1], [-1.35, 18, 6.4, 1], [2.25, 17, 4, 3], [-2.3, 17.5, 3.4, 4], [3.14, 17, 2.8, 5]]) { const [x, y] = at(ca + a * dir, d); blob(x, y, rad, t, 1); spots.push([x, y, rad]); }
    for (const a of [.75, -.75, 2.8]) { const [x, y] = at(ca + a * dir, 17.5); for (let q = 0; q < 34; q++) { const tx = Math.round(x + (r() + r() - 1) * 6), ty = Math.round(y + (r() + r() - 1) * 6); if (tx > 2 && ty > 2 && tx < W - 3 && ty < W - 3 && near(tx, ty) > 13.5 && ter[ty * W + tx] < 2) tree[ty * W + tx] = 5; } }
  }
  for (let q = 0; q < W * W / 60; q++) { const x = 3 + Math.floor(r() * (W - 6)), y = 3 + Math.floor(r() * (W - 6)), i = y * W + x; if (ter[i] === 1 && near(x, y) > 14 || (ter[i] === 0 && r() < .2 && near(x, y) > 14)) tree[i] = 5; }
  if (k > 1) for (let q = 0; q < k; q++) { const a = r() * 6.283, d = r() * 10; blob(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d, 3, [3, 4, 1][q % 3], 1); }
  // all starts joined?
  const seen = new Uint8Array(W * W), q = [starts[0][1] * W + starts[0][0]]; seen[q[0]] = 1; let n = 0;
  while (n < q.length) { const c = q[n++]; for (const d of [1, -1, W, -W]) { const t = c + d; if (t < 0 || t >= W * W || seen[t] || ter[t] === 2 || ter[t] === 6) continue; seen[t] = 1; q.push(t); } }
  return { ok: starts.every(([x, y]) => seen[y * W + x] && [[1, 90], [3, 26], [4, 16], [5, 11]].every(([t, want]) => { let c = 0; for (let j = -24; j <= 24; j++) for (let i = -24; i <= 24; i++) { const X = x + i, Y = y + j; if (X > 1 && Y > 1 && X < W - 2 && Y < W - 2 && ter[Y * W + X] === t && seen[Y * W + X] && Math.hypot(i, j) > 13) c++; } return c >= want; })), W, ter, tree, starts, seen, seed };
}

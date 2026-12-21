// Ways that run under a building. OpenStreetMap draws link bridges as part of the building outline,
// so without this the wall reaches the ground and closes the road below it.
import * as THREE from 'three';

const STEP = .5, LONG = 75;

/** Every road or path that enters a building at one place and leaves at another: { pts, half, top }.
 * Where it only crosses a thin link bridge, the whole span beside it is open too. */
export function findPassages(data, solid) {
  const nodes = new Map(), links = [], id = (x, z) => x.toFixed(1) + ',' + z.toFixed(1);
  const node = (x, z, out = false) => { const k = id(x, z); if (!nodes.has(k)) nodes.set(k, { x, z, out: false, links: [] }); const n = nodes.get(k); n.out ||= out; return n; };
  const join = (a, b, r, h, by) => { if (a === b) return; const l = { a, b, half: r.w / 2, h, by, len: Math.hypot(a.x - b.x, a.z - b.z) }; links.push(l); a.links.push(l); b.links.push(l); };
  for (const r of data.roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
    const [x0, z0, x1, z1] = r.p.slice(i, i + 4), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP)), at = (k) => [x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n];
    let from = null, h = 0, by = null;
    for (let k = 0; k <= n; k++) {
      const p = at(k), b = solid(p[0], p[1]);
      if (b && !from) { from = k ? node(...at(k - 1), true) : node(...p); h = b.h; by = b; }
      if (b) { h = Math.min(h, b.h); if (k === n) join(from, node(...p), r, h, by); }
      else if (from) { join(from, node(...p, true), r, h, by); from = null; }
    }
  }
  // leave out the ends that only lead to a door
  const dead = [...nodes.values()].filter((n) => !n.out && n.links.length < 2);
  while (dead.length) { const n = dead.pop(); for (const l of n.links.splice(0)) { l.gone = true; const o = l.a === n ? l.b : l.a; o.links = o.links.filter((q) => q !== l); if (!o.out && o.links.length < 2) dead.push(o); } }
  const seen = new Set(), out = [];
  for (const first of nodes.values()) {
    if (seen.has(first) || !first.links.length) continue;
    const group = new Set(), todo = [first]; let exits = [];
    while (todo.length) { const n = todo.pop(); if (seen.has(n)) continue; seen.add(n); if (n.out) exits.push(n); for (const l of n.links) { group.add(l); todo.push(l.a, l.b); } }
    const len = [...group].reduce((s, l) => s + l.len, 0);
    exits = exits.filter((a) => exits.some((b) => Math.hypot(a.x - b.x, a.z - b.z) > 1.4));
    if (exits.length < 2 || len > LONG) continue;
    for (const l of group) {
      const ux = (l.b.x - l.a.x) / l.len, uz = (l.b.z - l.a.z) / l.len, ends = l.a.out && l.b.out, half = Math.max(1.5, l.half + .45);
      let lo = -half, hi = half;
      if (ends && l.len < 8) { // a thin bridge: open sideways until the building gets deep or stops
        const mx = (l.a.x + l.b.x) / 2, mz = (l.a.z + l.b.z) / 2, m = l.len / 2 + 1.6, hits = (o, s) => solid(mx - uz * o + ux * s, mz + ux * o + uz * s);
        const thin = (o) => { let any = false; for (let s = -m + 1; s <= m - 1; s += .5) any ||= !!hits(o, s); return any && !hits(o, m) && !hits(o, -m); };
        while (hi < 9 && thin(hi + .5)) hi += .5; while (lo > -9 && thin(lo - .5)) lo -= .5;
      }
      const c = (lo + hi) / 2, ea = l.a.out ? (ends ? 1.5 : .9) : .8, eb = l.b.out ? (ends ? 1.5 : .9) : .8;
      out.push({ pts: [l.a.x - ux * ea - uz * c, l.a.z - uz * ea + ux * c, l.b.x + ux * eb - uz * c, l.b.z + uz * eb + ux * c], half: (hi - lo) / 2, by: l.by, top: Math.max(2.7, Math.min(l.half > 1.8 ? 4.3 : 3.3, l.h - .5)) });
    }
  }
  // one ceiling height for openings side by side
  for (let k = 0; k < 3; k++) for (const p of out) for (const q of out) if (p.by === q.by && q.top > p.top && Math.hypot(p.pts[0] - q.pts[0], p.pts[1] - q.pts[1]) < p.half + q.half + 6) p.top = q.top;
  return out;
}

/** Metres inside the nearest passage (negative outside), and how high it is there. */
export function passageTest(list) {
  const S = 16, grid = new Map();
  for (const p of list) { const [a, b, c, d] = p.pts, m = p.half + 3; for (let i = Math.floor((Math.min(a, c) - m) / S); i <= (Math.max(a, c) + m) / S; i++) for (let j = Math.floor((Math.min(b, d) - m) / S); j <= (Math.max(b, d) + m) / S; j++) { const k = i + ',' + j; (grid.get(k) || grid.set(k, []).get(k)).push(p); } }
  return (x, z, skip = null) => {
    let best = -3, top = 0;
    for (const p of grid.get(Math.floor(x / S) + ',' + Math.floor(z / S)) || []) {
      if (p === skip) continue;
      const [a, b, c, d] = p.pts, dx = c - a, dz = d - b, l = Math.hypot(dx, dz) || 1, s = ((x - a) * dx + (z - b) * dz) / l, v = Math.min(p.half - Math.abs(((x - a) * dz - (z - b) * dx) / l), s, l - s);
      if (v > best) best = v; if (v > 0) top = Math.max(top, p.top);
    }
    return { in: best, top };
  };
}

/** The same as a texture: red is the distance, green the height. Walls inside it are not drawn. */
export function passageMap(list, H, size) {
  const px = new Uint8Array(size * size * 2), test = passageTest(list), cell = 2 * H / size;
  for (const p of list) { const [a, b, c, d] = p.pts, m = p.half + 3, lo = (v) => Math.max(0, Math.floor((v - m + H) / cell)), hi = (v) => Math.min(size - 1, Math.ceil((v + m + H) / cell));
    for (let j = lo(Math.min(b, d)); j <= hi(Math.max(b, d)); j++) for (let i = lo(Math.min(a, c)); i <= hi(Math.max(a, c)); i++) {
      const x = (i + .5) * cell - H, z = (j + .5) * cell - H, v = test(x, z).in, k = (j * size + i) * 2;
      px[k] = Math.round((Math.max(-3, Math.min(3, v)) + 3) / 6 * 255); px[k + 1] = Math.max(px[k + 1], Math.round(p.top / 6 * 255));
    } }
  const t = new THREE.DataTexture(px, size, size, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** Side walls, ceiling and lamps of the passages. */
export function buildPassages(list, solid) {
  const test = passageTest(list), pos = [], col = [], glow = [], quad = (to, a, b, c, d) => to.push(...a, ...b, ...c, ...a, ...c, ...d);
  const paint = (v) => { while (col.length < pos.length) col.push(...v); };
  for (const p of list) {
    const [ax, az, bx, bz] = p.pts, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, n = Math.max(1, Math.round(L / STEP)), y = p.top - .03;
    for (let i = 0; i < n; i++) {
      const s0 = L * i / n, s1 = L * (i + 1) / n, P = (s, o, h) => [ax + ux * s - uz * o, h, az + uz * s + ux * o], mx = ax + ux * (s0 + s1) / 2, mz = az + uz * (s0 + s1) / 2;
      const w = p.half + .06; if (solid(mx, mz)) quad(pos, P(s0, -w, y), P(s1, -w, y), P(s1, w, y), P(s0, w, y)); paint([.62, .61, .58]);
      for (const o of [-1, 1]) { const x = mx - uz * o * (p.half + .3), z = mz + ux * o * (p.half + .3); if (!solid(x, z) || test(x, z, p).in > -.1) continue; quad(pos, P(s0, o * w, -.05), P(s1, o * w, -.05), P(s1, o * w, y), P(s0, o * w, y)); paint([.55, .53, .50]); }
    }
    for (let s = Math.min(2, L / 2); s < L; s += 5) { const P = (a, o) => [ax + ux * a - uz * o, y - .025, az + uz * a + ux * o]; if (solid(P(s, 0)[0], P(s, 0)[2])) quad(glow, P(s - .5, -.09), P(s + .5, -.09), P(s + .5, .09), P(s - .5, .09)); }
  }
  const make = (v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
  const shell = make(pos); shell.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const group = new THREE.Group(), walls = new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 })); walls.receiveShadow = true;
  group.add(walls, new THREE.Mesh(make(glow), new THREE.MeshBasicMaterial({ color: '#ffe2b0', side: THREE.DoubleSide }))); group.name = 'passages';
  return group;
}

// Ways across the campus for the street view: on foot along the footpaths, by car along the roads.
// Ways that cut through a building are avoided, because the camera cannot follow indoors.
import { clamp } from '../util.js';

/**
 * Shortest ways on a network of [x, z, x, z, …] nodes and [a, b, a, b, …] edges, keeping out of `solid`.
 * `shape` turns the node numbers of a way into the points to follow, for ways that do not run down the middle.
 */
export function network(nodes, edges, solid, lane = null, shape = null) {
  const n = nodes.length / 2, near = Array.from({ length: n }, () => []);
  const X = (i) => nodes[i * 2], Z = (i) => nodes[i * 2 + 1];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], b = edges[i + 1], len = Math.hypot(X(a) - X(b), Z(a) - Z(b)), parts = Math.max(1, Math.ceil(len / 1.5));
    let inside = 0;
    for (let k = 0; k < parts; k++) { const t = (k + .5) / parts; if (solid(X(a) + (X(b) - X(a)) * t, Z(a) + (Z(b) - Z(a)) * t)) inside++; }
    const cost = len * (1 + 25 * inside / parts);
    near[a].push([b, cost]); near[b].push([a, cost]);
  }
  // only the biggest connected piece can be reached from everywhere
  const piece = new Int32Array(n).fill(-1), sizes = [];
  for (let i = 0; i < n; i++) {
    if (piece[i] >= 0) continue;
    const todo = [i]; piece[i] = sizes.length; let size = 0;
    while (todo.length) { const a = todo.pop(); size++; for (const [b] of near[a]) if (piece[b] < 0) { piece[b] = sizes.length; todo.push(b); } }
    sizes.push(size);
  }
  const main = sizes.indexOf(Math.max(...sizes));
  const closest = ([x, z]) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < n; i++) if (piece[i] === main) { const d = (X(i) - x) ** 2 + (Z(i) - z) ** 2 + (solid(X(i), Z(i)) ? 1e4 : 0); if (d < bd) { bd = d; best = i; } }
    return best;
  };
  return (from, to) => {
    const start = closest(from), goal = closest(to), dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), heap = [[0, start]];
    dist[start] = 0;
    while (heap.length) {
      const top = heap[0], last = heap.pop();
      if (heap.length) for (let i = heap[0] = last, k = 0; ;) { let m = k; const l = k * 2 + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === k) break; i = heap[k]; heap[k] = heap[m]; heap[m] = i; k = m; }
      const [d, a] = top;
      if (a === goal) break;
      if (d > dist[a]) continue;
      for (const [b, c] of near[a]) if (d + c < dist[b]) {
        dist[b] = d + c; prev[b] = a; heap.push([dist[b], b]);
        for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
      }
    }
    if (shape) { const ids = []; for (let i = goal; i >= 0; i = prev[i]) ids.push(i); return shape(ids.reverse()); }
    const out = []; for (let i = goal; i >= 0; i = prev[i]) out.push([X(i), Z(i), lane ? lane[i] : 1]);
    return out.reverse();
  };
}

/** Roads a car may use, as nodes and edges for `network`. Points that OpenStreetMap shares between roads are joined. */
export function roadGraph(roads) {
  const ids = new Map(), nodes = [], edges = [], lane = []; // lane: how far right of the middle to drive
  const id = (x, z) => { const k = x.toFixed(1) + ',' + z.toFixed(1); if (!ids.has(k)) { ids.set(k, nodes.length / 2); nodes.push(x, z); } return ids.get(k); };
  for (const r of roads) if (r.k === 'service' || r.k === 'minor' || r.k === 'major') for (let i = 2; i < r.p.length; i += 2) { const a = id(r.p[i - 2], r.p[i - 1]), b = id(r.p[i], r.p[i + 1]); if (a !== b) { edges.push(a, b); for (const i of [a, b]) lane[i] = Math.min(lane[i] ?? 9, r.w * .24); } }
  return { nodes, edges, lane };
}

/** Even samples along a line, shifted to the right-hand side, with corners rounded over `round` metres. */
export function track(pts, { side = 0, round = 2, step = .5, solid = null, block = null, clear = .5 } = {}) {
  const raw = [pts[0].slice()]; let left = step; // [x, z, share of `side`]
  for (let i = 1; i < pts.length; i++) {
    const [ax, az, aw = 1] = pts[i - 1], [bx, bz, bw = 1] = pts[i], L = Math.hypot(bx - ax, bz - az); if (!L) continue;
    let s = left; for (; s <= L; s += step) raw.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L, aw + (bw - aw) * s / L]); left = s - L;
  }
  raw.push(pts.at(-1).slice());
  const soften = (list, r) => {
    const w = Math.round(r / step), n = list.length; if (!w || n < 3) return list;
    const sx = [0], sz = [0], sw = [0]; for (const [x, z, o = 1] of list) { sx.push(sx.at(-1) + x); sz.push(sz.at(-1) + z); sw.push(sw.at(-1) + o); }
    return list.map((_, i) => { const k = Math.min(w, i, n - 1 - i); return [(sx[i + k + 1] - sx[i - k]) / (2 * k + 1), (sz[i + k + 1] - sz[i - k]) / (2 * k + 1), (sw[i + k + 1] - sw[i - k]) / (2 * k + 1)]; });
  };
  let line = soften(soften(raw, round), round / 2);
  if (side) {
    const n = line.length; line = soften(line.map(([x, z, o = 1], i) => { const a = line[Math.max(0, i - 2)], b = line[Math.min(n - 1, i + 2)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - dz / l * side * o, z + dx / l * side * o]; }), round / 2);
  }
  // lean away from walls, and from benches and posts, that the line brushes against
  const wall = (x, z) => (block && (block(x, z) || block(x + clear * .6, z) || block(x - clear * .6, z) || block(x, z + clear * .6) || block(x, z - clear * .6))) || solid(x, z) || solid(x + clear, z) || solid(x - clear, z) || solid(x, z + clear) || solid(x, z - clear);
  if (solid) for (let turn = 0; turn < 3; turn++) {
    const n = line.length, shift = new Float32Array(n), reach = Math.round(6 / step);
    const normal = (i) => { const a = line[Math.max(0, i - 4)], b = line[Math.min(n - 1, i + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    for (let i = 0; i < n; i++) {
      if (!wall(...line[i])) continue;
      let j = i; while (j + 1 < n && (wall(...line[j + 1]) || (j + 4 < n && wall(...line[j + 4])))) j++;
      // one side for the whole stretch, whichever needs the smaller step
      let best = 0, need = 4.4;
      for (const side of [-1, 1]) {
        let far = 0;
        for (let k = i; k <= j && far < need; k++) { const [nx, nz] = normal(k); let d = 0; while (d < need && wall(line[k][0] + nx * d * side, line[k][1] + nz * d * side)) d += .4; far = Math.max(far, d); }
        if (far < need) { need = far; best = side; }
      }
      if (best) for (let k = Math.max(0, i - reach); k <= Math.min(n - 1, j + reach); k++) { const e = k < i ? (i - k) / reach : k > j ? (k - j) / reach : 0, w = 1 - e * e * (3 - 2 * e); if (need * w > Math.abs(shift[k])) shift[k] = best * need * w; }
      i = j;
    }
    if (!shift.some(Boolean)) break;
    line = soften(line.map(([x, z], i) => { const [nx, nz] = normal(i); return [x + nx * shift[i], z + nz * shift[i]]; }), 1);
  }
  if (solid) { // never start or end inside
    let a = 0, b = line.length - 1; while (a < b - 8 && solid(...line[a])) a++; while (b > a + 8 && solid(...line[b])) b--; line = line.slice(a, b + 1);
  }
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const length = cum.at(-1) || 1; let hint = 1;
  const at = (s, out = {}) => {
    s = clamp(s, 0, length); if (cum[hint - 1] > s) hint = 1; while (hint < cum.length - 1 && cum[hint] < s) hint++;
    const a = line[hint - 1], b = line[hint], t = (s - cum[hint - 1]) / (cum[hint] - cum[hint - 1] || 1);
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; return out;
  };
  // stretches that really run through a building: { a, b, in }
  const halls = []; if (solid) for (let i = 0, open = null; i <= line.length; i++) { const h = i < line.length && solid(line[i][0], line[i][1]); if (h && !open) open = { a: cum[i], in: h }; else if (!h && open) { open.b = cum[Math.min(i, line.length - 1)]; if (open.b - open.a > 2.5) halls.push(open); open = null; } }
  const p = {}, q = {};
  const heading = (s, reach = 1) => { at(Math.max(0, s - reach * .4), p); at(Math.min(length, s + reach), q); return Math.atan2(q.x - p.x, q.z - p.z); };
  return { length, at, heading, line, halls };
}

/** Highest comfortable speed at each metre: slower in corners, braking before them and at the end. */
export function pace(way, top, { grip = 2.4, brake = 1.9 } = {}) {
  const n = Math.max(2, Math.ceil(way.length)), v = new Float32Array(n + 1).fill(top);
  for (let i = 0; i <= n; i++) {
    let d = way.heading(i + 2, 2) - way.heading(i - 2, 2); d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 4;
    v[i] = Math.min(top, Math.sqrt(grip / Math.max(d, 1e-4)));
  }
  v[n] = .6; for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake));
  return (s) => { const f = clamp(s, 0, n - .001), i = f | 0; return v[i] + (v[i + 1] - v[i]) * (f - i); };
}

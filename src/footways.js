// Where people can walk between buildings, and the shortest way from one door to another.
// The mapped footpaths alone leave gaps: the short way from DC to C2 runs along a service road, so the
// network here also takes in the roads and the edges of the plazas. It stays outdoors.
// No DOM and no three.js, so the tests and pages without the 3D scene can use it.

const spot = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10); // the map keeps one decimal
const pair = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

/** The largest building with this short name or map reference, ignoring building parts. */
export function building(data, code) {
  let best = null;
  for (const b of data.buildings) {
    if (b.k === 'part' && b.parent >= 0) continue;
    if ((b.sn === code || b.r === code) && (!best || b.a > best.a)) best = b;
  }
  return best;
}

/**
 * The walking network: { nodes: [x, z, …], edges: [a, b, …], adj, side(a, b) }.
 * The footpath nodes come first and keep the numbers they have in `data.walk`.
 * `side` is how far to the right of an edge's middle people walk: 0 on a footpath, the kerb on a road.
 */
export function footways(data) {
  const nodes = data.walk.nodes.slice(), edges = [], adj = [], ids = new Map(), kerb = new Map();
  for (let i = 0; i < nodes.length; i += 2) { adj.push([]); const k = spot(nodes[i], nodes[i + 1]); if (!ids.has(k)) ids.set(k, i / 2); }
  const id = (x, z) => {
    const k = spot(x, z);
    let i = ids.get(k);
    if (i === undefined) { i = nodes.length / 2; ids.set(k, i); nodes.push(x, z); adj.push([]); }
    return i;
  };
  const join = (a, b, side) => {
    if (a === b || adj[a].includes(b)) return; // a footpath already there stays a footpath
    adj[a].push(b); adj[b].push(a); edges.push(a, b);
    if (side > 0) kerb.set(pair(a, b), side);
  };
  const walk = data.walk.edges;
  for (let i = 0; i < walk.length; i += 2) join(walk[i], walk[i + 1], 0);
  // Roads: on the sidewalk of a street, just inside the edge of a service road, which has none.
  for (const r of data.roads) {
    if (r.k !== 'service' && r.k !== 'minor' && r.k !== 'major') continue;
    const side = r.k === 'service' ? Math.max(0, r.w / 2 - 0.7) : r.w / 2 + 1;
    for (let i = 2; i < r.p.length; i += 2) join(id(r.p[i - 2], r.p[i - 1]), id(r.p[i], r.p[i + 1]), side);
  }
  // Plazas are mapped as outlines. Walking round the edge is close enough to walking across.
  for (const { p } of data.plazas) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; join(id(p[i], p[i + 1]), id(p[j], p[j + 1]), 0); }
  return { nodes, edges, adj, side: (a, b) => kerb.get(pair(a, b)) || 0 };
}

/**
 * Where a building meets the footpaths. `door(x, z)` is the nearest footpath node that is not inside a
 * building outline, so someone standing there can be seen from above; `nearest(x, z)` skips that check.
 * Both stay on the biggest connected piece of the footpaths, which has stray islands.
 */
export function doorways(data) {
  const N = data.walk.nodes, E = data.walk.edges, nn = N.length / 2;
  const adj = Array.from({ length: nn }, () => []);
  for (let i = 0; i < E.length; i += 2) { adj[E[i]].push(E[i + 1]); adj[E[i + 1]].push(E[i]); }
  const piece = new Int32Array(nn).fill(-1);
  let main = 0, mainSize = 0;
  for (let i = 0, c = 0; i < nn; i++) {
    if (piece[i] >= 0 || !adj[i].length) continue;
    let size = 0;
    const stack = [i];
    piece[i] = c;
    while (stack.length) { const a = stack.pop(); size++; for (const b of adj[a]) if (piece[b] < 0) { piece[b] = c; stack.push(b); } }
    if (size > mainSize) { mainSize = size; main = c; }
    c++;
  }
  const outlines = data.buildings.filter((b) => b.p && b.p.length >= 6).map((b) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]); z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]); }
    return { p: b.p, x0, x1, z0, z1 };
  });
  const inside = (q, x, z) => {
    let c = false;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < ((q[j] - q[i]) * (z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c;
    return c;
  };
  const indoors = (x, z) => outlines.some((o) => x >= o.x0 - 1 && x <= o.x1 + 1 && z >= o.z0 - 1 && z <= o.z1 + 1 && inside(o.p, x, z));
  const away = (i, x, z) => (N[i * 2] - x) ** 2 + (N[i * 2 + 1] - z) ** 2;
  const closest = (x, z, ok) => {
    let best = -1, bd = 1e18;
    for (let i = 0; i < nn; i++) {
      if (piece[i] !== main) continue;
      const d = away(i, x, z);
      if (d < bd && (!ok || ok(i))) { bd = d; best = i; }
    }
    return best;
  };
  const open = new Int8Array(nn).fill(-1); // is this node outside every building? Worked out when first asked.
  const outdoors = (i) => (open[i] < 0 ? (open[i] = indoors(N[i * 2], N[i * 2 + 1]) ? 0 : 1) : open[i]) === 1;
  return {
    inMain: (i) => piece[i] === main,
    nearest: (x, z) => closest(x, z),
    door(x, z) {
      const best = closest(x, z, outdoors);
      // with 400 nodes closer than that, the door is deep inside: take the nearest node of any kind
      let closer = 0;
      const bd = best < 0 ? Infinity : away(best, x, z);
      for (let i = 0; i < nn && closer < 400; i++) {
        if (piece[i] !== main) continue;
        const d = away(i, x, z);
        if (d < bd || (d === bd && i < best)) closer++;
      }
      return best < 0 || closer >= 400 ? closest(x, z) : best;
    },
  };
}

/**
 * The line someone walks along a list of node numbers: { pts: [[x, z], …], cum, len }.
 * On a road it runs along the right-hand side, and uses the middle only where they step on and off.
 */
export function walkLine(net, ids) {
  const N = net.nodes, at = (i) => [N[i * 2], N[i * 2 + 1]];
  const sides = ids.slice(1).map((b, k) => net.side(ids[k], b));
  const pts = [at(ids[0])];
  for (let k = 0; k < sides.length; k++) {
    const a = at(ids[k]), b = at(ids[k + 1]), s = sides[k];
    if (!s) { pts.push(b); continue; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, t = Math.min(s, L / 3);
    if (!sides[k - 1]) pts.push([a[0] + ux * t - uz * s, a[1] + uz * t + ux * s]);
    if (sides[k + 1]) { // the road carries on: turn the corner on the same side
      const c = at(ids[k + 2]), M = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, mx = -(uz + (c[1] - b[1]) / M), mz = ux + (c[0] - b[0]) / M, m = Math.hypot(mx, mz);
      const out = m ? Math.min(s, sides[k + 1]) / Math.max(0.5, m / 2) / m : 0; // a sharp corner would throw the point far out
      pts.push([b[0] + mx * out, b[1] + mz * out]);
    } else pts.push([b[0] - ux * t - uz * s, b[1] - uz * t + ux * s], b);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

/** Entrances mapped on a building's outline or on one of its parts: [{ x, z }]. Emergency and service doors are left out. */
export function entrances(data, b) {
  const rings = [b.p, ...data.buildings.filter((q) => q.k === 'part' && data.buildings[q.parent] === b).map((q) => q.p)].filter((p) => p && p.length >= 6);
  const onRing = (p, x, z) => {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= 1.5) return true;
    }
    return false;
  };
  return data.pois.filter((e) => (e.k === 'entrance=main' || e.k === 'entrance=yes') && rings.some((p) => onRing(p, e.x, e.z))).map(({ x, z }) => ({ x, z }));
}

/**
 * Shortest ways on the network. `find(a, b)` gives the walked line between two nodes, or null if there is none.
 * `find.best(from, to)` picks the best pair from two lists of doors, each { n, d }: a node, and the metres to add
 * for reaching it. `find.joined(a, b)` only says whether there is a way.
 */
export function router(net) {
  const N = net.nodes, adj = net.adj, nn = N.length / 2, trees = new Map();
  const up = (heap, i) => { for (; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const grow = (sources) => {
    const prev = new Int32Array(nn).fill(-1);
    // Heap entries are doubles. Rounding down here makes a fresh entry look
    // stale (d > dist[a]), disconnecting paths.
    const dist = new Float64Array(nn).fill(Infinity);
    const heap = [];
    for (const [n, d] of sources) if (d < dist[n]) { dist[n] = d; prev[n] = n; heap.push([d, n]); up(heap, heap.length - 1); }
    while (heap.length) {
      // small binary heap on [d, node]
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      const [d, a] = top;
      if (d > dist[a]) continue;
      for (const b of adj[a]) {
        const nd = d + Math.hypot(N[b * 2] - N[a * 2], N[b * 2 + 1] - N[a * 2 + 1]);
        if (nd < dist[b]) { dist[b] = nd; prev[b] = a; heap.push([nd, b]); up(heap, heap.length - 1); }
      }
    }
    return { prev, dist };
  };
  const tree = (key, sources) => { let t = trees.get(key); if (!t) trees.set(key, (t = grow(sources()))); return t; };
  const from1 = (a) => tree(a, () => [[a, 0]]);
  const back = (prev, n) => { const ids = [n]; while (prev[n] !== n) ids.push((n = prev[n])); return ids.reverse(); };
  const find = (a, b) => {
    const { prev } = from1(a);
    return prev[b] < 0 ? null : walkLine(net, back(prev, b));
  };
  find.joined = (a, b) => from1(a).prev[b] >= 0;
  find.best = (from, to) => {
    const { prev, dist } = tree(from, () => from.map((p) => [p.n, p.d]));
    let goal = null;
    for (const q of to) if (dist[q.n] + q.d < (goal ? dist[goal.n] + goal.d : Infinity)) goal = q;
    if (!goal) return null;
    const ids = back(prev, goal.n);
    return { ...walkLine(net, ids), from: from.reduce((best, p) => (p.n === ids[0] && (!best || p.d < best.d) ? p : best), null), to: goal };
  };
  return find;
}

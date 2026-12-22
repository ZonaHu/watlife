// An arm or a leg as one tube that bends at the joint, so sleeves and trousers stay in one piece.
import * as THREE from 'three';

const SEG = 18, UPPER = 13, LOWER = 17;
/** Straight lines through [s, value] pairs, rounded a little. */
export const along = (pairs) => (s) => { let i = 0; while (i < pairs.length - 2 && s > pairs[i + 1][0]) i++; const [a, u] = pairs[i], [b, v] = pairs[i + 1], t = Math.min(1, Math.max(0, (s - a) / (b - a))); return u + (v - u) * (t * t * (3 - 2 * t) * .5 + t * .5); };

/**
 * `r` radius of the clothed limb along its length, `skin` the same for a bare one, `split` where a short sleeve ends,
 * `bend` how far the curve reaches either side of the joint, `creases` pairs of [s, strength].
 */
export function limb({ l1, l2, r, skin, split, bend, creases, seed = 0, mats }) {
  const end = l1 + l2, rows = [], cap = r(0);
  for (let i = 0; i < 5; i++) { const f = i / 5 * Math.PI / 2; rows.push({ s: -cap * Math.cos(f), k: Math.sin(f), cap: f }); }
  for (let i = 0; i <= UPPER; i++) rows.push({ s: split * i / UPPER }); rows.push({ s: split, fold: .84 });
  const first = rows.length; for (let i = 0; i <= LOWER; i++) rows.push({ s: split + (end - split) * i / LOWER, low: true }); rows.push({ s: end, fold: .7, low: true });
  const m = SEG + 1, n = rows.length * m, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), rest = new Float32Array(n * 4), rad = new Float32Array(n), slope = new Float32Array(rows.length), idx = [];
  for (let i = 0; i < rows.length - 1; i++) { if (i === first - 1) continue; for (let j = 0; j < SEG; j++) { const a = i * m + j; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } }
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), N = new THREE.BufferAttribute(nor, 3), Q = new THREE.BufferAttribute(rest, 4); P.usage = N.usage = THREE.DynamicDrawUsage;
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('rest', Q); g.setIndex(idx); const cut = (first - 2) * SEG * 6; g.addGroup(0, cut, 0); g.addGroup(cut, idx.length - cut, 1);
  const mesh = new THREE.Mesh(g, mats); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const crease = along(creases), cos = Array.from({ length: m }, (_, j) => Math.cos(j / SEG * Math.PI * 2)), sin = Array.from({ length: m }, (_, j) => Math.sin(j / SEG * Math.PI * 2));
  function dress(bare, all = false) { // `all`: skin from top to bottom, as under a skirt
    const slim = skin(split) / r(split), whole = (s) => r(s) * slim;
    rows.forEach((w, i) => {
      const f = w.low && bare ? skin : all ? whole : r, c = all || (w.low && bare) ? 0 : crease(Math.max(0, w.s)), base = w.cap !== undefined ? cap * w.k * (all ? slim : 1) : f(w.s) * (all && w.s === split ? 1 : w.fold || 1);
      slope[i] = w.cap !== undefined || w.fold ? 0 : (f(w.s + .01) - f(Math.max(0, w.s - .01))) / .02;
      for (let j = 0; j < m; j++) { const k = i * m + j; rad[k] = base * (1 + .016 * c * Math.sin(w.s * 61 + 2.6 * sin[j] + 1.7 * cos[j] + seed) * (w.fold || w.cap !== undefined ? 0 : 1)); rest[k * 4] = base * cos[j] + seed; rest[k * 4 + 1] = w.s; rest[k * 4 + 2] = base * sin[j]; rest[k * 4 + 3] = c; }
    }); Q.needsUpdate = true;
  }
  dress(false);
  const d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), side = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3(), c = new THREE.Vector3(), p0 = new THREE.Vector3(), p2 = new THREE.Vector3();
  /** From a through the joint k to b; `out` is the way the joint points. */
  function pose(a, k, b, out) {
    d1.subVectors(k, a).normalize(); d2.subVectors(b, k).normalize(); t.subVectors(b, a); side.crossVectors(t, out).normalize(); p0.copy(k).addScaledVector(d1, -bend); p2.copy(k).addScaledVector(d2, bend);
    const sharp = 1 - Math.max(0, d1.dot(d2));
    rows.forEach((w, i) => {
      const s = w.s; let near = 0;
      if (s <= l1 - bend) { c.copy(a).addScaledVector(d1, s); t.copy(d1); } else if (s >= l1 + bend) { c.copy(k).addScaledVector(d2, s - l1); t.copy(d2); }
      else { const u = (s - l1 + bend) / (2 * bend), v = 1 - u; c.set(0, 0, 0).addScaledVector(p0, v * v).addScaledVector(k, 2 * u * v).addScaledVector(p2, u * u); t.set(0, 0, 0).addScaledVector(d1, v).addScaledVector(d2, u).normalize(); near = 4 * u * v; }
      o.crossVectors(side, t); const sl = slope[i], cs = w.cap !== undefined ? Math.sin(w.cap) : 1, ts = w.cap !== undefined ? Math.cos(w.cap) : sl;
      for (let j = 0; j < m; j++) {
        const q = (i * m + j) * 3, ex = side.x * cos[j] + o.x * sin[j], ey = side.y * cos[j] + o.y * sin[j], ez = side.z * cos[j] + o.z * sin[j], R = rad[i * m + j] * (1 + near * sharp * (sin[j] > 0 ? .16 : .06) * sin[j]);
        pos[q] = c.x + ex * R; pos[q + 1] = c.y + ey * R; pos[q + 2] = c.z + ez * R; const nx = ex * cs - t.x * ts, ny = ey * cs - t.y * ts, nz = ez * cs - t.z * ts, l = Math.hypot(nx, ny, nz) || 1; nor[q] = nx / l; nor[q + 1] = ny / l; nor[q + 2] = nz / l;
      }
    }); P.needsUpdate = N.needsUpdate = true;
  }
  return { mesh, pose, dress, l1, l2 };
}

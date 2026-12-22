// What you cannot ride through: benches, posts, tree trunks, parked cars, people and trains.
import * as THREE from 'three';
import { clamp } from '../util.js';

const CELL = .2, LOW = .42, HIGH = 1.6; // metres above the ground you stand on; anything lower is a kerb or a stair

/** Marks every 20 cm cell where something stands at the height of a rider. `floor(x, z)` is the height of the top surface there. */
export function bumpMap({ scene, skip, floor, H }) {
  const W = Math.ceil(2 * H / CELL), bits = new Uint8Array(Math.ceil(W * W / 8)), v = new THREE.Vector3(), m = new THREE.Matrix4();
  const mark = (x, z) => { const i = Math.floor((x + H) / CELL), j = Math.floor((z + H) / CELL); if (i < 0 || j < 0 || i >= W || j >= W) return; const k = j * W + i; bits[k >> 3] |= 1 << (k & 7); };
  // the ground beside a thing, not its own top
  const ground = (x, z) => { let h = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) h = Math.min(h, floor(x + a * .4, z + b * .4)); return h; };
  const test = (x, y, z) => { if (y < LOW || y > 4) return; const h = y - ground(x, z); if (h > LOW && h < HIGH) mark(x, z); };
  const disc = (x, z, r) => { for (let a = -r; a <= r; a += CELL * .7) for (let b = -r; b <= r; b += CELL * .7) if (a * a + b * b <= r * r) mark(x + a, z + b); };
  /** Points no more than `gap` apart all over the triangles of a mesh. */
  const sample = (geo, matrix, gap, use) => {
    const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count, t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) { t[k].fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k); if (matrix) t[k].applyMatrix4(matrix); }
      if (matrix && (Math.max(t[0].y, t[1].y, t[2].y) < LOW || Math.min(t[0].y, t[1].y, t[2].y) > 4)) continue;
      const e = [t[1].distanceTo(t[2]), t[2].distanceTo(t[0]), t[0].distanceTo(t[1])], far = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2, o = t[far], a = t[(far + 1) % 3], b = t[(far + 2) % 3];
      if (e[far] > 150) continue; // the far horizon
      const u = Math.ceil(o.distanceTo(a) / gap), w = Math.ceil(o.distanceTo(b) / gap);
      for (let q = 0; q <= u; q++) for (let r = 0; r <= w * (1 - q / (u || 1)) + 1e-6; r++) { const f = q / (u || 1), g = r / (w || 1); use(o.x + (a.x - o.x) * f + (b.x - o.x) * g, o.y + (a.y - o.y) * f + (b.y - o.y) * g, o.z + (a.z - o.z) * f + (b.z - o.z) * g); }
    }
  };
  scene.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    for (let q = o; q; q = q.parent) if (skip(q)) return;
    if (!o.isInstancedMesh) return sample(o.geometry, o.matrixWorld, .15, test);
    if (!o.count) return;
    if (o.geometry.attributes.pl) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); disc(m.elements[12], m.elements[14], .24); } return; } // people who never move
    if (o.userData.horizon === 'cab') { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); for (let a = -.85; a < .9; a += .17) for (let b = -2.15; b < 2.2; b += .17) { v.set(a, 0, b).applyMatrix4(m); mark(v.x, v.z); } } return; } // parked cars
    // the same thing many times over: sample it once
    o.getMatrixAt(0, m); const s = m.getMaxScaleOnAxis() || 1, seen = new Set(), pts = [];
    sample(o.geometry, null, .15 / s, (x, y, z) => { const k = [x, y, z].map((c) => Math.round(c * s / .12)).join(); if (!seen.has(k)) { seen.add(k); pts.push(x, y, z); } });
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); for (let k = 0; k < pts.length; k += 3) { v.set(pts[k], pts[k + 1], pts[k + 2]).applyMatrix4(m); test(v.x, v.y, v.z); } }
  });
  return {
    disc,
    /** Is anything within r metres of this point? */
    near(x, z, r) {
      const i0 = Math.max(0, Math.floor((x - r + H) / CELL)), i1 = Math.min(W - 1, Math.floor((x + r + H) / CELL)), j0 = Math.max(0, Math.floor((z - r + H) / CELL)), j1 = Math.min(W - 1, Math.floor((z + r + H) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * W + i; if (!(bits[k >> 3] & (1 << (k & 7)))) continue;
        const dx = x - clamp(x, i * CELL - H, (i + 1) * CELL - H), dz = z - clamp(z, j * CELL - H, (j + 1) * CELL - H); if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    },
  };
}

/** People (and geese) see you coming and step aside. Whoever is sitting, or has no room, stays put and is in your way.
 * Each source has a `mesh` of figures that the simulation has just placed; `free(x, z, x0, z0)` says whether somebody at (x0, z0) can step to (x, z). */
export function crowdAside(sources, free) {
  const all = sources.map((p) => { const n = p.mesh.instanceMatrix.count; return { p, x: new Float32Array(n), z: new Float32Array(n), side: new Float32Array(n), walk: new Float32Array(n) }; }), close = [];
  return {
    /** wide: how far they move from your line. back: how far behind you to keep clear, for the camera. */
    step({ x, y, z, heading, speed, wide, back, dt }) {
      close.length = 0; const sn = Math.sin(heading), cs = Math.cos(heading), reach = 1.8 + Math.max(0, speed) * 1.2;
      for (const s of all) {
        const { mesh, blob, attr } = s.p, a = mesh.instanceMatrix.array, b = blob?.instanceMatrix.array, anim = attr?.iAnim.array;
        for (let i = 0; i < mesh.count; i++) {
          const k = i * 16, bx = a[k + 12], bz = a[k + 14], dx = bx - x, dz = bz - z, held = s.x[i] || s.z[i];
          if ((Math.abs(dx) > 18 || Math.abs(dz) > 18) && !held) continue;
          if (!a[k + 5] || Math.abs(a[k + 13] - y) > 1.2) { s.x[i] = s.z[i] = 0; continue; }
          const ox = s.x[i], oz = s.z[i], sits = anim && anim[i * 4 + 2] > .5; let tx = 0, tz = 0;
          if (!sits) {
            const along = dx * sn + dz * cs, lat = dx * cs - dz * sn, w = along > -.8 ? wide : Math.min(wide, .8);
            if (along > -back && along < reach && Math.abs(lat) < w) {
              if (!s.side[i]) { const q = lat < 0 ? -1 : 1; s.side[i] = [q, -q, q * .68, -q * .68].find((side) => Math.abs(side * w) > Math.abs(lat) * Math.sign(side) * q && free(bx + cs * (side * w - lat), bz - sn * (side * w - lat), bx, bz)) || 2; } // 2: no room at all
              if (s.side[i] !== 2) { tx = cs * (s.side[i] * w - lat); tz = -sn * (s.side[i] * w - lat); }
            } else if (Math.hypot(ox, oz) < .05) s.side[i] = 0;
            const ex = tx - ox, ez = tz - oz, e = Math.hypot(ex, ez), go = Math.min(e, dt * (tx || tz ? 2.4 + speed * .25 : 1));
            if (e > 1e-4) { s.x[i] += ex / e * go; s.z[i] += ez / e * go; } else { s.x[i] = tx; s.z[i] = tz; }
            // never inside you, even when they walk up from the side
            const px = bx + s.x[i] - x, pz = bz + s.z[i] - z, d = Math.hypot(px, pz) || .01; if (d < .6) { s.x[i] += px / d * .6 - px; s.z[i] += pz / d * .6 - pz; }
            const pace = dt > 0 ? Math.hypot(s.x[i] - ox, s.z[i] - oz) / dt : 0;
            if (anim && pace > .3) { s.walk[i] += Math.min(pace, 3) * 4.4 * dt; if (anim[i * 4 + 1] < .3) { anim[i * 4] = s.walk[i]; anim[i * 4 + 1] = .5; } }
          }
          a[k + 12] += s.x[i]; a[k + 14] += s.z[i]; if (b) { b[k + 12] += s.x[i]; b[k + 14] += s.z[i]; }
          if (anim && Math.abs(a[k + 12] - x) < 4 && Math.abs(a[k + 14] - z) < 4) close.push(a[k + 12], a[k + 14]);
        }
      }
    },
    /** Would moving to (x, z) bring you closer than r to somebody? */
    at(x, z, r, from) {
      for (let i = 0; i < close.length; i += 2) { const d = Math.hypot(close[i] - x, close[i + 1] - z); if (d < r + .24 && d < Math.hypot(close[i] - from.x, close[i + 1] - from.z)) return true; }
      return false;
    },
  };
}

/** Trains are solid: how far to move, sideways to the train, so that neither end of the bike is inside a carriage. */
export function trainPush(trains) {
  const inv = new THREE.Matrix4(), p = new THREE.Vector3();
  return (points, out) => {
    let best = 0;
    for (const t of trains) for (const m of t.model.modules) {
      const e = m.matrixWorld.elements; if (Math.abs(e[12] - points[0]) > 8 || Math.abs(e[14] - points[1]) > 8) continue;
      inv.copy(m.matrixWorld).invert();
      for (let i = 0; i < points.length; i += 2) { p.set(points[i], 0, points[i + 1]).applyMatrix4(inv); const deep = 1.33 + .34 - Math.abs(p.x); if (Math.abs(p.z) > 3.9 || deep <= best) continue; best = deep; const s = p.x < 0 ? -1 : 1; out.x = e[0] * s * deep; out.z = e[2] * s * deep; }
    }
    return best > 0;
  };
}

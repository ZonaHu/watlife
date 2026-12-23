import {msg} from '../locale.js';
import * as THREE from 'three';
import { Kit, sign, canvasTex, glassMaterial, frame as kframe } from '../detail/kit.js';
import { People, looksVersion } from '../detail/people.js';
import { mulberry32, pointInPoly, signedArea, Path } from '../util.js';

// Walk-in interiors of two real buildings, the Davis Centre (DC) and Engineering 7 (E7, now the Pearl Sullivan
// Engineering Building), drawn as cut-away floors you can step through one at a time.
//
// What is real (public/indoor.json, built from OpenStreetMap by tools/build_indoor.py):
//   DC  ground floor: every mapped room outline, door, corridor, stair, elevator, Tim Hortons, the library desks,
//       study rooms, lecture halls 1350/1351, 1301 Fishbowl, 1302 Colloquium, entrances; which parts of the
//       building have a 2nd/3rd floor (OSM building parts); the atrium skylights (glass round-roof parts).
//   E7  the outline, entrances, C&D and RidgidWare points, the AED by the elevators (the core), the E6 bridge.
// From the university's public pages (README lists them): DC floors B/1/2/3, the library's two levels, which
//   bridges leave from which floor; E7's seven storeys, the atrium beside E5 with red stairs, and the room numbers
//   and seat counts on each floor.
// Everything else (furniture, where each E7 room sits on its floor, the upper-floor offices in DC) is set dressing.

const OX = { DC: 3000, E7: 3600 }, OZ = 420;
const CUT = 1.7; // cut-away wall height
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ small geometry helpers
const cen = (p) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
const inside = (p, x, z) => pointInPoly(x, z, p);
const bbox = (p) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, x1, z0, z1 }; };
const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const distLine = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distSeg(x, z, pts[i], pts[i + 1])); return d; };
const distPoly = (x, z, p) => { let d = 1e9; for (let i = 0; i < p.length; i++) d = Math.min(d, distSeg(x, z, p[i], p[(i + 1) % p.length])); return d; };
/** A point well inside the polygon (its centroid if that is inside, else the deepest of a coarse grid). */
function anchor(p) {
  const c = cen(p);
  if (inside(p, c[0], c[1]) && distPoly(c[0], c[1], p) > 1) return c;
  const b = bbox(p);
  let best = c, bd = -1;
  for (let x = b.x0; x <= b.x1; x += (b.x1 - b.x0) / 12 || 1) for (let z = b.z0; z <= b.z1; z += (b.z1 - b.z0) / 12 || 1) {
    if (!inside(p, x, z)) continue;
    const d = distPoly(x, z, p);
    if (d > bd) { bd = d; best = [x, z]; }
  }
  return best;
}
/** Clip polygon p to the half-plane where (x - a) · n >= 0 (Sutherland–Hodgman). */
function clipHalf(p, a, n) {
  const f = (q) => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1];
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const A = p[i], B = p[(i + 1) % p.length], fa = f(A), fb = f(B);
    if (fa >= 0) out.push(A);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
  }
  return out;
}
/** Convex hull (monotone chain). */
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const unflat = (f) => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
/** Direction of the longest run of edges (mod 90°), so the building can be turned square to the camera. */
function mainAngle(p) {
  const bins = new Float64Array(90);
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    d = ((d % 90) + 90) % 90;
    bins[Math.floor(d) % 90] += l;
  }
  let bi = 0;
  for (let i = 0; i < 90; i++) if (bins[i] + bins[(i + 1) % 90] > bins[bi] + bins[(bi + 1) % 90]) bi = i;
  return ((bi + 1) * Math.PI) / 180;
}

// ------------------------------------------------------------------ the builder for one cut-away floor
function floorBuilder(glow, roomMaterial, rnd) {
  const pick = (a) => a[(rnd() * a.length) | 0];
  return function build(spec) {
    const g = new THREE.Group();
    const kW = new Kit(), kF = new Kit(), kM = new Kit(), kL = new Kit(), kG = new Kit();
    const seats = [], walks = [], signs = [];
    const { slabs, voids = [], rooms = [], lines = [], zones = [], points = [], doors = [], exits = [] } = spec;
    const all = slabs.flat();
    const B = bbox(all);
    const onSlab = (x, z) => slabs.some((p) => inside(p, x, z)) && !voids.some((p) => inside(p, x, z));
    const inRoom = (x, z) => rooms.find((r) => r.walls !== false && inside(r.poly, x, z));
    const nearLine = (x, z, d) => lines.some((l) => distLine(x, z, l.pts) < d);
    const busy = []; // [x, z, r] spots already used by something
    const free = (x, z, r) => !busy.some(([a, b, rr]) => Math.hypot(x - a, z - b) < r + rr);
    const pb = (kit, w, h, d, p, y, c, ry = 0) => kit.box(w, h, d, p[0], y, p[1], c, ry);
    const at = (x, z, hd, f = 0, r = 0) => [x + Math.sin(hd) * f + Math.cos(hd) * r, z + Math.cos(hd) * f - Math.sin(hd) * r];

    // ---- floor texture: room colours, corridor runners, room numbers
    const PX = Math.min(14, 2600 / Math.max(B.x1 - B.x0, B.z1 - B.z0));
    const TW = Math.ceil((B.x1 - B.x0) * PX), TH = Math.ceil((B.z1 - B.z0) * PX);
    const FILL = { lecture: '#5b4a3c', seminar: '#55606b', study: '#4f6a5e', wc: '#c9ccc8', stairs: '#8b8478', lift: '#6d7176', store: '#77736b', office: '#7a6f60', lab: '#6a7480', desk: '#6a5a4a', corr: '#a59c8b', open: '#a59c8b', cafe: '#7c6a58', hall: '#b3a993', shop: '#6b6158', core: '#8d8a83' };
    const tex = canvasTex(TW, TH, (c) => {
      c.clearRect(0, 0, TW, TH); // outside the slabs stays transparent: the floor is one quad cut by alpha
      const path = (p) => { c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo : c.moveTo).call(c, (x - B.x0) * PX, (z - B.z0) * PX)); c.closePath(); };
      for (const s of slabs) { path(s); c.fillStyle = spec.base || '#a8a08f'; c.fill(); }
      for (const zn of zones) { path(zn.poly); c.fillStyle = zn.kind === 'library' ? '#6b5d4d' : zn.kind === 'hall' ? '#b8ad95' : '#a19a8a'; c.fill(); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const l of lines) {
        if (l.k === 'steps') continue;
        c.strokeStyle = 'rgba(120,96,70,0.55)'; c.lineWidth = 2.4 * PX; c.beginPath();
        l.pts.forEach(([x, z], i) => (i ? c.lineTo : c.moveTo).call(c, (x - B.x0) * PX, (z - B.z0) * PX)); c.stroke();
      }
      for (const r of rooms) { path(r.poly); c.fillStyle = r.fill || FILL[r.type] || '#7a6f60'; c.fill(); }
      // carpet speckle so big floors do not look flat
      c.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < TW * TH * 0.02; i++) { c.globalAlpha = 0.08; c.fillStyle = rnd() < 0.5 ? '#000' : '#fff'; c.fillRect(rnd() * TW, rnd() * TH, 1.5, 1.5); }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const r of rooms) {
        if (!r.label) continue;
        const [x, z] = r.at || anchor(r.poly), sz = Math.max(0.9, Math.min(r.big ? 2.4 : 1.5, Math.sqrt(Math.abs(signedArea(r.poly))) / 4)) * PX;
        c.font = `700 ${sz}px "Helvetica Neue", Arial, "PingFang SC", sans-serif`;
        c.lineWidth = sz * 0.22; c.strokeStyle = 'rgba(20,18,16,0.75)'; c.fillStyle = '#f6f1e6';
        const ls = r.label.split('\n');
        ls.forEach((t, i) => { const y = (z - B.z0) * PX + (i - (ls.length - 1) / 2) * sz * 1.15; c.strokeText(t, (x - B.x0) * PX, y); c.fillText(t, (x - B.x0) * PX, y); });
      }
      for (const t of spec.texts || []) {
        const sz = (t.size || 2) * PX;
        c.font = `700 ${sz}px "Helvetica Neue", Arial, "PingFang SC", sans-serif`;
        c.lineWidth = sz * 0.2; c.strokeStyle = 'rgba(20,18,16,0.7)'; c.fillStyle = t.color || '#ffe7b0';
        c.strokeText(t.t, (t.x - B.x0) * PX, (t.z - B.z0) * PX); c.fillText(t.t, (t.x - B.x0) * PX, (t.z - B.z0) * PX);
      }
      // voids (the atrium seen from an upper floor) are cut out of the floor
      c.globalCompositeOperation = 'destination-out';
      for (const v of voids) { path(v); c.fillStyle = '#000'; c.fill(); }
      c.globalCompositeOperation = 'source-over';
    });
    tex.anisotropy = 8;
    {
      const geo = new THREE.PlaneGeometry(B.x1 - B.x0, B.z1 - B.z0).rotateX(-Math.PI / 2);
      geo.translate((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2);
      const fl = new THREE.Mesh(geo, roomMaterial(glow, { vertexColors: false, map: tex, roughness: 0.82, alphaTest: 0.5 }));
      fl.receiveShadow = true;
      g.add(fl);
    }
    // a pale haze a little under each void, so the opening reads as a tall atrium rather than a black hole
    // (only for a deep atrium, E7's seven storeys: in DC the floor below shows through the opening)
    for (const v of spec.voidLabel ? voids.slice(0, 1) : []) {
      const vb = bbox(v), VW = Math.max(8, Math.ceil((vb.x1 - vb.x0) * PX)), VH = Math.max(8, Math.ceil((vb.z1 - vb.z0) * PX));
      const ht = canvasTex(VW, VH, (c) => {
        c.clearRect(0, 0, VW, VH);
        c.beginPath(); v.forEach(([x, z], i) => (i ? c.lineTo : c.moveTo).call(c, (x - vb.x0) * PX, (z - vb.z0) * PX)); c.closePath();
        const gr = c.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#d9e4e8'); gr.addColorStop(1, '#b9c7cc');
        c.fillStyle = gr; c.fill();
        if (VW > 160 && VH > 40) {
          const sz = Math.min(VH * 0.22, 2.2 * PX);
          c.font = `700 ${sz}px "Helvetica Neue", Arial, "PingFang SC", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = 'rgba(60,78,86,0.75)'; c.fillText(spec.voidLabel, VW / 2, VH / 2);
        }
      });
      const hg = new THREE.PlaneGeometry(vb.x1 - vb.x0, vb.z1 - vb.z0).rotateX(-Math.PI / 2);
      hg.translate((vb.x0 + vb.x1) / 2, -1.4, (vb.z0 + vb.z1) / 2);
      const hz = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: ht, transparent: true, opacity: 0.55, depthWrite: false }));
      hz.renderOrder = 1;
      g.add(hz);
    }

    // ---- walls
    const seg = (a, b, h, c, t = 0.16, y0 = 0, kit = kW) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.05) return;
      kit.box(L + t * 0.5, h, t, (a[0] + b[0]) / 2, y0 + h / 2, (a[1] + b[1]) / 2, c, Math.atan2(-dz, dx));
    };
    /** A wall from a to b with gaps where doors are. */
    const wall = (a, b, h, c, gaps, t, glass) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.2) return;
      const cut = [];
      for (const d of gaps) {
        if (distSeg(d[0], d[1], a, b) > 0.6) continue;
        const s = ((d[0] - a[0]) * dx + (d[1] - a[1]) * dz) / L;
        cut.push([s - (d[2] || 0.55), s + (d[2] || 0.55)]);
      }
      cut.sort((p, q) => p[0] - q[0]);
      let s0 = 0;
      const piece = (s1, s2) => {
        if (s2 - s1 < 0.08) return;
        const p = [a[0] + (dx * s1) / L, a[1] + (dz * s1) / L], q = [a[0] + (dx * s2) / L, a[1] + (dz * s2) / L];
        if (glass) { seg(p, q, h, '#cfe3ea', 0.05, 0, kG); seg(p, q, 0.06, '#3a3f47', 0.08, h - 0.03, kM); seg(p, q, 0.1, '#3a3f47', 0.1, 0, kM); }
        else { seg(p, q, h, c, t); seg(p, q, 0.04, '#3b352f', t + 0.02, h); }
      };
      for (const [c0, c1] of cut) { piece(s0, Math.max(s0, c0)); s0 = Math.max(s0, c1); }
      piece(s0, L);
    };
    const seen = new Set();
    const key = (a, b) => { const k1 = `${Math.round(a[0] * 2)},${Math.round(a[1] * 2)}`, k2 = `${Math.round(b[0] * 2)},${Math.round(b[1] * 2)}`; return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
    const gaps = doors.concat(exits.map((e) => [e[0], e[1], 1.1]));
    // outside walls: edges with the slab on one side only; glass above the sill
    for (const s of slabs) for (let i = 0; i < s.length; i++) {
      const a = s[i], b = s[(i + 1) % s.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -dz / L * 0.5, nz = dx / L * 0.5;
      if (onSlab(mx + nx, mz + nz) && onSlab(mx - nx, mz - nz)) continue;
      seen.add(key(a, b));
      wall(a, b, 0.9, spec.outer || '#8d867a', gaps, 0.3);
      for (let k = 0; k < Math.ceil(L / 3); k++) {
        const t0 = k / Math.ceil(L / 3), t1 = (k + 1) / Math.ceil(L / 3);
        const p = [a[0] + dx * t0, a[1] + dz * t0], q = [a[0] + dx * t1, a[1] + dz * t1];
        if (gaps.some((d) => distSeg(d[0], d[1], p, q) < 0.8)) continue;
        seg(p, q, CUT - 0.9, '#bcd6de', 0.04, 0.9, kG);
        seg(p, p, CUT - 0.9, '#3a3f47', 0.09, 0.9, kM);
      }
      seg(a, b, 0.05, '#3a3f47', 0.32, CUT, kM);
    }
    // the slab edge: a dark band under each floor, so stacked floors read as floors
    for (const s of slabs) for (let i = 0; i < s.length; i++) seg(s[i], s[(i + 1) % s.length], 0.32, '#3d3a36', 0.3, -0.34);
    // railings round the voids (atrium) on upper floors
    for (const v of voids) for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length];
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (!slabs.some((s) => inside(s, mx, mz) || distPoly(mx, mz, s) < 0.4)) continue;
      seg(a, b, 1.0, '#cfe3ea', 0.04, 0.05, kG); seg(a, b, 0.06, spec.rail || '#3a3f47', 0.09, 1.07, kM);
      seg(a, b, 0.32, '#e3ded3', 0.3, -0.34);
    }
    for (const r of rooms) {
      if (r.walls === false) continue;
      const h = r.wallH || CUT;
      for (let i = 0; i < r.poly.length; i++) {
        const a = r.poly[i], b = r.poly[(i + 1) % r.poly.length], k = key(a, b);
        if (seen.has(k)) continue;
        seen.add(k);
        wall(a, b, h, r.wallC || '#ddd6c8', r.doors || gaps, 0.14, r.glass);
      }
      if (r.door) { // a doorway cut into a generated room: mark it with a frame
        const [x, z, hd] = r.door;
        kM.box(1.1, 0.06, 0.2, x, 2.08, z, '#3a3f47', hd);
      }
    }
    for (const l of spec.walls || []) for (let i = 0; i < l.pts.length - 1; i++) wall(l.pts[i], l.pts[i + 1], CUT, '#ddd6c8', [], 0.14, l.glass);

    // ---- furniture
    const chair = (x, z, hd, c = '#2f4a6a', P = kF) => {
      P.box(0.44, 0.06, 0.44, x, 0.45, z, c, hd);
      const [bx, bz] = at(x, z, hd, -0.22);
      P.box(0.44, 0.46, 0.06, bx, 0.7, bz, c, hd);
      kM.box(0.04, 0.42, 0.04, x, 0.21, z, '#2a2d33');
      return { x, y: 0.12, z, hd, sit: 1 };
    };
    const deskSeat = (x, z, hd, o = {}) => { // desk in front of (x, z) for someone facing hd
      const [dx, dz] = at(x, z, hd, 0.55);
      kF.box(o.w || 1.2, 0.05, 0.62, dx, 0.74, dz, o.top || '#b99a6d', hd);
      pb(kM, 0.05, 0.72, 0.05, at(dx, dz, hd, 0, -0.5), 0.36, '#3a3f47');
      pb(kM, 0.05, 0.72, 0.05, at(dx, dz, hd, 0, 0.5), 0.36, '#3a3f47');
      if (o.screen) { const [sx, sz] = at(x, z, hd, 0.78); kF.box(0.52, 0.34, 0.04, sx, 1.02, sz, '#1b1f24', hd); pb(kL, 0.46, 0.28, 0.01, at(sx, sz, hd, -0.025), 1.02, '#cfe3ff', hd); }
      else if (rnd() < 0.5) pb(kF, 0.32, 0.02, 0.22, at(x, z, hd, 0.45), 0.78, '#9aa1a8', hd);
      const s = chair(x, z, hd, o.chair);
      s.desk=true;s.typing=!!o.screen;
      return s;
    };
    const plant = (x, z) => { kF.box(0.8, 0.5, 0.8, x, 0.25, z, '#6f6a62'); kF.add(new THREE.IcosahedronGeometry(0.55, 1), pick(['#3f7a4a', '#4d8f57', '#2f6b3f']), x, 1.0, z); };
    /** Points on a grid inside polygon p (spacing sx by sz, aligned to the floor axes), each clear of the walls by m. */
    const grid = (p, sx, sz, m, phase = 0.5) => {
      const b = bbox(p), out = [];
      for (let x = b.x0 + m + sx * phase; x < b.x1 - m + 1e-6; x += sx) for (let z = b.z0 + m + sz * phase; z < b.z1 - m + 1e-6; z += sz) {
        if (inside(p, x, z) && distPoly(x, z, p) >= m) out.push([x, z]);
      }
      return out;
    };
    /** Seating that faces a front point: tiered rows (lecture) or flat rows (seminar). */
    const rows = (r, front, tier, desk) => {
      const p = r.poly, [cx, cz] = anchor(p);
      const fx = front[0], fz = front[1];
      const dir = Math.atan2(cx - fx, cz - fz); // from the stage into the room
      const stage = 2.6;
      const [sx, sz] = at(fx, fz, dir, stage * 0.5);
      for (let w = -7; w <= 7; w += 1.4) { const [x, z] = at(sx, sz, dir, 0, w); if (inside(p, x, z) && distPoly(x, z, p) > 0.4) kF.box(1.45, 0.22, stage, x, 0.11, z, '#6b5a45', dir); }
      const [lx, lz] = at(fx, fz, dir, stage * 0.6, 1.6);
      if (inside(p, lx, lz)) kF.box(0.9, 1.1, 0.55, lx, 0.55, lz, '#4a3a2c', dir);
      const [bx, bz] = at(fx, fz, dir, 0.25);
      if (inside(p, bx, bz)) { kF.box(Math.min(9, r.wide || 7), 2.2, 0.08, bx, CUT * 0.5 + 0.9, bz, '#15181c', dir); pb(kL, Math.min(8.4, (r.wide || 7) - 0.6), 1.9, 0.02, at(bx, bz, dir, 0.05), CUT * 0.5 + 0.9, '#dfe9f5', dir); }
      const R0 = stage + 2.2;
      let placed = 0;
      for (let k = 0; k < 40 && placed < (r.cap || 1e9); k++) {
        const R = R0 + k * (desk ? 1.2 : 0.95), y = tier ? Math.min(2.6, k * 0.17) : 0;
        let any = false;
        const n = Math.ceil((R * Math.PI) / 0.62);
        for (let i = -n; i <= n; i++) {
          const a = (i * 0.62) / R;
          if (Math.abs(a) > 1.25) continue;
          const x = fx + Math.sin(dir + a) * R, z = fz + Math.cos(dir + a) * R;
          if (!inside(p, x, z) || distPoly(x, z, p) < 0.75) continue;
          if (placed >= (r.cap || 1e9)) break;
          any = true; placed++;
          const hd = Math.atan2(fx - x, fz - z);
          if (tier && y > 0) pb(kF, 0.66, y, 0.98, at(x, z, hd, -0.05), y / 2, '#4a4f5a', hd);
          if (desk) pb(kF, 0.62, 0.04, 0.4, at(x, z, hd, 0.42), y + 0.72, '#b39a74', hd);
          kF.box(0.5, 0.07, 0.48, x, y + 0.45, z, r.seat || '#2f4a6a', hd);
          pb(kF, 0.5, 0.5, 0.06, at(x, z, hd, -0.25), y + 0.72, r.seat || '#2f4a6a', hd);
          seats.push({ x, y: y + 0.12, z, hd, sit: 1, lift: 0.12, room: r.ref, row: k });
        }
        if (!any && k > 3) break;
      }
    };
    const furnish = (r) => {
      const p = r.poly, [cx, cz] = anchor(p), area = Math.abs(signedArea(p));
      busy.push([cx, cz, Math.sqrt(area) * 0.45]);
      switch (r.type) {
        case 'lecture': rows(r, r.front || frontOf(r), true, true); break;
        case 'seminar': rows(r, r.front || frontOf(r), false, !!r.desks); break;
        case 'study': {
          if (area < 40) {
            const L = Math.min(2.4, Math.sqrt(area) * 0.6);
            kF.box(L, 0.05, 1.0, cx, 0.74, cz, '#c9b48f'); kM.box(0.08, 0.72, 0.08, cx, 0.36, cz, '#3a3f47');
            for (const e of [-1, 1]) for (const u of [-L / 3, L / 3]) { const x = cx + u, z = cz + e * 0.85; if (inside(p, x, z)) seats.push(chair(x, z, e > 0 ? Math.PI : 0)); }
          } else for (const [x, z] of grid(p, 2.6, 2.2, 1.0)) seats.push(deskSeat(x, z, 0, { top: '#c9b48f' }));
          break;
        }
        case 'office': case 'lab': {
          const lab = r.type === 'lab';
          for (const [x, z] of grid(p, lab ? 2.2 : 2.8, 2.4, 1.0)) if (rnd() < (lab ? 0.9 : 0.7)) seats.push(deskSeat(x, z, r.face ?? 0, { screen: lab || rnd() < 0.5, top: lab ? '#e4e2dc' : '#b99a6d' }));
          if (!lab && area < 60) kF.box(0.4, 1.8, 1.6, cx, 0.9, cz, '#6b5a45');
          break;
        }
        case 'wc': {
          const b = bbox(p);
          for (let x = b.x0 + 1.0; x < b.x1 - 0.8; x += 1.0) { const z = b.z0 + 0.9; if (inside(p, x, z)) { kW.box(0.05, 1.8, 1.4, x + 0.48, 0.95, z, '#e9e6de'); kF.box(0.4, 0.4, 0.6, x, 0.2, z - 0.3, '#f4f4f0'); } }
          break;
        }
        case 'stairs': stairs(r); break;
        case 'lift': {
          kM.box(Math.min(2.2, Math.sqrt(area) * 0.8), 2.3, 0.1, cx, 1.15, cz, '#9aa1a8');
          kL.box(0.12, 0.12, 0.05, cx + 0.9, 1.2, cz + 0.08, '#ffd27a');
          break;
        }
        case 'store': for (const [x, z] of grid(p, 1.6, 1.6, 0.6)) if (rnd() < 0.5) kF.box(0.9, 1.0 + rnd(), 0.6, x, 0.6, z, pick(['#8c8273', '#6f6a62', '#9a8f7c']));
          break;
        case 'desk': kF.box(Math.min(5, Math.sqrt(area) * 0.6), 1.05, 0.7, cx, 0.52, cz, '#6b4a34'); seats.push(chair(cx, cz - 0.9, 0)); break;
        default: break;
      }
    };
    function frontOf(r) { // the stage goes against the wall nearest the room's equipment/prep room, else the longest wall
      const p = r.poly;
      if (r.toward) { let best = p[0], bd = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(m[0] - r.toward[0], m[1] - r.toward[1]); if (d < bd) { bd = d; best = m; } } return best; }
      let best = p[0], bl = 0;
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } }
      return best;
    }
    function stairs(r) { // a straight flight along the room's long side, rising to the cut
      const p = r.poly;
      let bi = 0, bl = 0;
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; bi = i; } }
      const a = p[bi], b = p[(bi + 1) % p.length], [cx, cz] = anchor(p);
      const ux = (b[0] - a[0]) / bl, uz = (b[1] - a[1]) / bl;
      const L = Math.min(bl - 1, 6), n = 12, hd = Math.atan2(ux, uz);
      for (let i = 0; i < n; i++) {
        const t = -L / 2 + (i + 0.5) * (L / n), x = cx + ux * t, z = cz + uz * t;
        kF.box(Math.min(1.6, Math.sqrt(Math.abs(signedArea(p))) * 0.45), ((i + 1) * CUT) / n, L / n + 0.02, x, ((i + 1) * CUT) / n / 2, z, spec.stairC || '#8f887b', hd);
      }
    }
    for (const r of rooms) furnish(r);
    for (const zn of zones) zone(zn);
    function zone(zn) {
      const p = zn.poly;
      if (zn.kind === 'library') {
        for (const [x, z] of grid(p, 2.8, 2.6, 0.8)) {
          if (inRoom(x, z) || nearLine(x, z, 1.5) || !free(x, z, 1.4) || !onSlab(x, z)) continue;
          if (distPoly(x, z, slabs[0]) < 5 && zn.carrels !== false) { seats.push(deskSeat(x, z, Math.PI, { top: '#c9b48f', w: 1.0 })); continue; }
          kF.box(2.2, 1.9, 0.5, x, 0.95, z, '#6b5a45');
          for (const e of [-1, 1]) for (const y of [0.45, 0.95, 1.45]) kF.box(2.0, 0.36, 0.03, x, y, z + e * 0.26, pick(['#7a2b22', '#274a6d', '#3f6b45', '#8a6a2a', '#4a3a5e', '#8c8273']));
        }
      } else if (zn.kind === 'hall' || zn.kind === 'tables') {
        for (const [x, z] of grid(p, zn.step || 5.2, zn.step || 4.6, 1.4)) {
          if (inRoom(x, z) || nearLine(x, z, 1.8) || !free(x, z, 2.0) || !onSlab(x, z)) continue;
          const v = rnd();
          if (v < 0.7) {
            kF.box(1.9, 0.05, 0.9, x, 0.74, z, '#c9b48f');
            kM.box(0.08, 0.72, 0.08, x - 0.8, 0.36, z, '#3a3f47'); kM.box(0.08, 0.72, 0.08, x + 0.8, 0.36, z, '#3a3f47');
            for (const e of [-1, 1]) for (const u of [-0.5, 0.5]) seats.push(chair(x + u, z + e * 0.75, e > 0 ? Math.PI : 0, pick(['#30506e', '#7a2b22', '#3f6b45'])));
          } else if (v < 0.85) {
            const c = pick(['#30506e', '#7a2b22', '#3f6b45', '#4a3a5e']);
            for (const e of [-1, 1]) { kF.box(2.0, 0.4, 0.8, x, 0.2, z + e * 1.0, c); kF.box(2.0, 0.8, 0.22, x, 0.4, z + e * 1.38, c); for (const u of [-0.5, 0.5]) seats.push({ x: x + u, y: 0.08, z: z + e * 1.0, hd: e > 0 ? Math.PI : 0, sit: 1, lift: -0.32 }); }
            kF.box(1.2, 0.34, 0.7, x, 0.17, z, '#c9b48f');
          } else plant(x, z);
          busy.push([x, z, 1.6]);
        }
        if (zn.columns) for (const [x, z] of grid(p, zn.columns, 9.6, 2.5, 0)) if (!inRoom(x, z) && onSlab(x, z)) kF.cyl(0.36, CUT + 0.6, x, (CUT + 0.6) / 2, z, zn.colC || '#bf3a2b', 10);
      }
    }
    // mapped points: cafes, desks, vending, ATM, entrances...
    for (const q of points) {
      if (q.kind === 'redstair' || q.kind === 'bridge') { if (q.x != null) for (const e of [-6, 6]) busy.push([q.x - (q.f % 2 ? -6 : 6) + e, q.z, 5.5]); continue; }
      const { x, z } = q;
      let hd = q.hd;
      if (hd == null) { // face the nearest corridor
        let bd = 1e9, bx = x, bz = z + 1;
        for (const l of lines) for (const p of l.pts) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd && d > 1) { bd = d; bx = p[0]; bz = p[1]; } }
        hd = Math.atan2(bx - x, bz - z);
      }
      busy.push([x, z, q.r || 2.2]);
      if (q.kind === 'cafe') {
        const [ox, oz] = at(x, z, hd, 0);
        kF.box(4.2, 1.05, 0.7, ox, 0.525, oz, q.c || '#5a2a20', hd);
        kF.box(4.3, 0.06, 0.8, ox, 1.08, oz, '#d9d3c7', hd);
        const [bx, bz] = at(x, z, hd, -2.0);
        kW.box(4.4, CUT + 0.6, 0.3, bx, (CUT + 0.6) / 2, bz, '#3a322c', hd);
        pb(kF, 1.0, 1.3, 0.6, at(x, z, hd, -1.6, -1.2), 0.65, '#8f959c', hd);
        for (const lx of [-1.2, 0.6]) seats.push({ ...Object.fromEntries([['x', at(x, z, hd, -0.9, lx)[0]], ['z', at(x, z, hd, -0.9, lx)[1]]]), y: 0.05, hd, sit: 0, staff: 1 });
        for (let i = 0; i < 6; i++) { const [qx, qz] = at(x, z, hd, 1.1 + i * 0.75, 1.2 + Math.sin(i) * 0.2); seats.push({ x: qx, y: 0.05, z: qz, hd: hd + Math.PI, sit: 0, queue: 1 }); }
        signs.push(signAt(q.sign || q.n, x, z, hd, 0.5, CUT + 0.35, q.signBg || '#6b1d16', q.sub));
      } else if (q.kind === 'closed') {
        kF.box(4.0, 1.05, 0.7, x, 0.525, z, '#4a4a48', hd);
        pb(kM, 4.2, CUT + 0.4, 0.08, at(x, z, hd, -0.5), (CUT + 0.4) / 2, '#7d8288', hd);
        signs.push(signAt(q.sign || q.n, x, z, hd, 0.4, CUT + 0.35, '#3a3f47', q.sub));
      } else if (q.kind === 'vend') {
        kF.box(0.95, 1.85, 0.8, x, 0.925, z, q.c || '#2a5ea8', hd); pb(kL, 0.7, 1.1, 0.03, at(x, z, hd, 0.41), 1.15, '#ffffff', hd);
      } else if (q.kind === 'atm') {
        kF.box(0.7, 1.6, 0.6, x, 0.8, z, '#5b1f2a', hd);
      } else if (q.kind === 'fountain') {
        kM.box(0.6, 0.9, 0.4, x, 0.45, z, '#b8bec4', hd);
      } else if (q.kind === 'desk') {
        kF.box(3.2, 1.05, 0.8, x, 0.525, z, '#6b4a34', hd); kF.box(3.3, 0.05, 0.9, x, 1.08, z, '#d9d3c7', hd);
        const [sx, sz] = at(x, z, hd, -0.9); seats.push({ x: sx, y: 0.05, z: sz, hd, sit: 0, staff: 1 });
        if (q.n) signs.push(signAt(q.n, x, z, hd, -0.2, 2.25, '#20242a', q.sub));
      } else if (q.kind === 'lift') {
        kM.box(2.0, 2.3, 0.12, x, 1.15, z, '#9aa1a8', hd); pb(kF, 2.4, 2.5, 0.1, at(x, z, hd, -0.08), 1.25, '#5d6168', hd);
        pb(kL, 0.1, 0.16, 0.03, at(x, z, hd, 0.08, 1.2), 1.2, '#ffd27a', hd);
      } else if (q.kind === 'shop') {
        kF.box(3.0, 1.0, 0.6, x, 0.5, z, '#4f5a63', hd);
        for (let i = 0; i < 3; i++) pb(kF, 2.4, 1.9, 0.4, at(x, z, hd, -2.0 - i * 1.4), 0.95, '#5f6670', hd);
        seats.push({ ...{ x: at(x, z, hd, -0.7)[0], z: at(x, z, hd, -0.7)[1] }, y: 0.05, hd, sit: 0, staff: 1 });
        signs.push(signAt(q.n, x, z, hd, 0.3, CUT + 0.3, '#2c3a44', q.sub));
      } else if (q.kind === 'sign') {
        signs.push(signAt(q.n, x, z, hd, 0, q.y || CUT + 0.5, q.bg || '#20242a', q.sub, q.w));
      }
    }
    for (const e of exits) { kF.box(2.2, 0.02, 1.4, e[0], 0.02, e[1], '#2b2b2b'); }
    // a few benches and plants in the leftover open floor
    for (const [x, z] of grid(slabs[0], 9, 9, 3)) {
      if (rnd() > 0.25 || inRoom(x, z) || !onSlab(x, z) || !free(x, z, 3) || zones.some((zn) => inside(zn.poly, x, z))) continue;
      if (nearLine(x, z, 1.2) || !nearLine(x, z, 3.5)) continue;
      if (rnd() < 0.5) plant(x, z); else { kF.box(1.8, 0.45, 0.5, x, 0.225, z, '#6b5a45'); seats.push({ x, y: 0.08, z, hd: 0, sit: 1, lift: -0.37 }); }
    }
    for (const l of lines) if (l.k !== 'steps') { const pa = new Path(l.pts); if (pa.length > 6) walks.push(pa); }

    const walls = kW.mesh(roomMaterial(glow, { roughness: 0.95 }), false);
    walls.receiveShadow = true;
    g.add(walls, kF.mesh(roomMaterial(glow), true), kM.mesh(roomMaterial(glow, { roughness: 0.35, metalness: 0.8 }), true));
    g.add(new THREE.Mesh(kL.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    const gl = new THREE.Mesh(kG.build(), glassMaterial('#bcd6de', 0.24));
    gl.renderOrder = 2;
    g.add(gl, ...signs);
    return { group: g, seats: seats.filter((s) => !s.staff && !s.queue), staff: seats.filter((s) => s.staff), queue: seats.filter((s) => s.queue), walks, box: B };

    function signAt(text, x, z, hd, f, y, bg, sub, w) {
      const lines2 = [{ t: text, size: sub ? 0.56 : 0.8, weight: 800 }];
      if (sub) lines2.push({ t: sub, size: 0.32, color: '#d9dde2', weight: 500 });
      const W = w || Math.max(2.2, Math.min(6, text.length * 0.32 + 1));
      const m = sign(W, sub ? 0.8 : 0.55, lines2, { bg, px: 110, double: true });
      const [px, pz] = at(x, z, hd, f);
      m.position.set(px, y, pz);
      m.rotation.y = hd;
      return m;
    }
  };
}

// ------------------------------------------------------------------ DC
function planDC(b, T) {
  const L = (fl) => unflat(fl).map(([x, z]) => T(x, z));
  const outline = L(b.outline);
  const parts = b.parts.map((q) => ({ ...q, poly: L(q.p) }));
  const lvOf = (s) => String(s).split(';').map(Number);
  const has = (s, lv) => s !== '' && lvOf(s).includes(lv);
  const rooms0 = b.rooms.map((r) => ({ ...r, poly: L(r.p) }));
  const pts = b.points.map((q) => { const [x, z] = T(q.x, q.z); return { ...q, x, z }; });
  const lines = b.lines.map((l) => ({ ...l, pts: L(l.p) }));
  const doorsAt = (lv) => pts.filter((q) => (q.k.startsWith('door') || q.k === 'indoor=door') && q.k !== 'door=no' && (q.lv === '' ? lv === 0 : has(q.lv, lv))).map((q) => [q.x, q.z, 0.55]);
  const exitsAt = (lv) => pts.filter((q) => q.k.startsWith('entrance') && (q.lv === '' ? lv === 0 : has(q.lv, lv))).map((q) => [q.x, q.z]);
  const libPt = pts.find((q) => q.k === 'amenity=library');
  const atrium = rooms0.find((r) => r.k === 'area' && /atrium/i.test(r.n || ''));
  const skylit = parts.filter((q) => q.roof === 'round' && q.mat === 'glass');
  // the library: the area spanned by the rooms OSM gives it (15xx, study rooms, circulation, help desk)
  const libBits = rooms0.filter((r) => /^15/.test(r.ref || '') || /study|circulation|meeting/i.test(r.n || '')).map((r) => anchor(r.poly));
  for (const q of pts) if (q.k === 'amenity=library' || q.n === 'Library Help') libBits.push([q.x, q.z]);
  const libPart = libBits.length > 3 ? { poly: hull(libBits) } : null;
  const named = (r) => [r.ref ? `DC ${r.ref}` : '', r.n || ''].filter(Boolean).join(' ');
  const typeOf = (r) => {
    if (r.room === 'stairs') return ['stairs', msg("楼梯")];
    if (r.room === 'elevator') return ['lift', msg("电梯")];
    if (r.am === 'toilets') return ['wc', msg("洗手间")];
    if (r.room === 'lecture') return ['lecture', msg("{1}\n讲堂{2}", named(r), r.cap ? msg(" · OSM {1} 座", r.cap) : '')];
    if (r.ref === '1301') return ['seminar', msg("DC 1301\nFishbowl · 约 100 座")];
    if (r.room === 'conference') return ['seminar', `${named(r)}`];
    if (r.room === 'corridor' || r.k === 'corridor') return ['corr', r.ref ? '' : ''];
    if (r.room === 'equipment') return ['store', r.ref ? `DC ${r.ref}` : ''];
    if (/study|meeting/i.test(r.n || '')) return ['study', r.n.replace('Quiet Study Room', msg("安静学习室")).replace('Study Room', msg("学习室")).replace('Silent Study', msg("静音自习区")).replace('Meeting Room', msg("会议室"))];
    if (/circulation/i.test(r.n || '')) return ['desk', msg("借还书 Circulation")];
    if (/ICR/.test(r.n || '')) return ['lab', msg("DC {1}\nICR 演示室", r.ref)];
    if (r.ref) return [r.acc === 'private' ? 'office' : (Number(r.ref) % 3 ? 'office' : 'lab'), `DC ${r.ref}`];
    return [r.acc === 'private' ? 'store' : 'office', ''];
  };
  const floors = [];
  // ---- B: the library's lower level (its extent is illustrative: OSM maps only the stairs and lift down)
  if (libPart) {
    const slab = libPart.poly;
    const rooms = rooms0.filter((r) => r.k === 'room' && has(r.lv, -1)).map((r) => ({ poly: r.poly, type: r.room === 'elevator' ? 'lift' : 'stairs', label: r.room === 'elevator' ? msg("电梯") : msg("楼梯") }));
    floors.push({
      id: 'B', name: 'B', label: msg("B 层 · 图书馆下层(范围为示意)"), slabs: [slab], rooms, lines: [], points: [],
      zones: [{ poly: slab, kind: 'library' }, { poly: slab, kind: 'tables', step: 6.4 }],
      texts: [{ t: 'Davis Centre Library · Lower', ...xzOf(anchor(slab)), size: 2.2 }],
    });
  }
  // ---- 1: everything OSM maps
  {
    const libRooms = [];
    const rooms = [];
    for (const r of rooms0) {
      if (!(has(r.lv, 0) || (r.lv === '' && r.k === 'room'))) continue;
      if (r.k === 'area') continue;
      const [type, label] = typeOf(r);
      const room = { poly: r.poly, type, label, ref: r.ref, walls: type !== 'corr', glass: r.ref === '1301' || r.ref === '1302', cap: r.ref === '1301' ? 100 : +r.cap || 0 };
      if (type === 'lecture') {
        const eq = rooms0.find((q) => q.ref === r.ref + 'A');
        room.toward = eq ? anchor(eq.poly) : null; room.wallH = 2.9; room.big = true; room.wallC = '#cdbfa8';
      }
      if (r.ref === '1301') { room.front = anchor(r.poly); room.type = 'seminar'; room.big = true; room.fill = '#4d5b66'; }
      if (r.ref === '1302' || r.ref === '1304') room.big = true;
      if (libPart && type !== 'stairs' && type !== 'lift' && inside(libPart.poly, ...anchor(r.poly))) libRooms.push(room);
      rooms.push(room);
    }
    for (const w of lines.filter((l) => l.k === 'wall')) rooms.push({ poly: w.pts, type: 'corr', walls: false });
    const P = [];
    const cafe = pts.find((q) => q.k === 'amenity=cafe');
    if (cafe) P.push({ kind: 'cafe', x: cafe.x, z: cafe.z, n: 'Tim Hortons', sub: msg("咖啡 · 甜甜圈(OSM 位置)"), signBg: '#7a2018', c: '#7a2018' });
    const bytes = pts.find((q) => q.k === 'amenity=fast_food');
    if (bytes) P.push({ kind: bytes.acc === 'no' ? 'closed' : 'cafe', x: bytes.x, z: bytes.z, n: 'DC Bytes', sub: bytes.acc === 'no' ? msg("OSM 标为暂不开放(M4 施工)") : '' });
    for (const q of pts) {
      if (q.k === 'amenity=vending_machine') P.push({ kind: 'vend', x: q.x, z: q.z, c: /drinks/.test(q.v || '') ? '#b12a22' : '#2a5ea8', r: 1 });
      else if (q.k === 'amenity=atm') P.push({ kind: 'atm', x: q.x, z: q.z, r: 1 });
      else if (q.k === 'amenity=drinking_water') P.push({ kind: 'fountain', x: q.x, z: q.z, r: 0.8 });
      else if (q.k === 'amenity=reception_desk') P.push({ kind: 'desk', x: q.x, z: q.z, n: q.n === 'Library Help' ? 'Library Help' : q.n, sub: q.n === 'Library Help' ? msg("图书馆服务台") : msg("WUSA 服务台") });
      else if (q.k === 'highway=elevator' && has(q.lv, 0)) P.push({ kind: 'lift', x: q.x, z: q.z, r: 1.5 });
    }
    if (libPt) P.push({ kind: 'sign', x: libPt.x, z: libPt.z, n: 'Davis Centre Library', sub: msg("图书馆 · 主层 Main"), y: CUT + 1.1, bg: '#20242a', w: 5.4, r: 3 });
    const zones = [];
    if (libPart) zones.push({ poly: libPart.poly, kind: 'library' });
    if (atrium) zones.push({ poly: atrium.poly, kind: 'hall', columns: 9.6 });
    const ac = atrium ? anchor(atrium.poly) : null;
    floors.push({
      id: '1', name: '1', label: msg("1 楼 · 中庭、讲堂、图书馆(OSM 室内数据)"), slabs: [outline], rooms, zones, points: P,
      lines: lines.filter((l) => (has(l.lv, 0) || l.lv === '') && l.k !== 'wall' && !l.bridge), walls: lines.filter((l) => l.k === 'wall' && (l.lv === '0' || l.lv === '')).map((l) => ({ pts: l.pts, glass: l.mat === 'glass' })),
      doors: doorsAt(0), exits: exitsAt(0),
      texts: ac ? [{ t: msg("中庭 atrium"), x: ac[0], z: ac[1] + 6, size: 2.4 }] : [],
    });
  }
  // ---- 2, 3: which parts of the building go this high comes from OSM; the rooms on them are illustrative
  const BRIDGES = { 1: msg("2 楼天桥:EIT(2836D 旁)、C2、CIM · 去 MC 的天桥 2024 年已拆"), 2: msg("3 楼天桥:CIM · 去 M3 的天桥已拆(M4 施工)") };
  for (const lv of [1, 2]) {
    const slabs = parts.filter((q) => q.lv > lv && q.mh / 4 <= lv + 0.01).map((q) => q.poly);
    // open to the floors below: the atrium OSM maps, under the glass barrel roof
    const voids = atrium && skylit.some((q) => q.lv > lv) ? [atrium.poly] : [];
    if (!slabs.length) continue;
    const rooms = rooms0.filter((r) => r.k === 'room' && has(r.lv, lv) && (r.room === 'stairs' || r.room === 'elevator')).map((r) => ({ poly: r.poly, type: r.room === 'stairs' ? 'stairs' : 'lift', label: r.room === 'stairs' ? msg("楼梯") : msg("电梯") }));
    const mapped = lines.filter((l) => has(l.lv, lv) && l.k !== 'wall' && l.k !== 'steps');
    floors.push({
      id: String(lv + 1), name: String(lv + 1), label: msg("{1} 楼 · 办公室和实验室(房间布置为示意)", lv + 1), slabs, voids, mapped, rooms,
      points: pts.filter((q) => q.k === 'highway=elevator' && has(q.lv, lv)).map((q) => ({ kind: 'lift', x: q.x, z: q.z, r: 1.5 })),
      lines: mapped, doors: [], exits: [], offices: true, note: BRIDGES[lv],
    });
  }
  return { outline, floors, ground: 1 };
  function xzOf(p) { return { x: p[0], z: p[1] }; }
}

// ------------------------------------------------------------------ E7
function planE7(b, T, world) {
  const L = (fl) => unflat(fl).map(([x, z]) => T(x, z));
  const full = L(b.outline);
  const pts = b.points.map((q) => { const [x, z] = T(q.x, q.z); return { ...q, x, z }; });
  // OSM's outline carries the E6 bridge as a thin spike: the floor plates are the main block only
  const FB = bbox(full);
  const widthAt = (z) => { const xs = []; for (let i = 0; i < full.length; i++) { const a = full[i], c = full[(i + 1) % full.length]; if ((a[1] > z) !== (c[1] > z)) xs.push(a[0] + ((z - a[1]) * (c[0] - a[0])) / (c[1] - a[1])); } return xs.length ? Math.max(...xs) - Math.min(...xs) : 0; };
  let zCut = FB.z0;
  for (let z = FB.z0 + 0.25; z < FB.z1; z += 0.5) if (widthAt(z) > 0.5 * (FB.x1 - FB.x0)) zCut = z + 0.25;
  const outline = clipHalf(full, [0, zCut], [0, -1]);
  const B = bbox(outline);
  // after the turn in buildReal the side facing E5 (the atrium side) is the back, -z
  const ATR = 9.5;
  const zA = B.z0 + ATR + 0.01;
  const atrium = clipHalf(outline, [0, zA], [0, -1]);
  const body = clipHalf(outline, [0, zA], [0, 1]);
  const bb = bbox(body);
  // two corridors: rooms along the atrium side and the outer side, the core and labs in the band between
  const RD = Math.min(12, (bb.z1 - zA) * 0.28), zMid = (zA + bb.z1) / 2;
  const c1 = zA + RD + 1.5, c2 = bb.z1 - RD - 1.5;
  const aed = pts.find((q) => q.k === 'emergency=defibrillator');
  const coreX = aed ? aed.x : (bb.x0 + bb.x1) / 2;
  // which end is north (world): numbers 3xx sit at that end, 4xx at the other (positions illustrative)
  const north = world(bb.x0, zMid)[1] < world(bb.x1, zMid)[1] ? -1 : 1;
  const nx0 = north < 0 ? bb.x0 : bb.x1;
  /** x extents of the usable floor in a row (between z0 and z1), shrunk where the slanted ends cut in. */
  const rowSpan = (z0, z1) => {
    let lo = bb.x0, hi = bb.x1;
    while (lo < hi && !(inside(body, lo + 0.6, z0 + 0.3) && inside(body, lo + 0.6, z1 - 0.3))) lo += 0.5;
    while (hi > lo && !(inside(body, hi - 0.6, z0 + 0.3) && inside(body, hi - 0.6, z1 - 0.3))) hi -= 0.5;
    return [lo + 0.3, hi - 0.3];
  };
  const back = [zA + 0.2, c1 - 1.3], front = [c2 + 1.3, bb.z1 - 0.2], midB = [c1 + 1.3, c2 - 1.3];
  const ROOMS = {
    1: [
      { ref: '1339', n: 'RoboHub', sub: msg("两层高的玻璃机器人测试场"), zone: 'n', row: 'b', len: 18, type: 'robo', glass: true },
      { ref: '1327', n: 'Outreach', sub: msg("26 座"), zone: 'n', row: 'f', len: 9, type: 'seminar', desks: true },
      { ref: '1331', n: 'Outreach', sub: msg("26 座"), zone: 'n', row: 'f', len: 9, type: 'seminar', desks: true },
      { ref: '1427', n: 'Ideas Clinic', sub: msg("250 座"), zone: 's', row: 'f', len: 26, type: 'lab' },
      { ref: '1419', n: 'RidgidWare', sub: msg("EngSoc 工具零件店"), zone: 's', row: 'm', len: 8, type: 'shop' },
    ],
    2: [
      { ref: '1339', n: msg("RoboHub 上空"), zone: 'n', row: 'b', len: 18, type: 'void' },
      { ref: '2317', n: msg("Conrad 讲室"), sub: msg("65 座"), zone: 'n', row: 'f', len: 12, type: 'seminar', desks: true },
      { ref: '2324', n: msg("MBET 教室"), sub: msg("32 座"), zone: 'n', row: 'f', len: 8, type: 'seminar', desks: true },
      { ref: '2328', n: msg("MBET 教室"), sub: msg("32 座"), zone: 'n', row: 'f', len: 8, type: 'seminar', desks: true },
      { ref: '2342–2352', n: msg("讨论室"), sub: msg("6–8 人"), zone: 'n', row: 'b', len: 10, type: 'pods' },
      { ref: '2357', n: 'Conrad Hub', zone: 'n', row: 'b', len: 6, type: 'office' },
      { ref: '2409', n: 'Ideas Clinic', sub: msg("108 座"), zone: 's', row: 'f', len: 16, type: 'lab' },
      { ref: '', n: 'Pitch Space', sub: msg("75 座"), zone: 's', row: 'f', len: 10, type: 'seminar' },
      { ref: '2454–2464', n: msg("讨论室"), sub: msg("6–8 人"), zone: 's', row: 'b', len: 10, type: 'pods' },
      { ref: '', n: 'Event Space', sub: msg("剧场式 300 座"), zone: 's', row: 'b', len: 14, type: 'seminar' },
    ],
    3: [
      { ref: '3343', n: msg("教室"), sub: msg("123 座 · MME"), zone: 'n', row: 'f', len: 14, type: 'lecture' },
      { ref: '3353', n: msg("教室"), sub: msg("123 座 · MME"), zone: 'n', row: 'b', len: 14, type: 'lecture' },
    ],
    4: [
      { ref: '4043', n: msg("教室"), sub: msg("144 座 · ECE"), zone: 'n', row: 'f', len: 15, type: 'lecture' },
      { ref: '4053', n: msg("教室"), sub: msg("144 座 · ECE"), zone: 'n', row: 'b', len: 15, type: 'lecture' },
      { ref: '4417', n: msg("教室"), sub: msg("144 座 · ECE"), zone: 's', row: 'f', len: 15, type: 'lecture' },
      { ref: '4433', n: msg("教室"), sub: msg("57 座"), zone: 's', row: 'b', len: 8, type: 'seminar', desks: true },
      { ref: '4437', n: msg("教室"), sub: msg("57 座"), zone: 's', row: 'b', len: 8, type: 'seminar', desks: true },
    ],
    5: [
      { ref: '5343', n: msg("教室"), sub: msg("144 座 · ECE"), zone: 'n', row: 'f', len: 15, type: 'lecture' },
      { ref: '5353', n: msg("教室"), sub: msg("144 座 · ECE"), zone: 'n', row: 'b', len: 15, type: 'lecture' },
    ],
    6: [],
    7: [
      { ref: '7302', n: msg("院长办公室"), zone: 'n', row: 'b', len: 8, type: 'office' },
      { ref: '7303', n: 'Faculty Hall', sub: msg("可分两半 · 共 118 座"), zone: 'n', row: 'f', len: 14, type: 'seminar', desks: true },
      { ref: '7363', n: 'Faculty Hall', sub: msg("另一半"), zone: 'n', row: 'f', len: 10, type: 'seminar', desks: true },
      { ref: '7331', n: msg("会议室"), zone: 'n', row: 'b', len: 6, type: 'meet' },
      { ref: '7411', n: msg("院长会议室"), zone: 's', row: 'b', len: 9, type: 'meet' },
      { ref: '7431', n: msg("会议室"), zone: 's', row: 'b', len: 6, type: 'meet' },
      { ref: '', n: msg("大厅自习桌"), zone: 's', row: 'f', len: 12, type: 'tables' },
    ],
  };
  const floors = [];
  for (let f = 1; f <= 7; f++) {
    const rooms = [], zones = [], P = [], texts = [], lines = [];
    const voids = [];
    const slabs = f === 1 ? [outline] : [body];
    if (f > 1) voids.push(atrium);
    const spanM = rowSpan(midB[0], midB[1]);
    for (const cz of [c1, c2]) { const [lo, hi] = rowSpan(cz - 1, cz + 1); lines.push({ k: 'corridor', pts: [[lo + 1, cz], [hi - 1, cz]] }); }
    for (const cx of [spanM[0] + 1.2, coreX + 10.5, spanM[1] - 1.2]) lines.push({ k: 'corridor', pts: [[cx, c1], [cx, c2]] });
    // central core in the middle band: two elevators, washrooms, a stair (the AED "next to elevators" marks where it is)
    // (OSM puts that AED on the outer side of the plan, so the lifts open onto the outer corridor)
    const cz1 = midB[1], cz0 = Math.max(midB[0], midB[1] - 9);
    rooms.push({ poly: rect(coreX - 3, cz0, coreX + 3, cz1), type: 'core', label: msg("电梯 ×2"), doors: [[coreX, cz1, 2.4]] });
    P.push({ kind: 'lift', x: coreX - 1.4, z: cz1 - 0.3, hd: 0, r: 1 }, { kind: 'lift', x: coreX + 1.4, z: cz1 - 0.3, hd: 0, r: 1 });
    rooms.push({ poly: rect(coreX - 9, cz0, coreX - 3, cz1), type: 'wc', label: msg("洗手间"), doors: [[coreX - 6, cz1, 0.6]] });
    rooms.push({ poly: rect(coreX + 3, cz0, coreX + 9, cz1), type: 'stairs', label: msg("楼梯"), doors: [[coreX + 6, cz1, 0.8]] });
    // stairs at both ends of the middle band (illustrative)
    for (const x of [spanM[0] + 2.6, spanM[1] - 7.6]) rooms.push({ poly: rect(x, midB[0], x + 5, midB[0] + 7), type: 'stairs', label: msg("楼梯"), doors: [[x + 2.5, midB[0], 0.8]] });
    // the rooms on this floor, packed from the north and south ends of each row
    const used = { b: { n: 0, s: 0 }, f: { n: 0, s: 0 } };
    const spanB = rowSpan(back[0], back[1]), spanF = rowSpan(front[0], front[1]);
    const spanFull = spanF;
    for (const r of ROOMS[f]) {
      const row = r.row === 'b' ? back : r.row === 'm' ? midB : front, span = r.row === 'b' ? spanB : r.row === 'm' ? spanM : spanFull;
      const endStair = 0;
      const u = used[r.row] || (used[r.row] = { n: 0, s: 0 });
      let x0, x1;
      const osm = r.type === 'shop' && pts.find((q) => q.k === 'shop=radiotechnics');
      if (osm) { x0 = osm.x - r.len / 2; x1 = osm.x + r.len / 2; } else if ((r.zone === 'n') === (north < 0)) { x0 = span[0] + endStair + u[r.zone]; x1 = x0 + r.len; } else { x1 = span[1] - endStair - u[r.zone]; x0 = x1 - r.len; }
      x0 = Math.max(x0, span[0]); x1 = Math.min(x1, span[1]);
      u[r.zone] += r.len + 0.2;
      if (x1 - x0 < 3) continue;
      const poly = rect(x0, row[0], x1, row[1]);
      const label = `${r.ref ? 'E7 ' + r.ref + '\n' : ''}${r.n}${r.sub ? '\n' + r.sub : ''}`;
      const doorZ = r.row === 'f' ? row[0] : row[1];
      const dx = (x0 + x1) / 2;
      const room = { poly, label, big: r.len > 12, doors: [[x0 + 1.5, doorZ, 0.6], [x1 - 1.5, doorZ, 0.6]], ref: r.ref, cap: +((r.sub || '').match(/(\d+) (?:座|seats)/) || [])[1] || 0 };
      if (r.type === 'void') { voids.push(poly); texts.push({ t: msg("RoboHub 上空(两层通高)"), x: dx, z: (row[0] + row[1]) / 2, size: 1.4 }); continue; }
      if (r.type === 'robo') Object.assign(room, { type: 'lab', fill: '#5c6670', glass: true, wallH: 2.6, face: Math.PI });
      else if (r.type === 'lecture') Object.assign(room, { type: 'seminar', desks: true, wallH: 2.4, front: [r.row === 'b' ? (north < 0 ? x1 : x0) : (north < 0 ? x0 : x1), (row[0] + row[1]) / 2], wide: (row[1] - row[0]) * 0.6 });
      else if (r.type === 'seminar') Object.assign(room, { type: 'seminar', desks: !!r.desks, front: [north < 0 ? x0 : x1, (row[0] + row[1]) / 2] });
      else if (r.type === 'pods') {
        const n = Math.floor((x1 - x0) / 3.2);
        for (let i = 0; i < n; i++) rooms.push({ poly: rect(x0 + i * (x1 - x0) / n, row[0], x0 + (i + 1) * (x1 - x0) / n, row[1]), type: 'study', glass: true, doors: [[x0 + (i + 0.5) * (x1 - x0) / n, doorZ, 0.5]] });
        texts.push({ t: `E7 ${r.ref} ${r.n}`, x: dx, z: (row[0] + row[1]) / 2, size: 1.1 });
        continue;
      } else if (r.type === 'shop') {
        Object.assign(room, { type: 'shop' });
        const rw = pts.find((q) => q.k === 'shop=radiotechnics');
        P.push({ kind: 'shop', x: dx, z: doorZ + (r.row === 'f' ? 1.2 : -1.2), hd: r.row === 'f' ? Math.PI : 0, n: 'RidgidWare', sub: 'E7 1419' });
        void rw;
      } else if (r.type === 'meet') Object.assign(room, { type: 'study' });
      else if (r.type === 'tables') { zones.push({ poly, kind: 'tables', step: 4.4 }); texts.push({ t: r.n, x: dx, z: (row[0] + row[1]) / 2 + 3, size: 1.2 }); continue; }
      else Object.assign(room, { type: r.type });
      rooms.push(room);
    }
    // whatever is left in the two rows: offices along the front, labs/garages along the back (illustrative)
    const fillRow = (row, span, kind) => {
      let x = span[0];
      while (x < span[1] - 3.5) {
        const w = kind === 'lab' ? 7.2 : 3.8, x1 = Math.min(span[1], x + w);
        const mid = [(x + x1) / 2, (row[0] + row[1]) / 2];
        const hit = rooms.some((r) => r.poly && inside(r.poly, mid[0], mid[1]) || (r.poly && bbox(r.poly).x0 < x1 - 0.1 && bbox(r.poly).x1 > x + 0.1 && bbox(r.poly).z0 < row[1] - 0.1 && bbox(r.poly).z1 > row[0] + 0.1)) || voids.some((v) => inside(v, mid[0], mid[1])) || zones.some((zn) => inside(zn.poly, mid[0], mid[1]));
        if (!hit && inside(body, x + 0.4, row[0] + 0.4) && inside(body, x1 - 0.4, row[1] - 0.4)) {
          const doorZ = row === front ? row[0] : row[1];
          rooms.push({ poly: rect(x, row[0], x1, row[1]), type: kind, face: row === front ? Math.PI : 0, doors: [[(x + x1) / 2, doorZ, 0.55]], fill: kind === 'lab' ? '#66707a' : '#7a6f60' });
        }
        x = x1 + 0.15;
      }
    };
    fillRow(front, spanF, f === 6 ? 'lab' : 'office');
    if (f > 1) fillRow(back, spanB, f === 6 || f === 3 ? 'lab' : 'office');
    fillRow(midB, spanM, 'lab');
    // the atrium: open floor on 1, red feature stairs climbing it on every floor (Sullivan picked the red)
    const ab = bbox(atrium);
    if (f === 1) {
      zones.push({ poly: atrium, kind: 'hall', step: 5.6 });
      const cd = pts.find((q) => q.k === 'amenity=cafe');
      if (cd) P.push({ kind: 'cafe', x: Math.min(ab.x1 - 4, Math.max(ab.x0 + 4, cd.x)), z: Math.max(ab.z0 + 3, Math.min(cd.z, zA - 3)), hd: Math.PI / 2 * (north < 0 ? 1 : -1), n: 'C&D', sub: msg("E7 1416 · 咖啡和甜甜圈"), signBg: '#3a2a22', c: '#4a3a30' });
      const fe = pts.find((q) => q.k === 'entrance=main');
      if (fe) texts.push({ t: msg("正门 Front Entrance"), x: fe.x, z: fe.z + 3, size: 1.2 });
      texts.push({ t: msg("中庭(七层通高,对面是 E5)"), x: (ab.x0 + ab.x1) / 2, z: (ab.z0 + zA) / 2, size: 1.8 });
    } else {
      texts.push({ t: msg("{1} 楼 · 中庭上空", f), x: (ab.x0 + ab.x1) / 2 + 12, z: (ab.z0 + zA) / 2, size: 1.4 });
    }
    const stairX = (ab.x0 + ab.x1) / 2 + (f % 2 ? -6 : 6);
    P.push({ kind: 'redstair', x: stairX, z: (ab.z0 + zA) / 2 + 1, f });
    // bridges: E6 on the 3rd floor (UW accessibility page, OSM way "E6 Bridge"); to E5 across the atrium (floors illustrative)
    const e6 = b.lines.find((l) => /E6/.test(l.n || ''));
    if (f === 3 && e6) { const q = unflat(e6.p).map(([x, z]) => T(x, z)); lines.push({ k: 'bridge', pts: q }); texts.push({ t: msg("→ E6 天桥(3 楼)"), x: q[0][0], z: q[0][1] - 2, size: 1.4 }); P.push({ kind: 'bridge', pts: q }); }
    if (f >= 2 && f <= 4) texts.push({ t: msg("→ E5(天桥楼层为示意)"), x: (ab.x0 + ab.x1) / 2 - 14, z: ab.z0 + 1.6, size: 1.1 });
    const label = {
      1: msg("1 楼 · 中庭、C&D、Ideas Clinic、RoboHub"),
      2: msg("2 楼 · Conrad、Ideas Clinic、Event Space"),
      3: msg("3 楼 · 3343 / 3353 教室,E6 天桥"),
      4: msg("4 楼 · 4043 / 4053 / 4417 教室(ECE)"),
      5: msg("5 楼 · 5343 / 5353 教室(ECE)"),
      6: msg("6 楼 · 实验室和办公(没查到公开资料,示意)"),
      7: msg("7 楼 · 工程学院院长办公区、Faculty Hall"),
    }[f];
    floors.push({ id: String(f), name: String(f), label, slabs, voids, rooms, zones, points: P, lines, texts, doors: [], exits: f === 1 ? pts.filter((q) => q.k.startsWith('entrance')).map((q) => [q.x, q.z]) : [], base: '#b0a998', rail: '#b23a2e', stairC: '#b23a2e', voidLabel: msg("中庭 · 七层通高") });
  }
  return { outline, floors, ground: 0, atrium, zA, raw: pts };
}

// ------------------------------------------------------------------ the sets
export function createReal(Y, glow, parent, roomMaterial) {
  const sets = {};
  let ready = false;
  const KIND = { DC: 'dc-in', E7: 'e7-in' }, CODE = { 'dc-in': 'DC', 'e7-in': 'E7' };
  const HI = 70, LO = 90;
  const people = new People(HI, glow, null, 'room');
  people.mesh.count = HI; people.mesh.frustumCulled = false; people.mesh.castShadow = true; people.blob.visible = false;
  const crowd = new People(LO, glow, null, 'walk');
  crowd.mesh.count = LO; crowd.mesh.frustumCulled = false; crowd.mesh.castShadow = true; crowd.blob.visible = false;
  for (let i = 0; i < HI; i++) people.hide(i);
  for (let i = 0; i < LO; i++) crowd.hide(i);
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#f2c14e', toneMapped: false }));
  pin.visible = false;
  const root = new THREE.Group();
  // parent (the rooms group) already sits at Y
  root.visible = false;
  root.add(people.mesh, crowd.mesh, pin);
  parent.add(root);
  let cur = null, plate = null, lastFrame = 0;
  const worn = new Array(HI).fill(null);

  function buildSet(code, b) {
    const rnd = mulberry32(code === 'DC' ? 1988 : 2018);
    const ring = unflat(b.outline);
    let th = mainAngle(ring);
    const [cx, cz] = b.c;
    let turn = 0;
    const T0 = (x, z, t) => { const dx = x - cx, dz = z - cz, c = Math.cos(t), s = Math.sin(t); return [dx * c + dz * s, -dx * s + dz * c]; };
    if (code === 'E7') {
      // turn so the long side that faces E5 (the atrium) is at the back
      const e5 = [361.1, -233.4]; // E5's centre in campus.json
      let best = Infinity;
      for (let k = 0; k < 4; k++) { const t = th + (k * Math.PI) / 2, bb = bbox(ring.map(([x, z]) => T0(x, z, t))), p = T0(e5[0], e5[1], t), sc = p[1] - Math.abs(p[0]) * 0.5 + (bb.x1 - bb.x0 >= bb.z1 - bb.z0 ? 0 : 40); if (sc < best) { best = sc; turn = k; } }
    } else {
      const bb = bbox(ring.map(([x, z]) => T0(x, z, th)));
      if (bb.z1 - bb.z0 > bb.x1 - bb.x0) turn = 1;
    }
    th += (turn * Math.PI) / 2;
    const T = (x, z) => T0(x, z, th);
    const world = (lx, lz) => { const c = Math.cos(th), s = Math.sin(th); return [cx + lx * c - lz * s, cz + lx * s + lz * c]; };
    const plan = code === 'DC' ? planDC(b, T) : planE7(b, T, world);
    const build = floorBuilder(glow, roomMaterial, rnd);
    const FH = 4.2;
    const g = new THREE.Group();
    g.position.set(OX[code], 0, OZ);
    g.visible = false;
    root.add(g);
    const floors = [];
    for (const f of plan.floors) {
      if (f.offices) officeRooms(f, rnd);
      const fb = build(f);
      fb.spec = f;
      g.add(fb.group);
      floors.push(fb);
    }
    // the red feature stairs of E7 and the bridge decks are drawn here, across floors
    if (code === 'E7') for (const [i, f] of plan.floors.entries()) for (const q of f.points) {
      if (q.kind === 'redstair') {
        const k = new Kit(), n = 22, run = 9;
        for (let s = 0; s < n; s++) { const y = ((s + 1) * FH) / n; k.box(2.0, 0.12, run / n + 0.03, q.x - run / 2 + (s + 0.5) * (run / n), y - 0.06 - FH, q.z, '#b23a2e', Math.PI / 2); }
        for (const e of [-1, 1]) k.bar(q.x - run / 2, 0.9 - FH, q.z + e * 1.05, q.x + run / 2, 0.9, q.z + e * 1.05, 0.05, '#7a1f18', true);
        k.box(run, 0.22, 2.2, q.x, -FH / 2 - 0.1, q.z, '#8a2a22', 0, 0, Math.atan2(FH, run));
        if (i > 0) floors[i].group.add(k.mesh(roomMaterial(glow), true));
      } else if (q.kind === 'bridge') {
        const k = new Kit();
        for (let s = 0; s < q.pts.length - 1; s++) {
          const a = q.pts[s], c = q.pts[s + 1], dx = c[0] - a[0], dz = c[1] - a[1], Lb = Math.hypot(dx, dz);
          k.box(Lb, 0.3, 3.2, (a[0] + c[0]) / 2, -0.15, (a[1] + c[1]) / 2, '#8d8a83', Math.atan2(-dz, dx));
          for (const e of [-1, 1]) k.box(Lb, 1.1, 0.06, (a[0] + c[0]) / 2 + (-dz / Lb) * e * 1.55, 0.55, (a[1] + c[1]) / 2 + (dx / Lb) * e * 1.55, '#bcd6de', Math.atan2(-dz, dx));
        }
        floors[i].group.add(k.mesh(roomMaterial(glow), true));
      }
    }
    // ghost outlines of the floors above, so the height of the building still reads
    const ghost = new THREE.LineBasicMaterial({ color: '#c9d4dc', transparent: true, opacity: 0.28 });
    const ghosts = plan.floors.map((f) => {
      const pos = [];
      for (const s of f.slabs) for (let i = 0; i < s.length; i++) { const a = s[i], c = s[(i + 1) % s.length]; pos.push(a[0], 0, a[1], c[0], 0, c[1]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const l = new THREE.LineSegments(geo, ghost); g.add(l); return l;
    });
    // ground under the set
    const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), roomMaterial(glow, { vertexColors: false, color: '#15171b', roughness: 1 }));
    base.position.y = -FH * 1.6;
    g.add(base);
    const B = bbox(plan.outline);
    const set = { code, kind: KIND[code], plan, floors, ghosts, g, FH, B, active: plan.ground, world, T, walkers: [] };
    // background walkers on each floor's corridors (decoration, like the crowds outdoors)
    const wr = mulberry32(7);
    floors.forEach((fb, i) => {
      const tot = fb.walks.reduce((s, p) => s + p.length, 0);
      const n = Math.min(Math.round(tot / 14), code === 'DC' && i === plan.ground ? 34 : 9);
      for (let j = 0; j < n; j++) {
        let t = wr() * tot, pa = fb.walks[0];
        for (const p of fb.walks) { if (t < p.length) { pa = p; break; } t -= p.length; }
        set.walkers.push({ f: i, path: pa, s: wr() * pa.length, dir: wr() < 0.5 ? 1 : -1, sp: 0.9 + wr() * 0.6, off: (wr() - 0.5) * 1.4, ph: wr() * 6, seed: (wr() * 1e6) | 0 });
      }
    });
    set.walkers = set.walkers.slice(0, LO);
    set.walkers.forEach((w, k) => crowd.dress(k, mulberry32(w.seed), 0.6));
    setFloor(set, plan.ground);
    return set;
  }
  /** DC upper floors: offices on both sides of corridors run down each part of the floor (illustrative). */
  function officeRooms(f, rnd) {
    const rooms = f.rooms, lines = f.lines;
    for (const s of f.slabs) {
      const b = bbox(s), W = b.x1 - b.x0, D = b.z1 - b.z0;
      if (W < 8 || D < 8) continue;
      const alongX = W >= D, minor = alongX ? D : W, n = Math.max(1, Math.round(minor / 16));
      for (let k = 0; k < n; k++) {
        const c0 = (alongX ? b.z0 : b.x0) + (minor * (k + 0.5)) / n;
        const depth = Math.min(7, minor / n / 2 - 1.3);
        const a0 = (alongX ? b.x0 : b.z0) + 1, a1 = (alongX ? b.x1 : b.z1) - 1;
        const P = (u, v) => (alongX ? [u, v] : [v, u]);
        const cl = [P(a0, c0), P(a1, c0)].filter(([x, z]) => true);
        // clip the corridor to the slab
        let u0 = a0, u1 = a1;
        while (u0 < u1 && !inside(s, ...P(u0, c0))) u0 += 0.5;
        while (u1 > u0 && !inside(s, ...P(u1, c0))) u1 -= 0.5;
        if (u1 - u0 < 6) continue;
        lines.push({ k: 'corridor', pts: [P(u0, c0), P(u1, c0)] });
        void cl;
        if (depth < 2.6) continue;
        for (const side of [-1, 1]) {
          const v0 = c0 + side * 1.3, v1 = c0 + side * (1.3 + depth);
          for (let u = u0; u < u1 - 3.4; u += 3.9) {
            const w = rnd() < 0.18 ? 7.6 : 3.7;
            if (u + w > u1) break;
            const poly = [P(u, Math.min(v0, v1)), P(u + w, Math.min(v0, v1)), P(u + w, Math.max(v0, v1)), P(u, Math.max(v0, v1))];
            if (!poly.every(([x, z]) => f.slabs.some((q) => inside(q, x, z)) && !(f.voids || []).some((q) => inside(q, x, z)))) continue;
            if (rooms.some((r) => r.poly.some(([x, z]) => inside(poly, x, z)) || poly.some(([x, z]) => inside(r.poly, x, z)))) continue;
            const [dx, dz] = P(u + w / 2, v0);
            rooms.push({ poly, type: w > 5 ? 'lab' : 'office', face: alongX ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2), doors: [[dx, dz, 0.55]] });
            if (w > 5) u += 3.9;
          }
        }
      }
    }
  }
  function setFloor(set, i) {
    set.active = i;
    set.floors.forEach((fb, k) => { fb.group.visible = k <= i; fb.group.position.y = (k - i) * set.FH; });
    set.ghosts.forEach((l, k) => { l.visible = k > i; l.position.y = (k - i) * set.FH; });
    updateUi();
  }

  // ---- the floor picker (its own small overlay; shown only while one of these sets is on screen)
  const ui = document.createElement('div');
  ui.id = 'floor-picker';
  ui.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:30;display:none;flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:stretch;gap:6px;font:600 13px/1.2 "Helvetica Neue",Arial,"PingFang SC",sans-serif;color:#eef1f4;pointer-events:auto;max-width:min(92vw,760px)';
  document.body.appendChild(ui);
  function updateUi() {
    if (!cur) return;
    const s = cur, f = s.floors[s.active].spec;
    ui.innerHTML = `<div style="background:rgba(16,19,24,.82);border-radius:10px;padding:8px 10px;font-weight:700">${msg("{1} 楼层", s.code === 'DC' ? 'Davis Centre' : 'E7 · Pearl Sullivan')}</div>` +
      s.floors.map((fb) => { const k = s.floors.indexOf(fb); return `<button data-floor="${k}" style="all:unset;cursor:pointer;text-align:center;padding:7px 12px;border-radius:9px;background:${k === s.active ? '#f2c14e' : 'rgba(16,19,24,.82)'};color:${k === s.active ? '#1b1f24' : '#eef1f4'}">${fb.spec.name === 'B' ? 'B' : fb.spec.name + msg(" 楼")}</button>`; }).join('') +
      `<div style="flex-basis:100%;text-align:center;background:rgba(16,19,24,.82);border-radius:10px;padding:6px 10px;font-weight:500;font-size:12px;line-height:1.45">${f.label}${f.note ? '<br>' + f.note : ''}<br><span style="color:#9aa3ad">${msg("室内布置为示意 · 平面依据 OSM 和学校公开资料")}</span></div>`;
  }
  ui.addEventListener('click', (e) => { const b = e.target.closest('[data-floor]'); if (b && cur) setFloor(cur, +b.dataset.floor); });
  ui.addEventListener('pointerdown', (e) => e.stopPropagation());
  addEventListener('keydown', (e) => {
    if (!cur || ui.style.display === 'none' || e.target.closest('input,select,textarea')) return;
    if (e.key === 'PageUp' || e.key === '.') { setFloor(cur, Math.min(cur.floors.length - 1, cur.active + 1)); }
    else if (e.key === 'PageDown' || e.key === ',') { setFloor(cur, Math.max(0, cur.active - 1)); }
  });
  const watch = () => {
    const on = !!cur && root.visible && performance.now() - lastFrame < 400;
    const d = on ? 'flex' : 'none';
    if (ui.style.display !== d) ui.style.display = d;
    if (!on && root.visible && performance.now() - lastFrame > 400) root.visible = false;
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);

  fetch('/indoor.json').then((r) => r.json()).then((d) => {
    for (const code of ['DC', 'E7']) if (d.buildings[code]) { try { sets[code] = buildSet(code, d.buildings[code]); } catch (err) { console.warn('indoor', code, err); } }
    ready = true;
  }).catch(() => {});

  const hash = (str) => { let h = 7; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 100000; };
  const api = {
    /** The set to show for building `code`, once it is built. */
    real(code) { return ready && sets[code] ? KIND[code] : null; },
    has(kind) { return !!CODE[kind]; },
    get sets() { return sets; },
    pose(kind) {
      const s = sets[CODE[kind]], B = s.B, w = B.x1 - B.x0, d = B.z1 - B.z0, ox = OX[s.code];
      const S = Math.max(w, d), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, e7 = s.code === 'E7';
      const me = s.floors[s.active].seats[0];
      return {
        me: me ? [ox + me.x, Y + 0.9, OZ + me.z] : null,
        // E7: steeper, aimed behind the middle, so you look down into the atrium at the back (-z).
        // (game.js keeps the camera on the +z side, so it cannot be seen from the atrium side.)
        pos: [ox + cx + w * 0.08, Y + S * (e7 ? 0.95 : 0.8), OZ + cz + d * 0.5 + S * (e7 ? 0.3 : 0.55)], target: [ox + cx, Y + 0.6, OZ + cz - d * (e7 ? 0.2 : 0.06)], min: 3, max: S * 1.5, polar: 1.36,
        box: { x0: ox + B.x0, x1: ox + B.x1, z0: OZ + B.z0, y0: Y + 0.3, y1: Y + 2.4 },
        light: { x: ox, y: Y, z: OZ, half: S * 0.55 + 2 },
        walls: null,
      };
    },
    enter(kind, where, label) {
      cur = sets[CODE[kind]];
      for (const s of Object.values(sets)) s.g.visible = s === cur;
      root.visible = true;
      setFloor(cur, cur.active);
      if (plate) { root.remove(plate); plate.material.map.dispose(); plate.material.dispose(); plate.geometry.dispose(); }
      const B = cur.B;
      plate = sign(9, 1.5, [
        { t: `${where} · ${label || (cur.code === 'DC' ? 'William G. Davis Computer Research Centre' : msg("Pearl Sullivan Engineering Building(原 E7)"))}`, size: 0.36, weight: 700, color: '#f4f5f6' },
        { t: msg("平面依据 OpenStreetMap 和学校公开资料 · 家具和人为示意"), size: 0.22, color: '#9aa3ad', weight: 400 },
      ], { bg: '#1d2229', lit: true, px: 90 });
      plate.position.set(OX[cur.code], 3.8, OZ + B.z0 - 2);
      root.add(plate);
      worn.fill(null);
      lastFrame = performance.now();
    },
    leave() { cur = null; root.visible = false; ui.style.display = 'none'; },
    names: { 'dc-in': msg("DC 楼内"), 'e7-in': msg("E7 楼内") },
    frame(kind, { pl, loc, withMe = true, focus = null, life, t }) {
      const s = sets[CODE[kind]];
      if (cur !== s) api.enter(kind, loc);
      lastFrame = performance.now();
      root.visible = true;
      const ox = OX[s.code];
      const list = life.students.filter((o) => !o.isPlayer && !o.away && o.loc === loc && ['study', 'eat', 'social'].includes(o.act));
      // seats: the ground floor first (where the cafe and the big study areas are), then the floors above
      const order = [s.plan.ground, ...s.floors.map((_, i) => i).filter((i) => i !== s.plan.ground)];
      const fy = (fi) => (fi - s.active) * s.FH;
      let n = 0, me = null, mark = null;
      const put = (id, sp, fi, o = {}) => {
        if (n >= HI || fi > s.active) return null;
        const k = `${id}:${looksVersion()}`;
        if (worn[n] !== k) { worn[n] = k; people.dress(n, mulberry32((typeof id === 'number' ? id : hash(id)) * 7919 + 13), 0, typeof id === 'number' ? id : null); }
        const seed=typeof id==='number'?id:hash(id);
        const phase=sp.desk?people.atDesk(n,t,seed,sp.typing):t+seed%201;
        if(!sp.desk)people.gesture(n,.137*Math.sin(phase*.67),.018,0,0);
        people.put(n++, ox + sp.x, sp.y + fy(fi), OZ + sp.z, sp.hd + (o.turn || 0), phase, o.amp || 0, sp.sit, o.scale || 1.04, sp.lift ?? sp.y);
        return { x: sp.x, y: sp.y + fy(fi), z: sp.z, sit: sp.sit };
      };
      const eaters = list.filter((o) => o.act === 'eat');
      const rest = list.filter((o) => o.act !== 'eat');
      const g0 = s.floors[s.plan.ground];
      let qi = 0;
      for (const sp of g0.staff) put('staff-' + s.code + sp.x.toFixed(0), sp, s.plan.ground, { turn: Math.sin(t * 0.4 + sp.x) * 0.3 });
      for (const o of eaters) { const sp = g0.queue[qi++]; if (!sp) { rest.push(o); continue; } const at = put(o.id, sp, s.plan.ground, { turn: Math.sin(t * 0.5 + o.id) * 0.1 }); if (focus && o.id === focus.id) mark = at; }
      const pool = [];
      for (const fi of order) for (const sp of s.floors[fi].seats) pool.push([fi, sp]);
      let k = 0;
      if (withMe && pl) { const [fi, sp] = pool[k++] || []; if (sp) me = put(pl.id, sp, fi, { scale: 1.08 }); }
      for (const o of rest) {
        const [fi, sp] = pool[(k++ * 7) % Math.max(1, pool.length)] || [];
        if (!sp) break;
        const at = put(o.id, sp, fi, { turn: Math.sin(t * 0.5 + o.id) * 0.07 });
        if (focus && o.id === focus.id) mark = at || mark;
      }
      for (let i = n; i < HI; i++) if (worn[i] !== null) { people.hide(i); worn[i] = null; }
      people.commit();
      const dt = Math.min(0.1, Math.max(0, t - (s.lastT ?? t)));
      s.lastT = t;
      api.step(dt);
      const o4 = [0, 0, 0, 0];
      s.walkers.forEach((w, i) => {
        if (w.f > s.active) { crowd.hide(i); return; }
        w.path.at(w.s, o4);
        crowd.put(i, ox + o4[0] - o4[3] * w.off * w.dir, fy(w.f) + 0.05, OZ + o4[1] + o4[2] * w.off * w.dir, Math.atan2(o4[2] * w.dir, o4[3] * w.dir), w.ph, 0.35, 0, 1.04);
      });
      for (let i = s.walkers.length; i < LO; i++) crowd.hide(i);
      crowd.commit();
      const pinAt = me || mark;
      pin.visible = !!pinAt;
      if (pinAt) pin.position.set(ox + pinAt.x, pinAt.y + (pinAt.sit ? 1.7 : 2.3) + Math.sin(t * 3) * 0.06, OZ + pinAt.z);
      return list.length;
    },
    /** Move the background walkers along (call every frame with the frame time). */
    step(dt) {
      if (!cur) return;
      for (const w of cur.walkers) {
        w.s += w.dir * w.sp * dt;
        if (w.s > w.path.length - 0.5) { w.s = w.path.length - 0.5; w.dir = -1; } else if (w.s < 0.5) { w.s = 0.5; w.dir = 1; }
        w.ph += w.sp * (4.79/1.04) * dt;
      }
    },
    setFloor(i) { if (cur) setFloor(cur, Math.max(0, Math.min(cur.floors.length - 1, i))); },
    get floor() { return cur ? { code: cur.code, active: cur.active, count: cur.floors.length, name: cur.floors[cur.active].spec.name } : null; },
  };
  if (typeof window !== 'undefined') window.__realInterior = api; // for tools/real_check.mjs
  return api;
}

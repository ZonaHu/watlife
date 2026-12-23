import * as THREE from 'three';
import { Kit, frame, sign, place, glassMaterial } from './kit.js';
import { People } from './people.js';
import { grain } from './props.js';
import { unflat, pointInPoly, mulberry32, GeoBuilder, fillPolygon, ribbon, Path } from '../util.js';

/**
 * Ground floor of the Davis Centre, seen with the roof lifted off. The outline, the corridor
 * network, the cafes, the library, the vending machines and the ATM are where OpenStreetMap maps
 * them; tables, shelves and the people are set dressing.
 */
export function buildDcInside(data, facades, sim, clip) {
  const B = data.buildings;
  const ri = B.findIndex((b) => (b.sn === 'DC' || b.r === 'DC') && !(b.k === 'part' && b.parent >= 0));
  if (ri < 0 || !facades.dc) return null;
  const outline = unflat(B[ri].p);
  const hall = facades.dc;
  const group = new THREE.Group();
  const rnd = mulberry32(1988);
  const inDC = (x, z) => pointInPoly(x, z, outline);

  // ---- floors: terrazzo across the building, a warmer runner along every mapped corridor
  const gb = new GeoBuilder();
  fillPolygon(gb, outline, (B[ri].holes || []).map(unflat), 0.05, new THREE.Color('#57534c'));
  fillPolygon(gb, hall.ring, [], 0.06, new THREE.Color('#665f55'));
  const corridors = (data.indoor || []).filter((w) => w.k === 'corridor' && (w.lv === '0' || w.lv === '') && !w.bridge)
    .map((w) => unflat(w.p)).filter((pts) => pts.length > 1 && pts.every((p) => inDC(p[0], p[1])));
  for (const pts of corridors) ribbon(gb, pts, 2.6, 0.075, new THREE.Color('#5d5142'));
  const floor = new THREE.Mesh(gb.build(), grain(new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 2.2, 0.06, 0, 0.8, Math.atan2(hall.axis[0], hall.axis[1])));
  floor.receiveShadow = true;
  group.add(floor);
  const nearCorridor = (x, z, d) => corridors.some((pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < d) return true;
    }
    return false;
  });

  const k = new Kit(), lit = new Kit();
  const signs = [];
  const MAX = 720;
  const people = new People(MAX, sim.glow, clip, 'high');
  people.mesh.count = MAX;
  for (let i = 0; i < MAX; i++) people.hide(i);
  let np = 0;
  const still = (x, z, hd, sit = 0, y = 0) => {
    if (np >= MAX) return;
    people.dress(np, rnd, sit ? 0.15 : 0.6);
    people.put(np++, x, y + 0.05, z, hd, rnd() * 6, sit ? 0 : 0.04, sit, 1.02 + rnd() * 0.12, 0.05);
  };

  // ---- great hall: study tables, planters, the red columns
  const [axx, axz] = hall.axis;
  const yaw = Math.atan2(axx, axz);
  const inHall = (x, z) => pointInPoly(x, z, hall.ring);

  // ---- upper gallery (set dressing): balconies down both long sides, bridges across the hall, stairs
  const Y2 = 3.7, BW = 5.6, SEG = 3, UL = hall.u1 - hall.u0;
  const o0 = hall.world(0, 0, 0), ov = hall.world(0, 1, 0);
  const vs = (ov[0] - o0[0]) * axz - (ov[2] - o0[2]) * axx > 0 ? 1 : -1;
  const HF = frame(o0[0], 0, o0[2], axx, axz);
  const gl = new Kit();
  const W2 = (u, v) => { const w = hall.world(u, v, 0); return [w[0], w[2]]; };
  const okUV = (u, v) => { const w = hall.world(u, v, 0); return inHall(w[0], w[2]); };
  const hdV = (dir) => Math.atan2(vs * dir * axz, -vs * dir * axx);     // heading that looks along +v * dir
  const vMid = (hall.v0 + hall.v1) / 2;
  /** Where the hall's side walls are at this u: [low v, high v]. */
  const spanCache = new Map();
  const span = (u) => {
    const key = Math.round(u * 2);
    let r = spanCache.get(key);
    if (r) return r;
    let lo = vMid, hi = vMid;
    if (okUV(u, vMid)) { while (lo > hall.v0 - 1 && okUV(u, lo - 0.25)) lo -= 0.25; while (hi < hall.v1 + 1 && okUV(u, hi + 0.25)) hi += 0.25; }
    spanCache.set(key, (r = [lo, hi]));
    return r;
  };
  const wallV = (u, dir) => (dir > 0 ? Math.max(span(u)[0], span(u + SEG)[0]) + 0.2 : Math.min(span(u)[1], span(u + SEG)[1]) - 0.2);
  const sidesG = [[0, 1], [0, -1]];
  const bridgesU = [0.2, 0.5, 0.8].map((t) => hall.u0 + UL * t);
  const stairsU = [0.34, 0.66].map((t) => hall.u0 + UL * t);
  const RUN = 5.4, NSTEP = 18;
  const galleryPaths = [];
  const steel = '#3a3f47', slabC = '#6f6a62', red = '#bf3a2b';
  const blocked = (u, v) => {
    for (const [, dir] of sidesG) {
      const vw = wallV(u, dir), vst = vw + dir * (BW + 0.95);
      if (Math.abs(v - vst) < 2.6 && stairsU.some((us) => u > us - 2.5 && u < us + RUN + 2)) return true;
      if (Math.abs(v - (vw + dir * BW / 2)) < BW / 2 + 1.2) return true;
    }
    return bridgesU.some((ub) => Math.abs(u - ub) < 3.2);
  };
  {
    k.frame = HF; lit.frame = HF; gl.frame = HF;
    const railU = (ua, ub, v) => {
      const len = ub - ua, um = (ua + ub) / 2;
      gl.box(0.03, 0.92, len, vs * v, Y2 + 0.52, um, '#ffffff');
      k.box(0.07, 0.05, len, vs * v, Y2 + 1.03, um, steel);
      k.box(0.05, 1.03, 0.05, vs * v, Y2 + 0.515, ua, steel);
    };
    const railV = (va, vb, u) => {
      const len = Math.abs(vb - va), vm = (va + vb) / 2;
      gl.box(len, 0.92, 0.03, vs * vm, Y2 + 0.52, u, '#ffffff');
      k.box(len, 0.05, 0.07, vs * vm, Y2 + 1.03, u, steel);
      for (let v = Math.min(va, vb); v <= Math.max(va, vb) + 0.01; v += len / Math.max(1, Math.round(len / 3))) k.box(0.05, 1.03, 0.05, vs * v, Y2 + 0.515, u, steel);
    };
    const seatC = ['#30506e', '#7a2b22', '#3f6b45', '#8a6a2a', '#4a3a5e'];
    for (const [, dir] of sidesG) {
      let uMin = Infinity, uMax = -Infinity, n = 0, vRun = 0;
      for (let u = hall.u0 + 1; u + SEG < hall.u1 - 1; u += SEG, n++) {
        const vw = wallV(u, dir), vin = vw + dir * BW;
        if (Math.abs(span(u)[1] - span(u)[0]) < BW * 3 || ![[u, vw + dir * 0.4], [u + SEG, vw + dir * 0.4], [u, vin + dir * 0.3], [u + SEG, vin + dir * 0.3]].every(([a, b]) => okUV(a, b))) continue;
        vRun = vw;
        const um = u + SEG / 2;
        uMin = Math.min(uMin, u); uMax = Math.max(uMax, u + SEG);
        k.box(BW, 0.28, SEG + 0.02, vs * (vw + dir * BW / 2), Y2 - 0.14, um, slabC);
        k.box(0.14, 0.52, SEG + 0.02, vs * vin, Y2 - 0.2, um, '#b5afa3');
        lit.box(0.14, 0.02, SEG - 0.8, vs * (vin - dir * 0.6), Y2 - 0.29, um, '#ffffff');
        if (n % 3 === 0) k.cyl(0.17, Y2 - 0.28, vs * (vin - dir * 0.35), (Y2 - 0.28) / 2, u, '#d9d3c7', 10);
        const atBridge = bridgesU.some((ub) => Math.abs(um - ub) < 2.3);
        const atStair = stairsU.some((us) => um > us - 3.2 && um < us + 0.2);
        if (!atBridge && !atStair) railU(u, u + SEG, vin - dir * 0.06);
        if (atBridge || atStair) continue;
        const r = rnd();
        if (r < 0.34) {
          // counter along the balustrade with stools
          k.box(0.42, 0.05, SEG - 0.5, vs * (vin - dir * 0.36), Y2 + 1.0, um, '#c9b48f');
          for (const du of [-0.8, 0, 0.8]) {
            k.cyl(0.17, 0.05, vs * (vin - dir * 0.95), Y2 + 0.68, um + du, '#22262b', 10);
            k.cyl(0.03, 0.66, vs * (vin - dir * 0.95), Y2 + 0.33, um + du, steel, 6);
            if (rnd() < 0.6) { const w = W2(um + du, vin - dir * 0.95); still(w[0], w[1], hdV(dir), 1, Y2 + 0.33); if (rnd() < 0.6) k.box(0.24, 0.02, 0.32, vs * (vin - dir * 0.36), Y2 + 1.04, um + du, '#8f959c'); }
          }
        } else if (r < 0.62) {
          // sofa against the wall, low table
          const c = seatC[Math.floor(rnd() * seatC.length)];
          k.box(0.85, 0.42, SEG - 0.7, vs * (vw + dir * 0.85), Y2 + 0.21, um, c);
          k.box(0.25, 0.85, SEG - 0.7, vs * (vw + dir * 0.45), Y2 + 0.42, um, c);
          k.box(0.6, 0.36, 1.0, vs * (vw + dir * 1.9), Y2 + 0.18, um, '#c9b48f');
          for (const du of [-0.6, 0.6]) if (rnd() < 0.55) { const w = W2(um + du, vw + dir * 0.95); still(w[0], w[1], hdV(dir), 1, Y2 + 0.06); }
        } else if (r < 0.8) {
          const w = W2(um + (rnd() - 0.5), vin - dir * 0.55); still(w[0], w[1], hdV(dir) + (rnd() - 0.5) * 0.5, 0, Y2);
          if (rnd() < 0.5) { const w2 = W2(um + 0.8, vin - dir * 0.7); still(w2[0], w2[1], hdV(dir) + 1.2, 0, Y2); }
        } else if (r < 0.9) {
          k.box(0.9, 0.6, 0.9, vs * (vw + dir * 0.8), Y2 + 0.3, um, '#6f6a62');
          k.add(new THREE.IcosahedronGeometry(0.7, 1), '#3f8f5a', vs * (vw + dir * 0.8), Y2 + 1.15, um);
        }
      }
      if (uMax - uMin > 12) { const pa = new Path([W2(uMin + 1, vRun + dir * 2.9), W2(uMax - 1, vRun + dir * 2.9)]); pa.y = Y2; galleryPaths.push(pa); }
      // stairs running down beside the balcony
      for (const us of stairsU) {
        const vst = wallV(us, dir) + dir * (BW + 0.95);
        if (!okUV(us, vst) || !okUV(us + RUN, vst)) continue;
        const rise = Y2 / NSTEP, tread = RUN / NSTEP;
        k.box(1.9, 0.28, 3.0, vs * vst, Y2 - 0.14, us - 1.5, slabC);
        railU(us - 3, us, vst + dir * 0.92);
        railV(vst - dir * 0.95, vst + dir * 0.92, us - 2.97);
        for (let i = 0; i < NSTEP; i++) k.box(1.7, 0.07, tread + 0.03, vs * vst, Y2 - (i + 1) * rise + rise - 0.035 - rise, us + (i + 0.5) * tread, '#8f887b');
        for (const e of [-1, 1]) {
          const x = vs * (vst + e * 0.88);
          k.bar(x, Y2 - 0.2, us, x, -0.02, us + RUN, 0.2, steel);
          k.bar(x, Y2 + 0.98, us, x, 1.0, us + RUN, 0.05, steel, true);
          for (let i = 0; i <= 3; i++) { const t = i / 3; k.bar(x, Y2 * (1 - t), us + RUN * t, x, Y2 * (1 - t) + 0.98, us + RUN * t, 0.045, steel, true); }
        }
        for (const t of [0.3, 0.72]) if (rnd() < 0.8) { const w = W2(us + RUN * t, vst + (rnd() - 0.5) * 0.7); still(w[0], w[1], Math.atan2(axx, axz) + (rnd() < 0.5 ? 0 : Math.PI), 0, Y2 * (1 - t) - 0.1); }
      }
    }
    // bridges, hung between the balconies on red trusses
    let vm = vMid, blen = 30;
    for (const ub of bridgesU) {
      const vA = wallV(ub - SEG / 2, 1) + BW, vB = wallV(ub - SEG / 2, -1) - BW;
      if (vB - vA < 8) continue;
      vm = (vA + vB) / 2; blen = vB - vA;
      k.box(blen, 0.26, 3.4, vs * vm, Y2 - 0.13, ub, slabC);
      for (const e of [-1, 1]) {
        k.box(blen, 0.5, 0.16, vs * vm, Y2 - 0.3, ub + e * 1.72, red);
        railV(vA, vB, ub + e * 1.62);
        lit.box(blen - 1, 0.02, 0.1, vs * vm, Y2 - 0.56, ub + e * 1.72, '#ffffff');
        signs.push(place(sign(5.2, 0.42, [{ t: 'Davis Centre', size: 1, weight: 700, color: '#f4f1ea' }], { bg: '#a3261c', px: 90 }), HF, vs * vm, Y2 - 0.3, ub + e * 1.805, e > 0 ? 0 : Math.PI));
      }
      for (let v = vA + 6; v < vB - 4; v += 9.5) k.cyl(0.2, Y2 - 0.26, vs * v, (Y2 - 0.26) / 2, ub, red, 10);
      const pa = new Path([W2(ub, vA - 2), W2(ub, vB + 2)]); pa.y = Y2; galleryPaths.push(pa);
      for (let j = 0; j < 3; j++) { const v = vA + 4 + rnd() * (blen - 8), e = rnd() < 0.5 ? -1 : 1; const w = W2(ub + e * 1.25, v); still(w[0], w[1], Math.atan2(e * axx, e * axz), 0, Y2); }
    }
    // darker bands across the hall floor, a runner down the middle
    for (let u = hall.u0 + 4.5; u < hall.u1 - 2; u += 9) { const sp = span(u); if (sp[1] - sp[0] > 6) k.box(sp[1] - sp[0] - 0.6, 0.03, 0.5, vs * (sp[0] + sp[1]) / 2, 0.075, u, '#48443e'); }
    k.frame = null; lit.frame = null;
  }
  const RUGS = ['#4f6f7c', '#7c5244', '#5f6d4a', '#6c5d7e', '#7a6a45'];
  for (let u = hall.u0 + 4; u < hall.u1 - 3; u += 5.6) {
    for (let v = hall.v0 + 3; v < hall.v1 - 2.5; v += 4.6) {
      const w = hall.world(u, v, 0), x = w[0], z = w[2];
      if (![[-1.6, -1.3], [1.6, -1.3], [1.6, 1.3], [-1.6, 1.3]].every(([a, b]) => { const q = hall.world(u + a, v + b, 0); return inHall(q[0], q[2]); })) continue;
      if (nearCorridor(x, z, 3.0) || blocked(u, v)) continue;
      const r = rnd();
      k.frame = frame(x, 0.05, z, axx, axz);
      if (r < 0.8) k.box(3.4, 0.03, 3.8, 0, 0.02, 0, RUGS[Math.floor(rnd() * RUGS.length)]);
      if (r < 0.7) {
        k.box(0.9, 0.05, 1.9, 0, 0.74, 0, '#c9b48f');
        for (const [a, b] of [[-0.35, -0.8], [0.35, -0.8], [-0.35, 0.8], [0.35, 0.8]]) k.box(0.05, 0.72, 0.05, a, 0.36, b, '#3a3f47');
        for (const sx of [-1, 1]) for (const sz of [-0.5, 0.5]) {
          k.box(0.42, 0.05, 0.42, sx * 0.78, 0.45, sz, '#30506e');
          k.box(0.05, 0.42, 0.42, sx * 1.0, 0.68, sz, '#30506e');
          if (rnd() < 0.55) {
            const q = hall.world(u + sz, v + sx * 0.78, 0); // table frame: local z is u, local x is across
            still(x + sx * 0.78 * axz + sz * axx, z - sx * 0.78 * axx + sz * axz, yaw + (sx > 0 ? -Math.PI / 2 : Math.PI / 2), 1, 0.1);
            if (rnd() < 0.6) k.box(0.32, 0.02, 0.22, sx * 0.28, 0.78, sz, '#8f959c'); // laptop
            void q;
          }
        }
      } else if (r < 0.8) {
        // lounge: two sofas facing over a low table
        const c = ['#30506e', '#7a2b22', '#3f6b45', '#4a3a5e'][Math.floor(rnd() * 4)];
        for (const sx of [-1, 1]) {
          k.box(0.8, 0.4, 2.2, sx * 1.1, 0.2, 0, c); k.box(0.22, 0.8, 2.2, sx * 1.5, 0.4, 0, c);
          for (const sz of [-0.55, 0.55]) if (rnd() < 0.6) still(x + sx * 1.1 * axz + sz * axx, z - sx * 1.1 * axx + sz * axz, yaw + (sx > 0 ? -Math.PI / 2 : Math.PI / 2), 1, 0.05);
        }
        k.box(0.7, 0.34, 1.2, 0, 0.17, 0, '#c9b48f');
      } else if (r < 0.9) {
        k.box(1.3, 0.55, 1.3, 0, 0.275, 0, '#6f6a62');
        k.add(new THREE.IcosahedronGeometry(0.85, 1), '#3f8f5a', 0, 1.25, 0);
      }
    }
  }
  k.frame = null;
  for (let g = 0; g < 46; g++) {
    const u = hall.u0 + 3 + rnd() * (UL - 6), sp = span(u), v = sp[0] + BW + 1.5 + rnd() * Math.max(1, sp[1] - sp[0] - BW * 2 - 3);
    const c = W2(u, v);
    if (!inHall(c[0], c[1]) || nearCorridor(c[0], c[1], 1.6)) continue;
    const m = 2 + Math.floor(rnd() * 3), a0 = rnd() * 6.28;
    for (let j = 0; j < m; j++) { const a = a0 + (j * 6.283) / m; still(c[0] + Math.sin(a) * 0.62, c[1] + Math.cos(a) * 0.62, a + Math.PI + (rnd() - 0.5) * 0.4); }
  }
  for (let u = hall.u0 + 6; u < hall.u1 - 5; u += 9) for (const v of [span(u)[0] + 0.2 + BW - 0.35, span(u)[1] - 0.2 - BW + 0.35]) {
    const w = hall.world(u, v, 0);
    if (inHall(w[0], w[2]) && !nearCorridor(w[0], w[2], 1.6)) k.cyl(0.36, facades.cut - 0.1, w[0], facades.cut / 2, w[2], '#bf3a2b', 10);
  }

  // ---- wings: rooms opening off every mapped corridor (partitions, desks and screens are set dressing)
  {
    const o = [0, 0, 0, 0], c = [0, 0, 0, 0];
    const free = (x, z) => inDC(x, z) && !inHall(x, z);
    const wall = '#d8d2c4';
    for (const pts of corridors) {
      const path = new Path(pts);
      for (let s = 2; s + 6.5 < path.length; s += 6.5) {
        path.at(s, o); path.at(s + 3.25, c);
        for (const side of [-1, 1]) {
          const nx = c[3] * side, nz = -c[2] * side;
          const rx = c[0] + nx * 4.6, rz = c[1] + nz * 4.6;
          if (!free(c[0] + nx * 1.9, c[1] + nz * 1.9) || !free(rx, rz) || !free(c[0] + nx * 7.4, c[1] + nz * 7.4) || nearCorridor(rx, rz, 2.6)) continue;
          k.frame = frame(c[0], 0.05, c[1], c[2], c[3]);
          for (const z of [-2.0, 2.0]) k.box(0.14, 2.9, 2.5, side * 1.75, 1.45, z, wall);
          k.box(0.16, 0.5, 1.5, side * 1.75, 2.65, 0, wall);
          k.box(0.05, 2.1, 0.9, side * 1.8, 1.05, 0.9, '#6b4a34', 0.5 * side);
          const kind = rnd();
          const lab = kind < 0.4, office = kind > 0.78;
          for (let i = 0; i < (office ? 2 : 3); i++) for (let j = 0; j < (office ? 1 : 3); j++) {
            const lx = side * (3.2 + i * 1.6), lz = office ? -1.2 + i * 2.2 : -1.9 + j * 1.9;
            k.box(1.2, 0.05, 0.62, lx, 0.74, lz, lab ? '#e4e2dc' : '#b99a6d');
            k.box(1.1, 0.7, 0.04, lx, 0.36, lz + 0.28, '#6f747b');
            if (lab || office) { k.box(0.5, 0.34, 0.04, lx, 1.02, lz + 0.14, '#1b1f24'); lit.frame = k.frame; lit.box(0.44, 0.28, 0.01, lx, 1.02, lz + 0.115, '#ffffff'); }
            k.box(0.42, 0.05, 0.42, lx, 0.45, lz - 0.55, '#30506e');
            k.box(0.42, 0.42, 0.05, lx, 0.68, lz - 0.76, '#30506e');
            if (rnd() < 0.34) still(c[0] + lx * c[3] + (lz - 0.55) * c[2], c[1] - lx * c[2] + (lz - 0.55) * c[3], Math.atan2(c[2], c[3]), 1, 0.1);
          }
          if (!office) { k.box(0.06, 1.2, 3.2, side * 7.2, 1.6, 0, '#f1f1ec'); k.box(0.08, 1.3, 3.3, side * 7.25, 1.6, 0, '#55504a'); }
          k.frame = frame(o[0], 0.05, o[1], o[2], o[3]);
          k.box(5.8, 2.9, 0.14, side * 4.7, 1.45, 0, wall);
        }
      }
    }
    // the rest of the wings: open-plan study bays on a grid
    const taken = [];
    for (let u = hall.u0 - 60; u < hall.u1 + 60; u += 6.4) for (let v = hall.v0 - 80; v < hall.v1 + 80; v += 6.4) {
      const w = hall.world(u, v, 0), x = w[0], z = w[2];
      if (!free(x, z) || nearCorridor(x, z, 7.6)) continue;
      if (![[-3, -3], [3, -3], [3, 3], [-3, 3]].every(([a, b]) => { const q = hall.world(u + a, v + b, 0); return free(q[0], q[2]); })) continue;
      taken.push([x, z]);
      k.frame = frame(x, 0.05, z, axx, axz); lit.frame = k.frame;
      k.box(0.12, 1.5, 5.6, -2.9, 0.75, 0, wall); k.box(5.6, 1.5, 0.12, 0, 0.75, -2.9, wall);
      for (const [lx, lz] of [[-1.5, -1.6], [1.3, -1.6], [-1.5, 1.2], [1.3, 1.2]]) {
        k.box(1.3, 0.05, 0.65, lx, 0.74, lz, '#b99a6d'); k.box(1.2, 0.7, 0.04, lx, 0.36, lz - 0.3, '#6f747b');
        k.box(0.5, 0.34, 0.04, lx, 1.02, lz - 0.16, '#1b1f24'); lit.box(0.44, 0.28, 0.01, lx, 1.02, lz - 0.135, '#ffffff');
        k.box(0.42, 0.05, 0.42, lx, 0.45, lz + 0.55, '#30506e'); k.box(0.42, 0.42, 0.05, lx, 0.68, lz + 0.76, '#30506e');
        if (rnd() < 0.3) still(x + lx * axz + (lz + 0.55) * axx, z - lx * axx + (lz + 0.55) * axz, yaw + Math.PI, 1, 0.1);
      }
    }
    k.frame = null; lit.frame = null;
  }

  // ---- mapped places
  const facing = (x, z) => {
    // turn a counter towards the nearest corridor
    let best = 1e9, bx = x + axx, bz = z + axz;
    for (const pts of corridors) for (const p of pts) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best && d > 1.5) { best = d; bx = p[0]; bz = p[1]; } }
    const l = Math.hypot(bx - x, bz - z) || 1;
    return [(bx - x) / l, (bz - z) / l];
  };
  const lamps = [];
  const lamp = (x, y, z, power) => { const l = new THREE.PointLight('#ffe2b8', 0, 30, 1.6); l.position.set(x, y, z); l.userData.power = power; lamps.push(l); group.add(l); };
  const places = [];
  for (const p of data.pois || []) {
    if (!inDC(p.x, p.z) && Math.hypot(p.x - B[ri].c[0], p.z - B[ri].c[1]) > 95) continue;
    if (!inDC(p.x, p.z)) continue;
    const [fx, fz] = facing(p.x, p.z);
    const F = frame(p.x, 0.05, p.z, fx, fz);
    k.frame = F; lit.frame = F;
    if (p.k === 'amenity=cafe' || p.k === 'amenity=fast_food') {
      const brand = p.n || 'Café', red = /tim hortons/i.test(brand);
      k.box(4.2, 1.05, 0.7, 0, 0.525, 0, red ? '#7a2018' : '#2f3d4a');
      k.box(4.3, 0.06, 0.8, 0, 1.08, 0, '#d9d3c7');
      k.box(4.4, 2.8, 0.3, 0, 1.4, -2.0, '#3a322c');
      k.box(1.0, 1.3, 0.6, -1.2, 0.65, -1.6, '#8f959c'); k.box(0.7, 0.5, 0.5, 0.4, 1.33, -1.65, '#22262b');
      for (const sx of [-1.9, 1.9]) k.box(0.1, 3.0, 0.1, sx, 1.5, 0.3, '#3a3f47');
      k.box(4.2, 0.6, 0.12, 0, 3.0, 0.3, red ? '#a3261c' : '#1f2a36');
      signs.push(place(sign(3.8, 0.5, [{ t: brand, size: 1, weight: 800 }], { bg: red ? '#a3261c' : '#1f2a36', lit: true, px: 110 }), F, 0, 3.0, 0.365));
      signs.push(place(sign(3.6, 0.8, [{ t: 'Coffee    Tea    Donuts    Bagels', size: 0.3, color: '#f3e9d8' }, { t: 'Soup    Sandwiches    Wraps', size: 0.3, color: '#f3e9d8' }, { t: 'Order here', size: 0.3, color: '#ffcf70', weight: 700 }], { bg: '#241c18', lit: true, px: 110 }), F, 0, 2.15, -1.84));
      // Front-lit pastry shelves, coffee machine, pendant shades and paper cups.
      for(let i=0;i<42;i++) k.box(.027,.85,.027,i*.097-2.0,.56,.365,red?'#a44731':'#4b6573');
      lit.box(3.92,.023,.045,0,.989,.39,'#fff0ba');
      lit.box(3.84,.036,.089,0,2.68,.29,'#fff6de');
      for(const x of [-1.5,-.6,.32,1.28]){
        k.cyl(.012,.77,x,2.8,.89,'#333336',8);
        k.cyl(.155,.18,x,2.45,.89,'#b86332',16);
        lit.cyl(.135,.026,x,2.35,.89,'#ffe5a2',16);
      }
      gl.box(1.23,.48,.48,-1.14,1.37,.08,'#eef7ff');
      for(let row=0;row<3;row++){
        const y=1.13+row*.16;
        k.box(1.22,.02,.46,-1.14,y,.08,'#3e312e');
        lit.box(1.21,.011,.019,-1.14,y+.124,.28,'#ffce86');
        for(let j=0;j<7;j++)k.cyl(.071,.059,-1.65+j*.17,y+.051,.16,['#bb763c','#6e3d26','#ffc98e'][(row+j)%3],10);
      }
      for(let i=0;i<6;i++){
        const x=.08+i*.155;
        k.cyl(.06,.157,x,1.195,.13,red?'#af2819':'#172d42',14);
        k.cyl(.065,.021,x,1.281,.13,'#f9f4d7',14);
      }
      k.box(.36,.26,.07,1.4,1.34,.24,'#182332');
      lit.box(.3,.19,.009,1.4,1.34,.278,'#a7dae9');
      lit.box(.33,.14,.018,1.4,1.15,.29,'#ffdfa0');
      lamp(p.x-fx*.7,2.7,p.z-fz*.7,1.07);
      // staff behind the counter, a line in front of it
      const W = (lx, lz) => [p.x + lx * fz + lz * fx, p.z - lx * fx + lz * fz];
      for (const lx of [-1.2, 0.6]) { const w = W(lx, -0.9); still(w[0], w[1], Math.atan2(fx, fz)); }
      const n = red ? 11 : 5;
      for (let i = 0; i < n; i++) { const w = W(1.2 + Math.sin(i * 0.9) * 0.25, 1.0 + i * 0.75); still(w[0], w[1], Math.atan2(-fx, -fz) + (rnd() - 0.5) * 0.5); }
      lamp(p.x + fx * 1.5, 3.4, p.z + fz * 1.5, 1);
      places.push({ name: brand, x: p.x, z: p.z, fx, fz });
    } else if (p.k === 'amenity=vending_machine') {
      k.box(0.95, 1.85, 0.8, 0, 0.925, 0, p.v && p.v.includes('drinks') ? '#b12a22' : '#2a5ea8');
      lit.box(0.7, 1.1, 0.03, 0, 1.15, 0.41, '#ffffff');
    } else if (p.k === 'amenity=atm') {
      k.box(0.7, 1.6, 0.6, 0, 0.8, 0, '#5b1f2a');
      signs.push(place(sign(0.6, 0.3, [{ t: 'ATM', size: 1, weight: 800 }], { bg: '#8f1d2c', lit: true, px: 160 }), F, 0, 1.4, 0.31));
    } else if (p.k === 'amenity=library') {
      // stacks and reading desks around the library's mapped point
      signs.push(place(sign(5.2, 0.6, [{ t: p.n || 'Library', size: 1, weight: 700 }], { bg: '#20242a', px: 110, double: true }), F, 0, 3.2, 3.2));
      for (const sx of [-2.5, 2.5]) k.box(0.12, 3.5, 0.12, sx, 1.75, 3.2, '#3a3f47');
      const spines = ['#7a2b22', '#274a6d', '#3f6b45', '#8a6a2a', '#4a3a5e', '#8c8273'];
      for (let r = 0; r < 6; r++) {
        const z = -1.5 - r * 1.9;
        if (!inDC(p.x + z * fx, p.z + z * fz)) break;
        k.box(6.4, 1.9, 0.5, 0, 0.95, z, '#6b5a45');
        for (let s = 0; s < 16; s++) for (const y of [0.45, 0.95, 1.45]) for (const e of [-1, 1]) k.box(0.36, 0.36, 0.03, -3 + s * 0.4, y, z + e * 0.255, spines[Math.floor(rnd() * spines.length)]);
      }
      for (const sx of [-5.5, 5.5]) for (let r = 0; r < 3; r++) {
        const z = -2 - r * 3;
        const wx = p.x + sx * fz + z * fx, wz = p.z - sx * fx + z * fz;
        if (!inDC(wx, wz)) continue;
        k.box(1.6, 0.05, 0.8, sx, 0.74, z, '#c9b48f'); k.box(1.5, 0.7, 0.05, sx, 0.36, z, '#8f959c');
        if (rnd() < 0.7) still(wx + fx * 0.6, wz + fz * 0.6, Math.atan2(-fx, -fz), 1, 0.1);
      }
      lamp(p.x - fx * 5, 3.6, p.z - fz * 5, 0.8);
      places.push({ name: p.n, x: p.x, z: p.z, fx, fz });
    }
  }
  k.frame = null; lit.frame = null;
  const hc = hall.world((hall.u0 + hall.u1) / 2, (hall.v0 + hall.v1) / 2, 0);
  lamp(hc[0], 4.2, hc[2], 1.2);
  for (const e of [-0.3, 0.3]) { const w = hall.world(hall.u0 + (hall.u1 - hall.u0) * (0.5 + e), (hall.v0 + hall.v1) / 2, 0); lamp(w[0], 4.2, w[2], 1); }

  group.add(k.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip })));
  const litMat = new THREE.MeshBasicMaterial({ color: '#fff1cf', clippingPlanes: clip, toneMapped: false });
  const galleryGlass = new THREE.Mesh(gl.build(), glassMaterial('#a9d0d6', 0.26, clip));
  galleryGlass.renderOrder = 2;
  group.add(new THREE.Mesh(lit.build(), litMat), galleryGlass, ...signs, people.mesh);

  // ---- people walking the mapped corridors, back and forth
  const walkers = [];
  const paths = corridors.map((pts) => new Path(pts)).filter((p) => p.length > 8).concat(galleryPaths);
  const total = paths.reduce((s, p) => s + p.length, 0);
  const nWalk = Math.min(MAX - np, Math.round(total / 5));
  for (let i = 0; i < nWalk && paths.length; i++) {
    let t = rnd() * total, path = paths[0];
    for (const p of paths) { if (t < p.length) { path = p; break; } t -= p.length; }
    people.dress(np, rnd, 0.7);
    walkers.push({ i: np++, path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, speed: 1.0 + rnd() * 0.6, off: (rnd() - 0.5) * (path.y ? 1.0 : 1.6), ph: rnd() * 6, scale: 1.02 + rnd() * 0.12 });
  }
  people.mesh.count = np;
  const o = [0, 0, 0, 0];
  return {
    group, places, hall, inDC, count: np,
    people,
    step(dt) {
      for (const w of walkers) {
        w.s += w.dir * w.speed * dt;
        if (w.s > w.path.length - 0.5) { w.s = w.path.length - 0.5; w.dir = -1; } else if (w.s < 0.5) { w.s = 0.5; w.dir = 1; }
        w.ph += w.speed * 4.4 * dt;
      }
    },
    update() {
      for (const w of walkers) {
        w.path.at(w.s, o);
        people.put(w.i, o[0] - o[3] * w.off * w.dir, (w.path.y || 0) + 0.05 + Math.abs(Math.sin(w.ph)) * 0.03, o[1] + o[2] * w.off * w.dir, Math.atan2(o[2] * w.dir, o[3] * w.dir), w.ph, 0.55, 0, w.scale);
      }
      people.commit();
    },
    setNight(n) {
      litMat.color.setRGB(0.9 + 0.6 * n, 0.88 + 0.45 * n, 0.8 + 0.15 * n);
      for (const l of lamps) l.intensity = (3 + 26 * n * n) * l.userData.power;
    },
  };
}

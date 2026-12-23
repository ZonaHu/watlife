import * as THREE from 'three';
import { platformTrim } from './night.js';
import { grain } from './props.js';
import { Kit, frame, sign, place, glassMaterial } from './kit.js';
import { People } from './people.js';
import { unflat, mulberry32, clamp, GeoBuilder } from '../util.js';
import { RAIL_Y, FLOOR_Y } from './lrv.js';

export const PLATFORM_Y = RAIL_Y + FLOOR_Y - 0.04;
const TILE = ['#e8eae6', '#e8eae6', '#7f9150', '#3b4148', '#6d8496', '#e8eae6', '#7f9150', '#3b4148'];

/**
 * The University of Waterloo ION stop: an island platform between the two tracks, with canopies,
 * the chequered feature wall, ticket machines, and riders who wait, board and get off.
 * Platform outline, ticket machines and validators come from OpenStreetMap; the furniture between
 * them is laid out by hand from photographs of the stop.
 */
export function buildStation(data, sim, clip) {
  const rails = data.platforms.filter((p) => p.rail).map((p) => unflat(p.p));
  if (!rails.length || !sim.lrt.length) return null;
  const all = rails.flat();
  const mx = all.reduce((t, p) => t + p[0], 0) / all.length, mz = all.reduce((t, p) => t + p[1], 0) / all.length;
  // the platform runs along the tracks; its edges are wherever the trains' doors come to rest
  const o4 = [0, 0, 0, 0];
  const pr0 = sim.lrt[0].path.project(mx, mz);
  sim.lrt[0].path.at(pr0.s, o4);
  let ax = o4[2], az = o4[3];
  // local z runs from the end nearest the bus loop to the far end
  const bus = data.busStops.filter((b) => b.n.includes('University of Waterloo Station'));
  if (bus.length) {
    const bx = bus.reduce((t, b) => t + b.x, 0) / bus.length, bz = bus.reduce((t, b) => t + b.z, 0) / bus.length;
    if ((bx - mx) * ax + (bz - mz) * az > 0) { ax = -ax; az = -az; }
  }
  const tracks = sim.lrt.map((l) => {
    const r = l.path.project(mx, mz);
    l.path.at(r.s, o4);
    return { path: l.path, s: r.s, x: o4[0], z: o4[1], dir: o4[2] * ax + o4[3] * az > 0 ? 1 : -1, dist: r.dist };
  }).filter((t) => t.dist < 9);
  let cx = tracks.reduce((t, k) => t + k.x, 0) / tracks.length, cz = tracks.reduce((t, k) => t + k.z, 0) / tracks.length;
  let u0 = Infinity, u1 = -Infinity;
  for (const p of all) { const u = (p[0] - cx) * ax + (p[1] - cz) * az; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
  const shift = (u0 + u1) / 2;
  cx += shift * ax; cz += shift * az;
  for (const t of tracks) t.s += t.dir * shift;
  const hl = (u1 - u0) / 2 - 0.3;
  const toWorld = (lx, lz, out = {}) => { out.x = cx + lx * az + lz * ax; out.z = cz - lx * ax + lz * az; return out; };
  const toLocal = (x, z, out = {}) => { const dx = x - cx, dz = z - cz; out.x = dx * az - dz * ax; out.z = dx * ax + dz * az; return out; };
  const theta = Math.atan2(ax, az);
  const CLEAR = 1.325 + 0.09; // half a car body plus the gap
  const TL = {};
  /** Platform edges [left, right] in local x at local z. */
  const edge = (z) => {
    const xs = tracks.map((t) => { t.path.at(t.s + t.dir * z, o4); return toLocal(o4[0], o4[1], TL).x; }).sort((p, q) => p - q);
    return xs.length > 1 ? [xs[0] + CLEAR, xs[xs.length - 1] - CLEAR] : xs[0] > 0 ? [xs[0] - CLEAR - 3.6, xs[0] - CLEAR] : [xs[0] + CLEAR, xs[0] + CLEAR + 3.6];
  };
  let hw = Infinity;
  for (let z = -hl; z <= hl; z += 2) { const e = edge(z); hw = Math.min(hw, (e[1] - e[0]) / 2); }
  { const e = edge(0), m = (e[0] + e[1]) / 2; cx += m * az; cz -= m * ax; } // centre the frame on the platform

  const group = new THREE.Group();
  const F0 = frame(cx, 0, cz, ax, az), F = frame(cx, PLATFORM_Y, cz, ax, az);
  const k = new Kit(), g = new Kit(), lit = new Kit();
  g.frame = F; lit.frame = F;
  const steelC = '#4a5059', darkC = '#262a30', concrete = '#8b8a85';

  // ---- slab following the tracks, ramps, tactile edges
  {
    const gb = new GeoBuilder();
    const cTop = new THREE.Color(concrete), cSide = new THREE.Color('#6c6a66'), cY = new THREE.Color('#e8c42c'), cY2 = new THREE.Color('#d2ad1f'), cW = new THREE.Color('#f4f4f0');
    const quad = (x0, z0, x1, z1, x2, z2, x3, z3, y, c) => {
      const a = gb.vert(x0, y, z0, 0, 1, 0, c, {}), b = gb.vert(x1, y, z1, 0, 1, 0, c, {}), d = gb.vert(x2, y, z2, 0, 1, 0, c, {}), e = gb.vert(x3, y, z3, 0, 1, 0, c, {});
      gb.tri(a, d, b); gb.tri(a, e, d); gb.tri(a, b, d); gb.tri(a, d, e);
    };
    const wall = (x0, z0, x1, z1, y0, y1, c, nx) => {
      const a = gb.vert(x0, y0, z0, nx, 0, 0, c, {}), b = gb.vert(x1, y0, z1, nx, 0, 0, c, {}), d = gb.vert(x1, y1, z1, nx, 0, 0, c, {}), e = gb.vert(x0, y1, z0, nx, 0, 0, c, {});
      gb.tri(a, b, d); gb.tri(a, d, e); gb.tri(a, d, b); gb.tri(a, e, d);
    };
    const dz = 0.5, Y = PLATFORM_Y;
    let n = 0;
    for (let z = -hl; z < hl - 1e-6; z += dz, n++) {
      const z2 = Math.min(hl, z + dz), a = edge(z), b = edge(z2);
      quad(a[0], z, a[1], z, b[1], z2, b[0], z2, Y, cTop);
      wall(a[0], z, b[0], z2, 0, Y, cSide, -1);
      wall(a[1], z, b[1], z2, 0, Y, cSide, 1);
      const cy = n % 2 ? cY : cY2;
      quad(a[0] + 0.04, z, a[0] + 0.66, z, b[0] + 0.66, z2, b[0] + 0.04, z2, Y + 0.014, cy);
      quad(a[1] - 0.66, z, a[1] - 0.04, z, b[1] - 0.04, z2, b[1] - 0.66, z2, Y + 0.014, cy);
      quad(a[0] + 0.72, z, a[0] + 0.78, z, b[0] + 0.78, z2, b[0] + 0.72, z2, Y + 0.012, cW);
      quad(a[1] - 0.78, z, a[1] - 0.72, z, b[1] - 0.72, z2, b[1] - 0.78, z2, Y + 0.012, cW);
    }
    const geo = gb.build();
    geo.applyMatrix4(F0);
    const slab = new THREE.Mesh(geo, grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.41, clippingPlanes: clip }), 9.4, 0.21, 0, 1 / 0.9, Math.atan2(ax, az)));
    slab.receiveShadow = slab.castShadow = true;
    group.add(slab);
  }
  const rampL = 6.5, slope = Math.atan2(PLATFORM_Y, rampL);
  k.frame = F0;
  for (const e of [-1, 1]) { const w = edge(e * hl); k.box(w[1] - w[0] - 0.1, 0.3, Math.hypot(rampL, PLATFORM_Y), (w[0] + w[1]) / 2, PLATFORM_Y / 2 - 0.15, e * (hl + rampL / 2), concrete, 0, e * slope); }
  k.frame = F;
  for (let z = -hl + 2; z < hl; z += 2) k.box(hw * 2 - 1.7, 0.006, 0.03, 0, 0.003, z, '#aeaba3');
  // ramp handrails
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const x = s * (hw - 0.22);
    k.bar(x, 1.0, e * hl, x, 1.0 - PLATFORM_Y, e * (hl + rampL), 0.05, steelC, true);
    for (let i = 0; i <= 3; i++) { const t = i / 3; k.bar(x, -PLATFORM_Y * t, e * (hl + rampL * t), x, 1.0 - PLATFORM_Y * t, e * (hl + rampL * t), 0.05, steelC, true); }
  }

  // ---- shelters
  const rw = hw - 0.25;
  const shelters = [[-hl + 13, -hl + 31], [Math.max(-hl + 36, 2), Math.min(hl - 10, 22)]].filter(([a, b]) => b - a > 8);
  const signs = [];
  const addSign = (m, x, y, z, ry) => { signs.push(place(m, F, x, y, z, ry)); };
  shelters.forEach(([z0, z1], si) => {
    const len = z1 - z0, zc = (z0 + z1) / 2, bays = Math.round(len / 4.5), step = len / bays;
    for (let i = 0; i <= bays; i++) {
      const z = z0 + i * step;
      for (const x of [-0.32, 0.32]) k.box(0.14, 3.3, 0.14, x, 1.65, z, steelC);
      k.box(rw * 2, 0.18, 0.16, 0, 3.3, z, steelC);
      for (const e of [-1, 1]) k.bar(e * 0.32, 2.5, z, e * (rw - 0.3), 3.24, z, 0.07, steelC);
    }
    k.box(rw * 2 + 0.1, 0.09, len + 0.8, 0, 3.46, zc, '#7b8087');
    for (const e of [-1, 1]) k.box(0.1, 0.22, len + 0.8, e * (rw + 0.05), 3.42, zc, darkC);
    for (const e of [-1, 1]) k.box(rw * 2 + 0.1, 0.22, 0.1, 0, 3.42, zc + e * (len / 2 + 0.4), darkC);
    for (let z = z0; z < z1; z += 0.9) k.box(rw * 2 - 0.1, 0.012, 0.06, 0, 3.51, z + 0.45, '#b9bdc2');
    g.box(1.0, 0.03, len, 0, 3.52, zc, '#ffffff');
    for (const e of [-1, 1]) lit.box(0.1, 0.035, len - 0.6, e * (rw - 0.55), 3.38, zc, '#ffffff');
    // windscreens with benches in every other bay
    for (let i = 0; i < bays; i++) {
      if (i % 2 !== si % 2) continue;
      const z = z0 + (i + 0.5) * step, w = step - 0.5;
      g.box(0.03, 1.75, w, 0, 1.3, z, '#ffffff');
      k.box(0.07, 0.07, w, 0, 2.2, z, steelC);
      k.box(0.07, 0.07, w, 0, 0.4, z, steelC);
      for (const e of [-1, 1]) {
        k.box(0.44, 0.06, w - 0.9, e * 0.34, 0.47, z, '#9a6d43');
        k.box(0.05, 0.4, w - 0.9, e * 0.1, 0.72, z, '#9a6d43');
        for (const dz of [-1, 1]) k.box(0.4, 0.46, 0.06, e * 0.34, 0.23, z + dz * (w / 2 - 0.6), steelC);
      }
      // station name facing each track
      for (const e of [-1, 1]) {
        addSign(sign(Math.min(3.0, w - 0.4), 0.34, [{ t: 'University of Waterloo', size: 1 }], { bg: '#1d2127', fg: '#f2f3f4', px: 128 }), e * 0.06, 2.45, z, e * Math.PI / 2);
      }
    }
    // next-train boards hung across the platform, readable from either end
    for (const zz of [z0 + step * 0.5, z1 - step * 0.5]) {
      k.box(2.3, 0.66, 0.12, 0, 2.8, zz, darkC);
      for (const sx of [-0.95, 0.95]) k.box(0.04, 0.3, 0.04, sx, 3.2, zz, steelC);
      for (const e of [-1, 1]) {
        const dest = e > 0 ? 'Conestoga' : 'Fairway';
        addSign(sign(2.2, 0.6, [
          { t: 'ION 301  ·  University of Waterloo', size: 0.2, color: '#8fb6ff', align: 'left', weight: 600 },
          { t: '301  ' + dest, size: 0.3, color: '#ffb52e', align: 'left', weight: 700 },
          { t: '301  ' + dest, size: 0.26, color: '#d79a2b', align: 'left', weight: 600 },
          { t: 'Next trains · Prochains trains', size: 0.16, color: '#8a939d', align: 'left', weight: 500 },
        ], { bg: '#0a0b0d', lit: true, px: 160, pad: 0.04, draw: (c, w, h) => {
          c.textAlign = 'right'; c.textBaseline = 'middle';
          c.fillStyle = '#ffb52e'; c.font = `700 ${Math.round(h * 0.21)}px "Helvetica Neue", Arial, sans-serif`; c.fillText('3 min', w * 0.96, h * 0.385);
          c.fillStyle = '#d79a2b'; c.font = `600 ${Math.round(h * 0.18)}px "Helvetica Neue", Arial, sans-serif`; c.fillText('13 min', w * 0.96, h * 0.65);
          c.fillStyle = '#e8eaec'; c.font = `600 ${Math.round(h * 0.15)}px "Helvetica Neue", Arial, sans-serif`; c.fillText('ION', w * 0.96, h * 0.12);
          c.fillStyle = '#2a2f36'; c.fillRect(w * 0.04, h * 0.235, w * 0.92, h * 0.012);
        } }), 0, 2.8, zz + e * 0.065, e > 0 ? 0 : Math.PI);
      }
    }
  });

  // ---- chequered feature wall by the entrance, name board on top
  const wz = -hl + 5.2, cols = 5, rowsN = 5, T = 0.86;
  const rnd = mulberry32(60042);
  k.box(0.3, rowsN * T + 0.1, cols * T + 0.1, 0, (rowsN * T) / 2 + 0.05, wz, '#585e66');
  for (let c = 0; c < cols; c++) for (let r = 0; r < rowsN; r++) {
    const col = TILE[Math.floor(rnd() * TILE.length)];
    for (const e of [-1, 1]) k.box(0.05, T - 0.05, T - 0.05, e * 0.165, r * T + T / 2 + 0.05, wz + (c - (cols - 1) / 2) * T, col);
  }
  k.box(0.2, 0.7, cols * T + 0.1, 0, rowsN * T + 0.45, wz, '#1d2127');
  for (const e of [-1, 1]) {
    addSign(sign(cols * T, 0.62, [{ t: 'University of Waterloo', size: 0.62, weight: 700 }, { t: 'ION 301', size: 0.38, color: '#8fb6ff', weight: 600 }], { bg: '#1d2127', px: 128 }), e * 0.105, rowsN * T + 0.45, wz, e * Math.PI / 2);
  }

  // ---- ticket machines and fare validators where OSM maps them
  const L = {};
  const near = (p) => { toLocal(p.x, p.z, L); return Math.abs(L.x) < hw + 3 && Math.abs(L.z) < hl + 12; };
  let nTvm = 0;
  for (const p of data.pois || []) {
    if (!near(p)) continue;
    const z = clamp(L.z, -hl + 1, hl - 1);
    if (p.k === 'amenity=vending_machine' && p.v === 'public_transport_tickets') {
      const x = nTvm++ % 2 ? 0.0 : 0.0;
      k.box(0.6, 1.85, 0.9, x, 0.925, z, '#3b4149');
      k.box(0.62, 0.22, 0.92, x, 1.74, z, '#1b4c9c');
      for (const e of [-1, 1]) {
        addSign(sign(0.5, 0.42, [{ t: 'Fares', size: 0.45, weight: 700 }, { t: 'Tickets · Cards', size: 0.3, color: '#bfe0ff' }], { bg: '#0e2a52', lit: true, px: 200 }), x + e * 0.305, 1.25, z, e * Math.PI / 2);
        k.box(0.03, 0.2, 0.4, x + e * 0.3, 0.8, z, '#15181c');
      }
    } else if (p.k === 'amenity=ticket_validator') {
      const x = clamp(L.x, -hw + 0.9, hw - 0.9);
      k.box(0.16, 1.1, 0.2, x, 0.55, z, '#5b6470');
      k.box(0.2, 0.3, 0.26, x, 1.2, z, '#1b4c9c');
      lit.box(0.02, 0.14, 0.14, x + 0.105, 1.22, z, '#ffffff');
    }
  }
  // information pylon and light poles on the open stretches
  k.box(0.18, 2.3, 0.18, 0.7, 1.15, -hl + 8.6, '#b9bec4');
  k.box(0.08, 1.3, 0.95, 0.7, 1.45, -hl + 9.3, '#2a2f36');
  addSign(sign(0.9, 1.2, [{ t: 'ION', size: 0.2, weight: 800, color: '#8fb6ff' }, { t: 'System map', size: 0.12 }, { t: 'Plan du réseau', size: 0.1, color: '#aab3bd' }, { t: '', size: 0.58 }], {
    bg: '#f2f3f1', fg: '#1d2127', px: 128,
    draw: (c, w, h) => {
      c.strokeStyle = '#1b4c9c'; c.lineWidth = h * 0.03; c.beginPath(); c.moveTo(w * 0.2, h * 0.5); c.lineTo(w * 0.35, h * 0.62); c.lineTo(w * 0.6, h * 0.66); c.lineTo(w * 0.8, h * 0.9); c.stroke();
      c.fillStyle = '#1b4c9c';
      for (const [x, y] of [[0.2, 0.5], [0.35, 0.62], [0.6, 0.66], [0.8, 0.9]]) { c.beginPath(); c.arc(w * x, h * y, h * 0.025, 0, 7); c.fill(); }
    },
  }), 0.745, 1.45, -hl + 9.3, Math.PI / 2);
  const poles = [];
  for (let z = -hl + 2; z <= hl - 1; z += 9) {
    if (shelters.some(([a, b]) => z > a - 2 && z < b + 2) || Math.abs(z - wz) < 4) continue;
    poles.push(z);
    k.cyl(0.07, 4.6, 0, 2.3, z, steelC, 8);
    k.box(1.5, 0.08, 0.2, 0, 4.6, z, steelC);
    for (const e of [-1, 1]) lit.box(0.5, 0.04, 0.18, e * 0.5, 4.55, z, '#ffffff');
  }
  // fences along the outer side of each track
  const fx = hw + 4.25;
  for (const e of [-1, 1]) {
    for (let z = -hl + 3; z <= hl - 3; z += 2.4) k.box(0.05, 1.3, 0.05, e * fx, 0.65 - PLATFORM_Y, z, darkC);
    for (const y of [0.35, 0.8, 1.25]) k.box(0.03, 0.03, hl * 2 - 6, e * fx, y - PLATFORM_Y, 0, darkC);
  }

  // ---- trusses, heaters, cameras, column uplights, poster cases, exit signs, bins
  const glowK = new Kit();
  glowK.frame = F;
  const pools = [];
  const STOPS = ['Conestoga', 'Northfield', 'Research and Technology', 'University of Waterloo', 'Laurier–Waterloo Park', 'Waterloo Public Square', 'Willis Way', 'Allen', 'Grand River Hospital', 'Central Station', 'Victoria Park', 'Kitchener City Hall', 'Queen', 'Frederick', 'Kitchener Market', 'Borden', 'Mill', 'Block Line', 'Fairway'];
  const routePoster = () => sign(1.3, 1.7, [], { bg: '#f4f5f3', lit: true, px: 150, draw: (c, w, h) => {
    c.fillStyle = '#1b4c9c'; c.fillRect(0, 0, w, h * 0.13);
    c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `800 ${Math.round(h * 0.06)}px "Helvetica Neue", Arial, sans-serif`; c.fillText('ION 301', w * 0.07, h * 0.068);
    c.font = `500 ${Math.round(h * 0.026)}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'right'; c.fillText('Conestoga  –  Fairway', w * 0.93, h * 0.068);
    const y0 = h * 0.185, dy = (h * 0.78) / (STOPS.length - 1), x = w * 0.16;
    c.strokeStyle = '#1b4c9c'; c.lineWidth = w * 0.022; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + dy * (STOPS.length - 1)); c.stroke();
    STOPS.forEach((n, i) => {
      const here = n === 'University of Waterloo', y = y0 + i * dy;
      c.fillStyle = here ? '#e0a020' : '#ffffff'; c.strokeStyle = '#1b4c9c'; c.lineWidth = w * 0.01;
      c.beginPath(); c.arc(x, y, w * (here ? 0.026 : 0.017), 0, 7); c.fill(); c.stroke();
      c.fillStyle = here ? '#12161b' : '#3a4149'; c.textAlign = 'left';
      c.font = `${here ? 800 : 500} ${Math.round(h * (here ? 0.031 : 0.026))}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(n + (here ? '   ◀ you are here' : ''), x + w * 0.07, y);
    });
  } });
  const safetyPoster = () => sign(1.3, 1.7, [
    { t: 'Stand behind', size: 0.16, weight: 800, color: '#12161b' }, { t: 'the yellow line', size: 0.16, weight: 800, color: '#12161b' },
    { t: 'Restez derrière la ligne jaune', size: 0.07, weight: 600, color: '#2c3238' }, { t: '', size: 0.5 },
  ], { bg: '#f2c318', lit: true, px: 150, draw: (c, w, h) => {
    c.fillStyle = '#12161b'; c.fillRect(w * 0.1, h * 0.86, w * 0.8, h * 0.035);
    c.fillStyle = '#12161b'; c.beginPath(); c.arc(w * 0.5, h * 0.56, w * 0.07, 0, 7); c.fill();
    c.fillRect(w * 0.43, h * 0.62, w * 0.14, h * 0.15); c.fillRect(w * 0.435, h * 0.77, w * 0.055, h * 0.085); c.fillRect(w * 0.51, h * 0.77, w * 0.055, h * 0.085);
    c.fillStyle = '#f4f5f3'; c.fillRect(w * 0.1, h * 0.895, w * 0.8, h * 0.02);
  } });
  const exitSign = (t) => sign(1.5, 0.3, [{ t, size: 0.8, weight: 700, color: '#f2f3f4' }], { bg: '#16703c', lit: true, px: 160 });
  shelters.forEach(([z0, z1], si) => {
    const len = z1 - z0, bays = Math.round(len / 4.5), step = len / bays;
    let posters = 0;
    for (let i = 0; i < bays; i++) {
      const za = z0 + i * step, zb = za + step, zm = (za + zb) / 2;
      for (const x of [-0.32, 0.32]) { k.bar(x, 3.22, za, x, 2.9, zm, 0.05, steelC, true); k.bar(x, 2.9, zm, x, 3.22, zb, 0.05, steelC, true); }
      for (const e of [-1, 1]) k.box(0.06, 0.1, step, e * (rw - 0.9), 3.36, zm, '#3a4048');
      for (const x of [-0.56, 0.56]) { k.cyl(0.11, 0.05, x, 0.03, za, '#2a2d33', 10); lit.cyl(0.075, 0.014, x, 0.06, za, '#ffffff', 10); pools.push([x * 1.6, za, 1.7]); }
      pools.push([0, zm, 4.4]);
      if (i % 2 === si % 2) {
        // radiant heaters over the benches
        for (const e of [-1, 1]) { k.box(0.46, 0.08, 1.3, e * 0.8, 3.14, zm, '#2a2d33'); glowK.box(0.32, 0.02, 1.16, e * 0.8, 3.095, zm, '#ff7a2a'); k.box(0.03, 0.2, 0.03, e * 0.8, 3.27, zm, steelC); }
      } else {
        // camera and speaker on the truss, poster case between the columns
        k.box(0.12, 0.12, 0.26, 0.32, 2.98, za + 0.24, '#e8eaec', 0, 0.3);
        glowK.box(0.03, 0.03, 0.012, 0.32, 2.94, za + 0.375, '#ff3020');
        k.cyl(0.11, 0.2, -0.32, 3.0, zb - 0.22, '#d9dbdd', 10, Math.PI / 2);
        if (posters < 2) {
          const pw = 1.36;
          k.box(0.1, 1.84, pw + 0.1, 0, 1.22, zm, '#22262b');
          for (const dz of [-1, 1]) k.box(0.08, 0.3, 0.08, 0, 0.15, zm + dz * (pw / 2 - 0.1), steelC);
          for (const e of [-1, 1]) addSign((posters + (e > 0 ? 0 : 1)) % 2 ? safetyPoster() : routePoster(), e * 0.056, 1.22, zm, e * Math.PI / 2);
          posters++;
        }
      }
    }
    // exit signs at the ends, litter and recycling bins
    k.box(1.6, 0.36, 0.08, 0, 3.02, z0 - 0.05, darkC);
    addSign(exitSign('↑  Exit · Sortie'), 0, 3.02, z0 + 0.0, 0);
    k.box(1.6, 0.36, 0.08, 0, 3.02, z1 + 0.05, darkC);
    addSign(exitSign('↑  Exit · Sortie'), 0, 3.02, z1 + 0.0, Math.PI);
    for (const [dx, c] of [[-0.3, '#2c3238'], [0.3, '#1b4c9c']]) {
      k.box(0.5, 0.95, 0.5, dx, 0.475, z1 + 1.5, c);
      k.box(0.54, 0.06, 0.54, dx, 0.98, z1 + 1.5, '#15181c');
      k.box(0.3, 0.1, 0.52, dx, 0.8, z1 + 1.5, '#0c0e11');
    }
  });
  for (let z = -hl + 2; z <= hl - 1; z += 9) pools.push([0, z, 5.5]);

  const trim = platformTrim({group,F,shelters,hl,rw,edge,clip,signs});
  const lamps = [];
  const addLamp = (x, y, z, power) => {
    const l = new THREE.PointLight('#ffe8c7', 0, 26, 1.7);
    const w = toWorld(x, z, {});
    l.position.set(w.x, PLATFORM_Y + y, w.z);
    l.userData.power = power;
    lamps.push(l);
    group.add(l);
  };
  for (const [z0, z1] of shelters) { addLamp(0, 3.0, z0 + (z1 - z0) * 0.25, 1); addLamp(0, 3.0, z0 + (z1 - z0) * 0.75, 1); }
  addLamp(1.2, 3.2, wz, 0.8);
  const solid = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, clippingPlanes: clip }));
  const glass = new THREE.Mesh(g.build(), glassMaterial('#a9c9d6', 0.3, clip));
  glass.renderOrder = 2;
  const litMat = new THREE.MeshBasicMaterial({ color: '#fff1cf', clippingPlanes: clip, toneMapped: false });
  const litMesh = new THREE.Mesh(lit.build(), litMat);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: clip, toneMapped: false });
  const glowMesh = new THREE.Mesh(glowK.build(), glowMat);
  // warm pools of light on the deck under every fitting (fades in at night)
  const poolMat = new THREE.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, clippingPlanes: clip, toneMapped: false });
  poolMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz * 2.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float d = clamp(1.0 - length(vPool), 0.0, 1.0); diffuseColor.a *= d * d; }');
  };
  const poolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, pools.length);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), w = {};
    pools.forEach(([x, z, r], i) => {
      toWorld(x, z, w);
      poolMesh.setMatrixAt(i, m4.compose(new THREE.Vector3(w.x, PLATFORM_Y + 0.012, w.z), q, new THREE.Vector3(r * 2, 1, r * 2)));
    });
  }
  poolMesh.renderOrder = 2;
  poolMesh.visible = false;
  poolMesh.frustumCulled = false;
  group.add(solid, glass, litMesh, glowMesh, poolMesh, ...signs);

  // ================================================================ riders
  const MAX = 150;
  const people = new People(MAX, sim.glow, clip, 'high');
  people.mesh.count = MAX;
  for (let i = 0; i < MAX; i++) people.hide(i);
  group.add(people.mesh);
  const prnd = mulberry32(4401);
  const agents = [];
  const free = [];
  for (let i = MAX - 1; i >= 0; i--) free.push(i);
  const inShelter = (z) => shelters.some(([a, b]) => z > a && z < b);
  const waitSpot = (side) => {
    // riders bunch under the canopies and thin out towards the ends
    let z;
    for (let t = 0; t < 6; t++) { z = (prnd() * 2 - 1) * (hl - 4); if (inShelter(z) || prnd() < 0.3) break; }
    return { x: side * (0.5 + prnd() * Math.max(0.2, hw - 1.5)), z };
  };
  const spawn = (state, x, z, side) => {
    if (!free.length) return null;
    const i = free.pop();
    people.dress(i, prnd, 0.6);
    const a = { i, state, x, z, side, tx: x, tz: z, speed: 1.15 + prnd() * 0.5, ph: prnd() * 6.28, hd: 0, scale: 1.02 + prnd() * 0.13, wait: 0, y: 0 };
    agents.push(a);
    return a;
  };
  const arrive = () => {
    const side = prnd() < 0.5 ? 1 : -1, end = prnd() < 0.72 ? -1 : 1;
    const a = spawn('walk', (prnd() - 0.5) * 1.6, end * (hl + rampL), side);
    if (a) { const s = waitSpot(side); a.tx = s.x; a.tz = s.z; a.next = 'wait'; }
  };
  // a few people sit on the benches
  shelters.forEach(([z0, z1], si) => {
    const len = z1 - z0, bays = Math.round(len / 4.5), step = len / bays;
    for (let b = 0; b < bays; b++) {
      if (b % 2 !== si % 2) continue;
      for (const e of [-1, 1]) for (let s = 0; s < 2; s++) {
        if (prnd() < 0.45) continue;
        const a = spawn('sit', e * 0.36, z0 + (b + 0.5) * step + (s ? 0.7 : -0.7) + (prnd() - 0.5) * 0.3, e);
        if (a) a.hd = e > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  });
  for (let n = 0; n < 48; n++) {
    const side = n % 2 ? 1 : -1, s = waitSpot(side);
    const a = spawn('wait', s.x, s.z, side);
    if (a) a.hd = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  const TARGET = 48;
  let trickle = 0;
  const served = new Map();
  const pts = [];

  const step = (dt) => {
    trickle -= dt;
    const waiting = agents.reduce((s, a) => s + (a.state === 'wait' || a.next === 'wait' ? 1 : 0), 0);
    if (trickle <= 0 && waiting < TARGET) { arrive(); trickle = 0.7 + prnd() * 1.6; }
    // trains with their doors open at this platform
    for (const t of sim.trains) {
      const open = t.dwell > 0 && t.door > 0.85;
      if (!open) { if (t.dwell <= 0) served.delete(t); continue; }
      t.model.doorPoints(t.side, pts);
      if (!pts.length) continue;
      toLocal(pts[0].x, pts[0].z, L);
      if (Math.abs(L.z) > hl + 20 || Math.abs(L.x) > hw + 3) continue;
      const side = L.x > 0 ? 1 : -1;
      const doorsL = pts.map((p) => toLocal(p.x, p.z, {}));
      let st = served.get(t);
      if (!st) {
        served.set(t, (st = { off: 5 + Math.floor(prnd() * 7), timer: 0 }));
        for (const a of agents) {
          if (a.state !== 'wait' || a.side !== side) continue;
          let d = doorsL[0];
          for (const q of doorsL) if (Math.abs(q.z - a.z) < Math.abs(d.z - a.z)) d = q;
          a.state = 'walk'; a.next = 'board'; a.wait = 1.2 + prnd() * 2.5;
          a.tx = side * (hw + 0.55); a.tz = d.z + (prnd() - 0.5) * 0.7;
        }
      }
      // people getting off, a couple per door every moment
      st.timer -= dt;
      if (st.off > 0 && st.timer <= 0) {
        st.timer = 0.35 + prnd() * 0.5;
        st.off--;
        const d = doorsL[Math.floor(prnd() * doorsL.length)];
        const a = spawn('walk', side * (hw + 0.5), d.z + (prnd() - 0.5) * 0.5, side);
        if (a) { a.tx = (prnd() - 0.5) * 1.4; a.tz = (prnd() < 0.72 ? -1 : 1) * (hl + rampL + 1); a.next = 'gone'; a.via = side * (hw - 1.1); }
      }
    }
    for (let n = agents.length - 1; n >= 0; n--) {
      const a = agents[n];
      if (a.state !== 'walk') continue;
      if (a.wait > 0) { a.wait -= dt; continue; }
      // step in from the platform edge before heading along it
      let tx = a.tx, tz = a.tz;
      if (a.via !== undefined) {
        if (Math.abs(a.x - a.via) > 0.15 && Math.abs(a.x) > Math.abs(a.via)) { tx = a.via; tz = a.z; } else a.via = undefined;
      }
      const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
      if (d < 0.12) {
        if (a.via !== undefined) continue;
        if (a.next === 'wait') { a.state = 'wait'; a.hd = a.side > 0 ? Math.PI / 2 : -Math.PI / 2; }
        else { people.hide(a.i); free.push(a.i); agents.splice(n, 1); }
        continue;
      }
      // boarding riders only move while the doors are open
      if (a.next === 'board' && Math.abs(a.x) > hw - 0.4 && ![...served.keys()].some((t) => t.door > 0.5)) { a.next = 'wait'; a.tx = a.side * (hw - 1.2); continue; }
      const sp = Math.min(a.speed * dt, d);
      a.x += (dx / d) * sp; a.z += (dz / d) * sp;
      a.hd = Math.atan2(dx, dz);
      a.ph += a.speed * 4.4 * dt;
    }
  };

  const shadowTex=document.createElement('canvas');shadowTex.width=shadowTex.height=64;
  const ctx=shadowTex.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#040716e6');gradient.addColorStop(.55,'#04071655');gradient.addColorStop(1,'#04071600');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const feet=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.08,.84).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowTex),transparent:true,depthWrite:false}),MAX);
  feet.frustumCulled=false;feet.renderOrder=4;group.add(feet);
  const contact=new THREE.Matrix4();
  const W = {};
  const update = () => {
    feet.count=0;
    let end=0;
    for (const a of agents) {
      end=Math.max(end,a.i+1);
      toWorld(a.x, a.z, W);
      const out = Math.abs(a.z) - hl;
      const y = out > 0 ? PLATFORM_Y * (1 - clamp(out / rampL, 0, 1)) : PLATFORM_Y;
      const moving = a.state === 'walk' && a.wait <= 0;
      if(out<0)feet.setMatrixAt(feet.count++,contact.makeTranslation(W.x,y+.032,W.z));
      people.put(a.i, W.x, y + (a.state === 'sit' ? 0.02 : 0), W.z, a.hd + theta, moving ? a.ph : a.ph + sim.time * 0.6, moving ? 0.55 : 0.05, a.state === 'sit' ? 1 : 0, a.scale, 0.02);
    }
    feet.instanceMatrix.needsUpdate=true;
    people.mesh.count=end;
    people.commit();
  };

  return {
    group, people, step, update, toWorld, toLocal, hl, hw, theta, axis: [ax, az], centre: [cx, cz], riders: () => agents.length,
    setNight(n) {
      litMat.color.setRGB(0.9 + .68*n, 0.88 + .82*n, 0.8 + 1.1*n);
      for (const l of lamps) l.intensity = 21 * l.userData.power * n * n;
      glowMat.color.setScalar(0.3 + 2.6 * n);
      trim(n);
      poolMat.opacity = 0.28 * n * n;
      poolMesh.visible = n > 0.03;
    },
  };
}

import * as THREE from 'three';
import { Kit, frame, sign, place, glassMaterial } from './kit.js';
import { People } from './people.js';
import { busGeometries } from './props.js';
import { unflat, mulberry32 } from '../util.js';

/**
 * Bus loop beside the ION stop. Stop positions, names and the route numbers on the signs are the
 * ones OpenStreetMap records for each stop; shelters, buses at the kerb and riders are set dressing.
 */
export function buildTerminal(data, zone, sim, clip) {
  const stops = (data.pois || []).filter((p) => p.k === 'highway=bus_stop' && Math.hypot(p.x - zone.x, p.z - zone.z) < zone.r + 60);
  if (!stops.length) return null;
  const group = new THREE.Group();
  const rnd = mulberry32(3301);
  const k = new Kit(), g = new Kit(), lit = new Kit();
  const signs = [];
  // long axis of every bus platform, so shelters and buses line up with the kerb
  const bays = data.platforms.filter((p) => !p.rail).map((p) => {
    const pts = unflat(p.p);
    let best = 0, A = pts[0], B = pts[1];
    for (const a of pts) for (const b of pts) { const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; if (d > best) { best = d; A = a; B = b; } }
    const l = Math.sqrt(best) || 1;
    return { cx: pts.reduce((s, q) => s + q[0], 0) / pts.length, cz: pts.reduce((s, q) => s + q[1], 0) / pts.length, ax: (B[0] - A[0]) / l, az: (B[1] - A[1]) / l, len: l };
  });
  const people = new People(90, sim.glow, clip);
  let np = 0;
  const busG = busGeometries();
  const busMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, clippingPlanes: clip });
  const winMat = new THREE.MeshBasicMaterial({ color: '#1b2530', clippingPlanes: clip });
  const lamps = [];
  stops.forEach((s, si) => {
    let bay = null, bd = 30;
    for (const b of bays) { const d = Math.hypot(b.cx - s.x, b.cz - s.z); if (d < Math.max(bd, 0) && d < b.len / 2 + 12) { bd = d; bay = b; } }
    let ax = 1, az = 0, sx = s.x, sz = s.z, side = 1, y = 0;
    if (bay) {
      ax = bay.ax; az = bay.az;
      const t = (s.x - bay.cx) * ax + (s.z - bay.cz) * az;
      sx = bay.cx + ax * t; sz = bay.cz + az * t; y = 0.42;
      side = (s.x - sx) * az - (s.z - sz) * ax >= 0 ? 1 : -1; // which side of the island the kerb is on
    }
    const F = frame(sx, y, sz, ax, az);
    k.frame = F; g.frame = F; lit.frame = F;
    // shelter: steel frame, glass back and ends, bench
    for (const z of [-2.1, 2.1]) for (const x of [-0.55, 0.55]) k.box(0.08, 2.5, 0.08, x, 1.25, z, '#3a3f47');
    k.box(1.7, 0.1, 4.8, 0, 2.55, 0, '#1d63ae');
    k.box(1.72, 0.05, 4.82, 0, 2.62, 0, '#d5d8da');
    g.box(0.03, 2.0, 4.1, -side * 0.55, 1.3, 0, '#ffffff');
    for (const z of [-2.1, 2.1]) g.box(0.9, 2.0, 0.03, -side * 0.1, 1.3, z, '#ffffff');
    k.box(0.4, 0.06, 2.6, -side * 0.3, 0.47, 0, '#9a6d43');
    for (const z of [-1.1, 1.1]) k.box(0.36, 0.45, 0.06, -side * 0.3, 0.23, z, '#3a3f47');
    lit.box(0.12, 0.03, 4.0, 0, 2.48, 0, '#ffffff');
    // stop flag with the routes OSM lists here
    const routes = (s.routes || '').split(';').filter(Boolean);
    k.cyl(0.04, 3.0, side * 0.75, 1.5, 3.2, '#8b9199', 6);
    const net = (s.net || '').includes('GO') ? 'GO' : 'GRT';
    const flag = sign(0.62, 0.95, [{ t: net, size: 0.26, weight: 800, color: '#ffffff' }, ...(routes.length ? routes.slice(0, 4).map((r) => ({ t: r, size: 0.74 / Math.min(4, routes.length) * 0.9, weight: 800, color: '#ffe27a' })) : [{ t: 'Bus', size: 0.5 }])], { bg: net === 'GO' ? '#1f6b3a' : '#1d63ae', px: 160, double: true });
    signs.push(place(flag, F, side * 0.75, 2.55, 3.2, Math.PI / 2));
    if (s.n) signs.push(place(sign(3.2, 0.3, [{ t: s.n + (s.bay ? '  ·  Bay ' + s.bay : ''), size: 1 }], { bg: '#20242a', px: 110, double: true }), F, -side * 0.57, 2.3, 0, Math.PI / 2));
    // riders
    const W = (lx, lz) => [sx + lx * az + lz * ax, sz - lx * ax + lz * az];
    const n = 2 + Math.floor(rnd() * 5);
    for (let i = 0; i < n && np < 90; i++) {
      const sit = i < 2 && rnd() < 0.6;
      const w = sit ? W(-side * 0.3, -0.8 + i * 1.2) : W(side * (0.2 + rnd() * 0.9), (rnd() - 0.5) * 7);
      people.dress(np, rnd, sit ? 0.2 : 0.6);
      people.put(np++, w[0], y + (sit ? 0.1 : 0), w[1], Math.atan2(ax, az) + side * Math.PI / 2 + (sit ? 0 : (rnd() - 0.5)), rnd() * 6, sit ? 0 : 0.04, sit ? 1 : 0, 1.02 + rnd() * 0.12, 0.1);
    }
    // a bus waiting at every other bay, showing one of the stop's routes
    if (bay && routes.length && si % 2 === 0) {
      const bx = sx + side * az * 3.1 + ax * 1.5, bz = sz - side * ax * 3.1 + az * 1.5;
      const dir = side > 0 ? -1 : 1; // keep the kerb on the right-hand side of the bus
      const bf = frame(bx, 0, bz, ax * dir, az * dir);
      const body = new THREE.Mesh(busG.body, busMat), win = new THREE.Mesh(busG.glass, winMat);
      body.castShadow = true;
      body.matrixAutoUpdate = win.matrixAutoUpdate = false;
      body.matrix.copy(bf); win.matrix.copy(bf);
      group.add(body, win);
      const head = sign(1.9, 0.34, [{ t: routes[0] + (net === 'GO' ? '  GO' : ''), size: 0.9, weight: 800, color: '#ffb52e' }], { bg: '#0b0c0e', lit: true, px: 140 });
      signs.push(place(head, bf, 0, 2.72, 6.03));
    }
    if (si % 2 === 0) { const l = new THREE.PointLight('#ffe9c4', 0, 20, 1.7); l.position.set(sx, y + 2.3, sz); lamps.push(l); group.add(l); }
  });
  people.mesh.count = np;
  people.commit();
  group.add(k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, clippingPlanes: clip })));
  const glass = new THREE.Mesh(g.build(), glassMaterial('#a9c9d6', 0.3, clip));
  glass.renderOrder = 2;
  const litMat = new THREE.MeshBasicMaterial({ color: '#fff1cf', clippingPlanes: clip, toneMapped: false });
  group.add(glass, new THREE.Mesh(lit.build(), litMat), people.mesh, ...signs);
  return {
    group, stops: stops.length,
    setNight(n) {
      litMat.color.setRGB(0.9 + 0.22 * n, 0.88 + 0.14 * n, 0.8 + 0.02 * n);
      winMat.color.set('#1b2530').lerp(new THREE.Color(0.5, 0.44, 0.33), n);
      for (const l of lamps) l.intensity = 18 * n * n;
    },
  };
}

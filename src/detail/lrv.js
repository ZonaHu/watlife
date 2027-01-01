import * as THREE from 'three';
import { Kit, sign, glassMaterial } from './kit.js';
import { mulberry32 } from '../util.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Five-section low-floor light rail vehicle in the white / black window band / blue roofline scheme
// that the ION fleet wears. Local frame: +z is the direction of travel, +x is the left-hand side.
export const MODULES = [7.2, 4.4, 7.2, 4.4, 7.2];
export const TRAIN_LEN = MODULES.reduce((a, b) => a + b, 0);
export const RAIL_Y = 0.2;      // top of rail above the ground plane
export const FLOOR_Y = 0.42;    // low floor above the rail
const W = 2.65, HW = W / 2, DOOR_W = 1.36;
const C = { white: '#f1f2f0', black: '#14171b', blue: '#1b4c9c', grey: '#868c94', dark: '#272b31', seat: '#1d48a8', pole: '#e6bf1c', floor: '#50555c' };
const KINDS = ['cab', 'mid', 'centre', 'mid', 'cab'];
const JACKETS = ['#a8392f', '#2a4f86', '#c79a2c', '#22252b', '#cfcabf', '#3d6f4d', '#56467a', '#b3632c', '#5d6b78', '#2f6a70', '#2b3340', '#3a4a5e'];
const SKINS = ['#f1c9a5', '#e0ac82', '#c68f63', '#a16d48', '#7a5236'];
const HAIR = ['#15120f', '#2a1c12', '#5a3d22', '#c9a760', '#4a4a4c', '#b33a2c', '#2a5ea8'];

// Cross-section of the body side: how far the skin lies inside the full width at each height.
const SIDE = [[0.27, 0.05], [0.42, 0.012], [0.58, 0], [1.2, 0], [2.0, 0.004], [2.5, 0.016], [2.67, 0.03], [2.8, 0.055], [2.92, 0.11], [3.0, 0.19], [3.06, 0.32], [3.09, 0.55]];
// The front: how far the cab reaches forward at each height.
const FRONT = [[0.27, 1.42], [0.42, 1.58], [0.75, 1.67], [1.05, 1.66], [1.25, 1.58], [1.7, 1.4], [2.2, 1.18], [2.6, 0.98], [2.8, 0.84], [2.95, 0.66], [3.04, 0.45], [3.09, 0.2]];
const NOSE = 1.7, CAB_Z = MODULES[0] / 2 - 0.11 - NOSE;
/** Smooth curve through [y, value] pairs. */
const curve = (pts) => (y) => {
  let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++;
  const [a, u] = pts[i], [b, v] = pts[i + 1], h = b - a, t = Math.min(1, Math.max(0, (y - a) / h)), t2 = t * t, t3 = t2 * t;
  const m = (j) => (j <= 0 || j >= pts.length - 1 ? (j <= 0 ? (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) : (pts[j][1] - pts[j - 1][1]) / (pts[j][0] - pts[j - 1][0])) : (pts[j + 1][1] - pts[j - 1][1]) / (pts[j + 1][0] - pts[j - 1][0]));
  return (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * v + (t3 - t2) * h * m(i + 1);
};
const inset = curve(SIDE), reach = curve(FRONT);
/** Forward surface of the cab at (x, y). */
const noseAt = (x, y) => CAB_Z + reach(y) * Math.max(0, 1 - Math.min(1, Math.abs(x) / (HW - inset(y))) ** 3) ** (1 / 3);

/** Skin along both sides of a module, from z0 to z1, following a list of [x, y] with smooth normals. */
function skin(kit, line, z0, z1, hex) {
  for (const s of [-1, 1]) {
    const pos = [], nor = [], idx = [];
    line.forEach(([x, y], i) => {
      const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1;
      for (const z of [z0, z1]) { pos.push(s * x, y, z); nor.push(s * (by - ay) / l, (ax - bx) / l, 0); }
      if (i) { const a = i * 2 - 2, f = [a, a + 2, a + 1, a + 1, a + 2, a + 3]; idx.push(...(s > 0 ? f : [f[0], f[2], f[1], f[3], f[5], f[4]])); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); kit.add(g, hex);
  }
}
/** The body side between two heights; `out` lifts it off the skin. */
const side = (kit, y0, y1, z0, z1, hex, out = 0) => { const n = Math.max(1, Math.ceil((y1 - y0) / (y1 > 2.7 ? 0.05 : 0.25))); skin(kit, Array.from({ length: n + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / n; return [HW - inset(y) + out, y]; }), z0, z1, hex); };

/** The cab: rounded in plan, raked in profile. Its colours are drawn by the paint material. */
function cabShell() {
  const rows = 40, cols = 30, pos = [], idx = [], m = cols * 2 + 1;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows, y = 0.27 + 2.82 * (u + Math.sin(u * Math.PI * 2) * -0.05), w = HW - inset(y), f = reach(y);
    for (let j = 0; j <= cols * 2; j++) { const a = j / (cols * 2) * Math.PI, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 3 + s ** 3) ** (-1 / 3); pos.push(w * c * q, y, CAB_Z + f * s * q); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols * 2; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  const top = pos.length / 3; pos.push(0, 3.1, CAB_Z - 0.02); for (let j = 0; j < cols * 2; j++) idx.push(rows * m + j, top, rows * m + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const TROUSERS = ['#20242b', '#2b3550', '#3a3f46', '#5a4a3a', '#1c2e4a'];
/** A rounded passenger baked into the cabin geometry. y is the seat top or the floor. */
function rider(inn, rnd, pick, x, y, z, face, seated) {
  const j = pick(JACKETS), sk = pick(SKINS), h = pick(HAIR), tr = pick(TROUSERS);
  const ry = face > 0 ? 0 : Math.PI;
  const hy = seated ? y + 0.66 : y + 1.58, ty = seated ? y + 0.3 : y + 1.12;
  if (seated) {
    for (const e of [-0.09, 0.09]) {
      inn.add(new THREE.CapsuleGeometry(0.074, 0.28, 3, 9).rotateX(Math.PI / 2), tr, x + e, y + 0.07, z + face * 0.17);
      inn.add(new THREE.CapsuleGeometry(0.056, 0.3, 2, 8), tr, x + e, y - 0.16, z + face * 0.35);
    }
  } else {
    for (const e of [-0.09, 0.09]) inn.add(new THREE.CylinderGeometry(0.082, 0.058, 0.84, 10), tr, x + e, y + 0.42, z);
  }
  inn.add(new THREE.LatheGeometry([[0, -0.29], [0.14, -0.28], [0.15, -0.15], [0.155, 0], [0.172, 0.13], [0.165, 0.2], [0.115, 0.25], [0.058, 0.275], [0.05, 0.31]].map(([r, v]) => new THREE.Vector2(r, v)), 14).scale(1.12, 1, 0.74), j, x, ty, z, ry);
  for (const e of [-1, 1]) {
    inn.add(new THREE.CapsuleGeometry(0.051, 0.23, 3, 8).rotateX(-0.22), j, x + e * 0.205, ty + 0.06, z + face * 0.02, ry);
    inn.add(new THREE.CapsuleGeometry(0.043, 0.2, 2, 8).rotateX(seated ? -1.3 : -0.35), j, x + e * 0.19, ty - (seated ? 0.09 : 0.17), z + face * (seated ? 0.15 : 0.09), ry);
    inn.add(new THREE.SphereGeometry(0.042, 8, 6), sk, x + e * 0.185, ty - (seated ? 0.12 : 0.31), z + face * (seated ? 0.27 : 0.14));
  }
  inn.add(new THREE.CylinderGeometry(0.046, 0.05, 0.1, 9), sk, x, hy - 0.12, z);
  inn.add(new THREE.SphereGeometry(0.104, 14, 11).scale(0.92, 1.18, 1.02), sk, x, hy, z + face * 0.015);
  inn.add(new THREE.SphereGeometry(0.114, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(0.94, 1.12, 1.03), h, x, hy + 0.012, z - face * 0.012, ry, -0.42);
  if (rnd() < 0.3) inn.add(new RoundedBoxGeometry(0.3, 0.36, 0.14, 1, 0.05), pick(JACKETS), x, ty, z - face * 0.18, ry);
  if (rnd() < 0.25) return [x + (rnd() < 0.5 ? -0.12 : 0.12), ty - 0.02, z + face * 0.2];
  return null;
}

function doorZs(kind, L) {
  return kind === 'mid' ? [0] : kind === 'cab' ? [-(L / 2 - 1.3)] : [];
}

function buildModule(kind, L, seed) {
  const sh = new Kit(), inn = new Kit(), gl = new Kit(), lt = new Kit(), lm = new Kit();
  const rnd = mulberry32(seed);
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const nose = kind === 'cab' ? NOSE : 0;
  const z0 = -L / 2 + 0.11, z1 = L / 2 - 0.11 - nose, bodyL = z1 - z0, zc = (z0 + z1) / 2;
  const doors = doorZs(kind, L);

  // running gear
  sh.box(2.2, 0.26, bodyL - 0.3, 0, 0.25, zc, C.dark);
  if (kind !== 'mid') {
    const bz = kind === 'cab' ? zc + 0.5 : 0;
    sh.box(2.45, 0.3, 2.3, 0, 0.33, bz, '#1d2126');
    for (const sx of [-0.72, 0.72]) for (const dz of [-0.85, 0.85]) {
      sh.cyl(0.3, 0.13, sx, 0.3, bz + dz, '#3b3f45', 28, 0, Math.PI / 2);
      sh.cyl(0.325, 0.03, sx - Math.sign(sx) * 0.05, 0.3, bz + dz, '#6b7178', 28, 0, Math.PI / 2);
      sh.cyl(0.13, 0.17, sx, 0.3, bz + dz, '#24282d', 18, 0, Math.PI / 2);
    }
  }

  // side walls: solid below the window line, cut away at the doors
  const segs = [];
  let a = z0;
  for (const dz of doors.slice().sort((p, q) => p - q)) {
    if (dz - DOOR_W / 2 > a + 0.05) segs.push([a, dz - DOOR_W / 2]);
    a = dz + DOOR_W / 2;
  }
  if (z1 > a + 0.05) segs.push([a, z1]);
  for (const [s0, s1] of segs) {
    const len = s1 - s0, c = (s0 + s1) / 2;
    sh.box(W - 0.07, 0.8, len, 0, 0.8, c, '#8d9298');
    side(sh, 0.42, 1.2, s0, s1, C.white);
    side(sh, 0.28, 0.42, s0, s1, C.dark);
    side(sh, 0.47, 0.53, s0, s1, C.blue, 0.002);
    side(sh, 1.2, 1.235, s0, s1, C.black, 0.003);
    for (const sx of [-1, 1]) {
      sh.box(0.05, 0.06, len, sx * (HW - 0.05), 2.53, c, '#22262b');
      inn.cyl(0.016, len - 0.2, sx * 0.72, 2.36, c, C.pole, 9, Math.PI / 2);
      for (let zs = s0 + 0.5; zs < s1 - 0.3; zs += 0.62) { inn.box(0.022, 0.13, 0.006, sx * 0.72, 2.285, zs, '#2b2f35'); inn.add(new THREE.TorusGeometry(0.042, 0.009, 6, 14).scale(1, 0.85, 1), '#d9dbdd', sx * 0.72, 2.185, zs); }
    }
    inn.box(W - 0.14, 0.03, len, 0, 1.215, c, '#6f757d');
    // glazing with pillars
    for (const sx of [-1, 1]) {
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= n; i++) sh.box(0.05, 1.34, i === 0 || i === n ? 0.16 : 0.075, sx * (HW - 0.052), 1.86, s0 + (len * i) / n, C.black);
      sh.box(0.05, 0.06, len, sx * (HW - 0.05), 1.23, c, C.black);
    }
    side(gl, 1.235, 2.56, s0, s1, '#ffffff', -0.004); // one flush pane over the pillars
    // seats in pairs either side of the aisle, with riders
    const rows = Math.floor((len - 0.5) / 0.86);
    for (let r = 0; r < rows; r++) {
      const zr = s0 + 0.45 + r * 0.86 + (len - 0.5 - rows * 0.86) / 2;
      const face = r % 2 ? 1 : -1;
      for (const x of [-0.95, -0.5, 0.5, 0.95]) {
        inn.add(new RoundedBoxGeometry(0.42, 0.62, 0.07, 2, 0.034), C.seat, x, 1.52, zr - face * 0.01, 0, -face * 0.1);
        inn.add(new RoundedBoxGeometry(0.3, 0.44, 0.03, 2, 0.014), '#2c62cf', x, 1.53, zr + face * 0.026, 0, -face * 0.1);
        inn.add(new RoundedBoxGeometry(0.42, 0.08, 0.42, 2, 0.036), C.seat, x, 1.26, zr + face * 0.22);
        inn.add(new THREE.TorusGeometry(0.055, 0.011, 6, 14, Math.PI), C.pole, x + (x > 0 ? -0.12 : 0.12), 1.815, zr - face * 0.03);
        if (rnd() < 0.6) {
          const ph = rider(inn, rnd, pick, x, 1.3, zr + face * 0.12, face, true);
          if (ph) lm.box(0.07, 0.012, 0.13, ph[0], ph[1], ph[2], '#dfeaff', 0, 0.5 * face);
        }
      }
      for (const x of [-0.26, 0.26]) inn.cyl(0.017, 1.25, x, 1.86, zr, C.pole, 9);
    }
  }
  // door bays: real floor, grab poles, people standing
  for (const dz of doors) {
    inn.box(W - 0.06, 0.06, DOOR_W, 0, FLOOR_Y - 0.03, dz, C.floor);
    for (const sx of [-1, 1]) {
      inn.box(0.16, 0.012, DOOR_W, sx * (HW - 0.1), FLOOR_Y + 0.006, dz, C.pole);
      for (const e of [-1, 1]) sh.box(0.08, 2.12, 0.07, sx * (HW - 0.04), FLOOR_Y + 1.06, dz + e * (DOOR_W / 2 + 0.01), C.black);
      sh.box(0.08, 0.1, DOOR_W + 0.1, sx * (HW - 0.04), 2.5, dz, C.black);
      sh.add(new RoundedBoxGeometry(0.03, 0.17, 0.09, 2, 0.013), '#e6bf1c', sx * (HW + 0.004), 1.1, dz + DOOR_W / 2 + 0.13);
      lm.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 18).rotateZ(Math.PI / 2), '#46f07c', sx * (HW + 0.02), 1.12, dz + DOOR_W / 2 + 0.13);
      lm.box(0.03, 0.03, DOOR_W - 0.1, sx * (HW - 0.02), FLOOR_Y - 0.075, dz, '#ffe9b8');
      sh.box(0.1, 0.05, DOOR_W, sx * (HW - 0.03), FLOOR_Y - 0.03, dz, '#9aa0a8');
    }
    for (const [px, pz] of [[-0.5, -0.42], [0.5, 0.42], [0, 0]]) inn.cyl(0.019, 2.05, px, FLOOR_Y + 1.03, dz + pz, C.pole, 10);
    inn.box(0.62, 0.24, 0.05, 0, 2.34, dz, '#15181c');
    for (const e of [-1, 1]) lm.box(0.56, 0.18, 0.012, 0, 2.34, dz + e * 0.03, '#6fb6ff');
    for (let k = 0; k < 3; k++) {
      if (rnd() < 0.45) continue;
      const px = (k - 1) * 0.62 + (rnd() - 0.5) * 0.2, pz = dz + (rnd() - 0.5) * 0.8;
      const ph = rider(inn, rnd, pick, px, FLOOR_Y, pz, rnd() < 0.5 ? 1 : -1, false);
      if (ph) lm.box(0.07, 0.13, 0.012, ph[0], ph[1] + 0.1, ph[2], '#dfeaff');
    }
  }

  // above the windows: white cove, blue roofline, roof and its equipment
  side(sh, 2.56, 2.8, z0, z1, C.white);
  side(sh, 2.8, 3.01, z0, z1, C.blue);
  side(sh, 3.01, 3.09, z0, z1, C.grey);
  sh.box(W - 0.2, 0.42, bodyL, 0, 2.76, zc, '#5b6067');
  sh.box(W - 1.08, 0.05, bodyL, 0, 3.075, zc, C.grey);
  { // fairings along the roof, with a gap under them
    const e = bodyL * 0.43, F = [[HW - 0.4, 3.1], [HW - 0.33, 3.16], [HW - 0.31, 3.24], [HW - 0.34, 3.34], [HW - 0.42, 3.405], [HW - 0.46, 3.41]];
    skin(sh, F, zc - e, zc + e, '#dfe1e2');
    for (const s of [-1, 1]) for (const g of [-1, 1]) sh.box(0.09, 0.29, 0.02, s * (HW - 0.375), 3.25, zc + g * e, '#a9adb2');
  }
  const nBox = kind === 'mid' ? 1 : 2;
  for (let i = 0; i < nBox; i++) {
    const bl = bodyL / nBox - 1.0, bz = z0 + (bodyL * (i + 0.5)) / nBox;
    sh.box(1.55, 0.3, bl, 0, 3.27, bz, i % 2 ? '#9ca2aa' : '#aeb3ba');
    for (let zs = bz - bl / 2 + 0.16; zs < bz - 0.4; zs += 0.16) sh.box(1.3, 0.02, 0.07, 0, 3.43, zs, '#5c626a');
    sh.cyl(0.34, 0.04, 0, 3.435, bz + bl / 4, '#3a3f46', 14);
    sh.cyl(0.26, 0.05, 0, 3.44, bz + bl / 4, '#6d737b', 14);
    sh.box(0.6, 0.012, 0.05, 0, 3.47, bz + bl / 4, '#2a2d33');
    sh.box(0.05, 0.012, 0.6, 0, 3.47, bz + bl / 4, '#2a2d33');
  }
  for (const sx of [-1, 1]) {
    sh.box(0.06, 0.06, bodyL - 0.2, sx * 0.93, 3.16, zc, '#33373d');
    for (let zs = z0 + 0.6; zs < z1 - 0.3; zs += 1.4) sh.box(0.12, 0.09, 0.12, sx * 0.93, 3.17, zs, '#c9742a');
  }
  for (const sx of [-0.55, 0.55]) lt.box(0.14, 0.03, bodyL - 0.5, sx, 2.5, zc, '#ffffff');
  inn.box(W - 0.2, 0.04, bodyL, 0, 2.53, zc, '#d3d6d9');
  for (const sx of [-1, 1]) for (let zs = z0 + 0.7; zs < z1 - 0.5; zs += 0.95) inn.box(0.02, 0.2, 0.72, sx * (HW - 0.2), 2.4, zs, ['#c9d6df', '#e4d3b2', '#b9cfc0', '#d9c0b8'][Math.round(zs * 3 + 40) % 4], 0, 0, sx * 0.5); // panels over the windows

  // gangway bellows at the articulated ends
  for (const e of kind === 'cab' ? [-1] : [-1, 1]) {
    sh.box(2.2, 2.6, 0.26, 0, 1.7, e * L / 2, '#1c1f24');
    for (let i = 0; i < 4; i++) sh.add(new RoundedBoxGeometry(2.42, 2.76, 0.034, 1, 0.014), i % 2 ? '#30343b' : '#3a3f46', 0, 1.7, e * (L / 2 - 0.1 + i * 0.064));
  }

  if (kind === 'centre') {
    // pantograph
    sh.box(1.1, 0.12, 1.5, 0, 3.47, 0, '#3a3e45');
    sh.bar(0, 3.5, -0.7, 0, 4.55, 0.55, 0.07, '#2a2d33');
    sh.bar(0, 4.55, 0.55, 0, 5.62, -0.25, 0.06, '#2a2d33');
    sh.box(1.5, 0.05, 0.3, 0, 5.64, -0.25, '#33373d');
  }

  if (kind === 'cab') {
    const n0 = z1, bar = (x0, y0, x1, y1, w, hex, out) => sh.bar(x0, y0, noseAt(x0, y0) + out, x1, y1, noseAt(x1, y1) + out, w, hex);
    sh.box(W - 0.5, 0.16, 1.1, 0, 0.3, n0 + 0.6, '#1d2126');
    sh.add(new RoundedBoxGeometry(0.46, 0.2, 0.2, 2, 0.05), '#1d2126', 0, 0.47, noseAt(0, 0.47) + 0.03);        // coupler cover
    sh.add(new RoundedBoxGeometry(W - 0.75, 0.09, 0.16, 2, 0.03), '#15181c', 0, 0.24, n0 + 1.36);              // lifeguard
    for (const sx of [-1, 1]) {
      sh.add(new RoundedBoxGeometry(0.17, 0.085, 0.26, 2, 0.035), '#15181c', sx * (HW + 0.05), 2.62, n0 + 0.3); // rear-view camera
      bar(sx * 0.62, 1.16, sx * 0.34, 1.62, 0.022, '#07080a', 0.03); bar(sx * 0.34, 1.62, sx * 0.1, 2.06, 0.016, '#07080a', 0.035); // wiper
      lm.add(new RoundedBoxGeometry(0.1, 0.03, 0.02, 1, 0.008), '#ffb52e', sx * 0.98, 0.655, noseAt(0.98, 0.655) - 0.002, sx * 0.62);
    }
  }
  return { shell: sh.build(), inner: inn.build(), glass: gl.build(), lights: lt.build(), lamps: lm.build(), nose: kind === 'cab' ? cabShell() : null, doors, zc };
}

function leafGeometries() {
  const w = DOOR_W / 2 - 0.012, h = 2.06;
  const f = new Kit(), g = new Kit();
  const pane = (s, x0, x1, y0, y1, r) => { s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
  const s = pane(new THREE.Shape(), -w / 2, w / 2, 0, h, 0.012); s.holes.push(pane(new THREE.Path(), -w / 2 + 0.055, w / 2 - 0.055, 0.5, h - 0.08, 0.07));
  f.add(new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.0225).rotateY(Math.PI / 2), C.black);
  for (const e of [-1, 1]) f.add(new RoundedBoxGeometry(0.004, 0.42, w - 0.05, 1, 0.0015), C.white, e * 0.024, 0.245, 0);
  g.box(0.012, h - 0.56, w - 0.09, 0, 0.49 + (h - 0.56) / 2, 0, '#ffffff');
  return { frame: f.build(), glass: g.build(), w };
}

/** Hook extra drawing into a standard material: local position in `vL`, colour and roughness open to change. */
function drawn(mat, key, pars, colour_, rough = '') {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vL, vLn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vLn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL, vLn;
      float soft(float e, float x){ float w = max(fwidth(x), 1e-4); return smoothstep(e - w, e + w, x); }
      float within(float a, float b, float x){ return soft(a, x) * (1. - soft(b, x)); }
      float seam(float at, float x){ float w = max(fwidth(x), .0015); return (1. - smoothstep(.003, .003 + w, abs(x - at))) * min(1., .009 / w); }
      ${pars}`).replace('#include <color_fragment>', '#include <color_fragment>\n' + colour_).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough);
  };
  mat.customProgramCacheKey = () => 'lrv-' + key;
  return mat;
}
/** White body panels with fine joints, and hatches along the bottom. */
const panelled = (mat) => drawn(mat, 'panels', 'float pale;', `
  pale = smoothstep(.55, .75, min(vColor.r, vColor.b)) * step(.7, abs(vLn.x)) * step(vL.y, 1.2);
  { float bay = abs(fract(vL.z / 1.1 + .5) - .5) * 1.1, g = max(seam(.546, bay) * step(.54, vL.y), seam(.62, vL.y) * step(.42, vL.y));
    float hatch = max(seam(.17, abs(vL.y - .86)) * step(bay, .34), seam(.34, bay) * step(abs(vL.y - .86), .17)) * step(.5, fract(floor(vL.z / 1.1 + .5) * .5 + .25));
    diffuseColor.rgb *= 1. - .62 * pale * max(g, hatch); diffuseColor.rgb *= mix(1., .90 + .10 * smoothstep(.42, .85, vL.y), pale); }`, 'roughnessFactor = mix(roughnessFactor, .34, 1. - pale);');
/** The cab in white, black glass and blue, drawn on the curved shell. */
const livery = (mat) => drawn(mat, 'nose', 'float gl;', `{
  float X = abs(vL.x), Y = vL.y, Z = vL.z - ${CAB_Z.toFixed(3)}, fr = smoothstep(.55, 1.25, Z), low = mix(1.235, 1.05 + .10 * smoothstep(.75, 1.1, X), fr), high = mix(2.56, 2.63, fr);
  vec3 c = vec3(.875, .887, .871); const vec3 blue = vec3(.011, .072, .332), dark = vec3(.020, .023, .028);
  c = mix(c, blue, within(.47, .53, Y) * (1. - soft(1.0, Z))); c = mix(c, blue, soft(2.80, Y)); c = mix(c, vec3(.24, .26, .29), soft(3.01, Y));
  c = mix(c, blue, within(low - .105, low - .045, Y) * soft(.30, Z));
  gl = within(low, high, Y); c = mix(c, vec3(.006, .007, .009), gl);
  float post = Z - mix(1.10, .40, clamp((Y - 1.235) / 1.4, 0., 1.)); c = mix(c, blue, within(-.075, .035, post) * gl * soft(.75, X)); gl *= 1. - within(-.075, .035, post) * soft(.75, X); c = mix(c, vec3(.0), within(.035, .05, post) * gl * .8);
  vec2 q = abs(vec2(X - .80, Y - .825)) - vec2(.165, .035); float pod = 1. - soft(.055, length(max(q, 0.)) + min(max(q.x, q.y), 0.)); pod *= soft(.5, Z); c = mix(c, vec3(.010, .011, .013), pod); gl = max(gl, pod);
  float g = max(seam(.66, Y) * soft(.4, Z), seam(.42, X) * within(.42, .66, Y) * soft(.8, Z)); g = max(g, seam(.02, Z) * step(Y, 2.8)); c *= 1. - .6 * g * (1. - gl);
  c = mix(c, dark, 1. - soft(.42, Y)); diffuseColor.rgb = c; }`, 'roughnessFactor = mix(roughnessFactor, .045, gl);');
/** Everything inside the cabin, lit from the ceiling so shapes read by day and by night. */
function cabinMaterial(uniform, params) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...params });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = uniform; sh.vertexShader = 'varying vec3 vIn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow; varying vec3 vIn;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 n = normalize((vec4(normal, 0.) * viewMatrix).xyz); float over = .5 + .5 * n.y, tube = abs(abs(vIn.x) - .55), k = .20 + .62 * over * over + .22 * abs(n.x) * smoothstep(1.2, 0., tube);
          k *= mix(.40, 1., smoothstep(1.15, 2.05, vIn.y)); if (vIn.y > 2.5) k = .24 + .42 * exp(-tube * tube * 14.);
          totalEmissiveRadiance += diffuseColor.rgb * uGlow * k; }`);
  };
  return mat;
}

/**
 * Draws the parts of all trains with one call per material. Drawn one by one, four trains took more than half of the
 * draw calls in the campus view. The parts keep their own shapes and follow the module they belong to.
 */
function fleetBatches(mats) {
  const lots = new Map(), trains = [], m4 = new THREE.Matrix4(), group = new THREE.Group();
  const small = new Set([mats.lights, mats.head, mats.tail]);
  const view = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 14);
  let seen = true;
  return {
    group,
    /** Take the meshes out of a train that still stands at the origin, so a part's world matrix is its place in the module. */
    take(train) {
      train.group.updateMatrixWorld(true);
      const sets = train.modules.map((mod) => {
        const parts = [];
        mod.traverse((o) => {
          if (!o.isMesh) return;
          const at = o.matrixWorld.clone(), leaf = o.parent.userData.e ? o.parent : null;
          for (const mat of o.material === mats.glass ? [mats.glassBack, mats.glass] : [o.material]) {
            const key = mat.uuid + o.castShadow + o.receiveShadow;
            let lot = lots.get(key);
            if (!lot) lots.set(key, (lot = { mat, cast: o.castShadow, receive: o.receiveShadow, order: o.renderOrder, parts: [], decal: !!mat.map }));
            const part = { at, leaf, lot, geo: o.geometry, id: 0 };
            lot.parts.push(part); parts.push(part);
          }
        });
        const inner = mod.children[0];
        inner.clear();
        return { mod, inner, parts, shown: true, pose: new THREE.Matrix4().makeScale(0, 0, 0) };
      });
      trains.push({ train, sets });
    },
    build() {
      for (const lot of lots.values()) {
        const geos = [...new Set(lot.parts.map((p) => p.geo))];
        const mesh = lot.mesh = new THREE.BatchedMesh(lot.parts.length, geos.reduce((n, g) => n + g.attributes.position.count, 0), geos.reduce((n, g) => n + (g.index ? g.index.count : 0), 0), lot.mat);
        const ids = new Map(geos.map((g) => [g, mesh.addGeometry(g)]));
        for (const p of lot.parts) p.id = mesh.addInstance(ids.get(p.geo));
        mesh.castShadow = lot.cast; mesh.receiveShadow = lot.receive;
        // lettering lies on the solid paint, so it goes before everything else that is see-through
        mesh.renderOrder = lot.decal && lot.mat.transparent ? -1 : lot.order;
        mesh.frustumCulled = false; // the trains are spread over the whole map; big parts are checked one by one instead
        mesh.perObjectFrustumCulled = !lot.decal && !small.has(lot.mat);
        mesh.sortObjects = lot.mat.transparent && !lot.decal;
        group.add(mesh);
      }
    },
    update() {
      for (const { train, sets } of trains) {
        for (const set of sets) {
          const { mod, inner, parts, pose } = set;
          if (set.shown !== mod.visible) { set.shown = mod.visible; for (const p of parts) p.lot.mesh.setVisibleAt(p.id, mod.visible); }
          if (!mod.visible) continue;
          mod.updateMatrix();
          const moved = !pose.equals(mod.matrix);
          if (!moved && !train.doorsMoved) continue;
          pose.copy(mod.matrix);
          for (const p of parts) {
            if (p.leaf && train.doorsMoved) { p.leaf.updateMatrix(); p.at.multiplyMatrices(inner.matrix, p.leaf.matrix); }
            if (moved || p.leaf) p.lot.mesh.setMatrixAt(p.id, m4.multiplyMatrices(mod.matrix, p.at));
          }
        }
        train.doorsMoved = false;
      }
    },
    /** With no train in view, skip every batch but the ones that throw shadows, which may still fall into the picture. */
    cull(camera) {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const now = trains.some(({ sets }) => sets.some(({ mod }) => { ball.center.copy(mod.position); return mod.visible && view.intersectsSphere(ball); }));
      if (now === seen) return;
      seen = now;
      for (const lot of lots.values()) if (!lot.cast) lot.mesh.visible = seen;
    },
  };
}

/** Shared materials and geometry for every train on the line. */
export function createFleet(clip, cabin) {
  const mats = {
    shell: panelled(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.12, clippingPlanes: clip })),
    nose: livery(new THREE.MeshStandardMaterial({ roughness: 0.24, metalness: 0.1, clippingPlanes: clip })),
    inner: cabinMaterial(cabin, { clippingPlanes: clip }),
    // two one-sided materials: for a see-through two-sided one, three draws both sides too, but looks its shader up again every time
    glassBack: Object.assign(glassMaterial('#18212a', 0.5, clip), { side: THREE.BackSide }),
    glass: Object.assign(glassMaterial('#18212a', 0.5, clip), { side: THREE.FrontSide }),
    lights: new THREE.MeshBasicMaterial({ color: '#fff2d6', clippingPlanes: clip, toneMapped: false }),
    head: new THREE.MeshBasicMaterial({ color: '#ffffff', clippingPlanes: clip, toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: '#ff3020', clippingPlanes: clip, toneMapped: false }),
    lamps: new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: clip, toneMapped: false }),
  };
  const batches = fleetBatches(mats);
  const decals = new Map();
  const decal = (key, make) => { let d = decals.get(key); if (!d) decals.set(key, (d = make())); const c = d.clone(); c.material.clippingPlanes = clip; return c; };
  mats.head.color.setRGB(10,11,12);
  mats.tail.color.setRGB(6,.1,.04);
  mats.lights.color.setRGB(2.7,2.35,1.9);
  const bare = (m) => { Object.assign(m.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, roughness: 0.3 }); return m; }; // lettering straight on the paint
  const wordmark = () => decal('ion', () => bare(sign(1.0, 0.4, [{ t: 'ION', size: 1, color: '#1b4c9c', weight: 800 }], { bg: 'rgba(0, 0, 0, 0)', px: 260, draw: (ctx, w, h) => { ctx.fillStyle = '#2aa8e0'; ctx.fillRect(w * 0.14, h * 0.84, w * 0.72, h * 0.06); } })));
  const access = () => decal('acc', () => sign(0.26, 0.26, [], { bg: '#1b4c9c', px: 400, draw: (ctx, w, h) => {
    ctx.strokeStyle = ctx.fillStyle = '#ffffff'; ctx.lineWidth = w * 0.075; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(w * 0.46, h * 0.2, w * 0.075, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.46, h * 0.32); ctx.lineTo(w * 0.46, h * 0.56); ctx.lineTo(w * 0.66, h * 0.56); ctx.lineTo(w * 0.74, h * 0.78); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.46, h * 0.42); ctx.lineTo(w * 0.64, h * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.44, h * 0.64, w * 0.2, 0.5, 4.4); ctx.stroke();
  } }));
  const sideBoard = (dest) => decal('side' + dest, () => sign(1.25, 0.2, [{ t: dest, size: 0.82, color: '#ffb52e', weight: 700 }], { bg: '#0b0c0e', lit: true, px: 180 }));
  const cache = new Map();
  const leaf = leafGeometries();
  const lampG = new RoundedBoxGeometry(0.27, 0.075, 0.03, 2, 0.014), markG = new RoundedBoxGeometry(0.1, 0.05, 0.02, 2, 0.009);

  function makeTrain(seed, dest, number) {
    const group = new THREE.Group();
    const modules = [], doors = [];
    const doorLamp = new THREE.MeshBasicMaterial({ color: '#30343a', clippingPlanes: clip, toneMapped: false });
    KINDS.forEach((kind, k) => {
      const key = kind + ((seed + k) % 2);
      let geo = cache.get(key);
      if (!geo) cache.set(key, (geo = buildModule(kind, MODULES[k], 977 + seed * 13 + k * 7)));
      const mod = new THREE.Group();
      const inner = new THREE.Group();
      const flip = k === KINDS.length - 1;
      if (flip) inner.rotation.y = Math.PI;
      const shell = new THREE.Mesh(geo.shell, mats.shell);
      shell.castShadow = true;
      inner.add(shell, new THREE.Mesh(geo.inner, mats.inner), new THREE.Mesh(geo.lights, mats.lights), new THREE.Mesh(geo.lamps, mats.lamps));
      for (const sx of [-1, 1]) {
        const put = (m, y, z, out = 0.006) => { m.position.set(sx * (HW - inset(y) + out), y, z); m.rotation.y = sx * Math.PI / 2; inner.add(m); };
        if (kind !== 'mid') put(sideBoard(dest), 2.67, geo.zc + (kind === 'cab' ? 0.6 : 0), 0.022);
        if (kind === 'cab') put(wordmark(), 0.86, 0);
        if (kind === 'mid') put(access(), 0.86, 1.1);
        if (kind === 'centre') put(wordmark(), 0.86, 0);
      }
      const glass = new THREE.Mesh(geo.glass, mats.glass);
      glass.renderOrder = 3;
      inner.add(glass);
      for (const dz of geo.doors) for (const sx of [-1, 1]) {
        const leaves = [-1, 1].map((e) => {
          const g = new THREE.Group();
          g.add(new THREE.Mesh(leaf.frame, mats.shell));
          const gm = new THREE.Mesh(leaf.glass, mats.glass);
          gm.renderOrder = 3;
          g.add(gm);
          g.position.set(sx * (HW + 0.005), FLOOR_Y + 0.02, dz + e * (leaf.w / 2 + 0.006));
          g.userData = { z: g.position.z, x: g.position.x, e, sx };
          inner.add(g);
          return g;
        });
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.5), doorLamp);
        lamp.position.set(sx * (HW + 0.02), 2.56, dz);
        inner.add(lamp);
        doors.push({ leaves, side: sx * (flip ? -1 : 1), mod, local: new THREE.Vector3(sx * HW, 0, dz), inner });
      }
      if (kind === 'cab') {
        const lampMat = flip ? mats.tail : mats.head, shape = new THREE.Mesh(geo.nose, mats.nose); shape.castShadow = shape.receiveShadow = true; inner.add(shape);
        const on = (m, x, y, out) => { // sit on the curved front, facing the way it faces
          const e = 0.02, dx = (noseAt(x + e, y) - noseAt(x - e, y)) / (2 * e), dy = (noseAt(x, y + e) - noseAt(x, y - e)) / (2 * e), n = new THREE.Vector3(-dx, -dy, 1).normalize();
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); m.position.set(x, y, noseAt(x, y)).addScaledVector(n, out); inner.add(m);
        };
        for (const sx of [-1, 1]) { on(new THREE.Mesh(lampG, lampMat), sx * 0.78, 0.83, 0.004); on(new THREE.Mesh(markG, lampMat), sx * 0.56, 2.72, 0.004); }
        const board = decal('front' + dest, () => sign(1.05, 0.2, [{ t: dest, size: 0.8, color: '#ffb52e', weight: 700 }], { bg: '#0b0c0e', lit: true, px: 270 }));
        on(board, 0, 2.5, 0.012);
        const num = decal('no' + number, () => bare(sign(0.5, 0.2, [{ t: String(number), size: 0.8, color: '#1b4c9c', weight: 700 }], { bg: 'rgba(0, 0, 0, 0)', px: 270 })));
        for (const sx of [-1, 1]) {
          const n = num.clone();
          n.position.set(sx * (HW + 0.006), 0.86, 1.1);
          n.rotation.y = sx * Math.PI / 2;
          inner.add(n);
        }
      }
      mod.add(inner);
      group.add(mod);
      modules.push(mod);
    });
    const v = new THREE.Vector3();
    let doorSide = 0, doorOpen = 0;
    const train = {
      group, modules, doors, doorsMoved: false,
      /** side: +1 left of travel, -1 right; k: 0 shut .. 1 open */
      setDoors(side, k) {
        if (k === doorOpen && (side === doorSide || !k)) return;
        doorSide = side; doorOpen = k; train.doorsMoved = true;
        for (const d of doors) {
          const o = d.side === side ? k : 0;
          for (const g of d.leaves) {
            g.position.z = g.userData.z + g.userData.e * (DOOR_W / 2 - 0.04) * o;
            g.position.x = g.userData.x + g.userData.sx * 0.075 * Math.min(1, o * 5);
          }
        }
        doorLamp.color.set(k > 0.05 ? '#3dff6a' : '#30343a');
      },
      /** World positions of the door thresholds on one side. */
      doorPoints(side, out = []) {
        out.length = 0;
        for (const d of doors) {
          if (d.side !== side) continue;
          d.inner.updateWorldMatrix(true, false);
          v.copy(d.local).applyMatrix4(d.inner.matrixWorld);
          out.push({ x: v.x, z: v.z });
        }
        return out;
      },
    };
    batches.take(train);
    return train;
  }
  return { mats, makeTrain, group: batches.group, build: batches.build, update: batches.update, cull: batches.cull };
}

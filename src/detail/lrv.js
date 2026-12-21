import * as THREE from 'three';
import { Kit, sign, glassMaterial, glowMaterial } from './kit.js';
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

const TROUSERS = ['#20242b', '#2b3550', '#3a3f46', '#5a4a3a', '#1c2e4a'];
/** A rounded passenger baked into the cabin geometry. y is the seat top or the floor. */
function rider(inn, rnd, pick, x, y, z, face, seated) {
  const j = pick(JACKETS), sk = pick(SKINS), h = pick(HAIR), tr = pick(TROUSERS);
  const ry = face > 0 ? 0 : Math.PI;
  const hy = seated ? y + 0.66 : y + 1.58, ty = seated ? y + 0.3 : y + 1.12;
  if (seated) {
    for (const e of [-0.1, 0.1]) {
      inn.add(new RoundedBoxGeometry(0.15, 0.14, 0.42, 1, 0.05), tr, x + e, y + 0.07, z + face * 0.17);
      inn.add(new RoundedBoxGeometry(0.13, 0.42, 0.14, 1, 0.05), tr, x + e, y - 0.16, z + face * 0.35);
    }
  } else {
    for (const e of [-0.1, 0.1]) inn.add(new RoundedBoxGeometry(0.15, 0.84, 0.17, 1, 0.05), tr, x + e, y + 0.42, z);
  }
  inn.add(new RoundedBoxGeometry(0.4, 0.56, 0.24, 1, 0.09), j, x, ty, z, ry);
  for (const e of [-1, 1]) inn.add(new RoundedBoxGeometry(0.11, 0.5, 0.13, 1, 0.045), j, x + e * 0.25, ty + 0.01, z + face * 0.02, ry);
  inn.add(new THREE.SphereGeometry(0.125, 9, 7), sk, x, hy, z + face * 0.015);
  inn.add(new THREE.SphereGeometry(0.133, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), h, x, hy + 0.012, z - face * 0.02, ry, -0.35);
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
  const nose = kind === 'cab' ? 1.7 : 0;
  const z0 = -L / 2 + 0.11, z1 = L / 2 - 0.11 - nose, bodyL = z1 - z0, zc = (z0 + z1) / 2;
  const doors = doorZs(kind, L);

  // running gear
  sh.box(2.2, 0.26, bodyL - 0.3, 0, 0.25, zc, C.dark);
  if (kind !== 'mid') {
    const bz = kind === 'cab' ? zc + 0.5 : 0;
    sh.box(2.45, 0.3, 2.3, 0, 0.33, bz, '#1d2126');
    for (const sx of [-0.72, 0.72]) for (const dz of [-0.85, 0.85]) sh.cyl(0.3, 0.13, sx, 0.3, bz + dz, '#3b3f45', 12, 0, Math.PI / 2);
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
    sh.box(W, 0.78, len, 0, 0.81, c, C.white);
    sh.box(W + 0.012, 0.13, len, 0, 0.36, c, C.dark);
    sh.box(W + 0.014, 0.05, len, 0, 1.12, c, '#c9ccd0');
    sh.box(W + 0.016, 0.06, len, 0, 0.5, c, C.blue);
    for (let zs = s0 + 1.1; zs < s1 - 0.3; zs += 1.1) sh.box(W + 0.006, 0.56, 0.014, 0, 0.82, zs, '#b9bdc2');
    for (const sx of [-1, 1]) {
      sh.box(0.05, 0.05, len, sx * (HW - 0.01), 2.535, c, '#22262b');
      inn.cyl(0.016, len - 0.2, sx * 0.72, 2.36, c, C.pole, 5, Math.PI / 2);
      for (let zs = s0 + 0.5; zs < s1 - 0.3; zs += 0.62) { inn.box(0.02, 0.15, 0.02, sx * 0.72, 2.28, zs, '#2b2f35'); inn.box(0.09, 0.025, 0.03, sx * 0.72, 2.2, zs, '#d9dbdd'); }
    }
    inn.box(W - 0.14, 0.03, len, 0, 1.215, c, '#6f757d');
    // glazing with pillars
    for (const sx of [-1, 1]) {
      gl.box(0.02, 1.3, len - 0.04, sx * (HW - 0.03), 1.86, c, '#ffffff');
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= n; i++) sh.box(0.07, 1.34, i === 0 || i === n ? 0.14 : 0.09, sx * (HW - 0.035), 1.86, s0 + (len * i) / n, C.black);
      sh.box(0.07, 0.06, len, sx * (HW - 0.035), 1.23, c, C.black);
    }
    // seats in pairs either side of the aisle, with riders
    const rows = Math.floor((len - 0.5) / 0.86);
    for (let r = 0; r < rows; r++) {
      const zr = s0 + 0.45 + r * 0.86 + (len - 0.5 - rows * 0.86) / 2;
      const face = r % 2 ? 1 : -1;
      for (const x of [-0.95, -0.5, 0.5, 0.95]) {
        inn.box(0.4, 0.5, 0.09, x, 1.47, zr, C.seat);
        inn.box(0.4, 0.07, 0.4, x, 1.26, zr + face * 0.22, C.seat);
        if (rnd() < 0.6) {
          const ph = rider(inn, rnd, pick, x, 1.3, zr + face * 0.12, face, true);
          if (ph) lm.box(0.07, 0.012, 0.13, ph[0], ph[1], ph[2], '#dfeaff', 0, 0.5 * face);
        }
      }
      for (const x of [-0.26, 0.26]) inn.cyl(0.02, 1.25, x, 1.86, zr, C.pole, 5);
    }
  }
  // door bays: real floor, grab poles, people standing
  for (const dz of doors) {
    inn.box(W - 0.06, 0.06, DOOR_W, 0, FLOOR_Y - 0.03, dz, C.floor);
    for (const sx of [-1, 1]) {
      inn.box(0.16, 0.012, DOOR_W, sx * (HW - 0.1), FLOOR_Y + 0.006, dz, C.pole);
      for (const e of [-1, 1]) sh.box(0.08, 2.12, 0.07, sx * (HW - 0.04), FLOOR_Y + 1.06, dz + e * (DOOR_W / 2 + 0.01), C.black);
      sh.box(0.08, 0.1, DOOR_W + 0.1, sx * (HW - 0.04), 2.5, dz, C.black);
      sh.box(0.05, 0.16, 0.1, sx * (HW + 0.004), 1.18, dz + DOOR_W / 2 + 0.12, '#e6bf1c');
      lm.box(0.05, 0.07, 0.06, sx * (HW + 0.012), 1.18, dz + DOOR_W / 2 + 0.12, '#46f07c');
      lm.box(0.03, 0.03, DOOR_W - 0.1, sx * (HW - 0.02), FLOOR_Y - 0.075, dz, '#ffe9b8');
      sh.box(0.1, 0.05, DOOR_W, sx * (HW - 0.03), FLOOR_Y - 0.03, dz, '#9aa0a8');
    }
    for (const [px, pz] of [[-0.5, -0.42], [0.5, 0.42], [0, 0]]) inn.cyl(0.022, 2.05, px, FLOOR_Y + 1.03, dz + pz, C.pole, 5);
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
  sh.box(W, 0.3, bodyL, 0, 2.67, zc, C.white);
  sh.box(W + 0.02, 0.24, bodyL, 0, 2.92, zc, C.blue);
  sh.box(W - 0.3, 0.1, bodyL, 0, 3.08, zc, C.grey);
  for (const sx of [-1, 1]) sh.box(0.07, 0.3, bodyL * 0.86, sx * (HW - 0.3), 3.26, zc, '#d9dbdd');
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
  inn.box(W - 0.2, 0.04, bodyL, 0, 2.53, zc, '#dfe1e3');

  // gangway bellows at the articulated ends
  if (kind !== 'cab') sh.box(2.3, 2.72, 0.26, 0, 1.72, L / 2, '#2c3037');
  sh.box(2.3, 2.72, 0.26, 0, 1.72, -L / 2, '#2c3037');

  if (kind === 'centre') {
    // pantograph
    sh.box(1.1, 0.12, 1.5, 0, 3.47, 0, '#3a3e45');
    sh.bar(0, 3.5, -0.7, 0, 4.55, 0.55, 0.07, '#2a2d33');
    sh.bar(0, 4.55, 0.55, 0, 5.62, -0.25, 0.06, '#2a2d33');
    sh.box(1.5, 0.05, 0.3, 0, 5.64, -0.25, '#33373d');
  }

  if (kind === 'cab') {
    const n0 = z1;
    sh.box(W - 0.06, 0.8, 0.95, 0, 0.8, n0 + 0.47, C.white);
    sh.box(W - 0.5, 0.74, 0.75, 0, 0.77, n0 + 1.28, C.white);
    sh.box(W - 0.7, 0.22, 0.14, 0, 0.42, n0 + 1.62, C.dark);
    sh.box(W - 0.3, 1.34, 1.0, 0, 1.86, n0 + 0.5, '#0c0e11');
    sh.box(W - 0.06, 0.3, 1.0, 0, 2.67, n0 + 0.5, C.white);
    sh.box(W - 0.04, 0.24, 1.0, 0, 2.92, n0 + 0.5, C.blue);
    sh.box(W - 0.34, 0.1, 0.9, 0, 3.06, n0 + 0.45, C.grey);
    sh.box(W - 0.42, 1.95, 0.1, 0, 2.02, n0 + 1.2, C.black, 0, -0.44);       // windscreen
    sh.box(W - 0.6, 0.32, 0.12, 0, 1.1, n0 + 1.63, C.blue);                   // band under the glass
    sh.box(0.42, 0.2, 0.34, 0, 0.5, n0 + 1.78, '#1d2126');                    // coupler cover
    sh.box(0.2, 0.12, 0.2, 0, 0.5, n0 + 1.98, '#3b3f45');
    sh.box(W - 0.5, 0.1, 0.16, 0, 0.27, n0 + 1.5, '#1d2126');                 // lifeguard
    inn.box(1.5, 0.5, 0.5, 0, 1.2, n0 + 0.75, '#1d2126');                     // driver's desk
    for (const sx of [-1, 1]) {
      sh.box(0.06, 1.3, 1.05, sx * (HW - 0.06), 1.86, n0 + 0.5, C.black);     // cab side glass
      sh.bar(sx * (HW - 0.03), 2.98, n0 + 0.05, sx * (HW - 0.3), 1.12, n0 + 1.6, 0.2, C.blue);
      sh.box(0.34, 0.16, 0.06, sx * 0.82, 0.86, n0 + 1.655, '#1a1d21');       // lamp housing
      sh.box(0.1, 0.1, 0.22, sx * (HW + 0.07), 2.62, n0 + 0.35, '#1a1d21');   // rear-view camera
      sh.bar(sx * 0.5, 1.28, n0 + 1.6, sx * 0.12, 2.1, n0 + 1.27, 0.03, '#0a0b0d'); // wiper
      lm.box(0.12, 0.05, 0.03, sx * 1.02, 0.6, n0 + 1.68, '#ffb52e');
    }
  }
  return { shell: sh.build(), inner: inn.build(), glass: gl.build(), lights: lt.build(), lamps: lm.build(), doors, noseEnd: z1 + 1.69, zc };
}

function leafGeometries() {
  const w = DOOR_W / 2 - 0.012, h = 2.06;
  const f = new Kit(), g = new Kit();
  f.box(0.05, h, 0.06, 0, h / 2, -w / 2 + 0.03, C.black);
  f.box(0.05, h, 0.06, 0, h / 2, w / 2 - 0.03, C.black);
  f.box(0.05, 0.08, w, 0, h - 0.04, 0, C.black);
  f.box(0.045, 0.46, w, 0, 0.23, 0, C.white);
  g.box(0.02, h - 0.54, w - 0.1, 0, 0.46 + (h - 0.54) / 2, 0, '#ffffff');
  return { frame: f.build(), glass: g.build(), w };
}

/** Shared materials and geometry for every train on the line. */
export function createFleet(clip, cabin) {
  const mats = {
    shell: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.22, clippingPlanes: clip }),
    inner: glowMaterial(cabin, { clippingPlanes: clip }),
    glass: glassMaterial('#1d2730', 0.42, clip),
    lights: new THREE.MeshBasicMaterial({ color: '#fff2d6', clippingPlanes: clip, toneMapped: false }),
    head: new THREE.MeshBasicMaterial({ color: '#ffffff', clippingPlanes: clip, toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: '#ff3020', clippingPlanes: clip, toneMapped: false }),
    lamps: new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: clip, toneMapped: false }),
  };
  const decals = new Map();
  const decal = (key, make) => { let d = decals.get(key); if (!d) decals.set(key, (d = make())); const c = d.clone(); c.material.clippingPlanes = clip; return c; };
  mats.head.color.setRGB(10,11,12);
  mats.tail.color.setRGB(6,.1,.04);
  mats.lights.color.setRGB(2.7,2.35,1.9);
  const wordmark = () => decal('ion', () => sign(1.0, 0.4, [{ t: 'ION', size: 1, color: '#1b4c9c', weight: 800 }], { bg: '#f1f2f0', px: 200, draw: (ctx, w, h) => { ctx.fillStyle = '#2aa8e0'; ctx.fillRect(w * 0.14, h * 0.84, w * 0.72, h * 0.06); } }));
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
  const lampG = new THREE.BoxGeometry(0.3, 0.12, 0.05);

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
        const put = (m, y, z) => { m.position.set(sx * (HW + 0.014), y, z); m.rotation.y = sx * Math.PI / 2; inner.add(m); };
        if (kind !== 'mid') put(sideBoard(dest), 2.67, geo.zc + (kind === 'cab' ? 0.6 : 0));
        if (kind === 'cab') put(wordmark(), 0.84, -0.35);
        if (kind === 'mid') put(access(), 0.86, sx * 1.05);
        if (kind === 'centre') put(wordmark(), 0.84, 0);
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
        const lampMat = flip ? mats.tail : mats.head;
        for (const sx of [-1, 1]) {
          const l = new THREE.Mesh(lampG, lampMat);
          l.position.set(sx * 0.82, 0.86, geo.noseEnd);
          inner.add(l);
          const l2 = new THREE.Mesh(lampG, lampMat);
          l2.scale.set(0.5, 0.5, 1);
          l2.position.set(sx * 0.5, 2.6, geo.noseEnd - 0.62);
          inner.add(l2);
        }
        const board = sign(1.5, 0.24, [{ t: dest, size: 0.8, color: '#ffb52e', weight: 700 }], { bg: '#0b0c0e', lit: true, px: 270 });
        board.position.set(0, 2.72, geo.noseEnd - 0.78);
        inner.add(board);
        const num = sign(0.5, 0.2, [{ t: String(number), size: 0.8, color: '#1b4c9c', weight: 700 }], { bg: '#f1f2f0', px: 270 });
        for (const sx of [-1, 1]) {
          const n = num.clone();
          n.position.set(sx * (HW + 0.012), 0.78, 1.2);
          n.rotation.y = sx * Math.PI / 2;
          inner.add(n);
        }
      }
      mod.add(inner);
      group.add(mod);
      modules.push(mod);
    });
    const v = new THREE.Vector3();
    return {
      group, modules, doors,
      /** side: +1 left of travel, -1 right; k: 0 shut .. 1 open */
      setDoors(side, k) {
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
  }
  return { mats, makeTrain };
}

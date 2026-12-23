import {furnishings} from './furnish.js'
import {msg} from '../locale.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, sign, canvasTex, glassMaterial } from '../detail/kit.js';
import { People, looksVersion } from '../detail/people.js';
import { mulberry32 } from '../util.js';
import { createReal } from './realrooms.js';

// Illustrative interiors for what the player does inside a building: a dorm room, a study hall, a food
// court, a gym and an interview room. One generic set of each, shared by every building (there is no
// real indoor data for them). They are dollhouse sets: floor, back and side walls, no ceiling.
// They live in the indoor scene (see game.js), which has its own lights and shadows.

const OZ = 420, GAP = 150;
const NAMES = { dorm: msg("宿舍"), study: msg("自习区"), commons: msg("餐厅 · 休息区"), gym: msg("健身房"), interview: msg("面试间"), 'dc-in': msg("DC 楼内"), 'e7-in': msg("E7 楼内") };
const BOOKS = ['#8c3b32', '#2f5d8a', '#c79a2c', '#3f7a4a', '#6b4a7a', '#d9d4c6', '#34383f', '#a86a3a', '#b5533c', '#4c7f8c'];
const GREENS = ['#3f7a4a', '#4d8f57', '#2f6b3f', '#5c9a5a'];

/** Standard material that can also glow a little by itself (uGlow), so a room can be dimmed as a whole. */
export function roomMaterial(glow, params = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0, ...params });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = glow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  return mat;
}

export function buildRooms(Y, glow, { studio = false } = {}) {
  const group = new THREE.Group();
  group.position.y = Y;
  group.visible = false;
  // walls (receive shadows only), furniture, metal, self-lit parts, glass, mirror, window panes
  const kWall = new Kit(), kSoft = new Kit(), kMetal = new Kit(), kLit = new Kit(), kGlass = new Kit(), kMirror = new Kit(), kPane = new Kit();
  let furnish,style='000'
  function decorate(code='000'){
    if(style===code)return
    style=code
    furnish??=furnishings(group,OZ)
    furnish(code)
  }
  const R = {};
  const rnd = mulberry32(4242);
  const pick = (a) => a[(rnd() * a.length) | 0];
  let ox = 0;
  const pen = (kit) => ({
    box: (w, h, d, x, y, z, c, ry = 0, rx = 0, rz = 0) => kit.box(w, h, d, ox + x, y, OZ + z, c, ry, rx, rz),
    rb: (w, h, d, x, y, z, c, r = 0.03, ry = 0, rx = 0, rz = 0) => kit.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.49)), c, ox + x, y, OZ + z, ry, rx, rz),
    /** r is the bottom radius, r2 the top. */
    cyl: (r, h, x, y, z, c, seg = 18, r2 = r, rx = 0, rz = 0) => kit.cyl(r, h, ox + x, y, OZ + z, c, seg, rx, rz, r2),
    ball: (r, x, y, z, c, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0) => kit.add(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz), c, ox + x, y, OZ + z, ry, rx),
    bar: (ax, ay, az, bx, by, bz, t, c) => kit.bar(ox + ax, ay, OZ + az, ox + bx, by, OZ + bz, t, c, true),
  });
  const W = pen(kWall), F = pen(kSoft), M = pen(kMetal), L = pen(kLit), G = pen(kGlass), MR = pen(kMirror), PN = pen(kPane);
  /** A point `f` ahead and `r` to the right of someone at (x, z) heading hd (0 faces +z). */
  const off = (x, z, hd, f, r = 0) => [x + Math.sin(hd) * f + Math.cos(hd) * r, z + Math.cos(hd) * f - Math.sin(hd) * r];

  // ---------------------------------------------------------------- floors
  const tiled = (draw, rx, rz) => {
    const t = canvasTex(512, 512, draw);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, rz);
    return t;
  };
  const speckle = (ctx, S, n, cols, a = 0.5) => {
    for (let i = 0; i < n; i++) { ctx.globalAlpha = rnd() * a; ctx.fillStyle = pick(cols); const s = 1 + rnd() * 2.2; ctx.fillRect(rnd() * S, rnd() * S, s, s); }
    ctx.globalAlpha = 1;
  };
  const TEX = {
    wood: (tones) => (ctx, S) => { // 2 m of floor, eight planks across
      const ph = S / 8;
      for (let r = 0; r < 8; r++) {
        let x = -rnd() * S * 0.4;
        while (x < S) {
          const len = S * (0.32 + rnd() * 0.3);
          ctx.fillStyle = pick(tones); ctx.fillRect(x, r * ph, len, ph);
          ctx.strokeStyle = 'rgba(70,40,18,0.13)'; ctx.lineWidth = 1;
          for (let g = 0; g < 5; g++) { const y = r * ph + 4 + rnd() * (ph - 8); ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + len * 0.3, y + rnd() * 5 - 2.5, x + len * 0.7, y + rnd() * 5 - 2.5, x + len, y); ctx.stroke(); }
          ctx.fillStyle = 'rgba(45,26,10,0.55)'; ctx.fillRect(x + len - 1, r * ph, 1.6, ph);
          x += len;
        }
        ctx.fillStyle = 'rgba(45,26,10,0.5)'; ctx.fillRect(0, r * ph, S, 1.6);
      }
    },
    carpet: (a, b, flecks) => (ctx, S) => { // 1 m of floor, four carpet tiles
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) & 1 ? a : b; ctx.fillRect(i * S / 2, j * S / 2, S / 2, S / 2); }
      speckle(ctx, S, 14000, flecks, 0.35);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let i = 0; i < 2; i++) { ctx.fillRect(i * S / 2, 0, 1.2, S); ctx.fillRect(0, i * S / 2, S, 1.2); }
    },
    tile: (a, b, grout) => (ctx, S) => { // 1.2 m of floor, four tiles
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) & 1 ? a : b; ctx.fillRect(i * S / 2, j * S / 2, S / 2, S / 2); }
      speckle(ctx, S, 5000, ['#ffffff', '#6f6a60', '#b9ad98', '#8c8676'], 0.4);
      ctx.fillStyle = grout;
      for (let i = 0; i < 2; i++) { ctx.fillRect(i * S / 2 - 1.5, 0, 3, S); ctx.fillRect(0, i * S / 2 - 1.5, S, 3); }
      ctx.fillRect(S - 1.5, 0, 1.5, S); ctx.fillRect(0, S - 1.5, S, 1.5);
    },
    rubber: () => (ctx, S) => {
      ctx.fillStyle = '#474d56'; ctx.fillRect(0, 0, S, S);
      speckle(ctx, S, 9000, ['#5d7fa8', '#9aa3ad', '#1c1f23', '#4a5058'], 0.55);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, 1.5, S); ctx.fillRect(0, 0, S, 1.5);
    },
  };
  const floor = (w, d, draw, metres, rough = 0.8) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), roomMaterial(glow, { vertexColors: false, map: tiled(draw, w / metres, d / metres), roughness: rough }));
    m.position.set(ox, 0, OZ);
    m.receiveShadow = true;
    group.add(m);
  };
  const flat = (wm, dm, x, y, z, draw, px = 128) => { // a rug or mat: a drawn rectangle lying on the floor
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, dm).rotateX(-Math.PI / 2), roomMaterial(glow, { vertexColors: false, map: canvasTex(Math.round(wm * px), Math.round(dm * px), draw), roughness: 0.95 }));
    m.position.set(ox + x, y, OZ + z);
    m.receiveShadow = true;
    group.add(m);
  };

  // ---------------------------------------------------------------- walls, windows, pictures
  let rw = 0, rd = 0, rh = 0;
  const shell = (w, d, h, wall, trim = '#ece8df', band = null) => {
    rw = w; rd = d; rh = h;
    W.box(90, 0.2, 90, 0, -0.24, 0, '#101216'); // the table the set stands on
    W.box(w + 0.5, 0.12, d + 0.32, 0, -0.075, 0.07, '#2a2622');
    W.box(w + 0.36, h, 0.18, 0, h / 2, -d / 2 - 0.09, wall);
    for (const e of [-1, 1]) W.box(0.18, h, d, e * (w / 2 + 0.09), h / 2, 0, wall);
    W.box(w + 0.36, 0.03, 0.2, 0, h + 0.015, -d / 2 - 0.09, trim); // wall caps
    for (const e of [-1, 1]) W.box(0.2, 0.03, d, e * (w / 2 + 0.09), h + 0.015, 0, trim);
    W.box(w, 0.11, 0.025, 0, 0.055, -d / 2 + 0.0125, trim); // skirting
    for (const e of [-1, 1]) W.box(0.025, 0.11, d, e * (w / 2 - 0.0125), 0.055, 0, trim);
    if (band) {
      W.box(w, band.h, 0.02, 0, band.h / 2 + 0.11, -d / 2 + 0.01, band.c);
      for (const e of [-1, 1]) W.box(0.02, band.h, d, e * (w / 2 - 0.01), band.h / 2 + 0.11, 0, band.c);
      W.box(w, 0.035, 0.035, 0, band.h + 0.125, -d / 2 + 0.0175, trim);
      for (const e of [-1, 1]) W.box(0.035, 0.035, d, e * (w / 2 - 0.0175), band.h + 0.125, 0, trim);
    }
  };
  /** A box on a wall: u runs along it, v is height, n is how far it stands out into the room. */
  const onWall = (p, side, u, v, n, wu, hv, dn, c) => (side === 'back' ? p.box(wu, hv, dn, u, v, -rd / 2 + n, c) : p.box(dn, hv, wu, (side === 'left' ? -1 : 1) * (rw / 2 - n), v, u, c));
  const windowAt = (side, u, v, w, h, { cols = 2, curtain = null, blinds = false, frame = '#f1eee7' } = {}) => {
    onWall(PN, side, u, v, 0.012, w, h, 0.012, '#ffffff');
    for (const e of [-1, 1]) { onWall(F, side, u + e * (w / 2 + 0.03), v, 0.04, 0.07, h + 0.13, 0.08, frame); onWall(F, side, u, v + e * (h / 2 + 0.03), 0.04, w + 0.13, 0.07, 0.08, frame); }
    for (let i = 1; i < cols; i++) onWall(F, side, u - w / 2 + (w * i) / cols, v, 0.03, 0.035, h, 0.04, frame);
    onWall(F, side, u, v + h * 0.18, 0.03, w, 0.035, 0.04, frame);
    onWall(F, side, u, v - h / 2 - 0.085, 0.08, w + 0.24, 0.04, 0.17, frame); // sill
    if (blinds) for (let y = v + h / 2 - 0.03; y > v - h * 0.2; y -= 0.065) onWall(F, side, u, y, 0.07, w - 0.02, 0.008, 0.045, '#e4e1d9');
    if (curtain) {
      onWall(M, side, u, v + h / 2 + 0.16, 0.12, w + 0.7, 0.025, 0.025, '#3a3d42');
      for (const e of [-1, 1]) for (let i = 0; i < 7; i++) onWall(F, side, u + e * (w / 2 + 0.26 - i * 0.065), v - 0.04, 0.1 + (i & 1) * 0.035, 0.075, h + 0.42, 0.05, i & 1 ? curtain[0] : curtain[1]);
    }
  };
  /** A framed picture; draw(ctx, W, H) paints it. */
  const picture = (side, u, v, w, h, draw, frame = '#2b2622') => {
    onWall(F, side, u, v, 0.02, w + 0.06, h + 0.06, 0.03, frame);
    const m = sign(w, h, [], { bg: '#efe9dc', px: 160, draw });
    if (side === 'back') m.position.set(ox + u, v, OZ - rd / 2 + 0.037);
    else { m.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2; m.position.set(ox + (side === 'left' ? -1 : 1) * (rw / 2 - 0.037), v, OZ + u); }
    group.add(m);
  };
  const ART = [
    (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4c98b'); g.addColorStop(0.6, '#e58f6a'); g.addColorStop(1, '#5b4a6e'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(w * 0.68, h * 0.36, w * 0.11, 0, 7); c.fill(); c.fillStyle = '#3b3553'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.72); c.lineTo(w * 0.3, h * 0.5); c.lineTo(w * 0.52, h * 0.74); c.lineTo(w * 0.74, h * 0.58); c.lineTo(w, h * 0.8); c.lineTo(w, h); c.fill(); },
    (c, w, h) => { c.fillStyle = '#e9e2d0'; c.fillRect(0, 0, w, h); for (const [x, y, r, col] of [[0.35, 0.4, 0.26, '#c8553d'], [0.62, 0.55, 0.2, '#2f5d8a'], [0.5, 0.72, 0.13, '#d9a441']]) { c.fillStyle = col; c.globalAlpha = 0.9; c.beginPath(); c.arc(w * x, h * y, w * r, 0, 7); c.fill(); } c.globalAlpha = 1; c.strokeStyle = '#2b2622'; c.lineWidth = w * 0.012; c.beginPath(); c.moveTo(w * 0.12, h * 0.86); c.lineTo(w * 0.88, h * 0.16); c.stroke(); },
    (c, w, h) => { c.fillStyle = '#20303c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8fc7b8'; c.lineWidth = h * 0.012; for (let i = 0; i < 7; i++) { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.2 + i * 0.1) + Math.sin(x / w * 9 + i) * h * 0.035); c.stroke(); } },
  ];
  const clock = (side, u, v, r = 0.17) => {
    const m = sign(r * 2, r * 2, [], { bg: 'rgba(0,0,0,0)', px: 256, draw: (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = '#f6f4ee'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.47, 0, 7); c.fill(); c.strokeStyle = '#2b2622'; c.lineWidth = w * 0.05; c.stroke(); c.lineWidth = w * 0.022; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(w / 2 + Math.sin(a) * w * 0.36, w / 2 - Math.cos(a) * w * 0.36); c.lineTo(w / 2 + Math.sin(a) * w * 0.41, w / 2 - Math.cos(a) * w * 0.41); c.stroke(); } c.lineWidth = w * 0.035; c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w * 0.66, w * 0.4); c.stroke(); c.lineWidth = w * 0.024; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w * 0.47, w * 0.17); c.stroke(); } });
    m.material.transparent = true; m.material.alphaTest = 0.5;
    if (side === 'back') m.position.set(ox + u, v, OZ - rd / 2 + 0.02);
    else { m.rotation.y = Math.PI / 2; m.position.set(ox - rw / 2 + 0.02, v, OZ + u); }
    group.add(m);
  };

  // ---------------------------------------------------------------- furniture
  /** Chairs return the place where whoever uses them sits. */
  const officeChair = (x, z, hd, c = '#2f3640') => {
    for (let i = 0; i < 5; i++) { const a = hd + i * Math.PI * 0.4, ex = x + Math.sin(a) * 0.29, ez = z + Math.cos(a) * 0.29; M.bar(x, 0.1, z, ex, 0.055, ez, 0.036, '#2a2d33'); F.ball(0.03, ex, 0.03, ez, '#14161a'); }
    M.cyl(0.026, 0.3, x, 0.26, z, '#a7adb3', 10);
    F.rb(0.48, 0.085, 0.46, x, 0.44, z, c, 0.04, hd);
    const [bx, bz] = off(x, z, hd, -0.235);
    M.bar(bx, 0.4, bz, bx, 0.66, bz, 0.03, '#2a2d33');
    F.rb(0.44, 0.5, 0.065, bx, 0.84, bz, c, 0.032, hd, -0.1);
    return { x, y: 0.12, z, hd, sit: 1 };
  };
  const cafeChair = (x, z, hd, c = '#3d4a5c', leg = '#2a2d33', metal = true) => {
    const P = metal ? M : F;
    for (const [f, r] of [[0.17, 0.17], [0.17, -0.17], [-0.17, 0.17], [-0.17, -0.17]]) { const [ax, az] = off(x, z, hd, f, r), [bx, bz] = off(x, z, hd, f * 1.18, r * 1.18); P.bar(ax, 0.44, az, bx, 0, bz, 0.03, leg); }
    F.rb(0.42, 0.045, 0.42, x, 0.455, z, c, 0.02, hd);
    for (const r of [0.17, -0.17]) { const [ax, az] = off(x, z, hd, -0.19, r), [bx, bz] = off(x, z, hd, -0.24, r); P.bar(ax, 0.45, az, bx, 0.9, bz, 0.028, leg); }
    const [bx, bz] = off(x, z, hd, -0.235);
    F.rb(0.42, 0.22, 0.03, bx, 0.8, bz, c, 0.014, hd, -0.08);
    return { x, y: 0.12, z, hd, sit: 1 };
  };
  const table = (x, z, w, d, c = '#b08a5a', leg = '#3a3d42', top = 0.745) => {
    F.rb(w, 0.045, d, x, top, z, c, 0.018);
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) M.bar(x + ex * (w / 2 - 0.09), top - 0.02, z + ez * (d / 2 - 0.09), x + ex * (w / 2 - 0.07), 0, z + ez * (d / 2 - 0.07), 0.04, leg);
    for (const ez of [-1, 1]) F.box(w - 0.24, 0.06, 0.02, x, top - 0.055, z + ez * (d / 2 - 0.09), leg);
  };
  const roundTable = (x, z, r = 0.6, c = '#d2c2a6') => {
    F.cyl(r, 0.04, x, 0.745, z, c, 32);
    F.cyl(r - 0.012, 0.012, x, 0.72, z, '#6f6456', 32);
    M.cyl(0.045, 0.7, x, 0.37, z, '#3a3d42', 12);
    M.cyl(0.3, 0.035, x, 0.018, z, '#3a3d42', 24, 0.06);
  };
  /** Open laptop for someone heading hd; y is the table top. */
  const laptop = (x, y, z, hd, body = '#b9bec5', screen = '#cfe3ff') => {
    F.rb(0.32, 0.016, 0.22, x, y + 0.008, z, body, 0.006, hd);
    const [kx, kz] = off(x, z, hd, 0.02);
    F.box(0.27, 0.003, 0.11, kx, y + 0.0175, kz, '#2b2e33', hd);
    const [lx, lz] = off(x, z, hd, 0.142), [sx, sz] = off(x, z, hd, 0.136);
    F.box(0.32, 0.21, 0.008, lx, y + 0.115, lz, body, hd, 0.26);
    L.box(0.29, 0.18, 0.004, sx, y + 0.117, sz, screen, hd, 0.26);
  };
  const monitor = (x, y, z, hd, screen = '#bcd6ff') => {
    F.rb(0.24, 0.015, 0.17, x, y + 0.008, z, '#2a2d33', 0.006, hd);
    M.bar(x, y, z, x, y + 0.22, z, 0.03, '#2a2d33');
    const [px, pz] = off(x, z, hd, -0.01), [sx, sz] = off(x, z, hd, -0.026);
    F.rb(0.58, 0.345, 0.028, px, y + 0.31, pz, '#1b1d21', 0.012, hd);
    L.box(0.545, 0.31, 0.004, sx, y + 0.312, sz, screen, hd);
  };
  const bookStack = (x, y, z, n = 3) => { for (let i = 0; i < n; i++) F.box(0.2 + rnd() * 0.06, 0.028 + rnd() * 0.02, 0.27 + rnd() * 0.04, x + rnd() * 0.02, y + 0.02 + i * 0.042, z, pick(BOOKS), rnd() * 0.5 - 0.25); };
  const bookRow = (x0, x1, y, z, depth = 0.17, hmin = 0.2, hvar = 0.09) => {
    for (let x = x0; x < x1 - 0.03;) {
      const t = 0.025 + rnd() * 0.035;
      if (rnd() < 0.08) { x += 0.08 + rnd() * 0.1; continue; }
      const h = hmin + rnd() * hvar, lean = rnd() < 0.07 ? 0.22 : 0;
      F.box(t, h, depth - rnd() * 0.03, x + t / 2 + lean * h * 0.4, y + h / 2, z, pick(BOOKS), 0, 0, -lean);
      x += t + 0.004 + lean * h * 0.8;
    }
  };
  const mug = (x, y, z, c = '#f1ede4') => { F.cyl(0.036, 0.085, x, y + 0.043, z, c, 14, 0.04); F.cyl(0.03, 0.004, x, y + 0.083, z, '#5a3a24', 12); };
  const bottle = (x, y, z, c = '#4c9bd6', h = 0.22) => { F.cyl(0.034, h, x, y + h / 2, z, c, 12); F.cyl(0.02, 0.035, x, y + h + 0.017, z, '#e8e8e8', 10); };
  const backpack = (x, z, c, ry = 0) => {
    F.rb(0.3, 0.42, 0.17, x, 0.21, z, c, 0.07, ry);
    const [px, pz] = off(x, z, ry, 0.09);
    F.rb(0.22, 0.18, 0.05, px, 0.15, pz, c, 0.02, ry);
    F.bar(x - 0.05, 0.42, z, x + 0.05, 0.42, z, 0.022, '#22252a');
  };
  const plant = (x, z, s = 1, y0 = 0, tall = false) => {
    F.cyl(0.14 * s, 0.3 * s, x, y0 + 0.15 * s, z, pick(['#d9d4ca', '#8a6a52', '#3d444d', '#c9b79a']), 18, 0.19 * s);
    F.cyl(0.175 * s, 0.02, x, y0 + 0.29 * s, z, '#3a2c20', 16);
    const Hh = (tall ? 1.3 : 0.5) * s;
    if (tall) F.bar(x, y0 + 0.3 * s, z, x + 0.03, y0 + 0.3 * s + Hh * 0.85, z, 0.04 * s, '#6b5138');
    for (let i = 0, n = tall ? 22 : 13; i < n; i++) {
      const a = rnd() * 6.283, rr = (0.06 + rnd() * 0.22) * s * (tall ? 1.3 : 1);
      F.ball(0.17 * s, x + Math.sin(a) * rr, y0 + 0.36 * s + (tall ? Hh * (0.3 + rnd() * 0.7) : rnd() * Hh), z + Math.cos(a) * rr, pick(GREENS), 0.55, 0.2, 1, a, -0.3 - rnd() * 0.8);
    }
  };
  const bin = (x, z, c = '#4a4f57', r = 0.15, h = 0.36) => { F.cyl(r * 0.85, h, x, h / 2, z, c, 16, r); F.cyl(r * 0.92, 0.01, x, h - 0.02, z, '#16181b', 16); };
  const tray = (x, y, z, ry = 0) => {
    F.rb(0.36, 0.015, 0.26, x, y + 0.008, z, pick(['#8c3b32', '#3d4a5c', '#6d5540']), 0.006, ry);
    const [px, pz] = off(x, z, ry, 0, -0.06), [cx, cz] = off(x, z, ry, 0.04, 0.11);
    F.cyl(0.085, 0.012, px, y + 0.022, pz, '#f6f4ee', 18);
    F.ball(0.05, px, y + 0.045, pz, pick(['#d9a441', '#5c9a5a', '#c8553d', '#e8d5a8']), 1.2, 0.55, 1);
    F.cyl(0.03, 0.09, cx, y + 0.06, cz, pick(['#f1ede4', '#c8553d', '#2f5d8a']), 12, 0.036);
  };

  // ---------------------------------------------------------------- dorm room
  {
    ox = 0;
    const w = 5.2, d = 4.6, h = 2.7;
    shell(w, d, h, '#d8d2c4');
    floor(w, d, TEX.wood(['#b98c5e', '#b2855a', '#c0946a', '#ab7f54', '#b78a5c']), 2, 0.62);
    flat(2.1, 1.4, 0.35, 0.012, 0.75, (c, cw, ch) => {
      c.fillStyle = '#8f3f38'; c.fillRect(0, 0, cw, ch);
      for (let i = 0; i < 9; i++) { c.fillStyle = ['#d9b98a', '#2f4a5c', '#c9743f'][i % 3]; c.fillRect(cw * (0.08 + i * 0.097), ch * 0.08, cw * 0.035, ch * 0.84); }
      c.strokeStyle = '#e8d5a8'; c.lineWidth = ch * 0.03; c.strokeRect(ch * 0.04, ch * 0.04, cw - ch * 0.08, ch - ch * 0.08);
    });
    // bed along the left wall, head to the back
    F.rb(1.12, 0.2, 2.14, -2.0, 0.33, -1.2, '#7a5c40', 0.03);
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) F.box(0.07, 0.24, 0.07, -2.0 + ex * 0.5, 0.12, -1.2 + ez * 1.0, '#5f4630');
    F.rb(1.12, 1.0, 0.07, -2.0, 0.62, -2.255, '#7a5c40', 0.03);
    F.rb(1.04, 0.2, 2.04, -2.0, 0.53, -1.2, '#efece4', 0.07);
    F.rb(1.1, 0.12, 1.42, -2.0, 0.665, -0.88, '#3f6f95', 0.055);
    F.rb(1.1, 0.07, 0.22, -2.0, 0.715, -1.56, '#e6ecf1', 0.03);
    F.rb(0.64, 0.13, 0.4, -2.0, 0.69, -1.97, '#f7f5ef', 0.06, 0.06);
    F.rb(1.12, 0.035, 0.42, -2.0, 0.742, -0.42, '#d9a441', 0.014);
    F.rb(0.7, 0.2, 0.42, -2.0, 0.11, -0.6, '#c9b79a', 0.02); // storage box under the bed
    // nightstand and lamp
    F.rb(0.46, 0.5, 0.4, -1.12, 0.25, -2.05, '#7a5c40', 0.02);
    F.box(0.4, 0.17, 0.012, -1.12, 0.36, -1.846, '#6a4e35'); M.ball(0.014, -1.12, 0.36, -1.835, '#c9b071');
    F.cyl(0.065, 0.02, -1.2, 0.51, -2.08, '#3a3d42', 14); M.bar(-1.2, 0.51, -2.08, -1.2, 0.74, -2.08, 0.018, '#c9b071');
    L.cyl(0.11, 0.15, -1.2, 0.8, -2.08, '#ffe4b0', 18, 0.075);
    F.rb(0.11, 0.06, 0.05, -1.0, 0.53, -1.95, '#22252a', 0.012); L.box(0.08, 0.03, 0.002, -1.0, 0.53, -1.924, '#ff8a5c');
    // window, curtains, something on the sill
    windowAt('back', -0.2, 1.58, 1.3, 1.15, { cols: 2, curtain: ['#4f7d86', '#467078'] });
    plant(0.22, -2.2, 0.36, 1.0);
    // desk along the back wall
    F.rb(1.5, 0.04, 0.66, 1.3, 0.74, -1.92, '#c49a6c', 0.015);
    F.rb(0.42, 0.7, 0.6, 1.81, 0.37, -1.92, '#b58a5c', 0.015);
    for (let i = 0; i < 3; i++) { F.box(0.38, 0.2, 0.012, 1.81, 0.14 + i * 0.225, -1.614, '#a87f52'); M.box(0.12, 0.014, 0.014, 1.81, 0.2 + i * 0.225, -1.602, '#c9c4b8'); }
    for (const z of [-1.66, -2.18]) M.bar(0.62, 0.72, z, 0.62, 0, z, 0.04, '#3a3d42');
    F.box(1.0, 0.3, 0.02, 1.1, 0.55, -2.22, '#b58a5c');
    monitor(1.25, 0.76, -2.1, Math.PI);
    F.rb(0.36, 0.014, 0.12, 1.25, 0.767, -1.8, '#e6e7e9', 0.005); F.ball(0.03, 1.55, 0.77, -1.8, '#e6e7e9', 1, 0.5, 1.5);
    laptop(0.82, 0.76, -1.92, Math.PI + 0.35, '#8d9299', '#d7e6ff');
    mug(0.72, 0.76, -1.68, '#c8553d');
    F.cyl(0.04, 0.1, 1.63, 0.81, -2.12, '#3d444d', 12); for (const [dx, c] of [[-0.012, '#c8553d'], [0.01, '#2f5d8a'], [0.0, '#d9a441']]) F.bar(1.63 + dx, 0.82, -2.12, 1.63 + dx * 3, 0.95, -2.13 + dx, 0.008, c);
    F.cyl(0.075, 0.02, 1.93, 0.77, -2.12, '#22252a', 14); M.bar(1.93, 0.77, -2.12, 1.86, 1.05, -2.14, 0.016, '#22252a'); M.bar(1.86, 1.05, -2.14, 1.7, 1.2, -2.02, 0.016, '#22252a');
    F.cyl(0.085, 0.09, 1.68, 1.17, -2.0, '#22252a', 14, 0.035, 0.5); L.ball(0.03, 1.675, 1.135, -1.985, '#fff0c8');
    bookStack(1.88, 0.76, -1.78, 4);
    F.box(0.2, 0.004, 0.28, 1.0, 0.764, -1.72, '#f6f4ee', 0.12); F.box(0.2, 0.004, 0.28, 1.21, 0.764, -1.695, '#f1eee6', 0.12); F.bar(1.14, 0.772, -1.6, 1.24, 0.772, -1.66, 0.009, '#2f5d8a');
    const desk = officeChair(1.3, -1.22, Math.PI, '#33414f');
    // pin board and shelf above the desk
    F.box(0.95, 0.6, 0.02, 0.98, 1.3, -2.29, '#b89468'); for (const e of [-1, 1]) { F.box(0.99, 0.03, 0.03, 0.98, 1.3 + e * 0.3, -2.285, '#6a4e35'); F.box(0.03, 0.63, 0.03, 0.98 + e * 0.48, 1.3, -2.285, '#6a4e35'); }
    for (let i = 0; i < 9; i++) F.box(0.1 + rnd() * 0.06, 0.1 + rnd() * 0.05, 0.004, 0.62 + (i % 5) * 0.18 + rnd() * 0.03, 1.16 + ((i / 5) | 0) * 0.24 + rnd() * 0.05, -2.276, pick(['#ffe38a', '#ffb3a1', '#a8d8f0', '#c8e8a8', '#f6f4ee']), 0, 0, rnd() * 0.3 - 0.15);
    F.rb(1.45, 0.035, 0.24, 1.3, 1.86, -2.17, '#7a5c40', 0.012);
    for (const x of [0.75, 1.85]) F.box(0.03, 0.14, 0.2, x, 1.78, -2.19, '#5f4630');
    bookRow(0.66, 1.42, 1.878, -2.17, 0.17, 0.2, 0.08);
    F.rb(0.17, 0.2, 0.02, 1.62, 1.985, -2.2, '#e8d5a8', 0.006, 0, -0.12); F.box(0.13, 0.15, 0.004, 1.62, 1.985, -2.187, '#8fb4c9', 0, -0.12);
    plant(1.88, -2.17, 0.3, 1.878);
    backpack(0.33, -2.05, '#c8553d', 0.2);
    // wardrobe with a mirror, laundry basket
    F.rb(0.6, 2.05, 1.2, -2.28, 1.025, 1.5, '#8a6b4c', 0.018);
    F.box(0.012, 1.95, 0.012, -1.976, 1.03, 1.5, '#5f4630');
    for (const e of [-1, 1]) M.bar(-1.965, 0.95, 1.5 + e * 0.06, -1.965, 1.2, 1.5 + e * 0.06, 0.016, '#c9c4b8');
    MR.box(0.008, 1.3, 0.38, -1.974, 1.12, 1.84, '#dfe7ec');
    F.rb(0.42, 0.24, 0.5, -2.28, 2.19, 1.25, '#c9a37a', 0.015); F.rb(0.4, 0.2, 0.4, -2.28, 2.17, 1.8, '#a9b7c2', 0.015);
    F.cyl(0.19, 0.46, -2.25, 0.23, 0.4, '#e8e2d2', 18, 0.24); F.ball(0.2, -2.25, 0.46, 0.4, '#8fa8c2', 1, 0.45, 1);
    // mini fridge, kettle, shoes by the right wall
    F.rb(0.52, 0.85, 0.5, 2.3, 0.425, 0.25, '#e6e7e9', 0.03); M.box(0.014, 0.3, 0.02, 2.03, 0.55, 0.42, '#9aa0a6');
    F.rb(0.44, 0.26, 0.34, 2.3, 0.98, 0.25, '#2a2d33', 0.02); L.box(0.004, 0.035, 0.07, 2.078, 1.03, 0.36, '#9fe0b4');
    for (const [z, c] of [[1.45, '#f1ede4'], [1.8, '#2a2d33']]) for (const e of [-1, 1]) F.rb(0.26, 0.09, 0.1, 2.35, 0.045, z + e * 0.07, c, 0.03);
    // fairy lights along the back wall, two prints over the bed
    const sagAt = (u) => 0.1 * Math.cos((((u + 2.5) % 1.667) / 1.667) * Math.PI * 2);
    for (let i = 0; i < 26; i++) { const u = -2.5 + i * 0.2; L.ball(0.022, u, 2.44 + sagAt(u), -2.27, i % 3 ? '#ffe2a8' : '#ffd0a0'); if (i) F.bar(u - 0.2, 2.455 + sagAt(u - 0.2), -2.285, u, 2.455 + sagAt(u), -2.285, 0.006, '#3a3d42'); }
    picture('left', -1.65, 1.62, 0.5, 0.66, ART[0]);
    picture('left', -0.85, 1.62, 0.5, 0.66, ART[1], '#e9e6df');
    R.dorm = { ox, w, d, h, pos: [2.5, 4.3, 6.2], target: [-0.1, 0.9, -0.55], max: 12, spots: { bed: { x: -1.47, y: 0.38, z: -0.85, hd: Math.PI / 2, sit: 1 }, desk } };
  }

  // ---------------------------------------------------------------- study hall
  {
    ox = GAP;
    const w = 14, d = 10, h = 3.2, seats = [];
    shell(w, d, h, '#d6cfbf', '#ece8df', { h: 0.95, c: '#9c7a55' });
    floor(w, d, TEX.carpet('#566675', '#5d6e7e', ['#8fa3b5', '#39434e', '#6f8496']), 1, 0.96);
    for (const u of [-3, 0, 3]) windowAt('left', u, 1.95, 1.9, 1.7, { cols: 3 });
    for (const tz of [-1.9, 1.75]) for (const tx of [-4.4, 0, 4.4]) {
      table(tx, tz, 2.5, 1.05, '#c8a274');
      F.rb(2.36, 0.34, 0.03, tx, 0.93, tz, '#dcdfdc', 0.01); // privacy screen down the middle
      for (const e of [-1, 1]) L.box(0.9, 0.015, 0.03, tx, 1.085, tz + e * 0.03, '#fff0cf');
      for (const dx of [-0.62, 0.62]) for (const e of [-1, 1]) {
        const hd = e < 0 ? 0 : Math.PI, x = tx + dx, z = tz + e * 0.8;
        seats.push(cafeChair(x, z, hd, '#a67c52', '#7a5c40', false));
        const dz = tz + e * 0.3, r = rnd();
        if (r < 0.45) laptop(x, 0.768, dz, hd, pick(['#b9bec5', '#3a3d42', '#8d9299']), pick(['#cfe3ff', '#e6f0ff', '#d5f0e0']));
        else if (r < 0.8) { F.box(0.2, 0.012, 0.27, x - 0.1, 0.774, dz, '#f6f4ee', 0.1); F.box(0.2, 0.012, 0.27, x + 0.11, 0.774, dz, '#f1eee6', 0.1); }
        else bookStack(x, 0.768, dz, 2);
        if (rnd() < 0.5) mug(x + 0.3 * (rnd() < 0.5 ? -1 : 1), 0.768, dz + e * 0.08, pick(['#f1ede4', '#c8553d', '#2f5d8a', '#3d444d']));
        else if (rnd() < 0.5) bottle(x + 0.3, 0.768, dz, pick(['#4c9bd6', '#5c9a5a', '#c8553d', '#e8e8e8']));
        if (rnd() < 0.45) backpack(x + (dx < 0 ? -0.42 : 0.42), z + e * 0.1, pick(['#2f3640', '#c8553d', '#2f5d8a', '#3f7a4a', '#6b4a7a']), rnd() * 6);
      }
    }
    for (let i = 0; i < 5; i++) { // bookcases along the back wall
      const x = -5.4 + i * 2.7;
      F.box(2.5, 2.3, 0.02, x, 1.15, -4.97, '#5a4633');
      for (const e of [-1, 1]) F.box(0.04, 2.3, 0.36, x + e * 1.23, 1.15, -4.8, '#7a5c40');
      F.box(2.5, 0.05, 0.38, x, 2.3, -4.8, '#7a5c40'); F.box(2.5, 0.1, 0.36, x, 0.05, -4.8, '#5f4630');
      for (let s = 0; s < 4; s++) {
        if (s) F.box(2.42, 0.03, 0.34, x, 0.1 + s * 0.54, -4.8, '#6d5540');
        if (rnd() < 0.2) { bookRow(x - 1.18, x - 0.1, 0.115 + s * 0.54, -4.72, 0.2, 0.28, 0.14); F.rb(0.34, 0.26, 0.24, x + 0.5, 0.25 + s * 0.54, -4.74, pick(['#c9b79a', '#a9b7c2']), 0.01); }
        else bookRow(x - 1.18, x + 1.18, 0.115 + s * 0.54, -4.72, 0.2, 0.28, 0.14);
      }
    }
    const quiet = sign(1.7, 0.3, [{ t: msg("安静自习区"), size: 0.62, weight: 600, color: '#3a2c20' }], { bg: '#e6dcc6', px: 150 });
    quiet.position.set(ox, 2.78, OZ - 4.98); group.add(quiet);
    clock('back', 5.6, 2.8, 0.2);
    // copier, recycling, a low shelf and a book trolley by the right wall
    F.rb(0.75, 1.05, 0.62, 6.45, 0.525, -4.1, '#e3e4e6', 0.03); F.rb(0.75, 0.06, 0.62, 6.45, 1.08, -4.1, '#3a3d42', 0.02); L.box(0.2, 0.004, 0.12, 6.25, 1.112, -3.95, '#9fd0ff'); F.box(0.5, 0.03, 0.3, 6.45, 0.6, -3.72, '#f6f4ee');
    bin(5.75, -4.5, '#2f5d8a', 0.2, 0.6); bin(5.3, -4.5, '#4a4f57', 0.2, 0.6);
    F.rb(0.36, 1.0, 3.2, 6.8, 0.5, 1.4, '#7a5c40', 0.015);
    for (let s = 0; s < 2; s++) for (let z = -0.1; z < 2.9; z += 0.07 + rnd() * 0.03) if (rnd() < 0.85) F.box(0.2, 0.26 + rnd() * 0.1, 0.04 + rnd() * 0.02, 6.7, 0.22 + s * 0.48, z, pick(BOOKS));
    plant(6.8, 0.2, 0.5, 1.0); bookStack(6.8, 1.0, 2.5, 3);
    F.rb(0.45, 0.03, 0.85, 5.9, 0.75, 1.0, '#9aa0a6', 0.01); F.rb(0.45, 0.03, 0.85, 5.9, 0.3, 1.0, '#9aa0a6', 0.01);
    for (const ez of [-1, 1]) for (const ex of [-1, 1]) M.bar(5.9 + ex * 0.2, 0.05, 1.0 + ez * 0.4, 5.9 + ex * 0.2, 0.95, 1.0 + ez * 0.4, 0.025, '#6f747b');
    bookRow(5.72, 6.08, 0.765, 0.85, 0.2, 0.24, 0.1); bookStack(5.9, 0.315, 1.1, 4);
    plant(-6.45, 4.45, 1, 0, true); plant(6.4, 4.45, 0.9, 0, true); plant(-6.5, -4.5, 0.8);
    picture('left', 4.45, 1.9, 0.7, 0.9, ART[2]);
    // the seat that faces the camera in the front row comes first: it is the player's
    const rank = (q) => (q.hd === 0 ? 0 : 100) - q.z * 3 + Math.abs(q.x - 0.62);
    seats.sort((a, c) => rank(a) - rank(c));
    R.study = { ox, w, d, h, pos: [4.6, 7.4, 12.2], target: [0, 0.8, -0.5], max: 24, seats };
  }

  // ---------------------------------------------------------------- food court / lounge
  {
    ox = GAP * 2;
    const w = 16, d = 11, h = 3.4, seats = [], queue = [];
    shell(w, d, h, '#dcd3c0', '#f0ece2', { h: 1.0, c: '#7d8f86' });
    floor(w, d, TEX.tile('#b9b1a2', '#aea697', '#8b8478'), 1.2, 0.55);
    for (const u of [-2.6, 0.6, 3.8]) windowAt('left', u, 2.15, 2.2, 1.6, { cols: 3 });
    // back counter: coffee machine, urns, cups, microwaves
    F.rb(9.2, 0.9, 0.6, -2.6, 0.45, -5.18, '#3d4650', 0.015); F.rb(9.3, 0.05, 0.68, -2.6, 0.925, -5.16, '#d9d4ca', 0.015);
    M.rb(0.7, 0.5, 0.45, -5.9, 1.2, -5.2, '#aeb4ba', 0.03); F.box(0.6, 0.08, 0.3, -5.9, 0.99, -5.05, '#2a2d33');
    for (const dx of [-0.17, 0.17]) { M.cyl(0.035, 0.1, -5.9 + dx, 1.12, -4.99, '#3a3d42', 10); F.cyl(0.035, 0.07, -5.9 + dx, 1.0, -4.99, '#f6f4ee', 12, 0.042); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) F.cyl(0.036, 0.075, -5.25 + j * 0.09 + i * 0.045, 0.99 + i * 0.075, -5.2, '#f6f4ee', 12, 0.044);
    for (const x of [-4.4, -3.9]) { M.cyl(0.14, 0.42, x, 1.16, -5.2, '#b8bdc3', 20); F.cyl(0.15, 0.05, x, 1.39, -5.2, '#2a2d33', 20); F.box(0.03, 0.05, 0.08, x, 1.03, -5.04, '#2a2d33'); }
    for (const x of [-0.3, 0.45]) { F.rb(0.56, 0.32, 0.4, x, 1.11, -5.2, '#e6e7e9', 0.02); F.box(0.34, 0.22, 0.006, x - 0.07, 1.11, -4.998, '#22252a'); L.box(0.07, 0.02, 0.006, x + 0.2, 1.2, -4.998, '#9fe0b4'); }
    F.rb(3.0, 0.035, 0.3, -2.4, 1.7, -5.34, '#7a5c40', 0.01);
    for (let i = 0; i < 14; i++) { if (i % 4 === 3) F.cyl(0.045, 0.16, -3.75 + i * 0.2, 1.8, -5.34, pick(['#c8553d', '#d9a441', '#5c9a5a', '#6b4a7a']), 12, 0.03); else F.cyl(0.04, 0.09, -3.75 + i * 0.2, 1.765, -5.34, pick(['#f6f4ee', '#e8d5a8', '#a9b7c2']), 12, 0.046); }
    // front counter: slatted front, stone top, display case, till
    F.rb(9.2, 0.98, 0.72, -2.6, 0.49, -3.95, '#4a3f36', 0.015);
    for (let i = 0, x = -7.1; x < 1.95; x += 0.11, i++) F.box(0.06, 0.86, 0.02, x, 0.5, -3.58, i & 1 ? '#a67c52' : '#96703f');
    F.rb(9.4, 0.06, 0.9, -2.6, 1.01, -3.93, '#e2ddd2', 0.02);
    F.box(2.5, 0.03, 0.62, -5.4, 1.055, -3.93, '#3a3d42'); L.box(2.4, 0.012, 0.03, -5.4, 1.53, -4.2, '#fff0cf');
    for (let i = 0; i < 6; i++) {
      const x = -6.4 + i * 0.4, kind = i % 3;
      F.rb(0.34, 0.03, 0.5, x, 1.085, -3.93, '#c9ccd0', 0.01);
      for (let j = 0; j < 3; j++) {
        const z = -4.08 + j * 0.15;
        if (kind === 0) { F.box(0.2, 0.07, 0.1, x, 1.135, z, '#e8d5a8', 0.3); F.box(0.2, 0.02, 0.1, x, 1.135, z, pick(['#5c9a5a', '#c8553d']), 0.3); }
        else if (kind === 1) { F.cyl(0.07, 0.05, x, 1.125, z, '#f6f4ee', 14, 0.09); F.ball(0.075, x, 1.15, z, pick(GREENS), 1, 0.4, 1); }
        else F.ball(0.05, x + (j - 1) * 0.02, 1.15, z, pick(['#d9a441', '#c8553d', '#e58f6a']));
      }
    }
    G.box(2.5, 0.5, 0.012, -5.4, 1.32, -3.6, '#ffffff'); G.box(2.5, 0.012, 0.66, -5.4, 1.575, -3.93, '#ffffff'); for (const e of [-1, 1]) G.box(0.012, 0.5, 0.66, -5.4 + e * 1.25, 1.32, -3.93, '#ffffff');
    F.rb(0.3, 0.035, 0.26, 0.9, 1.06, -3.95, '#22252a', 0.01); M.bar(0.9, 1.06, -3.95, 0.9, 1.3, -4.0, 0.03, '#22252a'); F.rb(0.36, 0.26, 0.03, 0.9, 1.36, -4.02, '#1b1d21', 0.012, 0, 0.25); L.box(0.32, 0.22, 0.004, 0.9, 1.36, -4.038, '#bcd6ff', 0, 0.25);
    F.rb(0.09, 0.03, 0.15, 1.35, 1.07, -3.72, '#2a2d33', 0.01, 0, -0.3); G.cyl(0.05, 0.13, 0.4, 1.105, -3.7, '#ffffff', 14);
    for (let i = 0; i < 5; i++) F.rb(0.36, 0.014, 0.26, -1.0, 1.05 + i * 0.016, -3.85, pick(['#8c3b32', '#3d4a5c', '#6d5540']), 0.006);
    F.rb(0.22, 0.12, 0.16, -0.4, 1.1, -3.8, '#6d5540', 0.01); for (let i = 0; i < 6; i++) M.bar(-0.47 + i * 0.028, 1.12, -3.8, -0.47 + i * 0.028, 1.25, -3.79, 0.008, '#c9ccd0');
    for (const [x, t1, t2] of [[-5.4, msg("今日供应"), msg("汤 · 三明治 · 沙拉")], [-2.6, msg("热饮"), msg("咖啡 · 茶 · 热巧克力")], [0.2, msg("烘焙"), msg("松饼 · 贝果 · 曲奇")]]) {
      const s = sign(2.5, 0.9, [{ t: t1, size: 0.36, weight: 700, color: '#ffd98a' }, { t: t2, size: 0.26, color: '#f1ede4', weight: 500 }, { t: msg("菜单为示意"), size: 0.14, color: '#8a8378', weight: 400 }], { bg: '#26221e', lit: true, px: 110 });
      s.position.set(ox + x, 2.62, OZ - 5.46); group.add(s);
      F.box(2.56, 0.96, 0.03, x, 2.62, -5.48, '#3a2c20');
    }
    // drinks fridge, bins with a tray shelf
    F.rb(1.25, 2.0, 0.66, 3.9, 1.0, -5.12, '#2b2e33', 0.02); L.box(1.08, 1.72, 0.01, 3.9, 1.02, -5.38, '#eaf4ff');
    for (let s = 0; s < 4; s++) { F.box(1.08, 0.015, 0.5, 3.9, 0.3 + s * 0.42, -5.1, '#c9ccd0'); for (let i = 0; i < 9; i++) F.cyl(0.035, 0.2, 3.45 + i * 0.112, 0.41 + s * 0.42, -4.95, pick(['#e58f6a', '#5c9a5a', '#4c9bd6', '#d9a441', '#f6f4ee', '#8c3b32']), 10); }
    G.box(1.1, 1.74, 0.012, 3.9, 1.02, -4.78, '#ffffff'); M.box(0.02, 0.5, 0.03, 4.38, 1.1, -4.76, '#c9ccd0');
    F.rb(1.9, 1.05, 0.62, 6.6, 0.525, -5.14, '#6d5540', 0.02); F.rb(1.94, 0.04, 0.66, 6.6, 1.07, -5.14, '#d9d4ca', 0.012);
    for (const [i, c] of ['#2f5d8a', '#3f7a4a', '#4a4f57'].entries()) { F.cyl(0.13, 0.01, 6.0 + i * 0.6, 1.095, -5.12, '#14161a', 18); F.box(0.36, 0.2, 0.012, 6.0 + i * 0.6, 0.75, -4.825, c); }
    // the line: posts and a belt
    for (let i = 0; i < 4; i++) { const x = 0.3 + i * 1.1; M.cyl(0.15, 0.025, x, 0.013, -2.75, '#3a3d42', 18); M.cyl(0.025, 0.95, x, 0.48, -2.75, '#b8bdc3', 10); if (i) F.box(1.1, 0.05, 0.012, x - 0.55, 0.9, -2.75, '#8c3b32'); }
    for (let i = 0; i < 4; i++) queue.push({ x: 0.9 + i * 0.72, y: 0, z: -3.18 + (i ? 0.06 : 0), hd: i ? -Math.PI / 2 : Math.PI, sit: 0 });
    const staff = [{ x: 0.75, y: 0, z: -4.56, hd: 0, sit: 0 }, { x: -3.4, y: 0, z: -4.6, hd: 0, sit: 0 }];
    // round tables; the first seat faces the camera and is the player's
    const CH = ['#3d4a5c', '#8c3b32', '#3f6b5c', '#c9a15a'];
    for (const [i, [tx, tz]] of [[-0.3, 2.6], [-4.4, 2.5], [-5.0, -0.9], [-1.6, -0.6], [2.3, 0.3], [3.4, 3.3]].entries()) {
      roundTable(tx, tz, 0.6);
      for (const a of [5, 1, 3, 7]) {
        const an = a * Math.PI / 4, x = tx + Math.sin(an) * 0.98, z = tz + Math.cos(an) * 0.98;
        seats.push(cafeChair(x, z, Math.atan2(tx - x, tz - z), CH[i % CH.length]));
        if (rnd() < 0.62 || (i === 0 && a === 5)) tray(tx + Math.sin(an) * 0.33, 0.765, tz + Math.cos(an) * 0.33, an + Math.PI);
      }
      F.cyl(0.03, 0.1, tx, 0.815, tz, '#f6f4ee', 10); F.cyl(0.03, 0.1, tx + 0.07, 0.815, tz + 0.02, '#3a3d42', 10);
    }
    // booth along the right wall
    F.rb(0.62, 0.45, 4.6, 7.62, 0.225, 1.4, '#7a3f3a', 0.04); F.rb(0.16, 0.8, 4.6, 7.9, 0.85, 1.4, '#8a4a44', 0.05);
    for (const tz of [0.2, 2.6]) {
      F.rb(0.8, 0.045, 1.2, 6.75, 0.745, tz, '#c8a274', 0.02); M.cyl(0.045, 0.72, 6.75, 0.37, tz, '#3a3d42', 12); M.cyl(0.26, 0.03, 6.75, 0.015, tz, '#3a3d42', 20);
      for (const dz of [-0.3, 0.3]) { seats.push({ x: 7.5, y: 0.1, z: tz + dz, hd: -Math.PI / 2, sit: 1 }); seats.push(cafeChair(5.98, tz + dz, Math.PI / 2, '#3d4a5c')); }
      tray(6.9, 0.768, tz - 0.3, -Math.PI / 2); mug(6.6, 0.768, tz + 0.3);
    }
    // window bar with stools along the left wall
    F.rb(0.46, 0.05, 6.6, -7.72, 1.06, 0.6, '#c8a274', 0.018);
    for (let z = -2.4; z <= 3.7; z += 1.5) M.bar(-7.9, 1.03, z, -7.6, 0.72, z, 0.03, '#3a3d42');
    for (const z of [-1.9, -0.6, 0.7, 2.0, 3.3]) {
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; M.bar(-7.18 + Math.sin(a) * 0.12, 0.76, z + Math.cos(a) * 0.12, -7.18 + Math.sin(a) * 0.21, 0, z + Math.cos(a) * 0.21, 0.025, '#3a3d42'); }
      M.cyl(0.17, 0.012, -7.18, 0.28, z, '#3a3d42', 16); F.cyl(0.18, 0.05, -7.18, 0.785, z, '#3d4a5c', 20);
      seats.push({ x: -7.18, y: 0.43, z, hd: -Math.PI / 2, sit: 1 });
      if (rnd() < 0.6) mug(-7.7, 1.085, z + 0.1);
      if (rnd() < 0.4) laptop(-7.68, 1.085, z - 0.12, -Math.PI / 2);
    }
    plant(-7.4, 5.0, 1, 0, true); plant(7.4, 4.9, 1.05, 0, true); plant(5.2, -5.0, 0.8); plant(7.55, -1.25, 0.5, 0.45);
    clock('back', 6.6, 2.5, 0.24);
    R.commons = { ox, w, d, h, pos: [4.6, 8.2, 13.4], target: [-0.3, 0.8, -0.3], max: 26, seats, queue, staff };
  }

  // ---------------------------------------------------------------- gym
  {
    ox = GAP * 3;
    const w = 14, d = 10, h = 3.6, run = [], sit = [], stand = [];
    shell(w, d, h, '#c9ccd0', '#e6e7e9');
    floor(w, d, TEX.rubber(), 1, 0.9);
    W.box(w, 0.3, 0.02, 0, 3.0, -4.99, '#c8553d'); W.box(w, 0.06, 0.02, 0, 2.8, -4.99, '#2f3640');
    for (let i = 0; i < 5; i++) { MR.box(2.36, 2.05, 0.02, -4.9 + i * 2.45, 1.4, -4.975, '#dfe7ec'); F.box(0.05, 2.1, 0.03, -3.675 + i * 2.45, 1.4, -4.97, '#8d9299'); }
    F.box(12.3, 0.05, 0.04, 0, 2.45, -4.965, '#8d9299'); F.box(12.3, 0.05, 0.04, 0, 0.36, -4.965, '#8d9299');
    for (const u of [-1.6, 2.2]) windowAt('left', u, 2.45, 2.4, 1.3, { cols: 3, frame: '#3a3d42' });
    for (const x of [-4.9, -2.7, -0.5, 1.7]) { // treadmills, facing the room
      F.rb(0.82, 0.16, 1.8, x, 0.1, -3.1, '#24272c', 0.04); F.box(0.56, 0.012, 1.5, x, 0.186, -3.15, '#0e0f11');
      for (const e of [-1, 1]) { F.box(0.09, 0.03, 1.74, x + e * 0.35, 0.195, -3.1, '#3a3d42'); M.bar(x + e * 0.36, 0.18, -2.32, x + e * 0.36, 1.2, -2.16, 0.05, '#9aa0a6'); M.bar(x + e * 0.36, 1.0, -2.2, x + e * 0.36, 0.93, -2.95, 0.04, '#9aa0a6'); }
      F.rb(0.82, 0.32, 0.12, x, 1.3, -2.14, '#22252a', 0.03, 0, 0.5); L.box(0.46, 0.19, 0.006, x, 1.31, -2.205, pick(['#8fe3b0', '#9fd0ff']), 0, 0.5);
      F.rb(0.3, 0.06, 0.16, x, 1.09, -2.3, '#22252a', 0.02); bottle(x + 0.25, 1.1, -2.28, pick(['#4c9bd6', '#e8e8e8', '#c8553d']), 0.17);
      run.push({ x, y: 0.19, z: -3.12, hd: 0, sit: 0 });
    }
    // dumbbell rack on the right wall, two benches
    for (const y of [0.42, 0.86]) F.box(0.46, 0.04, 3.4, 6.6, y, -1.4, '#22252a', 0, 0, 0.2);
    for (const e of [-1, 1]) { M.bar(6.72, 0, -1.4 + e * 1.7, 6.72, 1.05, -1.4 + e * 1.7, 0.06, '#3a3d42'); M.bar(6.4, 0, -1.4 + e * 1.7, 6.4, 0.5, -1.4 + e * 1.7, 0.06, '#3a3d42'); }
    for (let i = 0; i < 8; i++) for (const y of [0.5, 0.94]) {
      const z = -2.95 + i * 0.44, r = 0.06 + (i % 4) * 0.012 + (y > 0.6 ? 0 : 0.02);
      M.cyl(0.016, 0.3, 6.57, y + 0.04, z, '#b8bdc3', 8, 0.016, 0, Math.PI / 2);
      for (const e of [-1, 1]) F.cyl(r, 0.09, 6.57 + e * 0.13, y + 0.04, z, '#1a1c20', 6, r, 0, Math.PI / 2);
    }
    for (const x of [3.7, 5.1]) {
      F.rb(0.36, 0.08, 1.25, x, 0.46, -2.5, '#2d3a4f', 0.03);
      for (const z of [-3.0, -2.0]) { M.bar(x, 0.42, z, x, 0.03, z, 0.05, '#3a3d42'); M.bar(x - 0.24, 0.03, z, x + 0.24, 0.03, z, 0.05, '#3a3d42'); }
      sit.push({ x, y: 0.13, z: -2.15, hd: 0, sit: 1 });
      for (const e of [-1, 1]) { M.cyl(0.016, 0.3, x + 0.42, 0.075, -2.3 + e * 0.12, '#b8bdc3', 8, 0.016, 0, Math.PI / 2); for (const s of [-1, 1]) F.cyl(0.075, 0.09, x + 0.42 + s * 0.13, 0.075, -2.3 + e * 0.12, '#1a1c20', 6, 0.075, 0, Math.PI / 2); }
    }
    // squat rack on a lifting platform, plate tree, kettlebells
    F.rb(2.8, 0.04, 2.6, 4.3, 0.02, 1.9, '#b08a5a', 0.01); for (const e of [-1, 1]) F.rb(0.7, 0.045, 2.6, 4.3 + e * 1.05, 0.022, 1.9, '#1e2126', 0.01);
    for (const ex of [-1, 1]) {
      for (const ez of [-1, 1]) M.box(0.075, 2.3, 0.075, 4.3 + ex * 0.62, 1.15, 1.9 + ez * 0.6, '#2a2d33');
      M.box(0.075, 0.075, 1.27, 4.3 + ex * 0.62, 2.3, 1.9, '#2a2d33'); M.box(0.075, 0.075, 1.27, 4.3 + ex * 0.62, 0.04, 1.9, '#2a2d33');
      M.box(0.06, 0.06, 0.9, 4.3 + ex * 0.62, 0.8, 2.25, '#c8553d'); F.box(0.09, 0.12, 0.12, 4.3 + ex * 0.62, 1.42, 2.54, '#c8553d');
    }
    M.box(1.32, 0.075, 0.075, 4.3, 2.3, 1.3, '#2a2d33'); M.box(1.32, 0.075, 0.075, 4.3, 2.3, 2.5, '#2a2d33');
    M.cyl(0.015, 2.2, 4.3, 1.5, 2.56, '#c9ccd0', 10, 0.015, 0, Math.PI / 2);
    for (const e of [-1, 1]) { M.cyl(0.028, 0.4, 4.3 + e * 0.92, 1.5, 2.56, '#c9ccd0', 10, 0.028, 0, Math.PI / 2); for (const [i, c] of ['#c8553d', '#2f5d8a', '#22252a'].entries()) F.cyl(0.225 - i * 0.035, 0.045, 4.3 + e * (0.79 + i * 0.055), 1.5, 2.56, c, 24, 0.225 - i * 0.035, 0, Math.PI / 2); }
    stand.push({ x: 4.3, y: 0.04, z: 1.95, hd: 0, sit: 0 });
    M.cyl(0.03, 1.0, 6.3, 0.5, 3.6, '#3a3d42', 10); M.cyl(0.3, 0.03, 6.3, 0.015, 3.6, '#3a3d42', 20);
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { M.cyl(0.02, 0.36, 6.3 + e * 0.18, 0.3 + i * 0.2, 3.6, '#9aa0a6', 8, 0.02, 0, Math.PI / 2); F.cyl(0.2 - i * 0.03, 0.04, 6.3 + e * (0.1 + (i % 2) * 0.06), 0.3 + i * 0.2, 3.6, pick(['#22252a', '#2f5d8a', '#c8553d']), 22, 0.2 - i * 0.03, 0, Math.PI / 2); }
    for (const [i, c] of ['#c8553d', '#d9a441', '#2f5d8a', '#3f7a4a', '#6b4a7a'].entries()) { const x = 1.2 + i * 0.36, r = 0.09 + i * 0.012; F.ball(r, x, r * 0.92, 4.4, c, 1, 0.92, 1); M.bar(x - r * 0.6, r * 1.6, 4.4, x - r * 0.6, r * 2.3, 4.4, 0.022, '#22252a'); M.bar(x + r * 0.6, r * 1.6, 4.4, x + r * 0.6, r * 2.3, 4.4, 0.022, '#22252a'); M.bar(x - r * 0.6, r * 2.3, 4.4, x + r * 0.6, r * 2.3, 4.4, 0.026, '#22252a'); }
    // stretching corner: mats, balls, rollers
    for (const [i, x] of [-5.5, -4.3, -3.1].entries()) { F.rb(0.72, 0.016, 1.85, x, 0.01, 2.2, ['#3a8a78', '#4a6aa0', '#8a5a9a'][i], 0.007); stand.push({ x, y: 0.02, z: 2.2, hd: 0.2 - i * 0.2, sit: 0 }); }
    F.ball(0.33, -6.3, 0.33, 4.3, '#c8553d'); F.ball(0.28, -5.55, 0.28, 4.45, '#3d6a8c'); F.ball(0.3, -6.4, 0.3, 3.55, '#d9a441');
    for (const [i, c] of ['#22252a', '#3a8a78', '#4a6aa0'].entries()) F.cyl(0.075, 0.5, -4.2 + i * 0.22, 0.075, 4.5, c, 16, 0.075, Math.PI / 2);
    // cubbies, towels and a water fountain on the left wall
    F.rb(0.4, 1.5, 2.4, -6.78, 0.75, -3.4, '#b08a5a', 0.015);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      F.box(0.03, 0.42, 0.52, -6.585, 0.27 + r * 0.48, -4.3 + c * 0.6, '#2a241d');
      if (rnd() < 0.7) { if (rnd() < 0.5) F.rb(0.26, 0.3, 0.36, -6.62, 0.24 + r * 0.48, -4.3 + c * 0.6, pick(['#2f3640', '#c8553d', '#2f5d8a', '#3f7a4a']), 0.06); else F.rb(0.26, 0.14, 0.34, -6.62, 0.16 + r * 0.48, -4.3 + c * 0.6, pick(['#f1ede4', '#a9c7d9']), 0.04); }
    }
    M.rb(0.34, 0.9, 0.42, -6.8, 0.45, 4.0, '#b8bdc3', 0.03); M.rb(0.36, 0.12, 0.44, -6.79, 0.96, 4.0, '#c9ccd0', 0.03); L.box(0.005, 0.12, 0.16, -6.62, 1.35, 4.0, '#9fd0ff'); F.rb(0.08, 0.5, 0.36, -6.93, 1.3, 4.0, '#3a3d42', 0.02);
    clock('back', 0, 3.3, 0.2);
    plant(6.5, 4.5, 1, 0, true);
    R.gym = { ox, w, d, h, pos: [4.4, 7.2, 12.2], target: [-0.2, 0.9, -0.9], max: 24, run, sit, stand };
  }

  // ---------------------------------------------------------------- interview room
  {
    ox = GAP * 4;
    const w = 5.4, d = 4.4, h = 2.7;
    shell(w, d, h, '#d9d5ca', '#efece5', { h: 0.9, c: '#56707d' });
    floor(w, d, TEX.carpet('#77706a', '#7e7770', ['#a39b92', '#4f4a45', '#8f877e']), 1, 0.97);
    windowAt('left', -0.2, 1.6, 1.9, 1.25, { cols: 3, blinds: true });
    F.rb(1.85, 0.05, 0.98, 0, 0.745, -0.3, '#a8845c', 0.02);
    for (const e of [-1, 1]) { M.box(0.07, 0.7, 0.5, e * 0.62, 0.37, -0.3, '#3a3d42'); M.box(0.1, 0.03, 0.78, e * 0.62, 0.015, -0.3, '#3a3d42'); }
    laptop(-0.5, 0.772, -0.34, Math.PI / 2, '#8d9299');
    F.box(0.21, 0.004, 0.297, -0.12, 0.774, -0.02, '#f6f4ee', 1.4); F.box(0.21, 0.004, 0.297, -0.16, 0.778, -0.05, '#fbfaf6', 1.72);
    F.rb(0.16, 0.012, 0.23, 0.42, 0.778, -0.42, '#2f3640', 0.004, -1.45); F.bar(0.36, 0.79, -0.24, 0.5, 0.79, -0.26, 0.009, '#c9b071');
    G.cyl(0.06, 0.24, 0.05, 0.89, -0.62, '#ffffff', 16, 0.05); for (const [x, z] of [[-0.25, -0.62], [0.45, -0.1]]) G.cyl(0.032, 0.1, x, 0.82, z, '#ffffff', 12);
    const host = officeChair(-1.38, -0.3, Math.PI / 2, '#2f3640'), guest = officeChair(1.38, -0.3, -Math.PI / 2, '#2f3640');
    officeChair(0.1, -1.12, 0.15, '#2f3640');
    // whiteboard with a half-wiped sketch
    const board = sign(2.2, 1.1, [], { bg: '#f7f7f4', px: 150, draw: (c, cw, ch) => {
      c.lineCap = 'round'; c.lineWidth = ch * 0.012;
      c.strokeStyle = '#2f5d8a'; for (const [x, y] of [[0.1, 0.2], [0.36, 0.2], [0.62, 0.2]]) c.strokeRect(cw * x, ch * y, cw * 0.17, ch * 0.2);
      c.beginPath(); for (const x of [0.27, 0.53]) { c.moveTo(cw * x, ch * 0.3); c.lineTo(cw * (x + 0.09), ch * 0.3); c.lineTo(cw * (x + 0.07), ch * 0.27); c.moveTo(cw * (x + 0.09), ch * 0.3); c.lineTo(cw * (x + 0.07), ch * 0.33); } c.stroke();
      c.strokeStyle = '#c8553d'; c.beginPath(); c.moveTo(cw * 0.12, ch * 0.85); c.lineTo(cw * 0.25, ch * 0.7); c.lineTo(cw * 0.36, ch * 0.76); c.lineTo(cw * 0.5, ch * 0.58); c.stroke();
      c.strokeStyle = '#3a3d42'; c.lineWidth = ch * 0.008; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cw * 0.6, ch * (0.58 + i * 0.08)); c.lineTo(cw * (0.78 + ((i * 37) % 13) / 100), ch * (0.58 + i * 0.08)); c.stroke(); }
      c.fillStyle = 'rgba(200,205,210,0.35)'; c.fillRect(cw * 0.82, ch * 0.1, cw * 0.14, ch * 0.5);
    } });
    board.position.set(ox - 0.45, 1.55, OZ - d / 2 + 0.035); group.add(board);
    for (const e of [-1, 1]) { M.box(2.26, 0.03, 0.03, -0.45, 1.55 + e * 0.565, -2.18, '#b8bdc3'); M.box(0.03, 1.13, 0.03, -0.45 + e * 1.115, 1.55, -2.18, '#b8bdc3'); }
    M.box(1.2, 0.02, 0.09, -0.45, 0.975, -2.14, '#b8bdc3'); for (const [i, c] of ['#2f5d8a', '#c8553d', '#22252a'].entries()) F.cyl(0.011, 0.13, -0.8 + i * 0.17, 1.0, -2.13, c, 8, 0.011, 0, Math.PI / 2); F.rb(0.13, 0.04, 0.06, -0.05, 1.005, -2.13, '#3a3d42', 0.012);
    // door, clock
    F.box(1.02, 2.12, 0.04, 2.02, 1.06, -2.18, '#efece5'); F.rb(0.9, 2.04, 0.045, 2.02, 1.02, -2.165, '#8a6b4c', 0.008); G.box(0.16, 0.9, 0.05, 2.28, 1.4, -2.165, '#ffffff'); M.bar(1.68, 1.02, -2.13, 1.8, 1.02, -2.13, 0.022, '#c9ccd0');
    clock('back', 1.25, 2.25, 0.15);
    // credenza with coffee things, coat stand, plants
    F.rb(0.44, 0.76, 1.4, -2.46, 0.38, 1.35, '#7a5c40', 0.018); for (const e of [-1, 1]) { F.box(0.012, 0.6, 0.62, -2.236, 0.4, 1.35 + e * 0.335, '#6a4e35'); M.ball(0.014, -2.225, 0.5, 1.35 + e * 0.08, '#c9b071'); }
    F.rb(0.24, 0.3, 0.2, -2.48, 0.91, 1.75, '#22252a', 0.03); L.box(0.004, 0.02, 0.05, -2.358, 0.99, 1.75, '#9fe0b4'); for (let i = 0; i < 3; i++) F.cyl(0.035, 0.07, -2.42, 0.795, 1.38 + i * 0.1, '#f6f4ee', 12, 0.042);
    F.rb(0.3, 0.012, 0.42, -2.44, 0.767, 1.48, '#3a3d42', 0.005); plant(-2.46, 0.92, 0.42, 0.76);
    M.cyl(0.02, 1.75, 2.35, 0.875, 1.7, '#3a3d42', 10); M.cyl(0.24, 0.025, 2.35, 0.013, 1.7, '#3a3d42', 20); for (let i = 0; i < 4; i++) M.bar(2.35, 1.6, 1.7, 2.35 + Math.sin(i * 1.57) * 0.16, 1.72, 1.7 + Math.cos(i * 1.57) * 0.16, 0.018, '#3a3d42');
    F.rb(0.42, 0.75, 0.14, 2.3, 1.28, 1.86, '#4a5a6a', 0.06, 0.3);
    plant(-2.3, -1.85, 0.95, 0, true); bin(2.3, -1.6);
    R.interview = { ox, w, d, h, pos: [1.5, 4.1, 6.2], target: [0, 0.95, -0.5], max: 12, spots: { host, guest } };
  }

  // ---------------------------------------------------------------- meshes
  const soft = kSoft.mesh(roomMaterial(glow), true);
  const walls = kWall.mesh(roomMaterial(glow, { roughness: 0.95 }), false);
  walls.receiveShadow = true;
  const metal = kMetal.mesh(roomMaterial(glow, { roughness: 0.34, metalness: 0.85 }), true);
  const mirror = kMirror.mesh(roomMaterial({ value: 0.42 }, { roughness: 0.1, metalness: 0.55, envMapIntensity: 2.2 }), false);
  mirror.receiveShadow = true;
  const glass = new THREE.Mesh(kGlass.build(), glassMaterial('#cfe3ea', 0.22));
  glass.renderOrder = 2;
  const paneMat = new THREE.MeshBasicMaterial({ color: '#cfe6ff', toneMapped: false });
  group.add(walls, soft, metal, mirror, glass, new THREE.Mesh(kPane.build(), paneMat));
  group.add(new THREE.Mesh(kLit.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));

  // someone asleep: a bump under the duvet and a head on the pillow
  const sleeper = new THREE.Group();
  {
    const mk = (g, c) => { const m = new THREE.Mesh(g, roomMaterial(glow, { vertexColors: false, color: c })); m.castShadow = true; return m; };
    const body = mk(new THREE.CapsuleGeometry(0.24, 1.05, 6, 14).rotateX(Math.PI / 2).scale(1.55, 0.62, 1), '#3f6f95');
    body.position.set(-2.0, 0.74, OZ - 0.98);
    const head = mk(new THREE.SphereGeometry(0.115, 18, 12), '#d9a887');
    head.position.set(-2.0, 0.85, OZ - 1.9);
    const hair = mk(new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), '#2b2622');
    hair.position.copy(head.position);
    sleeper.add(body, head, hair);
    sleeper.visible = false;
    group.add(sleeper);
  }

  const CAP = 80;
  const people = new People(CAP, glow, null, 'room');
  people.mesh.count = CAP;
  people.mesh.frustumCulled = false;
  people.mesh.castShadow = true;
  people.blob.visible = false; // real shadows indoors
  for (let i = 0; i < CAP; i++) people.hide(i);
  group.add(people.mesh);
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#f2c14e', toneMapped: false }));
  group.add(pin);
  const worn = new Array(CAP).fill(null);
  let n = 0, plate = null, cur = R.dorm;
  const hash = (str) => { let hsh = 7; for (const c of String(str)) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0; return hsh % 100000; };
  let poseTime=0;
  const put = (id, s, o = {}) => {
    if (n >= CAP) return;
    const key = `${id}:${looksVersion()}`;
    if (worn[n] !== key) { worn[n] = key; people.dress(n, mulberry32((typeof id === 'number' ? id : hash(id)) * 7919 + 13), 0, typeof id === 'number' ? id : null); }
    const seed=typeof id==='number'?id:hash(id);
    const desk=cur===R.study||(cur===R.dorm&&s===cur.spots.desk);
    const phase=desk?people.atDesk(n,poseTime,seed,cur===R.dorm||seed%3!==0):o.phase??poseTime+seed%211;
    if(!desk)people.gesture(n,.105*Math.sin(phase*.72),.017,0,
       cur===R.interview||cur===R.commons?.49*(.5+.5*Math.sin(phase*1.6))**2:0);
    people.put(n++, cur.ox + s.x, s.y, OZ + s.z, s.hd + (o.turn || 0), phase, o.amp || 0, o.sit ?? s.sit, o.scale || 1.04, s.y);
  };

  // DC and E7 have walk-in interiors of their own, laid out like the real buildings (realrooms.js)
  const real = studio ? { has: () => false } : createReal(Y, glow, group, roomMaterial);
  let realOn = false;
  /** Clear this module's own figures and marker (when one of the real-building sets takes over). */
  const clearOwn = () => { for (let i = 0; i < CAP; i++) if (worn[i] !== null) { people.hide(i); worn[i] = null; } people.commit(); pin.visible = false; sleeper.visible = false; };

  /** World-space camera pose, limits and the area the key light has to cover. */
  function pose(kind) {
    if (real.has(kind)) return real.pose(kind);
    const r = R[kind];
    const mine = kind === 'study' || kind === 'commons' ? r.seats[0] : kind === 'gym' ? r.run[2] : null;
    return {
      me: mine ? [r.ox + mine.x, Y + 0.9, OZ + mine.z] : null,
      pos: [r.ox + r.pos[0], Y + r.pos[1], OZ + r.pos[2]], target: [r.ox + r.target[0], Y + r.target[1], OZ + r.target[2]], min: 2.2, max: r.max, polar: 1.36,
      box: { x0: r.ox - r.w / 2, x1: r.ox + r.w / 2, z0: OZ - r.d / 2, y0: Y + 0.3, y1: Y + 2.4 },
      light: { x: r.ox, y: Y, z: OZ, half: Math.max(r.w, r.d) * 0.62 + 1 },
      // the sets are open at the front (+z) only: the camera stays in front of the back wall and between the side walls
      walls: { x0: r.ox - r.w / 2 + 0.3, x1: r.ox + r.w / 2 - 0.3, front: OZ + r.d / 2 + 0.25, back: OZ - r.d / 2 + 0.3, top: Y + r.h },
    };
  }
  /** Put up the name plate for this visit, e.g. "PAC · 健身房". */
  function enter(kind, where, label = null) {
    if (real.has(kind)) {
      realOn = true;
      clearOwn();
      if (plate) plate.visible = false;
      return real.enter(kind, where, label);
    }
    if (realOn) { realOn = false; real.leave(); }
    cur = R[kind];
    if (plate) { group.remove(plate); plate.material.map.dispose(); plate.material.dispose(); plate.geometry.dispose(); }
    const big = cur.w > 8;
    plate = sign(big ? 3.4 : 2.0, big ? 0.62 : 0.38, [
      { t: `${where} · ${label || NAMES[kind]}`, size: big ? 0.2 : 0.13, weight: 700, color: '#f4f5f6' },
      { t: msg("室内布置为示意"), size: big ? 0.11 : 0.075, color: '#9aa3ad', weight: 400 },
    ], { bg: '#1d2229', lit: true, px: 120 });
    const at = { dorm: [-1.25, 2.36], study: [-4.6, 2.78], commons: [5.6, 3.05], gym: [5.0, 3.3], interview: [-1.2, 2.42] }[kind];
    plate.position.set(cur.ox + at[0], at[1], OZ - cur.d / 2 + 0.04);
    plate.visible = true;
    group.add(plate);
    worn.fill(null);
  }
  /**
   * Seat everyone for this frame. `loc` is the building being shown; the player takes their usual spot
   * only when `withMe`; `focus` is a student being followed, who gets the marker when the player is not here.
   * Returns how many people (other than the player) are in the room.
   */
  function frame(kind, { pl, loc, withMe = true, focus = null, life, t, night = 0 }) {
    if (real.has(kind)) return real.frame(kind, { pl, loc, withMe, focus, life, t, night });
    cur = R[kind];
    n = 0;poseTime=t;
    const r = cur, here = (acts) => life.students.filter((s) => !s.isPlayer && !s.away && s.loc === loc && acts.includes(s.act));
    let me = null, mark = null, others = 0;
    const sway = (id) => Math.sin(t * 0.5 + id) * 0.07;
    const note = (s, spot) => { if (focus && s.id === focus.id) mark = spot; };
    paneMat.color.setRGB(0.81 - 0.76 * night, 0.9 - 0.82 * night, 1 - 0.8 * night);
    // whose room this is: the player's, or (on a visit) the followed student's
    const owner = kind === 'dorm' ? (withMe ? pl : focus) : null;
    decorate(owner?.isPlayer?owner.decor:undefined)
    sleeper.visible = !!owner && owner.act === 'sleep';
    /** Fill `spots` with the player first (when here), then everyone in `list`. */
    const fill = (spots, list, mine, opts) => {
      let k = 0;
      if (withMe) { me = spots[k++]; put(pl.id, me, mine); }
      for (const o of list) {
        if (k >= spots.length) break;
        const sp = spots[k++];
        put(o.id, sp, opts(o, sp));
        note(o, sp);
      }
    };
    if (kind === 'dorm') {
      if (owner) {
        const spot = owner.act === 'sleep' ? null : owner.act === 'study' ? r.spots.desk : r.spots.bed;
        if (spot) put(owner.id, spot, { scale: withMe ? 1.08 : 1.04, turn: owner.act === 'study' ? 0 : Math.sin(t * 0.4) * 0.15 });
        if (withMe) me = spot; else mark = spot || { x: -1.47, y: 0.38, z: -0.85, sit: 1 };
      }
    } else if (kind === 'study') {
      const list = here(['study']);
      others = list.length;
      fill(r.seats, list, { scale: 1.08 }, (o) => ({ turn: sway(o.id) }));
    } else if (kind === 'commons') {
      const list = here(['eat', 'social']);
      others = list.length;
      let q = 0, k = 0;
      if (withMe) { me = r.seats[k++]; put(pl.id, me, { scale: 1.08, turn: Math.sin(t * 0.6) * 0.1 }); }
      for (const o of list) {
        let sp = null;
        if (o.act === 'eat' && q < r.queue.length && (o.id & 3) === 0) sp = r.queue[q++];
        else if (k < r.seats.length) sp = r.seats[k++];
        if (!sp) continue;
        put(o.id, sp, { turn: sway(o.id) });
        note(o, sp);
      }
      put('staff-a', r.staff[0], { turn: Math.sin(t * 0.3) * 0.3 });
      put('staff-b', r.staff[1], { turn: Math.sin(t * 0.25 + 2) * 0.5 });
    } else if (kind === 'gym') {
      const list = here(['gym']), spots = [r.run[2], r.run[1], r.sit[0], r.stand[0], r.run[3], r.stand[1], r.run[0], r.sit[1], r.stand[2], r.stand[3]];
      others = list.length;
      const move = (o, sp) => (r.run.includes(sp) ? { phase: t * (7 + (o.id % 4)) + o.id, amp: 0.65 } : { turn: sway(o.id), phase: t * 2 + o.id, amp: sp.sit ? 0 : 0.14 });
      fill(spots, list, { scale: 1.08, phase: t * 9, amp: 0.75 }, move);
    } else if (kind === 'interview') {
      if (withMe) { me = r.spots.guest; put(pl.id, me, { scale: 1.06 }); }
      const iv = withMe && life.interviewNow && life.interviewNow();
      put('host-' + (iv ? iv.employer : ''), r.spots.host, { turn: Math.sin(t * 0.5) * 0.08 });
    }
    for (let i = n; i < CAP; i++) if (worn[i] !== null) { people.hide(i); worn[i] = null; }
    people.commit();
    const at = me || mark;
    pin.visible = !studio && (!!at || (kind === 'dorm' && !!owner));
    if (at) pin.position.set(r.ox + at.x, at.y + (at.sit ? 1.5 : 2.1) + Math.sin(t * 3) * 0.04, OZ + at.z);
    else if (pin.visible) pin.position.set(r.ox - 2.0, 1.4 + Math.sin(t * 3) * 0.04, OZ - 1.0);
    return others;
  }
  return { group, pose, enter, frame, preview:decorate, names: NAMES, real: (code) => real.real(code), indoor: real };
}

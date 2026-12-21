import {msg} from '../locale.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Colour slots: 0 top, 1 bottom, 2 skin, 3 hair, 4 bag, 5 fixed (vertex colour as is), 6 hat.
// Limbs: 1/2 left/right thigh, 6/7 left/right shin and shoe, 3/4 left/right arm.
// Which pieces show (pl.z): 0 always; 1 backpack; 2 tote bag; 7 phone; 8 glasses;
// 100 + mask: hair, shown when bit <hair style> of mask is set (+64: only without a hat, +128: only under a hat);
// 400 + n: hat style n; 500 + mask: top styles; 600 + mask: bottom styles.
export const HAIR_STYLES = [msg("短发"), msg("长发"), msg("马尾"), msg("丸子头"), msg("寸头"), msg("卷发")];
export const HAT_STYLES = [msg("不戴"), msg("毛线帽"), msg("棒球帽"), msg("渔夫帽"), msg("发箍"), msg("猫耳发箍")];
export const TOP_STYLES = [msg("夹克"), msg("卫衣"), msg("T 恤"), msg("毛衣")];
export const BOTTOM_STYLES = [msg("长裤"), msg("短裤"), msg("裙子")];
export const BAG_STYLES = [msg("不背"), msg("双肩包"), msg("托特包")];
const HAIR = (...styles) => 100 + styles.reduce((m, k) => m | (1 << k), 0);
const NO_HAT = 64, UNDER_HAT = 128;
const TOP = (...styles) => 500 + styles.reduce((m, k) => m | (1 << k), 0);
const BOTTOM = (...styles) => 600 + styles.reduce((m, k) => m | (1 << k), 0);

function tag(g, slot, limb = 0, vis = 0, shade = 1) {
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const rgb = Array.isArray(shade) ? shade : [shade, shade, shade];
  for (let i = 0; i < n; i++) col.set(rgb, i * 3);
  const pl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pl[i * 3] = slot; pl[i * 3 + 1] = limb; pl[i * 3 + 2] = vis; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pl', new THREE.BufferAttribute(pl, 3));
  g.deleteAttribute('uv');
  return g;
}
let LOW = false; // building the light model for crowds: plain boxes, coarser spheres, no small face details
const rbox = (w, h, d, r, x, y, z) => (LOW ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r)).translate(x, y, z);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, ws = 10, hs = 7) => new THREE.SphereGeometry(r, LOW ? Math.max(5, Math.ceil(ws * 0.6)) : ws, LOW ? Math.max(3, Math.ceil(hs * 0.6)) : hs).scale(sx, sy, sz).translate(x, y, z);
/** Skull cap: the top of a sphere, tipped back so the hairline sits above the face. */
const cap = (r, cut, tip, x, y, z, ws = 12, hs = 6) => new THREE.SphereGeometry(r, LOW ? 8 : ws, LOW ? 4 : hs, 0, Math.PI * 2, 0, Math.PI * cut).rotateX(-tip).translate(x, y, z);

function figureGeometry(low = false) {
  LOW = low;
  const P = [];
  const hi = (g) => { if (!low) P.push(g); }; // pieces only the detailed model has
  const HY = 1.6; // head centre
  const INK = [0.06, 0.05, 0.05];
  for (const s of [1, -1]) {
    const thigh = s > 0 ? 1 : 2, shin = s > 0 ? 6 : 7, arm = s > 0 ? 3 : 4;
    P.push(tag(rbox(0.165, 0.42, 0.19, 0.06, s * 0.1, 0.65, 0), 1, thigh));
    P.push(tag(rbox(0.15, 0.4, 0.17, 0.055, s * 0.1, 0.27, 0), 1, shin));
    P.push(tag(rbox(0.16, 0.1, 0.27, 0.045, s * 0.1, 0.05, 0.04), 5, shin, 0, 0.035));
    hi(tag(rbox(0.165, 0.025, 0.275, 0.01, s * 0.1, 0.012, 0.04), 5, shin, 0, 0.75)); // sole
    P.push(tag(rbox(0.125, 0.5, 0.14, 0.055, s * 0.275, 1.15, 0), 0, arm));
    P.push(tag(ball(0.058, s * 0.275, 0.86, 0, 1, 1.1, 1, 8, 6), 2, arm));
    // bare legs and forearms for the styles that show them
    P.push(tag(rbox(0.155, 0.36, 0.175, 0.055, s * 0.1, 0.29, 0), 2, shin, BOTTOM(1, 2)));
    P.push(tag(rbox(0.17, 0.16, 0.195, 0.06, s * 0.1, 0.52, 0), 2, thigh, BOTTOM(2)));
    P.push(tag(rbox(0.13, 0.26, 0.145, 0.055, s * 0.275, 1.02, 0), 2, arm, TOP(2)));
    hi(tag(rbox(0.135, 0.06, 0.15, 0.03, s * 0.275, 0.92, 0), 0, arm, TOP(0, 1, 3), 0.8)); // cuff
    hi(tag(new THREE.SphereGeometry(0.03, 6, 5).scale(0.55, 1, 0.8).translate(s * 0.132, HY, -0.005), 2)); // ear
  }
  P.push(tag(rbox(0.42, 0.6, 0.25, 0.1, 0, 1.13, 0), 0));              // torso
  P.push(tag(rbox(0.37, 0.2, 0.225, 0.07, 0, 0.84, 0), 1));            // hips
  P.push(tag(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8).translate(0, 1.45, 0), 2)); // neck
  P.push(tag(ball(0.132, 0, HY, 0, 1, 1.08, 1.02, 14, 10), 2));        // head
  // face
  for (const s of [1, -1]) {
    P.push(tag(ball(0.019, s * 0.046, HY + 0.012, 0.117, 1, 1.15, 0.6, 8, 6), 5, 0, 0, INK));
    hi(tag(ball(0.006, s * 0.041, HY + 0.02, 0.128, 1, 1, 1, 4, 3), 5, 0, 0, 2.2)); // catch-light
    hi(tag(new RoundedBoxGeometry(0.05, 0.014, 0.02, 1, 0.006).rotateZ(s * -0.12).translate(s * 0.047, HY + 0.055, 0.112), 3, 0, 0, 0.9));
    hi(tag(ball(0.024, s * 0.072, HY - 0.03, 0.1, 1, 0.7, 0.45, 6, 4), 2, 0, 0, [1.0, 0.8, 0.78])); // cheek: a blush of the skin's own colour
  }
  hi(tag(ball(0.02, 0, HY - 0.012, 0.13, 0.9, 1, 0.8, 6, 5), 2, 0, 0, 0.93));           // nose
  hi(tag(rbox(0.044, 0.012, 0.018, 0.005, 0, HY - 0.062, 0.115), 5, 0, 0, [0.55, 0.2, 0.2])); // mouth
  // hair
  P.push(tag(cap(0.143, 0.56, 0.42, 0, HY + 0.012, -0.008), 3, 0, HAIR(0, 2, 3, 5)));
  P.push(tag(new THREE.SphereGeometry(0.144, 12, 3, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.18, Math.PI * 0.16).rotateX(-0.3).translate(0, HY + 0.012, -0.006), 3, 0, HAIR(0, 3, 5))); // fringe
  P.push(tag(cap(0.145, 0.56, 0.36, 0, HY + 0.012, -0.008), 3, 0, HAIR(1)));
  P.push(tag(rbox(0.27, 0.34, 0.11, 0.05, 0, HY - 0.16, -0.095), 3, 0, HAIR(1)));
  for (const s of [1, -1]) P.push(tag(rbox(0.05, 0.24, 0.1, 0.022, s * 0.125, HY - 0.06, 0.0), 3, 0, HAIR(1))); // side locks
  P.push(tag(ball(0.062, 0, HY + 0.1, -0.135, 1, 1, 1, 8, 6), 3, 0, HAIR(2)));
  P.push(tag(rbox(0.075, 0.26, 0.07, 0.03, 0, HY - 0.07, -0.17), 3, 0, HAIR(2)));
  P.push(tag(ball(0.07, 0, HY + 0.15, -0.06, 1, 0.85, 1, 10, 7), 3, 0, HAIR(3) + NO_HAT));     // bun
  P.push(tag(cap(0.138, 0.55, 0.38, 0, HY + 0.008, -0.006), 3, 0, HAIR(4), 0.85));              // buzz
  const CURLS = low ? 6 : 11;
  for (let k = 0; k < CURLS; k++) { // curls
    const a = (k / CURLS) * Math.PI * 2, up = k % 2 ? 0.1 : 0.05;
    P.push(tag(ball(0.06, Math.sin(a) * 0.12, HY + up + 0.02, Math.cos(a) * 0.1 - 0.03, 1, 1, 1, 7, 5), 3, 0, HAIR(5) + NO_HAT));
  }
  P.push(tag(ball(0.1, 0, HY + 0.13, -0.02, 1.15, 0.75, 1.1, 10, 6), 3, 0, HAIR(5) + NO_HAT));
  // hats
  P.push(tag(cap(0.152, 0.5, 0.22, 0, HY + 0.03, -0.004), 6, 0, 401));
  P.push(tag(new THREE.CylinderGeometry(0.153, 0.153, 0.05, 14, 1, true).rotateX(-0.22).translate(0, HY + 0.035, -0.01), 6, 0, 401, 0.85)); // cuff
  P.push(tag(ball(0.04, 0, HY + 0.185, -0.03, 1, 1, 1, 6, 4), 6, 0, 401, 0.85));
  P.push(tag(cap(0.15, 0.42, 0.12, 0, HY + 0.035, 0), 6, 0, 402));
  P.push(tag(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8, 1, false, -Math.PI / 2, Math.PI).scale(1.05, 1, 1.3).translate(0, HY + 0.075, 0.09), 6, 0, 402, 0.8));
  P.push(tag(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 14).translate(0, HY + 0.12, -0.01), 6, 0, 403));
  P.push(tag(new THREE.CylinderGeometry(0.22, 0.24, 0.02, 16).translate(0, HY + 0.06, -0.01), 6, 0, 403, 0.85));
  P.push(tag(new THREE.TorusGeometry(0.142, 0.014, 5, 18, Math.PI * 1.1).rotateZ(-Math.PI * 0.05).rotateY(Math.PI / 2).rotateX(0.15).translate(0, HY + 0.03, -0.01), 6, 0, 404));
  P.push(tag(new THREE.TorusGeometry(0.142, 0.014, 5, 18, Math.PI * 1.1).rotateZ(-Math.PI * 0.05).rotateY(Math.PI / 2).rotateX(0.15).translate(0, HY + 0.03, -0.01), 6, 0, 405));
  for (const s of [1, -1]) {
    P.push(tag(new THREE.ConeGeometry(0.05, 0.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45).rotateZ(s * -0.35).translate(s * 0.08, HY + 0.17, -0.005), 6, 0, 405));
    P.push(tag(new THREE.ConeGeometry(0.03, 0.06, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45).rotateZ(s * -0.35).translate(s * 0.078, HY + 0.163, 0.012), 5, 0, 405, [0.95, 0.62, 0.66]));
  }
  // tops: jacket collar and zip; hoodie hood, pocket and strings; sweater ribbing
  for (const s of [1, -1]) P.push(tag(rbox(0.11, 0.09, 0.04, 0.015, s * 0.07, 1.4, 0.11).rotateZ(0), 0, 0, TOP(0), 0.85));
  hi(tag(new THREE.BoxGeometry(0.012, 0.5, 0.01).translate(0, 1.13, 0.128), 5, 0, TOP(0), 0.25));
  P.push(tag(new THREE.TorusGeometry(0.13, 0.05, 6, 14, Math.PI * 1.2).rotateZ(-Math.PI * 0.1).rotateX(Math.PI / 2 + 0.3).translate(0, 1.45, -0.04), 0, 0, TOP(1), 0.9));
  P.push(tag(rbox(0.26, 0.15, 0.03, 0.02, 0, 0.98, 0.124), 0, 0, TOP(1), 0.86));
  for (const s of [1, -1]) hi(tag(new THREE.BoxGeometry(0.012, 0.13, 0.012).translate(s * 0.045, 1.33, 0.13), 5, 0, TOP(1), 0.92));
  P.push(tag(rbox(0.43, 0.07, 0.26, 0.03, 0, 0.86, 0), 0, 0, TOP(3), 0.82));
  P.push(tag(new THREE.TorusGeometry(0.075, 0.018, 5, 14).rotateX(Math.PI / 2).translate(0, 1.43, 0), 0, 0, TOP(3), 0.82));
  P.push(tag(new THREE.TorusGeometry(0.075, 0.014, 5, 14).rotateX(Math.PI / 2).translate(0, 1.43, 0), 0, 0, TOP(2), 0.82));
  // skirt
  P.push(tag(new THREE.CylinderGeometry(0.2, 0.29, 0.32, 14).translate(0, 0.72, 0), 1, 0, BOTTOM(2)));
  // graduation (not in the dressing room): gown = top 4, mortarboard = hat 6. The board takes the hat
  // colour, the stole the bag colour (no bag is worn with a gown), the tassel is gold.
  P.push(tag(new THREE.CylinderGeometry(0.235, 0.33, 0.78, 16).translate(0, 0.62, 0), 0, 0, TOP(4)));             // gown skirt
  P.push(tag(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 16).translate(0, 1.02, 0), 0, 0, TOP(4), 0.85));      // yoke seam
  for (const s of [1, -1]) {
    P.push(tag(new THREE.CylinderGeometry(0.085, 0.12, 0.2, 10).translate(s * 0.275, 0.97, 0), 0, s > 0 ? 3 : 4, TOP(4))); // bell sleeve
    P.push(tag(rbox(0.06, 0.6, 0.025, 0.01, s * 0.075, 1.13, 0.127).rotateZ(s * -0.06), 4, 0, TOP(4)));          // stole (bag colour)
  }
  P.push(tag(cap(0.15, 0.45, 0.1, 0, HY + 0.035, 0), 6, 0, 406));                                                  // skull cap
  P.push(tag(new THREE.BoxGeometry(0.36, 0.022, 0.36).rotateY(Math.PI / 4).translate(0, HY + 0.19, 0), 6, 0, 406)); // board
  P.push(tag(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 6).translate(0, HY + 0.207, 0), 5, 0, 406, [0.85, 0.66, 0.22])); // button
  P.push(tag(new THREE.BoxGeometry(0.012, 0.13, 0.012).translate(0.2, HY + 0.13, 0.04), 5, 0, 406, [0.85, 0.66, 0.22]));    // tassel
  // things carried
  P.push(tag(rbox(0.31, 0.38, 0.16, 0.07, 0, 1.16, -0.2), 4, 0, 1));
  P.push(tag(rbox(0.2, 0.16, 0.05, 0.02, 0, 1.08, -0.285), 4, 0, 1, 0.7));
  for (const s of [1, -1]) P.push(tag(rbox(0.05, 0.36, 0.27, 0.02, s * 0.15, 1.22, -0.02), 4, 0, 1, 0.75));
  P.push(tag(new THREE.BoxGeometry(0.075, 0.14, 0.016).translate(-0.275, 0.84, 0.05), 5, 4, 7, 0.08));
  P.push(tag(new THREE.BoxGeometry(0.066, 0.12, 0.004).translate(-0.275, 0.84, 0.06), 5, 4, 7, 2.4));
  for (const s of [1, -1]) P.push(tag(new THREE.TorusGeometry(0.03, 0.006, 4, 12).translate(s * 0.047, HY + 0.014, 0.135), 5, 0, 8, 0.04));
  P.push(tag(new THREE.BoxGeometry(0.035, 0.008, 0.008).translate(0, HY + 0.02, 0.14), 5, 0, 8, 0.04));
  for (const s of [1, -1]) P.push(tag(new THREE.BoxGeometry(0.008, 0.008, 0.13).translate(s * 0.08, HY + 0.02, 0.07), 5, 0, 8, 0.04));
  P.push(tag(rbox(0.09, 0.27, 0.3, 0.03, 0.3, 0.68, 0), 4, 3, 2));
  P.push(tag(new THREE.BoxGeometry(0.02, 0.2, 0.2).translate(0.3, 0.86, 0), 4, 3, 2, 0.6));
  LOW = false;
  return mergeGeometries(P);
}

/** Soft dark disc, shaded in the fragment shader (no texture needed). */
function blobMaterial(clip) {
  const m = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, clippingPlanes: clip });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlob = position.xz / 0.7;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float d = clamp(1.0 - length(vBlob), 0.0, 1.0); diffuseColor.a *= 0.62 * pow(d, 1.25); }');
  };
  return m;
}


export const JACKETS = ['#a8392f', '#2a4f86', '#c79a2c', '#22252b', '#cfcabf', '#3d6f4d', '#56467a', '#b3632c', '#1c2a4a', '#8f4a62', '#5d6b78', '#6e3a2c', '#2f6a70', '#111417', '#7f8389', '#b59774', '#2b3340', '#3a4a5e', '#1e2d44', '#4a5560'];
export const TROUSERS = ['#1f2a3d', '#16181c', '#2f4468', '#3a3d42', '#6b6252', '#24262b', '#4a5a72', '#20242a'];
export const SKINS = ['#f1c9a5', '#e0ac82', '#c68f63', '#a16d48', '#7a5236', '#f5d7bd', '#5c3d2a', '#eebf98'];
export const HAIR_COLS = ['#15120f', '#15120f', '#1c1410', '#2a1c12', '#3d2a1a', '#5a3d22', '#8a6a3a', '#c9a760', '#4a4a4c', '#8d8a86', '#7a2e1c'];
export const HATS = ['#9c3327', '#2a4f86', '#c79a2c', '#1b1d21', '#e6e2d9', '#1b3b2c', '#56467a', '#b3632c', '#3a3f48', '#2b3340'];
/** Looks chosen by players, by student id; figures of that student wear it everywhere. */
const LOOKS = new Map();
let lookVersion = 0;
export function setLook(id, look) { if (look) LOOKS.set(id, { ...look }); else LOOKS.delete(id); lookVersion++; }
export function getLook(id) { return LOOKS.get(id) || null; }
export function looksVersion() { return lookVersion; }
export const PACKS = ['#1b1d21', '#2b3340', '#3a3f48', '#8a2b26', '#3d4a32', '#1d3557', '#6a5a45', '#0f1114'];

/** A random outfit (same keys as a chosen look). */
export function randomLook(rnd, packChance = 0.55) {
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const look = { topCol: pick(JACKETS), bottomCol: pick(TROUSERS), skin: pick(SKINS), hairCol: pick(HAIR_COLS), bagCol: pick(PACKS), hatCol: pick(HATS) };
  look.bag = rnd() < packChance ? 1 : 0;
  const h = rnd();
  look.hair = h < 0.3 ? 0 : h < 0.52 ? 1 : h < 0.64 ? 2 : h < 0.72 ? 3 : h < 0.86 ? 4 : 5;
  const c = rnd();
  look.hat = c < 0.7 ? 0 : c < 0.82 ? 1 : c < 0.92 ? 2 : c < 0.96 ? 3 : c < 0.995 ? 4 : 5;
  look.phone = rnd() < 0.2;
  look.glasses = rnd() < 0.16;
  if (!look.bag && rnd() < 0.3) look.bag = 2;
  const t = rnd();
  look.top = t < 0.4 ? 0 : t < 0.7 ? 1 : t < 0.85 ? 2 : 3;
  const b = rnd();
  look.bottom = b < 0.78 ? 0 : b < 0.88 ? 1 : 2;
  return look;
}

const GEO = {};

/** A crowd of small articulated figures drawn as one instanced mesh; limbs swing in the vertex shader. */
export class People {
  /** detail: 'high' for the few figures seen up close (your own, rooms, the dressing room), 'low' for crowds. */
  constructor(max, glow, clip = null, detail = 'low') {
    this.max = max;
    const geo = (GEO[detail] ||= figureGeometry(detail !== 'high' && detail !== 'lecture')).clone();
    const mk = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    // six colours per figure, each packed into one float (WebGL allows only 16 vertex attributes)
    this.attr = { iP1: mk(3), iP2: mk(3), iAnim: mk(4), iStyle: mk(4) };
    for (const k in this.attr) geo.setAttribute(k, this.attr[k]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip });
    const bend = `
      attribute vec3 pl;
      attribute vec3 iP1, iP2;
      vec3 unpackCol(float f) { return vec3(floor(f / 65536.0), mod(floor(f / 256.0), 256.0), mod(f, 256.0)) / 255.0; }
      attribute vec4 iAnim, iStyle;
      vec3 rotX(vec3 p, float py, float a) { float c = cos(a), s = sin(a); vec3 r = p - vec3(0.0, py, 0.0); return vec3(r.x, r.y * c - r.z * s, r.y * s + r.z * c) + vec3(0.0, py, 0.0); }
      // pose one vertex (or normal, with w = 0): hips, knees, shoulders
      vec3 pose(vec3 p, float w) {
        float limb = pl.y, sit = clamp(iAnim.z, 0., 1.);
        float sw = sin(iAnim.x) * iAnim.y;
        vec3 o = vec3(0.0);
        if (limb > 0.5 && limb < 2.5 || limb > 5.5) {
          float left = (limb < 1.5 || (limb > 5.5 && limb < 6.5)) ? 1.0 : -1.0;
          float hip = mix(sw * left, -1.45, sit);
          if (limb > 5.5) {
            float knee = mix(max(0.0, sin(iAnim.x + (left > 0.0 ? 1.9 : 5.04))) * iAnim.y * 1.5, 1.45, sit);
            p = w > 0.5 ? rotX(p, 0.46, knee) : rotX(p, 0.0, knee);
          }
          p = w > 0.5 ? rotX(p, 0.84, hip) : rotX(p, 0.0, hip);
        } else if (limb > 2.5 && limb < 4.5) {
          float left = limb < 3.5 ? 1.0 : -1.0;
          float a = mix(-sw * left * 0.75, -0.3, sit);
          if (left < 0.0 && mod(floor(iStyle.w / 4.0), 2.0) > 0.5) a = -1.12;
          ${detail==='lecture' ? `
          // Bend at the elbow to reach the long desk. Small alternating key taps.
          if(sit>0.5) {
            a=-.54;
            float elbow=-1.12+.052*sin(8.4*iAnim.x+left*1.6);
            if(w>0.5) {
              float f=clamp((1.174-p.y)*16.,0.,1.);
              p=mix(p,rotX(p,1.155,elbow),f);
              p.x*=1.-.49*f;
            }
          } else if(left<0.) {
            a=-.95+.72*cos(.85*iAnim.x);
          }
          ` : ''}
          p = w > 0.5 ? rotX(p, 1.38, a) : rotX(p, 0.0, a);
        }
        return p;
      }
      bool shown() {
        int v = int(pl.z + 0.5);
        if (v == 0) return true;
        int hair = int(iStyle.x + 0.5), hat = int(iStyle.y + 0.5), top = int(iStyle.z + 0.5), w = int(iStyle.w + 0.5), bag = int(iAnim.w + 0.5);
        if (v == 1) return bag == 1;
        if (v == 2) return bag == 2;
        if (v == 7) return ((w >> 2) & 1) == 1;
        if (v == 8) return ((w >> 3) & 1) == 1;
        bool tallHat = hat >= 1 && hat <= 3;
        if (v < 400) {
          int m = v - 100;
          if ((m & 64) != 0 && tallHat) return false;
          if ((m & 128) != 0 && !tallHat) return false;
          return ((m >> hair) & 1) == 1;
        }
        if (v < 500) return v - 400 == hat;
        if (v < 600) return (((v - 500) >> top) & 1) == 1;
        return (((v - 600) >> (w & 3)) & 1) == 1;
      }`;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = glow;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + bend)
        .replace('#include <color_vertex>', `#include <color_vertex>
          vColor.rgb *= pl.x < 0.5 ? unpackCol(iP1.x) : pl.x < 1.5 ? unpackCol(iP1.y) : pl.x < 2.5 ? unpackCol(iP1.z) : pl.x < 3.5 ? unpackCol(iP2.x) : pl.x < 4.5 ? unpackCol(iP2.y) : pl.x < 5.5 ? vec3(1.0) : unpackCol(iP2.z);`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = pose(objectNormal, 0.0);')
        .replace('#include <begin_vertex>', `vec3 transformed = pose(vec3(position), 1.0);
          if (!shown()) transformed = vec3(0.0, 1.1, 0.0);
          transformed.y -= 0.36 * iAnim.z;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
    };
    // the shadow pass needs the same pose, or shadows would show every hat at once and stiff legs
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + bend)
        .replace('#include <begin_vertex>', `vec3 transformed = pose(vec3(position), 1.0);
          if (!shown()) transformed = vec3(0.0, 1.1, 0.0);
          transformed.y -= 0.36 * iAnim.z;`);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    this.mesh.customDepthMaterial = depth;
    // soft contact shadow under every figure; shares the figures' instance matrices
    const bg = new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
    this.blob = new THREE.InstancedMesh(bg, blobMaterial(clip), max);
    this.blob.frustumCulled = false;
    this.blob.renderOrder = 3;
    this.blob.onBeforeRender = () => { this.blob.count = this.mesh.count; };
    this.mesh.add(this.blob);
    this._m = new THREE.Matrix4();
    this._c = new THREE.Color();
    this.dirty = false;
  }

  _set(slot, i, hex) {
    const c = this._c.set(hex);
    const packed = Math.round(c.r * 255) * 65536 + Math.round(c.g * 255) * 256 + Math.round(c.b * 255);
    (slot < 3 ? this.attr.iP1 : this.attr.iP2).array[i * 3 + (slot % 3)] = packed;
  }

  /** Give figure i a random outfit, or the chosen look of student `id` if one is set. Returns whether it carries a backpack. */
  dress(i, rnd, packChance = 0.55, id = null) {
    return this.wear(i, (id !== null && LOOKS.get(id)) || randomLook(rnd, packChance));
  }

  /** Dress figure i in a given look (see LOOK_KEYS). */
  wear(i, look) {
    this._set(0, i, look.topCol);
    this._set(1, i, look.bottomCol);
    this._set(2, i, look.skin);
    this._set(3, i, look.hairCol);
    this._set(4, i, look.bagCol);
    this._set(5, i, look.hatCol);
    this.attr.iAnim.array[i * 4 + 3] = look.bag || 0;
    const st = this.attr.iStyle.array;
    st[i * 4] = look.hair || 0;
    st[i * 4 + 1] = look.hat || 0;
    st[i * 4 + 2] = look.top || 0;
    st[i * 4 + 3] = (look.bottom || 0) + (look.phone ? 4 : 0) + (look.glasses ? 8 : 0);
    for (const k of ['iP1', 'iP2', 'iStyle', 'iAnim']) this.attr[k].needsUpdate = true;
    return look.bag === 1 ? 1 : 0;
  }

  /** Place figure i. heading: radians about Y (0 faces +z). amp: stride swing in radians. */
  put(i, x, y, z, heading, phase = 0, amp = 0, sit = 0, scale = 1) {
    const m = this._m, c = Math.cos(heading) * scale, s = Math.sin(heading) * scale;
    m.set(c, 0, s, x, 0, scale, 0, y, -s, 0, c, z, 0, 0, 0, 1);
    this.mesh.setMatrixAt(i, m);
    m.set(scale, 0, 0, x, 0, 1, 0, y, 0, 0, scale, z, 0, 0, 0, 1);
    this.blob.setMatrixAt(i, m);
    const a = this.attr.iAnim.array;
    a[i * 4] = phase; a[i * 4 + 1] = amp; a[i * 4 + 2] = sit;
    this.dirty = true;
  }

  hide(i) {
    this._m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this._m);
    this.blob.setMatrixAt(i, this._m);
    this.dirty = true;
  }

  commit() {
    if (!this.dirty) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.blob.instanceMatrix.needsUpdate = true;
    this.attr.iAnim.needsUpdate = true;
    this.dirty = false;
  }
}

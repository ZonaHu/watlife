import {finalsPlaza} from './grounds.js';
import { byFountain } from './fountain.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from './kit.js';
import { mulberry32 } from '../util.js';

/**
 * Break up flat colour with world-space noise (and optional masonry courses), so large surfaces
 * hold up when the camera comes close. Chains onto any existing onBeforeCompile.
 */
export function grain(mat, scale = 0.7, amt = 0.08, courses = 0, tiles = 0, rot = 0) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 gp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          gp = instanceMatrix * gp;
          #endif
          vGrainP = (modelMatrix * gp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGrainP;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 gq = vGrainP.xz * ${scale.toFixed(3)} + vGrainP.y * 0.41;
          float g = gNoise(gq) * 0.55 + gNoise(gq * 4.3) * 0.45;
          diffuseColor.rgb *= 1.0 + ${amt.toFixed(3)} * (g - 0.5) * 2.0;
          ${courses > 0 ? `diffuseColor.rgb *= 1.0 - 0.07 * step(0.88, fract(vGrainP.y * ${courses.toFixed(2)}));` : ''}
          ${tiles > 0 ? `{ vec2 tq = mat2(${Math.cos(rot).toFixed(5)}, ${Math.sin(rot).toFixed(5)}, ${(-Math.sin(rot)).toFixed(5)}, ${Math.cos(rot).toFixed(5)}) * vGrainP.xz * ${tiles.toFixed(3)}; vec2 tg = fract(tq); float tf = clamp(1.0 - fwidth(tq.x) * 9.0, 0.0, 1.0);
            diffuseColor.rgb *= 1.0 - 0.16 * tf * step(0.965, max(tg.x, tg.y));
            diffuseColor.rgb *= 1.0 + 0.05 * (gHash(floor(tq)) - 0.5); }` : ''} }`);
  };
  mat.customProgramCacheKey = () => `${prevKey}|grain:${scale}:${amt}:${courses}:${tiles}:${rot.toFixed(4)}`;
  return mat;
}

/** Car in two pieces: paintwork (tinted per instance) and the dark glass, tyres and trim. */
export function carGeometries(distant=false) {
  const paint = new Kit(), dark = new Kit();
  paint.box(1.84, 0.56, 4.4, 0, 0.62, 0, '#ffffff');
  paint.box(1.62, 0.09, 1.9, 0, 1.47, -0.2, '#ffffff');
  paint.box(1.76, 0.2, 1.3, 0, 0.98, 1.5, '#f0f0f0');
  dark.box(1.6, 0.48, 2.3, 0, 1.18, -0.2, '#141a21');
  dark.box(1.86, 0.2, 4.44, 0, 0.3, 0, '#1a1c20');
  if(!distant)for (const sx of [-0.86, 0.86]) for (const sz of [-1.38, 1.38]) dark.cyl(0.34, 0.22, sx, 0.34, sz, '#0e0f11', 10, 0, Math.PI / 2);
  dark.box(1.5, 0.16, 0.06, 0, 0.72, 2.2, '#2a2d31');
  return { paint: paint.build(), dark: dark.build() };
}

/** GRT-style 12 m bus: white with a blue skirt and a green line, dark glass band. */
export function busGeometries() {
  const body = new Kit(), glass = new Kit();
  body.box(2.55, 1.0, 12.0, 0, 0.85, 0, '#f3f4f2');
  body.box(2.57, 0.42, 12.02, 0, 0.56, 0, '#1d63ae');
  body.box(2.58, 0.1, 12.02, 0, 0.84, 0, '#56b144');
  body.box(2.55, 0.5, 12.0, 0, 2.72, 0, '#f3f4f2');
  body.box(2.3, 0.26, 3.4, 0, 3.08, -2.4, '#d5d8da');
  body.box(2.3, 0.2, 2.0, 0, 3.05, 2.6, '#d5d8da');
  for (const sx of [-1.12, 1.12]) for (const sz of [-3.7, 3.9]) body.cyl(0.5, 0.3, sx, 0.5, sz, '#101113', 12, 0, Math.PI / 2);
  for (let z = -5.2; z <= 4.6; z += 1.4) for (const sx of [-1, 1]) body.box(0.05, 1.14, 0.1, sx * 1.265, 1.9, z, '#16191d');
  glass.box(2.56, 1.12, 10.8, 0, 1.9, -0.4, '#ffffff');
  glass.box(2.3, 1.5, 0.06, 0, 1.86, 5.99, '#ffffff');
  body.box(2.3, 0.3, 0.08, 0, 0.5, 6.0, '#15171a');
  return { body: body.build(), glass: glass.build() };
}

/** Broadleaf crown made of a few lumps; conifer made of stacked tiers. Unit-sized like the originals. */
export function treeGeometries(distant=false) {
  const lump = (r, x, y, z, sy = 1) => new THREE.IcosahedronGeometry(distant?r*1.1:r, distant?0:1).scale(1, sy, 1).translate(x, y, z);
  const crown = mergeGeometries([lump(2.5, 0, 5.4, 0, 1.1), lump(1.9, 1.5, 4.7, 0.6), lump(1.8, -1.3, 4.9, -0.8), lump(1.7, 0.2, 6.8, 0.3), lump(1.6, -0.5, 4.5, 1.4)]);
  const tier = (r, h, y) => new THREE.ConeGeometry(r, h, 8).translate(0, y, 0);
  const cone = mergeGeometries([tier(2.5, 3.6, 3.4), tier(2.0, 3.3, 5.5), tier(1.45, 3.0, 7.5), tier(0.85, 2.4, 9.3)]);
  return { crown, cone };
}

const TAU = Math.PI * 2;

/** Nearest point on a flat [x, z, …] line: distance, direction of the line, and the point. */
function nearest(x, z, line) {
  let best = { d: Infinity };
  for (let i = 0; i + 3 < line.length; i += 2) {
    const ax = line[i], az = line[i + 1], dx = line[i + 2] - ax, dz = line[i + 3] - az, l = Math.hypot(dx, dz) || 1, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, x: px, z: pz, dx: dx / l, dz: dz / l };
  }
  return best;
}
/** The map marks a crossing in the middle of the rails; its signal belongs beside them, off the road, facing whoever is coming. */
function trackside(p, data, taken) {
  const rails = data.rails.map((r) => r.p), own = rails.map((r) => nearest(p.x, p.z, r)).reduce((a, b) => (b.d < a.d ? b : a));
  for (const along of [2.2, -2.2, 4, -4, 6, -6, 8.5, -8.5, 11, -11]) for (const s of [1, -1]) {
    const nx = -own.dz * s, nz = own.dx * s, x = own.x + nx * 2.7 + own.dx * along, z = own.z + nz * 2.7 + own.dz * along;
    if (rails.some((r) => nearest(x, z, r).d < 2.5) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4)) continue;
    if (data.roads.some((r) => nearest(x, z, r.p).d < (r.w || 6) / 2 + 0.5)) continue;
    return [x, z, Math.atan2(nx, nz)];
  }
  return null;
}

/** Street furniture at the points OpenStreetMap maps: benches, bins, bike racks, hydrants, signs, crossings. */
export function buildStreet(data, clip) {
  const group = new THREE.Group();
  const kinds = {};
  const mk = (name, build) => { const k = new Kit(); build(k); kinds[name] = { geo: k.build(), at: [] }; };
  mk('bench', (k) => {
    k.box(1.7, 0.06, 0.45, 0, 0.46, 0, '#9a6d43'); k.box(1.7, 0.42, 0.05, 0, 0.72, -0.2, '#9a6d43');
    for (const x of [-0.72, 0.72]) k.box(0.06, 0.46, 0.42, x, 0.23, 0, '#2b3037');
  });
  mk('bin', (k) => { k.cyl(0.27, 0.85, 0, 0.43, 0, '#3b5a45', 8); k.cyl(0.29, 0.07, 0, 0.88, 0, '#22262b', 8); });
  mk('recycle', (k) => { for (const [x, c] of [[-0.6, '#2a5ea8'], [0, '#3b3f45'], [0.6, '#3f8f5a']]) { k.box(0.55, 1.0, 0.55, x, 0.5, 0, c); k.box(0.57, 0.07, 0.57, x, 1.03, 0, '#22262b'); } });
  mk('bikes', (k) => {
    for (let i = 0; i < 5; i++) {
      const x = -1.6 + i * 0.8;
      k.bar(x, 0, -0.35, x, 0.8, -0.35, 0.05, '#8b9199', true); k.bar(x, 0, 0.35, x, 0.8, 0.35, 0.05, '#8b9199', true); k.bar(x, 0.8, -0.35, x, 0.8, 0.35, 0.05, '#8b9199', true);
    }
    const cols = ['#c8372d', '#2a5ea8', '#22252b', '#e3b32e'];
    [-1.2, -0.4, 1.2].forEach((x, i) => {
      for (const z of [-0.55, 0.55]) k.add(new THREE.TorusGeometry(0.33, 0.03, 4, 12).rotateY(Math.PI / 2), '#15171a', x + 0.08, 0.36, z);
      k.bar(x + 0.08, 0.36, -0.55, x + 0.08, 0.85, -0.1, 0.045, cols[i]); k.bar(x + 0.08, 0.85, -0.1, x + 0.08, 0.36, 0.55, 0.045, cols[i]); k.bar(x + 0.08, 0.85, -0.1, x + 0.08, 0.8, 0.5, 0.04, cols[i]);
      k.box(0.08, 0.05, 0.24, x + 0.08, 0.95, -0.18, '#15171a'); k.box(0.4, 0.03, 0.04, x + 0.08, 1.0, 0.5, '#15171a');
    });
  });
  mk('hydrant', (k) => { k.cyl(0.13, 0.6, 0, 0.3, 0, '#d4a017', 8); k.cyl(0.16, 0.1, 0, 0.62, 0, '#b12a22', 8); k.box(0.42, 0.1, 0.1, 0, 0.42, 0, '#b12a22'); });
  mk('stop', (k) => { k.cyl(0.035, 2.3, 0, 1.15, 0, '#8b9199', 6); k.add(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), '#b8261d', 0, 2.2, 0.03); k.box(0.44, 0.1, 0.012, 0, 2.2, 0.05, '#f4f4f0'); });
  mk('crossbuck', (k) => {
    k.cyl(0.06, 3.6, 0, 1.8, 0, '#8b9199', 6);
    k.box(1.3, 0.2, 0.03, 0, 3.3, 0.07, '#f4f4f0', 0, 0, 0.72); k.box(1.3, 0.2, 0.03, 0, 3.3, 0.075, '#f4f4f0', 0, 0, -0.72);
    k.box(1.0, 0.1, 0.06, 0, 2.5, 0.06, '#22262b');
    for (const x of [-0.42, 0.42]) { k.cyl(0.19, 0.08, x, 2.5, 0.1, '#15171a', 10, Math.PI / 2); k.cyl(0.12, 0.09, x, 2.5, 0.12, '#7a1a14', 10, Math.PI / 2); }
  });
  mk('phone', (k) => { k.box(0.24, 2.7, 0.24, 0, 1.35, 0, '#1d3f8f'); k.box(0.28, 0.34, 0.28, 0, 1.3, 0, '#e6e8ea'); });
  mk('info', (k) => { for (const x of [-0.55, 0.55]) k.box(0.07, 1.9, 0.07, x, 0.95, 0, '#3a3f47'); k.box(1.2, 0.85, 0.06, 0, 1.4, 0, '#e9ebe6'); k.box(1.2, 0.14, 0.07, 0, 1.76, 0, '#1b4c9c'); k.box(0.9, 0.5, 0.065, 0, 1.3, 0.005, '#9fc0a0'); });

  const MAP = {
    'amenity=bench': 'bench', 'amenity=waste_basket': 'bin', 'amenity=recycling': 'recycle', 'amenity=bicycle_parking': 'bikes',
    'emergency=fire_hydrant': 'hydrant', 'highway=stop': 'stop', 'railway=crossing': 'crossbuck', 'railway=level_crossing': 'crossbuck',
    'emergency=phone': 'phone', 'tourism=information': 'info',
  };
  const rnd = mulberry32(7711);
  const phones = [];
  for (const p of data.pois || []) {
    const k = MAP[p.k];
    if (!k) continue;
    if (p.lv && p.lv !== '0') continue;
    if(finalsPlaza(p.x,p.z))continue;
    if(location.search.includes('alumni') && Math.hypot(p.x-74,p.z+95)<13)continue;
    const turn = rnd() * TAU;
    if (byFountain(p, data)) continue; // drawn with the fountain
    if (k === 'crossbuck') { const at = trackside(p, data, kinds[k].at); if (at) kinds[k].at.push(at); continue; }
    kinds[k].at.push([p.x, p.z, turn]);
    if (k === 'phone') phones.push(p);
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip });
  const m = new THREE.Matrix4();
  for (const name in kinds) {
    const { geo, at } = kinds[name];
    if (!at.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, at.length);
    at.forEach((a, i) => im.setMatrixAt(i, m.makeRotationY(a[2]).setPosition(a[0], 0, a[1])));
    if(name==='bikes')im.userData.horizon='bikes';
    im.castShadow = true;
    im.frustumCulled = false;
    group.add(im);
  }
  // the blue lights on the campus help-line poles
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#3d7dff', clippingPlanes: clip, toneMapped: false });
  if (phones.length) {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), beaconMat, phones.length);
    phones.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p.x, 2.85, p.z)));
    group.add(im);
  }
  return { group, count: Object.values(kinds).reduce((s, k) => s + k.at.length, 0), setNight(n) { beaconMat.color.setRGB(0.3 + 0.6 * n, 0.55 + 1.2 * n, 1.2 + 2.6 * n); } };
}

import * as THREE from 'three';
import { GeoBuilder, fillPolygon, unflat, signedArea, pointInPoly, mulberry32, parseColour, linkWidth } from './util.js';

// window styles (must match the shader)
const S = { ACADEMIC: 0, GLASS: 1, HOME: 2, RETAIL: 3, HEX: 4, SLIT: 5, TOWER: 6, NONE: 7 };
const BAY = { 0: 3.6, 1: 2.1, 2: 3.2, 3: 5.0, 4: 1.0, 5: 1.7, 6: 3.0, 7: 4 };
const LIT = { 0: 0.36, 1: 0.5, 2: 0.3, 3: 0.5, 4: 0.62, 5: 0.74, 6: 0.44, 7: 0 };

const GLASS_REFS = new Set(['E5', 'PSE', 'E6', 'STC', 'EIT', 'TC', 'EV3', 'AHS', 'LHI', 'ERC']);
const GLASS_NAMES = new Set(['Mathematics 3', 'Applied Health Sciences Expansion Building', 'Research Advancement Centre 2']);
const HOMES = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'residential', 'dormitory', 'apartments']);
const BARE = new Set(['roof', 'shed', 'garage', 'service', 'toilets', 'bridge']);

function styleOf(b, root) {
  const kind = root.k;
  if (b.k === 'roof' || BARE.has(kind) || b.h - b.mh < 2.4) return S.NONE;
  if (root.r === 'QNC') return b.mat === 'glass' || b.lv >= 5 ? S.HEX : S.ACADEMIC;
  if (root.r === 'LIB') return b.mh >= 12 ? S.SLIT : S.ACADEMIC;
  if (b.mat === 'glass') return S.GLASS;
  if (GLASS_REFS.has(root.r) || GLASS_NAMES.has(root.n)) return S.GLASS;
  if (kind === 'retail' || kind === 'commercial') return S.RETAIL;
  if (HOMES.has(kind)) return b.lv >= 8 ? S.TOWER : S.HOME;
  if (kind === 'office') return S.GLASS;
  return S.ACADEMIC;
}

const tmp = new THREE.Color();
function wallColour(b, root, style, rnd) {
  const tagged = parseColour(b.col) || parseColour(root.col);
  if (tagged) return tagged.clone().multiplyScalar(0.92);
  const j = (rnd() - 0.5) * 0.08;
  let c;
  if (b.mat === 'brick' || root.mat === 'brick') c = tmp.set('#9b6a55');
  else if (b.mat === 'metal') c = tmp.set('#9aa1a8');
  else if (style === S.GLASS || style === S.HEX) c = tmp.set('#8ea3ad');
  else if (style === S.SLIT) c = tmp.set('#d9d5cb');
  else if (style === S.TOWER) c = tmp.set('#9a9da3');
  else if (style === S.RETAIL) c = tmp.set('#8d8780');
  else if (style === S.HOME) c = tmp.set(['#93806f', '#a08a78', '#85786d', '#9a7462', '#a39686'][Math.floor(rnd() * 5)]);
  else if (root.uw) c = tmp.set(['#b7ae9f', '#a99f90', '#c0b6a6', '#a89a8a'][Math.floor(rnd() * 4)]);
  else c = tmp.set('#8b8a88');
  const out = c.clone();
  out.offsetHSL(0, 0, j);
  if (!root.uw) out.lerp(new THREE.Color('#6f747c'), 0.25);
  return out;
}

export function buildBuildings(data, hifi = new Set()) {
  const B = data.buildings;
  const rnd = mulberry32(20261218);
  // buildings modelled in detail elsewhere still get a hidden copy here, so they stay clickable
  const gbMain = new GeoBuilder({ wuv: 3, binfo: 4, bid: 1 }), gbProxy = new GeoBuilder({ wuv: 3, binfo: 4, bid: 1 });

  // group parts under their root building
  const partArea = new Map();
  B.forEach((b) => {
    if (b.k === 'part' && b.parent >= 0 && b.mh < 1) partArea.set(b.parent, (partArea.get(b.parent) || 0) + b.a);
  });
  const roots = new Map();
  B.forEach((b, i) => {
    if (b.k === 'part' && b.parent >= 0) return;
    roots.set(i, { id: i, name: b.n, zh: b.zh, short: b.sn, ref: b.r, kind: b.k, lv: b.lv, h: b.h, c: b.c, uw: b.uw, year: b.year, area: b.a });
  });

  B.forEach((b, i) => {
    const rootIdx = b.k === 'part' && b.parent >= 0 ? b.parent : i;
    const root = B[rootIdx];
    const gb = hifi.has(rootIdx) ? gbProxy : gbMain;
    const info = roots.get(rootIdx);
    if (info) info.h = Math.max(info.h, b.h);
    // outlines mostly covered by 3D parts are drawn by those parts instead
    if (b.parts && (partArea.get(i) || 0) > 0.6 * b.a) return;

    const style = styleOf(b, root);
    const seed = rnd();
    const wall = wallColour(b, root, style, rnd);
    const roofC = wall.clone().multiplyScalar(0.62).lerp(new THREE.Color('#4a4f58'), 0.45);
    const height = b.h - b.mh;
    const nlv = style === S.NONE ? 0 : Math.max(1, Math.round(b.k === 'part' ? Math.min(b.lv, height / 3.2) : b.lv));
    const parapet = Math.min(1.2, height * 0.12);
    const floorH = nlv ? (height - parapet) / nlv : 1;
    const bay = BAY[style];
    // the fraction of the style number carries the width of a link between buildings (see ride/look.js)
    const binfo = [seed, style + linkWidth(b, B) / 20, LIT[style], floorH];

    const rings = [unflat(b.p), ...b.holes.map(unflat)];
    rings.forEach((ring, ri) => {
      const A = signedArea(ring);
      const sgn = (A > 0 ? 1 : -1) * (ri === 0 ? 1 : -1);
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k], q = ring[(k + 1) % ring.length];
        const dx = q[0] - p[0], dz = q[1] - p[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const nx = (dz / len) * sgn, nz = (-dx / len) * sgn;
        const windows = len > 1.6 && nlv > 0;
        const nb = Math.max(1, Math.round(len / bay));
        const u0 = Math.floor(rnd() * 50) * 1.0;
        const lvFlag = windows ? nlv : 0;
        const a = gb.vert(p[0], b.mh, p[1], nx, 0, nz, wall, { wuv: [u0, 0, lvFlag], binfo, bid: [rootIdx] });
        const c = gb.vert(q[0], b.mh, q[1], nx, 0, nz, wall, { wuv: [u0 + nb, 0, lvFlag], binfo, bid: [rootIdx] });
        const d = gb.vert(q[0], b.h, q[1], nx, 0, nz, wall, { wuv: [u0 + nb, height, lvFlag], binfo, bid: [rootIdx] });
        const e = gb.vert(p[0], b.h, p[1], nx, 0, nz, wall, { wuv: [u0, height, lvFlag], binfo, bid: [rootIdx] });
        gb.tri(a, c, d);
        gb.tri(a, d, e);
      }
    });

    const skylight = b.mat === 'glass' && b.roof === 'round';
    fillPolygon(gb, rings[0], rings.slice(1), b.h, skylight ? new THREE.Color('#5f8f92') : roofC, {
      wuv: [0, 0, skylight ? -1 : 0], binfo, bid: [rootIdx],
    });

    // rooftop plant on larger institutional roofs
    if (b.a > 900 && (style === S.ACADEMIC || style === S.GLASS || style === S.TOWER) && b.holes.length === 0) {
      const boxes = 1 + Math.floor(rnd() * 3);
      const boxC = roofC.clone().multiplyScalar(1.25);
      for (let k = 0; k < boxes; k++) {
        const cx = b.c[0] + (rnd() - 0.5) * Math.sqrt(b.a) * 0.45;
        const cz = b.c[1] + (rnd() - 0.5) * Math.sqrt(b.a) * 0.45;
        const hw = 2 + rnd() * 4, hd = 2 + rnd() * 3, hh = 1.5 + rnd() * 2;
        const corners = [[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]];
        if (!corners.every((p) => pointInPoly(p[0], p[1], rings[0]))) continue;
        const ex = { wuv: [0, 0, 0], binfo, bid: [rootIdx] };
        for (let s = 0; s < 4; s++) {
          const p = corners[s], q = corners[(s + 1) % 4];
          const ddx = q[0] - p[0], ddz = q[1] - p[1], l = Math.hypot(ddx, ddz);
          const nx = ddz / l, nz = -ddx / l;
          const v0 = gb.vert(p[0], b.h, p[1], nx, 0, nz, boxC, ex);
          const v1 = gb.vert(q[0], b.h, q[1], nx, 0, nz, boxC, ex);
          const v2 = gb.vert(q[0], b.h + hh, q[1], nx, 0, nz, boxC, ex);
          const v3 = gb.vert(p[0], b.h + hh, p[1], nx, 0, nz, boxC, ex);
          gb.tri(v0, v1, v2);
          gb.tri(v0, v2, v3);
        }
        fillPolygon(gb, corners, [], b.h + hh, boxC, ex);
      }
    }
  });

  const uniforms = {
    uNight: { value: 1 },
    uSel: { value: -10 },
    uHover: { value: -10 },
    uTime: { value: 0 },
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 wuv; attribute vec4 binfo; attribute float bid;
        varying vec3 vWuv; varying vec4 vBinfo; varying float vBid; varying vec3 vWp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWuv = wuv; vBinfo = binfo; vBid = bid; vWp = (modelMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; uniform float uSel; uniform float uHover; uniform float uTime;
        varying vec3 vWuv; varying vec4 vBinfo; varying float vBid; varying vec3 vWp;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wMask = 0.0; float wLit = 0.0; vec3 wCol = vec3(0.0);
        float style = vBinfo.y; float nlv = vWuv.z;
        if (nlv > 0.5) {
          float floorH = vBinfo.w; float litF = vBinfo.z;
          vec2 cell = vec2(vWuv.x, vWuv.y / floorH);
          vec2 fw = fwidth(cell);
          float aa = clamp(1.0 - max(fw.x, fw.y) * 1.4, 0.0, 1.0);
          vec3 warm = vec3(1.0, 0.74, 0.42); vec3 cool = vec3(0.72, 0.86, 1.0);
          float m; float cov; vec2 id;
          if (style > 3.5 && style < 4.5) {
            // honeycomb lattice
            vec2 hp = vec2(vWuv.x, vWuv.y) / 2.6;
            vec2 s = vec2(1.0, 1.7320508);
            vec2 a = mod(hp, s) - s * 0.5; vec2 b = mod(hp - s * 0.5, s) - s * 0.5;
            vec2 gv = dot(a, a) < dot(b, b) ? a : b;
            float d = max(abs(gv.x), dot(abs(gv), normalize(s)));
            id = floor((hp - gv) * 4.0 + 0.5);
            float haa = clamp(1.0 - fwidth(hp.x) * 3.0, 0.0, 1.0);
            m = mix(0.72, smoothstep(0.47, 0.41, d), haa); cov = 0.72; aa = haa;
            m *= step(vWuv.y, nlv * floorH);
            warm = vec3(1.0, 0.86, 0.6);
          } else {
            id = floor(cell); vec2 f = fract(cell);
            vec2 lo = vec2(0.2, 0.3); vec2 hi = vec2(0.8, 0.8);
            if (style > 0.5 && style < 1.5) { lo = vec2(0.05, 0.1); hi = vec2(0.95, 0.9); warm = vec3(1.0, 0.68, 0.34); }
            else if (style > 1.5 && style < 2.5) { lo = vec2(0.3, 0.32); hi = vec2(0.7, 0.74); }
            else if (style > 2.5 && style < 3.5) {
              if (id.y < 0.5) {
                lo = vec2(0.04, 0.08); hi = vec2(0.96, 0.86); litF = 0.92;
                float hsel = h21(vec2(id.x, 7.0) + vBinfo.x * 31.0);
                warm = hsel < 0.25 ? vec3(1.0, 0.35, 0.3) : hsel < 0.5 ? vec3(1.0, 0.8, 0.35) : hsel < 0.75 ? vec3(0.4, 0.85, 1.0) : vec3(1.0, 0.6, 0.85);
                cool = warm;
              } else { lo = vec2(0.25, 0.3); hi = vec2(0.75, 0.75); }
            }
            else if (style > 4.5 && style < 5.5) { lo = vec2(0.3, 0.06); hi = vec2(0.7, 0.94); warm = vec3(1.0, 0.82, 0.55); }
            else if (style > 5.5) { lo = vec2(0.22, 0.28); hi = vec2(0.78, 0.78); }
            vec2 e = clamp(fw, vec2(0.002), vec2(0.25));
            m = smoothstep(lo.x - e.x, lo.x + e.x, f.x) * smoothstep(hi.x + e.x, hi.x - e.x, f.x)
              * smoothstep(lo.y - e.y, lo.y + e.y, f.y) * smoothstep(hi.y + e.y, hi.y - e.y, f.y);
            cov = (hi.x - lo.x) * (hi.y - lo.y);
            // mullions, visible only up close
            float mull = 1.0 - 0.55 * smoothstep(0.035, 0.015, abs(f.x - 0.5)) * clamp(1.0 - fw.x * 9.0, 0.0, 1.0);
            m = mix(cov, m * mull, aa) * step(id.y, nlv - 0.5);
          }
          float r = h21(id + vBinfo.x * 97.0);
          float r2 = h21(id * 1.7 + 3.1 + vBinfo.x * 13.0);
          // rooms light up in runs along a floor rather than as salt-and-pepper
          float run = h21(vec2(floor(id.x / 3.0), id.y) + vBinfo.x * 41.0);
          r = mix(r, run, 0.55);
          wMask = m;
          float on = step(r, litF);
          // unlit rooms keep a faint glow; curtain-wall glass never goes fully dark
          float dimFloor = (style > 0.5 && style < 1.5) || (style > 3.5 && style < 4.5) ? 0.22 : 0.05;
          wLit = mix(litF, mix(dimFloor, 1.0, on), aa);
          wCol = mix(warm, cool, step(0.82, r2)) * (0.55 + 0.6 * r2);
          vec3 glass = mix(vec3(0.16, 0.25, 0.34), vec3(0.035, 0.05, 0.075), uNight);
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, wMask);
        }
        if (abs(vNormal.y) < 0.5) diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 6.0, vWuv.y));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, wMask);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += wCol * wMask * wLit * uNight * (style > 0.5 && style < 1.5 ? 1.29 : 2.04);
        if (nlv < -0.5) {
          float stripe = 0.55 + 0.45 * step(0.5, fract((vWp.x + vWp.z) * 0.18));
          totalEmissiveRadiance += vec3(0.45, 0.95, 0.88) * uNight * 0.2 * stripe;
        }
        float selK = step(abs(vBid - uSel), 0.5);
        totalEmissiveRadiance += selK * vec3(1.0, 0.62, 0.16) * (0.5 + 0.18 * sin(uTime * 5.0));
        totalEmissiveRadiance += step(abs(vBid - uHover), 0.5) * (1.0 - selK) * vec3(0.2, 0.42, 0.7) * 0.45;`);
  };

  const mesh = new THREE.Mesh(gbMain.build(), mat);
  const proxy = new THREE.Mesh(gbProxy.build(), new THREE.MeshBasicMaterial({ visible: false }));
  proxy.name = 'buildings-proxy';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'buildings';
  // Roof heights on a 3 m grid, so the camera can be kept from swinging into a building.
  const CELL = 3;
  let gx0 = Infinity, gz0 = Infinity, gx1 = -Infinity, gz1 = -Infinity;
  for (const b of B) for (let k = 0; k < b.p.length; k += 2) { gx0 = Math.min(gx0, b.p[k]); gx1 = Math.max(gx1, b.p[k]); gz0 = Math.min(gz0, b.p[k + 1]); gz1 = Math.max(gz1, b.p[k + 1]); }
  const gw = Math.max(1, Math.ceil((gx1 - gx0) / CELL) + 1), gd = Math.max(1, Math.ceil((gz1 - gz0) / CELL) + 1);
  const grid = new Float32Array(gw * gd);
  for (const b of B) {
    const ring = unflat(b.p);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor((x0 - gx0) / CELL); i <= Math.ceil((x1 - gx0) / CELL); i++) {
      for (let j = Math.floor((z0 - gz0) / CELL); j <= Math.ceil((z1 - gz0) / CELL); j++) {
        if (i < 0 || j < 0 || i >= gw || j >= gd) continue;
        if (!pointInPoly(gx0 + i * CELL, gz0 + j * CELL, ring)) continue;
        if (b.h > grid[j * gw + i]) grid[j * gw + i] = b.h;
      }
    }
  }
  /** Tallest roof within about 4 m of (x, z); 0 over open ground. */
  const heightAt = (x, z) => {
    const ci = Math.round((x - gx0) / CELL), cj = Math.round((z - gz0) / CELL);
    let h = 0;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) if (i >= 0 && j >= 0 && i < gw && j < gd && grid[j * gw + i] > h) h = grid[j * gw + i];
    return h;
  };
  return { mesh, proxy, uniforms, roots, heightAt };
}

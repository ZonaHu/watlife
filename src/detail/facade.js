import * as THREE from 'three';
import { unflat, signedArea, pointInPoly, mulberry32, fillPolygon, GeoBuilder, linkWidth } from '../util.js';
import { Kit, sign } from './kit.js';
import { grain } from './props.js';

const FACES = [
  [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
  [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
  [[0, 0, 1], [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]]],
  [[0, 0, -1], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
];
const ZERO3 = [0, 0, 0], NO_PANE = [0, 0, 0];

/** Fast accumulator for boxes turned about the vertical, and for loose quads. */
class Mass {
  constructor() {
    this.gb = new GeoBuilder({ glow: 3, pane: 3 });
  }
  obox(cx, cy, cz, hx, hy, hz, yaw, col, glow = ZERO3) {
    const c = Math.cos(yaw), s = Math.sin(yaw), gb = this.gb, ex = { glow, pane: NO_PANE };
    for (const [n, cs] of FACES) {
      const nx = n[0] * c + n[2] * s, nz = -n[0] * s + n[2] * c;
      const base = gb.n;
      for (const k of cs) {
        const x = k[0] * hx, z = k[2] * hz;
        gb.vert(cx + x * c + z * s, cy + k[1] * hy, cz - x * s + z * c, nx, n[1], nz, col, ex);
      }
      gb.tri(base, base + 1, base + 2);
      gb.tri(base, base + 2, base + 3);
    }
  }
  /** Quad visible from both sides; corners in order around the face. */
  /** pane: floor height, storey height and a number for the room behind the glass (0 = no room).
   * A fraction on that number means a corridor: a tenth of its width in metres. */
  quad(a, b, c, d, n, col, glow = ZERO3, pane = NO_PANE) {
    const gb = this.gb, ex = { glow, pane }, base = gb.n;
    for (const p of [a, b, c, d]) gb.vert(p[0], p[1], p[2], n[0], n[1], n[2], col, ex);
    gb.tri(base, base + 1, base + 2); gb.tri(base, base + 2, base + 3);
    gb.tri(base, base + 2, base + 1); gb.tri(base, base + 3, base + 2);
  }
}

const C = (h) => new THREE.Color(h);
const STYLES = {
  // white fritted glass with pale bands over a dark podium (the newer engineering buildings)
  frit: { wall: '#dfe3e6', band: '#eef0f1', mull: '#c2c8ce', glass: '#5c7c92', bay: 1.5, sill: 1.0, head: 0.3, pier: 0.1, lit: 0.5, podium: '#353b43', roof: '#6d737b' },
  // glass bridge with thin pale mullions, a pale roof edge and a dark underside
  skybridge: { wall: '#dfe3e6', base: '#46525c', band: '#eef0f1', mull: '#cdd4d8', glass: '#5c7c86', bay: 1.5, sill: 0.35, head: 0.3, pier: 0.07, lit: 1, glow: [.045, .085, .092], roof: '#8d949b' },
  // tan block with dark horizontal bands (Davis Centre wings)
  tan: { wall: '#cbb68c', band: '#857d6c', mull: '#57626a', glass: '#2f444e', bay: 2.6, sill: 1.05, head: 0.7, pier: 0.5, lit: 0.42, roof: '#5d6166', stripes: true },
  // teal-framed curtain wall (Davis Centre great hall)
  curtain: { wall: '#4f8580', band: '#4f8580', mull: '#3f716d', glass: '#6ea5a6', bay: 1.7, sill: 0.18, head: 0.18, pier: 0.1, lit: 0.7, roof: '#5f8f92', warm: true },
  brick: { wall: '#a55a44', band: '#8f4c39', mull: '#e6e2d8', glass: '#2e3f4c', bay: 3.2, sill: 1.2, head: 0.8, pier: 1.3, lit: 0.36, roof: '#5a5552' },
  buff: { wall: '#b9a383', band: '#a8926f', mull: '#dcd7cb', glass: '#2e3f4c', bay: 3.4, sill: 1.15, head: 0.8, pier: 1.2, lit: 0.36, roof: '#615c55' },
  concrete: { wall: '#b3b0a8', band: '#a19e96', mull: '#8d8f90', glass: '#30424e', bay: 3.0, sill: 1.1, head: 0.7, pier: 0.9, lit: 0.38, roof: '#63666a' },
  plain: { wall: '#9a9da0', band: '#8b8e91', mull: '#74777a', glass: '#33434d', bay: 5, sill: 9, head: 9, pier: 9, lit: 0, roof: '#55585c' },
};
const WARM = [[1.0, 0.82, 0.55], [1.0, 0.9, 0.7], [0.95, 0.74, 0.46]];
const COOL = [[0.86, 0.93, 1.0], [1.0, 0.95, 0.84], [0.8, 0.9, 1.0]];

function styleFor(b, root, link) {
  const ref = root.sn || root.r || '';
  // The map counts the curved bridge from E5 and E7 as a part of E3, but it is glass like its other end; so is the one to E6
  if (link && (root.r === 'E3' || root.r === 'PSE')) return 'skybridge';
  if (root.r === 'SLC') return 'curtain';
  if (root.r === 'PAC' || root.r==='V1' || root.r==='UWP' || / Court$/.test(root.n)) return 'brick';
  if (ref === 'STC') return 'frit';
  if (ref === 'E5' || ref === 'PSE' || ref === 'E7' || ref === 'E6') return 'frit';
  if (ref === 'DC') return b.mat === 'glass' ? 'curtain' : 'tan';
  if (root.k === 'service' || b.k === 'service' || (b.h - b.mh) < 4) return 'plain';
  if ((root.mat || b.mat) === 'brick' || root.col === 'red') return 'brick';
  if ((root.mat || b.mat) === 'concrete') return 'concrete';
  if (ref === 'E3' || ref === 'E2' || ref === 'CSB') return 'buff';
  return 'concrete';
}

/** Principal axis of a ring, as a unit vector. */
function axisOf(ring) {
  let mx = 0, mz = 0;
  for (const p of ring) { mx += p[0]; mz += p[1]; }
  mx /= ring.length; mz /= ring.length;
  let sxx = 0, szz = 0, sxz = 0;
  for (const p of ring) { const x = p[0] - mx, z = p[1] - mz; sxx += x * x; szz += z * z; sxz += x * z; }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  return [Math.cos(th), Math.sin(th), mx, mz];
}

/**
 * Real-geometry facades for the buildings in the close-up area: spandrels, piers, glazing bays that
 * light up room by room, parapets, roof plant, doors where OSM has entrances. Footprints, heights
 * and level counts are OSM's; colours and bay rhythm are matched by eye to photographs.
 * Returns { group, top, setNight, ids } where `top` holds everything above the Davis Centre's
 * ground floor so it can be lifted off.
 */
export function buildFacades(data, ids, clip) {
  const B = data.buildings;
  const rnd = mulberry32(51515);
  const wall = new Mass(), glass = new Mass();       // everything except the DC upper floors
  const wallTop = new Mass(), glassTop = new Mass(); // DC above the ground floor
  const extra = new Kit(), extraTop = new Kit();
  const signs = [];
  const partArea = new Map();
  B.forEach((b) => { if (b.k === 'part' && b.parent >= 0 && b.mh < 1) partArea.set(b.parent, (partArea.get(b.parent) || 0) + b.a); });
  const entrances = (data.pois || []).filter((p) => p.k.startsWith('entrance='));
  const CUT = 4.7; // height of the Davis Centre walls left standing when the roof is lifted
  let dcInfo = null;

  B.forEach((b, i) => {
    const rootIdx = b.k === 'part' && b.parent >= 0 ? b.parent : i;
    if (!ids.has(rootIdx)) return;
    const root = B[rootIdx];
    if (b.parts && (partArea.get(i) || 0) > 0.6 * b.a) return;
    const link = linkWidth(b, B), st = STYLES[styleFor(b, root, link)];
    const isDC = (root.sn || root.r) === 'DC';
    const ring = unflat(b.p);
    const sgn = signedArea(ring) > 0 ? 1 : -1;
    const height = b.h - b.mh;
    const parapet = height > 5 ? 0.5 : 0.25;
    const vault = isDC && b.mat === 'glass' && b.roof === 'round';
    const top = vault ? b.mh + Math.max(4.5, height * 0.58) : b.h;
    const nlv = Math.max(1, Math.min(Math.round(b.lv) || 1, Math.round((top - b.mh) / 3.9)));
    const fh = (top - b.mh) / nlv;
    const cWall = C(st.wall), cBand = C(st.band), cMull = C(st.mull), cGlass = C(st.glass), cRoof = C(st.roof), cPod = st.podium ? C(st.podium) : null, cBase = st.base ? C(st.base) : null;
    const tones = st.warm ? WARM : COOL;
    // jitter the wall colour a touch per volume so adjoining parts read apart
    const j = 0.94 + rnd() * 0.1;
    cWall.multiplyScalar(j);

    for (let k = 0; k < ring.length; k++) {
      const p = ring[k], q = ring[(k + 1) % ring.length];
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
      if (len < 0.3) continue;
      const ux = dx / len, uz = dz / len, nx = uz * sgn, nz = -ux * sgn;
      const yaw = Math.atan2(dx, dz), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      const glazed = len > 2.2 && st.lit > 0;
      const nb = Math.max(1, Math.round(len / st.bay)), bw = len / nb;
      for (let l = 0; l < nlv; l++) {
        const yb = b.mh + l * fh;
        const upper = isDC && yb + 0.1 >= CUT;
        const W = upper ? wallTop : wall, G = upper ? glassTop : glass;
        const ground = l === 0 && b.mh < 1;
        const sill = glazed ? Math.min(ground ? 0.35 : st.sill, fh * 0.45) : fh, head = glazed ? Math.min(st.head, fh * 0.3) : 0;
        const col = ground && cPod ? cPod : cWall;
        // spandrel below the glass and the band above it
        W.obox(mx - nx * 0.15, yb + sill / 2, mz - nz * 0.15, 0.15, sill / 2, len / 2, yaw, cBase || col);
        if (!glazed) continue;
        W.obox(mx - nx * 0.12, yb + fh - head / 2, mz - nz * 0.12, 0.17, head / 2, len / 2, yaw, st.stripes && !ground ? cBand : col);
        const y0 = yb + sill, y1 = yb + fh - head;
        if(len>8&&sill>.62&&fh>3.1){
          W.obox(mx+nx*.08,y0-.071,mz+nz*.08,.185,.078,len/2,yaw,cBand);
        }
        const pier = Math.min(st.pier, bw * 0.6);
        let run = 0, tone = tones[0], on = false;
        for (let bi = 0; bi <= nb; bi++) {
          const t = -len / 2 + bi * bw;
          W.obox(mx + ux * t - nx * 0.1, (y0 + y1) / 2, mz + uz * t - nz * 0.1, 0.2, (y1 - y0) / 2, pier / 2, yaw, pier > 0.3 ? col : cMull);
          if (bi === nb) break;
          if (run <= 0) { on = rnd() < (ground ? st.lit + 0.25 : st.lit); run = 1 + Math.floor(rnd() * 3); tone = tones[Math.floor(rnd() * tones.length)]; }
          run--;
          const a0 = t + pier / 2, a1 = t + bw - pier / 2;
          const ox = mx - nx * 0.14, oz = mz - nz * 0.14;
          const k2 = on ? .29 + rnd() * .81 : 0;
          if (on && !link && bw>1 && Math.hypot(mx-80,mz+112)<370) {
            const span=a1-a0, u=(a1+a0)/2;
            const panel=(pos,y,w,h,c)=>W.obox(mx+ux*pos-nx*.06,y,mz+uz*pos-nz*.06,.024,h*.5,w*.5,yaw,c);
            const shade=.1+.52*(.5+.5*Math.sin(bi*357.18+l*8.7+mx));
            panel(u,y1-shade/2,span,shade,cBand);
            panel(u,y0+.19,span,.38,cMull);
            if ((bi+l)%3===0)panel(u+span*.14,y0+.64,span*.24,.66,cMull);
            if ((bi+l)%4===1)panel(u-span*.29,y0+.47,span*.15,.33,cBand);
          }
          G.quad([ox + ux * a0, y0, oz + uz * a0], [ox + ux * a1, y0, oz + uz * a1], [ox + ux * a1, y1, oz + uz * a1], [ox + ux * a0, y1, oz + uz * a0], [nx, 0, nz], cGlass, !on ? ZERO3 : st.glow ? st.glow.map((v) => v * (.7 + k2 * .5)) : [tone[0] * k2 * 1.54, tone[1] * k2 * .91, tone[2] * k2 * .56], [yb, fh, 1 + i * 7 + k * 3 + l + link / 10]);
          // a transom halfway up tall glazing
          if (y1 - y0 > 2.6) W.obox(mx + ux * (t + bw / 2) - nx * 0.1, (y0 + y1) / 2, mz + uz * (t + bw / 2) - nz * 0.1, 0.16, 0.04, bw / 2, yaw, cMull);
        }
      }
      if(!vault&&len>3&&height>5){
        const roof=isDC?wallTop:wall;
        roof.obox(mx-nx*.15,top+parapet,mz-nz*.15,.29,.085,len/2+.16,yaw,C('#ced9e3'));
        roof.obox(mx,top-.05,mz,.12,.115,len/2,yaw,C('#394357'));
        if(len>12&&height>9){
          for(let v=-len/2+3;v<len/2;v+=6){
            const X=mx+ux*v,Z=mz+uz*v;
            roof.obox(X,top+.08,Z,.47,.28,.18,yaw,cMull);
          }
        }
      }
      // parapet
      if (!vault) (isDC ? wallTop : wall).obox(mx - nx * 0.15, top + parapet / 2, mz - nz * 0.15, 0.15, parapet / 2, len / 2 + 0.15, yaw, cWall);
    }

    const WT = isDC ? wallTop : wall, GT = isDC ? glassTop : glass;
    if (vault) {
      // barrel vault of glass over the hall, sliced along its long axis
      const [axx, axz, cx0, cz0] = axisOf(ring);
      const loc = ring.map((p) => [(p[0] - cx0) * axx + (p[1] - cz0) * axz, -(p[0] - cx0) * axz + (p[1] - cz0) * axx]);
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const p of loc) { u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }
      const vc = (v0 + v1) / 2, wd = (v1 - v0) / 2 * 1.03, rise = Math.min(b.h - top + 3.5, wd * 0.62);
      const yAt = (v) => top + rise * Math.sqrt(Math.max(0, 1 - ((v - vc) / wd) ** 2));
      const world = (u, v, y) => [cx0 + u * axx - v * axz, y, cz0 + u * axz + v * axx];
      const cA = C('#78b0b0'), cB = C('#4b7f7d');
      const du = 1.6, glowV = [.103, .19, .29];
      const spans = (u) => {
        const xs = [];
        for (let k = 0; k < loc.length; k++) {
          const a = loc[k], c2 = loc[(k + 1) % loc.length];
          if ((a[0] > u) !== (c2[0] > u)) xs.push(a[1] + ((u - a[0]) / (c2[0] - a[0])) * (c2[1] - a[1]));
        }
        xs.sort((m, n) => m - n);
        return xs;
      };
      let si = 0;
      for (let u = u0; u < u1 - 1e-6; u += du, si++) {
        const ua = u, ub = Math.min(u1, u + du), xs = spans((ua + ub) / 2);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = xs[k], c2 = xs[k + 1], n = Math.max(4, Math.round((c2 - a) / 2.2));
          for (let s = 0; s < n; s++) {
            const va = a + ((c2 - a) * s) / n, vb = a + ((c2 - a) * (s + 1)) / n, ya = yAt(va), yb2 = yAt(vb);
            const slope = Math.atan2(yb2 - ya, vb - va);
            const nrm = [-(-axz) * Math.sin(slope), Math.cos(slope), -axx * Math.sin(slope)];
            const rib = si % 3 === 0 || s % 2 === 0;
            if(si%2===0)extraTop.bar(...world(ua,va,ya+.08),...world(ua,vb,yb2+.08),.10,'#273848',true);
            extraTop.bar(...world(ua,va,ya+.08),...world(ub,va,ya+.08),.058,'#546477',true);
            GT.quad(world(ua, va, ya), world(ub, va, ya), world(ub, vb, yb2), world(ua, vb, yb2), nrm, rib && si % 3 === 0 ? cB : cA, glowV);
          }
          // glazed ends of each slice where the arch meets the wall
          for (const v of [a, c2]) if (yAt(v) - top > 0.2) GT.quad(world(ua, v, top), world(ub, v, top), world(ub, v, yAt(v)), world(ua, v, yAt(v)), [-axz * (v < vc ? -1 : 1), 0, axx * (v < vc ? -1 : 1)], cA, glowV);
        }
      }
      // Fold the glass down at both ends, supported by a radial fan truss.
      for(const u of [u0+.13,u1-.13]){
        const bounds=spans(u);
        for(let i=0;i+1<bounds.length;i+=2){
          const a=bounds[i],b=bounds[i+1];
          if(b-a<6)continue;
          const p=world(u,(a+b)*.5,top);
          extraTop.bar(...world(u,a,top),...world(u,b,top),.26,'#364652');
          for(let j=0;j<18;j++){
            const l=a+(b-a)*j/18,r=a+(b-a)*(j+1)/18;
            const v1=world(u,l,yAt(l)),v2=world(u,r,yAt(r));
            GT.quad(world(u,l,top),world(u,r,top),v2,v1,[axx,0,axz],C('#2a605f'),j%4===1?[.42,.234,.092]:[.064,.112,.16]);
            if(j%2===1)extraTop.bar(...p,...v1,.145,'#38625d');
            extraTop.bar(...v1,...v2,.3,'#273842')
          }
        }
      }
      // red columns outside the long walls, teal ducts arching over the roof
      const red = '#bf3a2b', teal = '#5d8f8c';
      const K = extraTop;
      for (let u = u0 + 5; u < u1 - 4; u += 11) {
        const xs = spans(u);
        if (xs.length < 2) continue;
        const a = xs[0], c2 = xs[xs.length - 1];
        for (const [v, e] of [[a, -1], [c2, 1]]) {
          const w = world(u, v + e * 0.7, 0);
          K.cyl(0.32, top + 1.6, w[0], (top + 1.6) / 2, w[2], red, 10);
          const w2 = world(u + 1.4, v + e * 0.9, 0);
          K.cyl(0.14, top - 1, w2[0], (top - 1) / 2, w2[2], red, 6);
        }
        if (Math.round((u - u0) / 11) % 2 === 0) {
          const pts = [];
          pts.push(world(u + 3, a - 1.3, top * 0.45));
          for (let s = 0; s <= 10; s++) { const v = a - 1.0 + ((c2 - a + 2.0) * s) / 10; pts.push(world(u + 3, v, Math.max(top * 0.8, yAt(Math.min(c2, Math.max(a, v))) + 1.0))); }
          pts.push(world(u + 3, c2 + 1.3, top * 0.45));
          for (let s = 0; s + 1 < pts.length; s++) K.bar(pts[s][0], pts[s][1], pts[s][2], pts[s + 1][0], pts[s + 1][1], pts[s + 1][2], 1.0, teal, true);
        }
      }
      if (!dcInfo || b.a > dcInfo.area) dcInfo = { area: b.a, ring, axis: [axx, axz], centre: [cx0, cz0], u0, u1, v0, v1, top, yAt, world };
    } else {
      fillPolygon(WT.gb, ring, b.holes.map(unflat), top, cRoof, { glow: ZERO3, pane: NO_PANE });
      if (cBase) { // the underside of a bridge, seen from the street
        const gb = WT.gb, at = gb.n;
        for (const p of ring) gb.vert(p[0], b.mh + 0.03, p[1], 0, -1, 0, cBase, { glow: ZERO3, pane: NO_PANE });
        for (const t of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p[0], p[1])), [])) gb.tri(at + t[0], at + t[1], at + t[2]);
      }
      // Small runs of pitched rooflights aligned with the long axis. Keep
      // them on solid roof, split runs at a courtyard or a stepped edge.
      const dormers=[];
      if(b.a>1200&&height>8&&Math.hypot(b.c[0]-98,b.c[1]+105)<360){
        let yaw=0,longest=0;
        ring.forEach(([x,z],i)=>{
          const [x1,z1]=ring[(i+1)%ring.length],len=Math.hypot(x1-x,z1-z);
          if(len>longest){longest=len;yaw=Math.atan2(x1-x,z1-z)}
        });
        const ax=Math.sin(yaw),az=Math.cos(yaw);
        const holes=b.holes.map(unflat);
        for(const h of (b.a>3900?[-.21,.21]:[.08])){
          const r=Math.sqrt(b.a);
          for(let j=-2;j<=2;j++){
            const X=b.c[0]+ax*j*4.62-az*h*r,Z=b.c[1]+az*j*4.62+ax*h*r;
            if(![-1,0,1].every(a=>[-1,0,1].every(b=>{
              const x=X+a*ax*3-b*az*2.6,z=Z+a*az*3+b*ax*2.6;
              return pointInPoly(x,z,ring)&&!holes.some(p=>pointInPoly(x,z,p))
            })))continue;
            dormers.push([X,Z]);
            WT.obox(X,top+.22,Z,1.61,.25,2.29,yaw,C('#45505d'));
            const v=(x,y,z)=>[X+az*x+ax*z,top+y,Z-ax*x+az*z];
            const color=(j+2*i)%4===0?[.37,.211,.10]:[.024,.053,.081];
            for(const side of [-1,1]){
              const l=side*1.54;
              GT.quad(v(0,1.21,-2.2),v(0,1.21,2.2),v(l,.47,2.2),v(l,.47,-2.2),[az*side*.434,.901,-ax*side*.434],C('#4b7785'),color);
              for(const end of [-2.22,2.22]){
                const a=v(0,1.21,end),c=v(l,.47,end);
                WT.quad(a,c,v(0,.47,end),a,[ax*Math.sign(end),0,az*Math.sign(end)],C('#475265'))
              }
            }
            WT.obox(X,top+1.23,Z,.081,.062,2.27,yaw,C('#c5cdda'));
          }
        }
      }
      // roof plant
      if (b.a > 500) {
        const n = 1 + Math.floor(rnd() * Math.min(5, b.a / 700));
        const r = Math.sqrt(b.a);
        for (let t = 0; t < n * 4 && t < 16; t++) {
          const x = b.c[0] + (rnd() - 0.5) * r * 0.7, z = b.c[1] + (rnd() - 0.5) * r * 0.7;
          const hx = 1.2 + rnd() * 3, hz = 1.2 + rnd() * 2.5, hy = 0.6 + rnd() * 1.1, yaw = Math.atan2(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]);
          if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, c2]) => pointInPoly(x + a * (hx + hz), z + c2 * (hx + hz), ring))) continue;
          if(dormers.some(([a,b])=>Math.hypot(x-a,z-b)<Math.hypot(hx,hz)+2.8))continue;
          WT.obox(x, top + hy, z, hx, hy, hz, yaw, C(rnd() < 0.5 ? '#8e9399' : '#a3a8ad'));
          // Roof plant grilles, dark inset slots and ductwork.
          if(Math.hypot(x-75,z+118)<360){
            const cs=Math.cos(yaw),sn=Math.sin(yaw);
            for(let j=-3;j<=3;j++){
              const u=j*hx*.23;
              WT.obox(x+cs*u,top+2*hy+.075,z-sn*u,.055,.09,hz*.86,yaw,C('#454d59'))
            }
            for(let j=1;j<=4;j++)WT.obox(x+sn*hz,top+j*.32*hy,z+cs*hz,hx*.81,.045,.09,yaw,C('#374151'));
            WT.obox(x,top+hy*2.02,z,hx*1.04,.046,hz*1.04,yaw,C('#d5deed'))
          }
          if (rnd() < 0.5) WT.obox(x + hx * 0.3, top + hy * 2 + 0.3, z, 0.35, 0.35, 0.35, yaw, C('#6f747a'));
        }
      }
    }

    // doors where OSM maps an entrance on this outline
    if (b.mh < 1) for (const e of entrances) {
      if (Math.abs(e.x - b.c[0]) > 120 || Math.abs(e.z - b.c[1]) > 120) continue;
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k], q = ring[(k + 1) % ring.length];
        const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz;
        if (l2 < 9) continue;
        const t = ((e.x - p[0]) * dx + (e.z - p[1]) * dz) / l2;
        if (t < 0.03 || t > 0.97) continue;
        const px = p[0] + dx * t, pz = p[1] + dz * t;
        if (Math.hypot(e.x - px, e.z - pz) > 0.8) continue;
        const len = Math.sqrt(l2), ux = dx / len, uz = dz / len, nx = uz * sgn, nz = -ux * sgn, yaw = Math.atan2(dx, dz);
        const main = e.k === 'entrance=main', w = main ? 1.9 : 1.0, accent = isDC ? C('#bf3a2b') : C('#2b3037');
        wall.obox(px + nx * 0.06, 1.3, pz + nz * 0.06, 0.12, 1.3, w + 0.12, yaw, accent);
        glass.quad([px + nx * 0.2 - ux * w, 0.1, pz + nz * 0.2 - uz * w], [px + nx * 0.2 + ux * w, 0.1, pz + nz * 0.2 + uz * w], [px + nx * 0.2 + ux * w, 2.45, pz + nz * 0.2 + uz * w], [px + nx * 0.2 - ux * w, 2.45, pz + nz * 0.2 - uz * w], [nx, 0, nz], C('#3a4d58'), [0.95, 0.8, 0.55]);
        wall.obox(px + nx * 0.22, 1.3, pz + nz * 0.22, 0.03, 1.2, 0.04, yaw, accent);
        if (main) {
          wall.obox(px + nx * 1.0, 2.85, pz + nz * 1.0, 1.1, 0.09, w + 0.5, yaw, accent);
          const ref = root.sn || root.r;
          if (ref) {
            const s = sign(Math.max(1.2, ref.length * 0.55), 0.6, [{ t: ref, size: 1, weight: 800 }], { bg: isDC ? '#8f2a1f' : '#20242a', px: 128 });
            s.position.set(px + nx * 2.12, 3.25, pz + nz * 2.12);
            s.rotation.y = Math.atan2(nx, nz);
            signs.push(s);
          }
        }
        break;
      }
    }
  });

  const group = new THREE.Group(), top = new THREE.Group();
  const night = { value: 1 };
  const wallMat = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.03, clippingPlanes: clip }), 1.6, 0.06, 3.3);
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.3, envMapIntensity: 0.9, clippingPlanes: clip });
  glassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (vGlow * (0.05 + 1.12 * uNight) * vec3(1.06,.86,.68) + vec3(.013,.036,.071)*uNight*(.32+pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vGlow, min(1.0, length(vGlow)) * 0.3);');
  };
  const add = (g, mass, mat, shadow) => {
    const m = new THREE.Mesh(mass.gb.build(), mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
  };
  add(group, wall, wallMat, true); add(group, glass, glassMat, false);
  add(top, wallTop, wallMat, true); add(top, glassTop, glassMat, false);
  if (extraTop.n) top.add(extraTop.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, clippingPlanes: clip })));
  if (extra.n) group.add(extra.mesh(wallMat));
  group.add(top, ...signs);
  return { snowSurfaces:[group.children[0],top.children[0]], group, top, dc: dcInfo, cut: CUT, setNight(n) { night.value = n; } };
}

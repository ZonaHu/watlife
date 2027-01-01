import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** flat [x,z,x,z,...] -> [[x,z],...] */
export function unflat(fl) {
  const out = [];
  for (let i = 0; i < fl.length; i += 2) out.push([fl[i], fl[i + 1]]);
  return out;
}

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** How wide a covered link between two buildings is, in metres; 0 for anything else.
 * A link is a raised, narrow piece with open air along both long sides. Its windows look into a corridor, not into rooms. */
export function linkWidth(b, all) {
  if (b.k === 'roof' || b.mh < 2.4 || b.h - b.mh < 2.4) return 0;
  const p = unflat(b.p), side = p.map((a, i) => Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]));
  const half = side.reduce((s, l) => s + l, 0) / 2, w = b.a / half; // for a long strip this is close to its width
  if (!(w < 3.5 || (w < 4 && half > 17) || b.k === 'bridge')) return 0;
  // an upper floor that only sticks out of a facade has the building right behind it
  const y = (b.mh + b.h) / 2, out = signedArea(p) > 0 ? 1.2 : -1.2, longest = Math.max(...side);
  const near = all.filter((q) => q !== b && q.k !== 'roof' && q.mh < y && q.h > y && Math.hypot(q.c[0] - b.c[0], q.c[1] - b.c[1]) < 200).map((q) => unflat(q.p));
  for (let i = 0; i < p.length; i++) {
    if (side[i] < longest * .6) continue;
    const a = p[i], c = p[(i + 1) % p.length], nx = (c[1] - a[1]) / side[i] * out, nz = -(c[0] - a[0]) / side[i] * out;
    let shut = 0;
    for (let k = 1; k < 10; k++) { const x = a[0] + (c[0] - a[0]) * k / 10 + nx, z = a[1] + (c[1] - a[1]) * k / 10 + nz; if (near.some((q) => pointInPoly(x, z, q))) shut++; }
    if (shut > 4) return 0;
  }
  return clamp(w * 1.12, 2, 4.6);
}

export function pointInPoly(x, z, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j], x1 = a[0], z1 = a[1], x2 = b[0], z2 = b[1];
    if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) c = !c;
  }
  return c;
}

function grown(a) {
  const b = new a.constructor(a.length * 2);
  b.set(a);
  return b;
}

/** Accumulates indexed triangles with arbitrary extra attributes. */
export class GeoBuilder {
  // Typed arrays that double when full: the campus has millions of these numbers, and plain arrays of them are slow.
  constructor(extra = {}) {
    this.room = 256;
    this.pos = new Float32Array(this.room * 3);
    this.nor = new Float32Array(this.room * 3);
    this.col = new Float32Array(this.room * 3);
    this.extra = Object.keys(extra).map((k) => ({ k, size: extra[k], a: new Float32Array(this.room * extra[k]) }));
    this.idx = new Uint32Array(1024);
    this.n = this.ni = 0;
  }
  vert(x, y, z, nx, ny, nz, c, ex) {
    if (this.n === this.room) {
      this.room *= 2;
      for (const k of ['pos', 'nor', 'col']) this[k] = grown(this[k]);
      for (const e of this.extra) e.a = grown(e.a);
    }
    const i = this.n * 3, { pos, nor, col, extra } = this;
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
    nor[i] = nx; nor[i + 1] = ny; nor[i + 2] = nz;
    col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
    for (let j = 0; j < extra.length; j++) {
      const { k, size, a } = extra[j], v = ex[k], at = this.n * size;
      for (let m = 0; m < size; m++) a[at + m] = v[m];
    }
    return this.n++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.idx.length) this.idx = grown(this.idx);
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  build() {
    const g = new THREE.BufferGeometry();
    const set = (k, a, size) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, this.n * size), size));
    set('position', this.pos, 3);
    set('normal', this.nor, 3);
    set('color', this.col, 3);
    for (const e of this.extra) set(e.k, e.a, e.size);
    const idx = this.idx.subarray(0, this.ni);
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? idx.slice() : new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Triangulate a polygon (with holes) into a flat y-up surface. */
export function fillPolygon(gb, pts, holes, y, color, ex = {}) {
  const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const hs = (holes || []).map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
  let tris;
  try {
    tris = THREE.ShapeUtils.triangulateShape(contour, hs);
  } catch {
    return;
  }
  const all = contour.concat(...hs);
  const base = gb.n;
  for (const v of all) gb.vert(v.x, y, v.y, 0, 1, 0, color, ex);
  for (const t of tris) gb.tri(base + t[0], base + t[2], base + t[1]);
}

/** Flat ribbon along a polyline with mitred joins. */
export function ribbon(gb, pts, width, y, color, ex = {}, offset = 0) {
  const n = pts.length;
  if (n < 2) return;
  const hw = width / 2;
  const base = gb.n;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let d0x = p[0] - a[0], d0z = p[1] - a[1];
    let d1x = b[0] - p[0], d1z = b[1] - p[1];
    let l0 = Math.hypot(d0x, d0z), l1 = Math.hypot(d1x, d1z);
    if (l0 < 1e-6) { d0x = d1x; d0z = d1z; l0 = l1; }
    if (l1 < 1e-6) { d1x = d0x; d1z = d0z; l1 = l0; }
    if (l0 < 1e-6) { d0x = 1; d0z = 0; l0 = 1; d1x = 1; d1z = 0; l1 = 1; }
    d0x /= l0; d0z /= l0; d1x /= l1; d1z /= l1;
    let nx = -(d0z + d1z), nz = d0x + d1x;
    const nl = Math.hypot(nx, nz);
    if (nl < 1e-6) { nx = -d0z; nz = d0x; } else { nx /= nl; nz /= nl; }
    const cosHalf = Math.max(0.45, nx * -d0z + nz * d0x);
    const m = 1 / cosHalf;
    const cx = p[0] + nx * offset * m, cz = p[1] + nz * offset * m;
    gb.vert(cx + nx * hw * m, y, cz + nz * hw * m, 0, 1, 0, color, ex);
    gb.vert(cx - nx * hw * m, y, cz - nz * hw * m, 0, 1, 0, color, ex);
    if (i > 0) {
      const k = base + i * 2;
      gb.tri(k - 2, k, k - 1);
      gb.tri(k - 1, k, k + 1);
    }
  }
}

/** Arc-length parameterised polyline. */
export class Path {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    this.length = this.cum[this.cum.length - 1];
    this._i = 0;
  }
  /** Writes [x, z, dirX, dirZ] into out. */
  at(s, out) {
    const c = this.cum, p = this.pts;
    s = clamp(s, 0, this.length);
    let i = this._i;
    if (i >= c.length - 1) i = c.length - 2;
    while (i > 0 && c[i] > s) i--;
    while (i < c.length - 2 && c[i + 1] < s) i++;
    this._i = i;
    const seg = c[i + 1] - c[i] || 1;
    const t = (s - c[i]) / seg;
    const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1];
    out[0] = p[i][0] + dx * t;
    out[1] = p[i][1] + dz * t;
    out[2] = dx / seg;
    out[3] = dz / seg;
    return out;
  }
  /** Arc length of the point on the path closest to (x,z). */
  project(x, z) {
    let best = Infinity, bs = 0;
    const p = this.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1];
      const l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - p[i][0]) * dx + (z - p[i][1]) * dz) / l2, 0, 1);
      const px = p[i][0] + dx * t, pz = p[i][1] + dz * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; bs = this.cum[i] + Math.sqrt(l2) * t; }
    }
    return { s: bs, dist: Math.sqrt(best) };
  }
}

const NAMED = { red: '#a8483c', white: '#e8e6e0', grey: '#8f949b', gray: '#8f949b', lightgrey: '#c2c5c9', teal: '#3f8f8f', brown: '#7a5a48' };
export function parseColour(s) {
  if (!s) return null;
  const v = NAMED[s.toLowerCase()] || s;
  try {
    return new THREE.Color(v);
  } catch {
    return null;
  }
}

export function makeLabelTexture(text, sub, opts = {}) {
  const pad = 18, fs = opts.size || 44, fs2 = 22;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `700 ${fs}px "SF Pro Display","PingFang SC","Helvetica Neue",Arial,sans-serif`;
  const font2 = `500 ${fs2}px "PingFang SC","Helvetica Neue",Arial,sans-serif`;
  g.font = font;
  const w1 = g.measureText(text).width;
  g.font = font2;
  const w2 = sub ? g.measureText(sub).width : 0;
  c.width = Math.ceil(Math.max(w1, w2) + pad * 2);
  c.height = Math.ceil(fs + (sub ? fs2 + 8 : 0) + pad * 1.3);
  g.fillStyle = opts.bg || 'rgba(12,16,26,0.82)';
  const r = 14;
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, r);
  g.fill();
  g.strokeStyle = opts.stroke || 'rgba(255,214,120,0.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(1, 1, c.width - 2, c.height - 2, r);
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillStyle = opts.fg || '#ffe9b0';
  g.font = font;
  g.fillText(text, c.width / 2, pad * 0.55);
  if (sub) {
    g.fillStyle = 'rgba(235,240,255,0.78)';
    g.font = font2;
    g.fillText(sub, c.width / 2, pad * 0.55 + fs + 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { tex: t, w: c.width, h: c.height };
}

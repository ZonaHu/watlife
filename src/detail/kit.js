import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const colours = new Map();
export function colour(hex) {
  let c = colours.get(hex);
  if (!c) colours.set(hex, (c = new THREE.Color(hex)));
  return c;
}

function paint(geo, c) {
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

const corners = new Map();
/** The same shape as three's RoundedBoxGeometry without its texture coordinates, which kits drop and which take most of its time. */
export function roundedBox(w, h, d, segments, radius) {
  const n = segments * 2 + 1;
  let t = corners.get(segments);
  if (!t) {
    const p = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed().attributes.position.array;
    t = { side: new Int8Array(p.length), dir: new Float64Array(p.length) };
    const v = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 3) {
      for (let k = 0; k < 3; k++) t.side[i + k] = Math.sign(p[i + k]);
      v.fromArray(p, i);
      v.x -= Math.sign(v.x) * (0.5 / n); v.y -= Math.sign(v.y) * (0.5 / n); v.z -= Math.sign(v.z) * (0.5 / n);
      v.normalize().toArray(t.dir, i);
    }
    corners.set(segments, t);
  }
  radius = Math.min(w / 2, h / 2, d / 2, radius);
  const inner = [w / 2 - radius, h / 2 - radius, d / 2 - radius], pos = new Float32Array(t.dir.length);
  for (let i = 0; i < pos.length; i++) pos[i] = inner[i % 3] * t.side[i] + t.dir[i] * radius;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(t.dir), 3));
  return g;
}

/** Rotation about Y that turns local +z onto the ground direction (dx, dz). */
export function frame(x, y, z, dx, dz, out = new THREE.Matrix4()) {
  return out.makeRotationY(Math.atan2(dx, dz)).setPosition(x, y, z);
}

/**
 * Collects coloured boxes and cylinders and merges them into one vertex-coloured geometry.
 * Coordinates are local; set `kit.frame` (a Matrix4) to place a run of parts in the world.
 */
export class Kit {
  constructor() {
    this.parts = [];
    this.frame = null;
    this.n = 0;
  }
  add(geo, hex, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    // Ride mode grows real foliage where the models use faceted balls.
    if (Kit.foliage && geo.type === 'IcosahedronGeometry') {
      const at = new THREE.Vector3(x, y, z);
      if (this.frame) at.applyMatrix4(this.frame);
      (this.leaves ||= []).push({ at, r: geo.parameters.radius, hex });
      return this;
    }
    _e.set(rx, ry, rz, 'YXZ');
    geo.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _one));
    if (this.frame) geo.applyMatrix4(this.frame);
    geo.deleteAttribute('uv');
    if (geo.index) geo = geo.toNonIndexed();
    this.parts.push(paint(geo, colour(hex)));
    this.n++;
    return this;
  }
  /** Box centred on (x, y, z). */
  box(w, h, d, x, y, z, hex, ry = 0, rx = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, ry, rx, rz);
  }
  /** Box standing on y0. */
  slab(w, h, d, x, y0, z, hex, ry = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y0 + h / 2, z, ry);
  }
  /** Upright cylinder centred on (x, y, z); rx/rz tilt it. */
  cyl(r, h, x, y, z, hex, seg = 8, rx = 0, rz = 0, r2 = r) {
    return this.add(new THREE.CylinderGeometry(r2, r, h, seg), hex, x, y, z, 0, rx, rz);
  }
  /** Straight bar between two local points. */
  bar(ax, ay, az, bx, by, bz, t, hex, round = false) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.001;
    const g = round ? new THREE.CylinderGeometry(t / 2, t / 2, len, 6) : new THREE.BoxGeometry(t, len, t);
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    g.applyMatrix4(_m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _one));
    return this.add(g, hex);
  }
  build() {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.parts);
    this.parts.length = 0;
    g.computeBoundingSphere();
    return g;
  }
  mesh(material, shadows = true) {
    const m = new THREE.Mesh(this.build(), material);
    m.castShadow = m.receiveShadow = shadows;
    if (this.leaves) m.userData.leaves = this.leaves;
    return m;
  }
}
Kit.foliage = false;

/** Canvas texture drawn by `draw(ctx, w, h)`. */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const FONT = '"Helvetica Neue", "Arial", "PingFang SC", sans-serif';

/**
 * A flat sign. `lines` is a list of { t, size, color, weight, align } rows drawn top to bottom.
 * lit: the sign is its own light (LED board, backlit panel).
 */
export function sign(wm, hm, lines, opts = {}) {
  const px = opts.px || 96; // texture pixels per metre
  const W = Math.max(32, Math.round(wm * px)), Hh = Math.max(32, Math.round(hm * px));
  const tex = canvasTex(W, Hh, (ctx) => {
    ctx.fillStyle = opts.bg || '#1b1f24';
    ctx.fillRect(0, 0, W, Hh);
    if (opts.border) { ctx.strokeStyle = opts.border; ctx.lineWidth = Hh * 0.04; ctx.strokeRect(0, 0, W, Hh); }
    if (opts.band) { ctx.fillStyle = opts.band; ctx.fillRect(0, 0, W * (opts.bandW || 0.04), Hh); }
    const total = lines.reduce((s, l) => s + (l.size || 0.3), 0);
    let y = (Hh - total * Hh * 0.92) / 2;
    for (const l of lines) {
      const size = (l.size || 0.3) * Hh * 0.92;
      ctx.font = `${l.weight || 600} ${Math.round(size * 0.78)}px ${FONT}`;
      ctx.fillStyle = l.color || opts.fg || '#f4f5f6';
      ctx.textBaseline = 'middle';
      const align = l.align || opts.align || 'center';
      ctx.textAlign = align;
      const pad = W * (opts.pad ?? 0.06);
      const x = align === 'left' ? pad + (opts.band ? W * 0.04 : 0) : align === 'right' ? W - pad : W / 2;
      let text = l.t;
      // shrink overlong rows instead of clipping them
      const maxW = W - pad * 2;
      const mw = ctx.measureText(text).width;
      if (mw > maxW) ctx.font = `${l.weight || 600} ${Math.round(size * 0.78 * maxW / mw)}px ${FONT}`;
      ctx.fillText(text, x, y + size / 2);
      y += size;
    }
    if (opts.draw) opts.draw(ctx, W, Hh);
  });
  const mat = opts.lit
    ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05 });
  mat.side = opts.double ? THREE.DoubleSide : THREE.FrontSide;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), mat);
  m.userData.lit = !!opts.lit;
  return m;
}

/** Put an object at a local position inside a frame matrix; `ry` turns it about the vertical. */
export function place(obj, frameM, x, y, z, ry = 0) {
  _e.set(0, ry, 0);
  obj.matrixAutoUpdate = false;
  obj.matrix.compose(_p.set(x, y, z), _q.setFromEuler(_e), _one);
  if (frameM) obj.matrix.premultiply(frameM);
  obj.matrixWorldNeedsUpdate = true;
  return obj;
}

export function glassMaterial(tint = '#9fc0cf', opacity = 0.32, clip = null) {
  return new THREE.MeshStandardMaterial({
    color: tint, roughness: 0.06, metalness: 0.55, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: clip,
  });
}

/** Lambert-ish material whose own colour glows by `uniform.value` (lit interiors, figures at night). */
export function glowMaterial(uniform, params = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...params });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = uniform;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  return mat;
}

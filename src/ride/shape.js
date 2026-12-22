// Smooth solids and materials shared by the rider and the bicycle.
import * as THREE from 'three';
import { mergeGeometries } from './solids.js';
import { dress } from './look.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), turn = new THREE.Quaternion(), mid = V(0, 0, 0);

/** Closed outline: `n` 2 is an ellipse, higher is squarer. */
export const outline = (w, d, n = 2, seg = 28) => Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / n; return [Math.sign(c) * Math.abs(c) ** p * w, Math.sign(s) * Math.abs(s) ** p * d]; });

/** Skin over closed outlines, each a list of [x, y, z] of the same length. The ends are closed. */
export function loft(rows) {
  const m = rows[0].length, pos = rows.flat(2), idx = [], n = rows.length;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); }
  for (const [row, out] of [[0, 0], [n - 1, 1]]) { const c = pos.length / 3, r = rows[row]; pos.push(...[0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / m)); for (let j = 0; j < m; j++) { const a = row * m + j, b = row * m + (j + 1) % m; if (out) idx.push(a, c, b); else idx.push(a, b, c); } }
  let vol = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Round bar from a to b, `r` thick at a and `r2` at b. */
export function rod(a, b, r, r2 = r, s = 12) { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r2, r, l, s); g.applyQuaternion(turn.setFromUnitVectors(UP, d.normalize())); mid.addVectors(a, b).multiplyScalar(.5); return g.translate(mid.x, mid.y, mid.z); }
/** Bent pipe through points. */
export const pipe = (pts, r, n = 24, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), n, r, s);
/** Flat webbing through points, `w` wide and `t` thick, lying flat against whatever is at `core(point)`. */
export function strap(pts, w, t, core = (p) => V(0, p.y, 0), n = 30) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
  return loft(Array.from({ length: n + 1 }, (_, i) => { const p = c.getPointAt(i / n), T = c.getTangentAt(i / n), O = p.clone().sub(core(p)); O.addScaledVector(T, -O.dot(T)).normalize(); const S = T.clone().cross(O); return outline(w / 2, t / 2, 5, 12).map(([a, b]) => p.clone().addScaledVector(S, a).addScaledVector(O, b).toArray()); }));
}
/** Solid turned around the x axis: pairs of [radius, x]. */
export const turned = (pairs, s = 32) => new THREE.LatheGeometry(pairs.map(([r, x]) => new THREE.Vector2(r, x)), s).rotateZ(-Math.PI / 2);

/** Collects painted parts and joins them into one mesh. Each part keeps its own colour, roughness and metal. */
export class Parts {
  list = [];
  add(geo, hex, rough = .5, metal = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    if (x || y || z) geo.translate(x, y, z);
    const n = geo.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3), mr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { c.toArray(col, i * 3); mr[i * 2] = rough; mr[i * 2 + 1] = metal; }
    geo.deleteAttribute('uv'); if (!geo.index) geo.setIndex([...Array(n).keys()]); geo.clearGroups?.();
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('mr', new THREE.BufferAttribute(mr, 2)); this.list.push(geo); return this;
  }
  mesh(mat, parent) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.castShadow = m.receiveShadow = true; parent?.add(m); return m; }
}
/** One material for every painted, metal, rubber and leather part. */
export const gear = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.15 }), { key: 'gear', form: true,
  vertexPars: 'attribute vec2 mr; varying vec2 vMr;\n', vertex: 'vMr = mr;', pars: 'varying vec2 vMr;', rough: 'roughnessFactor = vMr.x; metalnessFactor = vMr.y;' });

const FOLDS = `
  varying vec4 vRest; float gH, gK;
  float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 o = vec2(0., 1.);
    return mix(mix(mix(h3(i), h3(i + o.yxx), f.x), mix(h3(i + o.xyx), h3(i + o.yyx), f.x), f.y), mix(mix(h3(i + o.xxy), h3(i + o.yxy), f.x), mix(h3(i + o.xyy), h3(i + 1.), f.x), f.y), f.z); }
  vec3 bumped(vec3 n, float h){ vec3 dx = dFdx(vRw), dy = dFdy(vRw), a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a); return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b)); }`;
/** Cloth with folds. The geometry carries `rest`: the point on the unbent body, and how much it creases there (below 0: ribbed knit). */
export const cloth = (color, rough = .85, extra = {}) => dress(new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }), { key: 'cloth', form: true,
  vertexPars: 'attribute vec4 rest; varying vec4 vRest;\n', vertex: 'vRest = rest;', pars: FOLDS,
  albedo: `{ vec3 q = vRest.xyz; float k = vRest.w, px = length(fwidth(q)); gK = max(k, 0.);
    if (k < 0.) { float rib = sin(atan(q.x, q.z) * 58.); rib *= 1. - smoothstep(.0012, .004, px); gH = rib * .0011; diffuseColor.rgb *= .92 + .10 * rib; }
    else { // long soft drapes that wander, with finer creases across them
      vec3 r = vec3(q.x * .80 + q.z * .60, q.y, q.z * .80 - q.x * .60); vec3 w = r * vec3(7., 13., 7.) + 2.6 * vec3(0., n3(r * 7. + 4.) + r.x * 3., 0.); float a = n3(w + 3.) - .5; a = exp(-a * a * 42.);
      vec3 u = r * vec3(13., 34., 13.) + 3.1 * vec3(n3(r * 15. + 8.), n3(r * 11. + 1.) + r.z * 4., 0.); float b = n3(u + 9.) - .5; b = exp(-b * b * 30.);
      gH = k * (.0060 * a + .0026 * b); diffuseColor.rgb *= mix(1., .90 + .14 * a + .09 * b, min(k, 1.)) * (.985 + .03 * n3(q * 900.)); } }`,
  normal: 'normal = viewN(bumped(normalize(vRn) * (gl_FrontFacing ? 1. : -1.), gH));',
  // fine fibres catch light at grazing angles
  final: '{ float g = pow(1. - abs(dot(normalize(vRn), normalize(vRw - cameraPosition))), 3.5); outgoingLight += diffuseColor.rgb * g * mix(.03, .30, uDay * (1. - uNightK)); }' });
/** Hair: fine streaks from the crown down. */
export const strands = (color) => dress(new THREE.MeshStandardMaterial({ color, roughness: .52 }), { key: 'hair', form: true, vertexPars: 'varying vec3 vC;\n', vertex: 'vC = position;', pars: `varying vec3 vC; float gH; ${FOLDS.slice(FOLDS.indexOf('float h3'))}`,
  albedo: '{ float s = n3(vec3(atan(vC.x, vC.z + .02) * 26., vC.y * 9., 2.)) * .6 + n3(vec3(atan(vC.x, vC.z + .02) * 71., vC.y * 15., 7.)) * .4; gH = s * .0012; diffuseColor.rgb *= .82 + .36 * s; }', normal: 'normal = viewN(bumped(normalize(vRn), gH));' });
/** Give a geometry its unbent coordinates, so folds have somewhere to live. */
export function resting(geo, fold = .5) {
  const p = geo.attributes.position, n = p.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = p.getX(i); a[i * 4 + 1] = p.getY(i); a[i * 4 + 2] = p.getZ(i); a[i * 4 + 3] = typeof fold === 'function' ? fold(p.getX(i), p.getY(i), p.getZ(i)) : fold; }
  geo.deleteAttribute('uv'); geo.setAttribute('rest', new THREE.BufferAttribute(a, 4)); return geo;
}

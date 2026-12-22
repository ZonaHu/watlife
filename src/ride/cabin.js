// Inside the car: everything the driver sees. Sizes in metres, +x is the driver's left, +z is ahead. No real make or badge.
// Daylight and street lamps come in through the four windows, worked out per pixel, so the cabin brightens and darkens as you drive.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from './solids.js';
import { dress } from './look.js';
import { V, loft, outline, pipe, rod } from './shape.js';

const HIDE = '#2a2b2e', TAN = '#6a4a38', WOOD = '#4a3526', ROOF = '#cdc8be', SATIN = '#c3c7cb', INK = '#0a0b0d';
const SOFT = 0, LEATHER = 1, GRAIN = 2, FABRIC = 3, METAL = 4, GLOSS = 5, STRIP = 6, MESH = 7;
export const EYE = V(.36, 1.19, -.20);

// the windows: middle, half width and height, and the two directions along the glass
const slant = (x, y, z) => V(x, y, z).normalize();
const PANES = [
  { c: V(0, 1.150, .790), h: [.665, .410], u: V(1, 0, 0), v: slant(0, .44, -.70) },
  { c: V(.755, 1.150, -.20), h: [.98, .195], u: V(0, 0, 1), v: slant(-.37, .93, 0) },
  { c: V(-.755, 1.150, -.20), h: [.98, .195], u: V(0, 0, 1), v: slant(.37, .93, 0) },
  { c: V(0, 1.185, -1.47), h: [.56, .36], u: V(1, 0, 0), v: slant(0, .38, .62) },
  { c: V(0, 1.400, -.36), h: [.42, .575], u: V(1, 0, 0), v: V(0, 0, 1) },
].map((p) => { const n = p.u.clone().cross(p.v).normalize(); if (n.dot(p.c.clone().sub(V(0, 1.0, -.3))) < 0) n.negate(); return { ...p, n }; });
const vec = (v) => `vec3(${v.toArray().map((k) => k.toFixed(5)).join()})`, list = (key) => `vec3[5](${PANES.map((p) => vec(p[key])).join()})`;

/** How far the ends of the dashboard come round towards the doors. */
const wrap = (x) => .115 * Math.min(1.2, Math.abs(x) / .78) ** 4;
const STRIP_Y = .7965, STRIP_Z = .640, DOOR_X = .7915;

const PARS = `
  uniform mat3 uRot; uniform vec3 uAt, uSunD, uGlow; uniform float uStrip;
  const vec3 WC[5] = ${list('c')}; const vec3 WU[5] = ${list('u')}; const vec3 WV[5] = ${list('v')}; const vec3 WN[5] = ${list('n')};
  const vec2 WH[5] = vec2[5](${PANES.map((p) => `vec2(${p.h.map((k) => k.toFixed(4)).join()})`).join()});
  /** Below 1 inside the glass roof. */
  float hole(vec2 q){ vec2 a = pow(abs(vec2(q.x / .43, (q.y + .36) / .585)), vec2(8.)); return a.x + a.y; }
  /** The world outside in direction r: sky and tree line, or the ground with its lawns and lamp light. */
  vec3 outside(vec3 p, vec3 r, float blur){
    vec3 s = min(textureLod(uSky, vec3(r.x, max(r.y, .012), r.z), blur * 6.).rgb, vec3(2.5)); if (r.y >= 0.) return s;
    float t = min(p.y / max(-r.y, .003), 500.); vec4 cm = campusAt(p.xz + r.xz * t);
    vec3 g = mix(vec3(.145, .145, .15), vec3(.085, .115, .040), smoothstep(.3, .8, cm.r)); g = g * (uSunC * max(uSunD.y, 0.) * 2.2 + textureLod(uSky, vec3(0., 1., 0.), 6.).rgb * .9) + g * vec3(1., .60, .27) * cm.b * 3.1 * uNightK;
    return mix(g, s, smoothstep(60., 420., t)); }`;

const CABIN = `${PARS}
  varying vec3 vP, vQ, vNq; varying vec4 vTag; vec3 gN; float gH;
  float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 o = vec2(0., 1.);
    return mix(mix(mix(h3(i), h3(i + o.yxx), f.x), mix(h3(i + o.xyx), h3(i + o.yyx), f.x), f.y), mix(mix(h3(i + o.xxy), h3(i + o.yxy), f.x), mix(h3(i + o.xyy), h3(i + 1.), f.x), f.y), f.z); }
  bool is(float k){ return abs(vTag.x - k) < .5; }
  vec3 bumpQ(vec3 n, float h){ vec3 dx = dFdx(vQ), dy = dFdy(vQ), a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a); return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b)); }
  /** The part of the view along r that goes out through a window. */
  float through(vec3 p, vec3 r, float s){ float c = 0.; for (int i = 0; i < 5; i++) { float d = dot(r, WN[i]); if (d < .02) continue; float t = dot(WC[i] - p, WN[i]) / d; if (t < 0.) continue; vec3 q = p + r * t - WC[i]; vec2 k = abs(vec2(dot(q, WU[i]), dot(q, WV[i]))) / WH[i]; c = max(c, (1. - smoothstep(1. - s, 1. + s, k.x)) * (1. - smoothstep(1. - s, 1. + s, k.y))); } return c; }`;

/** One material for the whole cabin. Each vertex says what it is made of, how rough, how metallic and how hidden from the light. */
function trim(uniforms, pose = new THREE.Matrix4()) {
  return dress(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'cabin', uniforms: { ...uniforms, uPose: { value: pose } }, pars: CABIN,
    vertexPars: 'attribute vec4 tag; uniform mat4 uPose; varying vec3 vP, vQ, vNq; varying vec4 vTag;\n', vertex: 'vP = position; vTag = tag; vQ = (uPose * vec4(position, 1.)).xyz; vNq = mat3(uPose) * normal;',
    albedo: `{ vec3 q = vP; float px = length(fwidth(q)); gH = 0.;
      if (is(${LEATHER}.)) { float a = n3(q * 620.), b = n3(q * 310. + 7.), k = 1. - smoothstep(.0008, .0030, px); gH = (abs(a - .5) * .7 + abs(b - .5)) * .00052 * k; diffuseColor.rgb *= mix(1., .80 + .55 * (abs(a - .5) + abs(b - .5)), k) * (.90 + .20 * n3(q * 16.)); }
      else if (is(${GRAIN}.)) { // open-pored walnut, the grain running across the car
        bool flat_ = abs(vNq.y) > .6; float along = flat_ ? q.z : q.x + q.z, over = flat_ ? q.x : q.y; vec3 g = vec3(along * 1.6, over * 26., 3.); float warp = n3(g) * 1.6 + n3(vec3(along * 5., over * 60., 9.)) * .5;
        float ring = .5 + .5 * sin(over * 210. + warp * 7.), fine = n3(vec3(along * 14., over * 1300., 5.)), k = 1. - smoothstep(.0009, .0030, px), pore = smoothstep(.66, .82, n3(vec3(along * 60., over * 1500., 1.))) * k;
        diffuseColor.rgb *= mix(.74, 1.24, ring * .55 + warp * .22) * mix(1., .86 + .28 * fine, k) * (1. - .45 * pore); gH = -pore * .00012; }
      else if (is(${FABRIC}.)) { if (q.y > 1.30 && hole(q.xz) < 1.) discard; float k = 1. - smoothstep(.0005, .0013, px); vec2 w = vec2(q.x + q.y * .6, q.z + q.y * .8) * 1500.; float t = sin(w.x) * sin(w.y); diffuseColor.rgb *= 1. + k * .045 * t + .06 * (n3(q * 210.) - .5); gH = t * .00005 * k; }
      else if (is(${METAL}.)) diffuseColor.rgb *= .93 + .14 * n3(vec3(q.x * 20., q.y * 1500., q.z * 1500.));
      else if (is(${MESH}.)) { vec2 w = vec2(q.z, q.y) * 190.; w.x += floor(w.y) * .5; float d = length(fract(w) - .5), k = 1. - smoothstep(.0016, .0045, px); diffuseColor.rgb *= mix(.62, mix(.12, 1., smoothstep(.24, .34, d)), k); }
      else if (is(${SOFT}.)) { float k = 1. - smoothstep(.0008, .0026, px); gH = n3(q * 760.) * .00016 * k; diffuseColor.rgb *= .95 + .10 * n3(q * 40.); } }`,
    rough: 'roughnessFactor = vTag.y; metalnessFactor = vTag.z;',
    normal: 'gN = bumpQ(normalize(vNq) * (gl_FrontFacing ? 1. : -1.), gH); normal = viewN(uRot * gN);',
    final: `{ vec3 E = normalize(vRw - cameraPosition) * uRot, N = gN, R = reflect(E, N); float ro = roughnessFactor, me = metalnessFactor, ao = vTag.w;
      vec3 fill = vec3(0.), room = textureLod(uSky, vec3(0., 1., 0.), 6.).rgb * .11;
      for (int i = 0; i < 5; i++) { vec3 d = WC[i] - vQ; float r2 = dot(d, d), A = WH[i].x * WH[i].y * 4.; vec3 L = d / sqrt(r2), o = uRot * normalize(WN[i] * 1.3 + L * .7);
        float ff = A * max(dot(N, L) * .82 + .18, 0.) * (max(dot(L, WN[i]), 0.) * .85 + .15) / (3.1416 * r2 + A);
        if (i == 4) ff *= .32; vec3 lamp = vec3(1., .60, .27) * campusAt(uAt.xz + o.xz * 3.2).b * uNightK; room += lamp * .035; vec3 sky = min(textureLod(uSky, vec3(o.x, abs(o.y) + .15, o.z), 5.).rgb, vec3(1.6)) * 1.25, land = vec3(.15, .15, .135) * (uSunC * max(uSunD.y, 0.) * 2.6 + sky * .8); fill += (mix(land, sky, smoothstep(-.30, .22, normalize(uRot * L).y)) + lamp * .85) * ff; }
      float cov = through(vQ, R, .05 + ro * .85), nv = max(-dot(E, N), 0.); vec3 F0 = mix(vec3(.04), diffuseColor.rgb, me), F = F0 + (1. - F0) * pow(1. - nv, 5.) * (1. - ro * .8);
      vec3 seen = mix(room * 1.6, outside(vRw, uRot * R, ro) , cov);
      outgoingLight = reflectedLight.directDiffuse + reflectedLight.directSpecular * .5 + (diffuseColor.rgb * (1. - me) * (fill + room) + seen * F * mix(1., .42, ro)) * ao;
      // the light line under the wood, and what it throws on the leather
      float zs = ${STRIP_Z.toFixed(4)} - .115 * pow(min(1.2, abs(vQ.x) / .78), 4.), dash = length(vec2(vQ.y - ${STRIP_Y}, vQ.z - zs)), door = length(vec2(vQ.y - ${STRIP_Y}, abs(vQ.x) - ${DOOR_X})) + 9. * max(0., max(vQ.z - .56, -.95 - vQ.z));
      outgoingLight += diffuseColor.rgb * uGlow * uStrip * (exp(-dash * 26.) * step(abs(vQ.x), .80) + exp(-door * 26.)) * .85;
      if (is(${STRIP}.)) outgoingLight = uGlow * (.30 + 1.5 * uStrip); }` });
}

/** Mirror glass. In the cabin it looks out through the rear window; `door` mirrors see everything behind. */
export function mirrorGlass(uniforms, door) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec3 vRw, vNw; varying vec2 vUv2; void main(){ vUv2 = uv; vec4 w = modelMatrix * vec4(position, 1.); vRw = w.xyz; vNw = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vRw, vNw; varying vec2 vUv2; uniform samplerCube uSky; uniform sampler2D uMap; uniform float uHalf, uNightK; uniform vec3 uSunC;
      vec4 campusAt(vec2 p){ return texture2D(uMap, vec2(p.x + uHalf, uHalf - p.y) / (2. * uHalf)); }
      ${PARS}
      void main(){ vec3 r = reflect(normalize(vRw - cameraPosition), normalize(vNw)); vec3 c = outside(vRw, r, .10);
        ${door ? '' : `vec3 q = r * uRot, p = (vRw - uAt) * uRot; float d = dot(q, WN[3]), t = dot(WC[3] - p, WN[3]) / min(d, -1e-3 + 2. * step(0., d) * max(d, 1e-3)), hole = 0.; if (d > .02) { vec3 h = p + q * t - WC[3]; vec2 k = abs(vec2(dot(h, WU[3]), dot(h, WV[3]))) / WH[3]; hole = (1. - smoothstep(.94, 1., k.x)) * (1. - smoothstep(.90, 1., k.y));
          for (int i = 0; i < 2; i++) { vec2 s = (vec2(dot(h, WU[3]), dot(h, WV[3])) - vec2(i == 0 ? .27 : -.27, -.30)) / vec2(.125, .16); hole *= smoothstep(.96, 1.04, pow(abs(s.x), 3.5) + pow(abs(s.y), 3.5)); } }
        vec3 in_ = textureLod(uSky, vec3(0., 1., 0.), 6.).rgb * mix(.05, .16, smoothstep(-.02, .14, q.y)); c = mix(in_, c * .82, hole);`}
        float e = min(min(vUv2.x, 1. - vUv2.x) * ${door ? '1.8' : '4.'}, min(vUv2.y, 1. - vUv2.y)); c *= mix(1.25, 1., smoothstep(.02, .06, e)) * .92; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

/** A bag of painted pieces that end up as one mesh. */
class Bag {
  list = [];
  add(kind, geo, hex, rough = .6, { metal = 0, ao = 1, at = null, turn = null } = {}) {
    if (turn) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))); if (at) geo.translate(...at);
    const p = geo.attributes.position, n = p.count, c = new THREE.Color(hex), col = new Float32Array(n * 3), tag = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { c.toArray(col, i * 3); tag.set([kind, rough, metal, typeof ao === 'function' ? ao(p.getX(i), p.getY(i), p.getZ(i)) : ao], i * 4); }
    geo.deleteAttribute('uv'); if (!geo.index) geo.setIndex([...Array(n).keys()]); geo.clearGroups?.();
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('tag', new THREE.BufferAttribute(tag, 4)); this.list.push(geo); return this;
  }
  mesh(mat, parent) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.receiveShadow = true; parent.add(m); return m; }
}
/** Surface through a grid of points; `toward` is a point it should face. */
function sheet(rows, toward) {
  const m = rows[0].length, pos = rows.flat(2), idx = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += (toward[0] - p.getX(i)) * n.getX(i) + (toward[1] - p.getY(i)) * n.getY(i) + (toward[2] - p.getZ(i)) * n.getZ(i);
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } return g;
}
/** A closed ring of closed outlines: a steering wheel rim. */
function hoop(rows) {
  const n = rows.length, m = rows[0].length, idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = (i + 1) % n * m + j, d = (i + 1) % n * m + (j + 1) % m; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(idx); g.computeVertexNormals();
  const p = V(0, 0, 0).fromBufferAttribute(g.attributes.position, 0), c = rows[0].reduce((s, q) => s.add(V(...q)), V(0, 0, 0)).multiplyScalar(1 / m), q = V(0, 0, 0).fromBufferAttribute(g.attributes.normal, 0);
  if (p.sub(c).dot(q) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } return g;
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/** Round off a list of points. */
const smoothed = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([a, b]) => V(a, b, 0)), false, 'centripetal').getPoints(n).map((p) => [p.x, p.y]);
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
const tube = (pts, r, n = 60, s = 6) => pipe(pts, r, n, s);

export function buildCabin(parent, uniforms) {
  const all = new Bag(), face = [.2, 1.15, -.4], xs = range(-.80, .80, 72);
  const across = (pts, a = -.80, b = .80, n = 72, deep = 1.17) => sheet(range(a, b, n).map((x) => pts.map(([z, y]) => [x, y, z - wrap(x) * THREE.MathUtils.clamp((deep - z) / .40, 0, 1)])), face);
  const stitch = (path, n, hex = '#c8a27c') => { for (let i = 0; i < n; i++) { const p = path(i / n), q = path((i + .62) / n), d = V(...q).sub(V(...p)), g = new THREE.BoxGeometry(.0013, .0013, d.length()); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize())); all.add(SOFT, g, hex, .8, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2] }); } };

  // ---- dashboard: soft pad, a slot of air vents, a band of wood, a leather knee pad
  all.add(LEATHER, across(smoothed([[1.17, .900], [1.05, .918], [.90, .932], [.78, .940], [.70, .943], [.655, .941], [.634, .933], [.623, .921], [.620, .908], [.626, .897], [.642, .892]], 34)), HIDE, .66);
  stitch((t) => { const x = -.76 + 1.52 * t; return [x, .9425, .672 - wrap(x)]; }, 170);
  all.add(SOFT, across([[.642, .892], [.72, .890], [.72, .861], [.642, .859]]), '#0b0c0e', .7, { ao: .35 });
  for (const y of [.870, .8805]) all.add(SOFT, across([[.652, y + .0014], [.647, y], [.652, y - .0014], [.70, y - .002]]), '#1c1e21', .42, { ao: .8 });
  for (const [a, b] of [[.50, .755], [-.165, .165], [-.755, -.50]]) for (const x of range(a, b, Math.round((b - a) / .030))) all.add(SOFT, box(.0022, .026, .03, .0008), '#1c1e21', .42, { ao: .7, at: [x, .8755, .668 - wrap(x)] });
  for (const y of [.8915, .8595]) all.add(METAL, tube(xs.map((x) => [x, y, .6405 - wrap(x)]), .0017, 90), SATIN, .28, { metal: 1 });
  for (const [a, b] of [[.186, .478], [-.478, -.186]]) all.add(GLOSS, across([[.6415, .890], [.640, .8755], [.6415, .861]], a, b, 14), INK, .12);
  all.add(GRAIN, across(smoothed([[.643, .857], [.6365, .850], [.6335, .830], [.6345, .808], [.6420, .8005]], 12)), WOOD, .34);
  all.add(STRIP, tube(xs.map((x) => [x, STRIP_Y, STRIP_Z - wrap(x)]), .0016, 90), '#ffffff');
  const knee = smoothed([[.645, .7935], [.624, .787], [.609, .768], [.604, .738], [.611, .702], [.634, .668], [.670, .643], [.74, .625]], 26); all.add(LEATHER, across(knee), TAN, .58, { ao: (x, y) => .45 + .55 * THREE.MathUtils.smoothstep(y, .62, .76) });
  stitch((t) => { const x = -.76 + 1.52 * t; return [x, .7805, .6172 - wrap(x)]; }, 170, '#dcc3a4');
  all.add(SOFT, across([[.74, .626], [.77, .52], [.86, .36], [1.0, .26]]), '#17181a', .85, { ao: .30 });
  // glovebox outline, and the panel under the steering column
  for (const [a, b, y] of [[-.70, -.26, .752], [-.70, -.26, .668]]) all.add(SOFT, tube(range(a, b, 20).map((x) => [x, y, (y > .7 ? .6045 : .6335) - wrap(x)]), .0014, 40), '#1b110b', .9, { ao: .3 });
  for (const x of [-.70, -.26]) all.add(SOFT, tube([[x, .752, .6045], [x, .728, .6035], [x, .700, .6115], [x, .668, .6335]].map(([a, y, z]) => [a, y, z - wrap(x)]), .0014, 16), '#1b110b', .9, { ao: .3 });
  all.add(METAL, box(.060, .0055, .006, .0024), SATIN, .26, { metal: 1, at: [-.48, .742, .600 - wrap(-.48)] });

  all.add(SOFT, across([[.665, .905], [.665, .85], [.665, .79], [.70, .76]]), '#0b0c0e', .9, { ao: .25 });
  // ---- one long curved screen
  const lean = .16, skin = (x, y, off = 0) => { const k = Math.max(0, .16 - x) / .38; return [x, y, .622 - .062 * k ** 1.5 + (y - .93) * lean - off]; }, X0 = .572, X1 = -.236, Y0 = .934, Y1 = 1.058;
  { const rim = outline((X0 - X1) / 2, (Y1 - Y0) / 2, 14, 96), mid = [(X0 + X1) / 2, (Y0 + Y1) / 2], ring = (k, off) => rim.map(([a, b]) => skin(mid[0] + a * (1 - k / ((X0 - X1) / 2)), mid[1] + b * (1 - k / ((Y1 - Y0) / 2)), off));
    all.add(GLOSS, sheet([ring(.004, -.013), ring(0, -.010), ring(0, -.002), ring(.0012, 0), ring(.0075, .0004)].map((r) => [...r, r[0]]), face), INK, .10); all.add(METAL, tube([...rim, rim[0]].map(([a, b]) => skin(mid[0] + a * 1.002, mid[1] + b * 1.008, -.005)), .0013, 200, 5), '#8d9298', .3, { metal: 1 }); }
  all.add(GLOSS, sheet(range(X0 - .02, X1 + .02, 40).map((x) => range(Y0 + .006, Y1 - .006, 3).map((y) => skin(x, y, .0006))), face), INK, .10);
  const pane = (a, b, y0, y1, map) => { const n = 26, g = new THREE.BufferGeometry(), pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) for (const v of [0, 1]) { pos.push(...skin(a + (b - a) * i / n, y0 + (y1 - y0) * v, .0022)); uv.push(i / n, v); } for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); parent.add(m); return m; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { g: c.getContext('2d'), w, h, map }; };
  const gauge = canvas(1200, 372), nav = canvas(1200, 372), air = canvas(640, 96);
  const lit = [pane(.560, .180, .9405, 1.0515, gauge.map), pane(.156, -.224, .9405, 1.0515, nav.map)];
  // heating controls, sitting in the wood
  all.add(GLOSS, box(.316, .046, .012, .005), INK, .12, { at: [0, .8295, .6385] }); { const m = new THREE.Mesh(new THREE.PlaneGeometry(.300, .040), new THREE.MeshBasicMaterial({ map: air.map })); m.rotation.y = Math.PI; m.position.set(0, .8295, .6318); parent.add(m); lit.push(m); }
  { const { g, w, h, map } = air; g.fillStyle = '#08090b'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.fillStyle = '#e9edf1'; g.font = '500 44px system-ui'; g.textAlign = 'left'; g.fillText('21.0°', 26, 50); g.textAlign = 'right'; g.fillText('21.0°', w - 26, 50); g.fillStyle = '#8f98a2'; g.font = '500 24px system-ui'; g.textAlign = 'center'; g.fillText('AUTO', 228, 50); g.fillText('A/C', 412, 50); g.fillStyle = '#d9a066'; g.fillRect(208, 74, 40, 4); g.strokeStyle = '#c3cad1'; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(320, 50, 5 + i * 8, -2.4 + i * .3, -.7 - i * .3); g.stroke(); } map.needsUpdate = true; }

  // ---- windscreen edge, wipers, pillars and roof lining
  const roofY = (x, z) => 1.394 - .055 * Math.abs(x / .62) ** 3 - .19 * Math.max(0, -.55 - z) ** 1.7 - .30 * Math.max(0, z - .26) ** 1.5;
  all.add(FABRIC, sheet(range(-.62, .62, 28).map((x) => range(-1.30, .425, 30).map((z) => [x, roofY(x, z), z])), [0, .6, -.4]), ROOF, .95);
  all.add(FABRIC, tube(range(-.61, .61, 18).map((x) => [x, roofY(x, .425) - .006, .432 - .02 * x * x]), .0115, 40, 10), '#8f8a81', .9);
  { const edge = (k) => range(0, 1, 72).map((t) => { const a = t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = (Math.abs(c) ** 8 + Math.abs(s) ** 8) ** (-1 / 8), x = c * r * .43 * k, z = -.36 + s * r * .585 * k; return [x, roofY(x, z), z]; }); all.add(SOFT, tube(edge(1).map(([x, y, z]) => [x, y - .001, z]), .0085, 220, 8), '#77736b', .7);
    all.add(SOFT, sheet(range(-.43, .43, 10).map((x) => [[-.475, 1], [-.466, 0], [-.414, 0], [-.405, 1]].map(([z, up]) => [x, roofY(x, z) - .004 + .012 * up, z])), [0, .6, -.4]), '#8f8a81', .9);
    const g = sheet(range(-.45, .45, 16).map((x) => range(-.96, .24, 16).map((z) => [x, roofY(x, z) + .014, z])), [0, .6, -.4]), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 q; uniform samplerCube uSky; void main(){ vec2 a = pow(abs(vec2(q.x / .43, (q.z + .36) / .585)), vec2(8.)); float edge = smoothstep(.66, .84, a.x + a.y); gl_FragColor = vec4(mix(textureLod(uSky, vec3(0., 1., 0.), 5.).rgb * .06, vec3(.004), edge), mix(.46, 1., edge));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.renderOrder = 6; parent.add(m); }
  for (const s of [-1, 1]) {
    all.add(FABRIC, box(.395, .013, .150, .006), '#aaa499', .95, { at: [s * .345, 1.372, .315], turn: [.20, 0, s * -.03] }); all.add(SOFT, box(.030, .010, .016, .004), '#6f6b64', .6, { at: [s * .155, 1.371, .375] });
    const pillar = (a, b, w, d, hex, n = 10) => { const A = V(...a), B = V(...b), dir = B.clone().sub(A).normalize(), side = V(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), out = dir.clone().cross(side); all.add(FABRIC, loft(range(0, 1, n).map((t) => { const c = A.clone().lerp(B, t).addScaledVector(out, s * -.010 * Math.sin(t * Math.PI)); return outline(w * (1.35 - .35 * Math.min(1, t * 3)), d, 3, 18).map(([p, q]) => c.clone().addScaledVector(side, p).addScaledVector(out, q).toArray()); })), hex, .92); };
    pillar([s * .780, .925, .985], [s * .598, 1.378, .345], .030, .019, '#8f8a81'); pillar([s * .812, .93, -.300], [s * .628, 1.372, -.345], .046, .016, '#8f8a81'); pillar([s * .735, .93, -1.40], [s * .575, 1.345, -1.02], .085, .020, '#8f8a81');
    all.add(FABRIC, tube(range(.40, -1.05, 16).map((z) => [s * (.607 + .008 * Math.sin((z + 1) * 2)), roofY(.6, z) - .010, z]), .0135, 40, 8), '#8f8a81', .9); // above the doors
    all.add(SOFT, tube([[s * .575, 1.352, -.50], [s * .560, 1.328, -.52], [s * .560, 1.328, -.64], [s * .575, 1.352, -.66]], .0065, 20, 8), '#a39e94', .6);
  }
  all.add(SOFT, box(.150, .014, .115, .006), '#3a3b3d', .6, { at: [0, 1.386, .285], turn: [.10, 0, 0] }); for (const x of [-.036, .036]) all.add(GLOSS, box(.048, .006, .040, .003), '#b8b4aa', .3, { at: [x, 1.3775, .285], turn: [.10, 0, 0] });
  all.add(SOFT, sheet(range(-.76, .76, 24).map((x) => [[1.00, .925], [1.09, .938], [1.185, .925]].map(([z, y]) => [x, y - .03 * x * x, z - .10 * x * x])), [0, 3, .5]), '#0c0d0f', .8);
  for (const [x, l] of [[.60, .56], [-.02, .52]]) all.add(SOFT, tube([[x, .949, 1.105], [x - l * .5, .956, 1.080], [x - l, .952, 1.088]], .0042, 20, 5), '#0a0b0c', .6);
  // the printed black edge of the glass, fading out in dots
  { const g = new THREE.BufferGeometry(), n = 32, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= 10; j++) { const u = i / n * 2 - 1, t = j / 10, z = 1.145 + (.418 - 1.145) * t, w = .765 + (.612 - .765) * t; pos.push(u * w, .938 + (1.372 - .938) * (t * 1.10 - .10 * t * t) - .012, z - .055 * u * u * (1 - t * .6)); uv.push(u, t); } for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) { const a = i * 11 + j; idx.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 q; uniform samplerCube uSky; void main(){ float x = (1. - abs(q.x)) * .70, y = min(q.y, 1. - q.y) * .84, e = min(x - .018, y - (q.y > .5 ? .020 : .018)); if (q.y > .5) e = min(e, max(abs(q.x * .7) - .060, y - .062)); vec2 w = vec2(q.x * .70, q.y * .84) / .0044; w.x += mod(floor(w.y), 2.) * .5; float r = .64 * (1. - e / .020), dots = 1. - smoothstep(r - .10, r + .10, length(fract(w) - .5));
        float a = e < 0. ? 1. : e < .020 ? dots : 0.; vec3 sky = textureLod(uSky, vec3(0., 1., 0.), 5.).rgb; float veil = .030 * smoothstep(.55, .0, q.y); gl_FragColor = vec4(mix(sky * .55, vec3(.004), a), max(a, veil + .10 * smoothstep(.86, 1., q.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.renderOrder = 6; parent.add(m); }

  // ---- rear-view mirror, turned so the driver looks out of the back window
  const middle = V(0, 1.306, .452), rear = V(0, 1.302, -1.47), aimAt = (m, at, eye, back) => { const n = eye.clone().sub(at).normalize().add(back.clone().sub(at).normalize()).normalize(); m.position.copy(at); m.lookAt(at.clone().add(n)); return m; };
  const plate = (w, h, n) => { const s = new THREE.Shape(outline(w / 2, h / 2, n, 64).map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  { const holder = aimAt(new THREE.Object3D(), middle, EYE, rear); holder.updateMatrix(); const shell = loft([[.004, .0015, 1], [0, 0, 1], [-.010, 0, 1], [-.022, .010, 1], [-.027, .026, 1]].map(([z, k]) => outline(.124 - k, .0315 - k * .8, 5, 48).map(([a, b]) => [a, b, z]))); shell.applyMatrix4(holder.matrix); all.add(SOFT, shell, '#141517', .45);
    all.add(SOFT, rod(V(0, 1.312, .470), V(0, 1.356, .500), .009, .013), '#141517', .5); all.add(SOFT, box(.085, .020, .075, .009), '#141517', .5, { at: [0, 1.355, .485], turn: [.52, 0, 0] });
    const m = aimAt(new THREE.Mesh(plate(.240, .058, 5), mirrorGlass(uniforms, false)), middle, EYE, rear); m.translateZ(.0046); parent.add(m); }

  // ---- doors
  const along = (pts, s, a, b, n, bulge = () => 0) => sheet(range(a, b, n).map((z) => pts.map(([x, y]) => [s * (x - bulge(z, y)), y, z])), [0, .95, (a + b) / 2]);
  for (const s of [-1, 1]) for (const [a, b] of [[.985, -.285], [-.310, -1.66]]) {
    const front = a > 0, end = front ? .60 : a; // the dashboard meets the door here
    all.add(LEATHER, along(smoothed([[.884, .940], [.862, .953], [.836, .955], [.812, .946], [.800, .925], [.797, .893]], 16), s, a, b, 20), HIDE, .66); all.add(METAL, tube(range(a, b, 14).map((z) => [s * .7955, .8915, z]), .0017, 40), SATIN, .28, { metal: 1 });
    all.add(SOFT, along([[.797, .892], [.800, .875], [.797, .858]], s, a, b, 6), '#1b1c1f', .6); all.add(GRAIN, along(smoothed([[.797, .857], [.7915, .848], [.789, .830], [.790, .810], [.796, .8005]], 10), s, a, b, 10), WOOD, .34);
    all.add(STRIP, tube([[s * (DOOR_X + .0015), STRIP_Y, end], [s * (DOOR_X + .0015), STRIP_Y, b + .02]], .0016, 6), '#ffffff');
    const rest = (z, y) => { const c = front ? .06 : -.78, k = 1 - THREE.MathUtils.smoothstep(Math.abs(z - c), front ? .32 : .22, front ? .44 : .34); return .078 * k * Math.exp(-(((y - .693) / .030) ** 4)); };
    all.add(LEATHER, along(smoothed([[.798, .7935], [.786, .784], [.784, .76], [.786, .73], [.786, .7255]], 14).concat(range(.722, .655, 14).map((y) => [.786, y])), s, a, b, 60, rest), TAN, .58, { ao: (x, y) => .55 + .45 * THREE.MathUtils.smoothstep(y, .60, .78) });
    all.add(SOFT, along([[.786, .655], [.800, .60], [.812, .45], [.800, .30]], s, a, b, 12), '#1b1c1f', .8, { ao: .42 }); stitch((t) => [s * .7835, .7790, a - .03 + (b - a + .06) * t], Math.round((a - b) * 105), '#dcc3a4');
    const hz = front ? .30 : -.52; all.add(METAL, loft(range(0, 1, 12).map((t) => { const k = Math.sin(Math.PI * Math.min(1, t * 1.25)) ** .5; return outline(.0035, .009, 4, 14).map(([p, q]) => [s * (.781 - .014 * k - p), .829 + q, hz - .125 * t]); })), SATIN, .24, { metal: 1 }); all.add(SOFT, box(.004, .034, .150, .002), INK, .5, { at: [s * .7885, .829, hz - .062], ao: .5 });
    if (front) { for (const z of [.245, .205]) all.add(GLOSS, box(.022, .007, .030, .0028), '#1d1f22', .30, { at: [s * .738, .7245, z] }); all.add(METAL, box(.050, .0022, .108, .001), '#7d8288', .32, { metal: 1, at: [s * .738, .7215, .225] });
      all.add(MESH, new THREE.CircleGeometry(.072, 40), '#4a4d52', .5, { ao: .8, at: [s * .797, .545, .560], turn: [0, s * -Math.PI / 2, 0] }); all.add(METAL, new THREE.TorusGeometry(.0735, .0018, 6, 48), SATIN, .3, { metal: 1, ao: .7, at: [s * .797, .545, .560], turn: [0, Math.PI / 2, 0] }); }
  }

  for (const s of [-1, 1]) { all.add(FABRIC, box(.05, .70, .090, .012), '#232427', .92, { at: [s * .826, .60, -.2975], ao: .7 }); all.add(FABRIC, box(.26, .74, .05, .02), '#1b1c1f', .92, { at: [s * .70, .60, -1.66], ao: .4 }); }
  for (const s of [-1, 1]) all.add(FABRIC, loft([.86, .66, .615, .60].map((x, i) => outline(.40 - .03 * i, .40 - .03 * i, 2.4, 28).map(([a, b]) => [s * x, .36 + b, -1.42 + a]))), '#1b1c1f', .92, { ao: .5 });
  // ---- console between the seats
  { const top = (z) => (z > .30 ? .600 + (z - .30) * .42 : .600), sec = (z, w = .122) => [[-w - .012, .30], [-w - .006, top(z) - .05], [-w, top(z) - .012], [-w + .012, top(z)], [w - .012, top(z)], [w, top(z) - .012], [w + .006, top(z) - .05], [w + .012, .30]];
    all.add(LEATHER, sheet([...range(.66, .30, 8), ...range(.25, -.62, 14)].map((z) => sec(z).map(([x, y]) => [x, y, z])), [0, 2, 0]), HIDE, .66, { ao: (x, y, z) => (.35 + .65 * THREE.MathUtils.smoothstep(y, .40, .60)) * (1 - .45 * THREE.MathUtils.smoothstep(z, .42, .62)) });
    all.add(GRAIN, sheet([...range(.56, .30, 8), ...range(.26, .045, 6)].map((z) => range(-.094, .094, 4).map((x) => [x, top(z) + .0022, z])), [0, 3, 0]), WOOD, .34); for (const s of [-1, 1]) all.add(METAL, tube([.56, .43, .30, .17, .045].map((z) => [s * .0955, top(z) + .0022, z]), .0016, 30), SATIN, .28, { metal: 1 });
    for (const z of [.405, .312]) { all.add(METAL, new THREE.TorusGeometry(.0375, .0022, 6, 48), SATIN, .26, { metal: 1, at: [.040, top(z) + .004, z], turn: [Math.PI / 2 - (z > .3 ? .40 : 0), 0, 0] }); all.add(SOFT, new THREE.CircleGeometry(.036, 36), '#08090a', .9, { ao: .25, at: [.040, top(z) + .0036, z], turn: [-Math.PI / 2 - (z > .3 ? .40 : 0), 0, 0] }); }
    all.add(GLOSS, box(.074, .012, .100, .005), INK, .14, { at: [0, .6065, .165] }); all.add(METAL, box(.026, .024, .038, .008), SATIN, .22, { metal: 1, at: [.012, .622, .178], turn: [.25, 0, 0] }); all.add(GLOSS, new THREE.CylinderGeometry(.0155, .0165, .012, 36), '#24272b', .2, { at: [-.052, .610, .092] }); all.add(METAL, new THREE.TorusGeometry(.0165, .0014, 6, 40), SATIN, .22, { metal: 1, at: [-.052, .611, .092], turn: [Math.PI / 2, 0, 0] });
    all.add(LEATHER, loft(range(0, 1, 14).map((t) => { const e = Math.sin(Math.PI * Math.min(.5, Math.min(t, 1 - t) * 6)), z = .010 - .46 * t; return outline(.108 * (.93 + .07 * e), .030 * (.55 + .45 * e), 4.5, 30).map(([a, b]) => [a, .630 + b, z]); })), TAN, .56); for (const s of [-1, 1]) stitch((t) => [s * .078, .6585, -.02 - .40 * t], 44, '#dcc3a4'); }

  // ---- seats: the one beside you, and the bench behind
  const cushion = (rows, hex = TAN, kind = LEATHER) => all.add(kind, loft(rows), hex, .58, { ao: (x, y) => .40 + .60 * THREE.MathUtils.smoothstep(y, .42, .85) });
  const slab = (cx, w, path, thick, sq = 3.4) => path.map(([y, z, k = 1, tilt = .22]) => outline(w * k, thick * k, sq, 30).map(([a, b]) => [cx + a, y - b * Math.sin(tilt), z + b * Math.cos(tilt)]));
  for (const [cx, w, z0, y0] of [[-.36, .245, -.56, .60], [.27, .285, -1.21, .60], [-.27, .285, -1.21, .60]]) {
    cushion(slab(cx, w, [[y0 - .06, z0 + .02, .90], [y0 - .02, z0 + .012, .98], [y0 + .14, z0 - .03, 1], [y0 + .32, z0 - .075, .97], [y0 + .43, z0 - .105, .86], [y0 + .475, z0 - .115, .62]], .062));
    for (const s of [-1, 1]) cushion(slab(cx + s * w * .80, .046, [[y0 - .04, z0 + .055, .8], [y0 + .06, z0 + .042, 1], [y0 + .22, z0 + .002, 1], [y0 + .36, z0 - .050, .8], [y0 + .40, z0 - .065, .45]], .050, 2.4));
    cushion(slab(cx, .125, [[y0 + .515, z0 - .105, .82], [y0 + .535, z0 - .108, .97], [y0 + .60, z0 - .118, 1], [y0 + .665, z0 - .128, .95], [y0 + .69, z0 - .132, .72]], .046, 3.2)); for (const s of [-1, 1]) all.add(METAL, rod(V(cx + s * .045, y0 + .45, z0 - .11), V(cx + s * .045, y0 + .53, z0 - .11), .006), SATIN, .25, { metal: 1 });
    const front = z0 + .52; cushion(range(0, 1, 10).map((t) => { const z = z0 + .02 + (front - z0) * t, e = Math.sin(Math.PI / 2 * Math.min(1, (1 - t) * 5)) ** .6; return outline(w * (.94 + .06 * e), .075 * (.35 + .65 * e), 3.6, 30).map(([a, b]) => [cx + a, y0 - .125 + .035 * t + b, z]); })); }
  all.add(FABRIC, sheet(range(-.82, .82, 4).map((x) => range(-1.4, 1.0, 6).map((z) => [x, .275, z])), [0, 2, 0]), '#1a1b1d', .95, { ao: .3 });
  all.add(FABRIC, sheet(range(-.68, .68, 8).map((x) => [[-1.28, .985], [-1.62, .995], [-1.80, .985]].map(([z, y]) => [x, y, z])), [0, 3, 0]), '#2a2b2d', .95); // shelf under the rear window

  // ---- steering wheel
  const steer = new THREE.Group(), rim = new THREE.Group(), pose = new THREE.Matrix4(), hold = new Bag(); steer.position.set(.36, .930, .415); steer.rotation.x = .40; steer.add(rim); parent.add(steer);
  { const R = .180, ringAt = (a) => { const s = Math.sin(a), low = Math.max(0, -s - .80) / .20; return V(Math.cos(a) * R, s * R * (1 - .055 * low ** 1.4), 0); }, thumb = (a) => Math.exp(-(((a - .42) / .20) ** 2)) + Math.exp(-(((a - Math.PI + .42) / .20) ** 2)), N = 120;
    const rows = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, p = ringAt(a), out = p.clone().normalize(), t = thumb(a), w = .0148 + .0022 * t, d = .0172 + .0016 * t; return outline(w, d, 2.3, 18).map(([u, v]) => p.clone().addScaledVector(out, u - .0012 * t).add(V(0, 0, v)).toArray()); }); hold.add(LEATHER, hoop(rows), '#1d1e21', .52);
    for (let i = 0; i < 150; i++) { const a = i / 150 * Math.PI * 2, p = ringAt(a), q = ringAt(a + .026), k = 1 - .0140 / R, d = q.clone().sub(p), g = new THREE.BoxGeometry(d.length(), .0013, .0050); g.rotateZ(Math.atan2(d.y, d.x)); hold.add(SOFT, g, '#b98a62', .8, { at: [p.x * k, p.y * k, -.0062] }); }
    const pad = (k, z, y = 0) => outline(.066 * k, .046 * k, 3.6, 44).map(([a, b]) => [a * (1 + .10 * b / .046), b - .008 + y, z]); hold.add(LEATHER, loft([pad(.98, .030), pad(1, .004), pad(1, -.006), pad(.955, -.0145), pad(.80, -.0195), pad(.45, -.0220), pad(.12, -.0225)]), HIDE, .60);
    hold.add(METAL, new THREE.TorusGeometry(.0165, .0011, 6, 48), SATIN, .22, { metal: 1, at: [0, -.006, -.0228] });
    for (const s of [-1, 1]) { // spokes: a satin frame around a black switch panel
      const row = (t, grow, z) => { const x = .058 + .110 * t, h = (.0245 - .0060 * Math.sin(Math.PI * Math.min(1, t * 1.1))) + grow; return [[s * x, h - .006 - .004 * t, z], [s * x, -h - .006 + .002 * t, z]]; }, band = (g, z, z2) => range(0, 1, 12).map((t) => { const [a, b] = row(t, g, z), [c, d] = row(t, g, z2); return [c, a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z - .0018], b, d]; });
      hold.add(METAL, sheet(band(.0022, -.0050, .010), [0, 0, -9]), '#9aa0a6', .30, { metal: 1 }); hold.add(GLOSS, sheet(band(-.0026, -.0076, -.004), [0, 0, -9]), INK, .20);
      for (const [x, y, w, h] of [[.092, .0055, .030, .0125], [.092, -.0165, .030, .0125], [.126, -.0055, .020, .030]]) hold.add(SOFT, box(w, h, .0040, .0018), '#24262a', .42, { at: [s * x, y, -.0098] }); for (const [x, y, w, h] of [[.092, .0055, .009, .0014], [.092, -.0165, .009, .0014], [.092, -.0165, .0014, .009], [.126, .0015, .007, .0014], [.126, -.0125, .007, .0014]]) hold.add(SOFT, box(w, h, .0008, .0003), '#d5dade', .6, { at: [s * x, y, -.0122] }); }
    { const leg = (z) => range(0, 1, 8).map((t) => { const y = -.050 - .112 * t, w = .0215 - .0045 * t; return [[-w, y, z + .012], [-w, y, z], [0, y, z - .0016], [w, y, z], [w, y, z + .012]]; }); hold.add(METAL, sheet(leg(-.0045), [0, 0, -9]), '#9aa0a6', .30, { metal: 1 }); hold.add(GLOSS, box(.020, .082, .004, .0018), INK, .2, { at: [0, -.106, -.0060] }); } }
  // column and its two levers
  { const c = V(.36, .930, .415), back = V(0, -.39, .92).normalize(), up = V(0, .92, .39); all.add(SOFT, loft([.030, .06, .13, .24].map((d, i) => outline(.052 + .008 * i, .046 + .008 * i, 3, 28).map(([a, b]) => c.clone().addScaledVector(back, d).addScaledVector(up, b - .010).add(V(a, 0, 0)).toArray()))), '#191a1d', .7, { ao: .6 });
    for (const s of [-1, 1]) { const a = c.clone().addScaledVector(back, .055).add(V(s * .045, .008, 0)), b = a.clone().add(V(s * .110, .016, -.012)); all.add(SOFT, rod(a, b, .0062, .0078), '#1b1c1f', .5); all.add(METAL, rod(b, b.clone().add(V(s * .012, .002, -.001)), .0082), SATIN, .28, { metal: 1 }); } }

  const shell = trim(uniforms), grip = trim(uniforms, pose); all.mesh(shell, parent); hold.mesh(grip, rim);

  // Unseen panels that keep the sun out everywhere but at the windows.
  { const list = [], put = (w, h, d, x, y, z, rx = 0, rz = 0) => list.push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z)); put(1.30, .03, 1.52, 0, 1.425, -.36); put(1.7, .03, .95, 0, .915, 1.62); put(1.5, .03, .7, 0, 1.0, -1.95); put(1.8, .03, 3.6, 0, .24, 0);
    for (const s of [-1, 1]) { put(.03, .72, 3.9, s * .90, .60, -.1); for (const [z, w] of [[-.32, .10], [-1.16, .16]]) put(.04, .50, w, s * .725, 1.17, z, 0, s * .38); list.push(rod(V(s * .80, .92, 1.05), V(s * .61, 1.40, .36), .035)); }
    const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.castShadow = true; m.frustumCulled = false; parent.add(m); }
  return { gauge, nav, lit, turn(a) { rim.rotation.z = a; steer.updateMatrix(); rim.updateMatrix(); pose.multiplyMatrices(steer.matrix, rim.matrix); }, aimAt, plate };
}

// A modern saloon car, shaped as two smooth shells. Windows, lamps and panel gaps are drawn by the material,
// so the edges stay sharp up close and the mesh stays light enough for all the traffic. No real make or badge.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from './solids.js';
import { dress } from './look.js';

const AXLES = [1.40, -1.36], TRACK = .80, WHEEL = .335, ARCH = .385;
/** Smooth curve through [z, value] pairs. */
const curve = (pairs) => (z) => {
  let i = 0; while (i < pairs.length - 2 && z > pairs[i + 1][0]) i++;
  const [x0, a] = pairs[i], [x1, b] = pairs[i + 1], h = x1 - x0, t = Math.min(1, Math.max(0, (z - x0) / h));
  const m = (j) => (j <= 0 || j >= pairs.length - 1 ? 0 : (pairs[j + 1][1] - pairs[j - 1][1]) / (pairs[j + 1][0] - pairs[j - 1][0])), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * b + (t3 - t2) * h * m(i + 1);
};
const DECK = curve([[-2.27, .93], [-2.20, 1.015], [-2.1, 1.035], [-1.7, 1.03], [-.9, .985], [.4, .95], [1.1, .93], [1.65, .86], [2.08, .755], [2.22, .68], [2.27, .60]]);
const SILL = curve([[-2.27, .40], [-2.18, .33], [-1.75, .25], [-1.0, .2], [1.0, .2], [1.7, .22], [2.18, .24], [2.27, .32]]);
const HALF = curve([[-2.27, .77], [-2.20, .825], [-2.05, .865], [-1.4, .915], [-.3, .900], [.6, .900], [1.4, .912], [1.95, .85], [2.18, .74], [2.27, .62]]);
const ROOF = curve([[-1.86, 1.0], [-1.45, 1.22], [-1.0, 1.375], [-.45, 1.435], [.1, 1.43], [.42, 1.36], [.85, 1.13], [1.2, .92]]);
const CABIN = curve([[-1.86, .60], [-1.3, .74], [-.4, .80], [.4, .79], [1.2, .72]]);

/** Skin over cross-sections. `ring(z)` returns the right half from the bottom to the middle of the top. */
function skin(z0, z1, n, ring, ends) {
  const pos = [], idx = [], m = ring(0).length * 2 - 1;
  const put = (z) => { const r = ring(z); for (const [x, y] of r) pos.push(-x, y, z); for (let i = r.length - 2; i >= 0; i--) pos.push(r[i][0], r[i][1], z); };
  for (let i = 0; i <= n; i++) { const t = i / n; put(z0 + (z1 - z0) * (t - Math.sin(t * Math.PI * 2) / (Math.PI * 2) * .75)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  if (ends) for (const [row, flip] of [[0, false], [n, true]]) for (let j = 0; j < (m - 1) / 2; j++) { const a = row * m + j, b = a + 1, c = row * m + m - 1 - j, d = c - 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function shell(rows) {
  const lower = skin(-2.27, 2.27, rows, (z) => {
    const w = HALF(z), b = SILL(z), t = DECK(z), h = t - b;
    return [[0, b], [w * .86, b], [w * .955, b + h * .06], [w * .985, b + h * .20], [w * .992, b + h * .40], [w * 1.0, b + h * .60], [w * .995, b + h * .76], [w * .975, b + h * .855], [w * .935, b + h * .925], [w * .885, b + h * .968], [w * .80, b + h * .99], [w * .5, t + .012], [0, t + .02]];
  }, true);
  const upper = skin(-1.86, 1.2, Math.round(rows * .85), (z) => {
    const w = CABIN(z), y0 = DECK(z) - .05, y1 = Math.max(y0 + .01, ROOF(z)), h = y1 - y0, lean = h * .40;
    return [0, .2, .4, .6, .78, .88, .94].map((f) => [w - lean * f, y0 + h * f]).concat([[w - lean - .035, y0 + h * .985], [(w - lean) * .7, y1 + .008], [(w - lean) * .35, y1 + .017], [0, y1 + .02]]);
  });
  // dark tubs behind the wheel openings
  const wells = AXLES.flatMap((z) => [-1, 1].map((s) => {
    const n = 20, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, y = Math.max(.215, WHEEL + Math.sin(a) * ARCH * 1.01), q = z + Math.cos(a) * ARCH * 1.01; pos.push(s * .93, y, q, s * .56, y, q); }
    pos.push(s * .56, WHEEL, z); for (let i = 0; i < n; i++) { if (pos[i * 6 + 1] <= .215 && pos[i * 6 + 7] <= .215) continue; const a = i * 2, f = [a, a + 2, a + 1, a + 1, a + 2, a + 3, a + 1, a + 3, n * 2 + 2]; for (let k = 0; k < 9; k += 3) idx.push(...(s < 0 ? [f[k], f[k + 1], f[k + 2]] : [f[k], f[k + 2], f[k + 1]])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }));
  const mark = (g, v) => { const a = new Float32Array(g.attributes.position.count).fill(v); g.setAttribute('part', new THREE.BufferAttribute(a, 1)); return g; };
  return mergeGeometries([mark(lower, 0), mark(upper, 1), ...wells.map((g) => mark(g, 2))]);
}

/** Bodywork: `own` is the car you ride in, seen from the inside too. */
export function carPaint({ own = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .26, metalness: .25, envMapIntensity: 1.1 });
  return dress(m, {
    key: 'carpaint' + (own ? '-own' : ''), form: true, uniforms: { uBrake: { value: 0 }, uInside: { value: 0 } },
    vertexPars: 'attribute float part; varying vec3 vC; varying float vPart;\n', vertex: 'vC = position; vPart = part;',
    pars: `varying vec3 vC; varying float vPart; uniform float uBrake, uInside; float cGlass, cDark, cLamp, cTail, cWarm, cCell;
      float soft(float e, float x){ float w = max(fwidth(x), 1e-4); return smoothstep(e - w, e + w, x); }
      float band(float a, float b, float x){ return soft(a, x) * (1. - soft(b, x)); }
      float line(float at, float half_, float x){ float w = max(fwidth(x), 1e-4); return 1. - smoothstep(half_, half_ + w, abs(x - at)); }`,
    albedo: `{ float X = abs(vC.x), Y = vC.y, Z = vC.z; cGlass = cDark = cLamp = cTail = cWarm = 0.; cCell = 1.;
      vec3 cn = normalize(cross(dFdx(vRw), dFdy(vRw))); float side = step(abs(cn.y), .80);
      if (vPart > 1.5) cDark = 1.;
      else if (vPart > .5) {
        // side windows follow the roof; front and rear screens fill the space between the pillars
        float roof = Z < -.45 ? mix(1.375, 1.435, smoothstep(-1., -.45, Z)) - .55 * max(0., -1. - Z) : 1.435 - 1.02 * max(0., Z - .22), halfW = .80 - .40 * (Y - .93);
        float onSide = soft(.0, X - (halfW - .075));
        float win = band(.975, roof - .075, Y) * band(-1.28 + (Y - .97) * .55, .74 - (Y - .97) * 1.02, Z) * onSide * (1. - line(-.30, .028, Z)) * (1. - line(-1.06, .012, Z));
        float screen = (1. - soft(.0, X - (halfW - .085))) * (band(.40, 1.14, Z) + band(-1.82, -1.10, Z));
        cGlass = max(win, screen); float rim = band(.955, roof - .055, Y) * band(-1.33 + (Y - .97) * .55, .79 - (Y - .97) * 1.02, Z) * onSide;
        cDark = max(0., rim - cGlass);
        float third = band(-1.225, -1.195, Z) * (1. - soft(.17, X)); cTail = third * step(.5, uBrake); cGlass *= 1. - cTail; // high brake lamp
        float wiper = line(.0, .004, (Y - .985) - (vC.x + .02) * .10) * band(-.30, .26, vC.x) * step(Z, -1.); cDark = max(cDark, wiper);
        if (uInside > .5 && cGlass > .5) discard;
      } else {
        if (uInside > .5 && vRn.y > -.5 && X < .84 && Z > -1.75 && Z < 1.02) discard;
        float gap = 0., lowS = band(.30, .955, Y) * step(.6, X);
        gap = max(gap, line(.86, .004, Z) * lowS); gap = max(gap, line(-.30, .004, Z) * lowS); gap = max(gap, line(-1.12 - .10 * smoothstep(.75, .45, Y), .004, Z) * band(.5, .96, Y) * step(.6, X));
        gap = max(gap, line(.30, .004, Y) * band(-.95, .95, Z) * step(.6, X)); gap = max(gap, line(1.16, .004, Z) * step(X, .72) * step(.85, Y)); gap = max(gap, line(.735, .004, X) * step(1.16, Z) * step(.7, Y) * step(Z, 2.));
        float hd = band(.775, .80, Y) * (band(-.16, .0, Z - .02) + band(-.88, -.72, Z)) * step(.6, X); // door handles
        float arch = 0.; for (int i = 0; i < 2; i++) { vec2 q = vec2(Z - (i == 0 ? ${AXLES[0]} : ${AXLES[1]}), Y - ${WHEEL}); float d = length(q); if (d < ${ARCH} && X > .55) discard; arch = max(arch, 1. - soft(${(ARCH + .014).toFixed(3)}, d)); }
        cDark = max(max(gap * .9, arch * step(.55, X)), 1. - soft(.255, Y));
        float nose = step(1.85, Z), tail = step(Z, -1.85);
        float grille = nose * band(.33, .47, Y) * (1. - soft(.56, X)); cDark = max(cDark, grille * (.75 + .25 * step(.5, fract(Y * 42.))));
        cLamp = nose * band(.60 + .05 * (X - .3), .685 + .07 * (X - .3), Y) * band(.40, .80, X); cDark = max(cDark, nose * band(.585 + .05 * (X - .3), .70 + .07 * (X - .3), Y) * band(.375, .83, X) - cLamp);
        cTail = tail * max(band(.852, .872, Y), band(.815, .895, Y) * step(.50, X)); cWarm = tail * band(.455, .475, Y) * band(.52, .72, X); cDark = max(cDark, tail * max(1. - soft(.44, Y), band(.80, .91, Y) * (1. - cTail) * .9)); cDark = max(cDark, tail * line(.94, .003, Y));
        // inside the lamps: a light bar over two round lenses in front, upright cells behind
        { float d = min(length(vec2(X - .50, Y - .640)), length(vec2(X - .635, Y - .648))); float lens = 1. - soft(.026, d), bar = band(.655 + .07 * (X - .3), .690 + .07 * (X - .3), Y); cCell = mix(1., max(max(lens, bar), .10), cLamp); cCell = mix(cCell, .45 + .55 * band(.18, .82, fract(X * 30.)) * band(.826, .884, Y), cTail * step(.50, X)); }
        float plate = max(nose * band(.40, .50, Y) * (1. - soft(.16, X)), tail * band(.56, .68, Y) * (1. - soft(.17, X)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62), plate); cDark *= 1. - plate; diffuseColor.rgb *= 1. - .35 * hd;
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .013, .015), clamp(cDark, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010, .013, .015), cGlass);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .78, .8) * cCell, cLamp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.32, .008, .006), max(cTail, cWarm)); }`,
    normal: `if (vPart < .5) { // a crease under the windows and a scooped lower door
      float k = step(.6, abs(vC.x)) * smoothstep(-1.95, -1.6, vC.z) * smoothstep(1.95, 1.6, vC.z), y = vC.y - .012 * vC.z, up = .55 * k * (smoothstep(.845, .822, y) * smoothstep(.70, .822, y) - .75 * smoothstep(.40, .47, y) * smoothstep(.60, .47, y)); vec3 n = normalize(vRn); n.y -= up * .62; normal = viewN(n); }`,
    rough: 'roughnessFactor = mix(mix(roughnessFactor, .75, clamp(cDark, 0., 1.)), .045, max(cGlass, max(cLamp, cTail))); metalnessFactor = mix(metalnessFactor, 0., max(max(cDark, cGlass), max(cLamp, cTail)));',
    final: `{ vec3 V = normalize(vRw - cameraPosition), gn = normalize(vRn), R = reflect(V, gn); float F = pow(1. - clamp(-dot(V, gn), 0., 1.), 5.);
      vec3 sk = textureCube(uSky, vec3(R.x, abs(R.y) + .02, R.z), 2.2 * uNightK).rgb; outgoingLight = mix(outgoingLight, sk * (R.y > 0. ? 1. : .35), cGlass * (.16 + .75 * F)); outgoingLight += sk * F * .45 * (1. - cGlass) * (1. - cDark) * step(0., R.y);
      float on = smoothstep(.2, .9, uNightK); { float back = smoothstep(-1.5, -2.1, vC.z) * on; outgoingLight -= reflectedLight.directSpecular * back * .94; outgoingLight += diffuseColor.rgb * back * (vec3(1., .07, .03) * (.38 + .8 * uBrake) * exp(-abs(vC.y - .855) * 9.) + vec3(1., .93, .82) * .85 * exp(-length(vec2(vC.x * .8, vC.y - .66)) * 7.)); }
      outgoingLight += cLamp * cCell * vec3(1., .95, .86) * (.35 + 5.5 * on) + cTail * cCell * vec3(1., .045, .02) * (.10 + 1.5 * on + 2.8 * uBrake) + cWarm * vec3(1., .05, .03) * .5 * on; }`,
  });
}

const wheelParts = () => {
  const paintAll = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const tyre = new THREE.LatheGeometry([[.205, -.10], [.30, -.11], [.327, -.085], [WHEEL, -.05], [WHEEL, .05], [.327, .085], [.30, .11], [.205, .10]].map(([r, y]) => new THREE.Vector2(r, y)), 30).rotateZ(Math.PI / 2);
  const parts = [paintAll(tyre, '#101113'), paintAll(new THREE.CylinderGeometry(.205, .205, .12, 24).rotateZ(Math.PI / 2), '#1b1d20')];
  for (const s of [-1, 1]) {
    parts.push(paintAll(new THREE.TorusGeometry(.212, .011, 6, 32).rotateY(Math.PI / 2).translate(s * .092, 0, 0), '#c9cdd2'), paintAll(new THREE.CylinderGeometry(.036, .036, .02, 14).rotateZ(Math.PI / 2).translate(s * .088, 0, 0), '#aeb3b9'), paintAll(new THREE.CylinderGeometry(.150, .150, .012, 28).rotateZ(Math.PI / 2).translate(s * .062, 0, 0), '#777d84'), paintAll(new THREE.CylinderGeometry(.075, .075, .016, 18).rotateZ(Math.PI / 2).translate(s * .064, 0, 0), '#2a2d31'));
    for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * Math.PI * 2; parts.push(paintAll(new THREE.CylinderGeometry(.006, .006, .012, 6).rotateZ(Math.PI / 2).translate(s * .100, Math.cos(a) * .024, Math.sin(a) * .024), '#50555b')); }
    for (let i = 0; i < 5; i++) for (const o of [-.09, .09]) parts.push(paintAll(new THREE.BoxGeometry(.02, .19, .026).rotateX(o * .8).translate(s * .082, .115, o * .16).rotateX(i / 5 * Math.PI * 2), '#b9bec4'));
  }
  return mergeGeometries(parts);
};
/** A passing or parked car: bodywork, and its four wheels in one piece. */
export function trafficCar(rows, fine = true) {
  const plain = () => { const g = new THREE.CylinderGeometry(WHEEL, WHEEL, .2, 10).rotateZ(Math.PI / 2), n = g.attributes.position.count, a = new Float32Array(n * 3).fill(.012); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const wheel = fine ? wheelParts() : plain(), wheels = [];
  for (const z of AXLES) for (const s of [-1, 1]) wheels.push(wheel.clone().translate(s * TRACK, WHEEL, z));
  return { body: shell(rows), wheels: mergeGeometries(wheels) };
}

/** Full car parks: detailed cars close by, lighter ones further out, and the original boxes beyond. */
export function parkingView(group, body, cab, wheelMat, low) {
  const all = body.instanceMatrix.array.slice(), n = body.count, rings = [[low ? 22 : 45, trafficCar(low ? 20 : 36)], [low ? 90 : 230, trafficCar(low ? 10 : 14, false)]].map(([reach, car]) => {
    const max = Math.min(n, 1400), make = (g, m) => { const o = new THREE.InstancedMesh(g, m, max); o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    const b = make(car.body, body.material), w = make(car.wheels, wheelMat); b.setColorAt(0, new THREE.Color()); return { reach, b, w, max };
  });
  const far = body.clone(); far.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .4 }); body.visible = false; group.add(far);
  const m = new THREE.Matrix4(), c = new THREE.Color(), none = new THREE.Matrix4().makeScale(0, 0, 0); let px = 1e9, pz = 1e9;
  return (x, z) => {
    if (Math.hypot(x - px, z - pz) < 5) return;
    px = x; pz = z; for (const r of rings) r.b.count = r.w.count = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(all[i * 16 + 12] - x, all[i * 16 + 14] - z), r = rings.find((q) => d < q.reach && q.b.count < q.max); m.fromArray(all, i * 16);
      far.setMatrixAt(i, r ? none : m); cab.setMatrixAt(i, r ? none : m); if (!r) continue;
      const k = r.b.count++; r.w.count++; r.b.setMatrixAt(k, m); r.w.setMatrixAt(k, m); body.getColorAt(i, c); r.b.setColorAt(k, c);
    }
    for (const o of [far, cab, ...rings.flatMap((r) => [r.b, r.w])]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor && o !== far) o.instanceColor.needsUpdate = true; }
  };
}

/** The car of the street view: turning wheels, brake lamps, and a dashboard for the view from the driver's seat. */
export function buildCar(scene, hex = '#93a5ae') {
  const root = new THREE.Group(), tilt = new THREE.Group(), cabin = new THREE.Group(); root.name = 'own-car'; root.add(tilt); scene.add(root); tilt.add(cabin);
  const paint = carPaint({ own: true }); paint.color.set(hex); let live = null;
  const before = paint.onBeforeCompile; paint.onBeforeCompile = function (sh, r) { before.call(this, sh, r); live = sh.uniforms; };
  const mat = (color, rough, metal = 0, extra = {}) => dress(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }), { key: 'plain', dim: .30 });
  const body = new THREE.Mesh(shell(56), paint); body.castShadow = body.receiveShadow = true; tilt.add(body);
  const alloy = mat('#ffffff', .38, .55, { vertexColors: true }), black = mat('#15171a', .72), grain = mat('#22252a', .88), chrome = mat('#b9bfc6', .22, .9);
  const wheel = wheelParts(), wheels = AXLES.flatMap((z) => [-1, 1].map((s) => { const hub = new THREE.Group(), w = new THREE.Mesh(wheel, alloy); hub.position.set(s * TRACK, WHEEL, z); w.castShadow = true; hub.add(w); root.add(hub); return { hub, w, front: z > 0 }; }));
  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0, to = cabin) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, r);
  const coat = dress(new THREE.MeshStandardMaterial({ color: hex, roughness: .26, metalness: .25 }), { key: 'plain', form: true });
  for (const s of [-1, 1]) {
    const cap = new THREE.SphereGeometry(1, 26, 18); { const p = cap.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = (Math.abs(x) ** 3 + Math.abs(y) ** 3 + Math.abs(z) ** 3) ** (-1 / 3); p.setXYZ(i, x * q * .108, y * q * .066 * (1 - .10 * x * s), Math.max(-.034, z * q * .068)); } cap.computeVertexNormals(); }
    add(cap, coat, s * .995, 1.005, .60, 0, s * -.12, 0, tilt).castShadow = true; add(new RoundedBoxGeometry(.182, .100, .004, 3, .002), chrome, s * .990, 1.005, .5615, 0, s * -.12, 0, tilt); add(box(.10, .024, .045, .010), black, s * .885, .955, .615, 0, 0, s * .35, tilt);
    for (const z of [-.80, .06]) add(box(.016, .026, .165, .008), coat, s * .898, .790, z - .02, 0, 0, 0, tilt); // door handles
  }
  add(new THREE.CapsuleGeometry(.018, .10, 4, 12).scale(.8, 1, 1.4).rotateX(-1.12), coat, 0, 1.388, -1.06, 0, 0, 0, tilt); for (const x of [-.36, -.12, .12, .36]) add(box(.012, .07, .08, .004), black, x, .385, -2.222, 0, 0, 0, tilt); // roof aerial, rear diffuser
  { const c = document.createElement('canvas'); c.width = 512; c.height = 184; const g = c.getContext('2d'); g.fillStyle = '#eef0f1'; g.fillRect(0, 0, 512, 184); g.strokeStyle = '#27466f'; g.lineWidth = 7; g.strokeRect(9, 9, 494, 166); g.fillStyle = '#1d3f73'; g.font = '700 104px "DIN Alternate", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WATLIFE', 256, 98, 440); // a plate that belongs to nobody
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const plate = dress(new THREE.MeshStandardMaterial({ map, roughness: .5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .10 }), { key: 'plain', form: true }); add(box(.352, .134, .012, .004), black, 0, .62, -2.268, 0, 0, 0, tilt); add(new THREE.PlaneGeometry(.33, .118), plate, 0, .62, -2.2755, 0, Math.PI, 0, tilt); }
  // inside: dashboard, screen, steering wheel, pillars, mirror, door tops
  add(box(1.62, .24, .56, .09), grain, 0, .845, .80); add(box(1.60, .30, .30, .06), black, 0, .66, .74); add(box(.40, .085, .20, .04), black, .36, .992, .72); add(box(1.30, .012, .02, .005), chrome, 0, .90, .522); for (const x of [-.62, -.12, .12, .62]) add(box(.15, .055, .02, .01), black, x, .855, .525);
  // the screen shows the way there, the dial shows the speed
  const screen = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { g, w, h, map, m: new THREE.MeshBasicMaterial({ map }) }; };
  const nav = screen(512, 278), gauge = screen(512, 98), glow = nav.m, dial = gauge.m;
  add(box(.29, .165, .014, .006), black, 0, 1.0, .575, .16); add(new THREE.PlaneGeometry(.272, .148), glow, 0, 1.0, .566, -.16, Math.PI); add(new THREE.PlaneGeometry(.27, .052), dial, .36, .996, .617, 0, Math.PI);
  const steer = new THREE.Group(); steer.position.set(.36, .925, .42); steer.rotation.x = -1.18 + Math.PI / 2; const rim = new THREE.Group(); steer.add(rim); cabin.add(steer);
  add(new THREE.TorusGeometry(.182, .0155, 12, 48), black, 0, 0, 0, 0, 0, 0, rim); add(box(.13, .085, .03, .014), grain, 0, -.005, .012, 0, 0, 0, rim); add(new THREE.TorusGeometry(.182, .0162, 10, 12, .5).rotateZ(-.25), grain, 0, 0, 0, 0, 0, 0, rim); add(new THREE.TorusGeometry(.182, .0162, 10, 12, .5).rotateZ(Math.PI - .25), grain, 0, 0, 0, 0, 0, 0, rim); for (const x of [-1, 1]) { add(box(.036, .034, .008, .004), black, x * .096, 0, -.004, 0, 0, 0, rim); for (const y of [-.008, .008]) add(box(.020, .003, .002, .001), chrome, x * .096, y, -.009, 0, 0, 0, rim); } for (const a of [0, Math.PI, -Math.PI / 2]) add(box(.12, .03, .016, .006), grain, Math.cos(a) * .115, Math.sin(a) * .115, .006, 0, 0, a, rim);
  const bar = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = add(new THREE.CapsuleGeometry(r, d.length(), 4, 10), m, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  for (const s of [-1, 1]) { bar([s * .745, .95, 1.0], [s * .60, 1.355, .36], .024, grain); bar([s * .60, 1.36, .36], [s * .60, 1.385, -.5], .032, grain); add(box(.09, .11, 1.9, .03), grain, s * .815, .925, -.05); add(box(.06, .62, 1.9, .02), black, s * .845, .60, -.05); add(box(.07, .055, .62, .02), grain, s * .775, .74, .12); }
  add(box(1.6, .04, 2.2, .01), black, 0, .24, -.1);
  bar([-.6, 1.392, .33], [.6, 1.392, .33], .018, grain); add(box(1.24, .02, 1.34, .008), mat('#6d6f73', .97), 0, 1.412, -.33); for (const x of [-.36, .36]) add(box(.40, .012, .17, .006), mat('#7b7d81', .97), x, 1.392, .235, -.16); { const glowLine = new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .30, .42) }); add(box(1.30, .004, .004, .001), glowLine, 0, .888, .5165); for (const s of [-1, 1]) add(box(.004, .004, 1.1, .001), glowLine, s * .770, .868, .02); } for (const x of [-.70, -.13, .13, .70]) for (let i = 0; i < 4; i++) add(box(.115, .0035, .010, .001), chrome, x, .840 + i * .0125, .514); add(box(.21, .054, .022, .01), black, 0, 1.335, .37, .1); add(new THREE.PlaneGeometry(.195, .042), chrome, 0, 1.333, .357, -.1, Math.PI);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main(){ vec2 d = max(abs(q) - vec2(.62, 1.95), 0.); float a = 1. - smoothstep(0., .72, length(d)); gl_FragColor = vec4(0., 0., 0., .72 * a * a); }' }));
  under.position.y = .03; under.renderOrder = 3; root.add(under); cabin.visible = false; root.visible = false;
  let turnNow = 0, roll = 0, was = 0;
  return {
    root, seat: new THREE.Vector3(.36, 1.155, -.20), length: 4.54,
    /** Draw the route `line` with the car `at` metres along it, heading up. */
    guide({ line, at, step, yaw, left, kmh, name }) {
      const { g, w, h } = nav, i = Math.min(line.length - 1, Math.round(at / step)), [cx, cz] = line[i], k = 1.15;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16222f'; g.fillRect(0, 0, w, h); g.translate(w * .5, h * .70); g.rotate(yaw); g.scale(-k, -k); g.rotate(0);
      g.lineJoin = g.lineCap = 'round'; const stroke = (a, b, c, width) => { g.beginPath(); for (let j = a; j < b; j += 6) g.lineTo(line[j][0] - cx, line[j][1] - cz); if (b > a) g.lineTo(line[b - 1][0] - cx, line[b - 1][1] - cz); g.strokeStyle = c; g.lineWidth = width; g.stroke(); };
      stroke(0, i + 1, '#40566b', 13); stroke(i, line.length, '#4fa3ff', 13);
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * .5, h * .70 - 20); g.lineTo(w * .5 + 14, h * .70 + 15); g.lineTo(w * .5, h * .70 + 7); g.lineTo(w * .5 - 14, h * .70 + 15); g.fill();
      g.fillStyle = 'rgba(9, 15, 23, .82)'; g.fillRect(0, 0, w, 60); g.fillStyle = '#fff'; g.font = '600 32px system-ui'; g.textBaseline = 'middle'; g.fillText(name, 18, 31); g.textAlign = 'right'; g.fillText(left, w - 18, 31); g.textAlign = 'left'; nav.map.needsUpdate = true;
      const d = gauge.g; d.fillStyle = '#0d141c'; d.fillRect(0, 0, 512, 98); d.fillStyle = '#eef4fa'; d.font = '600 72px system-ui'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(Math.round(kmh), 235, 53); d.font = '30px system-ui'; d.fillStyle = '#9fb3c6'; d.fillText('km/h', 335, 63); gauge.map.needsUpdate = true;
    },
    pose({ speed, turn, dt, inside, night }) {
      const spin = speed / WHEEL * dt, acc = dt > 0 ? (speed - was) / dt : 0; was = speed;
      turnNow += (turn - turnNow) * Math.min(1, dt * 6); roll += (THREE.MathUtils.clamp(turnNow * speed * .035, -.028, .028) - roll) * Math.min(1, dt * 4);
      tilt.rotation.z += (roll - tilt.rotation.z) * Math.min(1, dt * 5); tilt.rotation.x += (THREE.MathUtils.clamp(-acc * .004, -.012, .014) - tilt.rotation.x) * Math.min(1, dt * 4);
      for (const { hub, w, front } of wheels) { if (front) hub.rotation.y = THREE.MathUtils.clamp(turnNow, -.6, .6); w.rotation.x += spin; }
      rim.rotation.z = -turnNow * 3.2; cabin.visible = inside; glow.color.setScalar(.9 - night * .45); grain.emissive.setRGB(.007, .009, .012).multiplyScalar(night); black.emissive.setRGB(.003, .004, .006).multiplyScalar(night); dial.color.setScalar(.9 - night * .4);
      if (live) { live.uBrake.value += ((acc < -.5 || speed < .3 ? 1 : 0) - live.uBrake.value) * Math.min(1, dt * 12); live.uInside.value = inside ? 1 : 0; }
    },
  };
}

// The fountain at the south-east corner of MC: "Break" by Bruce Watson, 1971, which students call the MC Egg.
// Its place and the four benches come from OpenStreetMap. Shape and size are estimated from a photograph.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, canvasTex } from './kit.js';
import { mulberry32, clamp, lerp } from '../util.js';

const R = .92, TALL = 1.96, FOOT = .1, FALL = [-.07, .80]; // metres; the water lands at FALL
const PROFILE = [[0, .44], [.05, .53], [.12, .64], [.22, .755], [.35, .865], [.5, .945], [.65, .988], [.8, 1], [.92, .985], [1, .955]];
// how far the split opens to the left and to the right of the front, in radians, from the foot to the rim
const LEFT = [[0, .06], [.08, .13], [.2, .12], [.24, .22], [.36, .19], [.4, .37], [.52, .43], [.56, .31], [.66, .35], [.7, .47], [.84, .42], [.88, .50], [1, .46]];
const RIGHT = [[0, .04], [.12, .05], [.3, .08], [.33, .02], [.48, .10], [.52, .17], [.62, .06], [.72, .10], [.76, .24], [.9, .20], [1, .28]];
const BACK = [[0, 0], [.5, 0], [.58, .05], [.7, .04], [.74, .10], [.88, .09], [1, .13]];
const at = (t, v) => { let i = 1; while (i < t.length - 1 && t[i][0] < v) i++; const [a, p] = t[i - 1], [b, q] = t[i]; return lerp(p, q, clamp((v - a) / (b - a), 0, 1)); };
/** Height of the sliced top. The two halves have slipped apart. */
const top = (x, z, right) => TALL - .08 * z / R + (right ? .15 - .15 * x / R : -.03 + .10 * x / R);

function surface(rows, flip) { // rows of [x, y, z], all the same length
  const m = rows[0].length, idx = [], g = new THREE.BufferGeometry();
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const lump = (() => { // smooth 3D noise, -1 to 1
  const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, e = (t) => t * t * (3 - 2 * t);
  const one = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = e(x - X), v = e(y - Y), w = e(z - Z), f = (a, b) => lerp(h(X, Y + a, Z + b), h(X + 1, Y + a, Z + b), u); return lerp(lerp(f(0, 0), f(1, 0), v), lerp(f(0, 1), f(1, 1), v), w); };
  return (x, y, z) => (one(x * 5, y * 5, z * 5) * .5 + one(x * 13, y * 13, z * 13) * .3 + one(x * 31, y * 31, z * 31) * .2) * 2 - 1;
})();

/** The two polished halves, and the rough stone between them. */
function egg() {
  const skin = [], torn = [], N = 56, M = 34;
  const point = (v, th, right, k = 1) => { const r = R * at(PROFILE, v) * k, x = r * Math.sin(th), z = r * Math.cos(th); return [x, v * top(x, z, right), z]; };
  for (const right of [true, false]) {
    const s = right ? 1 : -1, open = right ? RIGHT : LEFT, vs = Array.from({ length: N + 1 }, (_, i) => i / N);
    const front = (v) => s * at(open, v), back = (v) => s * (Math.PI - at(BACK, v));
    skin.push(surface(vs.map((v) => Array.from({ length: M + 1 }, (_, j) => point(v, lerp(front(v), back(v), j / M), right))), !right));
    // the thickness of the shell along both edges of the split
    const lip = (edge, flip) => torn.push(surface(vs.map((v) => [1, .95, .89, .82, .74].map((k, i) => { const p = point(v, edge(v), right, k), q = i ? s * (lump(p[0] + 9, p[1], p[2]) * .5 + .12) * .14 : 0; return point(v, edge(v) + q, right, k); })), flip));
    lip(front, right); lip(back, !right);
    // the sliced top: round the rim, then back along the split
    const rim = Array.from({ length: M + 1 }, (_, j) => point(1, lerp(front(1), back(1), j / M), right)).map(([x, , z]) => [x, z]);
    const split = right ? [[.10, -.70], [.02, -.52], [.13, -.33], [.05, -.14], [.17, .06], [.10, .26], [.24, .45], [.17, .66]] : [[-.06, -.72], [-.15, -.5], [-.05, -.30], [-.19, -.12], [-.11, .10], [-.29, .24], [-.23, .47], [-.36, .62]];
    const ring = [...rim, ...split], pts = ring.map(([x, z]) => new THREE.Vector2(x, z)), cap = new THREE.BufferGeometry();
    const tri = THREE.ShapeUtils.triangulateShape(pts, []).flatMap(([a, b, c]) => { const u = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x); return u > 0 ? [a, c, b] : [a, b, c]; });
    cap.setAttribute('position', new THREE.Float32BufferAttribute(ring.flatMap(([x, z]) => [x, top(x, z, right), z]), 3)); cap.setIndex(tri); cap.computeVertexNormals(); skin.push(cap);
    const edge = [], corner = [rim[M], ...split, rim[0]]; // and down into the split
    for (let i = 0; i < corner.length - 1; i++) for (let k = 0; k < 4; k++) edge.push(corner[i].map((q, n) => lerp(q, corner[i + 1][n], k / 4))); edge.push(rim[0]);
    torn.push(surface([0, .05, .11, .18, .27, .38, .52, .68].map((d, i) => edge.map(([x, z]) => { const y = top(x, z, right) - d, q = i ? lump(x, y, z) * .07 : 0; return [x - s * (i * .008 - q), y, z + q * .6]; })), right));
  }
  // the stone inside, cut back deepest where the water runs
  const core = [];
  for (let i = 0; i <= 64; i++) {
    const v = i / 64, row = [];
    for (let j = 0; j <= 96; j++) { // columns crowd towards the front, where it shows
      const u = j / 48 - 1, th = -.1 + Math.sign(u) * Math.abs(u) ** 1.7 * Math.PI, near = Math.exp(-((th + .1) ** 2) / .16), k = lerp(.80, .66 + .22 * (1 - v) ** 3, near) * (v > .92 ? lerp(1, 0, (v - .92) / .08) : 1);
      const r = R * at(PROFILE, v) * k, y = v * (TALL - .34), x = Math.sin(th), z = Math.cos(th), q = lump(x * r, y, z * r); row.push([x * (r + q * .11), y + (i ? q * .05 : 0), z * (r + q * .11)]);
    }
    row[96] = row[0]; core.push(row);
  }
  torn.push(surface(core));
  return { skin, torn };
}

const RIPPLE = `uniform float uT, uFlow; varying vec3 vPool;
  float fh(vec2 p){ vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fh(i), fh(i + vec2(1.,0.)), f.x), mix(fh(i + vec2(0.,1.)), fh(i + 1.), f.x), f.y); }
  float wave(vec2 p){ float d = length(p - vec2(${FALL[0].toFixed(2)}, ${FALL[1].toFixed(2)})), g = length(p);
    return uFlow * (sin(d * 34. - uT * 9.) * .34 * exp(-d * 1.5) + sin(d * 19. - uT * 6.1 + 1.) * .30 * exp(-d * .9) + sin(g * 23. - uT * 5.) * .07) + fn(p * 5. + uT * .5) * .5 + fn(p * 11. - uT * .7) * .25; }
`;
const flow = { value: 1 }; // 0 when the water is turned off for the winter
const extend = (mat, key, pars, uT, place) => {
  mat.customProgramCacheKey = () => 'fountain-' + key;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT; sh.uniforms.uFlow = flow;
    sh.vertexShader = 'varying vec3 vPool;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPool = position;');
    sh.fragmentShader = pars + sh.fragmentShader; for (const [a, b] of place) sh.fragmentShader = sh.fragmentShader.replace(a, a + '\n' + b);
  };
  return mat;
};

/** Is this bench one of the four round the pool? They are drawn here. */
export const byFountain = (p, data) => { const c = middle(data); return !!c && p.k === 'amenity=bench' && Math.hypot(p.x - c.x, p.z - c.z) < 5.2; };
const middle = (data) => { const w = data.water.find((q) => q.n === 'Break'); if (!w) return null; const p = w.p; return { x: (p[0] + p[2] + p[4] + p[6]) / 4, z: (p[1] + p[3] + p[5] + p[7]) / 4, turn: Math.atan2(-(p[5] - p[3]), p[4] - p[2]), w: Math.hypot(p[4] - p[2], p[5] - p[3]) / 2, d: Math.hypot(p[2] - p[0], p[3] - p[1]) / 2 }; };

export function buildFountain(data, scene, sim, clip) {
  const c = middle(data); if (!c) return null;
  const root = new THREE.Group(), uT = { value: 0 }; root.name = 'fountain'; root.position.set(c.x, 0, c.z); root.rotation.y = c.turn; scene.add(root);
  const std = (o) => new THREE.MeshStandardMaterial({ clippingPlanes: clip, ...o }), put = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; root.add(m); return m; };

  // red brick laid in a herringbone, 20 by 10 cm
  const U = 64, rnd = mulberry32(371), lay = (draw) => canvasTex(U * 8, U * 8, (g, w, h) => {
    draw(g, 0, 0, w, h, true);
    for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const k = ((x - y) % 4 + 4) % 4; if (k === 0) draw(g, x * U + 2, y * U + 2, U * 2 - 4, U - 4); else if (k === 3) draw(g, x * U + 2, y * U + 2, U - 4, U * 2 - 4); }
  });
  const REDS = ['#86564a', '#8f5f52', '#7b4d43', '#9a6a5b', '#83594e', '#8a5044', '#79564c'];
  const map = lay((g, x, y, w, h, bed) => { g.fillStyle = bed ? '#877d72' : REDS[Math.floor(rnd() * REDS.length)]; g.fillRect(x, y, w, h); if (!bed) for (let i = 0; i < 26; i++) { g.fillStyle = rnd() < .5 ? 'rgba(40,20,16,.10)' : 'rgba(255,225,205,.09)'; g.fillRect(x + rnd() * w * .9, y + rnd() * h * .9, 2 + rnd() * 9, 1 + rnd() * 4); } });
  const bump = lay((g, x, y, w, h, bed) => { g.fillStyle = bed ? '#000' : '#ddd'; g.fillRect(x, y, w, h); }); bump.colorSpace = THREE.NoColorSpace;
  const hw = 4.35, hd = 4.6;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  // four pieces, so that nothing lies under the water
  const court = new THREE.BufferGeometry(), xy = [], uvs = []; for (const [x0, x1, z0, z1] of [[-hw, hw, -hd, -c.d], [-hw, hw, c.d, hd], [-hw, -c.w, -c.d, c.d], [c.w, hw, -c.d, c.d]]) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { xy.push(x, .04, z); uvs.push(x / .8, -z / .8); }
  court.setAttribute('position', new THREE.Float32BufferAttribute(xy, 3)); court.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); court.computeVertexNormals();
  const brick = put(court, std({ map, bumpMap: bump, bumpScale: 1.2, roughness: .86 })); brick.castShadow = false;

  // pale stone round the water, and concrete benches with red slats, one on each side
  const stone = new Kit(), slats = [];
  for (const s of [-1, 1]) { stone.box(c.w * 2 + .18, .12, .18, 0, .06, s * c.d, 0xcfc7b2); stone.box(.18, .12, c.d * 2 - .18, s * c.w, .06, 0, 0xcfc7b2); }
  for (const s of [-1, 1]) { stone.box(hw * 2 + .16, .06, .16, 0, .03, s * hd, 0x8e877b); stone.box(.16, .06, hd * 2 - .16, s * hw, .03, 0, 0x8e877b); }
  const cs = Math.cos(c.turn), sn = Math.sin(c.turn);
  for (const p of data.pois) if (byFountain(p, data) && (!p.lv || p.lv === '0')) {
    const dx = p.x - c.x, dz = p.z - c.z, x = dx * cs - dz * sn, z = dx * sn + dz * cs, along = Math.abs(x) / c.w < Math.abs(z) / c.d; // which side of the pool
    const L = 2.5, D = .46; stone.box(along ? L - .16 : D - .08, .38, along ? D - .08 : L - .16, x, .19, z, 0xb7b0a2);
    for (let i = -2; i <= 2; i++) slats.push(new THREE.BoxGeometry(along ? L : .08, .05, along ? .08 : L).translate(x + (along ? 0 : i * .097), .415, z + (along ? i * .097 : 0)));
  }
  const pale = stone.mesh(std({ vertexColors: true, roughness: .85 })); root.add(pale);
  const red = std({ color: '#7a3029', roughness: .6 }); if (slats.length) put(mergeGeometries(slats), red);

  // the sculpture is fibreglass finished like dark polished bronze
  const light = { value: 1 }, bronze = extend(std({ color: '#3d3026', metalness: .6, roughness: .32 }), 'bronze', 'uniform float uLight; varying vec3 vOut;\n' + RIPPLE, uT, []);
  const shine = bronze.onBeforeCompile; bronze.onBeforeCompile = (sh) => { shine(sh); sh.uniforms.uLight = light; sh.vertexShader = 'varying vec3 vOut, vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOut = mat3(modelMatrix) * normal; vAt = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vAt;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), r = reflect(v, n); float az = atan(r.z, r.x), roof = .16 + .42 * fn(vec2(az * 2.2 + 5., 1.)), soft = .05;
      vec3 sky = mix(vec3(.86, .92, 1.), vec3(.34, .50, .80), clamp(r.y, 0., 1.)), wall = mix(vec3(.10, .10, .11), vec3(.50, .48, .44), smoothstep(.35, .65, fn(vec2(az * 6., r.y * 5.)))), ground = vec3(.15, .105, .085) * (.4 + .7 * fn(vec2(az * 4., 8.)));
      vec3 seen = mix(ground, mix(wall, sky, smoothstep(roof - soft, roof + soft, r.y)), smoothstep(-.22, .10, r.y));
      float gap = smoothstep(.60, .80, fn(vec2(az * 3.1 + 2.6, 3.))) * (.55 + .45 * smoothstep(.3, .6, fn(vec2(az * 15., r.y * 2.)))); seen = mix(seen, vec3(.95, .97, 1.), gap * smoothstep(-.95, .1, r.y) * .85); float slant = pow(1. - max(dot(-v, n), 0.), 4.);
      outgoingLight += seen * (vec3(.30, .255, .215) + .60 * slant) * uLight; }
      #include <opaque_fragment>`); };
  const rough = std({ color: '#1d1916', metalness: .25, roughness: .42, flatShading: true, side: THREE.DoubleSide });
  const { skin, torn } = egg(); put(mergeGeometries(skin).translate(0, FOOT, 0), bronze); put(mergeGeometries(torn).translate(0, FOOT, 0), rough);
  put(new THREE.LatheGeometry([[0, .115], [.56, .115], [.655, .095], [.68, .07], [.68, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 56), std({ color: '#7c6a4e', metalness: .55, roughness: .42 }));

  // water: shallow and slightly green, with rings spreading from where the stream lands
  const pool = put(new THREE.PlaneGeometry(c.w * 2 - .18, c.d * 2 - .18, 1, 1).rotateX(-Math.PI / 2).translate(0, .06, 0), extend(std({ color: '#666c50', roughness: .05, metalness: 0, envMapIntensity: 1.7 }), 'pool', RIPPLE, uT, [
    ['#include <color_fragment>', `{ vec2 p = vPool.xz; float d = length(p - vec2(${FALL[0].toFixed(2)}, ${FALL[1].toFixed(2)})), web = abs(fn(p * 7. + fn(p * 3. + uT * .3) * 2. + uT * .35) - fn(p * 7.7 - uT * .3 + 7.)); diffuseColor.rgb *= .72 + .35 * fn(p * 2.3 + 4.); diffuseColor.rgb += vec3(.055, .06, .04) * smoothstep(.16, .0, web);
      float foam = smoothstep(.30, .02, d + .16 * (fn(p * 24. - uT * 3.) - .5)) * (.45 + .55 * fn(p * 42. + uT * 5.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .89, .88), foam * .8 * uFlow); }`],
    ['#include <normal_fragment_maps>', `{ vec2 p = vPool.xz; float e = .012, h = wave(p), hx = wave(p + vec2(e, 0.)) - h, hz = wave(p + vec2(0., e)) - h; vec3 n = normalize(vec3(-hx * .019 / e, 1., -hz * .019 / e)); float a = ${c.turn.toFixed(4)}; n = vec3(n.x * cos(a) + n.z * sin(a), n.y, -n.x * sin(a) + n.z * cos(a)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`]])); pool.castShadow = false;

  // the stream: down the stone inside the split, over its lip, and free for the last stretch
  const line = [[-.13, 1.62, .16], [-.16, 1.45, .44], [-.12, 1.1, .60], [-.15, .85, .63], [-.09, .55, .62], [-.08, .38, .64], [-.07, .26, .71], [FALL[0], .06, FALL[1]]].map((p) => new THREE.Vector3(...p));
  const run = new THREE.CatmullRomCurve3(line, false, 'centripetal'), strips = [];
  for (const [w0, w1, dx, dz] of [[.15, .05, 0, .02], [.07, .03, -.10, .015], [.06, .025, .07, .03]]) {
    const rows = [], uv = []; for (let i = 0; i <= 40; i++) { const t = i / 40, p = run.getPointAt(t), k = 1 - t * t, w = lerp(w0, w1, t); rows.push([-1, 0, 1].map((s) => [p.x + dx * k + s * w / 2, p.y, p.z + dz + (s ? 0 : .02)])); uv.push(0, t, .5, t, 1, t); }
    const g = surface(rows); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); strips.push(g);
  }
  const wet = extend(std({ color: '#e9f0f1', roughness: .12, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 }), 'stream', RIPPLE + 'varying vec2 vRun;\n', uT, [
    ['#include <color_fragment>', `{ float s = fn(vec2(vRun.x * 5. + 3., vRun.y * 11. - uT * 3.4)) * .5 + fn(vec2(vRun.x * 11. + sin(vRun.y * 9.) , vRun.y * 34. - uT * 6.5)) * .5, edge = smoothstep(0., .25, vRun.x) * smoothstep(1., .75, vRun.x); diffuseColor.a = edge * (.10 + .9 * smoothstep(.36, .80, s)) * smoothstep(0., .12, vRun.y) * (.42 + .33 * vRun.y); }`]]);
  const compile = wet.onBeforeCompile; wet.onBeforeCompile = (sh) => { compile(sh); sh.vertexShader = 'varying vec2 vRun;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRun = uv;'); };
  const stream = put(mergeGeometries(strips), wet, false);

  // drops thrown up where it lands
  const seeds = [], n = 70; for (let i = 0; i < n; i++) seeds.push(rnd(), rnd(), rnd(), rnd());
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); dg.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 4)); dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(FALL[0], .2, FALL[1]), .6);
  const spray = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uT, uLight: light }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 seed; uniform float uT; varying float vA; void main(){ float life = .22 + .25 * seed.x, t = fract(uT / life + seed.y) * life, a = seed.z * 6.283, v = .12 + .42 * seed.w; vec3 p = vec3(${FALL[0].toFixed(2)} + cos(a) * v * t * 1.6, .06 + (life * 4.9) * t - 4.9 * t * t, ${FALL[1].toFixed(2)} + sin(a) * v * t * 1.6); vA = 1. - t / life * .6; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp((9. + 9. * seed.x) * projectionMatrix[1][1] / -q.z, 0., 14.); vA *= smoothstep(26., 12., -q.z); }`,
    fragmentShader: 'uniform float uLight; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.92, .96, 1.) * uLight, smoothstep(.5, .1, d) * vA * .75); }' })); root.add(spray);

  // the clock follows the simulation, so it stops when the game does and never races when time does
  let due = 0; sim.systems.push({ step(dt) { due += dt; }, update() { uT.value = (uT.value + Math.min(due, .05)) % 3600; due = 0; } });
  const keep = []; for (let x = -c.w; x <= c.w + .01; x += c.w / 8) for (let z = -c.d; z <= c.d + .01; z += c.d / 7) keep.push([c.x + x * cs + z * sn, c.z - x * sn + z * cs]);
  return { keep, setNight(k) { light.value = 1 - .93 * k; }, run(on) { flow.value = on ? 1 : 0; for (const m of [stream, spray]) m.visible = on; } };
}

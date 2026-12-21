// Everything the ride paints with is computed here at start-up: surface textures and top-down maps of
// the campus. Nothing is downloaded.
import * as THREE from 'three';
import { pointInPoly, unflat } from '../util.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = `
  float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    vec2 a = mod(i, per), b = mod(i + 1., per);
    return mix(mix(hh(a), hh(vec2(b.x, a.y)), f.x), mix(hh(vec2(a.x, b.y)), hh(b), f.x), f.y); }
  float fbm(vec2 p, float per){ float s = 0., a = .5; for(int i = 0; i < 6; i++){ s += a * vn(p, per); p = p * 2. + 17.; per *= 2.; a *= .5; } return s; }`;

export const LAYER = { slabs: 0, setts: 1, asphalt: 2, grass: 3, brick: 4, concrete: 5, gravel: 6 };
const LAYERS = 7;

// Each surface returns colour in rgb and height in a. All of them tile.
const SURFACES = `
  float joint(vec2 f, vec2 size, float w){ vec2 d = min(f, 1. - f) * size; return smoothstep(w * .35, w, min(d.x, d.y)); }
  vec4 slabs(vec2 u){
    vec2 g = u * vec2(4., 6.); g.x += .5 * mod(floor(g.y), 2.);
    vec2 id = mod(floor(g), vec2(4., 6.)); float j = joint(fract(g), vec2(1., .667), .016), r = hh(id + 3.);
    float n = fbm(u * 24., 24.), fine = hh(floor(u * 1024.)), stain = fbm(u * 5. + 9., 5.);
    vec3 c = mix(vec3(.50,.47,.42), vec3(.60,.575,.53), r) * (.80 + .3 * n) * (.94 + .12 * fine) * (.82 + .32 * stain);
    float chip = smoothstep(.62, .74, fbm(u * 40. + 5., 40.));
    c = mix(vec3(.20,.185,.16) * (.7 + .5 * n), c, j); c *= 1. - .16 * chip;
    return vec4(c, .25 + .55 * j + .1 * (r - .5) + .10 * n - .10 * chip);
  }
  vec4 setts(vec2 u){
    vec2 g = u * vec2(10., 20.); g.x += .5 * mod(floor(g.y), 2.);
    vec2 id = mod(floor(g), vec2(10., 20.)); float j = joint(fract(g), vec2(.2, .1), .0075), r = hh(id), r2 = hh(id + 40.);
    float n = fbm(u * 40., 40.), fine = hh(floor(u * 1024.));
    vec3 c = mix(vec3(.43,.36,.30), vec3(.57,.50,.43), r); c = mix(c, vec3(.42,.40,.39), step(.8, r2));
    c *= (.78 + .35 * n) * (.93 + .14 * fine);
    c = mix(vec3(.17,.155,.13), c, j);
    return vec4(c, .2 + .6 * j + .14 * (r2 - .5) + .1 * n);
  }
  vec4 asphalt(vec2 u){
    float n = fbm(u * 8., 8.), g = vn(u * 340., 340.), g2 = vn(u * 190. + 7., 190.);
    float crack = 1. - smoothstep(.0, .012, abs(fbm(u * 5. + .16 * fbm(u * 20., 20.), 5.) - .49)) * 1.;
    vec3 c = vec3(.115,.117,.122) * (.72 + .55 * n) * (.72 + .56 * g * g2 * 2.);
    c += vec3(.12) * smoothstep(.84, .95, g); c *= 1. - .5 * crack;
    return vec4(c, .4 + .35 * g * g2 + .12 * n - .3 * crack);
  }
  vec4 grass(vec2 u){
    float n = fbm(u * 6., 6.), b = fbm(vec2(u.x * 220., u.y * 60.), 1e4), k = fbm(vec2(u.x * 70., u.y * 230.) + 5., 1e4), t = vn(u * 90., 90.);
    float blade = b * .6 + k * .4;
    vec3 c = mix(vec3(.060,.105,.026), vec3(.17,.26,.075), blade) * (.68 + .62 * n);
    c = mix(c, vec3(.27,.245,.12), .34 * smoothstep(.55, .8, t * n * 2.));
    return vec4(c, .2 + .6 * blade);
  }
  vec4 brick(vec2 u){
    vec2 g = u * vec2(8., 24.); g.x += .5 * mod(floor(g.y), 2.);
    vec2 id = mod(floor(g), vec2(8., 24.)); float j = joint(fract(g), vec2(.2, .0667), .0065), r = hh(id + 11.), r2 = hh(id + 71.);
    float n = fbm(u * 32., 32.), fine = hh(floor(u * 1024.));
    vec3 c = vec3(.66 + .4 * r, .60 + .42 * r, .58 + .42 * r) * (.80 + .36 * n) * (.92 + .16 * fine);
    c = mix(c, c * vec3(.62,.60,.66), step(.88, r2));
    c = mix(vec3(1.02,1.18,1.34) * (.72 + .2 * n), c, j);
    return vec4(c * .78, .28 + .5 * j + .12 * (r2 - .5) + .1 * n);
  }
  vec4 concrete(vec2 u){
    float n = fbm(u * 7., 7.), m = fbm(u * 46., 46.), fine = hh(floor(u * 1024.)), pit = smoothstep(.80, .92, vn(u * 150., 150.) * .62 + m * .5);
    float seam = joint(fract(u * vec2(2., 2.)), vec2(2.), .012);
    float drip = fbm(vec2(u.x * 60., u.y * 3.), 1e4);
    vec3 c = vec3(.72,.71,.69) * (.86 + .24 * n) * (.95 + .08 * fine) * (.93 + .13 * drip);
    c *= .78 + .22 * seam; c *= 1. - .16 * pit;
    return vec4(c, .5 + .16 * m + .1 * n - .2 * pit - .32 * (1. - seam));
  }
  vec4 gravel(vec2 u){
    vec2 p = u * 46., i = floor(p); float d = 9., id = 0.;
    for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){ vec2 o = vec2(x, y), c = mod(i + o, 46.); vec2 q = o + vec2(hh(c), hh(c + 9.)) - fract(p); float l = dot(q, q); if(l < d){ d = l; id = hh(c + 21.); } }
    float n = fbm(u * 9., 9.);
    vec3 c = mix(vec3(.24,.22,.20), vec3(.50,.47,.43), id) * (.75 + .5 * n) * (1.05 - .75 * d);
    return vec4(c, clamp(.95 - d * 1.1, 0., 1.));
  }`;

function quadPass(renderer, material, target, layer = 0) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  const old = renderer.getRenderTarget();
  renderer.setRenderTarget(target, layer);
  renderer.render(scene, cam);
  renderer.setRenderTarget(old);
  quad.geometry.dispose();
}

/** Colour + height and normal + roughness, as two texture arrays with one layer per surface. */
export function bakeSurfaces(renderer, size) {
  const make = () => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { depthBuffer: false });
    rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
    rt.texture.generateMipmaps = true;
    rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
    rt.texture.magFilter = THREE.LinearFilter;
    rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return rt;
  };
  const colour = make(), relief = make();
  const paint = new THREE.ShaderMaterial({
    uniforms: { uL: { value: 0 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
    fragmentShader: `uniform int uL; varying vec2 vUv; ${NOISE} ${SURFACES}
      void main(){ vec4 c = uL == 0 ? slabs(vUv) : uL == 1 ? setts(vUv) : uL == 2 ? asphalt(vUv) : uL == 3 ? grass(vUv) : uL == 4 ? brick(vUv) : uL == 5 ? concrete(vUv) : gravel(vUv);
        gl_FragColor = vec4(sqrt(clamp(c.rgb, 0., 1.)), clamp(c.a, 0., 1.)); }`,
  });
  const emboss = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uL: { value: 0 }, uT: { value: colour.texture } }, vertexShader: VERT.replace('varying', 'out'), depthTest: false, depthWrite: false, toneMapped: false,
    fragmentShader: `precision highp sampler2DArray; uniform int uL; uniform sampler2DArray uT; in vec2 vUv; out vec4 o;
      float at(vec2 d){ return textureLod(uT, vec3(vUv + d / ${size}., float(uL)), 0.).a; }
      void main(){ float k = uL == 3 ? 2.2 : uL == 2 ? 1.6 : 3.4; float s = ${(size / 1024).toFixed(2)};
        vec2 g = vec2(at(vec2(-1, 0)) - at(vec2(1, 0)), at(vec2(0, -1)) - at(vec2(0, 1))) * k * s;
        vec3 n = normalize(vec3(g, 1.)); float h = at(vec2(0));
        float wide = (at(vec2(6,0)) + at(vec2(-6,0)) + at(vec2(0,6)) + at(vec2(0,-6))) * .25;
        o = vec4(n.xy * .5 + .5, clamp(1. - h * .35, 0., 1.), clamp(1. - (wide - h) * 1.7, 0., 1.)); }`,
  });
  for (let l = 0; l < LAYERS; l++) { paint.uniforms.uL.value = l; quadPass(renderer, paint, colour, l); }
  for (let l = 0; l < LAYERS; l++) { emboss.uniforms.uL.value = l; quadPass(renderer, emboss, relief, l); }
  paint.dispose(); emboss.dispose();
  return { colour: colour.texture, relief: relief.texture };
}

/**
 * Campus seen from straight above, one texel per 0.4 to 0.8 m:
 * r = lawn, g = closeness to a wall, b = lamp light on the ground, a = shade under trees.
 */
export function bakeCampus(renderer, { data, world, trees, lamps, size }) {
  const H = data.meta.half, old = renderer.getRenderTarget(), oldClear = new THREE.Color(), oldAlpha = renderer.getClearAlpha();
  renderer.getClearColor(oldClear);
  const cam = new THREE.OrthographicCamera(-H, H, H, -H, 1, 200);
  cam.position.y = 100; cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const rt = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const ground = rt(), lights = rt(), blur = rt(), out = rt();
  const flat = new THREE.ShaderMaterial({ vertexColors: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vC; uniform float uK; void main(){ gl_FragColor = vec4(uK > .5 && vC.g > vC.r && vC.g > vC.b ? 1. : 0., 0., 0., 1.); }' });
  const lawn = flat.clone(); lawn.uniforms.uK.value = 1;
  const scene = new THREE.Scene();
  for (const m of world.group.children) {
    if (!m.isMesh || m.isInstancedMesh || m.renderOrder > -89 || m.renderOrder < -99) continue;
    const c = new THREE.Mesh(m.geometry, m.renderOrder <= -98 ? lawn : flat);
    c.renderOrder = m.renderOrder; c.frustumCulled = false;
    scene.add(c);
  }
  const shape = [];
  data.buildings.forEach((b) => {
    if ((b.k === 'part' && b.parent >= 0) || b.k === 'roof') return;
    const ring = unflat(b.p).map((p) => new THREE.Vector2(p[0], p[1]));
    for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) for (const i of t) shape.push(ring[i].x, 0, ring[i].y);
  });
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3));
  const foot = new THREE.Mesh(fg, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0., 1., 0., 1.); }' }));
  foot.renderOrder = 5; foot.frustumCulled = false; scene.add(foot);
  renderer.setClearColor(0xff0000, 1);
  renderer.setRenderTarget(ground); renderer.clear(); renderer.render(scene, cam);

  // lamps and tree crowns as soft discs
  const dot = (list, r, body) => {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2);
    g.index = q.index; g.attributes.position = q.attributes.position;
    g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from(list.flat()), 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 at; varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at.x + position.x * ${r} * at.z, 0., at.y + position.y * ${r} * at.z, 1.); }`,
      fragmentShader: `varying vec2 q; void main(){ float d = length(q); if (d > 1.) discard; ${body} }` }));
    m.frustumCulled = false; return m;
  };
  const s2 = new THREE.Scene();
  s2.add(dot(lamps.map(([x, z]) => [x, z, 1]), '17.', 'float k = d * 17. / 5.4; float e = pow(1. + k * k, -1.5) * (1. - d * d); gl_FragColor = vec4(e * .8, 0., 0., 0.);'));
  s2.add(dot(trees.map((t) => [t.x, t.z, t.s]), '3.6', 'gl_FragColor = vec4(0., .55 * (1. - d * d), 0., 0.);'));
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(lights); renderer.clear(); renderer.render(s2, cam);

  const px = (2 * H) / size;
  const soften = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VERT, toneMapped: false,
    uniforms: { uT: { value: null }, uD: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D uT; uniform vec2 uD; varying vec2 vUv; void main(){ float s = 0., w = 0.; for(int i = -8; i <= 8; i++){ float f = float(i) / 8.; float k = exp(-f * f * 3.); s += k * texture2D(uT, vUv + uD * f).g; w += k; } gl_FragColor = vec4(0., s / w, 0., 1.); }` });
  const reach = 3.2 / (2 * H);
  soften.uniforms.uT.value = ground.texture; soften.uniforms.uD.value.set(reach, 0); quadPass(renderer, soften, blur);
  const blur2 = rt();
  soften.uniforms.uT.value = blur.texture; soften.uniforms.uD.value.set(0, reach); quadPass(renderer, soften, blur2);
  quadPass(renderer, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VERT, toneMapped: false, blending: THREE.NoBlending,
    uniforms: { a: { value: ground.texture }, b: { value: blur2.texture }, c: { value: lights.texture } },
    fragmentShader: 'uniform sampler2D a, b, c; varying vec2 vUv; void main(){ vec4 g = texture2D(a, vUv), l = texture2D(c, vUv); gl_FragColor = vec4(g.r * (1. - g.g), texture2D(b, vUv).g, l.r, min(1., l.g)); }' }), out);
  renderer.setRenderTarget(old); renderer.setClearColor(oldClear, oldAlpha);
  for (const t of [ground, lights, blur, blur2]) t.dispose();
  void px;
  return out.texture; // uv = ((x + H) / 2H, (H - z) / 2H)
}

/** Heights of everything you can bump into or ride over, read back once: 0.4 m cells, up to 2.3 m. */
export function bakeHeights(renderer, scene, hide, H) {
  const N = 2048, TOP = 2.3, tiles = 2, cell = (2 * H) / (N * tiles);
  const rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: true });
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: `varying float vY; void main(){ vec4 p = vec4(position, 1.);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      p = modelMatrix * p; vY = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `varying float vY; void main(){ gl_FragColor = vec4(clamp(vY / ${TOP.toFixed(2)}, 0., 1.), 0., 0., 1.); }` });
  const out = new Uint8Array(N * tiles * N * tiles), buf = new Uint8Array(N * N * 4);
  const shown = [];
  scene.traverse((o) => { if (o.visible && (hide(o) || o.isPoints || o.isSprite || o.isLine)) { o.visible = false; shown.push(o); } });
  const bg = scene.background, over = scene.overrideMaterial, old = renderer.getRenderTarget(), clear = new THREE.Color(), alpha = renderer.getClearAlpha();
  const shadows = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.getClearColor(clear); renderer.setClearColor(0, 1);
  scene.background = null; scene.overrideMaterial = mat;
  for (let j = 0; j < tiles; j++) for (let i = 0; i < tiles; i++) {
    const w = H / tiles, cx = -H + w * (2 * i + 1), cz = -H + w * (2 * j + 1);
    const cam = new THREE.OrthographicCamera(-w, w, w, -w, 0.001, 4);
    cam.position.set(cx, TOP, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[(j * N + N - 1 - y) * N * tiles + i * N + x] = buf[(y * N + x) * 4];
  }
  scene.background = bg; scene.overrideMaterial = over;
  renderer.setRenderTarget(old); renderer.setClearColor(clear, alpha); renderer.shadowMap.enabled = shadows;
  for (const o of shown) o.visible = true;
  rt.dispose(); mat.dispose();
  const W = N * tiles;
  return (x, z) => {
    const i = Math.floor((x + H) / cell), j = Math.floor((z + H) / cell);
    return i < 0 || j < 0 || i >= W || j >= W ? 9 : (out[j * W + i] / 255) * TOP;
  };
}

/** What stands on the ground, on a grid, for fast "is this point inside a building" tests.
 * Follows the drawn model (buildings.js): an outline made of parts is not drawn itself, and parts such as link bridges can be raised. */
export function solidGrid(data) {
  const S = 24, grid = new Map(), B = data.buildings, partArea = new Map(), part = (b) => b.k === 'part' && b.parent >= 0;
  for (const b of B) if (part(b) && b.mh < 1) partArea.set(b.parent, (partArea.get(b.parent) || 0) + b.a);
  for (const [i, own] of B.entries()) {
    if (own.k === 'roof' || own.mh > 2.5 || (own.parts && (partArea.get(i) || 0) > .6 * own.a)) continue;
    const b = part(own) ? { ...B[own.parent], h: own.h } : own, { p, holes: gaps } = own;
    const ring = unflat(p), holes = gaps.map(unflat);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) {
      const k = i + ',' + j; (grid.get(k) || grid.set(k, []).get(k)).push({ ring, holes, b });
    }
  }
  return (x, z) => {
    for (const f of grid.get(Math.floor(x / S) + ',' + Math.floor(z / S)) || []) if (pointInPoly(x, z, f.ring) && !f.holes.some((h) => pointInPoly(x, z, h))) return f.b;
    return null;
  };
}

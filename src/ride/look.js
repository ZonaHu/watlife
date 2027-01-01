// The realistic look: sky, textured ground and walls, and glass you can see into.
// Existing materials are extended in place, so trains, signs and models keep their own shaders.
import * as THREE from 'three';
import { LAYER } from './bake.js';

/** Shared by every material in the ride. */
export const shared = {
  uCol: { value: null }, uRel: { value: null }, uMap: { value: null }, uPass: { value: null }, uSky: { value: null },
  uHalf: { value: 830 }, uNightK: { value: 0 }, uDay: { value: 1 }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() },
  uClock: { value: 0 },
};
const LAMP = 'vec3(1., .60, .27)';

const SKY = `
  uniform vec3 uSunD; uniform float uNightK, uDusk, uClock;
  float sh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh(i), sh(i+vec2(1,0)), f.x), mix(sh(i+vec2(0,1)), sh(i+1.), f.x), f.y); }
  float sf(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 6; i++){ s += a * sn(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 3.1; a *= .5; } return s; }
  float puff(vec2 p){ return sf(p + .35 * vec2(sn(p * 2.3), sn(p * 2.3 + 9.))); }
  vec3 heaven(vec3 d){
    float y = max(d.y, 0.), s = max(dot(d, uSunD), 0.);
    vec3 day = mix(vec3(.50,.68,.90), vec3(.075,.205,.56), pow(y, .46));
    vec3 dusk = mix(vec3(1.08,.66,.38), vec3(.14,.23,.46), pow(y, .34)); dusk = mix(dusk, vec3(.44,.46,.56), .75 * (1. - s) * exp(-y * 5.));
    vec3 night = mix(vec3(.044,.050,.086), vec3(.0065,.010,.028), pow(y, .5));
    vec3 c = mix(mix(day, dusk, uDusk), night, uNightK);
    c += (1. - uNightK) * mix(vec3(1.,.93,.80), vec3(1.4,.6,.25), uDusk) * (.10 * pow(s, 8.) + .35 * pow(s, 64.));
    if (d.y > .0) {
      vec2 p = d.xz / (d.y + .16) * 1.05 + vec2(uClock * .006, uClock * .0022) + 4.7;
      float m = puff(p), cover = smoothstep(.47, .66, m) * smoothstep(.015, .14, d.y);
      float side = puff(p + uSunD.xz / (uSunD.y + .3) * .16), lit = clamp(.62 + (m - side) * 3.4, 0., 1.);
      float thick = smoothstep(.5, .85, m);
      vec3 dayC = mix(vec3(.50,.57,.68), vec3(1.10,1.07,1.02), lit) * (1. - .22 * thick);
      vec3 duskC = mix(vec3(.31,.33,.42), vec3(1.18,.80,.58), lit);
      vec3 nightC = mix(vec3(.020,.023,.040), vec3(.062,.060,.080), lit * .7 + .3 * exp(-y * 4.));
      float wisp = smoothstep(.42, .85, sf(p * vec2(.55, 1.9) + 20.)) * .28 * smoothstep(.05, .35, d.y);
      c = mix(c, mix(mix(vec3(.93,.96,1.), vec3(.95,.76,.64), uDusk), nightC, uNightK), wisp);
      c = mix(c, mix(mix(dayC, duskC, uDusk), nightC, uNightK), cover);
      vec2 g = vec2(atan(d.z, d.x) * 90., d.y * 150.), id = floor(g); float r = sh(id);
      vec2 o = fract(g) - .5 - .6 * (vec2(sh(id + 3.), sh(id + 7.)) - .5);
      c += uNightK * (1. - cover) * step(.965, r) * smoothstep(.16, .0, length(o)) * (.3 + 1.1 * sh(id + 5.)) * smoothstep(.04, .3, d.y);
    }
    return c;
  }`;

/** Procedural sky dome. `probe` renders it, with a tree line, for reflections and ambient light. */
export function buildSky(renderer) {
  const uniforms = { uSunD: shared.uSunD, uNightK: shared.uNightK, uClock: shared.uClock, uDusk: { value: 0 }, uProbe: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position * 60. + cameraPosition, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float uProbe; ${SKY}
      void main(){ vec3 d = normalize(vD); vec3 c = heaven(d);
        float disc = smoothstep(.99965, .99985, dot(d, uSunD));
        c += (1. - uProbe) * disc * mix(vec3(18., 15., 11.), vec3(.9, .95, 1.05), uNightK);
        if (uProbe > .5) {
          float a = atan(d.z, d.x), h = .055 + .13 * sn(vec2(a * 5., 1.)) + .05 * sn(vec2(a * 23., 4.)) + .02 * sn(vec2(a * 70., 8.));
          vec3 wood = mix(vec3(.055,.085,.035), vec3(.15,.20,.085), sn(vec2(a * 60., d.y * 70.))) * mix(1., .55, uDusk);
          vec3 hall = mix(vec3(.30,.26,.22), vec3(.42,.38,.33), step(.5, sn(vec2(a * 9., 2.))));
          float block = step(.62, sn(vec2(floor(a * 7.), 3.))) * step(d.y, .13);
          wood = mix(wood, hall * (.6 + .4 * step(.35, fract(d.y * 50.))), block);
          vec3 night = vec3(.010,.012,.017) + vec3(1.,.66,.36) * .35 * step(.93, sh(floor(vec2(a * 150., d.y * 130.)))) * step(.02, d.y);
          c = mix(c, mix(wood, night, uNightK), smoothstep(h + .008, h - .008, d.y));
          vec3 floorC = mix(mix(vec3(.25,.24,.20), vec3(.16,.12,.10), uDusk), vec3(.022,.020,.022), uNightK);
          c = mix(c, floorC, smoothstep(.01, -.03, d.y));
        }
        gl_FragColor = vec4(c, 1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  dome.frustumCulled = false; dome.renderOrder = -1000; dome.name = 'sky';
  const probeScene = new THREE.Scene(), probeDome = new THREE.Mesh(dome.geometry, mat);
  probeDome.frustumCulled = false; probeScene.add(probeDome);
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cubeCam = new THREE.CubeCamera(.1, 200, cube), pm = new THREE.PMREMGenerator(renderer);
  shared.uSky.value = cube.texture;
  let env = null;
  return { dome, uniforms, probe() {
    uniforms.uProbe.value = 1; cubeCam.update(renderer, probeScene); uniforms.uProbe.value = 0;
    const next = pm.fromCubemap(cube.texture);
    env?.dispose(); env = next;
    return next.texture;
  } };
}

const PARS = `
  varying vec3 vRw; varying vec3 vRn;
  uniform highp sampler2DArray uCol, uRel; uniform sampler2D uMap; uniform samplerCube uSky;
  uniform float uHalf, uNightK, uDay; uniform vec3 uSunC;
  float rh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(rh(i), rh(i+vec2(1,0)), f.x), mix(rh(i+vec2(0,1)), rh(i+1.), f.x), f.y); }
  /** Thin out whatever stands between the lens and the rider. */
  void clearView(vec3 p, float a, float b){ float d = distance(p, cameraPosition); if (d < b && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(a, b, d)) discard; }
  vec4 campusAt(vec2 p){ return texture2D(uMap, vec2(p.x + uHalf, uHalf - p.y) / (2. * uHalf)); }
  vec3 surf(vec2 q, float l){ vec3 c = texture(uCol, vec3(q, l)).rgb; return c * c; }
  vec3 viewN(vec3 n){ return normalize((viewMatrix * vec4(n, 0.)).xyz); }`;

// roads that run under a building: leave the wall open there
const CUT = 'if (vRw.y > .034 && vRw.y < 4.4) { vec2 pw = texture2D(uPass, (vRw.xz + uHalf) / (2. * uHalf)).rg; if (pw.r > .5 && vRw.y < pw.g * 6.) discard; }';

// The same lamp light with a direction, for things seen up close: it comes from where the baked map gets brighter, and glints on smooth paint.
const SHAPED = `if (uNightK > .01) { vec3 rN = normalize((vec4(normal, 0.) * viewMatrix).xyz), rV = normalize(cameraPosition - vRw); vec2 rE = vec2(1.7, 0.);
        float here = campusAt(vRw.xz).b; vec2 to = vec2(campusAt(vRw.xz + rE.xy).b - campusAt(vRw.xz - rE.xy).b, campusAt(vRw.xz + rE.yx).b - campusAt(vRw.xz - rE.yx).b);
        vec3 rL = normalize(vec3(to.x * 1.6, .10 + .34 * here, to.y * 1.6)), rH = normalize(rL + rV); float up = exp(-max(vRw.y - 3.8, 0.) * .42), gloss = pow(1. - roughnessFactor, 2.);
        vec3 lampC = ${LAMP} * here * up * uNightK; outgoingLight += diffuseColor.rgb * (1. - .5 * metalnessFactor) * lampC * 3.1 * (.26 + 1.05 * pow(max(dot(rN, rL) * .5 + .5, 0.), 2.));
        outgoingLight += mix(vec3(1.), diffuseColor.rgb, metalnessFactor) * lampC * gloss * 7. * pow(max(dot(rN, rH), 0.), mix(12., 220., gloss)); }`;

/** Add world position, lamp light and an optional surface to a lit material. `form` gives the lamp light a direction, `dim` lets less of it in. */
export function dress(mat, { cut = false, form = false, dim = 1, key = '', pars = '', albedo = '', rough = '', normal = '', final = '', vertex = '', post = '', vertexPars = '', uniforms = {} } = {}) {
  if (mat.userData.ride) return mat;
  mat.userData.ride = true;
  const before = mat.onBeforeCompile, base = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => base + '|ride:' + key + (cut ? '|cut' : '') + (form ? '|form' : '') + (dim < 1 ? '|dim' + dim : '');
  mat.onBeforeCompile = function (sh, r) {
    before.call(this, sh, r);
    Object.assign(sh.uniforms, shared, uniforms);
    sh.vertexShader = 'varying vec3 vRw; varying vec3 vRn;\n' + vertexPars + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
      .replace('#include <project_vertex>', `${post}
        #include <project_vertex>
        { vec4 rp = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          rp = instanceMatrix * rp;
          #endif
          #ifdef USE_BATCHING
          rp = batchingMatrix * rp;
          #endif
          vRw = (modelMatrix * rp).xyz; vec3 rn0 = normal;
          #ifdef USE_INSTANCING
          rn0 = mat3(instanceMatrix) * rn0;
          #endif
          #ifdef USE_BATCHING
          rn0 = mat3(batchingMatrix) * rn0;
          #endif
          vRn = mat3(modelMatrix) * rn0; }`);
    let f = PARS + '\n' + pars + '\n' + sh.fragmentShader;
    if (cut) f = 'uniform sampler2D uPass;\n' + f.replace('#include <clipping_planes_fragment>', CUT + '\n#include <clipping_planes_fragment>');
    const put = (at, code) => { if (code) f = f.replace(at, at + '\n' + code); };
    put('#include <alphamap_fragment>', albedo);
    put('#include <metalnessmap_fragment>', rough);
    put('#include <normal_fragment_maps>', normal);
    // lamp light comes from the baked ground map, faded with height, so every lamp counts everywhere
    f = f.replace('#include <opaque_fragment>', `
      ${form ? SHAPED : `{ vec3 rN = normalize(vRn); vec4 cm = campusAt(vRw.xz + rN.xz * 1.2);
        float up = exp(-max(vRw.y - 3.8, 0.) * .42), face = .62 + .38 * abs(rN.y);
        outgoingLight += diffuseColor.rgb * ${LAMP} * cm.b * up * face * uNightK * ${(3.1 * dim).toFixed(2)}; }`}
      ${final}
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.needsUpdate = true;
  return mat;
}

/** Trains: lamp light with a direction on the paint, and panes that mirror the sky at a slant. */
export const coach = ({ shell, nose, glass, glassBack }) => {
  for (const m of [shell, nose]) dress(m, { key: 'coach', form: true });
  for (const m of [glassBack, glass]) dress(m, { key: 'coach-glass', final: `{ vec3 V = normalize(vRw - cameraPosition), n = normalize(vRn); if (dot(n, V) > 0.) n = -n; vec3 R = reflect(V, n); float F = .05 + .95 * pow(1. - max(-dot(V, n), 0.), 5.), a = diffuseColor.a * .72;
    vec3 sk = min(textureCube(uSky, vec3(R.x, abs(R.y) + .02, R.z), 2.6 * uNightK).rgb, vec3(3.)); outgoingLight = (outgoingLight * a * .35 * (1. - F) + sk * F) / max(a + F * (1. - a), 1e-3); diffuseColor.a = a + F * (1. - a); }` });
};

const ANGLE = [Math.cos(.4636), Math.sin(.4636)].map((v) => v.toFixed(5));
/** A ground layer. `layer` is the surface, `span` its size in metres. */
export function groundMaterial(kind, opts = {}) {
  const { span = 4, tint = [1, 1, 1], flat = true, lawn = false, rough = .92, wet = 0 } = opts;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide, ...(flat ? { depthTest: false, depthWrite: false } : {}) });
  const v3 = (a) => `vec3(${a.map((x) => x.toFixed(3)).join(',')})`;
  return dress(m, {
    key: 'ground' + kind + span + tint + lawn + wet,
    pars: 'vec2 gQ; vec4 gR; float gL;',
    albedo: `
      gQ = mat2(${ANGLE[0]}, ${ANGLE[1]}, -${ANGLE[1]}, ${ANGLE[0]}) * vRw.xz / ${span.toFixed(2)}; gL = ${LAYER[kind].toFixed(1)};
      ${lawn ? `bool court = !(vColor.g > vColor.r * 1.02 && vColor.g > vColor.b * 1.02); if (court) gL = ${LAYER.asphalt.toFixed(1)};` : ''}
      gR = texture(uRel, vec3(gQ, gL));
      { vec3 c = surf(gQ, gL);
        // a second, larger sample hides the repeat
        c = mix(c, surf(gQ.yx * .37 + 3.3, gL), ${lawn ? '.45' : '.18'});
        float wide = rn(vRw.xz * .043) * .6 + rn(vRw.xz * .19) * .4;
        c *= .78 + .44 * wide;
        ${lawn ? `if (court) c = vColor.rgb * vColor.rgb * .9 + c * .6; else { c *= mix(vec3(1.0,.98,.9), vec3(1.25,1.12,.86), smoothstep(.45,.75, rn(vRw.xz * .027 + 9.))); }` : ''}
        vec4 cm = campusAt(vRw.xz);
        c *= mix(1., .50, smoothstep(.0, .75, cm.g)) * mix(1., .80, cm.a);
        diffuseColor.rgb = c * ${v3(tint)} * mix(.62, 1., gR.a); }`,
    rough: `roughnessFactor = clamp(gR.b * ${rough.toFixed(2)} + .06, .1, 1.);`,
    normal: `{ vec2 n = (gR.rg * 2. - 1.); n = mat2(${ANGLE[0]}, -${ANGLE[1]}, ${ANGLE[1]}, ${ANGLE[0]}) * n; normal = viewN(vec3(n.x, 1., n.y)); }`,
  });
}

const WALL_PARS = 'vec4 wR; vec3 wT; bool wUp; float wK;';
const WALL_ALBEDO = (guard) => `
  { vec3 wN = normalize(vRn); wUp = abs(wN.y) > .5; wT = wUp ? vec3(1.,0.,0.) : normalize(vec3(-wN.z, 0., wN.x));
    vec2 q = wUp ? vRw.xz : vec2(dot(vRw, wT), vRw.y);
    #ifdef USE_COLOR
    vec3 paint = vColor.rgb;
    #else
    vec3 paint = diffuse;
    #endif
    float red = smoothstep(1.35, 1.75, paint.r / max(paint.b, .01)) * step(.03, paint.r);
    float brick = wUp ? 0. : step(.5, red); float L = brick > .5 ? ${LAYER.brick.toFixed(1)} : ${LAYER.concrete.toFixed(1)};
    q /= brick > .5 ? 1.6 : 4.8; wK = ${guard};
    wR = texture(uRel, vec3(q, L)); vec3 c = surf(q, L) / (brick > .5 ? .50 : .62);
    if (brick > .5) diffuseColor.rgb *= vec3(.86, .92, .98);
    float streak = rn(vec2(dot(vRw, wT) * 1.7, vRw.y * .09)) * .6 + rn(vec2(dot(vRw, wT) * 6., vRw.y * .22)) * .4;
    c *= wUp ? .9 : .80 + .30 * streak;
    float low = wUp ? 1. : mix(.60, 1., smoothstep(0., 2.6, vRw.y));
    diffuseColor.rgb *= mix(vec3(1.), c * low, wK); }`;
/** Brick where the model is red, cast concrete elsewhere. */
export const wall = (mat, guard = '1.', key = 'wall') => dress(mat, { cut: true,
  key: key + guard, pars: WALL_PARS, albedo: WALL_ALBEDO(guard),
  rough: 'roughnessFactor = mix(roughnessFactor, clamp(wR.b * 1.05, .3, 1.), wK * .8);',
  normal: '{ vec2 n = (wR.rg * 2. - 1.) * wK; vec3 g = normalize(vRn); vec3 w = wUp ? vec3(n.x, g.y, n.y) : wT * n.x + vec3(0., n.y, 0.) + g; normal = viewN(w); }',
});

// Rooms behind the glass, worked out per pixel from the direction you look in ("interior mapping").
const ROOM = `
  vec3 roomTone(float s){ return s < .3 ? vec3(.66,.60,.50) : s < .55 ? vec3(.56,.60,.62) : s < .8 ? vec3(.70,.68,.64) : vec3(.40,.47,.50); }
  float gPx;
  vec3 books(vec2 p, float s){ // p in metres
    float row = floor(p.y / .36), y = fract(p.y / .36), x = p.x * 22. + rh(vec2(row, s)) * 9.; float id = floor(x), h = .62 + .3 * rh(vec2(id, row + s));
    vec3 c = .10 + .42 * vec3(rh(vec2(id, row)), rh(vec2(id + 5., row)), rh(vec2(id + 9., row))); c = mix(c, vec3(.33,.14,.08), .35);
    float soft = smoothstep(.012, .035, gPx); c = mix(c, vec3(.20,.13,.09), soft);
    if (gPx > .07) return vec3(.19,.13,.09);
    return y > .93 || y < .02 ? vec3(.30,.20,.12) : y < h ? c * (.6 + .4 * smoothstep(0., .25, fract(x)) ) : vec3(.035);
  }
  /** P world point on the pane, V ray, N outward normal, y0 floor height, fh storey, on 0..1 lamps, tone lamp colour */
  vec3 room(vec3 P, vec3 V, vec3 N, float y0, float fh, float W, float on, vec3 tone, float seed){
    vec3 T = normalize(vec3(-N.z, 0., N.x)); float u = dot(P, T) + seed * 1.37;
    vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), .02));
    gPx = length(fwidth(P));
    float cell = floor(u / W), lvl = floor((P.y - y0) / fh); vec3 p = vec3(u - cell * W, P.y - y0 - lvl * fh, 0.);
    float s1 = rh(vec2(cell + 3., lvl + seed)), s2 = rh(vec2(cell + 17., lvl * 3. + seed)), s3 = rh(vec2(cell + 31., lvl + 7. + seed));
    float D = 4.2 + 3.6 * s1;
    vec3 q = vec3(d.x > 0. ? W : 0., d.y > 0. ? fh - .35 : 0., D);
    vec3 t3 = (q - p) / vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, d.z);
    float t = min(min(max(t3.x, 0.), max(t3.y, 0.)), t3.z); vec3 h = p + d * t;
    vec3 base = roomTone(s2), c; float glowK = 0.;
    if (t == t3.z) { c = base; float dx = abs(h.x - W * (.25 + .5 * s3)); if (s1 > .45 && h.y < 2.25) c = books(h.xy, s1); else if (dx < .48 && h.y < 2.1) c = vec3(.30,.19,.11); else if (h.y > 1.0 && h.y < 2.1 && s3 > .6) c = vec3(.80,.82,.82); }
    else if (t == t3.y) { if (d.y > 0.) { c = vec3(.72); vec2 g = vec2(fract(h.x / (W * .5)) - .5, fract(h.z / 1.8) - .5); glowK = step(abs(g.x), .30) * step(abs(g.y), .10); } else c = mix(vec3(.26,.18,.12), vec3(.22,.23,.25), step(.5, s2)) * (.8 + .2 * step(.5, fract(h.x * 2.))); }
    else { c = base * .86; if (s2 > .5 && h.y < 2.1 && h.z > .8) c = books(h.zy, s2 + 2.); }
    float depth = h.z;
    // furniture and people stand on a plane part way in
    float zf = 1.3 + 1.5 * s3, tf = zf / d.z;
    if (tf < t) { vec3 f = p + d * tf; float m = fract(f.x / 1.55), k = floor(f.x / 1.55), r = rh(vec2(k + cell * 5., lvl + s1)); vec3 fc = vec3(-1.);
      if (f.y < .76 && f.y > .70) fc = vec3(.46,.33,.21);
      else if (f.y < .70 && (abs(m - .06) < .025 || abs(m - .94) < .025)) fc = vec3(.10);
      else if (r > .45 && f.y > .80 && f.y < 1.18 && abs(m - .5) < .19) { fc = vec3(.035); if (abs(m - .5) < .172 && f.y > .83 && f.y < 1.15) { fc = vec3(.10,.17,.26) * 1.0; glowK = .28 * step(.6, r); } }
      if (r < .34) { vec2 b = vec2((m - .5) * 1.55, f.y); vec3 shirt = .10 + .5 * vec3(rh(vec2(k, 3.)), rh(vec2(k, 5.)), rh(vec2(k, 8.)));
        if (length(b - vec2(0., 1.27)) < .115) fc = b.y > 1.30 ? vec3(.06,.045,.035) : vec3(.50,.34,.25); else if (length((b - vec2(0., .87)) * vec2(1., .62)) < .19 && b.y < 1.17) fc = shirt; }
      if (fc.x >= 0.) { c = fc; depth = zf; if (f.y < 1.0) glowK = 0.; }
    }
    float fall = 1. / (1. + depth * .42);
    vec3 dayL = vec3(.62,.70,.80) * fall * uDay * .62 + vec3(1.,.93,.82) * on * .16;
    vec3 nightL = tone * on * (.62 + .22 * h.y / fh) * 1.05 + vec3(.014,.018,.030) * fall;
    vec3 col = c * mix(dayL, nightL, uNightK) + tone * glowK * on * mix(.5, 2.6, uNightK);
    // blinds, drawn down by a different amount in each bay
    float drop = s3 > .52 ? (.25 + .6 * s2) * fh : 0.;
    if (p.y > fh - .35 - drop) { float slat = mix(.72 + .28 * smoothstep(.15, .5, abs(fract(p.y * 16.) - .5)), .87, smoothstep(.006, .02, gPx)); vec3 bl = vec3(.72,.69,.62) * slat; col = mix(bl * vec3(.60,.66,.74) * uDay * .42, bl * tone * on * .62 + bl * .012, uNightK); }
    return col;
  }
  /** A covered link between buildings: floor, ceiling lamps and a handrail, and out through the windows on the far side. D is its width. */
  vec3 corridor(vec3 P, vec3 V, vec3 N, float y0, float fh, float D){
    vec3 T = normalize(vec3(-N.z, 0., N.x)); vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), .02));
    float lvl = floor((P.y - y0) / fh), top = fh - .35; vec3 p = vec3(dot(P, T), P.y - y0 - lvl * fh, 0.);
    float ty = max(((d.y > 0. ? top : 0.) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), 0.), tz = D / d.z, t = min(ty, tz);
    vec3 h = p + d * t, c = vec3(.72); float lamp = 0., open = 0.;
    if (t == tz) { c = vec3(.60,.58,.54); open = step(abs(fract(h.x / 2.4) - .5), .465) * step(.95, h.y) * step(h.y, top - .22) * step(.03, abs(h.y - 1.08)); if (h.y < .12) c *= .45; }
    else if (d.y > 0.) lamp = step(abs(fract(h.x / 3.2) - .5), .20) * step(abs(h.z / D - .5), .09);
    else c = vec3(.25,.26,.28) * (.93 + .07 * step(.03, fract(h.x / 1.2)));
    vec3 tone = vec3(1.,.87,.68); float fall = 1. / (1. + h.z * .16);
    vec3 col = c * mix(vec3(.62,.70,.80) * fall * uDay * .80 + tone * .10, tone * (.50 + .16 * h.y / fh) + vec3(.014,.018,.030), uNightK) + tone * lamp * mix(.4, 2.2, uNightK);
    // looking down through both windows there is ground behind them, darker than the haze at the bottom of the sky picture
    vec3 beyond = min(textureCube(uSky, V).rgb, vec3(2.)) * mix(vec3(.82), vec3(.30,.37,.36), smoothstep(0., .06, -V.y));
    return mix(col, beyond + tone * .035 * uNightK, open);
  }
  /** Glass over a room: the room, tinted, under a reflection of the sky and tree line. */
  vec3 pane(vec3 P, vec3 N, vec3 inside, vec3 tint, float base){
    vec3 V = normalize(P - cameraPosition); vec3 T = normalize(vec3(-N.z, 0.0001, N.x));
    vec2 id = floor(vec2(dot(P, T) / 1.7, P.y / 1.95)); vec2 w = vec2(rn(vec2(dot(P, T) * .55, P.y * .55)), rn(vec2(dot(P, T) * .55 + 40., P.y * .55))) - .5;
    vec3 n = normalize(N + T * ((rh(id) - .5) * .022 + w.x * .030) + vec3(0., (rh(id + 9.) - .5) * .022 + w.y * .030, 0.));
    vec3 R = reflect(V, n); float F = base + (1. - base) * pow(1. - max(dot(-V, n), 0.), 5.);
    return inside * tint * (1. - F) + min(textureCube(uSky, R).rgb, vec3(3.)) * F;
  }`;

const isWall = 'abs(normalize(vRn).y) < .5';
/** Glass quads of the close-up facades. */
export const facadeGlass = (mat) => dress(mat, { cut: true,
  key: 'glass-f', pars: ROOM + '\nvarying vec3 vPane;', vertexPars: 'attribute vec3 pane; varying vec3 vPane;\n', vertex: 'vPane = pane;',
  final: `{ vec3 N = normalize(vRn); if (dot(N, vRw - cameraPosition) > 0.) N = -N;
    float on = smoothstep(.02, .25, vGlow.r); vec3 V = normalize(vRw - cameraPosition);
    // the great hall under the glass vault: warm light from below, darker towards the crown
    vec3 hall = vGlow.b > vGlow.r ? vec3(.46,.31,.155) * (.30 + .70 * exp(-max(vRw.y - 11., 0.) * .16)) * (.88 + .2 * rn(vRw.xz * .22)) * (.25 + 1.9 * diffuseColor.g) : vGlow;
    if (vPane.z > .5) { float s = floor(mod(vPane.z, 97.)); vec3 tone = mix(vec3(1.,.70,.38), vec3(1.,.84,.62), rh(vec2(s, 4.)));
      float link = fract(vPane.z) * 10.;
      vec3 c = link > 1. ? corridor(vRw, V, N, vPane.x, vPane.y, link) : room(vRw, V, N, vPane.x, vPane.y, 4.6, on * (.75 + .5 * vGlow.r), tone, s);
      outgoingLight = pane(vRw, N, c, vec3(.86,.94,.93), .13); }
    else if (${isWall}) outgoingLight = pane(vRw, N, mix(vGlow * .25, hall, uNightK) + diffuseColor.rgb * .25 * mix(1., .08, uNightK), vec3(.9), .13);
    else { vec3 R = reflect(V, N); float F = .10 + .9 * pow(1. - abs(dot(V, N)), 5.); outgoingLight = mix(mix(outgoingLight * .55, hall, uNightK), textureCube(uSky, R).rgb, F); } }`,
});
/** Glass of the two landmark models: brightness of the vertex colour says which panes are lit. */
export const landmarkGlass = (mat) => dress(mat, { cut: true,
  key: 'glass-l', pars: ROOM,
  final: `{ vec3 N = normalize(vRn); if (${isWall}) { vec3 V = normalize(vRw - cameraPosition); float on = smoothstep(.33, .8, vColor.r);
      vec3 tone = mix(vec3(1.,.74,.42), vColor.rgb, .45); vec3 c = room(vRw, V, N, .9, 3.58, 4.2, on, tone, 5.);
      float silver = step(.54, vColor.b) * step(vColor.r, .445);
      outgoingLight = pane(vRw, N, mix(c, vec3(.10,.16,.24) * uDay, silver * .8), vec3(.86,.93,.95), mix(.14, .42, silver)); } }`,
});
/** The plain massing buildings, whose windows are drawn in the shader. */
export const massing = (mat) => {
  wall(mat, '(1. - wMask) * step(-.5, vWuv.z)', 'massing');
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-rooms';
  mat.onBeforeCompile = function (sh, r) {
    compile.call(this, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + ROOM)
      .replace('#include <opaque_fragment>', `
        if (wMask > .01 && ${isWall}) { vec3 N = normalize(vRn); if (dot(N, vRw - cameraPosition) > 0.) N = -N; vec3 V = normalize(vRw - cameraPosition);
          float fh = max(vBinfo.w, 2.6), y0 = vRw.y - vWuv.y; float on = smoothstep(.2, .6, wLit);
          float link = fract(vBinfo.y) * 20.;
          vec3 c = link > 1. ? corridor(vRw, V, N, y0, fh, link) : room(vRw, V, N, y0, fh, 4.4, on, mix(vec3(1.,.76,.46), wCol, .35), floor(vBinfo.x * 90.));
          // the opening is set back: its top and side edges fall in shadow
          outgoingLight = mix(outgoingLight, pane(vRw, N, c, vec3(.88,.94,.94), .12), clamp(wMask, 0., 1.)); }
        #include <opaque_fragment>`);
  };
  mat.roughness = .95;
  return mat;
};

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { lerp } from './util.js';

const K = (o) => ({ ...o });
// keyframes at tod = 0 (day), 0.5 (dusk), 1 (night)
const KEYS = [
  K({ top: '#7fb2e6', bot: '#dfeaf4', table: '#c9ced6', hemiSky: '#d6e6ff', hemiGnd: '#8c8f7c', hemiI: 1.15, sun: '#fff3dc', sunI: 3.1, el: 52, az: 140, night: 0.0, glow: 0.0, bloom: 0.06, exp: 1.0, env: 0.85, bulb: [0.5, 0.5, 0.48] }),
  K({ top: '#272a55', bot: '#e9905a', table: '#3a3140', hemiSky: '#8f86c4', hemiGnd: '#5c4838', hemiI: 0.62, sun: '#ff9858', sunI: 2.0, el: 11, az: 255, night: 0.8, glow: 0.22, bloom: 0.3, exp: 1.05, env: 0.45, bulb: [1.7, 1.35, 0.85] }),
  K({ top: '#04060c', bot: '#111a2e', table: '#090b10', hemiSky: '#6076c4', hemiGnd: '#1c2233', hemiI: 0.69, sun: '#a9bcff', sunI: 0.81, el: 48, az: 320, night: 1.0, glow: 0.47, bloom: 0.21, exp: 1.1, env: 0.22, bulb: [1.9, 1.5, 0.95] }),
];
const ca = new THREE.Color(), cb = new THREE.Color();
function mixC(a, b, t, out) {
  return out.copy(ca.set(a)).lerp(cb.set(b), t);
}

const TiltShift = {
  uniforms: { tDiffuse: { value: null }, uAmount: { value: 0 }, uFocus: { value: 0.52 }, uAspect: { value: 1.78 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uAmount; uniform float uFocus; uniform float uAspect; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - uFocus);
      float r = smoothstep(0.2, 0.55, d) * uAmount;
      if (r < 0.0003) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec4 acc = vec4(0.0); float tot = 0.0;
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      for (int i = 0; i < 24; i++) {
        float fi = float(i);
        float a = fi * 2.39996 + jit; float rr = sqrt((fi + 0.5) / 24.0) * r;
        vec2 o = vec2(cos(a) / uAspect, sin(a)) * rr;
        acc += texture2D(tDiffuse, vUv + o); tot += 1.0;
      }
      gl_FragColor = acc / tot;
    }`,
};

/** Soft reflections of a plain sky. They need no map data, so they can be made while it downloads. */
export function reflections(renderer) {
  const envCv = document.createElement('canvas');
  envCv.width = 64; envCv.height = 32;
  const eg = envCv.getContext('2d');
  const gr = eg.createLinearGradient(0, 0, 0, 32);
  gr.addColorStop(0, '#dfeaff'); gr.addColorStop(0.5, '#aebfd6'); gr.addColorStop(0.52, '#5a5f66'); gr.addColorStop(1, '#2c2f33');
  eg.fillStyle = gr; eg.fillRect(0, 0, 64, 32);
  const envTex = new THREE.CanvasTexture(envCv);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer);
  const sky = pm.fromEquirectangular(envTex).texture;
  pm.dispose();
  return sky;
}

export function buildEnv(renderer, scene, camera, half, sky, interactive=false) {
  const hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -half * 1.2; sc.right = half * 1.2; sc.top = half * 1.2; sc.bottom = -half * 1.2;
  sc.near = 200; sc.far = 4200;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.7;
  scene.add(sun, sun.target);

  // gradient sky + matching soft reflections (see reflections above)
  const skyCv = document.createElement('canvas');
  skyCv.width = 4; skyCv.height = 256;
  const skyTex = new THREE.CanvasTexture(skyCv);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog('#000000', 3200, 9500);

  scene.environment = sky;

  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.28, 0.25, 1.06);
  composer.addPass(bloom);
  const tilt = new ShaderPass(TiltShift);
  composer.addPass(tilt);
  composer.addPass(new OutputPass());
  if(interactive){
    // Only the scene rasterizer needs depth and 4x MSAA. The tilt shader
    // already consumes resolved pixels, and output goes straight to screen.
    const post=composer.renderTarget1;
    post.samples=0;
    post.depthBuffer=false;
    const draw=composer.render.bind(composer);
    composer.render=delta=>{
      composer.readBuffer=composer.renderTarget2;
      composer.writeBuffer=post;
      draw(delta);
    };
  }

  const state = { tod: -1, night: 1, shadowView: 0, eased: false };
  const tmp = new THREE.Color();

  function setTod(tod, hooks) {
    tod = Math.min(1, Math.max(0, tod));
    if (Math.abs(tod - state.tod) < 1e-4) return;
    state.tod = tod;
    const i = tod < 0.5 ? 0 : 1;
    const t = tod < 0.5 ? tod / 0.5 : (tod - 0.5) / 0.5;
    const a = KEYS[i], b = KEYS[i + 1];
    const g = skyCv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + mixC(a.top, b.top, t, tmp).getHexString());
    grad.addColorStop(0.62, '#' + mixC(a.bot, b.bot, t, tmp).getHexString());
    grad.addColorStop(1, '#' + mixC(a.table, b.table, t, tmp).getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    skyTex.needsUpdate = true;
    mixC(a.table, b.table, t, scene.fog.color);
    mixC(a.hemiSky, b.hemiSky, t, hemi.color);
    mixC(a.hemiGnd, b.hemiGnd, t, hemi.groundColor);
    hemi.intensity = lerp(a.hemiI, b.hemiI, t);
    mixC(a.sun, b.sun, t, sun.color);
    sun.intensity = lerp(a.sunI, b.sunI, t);
    const el = THREE.MathUtils.degToRad(lerp(a.el, b.el, t)), az = THREE.MathUtils.degToRad(lerp(a.az, b.az, t));
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if(location.search.includes('alumni')&&tod<.40){
      sunDir.set(.84,.55,.21).normalize();
      sun.intensity=3.14
    }
    fitShadow(fit.x, fit.z, fit.r, true);
    bloom.strength = lerp(a.bloom, b.bloom, t);
    renderer.toneMappingExposure = lerp(a.exp, b.exp, t);
    scene.environmentIntensity = lerp(a.env, b.env, t);
    state.night = lerp(a.night, b.night, t);
    hooks({
      night: state.night,
      glow: lerp(a.glow, b.glow, t),
      bulb: [lerp(a.bulb[0], b.bulb[0], t), lerp(a.bulb[1], b.bulb[1], t), lerp(a.bulb[2], b.bulb[2], t)],
      table: mixC(a.table, b.table, t, tmp).clone(),
    });
  }

  // The shadow map only covers what the camera is looking at, so close shots get crisp shadows.
  const sunDir = new THREE.Vector3(0.3, 0.8, 0.5), fit = { x: 0, z: 0, r: half * 1.2 };
  const LEVELS = [26, 40, 62, 96, 150, 235, 365, 570, half * 1.2];
  const right = new THREE.Vector3(), up = new THREE.Vector3(), c3 = new THREE.Vector3();
  function fitShadow(x, z, want, force = false) {
    const r = LEVELS.find((l) => l >= Math.min(want, half * 1.2)) || half * 1.2;
    // snap the centre to whole shadow texels so edges do not crawl as the camera moves
    right.crossVectors(sunDir, THREE.Object3D.DEFAULT_UP).normalize();
    up.crossVectors(right, sunDir).normalize();
    const texel = (2 * r) / sun.shadow.mapSize.x;
    c3.set(x, 0, z);
    const u = Math.round(c3.dot(right) / texel) * texel, v = Math.round(c3.dot(up) / texel) * texel, w = c3.dot(sunDir);
    c3.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(sunDir, w);
    if (!force && r === fit.r && Math.abs(c3.x - sun.target.position.x) < 1e-4 && Math.abs(c3.z - sun.target.position.z) < 1e-4) return;
    // A new coverage area needs an immediate redraw, unlike small solar changes.
    if (!force) state.shadowView++;
    fit.x = x; fit.z = z; fit.r = r;
    sun.shadow.needsUpdate = true;
    sun.target.position.copy(c3);
    sun.position.copy(c3).addScaledVector(sunDir, 2200);
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r;
    sc.updateProjectionMatrix();
    sun.shadow.normalBias = Math.max(0.03, texel * 1.6);
    sun.shadow.bias = -0.00012;
  }

  function resize(w, h, dpr) {
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    tilt.uniforms.uAspect.value = w / h;
  }

  /** Plainer light for a device that cannot keep up: no glow, and a smaller shadow map. Neither needs new shaders. */
  function ease(on) {
    state.eased = on;
    bloom.enabled = !on;
    sun.shadow.mapSize.setScalar(on ? 1024 : 2048);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    fitShadow(fit.x, fit.z, fit.r, true);
    state.shadowView++;
  }

  return { composer, bloom, tilt, sun, hemi, setTod, resize, state, fitShadow, ease };
}

// The side a shadow is drawn from, as three's shadow pass chooses it.
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

/**
 * Hand every shader of the first frame to the driver at once: the scene, its shadows and the fullscreen passes.
 * compileAsync only knows about the first of those; the others used to follow one by one, each waiting for the last.
 */
export async function warmShaders(renderer, scene, camera, env) {
  const passes = new THREE.Scene(), flat = new THREE.PlaneGeometry(2, 2), { bloom, tilt } = env;
  flat.deleteAttribute('normal'); // like the passes' own triangle, or the shaders differ
  for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial, tilt.material]) passes.add(new THREE.Mesh(flat, m));
  const fog = scene.fog, own = new Map(), casters = new THREE.Group();
  scene.traverse((o) => {
    if (!o.castShadow || !o.isMesh || Array.isArray(o.material)) return;
    const m = o.material, d = o.customDepthMaterial || new THREE.MeshDepthMaterial();
    d.side = m.shadowSide ?? SHADOW_SIDE[m.side];
    for (const k of ['map', 'alphaMap', 'alphaTest', 'clipShadows', 'clipIntersection']) d[k] = m[k];
    d.clippingPlanes = m.clipShadows ? m.clippingPlanes : null;
    own.set(o, m);
    o.material = d;
    casters.children.push(o); // borrowed, not moved: the mesh keeps its parent
  });
  // Compile for the target the composer draws into, or it all happens twice.
  renderer.setRenderTarget(env.composer.readBuffer);
  scene.fog = null; // shadows have none
  renderer.compile(casters, camera, scene);
  scene.fog = fog;
  for (const [o, m] of own) o.material = m;
  renderer.compile(passes, camera);
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
}

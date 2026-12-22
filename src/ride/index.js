// Ride mode (/?ride): cross the campus at eye level by bike or on foot, by day or night.
// It reuses the campus, trains and people of the main game, and never touches the saved life.
import * as THREE from 'three';
import './ride.css';
import { EN } from '../locale.js';
import { buildPassages, findPassages, passageMap, passageTest } from './passages.js';
import { clamp, lerp, smooth, unflat } from '../util.js';
import { localLights } from '../detail/horizon.js';
import { bakeSurfaces, bakeCampus, bakeHeights, solidGrid } from './bake.js';
import { shared, buildSky, dress, coach, groundMaterial, wall, facadeGlass, landmarkGlass, massing } from './look.js';
import { buildPlants } from './plants.js';
import { buildRider } from './rider.js';
import { crowdView } from '../detail/crowd-view.js';
import { trafficCar, carPaint, parkingView } from './car.js';
import { buildTrip } from './trip.js';
import { bumpMap, crowdAside, trainPush } from './bumps.js';
import { along } from './steer.js';

const t = (zh, en) => (EN ? en : zh);
const STOPS = [['dc', 'DC', 'Davis Centre'], ['mc', 'MC', t('数学楼', 'Math & Computer')], ['dp', 'LIB', 'Dana Porter'], ['qnc', 'QNC', t('量子纳米中心', 'Quantum-Nano')], ['e7', 'PSE', 'E7'], ['slc', 'SLC', 'SLC'], ['pac', 'PAC', 'PAC'], ['v1', 'V1', 'V1'], ['rch', 'RCH', 'RCH'], ['stc', 'STC', t('理科教学楼', 'Science Teaching')], ['hh', 'HH', t('文科楼', 'Hagey Hall')], ['rev', 'REV', 'REV'], ['opt', 'OPT', t('视光学院', 'Optometry')], ['uwp', 'UWP', 'UWP']];
const KEYS = [ // day, dusk, night
  { el: 40, az: -38, sun: '#fff0d6', sunI: 4.3, hemi: .22, env: .95, exp: .80, bloom: .05, fog: [.60, .72, .86], far: 1700 },
  { el: 9, az: -78, sun: '#ffa05c', sunI: 3.6, hemi: .14, env: 1.0, exp: 1.06, bloom: .16, fog: [.62, .45, .36], far: 1300 },
  { el: 46, az: 42, sun: '#a8bcff', sunI: .42, hemi: .05, env: 1.0, exp: 1.3, bloom: .24, fog: [.026, .030, .050], far: 900 },
];

export async function startRide({ data, scene, sim, camera, renderer, env, detail, bld, world, labels, applyTod, params }) {
  const H = data.meta.half, coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const onTrip = params.has('trip'); // opened inside the main game to follow one student
  const tier = { low: params.has('low') || (coarse && !params.has('high')) };
  document.body.classList.add('riding');
  const marks = [], pause = (n = '') => (marks.push([n, Math.round(performance.now())]), new Promise((r) => setTimeout(r)));
  labels.group.visible = false;
  scene.getObjectByName('lamp-pools').visible = false;
  shared.uHalf.value = H;
  await pause('start');

  // ---- what can be hit, and how high the ground is
  scene.updateMatrixWorld(true);
  const wallAt = solidGrid(data), passages = findPassages(data, wallAt), under = passageTest(passages), solid = (x, z) => { const b = wallAt(x, z); return b && under(x, z).in > 0 ? null : b; }, flats = world.group.children.filter((m) => m.isMesh && !m.isInstancedMesh && m.renderOrder <= -88 && m.renderOrder >= -100);
  const notGround = (o) => o === sim.group || o === detail.inside?.group || flats.includes(o) || (o.material?.transparent && !o.isInstancedMesh);
  const groundAt = bakeHeights(renderer, scene, notGround, H);
  const walls = new Set([detail.facades.group, detail.facades.top, bld.mesh, detail.station?.people.mesh, ...['crowns', 'cones', 'trunks'].map((n) => world.group.getObjectByName(n))]), cabs = world.group.children.findIndex((o) => o.userData.horizon === 'cab'); walls.add(world.group.children[cabs - 1]);
  const bumps = bumpMap({ scene, skip: (o) => notGround(o) || walls.has(o) || o.name === 'buildings-proxy', floor: groundAt, H });
  for (const [x, z] of detail.fountain?.keep || []) bumps.disc(x, z, .15); // nobody rides into the pool
  const heightAt = (x, z) => { const h = groundAt(x, z); return h > .3 && under(x, z).in > 0 ? 0 : h; };
  shared.uPass.value = passageMap(passages, H, tier.low ? 2048 : 4096); scene.add(buildPassages(passages, wallAt));
  await pause('heights'); // and where things stand in the way

  // ---- surfaces
  const tex = bakeSurfaces(renderer, tier.low ? 512 : 1024);
  shared.uCol.value = tex.colour; shared.uRel.value = tex.relief;
  const blobs = [];
  scene.traverse((o) => { for (const l of o.userData.leaves || []) blobs.push({ at: l.at.clone().applyMatrix4(o.matrixWorld), r: l.r, hex: l.hex }); });
  const sky = buildSky(renderer); scene.background = null; scene.add(sky.dome);
  const plants = buildPlants({ scene, world, data, renderer, tier, blobs });
  for (const q of plants.trees) bumps.disc(q.x, q.z, clamp(.27 * q.s, .15, .5));
  const bulbs = world.group.children.find((o) => o.isInstancedMesh && o.geometry.type === 'CylinderGeometry' && o.material.type === 'MeshBasicMaterial'), lampSpots = [], m4 = new THREE.Matrix4();
  for (let i = 0; i < bulbs.count; i++) { bulbs.getMatrixAt(i, m4); lampSpots.push([m4.elements[12], m4.elements[14]]); }
  shared.uMap.value = bakeCampus(renderer, { data, world, trees: plants.trees, lamps: lampSpots, size: tier.low ? 2048 : 4096 });
  await pause('campus');

  const layers = {
    '-99': groundMaterial('grass', { span: 3.4 }), '-98': groundMaterial('grass', { span: 3.4, lawn: true }), '-97': groundMaterial('asphalt', { span: 4.6, tint: [1.1, 1.1, 1.12] }),
    '-95': groundMaterial('asphalt', { span: 4.6, tint: [1.15, 1.14, 1.12] }), '-94': groundMaterial('asphalt', { span: 4.6 }), '-93': groundMaterial('asphalt', { span: 4.6, tint: [.92, .92, .95] }),
    '-92': groundMaterial('setts', { span: 2.4, tint: [.86, .85, .84] }), '-91': groundMaterial('slabs', { span: 3.6, tint: [.80, .79, .78] }), '-89': groundMaterial('gravel', { span: 2.6 }),
  };
  for (const m of flats) if (layers[m.renderOrder]) m.material = layers[m.renderOrder];
  const base = groundMaterial('grass', { span: 3.4, flat: false }); base.vertexColors = false; world.ground.material = base;
  const water = flats.find((m) => m.renderOrder === -96);
  if (water) dress(water.material, { key: 'water', pars: 'uniform float uClock;', final: `{ vec3 V = normalize(vRw - cameraPosition); vec2 w = vRw.xz; vec3 n = normalize(vec3(rn(w * 2.1 + uClock * .7) + rn(w * 5.3 - uClock) * .5 - .75, 9., rn(w * 2.1 + 40. - uClock * .6) + rn(w * 5.3 + 9. + uClock) * .5 - .75)); vec3 R = reflect(V, n); float F = .04 + .96 * pow(1. - max(-V.y, 0.), 5.); outgoingLight = mix(vec3(.020,.045,.045) * mix(1., .1, uNightK), textureCube(uSky, vec3(R.x, abs(R.y), R.z)).rgb, F); }` });

  // detailed figures close by, simple ones further away
  const crowds = [sim, detail.station, detail.inside].filter((s) => s?.people).map((s) => crowdView(s.group, s.people, sim.glow, sim.clip, tier.low ? 9 : 20));

  // better cars for the traffic, in the same places
  let parking = null;
  { const car = trafficCar(tier.low ? 14 : 36, !tier.low), { carBody, carCab } = sim; carBody.geometry = car.body; carBody.material = carPaint(); carCab.geometry = car.wheels; carCab.material.metalness = .5; carCab.material.roughness = .4; for (const m of [sim.vHead, sim.vTail]) m.count = 0;
    const cab = world.group.children.find((o) => o.userData.horizon === 'cab'), body = world.group.children[world.group.children.indexOf(cab) - 1]; body.material = carPaint(); parking = parkingView(world.group, body, cab, carCab.material, tier.low); }

  const { facades, sites } = detail;
  for (const g of [facades.group, facades.top]) { wall(g.children[0].material); facadeGlass(g.children[1].material); }
  for (const root of sites.group.children) { wall(root.children[0].material); landmarkGlass(root.children[2].material); }
  massing(bld.mesh.material); coach(sim.fleet.mats);
  // The crowd is drawn with large heads so it reads from the air. At eye level, use natural proportions.
  const FIGURE = { key: 'figure', albedo: 'clearView(vRw, .8, 2.8);', post: `{ float hd = pl.y == 5. || pl.x == 3. || pl.x == 6. || pl.z == 8. ? 1. : (pl.y == 0. && pl.z == 0. && pl.x != 0. ? smoothstep(1.34, 1.43, position.y) : 0.);
    transformed = mix(transformed, vec3(0., 1.405, .012) + (transformed - vec3(0., 1.405, .012)) * vec3(.70, .74, .72), hd); transformed.y *= 1.04; }` };
  const own = new Set(); plants.group.traverse((o) => own.add(o)); sim.group.traverse((o) => own.add(o));
  scene.traverse((o) => {
    const m = o.material;
    if (!m || Array.isArray(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial) || m.userData.ride) return;
    if (!own.has(o) && !o.isInstancedMesh && m.vertexColors && !m.transparent && m.isMeshStandardMaterial) wall(m);
    else dress(m, o.geometry.attributes.pl ? FIGURE : o.isInstancedMesh ? { key: 'prop', albedo: 'clearView(vRw, .8, 3.);' } : { key: 'plain', cut: !own.has(o) });
  });
  // Only the nearest lamps are real lights; the rest of the lamp light is in the baked map.
  const lights = []; scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) lights.push(o); });
  const pool = Array.from({ length: Math.min(lights.length, tier.low ? 2 : 5) }, () => { const l = new THREE.PointLight('#fff', 0, 10, 2); scene.add(l); return l; });
  for (const l of lights) l.visible = false;
  const lightAt = lights.map((l) => l.getWorldPosition(new THREE.Vector3()));
  function lamps() {
    const near = lights.map((l, i) => [lightAt[i].distanceToSquared(pos), l, lightAt[i]]).sort((a, b) => a[0] - b[0]);
    pool.forEach((p, i) => { const [, l, w] = near[i]; p.position.copy(w); p.color.copy(l.color); p.intensity = l.intensity; p.distance = l.distance; p.decay = l.decay; });
  }
  const rider = buildRider(scene, { fine: !tier.low }), trip = onTrip ? buildTrip({ data, scene, solid, block: (x, z) => bumps.near(x, z, .1), rider }) : null;
  localLights(scene);
  scene.traverse((o) => { if (o.isPoints && o.material.size === 7) o.material.size = 1.9; });
  await pause('materials');

  // ---- light
  const { sun, hemi, bloom, tilt, composer } = env, sc = sun.shadow.camera, sunDir = shared.uSunD.value, tmpC = new THREE.Color();
  sun.shadow.mapSize.setScalar(tier.low ? 2048 : 4096); sun.shadow.map?.dispose(); sun.shadow.map = null;
  const REACH = tier.low ? 46 : 84;
  sc.left = sc.bottom = -REACH; sc.right = sc.top = REACH; sc.near = 20; sc.far = 700; sc.updateProjectionMatrix();
  sun.shadow.normalBias = .045; sun.shadow.bias = -.00025; sun.shadow.radius = 1.4;
  tilt.enabled = false; bloom.threshold = 1.0; bloom.radius = .45;
  renderer.shadowMap.type = THREE.PCFShadowMap; // three switches to this on the first frame and would compile everything again
  scene.fog = new THREE.Fog(0, 25, 1500);
  let tod = params.has('night') ? 1 : params.has('dusk') ? .5 : 0, todTo = tod, lit = -1, probed = -9, tick = 0;
  const ex = new THREE.Vector3(), ey = new THREE.Vector3(), at = new THREE.Vector3();
  function setLight() {
    if (lit !== tod) {
      lit = tod; applyTod(tod); sim.pools.material.opacity *= .18;
      const i = tod < .5 ? 0 : 1, k = tod < .5 ? tod * 2 : tod * 2 - 1, a = KEYS[i], b = KEYS[i + 1], mix = (n) => lerp(a[n], b[n], k);
      const el = THREE.MathUtils.degToRad(mix('el')), az = THREE.MathUtils.degToRad(mix('az'));
      sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      sun.color.set(a.sun).lerp(tmpC.set(b.sun), k); sun.intensity = mix('sunI'); hemi.intensity = mix('hemi');
      shared.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
      const n = smooth(clamp((tod - .55) / .4, 0, 1)); shared.uNightK.value = n; shared.uDay.value = 1 - .45 * clamp(tod * 2, 0, 1) - .5 * n; sky.uniforms.uDusk.value = smooth(clamp(tod * 2, 0, 1));
      renderer.toneMappingExposure = mix('exp'); bloom.strength = mix('bloom'); bloom.threshold = 1; scene.environmentIntensity = mix('env');
      scene.fog.color.setRGB(...a.fog.map((v, j) => lerp(v, b.fog[j], k))); scene.fog.far = mix('far');
      if (Math.abs(tod - probed) > .07 || tod === todTo) { probed = tod; scene.environment = sky.probe(); }
    }
    // the shadow map is redrawn every other frame
    sun.shadow.autoUpdate = false; if (!(tick++ & 1)) sun.shadow.needsUpdate = true; else return;
    // follow the rider with the shadow map, one whole texel at a time so edges stay still
    const px = 2 * REACH / sun.shadow.mapSize.x, f = REACH * .52; at.set(pos.x + Math.sin(yaw) * f, 0, pos.z + Math.cos(yaw) * f);
    ex.crossVectors(THREE.Object3D.DEFAULT_UP, sunDir).normalize(); ey.crossVectors(sunDir, ex).normalize();
    const u = Math.round(at.dot(ex) / px) * px, v = Math.round(at.dot(ey) / px) * px, w = at.dot(sunDir);
    sun.target.position.set(0, 0, 0).addScaledVector(ex, u).addScaledVector(ey, v).addScaledVector(sunDir, w); sun.position.copy(sun.target.position).addScaledVector(sunDir, 330);
  }

  // ---- moving
  let placeT = 0, arrived = null; // just after a jump, show the building you asked for
  const pos = new THREE.Vector3(), key = new Set(), stick = { x: 0, y: 0 };
  let yaw = 0, heading = 0, speed = 0, turn = 0, riding = !params.has('walk'), first = params.has('first'), lookYaw = 0, lookPitch = 0, idle = 9, camD = 4.3, eyeY = 0;
  const hit = (x, z, y) => {
    if (Math.abs(x) > H - 8 || Math.abs(z) > H - 8) return true;
    for (const [a, b] of [[0, 0], [.36, 0], [-.36, 0], [0, .36], [0, -.36]]) if (solid(x + a, z + b) || heightAt(x + a, z + b) > y + .62) return true;
    return bumps.near(x, z, .3);
  };
  const floorAt = (x, z, y) => { let s = 0, n = 0; for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) { const h = heightAt(x + a, z + b); if (h < y + .62) { s += h; n++; } } return n ? s / n : y; };
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z); };
  // open ground on a path or square with a clear view of the building
  const walks = data.roads.filter((r) => r.k === 'path' || r.k === 'service').flatMap((r) => unflat(r.p));
  function spotFor(ref) {
    const bs = data.buildings.filter((b) => b.r === ref && !(b.k === 'part')); if (!bs.length) return null;
    const c = bs.reduce((a, b) => (b.a > a.a ? b : a)).c, ring = bs.map((b) => unflat(b.p)).flat(); const all = [];
    for (const [x, z] of walks) {
      let d = Infinity, n = null; for (const p of ring) { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; n = p; } }
      if (d < 14 || d > 46 || hit(x, z, 0)) continue;
      const tx = lerp(n[0], c[0], .35), tz = lerp(n[1], c[1], .35), L = Math.hypot(tx - x, tz - z); let clear = 0;
      for (let s = 2; s < L; s += 1.5) { const b = solid(x + (tx - x) * s / L, z + (tz - z) * s / L); if (b) { if (b.r === ref) clear = 1; break; } }
      if (!clear) continue;
      const lit2 = ((x - tx) * Math.sin(-.66) + (z - tz) * Math.cos(-.66)) / L, near = plants.trees.reduce((s, q) => s + (segD(q.x, q.z, [x, z], [tx, tz]) < 4.5 ? 1 : 0), 0), score = lit2 * 1.4 - Math.abs(d - 28) / 18 - Math.min(near, 4) * .45;
      all.push({ score, x, z, yaw: Math.atan2(tx - x, tz - z) });
    }
    return all.sort((a, b) => b.score - a.score);
  }
  // picked by eye where the front door or the best side is not the first one found
  const PICKED = { dc: [211, -132, 2.95], mc: [80.8, -78.9, -2.73], dp: [194.9, 166.8, -2.94], e7: [430.2, -179, -2.67], qnc: [10.1, 10.2, 2.55] };
  const spots = Object.fromEntries(STOPS.map(([id, ref]) => [id, PICKED[id] ? { x: PICKED[id][0], z: PICKED[id][1], yaw: PICKED[id][2] } : spotFor(ref)?.[0]]).filter(([, s]) => s));
  function goTo(id) { const s = spots[id] || spots.dc; pos.set(s.x, 0, s.z); pos.y = floorAt(s.x, s.z, .3); yaw = heading = s.yaw; speed = 0; lookYaw = lookPitch = 0; arrived = { x: s.x, z: s.z, ref: (STOPS.find((q) => q[0] === id) || STOPS[0])[1] }; placeT = 0; eyeY = pos.y; plants.frame(pos.x, pos.z); }
  goTo(params.get('ride') || 'dc');

  // ---- controls
  const canvas = renderer.domElement; canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab';
  const DRIVE = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (DRIVE[e.code]) { key.add(DRIVE[e.code]); ui.tip.classList.add('gone'); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return;
    ({ KeyN: () => act.sky(), KeyV: () => act.view(), KeyB: () => act.bike() })[e.code]?.();
  });
  addEventListener('keyup', (e) => key.delete(DRIVE[e.code])); addEventListener('blur', () => key.clear());
  const grips = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const move = e.pointerType !== 'mouse' && e.clientX < innerWidth * .5 && ![...grips.values()].some((g) => g.move);
    grips.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, move });
    if (move) { ui.stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; ui.stick.classList.add('on'); ui.tip.classList.add('gone'); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const g = grips.get(e.pointerId); if (!g) return;
    if (g.move) { const dx = e.clientX - g.x0, dy = e.clientY - g.y0, l = Math.max(1, Math.hypot(dx, dy) / 52); stick.x = dx / 52 / l; stick.y = -dy / 52 / l; ui.knob.style.transform = `translate(${stick.x * 52}px,${-stick.y * 52}px)`; }
    else { lookYaw -= (e.clientX - g.x) * .0052; lookPitch = clamp(lookPitch + (e.clientY - g.y) * .0036, -.62, .95); idle = 0; }
    g.x = e.clientX; g.y = e.clientY;
  });
  const drop = (e) => { const g = grips.get(e.pointerId); grips.delete(e.pointerId); if (g?.move) { stick.x = stick.y = 0; ui.stick.classList.remove('on'); ui.knob.style.transform = ''; } };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  // ---- interface
  const el = document.createElement('div'); el.id = 'ride';
  el.innerHTML = `<header><a href="${EN ? '/en.html?explore' : '/?explore'}">← ${t('校园', 'Campus')}</a><nav aria-label="${t('去哪儿', 'Go to')}">${STOPS.filter(([id]) => spots[id]).map(([id, , name]) => `<button data-go="${id}">${name}</button>`).join('')}</nav></header>
    <p id="ride-place" aria-live="polite"></p>
    <p id="ride-tip"><span class="mouse">${t('W A S D 前进和转弯 · Shift 加速 · 拖动看四周', 'W A S D to move · Shift to go faster · drag to look')}</span><span class="touch">${t('左半边拖动前进 · 右半边拖动看四周', 'Drag on the left to move · on the right to look')}</span></p>
    <div id="ride-keys"><button data-act="sky"></button><button data-act="bike"></button><button data-act="view"></button></div>
    <div id="ride-stick"><i></i></div>
    <footer>${t('非官方作品 · 室内与绿化为示意', 'Unofficial · interiors and planting are illustrative')} · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></footer>`;
  document.body.append(el);
  const ui = { place: el.querySelector('#ride-place'), tip: el.querySelector('#ride-tip'), stick: el.querySelector('#ride-stick'), knob: el.querySelector('#ride-stick i'), btn: (n) => el.querySelector(`[data-act=${n}]`) };
  const sync = () => {
    const key = (k) => `<kbd>${k}</kbd>`;
    ui.btn('sky').innerHTML = (todTo < .25 ? t('看黄昏', 'Dusk') : todTo < .75 ? t('看夜晚', 'Night') : t('看白天', 'Day')) + key('N');
    ui.btn('bike').innerHTML = (riding ? t('下车走走', 'Walk') : t('骑车', 'Ride')) + key('B');
    ui.btn('view').innerHTML = (first ? t('第三人称', 'Third person') : t('第一人称', 'First person')) + key('V');
  };
  const act = { sky() { todTo = todTo < .25 ? .5 : todTo < .75 ? 1 : 0; sync(); }, bike() { riding = !riding; speed = Math.min(speed, 2); yaw = heading; sync(); }, view() { first = !first; lookPitch = 0; sync(); } };
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act) act[b.dataset.act](); if (b.dataset.go) goTo(b.dataset.go); b.blur(); });
  sync();
  if (trip) { el.remove(); trip.onView = () => { first = trip.first; lookYaw = lookPitch = 0; }; trip.onJump = () => { const to = trip.place(at2); pos.set(to.x, floorAt(to.x, to.z, .3), to.z); yaw = heading = to.yaw; lookYaw = lookPitch = 0; snap = true; plants.frame(pos.x, pos.z); }; }

  const named = data.buildings.filter((b) => b.n && b.k !== 'part').map((b) => ({ b, ring: unflat(b.p) })), streets = data.roads.filter((r) => r.n).map((r) => ({ n: r.n, p: unflat(r.p) }));
  function placeName() {
    if (arrived && Math.hypot(pos.x - arrived.x, pos.z - arrived.z) > 14) arrived = null;
    let best = 34, name = '';
    for (const { b, ring } of named) { if (Math.hypot(b.c[0] - pos.x, b.c[1] - pos.z) > 170) continue; for (let i = 0; i < ring.length; i++) { const d = segD(pos.x, pos.z, ring[i], ring[(i + 1) % ring.length]); if (d < best) { best = d; name = EN || !b.zh ? b.n : `${b.zh} · ${b.sn || b.r || b.n}`; } } }
    if (arrived) { const b = named.find(({ b }) => b.r === arrived.ref)?.b; if (b) name = EN || !b.zh ? b.n : `${b.zh} · ${b.sn || b.r}`; }
    else if (best > 16) for (const s of streets) for (let i = 1; i < s.p.length; i++) if (segD(pos.x, pos.z, s.p[i - 1], s.p[i]) < 6) { name = s.n; break; }
    if (ui.place.textContent !== name) ui.place.textContent = name;
  }

  // ---- frame
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), camAt = new THREE.Vector3();
  let bump = 0, snap = true, stuck = 0, slip = 0; const noseAt = new THREE.Vector3();
  function follow(dt) {
    trip.step(dt); const to = trip.place(at2), k = Math.min(1, dt * 14); pos.x = to.x; pos.z = to.z; speed = trip.speed;
    let d = to.yaw - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * (trip.mode === 'car' ? 1 : k); turn = trip.mode === 'car' ? clamp((trip.way.heading(trip.part * trip.way.length + 2, 2) - to.yaw + 9.4248) % 6.2832 - 3.1416, -.6, .6) : 0;
    d = heading - yaw; yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * (first ? 7 : trip.mode === 'car' ? 2.6 : 2));
    pos.y += (floorAt(pos.x, pos.z, pos.y) - pos.y) * Math.min(1, dt * 10);
    idle += dt; if (idle > 2.4 && speed > .4 && !grips.size) { const e = Math.min(1, dt * 1.4); lookYaw *= 1 - e; lookPitch *= 1 - e; }
    rider.root.position.copy(pos); rider.root.rotation.y = heading; trip.draw(pos, heading, { dt, first, turn, night: shared.uNightK.value });
  }
  const at2 = {};
  function step(dt) {
    if (trip) { if (trip.on) follow(dt * trip.rate); return; }
    const f = clamp((key.has('f') ? 1 : 0) - (key.has('b') ? 1 : 0) + stick.y, -1, 1), s = clamp((key.has('r') ? 1 : 0) - (key.has('l') ? 1 : 0) + stick.x, -1, 1), run = key.has('run') || Math.hypot(stick.x, stick.y) > .97;
    let vx = 0, vz = 0;
    if (riding) {
      const top = run ? 11 : 6.8, want = f > 0 ? f * top : f < 0 ? (speed > .4 ? 0 : -1.4) : 0;
      speed += clamp(want - speed, -dt * (f < 0 ? 11 : 2.2), dt * (3.4 + (speed < 3 ? 2 : 0)));
      turn += (s - turn) * Math.min(1, dt * 7); heading -= turn * dt * (speed < 0 ? -1 : 1) * Math.min(1, Math.abs(speed) / 1.6 + (stuck ? .6 : f ? .25 : 0)) * lerp(1.75, .95, clamp(speed / 11, 0, 1));
      vx = Math.sin(heading) * speed; vz = Math.cos(heading) * speed; yaw += (heading - yaw) * Math.min(1, dt * 4.2);
    } else {
      turn = 0; const m = Math.min(1, Math.hypot(f, s)), want = m * (run ? 5.2 : 1.9); speed += clamp(want - speed, -dt * 12, dt * 9);
      if (idle < 9 && lookYaw) { yaw += lookYaw; lookYaw = 0; }
      if (m > .05) { let d = yaw + Math.atan2(-s, f) - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * Math.min(1, dt * (slip > 0 && Math.abs(d) < 1.2 ? 2.5 : 11)); }
      vx = Math.sin(heading) * speed; vz = Math.cos(heading) * speed;
    }
    // the front wheel reaches further than the rider: it must have room too
    const nose = (x, z, h) => { if (!riding || speed < 0) return false; const a = x + Math.sin(h) * .8, b = z + Math.cos(h) * .8; return !!solid(a, b) || bumps.near(a, b, .16) || aside.at(a, b, .1, noseAt); };
    const stop = (x, z, h) => hit(x, z, pos.y) || aside.at(x, z, .26, pos) || nose(x, z, h);
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .22)); stuck = Math.max(0, stuck - dt); slip = Math.max(0, slip - dt);
    if (riding && s && !f && Math.abs(speed) < .3 && stop(pos.x + Math.sin(heading) * .1, pos.z + Math.cos(heading) * .1, heading)) stuck = .3; // nose against something: left and right turn you on the spot
    for (let i = 0; i < n; i++) {
      const d = speed * dt / n, sn = Math.sin(heading), cs = Math.cos(heading), x = pos.x + sn * d, z = pos.z + cs * d; noseAt.set(pos.x + sn * .8, 0, pos.z + cs * .8);
      if (!stop(x, z, heading)) { pos.x = x; pos.z = z; }
      else if (hit(pos.x, pos.z, pos.y)) { pos.x = x; pos.z = z; } // put down inside something: let them out
      else {
        // steer along whatever is in the way, if a small turn is enough
        const dir = speed < 0 ? -1 : 1; let by = 0;
        if (Math.abs(speed) > .3 || f || (!riding && s)) by = along(-turn * dir, (a) => { const h = heading + a; for (const q of [.1, .35, .8]) if (stop(pos.x + Math.sin(h) * q * dir, pos.z + Math.cos(h) * q * dir, h)) return false; return true; });
        if (by) { slip = .2; heading += clamp(by, -4.5 * dt / n, 4.5 * dt / n); speed *= 1 - .9 * dt / n; const h = heading, q = speed * dt / n * .6, a = pos.x + Math.sin(h) * q, b = pos.z + Math.cos(h) * q; if (!hit(a, b, pos.y) && !aside.at(a, b, .26, pos) && !stop(a, b, h)) { pos.x = a; pos.z = b; } else speed *= Math.max(0, 1 - 9 * dt / n); }
        else { speed *= .2; stuck = .3; break; }
      }
      const h = floorAt(pos.x, pos.z, pos.y); pos.y += (h - pos.y) * Math.min(1, .16);
    }
    if (Math.abs(speed) < .1) pos.y += (floorAt(pos.x, pos.z, pos.y) - pos.y) * Math.min(1, dt * 8);
    idle += dt; if (riding && idle > 1.4 && Math.abs(speed) > .5 && !grips.size) { const k = Math.min(1, dt * 1.8); lookYaw *= 1 - k; lookPitch *= 1 - k; }
    rider.root.position.copy(pos); rider.root.rotation.y = heading; rider.pose({ riding, speed: Math.abs(speed), turn, dt, night: shared.uNightK.value });
  }
  function aim(dt) {
    const driving = trip?.on && trip.mode === 'car', a = (driving && first ? heading : yaw) + lookYaw, k = snap ? 1 : Math.min(1, dt * 9); eyeY += (pos.y - eyeY) * k;
    if (first && driving) {
      const q = trip.car.seat, sn = Math.sin(heading), cs = Math.cos(heading); rider.head.visible = false;
      camera.position.set(pos.x + q.x * cs + q.z * sn, eyeY + q.y, pos.z - q.x * sn + q.z * cs);
      look.set(Math.sin(a) * Math.cos(lookPitch + .05), -Math.sin(lookPitch + .05), Math.cos(a) * Math.cos(lookPitch + .05)).add(camera.position);
    } else if (first) {
      bump += dt * speed * 3.4; const hy = eyeY + (riding ? 1.60 : 1.63) + Math.sin(bump) * (riding ? .006 : .016) * Math.min(1, speed / 2);
      camera.position.set(pos.x + Math.sin(heading) * (riding ? .10 : .12), hy, pos.z + Math.cos(heading) * (riding ? .10 : .12)); rider.head.visible = false;
      look.set(Math.sin(a) * Math.cos(lookPitch + .02), -Math.sin(lookPitch + .02), Math.cos(a) * Math.cos(lookPitch + .02)).add(camera.position);
    } else {
      rider.head.visible = true; const far = trip ? smooth(trip.swoop) : 0, p = (driving ? .17 : .10) + lookPitch + far * .42, tall = camera.aspect < .8, D = (driving ? 6.4 : trip ? 3.3 + far * 6 : riding ? 4.1 : 3.1) * (tall ? 1.18 : 1) + Math.min(1.1, Math.max(0, speed) * .08);
      eye.set(pos.x, eyeY + (driving ? 1.25 : !trip && riding ? 1.52 : 1.45), pos.z); const dx = -Math.sin(a) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(a) * Math.cos(p);
      let free = D; for (let q = .5; q <= D; q += .25) if (solid(eye.x + dx * (q + .35), eye.z + dz * (q + .35))) { free = Math.max(.7, q - .25); break; }
      camD += (free - camD) * (free < camD || snap ? 1 : Math.min(1, dt * 3));
      camera.position.set(eye.x + dx * camD, Math.max(eyeY + .28, eye.y + dy * camD), eye.z + dz * camD); look.copy(eye).addScaledVector(camAt.set(-dx, 0, -dz), 5); look.y = eye.y + .32 - Math.tan(p) * 5 * .55;
    }
    const fov = (first ? 66 : 56) + (camera.aspect < .8 ? 12 : 0) + Math.min(6, Math.max(0, speed - 5)); if (Math.abs(fov - camera.fov) > .02) camera.fov += (fov - camera.fov) * k;
    camera.near = .12; camera.far = 5200; camera.updateProjectionMatrix(); camera.lookAt(look); snap = false;
  }
  let dpr = Math.min(devicePixelRatio || 1, tier.low ? 1.5 : 2, Math.max(1, Math.sqrt((tier.low ? 1100000 : 2600000) / (innerWidth * innerHeight))));
  const size = () => { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; env.resize(innerWidth, innerHeight, dpr); snap = true; };
  addEventListener('resize', size); size();
  sim.setWalkerCount(tier.low ? 350 : 900);
  const standable = (x, z, x0, z0) => !wallAt(x, z) && Math.abs(heightAt(x, z) - heightAt(x0, z0)) < .12;
  const aside = crowdAside([sim.people, detail.station?.people, { mesh: sim.gooseMesh }].filter(Boolean), standable);
  function frame(dt) {
    shared.uClock.value += dt; tod += clamp(todTo - tod, -dt * .55, dt * .55);
    step(dt); aim(dt); for (const draw of crowds) draw(camera); plants.frame(pos.x, pos.z); parking(pos.x, pos.z); setLight();
    if ((placeT -= dt) < 0) { placeT = trip ? .15 : .4; if (trip) trip.tick(); else placeName(); lamps(); }
    composer.render();
  }
  // the main game opens this page in a frame and tells it who to follow
  const show = (job) => { trip.begin(job); first = trip.first; tod = todTo = job.tod ?? tod; trip.onJump(); api.hold = false; };
  const api = (window.__ride = { trip, show, hide() { trip.end(); api.hold = true; }, THREE, spotFor, ready: false, marks, pos, spots, goTo, act, shared, rider, scene, camera, renderer, sun, key, frame, get dpr() { return dpr; }, get speed() { return speed; }, hit, bumps, aside, heightAt, passages, solid,
    set(o) { if ('tod' in o) { tod = todTo = o.tod; } if ('x' in o) { pos.x = o.x; pos.z = o.z; } if ('yaw' in o) yaw = heading = o.yaw; if ('first' in o) first = o.first; if ('riding' in o) riding = o.riding; if ('pitch' in o) lookPitch = o.pitch; if ('look' in o) lookYaw = o.look; idle = 0; snap = true; sync(); } });
  sim.step(20); sim.update();
  // cars that would drive through you are left out while they pass
  const gone = new THREE.Matrix4().makeScale(0, 0, 0), roadSets = [[sim.carBody, sim.carCab], [sim.busBody, sim.busWin]];
  function clearRoad() {
    const reach = trip?.on && trip.mode === 'car' ? 6.2 : 2.6;
    roadSets.forEach((set, k) => { const m = set[0].instanceMatrix.array; for (let i = 0; i < set[0].count; i++) if (Math.hypot(m[i * 16 + 12] - pos.x, m[i * 16 + 14] - pos.z) < reach + k * 4) { for (const o of set) o.setMatrixAt(i, gone); sim.pools.setMatrixAt(i + k * sim.cars.length, gone); } });
  }
  // people step aside, trains push you off the track
  const push = trainPush(sim.trains), shove = { x: 0, z: 0 };
  function makeWay(dt) {
    const car = trip?.on && trip.mode === 'car', sn = Math.sin(heading), cs = Math.cos(heading);
    if (!trip && push(riding ? [pos.x, pos.z, pos.x + sn * .8, pos.z + cs * .8, pos.x - sn * .8, pos.z - cs * .8] : [pos.x, pos.z], shove)) { pos.x += shove.x; pos.z += shove.z; speed *= .6; }
    if (!trip || trip.on) aside.step({ x: pos.x, y: pos.y, z: pos.z, heading, speed, wide: car ? 2.4 : trip ? .95 : 1.15, back: first ? .8 : camD + .6, dt: dt * (trip?.on ? trip.rate : 1) });
  }
  const advance = api.advance = (dt) => { if (dt > 0) sim.step(dt * (trip?.on ? trip.rate : 1)); sim.update(); makeWay(dt); clearRoad(); frame(dt); };
  let last = null, slow = 0;
  const loop = (now) => {
    requestAnimationFrame(loop); if (api.hold) return;
    last ??= now; const real = (now - last) / 1000, dt = Math.min(.05, real); last = now;
    // slow devices: fewer pixels, never below 1x
    if (real < .25 && !document.hidden) { slow = real > 1 / 40 ? slow + real : Math.max(0, slow - real * 2); if (slow > 2 && dpr > 1) { slow = 0; dpr = Math.max(1, dpr - .25); size(); } }
    advance(dt);
  };
  marks.push(['world', Math.round(performance.now())]); parking(pos.x, pos.z); aim(0); lamps(); setLight();
  // compile for the target the composer draws into, otherwise everything is compiled twice
  renderer.setRenderTarget(composer.readBuffer); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); marks.push(['shaders', Math.round(performance.now())]); frame(1 / 60); marks.push(['first frame', Math.round(performance.now())]); api.ready = true;
  api.hold = !!trip && !trip.on; requestAnimationFrame(loop);
}

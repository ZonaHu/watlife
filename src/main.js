import {pulse} from './pulse.js'
import { mountPassport } from './passport.js';
import "./typography.css";
import "./surfaces.css";
import {mountLanguage} from './language-ui.js';
import {EN,msg} from './locale.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createGame } from './life/game.js';
import { openArrival } from './arrival.js';
import { buildWorld, buildLabels } from './world.js';
import { buildBuildings } from './buildings.js';
import { winterLayer } from './winter.js';
import { buildEnv, reflections, warmShaders } from './env.js';
import { Sim } from './sim.js';
import { horizon, localLights } from './detail/horizon.js';
import { crowdView } from './detail/crowd-view.js';
import { buildDetail, detailIds } from './detail/index.js';
import { PRESETS, FILM_DURATION, TOUR, TOUR_DURATION, filmAt, view } from './shots.js';
import { Kit } from './detail/kit.js';
import { clamp, lerp, smoother } from './util.js';
import { pace, rendererName, software } from './pace.js';
import { slowNote } from './slow-note.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const review = (params.has('landmarks') || params.has('outside')) && !CAPTURE;
if (CAPTURE) document.body.classList.add('capture', 'film');

const $ = (id) => document.getElementById(id);
const canvas = $('c');

const KIND_ZH = {
  university: msg("教学 / 科研楼"), college: msg("学院"), dormitory: msg("学生宿舍"), apartments: msg("公寓"), residential: msg("住宅"), house: msg("独立屋"),
  detached: msg("独立屋"), terrace: msg("联排屋"), retail: msg("商铺"), commercial: msg("商业"), office: msg("办公楼"), industrial: msg("工业 / 后勤"),
  sports_centre: msg("体育馆"), school: msg("学校"), public: msg("公共建筑"), chapel: msg("礼拜堂"), garage: msg("车库"), roof: msg("棚顶"), yes: msg("建筑"),
};

async function boot() {
  if(params.has("places")) return (await import("./places.js")).start(canvas,params);
  if(params.has("memory")) return (await import("./mc.js")).start(canvas,params);
  const coming = fetch('/campus.json');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
  renderer.shadowMap.enabled = true;
  // Three switches PCFSoftShadowMap to this on the first frame, which would throw away the shaders compiled before it.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  // Bound the initial render targets on Retina displays before the adaptive scaler runs.
  const interactive = !CAPTURE && !params.has('coop') && !params.has('record');
  let dpr = CAPTURE ? 1 : Math.min(window.devicePixelRatio || 1, 2,
    interactive ? Math.max(1, Math.sqrt(2300000 / (innerWidth * innerHeight))) : 2);
  // Without a graphics card no setting here makes it smooth, so say how to fix it.
  if (interactive && software(rendererName(renderer.getContext()))) slowNote();
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const sky = reflections(renderer); // meanwhile the map downloads
  const data = await (await coming).json();
  const H = data.meta.half;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 1.5, 24000);
  // upright phones: widen the lens so the view is not a thin vertical slice
  const baseFov = () => (CAPTURE || camera.aspect >= 1.2 ? 32 : clamp((Math.atan((Math.tan((16 * Math.PI) / 180) * 1.2) / camera.aspect) * 360) / Math.PI, 32, 60));
  const fitFov = () => { camera.fov = baseFov(); };
  fitFov();

  const clip = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), H), new THREE.Plane(new THREE.Vector3(-1, 0, 0), H),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), H), new THREE.Plane(new THREE.Vector3(0, 0, -1), H),
  ];

  const riding = params.has('ride') && !CAPTURE;
  if (riding) Kit.foliage = true;
  const world = buildWorld(data, scene);
  const hifi = detailIds(data);
  const bld = buildBuildings(data, hifi);
  scene.add(bld.mesh, bld.proxy);
  const labels = buildLabels(bld.roots, world.labelAnchors, scene);
  const sim = new Sim(data, world, scene, clip);
  const detail = buildDetail(data, world, scene, sim, clip, hifi);
  const env = buildEnv(renderer, scene, camera, H, sky, interactive && !review);
  env.resize(window.innerWidth, window.innerHeight, dpr);
  const table = world.group.children.find((c) => c.geometry && c.geometry.type === 'CircleGeometry');

  const stats = { buildings: bld.roots.size };
  const applyTod = (tod) =>
    env.setTod(tod, (k) => {
      bld.uniforms.uNight.value = k.night;
      world.night.halo(k.night);
      world.night.lampGlow.opacity = k.glow*1.06;
      world.night.lampBulbs.color.setRGB(k.bulb[0]*2.8, k.bulb[1]*1.9, k.bulb[2]*1.3);
      for (const m of world.night.emissives) m.color.setRGB(0.6 + 0.75 * k.night, 0.6 + 0.55 * k.night, 0.55 + 0.25 * k.night);
      if (table) table.material.color.copy(k.table);
      sim.setNight(k.night);
      detail.setNight(k.night);
    });

  if (riding) {
    const { startRide } = await import('./ride/index.js');
    await startRide({ data, scene, sim, camera, renderer, env, detail, bld, world, labels, applyTod, params });
    $('loading').classList.add('done');
    return;
  }
  const winter = winterLayer(scene, [...world.snowSurfaces,...detail.snowSurfaces, ...detail.facades.snowSurfaces, bld.mesh, ...detail.sites.surfaces]);
  if (!CAPTURE && params.has('coop')) {
    labels.group.visible = false;
    const { startStory } = await import('./story.js');
    startStory({ data, scene, sim, camera, renderer, env, detail, applyTod, winter, params });
    $('loading').classList.add('done');
    return;
  }
  $('t-snow').checked = params.has('snow');
  const snowfall = (on) => { winter.set(on); detail.fountain?.run(!on); };
  snowfall($('t-snow').checked);
  $('t-snow').addEventListener('change', e => snowfall(e.target.checked));

  // ------------------------------------------------------------ controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.535;
  controls.minDistance = 4;
  controls.maxDistance = 4200;
  controls.zoomSpeed = 0.9;
  controls.screenSpacePanning = false;

  let tour = null; // { t, memo }
  const setPose = (v) => {
    camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
    controls.target.set(v.target[0], v.target[1], v.target[2]);
    const fov = v.fov && (CAPTURE || tour) ? v.fov : baseFov(); // film shots choose their own lens
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.lookAt(controls.target);
  };
  setPose(PRESETS[0].v);

  let fly = null;
  const flyTo = (v, dur = 1.6) => {
    follow = null;
    syncFollowButtons();
    fly = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v.pos), t1: new THREE.Vector3(...v.target) };
  };

  // ------------------------------------------------------------ state
  const ui = { tod: 1, todTarget: 1, labels: true, tilt: true, speed: 1, lift: 0, liftTarget: 0 };
  let follow = null; // 'train' | 'bus'
  let followIdx = 0;
  let followBlend = 0; // seconds of slow easing after switching to another train
  let selected = -10;

  // campus life (students, classes, the player); off while frames are being captured
  let game = null;
  let arrival = null, passport = null;

  // ------------------------------------------------------------ picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (ev) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([bld.mesh, bld.proxy], false)[0];
    const gp = new THREE.Vector3();
    const onGround = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), gp);
    return { sx: ev.clientX - r.left, sy: ev.clientY - r.top, root: hit ? bld.roots.get(hit.object.geometry.attributes.bid.getX(hit.face.a)) : null, ground: onGround && Math.abs(gp.x) < H && Math.abs(gp.z) < H ? gp : null };
  };

  const showCard = (r) => {
    selected = r ? r.id : -10;
    bld.uniforms.uSel.value = selected;
    const card = $('card');
    if (game) game.card(r);
    if (!r) { card.hidden = true; return; }
    $('card-ref').textContent = r.ref || '';
    $('card-name').textContent = r.name || msg("未命名建筑");
    $('card-zh').textContent = EN ? '' : r.zh || '';
    const rows = [[msg("类型"), KIND_ZH[r.kind] || msg("建筑")], [msg("层数"), msg("约 {1} 层", Math.round(r.lv))], [msg("高度"), msg("约 {1} m", Math.round(r.h))], [msg("占地"), `${r.area.toLocaleString()} m²`]];
    if (r.year) rows.push([msg("建成"), r.year]);
    rows.push([msg("校区"), r.uw ? msg("滑铁卢大学校园内") : msg("校园外")]);
    const dl = $('card-dl');
    dl.textContent = '';
    for (const [k, v] of rows) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      dl.append(dt, dd);
    }
    card.querySelector('[data-gallery]')?.remove();
    card.querySelectorAll('[data-pass]').forEach(b=>b.remove());
    const stop = r.ref?.toLowerCase();
    if (passport && ['mc','dc','pac','slc','tc'].includes(stop)) {
      const play = document.createElement('button');
      play.dataset.pass = stop;
      play.textContent = ({slc:EN?'Goose chase':'大鹅追人',tc:'Ranking Day',mc:EN?'Find the tie':'找粉领带',dc:EN?'Match pairs':'自习桌翻牌',pac:EN?'Play Mr. Goose':'和大鹅对打'})[stop];
      play.onclick = () => passport.open(({slc:'goose',tc:'rank'})[stop]||stop);
      card.append(play);
      const other={mc:['link',EN?'Winter links':'冬季连廊'],dc:['desk',EN?'Find a desk':'抢座位'],slc:['spice','Lazeez']}[stop];
      if(other){
        const extra=document.createElement('button');
        extra.dataset.pass=other[0];extra.textContent=other[1];extra.onclick=()=>passport.open(other[0]);
        card.append(extra);
      }
    }
    const key=({LIB:'dp',PSE:'e7',PAC:'pac',SLC:'slc',DC:'dc',MC:'mc',UWP:'uwp',V1:'v1'})[r.ref];
    if(key){
      const link=document.createElement('a');
      link.href='/?places='+key;link.target='_blank';link.rel='noopener';link.dataset.gallery=key;
      link.textContent=key==='pac'?msg("看期末散场 ↗"):msg("看室内近景 ↗");
      link.style.cssText='display:flex;min-height:44px;align-items:center;color:#ffcf66;font-weight:600';
      card.append(link)
    }
    card.hidden = false;
  };

  let down = null, lastHover = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (arrival) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (tour) stopTour();
    fly = null;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const p = pick(e);
    if (e.shiftKey && p.ground) {
      sim.addGeese(p.ground.x, p.ground.z, 7, 11);
      refreshStats();
      return;
    }
    // A close-up goose tap opens the same side trip as the SLC card.
    if(passport&&p.ground&&!p.root&&!game.indoor&&camera.position.distanceTo(p.ground)<75){
      const radius=Math.min(1.6,.65+camera.position.y*.025);
      if(sim.geese.some(g=>(g.x-p.ground.x)**2+(g.z-p.ground.z)**2<radius**2)){
        passport.open('goose');return;
      }
    }
    if (game && game.click(p)) return;
    showCard(p.root);
  });
  canvas.addEventListener('dblclick', (e) => {
    if (arrival) return;
    const p = pick(e);
    if (!p.root) return;
    const r = p.root;
    const d = clamp(Math.sqrt(r.area) * 3.2 + r.h * 2, 120, 520);
    const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
    flyTo({ pos: [r.c[0] + dir.x * d * 0.86, r.h * 0.5 + d * 0.42, r.c[1] + dir.z * d * 0.86], target: [r.c[0], r.h * 0.4, r.c[1]] });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (arrival) return;
    const now = performance.now();
    if (now - lastHover < 70 || e.buttons) return;
    lastHover = now;
    const p = pick(e);
    bld.uniforms.uHover.value = p.root ? p.root.id : -10;
    canvas.style.cursor = p.root ? 'pointer' : 'grab';
  });

  // ------------------------------------------------------------ panel
  const syncFollowButtons = () => {
    $('follow-train').classList.toggle('on', follow === 'train');
    $('follow-bus').classList.toggle('on', follow === 'bus');
  };
  // A manual sky is a view preference. Only the simulation controls the school calendar.
  const markSky = (button, active) => {
    button.classList.toggle('on', active);
    button.setAttribute('aria-pressed', String(active));
  };
  const syncTodButtons = () => {
    const auto = !!game && ui.followClock;
    markSky($('sky-auto'), auto);
    for (const b of $('tod-seg').children)
      markSky(b, !auto && Math.abs(+b.dataset.tod - ui.todTarget) < 0.005);
    $('tod').value = ui.todTarget;
  };
  ui.followClock = true;
  ui.clockLight = 1;
  ui.setClockLight = night => {
    ui.clockLight = night;
    if (ui.followClock && ui.todTarget !== night) {
      ui.todTarget = night;
      $('tod').value = night;
    }
  };
  function chooseSky(value, drag = false) {
    ui.followClock = value === null;
    ui.todTarget = value ?? ui.clockLight;
    if (drag) ui.tod = ui.todTarget;
    syncTodButtons();
  }
  $('sky-auto').addEventListener('click', () => chooseSky(null));
  for (const b of $('tod-seg').children) b.addEventListener('click', () => chooseSky(+b.dataset.tod));
  $('tod').addEventListener('input', e => chooseSky(+e.target.value, true));
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.textContent = p.name;
    b.addEventListener('click', () => { stopTour(); flyTo(p.v); if (p.cut !== undefined) setCut(p.cut); if (p.tod !== undefined) { ui.todTarget = p.tod; syncTodButtons(); } });
    $('presets').append(b);
  }
  $('follow-train').addEventListener('click', () => {
    stopTour();
    if (follow === 'train') followIdx = (followIdx + 1) % sim.trains.length;
    follow = 'train';
    fly = null;
    const d = camera.position.distanceTo(controls.target);
    if (d > 420) camera.position.sub(controls.target).setLength(240).add(controls.target);
    syncFollowButtons();
  });
  $('follow-bus').addEventListener('click', () => {
    stopTour();
    if (follow === 'bus') followIdx = (followIdx + 1) % sim.buses.length;
    follow = 'bus';
    fly = null;
    const d = camera.position.distanceTo(controls.target);
    if (d > 420) camera.position.sub(controls.target).setLength(220).add(controls.target);
    syncFollowButtons();
  });
  $('tour').addEventListener('click', () => (tour ? stopTour() : startTour()));
  $('tour-howto').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    stopTour();
    if (b.dataset.tour === 'play' && game) { const me = document.querySelector('#game [data-tab=me]'); if (me) me.click(); document.getElementById('game')?.classList.remove('min'); }
  });
  const setCut = (on) => { ui.liftTarget = on ? 1 : 0; $('t-cut').checked = !!on; };
  $('t-cut').addEventListener('change', (e) => setCut(e.target.checked));
  $('t-labels').addEventListener('change', (e) => (ui.labels = e.target.checked));
  $('t-tilt').addEventListener('change', (e) => (ui.tilt = e.target.checked));
  $('walkers').addEventListener('input', (e) => { sim.setWalkerCount(+e.target.value); $('walkers-o').textContent = e.target.value; refreshStats(); });
  $('speed').addEventListener('input', (e) => { ui.speed = +e.target.value; $('speed-o').textContent = ui.speed + '×'; });
  $('card-x').addEventListener('click', () => showCard(null));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { showCard(null); stopTour(); follow = null; syncFollowButtons(); if (game) { game.stopTrace(); game.visitBuilding(null); } } });

  const refreshStats = () => {
    const c = sim.counts;
    const text = msg("建筑 {1} · {2} · 大鹅 {3} · ION {4} 列 · 车 {5}", stats.buildings, game ? msg("在校模拟学生 {1} · 背景行人 {2}", game.life.students.filter((x) => x.status === 'study' && !x.away).length, c.walkers) : msg("行人 {1}", c.walkers), c.geese, c.trains, c.cars + c.buses);
    if ($('stats').textContent !== text) $('stats').textContent = text;
  };
  refreshStats();

  // ------------------------------------------------------------ film (tour + capture)
  const filmEls = { title: $('film-title'), cap: $('film-cap'), end: $('film-end'), fade: $('film-fade'), place: $('tour-place'), howto: $('tour-howto') };
  const filmState = { cap: '', capO: 0, place: '' };
  function applyFilm(t, memo, dt, list) {
    const f = filmAt(t, { sim, stats, memo, detail }, list);
    setPose(f.pose);
    ui.tod = ui.todTarget = f.tod;
    ui.lift = f.lift;
    filmEls.fade.style.opacity = f.fade.toFixed(3);
    if (list === TOUR) {
      // the tour shows no captions: only the name of each place, and how to play at the end
      filmEls.title.style.opacity = filmEls.cap.style.opacity = filmEls.end.style.opacity = '0';
      const key = f.place ? f.place.join('|') : '';
      if (key !== filmState.place) {
        filmState.place = key;
        if (f.place) { filmEls.place.querySelector('b').textContent = f.place[0]; filmEls.place.querySelector('span').textContent = f.place[1]; }
      }
      const pIn = clamp((f.local - 0.7) / 0.9, 0, 1), pOut = clamp((f.shot.dur - 0.5 - f.local) / 0.8, 0, 1);
      const po = f.place ? smoother(pIn) * pOut : 0;
      filmEls.place.style.opacity = po.toFixed(3);
      filmEls.place.style.transform = `translateY(${((1 - smoother(pIn)) * 1.2).toFixed(2)}vh)`;
      filmEls.howto.style.opacity = smoother(f.howto).toFixed(3);
      filmEls.howto.classList.toggle('on', f.howto > 0.5);
      return f;
    }
    filmEls.place.style.opacity = filmEls.howto.style.opacity = '0';
    const tIn = clamp((f.local - 0.9) / 0.9, 0, 1), tOut = clamp((f.shot.dur - 0.75 - f.local) / 0.6, 0, 1);
    filmEls.title.style.opacity = f.title ? (smoother(tIn) * tOut).toFixed(3) : '0';
    filmEls.title.style.transform = f.title ? `translateY(${((1 - smoother(tIn)) * 2.2).toFixed(2)}vh)` : '';
    const want = f.end ? '' : f.caption;
    if (want !== filmState.cap) { filmState.cap = want; filmEls.cap.textContent = want; }
    const cIn = clamp((f.local - 0.45) / 0.45, 0, 1), cOut = clamp((f.shot.dur - 0.4 - f.local) / 0.35, 0, 1);
    filmEls.cap.style.opacity = want ? (cIn * (f.last ? 1 : cOut)).toFixed(3) : '0';
    const eIn = f.end ? clamp((f.p - f.shot.end) / 0.12, 0, 1) : 0;
    filmEls.end.style.opacity = smoother(eIn).toFixed(3);
    void dt;
    return f;
  }
  let filmFrame = null;
  function startTour() {
    follow = null; fly = null;
    syncFollowButtons();
    showCard(null);
    pulse('tour');tour = { t: 0, memo: {}, saved: { pos: camera.position.clone(), target: controls.target.clone(), tod: ui.todTarget } };
    filmState.place = '';
    document.body.classList.add('film');
    controls.enabled = false;
    $('tour').textContent = msg("■ 停止巡游");
  }
  function stopTour() {
    if (!tour) return;
    const s = tour.saved;
    tour = null;
    filmFrame = null;
    document.body.classList.remove('film');
    filmEls.place.style.opacity = filmEls.howto.style.opacity = '0';
    filmEls.howto.classList.remove('on');
    controls.enabled = true;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
    setPose(PRESETS[0].v);
    ui.todTarget = s.tod;
    ui.lift = ui.liftTarget;
    syncTodButtons();
    $('tour').textContent = msg("▶ 自动巡游");
  }

  // ------------------------------------------------------------ per-frame
  const fp = {};
  const v3 = new THREE.Vector3();
  function tick(dt) {
    if (tour) {
      tour.t += dt;
      // the last page (how to play) stays until it is closed
      if (tour.t >= TOUR_DURATION) tour.t = TOUR_DURATION - 1e-3;
      filmFrame = applyFilm(tour.t, tour.memo, dt, TOUR);
    }
    if (arrival) controls.target.set(...arrival.frame(dt, camera, ui));
    else if (!tour && !CAPTURE) {
      const step = game ? 2.4 * dt : 0.6 * dt;
      ui.tod += clamp(ui.todTarget - ui.tod, -step, step);
      ui.lift += clamp(ui.liftTarget - ui.lift, -dt * 0.9, dt * 0.9);
      if (fly) {
        fly.t += dt / fly.dur;
        const k = smoother(clamp(fly.t, 0, 1));
        camera.position.lerpVectors(fly.p0, fly.p1, k);
        controls.target.lerpVectors(fly.t0, fly.t1, k);
        if (fly.t >= 1) fly = null;
      }
      if (follow) {
        // a train that reached the end of its line waits out of sight: switch to one that is running
        if (follow === 'train' && sim.trains[followIdx % sim.trains.length].wait > 0) {
          const j = sim.trains.findIndex((o) => !(o.wait > 0));
          if (j >= 0) { followIdx = j; followBlend = 2.5; }
        }
        const p = follow === 'train' ? sim.trainPose(followIdx % sim.trains.length, fp) : sim.busPose(followIdx, fp);
        v3.set(p.x, 2, p.z).sub(controls.target);
        const k = 1 - Math.exp(-dt * (followBlend > 0 ? 1.2 : 5));
        followBlend -= dt;
        v3.multiplyScalar(k);
        controls.target.add(v3);
        camera.position.add(v3);
      }
      controls.update();
      // outdoors, never swing the camera into a building: lift it over the roof instead
      if (!(game && game.inHall)) {
        const roof = bld.heightAt(camera.position.x, camera.position.z);
        const openDC = ui.lift > 0.99 && detail.inside?.inDC(camera.position.x, camera.position.z);
        const floor = roof > 0 && !openDC ? roof + 3 : 1.2;
        if (camera.position.y < floor) camera.position.y = floor;
      }
    }
    winter.frame(camera, sim.time, canvas.height, !ui.lift && !(game && game.indoor),Math.min(1,ui.tod*1.12));
    applyTod(ui.tod);
    if($('t-snow').checked && !tour){
      const blue=env.state.night;
      env.bloom.strength=.08+.18*blue;
      env.bloom.threshold=1.05-.31*blue;
    } else if(env.bloom.threshold!==1.06){env.bloom.threshold=1.06;env.bloom.strength=ui.tod<.5?.06+ui.tod*.48:.3-(ui.tod-.5)*.18;}
    env.fitShadow(controls.target.x, controls.target.z, camera.position.distanceTo(controls.target) * 0.85 + 6);
    detail.setLift(smoother(clamp(ui.lift, 0, 1)));
    bld.uniforms.uTime.value = sim.time;
    // keep depth precision: push the near plane out as the camera climbs
    const near = clamp(camera.position.y * 0.06, 0.6, 70);
    if (Math.abs(near - camera.near) > camera.near * 0.05) { camera.near = near; camera.updateProjectionMatrix(); }

    // labels
    const film = CAPTURE || tour ? filmFrame : null;
    const labelsOn = film ? film.labels : !arrival && ui.labels;
    for (const it of labels.items) {
      const d = camera.position.distanceTo(v3.set(it.x, it.y, it.z));
      const vis = labelsOn && (it.tier === 1 ? d < 1900 && d > 90 : d < 560 && d > 70) ? 1 : 0;
      it.base = arrival ? 0 : lerp(it.base, vis, 1 - Math.exp(-dt * 9));
      const o = it.base < 0.02 ? 0 : it.base;
      it.sp.visible = it.line.visible = o > 0;
      it.sp.material.opacity = o;
      it.line.material.opacity = o * 0.55;
    }

    // miniature depth of field: strongest looking down from afar, off at street level
    const dist = camera.position.distanceTo(controls.target);
    const elev = Math.asin(clamp((camera.position.y - controls.target.y) / Math.max(1, dist), -1, 1));
    const auto = clamp((elev - 0.2) / 0.3, 0, 1) * clamp((dist - 150) / 500, 0, 1) * 0.0055;
    env.tilt.uniforms.uAmount.value = film ? film.tilt : ui.tilt ? auto : 0;
    env.tilt.enabled = env.tilt.uniforms.uAmount.value > 0.0004;
  }

  const crowd = site => interactive && site ? crowdView(site.group, site.people, sim.glow, clip) : null;
  const drawDC = crowd(detail.inside), drawStation = crowd(detail.station);
  let lastShadow = -Infinity, shadowLight = -1, shadowView = -1;
  let adapt;
  function render() {
    if (game) game.draw();
    // indoors the game draws a scene of its own (rooms with their own lights), at a fixed exposure
    const indoor = game && !tour && game.indoor;
    if (!indoor) {
      sim.update();
      drawDC?.(camera, ui.lift > 0 || camera.position.y < 45);
      drawStation?.(camera);
      sim.fleet.cull(camera);
      const changedDetail = adapt?.(camera);
      // The clock changes the sun slightly every frame at sunrise. Let
      // the projected map follow it at 12 Hz while the landscape is far away.
      // Do not delay dragging, flying, touring or a manual change of sky.
      const shadow = env.sun.shadow;
      // A device that cannot keep up gets 12 Hz everywhere.
      shadow.autoUpdate = !env.state.eased && (!adapt || camera.position.y < 300 || !!(tour || fly || arrival || follow));
      const now = performance.now();
      const delta = Math.abs(shadowLight - env.state.tod);
      shadow.needsUpdate = shadow.autoUpdate || changedDetail || shadowView !== env.state.shadowView ||
        now - lastShadow >= 1000 / 12 || delta > .008 || (!ui.followClock && delta > 0);
      if (shadow.needsUpdate) {
        shadowView = env.state.shadowView;
        shadowLight = env.state.tod;
        lastShadow = now;
      }
    }
    env.composer.passes[0].scene = indoor || scene;
    if (indoor) {
      const e = renderer.toneMappingExposure;
      renderer.toneMappingExposure = 1.0;
      env.composer.render();
      renderer.toneMappingExposure = e;
    } else env.composer.render();
  }

  window.addEventListener('resize', () => {
    if (CAPTURE) return;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    fitFov();
    camera.updateProjectionMatrix();
    env.resize(window.innerWidth, window.innerHeight, dpr);
  });
  // Slow devices: fewer pixels, then plainer light. See pace.js.
  const scaler = pace({ dpr, floor: interactive ? 0.5 : 1, ease: interactive ? env.ease : null, size(v) {
    dpr = v;
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    env.resize(window.innerWidth, window.innerHeight, dpr);
  } });
  if (interactive) env.sun.shadow.mapSize.set(2048, 2048);

  applyTod(1);
  if (!CAPTURE && !review && !params.has('nogame')) game = createGame({ data, sim, scene, clip, camera, controls, ui, detail, isTour: () => !!tour, isArriving: () => !!arrival, hud: $('hud') });

  if (interactive && !review) {
    adapt = horizon(scene, renderer);
    localLights(scene);
  }
  syncTodButtons();
  if (game) {
    // Temporary photo lens, so the hunt doesn't move the play camera or change its light settings.
    const photo = new THREE.PerspectiveCamera(34, camera.aspect, .5, 24000);
    const tie = new THREE.Vector3();
    passport = mountPassport({
      game,weather:()=>({light:ui.todTarget,snow:$('t-snow').checked}),
      day: () => Math.floor(game.life.now / 86400000),
      drawPhoto(sky, hit) {
        photo.aspect = camera.aspect;
        photo.fov = photo.aspect < .75 ? 44 : 34;
        photo.updateProjectionMatrix();
        const pose = view(70, 15, -103, 69, 26, 6);
        photo.position.set(...pose.pos);
        photo.lookAt(...pose.target);
        photo.updateMatrixWorld();
        tie.set(70,16,-103).project(photo);
        hit.style.left = (50 + tie.x * 50) + '%';
        hit.style.top = (50 - tie.y * 50) + '%';
        applyTod(sky);
        env.fitShadow(70,-103,85);
        const pass = env.composer.passes[0], tilt = env.tilt.enabled;
        pass.camera = photo; pass.scene = scene;
        labels.group.visible = env.tilt.enabled = false;
        drawDC?.(photo,false);
        drawStation?.(photo);
        sim.fleet.cull(photo);
        adapt?.(photo);
        env.composer.render();
        labels.group.visible = true;
        pass.camera = camera;
        env.tilt.enabled = tilt;
      }
    });

  }
  let streetFrame;
  if(review && params.has('outside')){
    streetFrame=(await import('./places.js')).outside({params,detail,setPose,ui,scene});
  }else if(review){
    const {showcase}=await import('./landmark-view.js');
    showcase({scene,detail,bld,ui,controls,setPose,params,canvas});
  }

  // ------------------------------------------------------------ capture / debug API
  const capMemo = {};
  let capNext = 0;
  const api = {
    detail,
    ready: true,
    duration: FILM_DURATION,
    sim, camera, controls, view, presets: PRESETS, renderer, game, scaler, heightAt: bld.heightAt,
    /** Deterministic film frame. Frames must be requested in order starting at 0. */
    setFrame(f, fps = 30) {
      if (f === 0) { capNext = 0; for (const k of Object.keys(capMemo)) delete capMemo[k]; }
      while (capNext <= f) {
        sim.step(1 / fps);
        capNext++;
      }
      filmFrame = applyFilm(f / fps, capMemo, 1 / fps);
      tick(1 / fps);
      render();
    },
    /** Still frame for checking a view: pose from shots.view(), tod 0..1, t = sim seconds to advance. */
    still(pose, tod = 1, advance = 0, opts = {}) {
      if (advance) sim.step(advance);
      filmFrame = null;
      for (const el of Object.values(filmEls)) el.style.opacity = '0';
      setPose(pose);
      ui.tod = ui.todTarget = tod;
      ui.lift = ui.liftTarget = opts.lift ?? (opts.cut ? 1 : 0);
      ui.labels = !!opts.labels;
      env.tilt.uniforms.uFocus.value=opts.focus??.52;
      for (let i = 0; i < 12; i++) tick(1 / 30);
      env.tilt.enabled=true;
      env.tilt.uniforms.uAmount.value=opts.blur??.006;
      scene.fog.near=opts.fog??80;scene.fog.far=opts.far??760;
      scene.fog.color.setHex(0x0a152c);
      env.bloom.strength=opts.bloom??(pose.pos[1] < 4 ? .10 : .2);
      renderer.toneMappingExposure=opts.exp??1.24;
      render();
    },
  };
  window.__sandbox = api;
  window.setFrame = api.setFrame;

  if (!CAPTURE) {
    const trip=['trips','rank','goose','desk','link','lore','spice','album'].find(id=>params.has(id));
    sim.step(20);
    if (game && !game.loading && !params.has('explore') && !params.has('passport') && !trip) {
      controls.enabled = false;
      arrival = openArrival({ hud: $('hud'), canvas, sim, detail, open(id){
        if(id==='decade')return game.future();
        if(id==='yearbook')return game.yearbook();
        if(id==='friends'||id==='coop')return game.openParallel(false,{id});
        passport.open(id);
      }, leave(id) {
        arrival = null;
        camera.clearViewOffset();
        fitFov();
        camera.updateProjectionMatrix();
        controls.enabled = true;
        setPose(PRESETS.find(p => p.id === id).v);
        setCut(id === 'dcin');
        ui.lift = ui.liftTarget;
        if (id !== 'all' && innerWidth <= 720) $('game').classList.add('min');
      } });
    }
    if(game && (params.has('parallel')||params.has('friends')) && !game.loading)game.openParallel(true);
    let futurePending=params.has('decade')&&!trip&&!params.has('parallel')&&!params.has('friends')
    let posterPending = !futurePending&& params.has('yearbook')&&!trip&&!params.has('parallel')&&!params.has('friends');
    let openPass = passport && (trip || params.has('passport')) && !params.has('parallel');
    // Start from the first frame's own timestamp. It can be older than performance.now(), because building
    // the campus blocks, and a negative step makes the fades and the slow-device check run away.
    let last = null;
    // Without a shader cache (a first visit), compiling takes seconds. Do it, and draw the first frame,
    // while the loading screen is still up.
    await warmShaders(renderer, scene, camera, env);
    if (!passport?.active && !game?.inParallel) { tick(0); render(); }
    const loop = (now) => {
      last ??= now;
      const dt = Math.min(0.1, (now - last) / 1000), last0 = last;
      last = now;
      if (passport?.active || game?.inParallel) {
        passport?.frame();
        requestAnimationFrame(loop);
        return;
      }
      if (game?.inStreet) {
        game.streetFrame(dt);
        requestAnimationFrame(loop);
        return;
      }
      if (!document.hidden && !game?.loading) scaler.tick((now - last0) / 1000);
      if (Math.floor(now / 2000) !== Math.floor(last0 / 2000)) refreshStats();
      streetFrame?.(dt);
      if (game && !arrival) game.frame(dt);
      // trains, traffic and walkers run at real speed while the tour plays or the camera rides along
      const speed = arrival ? (arrival.paused ? 0 : 1) : tour || follow ? 1 : ui.speed;
      if (speed > 0) sim.step(dt * speed);
      tick(dt);
      render();
      if(futurePending&&game&&!game.loading){
        futurePending=false;
        const url=new URL(location.href);
        const quick=url.searchParams.get('decade');
        url.searchParams.delete('decade');
        history.replaceState(history.state,'',url);
        game.future(quick);
      }
      if(posterPending&&game&&!game.loading){
        posterPending=false;
        const url=new URL(location.href);
        url.searchParams.delete('yearbook');
        history.replaceState(history.state,'',url);
        game.yearbook();
      }
      if (openPass && !game.loading) {
        openPass = false;
        const url=new URL(location.href);
        if(trip){
          url.searchParams.delete(trip);url.searchParams.set('explore','');
          history.replaceState(history.state,'',url);
        }
        passport.open(trip);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } else {
    sim.step(30);
    api.setFrame(0);
  }
  $('loading').classList.add('done');
}

export const ready = boot().then(mountLanguage).catch((err) => {
  console.error(err);
  const loading = $('loading');
  if (!loading) return;
  loading.classList.add('failed');
  loading.classList.remove('done');
  loading.querySelector('.load-note').textContent = /webgl|context/i.test(err.message)
    ? (EN ? 'The 3D campus needs WebGL 2. Enable hardware acceleration or try another browser.' : '3D 校园需要 WebGL 2。请开启浏览器硬件加速，或换个浏览器试试。')
    : (EN ? 'Campus could not load. Please reload the page.' : '校园暂时无法加载，请刷新重试。');
});

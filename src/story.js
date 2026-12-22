import {msg} from './locale.js';
import * as THREE from 'three';
import { campusPaths } from './life/game.js';
import { practice, practiceHTML } from './life/practice.js';
import { sign } from './detail/kit.js';
import { createMusic } from './music.js';
import { buildRooms } from './life/rooms.js';
import { clamp, lerp, smooth, Path } from './util.js';
import { view } from './shots.js';
import './story.css';

// The interactive version waits for the viewer at the interview. The recording
// shows one worked example instead, with no automatic clicks on any links.
const cuts = [0, 3.5, 6.5, 9.5, 12, 17, 22, 26];
const titles = [
  [msg("19:42　/　ION 车站"), msg("在滑铁卢，"), msg("投了 12 份简历。")],
  [msg("22:16　/　宿舍"), msg("第一封面试邀请"), msg("明早 9 点，TC 见。")],
  ['08:26　/　Davis Centre', msg("还有 34 分钟。"), msg("咖啡队这么长？")],
  ['09:00　/　Tatham Centre', msg("面试官问起了"), msg("我做的校园游戏。")],
  null,
  [msg("UWP → DC　/　项目复盘"), msg("我逐段查了"), msg("135 条上课路线。")],
  ['WatLife', msg("换你来读一次。"), msg('滑铁卢大学校园模拟器')],
];

function studio(environment) {
  const indoor = new THREE.Scene();
  const rooms = buildRooms(0, { value: 0.06 }, { studio: true });
  indoor.environment = environment;
  indoor.environmentIntensity = 0.28;
  indoor.background = new THREE.Color('#101623');
  rooms.group.visible = true;
  const key = new THREE.DirectionalLight('#ffdfa6', 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.012;
  const lamp = new THREE.PointLight('#ffb45f', 2.8, 4);
  const fill = new THREE.HemisphereLight('#ebf1ff', '#b1a096', 1.2);
  const mail = sign(0.544, 0.309, [
    { t: 'Congratulations!', size: 0.22, color: '#ffcf55' },
    { t: "You've been selected", size: 0.14 },
    { t: 'for an interview', size: 0.14 },
    { t: '(Co-op message)', size: 0.12 },
  ], { bg: '#152641', lit: true, px: 780, band: '#ffcf55' });
  const desk = rooms.pose('dorm').light;
  mail.position.set(desk.x + 1.25, 1.072, desk.z - 2.069);
  indoor.add(rooms.group, key, key.target, fill, lamp, mail);
  let last;
  return {
    indoor,
    pose(kind, p, t, tall) {
      const { x, z } = rooms.pose(kind).light;
      const dorm = kind === 'dorm';
      mail.visible = dorm && t > 3.8;
      if (kind !== last) {
        last = kind;
        rooms.enter(kind, dorm ? 'UWP' : 'TC');
        key.target.position.set(x, 0.7, z - 0.6);
        key.position.set(x - 3, 4.5, z + 1);
        key.intensity = dorm ? 0.45 : 2.7;
        lamp.position.set(x + 1, 1.84, z - 1.7);
        lamp.intensity = dorm ? 3.2 : 0.5;
        fill.intensity = dorm ? 0.62 : 1.45;
      }
      rooms.frame(kind, { pl: { id: 37, act: dorm ? 'study' : 'interview' }, life: {}, t, night: dorm ? 1 : 0.1 });
      return dorm
        ? view(x + 1.23, 1.15, z - 1.58, lerp(3.6, 1.82, p), lerp(-38, -21, p), 16, tall ? 57 : 38)
        : view(x, 1.05, z - 0.3, tall ? 6.3 : 4.4, lerp(14, -5, p), lerp(16, 9, p), tall ? 61 : 38);
    },
  };
}

// Draw a path in screen space over the moving aerial view using actual campus
// coordinates. Keep the route visible across roofs, as in the student tracker.
function routeOverlay(svg, route) {
  const path = new Path(route.pts);
  const pt = new THREE.Vector3();
  function project(camera, [x, z]) {
    pt.set(x, 1, z).project(camera);
    return [(pt.x + 1) * innerWidth / 2, (1 - pt.y) * innerHeight / 2];
  }
  return (camera, p) => {
    const d = path.length * smooth(clamp(p / 0.87, 0, 1));
    const head = path.at(d, []);
    const line = route.pts.filter((_, i) => route.cum[i] < d).concat([head]);
    svg.querySelector('polyline').setAttribute('points', line.map(v => project(camera, v).join(',')).join(' '));
    [route.pts[0], route.pts.at(-1), head].forEach((v, i) => {
      const [x, y] = project(camera, v);
      svg.children[i + 1].setAttribute('transform', `translate(${x} ${y})`);
    });
  };
}

export function startStory({ data, scene, sim, camera, renderer, env, detail, applyTod, winter, params }) {
  const manual = params.has('record');
  const demo = manual || params.has('demo');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !manual;
  const paths = campusPaths(data, sim, detail);
  const tc = paths.placeOf.get('TC');
  const rooms = studio(scene.environment);
  document.body.classList.add('story-mode');
  const root = document.createElement('main');
  root.id = 'short';
  root.innerHTML = `
    <svg aria-hidden="true" class="track">
      <polyline fill="none" stroke="#ffce3b" stroke-linejoin="round" stroke-linecap="round" stroke-width="5"/>
      <g><circle r="6" fill="#ffcf55"/><text y="28">UWP</text></g>
      <g><circle r="6" fill="#ffcf55"/><text y="-16">DC</text></g>
      <circle r="8" stroke="#ffcf55" stroke-width="4" fill="white"/>
    </svg>
    <div class="byline">WatLife　<span>CO-OP</span>${msg("　模拟剧情")}</div>
    <div class="lines"></div><div class="case" aria-live="polite"></div>
    <footer>${msg("非官方作品 · 地图数据 © OpenStreetMap 贡献者")}</footer>
    ${manual ? '' : `<nav><button id="playback">${msg("暂停")}</button><button id="skip-case">${msg("直接答题")}</button><a href="/">${msg("进校园 ↗")}</a></nav>`}
    <div class="fade"></div>`;
  document.body.append(root);
  const lines = root.querySelector('.lines'), card = root.querySelector('.case');
  const svg = root.querySelector('.track'), trace = routeOverlay(svg, paths.route('UWP', 'DC'));
  const play = root.querySelector('#playback'), skip = root.querySelector('#skip-case');
  const fade = root.querySelector('.fade');
  const line = sim.lrt.findIndex(l => l.stops.some(s => s.name.includes('University of Waterloo')));
  let time = 0, paused = reduced, index = -1, last = 0, simTime = 0;
  const end = demo ? cuts.at(-1) : cuts[4] + 1;
  function resize() {
    const dpr = manual ? devicePixelRatio : Math.min(devicePixelRatio, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    env.resize(innerWidth, innerHeight, dpr);
  }
  function reset() {
    time = 0; index = -1;
    sim.cueTrain('University of Waterloo', 3.3, line);
  }
  sim.step(10);
  reset();
  resize();
  winter.set(true); detail.fountain?.run(false);
  env.sun.shadow.mapSize.set(2048, 2048);
  function frame(t) {
    const i = cuts.findLastIndex(c => c <= Math.min(t, cuts.at(-1) - 0.001));
    const local = t - cuts[i], left = cuts[i + 1] - t;
    const p = smooth(clamp(local / (left + local), 0, 1));
    const tall = innerWidth < innerHeight;
    const room = i === 1 || i === 4;
    if (index !== i) {
      index = i;
      root.dataset.shot = i;
      svg.style.display = i === 5 ? 'block' : 'none';
      lines.hidden = i === 4;
      card.hidden = i !== 4;
      if (i === 4) {
        if (demo) { card.innerHTML = practiceHTML(0); card.inert = true; }
        else practice(card);
      } else {
        const [where, title, accent] = titles[i];
        lines.innerHTML = `<b>${where}</b><h1>${title}<span>${accent}</span></h1>` +
          (i === 6 ? `<small>${msg("面试复盘里可选看 SOLA Career Lab · 推广")}</small>` : '');
      }
      if (skip) skip.hidden = demo || i >= 4;
      if (play) play.textContent = !demo && i >= 4 ? msg("重播") : paused ? msg("播放") : msg("暂停");
    }
    if (i === 4 && demo) card.classList.toggle('reveal', local >= 3.3);
    const a = reduced ? 1 : smooth(clamp(local / 0.32, 0, 1));
    lines.style.transform = `translateY(${(1 - a) * 16}px)`;
    lines.style.opacity = i ? a : 1;
    fade.style.opacity = reduced || !demo && i === 4 ? 0 : 1 - clamp(Math.min(i ? local : 1, left) / 0.14, 0, 1);
    if (i === 6 && !manual) {
      fade.style.opacity = 0;
      if (time >= end) play.textContent = msg("重播");
    }
    let pose;
    if (i === 0) {
      const st = detail.station, w = st.toWorld(-2, -14, {});
      pose = view(w.x, 1.7, w.z, lerp(44, 26, p), st.theta * 180 / Math.PI + 201 + p * 16, lerp(24, 12, p), tall ? 54 : 34);
    } else if (room) pose = rooms.pose(i === 1 ? 'dorm' : 'interview', p, t, tall);
    else if (i === 2) pose = view(181, 1.45, -207, lerp(13, 10, p), lerp(29, 43, p), 6, tall ? 64 : 44);
    else if (i === 3) pose = view(tc.x, 7, tc.z, lerp(210, 115, p), lerp(196, 219, p), lerp(49, 32, p), tall ? 53 : 34);
    else if (i === 5) pose = view(476, 0, -87, tall ? 1140 * Math.max(1, 0.56 * innerHeight / innerWidth) : 1520, lerp(27, 34, p), 70, tall ? 64 : 41);
    else pose = view(120, 6, -120, lerp(520, 860, p), 191 + 28 * p, 33, tall ? 57 : 33);
    camera.position.set(...pose.pos);
    camera.lookAt(...pose.target);
    camera.near = room ? 0.1 : clamp(pose.pos[1] * 0.055, 0.45, 48);
    camera.fov = pose.fov;
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (i === 4 ? (tall ? 0.18 : 0.14) : i === 5 ? 0.126 : 0.08), innerWidth, innerHeight);
    camera.updateMatrixWorld();
    if (i === 5) trace(camera, p);
    const tod = [0.91, 1, 0.13, 0.26, 0.13, 0.67, 0.98][i];
    applyTod(tod);
    detail.setLift(i === 2 ? 1 : 0);
    winter.frame(camera, t, renderer.domElement.height, !room && i !== 2);
    env.fitShadow(pose.target[0], pose.target[2], camera.position.distanceTo(new THREE.Vector3(...pose.target)) * 0.86);
    env.tilt.enabled = i === 3 || i === 6;
    env.tilt.uniforms.uAmount.value = 0.006;
    env.bloom.strength = room ? 0.13 : i === 0 || i === 6 ? 0.52 : 0.21;
    renderer.toneMappingExposure = room ? 1.14 : 1.05;
    sim.update();
    env.composer.passes[0].scene = room ? rooms.indoor : scene;
    env.composer.render();
  }
  function advance(next) {
    const ticks = Math.round((next - time) * 60 + simTime);
    simTime += (next - time) * 60 - ticks;
    if (ticks > 0) sim.step(ticks / 60);
    time = next;
    frame(time);
  }
  if (manual) {
    window.__story = { duration: end, frame: advance, createMusic };
    frame(0);
    return;
  }
  const replay = () => {
    if (time >= end || !demo && index >= 4) { reset(); paused = false; }
    else { paused = !paused; play.textContent = paused ? msg("播放") : msg("暂停"); }
  };
  play.onclick = replay;
  skip.onclick = () => { paused = true; advance(cuts[4] + 1); };
  window.addEventListener('resize', () => { resize(); frame(time); });
  function loop(now) {
    const dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0;
    last = now;
    if (!paused && !document.hidden && time < end) advance(Math.min(end, time + dt));
    requestAnimationFrame(loop);
  }
  frame(0);
  requestAnimationFrame(loop);
}

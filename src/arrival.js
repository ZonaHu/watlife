import {pulse} from './pulse.js'
import {departures} from './departures.js'
import {msg} from './locale.js';
import { view } from './shots.js';
import './arrival.css';

// The evening before the simulation starts. Only the miniature (traffic, passengers,
// lights) runs here. The player chooses when to change location and start the term.
const stops = [
  { name: msg("ION 车站"), time: '18:46', title: msg("下一站，滑铁卢"), text: msg("列车停靠在校园东侧。下车，先去 DC 找杯咖啡。"), tod: 1, preset: 'ion' },
  { name: msg("DC 咖啡店"), time: '19:12', title: msg("排队的人真多"), text: msg("明早就要上课了。等咖啡的工夫，先认认校园。"), tod: 0.83, preset: 'dcin' },
  { name: msg("校园夜景"), time: '20:05', title: msg("明天，第一堂课"), text: msg("宿舍的灯亮了。选好专业，明早从自己的房间醒来。"), tod: 1, preset: 'core' },
];

export function openArrival({ hud, canvas, sim, detail, open, leave }) {
  const el = document.createElement('section');
  el.id = 'arrival';
  el.innerHTML = `
    <header>
      <div class="wordmark"><div><strong class="watlife">WatLife</strong><small>${msg("滑铁卢大学校园模拟器")}</small></div></div>
      <button id="explore">${msg("自由探索 ")}<span aria-hidden="true">↗</span></button>
    </header>
    <div class="arrival-links"><button id="try-paths">${document.documentElement.lang.startsWith('en')?'Parallel lives':'平行人生'}</button><a id="building-tour" href="/?outside=mc" target="_blank" rel="noopener">${msg("逛八栋楼 ↗")}</a></div>
    <div class="story">
      <div aria-live="polite"><div class="evening">${msg("开学前夜 ")}<time></time></div><h1></h1><p></p></div>
      <nav aria-label="${msg("切换场景")}">${stops.map(s => `<button>${s.name}</button>`).join('')}</nav>
    </div>
    <button id="motion" aria-label="${msg("暂停画面")}"></button>`;
  hud.prepend(el);
  document.body.classList.add('arriving');
  const buttons = [...el.querySelectorAll('nav button')];
  const motion = el.querySelector('#motion');
  let index, t, paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const line = sim.lrt.findIndex(l => l.stops.some(s => s.name.includes('University of Waterloo')));
  function select(i) {
    index = (i + stops.length) % stops.length;
    t = 0;
    const stop = stops[index];
    el.querySelector('time').textContent = stop.time;
    el.querySelector('h1').textContent = stop.title;
    el.querySelector('p').textContent = stop.text;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === index));
    if (index === 0 && line >= 0) sim.cueTrain('University of Waterloo', paused ? 0 : 4, line);
  }
  function syncMotion() {
    motion.setAttribute('aria-label', paused ? msg("播放画面") : msg("暂停画面"));
    motion.textContent = paused ? '▶' : 'Ⅱ';
  }
  motion.onclick = () => { paused = !paused; syncMotion(); };
  buttons.forEach((b, i) => { b.onclick = () => select(i); });
  select(0);
  syncMotion();

  const events = new AbortController();
  const options = { signal: events.signal };
  departures(el,{select,open,signal:events.signal});
  function finish(explore) {
    if(explore)pulse('explore')
    events.abort();
    document.body.classList.remove('arriving');
    el.remove();
    leave(explore ? stops[index].preset : 'all');
  }
  el.querySelector('#try-paths').onclick=()=>window.__sandbox.game.openParallel();
  el.querySelector('#explore').onclick = () => finish(true);
  hud.querySelector('#join').addEventListener('submit', () => finish(false), options);
  window.addEventListener('keydown', e => {
    if (e.target.closest('input,select,textarea,#dresser,dialog')) return;
    if (e.key === 'Escape') finish(true);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') select(index + (e.key === 'ArrowLeft' ? -1 : 1));
  }, options);
  let start;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { start = null; return; }
    start = e;
    canvas.setPointerCapture(e.pointerId);
  }, options);
  canvas.addEventListener('pointerup', e => {
    if (!start||document.body.classList.contains('wl-home')) return;
    const dx = e.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(36, Math.abs(e.clientY - start.clientY))) select(index + (dx < 0 ? 1 : -1));
    start = null;
  }, options);

  return {
    get paused() { return paused; },
    frame(dt, camera, ui) {
      if (!paused) t += dt;
      const narrow = innerWidth <= 720 && innerHeight > 520;
      const drift = Math.sin(t * 0.12);
      const st = detail.station;
      let pose;
      if (index === 0 && st) {
        const w = st.toWorld(-1, narrow ? -11 : -17, {});
        pose = view(w.x, 1.7, w.z, (narrow ? 55 : 59) - 10 * drift, st.theta * 180 / Math.PI + 213 - drift * 6, 23 - drift * 5, narrow ? 51 : 34);
      } else if (index === 1) {
        pose = view(181, 1.55, -207, narrow ? 14 : 11, 36 + drift * 6, 7, narrow ? 66 : 47);
      } else {
        pose = view(114, 10, -100, narrow ? 865 : 715, 214 + drift * 5, 31, narrow ? 58 : 32);
      }
      camera.position.set(...pose.pos);
      camera.lookAt(...pose.target);
      camera.fov = pose.fov;
      // Keep the subject above the ticket on phones and left of it on wide displays.
      camera.setViewOffset(innerWidth, innerHeight, narrow ? 0 : innerWidth * 0.065,
        innerHeight * (narrow ? 0.21 : 0.075), innerWidth, innerHeight);
      ui.tod = ui.todTarget = stops[index].tod;
      ui.lift = index === 1 ? 1 : 0;
      return pose.target;
    },
  };
}

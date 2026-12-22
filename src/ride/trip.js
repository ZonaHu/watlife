// One trip between two buildings, seen from the street: follow the student on foot, or drive there.
// The main game (or its route map) says who goes where. This module moves them and reports how far they are.
import * as THREE from 'three';
import { EN } from '../locale.js';
import { clamp } from '../util.js';
import { network, roadGraph, track, pace } from './route.js';
import { footways, walkLine } from '../footways.js';
import { buildCar } from './car.js';

const t = (zh, en) => (EN ? en : zh);
const WALK = 1.5, DRIVE = 9.5, RATES = [1, 3, 8];

export function buildTrip({ data, scene, solid, block, rider }) {
  const car = buildCar(scene, data);
  const nets = {}, net = (mode) => (nets[mode] ||= mode === 'car' ? (() => { const g = roadGraph(data.roads); return network(g.nodes, g.edges, solid, g.lane); })() : (() => { const g = footways(data); return network(g.nodes, g.edges, solid, null, (ids) => walkLine(g, ids).pts); })());
  let job = null, way = null, limit = null, s = 0, v = 0, rate = 1, mode = 'walk', done = false, swoop = 0;

  const el = document.createElement('div'); el.id = 'trip'; el.hidden = true;
  el.innerHTML = `<header><button data-trip="back">← ${t('回到俯瞰', 'Back to the map')}</button><p><b></b><span></span></p></header>
    <div class="bar"><i></i></div>
    <div class="keys"><button data-trip="walk">${t('跟着走', 'On foot')}</button><button data-trip="car">${t('开车', 'Drive')}</button><button data-trip="view"></button><button data-trip="rate"></button><button data-trip="skip">${t('直接到', 'Skip ahead')}</button></div>
    <div class="through"></div>
    <section hidden><h2></h2><p></p><div></div></section>
    <footer>${t('非官方作品 · 路线按 OpenStreetMap 道路模拟，开车为示意', 'Unofficial · routes simulated on OpenStreetMap ways; driving is illustrative')} · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></footer>`;
  document.body.append(el);
  const $ = (q) => el.querySelector(q), title = $('header b'), sub = $('header span'), fill = $('.bar i'), card = $('section');

  const api = {
    get on() { return !!job; }, get mode() { return mode; }, get done() { return done; }, get rate() { return done ? 1 : rate; }, get speed() { return v; }, get swoop() { return swoop; }, get way() { return way; }, get part() { return way ? s / way.length : 0; }, car,
    first: false, onView: null,
    /** job: { from, to, who, look, mode, at, tod, why, clock(), progress(part), leave(enter), live } where from and to are { x, z, code } */
    begin(next) {
      job = next; done = false; rate = next.rate || 1; mode = next.mode === 'car' ? 'car' : 'walk'; card.hidden = true; el.hidden = false; el.classList.remove('over');
      rider.wear(next.look); lay(clamp(next.at || 0, 0, .97)); swoop = 1; paint(); return api.place();
    },
    end() { job = null; el.hidden = true; car.root.visible = false; },
    /** Where the traveller stands right now. */
    place(out = {}) { way.at(s, out); out.yaw = way.heading(s, mode === 'car' ? 2.6 : 1.1); return out; },
    step(dt) {
      swoop = Math.max(0, swoop - dt / rate / 2.2);
      if (done) { v = Math.max(0, v - dt * 3); return; }
      const top = mode === 'car' ? limit(s) : WALK * Math.min(1, .35 + s * .8, .35 + (way.length - s) * .8);
      v += clamp(top - v, -dt * (mode === 'car' ? 4.5 : 4), dt * (mode === 'car' ? 2.3 : 2)); const d = Math.min(way.length - s, Math.max(v, .25) * dt); s += d;
      // the way goes through a building: fade out, and come out on the other side
      const hall = way.halls.find((h) => s > h.a - .8 && s < h.b); if (hall) { s = Math.min(way.length - .1, hall.b + .8); pass(hall.in); api.onJump?.(); }
      job.progress?.(s / way.length);
      if (s >= way.length - .02) arrive();
    },
    draw(pos, heading, { dt, first, turn, night }) {
      const inCar = mode === 'car'; car.root.visible = inCar; car.root.position.copy(pos); car.root.rotation.y = heading; car.pose({ speed: v, turn, dt, inside: first, night });
      if (!inCar) rider.pose({ riding: false, speed: v, turn: 0, dt, night });
      rider.lend(night, inCar, !inCar && !first);
    },
    say(text) { card.querySelector('p').textContent = text; },
    tick() {
      if (!job || done) return;
      const left = Math.max(0, way.length - s), far = left > 950 ? (left / 1000).toFixed(1) + t(' 公里', ' km') : Math.round(left / 10) * 10 + t(' 米', ' m'), clock = job.clock?.();
      const line = `${t('还有 ', '')}${far}${t('', ' to go')}${clock ? ' · ' + clock : ''}`; if (sub.textContent !== line) sub.textContent = line;
      if (mode === 'car' && api.first) car.guide({ line: way.line, at: s, step: .5, yaw: way.heading(s, 2.6), left: far, kmh: v * 3.6, name: job.to.code });
      fill.style.transform = `scaleX(${(s / way.length).toFixed(4)})`;
    },
    act(name) {
      if (!job) return;
      if (name === 'walk' || name === 'car') { if (name !== mode) { const part = s / way.length; mode = name; job.pick?.(mode); lay(part); swoop = .6; api.onJump?.(); } }
      else if (name === 'view') { api.first = !api.first; api.onView?.(); } else if (name === 'rate') rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
      else if (name === 'skip') { s = way.length; job.progress?.(1); arrive(); api.onJump?.(); } else if (name === 'again') { lay(0); done = false; card.hidden = true; el.classList.remove('over'); swoop = 1; api.onJump?.(); }
      else if (name === 'back' || name === 'enter') return job.leave?.(name === 'enter');
      paint();
    },
  };
  function lay(part) {
    const pts = net(mode)([job.from.x, job.from.z], [job.to.x, job.to.z]);
    way = track(pts.length > 1 ? pts : [[job.from.x, job.from.z], [job.to.x, job.to.z]], mode === 'car' ? { side: 1, round: 3.2, solid, clear: 1 } : { side: .55, round: 1.6, solid, block });
    limit = mode === 'car' ? pace(way, DRIVE) : null; s = part * way.length; v = part > 0 && !done ? (mode === 'car' ? limit(s) : WALK) : 0;
  }
  function pass(b) {
    const el2 = $('.through'); el2.textContent = t(`穿过 ${b.r || b.zh || b.n || '楼里'}`, `Through ${b.r || b.n || 'the building'}`);
    el2.classList.remove('go'); void el2.offsetWidth; el2.classList.add('go');
  }
  function arrive() {
    v = 0; s = way.length; api.tick(); done = true; const code = job.to.code; el.classList.add('over'); card.hidden = false;
    card.querySelector('h2').textContent = t(`到 ${code} 了`, `Arrived at ${code}`); card.querySelector('p').textContent = job.why || '';
    card.querySelector('div').innerHTML = (job.live ? `<button data-trip="enter" class="gold">${t('进楼看看', 'Go inside')}</button>` : `<button data-trip="again" class="gold">${t('再走一遍', 'Go again')}</button>`) + `<button data-trip="back">${job.live ? t('回到俯瞰', 'Back to the map') : t('回到课表', 'Back to the timetable')}</button>`;
    job.arrive?.();
  }
  function paint() {
    $('[data-trip=back]').textContent = '← ' + (job.live ? t('回到俯瞰', 'Back to the map') : t('回到课表', 'Back to the timetable'));
    title.textContent = `${job.who ? job.who + ' · ' : ''}${job.from.code} → ${job.to.code}`;
    for (const m of ['walk', 'car']) $(`[data-trip=${m}]`).setAttribute('aria-pressed', mode === m);
    $('[data-trip=view]').textContent = api.first ? t('看背影', 'Third person') : mode === 'car' ? t('坐进车里', 'Driver’s seat') : t('第一人称', 'First person');
    $('[data-trip=rate]').textContent = t('快进 ', 'Speed ') + rate + '×'; api.tick();
  }
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-trip]'); if (b) { api.act(b.dataset.trip); b.blur(); } });
  addEventListener('keydown', (e) => { if (!job || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; if (e.key === 'Escape') api.act('back'); else if (e.code === 'KeyV') api.act('view'); });
  return api;
}

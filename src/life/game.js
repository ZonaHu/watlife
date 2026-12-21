import {dormEdit,agendaDialog} from './term-ui.js'
import {pulse} from '../pulse.js'
import {openFuture} from '../decade/play.js';
import {yearbook} from './yearbook.js';
import {openBook,calendar,applyAction,summary,RULES,KEY} from './parallel.js';
import {mountParallel} from './parallel-ui.js';
import {EN,msg} from '../locale.js';
import * as THREE from 'three';
import { createLife } from './core.js';
import { PROGRAMS } from './programs.js';
import { quizBank, interviewSet } from './questions.js';
import { buildRooms, roomMaterial } from './rooms.js';
import { People, setLook, getLook, looksVersion, randomLook } from '../detail/people.js';
import { gradPhoto } from './gradphoto.js';
import { openDresser } from './dress.js';
import { LAB_URL, practiceDialog } from './practice.js';
import { showWayfinding } from './wayfinding.js';
import { createStreet } from './street.js';
import './street.css';
import { Kit, sign, glowMaterial } from '../detail/kit.js';
import { mulberry32, clamp, lerp } from '../util.js';
import { createMusic } from '../music.js';

// Campus life on top of the sandbox: the life model (core.js) decides who is where; this file draws
// the students who are walking between buildings, lets the player join, and owns the game HUD.

const RATES = [0, 1, 10, 60, 600, 3600, 86400, 604800];
const RATE_LABEL = ['⏸', msg("实时"), '10×', msg("1 分/秒"), msg("10 分/秒"), msg("1 时/秒"), msg("1 天/秒"), msg("1 周/秒")];
const ALIAS = { QNC: 'Quantum Nano Centre', TC: 'Tatham Centre', E7: 'PSE' };
const KINDS = { V1: 'residence', REV: 'residence', MKV: 'residence', UWP: 'residence', CMH: 'residence', SLC: 'food', LIB: 'library', PAC: 'gym', TC: 'coop', E7: 'view' }; // E7: walk-in interior only, no classes (keeps the simulated world unchanged)
const ACADEMIC = ['MC', 'M3', 'DC', 'QNC', 'E2', 'E3', 'E5', 'E6', 'RCH', 'CPH', 'DWE', 'EIT', 'PHY', 'B1', 'B2', 'C2', 'ESC', 'STC', 'HH', 'AL', 'PAS', 'ML', 'EV1', 'EV2', 'EV3', 'AHS', 'BMH', 'LHI'];
// rough sunrise / sunset (local clock hours) per month at Waterloo's latitude
const SUN = [[7.9, 17.1], [7.3, 17.8], [7.4, 19.4], [6.6, 20.0], [5.9, 20.6], [5.6, 21.0], [5.8, 20.9], [6.3, 20.3], [6.9, 19.4], [7.5, 18.5], [7.1, 17.0], [7.7, 16.7]];
const HALL_Y = -400; // the lecture-hall set lives under the map, out of sight
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const DOW = [msg("日"), msg("一"), msg("二"), msg("三"), msg("四"), msg("五"), msg("六")];
const PHASE = { lectures: msg("上课周"), reading: msg("阅读周"), exams: msg("考试周"), break: msg("假期") };
const STAGE = { none: msg("本学期不找实习"), applying: msg("投简历中"), interviewing: msg("面试中"), ranked: msg("等待匹配"), matched: msg("已匹配"), continuous: msg("补录中"), unmatched: msg("未匹配") };
const APP = { applied: msg("已投递"), interview: msg("拿到面试"), declined: msg("未获面试"), closed: msg("已结束"), offer: msg("录用") };
const IV_WORD = (v) => (v >= 0.8 ? msg("很出色") : v >= 0.55 ? msg("不错") : v >= 0.3 ? msg("一般") : msg("不太理想"));
const STATUS = { study: msg("在读"), coop: msg("实习中"), off: msg("休学期"), graduated: msg("已毕业"), withdrawn: msg("已退学") };

// Shared with the Co-op story so it can show the same paths without loading a save.
export function campusPaths(data, sim, detail) {
  // ---------------------------------------------------------------- places on the real map
  const places = [];
  const B = data.buildings;
  const findB = (code) => {
    const name = ALIAS[code] || code;
    let best = null;
    for (const b of B) {
      if (b.k === 'part' && b.parent >= 0) continue;
      if ((b.sn === name || b.r === name) && (!best || b.a > best.a)) best = b;
    }
    return best;
  };
  for (const code of [...ACADEMIC, ...Object.keys(KINDS)]) {
    const b = findB(code);
    if (b) places.push({ code, x: b.c[0], z: b.c[1], h: b.h || 12, kind: KINDS[code] || 'academic', name: b.n || code, zh: b.zh || '' });
  }
  const N = sim.walkNodes, adj = sim.walkAdj, nn = N.length / 2;
  // the walk network has stray islands: route only on its biggest connected piece
  const comp = new Int32Array(nn).fill(-1);
  let mainComp = 0, mainSize = 0;
  for (let i = 0, c = 0; i < nn; i++) {
    if (comp[i] >= 0 || !adj[i].length) continue;
    let size = 0;
    const stack = [i];
    comp[i] = c;
    while (stack.length) { const a = stack.pop(); size++; for (const b of adj[a]) if (comp[b] < 0) { comp[b] = c; stack.push(b); } }
    if (size > mainSize) { mainSize = size; mainComp = c; }
    c++;
  }
  const nearestNode = (x, z) => {
    let best = -1, bd = 1e18;
    for (let i = 0; i < nn; i++) {
      if (comp[i] !== mainComp) continue;
      const d = (N[i * 2] - x) ** 2 + (N[i * 2 + 1] - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  {
    const st = detail.station;
    if (st) places.push({ code: 'ION', x: st.centre[0], z: st.centre[1], h: 4, kind: 'gate', name: msg("ION 轻轨站"), zh: '' });
    const bus = data.busStops.filter((b) => b.n.includes('University of Waterloo Station'));
    if (bus.length) places.push({ code: 'BUS', x: bus.reduce((t, b) => t + b.x, 0) / bus.length, z: bus.reduce((t, b) => t + b.z, 0) / bus.length, h: 4, kind: 'gate', name: msg("巴士总站"), zh: '' });
    let s = -1, n = -1;
    for (const i of sim.walkCore) {
      if (comp[i] !== mainComp) continue;
      if (s < 0 || N[i * 2 + 1] > N[s * 2 + 1]) s = i;
      if (n < 0 || N[i * 2 + 1] < N[n * 2 + 1]) n = i;
    }
    if (s >= 0) places.push({ code: 'GATE_S', x: N[s * 2], z: N[s * 2 + 1], h: 3, kind: 'gate', name: msg("南门方向"), zh: '' });
    if (n >= 0) places.push({ code: 'GATE_N', x: N[n * 2], z: N[n * 2 + 1], h: 3, kind: 'gate', name: msg("北门方向"), zh: '' });
  }
  const placeOf = new Map(places.map((p) => [p.code, p]));
  // A building's "door": the nearest footpath node that is not inside any building outline, so someone
  // standing there can be seen from above.
  const outlines = B.filter((b) => b.p && b.p.length >= 6).map((b) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]); z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]); }
    return { p: b.p, x0, x1, z0, z1 };
  });
  const inside = (q, x, z) => {
    let c = false;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < ((q[j] - q[i]) * (z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c;
    return c;
  };
  const indoors = (x, z) => outlines.some((o) => x >= o.x0 - 1 && x <= o.x1 + 1 && z >= o.z0 - 1 && z <= o.z1 + 1 && inside(o.p, x, z));
  const doorNode = (x, z) => {
    const cand = [];
    for (let i = 0; i < nn; i++) if (comp[i] === mainComp) cand.push([(N[i * 2] - x) ** 2 + (N[i * 2 + 1] - z) ** 2, i]);
    cand.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < Math.min(400, cand.length); k++) if (!indoors(N[cand[k][1] * 2], N[cand[k][1] * 2 + 1])) return cand[k][1];
    return cand.length ? cand[0][1] : -1;
  };
  for (const p of places) p.node = p.kind === 'gate' ? nearestNode(p.x, p.z) : doorNode(p.x, p.z);

  // ---------------------------------------------------------------- routes along the footpath network
  const trees = new Map();
  const tree = (src) => {
    let prev = trees.get(src);
    if (prev) return prev;
    prev = new Int32Array(nn).fill(-1);
    // Heap entries are doubles. Rounding down here makes a fresh entry look
    // stale (d > dist[a]), disconnecting paths and triggering the straight fallback.
    const dist = new Float64Array(nn).fill(Infinity);
    const heap = [[0, src]];
    dist[src] = 0;
    prev[src] = src;
    while (heap.length) {
      // small binary heap on [d, node]
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      const [d, a] = top;
      if (d > dist[a]) continue;
      for (const b of adj[a]) {
        const nd = d + Math.hypot(N[b * 2] - N[a * 2], N[b * 2 + 1] - N[a * 2 + 1]);
        if (nd < dist[b]) {
          dist[b] = nd;
          prev[b] = a;
          heap.push([nd, b]);
          for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
        }
      }
    }
    trees.set(src, prev);
    return prev;
  };
  const routes = new Map();
  const route = (a, b) => {
    const key = a + '>' + b;
    let r = routes.get(key);
    if (r) return r;
    const pa = placeOf.get(a), pb = placeOf.get(b);
    const pts = [];
    if (pa && pb && pa.node >= 0 && pb.node >= 0) {
      const prev = tree(pa.node);
      if (prev[pb.node] >= 0) {
        for (let n = pb.node; ; n = prev[n]) { pts.push([N[n * 2], N[n * 2 + 1]]); if (n === pa.node) break; }
        pts.reverse();
      }
    }
    if (pts.length < 2) { pts.length = 0; pts.push([pa ? pa.x : 0, pa ? pa.z : 0], [pb ? pb.x : 0, pb ? pb.z : 0]); }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    r = { pts, cum, len: cum[cum.length - 1] || 1 };
    routes.set(key, r);
    return r;
  };
  return { places, placeOf, route };
}

export function createGame({ data, sim, scene, clip, camera, controls, ui, detail, isTour, isArriving, hud }) {
  const progs = Array.isArray(PROGRAMS) ? PROGRAMS : Object.values(PROGRAMS);
  const progOf = (k) => progs.find((p) => p.key === k) || { zh: k, name: k };

  const { places, placeOf, route } = campusPaths(data, sim, detail);
  const N = sim.walkNodes;
  const P = { x: 0, z: 0, hd: 0, d: 0 };
  const along = (r, f, off) => {
    const d = clamp(f, 0, 1) * r.len;
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const a = r.pts[i - 1], b = r.pts[i], seg = r.cum[i] - r.cum[i - 1] || 1, t = (d - r.cum[i - 1]) / seg;
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    P.x = a[0] + dx * t - (dz / l) * off;
    P.z = a[1] + dz * t + (dx / l) * off;
    P.hd = Math.atan2(dx, dz);
    P.d = d;
    return P;
  };

  // ---------------------------------------------------------------- the life model
  const createModel = () => createLife({ seed: RULES.seed, perCohort: 20, places: places.map(({code,x,z,kind})=>({code,x,z,kind})) });
  const life = createModel(), days = calendar(life);
  let storage;
  try { storage=window.localStorage; } catch {}
  const book=openBook(storage);
  const byId = new Map();
  const student = (id) => { let s = byId.get(id); if (!s) { for (const x of life.students) byId.set(x.id, x); s = byId.get(id); } return s; };
  let rate = 3, lastRate = 3, skipUntil = null;

  // Saving. The model is deterministic, so a save is just the clock plus everything the player did and
  // when; loading runs the world forward again from the first day and repeats those inputs.
  const log = [];
  let loading = null, saveOff = false, saveOk = true, saveT = 4;
  let myLook=book.current.look;
  function save() {
    if (loading || saveOff || isArriving()) return false;
    const head={ ...RULES,now:life.now,log:log.slice(),rate,follow:followPlayer,hall:wantHall };
    saveOk=book.update({head,look:myLook,stats:summary(life)});
    if(!saveOk) warnStorage();
    else document.getElementById("branch-alert")?.remove();
    return saveOk;
  }
  function apply(e) {
    applyAction(life,e);
    if(e[1]==='join'){
      const p=life.player;
      byId.set(p.id,p);
      if(myLook)setLook(p.id,myLook);
    }
  }
  /** Everything the player does to the model goes through here so it can be replayed. */
  const input = (kind, a, b = null) => {
    const e = [life.now, kind, a, b], pl = life.player;
    if (kind === 'do' && pl && pl.act === 'travel' && pl.move) toasts.push({ text: msg("正在去 {1} 的路上,到了就去做", pl.move.to), t: 4 });
    log.push(e); apply(e); save();
  };
  function replay() {
    const L = loading, stop = performance.now() + 28;
    do {
      const next = L.i < L.log.length ? L.log[L.i][0] : Infinity;
      const target = Math.min(next, L.now, life.now + 86400000);
      if (target > life.now) life.advance((target - life.now) / 1000);
      while (L.i < L.log.length && L.log[L.i][0] <= life.now + 0.001) apply(L.log[L.i++]);
    } while (life.now < L.now - 0.001 && performance.now() < stop);
    if (life.now < L.now - 0.001) return;
    loading = null;
    toasts.length = 0;
    setRate(L.rate >= 0 && L.rate <= 4 ? L.rate : 3);
    loadEl.hidden = true;
    renderTab();
    parallels.afterLoad();
  }
  const timeline = [];
  const toasts = [];
  life.onEvent = (e) => {
    timeline.push(e);
    if (timeline.length > 300) timeline.shift();
    if (!loading && (e.type === 'player' || e.type === 'term' || e.type === 'grades' || e.type === 'graduation') && RATES[rate] <= 86400) toasts.push({ text: e.text, t: 5 });
  };
  for (const e of life.events || []) timeline.push(e);

  // ---------------------------------------------------------------- students on the paths
  const MAX = 520;
  const people = new People(MAX, sim.glow, clip);
  people.mesh.count = MAX;
  people.mesh.frustumCulled = false;
  for (let i = 0; i < MAX; i++) people.hide(i);
  scene.add(people.mesh);
  // your own figure gets the detailed model
  const mePeople = new People(1, sim.glow, clip, 'mirror');
  mePeople.mesh.count = 1;
  mePeople.hide(0);
  scene.add(mePeople.mesh);
  const slotOf = new Map(), freeSlots = [];
  for (let i = MAX - 1; i >= 0; i--) freeSlots.push(i);
  const pos = new Map(); // student id -> { x, z } while drawn
  const pin = new THREE.Group();
  {
    const gold = new THREE.MeshBasicMaterial({ color: '#f2c14e', toneMapped: false });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 14), gold);
    cone.rotation.x = Math.PI;
    cone.position.y = 3.3;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 28).rotateX(-Math.PI / 2), gold);
    ring.position.y = 0.06;
    pin.add(cone, ring);
    pin.visible = false;
    scene.add(pin);
  }
  const playerPos = new THREE.Vector3(), meV = new THREE.Vector3();
  const meEl = document.createElement('div');
  meEl.className = 'bub me';
  meEl.style.display = 'none';
  let followPlayer = false, selectedId = -1, lastLoc = null, camGoal = null;

  let meDressed = '';
  function drawStudents() {
    const now = life.now, fast = RATES[rate] >= 3600;
    const seen = new Set();
    {
      for (const s of life.students) {
        const mv = s.move, walking = !s.away && mv && s.act === 'travel' && placeOf.has(mv.from) && placeOf.has(mv.to);
        // everyone is drawn while walking; the player is also drawn waiting at the door of wherever they are
        const door = s.isPlayer && !walking && !s.away ? placeOf.get(s.loc) || (mv && placeOf.get(mv.to)) || placeOf.get(s.home) : null;
        if (s.isPlayer ? !walking && !(door && door.node >= 0) : fast || !walking) continue;
        const fig = s.isPlayer ? mePeople : people;
        let slot = s.isPlayer ? 0 : slotOf.get(s.id);
        if (s.isPlayer) {
          if (meDressed !== looksVersion() + ':' + s.id) { meDressed = looksVersion() + ':' + s.id; mePeople.dress(0, mulberry32(s.id * 7919 + 13), 0.7, s.id); }
        } else if (slot === undefined) {
          if (!freeSlots.length) continue;
          slot = freeSlots.pop();
          slotOf.set(s.id, slot);
          people.dress(slot, mulberry32(s.id * 7919 + 13), 0.7, s.id);
        }
        seen.add(s.id);
        let q = pos.get(s.id);
        if (!q) pos.set(s.id, (q = { x: 0, z: 0 }));
        if (door) {
          const x = N[door.node * 2], z = N[door.node * 2 + 1];
          fig.put(slot, x, 0, z, Math.atan2(door.x - x, door.z - z), 0, 0, 0, 1.3);
          q.x = x; q.z = z;
          continue;
        }
        const r = route(mv.from, mv.to);
        const p = along(r, (now - mv.t0) / Math.max(1, mv.t1 - mv.t0), ((s.id * 37) % 100) / 100 * 1.8 - 0.9);
        const ph = p.d * (s.isPlayer?4.79/1.3:4.4) + s.id;
        fig.put(slot, p.x, s.isPlayer?0:Math.abs(Math.sin(ph)) * 0.03, p.z, p.hd, ph, 0.55, 0, s.isPlayer ? 1.3 : 1.02 + ((s.id * 13) % 12) / 100);
        q.x = p.x; q.z = p.z;
      }
    }
    for (const [id, slot] of slotOf) {
      if (seen.has(id)) continue;
      people.hide(slot);
      freeSlots.push(slot);
      slotOf.delete(id);
      pos.delete(id);
    }
    if (!life.player || !seen.has(life.player.id)) mePeople.hide(0);
    mePeople.commit();
    // Slots are sparse after students leave. Trim only unused trailing slots.
    let end=0;
    for(const i of slotOf.values())end=Math.max(end,i+1);
    people.mesh.count=end;
    people.commit();
    // the player's marker and name tag: always over their figure
    const pl = life.player, q = pl && pos.get(pl.id);
    pin.visible = !!q && !inHall;
    const where = pl ? pl.loc : null;
    if (where !== lastLoc) { lastLoc = where; if (where && q && followPlayer && !inHall && RATES[rate] < 3600) focusOn(pl); }
    if (pin.visible) {
      playerPos.set(q.x, 0, q.z);
      pin.position.copy(playerPos);
      pin.children[0].position.y = 3.6 + Math.sin(performance.now() / 300) * 0.25;
      const text = `${pl.name} · ${pl.actText || ''}`;
      if (meEl.dataset.t !== text) { meEl.dataset.t = text; meEl.textContent = text; }
      meV.set(q.x, 5.6, q.z).project(camera);
      const on = meV.z < 1 && Math.abs(meV.x) < 1.1 && Math.abs(meV.y) < 1.1;
      meEl.style.display = on ? '' : 'none';
      if (on) meEl.style.transform = `translate(-50%, -100%) translate(${((meV.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-meV.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px)`;
    } else meEl.style.display = 'none';
  }

  // ---------------------------------------------------------------- indoor scene
  // Interiors are drawn as a scene of their own, with their own lights and shadows; main.js renders it
  // instead of the campus while the camera is indoors.
  const indoor = new THREE.Scene();
  indoor.background = new THREE.Color('#0b0d11');
  indoor.environment = scene.environment;
  indoor.environmentIntensity = 0.32;
  const roomGlow = { value: 0.05 };
  const inHemi = new THREE.HemisphereLight('#fff4e4', '#6b6258', 1.5);
  const inKey = new THREE.DirectionalLight('#fff0dc', 2.6);
  inKey.castShadow = true;
  inKey.shadow.mapSize.set(2048, 2048);
  inKey.shadow.bias = -0.0004;
  inKey.shadow.normalBias = 0.02;
  indoor.add(inHemi, inKey, inKey.target);
  /** Aim the key light (and its shadow map) at a room: from the front left, so shadows fall away to the right. */
  function lightRoom(x, y, z, half) {
    inKey.target.position.set(x, y, z);
    inKey.position.set(x - half * 0.75, y + half * 1.9, z + half * 1.05);
    const c = inKey.shadow.camera;
    c.left = -half * 1.25; c.right = half * 1.25; c.top = half * 1.25; c.bottom = -half * 1.25;
    c.near = 0.5; c.far = half * 5.5;
    c.updateProjectionMatrix();
    inKey.shadow.needsUpdate = true;
  }

  // ---------------------------------------------------------------- lecture-hall set (illustrative interior)
  const hall = new THREE.Group();
  const HALL = { rows: 9, perRow: 16, rise: 0.3, depth: 1.25, z0: -2.6, seatW: 0.62 };
  const seats = [];
  let hallPeople, hallScreen = null, hallSection = null, inHall = false, wantHall = true, savedCam = null;
  {
    const k = new Kit(), lit = new Kit(), ks = new Kit();
    const W = 13.5, zF = -9.2, zB = HALL.z0 + HALL.rows * HALL.depth + 1.6, top = 6.2;
    ks.box(W * 2, 0.3, zB - zF, 0, -0.15, (zF + zB) / 2, '#3c4250');
    ks.box(W * 2, top, 0.3, 0, top / 2, zF, '#b5ad9c');
    ks.box(W * 2, top, 0.3, 0, top / 2, zB, '#aaa292');
    for (const e of [-1, 1]) {
      ks.box(0.3, top, zB - zF, e * W, top / 2, (zF + zB) / 2, '#b0a897');
      ks.box(0.1, 1.2, zB - zF, e * (W - 0.2), 0.6, (zF + zB) / 2, '#8a6a45');
      // acoustic panels and a lit exit sign on the side walls
      for (let z = zF + 2.2; z < zB - 1.5; z += 2.6) ks.box(0.08, 2.2, 1.9, e * (W - 0.2), 3.1, z, (Math.round(z * 10) & 1) ? '#6f7f8a' : '#5f6f7a');
      lit.box(0.06, 0.22, 0.6, e * (W - 0.2), 2.75, zB - 0.9, '#7dffb0');
    }
    ks.box(W * 2, 0.3, zB - zF, 0, top + 0.15, (zF + zB) / 2, '#c2beb4');
    for (let x = -9; x <= 9; x += 6) for (let z = zF + 3; z < zB - 1; z += 4.5) lit.box(2.6, 0.05, 0.7, x, top - 0.03, z, '#ffffff');
    // podium, lectern, chalkboards either side of the screen
    k.box(W * 2 - 3, 0.24, 3.2, 0, 0.12, zF + 1.9, '#6b5a45');
    k.box(1.1, 1.15, 0.6, -4.2, 0.82, zF + 2.5, '#4a3a2c');
    for (const e of [-1, 1]) k.box(4.4, 1.9, 0.08, e * 8.6, 2.5, zF + 0.2, '#22382f');
    k.box(8.6, 4.0, 0.1, 0, 3.3, zF + 0.2, '#15181c');
    for (let r = 0; r < HALL.rows; r++) {
      const y = r * HALL.rise, z = HALL.z0 + r * HALL.depth;
      k.box(W * 2 - 0.6, y + 0.02, HALL.depth, 0, y / 2, z, '#3a4150');
      for (const e of [-1, 1]) {
        const cx = e * (HALL.perRow / 4 * HALL.seatW + 0.9);
        k.box(HALL.perRow / 2 * HALL.seatW + 0.2, 0.05, 0.42, cx, y + 0.74, z - 0.42, '#8a7350');
        k.box(HALL.perRow / 2 * HALL.seatW + 0.2, 0.7, 0.04, cx, y + 0.38, z - 0.62, '#6f747b');
        for (let i = 0; i < HALL.perRow / 2; i++) {
          const x = cx + (i - HALL.perRow / 4 + 0.5) * HALL.seatW;
          k.box(0.48, 0.06, 0.46, x, y + 0.45, z + 0.05, '#2f4a6a');
          k.box(0.48, 0.5, 0.06, x, y + 0.72, z + 0.3, '#2f4a6a');
          seats.push({ x, y: y + 0.12, z: z + 0.05, r });
        }
      }
    }
    // fill from the middle rows outwards, the way a real room fills
    seats.sort((a, b) => Math.abs(a.r - 3) + Math.abs(a.x) * 0.12 - (Math.abs(b.r - 3) + Math.abs(b.x) * 0.12));
    hall.add(k.mesh(roomMaterial(roomGlow), true));
    const hallShell = ks.mesh(roomMaterial(roomGlow, { roughness: 0.95 }), false);
    hallShell.receiveShadow = true;
    hall.add(hallShell);
    hall.add(new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    hallPeople = new People(HALL.rows * HALL.perRow + 2, roomGlow, null, 'lecture');
    hallPeople.mesh.frustumCulled = false;
    hallPeople.mesh.castShadow = true;
    hallPeople.blob.visible = false;
    hall.add(hallPeople.mesh);
    hall.position.y = HALL_Y;
    hall.visible = false;
    indoor.add(hall);
  }
  const hallPose = { pos: [7.5, HALL_Y + 7.2, 11.5], target: [0, HALL_Y + 1.6, -3.5] };
  function setHallScreen(sec) {
    if (hallScreen) { hall.remove(hallScreen); hallScreen.material.map.dispose(); hallScreen.material.dispose(); hallScreen.geometry.dispose(); }
    const exam = sec.type === 'EXAM';
    hallScreen = sign(8.2, 3.6, [
      { t: exam ? msg("期末考试") : msg("{1} · 第 {2} 周", life.cal.termName, life.cal.lectureWeek || life.cal.week), size: 0.12, color: '#8fb6ff', weight: 600 },
      { t: sec.course, size: 0.3, weight: 800, color: '#f4f5f6' },
      { t: sec.title || '', size: 0.15, color: '#d9dde2', weight: 500 },
      { t: exam ? msg("{1} – {2} · 请保持安静", hhmm(sec.start), hhmm(sec.end)) : `${sec.instructor || ''} · ${sec.room || sec.building}`, size: 0.12, color: '#ffcf70', weight: 500 },
      { t: msg("教室内部为示意"), size: 0.08, color: '#77808a', weight: 400 },
    ], { bg: '#10141a', lit: true, px: 90 });
    hallScreen.position.set(0, 3.3, -9.2 + 0.27);
    hall.add(hallScreen);
  }
  function drawHall(want) {
    const pl = life.player, sec = want.sec, focus = traced();
    const rnd = mulberry32(sec.id * 131 + 7);
    const here = life.students.filter((s) => s.sectionId === sec.id && (s.act === 'class' || s.act === 'exam') && !s.isPlayer);
    let k = 0, mark = null;
    const t = performance.now() / 1000;
    // the player takes a seat in the third row (only when they are in this class)
    const mine = seats.find((s) => s.r === 2 && Math.abs(s.x) < 1.6) || seats[0];
    if (want.withMe) {
      hallPeople.dress(k, mulberry32(pl.id * 7919 + 13), 0.7, pl.id);
      const phase=hallPeople.atDesk(k,t,pl.id,sec.type!=='EXAM');
      hallPeople.put(k++, mine.x, mine.y, mine.z, Math.PI,phase,0,1,1.08);
      mark = mine;
    }
    let j = 0;
    for (const s of here) {
      while (want.withMe && seats[j] === mine) j++;
      const seat = seats[j++];
      if (!seat) break;
      hallPeople.dress(k, mulberry32(s.id * 7919 + 13), 0.7, s.id);
      const phase=hallPeople.atDesk(k,t,s.id,sec.type!=='EXAM'&&s.id%3!==0);
      hallPeople.put(k++, seat.x, seat.y, seat.z, Math.PI + Math.sin(t * 0.6 + s.id) * 0.06, phase, 0, 1, 1.02 + ((s.id * 13) % 12) / 100);
      if (!want.withMe && focus && s.id === focus.id) mark = seat;
    }
    // whoever is teaching (or invigilating) paces at the front
    hallPeople.wear(k,{...randomLook(rnd,0),phone:false,bag:0});
    hallPeople.gesture(k,.17*Math.cos(.97*t),.027,0,sec.type==='EXAM'?0:.48+.39*Math.sin(t*2.1));
    const px = sec.type === 'EXAM' ? Math.sin(t * 0.12) * 9 : Math.sin(t * 0.35) * 2.6 - 1.5;
    const dir = Math.cos(t * (sec.type === 'EXAM' ? 0.12 : 0.35));
    hallPeople.put(k++, px, 0.24, -6.9, sec.type === 'EXAM' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir * 0.7, t * 3, sec.type === 'EXAM' ? 0.4 : 0.15, 0, 1.1);
    hallPeople.mesh.count = k;
    hallPeople.commit();
    pinHall.visible = !!mark;
    if (mark) pinHall.position.set(mark.x, mark.y + 1.95 + Math.sin(t * 3) * 0.08, mark.z);
    return here.length + (want.withMe ? 1 : 0);
  }
  const pinHall = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 12).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#f2c14e', toneMapped: false }));
  hall.add(pinHall);
  let hallCount = 0;
  // The other interiors (dorm, study hall, food court, gym, interview room): see rooms.js.
  const rooms = buildRooms(HALL_Y, roomGlow);
  indoor.add(rooms.group);
  let roomKind = null, roomKey = '', peekKey = '', roomOthers = 0, forceRoom = null, roomBox = null, roomWalls = null, roomWant = null;
  let visit = null; // { code }: the camera is inside some building the player chose to look into
  let trace = null; // { id, log: [{ t, text }], act, loc }: a student the camera keeps following
  const traced = () => (trace ? student(trace.id) : null);
  /** Which interior shows what the player is doing right now, if any. */
  const roomOf = (pl) => {
    if (!pl || pl.away || pl.status !== 'study' || !pl.loc) return null;
    const home = pl.loc === pl.home;
    switch (pl.act) {
      case 'class': case 'exam': return 'lecture';
      case 'sleep': case 'home': return 'dorm';
      case 'midterm': case 'study': return home ? 'dorm' : 'study';
      case 'eat': return 'commons';
      case 'social': return home ? 'dorm' : 'commons';
      case 'gym': return 'gym';
      case 'interview': return 'interview';
      default: return null;
    }
  };
  /** Classes and exams going on in a building at this minute. */
  const running = (code) => {
    const cal = life.cal, m = cal.minutes;
    return life.sections.filter((q) => q.building === code && q.start <= m && q.end > m && (q.type === 'EXAM' ? q.date === cal.dateText : cal.phase === 'lectures' && q.days.includes(cal.dow)));
  };
  const inSection = (s, q) => s && !s.away && s.sectionId === q.id && (s.act === 'class' || s.act === 'exam');
  /** What the camera shows when it looks inside `code`: one generic set per kind of building. */
  function visitRoom(code) {
    const p = placeOf.get(code), pl = life.player, focus = traced();
    if (!p || p.kind === 'gate') return null;
    const atHome = (s) => s && !s.away && s.home === code && s.loc === code && roomOf(s) === 'dorm';
    let want;
    if (p.kind === 'residence') {
      if (atHome(focus) && !(pl && focus.id === pl.id)) want = { kind: 'dorm', label: msg("{1} 的房间", focus.name) };
      else if (atHome(pl)) want = { kind: 'dorm' };
      else want = { kind: 'commons' };
    } else if (p.kind === 'food') want = { kind: 'commons' };
    else if (p.kind === 'library') want = { kind: 'study' };
    else if (p.kind === 'gym') want = { kind: 'gym' };
    else if (p.kind === 'coop') want = { kind: 'interview' };
    else {
      const now = running(code);
      const sec = now.find((q) => inSection(focus, q)) || now.find((q) => inSection(pl, q)) || now.sort((a, b) => life.students.filter((x) => inSection(x, b)).length - life.students.filter((x) => inSection(x, a)).length)[0];
      want = sec ? { kind: 'lecture', sec } : { kind: 'study' };
    }
    want.loc = code;
    want.visit = true;
    want.withMe = !!pl && !pl.away && pl.loc === code && (want.kind === 'lecture' ? inSection(pl, want.sec) : want.kind === 'dorm' ? atHome(pl) && !want.label : roomOf(pl) === want.kind);
    return want;
  }
  function syncHall() {
    const pl = life.player;
    let want = null;
    if (!isTour()) {
      if (visit) want = visitRoom(visit.code);
      else if (forceRoom && pl) want = { kind: forceRoom, loc: pl.loc, withMe: true };
      else if (RATES[rate] <= 600 && wantHall) {
        const k = roomOf(pl);
        const sec = k === 'lecture' && pl.sectionId != null ? life.sections.find((q) => q.id === pl.sectionId) : null;
        if (k && (k !== 'lecture' || sec)) want = { kind: k, loc: pl.loc, sec, withMe: true };
      }
    }
    if (want && (want.kind === 'study' || want.kind === 'commons') && rooms.real(want.loc)) want.kind = rooms.real(want.loc); // DC / E7: their own interiors (realrooms.js)
    const key = want ? `${want.kind}:${want.loc}:${want.sec ? want.sec.id : ''}:${want.label || ''}` : '';
    if (!visit) {
      if (peekKey && key !== peekKey) peekKey = ''; // "look at the campus" lasts until the player does something else
      if (peekKey) want = null;
    }
    const kind = want ? want.kind : null;
    if (kind && key !== roomKey) {
      const lecture = kind === 'lecture';
      // same set, another building or class (a lesson ends during a visit): keep the camera where it is
      if (!(inHall && kind === roomKind)) {
        if (!inHall) savedCam = { pos: camera.position.clone(), target: controls.target.clone(), min: controls.minDistance, max: controls.maxDistance, polar: controls.maxPolarAngle, lift: ui.liftTarget };
        const pose = lecture ? { ...hallPose, min: 5, max: 19, polar: 1.45 } : rooms.pose(kind);
        camera.position.set(...pose.pos);
        controls.target.set(...pose.target);
        controls.minDistance = pose.min; controls.maxDistance = pose.max; controls.maxPolarAngle = pose.polar;
        // the sets are open at the front only: never swing round behind a wall
        controls.minAzimuthAngle = lecture ? -Infinity : -1.05;
        controls.maxAzimuthAngle = lecture ? Infinity : 1.05;
        // a phone held upright sees a narrow slice: look at the player's own spot instead of the whole room
        if (lecture && camera.aspect < 0.8) {
          const mine = seats.find((q) => q.r === 2 && Math.abs(q.x) < 1.6) || seats[0];
          camera.position.set(mine.x + 2.6, HALL_Y + mine.y + 4.4, mine.z + 7.2);
          controls.target.set(mine.x - 0.4, HALL_Y + 1.5, mine.z - 2.2);
        } else if (camera.aspect < 0.8) {
          const t0 = pose.target, me = (want.withMe && pose.me) || t0, k = want.withMe && pose.me ? 0.85 : 0, sc = want.withMe && pose.me ? 0.78 : 1.12;
          const t = [lerp(t0[0], me[0], k), lerp(t0[1], me[1], k), lerp(t0[2], me[2], k)];
          camera.position.set(t[0] + (pose.pos[0] - t0[0]) * sc, t[1] + (pose.pos[1] - t0[1]) * sc, t[2] + (pose.pos[2] - t0[2]) * sc);
          controls.target.set(...t);
        }
        roomBox = pose.box || null;
        roomWalls = pose.walls || null;
        if (lecture) lightRoom(0, HALL_Y, -1.5, 13); else lightRoom(pose.light.x, pose.light.y, pose.light.z, pose.light.half);
        camGoal = null;
      }
      inHall = true; roomKind = kind; roomKey = key;
      hall.visible = lecture;
      rooms.group.visible = !lecture;
      hallSection = lecture ? want.sec : null;
      if (lecture) setHallScreen(want.sec); else rooms.enter(kind, want.loc, want.label);
    } else if (!kind && inHall) {
      inHall = false; roomKind = null; roomKey = ''; roomWant = null;
      hall.visible = false;
      rooms.group.visible = false;
      hallSection = null;
      controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
      if (savedCam) {
        camera.position.copy(savedCam.pos);
        controls.target.copy(savedCam.target);
        controls.minDistance = savedCam.min; controls.maxDistance = savedCam.max; controls.maxPolarAngle = savedCam.polar;
        savedCam = null;
      }
      lastLoc = null; // look for the player again outside
      if (trace) trace.loc = null; // and for whoever is being followed
    }
    roomWant = want;
    if (!inHall) return;
    if (roomKind === 'lecture') {
      // stay inside the room
      controls.target.x = clamp(controls.target.x, -6, 6);
      controls.target.z = clamp(controls.target.z, -7, 6);
      controls.target.y = clamp(controls.target.y, HALL_Y + 0.5, HALL_Y + 3.5);
      camera.position.y = clamp(camera.position.y, HALL_Y + 1.2, HALL_Y + 5.8);
      camera.position.x = clamp(camera.position.x, -12.6, 12.6);
      camera.position.z = clamp(camera.position.z, -8.4, 9.6);
      hallCount = drawHall(want);
    } else {
      const bx = roomBox, wl = roomWalls;
      controls.target.x = clamp(controls.target.x, bx.x0, bx.x1);
      controls.target.z = clamp(controls.target.z, bx.z0, bx.z0 + (bx.x1 - bx.x0));
      controls.target.y = clamp(controls.target.y, bx.y0, bx.y1);
      camera.position.y = Math.max(camera.position.y, HALL_Y + 1.1);
      // inside the set the camera keeps clear of the side and back walls
      if (wl) {
        // between the side walls' planes the line of sight to anything inside never crosses a wall
        camera.position.x = clamp(camera.position.x, wl.x0, wl.x1);
        camera.position.z = Math.max(camera.position.z, wl.back);
      }
      roomOthers = rooms.frame(roomKind, { pl, loc: want.loc, withMe: want.withMe, focus: traced(), life, t: performance.now() / 1000, night: ui.tod });
    }
    // lights: daylight by day, warm lamps at night, nearly dark while asleep
    const owner = roomKind === 'dorm' ? (want.withMe ? pl : traced()) : null;
    const asleep = !!owner && owner.act === 'sleep', night = clamp(ui.tod, 0, 1);
    const kI = asleep ? 0.28 : lerp(2.7, 2.2, night), hI = asleep ? 0.3 : lerp(1.55, 1.25, night);
    const f = 1 - Math.exp(-0.12);
    inKey.intensity = lerp(inKey.intensity, kI, f);
    inHemi.intensity = lerp(inHemi.intensity, hI, f);
    inKey.color.set(asleep ? '#8fa6e0' : night > 0.5 ? '#ffe2b8' : '#fff3e2');
    inHemi.color.set(asleep ? '#7f8fc0' : night > 0.5 ? '#ffe9cf' : '#f4f6ff');
    roomGlow.value = asleep ? 0.02 : 0.05;
  }

  // ---------------------------------------------------------------- HUD
  const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.innerHTML = html; return e; };
  document.body.classList.add('game');
  const clock = el('div', { id: 'clock' });
  const gameEl = el('aside', { id: 'game' });
  const bubbles = el('div', { id: 'bubbles' });
  const toastEl = el('div', { id: 'toasts' });
  const classEl = el('div', { id: 'classbar', hidden: '' });
  hud.append(clock, gameEl, toastEl, classEl);
  hud.parentNode.insertBefore(bubbles, hud);
  bubbles.append(meEl);
  clock.innerHTML = `<button id="menu-btn" aria-label="${msg("视角和图层")}">☰</button><button id="music-btn" aria-label="${msg("背景音乐")}" title="${msg("背景音乐(开/关)")}">♪</button><div id="clock-t"></div><div id="clock-s"></div><div class="rates">${RATES.map((r, i) => `<button data-rate="${i}">${RATE_LABEL[i]}</button>`).join('')}</div>`;
  const setRate = (i) => { rate = clamp(i, 0, RATES.length - 1); if (rate > 0) lastRate = rate; skipUntil = null; for (const b of clock.querySelectorAll('[data-rate]')) b.classList.toggle('on', +b.dataset.rate === rate); };
  clock.addEventListener('click', (e) => { const b = e.target.closest('[data-rate]'); if (b) setRate(+b.dataset.rate); else if (e.target.closest('#menu-btn')) document.body.classList.toggle('menu'); else if (e.target.closest('#music-btn')) setMusic(!music.on); });
  // background music: off until asked for; once turned on it is remembered, and starts again on the next tap
  const music = createMusic(), MUSIC_KEY = 'uw-campus-music';
  const musicBtn = clock.querySelector('#music-btn');
  function setMusic(want) {
    if (want !== music.on) music.toggle();
    musicBtn.classList.toggle('on', music.on);
    try { localStorage.setItem(MUSIC_KEY, music.on ? '1' : '0'); } catch { /* not stored */ }
  }
  try {
    if (localStorage.getItem(MUSIC_KEY) === '1') {
      const go = (e) => { if (!e.target.closest || !e.target.closest('#music-btn')) setMusic(true); window.removeEventListener('pointerdown', go, true); };
      window.addEventListener('pointerdown', go, true);
    }
  } catch { /* no storage */ }
  // phones: the view / layer panel is a drawer behind the menu button; picking something closes it
  const isPhone = () => window.matchMedia('(max-width: 720px)').matches;
  const sidePanel = document.getElementById('panel');
  if (sidePanel) sidePanel.addEventListener('click', (e) => { if (e.target.closest('button')) document.body.classList.remove('menu'); });
  const canvasEl = document.getElementById('c');
  if (canvasEl) canvasEl.addEventListener('pointerdown', () => document.body.classList.remove('menu'));
  window.addEventListener('keydown', (e) => {
    if (isArriving() || document.querySelector('dialog[open]')) return;
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); setRate(rate === 0 ? lastRate : 0); } else if (e.key === ']' || e.key === '=') setRate(Math.max(1, rate) + 1); else if (e.key === '[' || e.key === '-') setRate(Math.max(1, rate - 1));
  });

  let tab = 'me', filter = { prog: '', q: '' }, pressing = false;
  gameEl.addEventListener('pointerdown', () => { pressing = true; });
  window.addEventListener('pointerup', () => { setTimeout(() => { pressing = false; }, 0); });
  const SHARE_URL = new URL(EN ? '/en.html' : '/?lang=zh',location.origin).href;
  gameEl.innerHTML = `<button id="game-grip" data-min aria-label="${msg("展开或收起面板")}"><span id="game-peek"></span><i>${msg("展开")}</i></button><nav>${[['me', msg("我")], ['jobs', msg("求职")], ['people', msg("学生")], ['log', msg("时间线")], ['terms', msg("学期")]].map(([k, t]) => `<button data-tab="${k}">${t}</button>`).join('')}<button data-min title="${msg("收起")}">–</button></nav><div id="game-body"></div><p class="src">${msg("模拟规则为简化示意 · 课程代码取自公开课程目录 · 课表、成绩、雇主均为虚构 · 非官方作品")}</p><p class="save"><span></span><button data-reset>${(EN?'New life':'另开人生')}</button></p>`;
  const saveEl = gameEl.querySelector('.save span');
  const grip = gameEl.querySelector('#game-grip');
  let gripStart = null, swiped = false;
  grip.addEventListener('pointerdown', e => {
    gripStart = e.clientY;
    swiped = false;
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointerup', e => {
    if (gripStart === null || Math.abs(e.clientY - gripStart) < 28) return;
    swiped = true;
    gameEl.classList.toggle('min', e.clientY > gripStart);
    if (!gameEl.classList.contains('min')) renderTab();
  });
  grip.addEventListener('pointercancel', () => { gripStart = null; pressing = false; });
  grip.addEventListener('click', e => { if (swiped && e.detail) e.stopPropagation(); });
  const loadEl = el('div', { id: 'save-loading', hidden: '' });
  hud.append(loadEl);
  // The panel is rebuilt a few times a second; skip the rebuild when nothing changed, so buttons are not
  // swapped out from under the pointer.
  const bodyEl = gameEl.querySelector('#game-body');
  let bodyHtml = '';
  const body = {
    set innerHTML(h) { if (h !== bodyHtml) { bodyHtml = h; bodyEl.innerHTML = h; } },
    querySelector: (q) => bodyEl.querySelector(q),
  };
  bodyEl.addEventListener('toggle', (e) => {
    const d = e.target;
    if (d.tagName === 'DETAILS' && d.dataset.key) { if (d.open) opened.add(d.dataset.key); else opened.delete(d.dataset.key); }
  }, true);
  const bar = (v, c = '') => `<span class="bar ${c}"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%"></i></span>`;
  const shortNames = {cs:'CS', se:'Software Eng', ece:'ECE', me:'Mech Eng', math:'Math', afm:'AFM'};
  function programOption(p) {
    if (!EN) return p.zh + (p.coop ? ' · Co-op' : '');
    const name = innerWidth <= 900 ? (shortNames[p.key] || p.name) : p.name;
    return name + (p.coop ? ' · Co-op' : '');
  }
  const levelText = (s) => `${progOf(s.program).zh} ${s.level}`;
  // the model counts a day's classes as "held" at midnight; leave out the ones that have not happened yet
  const courseRows = (s, today) => (s.courses || []).map((c) => {
    const held = Math.max(c.attended, c.held - today.filter((t) => t.course === c.code && t.type !== 'EXAM' && t.type !== 'MID').length);
    return `<tr><td><b>${esc(c.code)}</b><small>${esc(c.title || '')}${c.quizzes ? msg(" · 随堂 {1}/{2}", c.quizRight || 0, c.quizzes) : ''}</small></td><td>${bar(c.knowledge)}</td><td>${held ? Math.round((100 * c.attended) / held) + '%' : '–'}</td><td>${c.midterm ?? '–'}</td><td>${c.grade ?? c.final ?? '–'}</td></tr>`;
  }).join('');
  const studentCard = (s, mine) => {
    const co = s.coop || {};
    const today = s.status === 'study' ? (mine ? life.agendaFor(s) : life.todayFor(s)) : [];
    const out = [];
    out.push(`<div class="who"><b>${esc(s.name)}</b><span>${msg("{1} · {2} 级 · {3}", levelText(s), s.cohort, STATUS[s.status] || s.status)}</span></div>`);
    out.push(`<div class="now">${esc(s.actText || '')}${s.away && s.status === 'study' ? msg(" · 不在校园") : ''}</div>`);
    if (s.status === 'study' || mine) out.push(`<div class="needs"><label>${msg("精力 {1}", bar(s.energy))}</label><label>${msg("压力 {1}", bar(s.stress, 'red'))}</label></div>`);
    if (mine && s.status !== 'graduated') out.push(lifeRow());
    if (today.length) out.push(`<h4>${msg("今天剩下的安排")}</h4><ul class="sched">${today.map((t) => `<li><span>${hhmm(t.start)}–${hhmm(t.end)}</span> <b>${esc(t.type === 'INT' ? msg("面试 · ") + (t.employer || '') : t.course)}</b> ${t.type === 'MID' ? (EN?'Midterm':'期中') : t.type === 'EXAM' ? msg("考试") : t.type === 'TUT' ? msg("辅导课") : t.type === 'LAB' ? msg("实验") : ''} <i>${esc(t.room || t.building)}</i>${mine && !s.auto && t.type!=='MID' && !t.booked && !(t.type === 'INT' && t.done) ? ` <button data-do="${t.type === 'INT' ? 'interview' : 'class'}" data-arg="${t.type === 'INT' ? 0 : t.sectionId}">${msg("去")}</button>` : ''}</li>`).join('')}</ul>`);
    const done = mine && s.status === 'graduated'; // the ending card above already has the whole record
    if (!done && s.courses && s.courses.length) out.push(`<h4>${msg("本学期课程")}</h4><table class="courses"><tr><th>${msg("课程")}</th><th>${msg("掌握")}</th><th>${msg("出勤")}</th><th>${msg("期中")}</th><th>${msg("成绩")}</th></tr>${courseRows(s, today)}</table>`);
    if (!done && progOf(s.program).coop) {
      out.push(`<h4>Co-op</h4><p class="co">${msg("{1} · 已完成 {2} 个工作学期{3}{4}", STAGE[co.stage] || co.stage || '', co.credits || 0, co.stage && co.stage !== 'none' ? msg(" · 投递 {1} · 面试 {2}", co.applications || 0, co.interviews || 0) : '', co.job ? `<br>${msg("下学期:{1} · {2} · {3}", esc(co.job.employer), esc(co.job.role), esc(co.job.city))}` : '')}</p>`);
      if (co.history && co.history.length) out.push(`<ul class="hist">${co.history.map((h) => `<li>${esc(h.termId)} ${esc(h.employer)} · ${esc(h.role)} <i>${esc(h.rating || '')}</i></li>`).join('')}</ul>`);
    }
    if (!done && s.transcript && s.transcript.length) out.push(`<h4>${msg("成绩单{1}", s.cumAvg ? msg(" · 总均分 {1}", s.cumAvg.toFixed(1)) : '')}</h4><ul class="hist">${s.transcript.slice(-8).map((t) => `<li>${msg("{1} {2} · 均分 {3} ", esc(t.termId), esc(t.level), t.avg != null ? (+t.avg).toFixed(1) : '–')}<i>${esc(t.standing || '')}</i></li>`).join('')}</ul>`);
    return out.join('');
  };
  const pct = (v) => `<span class="bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%"></i></span>`;
  /** Research and job-hunting progress, plus the final-year choice (the 我 tab). */
  function pathBox(pl) {
    const P = life.path();
    if (!P) return '';
    const out = [`<h4>${msg("发展路线")}</h4>`];
    if (P.outcome) return '';
    out.push(`<div class="path"><div><span>${msg("研究经历")}</span>${pct(P.research)}<b>${Math.round(P.research * 100)}</b></div><div><span>${msg("推荐信")}</span><em>${'✉'.repeat(P.letters) || '–'}</em><b>${P.letters}/3</b></div></div>`);
    if (P.profs.length) out.push(`<ul class="profs">${P.profs.slice(0, 4).map((x) => `<li><b>${esc(x.name)}</b><i>${esc(x.course || '')}</i>${pct(x.rel / 0.35 > 1 ? 1 : x.rel / 0.35)}<em>${x.rel >= 0.35 ? msg("愿意写推荐信") : msg("还不太熟")}</em></li>`).join('')}</ul>`);
    if (P.ura) out.push(`<p class="now">${msg("在 {1} 的{2}实验室做 URA · 本学期去了 {3} 次(去满 6 次才算数)", esc(P.ura.prof), esc(P.ura.area), P.ura.sessions)}</p>`);
    const acts = [];
    if (pl.status === 'study') acts.push(`<button data-do="office" ${P.officeOpen ? '' : `disabled title="${msg("上课周的工作日 10:00–17:00")}"`}>${msg("去 office hours(45 分钟)")}</button>`);
    if (P.ura && pl.status === 'study') acts.push(`<button data-do="lab">${msg("去实验室(1.5 小时)")}</button>`);
    if (acts.length) out.push(`<div class="chips">${acts.join('')}</div>`);
    if (P.finalYear) {
      out.push(`<h4>${msg("毕业去向")}</h4><div class="chips">${Object.entries(P.aims).map(([k, t]) => `<button data-path="aim" data-arg="${k}" class="${P.aim === k ? 'on' : ''}" ${P.accepted ? 'disabled' : ''}>${t}</button>`).join('')}</div>`);
      if (P.accepted) out.push(`<p class="now">${msg("已决定:{1}{2}", esc(P.accepted.type === 'job' ? msg("入职 ") : msg("去读 ")), esc(P.accepted.where))}</p>`);
      else out.push(`<p class="hint">${msg("全职投递和研究生申请都在「求职」里。")}</p>`);
    } else out.push(`<p class="hint">${msg("常去 office hours 认识教授,教授可能请你做 URA;研究经历和推荐信决定读研,co-op 经历和面试表现决定全职 offer。大四再选去向。")}</p>`);
    return out.join('');
  }
  /** A professor's URA invitation, shown at the top of the 我 tab so it is not missed. */
  function invite() {
    const P = life.path(), out = [];
    if (P && P.uraOffer) out.push(`<div class="note invite"><b>${msg("{1} 的邀请", esc(P.uraOffer.prof))}</b><p>${msg("这学期来{1}实验室做 URA(本科研究助理)吗?每周去几次实验室,能攒研究经历、和教授更熟。", esc(P.uraOffer.area))}</p><div class="chips"><button class="gold" data-path="ura" data-arg="1">${msg("好呀")}</button><button data-path="ura" data-arg="0">${msg("这学期先不了")}</button></div></div>`);
    return out.join('');
  }
  const cash = (v) => (v >= 0 ? `$${v.toLocaleString('en-US')}` : `−$${(-v).toLocaleString('en-US')}`);
  const healthWord = (h) => (h >= 80 ? msg("状态很好") : h >= 65 ? msg("还不错") : h >= 50 ? msg("有点累") : msg("透支了"));
  /** Money, health and friends (the 我 tab, while studying). */
  function lifeRow() {
    const L = life.lifeStats();
    if (!L) return '';
    const money = L.money >= 0 ? `${msg("存款 ")}<b>${cash(L.money)}</b>` : `${msg("学生贷款 ")}<b>${cash(-L.money)}</b>`;
    return `<div class="life"><span>${money}</span><span>${msg("健康 ")}<b>${L.health}</b>${bar(L.health / 100, L.health < 50 ? 'red' : '')}</span><span>${msg("朋友 ")}<b>${L.friendCount}</b>${L.goodCount ? msg(" · 好友 {1}", L.goodCount) : ''}</span></div><div class="chips"><button data-decade>${EN?'10 Years Later':'毕业十年后'} ↗</button><button data-yearbook>${EN?"Yearbook":"人生纪念册"} ↗</button><button data-surprise>${EN?'Term surprise':'学期奇遇'} ↗</button><button data-mail>${EN?'Classmate messages':'同学来信'} ↗</button></div><p class="hint sim">${msg("钱是模拟数字:学费、房租、伙食、出去玩,co-op 和暑假打工有收入。健康看睡眠、运动、吃饭和压力。")}</p>`;
  }
  const friendWhere = (f) => {
    if (f.outcome) return f.outcome.type === 'job' ? msg("入职 {1}", f.outcome.where) : f.outcome.type === 'grad' ? msg("去读 {1}", f.outcome.where) : f.outcome.where;
    return f.status === 'study' || f.status === 'coop' ? msg("还在读 {1} {2}", f.programZh, f.level) : f.status === 'withdrawn' ? msg("已退学") : STATUS[f.status] || f.status;
  };
  const opened = new Set(); // which <details> the player opened, so re-renders keep them open
  const det = (key, summary, inner) => `<details data-key="${key}" ${opened.has(key) ? 'open' : ''}><summary>${summary}</summary>${inner}</details>`;
  let photo = { key: '', url: '', busy: false };
  /** Where a graduate went (the 我 tab, after graduation), with the whole record and a graduation photo. */
  function outcomeCard(pl) {
    const P = life.path(), o = P && P.outcome;
    if (!o) return '';
    const icon = o.type === 'job' ? '💼' : o.type === 'grad' ? '🔬' : '🧭';
    const head = o.type === 'job' ? msg("上岸啦") : o.type === 'grad' ? msg("继续读书") : msg("慢慢来");
    const line = o.type === 'job' ? msg("毕业后入职 {1}", esc(o.where)) : o.type === 'grad' ? msg("毕业后去读 {1}", esc(o.where)) : esc(o.where);
    const L = life.lifeStats();
    const stats = [
      [msg("总均分"), pl.cumAvg != null ? (+pl.cumAvg).toFixed(1) : '–'],
      [L.money >= 0 ? msg("存款") : msg("学生贷款"), cash(Math.abs(L.money))],
      [msg("健康"), `${L.health} · ${healthWord(L.health)}`],
      [msg("朋友"), `${L.friendCount}${L.goodCount ? msg(" · 好友 {1}", L.goodCount) : ''}`],
      [msg("工作学期"), `${pl.coop.credits}`],
      [msg("研究经历"), msg("{1} · 推荐信 {2}/3", Math.round(P.research * 100), P.letters)],
    ];
    const out = [`<div class="ending"><button class="gold" data-decade>${EN?"Play the next 10 years":"继续毕业后的十年"} ↗</button><button class="gold" data-yearbook>${EN?"My graduation poster":"我的毕业人生海报"} ↗</button><div class="big">${icon}</div><h3>${head}</h3><p>${line}</p>
      <div class="grid">${stats.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="photo">${photo.url ? `<img data-gradphoto alt="${msg("毕业照")}" /><div class="acts"><a class="dl" href="${photo.url}" download="WatLife-${pl.gradTerm || 'photo'}.jpg">${msg("保存毕业照")}</a><button class="dl" data-share>${msg("分享")}</button></div>` : `<p class="hint">${msg("毕业照冲洗中…")}</p>`}</div></div>`];
    const good = L.friends.filter((f) => f.good), rest = L.friends.filter((f) => !f.good);
    if (L.friends.length) out.push(`<h4>${msg("朋友们去了哪")}</h4><ul class="friends">${[...good, ...rest].map((f) => `<li><b>${esc(f.name)}</b>${f.good ? `<i>${msg("好友")}</i>` : ''}<span>${esc(friendWhere(f))}</span></li>`).join('')}</ul>`);
    const money = L.ledger;
    out.push(det('money', msg("这几年的钱 · 模拟数字"), `<ul class="hist"><li>${msg("入学时带来 ")}<i>${cash(L.start)}</i></li><li>${msg("学费 ")}<i>−${cash(money.tuition)}</i></li><li>${msg("房租 ")}<i>−${cash(money.rent)}</i></li><li>${msg("伙食 ")}<i>−${cash(money.food)}</i></li><li>${msg("出去玩 ")}<i>−${cash(money.fun)}</i></li><li>${msg("工资(co-op、暑假打工,税后) ")}<i>+${cash(money.wages)}</i></li><li><b>${msg("毕业时 {1}", L.money >= 0 ? msg("存款") : msg("学生贷款"))}</b> <i>${cash(Math.abs(L.money))}</i></li></ul>`));
    if (pl.transcript.length) out.push(det('transcript', msg("学校成绩单 · {1} 个学期 · 总均分 {2}", pl.transcript.length, pl.cumAvg != null ? (+pl.cumAvg).toFixed(1) : '–'), pl.transcript.map((t) => `<div class="term"><p><b>${esc(t.termId)} · ${esc(t.level)}</b><span>${msg("均分 {1} · {2}", t.avg != null ? (+t.avg).toFixed(1) : '–', esc(t.standing || ''))}</span></p><table class="courses">${t.courses.map((c) => `<tr><td><b>${esc(c.code)}</b><small>${esc(c.title || '')}</small></td><td>${c.grade ?? '–'}</td></tr>`).join('')}</table></div>`).join('')));
    if (pl.coop.history.length) out.push(det('coop', msg("Co-op 记录 · {1} 个工作学期", pl.coop.history.length), `<ul class="jobs">${pl.coop.history.map((h) => `<li><div><b>${esc(h.employer)}</b><i>${esc(h.role)} · ${esc(h.city || '')} · ${esc(h.termId)}${h.research ? msg(" · {1} 实验室", esc(h.prof || '')) : ''}</i></div><em>${esc(h.rating || '')}</em></li>`).join('')}</ul><p class="hint">${msg("雇主为虚构。")}</p>`));
    return out.join('');
  }
  /** Develop the graduation photo once (it needs WebGL, so it is made lazily and kept as a blob URL). */
  function developPhoto(pl) {
    const L = life.lifeStats();
    const good = L.friends.filter((f) => f.good).slice(0, 3);
    const key = `${pl.id}:${pl.gradTerm}:${looksVersion()}:${good.map((f) => f.id).join(',')}`;
    if (photo.key === key || photo.busy) return;
    photo.busy = true;
    const lookOf = (id) => getLook(id) || randomLook(mulberry32(id * 7919 + 13), 0.7);
    gradPhoto({
      me: lookOf(pl.id), friends: good.map((f) => lookOf(f.id)), with: good.map((f) => f.name),
      name: pl.name, program: progOf(pl.program).zh, year: parseInt(pl.gradTerm, 10) || '',
    }).then(async (url) => {
      if (photo.url) URL.revokeObjectURL(photo.url);
      // keep the image as a File too, so 分享 can hand it to the share sheet without waiting
      let file = null;
      try { file = new File([await (await fetch(url)).blob()], `WatLife-${pl.gradTerm || 'photo'}.jpg`, { type: 'image/jpeg' }); } catch { /* share the link only */ }
      photo = { key, url, file, busy: false };
      renderTab();
    }, () => { photo.busy = false; photo.key = key; });
  }
  /** 分享: the photo and a link through the system share sheet where there is one, else copy the link. */
  async function sharePhoto() {
    const text = msg("我在 WatLife 里毕业了！");
    const copy = async () => {
      try { await navigator.clipboard.writeText(`${text} ${SHARE_URL}`); toasts.push({ text: msg("链接已复制,去粘贴给朋友吧"), t: 3 }); } catch { toasts.push({ text: (EN ? 'Copy failed. ' : '复制失败。') + SHARE_URL, t: 4 }); }
    };
    try {
      if (photo.file && navigator.canShare && navigator.canShare({ files: [photo.file] })) await navigator.share({ files: [photo.file], text: `${text} ${SHARE_URL}` });
      else if (navigator.share) await navigator.share({ title: 'WatLife', text, url: SHARE_URL });
      else await copy();
    } catch (e) {
      if (e && e.name !== 'AbortError') await copy(); // AbortError = the player closed the sheet
    }
  }
  /** Full-time hunting and grad applications in the final year (the 求职 tab). */
  function finalBox() {
    const P = life.path();
    if (!P || (!P.finalYear && !P.offers.length && !P.admits.length && !P.outcome)) return '';
    const out = [`<h4>${msg("毕业去向")}</h4>`];
    if (P.outcome) { out.push(`<p class="now">${msg("已毕业:{1}{2}", esc(P.outcome.type === 'job' ? msg("入职 ") : P.outcome.type === 'grad' ? msg("去读 ") : ''), esc(P.outcome.where))}</p>`); return out.join(''); }
    if (!P.aim) out.push(`<p class="hint">${msg("先在「我」里选毕业去向:找工作、读研,或两手准备。")}</p>`);
    if (P.accepted) out.push(`<p class="now">${msg("已决定:{1}{2}", esc(P.accepted.type === 'job' ? msg("入职 ") : msg("去读 ")), esc(P.accepted.where))}</p>`);
    if (P.offers.length) out.push(`<h4>${msg("我的 offer")}</h4><ul class="jobs">${P.offers.map((o) => `<li><div><b>${esc(o.employer)}</b><span>${esc(o.role)} · ${esc(o.city || '')}</span><i>${o.ret ? msg("实习公司的 return offer") : msg("全职")}</i></div>${P.accepted ? '' : `<button class="gold" data-path="accept" data-arg="job:${o.id}">${msg("接受")}</button>`}</li>`).join('')}</ul>`);
    if (P.admits.length) out.push(`<h4>${msg("研究生录取")}</h4><ul class="jobs">${P.admits.map((a) => `<li><div><b>${esc(a.name)}</b><i>${msg("录取")}</i></div>${P.accepted ? '' : `<button class="gold" data-path="accept" data-arg="grad:${a.key}">${msg("去读")}</button>`}</li>`).join('')}</ul>`);
    if (P.ftOpen) out.push(`<h4>${msg("全职招聘 · 第 9 周出结果")}</h4><p class="hint">${msg("co-op 经历越多、评价越好、面试答得越好,越容易拿到 offer。")}</p><ul class="jobs">${P.ft.map((j) => `<li><div><b>${esc(j.employer)}</b><span>${esc(j.role)} · ${esc(j.city)}</span><i>${j.level}</i></div>${j.status ? `<em class="st-${j.status}">${j.status === 'applied' ? msg("已投递") : j.status === 'offer' ? 'offer' : msg("未通过")}</em>` : `<button data-path="ft" data-arg="${j.id}">${msg("投递")}</button>`}</li>`).join('')}</ul>`);
    else if (P.finalYear && P.aim !== 'grad' && !P.accepted) out.push(`<p class="hint">${msg("全职招聘在大四两个学期的第 2–8 周开放投递,第 9 周出结果。")}</p>`);
    if (P.gradOpen) out.push(`<h4>${msg("研究生申请 · 大四下第 6 周出结果")}</h4><p class="hint">${msg("研究型项目看研究经历和推荐信(至少 2 封),授课型主要看均分。现在:研究经历 {1} · 推荐信 {2}/3", Math.round(P.research * 100), P.letters)}</p><ul class="jobs">${P.gradProgs.map((d) => `<li><div><b>${esc(d.name)}</b><i>${d.research ? msg("研究型") : msg("授课型")}</i></div>${d.status ? `<em class="st-${d.status}">${d.status === 'applied' ? msg("已申请") : d.status === 'admit' ? msg("录取") : msg("未录取")}</em>` : `<button data-path="grad" data-arg="${d.key}">${msg("申请")}</button>`}</li>`).join('')}</ul>`);
    return out.join('');
  }
  const ACTS = [['study', msg("自习")], ['eat', msg("吃饭")], ['social', msg("社交")], ['gym', msg("健身")], ['home', msg("回住处")], ['sleep', msg("睡觉")]];
  function renderTab() {
    for (const b of gameEl.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    const pl = life.player;
    if (tab === 'me') {
      if (!pl) {
        if (body.querySelector('#join')) return; // keep the form (and its focus) as is
        body.innerHTML = `<form id="join"><h3>${msg("新生报到")}</h3><p>${msg("选一个专业，以 1A 新生身份入学。你可以自己安排每天做什么，也可以开着“自动生活”只看结果。")}</p>
          <label>${msg("名字 ")}<input name="name" maxlength="24" value="${msg("我")}" /></label>
          <label>${msg("专业 ")}<select name="program">${progs.map((p) => `<option value="${p.key}" title="${esc(p.name)}">${esc(programOption(p))}</option>`).join('')}</select></label>
          <div class="dressline"><span id="look-note">${myLook ? msg("小人已捏好") : msg("还没捏小人(不捏就随机穿)")}</span><button type="button" data-dress>${msg("捏小人")}</button></div>
          <button class="gold" type="submit">${msg("入学")}</button></form>`;
        return;
      }
      const inv = invite();
      body.innerHTML = `${outcomeCard(pl)}${pl.status==='study'?`<div class="chips"><button data-plan>${EN?'Exams & interviews':'考试与面试'} ↗</button></div>`:''}${inv}${studentCard(pl, true)}
        ${pathBox(pl)}
        <h4>${msg("现在去做")}</h4><div class="chips">${ACTS.map(([k, t]) => `<button data-do="${k}">${t}</button>`).join('')}</div>
        <div class="toggles"><label class="tog"><input type="checkbox" data-opt="auto" ${pl.auto ? 'checked' : ''}/>${msg(" 自动生活(按课表自己过)")}</label>
        <label class="tog"><input type="checkbox" data-opt="follow" ${followPlayer ? 'checked' : ''}/>${msg(" 镜头跟着我")}</label>
        <label class="tog"><input type="checkbox" data-opt="hall" ${wantHall ? 'checked' : ''}/>${msg(" 进楼后看室内(示意)")}</label></div>
        ${pl.away || pl.status !== 'study' ? `<p class="hint">${msg("你现在不在校园里(校外、实习或等开学),地图上没有你的小人。")}</p>` : ''}
        <div class="chips"><button data-dress>${msg("换装 · 捏小人")}</button><button data-follow="${pl.id}">${msg("镜头找到我")}</button><button data-skip="act">${msg("快进到下一件事")}</button><button data-skip="day">${msg("快进到明早")}</button></div>`;
      if (pl.status === 'graduated' && life.path().outcome) {
        developPhoto(pl);
        const im = bodyEl.querySelector('img[data-gradphoto]');
        if (im && photo.url && im.getAttribute('src') !== photo.url) im.src = photo.url;
      }
    } else if (tab === 'jobs') {
      if (!pl) { body.innerHTML = `<p>${msg("先在「我」里选专业入学,才能找实习。")}</p>`; return; }
      const practice = `<button class="practice-start" data-ranking>Ranking Day · ${life.rankings().length?(EN?'Your interviews':'我的面试'):days.some(x=>x.kind==='rank')?(EN?'Rewind':'回到排名日'):(EN?'Play sample':'体验局')} →</button><button class="practice-start" data-practice>${msg("面试热身 · 试答一题 ")}<b>→</b></button>`;
      const prog = progOf(pl.program), co = pl.coop || {};
      const fin = finalBox();
      if (!prog.coop) { body.innerHTML = practice + fin + `<p>${msg("{1}在这个模拟里是不带 co-op 的专业,没有实习学期;大四一样可以找全职或申请读研。", esc(prog.zh))}</p>`; return; }
      const J = life.jobs(), ivs = life.interviews();
      if(J.valley)J.list.unshift(J.valley);
      const out = [practice, fin, `<div class="who"><b>${STAGE[co.stage] || ''}</b><span>${msg("已完成 {1} 个工作学期 · 面试准备 {2}%", co.credits || 0, Math.round((pl._prep || 0) * 100))}</span></div>`];
      if (co.job) out.push(`<p class="now">${msg("下学期去 {1} · {2} · {3}", esc(co.job.employer), esc(co.job.role), esc(co.job.city))}</p>`);
      if (pl.status === 'coop') out.push(`<p>${msg("正在实习学期,不在校园。回来后会有雇主评价。")}</p>`);
      else if (!J.round) out.push(`<p>${msg("这个学期不用找实习:下个学期还是学习学期。快进到需要找实习的学期,这里会出现职位。")}</p>`);
      else {
        out.push(`<p class="hint">${msg("第 2 周开放申请 → 第 5 周公布面试 → 第 5–8 周面试 → 第 10 周匹配 → 没匹配进补录轮")}</p>`);
        out.push(`<div class="chips"><button data-do="prep">${msg("准备面试(1 小时)")}</button><button data-do="apply">${msg("海投几份(1 小时)")}</button></div>`);
        if (ivs.length) out.push(`<h4>${msg("我的面试")}</h4><ul class="sched">${ivs.map((v) => `<li><span>${v.day.slice(5)} ${hhmm(v.start)}</span> <b>${esc(v.employer)}</b> ${esc(v.role || '')} <i>${v.done ? (v.score != null ? msg("表现") + IV_WORD(v.score) : msg("已完成")) : v.missed ? msg("错过了") : msg("待参加 · TC")}</i></li>`).join('')}</ul>`);
        const state = J.open ? '' : co.stage === 'none' ? msg(" · 第 2 周开放") : msg(" · 已截止");
        out.push(`<h4>${msg("职位板 · {1}{2}", J.round === 2 ? msg("补录轮") : msg("首轮"), state)}</h4><ul class="jobs">${J.list.map((j) => `<li><div><b>${esc(j.employer)}${j.research ? ` <em class="tag-r">${msg("研究")}</em>` : ''}</b><span>${esc(j.role)} · ${esc(j.city)}</span><i>${msg("{1} · 名额 {2} · 约 {3} 人申请", j.level, j.openings, j.applicants)}</i></div>${j.status ? `<em class="st-${j.status}">${APP[j.status] || j.status}</em>` : J.open ? `<button data-job="${j.id}">${msg("投递")}</button>` : ''}</li>`).join('')}</ul>`);
      }
      body.innerHTML = out.join('');
    } else if (tab === 'people') {
      const sel = selectedId >= 0 ? student(selectedId) : null;
      const q = filter.q.toLowerCase();
      const list = life.students.filter((s) => s.status !== 'graduated' && s.status !== 'withdrawn' && (!filter.prog || s.program === filter.prog) && (!q || s.name.toLowerCase().includes(q))).slice(0, 60);
      const keep = body.querySelector('#pf');
      const head = `<div id="pf"><select data-f="prog"><option value="">${msg("全部专业")}</option>${progs.map((p) => `<option value="${p.key}" ${filter.prog === p.key ? 'selected' : ''}>${esc(p.zh)}</option>`).join('')}</select><input data-f="q" placeholder="${msg("搜名字")}" value="${esc(filter.q)}" /></div>`;
      const tr = trace && sel && trace.id === sel.id ? trace : null;
      const canVisit = sel && !sel.away && sel.status === 'study' && sel.act !== 'travel' && placeOf.has(sel.loc) && placeOf.get(sel.loc).kind !== 'gate';
      const walkerBox = walkerNote ? `<div class="note"><b>${msg("背景路人")}</b><p>${msg("这是装饰用的人流,没有名字和资料,也不会去上课。模拟里有名有姓、会上课找实习的是 {1} 名学生;他们走在路上时离近了会显示名字。", life.students.length)}</p>${walkerNote.id >= 0 ? `<div class="chips"><button data-trace="${walkerNote.id}" class="gold">${msg("跟踪离这最近的学生")}</button></div>` : ''}</div>` : '';
      const trail = tr && tr.log.length ? `<h4>${msg("跟踪记录 · 从你开始跟踪起")}</h4><ul class="sched trail">${tr.log.slice().reverse().map((e) => `<li><span>${esc(e.d.slice(5))} ${esc(e.t)}</span> ${esc(e.text)}</li>`).join('')}</ul>` : '';
      const rest = `${walkerBox}${sel ? `<div class="sel">${studentCard(sel, false)}<div class="chips">${tr ? `<button data-untrace>${msg("停止跟踪")}</button>` : `<button data-trace="${sel.id}" class="gold">${msg("跟踪 TA")}</button>`}${canVisit ? `<button data-visit="${esc(sel.loc)}">${msg("进 {1} 看 TA", esc(sel.loc))}</button>` : ''}<button data-unsel>${msg("收起")}</button></div>${trail}</div>` : ''}
        <ul class="plist">${list.map((s) => `<li data-sid="${s.id}" class="${s.id === selectedId ? 'on' : ''}"><b>${esc(s.name)}</b><span>${levelText(s)}</span><i>${esc(s.status === 'study' ? s.actText || '' : STATUS[s.status])}</i></li>`).join('')}</ul>`;
      if (keep && document.activeElement && keep.contains(document.activeElement)) { let r = body.querySelector('#prest'); if (r) r.innerHTML = rest; } else body.innerHTML = head + `<div id="prest">${rest}</div>`;
    } else if (tab === 'log') {
      body.innerHTML = `<ul class="log">${timeline.slice(-70).reverse().map((e) => { const d = new Date(e.t); return `<li class="ev-${esc(e.type)}"><span>${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}</span>${esc(e.text)}</li>`; }).join('') || `<li>${msg("还没有大事发生")}</li>`}</ul>`;
    } else {
      const h = life.history || [];
      if (EN) {
        const opened = new Set([...bodyEl.querySelectorAll('.term-results[open]')].map(d=>d.dataset.term));
        const cards = h.slice(-14).reverse().map(t => {
          const results = [
            ['Enrolled',t.enrolled], ['On co-op',t.onCoop], ['Matched',t.sought ? t.matched+'/'+t.sought : '–'],
            ['Average',t.avg == null ? '–' : (+t.avg).toFixed(1)], ['Failed courses', t.failedCourses], ['Repeating',t.repeats],
            ['Graduated',t.graduated],
          ];
          if(t.graduated) results.push(['Employed',t.outJob],['Grad school',t.outGrad],['Searching',t.outSearch]);
          return `<details class="term-results" data-term="${esc(t.termId)}" ${opened.has(String(t.termId)) ? "open" : ""}><summary>${esc(t.termName || t.termId)} · ${t.enrolled} enrolled</summary>
            <dl>${results.map(([k,v]) => `<dt>${k}</dt><dd>${v ?? '–'}</dd>`).join('')}</dl></details>`;
        });
        body.innerHTML = `<h4>Campus now</h4><dl class="now-counts">
          <dt>Students</dt><dd>${life.students.length}</dd>
          <dt>On campus</dt><dd>${counts.onCampus}</dd>
          <dt>In class</dt><dd>${counts.inClass}</dd>
          <dt>On co-op</dt><dd>${counts.coop}</dd></dl>
          <h4>Term results</h4>${cards.join('') || '<p>Results appear at the end of your first term.</p>'}`;
        return;
      }
      body.innerHTML = `<table class="terms"><tr><th>${msg("学期")}</th><th>${msg("在读")}</th><th>${msg("实习")}</th><th>${msg("匹配")}</th><th>${msg("均分")}</th><th>${msg("挂科")}</th><th>${msg("留级")}</th><th>${msg("毕业")}</th><th>${msg("去向 工/研/找")}</th></tr>${h.slice(-14).reverse().map((t) => `<tr><td>${esc(t.termName || t.termId)}</td><td>${t.enrolled}</td><td>${t.onCoop}</td><td>${t.sought ? `${t.matched}/${t.sought}` : '–'}</td><td>${t.avg != null ? (+t.avg).toFixed(1) : '–'}</td><td>${t.failedCourses}</td><td>${t.repeats}</td><td>${t.graduated}</td><td>${t.graduated ? `${t.outJob ?? '–'}/${t.outGrad ?? '–'}/${t.outSearch ?? '–'}` : '–'}</td></tr>`).join('') || `<tr><td colspan="9">${msg("第一个学期还没结束")}</td></tr>`}</table>
        <p class="co">${msg("现在:在校园 {1} 人 · 上课 {2} 人 · 实习 {3} 人 · 学生总数 {4}", counts.onCampus, counts.inClass, counts.coop, life.students.length)}</p>`;
    }
  }
  gameEl.addEventListener('click', (e) => {
    const t = e.target;
    const b = t.closest('button, li[data-sid]');
    if (!b) return;
    if(b.hasAttribute('data-plan')){planner();return}
    if(b.hasAttribute('data-decade')){future();return;}
    if(b.hasAttribute('data-yearbook')){ pausedDialog=yearbook(life,log);return; }
    if(b.hasAttribute('data-surprise')){ parallels.open(false,{id:'surprise'});return; }
    if(b.hasAttribute('data-mail')){ parallels.open(false,{id:'friends'});return; }
    if(b.hasAttribute('data-ranking')){ parallels.open(false,{id:'rank'});return; }
    if (b.hasAttribute('data-practice')) { pausedDialog = practiceDialog(); return; }
    if (b.hasAttribute('data-dress')) {
      const pl = life.player;
      openDresser({
        look: myLook || (pl ? randomLook(mulberry32(pl.id * 7919 + 13), 0.7) : null),
        onSave: (look) => {
          myLook = look;
          const style={at:life.now,n:log.length,look};
          if(!book.update({look,styles:[...book.current.styles,style]}))warnStorage();
          if (life.player) { setLook(life.player.id, look); toasts.push({ text: msg("换好了"), t: 3 }); }
          const note = gameEl.querySelector('#look-note');
          if (note) note.textContent = msg("小人已捏好");
        },
      });
      return;
    }
    if (b.hasAttribute('data-share')) { sharePhoto(); return; }
    if (b.hasAttribute('data-reset')) {
      // two clicks, so a slip does not wipe years of play
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = (EN?'Keep this save and start fresh?':'保留这份存档，另开一局？'); setTimeout(() => { delete b.dataset.sure; b.textContent = (EN?'New life':'另开人生'); }, 4000); return; }
      if (save() && book.restart()) reloadBranch();
      else warnStorage();
      return;
    }
    if (b.dataset.tab) { tab = b.dataset.tab; gameEl.classList.remove('min'); renderTab(); bodyEl.scrollTop = 0; } else if (b.hasAttribute('data-min')) { gameEl.classList.toggle('min'); if (!gameEl.classList.contains('min')) renderTab(); }
    else if (b.dataset.do) { input('do', b.dataset.do, b.dataset.arg !== undefined ? +b.dataset.arg : pickCourse() ?? null); renderTab(); } else if (b.dataset.skip) skip(b.dataset.skip);
    else if (b.dataset.path) {
      const k = b.dataset.path, a = b.dataset.arg;
      input('path', k, k === 'ura' ? a === '1' : k === 'ft' ? +a : a);
      renderTab();
    } else if (b.dataset.job) { input('job', +b.dataset.job); renderTab(); } else if (b.dataset.sid) { selectedId = +b.dataset.sid; walkerNote = null; renderTab(); } else if (b.hasAttribute('data-unsel')) { selectedId = -1; walkerNote = null; renderTab(); } else if (b.dataset.follow) focusOn(student(+b.dataset.follow));
    else if (b.dataset.trace) startTrace(+b.dataset.trace);
    else if (b.hasAttribute('data-untrace')) { stopTrace(); renderTab(); }
    else if (b.dataset.visit) { visit = { code: b.dataset.visit }; if (isPhone()) gameEl.classList.add('min'); }
  });
  gameEl.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.opt === 'auto') input('auto', t.checked);
    else if (t.dataset.opt === 'follow') followPlayer = t.checked;
    else if (t.dataset.opt === 'hall') wantHall = t.checked;
    else if (t.dataset.f === 'prog') { filter.prog = t.value; renderTab(); }
  });
  gameEl.addEventListener('input', (e) => { if (e.target.dataset.f === 'q') { filter.q = e.target.value; renderTab(); } });
  gameEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    pulse('enroll');
    input('join', { name: String(f.get('name') || msg("我")).trim().slice(0, 24) || msg("我"), program: f.get('program'), termLife:1 });
    followPlayer = true;
    wantFocus = 2; // frames to wait until the new student has been drawn once
    body.innerHTML = '';
    if (rate === 0 || RATES[rate] > 600) setRate(3);
    renderTab();
  });
  /** The course the player knows least, for a study session. */
  const pickCourse = () => { const c = (life.player.courses || []).slice().sort((a, b) => a.knowledge - b.knowledge)[0]; return c ? c.code : undefined; };
  function skip(kind) {
    const pl = life.player;
    if (!pl) return;
    if (kind === 'day') { const d = new Date(life.now); d.setUTCHours(7, 30, 0, 0); let t = d.getTime(); if (t <= life.now + 600000) t += 86400000; skipUntil = { t, back: rate }; } else skipUntil = { act: pl.act, sec: pl.sectionId, t: life.now + 6 * 3600000, back: rate };
    const keep = skipUntil;
    setRate(kind === 'day' ? 5 : 4);
    skipUntil = keep;
  }
  // Glide the camera to a close view of one student. Someone standing at a door is looked at from the
  // open side, away from the building, so the wall does not hide them.
  controls.addEventListener('start', () => { camGoal = null; });
  function focusOn(s) {
    if (!s || inHall) return;
    const q = pos.get(s.id), at = placeOf.get(s.loc) || (s.move && placeOf.get(s.move.to)) || placeOf.get(s.home);
    const x = q ? q.x : at ? at.x : 0, z = q ? q.z : at ? at.z : 0;
    let dx = camera.position.x - controls.target.x, dz = camera.position.z - controls.target.z;
    const door = q && s.loc ? placeOf.get(s.loc) : null;
    if (door && Math.hypot(x - door.x, z - door.z) > 1) { dx = x - door.x; dz = z - door.z; }
    const l = Math.hypot(dx, dz) || 1, dist = q ? 62 : 170, tilt = 0.95;
    camGoal = {
      target: new THREE.Vector3(x, 1.5, z),
      pos: new THREE.Vector3(x + (dx / l) * dist * Math.cos(tilt), 1.5 + dist * Math.sin(tilt), z + (dz / l) * dist * Math.cos(tilt)),
    };
  }

  classEl.innerHTML = `<div id="class-t"></div><div id="quiz" hidden></div><div class="chips"><button data-focus="listen">${msg("认真听")}</button><button data-focus="notes">${msg("记笔记")}</button><button data-focus="phone">${msg("刷手机")}</button><span class="sp"></span><button data-skip="act" class="gold">${msg("快进到下课")}</button><button data-leave>${msg("离开教室")}</button></div>`;
  classEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !life.player) return;
    if (b.dataset.qa !== undefined) {
      if (!quiz || quiz.picked >= 0) return;
      quiz.picked = +b.dataset.qa;
      input('quiz', quiz.order[quiz.picked] === quiz.q.ok);
      quiz.until = performance.now() + 8000;
      renderQuiz();
    } else if (b.dataset.focus) input('focus', b.dataset.focus);
    else if (b.dataset.skip) skip('act');
    else if (b.hasAttribute('data-leave')) input('do', 'goto', 'SLC');
  });

  const roomEl = el('div', { id: 'roombar', hidden: '' }, `<div id="room-t"></div><div class="chips"><button data-decor hidden>${EN?'Decorate':'布置宿舍'}</button><button data-plan hidden>${EN?'Exams':'考试与面试'}</button><button data-peek>${msg("看校园")}</button><button data-skip="act" class="gold">${msg("快进到下一件事")}</button><button data-leave hidden>${msg("回到校园")}</button></div>`);
  hud.append(roomEl);
  let pausedDialog,noticed;
  function planner(){
    if(!life.termPlan()||pausedDialog?.open||iv||loading||saveOff)return;
    pausedDialog=agendaDialog({life,input,esc,refresh:renderTab,jump(t,study){
      setRate(study?5:7);
      skipUntil={t,desk:true};
    }});
  }
  const routeButton = el('button', { 'data-route': '', hidden: '' }, `<span></span><b>${msg("看路线 ↗")}</b>`);
  roomEl.querySelector('.chips').before(routeButton);
  const lessonsToday = () => life.todayFor(life.player).filter(l => placeOf.has(l.building));
  routeButton.onclick = () => {
    const lessons = lessonsToday();
    if (roomKind === 'dorm' && !visit && lessons.length) {
      const open = (pick) => { pausedDialog = showWayfinding({ data, places, route, from: life.player.home, lessons, time: hhmm, pick, walk(to, mode, lesson) { pausedDialog.close(); previewTrip(life.player.home, to, mode, `${hhmm(lesson.start)}　${lesson.course}`, () => open(lesson)); } }); };
      open();
    }
  };
  roomEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if(b.hasAttribute('data-decor')){pausedDialog=dormEdit({rooms,camera,player:life.player,input});return}
    if(b.hasAttribute('data-plan')){planner();return}
    if (b.hasAttribute('data-leave')) { visit = null; renderCard(); } else if (b.hasAttribute('data-peek')) peekKey = roomKey; else if (b.dataset.skip) skip(b.dataset.skip);
  });

  // a question now and then during a lecture the player is enrolled in
  const quizEl = classEl.querySelector('#quiz');
  const quizSeen = new Set(), quizCount = new Map();
  let quiz = null;
  function renderQuiz() {
    quizEl.hidden = !quiz;
    if (quiz && isPhone()) gameEl.classList.add('min'); // keep the question in view
    if (!quiz) return;
    const { q, order, picked } = quiz, right = order.indexOf(q.ok);
    quizEl.innerHTML = `<p class="qq"><em>${msg("随堂题")}</em>${esc(q.q)}</p><div class="opts">${order.map((k, i) => `<button data-qa="${i}" class="${picked < 0 ? '' : i === right ? 'ok' : i === picked ? 'bad' : 'dim'}">${esc(q.a[k])}</button>`).join('')}</div>${picked < 0 ? '' : `<p class="why">${picked === right ? msg("✓ 答对了,这门课掌握度涨了一点。") : msg("✗ 正确答案是「") + esc(q.a[q.ok]) + (EN ? '”. ' : '」。')}${esc(q.why)}</p>`}`;
  }
  function tickQuiz(sec, pl, cal) {
    const key = sec ? sec.id + ':' + cal.dateText : '';
    if (quiz && (quiz.key !== key || (quiz.picked >= 0 && performance.now() > quiz.until))) { quiz = null; renderQuiz(); }
    if (!sec || quiz || sec.type === 'EXAM' || pl.focus === 'phone' || RATES[rate] > 60 || !(pl.courses || []).some((c) => c.code === sec.course)) return;
    const done = quizCount.get(key) || 0, at = (cal.minutes - sec.start) / (sec.end - sec.start);
    if (done >= 2 || at < (done ? 0.62 : 0.28) || at > 0.92) return;
    const bank = quizBank(sec.course);
    let pool = bank.filter((q) => !quizSeen.has(q));
    if (!pool.length) { for (const q of bank) quizSeen.delete(q); pool = bank; }
    const q = pool[(Math.random() * pool.length) | 0];
    quizSeen.add(q);
    quizCount.set(key, done + 1);
    const order = q.a.map((_, i) => i).sort(() => Math.random() - 0.5);
    quiz = { key, q, order, picked: -1, until: 0 };
    renderQuiz();
  }

  // co-op interview: the clock stops and the player answers five questions
  const ivEl = el('div', { id: 'interview', hidden: '' });
  hud.append(ivEl);
  const ivSkip = new Set();
  let iv = null;
  function renderIv() {
    ivEl.hidden = !iv;
    if (!iv) return;
    const head = `<h3>${msg("{1} · co-op 面试", esc(iv.info.employer))}</h3><p class="sub">${msg("{1} · TC 面试间 · 时钟已暂停", esc(iv.info.role || msg("实习岗位")))}</p>`;
    if (iv.i >= iv.set.length) {
      const avg = iv.scores.reduce((t, v) => t + v, 0) / iv.scores.length;
      const review = iv.set[iv.scores.indexOf(Math.min(...iv.scores))];
      ivEl.innerHTML = `${head}<p class="qq">${msg("面试结束。这场表现:")}<b>${IV_WORD(avg)}</b></p><p class="why">${msg("结果在第 10 周匹配时揭晓:表现越好、岗位竞争越小,拿到的机会越大。")}</p><details class="iv-review"><summary>${msg("复盘一道题")}</summary><b>${esc(review.q)}</b><p>${esc(review.tip)}</p></details><div class="chips"><button class="gold" data-ivclose>${msg("回到校园")}</button></div><p class="src">${msg("面试题和评分是为这个游戏写的示意,不代表真实雇主")}</p><details class="iv-review"><summary>${EN?'Optional resources':'自愿查看资料'}</summary><p class="lab">${msg("现实里的面试准备:")}<a href="${LAB_URL}" target="_blank" rel="noopener noreferrer">SOLA Career Lab ↗</a><span>${msg("推广 · 制作方 SOLA 的课程")}</span></p></details>`;
      return;
    }
    const q = iv.set[iv.i], picked = iv.picked;
    ivEl.innerHTML = `${head}<p class="step">${msg("第 {1} / {2} 题", iv.i + 1, iv.set.length)}</p><p class="qq"><em>${msg("面试官")}</em>${esc(q.q)}</p><div class="opts">${q.a.map((o, k) => `<button data-iv="${k}" class="${picked < 0 ? '' : k === picked ? (o[1] >= 0.9 ? 'ok' : o[1] >= 0.35 ? 'mid' : 'bad') : 'dim'}">${esc(o[0])}</button>`).join('')}</div>${picked < 0
      ? `<div class="chips"><button data-ivskip>${msg("不答了,按能力自动算")}</button></div>`
      : `<p class="why">${q.a[picked][1] >= 0.9 ? msg("面试官点了点头,记了几笔。") : q.a[picked][1] >= 0.35 ? msg("面试官没什么表情,继续往下问。") : msg("面试官停顿了一下。")}${q.a[picked][1] >= 0.9 ? '' : esc(q.tip)}</p><div class="chips"><button class="gold" data-ivnext>${iv.i + 1 < iv.set.length ? msg("下一题") : msg("结束面试")}</button></div>`}`;
  }
  const closeIv = () => { const back = iv.back; iv = null; renderIv(); setRate(back); };
  ivEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !iv) return;
    if (b.dataset.iv !== undefined) { if (iv.picked < 0) { iv.picked = +b.dataset.iv; iv.scores.push(iv.set[iv.i].a[iv.picked][1]); renderIv(); } } else if (b.hasAttribute('data-ivnext')) {
      iv.i++; iv.picked = -1;
      if (iv.i >= iv.set.length) input('iv', iv.scores.reduce((t, v) => t + v, 0) / iv.scores.length);
      renderIv();
    } else if (b.hasAttribute('data-ivskip')) { ivSkip.add(iv.key); closeIv(); } else if (b.hasAttribute('data-ivclose')) closeIv();
  });
  function tickInterview(pl) {
    if (iv || !pl || pl.act !== 'interview' || rate === 0 || RATES[rate] > 600) return;
    const info = life.interviewNow(), key = info && info.employer + ':' + info.start + ':' + life.cal.dateText;
    if (!info || info.answered || ivSkip.has(key)) return;
    iv = { info, key, set: interviewSet(pl.program), i: 0, picked: -1, scores: [], back: rate };
    setRate(0);
    roomEl.hidden = true;
    renderIv();
  }

  // building card: what is happening in this building right now
  const cardGame = el('div', { id: 'card-game' });
  document.getElementById('card').append(cardGame);
  let cardCode = null;
  function card(r) {
    cardCode = null;
    cardGame.innerHTML = '';
    if (!r) return;
    const p = places.find((q) => q.code === r.ref || ALIAS[q.code] === r.ref || q.name === r.name);
    if (!p) return;
    cardCode = p.code;
    renderCard();
  }
  function renderCard() {
    if (!cardCode) return;
    const here = (counts.byPlace && counts.byPlace[cardCode]) || 0;
    const m = life.cal.minutes;
    const secs = life.sections.filter((s) => s.building === cardCode && s.type !== 'EXAM' ? s.days.includes(life.cal.dow) && s.end > m && s.start < m + 120 && life.cal.phase === 'lectures' : s.building === cardCode && s.date === life.cal.dateText && s.end > m).sort((a, b) => a.start - b.start).slice(0, 6);
    const pl = life.player;
    cardGame.innerHTML = `<h4>${msg("此刻这里 {1} 人", here)}</h4>${secs.length ? `<ul class="sched">${secs.map((s) => `<li><span>${hhmm(s.start)}–${hhmm(s.end)}</span> <b>${esc(s.course)}</b> <i>${msg("{1} · {2} 人", esc(s.room || ''), s.students.length)}</i>${pl && s.type !== 'EXAM' && s.start < m + 30 ? ` <button data-do="class" data-arg="${s.id}">${(pl.courses || []).some((c) => c.code === s.course) ? msg("去上课") : msg("去旁听")}</button>` : ''}</li>`).join('')}</ul>` : `<p class="co">${msg("接下来两小时这里没有课")}</p>`}<div class="chips"><button data-visit="${cardCode}" class="gold">${visit && visit.code === cardCode ? msg("离开室内") : msg("进去看看")}</button>${pl ? `<button data-do="goto" data-code="${cardCode}">${msg("走过去")}</button>` : ''}</div>`;
  }
  cardGame.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.visit) { visit = visit && visit.code === b.dataset.visit ? null : { code: b.dataset.visit }; renderCard(); return; }
    if (!b || !life.player) return;
    input('do', b.dataset.do, b.dataset.code || +b.dataset.arg);
    tab = 'me';
    renderTab();
  });

  // head-count bubbles over the buildings
  const bub = places.filter((p) => p.kind !== 'gate').map((p) => { const d = el('div', { class: 'bub' }); bubbles.append(d); return { p, d, n: -1, v: new THREE.Vector3() }; });
  let counts = { byPlace: {}, onCampus: 0, inClass: 0, away: 0, coop: 0 };
  function drawBubbles() {
    const show = !inHall && !isTour();
    const w = window.innerWidth, h = window.innerHeight;
    for (const b of bub) {
      const n = (counts.byPlace && counts.byPlace[b.p.code]) || 0;
      b.v.set(b.p.x, b.p.h + 7, b.p.z);
      const dist = camera.position.distanceTo(b.v);
      b.v.project(camera);
      const on = show && n > 0 && b.v.z < 1 && dist < 2600 && dist > 60 && Math.abs(b.v.x) < 1.05 && Math.abs(b.v.y) < 1.05;
      b.d.style.display = on ? '' : 'none';
      if (!on) continue;
      if (n !== b.n) { b.n = n; b.d.textContent = `${b.p.code} ${n}`; b.d.classList.toggle('big', n >= 40); }
      b.d.style.transform = `translate(-50%, -100%) translate(${((b.v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-b.v.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    }
  }

  // ---------------------------------------------------------------- following one student
  let walkerNote = null; // the last click landed on a background walker
  const traceEl = el('div', { class: 'bub me trace' });
  traceEl.style.display = 'none';
  bubbles.append(traceEl);
  function startTrace(id) {
    const s = student(id);
    if (!s) return;
    walkerNote = null;
    selectedId = id;
    if (life.player && id === life.player.id) { stopTrace(); followPlayer = true; tab = 'me'; focusOn(s); }
    else { trace = { id, log: [], sig: '', loc: undefined }; followPlayer = false; tab = 'people'; focusOn(s); }
    gameEl.classList.remove('min');
    renderTab();
    bodyEl.scrollTop = 0;
  }
  function stopTrace() { trace = null; traceEl.style.display = 'none'; }
  const whereText = (s) => (s.status !== 'study' ? STATUS[s.status] || s.status : s.away ? msg("不在校园") : s.act === 'travel' && s.move ? `${s.move.from} → ${s.move.to}` : s.loc || '');
  /** Each frame while following: note what they do and keep the camera on them. */
  function tickTrace(dt) {
    const f = traced();
    if (!f) { if (trace) stopTrace(); return; }
    const cal = life.cal, where = whereText(f), sig = `${f.actText || ''}|${where}`;
    if (sig !== trace.sig) {
      trace.sig = sig;
      trace.log.push({ d: cal.dateText, t: cal.timeText, text: `${f.actText || STATUS[f.status] || ''}${where ? ' · ' + where : ''}` });
      if (trace.log.length > 40) trace.log.shift();
    }
    const q = pos.get(f.id), at = !f.away && placeOf.get(f.loc);
    if (!inHall && !camGoal) {
      if (q) {
        v3.set(q.x, 2, q.z).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 10));
        controls.target.add(v3);
        camera.position.add(v3);
        trace.loc = null;
      } else if (at && trace.loc !== f.loc) { trace.loc = f.loc; focusOn(f); }
    }
    // a name tag over them, or over the building they are in
    const tx = q ? q.x : at ? at.x : null, tz = q ? q.z : at ? at.z : null, ty = q ? 5.2 : at ? at.h + 9 : 0;
    const on = tx !== null && !inHall && (() => { meV.set(tx, ty, tz).project(camera); return meV.z < 1 && Math.abs(meV.x) < 1.1 && Math.abs(meV.y) < 1.1; })();
    traceEl.style.display = on ? '' : 'none';
    if (on) {
      const text = `${f.name} · ${f.actText || ''}${q ? '' : f.loc ? msg(" · 在 ") + f.loc + msg(" 里") : ''}`;
      if (traceEl.dataset.t !== text) { traceEl.dataset.t = text; traceEl.textContent = text; }
      traceEl.style.transform = `translate(-50%, -100%) translate(${((meV.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-meV.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px)`;
    }
  }
  // ---------------------------------------------------------------- from building to building, seen from the street
  const street = createStreet();
  let followAs = 'map', hurry = null, streetTrip = null; // 'map' | 'walk' | 'car'
  const asEl = el('div', { id: 'follow-as', hidden: '', role: 'group' }, `<span></span>${[['map', EN ? 'Map' : '俯瞰'], ['walk', EN ? 'On foot' : '跟着走'], ['car', EN ? 'Drive' : '开车']].map(([k, n]) => `<button data-as="${k}">${n}</button>`).join('')}<button data-hurry hidden>${EN ? 'Skip to the next walk' : '快进到出门'}</button>`);
  hud.append(asEl);
  const followed = () => traced() || (life.player && life.player.status === 'study' && !life.player.away ? life.player : null);
  const trip = (s) => (s && !s.away && s.act === 'travel' && s.move && placeOf.has(s.move.from) && placeOf.has(s.move.to) ? s.move : null);
  const doorOf = (code) => { const p = placeOf.get(code), n = p.node; return { code, x: n >= 0 ? N[n * 2] : p.x, z: n >= 0 ? N[n * 2 + 1] : p.z }; };
  const outfit = (id) => getLook(id) || randomLook(mulberry32(id * 7919 + 13), 0.7);
  asEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'), s = followed();
    if (!b || !s) return;
    if (b.dataset.as) {
      followAs = b.dataset.as;
      if (followAs !== 'map') { if (s.isPlayer) followPlayer = true; street.load(); } else hurry = null;
    } else { hurry = { id: s.id, back: rate || lastRate }; setRate(5); }
    drawFollow();
  });
  function drawFollow() {
    const s = followed(), on = !!s && !inHall && !isTour() && !isArriving() && !iv;
    asEl.hidden = !on;
    if (!on) return;
    const name = s.isPlayer ? (EN ? 'You' : '你') : s.name;
    const text = followAs !== 'map' && trip(s) ? (EN ? `${name}: on the way to ${s.move.to}` : `${name}正在去 ${s.move.to} 的路上`) : followAs === 'map' ? (EN ? `When ${s.isPlayer ? 'you change' : name + ' changes'} buildings` : `${name}换楼的时候`) : hurry ? (EN ? 'Fast-forwarding…' : '正在快进…') : (EN ? `${name}: ${s.actText || ''} · switches when they set off` : `${name}在${s.loc ? ' ' + s.loc + ' ' : ''}${s.actText || ''}，出门就切过去`);
    if (asEl.firstElementChild.textContent !== text) asEl.firstElementChild.textContent = text;
    for (const b of asEl.querySelectorAll('[data-as]')) b.setAttribute('aria-pressed', b.dataset.as === followAs);
    asEl.querySelector('[data-hurry]').hidden = followAs === 'map' || !!hurry;
  }
  /** Before each step of the game: is it time to go down to the street? */
  function watchTrips() {
    const s = followed(), mv = trip(s);
    if (hurry && (!s || s.id !== hurry.id || rate !== 5)) hurry = null;
    if (followAs === 'map' || !mv || skipUntil || iv || !rate || (RATES[rate] > 600 && !hurry) || pausedDialog?.open || life.now >= mv.t1 - 20000) return false;
    if (hurry) { setRate(Math.min(hurry.back, 3)); hurry = null; }
    streetTrip = { id: s.id, mv, part: (life.now - mv.t0) / (mv.t1 - mv.t0), arrived: false };
    street.open({
      from: doorOf(mv.from), to: doorOf(mv.to), who: s.name, look: outfit(s.id), mode: followAs, at: streetTrip.part, tod: ui.todTarget, live: true, why: '',
      clock: () => life.cal.timeText, pick(m) { followAs = m; }, progress(part) { if (streetTrip) streetTrip.part = Math.max(streetTrip.part, part); },
      arrive() { if (streetTrip) streetTrip.arrived = true; }, leave: leaveStreet,
    });
    return true;
  }
  /** While the street view is open its progress moves the clock, so the walk and the timetable stay in step. */
  function streetFrame(dt) {
    if (!streetTrip) return;
    const { mv, part, arrived } = streetTrip, s = student(streetTrip.id);
    if (!arrived) { const to = mv.t0 + Math.min(.995, part) * (mv.t1 - mv.t0); if (street.shown && to > life.now) life.advance((to - life.now) / 1000); }
    // the model starts the next activity on its own ten-minute beat: go on until it has
    else if (s && trip(s) === mv && life.now < mv.t1 + 1200000) life.advance(60);
    else if (s && !streetTrip.told) { streetTrip.told = true; street.say(`${life.cal.timeText} · ${s.actText || ''}`); }
    saveT -= dt;
    if (saveT <= 0) { saveT = 4; save(); }
  }
  function leaveStreet(enter) {
    const gone = streetTrip && student(streetTrip.id); streetTrip = null; street.close();
    if (!enter) followAs = 'map';
    else if (gone && gone.isPlayer) wantHall = true; else if (gone && placeOf.has(gone.loc)) visit = { code: gone.loc };
    if (gone) focusOn(gone);
    drawFollow(); renderTab();
  }
  /** Walk or drive a way from the timetable once, without moving the clock. */
  function previewTrip(from, to, mode, why, back) {
    street.open({ from: doorOf(from), to: doorOf(to), who: life.player.name, look: outfit(life.player.id), mode, at: 0, tod: ui.todTarget, live: false, why, leave() { street.close(); back(); } });
  }
  // names over nearby simulated students, so they can be told apart from the background crowd
  const TAGS = 10;
  const tagEls = Array.from({ length: TAGS }, () => { const d = el('div', { class: 'bub tag' }); d.style.display = 'none'; bubbles.append(d); return d; });
  const tv = new THREE.Vector3();
  function drawTags() {
    const show = !inHall && !isTour() && camera.position.distanceTo(controls.target) < 260;
    const cand = [];
    if (show) {
      const pl = life.player, f = traced();
      for (const [id, q] of pos) {
        if ((pl && id === pl.id) || (f && id === f.id)) continue;
        const d = camera.position.distanceTo(tv.set(q.x, 2, q.z));
        if (d > 230) continue;
        tv.set(q.x, 3.4, q.z).project(camera);
        if (tv.z >= 1 || Math.abs(tv.x) > 1 || Math.abs(tv.y) > 1) continue;
        cand.push({ id, d, x: (tv.x * 0.5 + 0.5) * window.innerWidth, y: (-tv.y * 0.5 + 0.5) * window.innerHeight });
      }
      cand.sort((a, b) => a.d - b.d);
    }
    for (let i = 0; i < TAGS; i++) {
      const c = cand[i], e = tagEls[i];
      if (!c) { e.style.display = 'none'; continue; }
      const s = student(c.id), text = s ? s.name : '';
      if (e.dataset.t !== text) { e.dataset.t = text; e.textContent = text; }
      e.style.display = '';
      e.style.transform = `translate(-50%, -100%) translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
    }
  }
  /** Distance in pixels from a click to a figure standing at (x, z), feet to head; Infinity for figures drawn tiny. */
  const pv = new THREE.Vector3(), hv = new THREE.Vector3();
  const figureDist = (sx, sy, x, z) => {
    pv.set(x, 0.1, z).project(camera);
    hv.set(x, 1.9, z).project(camera);
    if (pv.z >= 1 || hv.z >= 1) return Infinity;
    const W = window.innerWidth, H = window.innerHeight;
    const ax = (pv.x * 0.5 + 0.5) * W, ay = (-pv.y * 0.5 + 0.5) * H, bx = (hv.x * 0.5 + 0.5) * W, by = (-hv.y * 0.5 + 0.5) * H;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    if (l2 < 14 * 14) return Infinity; // too small on screen to be what was meant
    const t = clamp(((sx - ax) * dx + (sy - ay) * dy) / l2, 0, 1);
    return Math.hypot(sx - (ax + dx * t), sy - (ay + dy * t));
  };

  // ---------------------------------------------------------------- per-frame
  let uiT = 0, walkersWant = -1, phoneInit = true;
  const peekEl = gameEl.querySelector('#game-peek');
  const v3 = new THREE.Vector3();
  setRate(3);
  renderTab();
  const sv=book.current.head;
  if(sv){
    loading={now:sv.now,log:sv.log,rate:sv.rate,i:0,from:life.now};
    log.push(...sv.log);
    followPlayer=!!sv.follow;
    wantHall=sv.hall!==false;
    setRate(0);
  }
  function warnStorage(){
    const notice=document.getElementById('branch-alert') || document.createElement('button');
    notice.id='branch-alert';
    notice.textContent=book.error==='conflict' ? (EN?'Another tab saved progress. Reload to sync.':'另一标签页更新了进度。点此重新加载。') :
      (EN?'Cannot save. Check browser storage.':'无法保存，请检查浏览器存储空间。');
    if(book.error==='conflict'){setRate(0);notice.onclick=()=>location.reload()}
    if(!notice.isConnected)document.body.append(notice);
  }
  function reloadBranch(){
    saveOff=true;
    location.reload();
  }
  function future(quick){
    if(loading||saveOff||pausedDialog?.open)return;
    pausedDialog=openFuture({life,book,storage,quick,anchor(picks,from,cali){
      if(!life.player||book.current.plan||!save())return false;
      return book.update({plan:{picks:picks.slice(),seed:from.seed,peer:from.peer,alumni:from.alumni,project:from.project,bond:from.bond,cali,at:life.now,n:log.length}});
    }});
  }
  const parallels=mountParallel({future,startTrace,whereText,input,book,life,days,gameEl,createModel,reloadBranch,
    currentSnapshot:()=>({...book.current,look:myLook,head:{...RULES,now:life.now,log:log.slice(),rate,follow:followPlayer,hall:wantHall}}),
    freeze(dialog){pausedDialog=dialog;},
    ready:()=>!loading&&!saveOff&&!iv,
    saveCurrent:()=>!life.player||save()});
  if(book.error)warnStorage();
  window.addEventListener('storage',e=>{
    if(e.key===KEY || e.key===null){
      if(!book.update({}))warnStorage();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  let lastMessageTerm;
  function frame(dt) {
    if (pausedDialog?.open || saveOff) return;
    if (loading) {
      const L = loading;
      replay();
      if (loading) {
        loadEl.hidden = false;
        loadEl.textContent = msg("读取存档 · {1} · {2}%", life.cal.dateText, Math.floor((100 * (life.now - L.from)) / (L.now - L.from)));
        return;
      }
    }
    parallels.tick();
    if (life.player && !loading && !isTour() && lastMessageTerm !== life.term.id) {
      if(lastMessageTerm){
        const peer=life.contacts().find(c=>c.history.length&&!c.waiting&&c.history.at(-1).term===lastMessageTerm);
        if(!peer&&life.player.status==='study')toasts.push({text:EN?'New term surprise · Me → Term surprise':'新学期有新消息 · 我 → 学期奇遇',t:5});
        if(peer)toasts.push({text:EN?peer.name+' wrote back · Parallel lives → Friends':peer.name+' 回信了 · 平行人生 → 同学',t:6});
      }
      lastMessageTerm=life.term.id;
    }
    saveT -= dt;
    if (saveT <= 0) { saveT = 4; save(); }
    if (isTour()) { hall.visible = false; bubbles.style.display = 'none'; return; }
    bubbles.style.display = '';
    const before=life.player, brief=life.term.start+28*86400000;
    let seconds=dt*RATES[rate];
    if(before?._seek&&before.campusFrom!=null&&life.now<brief)seconds=Math.min(seconds,(brief-life.now)/1000);
    if(skipUntil?.desk)seconds=Math.min(seconds,(skipUntil.t-life.now)/1000);
    life.advance(seconds);
    const clash=life.player?.clash;
    if(clash&&!clash.choice&&noticed!==clash&&!parallels.visible&&!iv&&!document.querySelector('dialog[open]')){
      noticed=clash;setRate(0);planner();
    }
    if(skipUntil?.desk&&life.now>=skipUntil.t){
      setRate(life.player?.act==='interview'?3:0);
      if(!rate)planner();
    }
    tickInterview(life.player);
    if (watchTrips()) return;
    const pl = life.player;
    if (skipUntil && pl && (life.now >= skipUntil.t || (skipUntil.act !== undefined && (pl.act !== skipUntil.act || pl.sectionId !== skipUntil.sec)))) { const back = skipUntil.back; setRate(Math.min(back, 3) || 3); }
    // the old sandbox systems (trains, traffic, geese) follow along, capped so they stay watchable
    ui.speed = Math.min(RATES[rate], 4);
    const cal = life.cal, d = new Date(life.now), hr = cal.minutes / 60;
    const [rise, set] = SUN[d.getUTCMonth()];
    const night = RATES[rate] >= 86400 ? 0 : 1 - sstep(rise - 0.6, rise + 0.8, hr) * (1 - sstep(set - 0.9, set + 0.6, hr));
    ui.setClockLight(night);
    music.setMood({ night });
    // the background crowd thins out now that many of the people walking about are simulated students
    const want = Math.round((40 + 170 * (1 - night) * (cal.phase === 'break' ? 0.4 : 1)) / 20) * 20;
    if (want !== walkersWant) { walkersWant = want; sim.setWalkerCount(want); }
    syncHall();
    if (camGoal && inHall) camGoal = null;
    if (camGoal) {
      const k = 1 - Math.exp(-dt * 6);
      controls.target.lerp(camGoal.target, k);
      camera.position.lerp(camGoal.pos, k);
      if (camera.position.distanceTo(camGoal.pos) < 0.4) camGoal = null;
    } else if (trace) {
      // following someone else: tickTrace moves the camera
    } else if (followPlayer && pl && !inHall && pin.visible) {
      v3.set(playerPos.x, 2, playerPos.z).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 12));
      controls.target.add(v3);
      camera.position.add(v3);
    }
    tickTrace(dt);
    uiT -= dt;
    if (uiT <= 0) {
      uiT = 0.35;
      saveEl.textContent = saveOk ? msg("进度自动存在这个浏览器里") : msg("这个浏览器不允许存档,刷新会重开");
      counts = life.counts();
      clock.querySelector('#clock-t').textContent = msg("{1} 周{2} {3}", cal.dateText, DOW[cal.dow], cal.timeText);
      clock.querySelector('#clock-s').textContent = msg("{1} · {2} · 校园 {3} 人 · 上课 {4} 人", cal.termName, cal.phase === 'lectures' ? msg("第 {1} 周", cal.lectureWeek) : PHASE[cal.phase] || '', counts.onCampus, counts.inClass);
      // phones: the panel is a bottom sheet; once there is a player it starts folded so the campus shows
      if (phoneInit && pl) { phoneInit = false; if (isPhone()) gameEl.classList.add('min'); }
      const peek = pl ? `<b>${esc(pl.name)}</b> ${esc(pl.actText || '')}${pl.loc ? ` · ${esc(pl.loc)}` : ''}` : `<b>${msg("加入校园")}</b>${msg(" 选专业入学")}`;
      if (peekEl.dataset.h !== peek) { peekEl.dataset.h = peek; peekEl.innerHTML = peek; }
      if (!pressing && !gameEl.classList.contains('min') && !(tab === 'me' && !pl)) renderTab();
      renderCard();
      drawFollow();
      const inClass = pl && (pl.act === 'class' || pl.act === 'exam') && hallSection && roomWant && roomWant.withMe;
      classEl.hidden = !inClass;
      const visiting = !!(visit && roomWant && inHall);
      const inRoom = inHall && roomKind && (roomKind !== 'lecture' || (visiting && !inClass)) && !iv;
      roomEl.hidden = !inRoom;
      if (inRoom) {
        const next = !visiting && pl && roomKind === 'dorm' && lessonsToday()[0];
        routeButton.hidden = !next;
        if (next) routeButton.firstElementChild.textContent = `${hhmm(next.start)}　${next.course} · ${next.building}`;
        const w = roomWant, f = traced(), name = w.label || (roomKind === 'lecture' ? `${w.sec.course} ${w.sec.type === 'EXAM' ? msg("考试") : msg("课堂")}` : rooms.names[roomKind]);
        const n = roomKind === 'lecture' ? hallCount - (w.withMe ? 1 : 0) : roomOthers;
        const who = visiting ? msg("参观中{1}{2}", f && !f.isPlayer && f.loc === w.loc && !f.away ? msg(" · {1} 在这里", esc(f.name)) : '', w.withMe ? msg(" · 你也在") : '') : esc(pl.actText || '');
        roomEl.querySelector('#room-t').innerHTML = `<b>${esc(w.loc || '')} · ${esc(name)}</b> ${who}${n ? msg(" · 这里{1}有 {2} 人", visiting ? '' : msg("还"), n) : visiting ? msg(" · 此刻没人") : ''} <i>${roomKind === 'lecture' ? msg("教室内部为示意") : msg("室内布置为示意")}</i>`;
        roomEl.querySelector('[data-decor]').hidden=visiting||roomKind!=='dorm'||!w.withMe
        roomEl.querySelector('[data-plan]').hidden=visiting||!w.withMe||roomKind!=='dorm'
        roomEl.querySelector('[data-leave]').hidden = !visiting;
        roomEl.querySelector('[data-peek]').hidden = visiting;
        roomEl.querySelector('[data-skip]').hidden = visiting || !pl;
      }
      tickQuiz(inClass ? hallSection : null, pl, cal);
      if (inClass) {
        const s = hallSection, left = Math.max(0, s.end - cal.minutes);
        classEl.querySelector('#class-t').innerHTML = `<b>${esc(s.course)}</b>${msg(" {1} · {2} · 到场 {3} 人 · 还剩 {4} 分钟", esc(s.title || ''), esc(s.room || s.building), hallCount, Math.round(left))}`;
        for (const b of classEl.querySelectorAll('[data-focus]')) { b.classList.toggle('on', b.dataset.focus === (pl.focus || 'listen')); b.hidden = s.type === 'EXAM'; }
      }
    }
    for (let i = toasts.length - 1; i >= 0; i--) { toasts[i].t -= dt; if (toasts[i].t <= 0) toasts.splice(i, 1); }
    const html = toasts.slice(-4).map((t) => `<div>${esc(t.text)}</div>`).join('');
    if (toastEl.dataset.h !== html) { toastEl.dataset.h = html; toastEl.innerHTML = html; }
  }
  let wantFocus = 0;
  function draw() {
    if (wantFocus && !--wantFocus) focusOn(life.player);
    if (isTour() || isArriving()) { people.mesh.visible = false; mePeople.mesh.visible = false; pin.visible = false; meEl.style.display = 'none'; for (const e of tagEls) e.style.display = 'none'; traceEl.style.display = 'none'; return; }
    people.mesh.visible = mePeople.mesh.visible = !inHall;
    if (inHall) {
      pin.visible = false;
      meEl.style.display = 'none';
    } else drawStudents();
    drawBubbles();
    drawTags();
  }
  /** Click on the map: a simulated student (followed from then on), or a background walker (explained). */
  function click(p) {
    if (inHall) return true; // the rooms are sets: nothing in them to pick yet
    if (p.sx == null) return false;
    const reach = window.matchMedia('(pointer: coarse)').matches ? 34 : 22;
    let best = -1, bd = p.root ? reach * 0.7 : reach * 1.25; // on a building, only a tap close to someone picks them
    for (const [id, q] of pos) { const d = figureDist(p.sx, p.sy, q.x, q.z); if (d < bd) { bd = d; best = id; } }
    if (best >= 0) { startTrace(best); return true; }
    // background walkers only when the tap is right on one, or not on a building
    let wd = p.root ? reach * 0.45 : reach, wx = 0, wz = 0, hit = false;
    const wp = { x: 0, z: 0 };
    for (let i = 0; i < sim.walkerCount; i++) {
      sim.walkerAt(i, wp);
      const d = figureDist(p.sx, p.sy, wp.x, wp.z);
      if (d < wd) { wd = d; wx = wp.x; wz = wp.z; hit = true; }
    }
    if (!hit) return false;
    // nearest simulated student that is out walking, to offer instead
    let near = -1, nd = Infinity;
    for (const [id, q] of pos) { if (life.player && id === life.player.id) continue; const d = (q.x - wx) ** 2 + (q.z - wz) ** 2; if (d < nd) { nd = d; near = id; } }
    walkerNote = { id: near };
    selectedId = -1;
    tab = 'people';
    gameEl.classList.remove('min');
    renderTab();
    bodyEl.scrollTop = 0;
    return true;
  }
  return {future,yearbook(){if(!pausedDialog?.open)pausedDialog=yearbook(life,log)}, openParallel: parallels.open, get inParallel(){return parallels.visible}, get canBranch(){return !loading&&!saveOff&&!iv},
    get memories(){return {id:book.current.id,origin:book.current.origin,events:log.filter(x=>x[1]==='outing'||x[1]==='rank'),count:book.lines.length}},  __pos: (id) => pos.get(id) || null, music, get trace() { return trace && { ...trace, s: traced() }; }, get visit() { return visit; }, visitBuilding(code) { visit = code ? { code } : null; }, startTrace, stopTrace, life, frame, draw, click, card, places, route, setRate, get rate() { return rate; }, get inHall() { return inHall; }, get inStreet() { return street.on; }, streetFrame, get room() { return roomKind; }, get indoor() { return inHall ? indoor : null; }, forceRoom(k) { forceRoom = k; }, get loading() { return !!loading; }, focusOn, skip, save, prepareLanguage() { if (loading || saveOff) return false; save(); return isArriving() || saveOk; } };
}

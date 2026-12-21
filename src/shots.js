import {msg} from './locale.js';
import { lerp, smooth, clamp, unflat, pointInPoly } from './util.js';

const rad = (d) => (d * Math.PI) / 180;

/** Camera pose from an orbit description: look at (tx,ty,tz) from `dist` away. az 0 = from the south, 90 = from the east. */
export function view(tx, ty, tz, dist, azDeg, elDeg, fov = 32) {
  const az = rad(azDeg), el = rad(elDeg);
  return {
    pos: [tx + Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, tz + Math.cos(az) * Math.cos(el) * dist],
    target: [tx, ty, tz],
    fov,
  };
}

const orbit = (a, b, ease = (x) => x) => (p) => {
  const t = ease(p);
  return view(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t), lerp(a[5], b[5], t), lerp(a[6] || 32, b[6] || 32, t));
};

/** Viewpoints offered in the side panel. */
export const PRESETS = [
  { id: 'all', name: msg("全景"), v: view(70, 0, -30, 2650, 32, 36) },
  { id: 'core', name: msg("教学区"), v: view(110, 10, -90, 760, 205, 30) },
  { id: 'dc', name: 'DC · MC', v: view(120, 12, -180, 340, 160, 24), cut: false },
  { id: 'dp', name: msg("DP 图书馆"), v: view(181, 18, 114, 166, 5, 21) },
  { id: 'qnc', name: 'QNC', v: view(29, 13, -53, 196, -17, 22) },
  { id: 'eng', name: msg("工程区"), v: view(410, 14, -235, 330, 120, 24) },
  { id: 'slc', name: 'SLC · PAC', v: view(-100, 8, -135, 300, 300, 24) },
  { id: 'ion', name: msg("ION 车站"), v: view(262, 3, -289, 210, 20, 30), cut: false },
  { id: 'plat', name: msg("站台近景"), v: view(262, 2, -286, 34, 118, 10, 40), cut: false },
  { id: 'dcin', name: msg("DC 室内"), v: view(180, 2, -222, 96, 236, 44, 36), cut: true },
  { id: 'tims', name: msg("DC 咖啡队"), v: view(181, 1.6, -207, 13, 40, 6, 50), cut: true },
  { id: 'v1', name: msg("宿舍村"), v: view(-560, 8, -40, 520, 250, 28) },
];

/**
 * The promo film. Each shot: dur (s), cam(p, ctx) -> pose, tod, labels, tilt, lift (Davis Centre
 * roof, 0 on .. 1 off), caption, onStart(ctx).
 * ctx = { sim, stats, memo, detail } where memo is a per-run scratch object.
 */
const UW = 'University of Waterloo';
const uwLine = (sim) => Math.max(0, sim.lrt.findIndex((l) => l.stops.some((s) => s.name.includes(UW))));
export const FILM = [
  {
    id: 'title', dur: 5, tod: 1, tilt: 0.002,
    title: true,
    cam: (p, ctx) => {
      const st = ctx.detail.station, w = st.toWorld(0, -st.hl + 22, {}), h = (st.theta * 180) / Math.PI;
      return view(w.x, 1.8, w.z, lerp(17, 11.5, smooth(p)), h + lerp(188, 204, p), lerp(16, 13, p), 40);
    },
  },
  {
    id: 'platform', dur: 4.5, tod: 1,
    caption: () => msg("ION 轻轨 · University of Waterloo 站"),
    onStart: (ctx) => {
      const li = uwLine(ctx.sim);
      ctx.memo.train = ctx.sim.cueTrain(UW, 4.5 + 3.6, li);
      ctx.memo.line = li;
    },
    cam: (p, ctx) => {
      const st = ctx.detail.station, w = st.toWorld(0, -st.hl + 24, {}), h = (st.theta * 180) / Math.PI;
      return view(w.x, 1.6, w.z, lerp(8.6, 6.4, smooth(p)), h + lerp(60, 82, p), lerp(9, 7, p), 40);
    },
  },
  {
    id: 'arrive', dur: 6, tod: 1,
    caption: () => msg("列车进站"),
    onStart: (ctx) => {
      const line = ctx.sim.lrt[ctx.memo.line || 0];
      const stop = line.stops.find((s) => s.name.includes(UW)) || line.stops[0];
      const a = line.path.at(stop.s, [0, 0, 0, 0]).slice();
      ctx.memo.ion = { x: a[0], z: a[1], dx: a[2], dz: a[3], side: stop.side || 1 };
    },
    cam: (p, ctx) => {
      const m = ctx.memo.ion;
      if (!m) return view(262, 3, -289, 150, 200, 14);
      // trackside, just past where the cab stops, on the side away from the island platform
      const away = -m.side;
      const fwd = lerp(11.5, 8.2, smooth(p)), off = lerp(4.2, 3.3, p) * away, h = lerp(1.9, 1.5, p);
      // local +x (left of travel) is (dz, -dx)
      return {
        pos: [m.x + m.dx * fwd + m.dz * off, h, m.z + m.dz * fwd - m.dx * off],
        target: [m.x - m.dx * 16 - m.dz * 1.6 * away, 2.0, m.z - m.dz * 16 + m.dx * 1.6 * away],
        fov: 36,
      };
    },
  },
  {
    id: 'board', dur: 6, tod: 1,
    caption: () => msg("车门打开 · 有人下车 有人上车"),
    onStart: (ctx) => {
      const { sim, memo } = ctx;
      const t = sim.trains[memo.train >= 0 ? memo.train : 0];
      const pts = t.model.doorPoints(t.side, []);
      const st = ctx.detail.station;
      // the door nearest the middle of the train, and the direction from it to the platform centre line
      const mid = pts.reduce((s, q) => [s[0] + q.x / pts.length, s[1] + q.z / pts.length], [0, 0]);
      let d = pts[0];
      for (const q of pts) if (Math.hypot(q.x - mid[0], q.z - mid[1]) < Math.hypot(d.x - mid[0], d.z - mid[1])) d = q;
      const L = st.toLocal(d.x, d.z, {});
      const c = st.toWorld(0, L.z, {}), e = st.toWorld(0, L.z + 1, {});
      const il = Math.hypot(c.x - d.x, c.z - d.z) || 1;
      memo.door = { x: d.x, z: d.z, ix: (c.x - d.x) / il, iz: (c.z - d.z) / il, ax: e.x - c.x, az: e.z - c.z };
    },
    cam: (p, ctx) => {
      const m = ctx.memo.door;
      if (!m) return view(262, 2, -286, 30, 118, 10, 40);
      // above head height, looking along the platform edge past the open doors
      // pull back as people walk out of the doors towards the camera, so nobody ends up under the lens
      const along = lerp(9.4, 14.6, p), inn = lerp(1.0, 1.25, p);
      return {
        pos: [m.x + m.ax * along + m.ix * inn, 3.05, m.z + m.az * along + m.iz * inn],
        target: [m.x - m.ax * 4 + m.ix * 0.4, 1.0, m.z - m.az * 4 + m.iz * 0.4],
        fov: 46,
      };
    },
  },
  {
    id: 'lift', dur: 6.5, tod: 1,
    lift: (p) => smooth(clamp((p - 0.05) / 0.4, 0, 1)),
    caption: (s, p) => (p > 0.3 ? msg("掀开 Davis Centre 屋顶 · 大厅和二层回廊(室内布置为示意)") : 'Davis Centre'),
    cam: orbit([180, 2, -222, 150, 220, 30, 36], [182, 2, -224, 70, 238, 40, 36], smooth),
  },
  {
    id: 'gallery', dur: 5.5, tod: 1, lift: 1,
    caption: () => msg("连桥上有人走 · 楼下有人自习"),
    cam: (p, ctx) => {
      const c = ctx.detail.inside.hall.centre;
      return view(c[0] + 6, 2.5, c[1] + 4, lerp(25, 18, smooth(p)), lerp(246, 268, p), lerp(25, 19, p), 40);
    },
  },
  {
    id: 'tims', dur: 5, tod: 1, lift: 1,
    caption: () => msg("楼下 Tim Hortons 在排队 · 位置来自 OpenStreetMap"),
    cam: orbit([181, 1.5, -207, 12.8, 28, 5.5, 50], [181, 1.5, -207, 10.2, 47, 4.5, 50]),
  },
  {
    id: 'depart', dur: 4, tod: 1,
    caption: () => msg("列车出站"),
    cam: (p, ctx) => {
      const { sim, memo } = ctx;
      const i = memo.train >= 0 ? memo.train : 0;
      const t = sim.trainPose(i, {}), away = -(sim.trains[i].side || 1);
      const off = lerp(8.5, 10.5, p) * away, ahead = lerp(17, 12, p);
      return {
        pos: [t.x + t.dx * ahead + t.dz * off, lerp(2.2, 2.9, p), t.z + t.dz * ahead - t.dx * off],
        target: [t.x + t.dx * 2, 1.9, t.z + t.dz * 2],
        fov: 44,
      };
    },
  },
  {
    id: 'dawn', dur: 7, tod: (p) => 1 - smooth(clamp(p / 0.62, 0, 1)), tilt: 0.004,
    caption: (s, p) => (p < 0.5 ? msg("天亮了 · 外圈还有 {1} 栋校园建筑", s.buildings) : ''),
    end: 0.56,
    cam: orbit([236, 0, -268, 120, 70, 26, 36], [236, 0, -262, 430, 104, 33, 36], smooth),
  },
];

export const FILM_DURATION = FILM.reduce((s, x) => s + x.dur, 0);

/**
 * The in-app tour: the sights, one after another, with only a place name fading in at each, and a
 * page on how to play at the end. Same shot format as FILM; `place` = [name, small line].
 * The world runs at real speed during the tour so trains arrive when the shots expect them.
 */
/** No building within r metres of (x, z), sampled on two rings. */
function clearAround(sim, x, z, r) {
  if (sim.world.inBuilding(x, z)) return false;
  for (const k of [0.5, 1]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (sim.world.inBuilding(x + Math.sin(a) * r * k, z + Math.cos(a) * r * k)) return false;
  }
  return true;
}

export const TOUR = [
  {
    id: 'open', dur: 7, tod: 0.12, tilt: 0.003, place: [msg("滑铁卢大学"), msg("UWATERLOO · 按真实地图搭建")],
    cam: orbit([110, 10, -90, 1050, 188, 31, 32], [110, 10, -90, 820, 214, 27, 32], smooth),
  },
  {
    id: 'platform', dur: 5, tod: 0.05, place: [msg("ION 轻轨"), 'UNIVERSITY OF WATERLOO STATION'],
    onStart: (ctx) => {
      const li = uwLine(ctx.sim);
      ctx.memo.train = ctx.sim.cueTrain(UW, 5 + 3.4, li);
      ctx.memo.line = li;
      // keep trains of the other direction away from the platform for these two shots
      ctx.sim.lrt.forEach((_, k) => { if (k !== li) ctx.sim.cueTrain(UW, 45, k); });
    },
    cam: (p, ctx) => {
      const st = ctx.detail.station, w = st.toWorld(0, -st.hl + 24, {}), h = (st.theta * 180) / Math.PI;
      return view(w.x, 1.6, w.z, lerp(9.2, 6.8, smooth(p)), h + lerp(58, 80, p), lerp(9, 7, p), 40);
    },
  },
  { ...FILM.find((s) => s.id === 'arrive'), tod: 0.05, caption: undefined },
  {
    id: 'dc', dur: 7, tod: 0.05, place: ['Davis Centre', msg("DC · 掀开屋顶看大厅")],
    lift: (p) => smooth(clamp((p - 0.15) / 0.45, 0, 1)),
    cam: orbit([180, 2, -222, 160, 210, 30, 36], [182, 2, -224, 72, 236, 40, 36], smooth),
  },
  {
    id: 'tims', dur: 5, tod: 0.05, lift: 1,
    cam: orbit([181, 1.5, -207, 12.8, 28, 5.5, 50], [181, 1.5, -207, 10.2, 47, 4.5, 50]),
  },
  {
    id: 'dp', dur: 6, tod: 0.1, tilt: 0.0025, place: [msg("Dana Porter 图书馆"), 'DANA PORTER LIBRARY'],
    cam: orbit([183, 20, 118, 320, -28, 24, 32], [183, 20, 118, 250, 4, 20, 32], smooth),
  },
  {
    id: 'eng', dur: 6, tod: 0.15, tilt: 0.0025, place: [msg("工程区"), 'E5 · E6 · E7'],
    cam: orbit([410, 14, -235, 340, 128, 25, 32], [410, 14, -235, 270, 100, 21, 32], smooth),
  },
  {
    id: 'geese', dur: 6, tod: 0.2, place: [msg("加拿大鹅"), msg("校园里的常住居民")],
    onStart: (ctx) => {
      const gs = ctx.sim.geese, g = gs.find((q) => clearAround(ctx.sim, q.x, q.z, 16)) || gs[0];
      ctx.memo.goose = g ? { x: g.x, z: g.z } : { x: 0, z: 0 };
    },
    cam: (p, ctx) => {
      const m = ctx.memo.goose;
      return view(m.x, 0.4, m.z, lerp(10, 7, smooth(p)), lerp(30, 55, p), lerp(14, 10, p), 38);
    },
  },
  {
    id: 'slc', dur: 6, tod: (p) => lerp(0.3, 0.45, p), tilt: 0.0025, place: ['SLC · PAC', msg("学生活动中心 · 体育馆")],
    cam: orbit([-100, 8, -135, 320, 292, 25, 32], [-100, 8, -135, 250, 322, 21, 32], smooth),
  },
  {
    id: 'v1', dur: 6, tod: (p) => lerp(0.5, 0.7, p), tilt: 0.0025, place: [msg("宿舍村"), 'VILLAGE 1'],
    cam: orbit([-560, 8, -40, 540, 244, 28, 32], [-560, 8, -40, 430, 272, 24, 32], smooth),
  },
  {
    id: 'walker', dur: 7, tod: (p) => lerp(0.78, 0.9, p),
    onStart: (ctx) => {
      const { sim } = ctx, w = { x: 0, z: 0 };
      let best = 0, bd = Infinity;
      for (let i = 0; i < sim.walkerCount; i++) {
        sim.walkerAt(i, w);
        const d = Math.hypot(w.x - 120, w.z + 150);
        if (d < bd && clearAround(sim, w.x, w.z, 14)) { bd = d; best = i; }
      }
      ctx.memo.walker = best;
    },
    // a fixed bearing, so the camera never swings when the walker turns a corner
    cam: (p, ctx) => {
      const w = ctx.sim.walkerAt(ctx.memo.walker || 0, {});
      return view(w.x, 1.1, w.z, lerp(9, 6.5, smooth(p)), 35, lerp(16, 12, p), 40);
    },
  },
  {
    id: 'howto', dur: 9, tod: 1, tilt: 0.004, howto: 0.22,
    cam: orbit([110, 10, -90, 620, 200, 28, 32], [110, 10, -90, 900, 224, 33, 32], smooth),
  },
];
export const TOUR_DURATION = TOUR.reduce((s, x) => s + x.dur, 0);

const FADE = 0.32;

/** Resolve the film at time t. Runs each shot's onStart once, in order. */
export function filmAt(t, ctx, list = FILM) {
  const total = list === FILM ? FILM_DURATION : TOUR_DURATION;
  t = clamp(t, 0, total - 1e-4);
  let start = 0, idx = 0;
  for (let i = 0; i < list.length; i++) {
    if (t < start + list[i].dur) { idx = i; break; }
    start += list[i].dur;
  }
  const shot = list[idx];
  if (ctx.memo._shot !== idx) {
    ctx.memo._shot = idx;
    if (shot.onStart) shot.onStart(ctx);
  }
  const local = t - start, p = local / shot.dur;
  const val = (v, d) => (typeof v === 'function' ? v(p) : v === undefined ? d : v);
  // dip to black around every cut, and at the very start / end
  const isLast = idx === list.length - 1;
  const edge = Math.min(local, isLast ? Infinity : shot.dur - local);
  const fade = 1 - edge / FADE;
  return {
    shot, idx, p, local,
    pose: shot.cam(p, ctx),
    tod: val(shot.tod, 1),
    labels: val(shot.labels, false),
    lift: val(shot.lift, 0),
    tilt: shot.tilt || 0,
    caption: shot.caption ? shot.caption(ctx.stats, p) : '',
    title: !!shot.title,
    end: shot.end !== undefined && p > shot.end,
    fade: clamp(fade, 0, 1),
    last: isLast,
    place: shot.place || null,
    howto: shot.howto !== undefined ? clamp((p - shot.howto) / 0.12, 0, 1) : 0,
  };
}

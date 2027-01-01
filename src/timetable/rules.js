// The rules of the timetable page: which buildings can be picked, how far apart they are on foot,
// and what to say about each change of class. No DOM and no three.js, so the tests can run it.
import { doorways, entrances, footways, router } from '../footways.js';

export const PACES = { slow: 65, normal: 80, fast: 100 }; // metres a minute
export const MARGIN = 2; // a change with fewer minutes to spare than this is called tight
export const LIMIT = 40; // classes in one timetable
export const NAME = 24; // characters in a course name
export const KEY = 'watlife-timetable-v1';

const CODE = { PSE: 'E7' }; // the map's reference → the code on a student's schedule
const UNCODED = { 'Mathematics 3': 'M3', 'Claudette Millar Hall': 'CMH', "St. Jerome's Academic Centre SJ2": 'SJ2' }; // on the map without a reference
const HOMES = new Set(['V1', 'REV', 'MKV', 'UWP', 'CMH', 'MHR', 'STJ', 'REN', 'CGR', 'UTD']);

// An example week for a first-year engineering student. The course codes are real, the times and rooms are made up.
export const SAMPLE = {
  home: 'V1',
  items: [
    { days: [0, 2, 4], start: 510, end: 560, at: 'MC', name: 'MATH 135' },
    { days: [0, 2, 4], start: 570, end: 620, at: 'STC', name: 'MATH 117' },
    { days: [0, 2, 4], start: 630, end: 680, at: 'E7', name: 'ECE 105' },
    { days: [0, 2], start: 690, end: 740, at: 'REN', name: 'JAPAN 101R' },
    { days: [1, 3], start: 600, end: 680, at: 'DC', name: 'CS 137' },
    { days: [1, 3], start: 690, end: 770, at: 'RCH', name: 'MATH 115' },
  ],
};

/**
 * The buildings and the ways between them: { list, get(code), way(a, b) }.
 * A way runs from the middle of one building to the middle of the next: straight to an entrance, then outdoors
 * along the walking network. It gives { metres, outdoors, indoors, pts } where `pts` is the outdoor line.
 */
export function campus(data) {
  const net = footways(data), doors = doorways(data), find = router(net), N = net.nodes;
  const picked = new Map();
  for (const b of data.buildings) {
    if (b.k === 'part' && b.parent >= 0) continue;
    const code = CODE[b.r] || b.r || UNCODED[b.n];
    if (code && (!picked.has(code) || b.a > picked.get(code).a)) picked.set(code, b);
  }
  const hub = doors.door(0, 0);
  const near = (x, z) => { // the network node an entrance opens onto, if one is within 12 m
    let best = -1, bd = 12 * 12;
    for (let i = 0; i < N.length / 2; i++) {
      const d = (N[i * 2] - x) ** 2 + (N[i * 2 + 1] - z) ** 2;
      if (d < bd && find.joined(hub, i)) { bd = d; best = i; }
    }
    return best;
  };
  const list = [];
  for (const [code, b] of picked) {
    const [cx, cz] = b.c;
    let found = entrances(data, b).map((e) => ({ ...e, n: near(e.x, e.z) })).filter((e) => e.n >= 0);
    const mapped = found.length > 0;
    if (!mapped) { const n = doors.door(cx, cz); if (n >= 0) found = [{ n, x: N[n * 2], z: N[n * 2 + 1] }]; }
    if (!found.length) continue;
    list.push({
      code, name: b.n || code, zh: b.zh || '', home: HOMES.has(code), mapped, x: cx, z: cz,
      doors: found.map((e) => ({ n: e.n, x: e.x, z: e.z, d: Math.hypot(e.x - cx, e.z - cz) + Math.hypot(e.x - N[e.n * 2], e.z - N[e.n * 2 + 1]) })),
    });
  }
  list.sort((p, q) => p.code.localeCompare(q.code, 'en', { numeric: true }));
  const byCode = new Map(list.map((b) => [b.code, b])), ways = new Map();
  const way = (a, b) => {
    const key = a + '>' + b;
    let w = ways.get(key);
    if (w) return w;
    const A = byCode.get(a), Z = byCode.get(b), r = a !== b && A && Z ? find.best(A.doors, Z.doors) : null;
    if (r) w = { metres: r.len + r.from.d + r.to.d, outdoors: r.len, indoors: r.from.d + r.to.d, pts: r.pts };
    else if (a === b || !A || !Z) w = { metres: 0, outdoors: 0, indoors: 0, pts: [] };
    else { const d = Math.hypot(A.x - Z.x, A.z - Z.z); w = { metres: d, outdoors: d, indoors: 0, pts: [[A.x, A.z], [Z.x, Z.z]], guess: true }; } // no way found
    ways.set(key, w);
    return w;
  };
  return { list, get: (code) => byCode.get(code), way };
}

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** '08:30' → 510, or null if it is not a time of day. */
export function toMinutes(text) {
  const m = /^(\d\d):(\d\d)$/.exec(text || '');
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}
export const minutesOnFoot = (metres, pace) => (metres > 0 ? Math.max(1, Math.ceil(metres / (PACES[pace] || PACES.normal))) : 0);
/** `gap` minutes between two classes, `minutes` on foot between them: 'ok', 'tight', 'late', or 'clash' when the classes overlap. */
export const verdict = (gap, minutes) => (gap < 0 ? 'clash' : !minutes || minutes <= gap - MARGIN ? 'ok' : minutes <= gap ? 'tight' : 'late');

const minute = (v) => Number.isInteger(v) && v >= 0 && v < 1440;
/** A timetable with everything that is not valid removed. Used for storage, for shared links and for the form. */
export function clean(raw, map) {
  const table = { home: map.get(raw?.home) ? raw.home : '', pace: Object.hasOwn(PACES, raw?.pace) ? raw.pace : 'normal', items: [] };
  for (const it of Array.isArray(raw?.items) ? raw.items : []) {
    if (table.items.length >= LIMIT) break;
    if (!it || !Array.isArray(it.days) || !minute(it.start) || !minute(it.end) || it.end <= it.start || !map.get(it.at)) continue;
    const days = [...new Set(it.days.filter((d) => Number.isInteger(d) && d >= 0 && d < 5))].sort();
    if (!days.length) continue;
    const name = [...String(it.name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('');
    table.items.push({ days, start: it.start, end: it.end, at: it.at, name });
  }
  return table;
}

/** The part of a shared link after `#t=`: the home and the classes. The walking pace stays with each reader. */
export function encode(table) {
  return ['1', table.home, ...table.items.map((it) => [it.days.map((d) => d + 1).join(''), it.start, it.end, it.at, encodeURIComponent(it.name)].join(','))].join(';');
}
export function decode(text, map) {
  if (typeof text !== 'string' || text.length > 4000) return null;
  const [version, home, ...rest] = text.split(';');
  if (version !== '1') return null;
  const items = rest.map((part) => {
    const f = part.split(',');
    if (f.length !== 5 || !/^[1-5]+$/.test(f[0]) || !/^\d+$/.test(f[1]) || !/^\d+$/.test(f[2])) return null;
    try { return { days: [...f[0]].map((d) => d - 1), start: +f[1], end: +f[2], at: f[3], name: decodeURIComponent(f[4]) }; } catch { return null; }
  });
  const table = clean({ home, items }, map);
  return table.items.length ? table : null;
}

/**
 * One day, top to bottom: when to leave home, then each class with the change before it.
 * Rows are { kind: 'leave', from, to, metres, minutes, by }, { kind: 'change', from, to, gap, metres, minutes, verdict }
 * and { kind: 'class', item }. `day` is 0 for Monday.
 */
export function dayPlan(table, day, map) {
  const classes = table.items.filter((it) => it.days.includes(day)).sort((p, q) => p.start - q.start || p.end - q.end);
  const rows = [];
  classes.forEach((item, i) => {
    if (!i && table.home && table.home !== item.at) {
      const metres = map.way(table.home, item.at).metres, minutes = minutesOnFoot(metres, table.pace);
      rows.push({ kind: 'leave', from: table.home, to: item.at, metres, minutes, by: item.start - minutes });
    }
    if (i) {
      const prev = classes[i - 1], gap = item.start - prev.end, metres = gap < 0 ? 0 : map.way(prev.at, item.at).metres, minutes = minutesOnFoot(metres, table.pace);
      rows.push({ kind: 'change', from: prev.at, to: item.at, gap, metres, minutes, verdict: verdict(gap, minutes) });
    }
    rows.push({ kind: 'class', item });
  });
  return rows;
}

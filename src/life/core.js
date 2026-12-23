import {draw} from './chance.js';
import {threads,validReply} from './contacts.js';
import {validResult,validRanks,validMarks,outcome} from './detours.js';
import {payOf,USD} from './pay.js';
import {EN,msg} from '../locale.js';
// Campus life simulation core (pure logic: no three.js, no DOM, no dependencies).
// Runs in Node 20+ and in the browser. Deterministic: one seeded mulberry32 PRNG
// drives everything; Math.random and Date.now are never used.
//
// Time model: game time is a UTC epoch in ms treated as local campus time.
// All state changes happen on a fixed 10-game-minute tick grid, so the result
// does not depend on how advance() calls are chunked.

import {
  PROGRAMS, PROGRAM_KEYS, STUDY_LEVELS, SEQUENCE_COOP, SEQUENCE_REGULAR,
  SUBJECT_BUILDINGS, LAB_BUILDINGS, EXAM_BUILDINGS,
} from './programs.js';
import {
  FIRST_NAMES, LAST_NAMES, STAFF_SURNAMES, EMPLOYERS, PROGRAM_SECTOR, ROLES, CITIES, RATINGS,
} from './names.js';

export const SPEED_WALK = 80; // metres per game minute

const MIN = 60000, TICK = 10 * MIN, HOUR = 60 * MIN, DAY = 24 * HOUR, WEEK = 7 * DAY;
const SEASON_KEYS = ['W', 'S', 'F'];
const SEASON_ZH = [msg("冬季"), msg("春季"), msg("秋季")];
const SEASON_MONTH = [0, 4, 8];
const DOW_ZH = [msg("周日"), msg("周一"), msg("周二"), msg("周三"), msg("周四"), msg("周五"), msg("周六")];
const EMPTY = Object.freeze([]);
const PASS = 50;

// Tunables for learning and marking.
const STUDY_RATE = 0.0009; // share of the knowledge gap closed per effective study minute
const FORGET = 0.9985; // daily retention
const MK_A = 0.42, MK_B = 0.45, MK_G = 1.5, MK_SD = 9; // mark = 100*(A + B*mastery^G) + noise
const FIT_SD = 7; // how much one course can suit (or not suit) one student, in marks

// Energy / stress change per minute for each activity.
const RATE = {
  sleep: [0.0022, 0], class: [-0.0013, 0.0001], study: [-0.0014, 0.0002],
  eat: [0.0025, -0.0001], social: [-0.0006, -0.0004], gym: [-0.0014, -0.0008],
  travel: [-0.0008, 0], home: [0.0008, -0.0001], exam: [-0.0015, 0.0006],
  interview: [-0.0010, 0.0008], work: [0, 0], away: [0.0008, -0.0002],
};

// Standalone fallback map (rough coordinates in metres) so the core runs without the 3D scene.
const FALLBACK_PLACES = [
  ['MC', -60, -60, 'academic'], ['M3', -110, -130, 'academic'], ['DC', 20, -140, 'academic'],
  ['QNC', -30, -10, 'academic'], ['E2', 120, 60, 'academic'], ['E3', 170, 30, 'academic'],
  ['E5', 330, 10, 'academic'], ['E6', 380, -30, 'academic'], ['RCH', 80, 90, 'academic'],
  ['CPH', 150, 110, 'academic'], ['DWE', 190, 150, 'academic'], ['EIT', 60, -40, 'academic'],
  ['PHY', 20, 50, 'academic'], ['B1', -30, 70, 'academic'], ['B2', -60, 40, 'academic'],
  ['C2', -20, -40, 'academic'], ['ESC', 10, 20, 'academic'], ['STC', -10, -80, 'academic'],
  ['HH', 90, 300, 'academic'], ['AL', 30, 180, 'academic'], ['PAS', -140, 60, 'academic'],
  ['ML', 10, 240, 'academic'], ['EV1', -60, 230, 'academic'], ['EV2', -90, 250, 'academic'],
  ['EV3', -110, 270, 'academic'], ['AHS', -250, -150, 'academic'], ['BMH', -230, -110, 'academic'],
  ['LHI', -280, -170, 'academic'], ['LIB', -10, 130, 'library'], ['SLC', -140, -70, 'food'],
  ['PAC', -170, -110, 'gym'], ['TC', 150, 230, 'coop'],
  ['V1', -420, -80, 'residence'], ['REV', -470, -260, 'residence'], ['MKV', -330, -400, 'residence'],
  ['UWP', 350, -330, 'residence'], ['CMH', 300, -420, 'residence'],
  ['ION', 310, 90, 'gate'], ['BUS', 240, 170, 'gate'], ['GATE_S', 60, 420, 'gate'], ['GATE_N', -150, -520, 'gate'],
].map(([code, x, z, kind]) => ({ code, x, z, kind }));

// Lecture patterns: MWF 50-minute slots on the half hour, TTh 80-minute slots.
const LEC_CANDS = [];
for (let h = 0; h < 9; h++) LEC_CANDS.push({ days: [1, 3, 5], start: 510 + h * 60, end: 560 + h * 60 });
for (const st of [510, 600, 690, 780, 870, 960]) LEC_CANDS.push({ days: [2, 4], start: st, end: st + 80 });
const EXAM_SLOTS = [540, 750, 960];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const round1 = (v) => Math.round(v * 10) / 10;
const floor10 = (v) => Math.floor(v / 10) * 10;
const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
const hhmm = (m) => pad2(Math.floor(m / 60)) + ':' + pad2(Math.floor(m % 60));
const dowOf = (ms) => (Math.floor(ms / DAY) + 4) % 7;
const dateText = (ms) => new Date(Math.floor(ms / DAY) * DAY).toISOString().slice(0, 10);

// ---------------------------------------------------------------- calendar

const termStartCache = new Map();
// Term number n = year * 3 + (0 winter, 1 spring, 2 fall).
function termStart(n) {
  let v = termStartCache.get(n);
  if (v === undefined) {
    const y = Math.floor(n / 3), i = n - y * 3;
    const t = Date.UTC(y, SEASON_MONTH[i], 4);
    v = t + ((8 - dowOf(t)) % 7) * DAY; // first Monday on/after the 4th
    termStartCache.set(n, v);
  }
  return v;
}

function termOf(ms) {
  let n = new Date(ms).getUTCFullYear() * 3 + 2;
  while (termStart(n) > ms) n--;
  return n;
}

const termInfoCache = new Map();
function termInfo(n) {
  let t = termInfoCache.get(n);
  if (!t) {
    const year = Math.floor(n / 3), i = n - year * 3;
    const start = termStart(n), reading = i !== 1;
    const examStart = start + (reading ? 13 : 12) * WEEK;
    t = {
      n, id: `${year}${SEASON_KEYS[i]}`, name: `${year} ${SEASON_ZH[i]}`, season: SEASON_KEYS[i], year,
      start, reading, examStart, examEnd: examStart + 2 * WEEK, next: termStart(n + 1),
    };
    termInfoCache.set(n, t);
  }
  return t;
}

function weekInfo(term, ms) {
  const w = Math.floor((ms - term.start) / WEEK);
  let lectureWeek = 0, phase = 'lectures';
  if (term.reading) {
    if (w < 6) lectureWeek = w + 1;
    else if (w === 6) phase = 'reading';
    else if (w < 13) lectureWeek = w;
    else phase = w < 15 ? 'exams' : 'break';
  } else if (w < 12) lectureWeek = w + 1;
  else phase = w < 14 ? 'exams' : 'break';
  return { week: w + 1, lectureWeek, phase };
}

// Start (ms) of the Monday of a given lecture week.
function lectureWeekStart(term, lw) {
  return term.start + (term.reading && lw > 6 ? lw : lw - 1) * WEEK;
}

// ---------------------------------------------------------------- createLife

export function createLife(opts = {}) {
  const seed = opts.seed == null ? 1 : opts.seed;
  const perCohort = opts.perCohort == null ? 8 : Math.max(1, opts.perCohort | 0);
  const startOpt = opts.start == null ? '2026-09-07T07:00:00Z' : opts.start;
  const startMs = typeof startOpt === 'number' ? startOpt : Date.parse(startOpt);
  const rnd = mulberry32(seed >>> 0);
  const ri = (n) => (rnd() * n) | 0;
  const pick = (arr) => arr[(rnd() * arr.length) | 0];
  const norm = () => (rnd() + rnd() + rnd() - 1.5) * 2; // approx N(0, 1)
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const x = arr[i]; arr[i] = arr[j]; arr[j] = x; }
    return arr;
  };

  // ---- places
  const places = new Map();
  for (const p of (opts.places && opts.places.length ? opts.places : FALLBACK_PLACES)) places.set(p.code, p);
  const ofKind = (k) => [...places.values()].filter((p) => p.kind === k).map((p) => p.code);
  const anyPlace = places.keys().next().value;
  let academic = ofKind('academic');
  if (!academic.length) academic = [anyPlace];
  const residences = ofKind('residence');
  const gates = ofKind('gate');
  let food = ofKind('food'); if (!food.length) food = places.has('SLC') ? ['SLC'] : [academic[0]];
  let libs = ofKind('library'); if (!libs.length) libs = places.has('LIB') ? ['LIB'] : academic;
  let gyms = ofKind('gym'); if (!gyms.length) gyms = places.has('PAC') ? ['PAC'] : food;
  const coopPlace = places.has('TC') ? 'TC' : (ofKind('coop')[0] || food[0]);
  const studyOK = new Set([...academic, ...libs]);

  const dist = (a, b) => {
    const p = places.get(a), q = places.get(b);
    return p && q ? Math.hypot(p.x - q.x, p.z - q.z) : 0;
  };
  const tmCache = new Map();
  const travelMin = (a, b) => {
    if (a === b) return 0;
    let m = tmCache.get(a); if (!m) tmCache.set(a, (m = new Map()));
    let v = m.get(b);
    if (v === undefined) { v = Math.max(2, dist(a, b) / SPEED_WALK); m.set(b, v); }
    return v;
  };
  const nearCache = new Map();
  const nearest = (list, from) => {
    if (!from) return list[0];
    const key = list === food ? 'f' + from : list === libs ? 'l' + from : 'g' + from;
    let v = nearCache.get(key);
    if (v === undefined) {
      let bd = Infinity;
      for (const c of list) { const d = dist(from, c); if (d < bd) { bd = d; v = c; } }
      nearCache.set(key, v);
    }
    return v;
  };
  const goTextCache = new Map();
  const goText = (code) => { let v = goTextCache.get(code); if (!v) goTextCache.set(code, (v = msg("去 ") + code)); return v; };
  const onMap = (list) => (list || []).filter((c) => places.has(c));
  const progB = {};
  for (const k of PROGRAM_KEYS) { const l = onMap(PROGRAMS[k].buildings); progB[k] = l.length ? l : academic; }
  const subjB = {}, labB = {};
  for (const k in SUBJECT_BUILDINGS) subjB[k] = onMap(SUBJECT_BUILDINGS[k]);
  for (const k in LAB_BUILDINGS) labB[k] = onMap(LAB_BUILDINGS[k]);
  const examB = onMap(EXAM_BUILDINGS).length ? onMap(EXAM_BUILDINGS) : academic;

  // ---- state
  const students = [];
  const events = [];
  const history = [];
  const hookQueue = [];
  const usedNames = new Set();
  let active = []; // status study | coop | off
  let studying = []; // status study
  let groups = new Map();
  let sections = [];
  const roomBusy = new Map();
  let secSeq = 0;
  let T = null; // current term info
  let stats = null; // running numbers for the current term
  let curT = 0, tDay0 = 0, tDow = 0, tMin = 0;
  let phase = 'lectures', lectureWeek = 0, phStudy = 1, phSoc = 1;
  let weekHeld = 0, weekAtt = 0;
  let firstRoundDone = false;
  let us = 0, t0 = 0, nextTick = 0, nextMin = 0;
  let calKey = -1, calObj = null;

  const life = {
    now: 0, places, students, events, history, sections, player: null, onEvent: null, programs: PROGRAMS,
    dist,
  };

  function emit(type, text, studentId) {
    const e = { t: curT, type, text };
    if (studentId != null) e.studentId = studentId;
    events.push(e);
    if (events.length > 400) events.splice(0, events.length - 400);
    hookQueue.push(e);
  }
  // Hooks run after the tick loop so a throwing listener cannot corrupt the simulation.
  function flush() {
    if (!hookQueue.length) return;
    const q = hookQueue.splice(0, hookQueue.length);
    if (life.onEvent) for (const e of q) life.onEvent(e);
  }

  const tag = (s) => `${s.name}(${s.program.toUpperCase()} ${s.level})`;
  const cidx = (s, code) => { const cs = s.courses; for (let i = 0; i < cs.length; i++) if (cs[i].code === code) return i; return -1; };

  // ---------------------------------------------------------------- students

  function makeName() {
    for (let i = 0; i < 8; i++) {
      const n = pick(FIRST_NAMES) + ' ' + pick(LAST_NAMES);
      if (!usedNames.has(n) || i === 7) { usedNames.add(n); return n; }
    }
    return 'Student';
  }

  function makeStudent(progKey, cohort) {
    const prog = PROGRAMS[progKey];
    const ability = clamp01(0.6 + norm() * 0.16);
    const diligence = clamp01(0.6 + norm() * 0.18);
    const social = clamp01(0.5 + norm() * 0.22);
    const s = {
      id: students.length + 1, name: makeName(), program: progKey, cohort, level: '1A', studyTermsDone: 0,
      status: 'off', home: null, loc: null, away: true, act: 'away', actText: '', move: null, sectionId: null,
      traits: { ability, diligence, social }, energy: 0.9, stress: 0.15,
      courses: [], termAvg: null, cumAvg: null, transcript: [],
      coop: { credits: 0, stage: 'none', applications: 0, interviews: 0, job: null, history: [] },
      isPlayer: false, auto: true, focus: 'listen', manual: null, gradTerm: null,
      // internals (underscore fields are not part of the public contract)
      _plan: prog.coop ? SEQUENCE_COOP.slice() : null, _pi: -1, _k: 0, _extra: false, _force: false,
      _makeup: [], _repL: '', _repN: 0, _gsum: 0, _gn: 0, _gk: '', _seek: false,
      _next: Infinity, _last: 0, _today: EMPTY, _pend: null, _re: 0, _rs: 0, _ci: -1, _ct: 0, _c0: 0, _kpm: 0,
      _wk: 400 + Math.round((1 - diligence) * 80 + rnd() * 40), _bd: 1380 + ri(70), _form: 1,
      _ld: rnd() < 0.15 ? -10 + rnd() * 8 : 3 + rnd() * 8,
      _wake: 450, _bed: 1400, _lunch: 720, _dinner: 1080, _ate: 0, _lead: 5, _come: true, _nx: -1,
      _stay: true, _off: false, _hy: 0, _sample: rnd() < 0.07, _ivs: [], _iv: null, _prep: 0, _boost: 0, _cmd: null,
    };
    students.push(s);
    return s;
  }

  // Residence in first year, increasingly off campus (a gate) afterwards.
  function assignHome(s) {
    const year = Math.min(4, (s._k >> 1) + 1);
    if (s._hy === year && s.home) return;
    s._hy = year;
    const pRes = s.isPlayer ? 1 : [0.85, 0.35, 0.15, 0.1][year - 1];
    if (residences.length && (rnd() < pRes || !gates.length)) { s.home = pick(residences); s._off = false; }
    else if (gates.length) { s.home = pick(gates); s._off = true; }
    else { s.home = anyPlace; s._off = false; }
  }

  function randomJob(s, employer) {
    const sector = pick(PROGRAM_SECTOR[s.program] || ['tech']);
    return { employer: employer || pick(EMPLOYERS[sector]), role: pick(ROLES[s.program] || ROLES.cs), city: pick(CITIES) };
  }
  function randomEmployer(s) { return pick(EMPLOYERS[pick(PROGRAM_SECTOR[s.program] || ['tech'])]); }
  function workRating(s) {
    const v = 0.5 * s.traits.ability + 0.4 * s.traits.diligence + norm() * 0.13;
    return v > 0.74 ? RATINGS[0] : v > 0.62 ? RATINGS[1] : v > 0.5 ? RATINGS[2] : v > 0.38 ? RATINGS[3] : RATINGS[4];
  }

  // Give a student who is already part-way through the degree a plausible past.
  function synthHistory(s, entryN, slot) {
    const prog = PROGRAMS[s.program];
    const seq = prog.coop ? SEQUENCE_COOP : SEQUENCE_REGULAR;
    const mu = 50 + 20 * s.traits.ability + 14 * s.traits.diligence;
    for (let q = 0; q < slot; q++) {
      const lv = seq[q], term = termInfo(entryN + q);
      if (lv[0] === 'W') {
        if (rnd() < (lv === 'WT1' ? 0.84 : 0.94)) {
          const job = randomJob(s);
          s.coop.history.push({ termId: term.id, employer: job.employer, role: job.role, city: job.city, rating: workRating(s) });
          s.coop.credits++;
        }
      } else if (lv !== 'OFF') {
        const tm = mu + norm() * 3;
        let courses = prog.terms[lv].map((c) => ({ code: c.code, title: c.title, grade: Math.round(clamp(tm + norm() * 7, PASS, 99)) }));
        let avg = courses.reduce((a, c) => a + c.grade, 0) / courses.length;
        if (avg < prog.minTermAvg + 1) {
          const lift = Math.ceil(prog.minTermAvg + 1 - avg);
          courses = courses.map((c) => ({ ...c, grade: Math.min(99, c.grade + lift) }));
          avg = courses.reduce((a, c) => a + c.grade, 0) / courses.length;
        }
        for (const c of courses) { s._gsum += c.grade; s._gn++; }
        s.transcript.push({ termId: term.id, level: lv, courses, avg: round1(avg), standing: avg >= 80 ? msg("优秀") : msg("良好") });
        s.termAvg = round1(avg);
        s._k++;
      }
    }
    s.studyTermsDone = s._k;
    if (s._gn) s.cumAvg = round1(s._gsum / s._gn);
    if (prog.coop) {
      s._pi = slot - 1; // startTerm() advances onto the current slot
      const cur = seq[slot];
      if (cur[0] === 'W' && rnd() < (cur === 'WT1' ? 0.84 : 0.94)) { s.coop.stage = 'matched'; s.coop.job = randomJob(s); }
    }
    if (slot > 0) s.level = STUDY_LEVELS[Math.max(0, Math.min(s._k, 8) - 1)];
  }

  function seedPopulation(n) {
    const lastFall = n - ((((n - 2) % 3) + 3) % 3);
    for (const key of PROGRAM_KEYS) {
      const seq = PROGRAMS[key].coop ? SEQUENCE_COOP : SEQUENCE_REGULAR;
      let oldest = lastFall;
      while (n - (oldest - 3) < seq.length) oldest -= 3;
      for (let e = oldest; e <= lastFall; e += 3) {
        for (let i = 0; i < perCohort; i++) synthHistory(makeStudent(key, Math.floor(e / 3)), e, n - e);
      }
    }
  }

  // ---------------------------------------------------------------- timetable

  function subjectOf(code) { return code.split(' ')[0]; }

  function buildingFor(def, progKey, type) {
    const subj = subjectOf(def.code);
    let list = type === 'LAB' ? labB[subj] : null;
    if (!list || !list.length) list = subjB[subj];
    if (!list || !list.length) list = progB[progKey];
    return pick(list);
  }

  // First free numbered room of a building for the given days/time.
  function allocRoom(bldg, word, days, start, end) {
    for (let n = 1; ; n++) {
      const key = `${bldg} ${word} ${n}`;
      let arr = roomBusy.get(key); if (!arr) roomBusy.set(key, (arr = []));
      let ok = true;
      for (const b of arr) if (start < b[2] && end > b[1] && days.includes(b[0])) { ok = false; break; }
      if (ok) { for (const d of days) arr.push([d, start, end]); return key; }
    }
  }

  function scheduleGroup(g) {
    const busy = [[], [], [], [], [], [], []];
    const isFree = (d, a, b) => { for (const x of busy[d]) if (a < x[1] + 10 && b + 10 > x[0]) return false; return true; };
    const take = (days, a, b) => { for (const d of days) busy[d].push([a, b]); };
    const examDays = [];
    for (let off = 0; off < 14; off++) if (dowOf(T.examStart + off * DAY) !== 0) examDays.push(off);
    shuffle(examDays);
    let xi = 0;
    const mk = (entry, type, bldg, word, days, start, end, instructor, text) => {
      const def = entry.def;
      const sec = {
        id: ++secSeq, // numeric, unique across all terms
        key: `${T.id}-${g.prog}-${g.level}-${def.code.replace(/\s+/g, '')}-${type}`,
        course: def.code, title: def.title, type, building: bldg, room: allocRoom(bldg, word, days, start, end),
        days, start, end, date: null, instructor, students: entry.ids,
        _text: text + ' ' + def.code, _kpm: 0, _frac: 0, _day0: 0,
      };
      sections.push(sec);
      entry.secs.push(sec);
      return sec;
    };
    for (const entry of g.courses.values()) {
      const def = entry.def;
      entry.secs = [];
      const prof = `${String.fromCharCode(65 + ri(26))}. ${pick(STAFF_SURNAMES)}`;
      // Lecture: random pattern, with the 8:30 and 16:30 slots tried last most of the time.
      const order = shuffle(LEC_CANDS.map((_, i) => i));
      if (rnd() < 0.6) order.sort((a, b) => (edgeSlot(LEC_CANDS[a]) ? 1 : 0) - (edgeSlot(LEC_CANDS[b]) ? 1 : 0));
      let pat = null;
      for (const i of order) { const c = LEC_CANDS[i]; if (c.days.every((d) => isFree(d, c.start, c.end))) { pat = c; break; } }
      if (!pat) pat = findSlot(isFree, 80, [[2, 4], [1, 3], [3, 5]]) || LEC_CANDS[0];
      take(pat.days, pat.start, pat.end);
      const lec = mk(entry, 'LEC', buildingFor(def, g.prog, 'LEC'), msg("教室"), pat.days, pat.start, pat.end, 'Prof. ' + prof, msg("上课"));
      lec._kpm = 1 / (12 * pat.days.length * (pat.end - pat.start));
      lec._frac = (pat.end - pat.start) * lec._kpm;
      for (const d of pat.days) g.byDow[d].push(lec);
      for (const [flag, type, len, word, text] of [['tut', 'TUT', 50, msg("研讨室"), msg("辅导课")], ['lab', 'LAB', 170, msg("实验室"), msg("实验")]]) {
        if (!def[flag]) continue;
        const starts = type === 'LAB' ? [510, 690, 870] : [510, 570, 630, 690, 750, 810, 870, 930, 990, 1050];
        const cands = [];
        for (let d = 1; d <= 5; d++) for (const st of starts) cands.push({ days: [d], start: st, end: st + len });
        shuffle(cands);
        let slot = cands.find((c) => isFree(c.days[0], c.start, c.end));
        if (!slot) slot = findSlot(isFree, len, [[1], [2], [3], [4], [5]]) || cands[0];
        take(slot.days, slot.start, slot.end);
        const sec = mk(entry, type, buildingFor(def, g.prog, type), word, slot.days, slot.start, slot.end,
          msg("助教 {1}. {2}", String.fromCharCode(65 + ri(26)), pick(LAST_NAMES)), text);
        g.byDow[slot.days[0]].push(sec);
      }
      // Final exam: one 150-minute sitting, a different day for every course of the group.
      const off = examDays[xi % examDays.length];
      const slotStart = EXAM_SLOTS[(ri(3) + Math.floor(xi / examDays.length)) % 3];
      xi++;
      const day0 = T.examStart + off * DAY;
      const bldg = pick(examB);
      const ex = mk(entry, 'EXAM', bldg, msg("考场"), [100 + off], slotStart, slotStart + 150, 'Prof. ' + prof, msg("期末考试"));
      ex.days = [dowOf(day0)]; ex.date = dateText(day0); ex._day0 = day0;
      g.exams.push(ex);
    }
    for (const list of g.byDow) list.sort((a, b) => a.start - b.start);
  }
  function edgeSlot(c) { return c.start === 510 || c.start >= 990; }
  // Last-resort search for any free slot (evenings included).
  function findSlot(isFree, len, dayPatterns) {
    for (let st = 510; st + len <= 1290; st += 30) {
      for (const days of dayPatterns) if (days.every((d) => isFree(d, st, st + len))) return { days, start: st, end: st + len };
    }
    return null;
  }

  function getGroup(prog, level) {
    const key = prog + '|' + level;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, prog, level, courses: new Map(), byDow: [[], [], [], [], [], [], []], exams: [] }));
    return g;
  }

  // Course list for the coming study term (handles make-up courses).
  function assignCourses(s) {
    const prog = PROGRAMS[s.program];
    let list;
    if (s._extra) list = s._makeup.slice();
    else {
      list = prog.terms[s.level].slice();
      const mk = s._makeup.find((m) => !list.some((c) => c.code === m.code));
      if (mk) {
        let j = -1;
        for (let i = list.length - 1; i >= 0 && j < 0; i--) if (list[i].free) j = i;
        for (let i = list.length - 1; i >= 0 && j < 0; i--) if (list[i].elective) j = i;
        if (j >= 0) list[j] = mk; else list.push(mk);
      }
    }
    s.courses = list.map((c) => ({
      code: c.code, title: c.title, knowledge: 0, held: 0, attended: 0, midterm: null, final: null, grade: null, covered: 0,
      fit: s.isPlayer ? 0 : norm() * FIT_SD,
    }));
    return list;
  }

  function enrol(s, defs) {
    const g = getGroup(s.program, s.level);
    s._gk = g.key;
    for (const d of defs) {
      let e = g.courses.get(d.code);
      if (!e) g.courses.set(d.code, (e = { def: d, ids: [], secs: null }));
      e.ids.push(s.id);
    }
    return g;
  }

  // ---------------------------------------------------------------- learning

  function mark(s, c, mastery) {
    return clamp(100 * (MK_A + MK_B * Math.pow(clamp01(mastery), MK_G)) + c.fit + norm() * MK_SD - (s.stress > 0.85 ? 3 : 0), 0, 100);
  }

  // An explicit event opts new players in. Earlier saves keep their exact random
  // stream and grading history until they choose to switch rules.
  const examDay=()=>T.start+37*DAY; // Wednesday, teaching week six
  const slot=()=>examDay()+19*HOUR;
  const rules=s=>s.isPlayer && s.campusFrom!=null && T.start>=s.campusFrom;
  function reviewMark(s,c,mastery,final=false){
    const raw=mark(s,c,mastery);
    if(!rules(s))return raw;
    const minutes=(final?c.finalPrep:c.midPrep)||0;
    if(minutes<45)return Math.min(49,raw*(.65+.35*minutes/45));
    return clamp(raw+Math.min(7,minutes/30),0,100);
  }
  life.termPlan=()=>{
    const p=life.player;
    if(!p||p.status!=='study')return null;
    const clash=p.clash?.term===T.id?p.clash:null;
    return {active:rules(p),enabled:p.campusFrom!=null,at:slot(),day:examDay(),brief:T.start+28*DAY,
      cutoff:slot()-DAY,clash,finals:groups.get(p._gk)?.exams.map(e=>({code:e.course,at:e._day0+e.start*MIN}))||[]};
  };
  life.campusChoice=(choice)=>{
    const p=life.player,plan=life.termPlan();
    if(!plan&&choice==='enable'&&p?._force&&p.campusFrom==null){p.campusFrom=T.next;return true}
    if(!plan)return false;
    if(choice==='enable'&&!plan.enabled){
      p.campusFrom=life.now<plan.brief?T.start:T.next;
      return true;
    }
    const x=plan.clash;
    if(!x||x.choice||life.now>=plan.at||!['exam','interview','move'].includes(choice))return false;
    const iv=p._ivs[x.index];
    if(!iv||iv.done||choice==='move'&&life.now>=plan.cutoff)return false;
    x.choice=choice;
    if(choice==='move'){
      iv.day0=plan.day+DAY;iv.start=420;iv.end=450;
    }
    if(choice==='exam'){
      iv.withdrawn=true;
      if(iv.app)iv.app.status='closed';
      p._today=p._today.filter(e=>e.iv!==iv);
    }
    if(choice==='interview'&&life.now>=plan.day){
      p._today=p._today.filter(e=>e.type!=='MID');
      p._today.push({type:'INT',course:msg("co-op 面试"),building:coopPlace,room:coopPlace,start:iv.start,end:iv.end,go:false,done:false,ci:-1,iv});
    }
    emit('player',iv.employer+' · '+(choice==='move'?(EN?'Moved to Thu 07:00':'已改至周四 07:00'):choice==='exam'?(EN?'Interview declined':'已婉拒面试'):(EN?'Interview confirmed · midterm forfeited':'已确认面试，放弃期中')),p.id);
    flush();
    return true;
  };

  // Apply the effects of the current activity for the time elapsed since the last settle.
  function settle(s, t) {
    const dt = (t - s._last) / MIN;
    if (dt <= 0) return;
    let re = s._re, rs = s._rs;
    const a = s.act;
    if (a === 'class') {
      const from = s._last > s._c0 ? s._last : s._c0;
      const mins = (t - from) / MIN;
      let focus = 1;
      if (s.isPlayer) {
        if (s.focus === 'notes') { focus = 1.25; re *= 1.4; }
        else if (s.focus === 'phone') { focus = 0.3; re = 0.0003; rs = -0.0006; }
      }
      if (mins > 0 && s._ci >= 0) {
        const c = s.courses[s._ci], tr = s.traits;
        if (s._ct === 0) {
          c.knowledge += mins * s._kpm * focus * (0.35 + 0.5 * tr.ability) * (0.6 + 0.4 * s.energy) * (0.85 + 0.15 * tr.diligence) * s._form;
        } else {
          const gap = c.covered - c.knowledge;
          if (gap > 0) c.knowledge += gap * (1 - Math.exp(-0.004 * mins * focus * (0.5 + 0.5 * tr.ability)));
        }
        if (c.knowledge > c.covered) c.knowledge = c.covered;
      }
    } else if (a === 'study' && s._ci >= 0) {
      const c = s.courses[s._ci], gap = c.covered - c.knowledge;
      if(rules(s)){
        const key=c.midterm==null?'midPrep':'finalPrep';
        c[key]=(c[key]||0)+dt;
      }
      if (gap > 0) {
        const eff = (0.4 + 0.6 * s.traits.ability) * (0.5 + 0.5 * s.energy) * (s.stress > 0.8 ? 0.85 : 1) * s._form;
        c.knowledge += gap * (1 - Math.exp(-STUDY_RATE * dt * eff));
      }
    }
    s.energy = clamp01(s.energy + re * dt);
    s.stress = clamp01(s.stress + rs * dt);
    s._last = t;
  }

  function chooseCourse(s) {
    const cs = s.courses;
    let best = -1, bv = -1;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.final != null || (s.isPlayer && c.skipReview)) continue;
      let v = c.covered - c.knowledge + rnd() * 0.08;
      if (i === s._nx) v += 0.5;
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }

  // ---------------------------------------------------------------- activities

  function begin(s, t, act, until, text) {
    s.act = act; s.actText = text; s._next = until;
    const r = RATE[act];
    s._re = r[0]; s._rs = r[1];
    s.sectionId = null; s._ci = -1;
    if (s._off && (act === 'sleep' || act === 'home') && (s.away || s.loc === s.home)) { s.away = true; s.loc = null; }
  }

  function startPend(s, t, p) {
    const a = p.act;
    if (a === 'class') {
      if (p.audit) { begin(s, t, 'class', p.until, p.text); s.sectionId = p.secId; return; }
      const it = p.item;
      begin(s, t, 'class', p.until, it.text);
      s.sectionId = it.sectionId; s._ci = it.ci; s._ct = it.type === 'LEC' ? 0 : 1; s._kpm = it.kpm;
      const st = tDay0 + it.start * MIN;
      s._c0 = t > st ? t : st;
      s.courses[it.ci].attended++; weekAtt++;
      s._qn = 0;
    } else if (a === 'exam') {
      const it = p.item;
      begin(s, t, 'exam', p.until, it.text);
      s.sectionId = it.sectionId; s._ci = it.ci;
      const st = tDay0 + it.start * MIN;
      s._c0 = t > st ? t : st;
    } else if (a === 'interview') {
      begin(s, t, 'interview', p.until, p.item.text);
      s._iv = p.item.iv;
    } else if (a === 'study') {
      const c = p.ci >= 0 ? s.courses[p.ci] : null;
      begin(s, t, 'study', p.until, p.text || (c ? msg("自习 ") + c.code : msg("自习")));
      s._ci = c ? p.ci : -1;
    } else begin(s, t, a, p.until, p.text);
    if (p.rate) { s._re = p.rate[0]; s._rs = p.rate[1]; }
  }

  // Walk to dest (if not already there), then start the pending activity.
  function goThen(s, t, dest, p) {
    if (s.away) {
      if (dest === s.home) { startPend(s, t, p); return; }
      s.away = false; s.loc = s.home; // reappear at the gate
    }
    const from = s.loc || s.home;
    if (from === dest) { s.loc = dest; startPend(s, t, p); return; }
    const t1 = t + travelMin(from, dest) * MIN;
    s.move = { from, to: dest, t0: t, t1 };
    s.loc = null; s.act = 'travel'; s.actText = goText(dest); s.sectionId = null; s._ci = -1;
    s._re = RATE.travel[0]; s._rs = RATE.travel[1];
    s._pend = p; s._next = t1;
  }

  // Wrap up the activity that just ended (or is being interrupted).
  function finish(s, t) {
    const a = s.act;
    if(a==='midterm'){
      const c=s.courses[0];
      if(c&&c.midterm==null){
        const fraction=clamp01((t-s._c0)/HOUR);
        c.midterm=Math.round(fraction*reviewMark(s,c,c.covered?c.knowledge/c.covered:0));
        emit('player',c.code+(EN?' midterm · ':' 期中 · ')+c.midterm+'/100',s.id);
      }
    } else if (a === 'exam') {
      const c = s.courses[s._ci];
      if (c && c.final == null) {
        let mk = reviewMark(s, c, c.knowledge,true);
        const frac = (t - s._c0) / (150 * MIN);
        if (frac < 0.9) mk *= Math.max(0, frac) / 0.9; // left early or arrived late
        c.final = Math.round(mk);
        s.stress = Math.max(0, s.stress - 0.12);
        if (s.isPlayer) emit('player', msg("完成 {1} 期末考试", c.code), s.id);
      }
    } else if (a === 'interview' && s._iv) {
      s._iv.done = true;
      if (s.isPlayer) { emit('player', msg("完成 {1} 的 co-op 面试", s._iv.employer), s.id); s._ivLast = s._iv; }
      s._iv = null;
    }
    s.sectionId = null; s._ci = -1;
  }

  function linger(s, t) {
    if (s.away) begin(s, t, 'home', t + TICK, msg("在校外住处"));
    else if (s.loc === s.home && !s._off) begin(s, t, 'home', t + TICK, msg("宿舍休息"));
    else begin(s, t, 'social', t + TICK, msg("课间休息"));
  }

  function goSleep(s, t, m) {
    // Before midnight the wake time is not known yet; planDay() fixes it at 00:00.
    const until = m >= s._bed ? tDay0 + DAY + 9 * HOUR : tDay0 + s._wake * MIN;
    goThen(s, t, s.home, { act: 'sleep', until, text: s._off ? msg("在校外住处休息") : msg("睡觉") });
  }

  function eat(s, t, m, avail) {
    const dur = Math.min(floor10(avail), 30 + ri(3) * 10);
    const here = s.loc || s.home;
    const place = !s._off && here === s.home && rnd() < 0.5 ? s.home : rnd() < 0.25 ? pick(food) : nearest(food, here);
    goThen(s, t, place, { act: 'eat', until: t + dur * MIN, text: m < 900 ? msg("吃午饭") : msg("吃晚饭") });
  }

  const SOCIAL_TEXT = [msg("和朋友聊天"), msg("社团活动"), msg("闲逛"), msg("打游戏")];

  // Unscheduled time: avail minutes until the next commitment (or bedtime).
  function free(s, t, m, avail, hasItem) {
    const atHome = s.away || s.loc === s.home;
    if (atHome && m < s._wake + 30 && avail >= 20) {
      begin(s, t, 'home', t + Math.min(30, floor10(avail)) * MIN, s._off ? msg("在校外住处") : msg("洗漱 · 早餐"));
      return;
    }
    if (s.away) {
      // Off-campus student at home: stay unless there is a reason to come in.
      if (!hasItem && (!s._come || m >= 900)) { begin(s, t, 'home', tDay0 + s._bed * MIN, msg("在校外住处")); return; }
      if (hasItem && (!s._come || avail < 90)) { begin(s, t, 'home', t + Math.max(10, floor10(avail)) * MIN, msg("在校外住处")); return; }
    }
    if (avail >= 30) {
      if (!(s._ate & 1) && m >= s._lunch && m < 870) { s._ate |= 1; eat(s, t, m, avail); return; }
      if (!(s._ate & 2) && m >= s._dinner && m < 1260) { s._ate |= 2; eat(s, t, m, avail); return; }
    }
    if (atHome && m >= 1290) { begin(s, t, 'home', tDay0 + s._bed * MIN, s._off ? msg("在校外住处") : msg("宿舍休息")); return; }
    if (avail < 20) { linger(s, t); return; }
    const tr = s.traits;
    let wS = (0.24 + 0.42 * tr.diligence) * phStudy, wC = (0.1 + 0.5 * tr.social) * phSoc;
    let wG = s._ate & 4 ? 0 : 0.09, wH = 0.12 + (1 - s.energy) * 0.9;
    if (m >= 1230) { wH += 0.8; wG = 0; if (m >= 1290) wH += 2.5; }
    if (m < 600) wC *= 0.3;
    if (s.energy < 0.25) { wS *= 0.3; wG = 0; }
    if (s.stress > 0.7) { wC *= 1.4; wG *= 2; }
    let r = rnd() * (wS + wC + wG + wH);
    if ((r -= wS) < 0) {
      const ci = chooseCourse(s);
      if (ci >= 0) {
        const dur = Math.min(floor10(avail), 50 + ri(8) * 10);
        const cur = s.loc;
        const place = cur && studyOK.has(cur) && rnd() < 0.55 ? cur : rnd() < 0.5 || m >= 1260 ? pick(libs) : pick(progB[s.program]);
        goThen(s, t, place, { act: 'study', until: t + dur * MIN, ci });
        return;
      }
      r = -1; // nothing left to study: socialise instead
      wC = 1;
    }
    if (r < 0 || (r -= wC) < 0) {
      const dur = Math.min(floor10(avail), 40 + ri(6) * 10);
      const place = rnd() < 0.65 ? pick(food) : !s._off && rnd() < 0.5 ? s.home : pick(progB[s.program]);
      goThen(s, t, place, { act: 'social', until: t + dur * MIN, text: pick(SOCIAL_TEXT) });
      return;
    }
    if ((r -= wG) < 0) {
      s._ate |= 4;
      goThen(s, t, pick(gyms), { act: 'gym', until: t + Math.min(floor10(avail), 60 + ri(3) * 10) * MIN, text: msg("健身") });
      return;
    }
    if (s._off) {
      if (hasItem || m < 900) {
        const dur = Math.min(floor10(avail), 30 + ri(4) * 10);
        goThen(s, t, nearest(food, s.loc || s.home), { act: 'social', until: t + dur * MIN, text: msg("休息") });
      } else goThen(s, t, s.home, { act: 'home', until: tDay0 + s._bed * MIN, text: msg("在校外住处") });
      return;
    }
    const until = m >= 1260 ? tDay0 + s._bed * MIN : t + Math.min(floor10(avail), 40 + ri(9) * 10) * MIN;
    goThen(s, t, s.home, { act: 'home', until, text: msg("宿舍休息") });
  }

  // Autopilot: what should this student do now?
  function pick_(s, t) {
    const m = tMin;
    if (m < s._wake || m >= s._bed) { goSleep(s, t, m); return; }
    const today = s._today;
    let it = null;
    for (let i = 0; i < today.length; i++) {
      const x = today[i];
      if (x.done || !x.go) continue;
      if (x.end <= m + 10) { x.go = false; continue; }
      it = x; break;
    }
    if (!it) { free(s, t, m, s._bed - m, false); return; }
    const from = s.away ? s.home : s.loc || s.home;
    const left = it.start - travelMin(from, it.building) - s._lead - m;
    if (left <= 5) {
      it.done = true;
      if (it.type === 'LEC' && s.energy < 0.12 && rnd() < 0.6) { it.go = false; pick_(s, t); return; } // too tired
      goThen(s, t, it.building, {
        act: it.type === 'EXAM' ? 'exam' : it.type === 'INT' ? 'interview' : 'class', until: tDay0 + it.end * MIN, item: it,
      });
    } else if (left < 25) linger(s, t);
    else free(s, t, m, left - 5, true);
  }

  function decide(s, t) {
    settle(s, t);
    if (s.act === 'travel') {
      s.loc = s.move.to; s.move = null;
      const p = s._pend; s._pend = null;
      if (s._cmd) { startManual(s, t); return; }
      if (p && p.until > t) { startPend(s, t, p); return; }
    } else finish(s, t);
    if (s.isPlayer) {
      if (s.manual) endManual(s, t);
      if (!s.auto) { idle(s, t); return; }
    }
    pick_(s, t);
  }

  // ---------------------------------------------------------------- player

  const MANUAL = new Set(['class', 'study', 'eat', 'social', 'gym', 'sleep', 'home', 'apply', 'prep', 'goto', 'interview', 'office', 'lab']);

  // Manual-mode player with nothing to do: stay put, sleep only when exhausted.
  function idle(p, t) {
    if (p.energy < 0.08) {
      goThen(p, t, p.home, { act: 'sleep', until: t + 8 * HOUR, text: msg("睡觉") });
      return;
    }
    const where = p.loc || p.home;
    begin(p, t, p.away || p.loc === p.home ? 'home' : 'social', t + TICK, msg("在 ") + where);
    p._re = -0.0003; p._rs = 0;
  }

  function sectionOpen(sec, m) {
    if (m < sec.start - 30 || m >= sec.end) return false;
    if (sec.type === 'EXAM') return sec._day0 === tDay0;
    return phase === 'lectures' && sec.days.includes(tDow);
  }

  function waitActFor(p, code) {
    if (code === p.home) return 'home';
    const k = places.get(code).kind;
    return k === 'academic' || k === 'library' ? 'study' : 'social';
  }

  function startManual(p, t) {
    const cmd = p._cmd; p._cmd = null;
    if (typeof cmd.arg === 'string' && /^\d+$/.test(cmd.arg)) cmd.arg = +cmd.arg; // section ids may arrive as strings
    finish(p, t);
    p._pend = null;
    const m = tMin, here = p.loc || p.home;
    const fail = (text) => { p.manual = null; emit('player', text, p.id); p._next = t; };
    const run = (place, act, mins, text, extra) => {
      const until = t + ((place === here ? 0 : Math.ceil(travelMin(here, place))) + mins) * MIN;
      p.manual = { act: cmd.act, until, arg: cmd.arg == null ? null : cmd.arg };
      goThen(p, t, place, { act, until, text, ...extra });
    };
    switch (cmd.act) {
      case 'class': {
        const it = p._today.find((x) => x.sectionId === cmd.arg && x.end > m);
        if (it) {
          if (m < it.start - 30) { fail(msg("{1} 还没到时间(开课前 30 分钟内可前往)", it.course)); return; }
          it.go = true; it.done = true;
          const until = tDay0 + it.end * MIN;
          p.manual = { act: 'class', until, arg: cmd.arg };
          goThen(p, t, it.building, { act: it.type === 'EXAM' ? 'exam' : 'class', until, item: it });
          return;
        }
        const sec = sections.find((x) => x.id === cmd.arg);
        if (!sec || !sectionOpen(sec, m)) { fail(msg("这节课现在不在上课时间(开课前 30 分钟内可前往)")); return; }
        if (sec.type === 'EXAM') { fail(msg("不能旁听别人的期末考试")); return; }
        const until = tDay0 + sec.end * MIN;
        p.manual = { act: 'class', until, arg: cmd.arg };
        goThen(p, t, sec.building, { act: 'class', until, audit: true, secId: sec.id, text: msg("旁听 ") + sec.course });
        return;
      }
      case 'interview': {
        const it = p._today.find((x) => x.type === 'INT' && !x.iv.conflict && !x.iv.done && x.end > m);
        if (!it) { fail(msg("今天没有待参加的 co-op 面试")); return; }
        it.go = true; it.done = true;
        const until = tDay0 + it.end * MIN;
        p.manual = { act: 'interview', until, arg: null };
        goThen(p, t, it.building, { act: 'interview', until, item: it });
        return;
      }
      case 'study': {
        let ci = cmd.arg ? cidx(p, cmd.arg) : -1;
        if (ci < 0) ci = chooseCourse(p);
        const place = p.away || studyOK.has(here) || here === p.home ? here : nearest(libs, here);
        run(place, 'study', 60, null, { ci });
        return;
      }
      case 'eat': run(nearest(food, here), 'eat', 30, msg("吃饭")); return;
      case 'social': run(nearest(food, here), 'social', 60, msg("和朋友聊天")); return;
      case 'gym': run(nearest(gyms, here), 'gym', 60, msg("健身")); return;
      case 'home': run(p.home, 'home', 60, p._off ? msg("在校外住处") : msg("宿舍休息")); return;
      case 'sleep': {
        const night = m >= 1200 || m < 300;
        const until = !night ? t + 90 * MIN : m >= 1200 ? tDay0 + DAY + 9 * HOUR : tDay0 + Math.max(p._wake, m + 60) * MIN;
        p.manual = { act: 'sleep', until, arg: null };
        goThen(p, t, p.home, { act: 'sleep', until, text: night ? msg("睡觉") : msg("小睡") });
        return;
      }
      case 'apply': run(here, 'study', 60, msg("投 co-op 申请"), { ci: -1 }); return;
      case 'office': {
        if (phase !== 'lectures' || tDow === 0 || tDow === 6 || m < 600 || m >= 1020) { fail(msg("office hours 在上课周的工作日 10:00–17:00")); return; }
        let ci = cmd.arg ? cidx(p, cmd.arg) : -1;
        if (ci < 0) { let bg = -1; p.courses.forEach((c, i) => { const g = c.covered - c.knowledge; if (g > bg) { bg = g; ci = i; } }); }
        const c = p.courses[ci], sec = c && lecOf(p, c.code);
        if (!sec) { fail(msg("这门课这学期没有老师的 office hours")); return; }
        p._office = { prof: sec.instructor, code: c.code, ci };
        run(sec.building, 'study', 45, `${c.code} office hours · ${sec.instructor}`, { ci });
        return;
      }
      case 'lab': {
        const P = pathOf(p);
        if (!P.ura) { fail(msg("还没有加入实验室(做 URA 需要教授邀请)")); return; }
        const lab = (progB[p.program] || academic)[0];
        run(lab, 'study', 90, msg("实验室 · {1}", P.ura.area), { ci: -1 });
        return;
      }
      case 'prep': run(here, 'study', 60, msg("准备面试"), { ci: -1 }); return;
      case 'goto': {
        const code = cmd.arg;
        if (!places.has(code)) { fail(msg("找不到这个地点")); return; }
        let until = Infinity;
        if (p.auto) {
          // Wait until it is time to leave for the next scheduled item (or bedtime).
          until = tDay0 + (m < p._bed ? p._bed : m + 60) * MIN;
          const it = p._today.find((x) => x.go && !x.done && x.end > m + 10);
          if (it) until = Math.min(until, tDay0 + floor10(it.start - travelMin(code, it.building) - p._lead) * MIN);
          until = Math.max(until, t + Math.ceil(travelMin(here, code)) * MIN + TICK);
        }
        p.manual = { act: 'goto', until: until === Infinity ? null : until, arg: code };
        goThen(p, t, code, { act: waitActFor(p, code), until, text: msg("在 ") + code, ci: -1, rate: [-0.0003, 0] });
        return;
      }
      default: p.manual = null;
    }
  }

  function endManual(p, t) {
    const mn = p.manual;
    p.manual = null;
    if (mn.act === 'apply') {
      const st = p.coop.stage;
      if (p._seek && (st === 'applying' || st === 'interviewing' || st === 'ranked' || st === 'continuous')) {
        const n = 3 + ri(3);
        p.coop.applications += n;
        if (st === 'continuous') p._boost = Math.min(0.2, p._boost + 0.04);
        emit('player', msg("投出 {1} 份 co-op 申请(累计 {2} 份)", n, p.coop.applications), p.id);
      } else emit('player', msg("现在不是 co-op 申请期,简历先存着"), p.id);
    } else if (mn.act === 'office' && p._office) {
      const o = p._office, c = p.courses[o.ci];
      p._office = null;
      if (c) c.knowledge = Math.min(c.covered, c.knowledge + (c.covered - c.knowledge) * 0.15);
      const x = meet(p, o.prof, o.code, 0.07 + 0.05 * (c && c.covered > 0 ? c.knowledge / c.covered : 0));
      x.visits++;
      emit('player', msg("在 {1} 的 office hours 和 {2} 聊了聊(第 {3} 次)", o.code, o.prof, x.visits), p.id);
    } else if (mn.act === 'lab') {
      const P = pathOf(p);
      if (P.ura) {
        P.ura.sessions++; P.labs++;
        P.research = clamp01(P.research + 0.012 * (0.6 + 0.4 * p.traits.ability) * (1 - P.research)); // each afternoon adds a little less
        meet(p, P.ura.prof, P.ura.area, 0.04);
        emit('player', msg("在实验室待了一下午(本学期第 {1} 次)", P.ura.sessions), p.id);
      }
    } else if (mn.act === 'prep') {
      p._prep = Math.min(1, p._prep + 0.34);
      emit('player', msg("面试准备完成(准备度 {1}%)", Math.round(p._prep * 100)), p.id);
    }
  }

  // ---------------------------------------------------------------- days

  function setDay(t) {
    tDay0 = t; tDow = dowOf(t);
    const wi = weekInfo(T, t);
    phase = wi.phase; lectureWeek = wi.lectureWeek;
    const weekend = tDow === 0 || tDow === 6;
    if (phase === 'lectures') {
      phStudy = (weekend ? 0.7 : 1) * (lectureWeek === 6 || lectureWeek >= 11 ? 1.35 : 1); phSoc = weekend ? 1.6 : 1;
    }
    else if (phase === 'reading') { phStudy = 0.9; phSoc = 1.3; }
    else if (phase === 'exams') { phStudy = 2.2; phSoc = 0.5; }
    else { phStudy = 0.03; phSoc = 1.6; }
    return wi;
  }

  function goAway(s, t, text) {
    if (s.act === 'away') { s.actText = text; return; }
    settle(s, t);
    s.move = null; s.loc = null; s.away = true; s.act = 'away'; s.actText = text;
    s.sectionId = null; s._ci = -1; s._pend = null;
    s._re = RATE.away[0]; s._rs = RATE.away[1];
    s._next = Infinity; s._today = EMPTY;
  }

  function comeBack(s, t) {
    settle(s, t);
    s.move = null; s._pend = null;
    if (s._off) { s.away = true; s.loc = null; } else { s.away = false; s.loc = s.home; }
    begin(s, t, 'sleep', t + 8 * HOUR, s._off ? msg("在校外住处休息") : msg("睡觉"));
  }

  function pAttend(s, sec) {
    if (sec.type === 'LAB') return 0.96;
    let p = 0.57 + 0.33 * s.traits.diligence;
    if (sec.start <= 510) p -= 0.13; else if (sec.start >= 960) p -= 0.04;
    if (tDow === 5 && sec.start >= 780) p -= 0.05;
    if (lectureWeek >= 11) p += 0.05;
    if (sec.type === 'TUT') p -= 0.03;
    if (s.stress > 0.8) p -= 0.05;
    return clamp(p, 0.15, 0.98);
  }

  // Build one student's plan for the day that starts at day0 (called at 00:00).
  function planDay(s, day0) {
    if (phase === 'lectures') s._stay = true;
    if (!s._stay && !s.isPlayer) {
      goAway(s, day0, phase === 'reading' ? msg("阅读周外出") : phase === 'exams' ? msg("考完离校") : msg("假期离校"));
      return;
    }
    if (s.act === 'away') comeBack(s, day0);
    const g = groups.get(s._gk);
    let items = EMPTY;
    s._nx = -1;
    if (g) {
      if (phase === 'lectures' && tDow >= 1 && tDow <= 5) {
        const list = g.byDow[tDow];
        for (let i = 0; i < list.length; i++) {
          const e = list[i], ci = cidx(s, e.course);
          if (ci < 0) continue;
          const c = s.courses[ci];
          c.held++; weekHeld++;
          if (e.type === 'LEC') { c.covered += e._frac; if (c.covered > 1) c.covered = 1; }
          if (items === EMPTY) items = [];
          items.push({
            sectionId: e.id, course: e.course, type: e.type, building: e.building, room: e.room, start: e.start, end: e.end,
            go: rnd() < pAttend(s, e), done: false, ci, text: e._text, kpm: e._kpm,
          });
        }
      } else if (phase === 'exams') {
        let nextDay = Infinity, nextStart = Infinity, pending = 0;
        for (const e of g.exams) {
          const ci = cidx(s, e.course);
          if (ci < 0 || s.courses[ci].final != null || e._day0 < day0) continue;
          pending++;
          if (e._day0 < nextDay || (e._day0 === nextDay && e.start < nextStart)) { nextDay = e._day0; nextStart = e.start; s._nx = ci; }
          if (e._day0 !== day0) continue;
          if (items === EMPTY) items = [];
          items.push({
            sectionId: e.id, course: e.course, type: 'EXAM', building: e.building, room: e.room, start: e.start, end: e.end,
            go: true, done: false, ci, text: e._text, kpm: 0,
          });
        }
        if (!pending && !s.isPlayer && rnd() < 0.45) s._stay = false; // done with exams: head home tomorrow
      }
    }
    if(rules(s)&&day0===examDay()&&s.courses.length&&s.clash?.choice!=='interview'){
      if(items===EMPTY)items=[];
      // A timed online sitting. It starts on the clock, not when a student enters a lecture room.
      items.push({type:'MID',course:s.courses[0].code,building:'Online',room:'Online',start:1140,end:1200,go:false,done:false,ci:0});
    }
    if (s._ivs.length) {
      for (const iv of s._ivs) {
        if (iv.day0 !== day0 || iv.done || iv.withdrawn || (iv.conflict && !s.clash?.choice)) continue;
        if (items === EMPTY) items = [];
        items.push({
          sectionId: null, course: msg("co-op 面试"), type: 'INT', building: coopPlace, room: coopPlace + msg(" 面试间"),
          start: iv.start, end: iv.end, go: !iv.conflict, done: false, ci: -1, text: msg("面试 · ") + iv.employer, kpm: 0, iv,
        });
        if (s.isPlayer) emit('player', msg("今天 {1} 在 {2} 有 {3} 的 co-op 面试", hhmm(iv.start), coopPlace, iv.employer), s.id);
      }
    }
    if (items.length > 1) items.sort((a, b) => a.start - b.start);
    s._today = items;
    const relaxed = tDow === 0 || tDow === 6 || phase === 'reading' || phase === 'break';
    let wake = s._wk + (relaxed ? 70 : 0) + ri(30);
    for (let i = 0; i < items.length; i++) {
      if (!items[i].go) continue;
      const need = items[i].start - 45 - Math.ceil(travelMin(s.home, items[i].building));
      if (need < wake) wake = need;
      break;
    }
    s._wake = Math.max(300, floor10(wake));
    s._bed = Math.min(1430, s._bd + ri(40) - 20);
    s._lunch = 690 + ri(9) * 10; s._dinner = 1050 + ri(9) * 10; s._ate = 0;
    s._lead = s._ld + rnd() * 6 - 3;
    s._come = rnd() < (relaxed ? 0.3 : 0.4) + 0.4 * s.traits.diligence + (phase === 'exams' ? 0.2 : 0);
    const wakeAt = day0 + s._wake * MIN;
    if (s.act === 'sleep') { s._next = wakeAt; if (s.manual && s.manual.act === 'sleep') s.manual.until = wakeAt; }
    else if (s._pend && s._pend.act === 'sleep') s._pend.until = wakeAt;
  }

  function dailyGlobal(t) {
    const weekday = tDow >= 1 && tDow <= 5;
    const applying = phase === 'lectures' && weekday && lectureWeek >= 2 && lectureWeek <= 4;
    const load = phase === 'exams' ? 0.75 : phase === 'lectures' ? 0.22 + 0.03 * lectureWeek : phase === 'reading' ? 0.3 : 0.1;
    for (const s of studying) {
      const cs = s.courses;
      let gap = 0;
      for (let i = 0; i < cs.length; i++) { const c = cs[i]; c.knowledge *= FORGET; gap += c.covered - c.knowledge; }
      // Stress drifts toward a level set by the time of term, ability and how far behind they are.
      const target = load - 0.3 * (s.traits.ability - 0.6) + (cs.length ? (0.8 * gap) / cs.length : 0);
      s.stress = clamp01(s.stress + (target - s.stress) * 0.3);
      // the autopilot applies blindly for the player only until they start choosing postings themselves
      if (applying && s._seek && s.coop.stage === 'applying' && (!s.isPlayer || (s.auto && !s.coop.apps.length))) {
        s.coop.applications += (rnd() * (1.5 + 4.5 * s.traits.diligence)) | 0;
      }
    }
    if (phase === 'exams') {
      const today = sections.filter((x) => x.type === 'EXAM' && x._day0 === t);
      if (today.length) {
        const names = today.slice(0, 4).map((x) => x.course).join(EN?', ':'、');
        emit('exam', msg("今日期末考试 {1} 场:{2}{3}", today.length, names, today.length > 4 ? msg(" 等") : ''));
      }
    }
  }

  function newDay(t) {
    const wi = setDay(t);
    if (tDow === 1) { newWeek(t, wi); setDay(t); }
    dailyGlobal(t);
    for (const s of studying) planDay(s, t);
    lifeDay();
  }

  // ---------------------------------------------------------------- weeks

  function newWeek(t, wi) {
    if (t === T.examEnd) { coopContinuous(t); endTerm(t); return; }
    if (wi.phase === 'break') { coopContinuous(t); return; }
    const lw = wi.lectureWeek;
    if (wi.phase === 'lectures') {
      const att = weekHeld ? msg(" · 上周到课率 {1}%", Math.round((100 * weekAtt) / weekHeld)) : '';
      emit('week', msg("{1} 第 {2} 周 · 讲课第 {3} 周{4}", T.name, wi.week, lw, att));
    } else if (wi.phase === 'reading') emit('week', msg("{1} 第 {2} 周 · 阅读周,停课", T.name, wi.week));
    else if (t === T.examStart) emit('week', msg("{1} 第 {2} 周 · 期末考试开始,共 {3} 场", T.name, wi.week, sections.filter((x) => x.type === 'EXAM').length));
    else emit('week', msg("{1} 第 {2} 周 · 期末考试第 2 周", T.name, wi.week));
    weekHeld = 0; weekAtt = 0;
    if ((T.reading && wi.phase === 'reading') || (!T.reading && lw === 7)) midterms();
    pathWeek(wi);
    if (wi.phase === 'reading') { for (const s of studying) s._stay = s.isPlayer || rnd() < 0.5; }
    else if (T.reading && lw === 7) for (const s of studying) s._stay = true;
    if (lw === 2) coopOpen();
    else if (lw === 5) coopSchedule();
    else if (lw === 9) coopRanked();
    else if (lw === 10) coopFirstRound();
    else if (lw >= 11 || wi.phase === 'exams') coopContinuous(t);
  }

  function midterms() {
    let sum = 0, n = 0;
    for (const s of studying) {
      const parts = [];
      for (const c of s.courses) {
        if (c.midterm != null) continue;
        c.midterm = Math.round(reviewMark(s, c, c.covered > 0 ? c.knowledge / c.covered : 0));
        sum += c.midterm; n++;
        if (s.isPlayer) parts.push(`${c.code} ${c.midterm}`);
      }
      if (parts.length) emit('player', msg("你的期中成绩:{1}", parts.join(EN?', ':'、')), s.id);
    }
    if (n) emit('midterm', msg("期中成绩公布:均分 {1}({2} 人参加)", round1(sum / n), studying.length));
  }

  // ---------------------------------------------------------------- co-op

  function strength(s) {
    const g = s.cumAvg == null ? 0.5 : clamp01((s.cumAvg - 58) / 30);
    return 0.4 * s.traits.ability + 0.25 * g + 0.25 * Math.min(1, s.coop.credits / 3) + 0.1 * s.traits.diligence;
  }

  function coopOpen() {
    let n = 0;
    for (const s of studying) if (s._seek) { s.coop.stage = 'applying'; n++; }
    stats.sought = n;
    if (n) emit('coop', msg("co-op 申请开放:{1} 人开始找下学期的实习", n));
  }

  function coopSchedule() {
    let total = 0, people = 0;
    const days = [];
    for (let lw = 5; lw <= 8; lw++) { const w0 = lectureWeekStart(T, lw); for (let d = 0; d < 5; d++) days.push(w0 + d * DAY); }
    for (const s of studying) {
      if (!s._seek || s.coop.stage !== 'applying') continue;
      s.coop.stage = 'interviewing';
      const g = groups.get(s._gk);
      // Find a half-hour slot that clashes with neither a class nor another interview.
      const book = (app) => {
        for (let tries = 0; tries < 12; tries++) {
          const day0 = pick(days), start = 540 + ri(16) * 30, end = start + 30, dw = dowOf(day0);
          let ok = true;
          if (g) for (const e of g.byDow[dw]) if (cidx(s, e.course) >= 0 && start < e.end + 20 && end + 20 > e.start) { ok = false; break; }
          if (ok) for (const iv of s._ivs) if (iv.day0 === day0 && start < iv.end + 30 && end + 30 > iv.start) { ok = false; break; }
          if (!ok) continue;
          s._ivs.push({ day0, start, end, employer: app ? app.employer : randomEmployer(s), done: false, app: app || null, score: null });
          return true;
        }
        return false;
      };
      const picked = s.coop.apps ? s.coop.apps.filter((a) => a.round === 1) : EMPTY;
      for (const a of picked) {
        // a posting the player chose: stronger students and easier postings get the call more often
        const pCall = clamp(0.3 + 0.55 * strength(s) - 0.4 * a.diff, 0.05, 0.9);
        if (s._ivs.length < 8 && rnd() < pCall && book(a)) a.status = 'interview'; else a.status = 'declined';
      }
      const blind = s.coop.applications - picked.length; // applications sent without choosing a posting
      const exp = blind * (0.04 + 0.14 * strength(s));
      let n = Math.floor(exp + rnd());
      if (rnd() < 0.3) n++; else if (rnd() < 0.3) n--;
      n = blind > 0 ? clamp(n, 0, 8 - s._ivs.length) : 0;
      for (let k = 0; k < n; k++) book(null);
      // Reuse an earned interview, never invent an offer or add an extra application.
      if(rules(s)&&s._ivs.length&&s.courses.length){
        const iv=s._ivs[0];
        s.clash={index:0,employer:iv.employer,term:T.id,choice:null};
        Object.assign(iv,{day0:examDay(),start:1140,end:1170,conflict:true});
      }
      s.coop.interviews = s._ivs.length;
      total += s._ivs.length; if (s._ivs.length) people++;
      if (s.isPlayer) {
        emit('player', s._ivs.length
          ? msg("你拿到 {1} 个 co-op 面试:{2}", s._ivs.length, s._ivs.map((iv) => `${dateText(iv.day0).slice(5)} ${hhmm(iv.start)} ${iv.employer}`).join(';'))
          : msg("这一轮没有拿到 co-op 面试,继续投简历吧"), s.id);
      }
    }
    if (stats.sought) emit('coop', msg("co-op 面试开始:{1} 人共拿到 {2} 场面试,地点 {3}", people, total, coopPlace));
  }

  function coopRanked() {
    let n = 0;
    for (const s of studying) if (s._seek && s.coop.stage === 'interviewing') { s.coop.stage = 'ranked'; n++; }
    if (n) emit('coop', msg("co-op 面试结束,{1} 人等待排名匹配结果", n));
  }

  function matchStudent(s, employer, app) {
    s.coop.stage = 'matched';
    s.coop.job = app ? { employer: app.employer, role: app.role, city: app.city, research: !!app.research, prof: app.prof } : randomJob(s, employer);
    if (app) app.status = 'offer';
    stats.matched++;
    if (s.isPlayer || s._sample) {
      const j = s.coop.job;
      emit('coop', msg("{1}匹配到 {2} · {3} · {4}", tag(s), j.employer, j.role, j.city), s.id);
    }
  }

  // How each interview went. Saves from before the ranking form keep an ordered
  // list instead, and still match by its `available` jobs.
  function shortlist(){
    const p=life.player;
    if(!p||p.status!=='study'||p.coop.stage!=='ranked')return [];
    const rows=[];
    p._ivs.forEach((iv,id)=>{
      if(!iv.done)return;
      const a=iv.app;
      const draw=mulberry32(seed^(a?.id??(T.n*100+50+id)));
      const roll=draw();
      const roles=ROLES[p.program]||ROLES.cs;
      const fit=.45+.3*strength(p)+.36*((iv.score??.5)-.5)-.35*(a?.diff??.5);
      rows.push({id,employer:iv.employer,role:a?.role??roles[Math.floor(draw()*roles.length)],
        city:a?.city??CITIES[Math.floor(draw()*CITIES.length)],research:!!a?.research,prof:a?.prof,
        fit,available:roll>1-fit,offer:false});
    });
    const best=rows.slice().sort((a,b)=>b.fit-a.fit)[0];
    if(best&&best.fit>=.35)best.offer=best.available=true;
    return rows;
  }
  // The WaterlooWorks form. An employer's 1 is an offer, 2 to 10 shows as Ranked
  // without the number, and 0 is not ranked. The other candidates rank the job
  // too: `filled` is the lowest total at which they take its last opening.
  function rankingForm(){
    const p=life.player;
    return shortlist().map(row=>{
      const app=p._ivs[row.id].app,key=app?.id??(T.n*100+50+row.id),draw=mulberry32((seed^Math.imul(key,0x9e3779b1)^0x76be611e)>>>0);
      const score=row.fit+.5*(draw()-.5);
      const rank=score>=.5?1:score>=.28?2+Math.floor((.5-score)/.035):0;
      const posting=app&&[...board(p.program),valleyJob(p.program,1)].find(j=>j.id===app.id);
      const openings=posting?.openings??1+Math.floor(draw()*2);
      const others=[];
      for(let i=rank===1?1:0;i<openings*4;i++){
        const theirs=i<openings?1:2+i-openings,gone=draw()<.4,mark=draw()<.7?1:2+Math.floor(draw()*9);
        if(!gone)others.push(Math.min(theirs,10)+mark);
      }
      others.sort((a,b)=>a-b);
      return {...row,rank,filled:others[openings-1]??Infinity,luck:draw(),...payOf(row,p.program,p.coop.credits)};
    });
  }
  // The lowest total goes first, and ties are drawn at random.
  function matchForm(marks){
    const rows=rankingForm().filter(r=>r.rank&&marks[r.id]).map(r=>({...r,sum:r.rank+marks[r.id]}))
      .sort((a,b)=>a.sum-b.sum||a.luck-b.luck);
    const i=rows.findIndex(r=>r.sum<r.filled||r.sum===r.filled&&r.luck<.5);
    return {hit:rows[i],lost:rows.slice(0,i<0?rows.length:i).map(r=>r.employer)};
  }
  life.rankings=()=>rankingForm().map(({fit,available,offer,rank,filled,luck,...v})=>
    ({...v,status:rank===1?'offer':rank?'ranked':'none'}));
  life.playerRank=(ids,kind)=>{
    if(kind==='form'){
      const rows=rankingForm();
      if(!rows.length||!validMarks(ids)||rows.some(r=>ids[r.id]===undefined))return false;
      life.player._marks=ids.slice();
      return true;
    }
    const rows=shortlist();
    if(!rows.length||!validRanks(ids)||!ids.every(id=>rows.some(r=>r.id===id)))return false;
    life.player._order=ids.slice();
    return true;
  };

  function coopFirstRound() {
    let seekers = 0, got = 0;
    for (const s of studying) {
      if (!s._seek || s.coop.stage === 'matched') continue;
      seekers++;
      const done = s._ivs.filter((iv) => iv.done);
      const pEach = 0.12 + 0.36 * strength(s) + 0.15 * s._prep;
      if (s.isPlayer) {
        if(s._order||s._marks){
          const rows=shortlist();
          const {hit,lost}=s._marks?matchForm(s._marks):{lost:[],hit:s._order.map(id=>rows.find(r=>r.id===id)).find(row=>row?.available)};
          if(hit){
            matchStudent(s,hit.employer,s._ivs[hit.id].app||hit);
            got++;
          }else s.coop.stage='continuous';
          s._rankResult={term:T.id,id:hit?hit.id:null,employer:hit?.employer||null,lost};
          for(const a of s.coop.apps)if(['interview','applied'].includes(a.status))a.status='closed';
          continue;
        }
        // each of the player's interviews counts on its own: how it went, and how hard the posting was
        let miss = 1, sum = 0;
        const ps = done.map((iv) => {
          const q = clamp(pEach + (iv.score == null ? 0 : 0.34 * (iv.score - 0.5)) - (iv.app ? 0.12 * (iv.app.diff - 0.5) : 0), 0.03, 0.92);
          miss *= 1 - q; sum += q;
          return q;
        });
        if (done.length && rnd() < 1 - miss) {
          let r = rnd() * sum, k = 0;
          while (k < ps.length - 1 && (r -= ps[k]) > 0) k++;
          matchStudent(s, done[k].employer, done[k].app);
          got++;
        } else s.coop.stage = 'continuous';
        for (const a of s.coop.apps) if (a.status === 'interview' || a.status === 'applied') a.status = 'closed';
      } else if (done.length && rnd() < 1 - Math.pow(1 - pEach, done.length)) { matchStudent(s, pick(done).employer); got++; }
      else s.coop.stage = 'continuous';
    }
    firstRoundDone = true;
    if (seekers) emit('coop', msg("co-op 首轮匹配:{1} 人中 {2} 人拿到实习", seekers, got));
  }

  function coopContinuous() {
    if (!firstRoundDone) return;
    let got = 0, left = 0;
    for (const s of studying) {
      if (!s._seek || s.coop.stage !== 'continuous') continue;
      const p = 0.08 + 0.32 * strength(s) + s._boost + 0.05 * s._prep;
      if (rnd() < p) {
        const open = s.coop.apps ? s.coop.apps.filter((a) => a.round === 2 && a.status === 'applied') : EMPTY;
        matchStudent(s, undefined, open.length ? open[(rnd() * open.length) | 0] : null);
        got++;
      } else left++;
    }
    if (got || left) emit('coop', msg("co-op 持续轮:本周新增 {1} 人匹配,仍有 {2} 人在找", got, left));
  }

  // ---------------------------------------------------------------- terms

  function graduate(s) {
    s.status = 'graduated'; s.gradTerm = T.id;
    settleOutcome(s);
    if (stats) { stats.outJob = (stats.outJob || 0) + (s.outcome.type === 'job'); stats.outGrad = (stats.outGrad || 0) + (s.outcome.type === 'grad'); stats.outSearch = (stats.outSearch || 0) + (s.outcome.type === 'search'); }
    s.away = true; s.loc = null; s.move = null; s.act = 'away'; s.actText = msg("已毕业");
    s.sectionId = null; s._pend = null; s._next = Infinity; s._today = EMPTY; s.manual = null; s._cmd = null;
  }

  // Exam period is over: grades, standings, promotions, graduations, work-term reports.
  function endTerm(t) {
    let sum = 0, n = 0, failed = 0, repeats = 0, makeups = 0, grads = 0, withdrawn = 0, promoted = 0;
    for (const s of studying) {
      settle(s, t);
      const prog = PROGRAMS[s.program];
      const fails = [];
      let gs = 0;
      for (const c of s.courses) {
        if (c.midterm == null) c.midterm = Math.round(reviewMark(s, c, c.covered > 0 ? c.knowledge / c.covered : 0));
        if (c.final == null) c.final = s.isPlayer ? 0 : Math.round(mark(s, c, c.knowledge)); // a missed exam scores 0
        const att = c.held > 0 ? c.attended / c.held : 1;
        const work = clamp(100 * (0.3 + 0.45 * att + 0.25 * s.traits.diligence) + norm() * 5, 0, 100);
        c.grade = Math.round(clamp(0.2 * work + 0.3 * c.midterm + 0.5 * c.final, 0, 100));
        if(rules(s)&&c.midterm<PASS&&c.final<PASS)c.grade=Math.min(49,c.grade);
        gs += c.grade; s._gsum += c.grade; s._gn++;
        if (c.grade < PASS) fails.push(c);
      }
      const len = s.courses.length || 1;
      const avg = gs / len;
      s.termAvg = round1(avg); s.cumAvg = round1(s._gsum / (s._gn || 1));
      sum += gs; n += s.courses.length; failed += fails.length;
      if (s._makeup.length) {
        s._makeup = s._makeup.filter((mk) => { const c = s.courses.find((x) => x.code === mk.code); return !c || c.grade < PASS; });
      }
      let standing, done = false;
      if (avg < prog.minTermAvg || fails.length >= 2) {
        if (s._repL === s.level) s._repN++; else { s._repL = s.level; s._repN = 1; }
        if (s._repN >= 2 && !s.isPlayer) {
          standing = msg("勒令退学"); withdrawn++;
          s.status = 'withdrawn'; s.away = true; s.loc = null; s.move = null; s.act = 'away'; s.actText = msg("已退学");
          s._pend = null; s._next = Infinity; s._today = EMPTY;
        } else {
          standing = msg("留级重修"); repeats++;
          if (s._plan) {
            let j = s._pi + 1;
            while (j < s._plan.length && s._plan[j][0] === 'W') j++;
            s._plan.splice(j, 0, s.level); // repeat at the next study slot
          }
        }
      } else {
        if (fails.length === 1) {
          const f = fails[0];
          standing = msg("补修 ") + f.code; makeups++;
          if (!s._makeup.some((mk) => mk.code === f.code)) {
            const def = prog.terms[s.level] && prog.terms[s.level].find((d) => d.code === f.code);
            s._makeup.push(def ? { ...def, elective: false, free: false } : { code: f.code, title: f.title, hours: 3 });
          }
        } else standing = avg >= 80 ? msg("优秀") : msg("良好");
        if (!s._extra) s._k++;
        s.studyTermsDone = s._k;
        if (s._k >= 8) {
          if (s._makeup.length) {
            s._extra = true; // one more term just for the outstanding course(s)
            if (s._plan && s._pi + 1 >= s._plan.length) s._plan.push('4B');
            promoted++;
          } else {
            done = true;
            standing = prog.coop && s.coop.credits < 5 ? msg("毕业(未获 co-op 认证)") : msg("毕业");
          }
        } else promoted++;
      }
      s.transcript.push({
        termId: T.id, level: s.level, courses: s.courses.map((c) => ({ code: c.code, title: c.title, grade: c.grade })),
        avg: s.termAvg, standing,
      });
      if (s.isPlayer) {
        pathTermEnd(s);
        emit('player', msg("你的 {1} 成绩:{2} · 均分 {3} · {4}", T.name, s.courses.map((c) => `${c.code} ${c.grade}`).join(EN?', ':'、'), s.termAvg, standing), s.id);
      } else if (s._sample && (standing === msg("留级重修") || standing === msg("勒令退学"))) {
        emit('grades', msg("{1}{2} 均分 {3},{4}", tag(s), T.name, s.termAvg, standing), s.id);
      }
      if (done) {
        grads++;
        if (s.isPlayer || s._sample) emit('graduation', msg("{1}({2})毕业了,总均分 {3}{4}", s.name, prog.zh, s.cumAvg, prog.coop ? msg(",{1} 个 co-op 学分", s.coop.credits) : ''), s.id);
        graduate(s);
      }
    }
    // Work terms end with an employer rating and a credit.
    const tally = [0, 0, 0, 0, 0];
    let worked = 0;
    for (const s of active) {
      if (s.status !== 'coop') continue;
      const j = s.coop.job || randomJob(s);
      const rating = workRating(s);
      tally[RATINGS.indexOf(rating)]++; worked++;
      const h = { termId: T.id, employer: j.employer, role: j.role, city: j.city, rating };
      if (j.research) { h.research = true; h.prof = j.prof; }
      s.coop.history.push(h);
      if (s.isPlayer) pathWorkEnd(s, h);
      s.coop.credits++; s.coop.job = null; s.coop.stage = 'none';
      s.actText = msg("实习结束 · 假期");
      if (s.isPlayer) emit('player', msg("你在 {1} 的实习结束,雇主评价:{2}", j.employer, rating), s.id);
    }
    const avg = n ? round1(sum / n) : 0;
    if (n) emit('grades', msg("期末成绩公布:均分 {1},{2} 人需补修,{3} 人留级{4}", avg, makeups, repeats, withdrawn ? msg(",{1} 人退学", withdrawn) : ''));
    if (n) emit('promotion', msg("升级:{1} 人进入下一学期,{2} 人留级重修", promoted, repeats));
    if (worked) emit('coop', msg("实习学期结束:{1} 人完成工作学期({2})", worked, RATINGS.map((r, i) => `${r} ${tally[i]}`).join(' · ')));
    if (grads) emit('graduation', msg("{1} 毕业 {2} 人:{3} 人去工作,{4} 人读研,{5} 人还在找方向(模拟数字)", T.name, grads, stats.outJob || 0, stats.outGrad || 0, stats.outSearch || 0));
    history.push({
      termId: T.id, termName: T.name, enrolled: stats.enrolled, onCoop: stats.onCoop, sought: stats.sought, matched: stats.matched,
      avg, failedCourses: failed, repeats, graduated: grads, newStudents: stats.newStudents, withdrawn,
      outJob: stats.outJob || 0, outGrad: stats.outGrad || 0, outSearch: stats.outSearch || 0,
    });
    stats.recorded = true;
    active = active.filter((s) => s.status === 'study' || s.status === 'coop' || s.status === 'off');
    studying = studying.filter((s) => s.status === 'study');
    for (const s of studying) s._stay = s.isPlayer || (s._stay && rnd() < 0.3);
  }

  // A new term begins: move everyone along their sequence and build the timetable.
  function startTerm(n, initial) {
    const prev = T;
    if (prev && stats) {
      let unmatched = 0;
      for (const s of studying) if (s._seek && s.coop.stage !== 'matched') unmatched++;
      if (stats.recorded) history[history.length - 1].matched = stats.matched;
      if (unmatched) emit('coop', msg("co-op:{1} 人没有匹配到实习,本学期休整", unmatched));
    }
    T = termInfo(n);
    setDay(T.start);
    let fresh = 0;
    if (T.season === 'F' && !initial) {
      for (const key of PROGRAM_KEYS) for (let i = 0; i < perCohort; i++) { active.push(makeStudent(key, T.year)); fresh++; }
    }
    if (initial) fresh = students.filter((s) => s._k === 0 && s._pi < 0 && !s.transcript.length).length;
    for (const s of active) {
      if (s._plan) {
        s._pi++;
        const slot = s._plan[s._pi];
        if (!slot) { graduate(s); continue; }
        if (slot[0] === 'W') {
          s.level = slot;
          if (s.coop.stage === 'matched' && s.coop.job) s.status = 'coop';
          else { s.status = 'off'; s.coop.stage = 'unmatched'; s.coop.job = null; }
        } else { s.status = 'study'; s.level = slot; }
      } else if (T.season === 'S' && !s._force) s.status = 'off';
      else { s.status = 'study'; s.level = STUDY_LEVELS[Math.min(s._k, 7)]; }
      s._force = false; s._seek = false;
    }
    active = active.filter((s) => s.status === 'study' || s.status === 'coop' || s.status === 'off');
    studying = active.filter((s) => s.status === 'study');
    groups = new Map(); sections = []; life.sections = sections; roomBusy.clear();
    weekHeld = 0; weekAtt = 0; firstRoundDone = false;
    let onCoop = 0;
    for (const s of active) {
      s.move = null; s._pend = null; s.sectionId = null; s._ci = -1; s._today = EMPTY; s._last = T.start;
      if (!s.home) assignHome(s);
      if (s.status === 'study') {
        if(s.isPlayer)s.clash=null;
        s.coop.stage = 'none'; s.coop.applications = 0; s.coop.interviews = 0; s._ivs = []; s._order = null; s._marks = null; s._prep = 0; s._boost = 0;
        if (s.coop.apps) s.coop.apps = [];
        s._seek = !!(s._plan && s._plan[s._pi + 1] && s._plan[s._pi + 1][0] === 'W');
        s.energy = 0.9; s.stress = 0.15; s._stay = true; s.manual = null; s._cmd = null;
        s._form = s.isPlayer ? 1 : clamp(1 + norm() * 0.12, 0.65, 1.35); // some terms simply go better than others
        assignHome(s);
        enrol(s, assignCourses(s));
        s.act = 'away'; // comeBack() in planDay puts them asleep at home
      } else {
        s.away = true; s.loc = null; s._next = Infinity; s.manual = null; s._cmd = null;
        if (s.status === 'coop') {
          onCoop++;
          s.act = 'work'; s.actText = msg("实习中 · {1} · {2}", s.coop.job.employer, s.coop.job.city);
          s._re = 0; s._rs = 0;
        } else {
          s.act = 'away'; s._re = 0; s._rs = 0;
          s.actText = s._plan ? msg("未匹配到实习 · 休整") : T.season === 'S' ? msg("暑假") : msg("等待开学");
        }
      }
    }
    for (const g of groups.values()) scheduleGroup(g);
    stats = { enrolled: studying.length, onCoop, sought: 0, matched: 0, newStudents: fresh, recorded: false };
    emit('term', msg("{1} 开学:在校 {2} 人,实习 {3} 人", T.name, studying.length, onCoop));
    if (fresh && !initial) emit('cohort', msg("{1} 级新生入学:{2} 人,{3} 个专业", T.year, fresh, PROGRAM_KEYS.length));
    for (const s of studying) planDay(s, T.start);
    const p = life.player;
    if (p && p.status === 'study') emit('player', msg("你进入 {1} {2}:{3}", PROGRAMS[p.program].zh, p.level, p.courses.map((c) => c.code).join(EN?', ':'、')), p.id);
    else if (p && p.status === 'coop') emit('player', msg("你的工作学期开始:{1} · {2} · {3}", p.coop.job.employer, p.coop.job.role, p.coop.job.city), p.id);
    else if (p && p.status === 'off' && p._plan && p.coop.stage === 'unmatched') emit('player', msg("你没有匹配到实习,这个学期休整"), p.id);
  }

  // ---------------------------------------------------------------- ticking

  function tick(t) {
    curT = t;
    if (t === T.next) startTerm(T.n + 1, false);
    else if (t - tDay0 >= DAY) newDay(t);
    tMin = (t - tDay0) / MIN;
    const p = life.player;
    if (p && p.status === 'study') {
      settle(p, t); // the player is settled every tick so the UI sees smooth values
      if(rules(p)&&p.courses.length&&t===slot()){
        const clash=p.clash?.term===T.id?p.clash:null;
        if(clash?.choice==='interview'){
          p.courses[0].midterm=0;
          emit('player',p.courses[0].code+(EN?' · missed midterm · 0/100':' · 缺考期中 · 0/100'),p.id);
        }else{
          if(clash&&!clash.choice){
            clash.choice='exam'
            const iv=p._ivs[clash.index]
            iv.withdrawn=true
            if(iv.app)iv.app.status='closed'
          }
          if(p.move){p.loc=p.move.to;p.move=null}
          finish(p,t);p._pend=null;p._cmd=null;p.manual=null;
          begin(p,t,'exam',t+HOUR,p.courses[0].code+(EN?' · Online midterm':' · 在线期中'));
          p.act='midterm';p._c0=t;
        }
      }
      const booked=p.clash?.choice && p._ivs[p.clash.index];
      if(booked&&!booked.withdrawn&&!booked.done&&p._iv!==booked&&t===booked.day0+booked.start*MIN){
        finish(p,t);
        p.move=null;p._pend=null;p._cmd=null;p.manual=null;p.away=false;p.loc=coopPlace;
        begin(p,t,'interview',booked.day0+booked.end*MIN,msg("面试 · ")+booked.employer);
        p._iv=booked;
      }
      if(p.act!=='midterm'&&!p._iv?.conflict){
        if (p._cmd && p.act !== 'travel') startManual(p, t);
        else if (!p.auto && p.energy < 0.08 && p.act !== 'sleep' && p.act !== 'travel') { p.manual = null; finish(p, t); idle(p, t); }
        else if (p.auto && p._next === Infinity) p._next = t;
      }
    }
    const list = studying;
    for (let i = 0; i < list.length; i++) { const s = list[i]; if (s._next <= t) decide(s, t); }
    if(p?._sauce && t>=p._sauce.at){
      p.energy=clamp01(p.energy-.022*p._sauce.lines);
      emit('player',EN?'8 AM. Those '+p._sauce.lines+' lines of hot sauce caught up with you.':'早八，昨晚的 '+p._sauce.lines+' 道辣酱开始发威了。',p.id);
      p._sauce=null;
    }
    if (p) lifeTick(p);
    if (p && t === tDay0) life.onPlayerDay?.(t, p, T);
  }

  life.advance = (seconds) => {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return;
    us += Math.round(seconds * 1e6); // whole microseconds keep chunked calls exact
    life.now = t0 + us / 1000;
    if (!life.player) {
      while (nextTick <= life.now) { tick(nextTick); nextTick += TICK; }
      nextMin = nextTick - TICK + MIN;
    } else {
      // with a player on campus, look at them every game minute so that arriving somewhere or finishing
      // something is acted on at once instead of at the next ten-minute tick
      for (;;) {
        if (nextMin < nextTick) { if (nextMin > life.now) break; playerMinute(nextMin); nextMin += MIN; }
        else { if (nextTick > life.now) break; tick(nextTick); if (nextMin === nextTick) nextMin += MIN; nextTick += TICK; }
      }
    }
    flush();
  };
  function playerMinute(t) {
    const p = life.player;
    if (!p || p.status !== 'study' || p._next > t) return;
    curT = t; tMin = (t - tDay0) / MIN;
    decide(p, t);
  }

  // ---------------------------------------------------------------- queries

  Object.defineProperty(life, 'cal', {
    enumerable: true,
    get() {
      const key = Math.floor(life.now / MIN);
      if (key !== calKey) {
        calKey = key;
        const ms = life.now, wi = weekInfo(T, ms);
        const d0 = Math.floor(ms / DAY) * DAY, minutes = Math.floor((ms - d0) / MIN), dow = dowOf(ms);
        calObj = {
          termId: T.id, termName: T.name, season: T.season, year: T.year, week: wi.week, lectureWeek: wi.lectureWeek,
          phase: wi.phase, dow, minutes, dateText: dateText(ms), dowText: DOW_ZH[dow], timeText: hhmm(minutes),
        };
      }
      return calObj;
    },
  });
  Object.defineProperty(life, 'term', { enumerable: true, get: () => T });

  life.byId = (id) => students[id - 1] || null;

  life.sectionsNow = () => {
    const c = life.cal, out = [];
    if (c.phase === 'lectures' && c.dow >= 1 && c.dow <= 5) {
      for (const sec of sections) if (sec.type !== 'EXAM' && sec.start <= c.minutes && c.minutes < sec.end && sec.days.includes(c.dow)) out.push(sec);
    } else if (c.phase === 'exams') {
      for (const sec of sections) if (sec.type === 'EXAM' && sec.date === c.dateText && sec.start <= c.minutes && c.minutes < sec.end) out.push(sec);
    }
    return out;
  };

  const agenda = (s, withInterviews) => {
    if (!s || s.status !== 'study' || !s._today.length) return [];
    const m = life.cal.minutes, out = [];
    for (const x of s._today) {
      if (x.end <= m || ((x.type === 'INT'||x.type==='MID') && !withInterviews)) continue;
      const o = { sectionId: x.sectionId, course: x.course, type: x.type, building: x.building, room: x.room, start: x.start, end: x.end };
      if (x.type === 'INT') { o.employer = x.iv.employer; o.done = x.iv.done; o.booked=!!x.iv.conflict; }
      out.push(o);
    }
    return out;
  };
  life.todayFor = (s) => agenda(s, false);
  // Extension: like todayFor, plus co-op interviews as items of type 'INT' (sectionId null).
  life.agendaFor = (s) => agenda(s, true);

  life.counts = () => {
    const byPlace = {};
    let onCampus = 0, inClass = 0, away = 0, coop = 0;
    for (const s of active) {
      if (s.status === 'coop') { coop++; continue; }
      if (s.away) { away++; continue; }
      onCampus++;
      if (s.loc) byPlace[s.loc] = (byPlace[s.loc] || 0) + 1;
      if (s.act === 'class' || s.act === 'exam') inClass++;
    }
    return { byPlace, onCampus, inClass, away, coop };
  };


  // ---------------------------------------------------------------- after graduation: a job, or research
  // Everything here draws from its own random stream, so it never changes what happens anywhere else
  // in the model (old saves replay to the same world).
  const pr = mulberry32((seed ^ 0x51ed5eed) >>> 0);
  const prPick = (arr) => arr[(pr() * arr.length) | 0];
  const URA_AREAS = {
    cs: [msg("机器学习"), msg("编程语言"), msg("人机交互"), msg("数据库系统")], se: [msg("软件测试"), msg("分布式系统"), msg("人机交互")],
    ece: [msg("信号处理"), msg("嵌入式系统"), msg("电力电子")], me: [msg("机器人"), msg("材料力学"), msg("流体力学")],
    math: [msg("组合数学"), msg("最优化"), msg("统计学习")], afm: [msg("会计研究"), msg("行为金融")],
    bio: [msg("分子生物学"), msg("生态学"), msg("微生物")], psych: [msg("认知心理学"), msg("发展心理学"), msg("社会心理学")],
  };
  /** Graduate programs (generic, no real school named). bar: how strong an application has to be. */
  const GRAD_PROGS = [
    { key: 'cm', name: msg("授课型硕士"), bar: 0.25, research: false },
    { key: 'rm', name: msg("本校 研究型硕士"), bar: 0.42, research: true },
    { key: 'om', name: msg("外校 研究型硕士"), bar: 0.52, research: true },
    { key: 'phd', name: msg("直博 PhD 项目"), bar: 0.68, research: true },
  ];
  const pathOf = (s) => s.path || (s.path = {
    research: 0, profs: {}, ura: null, uraOffer: null, uraAsk: null, uraTerms: 0, labs: 0, ivs: [],
    aim: null, ft: [], offers: [], grad: [], admits: [], accepted: null, outcome: null,
  });
  const letters = (s) => Math.min(3, Object.values(pathOf(s).profs).filter((x) => x.rel >= 0.35).length);
  const meet = (s, prof, course, gain) => {
    const P = pathOf(s);
    const x = P.profs[prof] || (P.profs[prof] = { rel: 0, course, visits: 0 });
    x.rel = clamp01(x.rel + gain * (1 - x.rel));
    return x;
  };
  const finalYear = (s) => s.level === '4A' || s.level === '4B';
  /** The lecture section of one of the student's courses this term (for its instructor and building). */
  function lecOf(s, code) {
    const g = groups.get(s._gk), e = g && g.courses.get(code);
    if (!e || !e.secs || !e.secs.length) return null;
    return e.secs.find((x) => x.type === 'LEC') || e.secs[0];
  }
  function ftStrength(s) {
    const P = pathOf(s), g = s.cumAvg == null ? 0.5 : clamp01((s.cumAvg - 58) / 30);
    const work = s.coop.history.filter((h) => !h.research);
    const rate = work.length ? work.reduce((a, h) => a + (4 - Math.max(0, RATINGS.indexOf(h.rating))) / 4, 0) / work.length : 0.4;
    return 0.25 * s.traits.ability + 0.25 * g + 0.35 * Math.min(1, work.length / 5) + 0.15 * rate + (P.ura ? 0 : 0);
  }
  function gradStrength(s) {
    const P = pathOf(s), g = s.cumAvg == null ? 0.4 : clamp01((s.cumAvg - 70) / 20);
    return 0.35 * g + 0.35 * P.research + 0.3 * (letters(s) / 3);
  }
  const ftBoards = new Map();
  function ftBoard(prog) {
    const key = 'ft:' + T.n + ':' + prog;
    let list = ftBoards.get(key);
    if (list) return list;
    let h = (seed ^ 0x7f4a7c15) >>> 0;
    for (const ch of key) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    const r = mulberry32(h), from = (arr) => arr[(r() * arr.length) | 0];
    const sectors = PROGRAM_SECTOR[prog] || ['tech'], roles = ROLES[prog] || ROLES.cs;
    list = [];
    for (let i = 0; i < 10; i++) {
      const diff = Math.round((0.15 + 0.8 * r()) * 100) / 100;
      list.push({
        id: 900000 + T.n * 100 + i, employer: from(EMPLOYERS[from(sectors)]), role: from(roles).replace(msg("实习"), '') + msg(" · 全职"),
        city: from(CITIES), diff, level: LEVELS.find((l) => diff < l[0])[1],
      });
    }
    ftBoards.set(key, list);
    if (ftBoards.size > 3) ftBoards.delete(ftBoards.keys().next().value);
    return list;
  }

  /** Weekly: invitations, deadlines and results for the player's path. */
  function pathWeek(wi) {
    const p = life.player;
    if (!p || p.status !== 'study') return;
    const P = pathOf(p), lw = wi.lectureWeek;
    // a professor who knows you may invite you to do a URA (an undergraduate research assistantship)
    if (wi.phase === 'lectures' && lw >= 2 && lw <= 8 && p.studyTermsDone >= 2 && !P.ura && !P.uraOffer && P.uraAsk !== T.id) {
      const best = Object.entries(P.profs).sort((a, b) => b[1].rel - a[1].rel)[0];
      if (best && best[1].rel >= 0.3 && (p.cumAvg == null || p.cumAvg >= 72)) {
        P.uraAsk = T.id;
        P.uraOffer = { prof: best[0], area: prPick(URA_AREAS[p.program] || URA_AREAS.cs), term: T.id };
        emit('player', msg("{1} 问你这学期想不想来实验室做 URA(本科研究助理,方向:{2})。在「我」里回复", best[0], P.uraOffer.area), p.id);
      }
    }
    if (!finalYear(p)) return;
    if (p.level === '4A' && wi.phase === 'lectures' && lw === 4 && !P.aim) {
      P.aim = P.research >= 0.3 ? 'both' : 'job';
      emit('player', msg("你还没选毕业去向,先按「{1}」安排了,随时可以在「我」里改", AIM[P.aim]), p.id);
    }
    // a good last co-op may turn into a return offer
    if (p.level === '4A' && wi.phase === 'lectures' && lw === 3 && P.aim !== 'grad' && !P.offers.some((o) => o.ret)) {
      const last = p.coop.history.filter((h) => !h.research).slice(-1)[0];
      const k = last ? RATINGS.indexOf(last.rating) : -1;
      if (k >= 0 && k <= 1 && pr() < (k === 0 ? 0.6 : 0.4)) {
        P.offers.push({ id: 'ret', employer: last.employer, role: (last.role || '').replace(msg("实习"), '') + msg(" · 全职"), city: last.city, ret: true });
        emit('player', msg("好消息:{1} 想请你毕业后回去全职(return offer)。在「求职」里可以接受", last.employer), p.id);
      }
    }
    if (wi.phase === 'lectures' && lw === 9) {
      const open = P.ft.filter((a) => a.status === 'applied' && a.term === T.id);
      if (open.length) {
        const sk = P.ivs.length ? P.ivs.reduce((a, v) => a + v, 0) / P.ivs.length : 0.5;
        let got = 0;
        for (const a of open) {
          const q = clamp(-0.04 + 0.5 * ftStrength(p) - 0.5 * a.diff + 0.25 * (sk - 0.5) + 0.06 * p._prep, 0.03, 0.7);
          if (pr() < q) { a.status = 'offer'; P.offers.push({ id: a.id, employer: a.employer, role: a.role, city: a.city }); got++; } else a.status = 'declined';
        }
        emit('player', got ? msg("全职招聘结果:{1} 家给了你 offer,去「求职」里看看", got) : msg("这一轮全职招聘没有 offer。别灰心,下学期还有一轮"), p.id);
      }
    }
    if (p.level === '4B' && wi.phase === 'lectures' && lw === 6) {
      const open = P.grad.filter((a) => a.status === 'applied');
      if (open.length) {
        const g = gradStrength(p), L = letters(p);
        let got = 0;
        for (const a of open) {
          const d = GRAD_PROGS.find((x) => x.key === a.key);
          let q = d.research ? 0.15 + 1.7 * (g - d.bar) : 0.25 + 1.4 * (clamp01(((p.cumAvg || 60) - 65) / 20) - d.bar);
          if (d.research && L < 2) q *= 0.3; // research programs want letters from professors who know you
          if (pr() < clamp(q, 0.02, 0.92)) { a.status = 'admit'; P.admits.push({ key: d.key, name: d.name }); got++; } else a.status = 'declined';
        }
        emit('player', got ? msg("研究生录取结果出来了:{1} 个项目录取了你,去「求职」里看看", got) : msg("研究生申请这次没有录取。推荐信和研究经历会是下次的关键"), p.id);
      }
    }
  }
  const AIM = { job: msg("找工作"), grad: msg("读研"), both: msg("两手准备") };

  /** End of a study term: a URA counts if you actually went to the lab. */
  function pathTermEnd(s) {
    const P = s.path;
    if (!P) return;
    if (P.ura) {
      if (P.ura.sessions >= 6) {
        P.uraTerms++; P.research = clamp01(P.research + 0.06 * (1 - P.research));
        meet(s, P.ura.prof, P.ura.area, 0.2);
        emit('player', msg("这学期的 URA 结束了:去了 {1} 次实验室,{2} 很满意", P.ura.sessions, P.ura.prof), s.id);
      } else emit('player', msg("这学期的 URA 只去了 {1} 次实验室,没攒下什么研究经历", P.ura.sessions), s.id);
      P.ura = null;
    }
    P.uraOffer = null;
  }
  /** End of a work term: a research co-op builds research experience and a professor who knows you. */
  function pathWorkEnd(s, h) {
    if (!h.research) return;
    const P = pathOf(s), k = RATINGS.indexOf(h.rating);
    P.research = clamp01(P.research + (k <= 1 ? 0.22 : 0.15) * (1 - P.research));
    meet(s, h.prof, h.role, 0.45 + 0.1 * (4 - k) / 4);
  }

  /** Where a graduate goes next. Players get what they chose and earned; others a modelled result. */
  function settleOutcome(s) {
    if (s.outcome) return;
    if (s.isPlayer) {
      const P = pathOf(s);
      let o = P.accepted;
      if (!o) {
        const job = P.offers[0], grad = P.admits.slice().sort((a, b) => GRAD_PROGS.findIndex((x) => x.key === b.key) - GRAD_PROGS.findIndex((x) => x.key === a.key))[0];
        if (grad && (P.aim === 'grad' || !job)) o = { type: 'grad', where: grad.name };
        else if (job) o = { type: 'job', where: `${job.employer} · ${job.role}` };
      }
      s.outcome = o || { type: 'search', where: P.aim === 'grad' ? msg("先工作一年,再申研究生") : msg("毕业旅行,慢慢找下一份工作") };
      P.outcome = s.outcome;
      const word = s.outcome.type === 'job' ? msg("入职 {1}", s.outcome.where) : s.outcome.type === 'grad' ? msg("去读 {1}", s.outcome.where) : s.outcome.where;
      emit('player', msg("🎓 你毕业了!下一站:{1}", word), s.id);
      return;
    }
    const prog = PROGRAMS[s.program];
    const g = s.cumAvg == null ? 0.5 : clamp01((s.cumAvg - 70) / 20);
    const research = clamp01(0.1 + 0.6 * (s.traits.ability - 0.6) + 0.5 * pr());
    const wantGrad = pr() < (prog.coop ? 0.1 : 0.25) + 0.45 * research * (0.5 + g);
    if (wantGrad && pr() < clamp(0.2 + 1.3 * (0.35 * g + 0.35 * research + 0.3 * research - 0.42), 0.05, 0.9)) {
      s.outcome = { type: 'grad', where: prPick(GRAD_PROGS).name };
      return;
    }
    const credits = Math.min(1, s.coop.credits / 5);
    if (pr() < clamp(0.35 + 0.35 * credits + 0.3 * (s.traits.ability - 0.6) + 0.15 * g, 0.2, 0.95)) {
      s.outcome = { type: 'job', where: randomEmployerQuiet(s) };
    } else s.outcome = { type: 'search', where: msg("还在找") };
  }
  function randomEmployerQuiet(s) { const sectors = PROGRAM_SECTOR[s.program] || ['tech']; return prPick(EMPLOYERS[prPick(sectors)]); }

  /** What the player's path looks like right now (for the panel). */
  life.path = () => {
    const p = life.player;
    if (!p) return null;
    const P = pathOf(p), c = life.cal, lw = c.lectureWeek;
    const study = p.status === 'study', fy = study && finalYear(p);
    const ftOpen = fy && P.aim !== 'grad' && !P.accepted && c.phase === 'lectures' && lw >= 2 && lw <= 8;
    const gradOpen = study && p.level === '4A' && P.aim !== 'job' && !P.accepted && c.phase === 'lectures' && lw >= 2;
    return {
      research: P.research, letters: letters(p), uraTerms: P.uraTerms,
      profs: Object.entries(P.profs).map(([name, x]) => ({ name, rel: x.rel, course: x.course, visits: x.visits })).sort((a, b) => b.rel - a.rel),
      ura: P.ura, uraOffer: P.uraOffer, finalYear: fy, aim: P.aim, aims: AIM,
      ftOpen, ft: ftOpen ? ftBoard(p.program).map((j) => ({ ...j, status: (P.ft.find((a) => a.id === j.id) || {}).status || null })) : [],
      ftApplied: P.ft.slice(), offers: P.offers.slice(), gradOpen, gradProgs: GRAD_PROGS.map((d) => ({ ...d, status: (P.grad.find((a) => a.key === d.key) || {}).status || null })),
      admits: P.admits.slice(), accepted: P.accepted, outcome: P.outcome, officeOpen: study && c.phase === 'lectures' && c.dow >= 1 && c.dow <= 5 && c.minutes >= 600 && c.minutes < 1020,
    };
  };
  /** The player's path choices. kind: ura (true/false) · aim (job/grad/both) · ft (posting id) · grad (program key) · accept ('job:<id>' / 'grad:<key>'). */
  life.playerPath = (kind, arg) => {
    const p = life.player;
    if (!p) return false;
    const P = pathOf(p), info = life.path();
    let ok = false;
    if (kind === 'ura' && P.uraOffer) {
      if (arg) { P.ura = { prof: P.uraOffer.prof, area: P.uraOffer.area, term: T.id, sessions: 0 }; emit('player', msg("开始在 {1} 的{2}实验室做 URA。有空就去「实验室」", P.ura.prof, P.ura.area), p.id); }
      else emit('player', msg("婉拒了 {1} 的 URA 邀请", P.uraOffer.prof), p.id);
      P.uraOffer = null; ok = true;
    } else if (kind === 'aim' && AIM[arg] && info.finalYear && !P.accepted) {
      P.aim = arg; ok = true;
      emit('player', msg("毕业去向:{1}", AIM[arg]), p.id);
    } else if (kind === 'ft' && info.ftOpen && !P.ft.some((a) => a.id === arg)) {
      const j = ftBoard(p.program).find((x) => x.id === arg);
      if (j) { P.ft.push({ ...j, term: T.id, status: 'applied' }); p.stress = clamp01(p.stress + 0.01); emit('player', msg("已投递全职:{1} · {2}", j.employer, j.role), p.id); ok = true; }
    } else if (kind === 'grad' && info.gradOpen && !P.grad.some((a) => a.key === arg)) {
      const d = GRAD_PROGS.find((x) => x.key === arg);
      if (d) { P.grad.push({ key: d.key, status: 'applied' }); emit('player', msg("已申请:{1}(推荐信 {2}/3)", d.name, letters(p)), p.id); ok = true; }
    } else if (kind === 'accept' && !P.accepted && typeof arg === 'string') {
      const [t, id] = arg.split(':');
      const o = t === 'job' ? P.offers.find((x) => String(x.id) === id) : P.admits.find((x) => x.key === id);
      if (o) {
        P.accepted = t === 'job' ? { type: 'job', where: `${o.employer} · ${o.role}` } : { type: 'grad', where: o.name };
        emit('player', msg("决定了:{1}。毕业后出发!", t === 'job' ? msg("接受 ") + o.employer + msg(" 的 offer") : msg("去读 ") + o.name), p.id);
        ok = true;
      }
    }
    flush();
    return ok;
  };

  // ---------------------------------------------------------------- the player's life: money, health, friends
  // Watched from the outside only: nothing here changes what anyone does, and it draws from its own random
  // stream, so the rest of the model (and old saves) stay exactly as they were. All amounts are simulated.
  const fr = mulberry32((seed ^ 0x2f6e1d37) >>> 0);
  const MONEY = { start: 3000, tuition: 7000, rentStudy: 170, rentCoop: 260, groceries: 60, meal: 13, outing: 15, summerHourly: 17.6 };
  // per study term, rough domestic fee levels by kind of program (simulated, not the university's fee schedule)
  const TUITION = { cs: 8000, se: 8000, ece: 8000, me: 8000, afm: 6000, math: 4000, bio: 4000, psych: 4000 };
  const FRIEND = 0.5, GOOD_FRIEND = 0.9;
  function lifeOf(p) {
    return (p._life ||= {
      money: MONEY.start, ledger: { tuition: 0, rent: 0, food: 0, fun: 0, wages: 0 }, paid: null, hourly: 0,
      health: 80, low: false, gymDays: [], day: {}, meals: 0, gym: false, stressSum: 0, stressN: 0, lastAct: null,
      fr: {}, made: {},
    });
  }
  function spend(L, k, v) { L.money -= v; L.ledger[k] += v; }
  const gone = (s) => !s || s.status === 'graduated' || s.status === 'withdrawn';
  /** Classmates: same program and level first, then anyone in the program. */
  function classmates(p) {
    let c = studying.filter((s) => s !== p && s.program === p.program && s.level === p.level);
    if (!c.length) c = studying.filter((s) => s !== p && s.program === p.program);
    return c;
  }
  function closer(p, L, s, v) {
    const before = L.fr[s.id] || 0, now = Math.min(1.2, before + v);
    L.fr[s.id] = now;
    if (before < FRIEND && now >= FRIEND && !L.made[s.id]) { L.made[s.id] = 1; emit('player', msg("和 {1} 成了朋友", s.name), p.id); }
    else if (before < GOOD_FRIEND && now >= GOOD_FRIEND && L.made[s.id] === 1) { L.made[s.id] = 2; emit('player', msg("{1} 现在是你的好朋友了", s.name), p.id); }
  }
  const idsAbove = (L, min) => Object.keys(L.fr).filter((id) => L.fr[id] >= min).map(Number);
  function meetSomeone(p, L, n, v) {
    const pool = classmates(p);
    if (!pool.length) return;
    // you mostly go out with people you already know, the closer the likelier
    const known = idsAbove(L, 0.15).map((id) => students[id - 1]).filter((s) => !gone(s));
    const total = known.reduce((a, s) => a + L.fr[s.id] ** 3, 0);
    for (let k = 0; k < n; k++) {
      let s = null;
      if (known.length && fr() < 0.7) {
        let r = fr() * total;
        for (const q of known) { r -= L.fr[q.id] ** 3; if (r <= 0) { s = q; break; } }
        s ||= known[known.length - 1];
      } else s = pool[(fr() * pool.length) | 0];
      closer(p, L, s, v);
    }
  }
  function onActStart(p, L, a) {
    const out = p.loc && p.loc !== p.home;
    if (a === 'eat') {
      L.meals++;
      if (out) {
        if (!L.ateOut) { L.ateOut = true; spend(L, 'food', MONEY.meal); } // one bought meal a day
        const f = idsAbove(L, FRIEND).map((id) => students[id - 1]).filter((s) => s && s.status === 'study');
        if (f.length && fr() < 0.3) closer(p, L, f[(fr() * f.length) | 0], 0.06);
      }
    } else if (a === 'social' && p.actText !== msg("课间休息")) {
      if (L.wentOut) return; // one outing a day counts, for money and for friends
      L.wentOut = true;
      if (out) spend(L, 'fun', MONEY.outing);
      meetSomeone(p, L, 2, 0.07 * (0.6 + 0.8 * p.traits.social));
    } else if (a === 'class') {
      if (!L.metInClass && fr() < 0.15) { L.metInClass = true; meetSomeone(p, L, 1, 0.03); }
    } else if (a === 'gym') L.gym = true;
  }
  /** Every ten minutes: what the player is doing. */
  function lifeTick(p) {
    if (gone(p)) return;
    const L = lifeOf(p);
    const a = p.status === 'study' ? p.act : null;
    if (a) { L.day[a] = (L.day[a] || 0) + 10; L.stressSum += p.stress; L.stressN++; }
    if (a !== L.lastAct) { if (a) onActStart(p, L, a); L.lastAct = a; }
  }
  /** Once a day (after the calendar moved on): health, and on Mondays rent, groceries and pay. */
  function lifeDay() {
    const p = life.player;
    if (gone(p)) return;
    const L = lifeOf(p);
    if (p.status === 'study' && L.paid !== T.id) {
      const fee = TUITION[p.program] || MONEY.tuition;
      L.paid = T.id; spend(L, 'tuition', fee);
      emit('player', msg("交了 {1} 的学费 ${2}(模拟数字)", T.name, fee.toLocaleString('en-US')), p.id);
    }
    if (tDow === 1) {
      if (p.status === 'study') { spend(L, 'rent', MONEY.rentStudy); spend(L, 'food', MONEY.groceries); }
      else if (p.status === 'off' && L.paid) {
        // a term off after starting school: home for the summer, a full-time minimum-wage summer job
        const net = Math.round(MONEY.summerHourly * 40 * 0.88);
        L.money += net; L.ledger.wages += net;
      } else if (p.status === 'coop') {
        spend(L, 'rent', MONEY.rentCoop); spend(L, 'food', MONEY.groceries);
        const j = p.coop.job;
        if (j) {
          const pay = payOf(j, p.program, p.coop.credits);
          L.hourly = pay.hourly; L.currency = pay.currency;
          const net = Math.round(L.hourly * (pay.currency === 'USD' ? USD : 1) * 37.5 * 0.85);
          L.money += net; L.ledger.wages += net;
        }
      }
      for (const id in L.fr) L.fr[id] *= 0.95;
    }
    // health drifts toward what yesterday looked like
    let target;
    if (p.status === 'study') {
      L.gymDays.push(L.gym ? 1 : 0); if (L.gymDays.length > 7) L.gymDays.shift();
      const gymWeek = L.gymDays.reduce((a, b) => a + b, 0), stress = L.stressN ? L.stressSum / L.stressN : p.stress;
      target = 40 + 25 * Math.min(1, (L.day.sleep || 0) / 450) + 15 * Math.min(1, gymWeek / 3) + 10 * Math.min(1, L.meals / 2) - 25 * stress;
    } else target = p.status === 'coop' ? 72 : 75;
    const before = L.health;
    L.health = clamp(L.health + (target - L.health) * 0.1, 0, 100);
    if (before >= 50 && L.health < 50) emit('player', msg("最近有点累:健康值掉到 50 以下。多睡一会儿,去 PAC 动一动,按时吃饭"), p.id);
    else if (L.low && before < 80 && L.health >= 80) emit('player', msg("状态回来了:健康值回到 80 以上"), p.id);
    L.low = L.health < 50 || (L.low && L.health < 80);
    L.day = {}; L.meals = 0; L.gym = false; L.stressSum = 0; L.stressN = 0; L.ateOut = false; L.wentOut = false; L.metInClass = false;
  }
  /** The player's money, health and friends right now (they stop changing at graduation). */
  life.lifeStats = () => {
    const p = life.player;
    if (!p) return null;
    const L = lifeOf(p);
    const friends = idsAbove(L, FRIEND).map((id) => {
      const s = students[id - 1];
      return {
        id: s.id, name: s.name, program: s.program, programZh: PROGRAMS[s.program].zh, level: s.level, status: s.status,
        outcome: s.outcome || null, closeness: L.fr[id], good: L.fr[id] >= GOOD_FRIEND,
      };
    }).sort((a, b) => b.closeness - a.closeness);
    return {
      money: Math.round(L.money), start: MONEY.start, ledger: { ...L.ledger }, hourly: L.hourly, currency: L.currency || 'CAD', health: Math.round(L.health),
      friends, friendCount: friends.length, goodCount: friends.filter((f) => f.good).length,
    };
  };

  // ---------------------------------------------------------------- player API

  life.join = (o = {}) => {
    const key = PROGRAMS[o.program] ? o.program : 'cs';
    const prog = PROGRAMS[key];
    const old = life.player;
    if (old) { old.isPlayer = false; old.auto = true; old.manual = null; old._cmd = null; }
    const p = makeStudent(key, T.year);
    usedNames.delete(p.name);
    p.name = o.name ? String(o.name) : msg("你");
    p.isPlayer = true; p._sample = false;
    p.traits = { ability: 0.6, diligence: 0.6, social: 0.5, ...(o.traits || {}) };
    p.coop.apps = [];
    life.player = p;
    active.push(p);
    const wi = weekInfo(T, curT);
    if (wi.phase === 'lectures' || wi.phase === 'reading') {
      p.status = 'study'; p.level = '1A'; p._pi = 0;
      studying.push(p);
      assignHome(p);
      const defs = assignCourses(p);
      const g = enrol(p, defs);
      if ([...g.courses.values()].some((e) => !e.secs)) {
        // No 1A class of this program runs this term: open sections just for the newcomer.
        const fresh = { ...g, courses: new Map([...g.courses].filter(([, e]) => !e.secs)), byDow: g.byDow, exams: g.exams };
        scheduleGroup(fresh);
      }
      // Catch up on what has been taught so far this term.
      const frac = clamp01((wi.lectureWeek ? wi.lectureWeek - 1 : 6) / 12);
      for (const c of p.courses) {
        c.covered = frac; c.knowledge = frac * (0.45 + 0.3 * p.traits.ability);
        c.held = Math.round(frac * 36); c.attended = Math.round(c.held * 0.8);
        if (frac >= 0.5) c.midterm = Math.round(mark(p, c, c.knowledge / c.covered));
      }
      p._seek = false; p._stay = true; p._last = curT;
      p.away = false; p.loc = p.home; p.act = 'home'; p.actText = msg("刚到宿舍"); p._re = RATE.home[0]; p._rs = RATE.home[1];
      const keepHeld = weekHeld; // planDay counts today's classes again for the newcomer only
      planDay(p, tDay0);
      weekHeld = keepHeld;
      p._next = curT;
      stats.enrolled++; stats.newStudents++;
      emit('player', msg("{1} 加入 {2} 1A({3}),住在 {4}:{5}", p.name, prog.zh, T.name, p.home, p.courses.map((c) => c.code).join(EN?', ':'、')), p.id);
    } else {
      p.status = 'off'; p._pi = -1; p._force = true; p.away = true; p.loc = null; p.act = 'away'; p.actText = msg("等待开学");
      emit('player', msg("{1} 已录取 {2},下学期开学入读 1A", p.name, prog.zh), p.id);
    }
    flush();
    return p;
  };

  // Bind classmates to real peers on the first reply. Opening the inbox
  // cannot change the simulation or consume a random number.
  life.contacts=()=>{
    const p=life.player;
    if(!p)return [];
    const ties=p._contacts, known=p._life?.fr||{};
    let ids=ties?.ids;
    if(!ids){
      if(gone(p))return [];
      const pool=classmates(p);
      const peers=pool.length>=2?pool:studying.filter(s=>s!==p);
      ids=peers.sort((a,b)=>(known[b.id]||0)-(known[a.id]||0)||a.id-b.id).slice(0,2).map(s=>s.id);
    }
    // Preserve the original two bindings, even for a tiny class.
    if(!ties&&ids.length<threads.length){
      const extra=studying.filter(s=>s!==p&&!ids.includes(s.id))
        .sort((a,b)=>(known[b.id]||0)-(known[a.id]||0)||a.id-b.id);
      ids=ids.concat(extra.slice(0,threads.length-ids.length).map(s=>s.id));
    }
    return ids.map((id,i)=>{
      const npc=students[id-1],key=threads[i],history=ties?.[key]||[],last=history.at(-1);
      const strength=known[id]||0,level=strength>=GOOD_FRIEND?2:strength>=FRIEND?1:0;
      const waiting=last?.term===T.id;
      const chance=key==='ring';
      const event=chance&&!gone(p)?draw(seed,p.program,p.home,T.id):undefined;
      return {id,key,...(chance?{event}:{}),name:npc.name,program:npc.program,level,history,waiting,
        available:!waiting&&(chance||history.length<3)&&!gone(p)&&(history.length>0||p.status==='study'||(i>=2&&!!ties))};
    });
  };
  life.playerReply=(key,answer)=>{
    if(!validReply(key,answer))return false;
    const list=life.contacts(),who=list.find(c=>c.key===key);
    if(!who?.available)return false;
    const p=life.player,ties=p._contacts??={ids:list.map(c=>c.id)};
    ties[key]=[...who.history,{term:T.id,at:life.now,answer,...(key==='ring'?{event:who.event}:{})}];
    closer(p,lifeOf(p),students[who.id-1],answer===0?.58:.28);
    // Spending time together costs energy. A quieter exchange relieves stress.
    if(answer===0)p.energy=clamp01(p.energy-.035);
    else p.stress=clamp01(p.stress-.055);
    return true;
  };

  life.canOuting=id=>{
    const p=life.player;
    return p?.status==='study'&&!['class','interview','exam','midterm'].includes(p.act)
      &&p._outings?.[id]!==Math.floor(life.now/DAY);
  };
  life.playerOuting=(id,n)=>{
    if(!validResult(id,n)||!life.canOuting(id))return false;
    const p=life.player,day=Math.floor(life.now/DAY);
    (p._outings??={})[id]=day;
    if(id==='goose'){
      p.energy=clamp01(p.energy-[.13,.07,.04,.02][n]);
      p.stress=clamp01(p.stress+[.09,-.03,-.08,0][n]);
      life.playerDo('goto','MC');
    }else if(id==='desk'){
      if(n){
        p.energy=clamp01(p.energy+(n===2?.07:.02));
        p.stress=clamp01(p.stress-(n===2?.08:.02));
        life.playerDo('goto','DC');
      }else life.playerDo('home');
    }else if(id==='link'){
      p.energy=clamp01(p.energy-.025*n);
      p.stress=clamp01(p.stress+.018*n-.04);
      life.playerDo('goto','DC');
    }else{
      p.stress=clamp01(p.stress-.013*n);
      if(n>=5)p._sauce={at:(day+1)*DAY+8*HOUR,lines:n};
      life.playerDo('eat');
    }
    emit('player',outcome(id,n,EN),p.id);flush();
    return true;
  };

  life.playerDo = (act, arg) => {
    const p = life.player;
    if (!p || p.act==='midterm' || p._iv?.conflict || !MANUAL.has(act)) return false;
    if (p.status !== 'study') {
      emit('player', p.status === 'coop' ? msg("实习学期中,不在校园") : msg("现在不在学习学期,无法行动"), p.id);
      flush();
      return false;
    }
    p._cmd = { act, arg };
    p.manual = { act, until: act === 'goto' && !p.auto ? null : life.now + HOUR, arg: arg == null ? null : arg };
    if (p.act !== 'travel') {
      // act on it now, at the exact moment of the click; mid-walk it waits until the player arrives
      const t = life.now;
      curT = t; tMin = (t - tDay0) / MIN;
      settle(p, t);
      startManual(p, t);
      flush();
    }
    return true;
  };

  // A question answered in class. The UI owns the questions; the model only hears whether it was right.
  life.playerQuiz = (correct) => {
    const p = life.player;
    if (!p || p.act !== 'class' || p._ci < 0 || (p._qn || 0) >= 3) return false;
    const c = p.courses[p._ci];
    p._qn = (p._qn || 0) + 1;
    c.quizzes = (c.quizzes || 0) + 1;
    if (correct) { c.quizRight = (c.quizRight || 0) + 1; p.stress = clamp01(p.stress - 0.01); }
    c.knowledge = Math.min(c.covered, c.knowledge + (correct ? 0.015 : 0.004));
    return true;
  };

  // The co-op job board: fictional postings for the player's program, drawn from their own random
  // stream so that looking at the board never changes what happens to anyone else.
  const boards = new Map();
  const LEVELS = [[0.4, msg("适合低年级")], [0.7, msg("中等竞争")], [2, msg("竞争激烈")]];
  function board(prog) {
    const key = T.n + ':' + prog;
    let list = boards.get(key);
    if (list) return list;
    let h = (seed ^ 0x9e3779b9) >>> 0;
    for (const ch of key) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    const r = mulberry32(h), from = (arr) => arr[(r() * arr.length) | 0];
    const sectors = PROGRAM_SECTOR[prog] || ['tech'], roles = ROLES[prog] || ROLES.cs;
    list = [];
    const seen = new Set();
    for (let i = 0; i < 18; i++) {
      let employer = '', role = '';
      for (let tries = 0; tries < 20; tries++) { employer = from(EMPLOYERS[from(sectors)]); role = from(roles); if (!seen.has(employer + role)) break; }
      seen.add(employer + role);
      const diff = Math.round((0.12 + 0.82 * r()) * 100) / 100;
      list.push({
        id: T.n * 100 + i, round: i < 12 ? 1 : 2, employer, role, city: from(CITIES), diff,
        level: LEVELS.find((l) => diff < l[0])[1], openings: 1 + ((r() * 3) | 0), applicants: 20 + ((r() * 60 * (0.5 + diff)) | 0),
      });
    }
    // two research co-ops in a campus lab, for anyone curious about research
    for (let i = 18; i < 20; i++) {
      const area = from(URA_AREAS[prog] || URA_AREAS.cs), prof = `Prof. ${String.fromCharCode(65 + ((r() * 26) | 0))}. ${from(STAFF_SURNAMES)}`;
      list.push({
        id: T.n * 100 + i, round: i === 18 ? 1 : 2, employer: msg("校内 {1}实验室", area), role: msg("本科研究助理 · {1}", prof), city: 'Waterloo',
        diff: 0.45, level: msg("中等竞争"), openings: 1, applicants: 25 + ((r() * 30) | 0), research: true, prof,
      });
    }
    boards.set(key, list);
    if (boards.size > 4) boards.delete(boards.keys().next().value);
    return list;
  }
  // A supplemental posting, separate from the seeded board. Existing job IDs,
  // random draws, interviews and blind applications remain unchanged.
  function valleyJob(program,round){
    const first=round===1,roles=ROLES[program]||ROLES.cs;
    return {id:T.n*100+(first?20:21),round,employer:first?'Foothill Circuits':'Fogline Systems',
      role:roles[(T.n+round)%roles.length],city:first?'Palo Alto':'San Francisco',
      diff:first ? .78 : .62,level:msg(first?'竞争激烈':'中等竞争'),openings:first?2:1,applicants:first?86:49};
  }
  /** Postings the player can act on right now, each with the state of their own application. */
  life.jobs = () => {
    const p = life.player;
    if (!p || p.status !== 'study' || !p._seek) return { round: 0, open: false, list: [] };
    const st = p.coop.stage, round = st === 'continuous' ? 2 : 1;
    const list = board(p.program).filter((j) => j.round === round).map((j) => {
      const a = p.coop.apps.find((x) => x.id === j.id);
      return { ...j, status: a ? a.status : null };
    });
    const valley=valleyJob(p.program,round);
    valley.status=p.coop.apps.find(x=>x.id===valley.id)?.status||null;
    return { round, open: st === 'applying' || st === 'continuous', list, valley };
  };
  life.playerApply = (jobId) => {
    const p = life.player;
    if (!p || p.status !== 'study' || !p._seek) return false;
    const st = p.coop.stage, round = st === 'applying' ? 1 : st === 'continuous' ? 2 : 0;
    const j = round ? [...board(p.program),valleyJob(p.program,round)].find((x) => x.id === jobId && x.round === round) : null;
    if (!j || p.coop.apps.some((a) => a.id === jobId)) return false;
    p.coop.apps.push({ id: j.id, round, employer: j.employer, role: j.role, city: j.city, diff: j.diff, status: 'applied', research: !!j.research, prof: j.prof });
    p.coop.applications++;
    p.energy = clamp01(p.energy - 0.015); p.stress = clamp01(p.stress + 0.01);
    if (round === 2) p._boost = Math.min(0.2, p._boost + 0.025);
    emit('player', msg("已投递 {1} · {2}({3})", j.employer, j.role, j.city), p.id);
    flush();
    return true;
  };
  /** Every co-op interview the player has this term, in time order. */
  life.interviews = () => {
    const p = life.player;
    if (!p) return [];
    return p._ivs.filter(iv=>!iv.withdrawn).map((iv) => ({ day: dateText(iv.day0), start: iv.start, end: iv.end, employer: iv.employer, role: iv.app ? iv.app.role : null, done: iv.done, score: iv.score, missed: !iv.done && iv.day0 + iv.end * MIN < life.now }))
      .sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.start - y.start));
  };
  /** The interview the player is sitting in right now, or null. */
  life.interviewNow = () => {
    const p = life.player, iv = p && p.act === 'interview' ? p._iv : null;
    return iv ? { employer: iv.employer, role: iv.app ? iv.app.role : null, city: iv.app ? iv.app.city : null, start: iv.start, end: iv.end, answered: iv.score != null } : null;
  };
  /** How the player's answers went, 0 (poor) to 1 (excellent). Counts for the interview in progress or just finished. */
  life.playerInterview = (score) => {
    const p = life.player, iv = p && (p._iv || p._ivLast);
    if (!iv || iv.score != null || !Number.isFinite(score)) return false;
    iv.score = clamp01(score);
    pathOf(p).ivs.push(iv.score);
    emit('player', msg("{1} 面试表现:{2}", iv.employer, iv.score >= 0.8 ? msg("很出色") : iv.score >= 0.55 ? msg("不错") : iv.score >= 0.3 ? msg("一般") : msg("不太理想")), p.id);
    flush();
    return true;
  };

  // ---------------------------------------------------------------- boot

  const n0 = termOf(startMs);
  T = termInfo(n0);
  t0 = T.start; curT = t0; life.now = t0;
  seedPopulation(n0);
  active = students.slice();
  startTerm(n0, true);
  tick(t0);
  nextTick = t0 + TICK; nextMin = t0 + MIN;
  life.advance((startMs - t0) / 1000); // simulate from the start of the term up to the requested start
  if (life.now !== startMs) life.now = startMs;
  return life;
}

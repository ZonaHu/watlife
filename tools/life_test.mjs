// Standalone check of the campus life simulation core: node tools/life_test.mjs
import { performance } from 'node:perf_hooks';
import { createLife, SPEED_WALK } from '../src/life/core.js';
import { PROGRAMS, SEQUENCE_COOP, SEQUENCE_REGULAR } from '../src/life/programs.js';

const DAY = 86400;
const YEARS = 6;
let failures = 0;
function assert(cond, msg) {
  if (cond) return;
  failures++;
  console.error('  ✗ ' + msg);
}
function ok(msg) { console.log('  ✓ ' + msg); }

// A section meets on certain weekdays (or one date for exams) between start and end.
function overlapsInTerm(life) {
  const byStudent = new Map();
  for (const sec of life.sections) {
    for (const id of sec.students) {
      let l = byStudent.get(id); if (!l) byStudent.set(id, (l = []));
      l.push(sec);
    }
  }
  const bad = [];
  for (const [id, list] of byStudent) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if ((a.type === 'EXAM') !== (b.type === 'EXAM')) continue;
        const sameDay = a.type === 'EXAM' ? a.date === b.date : a.days.some((d) => b.days.includes(d));
        if (sameDay && a.start < b.end && b.start < a.end) bad.push(`${id}: ${a.key} × ${b.key}`);
      }
    }
  }
  return bad;
}

function sectionShapeErrors(life) {
  const bad = [];
  const tth = [510, 600, 690, 780, 870, 960];
  for (const s of life.sections) {
    if (!life.places.has(s.building)) bad.push(`${s.key}: unknown building ${s.building}`);
    if (s.type === 'LEC') {
      const mwf = s.days.join() === '1,3,5' && s.end - s.start === 50 && s.start % 60 === 30 && s.start >= 510 && s.start <= 990;
      const tt = s.days.join() === '2,4' && s.end - s.start === 80 && tth.includes(s.start);
      if (!mwf && !tt) bad.push(`${s.key}: odd lecture pattern ${s.days} ${s.start}-${s.end}`);
    } else if (s.type === 'EXAM') {
      if (s.end - s.start !== 150 || ![540, 750, 960].includes(s.start) || !/^\d{4}-\d\d-\d\d$/.test(s.date)) bad.push(`${s.key}: odd exam slot`);
    }
  }
  return bad;
}

function simulate(seed, checked) {
  const life = createLife({ seed });
  const player = life.join({ name: 'Tester', program: 'cs' });
  const out = { life, player, overlap: [], shape: [], place: [], coopAway: [], termMs: [], terms: 0 };
  let lastTerm = '';
  let t0 = performance.now();
  for (let d = 0; d < YEARS * 365; d++) {
    if (life.cal.termId !== lastTerm) {
      if (lastTerm) out.termMs.push(performance.now() - t0);
      t0 = performance.now();
      lastTerm = life.cal.termId; out.terms++;
      if (checked) { out.overlap.push(...overlapsInTerm(life)); out.shape.push(...sectionShapeErrors(life)); }
    }
    life.advance(DAY);
    if (!checked) continue;
    for (const s of life.students) {
      if (s.loc != null && !life.places.has(s.loc)) out.place.push(`${s.id} loc ${s.loc}`);
      if (s.move && (!life.places.has(s.move.from) || !life.places.has(s.move.to))) out.place.push(`${s.id} move ${s.move.from}->${s.move.to}`);
      if (s.act === 'travel' && !s.move) out.place.push(`${s.id} travelling without move`);
      if (s.status === 'coop' && (!s.away || s.loc != null || s.act !== 'work')) out.coopAway.push(`${s.id} on co-op but on campus`);
      if ((s.status === 'graduated' || s.status === 'off') && !s.away) out.coopAway.push(`${s.id} ${s.status} but on campus`);
    }
  }
  return out;
}

const snapshot = (life) => JSON.stringify([
  life.now, life.events.length,
  life.students.map((s) => [s.loc, s.act, s.actText, s.energy, s.stress, s.move && s.move.t1, s.courses.map((c) => c.knowledge)]),
]);

console.log(`campus life core test (SPEED_WALK = ${SPEED_WALK} m/min)\n`);

// ---- 1. six-year run with invariants
console.log(`1. ${YEARS}-year run, seed 1`);
const t1 = performance.now();
const A = simulate(1, true);
const wall = performance.now() - t1;
assert(A.overlap.length === 0, `students with overlapping sections: ${A.overlap.slice(0, 3).join(' | ')}`);
assert(A.shape.length === 0, `malformed sections: ${A.shape.slice(0, 3).join(' | ')}`);
assert(A.place.length === 0, `unknown places in loc/move: ${A.place.slice(0, 3).join(' | ')}`);
assert(A.coopAway.length === 0, `work-term / off / graduated students seen on campus: ${A.coopAway.slice(0, 3).join(' | ')}`);
if (!failures) ok(`${A.terms} terms, ${A.life.students.length} students ever, no timetable conflicts, all locations valid, work terms spent away (${wall.toFixed(0)} ms incl. checks)`);

// ---- 2. first Fall cohort graduates on time
const before = failures;
const life = A.life;
const firstYear = life.students.filter((s) => s.cohort === 2026);
assert(firstYear.length === 8 * 8 + 1, `first cohort should be 64 NPCs + player, got ${firstYear.length}`);
let onTime = 0, delayed = 0;
for (const s of firstYear) {
  const coop = PROGRAMS[s.program].coop;
  const clean = s.transcript.length === 8 && !s.transcript.some((x) => x.standing === '留级重修' || x.standing === '勒令退学');
  if (!clean) { delayed++; continue; }
  const expected = coop ? '2031W' : '2030W'; // 14 co-op terms or 11 regular terms from 2026F
  assert(s.status === 'graduated' && s.gradTerm === expected, `${s.name} (${s.program}) never repeated but is ${s.status} ${s.gradTerm || ''} instead of graduated ${expected}`);
  assert(/^毕业/.test(s.transcript[7].standing), `${s.name} last standing is ${s.transcript[7].standing}`);
  if (coop) assert(s.coop.history.length === s.coop.credits && s.coop.credits <= 6, `${s.name} co-op credits ${s.coop.credits} vs history ${s.coop.history.length}`);
  onTime++;
}
assert(onTime > 40, `expected most of the first cohort to graduate on time, got ${onTime}`);
assert(SEQUENCE_COOP.length === 14 && SEQUENCE_REGULAR.filter((x) => x !== 'OFF').length === 8, 'sequence lengths');
if (failures === before) ok(`first Fall cohort: ${onTime} graduated on time (co-op 2031W, regular 2030W), ${delayed} delayed by a repeat/make-up/withdrawal`);

// ---- 3. determinism
const B = simulate(1, false), C = simulate(2, false);
const ha = JSON.stringify(A.life.history), hb = JSON.stringify(B.life.history), hc = JSON.stringify(C.life.history);
assert(ha === hb, 'same seed must give identical history');
assert(ha !== hc, 'different seed should give a different history');
assert(JSON.stringify(A.life.events) === JSON.stringify(B.life.events), 'same seed must give identical events');
if (ha === hb && ha !== hc) ok('deterministic: seed 1 twice is identical, seed 2 differs');

// ---- 4. chunked advance
{
  const mk = () => { const l = createLife({ seed: 1 }); l.join({ name: 'Tester', program: 'cs' }); l.advance(3.4 * DAY); return l; };
  const a = mk(), b = mk();
  for (let i = 0; i < 1000; i++) a.advance(0.016);
  b.advance(16);
  assert(a.now === b.now, `advance(0.016)x1000 now ${a.now} != advance(16) now ${b.now}`);
  assert(snapshot(a) === snapshot(b), 'advance(0.016)x1000 state differs from advance(16)');
  for (let i = 0; i < 4800; i++) a.advance(37.5);
  b.advance(180000);
  assert(a.now === b.now && snapshot(a) === snapshot(b), 'advance(37.5)x4800 state differs from advance(180000)');
  if (a.now === b.now && snapshot(a) === snapshot(b)) ok('advance(0.016) x1000 equals advance(16); 4800 small steps equal one 50-hour step');
}

// ---- 5. player controls
{
  const before5 = failures;
  const l = createLife({ seed: 3 });
  const p = l.join({ name: 'Tester', program: 'se' });
  assert(l.player === p && p.isPlayer && p.level === '1A' && p.status === 'study' && p.courses.length === 5, 'join creates a 1A player');
  p.auto = false;
  l.advance(2 * 3600); // 09:00 Monday
  const here = p.loc;
  assert(here != null && p.act !== 'travel', 'manual-mode player stays put');
  assert(l.playerDo('goto', 'SLC') === true, 'goto accepted');
  l.advance(3600);
  assert(p.loc === 'SLC' && p.actText === '在 SLC' && p.act === 'social', `goto SLC: at ${p.loc}, ${p.act} / ${p.actText}`);
  l.advance(3 * 3600);
  assert(p.loc === 'SLC', 'manual-mode goto waits indefinitely');
  // audit a section the player is not enrolled in
  let audited = false;
  for (let i = 0; i < 60 && !audited; i++) {
    const sec = l.sectionsNow().find((x) => !x.students.includes(p.id) && x.end - l.cal.minutes >= 40);
    if (sec) {
      const att = p.courses.map((c) => c.attended).join();
      assert(l.playerDo('class', sec.id) === true, 'audit accepted');
      l.advance(20 * 60);
      audited = p.actText === '旁听 ' + sec.course || p.act === 'travel';
      assert(audited, `auditing ${sec.course}: ${p.act} / ${p.actText}`);
      assert(p.courses.map((c) => c.attended).join() === att, 'auditing gives no attendance credit');
    } else l.advance(600);
  }
  assert(audited, 'found a section to audit');
  // attend an own class, then study
  p.auto = false;
  let attended = false;
  for (let i = 0; i < 6 * 24 * 3 && !attended; i++) {
    const item = l.todayFor(p).find((x) => x.start - l.cal.minutes <= 30 && x.start - l.cal.minutes > 0);
    if (item) {
      assert(l.playerDo('class', item.sectionId) === true, 'own class accepted');
      l.advance((item.end - l.cal.minutes + 10) * 60);
      const c = p.courses.find((x) => x.code === item.course);
      attended = c.attended > 0 && c.knowledge > 0;
      assert(attended, `attending ${item.course} gives credit (attended ${c.attended}, knowledge ${c.knowledge})`);
    } else l.advance(600);
  }
  assert(attended, 'found an own class to attend');
  const list = l.todayFor(p);
  assert(list.every((x, i) => i === 0 || list[i - 1].start <= x.start), 'todayFor is sorted');
  assert(l.sections.every((x) => Number.isInteger(x.id)) && new Set(l.sections.map((x) => x.id)).size === l.sections.length, 'section ids are unique integers');
  const code = p.courses[0].code, k0 = p.courses.reduce((a, c) => a + c.knowledge, 0);
  l.playerDo('study', code);
  l.advance(600);
  assert(p.act === 'study' || p.act === 'travel', `study command: ${p.act}`);
  l.advance(2 * 3600);
  assert(p.manual === null, 'manual act ends on its own');
  assert(p.courses.reduce((a, c) => a + c.knowledge, 0) >= k0, 'studying does not lose knowledge');
  p.auto = true;
  l.advance(30 * DAY);
  const c = l.counts();
  assert(c.onCampus + c.away + c.coop === l.students.filter((s) => s.status !== 'graduated' && s.status !== 'withdrawn').length, 'counts() add up');
  assert(p.courses.some((x) => x.attended > 3), 'autopilot player goes to class');
  if (failures === before5) ok('player: join, goto, auditing, attending, studying, autopilot');
}

// ---- 6. performance
{
  const l = createLife({ seed: 1 });
  l.join({ name: 'Tester', program: 'cs' });
  l.advance(120 * DAY); // warm up the JIT on one whole term
  const times = [];
  for (let k = 0; k < 3; k++) {
    const id = l.cal.termId, t = performance.now();
    let days = 0;
    while (l.cal.termId === id) { l.advance(DAY); days++; }
    times.push({ id, ms: performance.now() - t, n: l.history.length ? l.history[l.history.length - 1].enrolled + l.history[l.history.length - 1].onCoop : 0, days });
  }
  // Median of three runs: one run slowed by a busy machine does not fail,
  // but a real slowdown slows every run and still fails.
  const median = times.map((x) => x.ms).sort((a, b) => a - b)[1];
  assert(median < 400, `one term must simulate in < 400 ms, median was ${median.toFixed(0)} ms`);
  const cold = Math.max(...A.termMs);
  if (median < 400) ok(`one full term: ${times.map((x) => `${x.id} ${x.ms.toFixed(0)} ms`).join(', ')} (slowest term in the checked run: ${cold.toFixed(0)} ms)`);
}

// ---- report
const pad = (v, n) => String(v).padStart(n);
console.log('\nterm    enrolled onCoop sought/matched   avg failed repeats grads  new');
for (const h of life.history) {
  console.log(`${h.termId.padEnd(7)} ${pad(h.enrolled, 8)} ${pad(h.onCoop, 6)} ${pad(h.sought + '/' + h.matched, 14)} ${pad(h.avg.toFixed(1), 5)} ${pad(h.failedCourses, 6)} ${pad(h.repeats, 7)} ${pad(h.graduated, 5)} ${pad(h.newStudents, 4)}`);
}
const tot = life.history.reduce((a, h) => ({ s: a.s + h.sought, m: a.m + h.matched }), { s: 0, m: 0 });
const st = life.students.reduce((a, s) => { a[s.status] = (a[s.status] || 0) + 1; return a; }, {});
console.log(`\nco-op placement overall: ${tot.m}/${tot.s} (${((100 * tot.m) / tot.s).toFixed(1)}%) · statuses: ${JSON.stringify(st)}`);
console.log(`player: ${life.player.name} ${life.player.program} ${life.player.status} ${life.player.level} cumAvg ${life.player.cumAvg} credits ${life.player.coop.credits}`);
console.log('\nlast 15 events:');
for (const e of life.events.slice(-15)) console.log(`  ${new Date(e.t).toISOString().slice(0, 16).replace('T', ' ')} [${e.type}] ${e.text}`);

if (failures) { console.error(`\nFAILED: ${failures} assertion(s)`); process.exit(1); }
console.log('\nALL PASSED');

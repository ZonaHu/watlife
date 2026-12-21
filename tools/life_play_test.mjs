// Checks the playable parts of the life model: in-class questions, the job board and interview answers.
// node tools/life_play_test.mjs
import { createLife } from '../src/life/core.js';

const assert = (ok, msg) => { if (!ok) { console.error('FAIL', msg); process.exitCode = 1; } };
const until = (L, fn, stepS = 600, max = 400000) => { let n = 0; while (!fn() && n++ < max) L.advance(stepS); return n < max; };
const finger = (L) => JSON.stringify([L.now, L.students.map((s) => [s.id, s.status, s.level, s.loc, s.act, s.cumAvg, s.coop.stage, s.coop.job && s.coop.job.employer, (s.courses || []).map((c) => +c.knowledge.toFixed(9))])]);

function play(seed, score, pick = () => true) {
  const L = createLife({ seed });
  const p = L.join({ name: '测试', program: 'cs' });
  const out = { quiz: null, applied: 0, calls: 0, blind: 0, answered: 0, first: false, later: false, fromBoard: false };
  // a question in the first lecture
  assert(until(L, () => p.act === 'class' && p._ci >= 0), 'player reaches a class');
  L.advance(1800);
  const c = p.courses[p._ci], k0 = c.knowledge;
  out.quiz = [L.playerQuiz(true), L.playerQuiz(false), L.playerQuiz(true), L.playerQuiz(true)];
  assert(c.knowledge >= k0 && c.knowledge <= c.covered + 1e-12, 'quiz never lowers knowledge or passes what was taught');
  assert(c.quizzes === 3 && c.quizRight === 2, 'three answers counted, the fourth refused');
  // 1A has no job hunt; 1B does
  assert(L.jobs().round === 0 && !L.playerApply(1), 'no board while not seeking');
  assert(until(L, () => L.cal.termId === '2027W' && p.coop.stage === 'applying', 3600), 'applying opens in 1B');
  p.auto = false; // no blind applications from the autopilot
  const J = L.jobs();
  assert(J.open && J.round === 1 && J.list.length === 13 && J.list.filter((j) => j.research).length === 1, 'twelve first-round postings plus one research co-op');
  for (const j of J.list) if (pick(j)) { assert(L.playerApply(j.id), 'apply works'); out.applied++; }
  assert(!L.playerApply(J.list.find(pick).id), 'cannot apply twice');
  assert(until(L, () => p.coop.stage !== 'applying', 3600), 'interviews get scheduled');
  p.auto = true; // from here the autopilot walks the player to class and to the interviews
  out.calls = p.coop.apps.filter((a) => a.status === 'interview').length;
  assert(p.coop.apps.every((a) => a.status === 'interview' || a.status === 'declined'), 'every application gets an answer');
  // the autopilot may already have sent a few blind applications on the morning the round opened
  out.blind = p.coop.applications - out.applied;
  const fromBoard = L.interviews().filter((v) => v.role).length;
  assert(fromBoard === out.calls, `one interview per call-back (${fromBoard} vs ${out.calls})`);
  assert(L.interviews().length - fromBoard <= out.blind, 'other interviews only come from blind applications');
  // sit the interviews
  until(L, () => {
    const now = L.interviewNow();
    if (now && !now.answered && score != null) { assert(L.playerInterview(score), 'score accepted'); assert(!L.playerInterview(score), 'only once'); out.answered++; }
    return p.coop.stage !== 'interviewing' && p.coop.stage !== 'ranked';
  });
  out.first = p.coop.stage === 'matched';
  if (out.first) out.fromBoard = p.coop.apps.some((a) => a.status === 'offer' && a.employer === p.coop.job.employer && a.role === p.coop.job.role);
  until(L, () => L.cal.termId !== '2027W', 3600);
  out.later = p.status === 'coop';
  return { out, L };
}

const t0 = Date.now();
const N = 40, tally = { good: 0, bad: 0, none: 0, calls: 0, applied: 0, board: 0, placed: 0 };
for (let seed = 1; seed <= N; seed++) {
  const g = play(seed, 1).out, b = play(seed, 0).out, n = play(seed, null).out;
  tally.good += g.first; tally.bad += b.first; tally.none += n.first;
  tally.calls += g.calls; tally.applied += g.applied; tally.board += g.fromBoard; tally.placed += g.later;
  assert(g.calls === b.calls, 'answers do not change who gets called');
  if (g.first && !g.blind) assert(g.fromBoard, 'a first-round match comes from a posting the player chose');
}
console.log(`applied ${tally.applied / N} per term, call-backs ${(tally.calls / N).toFixed(1)}`);
console.log(`first-round match: answers all best ${tally.good}/${N}, not answered ${tally.none}/${N}, all worst ${tally.bad}/${N}`);
console.log(`on a work term next term (after the continuous round) ${tally.placed}/${N}`);
assert(tally.good > tally.none && tally.none > tally.bad, 'better interviews match more often');

// easy postings call back more often than hard ones
let easy = 0, hard = 0, ne = 0, nh = 0;
for (let seed = 1; seed <= N; seed++) {
  const { L } = play(seed, null);
  for (const a of L.player.coop.apps.filter((x) => x.round === 1)) { if (a.diff < 0.4) { ne++; easy += a.status !== 'declined'; } else if (a.diff > 0.7) { nh++; hard += a.status !== 'declined'; } }
}
console.log(`call-back rate: easy postings ${(100 * easy / ne).toFixed(0)}%, hard postings ${(100 * hard / nh).toFixed(0)}%`);
assert(easy / ne > hard / nh, 'easy postings call back more often');

// an action chosen by hand starts at once and is under way within minutes
{
  const L = createLife({ seed: 5 });
  const p = L.join({ name: '测试', program: 'cs' });
  L.advance(3 * 3600 + 137); // mid-morning, not on a ten-minute boundary
  p.auto = false;
  const before = p.actText;
  assert(L.playerDo('gym'), 'gym accepted');
  assert(p.actText !== before && (p.act === 'travel' || p.act === 'gym'), `the player reacts in the same instant (${p.act} ${p.actText})`);
  const t0 = L.now;
  assert(until(L, () => p.act === 'gym', 20, 400), 'the player reaches the gym');
  const walk = (L.now - t0) / 60000;
  assert(walk < 25, `and starts the workout right on arrival (${walk.toFixed(1)} min after the click)`);
  console.log(`gym: "${before}" -> walking at once -> working out ${walk.toFixed(1)} game minutes later at ${p.loc}`);
  assert(until(L, () => p.act !== 'gym', 60, 200) && p.actText.startsWith('在 '), `afterwards the player waits there with autopilot off (${p.actText})`);
}

// same inputs, same world
assert(finger(play(7, 0.7).L) === finger(play(7, 0.7).L), 'deterministic with player inputs');
// looking at the board changes nothing
{
  const a = createLife({ seed: 3 }), b = createLife({ seed: 3 });
  a.join({ program: 'se' }); b.join({ program: 'se' });
  for (let i = 0; i < 2000; i++) { a.advance(3600); b.advance(3600); b.jobs(); b.interviews(); b.interviewNow(); }
  assert(finger(a) === finger(b), 'reading the board has no side effects');
}
console.log(process.exitCode ? 'FAILED' : `ALL PASSED (${Date.now() - t0} ms)`);

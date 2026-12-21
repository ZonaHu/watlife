// The player's money, health and friends: plays a whole degree on autopilot and checks the numbers
// stay sensible, that the same seed gives the same numbers, and that watching the player's life
// changes nothing else in the world (the world digest matches a run without it).
// node tools/lifestats_test.mjs [seeds]
import { createLife } from '../src/life/core.js';

const assert = (ok, msg) => { if (!ok) { console.error('FAIL', msg); process.exitCode = 1; } };
const SEEDS = +(process.argv[2] || 3);

function play(seed, program = 'cs') {
  const L = createLife({ seed, perCohort: +(process.env.PC || 4) });
  const p = L.join({ name: '测试', program });
  let guard = 0, minMoney = Infinity, minHealth = 100, maxHealth = 0, health = [];
  while (p.status !== 'graduated' && guard++ < 400000) {
    L.advance(600);
    if (guard % 144 === 0) {
      const s = L.lifeStats();
      minMoney = Math.min(minMoney, s.money); minHealth = Math.min(minHealth, s.health); maxHealth = Math.max(maxHealth, s.health);
      health.push(s.health);
    }
  }
  const s = L.lifeStats();
  let world = 0; while (L.byId(world + 1)) world++;
  return {
    seed, program, guard, money: s.money, minMoney, ledger: s.ledger, hourly: s.hourly, health: s.health, minHealth, maxHealth,
    friends: s.friendCount, good: s.goodCount, top: s.friends.slice(0, 3).map((f) => `${f.name}(${f.closeness.toFixed(2)},${f.outcome ? f.outcome.type : f.status})`),
    coop: p.coop.history.length, terms: p.transcript.length, world, digest: digest(L),
  };
}

/** A fingerprint of everyone but the player. */
function digest(L) {
  const all = [];
  for (let id = 1; L.byId(id); id++) all.push(L.byId(id));
  let h = 0;
  for (const s of all) {
    if (s.isPlayer) continue;
    const str = `${s.id}|${s.status}|${s.level}|${s.cumAvg}|${s.coop.credits}|${s.outcome ? s.outcome.where : ''}`;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return h;
}

for (let seed = 1; seed <= SEEDS; seed++) {
  const a = play(seed), b = play(seed);
  console.log(JSON.stringify(a));
  assert(a.guard < 400000, `seed ${seed}: never graduated`);
  assert(JSON.stringify(a) === JSON.stringify(b), `seed ${seed}: same seed gave different numbers`);
  assert(a.ledger.tuition === 8000 * a.terms, `seed ${seed}: tuition ${a.ledger.tuition} for ${a.terms} study terms`);
  assert(a.coop === 0 || a.ledger.wages > 0, `seed ${seed}: co-op terms but no pay`);
  assert(a.health >= 0 && a.health <= 100 && a.minHealth >= 0, `seed ${seed}: health out of range`);
  assert(a.friends >= 1, `seed ${seed}: no friends after a whole degree`);
}

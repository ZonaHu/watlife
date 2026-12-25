// Every Chinese string passed to msg() needs English, and every question must be usable in both languages.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import en from '../src/en.js';
import { QUIZ, TECHNICAL, interviewSet, quizBank } from '../src/life/questions.js';
import { PROGRAMS } from '../src/life/programs.js';

const src = new URL('../src/', import.meta.url);
const slots = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
const problems = [];
let calls = 0;
for (const file of readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js'))) {
  const text = readFileSync(new URL(file, src), 'utf8');
  for (const m of text.matchAll(/\bmsg\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g)) {
    calls++;
    const key = runInNewContext(m[1]);
    if (!/[\u4e00-\u9fff]/.test(key)) continue;
    const where = `src/${file}:${text.slice(0, m.index).split('\n').length}`;
    if (!en[key]) problems.push(`${where} has no English in src/en.js: ${key}`);
    else if (slots(key) !== slots(en[key])) problems.push(`${where} has different placeholders in English: ${key}`);
  }
}
assert.ok(calls > 1000, `expected to find the game's text, found only ${calls} msg() calls`);
assert.deepEqual(problems, [], '\n' + problems.join('\n'));

const seen = new Set();
const check = (item, name) => {
  assert.ok(!seen.has(item.q), `${name}: repeated question: ${item.q}`);
  seen.add(item.q);
  assert.ok(Number.isInteger(item.ok) && item.a[item.ok] !== undefined, `${name}: the answer is not one of the options: ${item.q}`);
  assert.equal(new Set(item.a).size, item.a.length, `${name}: repeated option: ${item.q}`);
  assert.equal(new Set(item.a.map((a) => en[a] ?? a)).size, item.a.length, `${name}: two options read the same in English: ${item.q}`);
  assert.ok(item.why, `${name}: no explanation: ${item.q}`);
};
for (const [subject, bank] of Object.entries(QUIZ)) for (const item of bank) check(item, subject);
// A named MATH course must not fall back to the mixed bank, or MATH 135 would ask about derivatives again.
const mixed = quizBank('MATH 3xx A');
for (const { terms } of Object.values(PROGRAMS)) for (const { code } of Object.values(terms).flat())
  if (/^MATH \d{3}$/.test(code)) assert.notEqual(quizBank(code), mixed, `${code} needs a topic in COURSE in src/life/questions.js`);
assert.equal(quizBank('MATH 135'), QUIZ.PROOF);

// Draw each technical question once as the first pick, without relying on chance.
for (const program of ['bio', 'psych']) {
  const questions = new Set();
  for (let i = 0; i < 5; i++) {
    const interview = interviewSet(program, () => (i + 0.5) / 5);
    assert.equal(interview.length, 5);
    questions.add(interview[1].q);
    for (const { q, a, tip } of [interview[1], interview[3]]) {
      assert.ok(!TECHNICAL.soft.some((item) => item.q === q), `${program} got a software question`);
      assert.equal(a.filter(([, score]) => score === 1).length, 1, q);
      assert.ok(en[q] && en[tip] && a.every(([answer]) => en[answer]), q);
    }
  }
  assert.equal(questions.size, 5, program);
}
console.log(`text: ${calls} msg() calls have English, ${seen.size} class questions checked`);

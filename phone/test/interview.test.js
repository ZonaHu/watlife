import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Interview } from '../src/interview.js';
import { note } from '../src/persona.js';
import { BY_ROLE, questionSet } from '../src/questions.js';

const move = (interview, ...cues) => { interview.open(); cues.forEach(([n, a]) => interview.cue(n, a)); interview.settle(''); };

test('a call goes role, questions, their questions, verdict', () => {
  const i = new Interview({ count: 3, rnd: () => 0 });
  move(i, ['next'], ['role', 'data']);
  assert.equal(i.stage, 'questions');
  assert.equal(i.s.role, 'data');
  assert.ok(BY_ROLE.data.some((q) => q.ask === i.s.set[1].ask));
  move(i, ['next']); move(i, ['next']);
  assert.equal(i.stage, 'questions');
  move(i, ['next']);
  assert.equal(i.stage, 'theirs');
  move(i, ['done']);
  assert.equal(i.stage, 'verdict');
});

test('one follow-up per question, and only one move per reply', () => {
  const i = new Interview({ count: 3, rnd: () => 0 });
  move(i, ['next'], ['role', 'software']);
  assert.ok(i.moves().includes('follow'));
  move(i, ['follow'], ['next'], ['next']);
  assert.equal(i.s.index, 0);
  assert.ok(!i.moves().includes('follow'));
  move(i, ['next']);
  assert.equal(i.s.index, 1);
  assert.ok(i.moves().includes('follow'));
});

test('a reply that forgets its cue still moves the interview if it asked the next question', () => {
  const i = new Interview({ count: 3, rnd: () => 0 });
  move(i, ['next'], ['role', 'software']);
  const { ask } = i.view().next;
  i.open(); i.settle(`Good. ${ask}`);
  assert.equal(i.s.index, 1);
  i.open(); i.settle('Say that again?');
  assert.equal(i.s.index, 1);
});

test('nobody can keep the goose on the line for ever', () => {
  const i = new Interview({ count: 1, rnd: () => 0 });
  move(i, ['next'], ['role', 'product']);
  move(i, ['next']);
  for (let n = 0; n < 6; n += 1) move(i, ['stay']);
  assert.equal(i.stage, 'verdict');
});

test('when time is short, the next move leaves the questions', () => {
  const i = new Interview({ count: 5, rnd: () => 0 });
  move(i, ['next'], ['role', 'finance']);
  assert.deepEqual(i.moves(true), ['next', 'stay']);
  i.open(); i.cue('next', undefined, { late: true });
  assert.equal(i.stage, 'theirs');
});

test('question sets never repeat, for any job and length', () => {
  for (const role of [...Object.keys(BY_ROLE), 'other']) {
    for (let count = 1; count <= 5; count += 1) {
      const asks = questionSet(role, count).map((q) => q.ask).filter(Boolean);
      assert.equal(new Set(asks).size, asks.length);
      assert.equal(questionSet(role, count).length, count);
    }
  }
});

test('notes are complete at every stage', () => {
  const i = new Interview({ count: 3, rnd: () => 0 });
  const check = (options) => { const text = note(i.view(options)); assert.ok(!/undefined|null|\[object/.test(text), text); return text; };
  check();
  move(i, ['next'], ['role', 'other']);
  assert.match(check({ cutOff: 'Tell me who', timesCutOff: 1 }), /All they heard was: "Tell me who"/);
  check({ rambled: true }); check({ late: true });
  move(i, ['next']); check();
  move(i, ['next']); assert.match(check(), /last question/);
  move(i, ['next']); check(); check({ late: true });
});

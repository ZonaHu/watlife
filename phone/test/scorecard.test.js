import assert from 'node:assert/strict';
import { test } from 'node:test';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { CardStore, RawCard, finishCard, sayCode, sayScore } from '../src/scorecard.js';
import { LONG, RAW } from './support/helpers.js';

const transcript = [{ who: 'goose', text: 'I single-handedly saved the company' }, { who: 'caller', text: LONG }];

test('the total is added up here, and only real quotes stay', () => {
  const card = finishCard(RAW, transcript, { role: 'software' });
  assert.equal(card.outOfTen, 8);
  assert.equal(card.verdict, 'hired');
  assert.equal(card.best.quote, RAW.best.quote);
  assert.equal(card.fix.quote, null, 'the goose said that, not the caller');
});

test('verdicts follow the marks', () => {
  const all = (score) => finishCard({ ...RAW, marks: Object.fromEntries(Object.keys(RAW.marks).map((k) => [k, { score, why: '' }])) }, transcript);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => [all(n).outOfTen, all(n).verdict]),
    [[2, 'honk'], [4, 'honk'], [6, 'call back'], [8, 'hired'], [10, 'hired']]);
});

test('the card has a shape the API accepts', () => {
  const { schema } = betaZodOutputFormat(RawCard);
  assert.deepEqual(schema.required, ['marks', 'best', 'fix', 'drill', 'spoken']);
  assert.equal(schema.additionalProperties, false);
  assert.ok(RawCard.safeParse(RAW).success);
  assert.ok(!RawCard.safeParse({ ...RAW, marks: { ...RAW.marks, structure: { score: 6, why: '' } } }).success);
});

test('scores and codes are written the way they should sound', () => {
  assert.equal(sayScore(7.5), 'seven and a half');
  assert.equal(sayScore(10), 'ten');
  assert.equal(sayCode('048291'), '0 4 8, 2 9 1');
});

test('cards disappear when their time is up', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const store = new CardStore({ ttlMs: 1000 });
  const code = store.add({ outOfTen: 8 });
  assert.match(code, /^\d{6}$/);
  assert.equal(store.get(code).outOfTen, 8);
  t.mock.timers.tick(1001);
  assert.equal(store.get(code), null);
});

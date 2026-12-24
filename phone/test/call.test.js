import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { heardPart } from '../src/call.js';
import { LINES } from '../src/persona.js';
import { LONG, Puppet, RAW, settle, startCall } from './support/helpers.js';

beforeEach(() => { mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_800_000_000_000 }); });
const wait = async (ms) => { mock.timers.tick(ms); await settle(); };

/** Get as far as question one. */
async function toQuestions(options) {
  const c = startCall(options);
  await c.says('Software developer');
  await c.brain.last.finish('<next><role:software> Bold. Tell me who you are.');
  return c;
}

/** History must stay something the API will accept, whatever the caller does. */
function assertSound(messages) {
  assert.equal(messages[0].role, 'user');
  messages.forEach((m, i) => {
    assert.ok(m.content.trim(), `message ${i} is empty`);
    if (m.role !== 'system') return;
    assert.equal(messages[i - 1].role, 'user', 'a note follows the caller');
    assert.ok(i === messages.length - 1 || messages[i + 1].role === 'assistant', 'a note is last, or a reply follows');
  });
}

test('words are sent as they are written, and the reply is closed once', async () => {
  const c = startCall();
  await c.says('Software developer');
  c.brain.last.write('<next><role:soft');
  c.brain.last.write('ware> Bold. ');
  c.brain.last.write('Go on.');
  assert.deepEqual(c.sent.map((m) => [m.token, m.last]), [['Bold. ', false], ['Go on.', false]]);
  await c.brain.last.finish();
  assert.deepEqual(c.sent.at(-1), { type: 'text', token: '', last: true });
  assert.equal(c.sent.filter((m) => m.last).length, 1);
  assert.equal(c.call.interview.s.role, 'software');
});

test('cut off: history keeps only what the caller heard', async () => {
  const c = await toQuestions();
  await c.says(LONG);
  await c.brain.last.finish('<next> Nine to two. I like numbers. Now tell me about a bug.');
  await c.interrupts('I like numbers.');
  await c.says('Sorry, can I add something?');
  const { messages } = c.brain.last;
  assertSound(messages);
  assert.equal(messages.at(-3).content, 'Nine to two. I like numbers.');
  assert.match(messages.at(-1).content, /cut you off\. All they heard was: "Nine to two\. I like numbers\."/);
  assert.equal(c.call.interview.s.index, 1, 'the interview has still moved on');
});

test('cut off while still writing: the model is stopped and the stream is closed', async () => {
  const c = await toQuestions();
  await c.says(LONG);
  const first = c.brain.last;
  first.write('<next> Nine to two. ');
  await c.interrupts('Nine');
  assert.ok(first.signal.aborted);
  assert.deepEqual(c.sent.at(-1), { type: 'text', token: '', last: true });
  const count = c.sent.length;
  first.write('More words.');
  assert.equal(c.sent.length, count, 'nothing more is said');
  await c.says('Wait.');
  assertSound(c.brain.last.messages);
});

test('a pause is not the end: the rest of the sentence joins the first half', async () => {
  const c = await toQuestions();
  await c.says('I worked on the build');
  await c.says('and made it four times faster.');
  assert.equal(c.brain.requests.length, 3);
  const { messages } = c.brain.last;
  assertSound(messages);
  assert.equal(messages.at(-2).content, 'I worked on the build and made it four times faster.');
  assert.equal(messages.filter((m) => m.role === 'user').length, 3);
});

test('spoken over before a word was heard: the interview rewinds', async () => {
  const c = await toQuestions();
  await c.says('I worked on the build');
  await c.brain.last.finish('<next> Next question.');
  assert.equal(c.call.interview.s.index, 1);
  await c.interrupts('');
  assert.equal(c.call.interview.s.index, 0);
  await c.says('and I am not finished.');
  assert.equal(c.brain.last.messages.at(-2).content, 'I worked on the build and I am not finished.');
  assertSound(c.brain.last.messages);
});

test('a cough takes the reply back, and he answers anyway', async () => {
  const c = await toQuestions();
  await c.says('I worked on the build.');
  await c.brain.last.finish('<next> Next question.');
  await c.interrupts('');
  const before = c.brain.requests.length;
  await wait(4100);
  assert.equal(c.brain.requests.length, before + 1);
  assert.equal(c.brain.last.messages.at(-2).content, 'I worked on the build.');
});

test('a slow brain is covered by a small noise, which is not part of the record', async () => {
  const c = await toQuestions();
  c.sent.length = 0;
  await c.says(LONG);
  await wait(1600);
  assert.deepEqual(c.sent, [{ type: 'text', token: 'Hm. ', last: false }]);
  c.brain.last.write('<next> Good. ');
  await c.interrupts('Hm.');
  assert.equal(c.call.interview.s.index, 0, 'only the noise was heard, so the reply is taken back');
  assert.deepEqual(c.sent.at(-1), { type: 'text', token: '', last: true });
});

test('silence: two nudges, then he hangs up', async () => {
  const c = startCall();
  await wait(20_000 + 11_000 + 1000);
  assert.ok(c.spoken().includes(LINES.silence[0]));
  await wait(20_000);
  assert.ok(c.spoken().includes(LINES.silence[1]));
  await wait(20_000);
  assert.ok(c.spoken().includes(LINES.gaveUp));
  await wait(10_000);
  assert.equal(c.sent.at(-1).type, 'end');
  assert.ok(c.call.ended);
});

test('silence: he never nags someone who is talking, or when he cannot tell', async () => {
  const talking = await toQuestions();
  talking.talking();
  await wait(60_000);
  assert.ok(!talking.spoken().includes(LINES.silence[0]));
  const cannotTell = await toQuestions();
  await wait(60_000);
  assert.ok(!cannotTell.spoken().includes(LINES.silence[0]));
});

test('eighty seconds without a full stop earns a honk', async () => {
  const c = await toQuestions();
  c.sent.length = 0;
  c.talking();
  await wait(40_000); c.talking(); await wait(41_000);
  assert.equal(c.sent[0].type, 'play');
  assert.deepEqual(c.sent[1], { type: 'text', token: LINES.ramble, last: true, interruptible: false });
  const asked = c.brain.requests.length;
  await c.says(LONG);
  assert.equal(c.brain.requests.length, asked, 'what they said before the honk does not get a second answer');
  await c.says('It shipped on time.');
  assertSound(c.brain.last.messages);
  assert.equal(c.brain.last.messages.at(-3).content, LINES.ramble);
});

async function toTheirs(options) {
  const c = await toQuestions(options);
  for (let i = 0; i < 3; i += 1) { await c.says(LONG); await c.brain.last.finish('<next> Fine. Go on.'); }
  assert.equal(c.call.interview.stage, 'theirs');
  return c;
}

test('the whole call: marks start early, the verdict is read out, then he hangs up', async () => {
  const c = await toTheirs();
  assert.equal(c.brain.scored.length, 1, 'scoring runs while the caller asks questions');
  await c.says('What does the team do?');
  await c.brain.last.finish('<stay> We guard a pond. Anything else?');
  await c.says('No, thank you.');
  await c.brain.last.finish('<done> I must consult the flock.');
  const code = c.events.find((e) => e.type === 'card').code;
  assert.equal(c.cards.get(code).verdict, 'hired');
  assert.ok(c.spoken().includes(RAW.spoken));
  assert.ok(c.spoken().includes('eight out of ten'));
  assert.ok(c.spoken().includes('goose dot example'));
  assert.ok(!c.sent.some((m) => m.type === 'end'), 'he finishes the sentence first');
  await wait(60_000);
  assert.equal(c.sent.at(-1).type, 'end');
  assert.equal(c.brain.scored.length, 1);
});

test('talking over the verdict changes nothing', async () => {
  const c = await toTheirs();
  await c.says('No questions.');
  c.brain.last.write('<done> I must consult ');
  await c.interrupts('I must');
  assert.ok(c.events.some((e) => e.type === 'card'), 'cut off on the way to the verdict: it still comes');
  await c.interrupts('Nine');
  await c.says('Wait, one more thing!');
  await wait(60_000);
  assert.equal(c.events.filter((e) => e.type === 'card').length, 1);
  assert.ok(c.call.ended);
});

test('if the last answer was not finished, the marks are thrown away and redone', async () => {
  const c = await toTheirs();
  await c.interrupts('');
  assert.equal(c.call.interview.stage, 'questions');
  await c.says('One more detail: it saved an hour a day.');
  await c.brain.last.finish('<next> Good. What do you want to ask me?');
  assert.equal(c.brain.scored.length, 2);
  assert.ok(c.brain.scored[1].transcript.some((l) => l.text.includes('an hour a day')));
});

test('too little to go on: no made-up score', async () => {
  const c = await toQuestions();
  for (let i = 0; i < 3; i += 1) { await c.says('Yes.'); await c.brain.last.finish('<next> Go on.'); }
  await c.says('No.');
  await c.brain.last.finish('<done> One moment.');
  assert.ok(c.spoken().includes(LINES.notEnough));
  assert.ok(!c.events.some((e) => e.type === 'card'));
});

test('no card from the model: he says so', async () => {
  const c = await toTheirs({ brain: new Puppet({ raw: null }) });
  await c.says('No.');
  await c.brain.last.finish('<done> One moment.');
  assert.equal(c.brain.scored.length, 2, 'after trying twice');
  assert.ok(c.spoken().includes(LINES.noVerdict));
});

test('the brain fails: he asks again, and after three times he lets them go', async () => {
  const c = await toQuestions();
  for (let i = 0; i < 2; i += 1) {
    await c.says(LONG);
    await c.brain.last.fail();
    assertSound([...c.call.messages, { role: 'user', content: 'x' }]);
  }
  assert.equal(c.call.interview.s.index, 0);
  assert.ok(c.spoken().includes(LINES.trouble));
  await c.says(LONG);
  await c.brain.last.fail();
  await wait(30_000);
  assert.ok(c.spoken().includes(LINES.broken));
  assert.equal(c.sent.at(-1).type, 'end');
});

test('a call cannot run for ever', async () => {
  const c = await toQuestions({ hardStopMs: 60_000 });
  await c.says(LONG);
  await wait(61_000);
  assert.ok(c.spoken().includes(LINES.timeUp));
  await wait(60_000);
  assert.ok(c.call.ended);
});

test('keypad: pick a job, honk at him, hear the question again', async () => {
  const c = startCall();
  c.call.handle({ type: 'dtmf', digit: '4' }); await settle();
  assert.equal(c.call.interview.s.role, 'hardware');
  await c.brain.last.finish('<next><role:hardware> Fine. Go.');
  c.call.handle({ type: 'dtmf', digit: '0' });
  assert.ok(c.spoken().includes(LINES.honkBack[0]));
  assert.equal(c.call.interview.s.mood, 62);
  c.call.handle({ type: 'dtmf', digit: '*' });
  assert.ok(c.spoken().includes('Once more. '));
});

test('a honk in the middle of a line comes in the right place', async () => {
  const c = await toQuestions();
  c.sent.length = 0;
  await c.says(LONG);
  await c.brain.last.finish('<next> Fine. <honk>Next.');
  assert.deepEqual(c.sent.map((m) => (m.type === 'play' ? 'HONK' : `${m.token}|${m.last}`)), ['Fine. |false', '|true', 'HONK', 'Next.|false', '|true']);
  assert.equal(c.sent[2].source, 'https://goose.example/audio/honk.wav');
});

test('after hanging up, nothing is sent and no timer is left', async () => {
  const c = await toQuestions();
  await c.says(LONG);
  c.call.close();
  const count = c.sent.length;
  await wait(600_000);
  assert.equal(c.sent.length, count);
  assert.equal(c.call.timers.size, 0);
});

test('what was heard is found inside what was said', () => {
  assert.equal(heardPart('Fine. Tell me about a bug.', 'Tell me'), 'Fine. Tell me');
  assert.equal(heardPart('Fine.', 'Something else'), 'Something else');
});

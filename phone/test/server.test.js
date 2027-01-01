import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import twilio from 'twilio';
import WebSocket from 'ws';
import { createApp } from '../src/server.js';
import { Understudy } from '../src/understudy.js';
import { LONG, config } from './support/helpers.js';

const TOKEN = 'test-token';
const PUBLIC = 'https://goose.example';
const logs = [];
let app, base;

before(async () => {
  app = createApp(config({ twilioAuthToken: TOKEN, callsPerCaller: 2, watchKey: 'let-me-see', simulator: false }),
    { brain: new Understudy({ delayMs: 0 }), log: (l) => logs.push(l) });
  app.http.listen(0, '127.0.0.1');
  await once(app.http, 'listening');
  base = `127.0.0.1:${app.http.address().port}`;
});
after(() => app.close());

const post = (path, params, signature = twilio.getExpectedTwilioSignature(TOKEN, PUBLIC + path, params)) =>
  fetch(`http://${base}${path}`, { method: 'POST', body: new URLSearchParams(params), headers: { 'x-twilio-signature': signature } });

function socket(path) {
  const ws = new WebSocket(`ws://${base}${path}`);
  const got = [];
  ws.on('message', (d) => got.push(JSON.parse(d)));
  const until = async (match) => { while (!got.some(match)) await Promise.race([once(ws, 'message'), once(ws, 'close').then(() => { throw new Error('closed early'); })]); };
  return { ws, got, open: once(ws, 'open'), closed: once(ws, 'close'), until, send: (m) => ws.send(JSON.stringify(m)) };
}

const setup = (CallSid, ticket, extra = {}) => ({ type: 'setup', sessionId: `VX-${CallSid}`, callSid: CallSid, from: '+15195550100', to: '+15195550199', direction: 'inbound', customParameters: { ticket }, ...extra });
const ring = async (CallSid, From = `+1519555${Math.floor(Math.random() * 1e4)}`) => (await (await post('/voice', { CallSid, From })).text());
const ticketIn = (xml) => xml.match(/name="ticket" value="([0-9a-f]{64})"/)[1];

test('only Twilio can ring the goose', async () => {
  assert.equal((await post('/voice', { CallSid: 'CA1', From: '+1' }, 'forged')).status, 403);
  assert.equal((await fetch(`http://${base}/voice`, { method: 'POST' })).status, 403);
  const xml = await ring('CA1');
  assert.match(xml, /<Connect action="https:\/\/goose\.example\/after"><ConversationRelay url="wss:\/\/goose\.example\/relay"/);
  for (const setting of ['turnDetection="true"', 'partialPrompts="true"', 'dtmfDetection="true"', 'applicationReconnect="true"', 'interruptible="any"']) assert.ok(xml.includes(setting), setting);
});

test('a socket without a ticket, or with a ticket for another call, is closed', async () => {
  const good = ticketIn(await ring('CA2'));
  for (const [callSid, ticket] of [['CA2', undefined], ['CA2', 'x'.repeat(64)], ['CA3', good]]) {
    const s = socket('/relay'); await s.open;
    s.send(setup(callSid, ticket));
    assert.equal((await s.closed)[0], 1008);
  }
  const early = socket('/relay'); await early.open;
  early.send({ type: 'prompt', voicePrompt: 'hello', last: true });
  assert.equal((await early.closed)[0], 1008);
  assert.equal(app.calls.size, 0);
});

test('a real call over a real socket, with a dropped line in the middle, ends with a card', async () => {
  const watcher = socket('/watch?key=let-me-see'); await watcher.open;
  const ticket = ticketIn(await ring('CA4'));
  let s = socket('/relay'); await s.open;
  s.send(setup('CA4', ticket));
  s.send({ type: 'prompt', voicePrompt: 'Software developer', last: true });
  await s.until((m) => m.type === 'text' && m.last);
  s.ws.terminate();

  s = socket('/relay'); await s.open;
  s.send(setup('CA4', ticket, { connectionType: 'reconnect', reconnectAttempt: 1 }));
  assert.equal(app.calls.size, 1);
  for (let i = 0; i < 3; i += 1) {
    const replies = () => s.got.filter((m) => m.type === 'text' && m.last && m.token === '').length;
    const n = replies();
    s.send({ type: 'prompt', voicePrompt: LONG, last: true });
    while (replies() === n) await once(s.ws, 'message');
  }
  s.send({ type: 'prompt', voicePrompt: 'No, that is all.', last: true });
  await s.until((m) => m.type === 'text' && /The code is/.test(m.token));
  const { code } = watcher.got.find((e) => e.type === 'card');
  const card = await (await fetch(`http://${base}/api/card/${code}`)).json();
  assert.equal(card.sample, true, 'the understudy never passes for a real score');
  assert.equal(card.role, 'software');
  s.ws.close(); watcher.ws.close();
});

test('logs say nothing about who called or what they said', () => {
  const text = JSON.stringify(logs);
  assert.ok(logs.length > 0);
  assert.ok(!/\+1519|nine minutes|CA4|VX-/.test(text), text);
});

test('one number cannot ring all day', async () => {
  const from = '+15195550123';
  assert.match(await ring('CA5', from), /ConversationRelay/);
  assert.match(await ring('CA6', from), /ConversationRelay/);
  assert.doesNotMatch(await ring('CA7', from), /ConversationRelay/);
});

test('a broken relay gets an apology, a finished one just ends', async () => {
  assert.match(await (await post('/after', { CallSid: 'CA1', SessionStatus: 'failed' })).text(), /<Say>.*<\/Say><Hangup\/>/);
  assert.doesNotMatch(await (await post('/after', { CallSid: 'CA1', HandoffData: '{"reason":"finished"}' })).text(), /<Say>/);
});

test('the simulator and the live view stay shut unless opened', async () => {
  for (const path of ['/practice', '/watch', '/watch?key=wrong', '/other']) {
    const s = socket(path);
    s.ws.on('error', () => {});
    const [, res] = await once(s.ws, 'unexpected-response');
    assert.ok([403, 404].includes(res.statusCode), path);
  }
});

test('the page is served, and nothing outside it', async () => {
  assert.equal((await fetch(`http://${base}/health`)).status, 200);
  assert.equal((await fetch(`http://${base}/audio/honk.wav`)).headers.get('content-type'), 'audio/wav');
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/.env', '/src/server.js', '/package.json']) assert.equal((await fetch(`http://${base}${path}`)).status, 404, path);
});

test('codes cannot be guessed in bulk', async () => {
  const statuses = [];
  for (let i = 0; i < 25; i += 1) statuses.push((await fetch(`http://${base}/api/card/${String(i).padStart(6, '0')}`)).status);
  assert.ok(statuses.includes(429));
  assert.ok(!statuses.includes(200));
});

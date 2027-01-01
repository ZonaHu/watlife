import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CueReader } from '../src/cues.js';

function read(pieces) {
  const text = [], cues = [];
  const reader = new CueReader({ onText: (t) => text.push(t), onCue: (n, a) => cues.push(a ? `${n}:${a}` : n) });
  pieces.forEach((p) => reader.write(p));
  reader.end();
  return { text: text.join(''), cues };
}

test('cues never reach the voice, however the text is sliced', () => {
  const line = '<next><role:software> Fine. <honk>Tell me about a bug.';
  for (let size = 1; size <= line.length; size += 1) {
    const pieces = line.match(new RegExp(`.{1,${size}}`, 'gs'));
    assert.deepEqual(read(pieces), { text: ' Fine. Tell me about a bug.', cues: ['next', 'role:software', 'honk'] }, `slices of ${size}`);
  }
});

test('markdown and stray brackets are not read out', () => {
  assert.equal(read(['**Good.** `Next`']).text, 'Good. Next');
  assert.equal(read(['Is 3 < 5 when a goose is counting the bread in the pond?']).text, 'Is 3  5 when a goose is counting the bread in the pond?');
  assert.equal(read(['All right. <nex']).text, 'All right. ');
});

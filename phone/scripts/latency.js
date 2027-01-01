// How long does the caller wait for the first word? Measures the real prompt on each model you name.
//   npm run latency -- claude-opus-5-6:low claude-sonnet-5-6:low claude-haiku-5-5:low
// This calls the API: with the defaults, a few cents.
import { Claude, describeError } from '../src/brain.js';
import { readConfig } from '../src/config.js';
import { CueReader } from '../src/cues.js';
import { Interview } from '../src/interview.js';
import { GREETING, note } from '../src/persona.js';

const ROUNDS = 6;
const wanted = process.argv.slice(2);
const targets = wanted.length ? wanted : ['claude-opus-5-6:low', 'claude-sonnet-5-6:low', 'claude-haiku-5-5:low'];
const ANSWER = 'I found the asset step was running twice, I removed the second pass, and the build went from nine minutes to two.';

for (const target of targets) {
  const [model, effort = 'low'] = target.split(':');
  const brain = new Claude({ ...readConfig(), model, effort });
  const waits = [];
  let sample = '';
  try {
    for (let i = 0; i < ROUNDS; i += 1) {
      const interview = new Interview({ count: 3, rnd: () => 0 });
      interview.open(); interview.cue('next'); interview.cue('role', 'software');
      const messages = [
        { role: 'user', content: '(The phone rings. You pick up.)' }, { role: 'assistant', content: GREETING },
        { role: 'user', content: 'Software developer.' }, { role: 'assistant', content: `Bold. ${interview.view().current.ask}` },
        { role: 'user', content: ANSWER }, { role: 'system', content: note(interview.view()) },
      ];
      const began = performance.now();
      let first = 0;
      sample = '';
      const reader = new CueReader({ onText: (t) => { if (t.trim() && !first) first = performance.now() - began; sample += t; }, onCue: () => {} });
      await brain.reply({ messages, onText: (t) => reader.write(t) });
      reader.end();
      waits.push(first);
    }
    waits.sort((a, b) => a - b);
    console.log(`${target.padEnd(26)} first word: median ${Math.round(waits[ROUNDS / 2])} ms, slowest ${Math.round(waits.at(-1))} ms   "${sample.trim()}"`);
  } catch (error) {
    console.log(`${target.padEnd(26)} ${describeError(error)}`);
  }
}

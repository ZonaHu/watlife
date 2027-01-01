import { Call } from '../../src/call.js';
import { readConfig } from '../../src/config.js';
import { CardStore } from '../../src/scorecard.js';

export const config = (more = {}) => ({ ...readConfig({ PUBLIC_URL: 'https://goose.example' }), understudy: true, ...more });

/** Let promises run without moving the clock. */
export const settle = async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve(); };

export const RAW = {
  marks: {
    structure: { score: 4, why: 'a' }, specifics: { score: 5, why: 'b' },
    ownership: { score: 3, why: 'c' }, listening: { score: 4, why: 'd' },
  },
  best: { quote: 'I cut the build from nine minutes to two', why: 'A number.' },
  fix: { quote: 'I single-handedly saved the company', problem: 'Thin.', rewrite: 'I [did what].' },
  drill: 'End with the result.',
  spoken: 'Nine minutes to two. Good. End with the result next time.',
};

/** A brain whose replies the test writes by hand, piece by piece. */
export class Puppet {
  constructor({ raw = RAW } = {}) { this.requests = []; this.raw = raw; this.scored = []; }

  reply({ messages, view, signal, onText }) {
    return new Promise((resolve, reject) => {
      const request = {
        messages: structuredClone(messages), view, signal,
        write: onText,
        finish: (text = '', result = { refused: false }) => { if (text) onText(text); resolve(result); return settle(); },
        fail: (error = new Error('down')) => { reject(error); return settle(); },
      };
      signal.addEventListener('abort', () => reject(new Error('aborted')));
      this.requests.push(request);
    });
  }

  async score(request) { this.scored.push(request); return this.raw; }

  get last() { return this.requests.at(-1); }
}

export function startCall({ brain = new Puppet(), ...more } = {}) {
  const sent = [], events = [], logs = [];
  const cards = new CardStore();
  const call = new Call({
    config: config(more), brain, cards, rnd: () => 0,
    send: (m) => sent.push(m), onEvent: (e) => events.push(e), log: (l) => logs.push(l),
  });
  call.handle({ type: 'setup', sessionId: 'VX1', callSid: 'CA1' });
  const spoken = () => sent.filter((m) => m.type === 'text').map((m) => m.token).join('');
  const says = async (voicePrompt) => { call.handle({ type: 'prompt', voicePrompt, last: true }); await settle(); };
  const talking = () => call.handle({ type: 'prompt', voicePrompt: '…', last: false });
  const interrupts = async (utteranceUntilInterrupt) => { call.handle({ type: 'interrupt', utteranceUntilInterrupt, durationUntilInterruptMs: 900 }); await settle(); };
  return { call, brain, cards, sent, events, logs, spoken, says, talking, interrupts };
}

export const LONG = 'The build was slow so I profiled it, found the asset step was running twice, removed the second pass, '
  + 'and I cut the build from nine minutes to two. The team kept the change and I wrote it up for the next co-op student.';

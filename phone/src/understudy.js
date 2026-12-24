// Mr. Goose's understudy: a script, not an AI. It lets the phone line, the page and the tests run without a key.
// It never pretends to judge anyone: its card is stamped as a sample.
import { setTimeout as sleep } from 'node:timers/promises';

export class Understudy {
  sample = true;

  constructor({ delayMs = 25 } = {}) { this.delayMs = delayMs; }

  async reply({ messages, view, signal, onText }) {
    const said = messages.findLast((m) => m.role === 'user').content;
    for (const piece of this.#line(view, said).match(/\S+\s*/g)) {
      if (this.delayMs) await sleep(this.delayMs, undefined, { signal });
      signal?.throwIfAborted();
      onText(piece);
    }
    return { refused: false };
  }

  #line(view, said) {
    const short = said.trim().split(/\s+/).length < 12;
    const role = /soft|develop|program|code/i.test(said) ? 'software' : /data|machine learning|analy/i.test(said) ? 'data'
      : /product|design/i.test(said) ? 'product' : /hardware|mechanic|electric/i.test(said) ? 'hardware'
        : /financ|account/i.test(said) ? 'finance' : 'other';
    if (view.stage === 'role') return `<next><role:${role}> Fine. I have sat on worse. ${view.next.ask}`;
    if (view.stage === 'theirs') {
      return view.moves.includes('stay') && said.includes('?')
        ? '<stay> The hours are dawn to dusk. The parking is mine. Anything else?'
        : '<done> Very well. I need a moment to consult the flock.';
    }
    if (short && view.moves.includes('follow')) return '<follow><colder> That was brief. What did you do, exactly?';
    if (!view.next) return '<next><warmer> That was my last question. What do you want to ask me?';
    return `<next><warmer> <honk>I will allow it. ${view.next.ask || 'What would your first week in that job look like?'}`;
  }

  async score() {
    if (this.delayMs) await sleep(this.delayMs * 10);
    const mark = { score: 3, why: 'Sample text. The understudy cannot judge an answer.' };
    return {
      marks: { structure: mark, specifics: mark, ownership: mark, listening: mark },
      best: { quote: '', why: 'Sample text. Turn on the AI to get real notes.' },
      fix: { quote: '', problem: 'Sample text.', rewrite: 'Sample text.' },
      drill: 'Sample text. Set a Claude key and call again.',
      spoken: 'I am only the understudy, so this score is a sample and says nothing about you.',
    };
  }
}

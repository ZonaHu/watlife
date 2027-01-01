// Mr. Goose's replies carry silent cues, such as <next> or <honk>, in the same stream as his words.
// One request per turn does both jobs, so a turn never waits for a second round trip.
// This reader takes the text in whatever pieces it arrives in and never lets part of a cue be spoken.

const LONGEST_CUE = 32;
const CUE = /^<\/?([a-z]+)(?::([a-z]+))?\s*\/?>$/i;

export class CueReader {
  #held = '';

  constructor({ onText, onCue }) {
    this.onText = onText;
    this.onCue = onCue;
  }

  write(chunk) {
    this.#held += chunk;
    for (;;) {
      const open = this.#held.indexOf('<');
      if (open === -1) return this.#say(this.#take(this.#held.length));
      if (open > 0) this.#say(this.#take(open));
      const close = this.#held.indexOf('>');
      if (close === -1) {
        if (this.#held.length <= LONGEST_CUE) return;   // could still become a cue: wait
        this.#take(1);                                  // a stray "<": drop it, keep the words
        continue;
      }
      const cue = this.#take(close + 1).match(CUE);
      if (cue) this.onCue(cue[1].toLowerCase(), cue[2]?.toLowerCase());
    }
  }

  end() {
    const rest = this.#take(this.#held.length);
    if (!rest.startsWith('<')) this.#say(rest);
  }

  #take(n) {
    const out = this.#held.slice(0, n);
    this.#held = this.#held.slice(n);
    return out;
  }

  // Asterisks, backticks and hashes would be read out loud.
  #say(text) {
    const clean = text.replace(/[*_`#]/g, '');
    if (clean) this.onText(clean);
  }
}

// The browser's stand-in for Twilio: it speaks the same messages to the server that a real call does,
// so what works here works on the phone. For local practice and for tests.

const MS_PER_CHAR = 62;

/** Plays his words and honks in order, and knows how much has been heard. */
export class Speaker {
  constructor({ onProgress, onHonk, onSpeaking, muted = false }) {
    Object.assign(this, { onProgress, onHonk, onSpeaking });
    this.synth = muted ? null : window.speechSynthesis;
    this.muted = muted;
    this.queue = [];
    this.pending = '';
    this.heard = '';
    this.now = null;
    this.audio = new Audio('/audio/honk.wav');
    this.audio.preload = 'auto';
  }

  /** Words arrive in pieces. Speak whole sentences, so that the voice does not stumble. */
  words(token, last) {
    this.pending += token;
    const sentence = /^[\s\S]*?[.?!]["')]*(?=\s|$)/;
    for (;;) {
      const match = this.pending.match(sentence);
      if (!match || (!last && match[0].length === this.pending.length)) break;
      this.#push({ text: match[0] });
      this.pending = this.pending.slice(match[0].length);
    }
    if (last) {
      if (this.pending.trim()) this.#push({ text: this.pending });
      this.pending = '';
      this.#push({ end: true });
    }
  }

  honk() { this.#push({ honk: true }); }

  /** Stop at once, and say what had been heard of the current reply. */
  interrupt() {
    if (!this.now && !this.queue.length && !this.pending) return null;
    const heard = this.heard.trim();
    this.queue = []; this.pending = ''; this.heard = '';
    this.now?.stop();
    this.now = null;
    this.synth?.cancel();
    this.onSpeaking(false);
    return heard;
  }

  get busy() { return Boolean(this.now || this.queue.length); }

  #push(item) { this.queue.push(item); if (!this.now) this.#next(); }

  #next() {
    const item = this.queue.shift();
    if (!item) { this.now = null; this.onSpeaking(false); return; }
    if (item.end) { this.heard = ''; this.#next(); return; }
    const play = { stop: () => { play.done = true; clearInterval(play.timer); clearTimeout(play.timer); } };
    this.now = play;
    const finish = () => { if (play.done) return; play.stop(); this.now = null; this.#next(); };
    if (item.honk) {
      this.onSpeaking(false); this.onHonk();
      if (!this.muted) { this.audio.currentTime = 0; this.audio.play().catch(() => {}); }
      play.timer = setTimeout(finish, 850);
      return;
    }
    this.onSpeaking(true);
    const before = this.heard;
    const reach = (chars) => { if (!play.done) { this.heard = before + item.text.slice(0, chars); this.onProgress(this.heard); } };
    const byClock = () => {
      const began = performance.now();
      play.timer = setInterval(() => {
        const chars = Math.floor((performance.now() - began) / MS_PER_CHAR);
        const edge = item.text.lastIndexOf(' ', chars);
        reach(chars >= item.text.length ? item.text.length : Math.max(0, edge));
        if (chars >= item.text.length) finish();
      }, 60);
    };
    const voice = this.synth && pickVoice(this.synth);
    if (!voice) return void byClock();
    const speech = new SpeechSynthesisUtterance(item.text);
    speech.voice = voice; speech.rate = 1.04; speech.pitch = 0.62;
    // Some voices never say which word they are on. Until one does, guess from the clock.
    let exact = false;
    speech.onstart = () => {
      const started = performance.now();
      play.timer = setInterval(() => {
        if (exact) return void clearInterval(play.timer);
        reach(Math.max(0, item.text.lastIndexOf(' ', (performance.now() - started) / MS_PER_CHAR)));
      }, 100);
    };
    speech.onboundary = (e) => { exact = true; reach(e.charIndex + (e.charLength || 0)); };
    speech.onend = () => { reach(item.text.length); finish(); };
    speech.onerror = () => { if (play.done) return; clearInterval(play.timer); byClock(); };
    this.synth.speak(speech);
  }
}

function pickVoice(synth) {
  const voices = synth.getVoices().filter((v) => v.lang.startsWith('en'));
  return voices.find((v) => /Daniel|Arthur|Google UK English Male|Ryan|Guy/.test(v.name)) ?? voices[0];
}

/** Hold-to-talk, so that his own voice from the loudspeaker is never taken for the caller's. */
export function listener({ onPartial, onFinal, onProblem }) {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) return null;
  let heard = '', active = null;
  return {
    start() {
      if (active) return;
      heard = '';
      active = new Recognition();
      Object.assign(active, { lang: 'en-CA', continuous: true, interimResults: true });
      active.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(' '); onPartial(heard); };
      active.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') onProblem(e.error); };
      active.onend = () => { active = null; if (heard.trim()) onFinal(heard.trim()); };
      active.start();
    },
    stop() { active?.stop(); },
  };
}

export class Line {
  constructor({ path, onEvent, onClose, speaker }) {
    this.speaker = speaker;
    this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`);
    this.ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.type === 'text') speaker.words(m.token, m.last);
      else if (m.type === 'play') speaker.honk();
      else if (m.type === 'x-event') onEvent(m.event);
      else if (!m.type.startsWith('x-') && path.startsWith('/watch')) onEvent(m);
      else if (m.type === 'end') this.ws.close();
    };
    this.ws.onclose = onClose;
  }

  #send(message) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(message)); }

  begin() { this.ws.addEventListener('open', () => this.#send({ type: 'setup', sessionId: 'browser', callSid: 'browser', direction: 'inbound' })); }
  partial(text) { this.#send({ type: 'prompt', voicePrompt: text, last: false }); }
  say(text) { this.#send({ type: 'prompt', voicePrompt: text, lang: 'en-US', last: true }); }
  key(digit) { this.#send({ type: 'dtmf', digit }); }
  cutIn() {
    const heard = this.speaker.interrupt();
    if (heard !== null) this.#send({ type: 'interrupt', utteranceUntilInterrupt: heard, durationUntilInterruptMs: 0 });
  }
  hangUp() { this.speaker.interrupt(); this.ws.close(); }
}

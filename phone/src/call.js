// One phone call. Speaks Twilio's ConversationRelay protocol on one side and to the brain on the other.
//
// The hard part of a voice agent is not talking but stopping: callers pause mid-thought, talk over you, go quiet,
// or never stop. So every reply is a "turn" that can be cut short or taken back:
//   - cut short: the caller heard some of it. History keeps only the part they heard.
//   - taken back: they heard none of it. The interview rewinds, and their next words join the last ones.
import { CueReader } from './cues.js';
import { Interview } from './interview.js';
import { GREETING, LINES, note } from './persona.js';
import { KEYPAD } from './questions.js';
import { finishCard, sayCode, sayScore } from './scorecard.js';
import { describeError } from './brain.js';

const MS_PER_CHAR = 68;               // rough speed of the voice, used only to judge when he has stopped talking
const FILLER_AFTER_MS = 1500;
const SILENCE_AFTER_MS = 11_000;
const RAMBLE_AFTER_MS = 80_000;
const TAKEN_BACK_WAIT_MS = 4000;
const SCORE_WAIT_MS = 25_000;
const FLOCK_AFTER_MS = 6000;
const MIN_WORDS_TO_SCORE = 40;
const MAX_HEARD = 4000;

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

export class Call {
  constructor({ config, brain, cards, send, onEvent = () => {}, log = () => {}, rnd = Math.random }) {
    Object.assign(this, { config, brain, cards, send, onEvent, log, rnd });
    this.interview = new Interview({ count: config.questions, rnd });
    this.messages = [
      { role: 'user', content: '(The phone rings. You pick up.)' },
      { role: 'assistant', content: GREETING },
    ];
    this.transcript = [];
    this.timers = new Map();
    this.turn = null;                 // the latest reply, still being written or already sent
    this.carried = '';                // caller's words from a turn that was taken back
    this.cutOff = null;               // what they had heard when they last interrupted
    this.timesCutOff = 0;
    this.nudges = 0;
    this.troubles = 0;
    this.hearsPartials = false;
    this.talkingSince = 0;
    this.rambledAt = 0;
    this.voiceEndsAt = 0;
    this.deciding = false;            // the verdict has begun: nothing the caller does can rewind it
    this.ended = false;
  }

  // ---------- from Twilio ----------

  handle(message) {
    if (this.ended) return;
    switch (message.type) {
      case 'setup': return this.#start();
      case 'prompt': return message.last === false ? this.#hearing() : this.#heard(message.voicePrompt ?? '');
      case 'interrupt': return this.#interrupted(message.utteranceUntilInterrupt ?? '');
      case 'dtmf': return this.#key(message.digit);
      case 'error': return this.log({ relayError: message.description });
      default:
    }
  }

  close(reason = 'hung up') {
    if (this.ended) return;
    this.ended = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.turn?.abort.abort();
    this.scoring?.abort.abort();
    this.onEvent({ type: 'ended', reason });
    this.log({ ended: reason, seconds: Math.round((Date.now() - (this.startedAt ?? Date.now())) / 1000), stage: this.interview.stage });
  }

  #start() {
    if (this.startedAt) return;                      // a reconnect: carry on where we were
    this.startedAt = Date.now();
    this.#voice(GREETING);
    this.#emit('goose', { text: GREETING });
    this.#state();
    this.#after('hardStop', this.config.hardStopMs, () => this.#outOfTime());
    this.#listen();
  }

  /** Part of a sentence: proof that they are talking, nothing more. */
  #hearing() {
    this.hearsPartials = true;
    this.#stop('silence');
    this.#stop('carried');
    if (this.talkingSince) return;
    this.talkingSince = Date.now();
    this.#emit('listening');
    if (this.interview.stage === 'questions') this.#after('ramble', RAMBLE_AFTER_MS, () => this.#stopThem());
  }

  #heard(raw) {
    const text = raw.trim().slice(0, MAX_HEARD);
    this.talkingSince = 0;
    this.#stop('ramble');
    this.#stop('silence');
    this.#stop('carried');
    if (!text || this.interview.stage === 'verdict') return text ? undefined : this.#listen();
    this.nudges = 0;
    this.#emit('caller', { text });

    // He has just honked them to a stop, and this is the end of what they were saying.
    if (this.rambledAt && Date.now() - this.rambledAt < 6000) {
      this.rambledAt = 0;
      this.#record('caller', text);
      this.messages.push({ role: 'user', content: text }, { role: 'assistant', content: LINES.ramble });
      this.#record('goose', LINES.ramble);
      this.interview.open();
      this.interview.cue('follow');
      return this.#listen();
    }

    if (this.turn?.writing) {
      if (this.turn.text) this.#cut(this.turn, this.turn.text);
      else this.#takeBack(this.turn);
    }
    return this.#reply(text);
  }

  #interrupted(utterance) {
    if (this.deciding) return;
    this.#stop('silence');
    const turn = this.turn;
    this.voiceEndsAt = Date.now();
    this.#emit('cut');
    if (turn?.filler && utterance.trim().startsWith(turn.filler)) utterance = utterance.trim().slice(turn.filler.length);
    if (!turn || turn.closed) {
      // The greeting or a set line. Keep what they heard of it.
      const last = this.messages.at(-1);
      if (last.role === 'assistant' && utterance.trim()) last.content = heardPart(last.content, utterance);
      return this.#listen();
    }
    if (utterance.trim()) this.#cut(turn, utterance);
    else this.#takeBack(turn);
    return this.#listen();
  }

  #key(digit) {
    if (this.interview.stage === 'verdict' || this.turn?.writing) return;
    this.#stop('silence');
    if (digit === '0') {
      this.interview.cue('warmer');
      this.#honk();
      this.#say(LINES.honkBack[Math.floor(this.rnd() * LINES.honkBack.length)]);
      this.#state();
      return this.#listen();
    }
    if (digit === '*') {
      const ask = this.interview.stage === 'questions' && this.interview.view().current.ask;
      if (ask) this.#say(`Once more. ${ask}`);
      return this.#listen();
    }
    if (this.interview.stage === 'role' && KEYPAD[digit]) {
      this.interview.setRole(KEYPAD[digit]);
      return this.#heard(`I am here for the ${KEYPAD[digit]} job.`);
    }
    return this.#listen();
  }

  // ---------- turns ----------

  async #reply(said) {
    const text = this.carried ? `${this.carried} ${said}` : said;
    this.carried = '';
    const turn = {
      said: text, text: '', writing: true, open: false, closed: false,
      abort: new AbortController(),
      before: { messages: this.messages.length, transcript: this.transcript.length, state: this.interview.snapshot() },
    };
    this.turn = turn;

    const late = Date.now() - this.startedAt > this.config.wrapUpAfterMs;
    const view = this.interview.view({ late, cutOff: this.cutOff, timesCutOff: this.timesCutOff, rambled: this.rambledAt > 0 });
    this.cutOff = null;
    this.rambledAt = 0;
    this.interview.open();
    this.#record('caller', text);
    this.messages.push({ role: 'user', content: text }, { role: 'system', content: note(view) });
    this.#emit('thinking');

    const began = Date.now();
    let firstWordMs = null;
    this.#after('filler', FILLER_AFTER_MS, () => {
      const filler = LINES.thinking[Math.floor(this.rnd() * LINES.thinking.length)];
      turn.open = true;
      turn.filler = filler;
      this.#token(`${filler} `, false);
      this.#emit('goose', { text: filler, filler: true });
    });
    const alive = () => turn.writing && !this.ended;
    const reader = new CueReader({
      onText: (piece) => {
        if (!alive()) return;
        const words = turn.text ? piece : piece.trimStart();
        if (!words) return;
        if (firstWordMs === null) { firstWordMs = Date.now() - began; this.#stop('filler'); }
        turn.text += words;
        turn.open = true;
        this.#token(words, false);
        this.#emit('goose', { text: words, streaming: true });
      },
      onCue: (name, arg) => {
        if (!alive()) return;
        if (name === 'honk') {
          if (turn.open) { this.#token('', true); turn.open = false; }
          this.#honk();
        } else {
          this.interview.cue(name, arg, { late });
        }
      },
    });

    let outcome;
    try {
      outcome = await this.brain.reply({ messages: this.messages, view, signal: turn.abort.signal, onText: (t) => reader.write(t) });
      reader.end();
    } catch (error) {
      if (!alive()) return;                          // we stopped it ourselves
      this.log({ brainError: describeError(error) });
    }
    if (!alive()) return;
    this.#stop('filler');
    turn.writing = false;
    if (turn.open) this.#token('', true);

    if (!turn.text) return this.#stumble(outcome?.refused);
    this.troubles = 0;
    this.interview.settle(turn.text, { late });
    this.messages.push({ role: 'assistant', content: turn.text });
    this.#record('goose', turn.text);
    this.#emit('goose-done', { text: turn.text });
    this.#state();
    this.log({ firstWordMs, totalMs: Date.now() - began, stage: this.interview.stage, cacheRead: outcome?.usage?.cache_read_input_tokens });

    if (this.interview.stage === 'theirs') this.#startScoring();
    if (this.interview.stage === 'verdict') return this.#verdict();
    return this.#listen();
  }

  /** They heard `utterance` and then spoke over him. */
  #cut(turn, utterance) {
    const wasWriting = this.#silence(turn);
    if (wasWriting) this.interview.settle(turn.text);
    const heard = heardPart(turn.text, utterance);
    const at = turn.before.messages + 2;             // the caller's words, the note, then his reply
    this.messages[at] = { role: 'assistant', content: heard };
    this.messages.length = at + 1;
    this.transcript.length = turn.before.transcript + 1;
    this.#record('goose', heard);
    this.cutOff = heard;
    this.timesCutOff += 1;
    this.#state();
    if (this.interview.stage === 'theirs') this.#startScoring();
    if (this.interview.stage === 'verdict') this.#verdict();
  }

  /** They heard nothing, so it never happened. */
  #takeBack(turn) {
    this.#silence(turn);
    if (turn.before.state.stage === 'questions') {   // that answer was not finished, so the marks would be wrong
      this.scoring?.abort.abort();
      this.scoring = null;
    }
    this.interview.restore(turn.before.state);
    this.messages.length = turn.before.messages;
    this.transcript.length = turn.before.transcript;
    this.carried = turn.said;
    this.#state();
    // A cough can interrupt too. If no words follow, answer what we already have.
    this.#after('carried', TAKEN_BACK_WAIT_MS, () => {
      const said = this.carried;
      this.carried = '';
      if (said) this.#reply(said);
    });
  }

  /** Stop writing, and close the stream of words so Twilio is not left waiting. */
  #silence(turn) {
    const wasWriting = turn.writing;
    turn.writing = false;
    turn.closed = true;
    turn.abort.abort();
    this.#stop('filler');
    if (wasWriting && turn.open) this.#token('', true);
    turn.open = false;
    return wasWriting;
  }

  #stumble(refused) {
    this.turn.closed = true;
    if (refused) {
      this.#say(LINES.refused);
      return this.#listen();
    }
    this.troubles += 1;
    if (this.troubles >= 3) return this.#goodbye(LINES.broken, 'the brain was unreachable');
    // Forget the exchange, so that their next try is not answered twice.
    this.interview.restore(this.turn.before.state);
    this.messages.length = this.turn.before.messages;
    this.transcript.length = this.turn.before.transcript;
    this.#say(LINES.trouble);
    return this.#listen();
  }

  // ---------- quiet callers and endless ones ----------

  #listen() {
    if (this.ended || this.interview.stage === 'verdict') return;
    // Without partial results we cannot tell a long answer from an empty line, so we never nag.
    if (!this.hearsPartials && this.transcript.some((l) => l.who === 'caller')) return;
    this.#after('silence', Math.max(0, this.voiceEndsAt - Date.now()) + SILENCE_AFTER_MS, () => {
      if (this.talkingSince || this.turn?.writing || this.carried) return;
      if (this.nudges >= LINES.silence.length) return this.#goodbye(LINES.gaveUp, 'silence');
      this.#say(LINES.silence[this.nudges]);
      this.nudges += 1;
      this.#listen();
    });
  }

  #stopThem() {
    this.rambledAt = Date.now();
    this.#honk();
    this.#token(LINES.ramble, true, false);
    this.#emit('goose', { text: LINES.ramble });
  }

  // ---------- the end ----------

  /** Marks are worked out while the caller asks their own questions, so the verdict has no dead air. */
  #startScoring() {
    if (this.scoring) return;
    const transcript = structuredClone(this.transcript);
    const said = transcript.filter((l) => l.who === 'caller' && l.stage === 'questions').map((l) => l.text).join(' ');
    if (countWords(said) < MIN_WORDS_TO_SCORE) {
      this.scoring = { abort: new AbortController(), card: Promise.resolve('not enough') };
      return;
    }
    const abort = new AbortController();
    const role = this.interview.s.role ?? 'other';
    const attempt = () => this.brain.score({ transcript, role, signal: abort.signal })
      .then((raw) => raw && finishCard(raw, transcript, { role, sample: this.brain.sample }))
      .catch((error) => { if (!abort.signal.aborted) this.log({ scoringError: describeError(error) }); return null; });
    const card = attempt().then((first) => first ?? (abort.signal.aborted ? null : attempt()));
    this.scoring = { abort, card };
  }

  async #verdict() {
    if (this.deciding) return;
    this.deciding = true;
    this.#stop('hardStop');
    this.#startScoring();
    this.#emit('deliberating');
    this.#honk();
    this.#after('flock', FLOCK_AFTER_MS, () => this.#say(LINES.flock, false));
    let timer;
    const card = await Promise.race([
      this.scoring.card,
      new Promise((resolve) => { timer = setTimeout(resolve, SCORE_WAIT_MS, null); }),
    ]);
    clearTimeout(timer);
    this.#stop('flock');
    if (this.ended) return;
    if (card === 'not enough') return this.#goodbye(LINES.notEnough, 'finished without a score');
    if (!card) return this.#goodbye(LINES.noVerdict, 'finished without a score');

    const code = this.cards.add(card);
    const where = this.config.publicUrl ? ` at ${new URL(this.config.publicUrl).host.replaceAll('.', ' dot ').replaceAll('-', ' dash ')}` : '';
    const ruling = { hired: 'Verdict: hired. Do not make me regret it.', 'call back': 'Verdict: call back. That means practise, and then call me back.', honk: 'Verdict: honk. That is a no, and it is not the last word.' }[card.verdict];
    this.#emit('card', { code });
    return this.#goodbye(
      `${card.spoken} I make that ${sayScore(card.outOfTen)} out of ten. ${ruling} `
      + `Your notes are on my web page${where}. The code is ${sayCode(code)}. Again, ${sayCode(code)}. Goodbye.`,
      'finished',
    );
  }

  #outOfTime() {
    if (this.interview.stage === 'verdict') return;
    if (this.turn?.writing) this.turn.text ? this.#cut(this.turn, this.turn.text) : this.#takeBack(this.turn);
    this.#stop('carried');
    this.#stop('silence');
    this.#stop('ramble');
    this.interview.finish();
    this.#say(LINES.timeUp, false);
    this.#verdict();
  }

  /** Say one last thing, let it be heard, and hang up. */
  #goodbye(line, reason) {
    this.deciding = true;
    this.interview.finish();
    for (const name of ['silence', 'ramble', 'carried', 'hardStop', 'filler']) this.#stop(name);
    this.#say(line, false);
    this.#state();
    this.#after('hangUp', Math.max(0, this.voiceEndsAt - Date.now()) + 1500, () => {
      this.send({ type: 'end', handoffData: JSON.stringify({ reason }) });
      this.close(reason);
    });
  }

  // ---------- small things ----------

  /** A set line: no AI, no waiting. */
  #say(line, interruptible = true) {
    this.#token(line, true, interruptible);
    this.#emit('goose', { text: line });
    this.#record('goose', line);
    const last = this.messages.at(-1);
    if (last.role === 'assistant') last.content += ` ${line}`;
    else this.messages.push({ role: 'assistant', content: line });
    if (this.turn) this.turn.closed = true;
  }

  #token(token, last, interruptible = true) {
    this.#voice(token);
    this.send({ type: 'text', token, last, ...(interruptible ? {} : { interruptible: false }) });
  }

  #honk() {
    this.voiceEndsAt = Math.max(Date.now(), this.voiceEndsAt) + 900;
    this.send({ type: 'play', source: `${this.config.publicUrl}/audio/honk.wav`, interruptible: false });
    this.#emit('honk');
  }

  #voice(text) { this.voiceEndsAt = Math.max(Date.now(), this.voiceEndsAt) + text.length * MS_PER_CHAR; }

  #record(who, text) { this.transcript.push({ who, text, stage: this.interview.stage }); }

  #emit(type, detail = {}) { this.onEvent({ type, ...detail }); }

  #state() {
    const { stage, role, index, mood } = this.interview.s;
    this.#emit('state', { stage, role, number: index + 1, total: this.config.questions, mood });
  }

  #after(name, ms, run) {
    this.#stop(name);
    this.timers.set(name, setTimeout(() => { this.timers.delete(name); if (!this.ended) run(); }, ms));
  }

  #stop(name) {
    clearTimeout(this.timers.get(name));
    this.timers.delete(name);
  }
}

/** The part of his line the caller heard. Twilio reports the words up to the interruption. */
export function heardPart(full, utterance) {
  const heard = utterance.trim();
  const at = full.indexOf(heard);
  return at === -1 ? heard : full.slice(0, at + heard.length);
}

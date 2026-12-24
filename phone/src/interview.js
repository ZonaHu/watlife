// Where the interview stands. Plain rules, no AI: the model proposes a move, this file decides what it means.
import { OPENERS, ROLES, questionSet } from './questions.js';

const MAX_FOLLOW_UPS = 1;
const MAX_STAYS = 3;
const MAX_THEIR_QUESTIONS = 2;
const MOVES = new Set(['follow', 'next', 'stay', 'done']);

const words = (text) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];

export class Interview {
  constructor({ count = 3, rnd = Math.random } = {}) {
    this.count = count;
    this.rnd = rnd;
    this.s = {
      stage: 'role',             // role → questions → theirs → verdict
      role: null,
      set: [OPENERS[Math.floor(rnd() * OPENERS.length)]],
      index: 0,
      followUps: 0,
      stays: 0,
      theirQuestions: 0,
      mood: 50,                  // 0 ruffled … 100 charmed
      moved: false,
    };
  }

  get stage() { return this.s.stage; }

  snapshot() { return structuredClone(this.s); }
  restore(snapshot) { this.s = structuredClone(snapshot); }

  setRole(role) {
    const s = this.s;
    if (!(role in ROLES) || (s.role && s.index > 0)) return;
    s.role = role;
    s.set = [s.set[0], ...questionSet(role, this.count, this.rnd).slice(1)];
  }

  moves(late = false) {
    const s = this.s;
    if (s.stage === 'role') return ['next', 'stay'];
    if (s.stage === 'questions') {
      const moves = ['next'];
      if (s.followUps < MAX_FOLLOW_UPS && !late) moves.unshift('follow');
      if (s.stays < MAX_STAYS) moves.push('stay');
      return moves;
    }
    if (s.stage === 'theirs') return s.theirQuestions < MAX_THEIR_QUESTIONS && !late ? ['stay', 'done'] : ['done'];
    return [];
  }

  /** What the private note is written from. */
  view({ late = false, cutOff = null, timesCutOff = 0, rambled = false } = {}) {
    const s = this.s;
    const next = s.stage === 'role' ? s.set[0] : late ? undefined : s.set[s.index + 1];
    return {
      stage: s.stage, role: s.role, number: s.index + 1, total: this.count,
      current: s.set[s.index], next, moves: this.moves(late), late, cutOff, timesCutOff, rambled,
    };
  }

  /** Called before each reply: the reply may make one move. */
  open() { this.s.moved = false; }

  cue(name, arg, { late = false } = {}) {
    const s = this.s;
    if (name === 'role') return this.setRole(arg);
    if (name === 'warmer') s.mood = Math.min(100, s.mood + 12);
    if (name === 'colder') s.mood = Math.max(0, s.mood - 12);
    if (!MOVES.has(name) || s.moved) return;
    s.moved = true;

    if (s.stage === 'role') {
      if (name === 'next') s.stage = 'questions';
    } else if (s.stage === 'questions') {
      if (name === 'next') this.#advance(late);
      else if (name === 'follow') s.followUps += 1;
      else s.stays += 1;
    } else if (s.stage === 'theirs') {
      if (name === 'done' || s.theirQuestions > MAX_THEIR_QUESTIONS) s.stage = 'verdict';
      else s.theirQuestions += 1;
    }
  }

  /** The reply is complete. If it forgot its move, work out from the words what it did. */
  settle(reply, { late = false } = {}) {
    const s = this.s;
    if (!s.role && s.stage === 'questions') this.setRole('other');
    if (s.moved) return;
    const next = this.view({ late }).next;
    const said = new Set(words(reply));
    const asked = next?.ask ? words(next.ask) : [];
    const overlap = asked.length ? asked.filter((w) => said.has(w)).length / asked.length : 0;
    this.cue(overlap > 0.7 ? 'next' : 'stay', undefined, { late });
    if (!s.role && s.stage === 'questions') this.setRole('other');
  }

  #advance(late) {
    const s = this.s;
    s.followUps = 0;
    s.stays = 0;
    if (late || s.index + 1 >= this.count) s.stage = 'theirs';
    else s.index += 1;
  }

  finish() { this.s.stage = 'verdict'; }
}

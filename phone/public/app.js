import { openOffice } from './desk.js';
import { Line, Speaker, listener } from './phone.js';

const $ = (id) => document.getElementById(id);
const MARKS = {
  structure: 'Told it in order', specifics: 'Real details', ownership: 'What you did', listening: 'Answered the question',
};
const JOBS = { software: 'Software', data: 'Data', product: 'Product', hardware: 'Hardware', finance: 'Finance' };
const STAMPS = { hired: 'Hired', 'call back': 'Call back', honk: 'Honk' };

let office = { set() {}, honk() {} };
document.fonts.load('800 40px Slip').catch(() => {}).then(() => {
  try { office = openOffice($('desk')); } catch (error) { console.warn('No 3D here:', error.message); }
});

function show(id) {
  for (const slip of ['message', 'live', 'card']) $(slip).hidden = slip !== id;
  document.body.classList.toggle('calling', id === 'live');
}

// ---------- the message slip ----------

const info = await fetch('/api/line').then((r) => r.json()).catch(() => ({}));
$('hours').textContent = info.cardHours ?? 24;
if (info.phoneNumber) {
  const a = document.createElement('a');
  a.href = `tel:${info.phoneNumber.replace(/[^+\d]/g, '')}`;
  a.textContent = info.phoneNumber;
  $('number').replaceChildren(a);
} else {
  $('number').textContent = 'not connected yet';
}
$('practice').hidden = !info.simulator;

async function lookUp(code) {
  const response = await fetch(`/api/card/${code}`).catch(() => null);
  if (response?.ok) return response.json();
  throw new Error(response?.status === 429 ? 'That is a lot of guesses. Wait a minute and try again.'
    : response?.status === 404 ? 'No notes under that code. Check the digits. Notes are deleted after a day.'
      : 'Could not reach the office. Check your connection and try again.');
}

$('lookup').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $('code').value.replace(/\D/g, '');
  $('lookup-problem').textContent = '';
  if (code.length !== 6) { $('lookup-problem').textContent = 'The code has six digits.'; return; }
  try { showCard(await lookUp(code)); } catch (error) { $('lookup-problem').textContent = error.message; }
});

// ---------- the notes ----------

function showCard(card) {
  $('card-role').textContent = JOBS[card.role] ?? 'Other job';
  $('score').textContent = card.outOfTen;
  $('stamp').textContent = STAMPS[card.verdict];
  $('sample').hidden = !card.sample;
  $('marks').replaceChildren(...Object.entries(MARKS).map(([key, label]) => {
    const { score, why } = card.marks[key];
    const row = document.createElement('div'); row.className = 'mark';
    const name = document.createElement('b'); name.textContent = label;
    const pips = document.createElement('span'); pips.className = 'pips'; pips.setAttribute('role', 'img'); pips.setAttribute('aria-label', `${score} out of 5`);
    for (let i = 1; i <= 5; i += 1) { const pip = document.createElement('i'); if (i <= score) pip.className = 'on'; pips.append(pip); }
    const reason = document.createElement('p'); reason.textContent = why;
    row.append(name, pips, reason);
    return row;
  }));
  const quote = (id, text) => { $(id).textContent = text ? `“${text}”` : ''; };
  quote('best-quote', card.best.quote); $('best-why').textContent = card.best.why;
  quote('fix-quote', card.fix.quote); $('fix-problem').textContent = card.fix.problem;
  $('fix-rewrite').textContent = card.fix.rewrite;
  $('drill').textContent = card.drill;
  office.set({ mood: card.outOfTen * 10, speaking: false, thinking: false, listening: false });
  show('card');
  $('pad').scrollIntoView();
}
$('print').addEventListener('click', () => print());
$('again').addEventListener('click', () => { office.set({ mood: 50 }); show('message'); });

// ---------- a call ----------

window.speechSynthesis?.getVoices();         // so that the voices are there when the first call starts

let line = null, code = null, gooseLine = null;

function write(who, text) {
  const li = document.createElement('li');
  if (who === 'you') li.className = 'you';
  li.append(text);
  $('script').append(li);
  $('script').scrollTop = $('script').scrollHeight;
  return li;
}

function event(e) {
  if (e.type === 'state') {
    $('mood').setAttribute('aria-valuenow', e.mood);
    $('mood').firstElementChild.style.width = `${e.mood}%`;
    office.set({ mood: e.mood });
    $('progress').textContent = { role: 'What job?', questions: `Question ${e.number} of ${e.total}`, theirs: 'Your turn to ask', verdict: 'The verdict' }[e.stage];
  } else if (e.type === 'caller') {
    write('you', e.text); gooseLine = null;
    office.set({ listening: false });
  } else if (e.type === 'thinking' || e.type === 'deliberating') {
    office.set({ thinking: true });
  } else if (e.type === 'listening') {
    office.set({ listening: true });
  } else if (e.type === 'cut') {
    gooseLine?.classList.add('cut'); gooseLine = null;
  } else if (e.type === 'card') {
    code = e.code;
  }
}

function newSpeaker(muted) {
  let shown = '';
  return new Speaker({
    muted,
    onSpeaking: (speaking) => office.set(speaking ? { speaking, thinking: false, listening: false } : { speaking }),
    onHonk: () => { office.honk(); const li = write('goose', 'HONK'); li.classList.add('honk'); gooseLine = null; shown = ''; },
    onProgress: (heard) => {
      if (!gooseLine || heard.length < shown.length) { gooseLine = write('goose', ''); }
      shown = heard;
      gooseLine.textContent = heard.trim();
      $('script').scrollTop = $('script').scrollHeight;
    },
  });
}

function startCall() {
  code = null; gooseLine = null;
  $('script').replaceChildren();
  office.set({ mood: 50, ringing: true });
  setTimeout(() => office.set({ ringing: false }), 900);
  show('live');
  const speaker = newSpeaker(false);
  line = new Line({ path: '/practice', onEvent: event, speaker, onClose: () => ended() });
  line.begin();
  // Twilio speaks the greeting itself. Here the browser has to.
  const greet = (e) => { if (e.type === 'goose' && !greeted) { greeted = true; speaker.words(e.text, true); } };
  let greeted = false;
  line.ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.type === 'x-event') greet(m.event); });
  $('words').focus({ preventScroll: true });
}

async function ended() {
  line = null;
  office.set({ speaking: false, thinking: false, listening: false });
  if (code) return showCard(await lookUp(code));
  return show('message');
}

const ears = listener({
  onPartial: (text) => line?.partial(text),
  onFinal: (text) => line?.say(text),
  onProblem: (problem) => { $('talk').disabled = true; $('talk').textContent = problem === 'not-allowed' ? 'Microphone is blocked. Type instead' : 'Speech recognition failed. Type instead'; },
});
if (!ears) { $('talk').disabled = true; $('talk').textContent = 'No speech recognition here. Type instead'; }

const press = () => { if ($('talk').disabled || !line) return; line.cutIn(); $('talk').classList.add('on'); $('talk').textContent = 'Listening. Let go when done'; ears.start(); };
const release = () => { if (!$('talk').classList.contains('on')) return; $('talk').classList.remove('on'); if (!$('talk').disabled) $('talk').textContent = 'Hold to talk'; ears.stop(); };
$('talk').addEventListener('pointerdown', (e) => { $('talk').setPointerCapture(e.pointerId); press(); });
for (const type of ['pointerup', 'pointercancel']) $('talk').addEventListener(type, release);
$('talk').addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
$('talk').addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });

$('say').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('words').value.trim();
  if (!text || !line) return;
  line.cutIn(); line.say(text); $('words').value = '';
});
for (const button of document.querySelectorAll('[data-key]')) button.addEventListener('click', () => { line?.cutIn(); line?.key(button.dataset.key); });
$('hang-up').addEventListener('click', () => line?.hangUp());
$('practice').addEventListener('click', startCall);

// ---------- ?watch=KEY shows a real call as it happens, without sound ----------

const watchKey = new URLSearchParams(location.search).get('watch');
if (watchKey) {
  $('controls').hidden = true;
  let following = null, speaker = newSpeaker(true);
  $('progress').textContent = 'Waiting for a call';
  show('live');
  const watch = () => {
    const socket = new Line({
      path: `/watch?key=${encodeURIComponent(watchKey)}`, speaker,
      onClose: () => setTimeout(watch, 3000),
      onEvent: (e) => {
        if (following && e.call !== following) return;
        if (!following) { following = e.call; code = null; $('script').replaceChildren(); show('live'); speaker = newSpeaker(true); }
        event(e);
        if (e.type === 'goose') speaker.words(e.text, !e.streaming && !e.filler);
        if (e.type === 'goose-done') speaker.words('', true);
        if (e.type === 'honk') speaker.honk();
        if (e.type === 'cut') speaker.interrupt();
        if (e.type === 'ended') {
          following = null;
          office.set({ speaking: false, thinking: false, listening: false });
          $('progress').textContent = 'Waiting for a call';
          if (code) lookUp(code).then(showCard).catch(() => {});
        }
      },
    });
    return socket;
  };
  watch();
}

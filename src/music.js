// Background music, made on the fly with Web Audio: soft pads, a few electric-piano notes, a quiet
// bass and (by day) a brushed beat. Nothing is downloaded; every sound is synthesised here.
// Browsers only allow sound after a click or tap, so it starts from a button.

const PROGS = [
  // chords as MIDI notes (low to high); each lasts one bar
  [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], // Fmaj7 Em7 Dm7 Cmaj7
  [[45, 52, 55, 60], [41, 48, 52, 57], [48, 52, 55, 59], [43, 50, 55, 57]], // Am7 Fmaj7 Cmaj7 G6
  [[50, 57, 60, 65], [43, 50, 53, 59], [48, 55, 59, 64], [45, 52, 55, 60]], // Dm9 G7 Cmaj7 Am7
];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createMusic() {
  let ctx = null, master = null, wet = null, noise = null, timer = null;
  let on = false, mood = { night: 0 };
  let next = 0, step = 0, prog = PROGS[0], seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  function init(given) {
    ctx = given || new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    // a small room: generated impulse response
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    wet = ctx.createGain();
    wet.gain.value = 0.32;
    wet.connect(verb).connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    seed = (Date.now() % 100000) + 1;
  }
  const out = (g, dry = 1, rev = 1) => { if (dry) g.connect(master); if (rev) { const s = ctx.createGain(); s.gain.value = rev; g.connect(s).connect(wet); } };

  function pad(notes, t, dur) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100 - 520 * mood.night;
    lp.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 1.1);
    g.gain.setValueAtTime(0.05, t + dur - 0.2);
    g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
    lp.connect(g);
    out(g, 1, 0.9);
    for (const m of notes) for (const [type, det, lvl] of [['triangle', -6, 1], ['sawtooth', 7, 0.18]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type;
      o.frequency.value = hz(m);
      o.detune.value = det;
      og.gain.value = lvl;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 1.6);
    }
  }
  function key(m, t, vel) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09 * vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
    out(g, 1, 0.8);
    for (const [mul, lvl] of [[1, 1], [2, 0.22], [3.01, 0.06]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = hz(m) * mul;
      og.gain.value = lvl;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 1.7);
    }
  }
  function bass(m, t, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = hz(m - 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    out(g, 1, 0);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g);
    out(g, 1, 0);
    o.start(t);
    o.stop(t + 0.32);
  }
  function hat(t, lvl) {
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    g.gain.setValueAtTime(lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
    s.connect(hp).connect(g);
    out(g, 1, 0.2);
    s.start(t, rnd() * 0.5);
    s.stop(t + 0.08);
  }

  /** Schedule a little ahead of the clock, one eighth note at a time. */
  function tick(until = ctx.currentTime + 0.25) {
    const bpm = 74 - 12 * mood.night, eighth = 30 / bpm;
    while (next < until) {
      const bar = Math.floor(step / 8) % 4, e = step % 8, chord = prog[bar];
      if (e === 0) {
        if (bar === 0 && step > 0 && rnd() < 0.5) prog = PROGS[Math.floor(rnd() * PROGS.length)];
        pad(prog[bar].slice(1), next, eighth * 8);
        bass(prog[bar][0], next, eighth * 3.5);
      }
      if (e === 4) bass(prog[bar][0] + (rnd() < 0.3 ? 7 : 0), next, eighth * 3);
      // a few notes from the chord, an octave up; fewer at night
      if (rnd() < (e % 2 ? 0.18 : 0.42) * (1 - 0.45 * mood.night)) key(chord[1 + Math.floor(rnd() * 3)] + 12 + (rnd() < 0.2 ? 12 : 0), next + (e % 2 ? eighth * 0.08 : 0), 0.6 + rnd() * 0.4);
      // brushed beat by day only
      const beat = 1 - mood.night;
      if (beat > 0.3) {
        if (e === 0 || (e === 5 && rnd() < 0.5)) kick(next);
        if (e % 2 === 1) hat(next + eighth * 0.06, 0.035 * beat);
        if (e === 4) hat(next, 0.05 * beat);
      }
      next += eighth;
      step++;
    }
  }

  function start() {
    if (!ctx) init();
    if (ctx.state === 'suspended') ctx.resume();
    on = true;
    next = Math.max(next, ctx.currentTime + 0.1);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.75, ctx.currentTime, 0.8);
    if (!timer) timer = setInterval(() => tick(), 60);
  }
  function stop() {
    on = false;
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    setTimeout(() => { if (!on && timer) { clearInterval(timer); timer = null; } }, 1200);
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });

  return {
    get on() { return on; },
    toggle() { if (on) stop(); else start(); return on; },
    start, stop,
    /** For checking by ear: render `sec` seconds offline and return the stereo samples. */
    async render(sec, night = 0) {
      const live = { ctx, master, wet, noise, next, step, prog, mood };
      const off = new OfflineAudioContext(2, Math.ceil(sec * 44100), 44100);
      init(off);
      master.gain.value = 0.75;
      mood = { night };
      next = 0.05; step = 0; prog = PROGS[0];
      tick(sec - 1.5);
      const buf = await off.startRendering();
      ({ ctx, master, wet, noise, next, step, prog, mood } = live);
      return [buf.getChannelData(0), buf.getChannelData(1)];
    },
    /** night: 0 by day, 1 at night (slower, darker, no drums). */
    setMood(m) { mood = { ...mood, ...m }; },
  };
}

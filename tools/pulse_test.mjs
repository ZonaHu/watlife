// How often one visitor's browser reports, and that no play time is lost by reporting less.
import assert from 'node:assert/strict'

let clock = 0, base = 0, timers = [], listeners = {}, posts = [], status = 204
const store = new Map()
const set = (name, value) => Object.defineProperty(globalThis, name, {value, configurable: true, writable: true})
const timer = (every) => (fn, ms) => { const t = {fn, at: clock + ms, every: every && ms}; timers.push(t); return t }
const clear = (t) => { timers = timers.filter((x) => x !== t) }
const on = (type, fn) => (listeners[type] ??= []).push(fn)
const fire = (type) => (listeners[type] || []).forEach((fn) => fn({}))
Date.now = () => base + clock
set('performance', {now: () => clock})
set('setTimeout', timer(false)); set('setInterval', timer(true)); set('clearTimeout', clear); set('clearInterval', clear)
set('localStorage', {getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k)})
set('location', {search: '', hostname: 'campus.sola-spin.com'}); set('navigator', {locks: {request: async (name, fn) => fn()}}); set('matchMedia', () => ({matches: false}))
set('window', {addEventListener: on})
set('document', {addEventListener: on, referrer: '', visibilityState: 'visible', hidden: false, documentElement: {lang: 'zh'}})
set('fetch', async (url, o) => { posts.push({...JSON.parse(o.body), at: clock}); return {ok: status < 400, status} })

// Moves time forward, touching the page every 20 seconds so play time keeps counting.
async function pass(seconds) {
  for (let i = 0; i < seconds; i++) {
    clock += 1000
    for (const t of [...timers]) if (timers.includes(t) && t.at <= clock) { if (t.every) t.at += t.every; else clear(t); t.fn() }
    if (clock % 20000 === 0) fire('pointerdown')
    await null
  }
}
async function show(visible) { document.hidden = !visible; document.visibilityState = visible ? 'visible' : 'hidden'; fire('visibilitychange'); await pass(1) }
let run = 0
async function open(at = '2026-09-22T15:00:00Z') {
  timers = []; listeners = {}; posts = []; clock = 0; status = 204; base = Date.parse(at); store.clear(); document.hidden = false; document.visibilityState = 'visible'
  return (await import('../src/pulse.js?' + ++run)).pulse
}
const total = (name) => posts.reduce((n, p) => n + (p.d[name] || 0), 0)

{ // Someone who leaves after a few seconds is still a visitor.
  await open(); await pass(3); await show(false)
  assert.deepEqual([posts.length, total('visit'), total('pv')], [1, 1, 1])
}
{ // A normal visit: one report on arrival, one on leaving, with everything done in between.
  const pulse = await open(); pulse('play'); await pass(30); pulse('enroll'); await pass(90); pulse('decade'); await pass(60); await show(false)
  assert.equal(posts.length, 2); assert.equal(total('visit'), 1); assert.equal(total('enroll'), 1); assert.equal(total('decade'), 1); assert.equal(total('play'), 1)
  assert(Math.abs(total('sec') - 180) <= 2, 'seconds ' + total('sec'))
}
{ // Half an hour without leaving: a report carries at most 600 seconds, so none may be cut off.
  const pulse = await open(); pulse('play'); await pass(1800); await show(false)
  assert(posts.length <= 5, 'reports ' + posts.length); assert(posts.every((p) => (p.d.sec || 0) <= 600)); assert(Math.abs(total('sec') - 1800) <= 5, 'seconds ' + total('sec'))
}
{ // Switching tabs every 20 seconds for 20 minutes must not mean a report each time.
  const pulse = await open(); pulse('play')
  for (let i = 0; i < 30; i++) { await pass(20); await show(false); await pass(18); await show(true) }
  pulse('poster'); await pass(200); await show(false)
  assert(posts.length <= 12, 'reports ' + posts.length); assert.equal(total('visit'), 1); assert.equal(total('poster'), 1); assert(Math.abs(total('sec') - 830) <= 40, 'seconds ' + total('sec'))
}
{ // Held-back time from before midnight (Toronto) belongs to that day; the new day is a new visit.
  const pulse = await open('2026-09-23T03:50:00Z'); pulse('play')
  for (let i = 0; i < 5; i++) { await pass(20); await show(false); await show(true) }
  await pass(30); pulse('decade'); await show(false); await pass(700); await show(true); await pass(15)
  const days = Object.groupBy(posts, (p) => p.day)
  assert.deepEqual(Object.keys(days), ['2026-09-22', '2026-09-23'])
  assert(days['2026-09-22'].some((p) => p.d.decade)); assert(days['2026-09-23'].some((p) => p.d.visit)); assert.equal(total('visit'), 2)
}
{ // A report the server could not take is sent again with the next one, under the same id.
  const pulse = await open(); pulse('play'); status = 503; await pass(12); status = 204; await pass(20); await show(false)
  assert.equal(posts.length, 3); assert.equal(posts[0].id, posts[1].id); assert.notEqual(posts[1].id, posts[2].id)
}
{ // Switched off means nothing is sent.
  await open(); timers = []; listeners = {}; store.set('watlife-stats-off', '1'); const {pulse} = await import('../src/pulse.js?' + ++run); pulse('play'); await pass(60); assert.equal(posts.length, 0)
}
process.stdout.write('visitor reports ok\n')

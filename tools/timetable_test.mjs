// The timetable page: which buildings can be picked, how far apart they are, and what it says about each change of class.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campus, clean, encode, decode, dayPlan, minutesOnFoot, verdict, hhmm, toMinutes, SAMPLE, PACES, LIMIT } from '../src/timetable/rules.js';

const data = JSON.parse(readFileSync('public/campus.json', 'utf8'));
const map = campus(data);

// ---- buildings: the codes on a student's schedule, each once
for (const code of ['MC', 'M3', 'DC', 'E7', 'QNC', 'TC', 'RCH', 'OPT', 'STC', 'AL', 'HH', 'PAC', 'NH', 'V1', 'REV', 'CMH', 'UWP', 'SJ2']) assert.ok(map.get(code), `${code} cannot be picked`);
assert.equal(map.get('PSE'), undefined, 'E7 should be listed under the code students use');
assert.equal(new Set(map.list.map((b) => b.code)).size, map.list.length);
assert.ok(map.list.length >= 55 && map.list.every((b) => b.name && b.doors.length), 'a building has no name or no door');
assert.ok(map.list.filter((b) => b.home).length >= 5, 'the residences are missing');
// Most buildings have entrances on the map. The rest fall back to the nearest footpath.
assert.ok(map.list.filter((b) => b.mapped).length >= 45, 'too few buildings found their mapped entrances');

// ---- distances run from the middle of one building to the middle of the next
const metres = (a, b) => map.way(a, b).metres;
assert.equal(metres('MC', 'MC'), 0);
assert.ok(metres('MC', 'M3') < 260, `MC and M3 are neighbours, not ${Math.round(metres('MC', 'M3'))} m apart`);
assert.ok(metres('MC', 'DC') < 260 && metres('DC', 'C2') < 200 && metres('MC', 'QNC') < 200);
assert.ok(metres('STC', 'OPT') > 700 && metres('STC', 'OPT') < 1000, `STC to OPT: ${Math.round(metres('STC', 'OPT'))} m`);
assert.ok(metres('MC', 'E7') > 450 && metres('MC', 'E7') < 700, `MC to E7: ${Math.round(metres('MC', 'E7'))} m`);
for (const [a, b] of [['MC', 'E7'], ['RCH', 'AL'], ['V1', 'DC'], ['PAC', 'OPT']]) {
  const there = map.way(a, b), back = map.way(b, a);
  assert.ok(Math.abs(there.metres - back.metres) < 30, `${a} and ${b}: ${Math.round(there.metres)} m one way, ${Math.round(back.metres)} m back`);
  assert.ok(Math.abs(there.metres - there.outdoors - there.indoors) < 1e-6 && there.pts.length >= 2 && there.indoors > 0);
}

// ---- time on foot and the verdict
assert.equal(minutesOnFoot(0, 'normal'), 0);
assert.equal(minutesOnFoot(1, 'normal'), 1);
assert.equal(minutesOnFoot(PACES.normal * 7, 'normal'), 7);
assert.equal(minutesOnFoot(PACES.normal * 7 + 1, 'normal'), 8);
assert.ok(minutesOnFoot(600, 'slow') > minutesOnFoot(600, 'normal') && minutesOnFoot(600, 'normal') > minutesOnFoot(600, 'fast'));
assert.equal(minutesOnFoot(600, 'no such pace'), minutesOnFoot(600, 'normal'));
assert.deepEqual([verdict(10, 8), verdict(10, 9), verdict(10, 10), verdict(10, 11), verdict(-10, 0), verdict(0, 0)], ['ok', 'tight', 'tight', 'late', 'clash', 'ok']);
assert.deepEqual([hhmm(510), hhmm(0), hhmm(1439), toMinutes('08:30'), toMinutes('23:59'), toMinutes('8:30'), toMinutes('24:00'), toMinutes('')], ['08:30', '00:00', '23:59', 510, 1439, null, null, null]);

// ---- what is kept from storage or a shared link
const kept = clean({
  home: 'V1', pace: 'fast',
  items: [
    { days: [4, 0, 2, 2], start: 510, end: 560, at: 'MC', name: '  MATH 135\u0007  ' },
    { days: [1, 3], start: 600, end: 680, at: 'DC', name: 'CS 135; a,b' },
    { days: [1], start: 600, end: 600, at: 'DC', name: 'no length' },
    { days: [5], start: 600, end: 680, at: 'DC', name: 'Saturday' },
    { days: [1], start: 600, end: 680, at: 'NOWHERE', name: 'no such building' },
    { days: [1], start: 600.5, end: 680, at: 'DC', name: 'half a minute' },
    { days: 'Mon', start: 600, end: 680, at: 'DC' },
    null,
  ],
}, map);
assert.deepEqual(kept, {
  home: 'V1', pace: 'fast',
  items: [{ days: [0, 2, 4], start: 510, end: 560, at: 'MC', name: 'MATH 135' }, { days: [1, 3], start: 600, end: 680, at: 'DC', name: 'CS 135; a,b' }],
});
assert.deepEqual(clean(null, map), { home: '', pace: 'normal', items: [] });
assert.deepEqual(clean({ home: 'NOWHERE', pace: 'sprint', items: 'x' }, map), { home: '', pace: 'normal', items: [] });
assert.equal(clean({ items: [{ days: [0], start: 600, end: 660, at: 'MC', name: 'x'.repeat(200) }] }, map).items[0].name.length, 24);
assert.equal(clean({ items: Array.from({ length: LIMIT + 20 }, () => ({ days: [0], start: 600, end: 660, at: 'MC', name: '' })) }, map).items.length, LIMIT);

// ---- a shared link carries the home and the classes, not the walking pace
const link = encode(kept);
assert.ok(/^[A-Za-z0-9;,%._~!*'()-]+$/.test(link), `not safe after a # in an address: ${link}`);
assert.deepEqual(decode(link, map), { ...kept, pace: 'normal' });
assert.deepEqual(decode(encode({ home: '', pace: 'normal', items: [kept.items[0]] }), map).items, [kept.items[0]]);
for (const bad of ['', '2;V1;1,510,560,MC,x', '1', '1;V1', '1;V1;1,510,560', '1;V1;9,510,560,MC,x', '1;V1;1,510,560,MC,%E0%A4%A', '<script>', '1;V1;' + 'x'.repeat(9000)]) assert.equal(decode(bad, map), null, `should not open: ${bad.slice(0, 40)}`);
assert.equal(decode('1;NOWHERE;1,510,560,MC,x', map).home, '');

// ---- one day: when to leave, then each change of class
const day = dayPlan(clean({
  home: 'V1',
  items: [
    { days: [0], start: 630, end: 680, at: 'OPT', name: 'C' },
    { days: [0], start: 510, end: 560, at: 'MC', name: 'A' },
    { days: [0], start: 570, end: 620, at: 'STC', name: 'B' },
    { days: [0], start: 670, end: 720, at: 'OPT', name: 'D' },
    { days: [1], start: 510, end: 560, at: 'MC', name: 'another day' },
  ],
}, map), 0, map);
assert.deepEqual(day.map((r) => r.kind), ['leave', 'class', 'change', 'class', 'change', 'class', 'change', 'class']);
assert.deepEqual(day.filter((r) => r.kind === 'class').map((r) => r.item.name), ['A', 'B', 'C', 'D']);
const [leave, toB, toC, toD] = day.filter((r) => r.kind !== 'class');
assert.equal(leave.by, 510 - leave.minutes);
assert.ok(leave.minutes === minutesOnFoot(map.way('V1', 'MC').metres, 'normal') && leave.from === 'V1' && leave.to === 'MC');
assert.deepEqual([toB.gap, toB.verdict, toB.from, toB.to], [10, 'ok', 'MC', 'STC']);
assert.deepEqual([toC.gap, toC.verdict], [10, 'late']);
assert.ok(toC.minutes > 10 && Math.round(toC.metres) === Math.round(metres('STC', 'OPT')));
assert.deepEqual([toD.gap, toD.verdict, toD.metres, toD.minutes], [-10, 'clash', 0, 0]);
assert.deepEqual(dayPlan(clean({ items: [{ days: [2], start: 510, end: 560, at: 'MC', name: 'A' }] }, map), 2, map).map((r) => r.kind), ['class']);
assert.deepEqual(dayPlan(clean({ home: 'MC', items: [{ days: [2], start: 510, end: 560, at: 'MC', name: 'A' }] }, map), 2, map).map((r) => r.kind), ['class']);
assert.deepEqual(dayPlan(clean(null, map), 0, map), []);
// A slower walker gets a later verdict on the same change.
const slow = dayPlan(clean({ pace: 'slow', items: [{ days: [0], start: 510, end: 560, at: 'MC', name: 'A' }, { days: [0], start: 570, end: 620, at: 'E7', name: 'B' }] }, map), 0, map)[1];
const fast = dayPlan(clean({ pace: 'fast', items: [{ days: [0], start: 510, end: 560, at: 'MC', name: 'A' }, { days: [0], start: 570, end: 620, at: 'E7', name: 'B' }] }, map), 0, map)[1];
assert.ok(slow.minutes > fast.minutes && fast.verdict === 'ok');

// ---- the example shows an easy change and one that cannot be made
const example = clean(SAMPLE, map);
assert.equal(example.items.length, SAMPLE.items.length, 'the example names a building that is not on the map');
const verdicts = [0, 1, 2, 3, 4].flatMap((d) => dayPlan(example, d, map)).filter((r) => r.kind === 'change').map((r) => r.verdict);
assert.ok(verdicts.includes('ok') && verdicts.includes('late') && !verdicts.includes('clash'), `the example has ${verdicts}`);

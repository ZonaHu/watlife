// Walking routes between buildings have to stay close to an independent pedestrian router.
// With footpaths alone, DC to C2 came out as 849 m instead of about 110 m, because the short way uses a service road.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { footways, doorways, router, building, entrances } from '../src/footways.js';

const data = JSON.parse(readFileSync('public/campus.json', 'utf8'));
const net = footways(data), doors = doorways(data), find = router(net);
const door = (code) => {
  const b = building(data, code);
  assert.ok(b, `no building called ${code} on the map`);
  return doors.door(b.c[0], b.c[1]);
};

// The game stores footpath node numbers, so the footpaths keep their numbers and everything new comes after them.
assert.deepEqual(net.nodes.slice(0, data.walk.nodes.length), data.walk.nodes);
assert.ok(net.nodes.length > data.walk.nodes.length, 'no roads or plazas were added to the footpaths');

// Metres on foot between the same door points, from routing.openstreetmap.de (OSRM foot profile) on 21 December 2026.
// That router reads the same OpenStreetMap data (ODbL) and also stays outdoors, so this checks the network, not the map.
const REFERENCE = [
  ['MC', 'DC', 117], ['DC', 'C2', 113], ['C2', 'EIT', 76], ['MC', 'RCH', 364], ['DC', 'E5', 281], ['DC', 'E6', 492],
  ['MC', 'AL', 401], ['UWP', 'DC', 870], ['V1', 'MC', 638], ['REV', 'E2', 1175], ['MC', 'OPT', 665], ['DC', 'STJ', 543],
  ['AL', 'E5', 576], ['PAC', 'E6', 713], ['CMH', 'MC', 838], ['MC', 'PSE', 540], ['HH', 'E5', 669], ['RCH', 'PAS', 461],
  ['B1', 'STC', 292], ['B2', 'C2', 179], ['MKV', 'PHY', 1101], ['SLC', 'EV1', 648], ['LIB', 'ESC', 265], ['SLC', 'HH', 626],
  ['LHI', 'BMH', 246], ['PHY', 'STC', 299], ['AHS', 'MC', 350], ['E2', 'PSE', 582], ['DWE', 'AL', 364], ['CPH', 'DC', 492],
];
for (const [a, b, metres] of REFERENCE) {
  const r = find(door(a), door(b));
  assert.ok(r, `${a} to ${b}: no route`);
  assert.ok(Math.abs(r.len - metres) <= Math.max(metres * 0.12, 40), `${a} to ${b}: ${Math.round(r.len)} m here, ${metres} m on the reference router`);
}

// Every building with a code can be reached from every other, and a route runs from one door to the other.
const codes = [...new Set(data.buildings.filter((b) => !(b.k === 'part' && b.parent >= 0) && b.r).map((b) => b.r))];
assert.ok(codes.length >= 55, `expected the campus buildings, found ${codes.length} codes`);
const at = new Map(codes.map((c) => [c, door(c)]));
for (const a of codes) for (const b of codes) {
  if (a === b) continue;
  const r = find(at.get(a), at.get(b));
  assert.ok(r, `${a} to ${b}: no route`);
  assert.deepEqual([r.pts[0], r.pts.at(-1)], [at.get(a), at.get(b)].map((n) => [net.nodes[n * 2], net.nodes[n * 2 + 1]]), `${a} to ${b} does not run door to door`);
  assert.ok(Math.abs(r.cum.at(-1) - r.len) < 1e-6 && r.cum.length === r.pts.length, `${a} to ${b}: lengths do not match the points`);
}
// A door is a footpath node outside every building, as before.
for (const n of at.values()) assert.ok(n >= 0 && n < data.walk.nodes.length / 2);

// Along a road people keep to the right-hand side, 1 m beyond the edge, and use the middle only to step on and off.
const toy = {
  buildings: [], plazas: [],
  walk: { nodes: [0, 0, 10, 0, 110, 0, 120, 0], edges: [0, 1, 2, 3] },
  roads: [{ k: 'major', w: 10, p: [10, 0, 60, 0, 110, 0] }, { k: 'path', w: 2, p: [0, 0, 10, 0] }],
};
const toyNet = footways(toy), walked = router(toyNet)(0, 3);
assert.deepEqual(walked.pts, [[0, 0], [10, 0], [16, 6], [60, 6], [104, 6], [110, 0], [120, 0]]);
assert.ok(Math.abs(walked.len - (20 + 88 + 2 * Math.hypot(6, 6))) < 1e-9);
assert.equal(router(toyNet)(0, 0).len, 0);

// With several doors at each end, the best pair wins once the metres for reaching each door are added.
const best = router(toyNet).best([{ n: 0, d: 50 }, { n: 1, d: 5 }], [{ n: 2, d: 0 }, { n: 3, d: 30 }]);
assert.deepEqual([best.from.n, best.to.n, best.pts[0], best.pts.at(-1)], [1, 2, [10, 0], [110, 0]]);
assert.equal(router(toyNet).best([{ n: 0, d: 0 }], []), null);
assert.ok(router(toyNet).joined(0, 3));

// Entrances come from the map: the main ones and the plain ones, on the building or on one of its parts.
const mc = entrances(data, building(data, 'MC'));
assert.ok(mc.length >= 3 && mc.every((e) => Number.isFinite(e.x) && Number.isFinite(e.z)), `MC has ${mc.length} mapped entrances`);
assert.deepEqual(entrances({ buildings: [], pois: [{ k: 'entrance=main', x: 5, z: 0 }, { k: 'entrance=emergency', x: 0, z: 5 }, { k: 'entrance=yes', x: 5, z: 5 }] }, { p: [0, 0, 10, 0, 10, 10, 0, 10] }), [{ x: 5, z: 0 }]);

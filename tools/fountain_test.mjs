// The fountain by MC: it sits where the map puts it, with its four benches, and no footpath runs through the water.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { byFountain } from '../src/detail/fountain.js';

const data = JSON.parse(fs.readFileSync(new URL('../public/campus.json', import.meta.url)));
const pool = data.water.find((w) => w.n === 'Break');
assert.ok(pool && pool.p.length === 8, 'the pool is on the map, with four corners');
const benches = data.pois.filter((p) => byFountain(p, data));
assert.equal(benches.length, 4, 'four benches stand round it');
assert.equal(data.pois.filter((p) => p.k === 'amenity=bench').length - benches.length > 50, true, 'every other bench is left alone');
assert.equal(byFountain(benches[0], { water: [] }), false, 'no pool, no fountain');

const x = pool.p.filter((_, i) => !(i % 2)).reduce((a, b) => a + b) / 4, z = pool.p.filter((_, i) => i % 2).reduce((a, b) => a + b) / 4;
let near = 99;
for (const r of data.roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
  const [a, b, c, d] = r.p.slice(i, i + 4), l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l));
  near = Math.min(near, Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) - r.w / 2);
}
assert.ok(near > 2.6, `paths stay clear of the pool (${near.toFixed(1)} m)`);
console.log('fountain: ok');

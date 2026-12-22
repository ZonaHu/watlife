// Something in the way must not leave a rider standing: the help never steers against them.
import assert from 'node:assert/strict';
import { along } from '../src/ride/steer.js';

const only = (...open) => (a) => open.some(([from, to]) => a >= from && a <= to);
assert.equal(along(0, () => false), 0, 'no way past: no turn');
assert.equal(along(0, () => true), .15, 'the smallest turn that will do');
assert.equal(along(0, only([-.6, -.4])), -.5, 'to whichever side is open');
assert.equal(along(-1, () => true), -.15, 'both sides open: the way the rider is turning');
assert.equal(along(1, () => true), .15);
assert.equal(along(1, only([-.6, -.1])), 0, 'turning left with only the right open: leave them to it');
assert.equal(along(-1, only([.1, .6])), 0);
assert.equal(along(1, only([-.2, -.1], [.7, 1])), .75, 'a wider turn their way beats a small one against them');
// held to the left, with a gap on the right that is nearer: the heading has to keep going left until it is through
for (const side of [1, -1]) {
  let h = 0, n = 0; const open = (x) => x * side < -.3 || x * side > 2;
  while (!open(h) && n++ < 600) { const by = along(side, (a) => open(h + a)); h += side * 1.05 / 60 + Math.max(-4.5 / 60, Math.min(4.5 / 60, by)); }
  assert.ok(h * side > 2, `turned through, not stuck (${h.toFixed(2)} after ${n} frames)`);
}
console.log('steer: ok');

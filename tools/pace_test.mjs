// A device that stays slow gives up pixels, then effects. A smooth one, and one that gains nothing, keep a sharp picture.
import assert from 'node:assert/strict';
import { pace, software } from '../src/pace.js';

/** Play `seconds` on a device whose frames take `ms(dpr, eased)`, and list what it gave up. */
function play(dpr, ms, { seconds = 90, floor, ease = true } = {}) {
  const log = [];
  const p = pace({ dpr, floor, size: (v) => log.push(v), ease: ease ? (on) => log.push(on ? 'plain' : 'full') : null });
  for (let t = 0; t < seconds;) { const dt = ms(p.dpr, p.eased) / 1000; p.tick(dt); t += dt; }
  return log;
}
const graphics = (cost, script = 4) => (dpr, eased) => script + cost * dpr * dpr * (eased ? 0.8 : 1);

assert.deepEqual(play(1, graphics(10)), [], 'a smooth 1x monitor is left alone');
assert.deepEqual(play(2, graphics(4)), [], 'a smooth phone is left alone');
assert.deepEqual(play(1, () => 1000 / 30), [], 'a browser capped at 30 frames a second stays at 1x');
assert.deepEqual(play(1, graphics(50)), [0.75], 'a slow 1x monitor draws fewer pixels, and stops when that is enough');
assert.deepEqual(play(2, graphics(18)), [1.75, 1.5, 1.25, 1], 'a sharp screen comes down to 1x first');
assert.deepEqual(play(1, graphics(700)), [0.5, 'plain'], 'a very slow device goes straight to the floor and stays there');
assert.deepEqual(play(1, graphics(2400), { seconds: 30 }), [0.5, 'plain'], 'frames over a quarter of a second count too');
assert.deepEqual(play(1, () => 70), [0.75, 0.5, 'plain', 'full', 1], 'if the graphics are not the problem, the sharp picture comes back');
assert.deepEqual(play(1, () => 70, { ease: false }), [0.75, 0.5, 1], 'the same without effects to turn down');
assert.deepEqual(play(2, graphics(900), { floor: 1 }), [1], 'recordings never go below 1x');

// Coming back to the tab, or one long task, is not a slow device.
const log = [], p = pace({ dpr: 1, size: (v) => log.push(v) });
for (let i = 0; i < 60 * 60; i++) p.tick(i % 300 === 299 ? 30 : 1 / 60);
assert.deepEqual(log, [], 'single long frames change nothing');

for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)',
  'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Apple Software Renderer']) assert.ok(software(name), name);
for (const name of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'Apple GPU', 'Adreno (TM) 640', 'Mali-G78', '', undefined]) assert.ok(!software(name), String(name));
console.log('slow devices: fewer pixels first, plain light last, sharp again when it does not help');

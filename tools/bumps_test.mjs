// You must not be able to ride through a bench, a post, a parked car or a person.
// A bench seat is lower than the 62 cm step you can climb, so the height map alone let bikes roll straight over it.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bumpMap, crowdAside } from '../src/ride/bumps.js';

const scene = new THREE.Scene(), add = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); scene.add(m); return m; };
const ground = add(60, .1, 60, 0, -.05, 0);
add(1.8, .06, .45, 5, .46, 0); // bench seat
add(6, .16, 6, -10, .08, 0); // kerb
add(3, .2, 3, 0, 3, 12); // canopy overhead
const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, 1.1, 8), undefined, 2); [[0, 5], [0, -5]].forEach(([x, z], i) => posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, .55, z))); scene.add(posts);
scene.updateMatrixWorld(true);
const bumps = bumpMap({ scene, skip: (o) => o === ground, floor: (x) => (Math.abs(x + 10) < 3 ? .16 : 0), H: 30 });
bumps.disc(15, 15, .3);
assert.ok(bumps.near(5, 0, .3), 'bench seat'); assert.ok(bumps.near(5, .45, .3), 'front of the bench'); assert.ok(!bumps.near(5, 1.2, .3), 'space in front of the bench');
for (const z of [5, -5]) assert.ok(bumps.near(.1, z, .3), 'post at ' + z);
assert.ok(bumps.near(15, 15, .3), 'tree trunk'); assert.ok(!bumps.near(-10, 0, .3), 'a kerb can be climbed'); assert.ok(!bumps.near(0, 12, .3), 'you fit under a canopy'); assert.ok(!bumps.near(2, 2, .3), 'open ground');

// Ride at walkers head-on, slightly off centre, and past somebody on a seat.
function meet(at, seated, free, speed = 6) {
  const mesh = { count: 1, instanceMatrix: { count: 1, array: new Float32Array(16) } }, anim = new Float32Array(4), a = mesh.instanceMatrix.array, aside = crowdAside([{ mesh, attr: { iAnim: { array: anim } } }], free);
  let near = 9, z = -10, held = false; const dt = 1 / 60;
  for (let i = 0; i < 60 * 5; i++) {
    a.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, at, 0, 0, 1]); anim.set([0, 0, seated ? 1 : 0, 0]); // the simulation places everybody again each frame
    aside.step({ x: 0, y: 0, z, heading: 0, speed, wide: 1.15, back: 1, dt }); if (aside.at(0, z + speed * dt, .3, { x: 0, z })) held = true; else z += speed * dt;
    near = Math.min(near, Math.hypot(a[12], a[14] - z));
  }
  return { near, held };
}
for (const at of [0, .1, -.1, .5, -.9]) { const r = meet(at, false, () => true); assert.ok(r.near > .55, `walker at ${at}: ${r.near.toFixed(2)} m`); assert.ok(!r.held, 'a walker with room steps aside in time'); }
for (const at of [0, .2, -.2]) { const r = meet(at, true, () => true); assert.ok(r.held && r.near > .4, `seated person at ${at}: ${r.near.toFixed(2)} m`); }
{ const r = meet(0, false, () => false); assert.ok(r.near > .55, `walker with no room: ${r.near.toFixed(2)} m`); }
console.log('obstacles ok');

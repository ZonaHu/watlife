// Who carries a bag: packChance 0 means nobody does, and asking for none must not reshuffle the rest of the outfit.
import assert from 'node:assert/strict'
import {People, randomLook} from '../src/detail/people.js'
import {mulberry32} from '../src/util.js'

let totes = 0
for (let seed = 0; seed < 500; seed++) {
  const none = randomLook(mulberry32(seed), 0), some = randomLook(mulberry32(seed), 0.0001)
  assert.equal(none.bag, 0, `seed ${seed} still carries a bag`)
  if (some.bag === 2) totes++
  assert.deepEqual({...none, bag: 0}, {...some, bag: 0})
}
assert.ok(totes > 100 && totes < 200, `totes should stay common outdoors, got ${totes}`)

// The height of the seat above the floor travels with each figure, in the figure's own scale.
const people = new People(2, {value: 0})
people.put(0, 0, 0.12, 0, 0, 0, 0, 1, 1.2, 0.12)
people.put(1, 0, 0, 0, 0)
assert.ok(Math.abs(people.attr.iLift.getX(0) - 0.1) < 1e-6)
assert.equal(people.attr.iLift.getX(1), 0)
console.log('bags ok', totes)

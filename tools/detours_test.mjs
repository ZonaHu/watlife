import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {detourSample,compareOuting,rankBoard,compareRanks,simulate,valid,RULES,replayHead,calendar,checkpoints,applyAction} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const source=detourSample(true),before=JSON.stringify(source)
const point=line=>({at:line.head.now,n:line.head.log.length})
const board=await rankBoard(create,source,point(source))
console.log(board.jobs)
const ids=board.jobs.map(j=>j.id)
const lines=await compareRanks(create,board,ids)
console.log(lines.map(l=>[l.firstRound,l.stats.work]))
assert.equal(board.jobs.length,8)
assert.equal(board.jobs.filter(j=>j.offer).length,1)
assert.deepEqual(lines.map(l=>[l.stats.work?.city,l.choiceNo]),[['Toronto',2],['Palo Alto',2]])
// The other life never ends up at the job the first one matched, whatever the order.
const [turned,only,none]=await Promise.all([ids.slice().reverse(),[6],[0]].map(order=>compareRanks(create,board,order)))
assert.deepEqual(turned.map(l=>[l.stats.work?.city,l.choiceNo]),[['Waterloo',2],['Montréal',4]])
assert.deepEqual(only.map(l=>l.stats.work?.city),['Waterloo','Toronto'])
assert.deepEqual(none.map(l=>l.firstRound),[null,'Ring Road Systems'])
assert.equal(JSON.stringify(source),before)
await assert.rejects(compareRanks(create,board,[0,0]))
for(const l of lines){
 assert(valid(l.head)); assert.deepEqual(await simulate(create,l),l.stats)
}
const sim=create(),days=calendar(sim)
for(const e of lines[0].head.log){sim.advance((e[0]-sim.now)/1000);applyAction(sim,e)}
assert(days.some(x=>x.kind==='rank'))
assert(checkpoints(lines[0],days).some(x=>x.kind==='rank'&&x.n===15))
const sample=detourSample(false)
for(const [id,n] of [['goose',2],['desk',2],['spice',10],['link',0]]){
 const pair=await compareOuting(create,sample,point(sample),id,n)
 console.log(id,pair.map(l=>[l.stats.energy,l.stats.stress]))
 for(const l of pair){
   assert(valid(l.head));assert.deepEqual(await simulate(create,l),l.stats)
 }
 assert.notDeepEqual(pair[0].stats,pair[1].stats)
}
console.log('PASS detours')

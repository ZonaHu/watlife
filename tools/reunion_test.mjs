import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {episode,keepsake} from '../src/life/contacts.js'
import {compareReplies,detourSample,valid,RULES,replayHead,checkpoints,summary,fork} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const sample=detourSample(false),before=JSON.stringify(sample)
const load=line=>replayHead(create,line.head)
const sim=await load(sample),control=await load(sample)
assert.deepEqual(create().contacts(),[])
const [dc,pac]=sim.contacts()
assert.notEqual(dc.id,pac.id)
assert.deepEqual(summary(sim),summary(control))
assert(!sim.playerReply('pac',4))
assert(!sim.playerReply('xxx',1))
assert(!valid({...sample.head,log:[...sample.head.log,[sim.now,'bond','dc',false]]}))
assert(sim.playerReply('pac',0))
assert(!sim.playerReply('pac',1))
assert(sim.playerReply('dc',1))
assert(sim.lifeStats().friends.some(x=>x.id===pac.id))
const skip=()=>sim.advance((sim.term.next-sim.now)/1000+10)
skip();skip()
assert(sim.contacts().every(w=>w.available))
assert.equal(sim.contacts()[1].id,pac.id)
assert(sim.playerReply('pac',1));skip();assert(sim.playerReply('pac',0));skip()
const end=sim.contacts()[1]
assert(!end.available&&!end.waiting)
assert(!episode(end.key,end.history).options.length)
assert(keepsake(end))
const pair=await compareReplies(create,sample,'dc')
assert.equal(before,JSON.stringify(sample))
for(const line of pair){
 assert(valid(line.head))
 const state=await load(line)
 assert.deepEqual(summary(state),line.stats)
 const w=state.contacts()[0]
 assert(w.available&&w.id===dc.id)
 const point=checkpoints(line,[]).find(p=>p.kind==='bond')
 const fresh=await load(fork(line,point))
 assert.deepEqual(fresh.contacts(),control.contacts())
}
assert.notEqual(keepsake(pair[0].stats.contacts[0]),keepsake(pair[1].stats.contacts[0]))
const second=await compareReplies(create,pair[0],'dc')
assert.deepEqual(second.map(l=>l.stats.contacts[0].history.map(h=>h.answer)),[[0,0],[0,1]])
assert.deepEqual(pair[0].stats.contacts[0].history.map(h=>h.answer),[0])
const ac=new AbortController()
ac.abort()
await assert.rejects(compareReplies(create,sample,'dc',ac.signal),/cancel/)
for(const key of ['dc','pac'])for(let i=0;i<8;i++){
 const history=[]
 for(let j=0;j<3;j++){
  assert.equal(episode(key,history).options.length,2)
  history.push({answer:i>>j&1})
  assert(keepsake({key,history}))
 }
 assert(episode(key,history).text)
}
console.log('PASS both contacts, 16 paths, missed terms, replay, same-tick fork, nested branches, cancellation')

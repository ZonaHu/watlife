import assert from 'node:assert/strict'
import {createLife} from '../src/life/core.js'
import {draw} from '../src/life/chance.js'
import {episode,keepsake} from '../src/life/contacts.js'
import {memories} from '../src/life/memories.js'
import {compareReplies,detourSample,replayHead,summary,valid,RULES} from '../src/life/parallel.js'
import {readFileSync} from 'node:fs'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:2,places})
for(const key of ['mc','slc']){
 for(let i=0;i<8;i++){
  let h=[]
  for(let j=0;j<3;j++){
   assert.equal(episode(key,h).options.length,2)
   h.push({answer:i>>j&1})
   assert(keepsake({key,history:h}))
  }
  assert(!episode(key,h).options.length)
 }
}
const set=new Set(['2026F','2027W','2027S','2027F','2028W','2028S','2028F','2029W'].map(t=>draw(RULES.seed,'cs','UWP',t)))
assert.equal(set.size,8)
for(const i of set)assert.equal(episode('ring',[],i).options.length,2)
const demo=detourSample(false),before=JSON.stringify(demo)
for(const key of ['mc','slc','ring']){
 const branches=await compareReplies(create,demo,key)
 assert.equal(before,JSON.stringify(demo))
 const souvenirs=[]
 for(const line of branches){
  const sim=await replayHead(create,line.head)
  assert(valid(line.head))
  assert.deepEqual(line.stats,summary(sim))
  const who=sim.contacts().find(c=>c.key===key)
  const snap=memories(sim,line.head.log)
  souvenirs.push(snap.souvenirs[0])
  assert.equal(keepsake(who),snap.souvenirs[0])
  assert.equal(who.history.length,1)
  assert(who.available)
 }
 assert.notEqual(souvenirs[0],souvenirs[1])
}
console.log('PASS 16 story paths, 8 events, branches, keepsakes, replay')
const life=create(),secret='Never print me'
const p=life.join({name:secret,program:'math',traits:{ability:.97,diligence:.95}})
p.auto=true
const log=[[life.now,'join',{program:p.program,name:secret}]]
for(let i=0;i<24&&!['graduated','withdrawn'].includes(p.status);i++){
 const w=life.contacts().find(x=>x.key==='ring')
 if(w?.available){
  assert(life.playerReply('ring',i%2))
  assert(!life.playerReply('ring',i%2))
  log.push([life.now,'bond','ring',i%2])
 }
 life.advance((life.term.next-life.now)/1000+10)
}
const m=memories(life,log)
console.log('ending',p.status,m.terms,m.jobs,m.next,m.souvenirs.length)
assert(m.done&&m.date===p.gradTerm)
assert(!JSON.stringify(m).includes(secret))
assert.equal(m.jobs,p.coop.history.length)
assert.equal(m.terms,p.transcript.length)
assert.equal(m.next,p.outcome.where)
assert(m.souvenirs.length>=5)
console.log('PASS complete graduation, privacy, chronology')

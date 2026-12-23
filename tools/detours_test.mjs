import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {payOf} from '../src/life/pay.js'
import {detourSample,compareOuting,rankBoard,compareRanks,simulate,valid,RULES,replayHead,calendar,checkpoints,applyAction} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const source=detourSample(true),before=JSON.stringify(source)
const point=line=>({at:line.head.now,n:line.head.log.length})
const board=await rankBoard(create,source,point(source))
const names=list=>list.map(j=>`${j.employer} · ${j.city} · ${j.status} · ${j.currency} ${j.hourly}`)
console.log(names(board.jobs))
assert.deepEqual(board.jobs.map(j=>j.status),['ranked','ranked','ranked','none','ranked','ranked','offer','ranked'])
// The number behind Ranked stays with the employer, as on the real form.
assert(board.jobs.every(j=>!('rank' in j)&&!('filled' in j)&&!('fit' in j)))
const VALLEY=4,OFFER=6,form=(...pairs)=>Object.assign([10,10,10,0,10,10,10,10],Object.fromEntries(pairs))
const lines=await compareRanks(create,board,form([VALLEY,1],[OFFER,1]))
console.log(lines.map(l=>[l.match,l.stats.work]))
// An offer ranked 1 always matches. Without it, the ranked job in Palo Alto comes next, paid in U.S. dollars.
assert.deepEqual(lines.map(l=>[l.stats.work.city,l.stats.work.currency]),[['Toronto','CAD'],['Palo Alto','USD']])
assert.deepEqual(lines[0].match,{lost:[],id:OFFER,mark:1,status:'offer'})
const [gamble,blank,refuse]=await Promise.all([form([VALLEY,1],[OFFER,6]),form(),[0,0,0,0,0,0,0,0]].map(marks=>compareRanks(create,board,marks)))
assert.deepEqual(gamble.map(l=>l.match.id),[VALLEY,undefined])
assert.deepEqual(gamble[1].match.lost.includes('Ring Road Systems'),true)
assert.deepEqual(blank.map(l=>l.match.id),[undefined,OFFER])
assert.deepEqual(refuse.map(l=>l.match.id),[undefined,OFFER])
for(const bad of [[],[1,2],[1,1,1,1,1,1,1,11],[1,1,1,1,1,1,1,1.5],[1,1,1,1,1,1,1,null]])await assert.rejects(compareRanks(create,board,bad))
// Saves from before the ranking form hold an ordered list, and must keep their result.
const old={...source.head,log:[source.head.log[0],...[608102,608103,608118].map(id=>[Date.parse('2027-01-11T07:00:00Z'),'job',id,null])]}
const kept=await Promise.all([[0,1],[1,0]].map(async order=>{
 const head={...old,now:board.until,log:[...old.log,[source.head.now,'rank',order,null]]}
 assert(valid(head));return (await replayHead(create,head)).player.coop.job.employer}))
assert.deepEqual(kept,['Laurel Creek Software','校内 编程语言实验室'])
// Pay stays inside the ranges the university published for 2025.
for(let k=0;k<6;k++)for(const employer of ['Foothill Circuits','Fogline Systems','Ring Road Systems','Quiet Loon Labs']){
 const us=payOf({employer,city:'Palo Alto'},'cs',k),ca=payOf({employer,city:'Toronto'},'cs',k)
 assert(us.currency==='USD'&&us.hourly>[27.67,33.31,45.38,47.03,48.43,52.36][k]&&us.hourly<[57.21,70,73.56,77,67.5,80][k])
 assert(ca.currency==='CAD'&&ca.hourly>17.2&&ca.hourly<46)
}
assert.equal(JSON.stringify(source),before)
for(const l of lines){
 assert(valid(l.head)); assert.deepEqual(await simulate(create,l),l.stats)
}
const sim=create(),days=calendar(sim)
for(const e of lines[0].head.log){sim.advance((e[0]-sim.now)/1000);applyAction(sim,e)}
assert(days.some(x=>x.kind==='rank'))
assert(checkpoints(lines[0],days).some(x=>x.kind==='rank'&&x.n===13))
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

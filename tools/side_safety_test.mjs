import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {detourSample,valid,RULES,replayHead,rankBoard,compareRanks,compareOuting,MIN,openBook,KEY} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const sample=detourSample(false),h=sample.head,point={at:h.now,n:1}
for(const [k,a,b] of [['rank',[0,0],null],['rank',[1,-1],null],['rank',[1,11],'form'],['rank',[],'form'],['rank',[1,2.5],'form'],['outing','link',5],['outing','spice',NaN],['outing','goose',-1],['outing','fake',0]]){
  assert(!valid({...h,log:[...h.log,[h.now,k,a,b]]}))
}
const sim=await replayHead(create,h)
assert(!sim.playerRank([1]))
assert(sim.playerOuting('goose',0))
assert(!sim.playerOuting('goose',2))
const storage=new Map([['uw-campus-life',JSON.stringify(h)]])
const store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
const book=openBook(store),other=openBook(store)
const pair=await compareOuting(create,sample,point,'spice',8)
assert(book.add(pair))
const before=storage.get(KEY)
assert(!other.add(pair))
assert.equal(storage.get(KEY),before)
assert.equal(storage.get('uw-campus-life'),JSON.stringify(h))
assert.equal(openBook(store).lines.length,3)
const r=detourSample(true)
const ranked=await replayHead(create,r.head)
assert.equal(ranked.rankings().length,8)
assert(!ranked.playerRank([8]))
// With three applications the board is shorter, and a job that is not on it is refused.
const short=await replayHead(create,{...r.head,log:r.head.log.slice(0,4)})
assert(short.rankings().length<7&&!short.playerRank([7]))
assert(!ranked.playerRank([1,1],'form')&&!ranked.playerRank([1,1,1,1,1,1,1,11],'form'))
assert(ranked.playerRank([]))
ranked.advance(7*24*3600)
assert.equal(ranked.player.coop.stage,'continuous')
const abort=new AbortController()
abort.abort()
await assert.rejects(rankBoard(create,r,{at:r.head.now,n:r.head.log.length},abort.signal),/cancel/)
console.log('PASS invalid actions, duplicate outing, v2 import, stale tab, opt out, cancellation')

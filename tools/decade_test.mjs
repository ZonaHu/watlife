import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {replay,step,autoplay,campus,menu,ending} from '../src/decade/model.js'
import {archive} from '../src/decade/archive.js'
import {createLife} from '../src/life/core.js'
import {openBook,coOpSample,applicationBoard,compareApplications,valid,fork,RULES,replayHead} from '../src/life/parallel.js'
const c=campus(),run=(p='')=>replay(c,p?p.split(' '):[])
const paths={
 unicorn:'',sold:'hack cali velocity found raise scale scale sell angel angel angel angel angel',
 retired:'hack cali velocity found raise scale scale sell',
 bay:'hack cali velocity bay',seattle:'hack cali velocity bay sea',toronto:'solo local return tor',
 prof:'lab ura phd school',research:'solo local return school teach teach teach teach teach teach teach teach teach',
 cafe:'hack local velocity bay cafe',
 serial:'hack cali velocity found scale found customer customer customer customer customer customer customer',
 founder:'hack cali velocity found customer customer customer customer customer customer customer customer customer'
}
for(const [id,path] of Object.entries(paths)){
 const s=autoplay(run(path))
 assert.equal(ending(s),id)
 assert.equal(s.i,13);assert.deepEqual(s,replay(c,s.picks))
 console.log(id,s.wealth,s.value,s.payout)
}
const f=run('hack cali velocity found'),cash=step(f,'raise')
assert(cash.stake===42&&cash.cash>f.cash&&cash.wealth-f.wealth<20)
const lost=step(f,'scale')
assert(lost.track==='reset'&&lost.value===0&&lost.stake===0)
const broken=run('hack cali velocity found raise scale raise scale raise scale scale scale scale')
assert(broken.breaks>0&&!broken.connected)
const safe=autoplay(f)
assert(safe.connected&&safe.wealth<safe.value)
assert.throws(()=>step(safe,'found'))
const storage={data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)}}
const book=openBook(storage),old=openBook(storage),demo=archive(book,true,storage)
assert(demo.keep(c,safe.picks))
assert.equal(storage.data.size,1)
const snap={...c,mode:'real'}
const a=archive(book,false,storage)
assert(a.keep(snap,safe.picks))
assert(!archive(old,false,storage).keep(snap,safe.picks))
assert(book.restart());assert(!book.current.decades)
assert.equal(a.all().length,1)
assert.equal(demo.all().length,1)
assert(a.keep(snap,autoplay(run(paths.bay)).picks))
assert.equal(a.all().length,2)
assert(book.switchTo(1));assert.equal(book.current.decades.length,1)
const source=coOpSample(),plan={at:source.head.now,n:source.head.log.length,picks:['hack','cali','velocity']}
const line={...source,plan,decades:book.current.decades}
const before=JSON.stringify(line)
assert(!fork(line,{at:plan.at-1,n:0}).plan)
const later=fork(line,plan)
assert.deepEqual(later.plan,plan);assert(!later.decades)
assert.equal(before,JSON.stringify(line))
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const board=await applicationBoard(create,source,plan)
const candidate=board.jobs.find(j=>j.city==='San Francisco')
assert(candidate)
const [bay,oldLine]=await compareApplications(create,board,[candidate.id,608119])
assert(valid(bay.head)&&valid(oldLine.head))
assert.equal(oldLine.stats.work.city,'Waterloo')
const real=await replayHead(create,bay.head)
console.log('valley posting',candidate.city,'match',real.player.coop.job?.city)
assert.equal(real.player.coop.job?.city,candidate.city)
assert(campus(real).bay)
assert.equal(before,JSON.stringify(line))
console.log('PASS company, burnout, relationships, archives, fork inheritance and co-op')

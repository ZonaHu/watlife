import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {coOpSample,applicationBoard,compareApplications,simulate,RULES,valid,openBook} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync('proof/places.json'))
const create=()=>createLife({seed:RULES.seed,perCohort:20,places})
const source=coOpSample(),before=JSON.stringify(source)
const board=await applicationBoard(create,source,{at:source.head.now,n:source.head.log.length})
assert.equal(board.round,2)
const ids=[608116,608119]
const lines=await compareApplications(create,board,ids)
console.log(lines.map(l=>[l.stats.work,l.stats.status,new Date(l.head.now)]))
assert(lines.every(l=>valid(l.head)&&l.stats.work?.employer===l.posting.employer))
assert.deepEqual(lines.map(l=>l.stats.work.city),['Toronto','Waterloo'])
assert.notEqual(lines[0].stats.work.hourly,lines[1].stats.work.hourly)
assert.equal(lines[0].head.now,lines[1].head.now)
assert.deepEqual(lines[0].head.log.slice(0,-1),lines[1].head.log.slice(0,-1))
assert.equal(JSON.stringify(source),before)
await assert.rejects(compareApplications(create,board,[ids[0],ids[0]]))
await assert.rejects(compareApplications(create,board,[-1,ids[0]]))
const ctrl=new AbortController();ctrl.abort()
await assert.rejects(compareApplications(create,board,ids,ctrl.signal),/cancel/)
for(const l of lines)assert.deepEqual(await simulate(create,l),l.stats)
const storage=new Map([['uw-campus-life',JSON.stringify(source.head)]])
const store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
const book=openBook(store);assert(book.add(lines));assert.equal(book.current.id,1)
assert(book.switchTo(3));assert.equal(openBook(store).current.stats.work.city,'Waterloo')
assert.equal(storage.get('uw-campus-life'),JSON.stringify(source.head))
console.log('PASS original retained, two distinct real matches, independent replays, cancellation, invalid inputs, reload')

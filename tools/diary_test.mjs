import {strict as assert} from 'node:assert'
import {openBook,coOpSample,fork} from '../src/life/parallel.js'
import {memory,diary,view} from '../src/life/workday.js'
const s=new Map(),db={getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v)}
const book=openBook(db)
const line=coOpSample()
assert(book.add([line,line]))
const stale=openBook(db)
const d={route:'board',answers:'01',at:line.head.now,n:2}
assert(book.recordDay(2,d));assert(!book.recordDay(2,d))
assert.equal(book.current.id,1)
assert(!stale.recordDay(3,d))
assert(!book.lines[2].workday)
assert.equal(memory(openBook(db).lines[1])[0],'Jo')
assert(!fork(book.lines[1],{at:d.at-1,n:1},'').workday)
assert(!fork(book.lines[1],{at:d.at,n:1},'').workday)
assert.deepEqual(fork(book.lines[1],d,'').workday,d)
for(const route of ['desk','board']){
 const titles=new Set()
 for(const answers of ['00','01','10','11']){
  const entry={workday:{route,answers}}
  titles.add(memory(entry)[1])
  assert(view(route,answers).includes(memory(entry)[0]))
 }
 assert.equal(titles.size,4)
}
assert(!diary({workday:{route:'desk',answers:'xx'}}))
console.log('PASS both jobs, eight endings, stale writes, other lives unchanged, rewind')

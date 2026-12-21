import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createLife} from '../src/life/core.js'
import {DAY,MIN,RULES,applyAction,checkpoints,fork,valid,replayHead} from '../src/life/parallel.js'
const places=JSON.parse(readFileSync(new URL('../proof/places.json',import.meta.url)))
const H=60*MIN
function run(fresh=true){
 const l=createLife({seed:RULES.seed,perCohort:20,places})
 const log=[]
 const doIt=(...args)=>{const e=[l.now,...args];log.push(e);applyAction(l,e)}
 const until=at=>l.advance((at-l.now)/1000)
 doIt('join',{program:'se',name:'Jordan',...(fresh?{termLife:1}:{})})
 return {l,p:l.player,doIt,until,log}
}
{
 const {l,p,doIt,until}=run(false)
 assert(!l.termPlan().active)
 until(l.termPlan().brief)
 assert(l.campusChoice('enable'))
 assert(!l.termPlan().active)
 until(l.term.next)
 assert(l.termPlan().active)
}
for(const mode of ['off','auto','manual']){
 const {l,p,doIt,until}=run()
 const c=p.courses[0]
 if(mode!=='auto')doIt('review',0,true)
 if(mode==='manual'){doIt('do','study',c.code);until(l.now+H)}
 until(l.termPlan().at)
 assert.equal(p.act,'midterm')
 assert.equal(l.playerDo('home'),false)
 until(l.termPlan().at+H)
 if(mode==='manual'){assert(c.midPrep>=59);assert(!c.finalPrep)}
 until(l.term.examEnd)
 console.log(c.code,mode,Math.floor(c.midPrep||0),Math.floor(c.finalPrep||0),c.midterm,c.final,c.grade)
 if(mode==='off')assert(!c.midPrep&&!c.finalPrep&&c.midterm<50&&c.final<50&&c.grade<50)
 if(mode==='auto')assert(c.grade>=50&&c.midterm>=50&&c.final>=50)
 if(mode==='manual')assert(c.midterm>=50&&c.final<50)
}
for(const choice of ['move','exam','interview','default']){
 const {l,p,doIt,until,log}=run()
 doIt('room','221')
 until(l.term.next)
 until(l.termPlan().brief)
 const q=l.termPlan()
 assert(q.clash)
 const iv=p._ivs[0]
 if(choice!=='move'){until(q.at-30*MIN);assert(!l.campusChoice('move'))}
 if(choice!=='default'){
   doIt('campus',choice)
   const line={head:{...RULES,now:l.now,log},marks:[],styles:[]}
   assert(valid(line.head))
   assert(!valid({...line.head,log:[...log,[l.now,'room','321']]}))
   const mark=checkpoints(line,[]).find(e=>e.kind==='clash')
   const branch=fork(line,mark,'again')
   assert.equal(branch.head.log.at(-1)[1],'room')
   assert(!l.campusChoice('exam'))
   const copy=await replayHead(()=>createLife({seed:RULES.seed,perCohort:20,places}),branch.head)
   assert.equal(copy.player.decor,'221')
   assert.equal(copy.termPlan().clash.choice,null)
   const alt=choice==='interview'?'exam':'interview'
   assert(copy.campusChoice(alt))
   copy.advance((q.at+H-copy.now)/1000)
   assert.equal(copy.player.courses[0].midterm===0,alt==='interview')
   assert.equal(p.clash.choice,choice)
   console.log('independent fork',alt,copy.player.courses[0].midterm)
 }
 until(q.at)
 if(choice==='interview')assert.equal(l.interviewNow().employer,iv.employer)
 until(q.day+DAY+8*H)
 const c=p.courses[0]
 console.log(choice,c.midterm,iv.done,iv.withdrawn)
 assert.equal(p.decor,'221')
 assert.equal(!!iv.done,choice==='move'||choice==='interview')
 assert.equal(c.midterm===0,choice==='interview')
 if(choice==='exam'||choice==='default')assert(iv.withdrawn)
}
console.log('PASS')

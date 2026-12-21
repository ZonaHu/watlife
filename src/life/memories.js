import {EN} from '../locale.js'
import {episode,keepsake,termLabel,title} from './contacts.js'
import {outcome} from './detours.js'
import {PROGRAMS} from './programs.js'
const t=(z,e)=>EN?e:z
const names={goose:t('大鹅追人','Goose chase'),desk:'DC',link:t('连廊','Tunnels'),spice:'Lazeez'}
const program=key=>EN?PROGRAMS[key].name:PROGRAMS[key].zh
// Explicit allowlist. Neither student names nor transcript/financial data enter the poster.
export function memories(life,log){
 const p=life.player
 if(!p)return example()
 const stats=life.lifeStats(),items=[],collect=[]
 const jobs=p.coop.history
 const done=p.status==='graduated'
 const date=done?p.gradTerm:life.term.id
 const add=(term,head,text,little,details)=>{items.push({term,head,text,details});if(little)collect.push(little)}
 let start=log.length-1
 while(start>=0&&log[start][1]!=='join')start--
 const trail=log.slice(Math.max(0,start))
 const first=trail[0]?.[0]
 const termOf=ms=>{const d=new Date(ms),m=d.getUTCMonth();return d.getUTCFullYear()+(m<4?'W':m<8?'S':'F')}
 add(first?termOf(first):p.transcript[0]?.termId||date,'1A',program(p.program))
 for(const j of jobs)add(j.termId,j.city||'Co-op',[j.role,j.employer].filter(Boolean).join(' · '),j.city&&t('在 '+j.city+' 实习','Co-op in '+j.city))
 for(const who of p._contacts?life.contacts():[]){
  for(let i=0;i<who.history.length;i++){
   const stamp=keepsake({...who,history:who.history.slice(0,i+1)})
   const h=who.history[i]
   const reply=episode(who.key,who.history.slice(0,i),h.event).options[h.answer]
   const follow=episode(who.key,who.history.slice(0,i+1),who.history[i+1]?.event)
   const received=h.term!==life.term.id||i<who.history.length-1
   add(h.term,title(who.key),stamp,stamp,[
     t('我：','Me · ')+reply,received?(follow.echo||follow.text):t('已寄出','Sent')
   ])
  }
 }
 for(const [at,kind,id,n] of trail){
  if(kind==='outing'){
   const label=names[id]+' · '+outcome(id,n,EN)
   add(termOf(at),t('课间','Between classes'),label,label)
  }else if(kind==='rank')add(termOf(at),'WaterlooWorks',t('交了志愿表','Submitted my rankings'),'Ranking Day')
 }
 if(!collect.length&&p.transcript.length){
   const code=p.transcript[0].courses[0]?.code
   if(code)collect.push(t('第一学期的 '+code,'First term · '+code))
 }
 const idx=s=>+s.slice(0,4)*3+'WSF'.indexOf(s.at(-1))
 items.sort((a,b)=>idx(a.term)-idx(b.term))
 const next=done?(p.outcome?.where||t('毕业','Graduated')):p.status==='withdrawn'?t('离开校园','Left campus'):termLabel(date)+' · '+p.level
 if(next)add(date,done?t('毕业去向','After Waterloo'):t('这一页','So far'),next)
 return {done,date,next,items,program:program(p.program),friends:stats.friendCount,jobs:jobs.length,
   souvenirs:[...new Set(collect.reverse().filter(Boolean))],terms:p.transcript.length}
}
function example(){
 const prog=program('se'),next=t('留在滑铁卢读研','Graduate school in Waterloo')
 const souvenirs=[t('粉领带围巾','Pink tie scarf'),t('半页证明','Half a proof'),t('周三老位子','Wednesday table')]
 return {demo:true,done:true,date:'2031W',program:prog,terms:8,jobs:5,friends:12,next,souvenirs,items:[
   {term:'2026F',head:'1A',text:prog},{term:'2027W',head:'MC 1085',text:souvenirs[1]},
   {term:'2027S',head:'Toronto',text:t('第一份开发实习','First developer co-op')},
   {term:'2028F',head:'SLC',text:souvenirs[2]},{term:'2030F',head:'PAC',text:souvenirs[0]},
   {term:'2031W',head:t('毕业去向','After Waterloo'),text:next}]}
}

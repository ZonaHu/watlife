import {validReply} from './contacts.js';
import {validRanks,validMarks,validResult,alternative} from './detours.js';
// Each branch owns its inputs. Checkpoints reference a log prefix, including the
// count for two decisions made while the clock is stopped. Never edit a v2 save.
import {msg} from '../locale.js';
export const KEY='watlife-parallel-v1';
export const MIN=60000, DAY=1440*MIN;
export const RULES={v:2, seed:20260907};
const initial=Date.parse('2026-09-07T07:00:00Z');
const fresh=(id,look=null)=>({id,look,head:null,stats:null,marks:[],styles:[{at:0,n:0,look}]});
export function valid(head) {
  if(!head || head.seed!==RULES.seed || head.v!==RULES.v || !Number.isFinite(head.now)
    || head.now<initial || !Array.isArray(head.log))return false;
  let prev=initial;
  for(const item of head.log){
    if(!Array.isArray(item)||!Number.isFinite(item[0])||item[0]<prev||item[0]>head.now||
       (item[1]==='rank'&&!(item[3]==='form'?validMarks:validRanks)(item[2]))||(item[1]==='outing'&&!validResult(item[2],item[3]))||
       (item[1]==='bond'&&!validReply(item[2],item[3]))||
       (item[1]==='room'&&!/^[012]{3}$/.test(String(item[2])))||
       (item[1]==='campus'&&!['enable','exam','interview','move'].includes(item[2]))||
       (item[1]==='review'&&(!Number.isInteger(item[2])||item[2]<0||item[2]>30||typeof item[3]!=='boolean'))||
       !['review','campus','room','bond','rank','outing','join','do','quiz','job','iv','path','auto','focus'].includes(item[1]))return false;
    prev=item[0];
  }
  return true;
}
export function openBook(storage){
  let cached=null, issue='', book={version:1,active:1,lines:[fresh(1)]};
  try {
    cached=storage.getItem(KEY);
    if(cached!==null){
      const data=JSON.parse(cached);
      if(data.version!==1||!data.lines.some(l=>l.id===data.active)||
        !data.lines.every(l=>Number.isSafeInteger(l.id)&&Array.isArray(l.marks)&&Array.isArray(l.styles)&&(!l.head||valid(l.head)))) throw Error();
      book=data;
    }else{
      const prior=JSON.parse(storage.getItem('uw-campus-life'));
      if(prior&&!valid(prior))throw Error();
      const look=JSON.parse(storage.getItem('uw-campus-look'));
      book.lines[0]={...fresh(1,look),head:prior};
    }
  }catch{issue='read'}
  const current=()=>book.lines.find(l=>l.id===book.active);
  // One atomic write. A stale tab must not overwrite a different branch.
  function commit(change){
    if(issue==='read')return false;
    try{
      if(storage.getItem(KEY)!==cached){issue='conflict';return false}
      const next={...book,lines:book.lines.slice()};
      change(next);
      const raw=JSON.stringify(next);
      if(raw!==cached)storage.setItem(KEY,raw);
      book=next;cached=raw;issue='';return true;
    }catch{issue='write';return false}
  }
  const update=patch=>commit(b=>{const i=b.lines.indexOf(current());b.lines[i]={...current(),...patch}});
  function add(lines,activate=false){
    return commit(b=>{
      for(const line of lines){
        const id=Math.max(...b.lines.map(l=>l.id))+1;
        b.lines.push({...line,id});
        if(activate)b.active=id;
      }
    });
  }
  return {
    get error(){return issue},get lines(){return book.lines},get current(){return current()},
    recordDay(id,workday){
      const i=book.lines.findIndex(l=>l.id===id)
      if(i<0||book.lines[i].workday)return false
      return commit(b=>{b.lines[i]={...b.lines[i],workday}})
    },
    update, add, restart:()=>add([fresh(0,current().look)],true),
    switchTo(id){
      const line=book.lines.find(l=>l.id===id);
      if(!line)return false;
      return commit(b=>{
        b.active=id;
        if(line.head)b.lines[b.lines.indexOf(line)]={...line,head:{...line.head,rate:0}};
      });
    }
  };
}

export function applyAction(life,[,kind,a,b]){
  if(kind==='join'){life.join(a);if(a.termLife===1)life.campusChoice('enable')}
  else if(kind==='review'&&life.player?.courses[a]&&life.termPlan()?.active)life.player.courses[a].skipReview=b
  else if(kind==='campus')life.campusChoice(a);
  else if(kind==='room'&&life.player&&/^[012]{3}$/.test(a))life.player.decor=String(a);
  else if(kind==='do'){
    const slot=typeof b==='string' && /^(?:选修|Elective) (\S+)$/.exec(b);
    life.playerDo(a,slot?msg("选修 {1}",slot[1]):b);
  }else if(kind==='rank')life.playerRank(a,b);
  else if(kind==='outing')life.playerOuting(a,b);
  else if(kind==='bond')life.playerReply(a,b);
  else if(kind==='quiz')life.playerQuiz(a);
  else if(kind==='job')life.playerApply(a);
  else if(kind==='iv')life.playerInterview(a);
  else if(kind==='path')life.playerPath(a,b);
  else if(life.player && (kind==='auto'||kind==='focus'))life.player[kind]=a;
}

// Derived from the simulated calendar, including days crossed on fast forward.
// Never use the translated text of a notification as an identifier.
export function calendar(life){
  const days=[];
  let stage='';
  life.onPlayerDay=(t,p,term)=>{
    if(p.status==='study'){
      if(t===term.start)days.push({at:t,kind:'term',detail:p.level});
      if(p.coop.stage==='ranked'&&stage!=='ranked'&&p._ivs.some(iv=>iv.done))days.push({at:t,kind:'rank',detail:p.level});
      if(['applying','continuous'].includes(p.coop.stage)&&stage!==p.coop.stage)days.push({at:t,kind:'jobs',detail:p.level});
      for(const item of p._today){
        // A reserved interview already has a decision checkpoint. The generic
        // attend/skip preview cannot override a confirmed booking.
        if(item.iv?.conflict || (item.type!=='EXAM'&&item.type!=='INT'))continue;
        days.push({at:t+(item.start-60)*MIN,kind:item.type==='EXAM'?'exam':'interview',
          detail:item.iv?.employer||item.course, end:t+item.end*MIN, grades:term.examEnd, room:item.building});
      }
    }
    stage=p.coop.stage;
  };
  return days;
}
export function checkpoints(line,days){
  const {log,now}=line.head, list=[];
  log.forEach(([at,k,a],i)=>{
    if(k==='join')list.push({at,n:i+1,kind:'join',detail:a.program.toUpperCase()});
    if(k==='campus'&&a!=='enable')list.push({at,n:i,kind:'clash',detail:''});
    if(k==='bond')list.push({at,n:i,kind:k,detail:a});
    if(k==='rank'||k==='outing')list.push({at,n:i,kind:k,detail:k==='outing'?a:''});
    if(k==='path'||k==='job'||k==='iv'||k==='quiz'||k==='do')
      list.push({at,n:i,kind:k,detail:k==='do'||k==='path'?a:''});
  });
  let n=0;
  for(const d of [...days].sort((a,b)=>a.at-b.at)){
    if(d.at>now)continue;
    while(n<log.length&&log[n][0]<d.at)n++;
    if(n)list.push({...d,n});
  }
  return [...list,...line.marks,{at:now,n:log.length,kind:'now'}]
    .sort((a,b)=>b.at-a.at||b.n-a.n);
}
const before=(v,p)=>v.at<p.at || (v.at===p.at&&v.n<=p.n);
export function fork(line,point,name,program){
  const log=line.head.log.slice(0,point.n);
  const last=log.at(-1);
  if(point.kind==='join' && last?.[1]==='join' && program && program!==last[2].program){
    log[log.length-1]=[last[0],'join',{...last[2],program},null];
  }
  const styles=line.styles.filter(s=>before(s,point));
  const look='look' in point?point.look:styles.at(-1)?.look??null;
  return {...fresh(0,look),name,
    ...(line.plan&&before(line.plan,point)?{plan:{...line.plan}}:{}),
    ...(line.workday&&before(line.workday,point)?{workday:{...line.workday}}:{}),styles:[...styles,{at:point.at,n:point.n,look}],
    origin:{parent:line.id,kind:point.kind,at:point.at,detail:point.detail,n:point.n,name:point.name},
    marks:line.marks.filter(m=>before(m,point)),
    head:{...line.head,now:point.at,rate:0,log}};
}
export function summary(life){
  const p=life.player;
  if(!p)return null;
  const stats=life.lifeStats(),c=p.coop,last=p.transcript.at(-1);
  return {...(p._contacts?{contacts:life.contacts().filter(c=>c.history.length)}:{}),makeup:p._makeup.map(c=>c.code.replace(/^选修 /,'Elective ')),program:p.program,level:p.level,home:p.home,status:p.status,stage:c.stage,
    work:p.status==='coop'&&c.job?{employer:c.job.employer,role:c.job.role,city:c.job.city,research:!!c.job.research,hourly:stats.hourly,currency:stats.currency}:null,
    employer:c.job?.employer,credits:c.credits,applications:c.applications,interviews:c.interviews,
    friends:stats.friendCount,money:stats.money,health:stats.health,energy:Math.round(p.energy*100),
    stress:Math.round(p.stress*100),avg:p.cumAvg,term:last?.termId,
    grades:last?.courses.map(({code,grade})=>({code:code.replace(/^选修 /,"Elective "),grade})),outcome:p.outcome?.where,attended:life.interviews().filter(i=>i.done).length,
    mastery:Math.round(1000*(p.courses||[]).reduce((s,v)=>s+v.knowledge,0)/Math.max(1,p.courses?.length||0))/10};
}

// Isolated playback for previews. Yield between simulated days so a long
// transcript doesn't stall the phone or prevent closing the sheet.
async function advanceTo(life,target,signal,onDay){
  let start=performance.now();
  while(life.now<target-.001){
    if(signal?.aborted)throw new Error('cancel');
    life.advance(Math.min(DAY,target-life.now)/1000);
    if(performance.now()-start>22){
      onDay?.(life.now);
      await new Promise(r=>setTimeout(r,0));start=performance.now();
    }
  }
}
export async function simulate(create,line,signal){
  return summary(await replayHead(create,line.head,signal));
}
export async function examExample(create,signal){
  const sim=create(),days=calendar(sim);
  const join=[sim.now,'join',{program:'cs',name:'Lin'},null];
  applyAction(sim,join);
  await advanceTo(sim,sim.term.examEnd,signal);
  const point={...days.find(d=>d.kind==='exam'),n:1};
  if(!point.at)throw Error('no exam');
  const line={...fresh(null),head:{...RULES,now:point.at,rate:0,follow:true,hall:true,log:[join]}};
  return {point,line};
}
export async function pair(create,line,point,signal){
  const exam=point.kind==='exam', interview=point.kind==='interview';
  const choices=exam?['attend','miss']:interview?['show','decline']:['study','social'];
  const lines=[];
  for(const choice of choices){
    const child=fork(line,point,'');
    child.choice=choice;
    const h=child.head,t=point.at;
    if(exam||interview){
      const go=choice===choices[0];
      h.log.push([t,'auto',go,null]);
      if(!go)h.log.push([t,'do','home',null],[point.end+10*MIN,'auto',true,null]);
      h.now=exam?point.grades:point.end+20*MIN;
    }else{
      h.log.push([t,'do',choice,null]);
      h.now=t+90*MIN;
    }
    child.stats=await simulate(create,child,signal);
    lines.push(child);
  }
  return lines;
}

// A replayable CS student who didn't match in round one. Only the inputs
// are scripted. The board, match and the first paycheque come from core.js.
export function coOpSample(){
  const at=Date.parse('2027-03-15T07:00:00Z')
  const log=[[initial,'join',{program:'cs',name:'Lin'},null],
    [Date.parse('2027-01-11T07:00:00Z'),'job',608118,null]]
  return {...fresh(null),head:{...RULES,now:at,rate:0,follow:true,hall:true,log}}
}
export async function replayHead(create,head,signal,progress){
  const sim=create()
  const onDay=progress?now=>progress((now-initial)/Math.max(1,head.now-initial)):undefined
  for(const e of head.log){
    await advanceTo(sim,e[0],signal,onDay)
    applyAction(sim,e)
  }
  await advanceTo(sim,head.now,signal,onDay)
  if(signal?.aborted)throw Error('cancel')
  return sim
}
export async function applicationBoard(create,line,point,signal){
  const base=fork(line,{...point,kind:'jobs'},'')
  const sim=await replayHead(create,base.head,signal)
  const {open,list,round,valley}=sim.jobs()
  if(valley)list.push(valley)
  const jobs=open?list.filter(j=>!j.status):[]
  if(jobs.length<2)throw Error('closed')
  return {line,point:{...point,kind:'jobs',detail:sim.player.level},jobs,round,
    until:sim.term.next+DAY*8+9*60*MIN,program:sim.player.program}
}
export async function compareApplications(create,board,ids,signal,progress){
  if(ids.length!==2||new Set(ids).size!==2)throw Error('Choose two distinct postings')
  const lines=[]
  for(const id of ids){
    const posting=board.jobs.find(j=>j.id===id)
    if(!posting)throw Error('Posting unavailable')
    const l=fork(board.line,board.point,'')
    l.choice='application'
    l.posting={id,employer:posting.employer,city:posting.city,role:posting.role,research:!!posting.research}
    l.head.log.push([board.point.at,'job',id,null])
    l.head.now=board.until
    const sim=await replayHead(create,l.head,signal,f=>progress?.(lines.length,f))
    l.stats=summary(sim)
    lines.push(l)
  }
  return lines
}

export function detourSample(ranking){
  const line=coOpSample(),h=line.head;
  h.log=h.log.slice(0,1);
  h.now=initial;
  if(ranking){
    h.now=Date.parse('2027-03-08T09:00:00Z');
    // Lin applies to twelve postings, in this order, and eight interviews reach the form.
    for(const id of [608104,608118,608107,608108,608120,608102,608111,608110,608109,608101,608106,608103])
      h.log.push([Date.parse('2027-01-13T13:00:00Z'),'job',id,null]);
  }
  return line;
}
export async function rankBoard(create,line,point,signal){
  const sim=await replayHead(create,fork(line,point,'').head,signal);
  const jobs=sim.rankings();
  if(!jobs.length)throw Error('closed');
  return {line,point:{...point,kind:'rank'},jobs,until:sim.term.next+DAY*8+9*60*MIN};
}
// `marks` is the ranking form: one entry per interview, 1 to 10, or 0 for Not Interested.
export async function compareRanks(create,board,marks,signal,progress){
  const eligible=board.jobs.filter(j=>j.status!=='none').map(j=>j.id);
  if(!validMarks(marks)||!eligible.length||eligible.some(id=>marks[id]===undefined))throw Error('rank');
  const lines=[];
  let form=marks;
  while(lines.length<2){
    const l=fork(board.line,board.point,'');
    l.choice='rank';
    l.head.log.push([board.point.at,'rank',form.slice(),'form']);
    l.head.now=board.until;
    const sim=await replayHead(create,l.head,signal,f=>progress?.(lines.length,f));
    l.stats=summary(sim);
    const {id=null,lost=[]}=sim.player._rankResult||{};
    l.posting=board.jobs.find(j=>j.id===id);
    l.match=id===null?{lost}:{lost,id,mark:form[id],status:l.posting.status};
    lines.push(l);
    // The other life is not interested in the job this one matched, so the two never share it.
    // With no match, or nothing else ranked, it ranks every other job 1.
    const rest=form.map((n,i)=>i===id?0:n);
    form=id!==null&&eligible.some(i=>rest[i])?rest:rest.map((n,i)=>i!==id&&eligible.includes(i)?1:0);
  }
  return lines;
}
export async function compareOuting(create,line,point,id,n,signal){
  if(!validResult(id,n)||id==='goose'&&n===3)throw Error('invalid outing');
  const lines=[];
  for(const value of [n,alternative(id,n)]){
    const l=fork(line,{...point,kind:'outing',detail:id},'');
    const h=l.head;
    l.choice='outing';
    l.outing=[id,value];
    h.log.push([point.at,'outing',id,value]);
    h.now=id==='spice'?(Math.floor(point.at/DAY)+1)*DAY+490*MIN:point.at+15*MIN;
    const sim=await replayHead(create,h,signal);
    if(sim.player?._outings?.[id]!==Math.floor(point.at/DAY))throw Error('unavailable');
    l.stats=summary(sim);
    lines.push(l);
  }
  return lines;
}

// Replay each prefix independently. Never jump the active clock or publish
// an incomplete pair. A nested preview keeps its last real save as ancestor.
export async function compareReplies(create,line,key,signal,progress){
  const point={kind:'bond',detail:key,n:line.head.log.length,at:line.head.now};
  const lines=[];
  for(const answer of [0,1]){
    const next=fork(line,point);
    if(!line.id)next.origin.parent=line.origin?.parent??null;
    const sim=await replayHead(create,next.head,signal,r=>progress?.((answer+r*.65)/2));
    if(!sim.playerReply(key,answer))throw Error('unavailable');
    next.head.log.push([point.at,'bond',key,answer]);
    const target=sim.term.next+9*60*MIN;
    await advanceTo(sim,target,signal,t=>progress?.((answer+.65+.35*(t-point.at)/(target-point.at))/2));
    if(signal?.aborted)throw Error('cancel');
    next.head.now=sim.now;
    next.stats=summary(sim);
    next.reply=key;
    lines.push(next);
    progress?.((answer+1)/2);
  }
  return lines;
}

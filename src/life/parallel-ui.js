import {pulse} from '../pulse.js'
import {inbox,replyTitle} from './contacts-ui.js';
import {title as storyTitle,episode} from './contacts.js';
import {outcome} from './detours.js';
import {PROGRAMS} from './programs.js';
import {EN} from '../locale.js';
import {rankBoard,compareRanks,compareOuting,detourSample,checkpoints,examExample,pair,fork,applicationBoard,compareApplications,coOpSample} from './parallel.js';
import './parallel.css';
import './workday.css';
import {dayButton,route,diary,view} from './workday.js'
import {destination,choosePair,report} from './destinations.js';

const t=(zh,en)=>EN?en:zh;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=at=>new Date(at).toISOString().slice(0,16).replace('T','  ');
const action={attend:t('赶去考试','Sit the final'),miss:t('留在宿舍','Stay in bed'),study:t('去自习','Study'),social:t('和朋友见面','Meet friends'),
  show:t('参加面试','Show up'),decline:t('错过面试','Skip it'),home:t('回宿舍','Go home'),gym:t('健身','Work out'),sleep:t('睡觉','Sleep'),eat:t('吃饭','Eat'),office:'Office hours',prep:t('面试准备','Interview prep'),lab:t('实验室','Research'),apply:t('投简历','Apply')};
const titles={goose:t('大鹅追人','Goose chase'),desk:t('DC 抢座','DC desks'),spice:'Lazeez',link:t('冬季连廊','Winter links')};
const kinds={clash:t('面试撞期中前','Before the clash'),bond:t('回信前','Before replying'),rank:'Ranking Day',outing:t('校园奇遇','Side trip'),now:t('此刻','Right now'),join:t('入学第一天','Move-in day'),term:t('新学期','New term'),exam:t('期末前一小时','1h before final'),jobs:t('开放投递','Applications open'),interview:t('面试前一小时','1h before interview'),path:t('生涯选择前','Career decision'),job:t('投简历前','Before applying'),iv:t('提交面试前','Before scoring'),quiz:t('课堂答题前','Class question'),do:t('行动前','Before'),mark:t('手动存档','Bookmark')};
const choiceTitle=l=>l.name||replyTitle(l)||(l.outing&&outcome(...l.outing,EN))||l.posting?.employer||(l.choice==='rank'&&t('首轮没匹配上','No match in round one'))||action[l.choice]||(l.id===1?t('原来的我','Original life'):t('人生 ','Life ')+l.id);
const course=s=>String(s||'').replace(/^(选修|Elective) /,EN?'Elective ':'选修 ');
const pointTitle=p=>p.name||[kinds[p.kind],p.kind==='bond'?storyTitle(p.detail):p.kind==='outing'?titles[p.detail]:p.kind==='do'?action[p.detail]||t('改变计划','Change plans'):p.kind==='path'?'':course(p.detail)].filter(Boolean).join(' · ');
const glyph='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20v-4C12 9 5 13 5 6V3m-3 3 3-3 3 3m4 10c0-7 7-3 7-10V3m-3 3 3-3 3 3"/></svg>';
const btn=(id,label,cls='')=>`<button type="button" class="${cls}" data-p="${id}">${label}</button>`;
const pick=(lines,id)=>lines.map(l=>`<option value="${l.id}" ${id===l.id?'selected':''}>#${l.id} · ${esc(choiceTitle(l))}</option>`).join('');
const lineInfo=l=>{
  const s=l.stats;
  if(!s)return t('尚未入学','Not enrolled');
  return [s.program.toUpperCase(),s.level,s.outcome||s.employer||s.home].filter(Boolean).join(' · ');
};
function values(lines,key){
  return lines.map(l=>l.stats[key]);
}
function chart(lines,focus){
  const [a,b]=lines.map(l=>l.stats);
  const rows=[];
  const add=(label,vals,bar=false,suffix='')=>{
    if(vals.every(v=>v==null))return;
    const fmt=v=>v==null?'—':typeof v==='number'?v.toLocaleString('en-CA')+suffix:esc(v);
    const half=i=>`<span>${fmt(vals[i])}${bar?`<i style="--v:${Math.min(100,Math.max(0,Number(vals[i])||0))}%"></i>`:''}</span>`;
    rows.push(`<div class="wl-row">${half(0)}<small>${esc(label)}</small>${half(1)}</div>`);
  };
  let headline='';
  const grades=(a.grades||[]).map(g=>[course(g.code),g.grade,b.term===a.term?b.grades?.find(h=>course(h.code)===course(g.code))?.grade:null]).filter(r=>r[2]!=null);
  grades.sort((x,y)=>Number(y[0]===focus)-Number(x[0]===focus)||Math.abs(y[1]-y[2])-Math.abs(x[1]-x[2]));
  if(grades.length){
    const [c,x,y]=grades[0];
    if((x<50)!==(y<50)){
      const failed=x<50?a:b;
      const makeup=failed.makeup?.some(v=>course(v)===c);
      headline=makeup?t(`一次通过了 ${c}，另一次得补修。`,`One path passes ${c}. The other needs a retake.`):
        t(`一次通过了 ${c}，另一次没及格。`,`Only one path passes ${c}.`);
    }
    else if(x!==y)headline=t(`${c} 的总评相差 ${Math.abs(x-y)} 分。`,`A ${Math.abs(x-y)}-point gap in ${c}.`);
    add(c,[x,y],true);
  }
  if(a.employer!==b.employer||a.outcome!==b.outcome)add(t('去向','Destination'),[a.outcome||a.employer,b.outcome||b.employer]);
  if(a.avg!=null||b.avg!=null)add(t('累计均分','Average'),values(lines,'avg'),true);
  if(a.interviews||b.interviews||a.applications||b.applications){
    add(t('投递','Applications'),values(lines,'applications'));
    add(t('已面试','Attended'),values(lines,'attended'));
  }
  if(a.credits||b.credits)add(t('实习学期','Work terms'),values(lines,'credits'));
  if(!grades.length)add(t('课程掌握','Mastery'),values(lines,'mastery'),true,'%');
  add(t('精力','Energy'),values(lines,'energy'),true);
  add(t('压力','Stress'),values(lines,'stress'),true);
  add(t('朋友','Friends'),values(lines,'friends'));
  add(t('余额 CAD','Cash CAD'),values(lines,'money'));
  add(t('健康','Health'),values(lines,'health'),true);
  const visible=rows.splice(0,4);
  for(const [c,x,y] of grades.slice(1))add(c,[x,y],true);
  return (headline?`<p class="wl-note">${esc(headline)}</p>`:'')+visible.join('')+`<details><summary>${t('更多人生细节','More details')}</summary>${rows.join('')}</details>`;
}
function card(l,side,options){
  if(l.posting&&options)return `<section class="wl-saved-job">${destination(l.stats.work||l.posting,side,!!l.stats.work)}
    ${dayButton(l,side)}
    <select aria-label="${t('人生','Life')} ${side?'B':'A'}" data-side="${side}">${pick(options,l.id)}</select>
    <small>${esc(l.stats.work?l.stats.level:t('投递记录','Application'))} · ${stamp(l.head.now).slice(0,10)}</small></section>`
  const peer=l.stats?.contacts?.find(c=>c.key===l.reply)
  const news=peer&&!peer.waiting?episode(peer.key,peer.history,peer.event):null
  const image=news?.art||(l.outing&&({goose:side?'home':'waterloo',desk:l.outing[1]?'study':'home',spice:l.outing[1]>=5?'write':'friends',link:side?'home':'waterloo'})[l.outing[0]])||{attend:'write',miss:'home',study:'study',social:'friends',show:'friends',decline:'home'}[l.choice]||(['study','friends'][side]);
  return `<div class="wl-card"><div class="wl-art" style="background-image:url('/path-${image}.jpg')">
    <b>${side?'B':'A'}</b><h3>${esc(choiceTitle(l))}</h3></div>
    ${options?dayButton(l,side):''}
    ${options?`<select aria-label="${t('人生','Life')} ${side?'B':'A'}" data-side="${side}">${pick(options,l.id)}</select>`:''}
    <small>${esc(lineInfo(l))}</small><time>${stamp(l.head.now)}</time>${news?'<small class="rc-summary">'+esc(peer.name)+' · '+(news.echo||news.text)+'</small>':''}</div>`;
}
const tree=`<svg class="wl-tree" viewBox="0 0 600 38" preserveAspectRatio="none" aria-hidden="true">
  <path d="M300 0C300 32 150 2 150 38"/><path d="M300 0C300 32 450 2 450 38"/></svg>`;
export function mountParallel({future,startTrace,whereText,input,book,life,days,gameEl,createModel,reloadBranch,freeze,ready,saveCurrent,currentSnapshot}){
  const launch=document.createElement('button');
  launch.id='wl-launch';
  launch.innerHTML=glyph+`<span>${t('平行人生','Parallel lives')}</span><small></small>`;
  gameEl.prepend(launch);
  const d=document.createElement('dialog');
  d.id='wl-dialog';
  d.setAttribute('aria-labelledby','wl-heading');
  document.body.append(d);
  let data=[],preview,abort,points=[],selectedPoint,filter='all';
  const playable=()=>book.lines.filter(l=>l.stats&&l.head);
  const $=q=>d.querySelector(q);
  const dot=document.createElement('i');
  launch.append(dot);
  let lastTerm;
  const sync=()=>{
    lastTerm=life.term.id;
    dot.hidden=!life.player||!life.contacts().some(c=>c.available);
    launch.hidden=!life.player&&book.lines.length===1;
    launch.querySelector('small').textContent='#'+book.current.id+'  '+choiceTitle(book.current);
  };
  function problem(){
    const error=$('[role=alert]');
    error.hidden=false;
    error.textContent=book.error==='conflict'?t('另一标签页已更新进度，请刷新后再试。','Newer progress in another tab. Reload to sync.'):
      book.error?t('无法保存，原存档未修改。请检查浏览器存储。','Could not save. Check browser storage. Your original is safe.'):
      t('无法生成这条路线，原存档未修改。','Could not simulate this path. No save changed.');
    error.scrollIntoView({block:'nearest'});
  }
  function shell(tab){
    if(tab==='friends')pulse('friends')
    if(['nodes','example','lives'].includes(tab))pulse('parallel')
    work=null;abort?.abort();
    abort=new AbortController();

    const nav=[['nodes',t('时间节点','Moments')],['friends',t('同学','Friends')],['lives',t('我的人生','My lives')],['coop','Co-op'],['example',t('期末','Finals')]];
    d.innerHTML=`<header><div><div class="wl-logo"><img src="/watlife.svg" alt="">WatLife</div><h2 id="wl-heading">${t('平行人生','Parallel lives')}</h2></div>
    <button type="button" data-p="close" aria-label="${t('关闭','Close')}" autofocus>×</button></header>
    <nav>${nav.map(([key,label])=>btn(key,label,key===tab?'selected':'')).join('')}</nav>
    <div role="alert" hidden></div><main class="wl-pane"></main>`;
    d.scrollTop=0;
    return abort.signal;
  }
  const messages=inbox({startTrace,whereText,life,createModel,book,input,currentSnapshot,saveCurrent,shell,problem,waiting,showLives,btn,esc,$,d});
  function open(demo=false,story){
    if(d.open||!ready())return;
    const url=new URL(location.href);
    const career=url.searchParams.get('parallel')==='coop';
    if(url.searchParams.has('parallel')){
      url.searchParams.delete('parallel');
      history.replaceState(history.state,'',url);
    }
    freeze(d);
    d.showModal();
    if(story?.id==='friends'||url.searchParams.has('friends')){
      url.searchParams.delete('friends');history.replaceState(history.state,'',url);
      return messages('friends');
    }
    if(story?.id==='surprise')return messages('surprise');
    if(story?.id==='coop')return openJobs();
    if(story){
      if(story.id==='rank'){
        const point=life.rankings().length?null:days.filter(x=>x.kind==='rank').at(-1);
        openRank(point?{...point,n:currentSnapshot().head.log.filter(e=>e[0]<point.at).length}:null);
      }else openOuting(story.id,story.n);
      return;
    }
    const ok=saveCurrent();
    if(career||(!demo&&!life.player&&!playable().length))openJobs();
    else if(demo)showExample();
    else if(!life.player)showLives();
    else showNodes();
    if(!ok||book.error)problem();
  }
  d.addEventListener('close',()=>{abort?.abort();d.querySelector('video')?.pause();sync()});
  d.addEventListener('keydown',e=>e.stopPropagation());
  launch.onclick=()=>open();
  function showNodes(){
    shell('nodes');
    const line=book.current;
    if(!life.player||!line.head||!line.stats){
      $('main').innerHTML=`<div class="wl-empty">${t('入学后会记录第一天、期末、面试和你的选择。','Enrol to start a timeline of decisions, finals and interviews.')}
        ${btn('close',t('回到校园','Back to campus'),'gold')}</div>`;
      return;
    }
    surface='current'
    data=[line]
    points=checkpoints(line,days);
    selectedPoint=points.find(p=>p.kind==='now');
    selectedPoint.look=line.look;
    filter='all';
    $('main').innerHTML=`<div class="wl-heading"><div><strong>#${line.id}  ${esc(choiceTitle(line))}</strong>
      <small>${esc(lineInfo(line))}　·　${stamp(line.head.now)}</small></div>${btn('mark',t('＋ 记下此刻','＋ Bookmark'))}</div>
    ${btn('friends',t('同学来信','Classmates')+'　·　'+life.contacts().filter(c=>c.available).length+t(' 封待回',' to answer')+'　↗','rc-new')}
    ${dayButton(line,0,true)}
    <div class="wl-work"><section class="wl-track">
      <select aria-label="${t('筛选节点','Filter moments')}" id="wl-filter">
        <option value="all">${t('全部节点','All moments')}</option><option value="major">${t('开学与期末','Terms & finals')}</option>
        <option value="bond">${t("同学来信","Classmates")}</option><option value="career">${t('求职与面试','Co-op & career')}</option><option value="marks">${t('手动存档','Bookmarks')}</option></select>
      <div id="wl-list"></div></section><section id="wl-editor"></section></div>`;
    showList();editor();
  }
  function showList(){
    const visible={bond:['bond'],major:['exam','join','term'],career:['clash','rank','interview','iv','job','jobs','path'],marks:['mark']}[filter];
    $('#wl-list').innerHTML=points.map((p,i)=>visible&&!visible.includes(p.kind)?'':`<button data-index="${i}" aria-pressed="${selectedPoint===p}"><time>${stamp(p.at)}</time>${esc(pointTitle(p))}</button>`).join('')||`<p>${t('还没有这类记录','No moments here yet')}</p>`;
  }
  function editor(){
    const p=selectedPoint;
    const isTest=['exam','interview'].includes(p.kind);
    const canPreview=isTest||p.kind==='now'&&life.player.status==='study';
    const title=pointTitle(p);
    const major=p.kind==='join'?`<label>${t('这次选哪个专业？','Which program this time?')}
      <select name="program">${Object.values(PROGRAMS).map(v=>`<option value="${v.key}" ${v.key.toUpperCase()===p.detail?'selected':''}>${esc(EN?v.name:v.zh)}</option>`).join('')}</select></label>`:'';
    
    $('#wl-editor').innerHTML=`<div class="wl-cover ${isTest?'is-exam':''}"><time>${stamp(p.at)}</time><h3>${esc(title)}</h3></div>
      <p>${t('从这里另走一条路。原来的进度会保留，新路线从暂停开始。','Start here on pause. You can return to the original life at any time.')}</p>
      ${p.kind==='rank'||p.kind==='now'&&life.rankings().length?btn('rankPoint',t('重填排名','Play Ranking Day'),'wide'):''}
      <form id="wl-new">${major}<label>${t('新人生的名字','New life name')}<input name="name" maxlength="28" placeholder="${esc(t('另一种选择','Another path')+' '+(book.lines.length+1))}"></label>
        <button class="gold">${glyph}${t('从这里分支','Branch from here')}</button></form>
      ${['job','jobs'].includes(p.kind)||p.kind==='now'&&life.jobs().open?btn('personal',t('对照两份 Co-op 投递','Compare two applications'),'wide'):''}
      ${canPreview?btn('preview',isTest?(p.kind==='exam'?t('对照赴考与缺考','Compare exam outcomes'):t('对照面试与缺席','Compare interview paths')):t('试试自习或社交 · 90 分钟','Study or socialise · 90 min'),'wide'):''}`;
  }
  function mark(){
    const line=book.current;
    const at=line.head.now,n=line.head.log.length;
    const m={at,n,kind:'mark',look:line.look,name:t('我的存档 ','Bookmark ')+(line.marks.length+1)};
    if(!book.update({marks:[...line.marks,m]}))return problem();
    showNodes();
    selectedPoint=m;showList();editor();
    $('#wl-list [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  function branch(line,p,name,program){
    const next=fork(line,p,name,program);
    if(book.add([next],true))reloadBranch();else problem();
  }
  d.addEventListener('submit',e=>{
    e.preventDefault();
    if(e.target.id==='wl-new')branch(book.current,selectedPoint,e.target.elements.name.value.trim(),e.target.elements.program?.value);
  });
  function showLives(ids){
    shell('lives');
    const list=playable();
    surface='saved'
    if(!list.length){
      $('main').innerHTML=`<div class="wl-empty">${t('先入学，或者体验一次期末。','Enrol or try the finals story.')}
        ${btn('example',t('错过期末会怎样？','What if I missed a final?'),'gold')}</div>`;return;
    }
    const decadeButton=btn('decade',t('毕业后十年 · 对照存档','10 Years Later · Compare paths'),'wide')
    if(list.length===1){
      const l=list[0];data=[l];
      $('main').innerHTML=`<div class="wl-empty">${card(l,0)}${dayButton(l,0)}${resume(l)}${decadeButton}
        <p>${t('有两条人生后，就能并排看成绩、朋友和求职进展。','Create a second life to compare your grades, friends and career.')}</p>
        ${l.id===book.current.id?btn('nodes',t('选择分支起点','Choose a moment'),'gold'):''}</div>`;return;
    }
    const left=list.find(l=>l.id===(ids?.[0]??book.current.id))||list.find(l=>l.id===book.current.id)||list[0];
    const right=list.find(l=>l.id===(ids?.[1]??left.origin?.parent)&&l!==left)||list.filter(l=>l!==left).at(-1);
    data=[left,right];
    const both=[left,right].map(l=>l.origin);
    const common=both[0]&&both[1]&&both[0].parent===both[1].parent&&both[0].at===both[1].at&&both[0].n===both[1].n;
    const ref=common?both[0]:both[0]?.parent===right.id?both[0]:both[1]?.parent===left.id?both[1]:null;
    $('main').innerHTML=`<div class="wl-center"><strong>${ref?esc(pointTitle(ref)):t('两种人生','Two lives')}</strong>
      <small>${ref?stamp(ref.at):t('分别选择两份存档','Select two saves')}</small></div>${ref?tree:''}
      <div class="wl-pair">${data.map((l,i)=>card(l,i,list)).join('')}</div>
      <div class="wl-pair wl-buttons">${data.map(resume).join('')}</div>${decadeButton}
      <div class="wl-pair wl-origins">${data.map(l=>`<small>${l.origin?(l.origin.parent?'↳ #'+l.origin.parent+' · ':t('示例 · ','Example · '))+esc(pointTitle(l.origin)):t('起点','Starting life')}</small>`).join('')}</div>
      ${left.head.now!==right.head.now?`<p class="wl-note">${t('两条人生的进度不同，以下是各自存档时的状态。','These saves are at different times. Values reflect each save date.')}</p>`:''}
      ${chart(data,ref?.kind==='exam'?course(ref.detail):'')}`;
  }
  function resume(l){
    return l.id===book.current.id?btn('close',t('回到当前人生','Back to current')):btn('switch-'+l.id,t('继续这条人生','Play this life'),'gold');
  }
  let ranking,marks;
  function sourceFor(id,point){
    const ranking=id==='rank';
    const personal=point|| (ranking?life.rankings().length:life.canOuting(id));
    const line=personal?currentSnapshot():detourSample(ranking);
    return {line,point:point||{at:line.head.now,n:line.head.log.length}};
  }
  const originLabel=({line,point})=>(line.id?'#'+line.id:t('体验局 · Lin','Sample · Lin'))+' · '+stamp(point.at);
  async function openRank(point){
    pulse('rank')
    shell('coop');
    const signal=abort.signal;
    waiting(t('正在整理面试结果…','Opening interview results…'));
    try{
      const src=sourceFor('rank',point);
      const r=await rankBoard(createModel,src.line,src.point,signal);
      if(signal.aborted)return;
      ranking=r;marks={};drawRank();
    }catch(e){if(!signal.aborted)problem()}
  }
  const pay=j=>`${j.currency} $${j.hourly.toFixed(2)}`;
  const standing=s=>({offer:'1 (Offer)',ranked:'Ranked',none:'Not Ranked'})[s];
  function drawRank(){
    const jobs=ranking.jobs,open=jobs.filter(j=>j.status!=='none');
    const choices=j=>[['',t('未填','Blank')],...Array.from({length:10},(_,i)=>[i+1,i+1]),[0,'Not Interested']]
      .map(([v,label])=>`<option value="${v}" ${v===(marks[j.id]??'')?'selected':''}>${label}</option>`).join('');
    const rows=jobs.map(j=>`<div class="rd-row" role="row" data-status="${j.status}">
        <div role="cell"><strong>${esc(j.role)}</strong><small>${esc(j.employer)}</small></div>
        <span role="cell">${esc(j.city)}</span>
        <span role="cell" class="rd-status">${standing(j.status)}</span>
        <span role="cell">${pay(j)}<small> / ${t('小时','hr')}</small></span>
        <div role="cell">${j.status==='none'?'<i>–</i>':`<select data-mark="${j.id}" aria-label="${esc(t('我的排名','My ranking')+' · '+j.employer)}">${choices(j)}</select>`}</div></div>`).join('');
    const few=ranking.line.id&&jobs.length<3?t('下学期多投几家，能排的就多了。','Apply to more jobs next term and you will have more to rank.'):'';
    $('main').innerHTML=`<div class="wl-center"><small>${originLabel(ranking)}</small><h2>WaterlooWorks · Rankings</h2></div>
      <p class="wl-foot">${t('雇主排名加上你的排名，和最小的先匹配。Offer 是雇主给了 1，你也填 1 就一定成。Ranked 是 2 到 10，看不到具体几。','The employer’s ranking plus yours: the lowest total matches first. An Offer is a 1, so rank it 1 and you are matched. Ranked means 2 to 10, and you are not told the number.')}</p>
      <section class="rd-board" role="table" aria-label="Rankings"><div class="rd-head" role="row">${[t('岗位','Job'),t('地点','Location'),t('雇主排名','Employer ranking'),t('时薪','Pay'),t('我的排名','My ranking')].map(x=>`<span role="columnheader">${x}</span>`).join('')}</div>${rows}</section>
      <p class="wl-foot" role="status">${open.length?t('没填的自动算 10，还是可能匹配上，匹配上就得去。不想去就选 Not Interested。','Anything left blank counts as 10 and can still match, and a match is a commitment. Pick Not Interested for a job you would not take.'):t('这轮没雇主排你，直接投下一轮。','No employer ranked you this time. Try the next cycle.')}${few?'<br>'+few:''}</p>
      ${open.length?btn('runRank',t('提交，看匹配结果','Submit and see the match'),'gold wide'):''}
      ${btn('coop',t('回到投递体验','Application stories'),'wide')}
      <p class="wl-foot">${t('公司是虚构的。时薪参考学校公布的 2025 年 co-op 数据。','Fictional employers. Pay follows the co-op figures the university published for 2025.')}</p>`;
  }
  async function runRank(){
    const signal=abort.signal;
    waiting(t('正在匹配，快进至下学期…','Matching both lives and playing to next term…'));
    const m=document.createElement('progress');m.max=2;m.value=0;$('[role=status]').append(m);
    d.scrollTop=0;
    try{
      const form=Array.from({length:Math.max(...ranking.jobs.map(j=>j.id))+1},(_,id)=>{
        const job=ranking.jobs.find(j=>j.id===id);
        return !job||job.status==='none'?0:marks[id]??10;
      });
      const lines=await compareRanks(createModel,ranking,form,signal,(i,f)=>m.value=i+f);
      if(signal.aborted)return;
      preview={...ranking,lines};showRanked();
    }catch(e){if(!signal.aborted)problem()}
  }
  function showRanked(){
    pulse('rankDone')
    surface='rank';
    const {lines}=preview;
    const taken=({match:{lost}})=>{
      const list=[...new Set(lost)],more=list.length-2;
      return list.length?'<br>'+t('被别人抢先了：','Went to someone else first: ')+esc(list.slice(0,2).join(t('、',', ')))+(more>0?t(` 等 ${list.length} 家`,` and ${more} more`):''):'';
    };
    const how=({match:m})=>m.id===undefined?t('没匹配上，继续投下一轮','No match, on to the next cycle')
      :m.status==='offer'?`Offer 1 + ${t('你填的','your')} ${m.mark} = ${1+m.mark}`:`Ranked + ${t('你填的','your')} ${m.mark}`;
    $('main').innerHTML=`<div class="wl-center"><small>${originLabel(preview)}</small><h2>${t('匹配结果','Match results')}</h2></div>${tree}
      <div class="wl-pair rd-out">${lines.map((l,i)=>`<section><small>${!i?t('按你填的','Your rankings'):lines[0].match.id===undefined?t('全填 1','Every job ranked 1'):t('没有这家','Without that job')}</small>
        <p>${how(l)}${taken(l)}</p>
        ${destination(l.stats.work,i,true)}</section>`).join('')}</div>
      <div class="wl-pair wl-buttons">${btn('reRank',t('重填','Rank again'))}${btn('keep',t('保存两条人生','Save both lives'),'gold')}</div>
      <p class="wl-foot">${t('公司是虚构的，时薪参考学校公布的 2025 年数据。保存后可继续任一分支。','Fictional employers, with pay based on the university’s 2025 figures. Save to play either life.')}</p>`;
    d.scrollTop=0;
  }
  async function openOuting(id,n){
    shell('nodes');
    const signal=abort.signal;
    const src=sourceFor(id);
    waiting(t('正在走两条不同的路…','Taking both paths…'));
    try{
      const lines=await compareOuting(createModel,src.line,src.point,id,n,signal);
      if(signal.aborted)return;
      preview={...src,lines};surface='outing';
      $('main').innerHTML=`<div class="wl-center"><small>${originLabel(src)}</small>
        <h2>${id==='spice'?t('第二天早八','8 AM the next day'):t('十五分钟后','15 minutes later')}</h2></div>${tree}
        <div class="wl-pair">${lines.map((l,i)=>card(l,i)).join('')}</div>
        ${['energy','stress'].map(k=>`<div class="wl-row"><span>${lines[0].stats[k]}</span><small>${k==='energy'?t('精力','Energy'):t('压力','Stress')}</small><span>${lines[1].stats[k]}</span></div>`).join('')}
        ${btn('keep',t('保留这两条人生','Save both lives'),'gold wide')}
        ${btn('close',t('不保存，回校园','Return without saving'),'wide')}
        <p class="wl-foot">${t('只会新增分支。上课、考试、实习或今天已体验时，使用 Lin 的体验局。','Only new branches are added. Busy, away or played today? The sample uses Lin’s life.')}</p>`;
    }catch(e){if(!signal.aborted)problem()}
  }

  let board,ids
  function waiting(text){
    $('main').innerHTML=`<div class="wl-empty" role="status"><span class="spin"></span>${text}</div>`
  }
  async function openJobs(personal=false){
    pulse('coop')
    shell('coop')
    const signal=abort.signal
    waiting(t('正在回到投递日…','Replaying up to application day…'))
    try{
      const line=personal?book.current:coOpSample()
      const point=personal?selectedPoint:{at:line.head.now,n:line.head.log.length}
      const next=await applicationBoard(createModel,line,point,signal)
      if(signal.aborted)return
      board=next
      ids=personal?[board.jobs[0].id,board.jobs.at(-1).id]:[608116,608119]
      if(!ids.every(id=>board.jobs.some(j=>j.id===id)))ids=board.jobs.slice(0,2).map(j=>j.id)
      showBoard()
    }catch(e){
      if(signal.aborted)return
      if(e.message==='closed')$('main').innerHTML=`<div class="wl-empty">${t('这时没有两个可投的岗位。试试更早的投递节点。','Fewer than two postings are open. Try an earlier application date.')}${btn('nodes',t('回到节点','Moments'))}${btn('coop',t('用示例局体验','Try a sample'),'gold')}</div>`
      else problem()
    }
  }
  const byline=()=>`${board.line.id?'#'+board.line.id:t('体验局 · Lin','Sample · Lin')} · ${board.program.toUpperCase()} ${board.point.detail} · ${stamp(board.point.at).slice(0,10)}`
  function showBoard(){
    $('main').innerHTML=`<div class="wl-center"><small>${esc(byline())}</small>
      <h2>${t('下一份简历，投去哪？','Where would you apply?')}</h2>
      <small>${board.round===2?t('Co-op 第二轮 · 两条路线各投一个岗位','Continuous round · One application per path'):t('Co-op 首轮 · 两条路线各投一个岗位','First round · One application per path')}</small>
      </div>${tree}<div class="wl-board">${choosePair(board,ids)}</div>
      ${btn('compareJobs',t('快进到实习学期','Skip to the work term'),'gold wide')}
      ${btn('rank','WaterlooWorks · Ranking Day →','wide')}
      <p class="wl-foot">${t('沿用同一存档，模拟到下一学期。投递不保证匹配。','Same starting save. Neither application guarantees a match.')}</p>`
    d.scrollTop=0
  }
  async function runJobs(){
    const signal=abort.signal
    waiting(t('正在模拟两条求职路线…','Simulating both applications…'))
    const meter=document.createElement('progress')
    meter.max=1;meter.value=0
    const stage=document.createElement('small')
    $('[role=status]').append(meter,stage)
    try{
      const lines=await compareApplications(createModel,board,ids,signal,(i,portion)=>{
        meter.value=(i+portion)/2
        stage.textContent=('AB'[i]+' · '+board.jobs.find(j=>j.id===ids[i]).employer)
      })
      if(signal.aborted)return
      preview={...board,lines}
      showResults()
    }catch(e){if(!signal.aborted)problem()}
  }
  function showResults(){
      pulse('compare')
      surface='preview'
      const {lines}=preview
      const date=stamp(board.until).slice(0,10)
      $('main').innerHTML=`<div class="wl-center"><small>${esc(byline())} → ${date}</small>
        <h2>${lines.every(l=>l.stats.work)?t('实习匹配成功','Matched for Co-op'):t('实习匹配结果','Co-op results')}</h2></div>${tree}
        ${report(lines)}
        <div class="wl-pair wl-buttons">${btn('backJobs',t('换岗位重试','Try other jobs'))}${btn('keep',t('保存两条人生','Save both lives'),'gold')}</div>
        ${btn('before',t('回到投递日亲自玩','Play from application day'),'wide')}
        <p class="wl-foot">${t('雇主和薪资均为游戏模拟。保存后可分别继续。','Fictional employers and simulated pay. Save to play either path.')}</p>`
      d.scrollTop=0
  }
  let work=null,surface=''
  function dayStep(step){
    const {line,side,key,saved}=work
    if(step==='back'){
      work=null
      if(surface==='current'&&data[0].id===book.current.id)showNodes()
      else if(saved)showLives(data.map(l=>l.id))
      else showResults()
      return
    }
    if(step==='again')work.answers=''
    if((step==='0'||step==='1')&&work.answers.length<2){
      const answers=work.answers+step
      if(answers.length===2){
        const entry={answers,route:key,at:line.head.now,n:line.head.log.length}
        if(!saved){
          preview.lines[side]={...line,workday:entry}
        }else{
          if(line.workday){
            if(!book.add([{...line,workday:entry}]))return problem()
            data[side]=book.lines.at(-1)
          }else{
            if(!book.recordDay(line.id,entry))return problem()
            data[side]=book.lines.find(l=>l.id===line.id)
          }
          work.line=data[side]
        }
      }
      work.answers=answers
    }
    $('main').innerHTML=view(key,work.answers,saved,surface==='current'&&data[0].id===book.current.id)
    d.scrollTop=0
    const video=$('video')
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)video.play().catch(()=>{})
  }
  async function showExample(fromPlayer=false){
    shell(fromPlayer?'nodes':'example');
    const signal=abort.signal;
    $('main').innerHTML=`<div class="wl-empty" role="status"><span class="spin"></span>${t('正在模拟两种选择…','Playing out both choices…')}</div>`;
    try{
      const info=fromPlayer?{point:selectedPoint,line:book.current}:await examExample(createModel,signal);
      const {line,point}=info;
      const lines=await pair(createModel,line,point,signal);
      if(signal.aborted)return;
      preview={...info,lines};
      const exam=point.kind==='exam',interview=point.kind==='interview';
      const title=exam?t('如果那天错过了期末？','What if I missed my final?'):interview?t('如果没去那场面试？','What if I skipped the interview?'):t('这一个半小时，怎么过？','How would you spend 90 minutes?');
      const detail=exam||interview?course(point.detail)+' · '+point.room+' · '+t('提前一小时','One hour before'):t('自习或见朋友','Study or meet friends');
      $('main').innerHTML=`<div class="wl-center"><small>${fromPlayer?'#'+line.id:t('体验局 · Lin','Sample · Lin')}　·　${stamp(point.at)}</small>
        <h2>${title}</h2><small>${esc(detail)}</small></div>${tree}
        <div class="wl-pair">${lines.map((l,i)=>card(l,i)).join('')}</div>
        ${chart(lines,exam?course(point.detail):'')}
        <p class="wl-foot">${exam?t('同一个考前存档，分别模拟到学期结束。','Both runs start an hour before the final and end on results day.'):t('从同一个时间点模拟两种选择。','Two choices simulated from the same moment.')}
        ${t('只在本机运行，保存后可继续玩。','Local preview. Save both paths to keep playing.')}</p>
        <div class="wl-pair wl-buttons">${btn('before',exam?t('回到考前亲自玩','Play before the exam'):t('从起点亲自玩','Play from here'))}${btn('keep',t('保存两条人生','Save both lives'),'gold')}</div>`;
    }catch(err){if(!signal.aborted){$('main').innerHTML='';problem();console.error(err)}}
  }
  d.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.day!==undefined){
      const side=Number(b.dataset.day),saved=surface==='saved'||surface==='current'
      const line=(saved?data:preview.lines)[side]
      const old=diary(line)
      work={line,side,saved,key:old?.route||route(line),answers:old?.answers||''}
      dayStep('open')
      return
    }
    if(work&&b.dataset.step!==undefined){dayStep(b.dataset.step);return}
    if(b.dataset.index!==undefined){
      selectedPoint=points[Number(b.dataset.index)];
      for(const item of d.querySelectorAll('[data-index]'))item.setAttribute('aria-pressed',String(item===b));
      editor();return;
    }
    const id=b.dataset.p;
    if(id==='friends'||id?.startsWith('rc-'))return messages(id);
    if(id==='decade'){d.close();future();return}
    if(id==='close')d.close();
    if(id==='nodes')showNodes();
    if(id==='mark')mark();
    if(id==='lives')showLives();
    if(id==='rank')openRank()
    if(id==='rankPoint')openRank(selectedPoint)
    if(id==='runRank')runRank()
    if(id==='reRank'){drawRank();d.scrollTop=0}
    if(id==='coop')openJobs()
    if(id==='personal')openJobs(true)
    if(id==='compareJobs')runJobs()
    if(id==='backJobs')showBoard()
    if(id==='example')showExample();
    if(id==='preview')showExample(true);
    if(id==='before')branch(preview.line,preview.point,'');
    if(id==='keep'){
      if((surface==='rank'||surface==='outing')&&!saveCurrent())return problem();
      if(!book.add(preview.lines))return problem();
      showLives(book.lines.slice(-2).map(l=>l.id));
    }
    if(id?.startsWith('switch-')){
      if(book.switchTo(Number(id.slice(7))))reloadBranch();else problem();
    }
  });
  d.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.mark!==undefined){
      if(el.value==='')delete marks[el.dataset.mark];
      else marks[el.dataset.mark]=Number(el.value);
    }
    if(el.dataset.job!==undefined){
      const i=Number(el.dataset.job),v=Number(el.value)
      if(ids[1-i]===v)ids.reverse();else ids[i]=v
      $('.wl-board').innerHTML=choosePair(board,ids)
      $('[data-job="'+i+'"]').focus({preventScroll:true})
    }
    if(el.id==='wl-filter'){
      filter=el.value;showList();
      $('#wl-list').scrollTo(0,0);
      const first=$('#wl-list button');
      if(first)first.click();
      else $('#wl-editor').innerHTML='<p>'+t('换个筛选条件，或记下此刻。','Choose another filter or bookmark this moment.')+'</p>';
    }
    if(el.dataset.side!==undefined){
      const ids=data.map(l=>l.id),i=Number(el.dataset.side);
      if(ids[1-i]===Number(el.value))ids.reverse();else ids[i]=Number(el.value);
      showLives(ids);
    }
  });
  sync();
  return {open,get visible(){return d.open},afterLoad(){
    sync();
    if(['parallel','friends'].some(k=>new URLSearchParams(location.search).has(k)))open(true);
  },tick(){if(life.player&&(launch.hidden||life.term.id!==lastTerm))sync()}};
}

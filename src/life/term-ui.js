import {EN} from '../locale.js'
import {DAY,MIN} from './parallel.js'
import './term.css'
const H=60*MIN
const t=(zh,en)=>EN?en:zh
const date=ms=>new Intl.DateTimeFormat(EN?'en-CA':'zh-CN',{month:'short',day:'numeric',weekday:'short',timeZone:'UTC'}).format(ms)
const clock=ms=>new Date(ms).toISOString().slice(11,16)
function sheet(kind){
 const d=document.createElement('dialog')
 d.id=kind
 d.className='wlSheet'
 d.setAttribute('aria-labelledby',kind+'Title')
 d.addEventListener('close',()=>d.remove(),{once:true})
 document.body.append(d)
 return d
}
export function dormEdit({rooms,camera,player,input}){
 const d=sheet('dormEdit')
 const initialZoom=camera.zoom
 const code=Array.from(player.decor||'000')
 const groups=[
  [t('床品','Bedding'),t('原款','Original'),t('松绿','Pine'),t('杏桃','Peach')],
  [t('地毯','Rug'),t('条纹','Stripe'),t('暖陶','Clay'),t('月夜','Moon')],
  [t('摆件','Decor'),t('留空','None'),t('粉领带鹅','Mr. Goose'),t('盆栽','Plant')]
 ]
 d.innerHTML=`<header><h2 id="dormEditTitle">${t('布置宿舍','Decorate room')}</h2><button data-cancel>${t('取消','Cancel')}</button></header>
 ${groups.map(([label,...opts],i)=>`<div class="samples"><b>${label}</b>${opts.map((name,k)=>`<button data-part="${i}" data-value="${k}">${name}</button>`).join('')}</div>`).join('')}
 <button class="gold" data-keep>${t('保存布置','Save room')}</button>`
 function paint(){
   for(const b of d.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',code[b.dataset.part]===b.dataset.value)
   rooms.preview(code.join(''))
 }
 function center(){
   const {width,height}=d.getBoundingClientRect()
   const bottom=matchMedia('(max-width: 760px)').matches
   camera.zoom=initialZoom*(bottom?Math.min(1,(innerHeight-height-8)/innerHeight*1.55):Math.min(.85,(innerWidth-width-32)/innerHeight*.88))
   camera.setViewOffset(innerWidth,innerHeight,bottom?0:(width+16)/2,bottom?(height+8)/2:0,innerWidth,innerHeight)
 }
 d.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-part')){code[b.dataset.part]=b.dataset.value;paint();return}
  if(b.hasAttribute('data-keep')&&code.join('')!==(player.decor||'000'))input('room',code.join(''))
  d.close()
 }
 d.onclose=()=>{rooms.preview(player.decor);camera.zoom=initialZoom;camera.clearViewOffset();window.removeEventListener('resize',center)}
 d.showModal();paint();center()
 window.addEventListener('resize',center)
 return d
}
export function agendaDialog({life,input,esc,jump,refresh}){
 const d=sheet('termDesk'),p=life.player
 const now=life.now
 function display(){
  const q=life.termPlan(),x=q.clash
  const clashing=x&&!x.choice&&now<q.at
  const mid=q.at+H,release=life.term.start+42*DAY
  const next=q.finals.map(e=>e.at).filter(v=>v>now+H).sort((a,b)=>a-b)[0]
  const options=[
    [p._seek?q.brief:0,t('面试通知','Interview invitations')],
    [q.at-H,t('期中前一小时','One hour before the midterm')],
    [x?.choice==='interview'?q.at:0,t('开始面试','Start interview')],
    [mid,t('期中结束','Midterm result')],
    [x?.choice==='move'?q.day+DAY+7*H:0,t('改期的面试','Rescheduled interview')],
    [release,t('其余期中出分','Other midterm results')],
    [next-H,t('期末前一小时','One hour before a final')]
  ].find(([at])=>at>now)
  const conflict=clashing?`<section class="overlap">
    <strong>${date(q.at)} · ${t('时间冲突','Schedule conflict')}</strong>
    <div class="slots">
      <time>19:00–20:00</time><span>${esc(p.courses[0].code)} · ${t('在线期中','Online midterm')}</span>
      <time>19:00–19:30</time><span>${esc(x.employer)} · ${t('面试','Interview')}</span>
    </div>
    <button class="gold" data-answer="move" ${now>=q.cutoff?'disabled':''}>${t('面试改到周四 07:00，两场都去','Move interview to Thu 07:00 · attend both')}<small>${now>=q.cutoff?t('改期已截止','Deadline passed'):t('改期截止 ','Request before ')+date(q.cutoff)+' 19:00'}</small></button>
    <button data-answer="exam">${t('参加期中，婉拒这场面试','Sit the midterm · decline interview')}</button>
    <button data-answer="interview">${t('参加面试，期中记 0 分','Take interview · get 0 on the midterm')}</button>
    <small>${t('暂不选，到点默认考试。选完可从「平行人生」回到这里。','No reply defaults to the exam. Revisit this choice in Parallel lives.')}</small></section>`:''
  const result=x?.choice?`<p class="receipt">${esc(x.employer)} · ${({move:t('已改至周四 07:00','Moved to Thu 07:00'),exam:t('已婉拒面试','Interview declined'),interview:t('周三 19:00 面试，期中缺考','Wed 19:00 interview · missing midterm')})[x.choice]}${p._ivs[x.index].done?t(' · 面试已完成',' · Attended'):''}</p>`:''
  const rows=p.courses.map((c,i)=>{
   const final=c.midterm!=null,done=c.final!=null
   const mins=Math.floor((final?c.finalPrep:c.midPrep)||0)
   const at=final?q.finals.find(e=>e.code===c.code)?.at:i?release:q.at
   const ready=mins>=45
   const mark=final?t('期中 ','Mid ')+c.midterm+(done?t(' · 期末 ',' · Final ')+c.final:''):''
   const phase=final?t('期末','Final'):t('期中','Midterm')
   return `<article><div><b>${esc(c.code)}</b><span>${mark}</span></div>
    ${done?'':`<small>${phase} · ${at?date(at)+' '+(!final&&i?t('出分','results'):clock(at)):t('待定','TBD')}</small>
    <div class="progress"><span class="studyTrack"><i style="width:${Math.min(100,mins/45*100)}%"></i></span><span class="${ready?'good':'low'}">${ready?t('已达标','Ready'):mins+' / 45 min'}</span></div>
    <div><button data-auto-course="${i}" aria-pressed="${!c.skipReview}">${t('自动复习','Auto review')} ${c.skipReview?t('关','off'):t('开','on')}</button>
    <button data-study="${i}" ${['midterm','exam','interview','travel'].includes(p.act)?'disabled':''}>${t('复习 1 小时','Study 1 h')} →</button></div>`}</article>`
  }).join('')
  d.innerHTML=`<header><div><small>${p.level}　/　${date(now)} · ${clock(now)}</small><h2 id="termDeskTitle">${t('考试与面试','Exams & interviews')}</h2></div><button data-close>${t('关闭','Close')}</button></header>
  <div class="termList">${q.active?`${conflict}${result}<p>${t('每场至少复习 45 分钟，自动自习也算。期中、期末都没过就会挂科。','Each exam needs at least 45 minutes of study. Autopilot counts. Fail both exams and you fail the course.')}</p>
  ${rows}`:`<p>${q.enabled?t('下个学习学期生效。','Starts next study term.'):t('旧存档沿用原规则。开启后，每科期中、期末各需复习 45 分钟，也可能遇到面试撞期。已出成绩不变。','This save uses the original rules. Enable 45 minutes of review per exam and possible interview clashes. Existing marks stay unchanged.')}</p>
  ${q.enabled?'':`<button class="gold" data-answer="enable">${now<q.brief?t('本学期开启','Enable this term'):t('下个学习学期开启','Enable next study term')}</button>`}`}
  </div>${options&&q.active&&!clashing?`<footer><button class="gold" data-jump="${options[0]}">${t('快进至','Skip to')} · ${options[1]} →</button></footer>`:''}`
 }
 d.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const v=b.dataset
  if(v.answer){input('campus',v.answer);display();d.scrollTop=0;return}
  if(v.autoCourse!=null){
   const top=d.querySelector('.termList').scrollTop
   input('review',+v.autoCourse,!p.courses[v.autoCourse].skipReview)
   display();d.querySelector('.termList').scrollTop=top;d.querySelector('[data-auto-course="'+v.autoCourse+'"]').focus({preventScroll:true});return
  }
  d.close()
  if(v.study!=null){input('do','study',p.courses[v.study].code);jump(Math.ceil((p.manual?.until||now+H)/MIN)*MIN,true)}
  if(v.jump)jump(+v.jump,false)
 }
 d.onclose=refresh
 display();d.showModal()
 return d
}

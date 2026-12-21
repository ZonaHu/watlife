import {pulse} from '../pulse.js'
import {memory} from '../life/workday.js'
import {campus,step,replay,autoplay,menu,ending,money,project,titles,cities,t,years} from './model.js'
import {panorama,poster} from './art.js'
import {archive} from './archive.js'
import './play.css'

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(id,label,style='')=>`<button type="button" data-f="${id}" class="${style}">${esc(label)}</button>`
const prefix=s=>s.mode==='demo'?t('体验局','Demo'):s.mode==='real'?t('毕业人生','Alumni'):t('在校预演','Forecast')
const stamp=i=>i<=3?['','MC','Co-op','4B'][i]:t('第 '+(i-3)+' 年','Year '+(i-3))
const place=s=>s.i<=3?'Waterloo':cities[s.city]
const tie=s=>s.connected?(s.partner?t('联合创始人','Co-founder'):s.team?t('项目搭档','Teammate'):t('同学','Classmate')):t('已散伙','Parted ways')
function headline(s){
 if(s.i===years)return titles[ending(s)]
 if(s.i<4)return [t('要和谁熬这个周末？','Who’s up for a hackathon?'),t('明年夏天去哪？','Where to this summer?'),t('离毕业还有一学期','One term left'),t('毕业了，下一站呢？','One degree. Now what?')][s.i]
 return ({
  founder:s.partner&&s.trust<30?t('搭档想谈谈','We need to talk'):s.cash<120?t('还能发几次工资？','How long will cash last?'):s.sales>=175?t('有人想买下公司','An offer on the table'):t('第一批客户','The first customers'),
  reset:t('还有一次机会','A second chance'),sold:t('支票到账以后','After the cheque'),career:s.city==='tor'?t('下班后的生活','Life after five'):t('下一次晋升','The next promotion'),school:s.prof?t('讲台的另一边','From the lectern'):t('从学生到老师','Back to the blackboard'),cafe:t('校园边的小店','A table by the window'),retired:t('周一不用上班','A free Monday')
 })[s.track]
}
const row=(k,v)=>`<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`
function metrics(s){
 const company=s.track==='founder'
 return (company?row(t('公司估值','Valuation'),money(s.value))+row(t('公司现金','Runway cash'),money(s.cash))+row(t('个人持股','Ownership'),s.stake+'%'):
 s.price?row(t('收购出价','Deal price'),money(s.price))+row(t('个人出售所得','Sale proceeds'),money(s.payout))+row(t('创业','Ventures'),s.attempt):
 s.track==='school'?row(t('研究积累','Research'),s.paper)+row(t('带课次数','Classes taught'),s.classes||0)+row(t('学术年数','Academic years'),s.yearsTeaching):
 row(s.track==='campus'?t('实习学期','Co-op terms'):t('工作 / 周','Work / week'),s.track==='campus'?s.coop:s.hours+' h')+row(t('人脉','Network'),s.network)+(s.track==='campus'?row(t('研究积累','Research'),s.paper):row(t('创业次数','Ventures'),s.attempt)))+
 row(t('个人净资产','Net worth'),money(s.wealth))+row(t('健康','Health'),s.health+'/100')+row(t('朋友','Friends'),s.friends)
}
function context(s){
 if(s.i===0)return t('你在 '+s.alumni+' 认识了 '+s.peer+'。周五晚上，一条消息弹了出来：“还缺个队友，一起做个'+project(s)+'？”','You met '+s.peer+' at '+s.alumni+'. Friday night, a message pops up. “One spot left. Want to build a '+project(s)+'?”')
 return s.story
}
function summary(s){
 if(s.track==='founder')return t('公司估值 '+money(s.value)+'，你还有 '+s.stake+'% 的股份。未售股份不计入个人净资产。','You own '+s.stake+'% of a company valued at '+money(s.value)+'. Unsold shares are excluded from net worth.')
 if(s.price)return t('那次出售给你带来 '+money(s.payout)+'。现在每周工作 '+s.hours+' 小时。','The sale paid you '+money(s.payout)+'. Your work week is now '+s.hours+' hours.')
 return s.story
}
function record(from,s){return {from,picks:s.picks,state:s}}
export function openFuture({life,book,storage,anchor,quick}){
 const d=document.createElement('dialog')
 d.id='decade';d.setAttribute('aria-label',t('毕业后十年','10 Years Later'))
 let from=campus(life,book.current.plan,memory(book.current))
 const demo=from.mode==='demo',saves=archive(book,demo,storage)
 const fresh=from
 let s=replay(from,from.completed),other,notice='',url,file,seq=0
 let page='play'
 const $=q=>d.querySelector(q)
 const latest=()=>saves.all().findLast(x=>demo||x.id===book.current.id)
 if(quick==='compare'&&demo){
  // Both routes share four years of identical choices, then take opposite sides
  // of the same acquisition offer. No demo is written to a campus save.
  const split=replay(from,['hack','cali','velocity','found','raise','scale','scale'])
  other=record(from,autoplay(split))
  s=autoplay(step(split,'sell'))
 }
 if(quick==='poster'){
  const prev=latest()
  if(prev){s=prev.state;from=prev.from}
  else s=autoplay(s)
  page='poster'
 }
 const card=(e,i)=>`<button class="ft-choice" data-f="do-${e.id}"><em>0${i+1}</em><span><b>${esc(e.title)}</b><small>${esc(e.note)}</small></span><i>↗</i></button>`
 const isEnd=()=>s.i===years
 function shelf(){
  const entries=saves.all()
  return entries.length?`<details class="ft-shelf"><summary>${t('保存的十年','Saved decades')} · ${entries.length}</summary>${entries.map((l,i)=>`<div><span>${demo?'':'#'+l.id+' · '}${prefix(l.state)} · ${esc(titles[ending(l.state)])} · ${money(l.state.wealth)}</span>${btn('load-'+i,t('打开','Open'))}${isEnd()?btn('compare-'+i,t('对照','Compare')):''}</div>`).join('')}</details>`:''
 }
 function branch(){
  return `<div class="ft-fork"><label>${t('回到选择前','Rewind to')}<select aria-label="${t('选择年份','Choose a year')}">${s.events.map((e,i)=>`<option value="${i}" ${i===3?'selected':''}>${stamp(i+1)} · ${esc(e.label)}</option>`).join('')}</select></label>${btn('fork',t('另选一次','Branch'))}</div>`
 }
 function journal(){
  return `<details><summary>${t('这一路的选择','The choices I made')} · ${s.i}</summary>${s.events.map((e,i)=>`<article><small>${stamp(i+1)}　/　${esc(e.label)}</small><p>${esc(e.text)}</p>${btn('back-'+i,t('从这里分支','Branch here'))}</article>`).join('')}</details>`
 }
 function compare(a,b){
  const cells=(label,x,y)=>`<div class="ft-diff"><b>${esc(x)}</b><small>${label}</small><b>${esc(y)}</b></div>`
  const first=a.picks.findIndex((v,i)=>v!==b.picks[i])
  return `<div class="ft-diffs"><h3>${t('十年后的两种人生','Two lives, ten years on')}</h3>
   ${cells(t('结局','Ending'),titles[ending(a)],titles[ending(b)])}
   ${first>=0?cells(stamp(first+1),a.events[first].label,b.events[first].label):''}
   ${cells(t('城市','City'),place(a),place(b))}
   ${cells(t('净资产','Net worth'),money(a.wealth),money(b.wealth))}
   ${cells(t('估值','Valuation'),money(a.value),money(b.value))}
   ${cells(t('持股','Stake'),a.stake+'%',b.stake+'%')}
   ${cells(t('出售所得','Payout'),money(a.payout),money(b.payout))}
   ${cells(t('工时 / 周','Hours/wk'),a.hours,b.hours)}
   ${cells(t('健康','Health'),a.health,b.health)}
   ${cells(t('朋友','Friends'),a.friends,b.friends)}
   ${cells(t('搭档','Partner'),tie(a),tie(b))}
   ${btn('swap',t('切换到左侧人生','Switch to left life'))}</div>`
 }
 function render(){
  seq++
  if(url){URL.revokeObjectURL(url);url=null}
  if(page==='poster')return paint()
  const done=isEnd(),paired=done&&other
  if(done)pulse('decadeEnd')
  const sale=done&&s.track==='founder'?s.events.findIndex((e,i)=>i>=7&&menu(replay(from,s.picks.slice(0,i))).some(x=>x.id==='sell')):-1
  const top=s.i>=3?s.grad+Math.min(10,s.i-3):s.grad-[5,3,1][s.i]
  const save=btn('keep',t('保存这条人生','Save this path'))
  const final=btn('poster',t('制作十年海报','Make my poster'),'ft-gold')
  const anchorOk=life.player&&from===fresh&&from.mode==='preview'&&s.i===3&&!book.current.plan&&life.player.status!=='withdrawn'
  d.innerHTML=`<div class="ft-grid"><div class="ft-left"><div class="ft-scene"><canvas width="1080" height="620"></canvas>
   <span>WatLife　 /　 ${prefix(s)}</span><h2>${esc(place(s))}<i>${top}</i></h2></div>
   <div class="ft-facts">${metrics(s)}</div>
   <div class="ft-person"><b>${esc(s.peer)}　·　${tie(s)}</b><span>${t('信任','Trust')} ${clampTrust(s.trust)}%</span></div>
   <small class="ft-caption">${esc(s.program)} · ${s.coop} Co-op${s.origin?' · '+esc(s.origin):''} · ${t('研究积累','Research')} ${s.paper}</small>
   <small class="ft-caption">${t('模拟加元，净资产不含未售股份。','Fictional CAD. Unsold shares excluded.')}</small>
   </div>
   <div class="ft-content">
   <div class="ft-step"><span>${done?'10 YEARS LATER':s.i<3?t('大学篇','CAMPUS')+' 0'+(s.i+1)+' / 03':t('毕业后','YEAR')+' '+(s.i-2)+' / 10'}</span>
   ${!done?btn('auto',t('快进十年 →','Skip to year 10 →'),'ft-link'):''}</div>
   <div class="ft-meter" aria-hidden="true">${Array.from({length:13},(_,i)=>`<i class="${s.i>i?'filled':s.i===i?'now':''}"></i>`).join('')}</div>
   <h2>${esc(headline(s))}</h2>
   <p>${esc(done?summary(s):context(s))}</p>
   ${s.i===0?`<small class="ft-hint">${s.mentor?esc(s.mentor)+t(' 愿意引荐，初始人脉 +1。',' offered an introduction. Network +1. '):''}${t('先选三段大学经历，再过十年。预演不改动课表或原录用结果。','Three campus choices, then ten years. Your courses and offers stay intact.')}</small>`:''}
   ${s.i===3?`<p>${s.offer?t('你有一份工作机会。','You have an offer.')+' ':''}${t('行李已经打包好了。','Your bags are packed.')}</p>`:''}
   ${anchorOk?btn('anchor',t('把三段经历记入当前人生','Keep these campus choices'),'ft-link'):''}
   <div class="ft-live">${s.track==='founder'?t('年收入 ','Revenue ')+money(s.sales)+'　·　'+t('工时 ','Work ')+s.hours+' h':s.track==='school'?t('教职目标　研究 17，带课 2 次，学术 7 年','Faculty target · 17 research, 2 classes, 7 years'):''}</div>
   <div role="status">${esc(notice)}</div>
   ${done?`<div class="ft-actions">${final}${save}</div>${paired?compare(other.state,s):''}${branch()}
   ${sale>=0?btn('buyout-'+sale,t('如果当年卖了公司？','What if I sold earlier?'),'ft-wide'):''}
   ${btn('contrast',t('试试另一种毕业选择','Try the other path'),'ft-wide')}`:`<div class="ft-list">${menu(s).map(card).join('')}</div>`}
   ${s.i&&!done?btn('back-'+(s.i-1),t('← 上一步','← Previous choice'),'ft-link'):''}
   ${s.i?journal():''}${shelf()}
   ${s.i?btn('reset',t('从大学重新开始','Replay from campus'),'ft-link'):''}
   <small class="ft-hint">${t('非官方模拟，金额为虚构加元。净资产不含未售股份。主动保存才保留分支。','Unofficial. Fictional CAD. Net worth excludes unsold shares. Save to keep a branch.')}</small>
   </div></div>`
  panorama($('canvas').getContext('2d'),s.i<=3?'loo':s.city,s.i-3,s.track)
  finish()
 }
 function finish(){
  d.insertAdjacentHTML('beforeend',btn('close','×','ft-close'))
  $('.ft-close').setAttribute('aria-label',t('关闭','Close'))
  d.scrollTop=0
  $('.ft-close').focus({preventScroll:true})
 }
 function paint(){
  d.innerHTML=`<div class="ft-grid ft-print"><img alt="${t('十年人生海报','Ten years later poster')}"><div class="ft-content">
  <div class="ft-step">WATLIFE　 /　 ${prefix(s)}</div><h2>10 Years Later</h2><p>${esc(summary(s))}</p>
  <label class="ft-show"><input type="checkbox"> ${t('在海报上显示模拟金额','Include simulated finances')}</label>
  <div class="ft-actions"><a class="ft-gold">${t('保存图片 ↓','Save image ↓')}</a>${btn('share',t('系统分享','Share'))}</div>
  <small role="status"></small>
  ${btn('return',t('← 回到结局与分支','← Back to both paths'),'ft-wide')}
  </div></div>`
  finish()
  const load=()=>{
   const id=++seq,a=$('a'),share=$('[data-f=share]'),pic=$('img')
   share.hidden=true;a.removeAttribute('href');pic.removeAttribute('src')
   const note=$('[role=status]')
   note.textContent=t('生成中…','Rendering…')
   poster(s,$('input').checked).toBlob(blob=>{
    if(id!==seq||!d.open)return
    if(!blob){note.textContent=t('图片生成失败，请重试。','Image failed. Try again.');return}
    if(url)URL.revokeObjectURL(url)
    url=URL.createObjectURL(blob);pic.src=a.href=url
    pulse('poster');a.download='WatLife-10-Years-Later-'+(s.grad+10)+'-'+ending(s)+'.jpg'
    file=new File([blob],a.download,{type:blob.type})
    share.hidden=!navigator.canShare?.({files:[file]})
    note.textContent=t('本机生成，无姓名。可长按保存。','Made locally without names. Long-press to save.')
   },'image/jpeg',.96)
  }
  $('input').onchange=load;load()
 }
 function rewind(i){
  if(isEnd())other=record(from,s)
  s=replay(from,s.picks.slice(0,i))
 }
 function restore(item){from=item.from;s=item.state}
 d.onclick=async e=>{
  const id=e.target.closest('button')?.dataset.f
  if(!id)return
  notice=''
  if(id==='close')return d.close()
  if(id==='share'){
   try{await navigator.share({files:[file]})}catch(err){if(err.name!=='AbortError')$('[role=status]').textContent=t('请保存后再分享。','Save the image to share it.')}
   return
  }
  if(id==='poster')page='poster'
  if(id==='return')page='play'
  if(id==='auto')s=autoplay(s)
  if(id.startsWith('do-'))s=step(s,id.slice(3))
  if(id==='fork')rewind(Number($('select').value))
  if(id.startsWith('back-'))rewind(Number(id.slice(5)))
  if(id==='reset'){if(isEnd())other=record(from,s);from=fresh;s=replay(from,[])}
  if(id.startsWith('buyout-')){
   rewind(Number(id.slice(7)));s=autoplay(step(s,'sell'))
  }
  if(id==='contrast'){
   const next=s.picks[3]==='found'?'bay':'found'
   rewind(3);s=autoplay(step(s,next))
  }
  if(id==='swap'){const old=record(from,s);restore(other);other=old}
  if(id==='keep')notice=saves.keep(from,s.picks)?t('已保存，可在下方「保存的十年」重看。','Saved. Open Saved decades below to revisit.'):t('未保存。请检查存储或其他标签页。','Not saved. Check storage or other tabs.')
  if(id==='anchor')notice=anchor(s.picks,from,s.cali)?t('大学经历已保留，毕业后会从这里继续。','Campus choices saved for graduation.'):t('未保存，请检查其他标签页。','Could not save. Check other tabs.')
  if(id.startsWith('load-')){other=null;restore(saves.all()[Number(id.slice(5))])}
  if(id.startsWith('compare-'))other=saves.all()[Number(id.slice(8))]
  render()
 }
 d.addEventListener('keydown',e=>e.stopPropagation())
 d.onclose=()=>{seq++;if(url)URL.revokeObjectURL(url);d.remove()}
 document.body.append(d);d.showModal();pulse('decade');render()
 return d
}
function clampTrust(v){return Math.max(0,Math.min(100,v))}

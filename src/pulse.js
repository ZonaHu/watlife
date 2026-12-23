import {channel,count,dateKey,modes,actions} from './counts.js'
const pref='watlife-stats-off', key='watlife-stats-day-v1'
const query=new URLSearchParams(location.search)
const local=location.hostname==='127.0.0.1'&&query.has('measure')
const signal=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'
const eligible=local||location.hostname==='campus.sola-spin.com'
const source=channel((query.get('utm_source')||'').toLowerCase(),document.referrer)
let off=signal||!eligible||['capture','record','coop'].some(k=>query.has(k))
try{off ||= localStorage.getItem(pref)==='1'}catch{off=true}
let play=false,lastInput=0,lastTick=0,elapsed=0,view=false,day='',init=false,timer,delayed,failed
const names=new Set()
const now=()=>performance.now()
let lastCommit=0,left=0
const tSinceCommit=()=>now()-lastCommit
function update(){
 if(off)return
 const t=now(),diff=t-lastTick
 if(play&&lastTick!==null&&diff>0&&diff<12000)elapsed+=Math.max(0,Math.min(diff,lastInput+90000-lastTick))
 lastTick=t
}
function input(){if(!off&&play&&document.visibilityState==='visible'){update();lastInput=now()}}
function begin(){
 if(off||document.visibilityState!=='visible')return
 if(!init){init=true;view=true}
 const today=dateKey(),fresh=day!==today
 if(day&&fresh)commit(true) // time held back before midnight still belongs to yesterday
 day=today
 lastInput=lastTick=now()
 if(!timer)timer=setInterval(()=>{
   update()
   // One report carries at most 600 seconds, so long visits report every nine minutes.
   if(elapsed>=540000||day!==dateKey())flush()
 },5000)
 // Coming back to the tab is not a new visit: only an unreported one starts the 10 second timer.
 if(!delayed&&(view||fresh))delayed=setTimeout(()=>{delayed=null;flush()},10000)
}
function submit(packet,final){
 if(off)return
 fetch('/api/pulse',{method:'POST',body:JSON.stringify(packet),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'application/json'}})
 .then(r=>{if(!r.ok&&r.status!==429&&r.status>=500)throw Error()})
 .catch(()=>{if(!final&&!off)failed=packet})
}
function commit(final){
 if(off||!init)return
 try{
  const state=JSON.parse(localStorage.getItem(key)||'{}')
  const metrics={pv:view,sec:Math.floor(elapsed/1000),names:[...names]}
  if(play&&(metrics.sec>0||metrics.names.length||metrics.pv)&&!metrics.names.includes('play'))metrics.names.push('play')
  const lang=document.documentElement.lang.startsWith('en')?'en':'zh'
  const result=count(state,day,metrics,[source,matchMedia('(pointer:coarse)').matches?'phone':'wide',lang])
  localStorage.setItem(key,JSON.stringify(result.state))
  lastCommit=now();names.clear();view=false;elapsed%=1000
  if(failed){const previous=failed;failed=null;if(previous.day===day)submit(previous,true)}
  if(!Object.keys(result.delta).length)return
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
  submit({day,id,d:result.delta},final)
 }catch{/* Measurement must never prevent play. */}
}
function flush(final=false){
 if(off||!init)return
 update()
 const today=dateKey()
 if(day!==today){
  if(day)commit(true)
  day=today
 }
 // Acquire only for a synchronous localStorage read/update. Never hold it for network I/O.
 if(!final&&navigator.locks?.request)navigator.locks.request(key,()=>commit(false)).catch(()=>{})
 else commit(true)
}
function hide(){
 if(off)return
 clearInterval(timer);timer=null;clearTimeout(delayed);delayed=null
 if(init&&lastTick!==null){
  // Leaving normally reports at once, because the page may never come back. Someone who keeps
  // switching tabs reports every three minutes instead; the rest waits for the next report.
  if(view||left<4||tSinceCommit()>=180000){left++;flush(true)}
  else update()
  lastTick=null
 }
}
export function pulse(name){
 if(off)return
 if(name==='play'){if(!play){play=true;names.add('play');lastTick=lastInput=now()}return}
 if(modes.includes(name)||actions.includes(name))names.add(name)
}
function privacy(){
 const en=document.documentElement.lang.startsWith('en')
 const box=document.createElement('dialog')
 box.id='wl-privacy'
 box.innerHTML=en?`<h2>Anonymous counts</h2><p>We count page views, play time, features and return days. Your browser keeps a first play date and daily flags. WatLife keeps totals only, for about 90 days, plus short-lived retry markers, in a private Upstash database. We never send your name, save, answers, full URL or a persistent player ID in these counts.</p><p>Switching this off does not affect your game.</p>`:`<h2>匿名统计</h2><p>统计浏览量、来源类别、设备类型、语言、游玩时长、玩法和回访。首玩日期和每日去重标记留在浏览器。汇总数和短期重试标记存在私有的 Upstash 数据库里，约 90 天后自动清除，不上报姓名、存档、回答、完整链接或长期玩家编号。</p><p>关闭不影响游戏或存档。</p>`
 const b=document.createElement('button'),close=document.createElement('button')
 b.textContent=signal?(en?'Privacy signal respected':'已遵循浏览器隐私信号'):off?(en?'Allow counts':'开启统计'):(en?'Turn off counts':'关闭统计')
 b.disabled=signal||!eligible
 b.onclick=()=>{try{
  if(off){localStorage.removeItem(pref);off=false;init=false;play=!!window.__sandbox?.ready;install()}
  else{localStorage.setItem(pref,'1');off=true;localStorage.removeItem(key);clearInterval(timer);timer=null;clearTimeout(delayed);delayed=null;names.clear();elapsed=0;failed=null}
 }catch{}box.close()}
 close.textContent=en?'Close':'返回';close.onclick=()=>box.close()
 box.append(b,close);box.onclose=()=>box.remove();document.body.append(box);box.showModal()
}
let installed=false
function install(){
 if(!installed){
  installed=true
  for(const type of ['pointerdown','keydown','wheel','touchstart'])window.addEventListener(type,input,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>document.hidden?hide():begin())
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',e=>{if(e.persisted)begin()})
  window.addEventListener('storage',e=>{if(e.key===pref&&e.newValue==='1'){off=true;clearInterval(timer);clearTimeout(delayed)}})
  document.addEventListener('click',e=>{
    if(e.target.closest('#practice-dialog details a'))pulse('lab')
    if(e.target.closest('#decade a[download],#yearbook a[download]'))pulse('download')
  },true)
 }
 day=dateKey();begin()
}
document.addEventListener('click',e=>{if(e.target.closest('[data-privacy]')){e.preventDefault();privacy()}})
if(!off)install()

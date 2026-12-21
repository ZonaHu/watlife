import {EN} from '../locale.js'
import {title,episode,termLabel,label,keepsake} from './contacts.js'
import {compareReplies,detourSample,replayHead} from './parallel.js'
import './contacts.css'

const t=(a,b)=>EN?b:a
const nextTerm=term=>term.at(-1)==='F'?+term.slice(0,4)+1+'W':term.slice(0,4)+(term.endsWith('W')?'S':'F')
const answerAt=(who,i)=>episode(who.key,who.history.slice(0,i),who.history[i].event).options[who.history[i].answer]
export function replyTitle(line){
 const who=line.stats?.contacts?.find(c=>c.key===line.reply)
 return who?answerAt(who,who.history.length-1):''
}
export function inbox({startTrace,whereText,life,createModel,book,input,currentSnapshot,saveCurrent,shell,problem,waiting,showLives,btn,esc,$,d}){
 let state,pair,key,choice
 const tag=who=>'<span class="rc-tag">'+(who.history.length?keepsake(who)+' · ':'')+label(who.level)+'</span>'
 const stamp=(id)=>'<time>'+termLabel(id)+'</time>'
 const art=(scene,who,term)=>`<div class="rc-art" style="background-image:linear-gradient(0deg,#0b1322f5,transparent 95%),url('/path-${scene.art}.jpg')">
    ${stamp(term)}<h3>${esc(who.name)}</h3><span>${who.program.toUpperCase()}　·　${title(who.key)}</span>${tag(who)}</div>`
 const memories=who=>who.history.map((h,i)=>`<section>${stamp(h.term)}<p>${episode(who.key,who.history.slice(0,i),who.history[i].event).text}</p><div>↳ ${answerAt(who,i)}</div>
   ${btn('rc-rewind-'+i,t('从这条消息分支','Branch before this reply'))}</section>`).reverse().join('')
 async function open(preferred){
  const signal=shell('friends')
  pair=null
  if(life.player)state={line:currentSnapshot(),people:life.contacts(),term:life.term.id,live:true}
  else{
   const line=detourSample(false),sim=await replayHead(createModel,line.head,signal)
   state={line,people:sim.contacts(),term:sim.term.id}
  }
  key=(state.people.find(w=>w.key===preferred)||state.people.find(w=>w.available)||state.people[0])?.key
  render()
 }
 function render(){
  shell('friends')
  const {line,people,term,live}=state
  const who=people.find(w=>w.key===key)
  if(!who){$('main').innerHTML=t('在读学期可以结识同学。','Meet classmates during a study term.');return}
  const scene=episode(key,who.history,who.event)
  const last=who.history.at(-1)
  const peer=live&&life.students[who.id-1]
  const follow=peer&&peer.status==='study'&&!peer.away
  const answered=who.waiting
  const active=answered?episode(key,who.history.slice(0,-1),last.event):scene
  const demo=live?'#'+line.id:pair?t('分支预览','Preview'):t('Lin 的体验局','Lin’s demo')
  const intro=answered?t('已发送，下学期再查收。','Sent. Check back next term.'):!scene.options.length?t('故事完结 · 聊天记录已保留','Story complete · Chat archived'):
   !who.available?t('回到在读学期再认识这位同学。','Meet this classmate during a study term.'):
   live?t('回复会记入这条人生。每人每学期一次。','One reply per person per term in this life.'):
   t('选一句，预览下学期。不会自动保存。','Pick a reply to preview next term. Nothing is auto-saved.')
  $('main').innerHTML=`<div class="rc-tabs">${people.map(w=>btn('rc-chat-'+w.key,(w.available?'● ':'')+(w.key==='ring'?t('学期奇遇','Surprise'):esc(w.name.split(' ')[0])+' · '+w.key.toUpperCase()),w===who?'active':'')).join('')}</div>
    <div class="rc-page"><div class="rc-scene">${art(active,who,term)}
    ${last&&!answered?'<div class="rc-prior">'+termLabel(last.term)+'　↳ '+answerAt(who,who.history.length-1)+'</div>':''}
    ${active.echo?'<p class="rc-echo">↳ '+active.echo+'</p>':''}
    <p class="rc-speech">${active.text}</p>${answered?'<div class="rc-sent">'+answerAt(who,who.history.length-1)+'</div>':''}</div>
    <div class="rc-compose"><small>${demo}　·　${intro}</small>
    ${who.available?active.options.map((s,i)=>btn('rc-send-'+i,`<b>${i?'B':'A'}</b><span>${s}<small>${i?t('放松一点','Less stress'):t('更亲近 · 消耗精力','Closer · costs energy')}</small></span>`,'rc-choice')).join('')+btn('rc-compare',t('对照下学期的两封回信','Compare both replies next term'),'gold'):''}
    ${peer?(follow?btn('rc-trace',t('看看 TA 在哪','Find on campus')+' · '+esc(whereText(peer))+' ↗'):'<small>'+esc(peer.name)+' · '+esc(whereText(peer))+'</small>'):''}
    ${pair?btn('rc-back',t('返回两条人生','Back to both lives')):''}
    ${last?`<details><summary>${t('往来记录','Chat history')} · ${who.history.length}</summary>${memories(who)}</details>`:''}</div></div>`
 }
 async function compare(i=0,rewind){
  choice=i
  const signal=shell('friends')
  const src=state.line
  let line=src,term=state.term
  if(rewind!==undefined){
   const n=src.head.log.map((e,j)=>e[1]==='bond'&&e[2]===key?j:-1).filter(j=>j>=0)[rewind]
   term=state.people.find(c=>c.key===key).history[rewind].term
   line={...src,head:{...src.head,now:src.head.log[n][0],log:src.head.log.slice(0,n)}}
  }
  waiting(t('在两条人生里等回信…','Waiting for two replies…')+' <output>0%</output>')
  const lines=await compareReplies(createModel,line,key,signal,r=>{if(!signal.aborted)$('output').textContent=Math.round(100*r)+'%'})
  if(signal.aborted)return
  pair={lines,term:nextTerm(term),key}
  result()
 }
 function result(){
  shell('friends')
  key=pair.key
  const contacts=pair.lines.map(l=>l.stats.contacts.find(c=>c.key===key))
  $('main').innerHTML=`<div class="wl-heading"><strong>${esc(contacts[0].name)}</strong>${stamp(pair.term)}</div>
   <div class="rc-results">${[choice,1-choice].map(i=>{
    const who=contacts[i],scene=episode(key,who.history,who.event)
    return `<article><small>${i?'B':'A'}　·　${answerAt(who,who.history.length-1)}</small>
    <div class="rc-crop" style="background-image:url('/path-${scene.previousArt||scene.art}.jpg')">${tag(who)}</div>
    <p>${scene.echo||scene.text}</p>${who.available?btn('rc-follow-'+i,t('继续回信','Reply')+' · '+(i?'B':'A')):''}</article>`
   }).join('')}</div><div class="rc-bottom">${btn('friends',t('回收件箱','Inbox'))}${btn('rc-keep',t('保存这两条人生','Save both lives'),'gold')}</div>
   <small>${t('两条分支会自动生活到下学期。当前人生留在原处。','Both previews simulate to next term. Your current life stays here.')}</small>`
 }
 async function click(id){
  if(id==='friends'||id==='surprise')return open(id==='surprise'?'ring':null)
  const [,op,arg]=id.split('-')
  if(op==='trace'&&state.live){
   const who=state.people.find(c=>c.key===key)
   d.close();startTrace(who.id)
  }
  if(op==='chat'){key=arg;render()}
  if(op==='send'){
   if(!state.live)return compare(+arg)
   if(!saveCurrent())return problem()
   input('bond',key,+arg)
   state.line=currentSnapshot();state.people=life.contacts();render()
   if(book.error)problem()
  }
  if(op==='rewind')return compare(0,+arg)
  if(op==='compare')return compare()
  if(op==='back')result()
  if(op==='follow'){
   const line=pair.lines[+arg]
   state={line,people:line.stats.contacts.filter(c=>c.key===pair.key),term:pair.term}
   render()
  }
  if(op==='keep'){
   if(!saveCurrent()||!book.add(pair.lines))return problem()
   showLives(book.lines.slice(-2).map(l=>l.id))
   pair=null
  }
 }
 return id=>click(id).catch(e=>{if(e.message!=='cancel'){console.error(e);problem()}})
}

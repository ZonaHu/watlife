export const modes=['enroll','explore','tour','goose','rank','coop','friends','parallel','decade','yearbook','practice','desk','link','spice','lore','album','dc','pac','mc','buildings']
export const actions=['gooseRun','rankDone','poster','download','lab','decadeEnd','compare','loadFail']
export const channels=['wechat','linkedin','reddit','xhs','other','direct']
export const bits=['visit','play','first','back1','back7','phone','wide','zh','en',...channels,...modes,...actions]
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'})
export const dateKey=(ms=Date.now())=>clock.format(ms)
export const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
export function channel(tag,ref){
 const byTag={wechat:'wechat',weixin:'wechat',moments:'wechat',pyq:'wechat',linkedin:'linkedin',reddit:'reddit',xiaohongshu:'xhs',xhs:'xhs',rednote:'xhs'}
 if(Object.hasOwn(byTag,tag))return byTag[tag]
 let h=''
 try{h=new URL(ref).hostname}catch{}
 if(/(^|\.)linkedin\.com$/.test(h)||h==='lnkd.in')return 'linkedin'
 if(/(^|\.)reddit\.com$/.test(h)||h==='redd.it')return 'reddit'
 if(/(^|\.)xiaohongshu\.com$/.test(h)||h==='xhslink.com')return 'xhs'
 if(/(^|\.)weixin\.qq\.com$/.test(h))return 'wechat'
 return (h&&h!=='campus.sola-spin.com')||tag?'other':'direct'
}
// No identifier across requests. Per-day flags and the first play date stay on device.
export function count(state,day,metrics,labels){
 if(state.day!==day)state={day,first:state.first,seen:[]}
 const delta={}
 function once(name){
  if(!bits.includes(name)||state.seen.includes(name))return false
  state.seen.push(name);delta[name]=1;return true
 }
 if(once('visit'))labels.forEach(once)
 if(metrics.pv)delta.pv=1
 if(metrics.sec>0)delta.sec=Math.min(600,Math.floor(metrics.sec))
 for(const name of metrics.names){
  if(name==='play'&&once('play')){
   if(!state.first){state.first=day;once('first')}
   const n=days(day,state.first)
   if(n===1||n===7)once('back'+n)
  }else if(modes.includes(name)||actions.includes(name))once(name)
 }
 return {state,delta}
}

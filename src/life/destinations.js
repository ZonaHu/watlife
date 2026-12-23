import {dayButton,route} from './workday.js'
import {EN} from '../locale.js'
const t=(zh,en)=>EN?en:zh
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const photo=(city,i)=>city==='Toronto'?'toronto':city==='Waterloo'?'waterloo':i?'code':'work'
export function destination(job,i,result=false){
  const city=job?.city
  const label=result?(city||t('未匹配','No match')):job.research?t('校内研究','Research'):t('企业实习','Industry')
  const image=result?photo(city,i):job.research?'study':'code'
  return `<article class="wl-card wl-job">
    <div class="wl-art" style="background-image:url('/path-${image}.jpg')">
      <b>${i?'B':'A'}</b><h3>${esc(label)}</h3>
    </div>
    <div class="wl-work-info">
      <strong>${esc(job?.employer||t('这学期没有拿到实习','No placement this term'))}</strong>
      <div>${esc(job?.role||t('可以退回投递日重选','Try another posting'))}</div>
      ${!result?`<small>${esc(city)}</small>`:''}
      ${result&&job?.hourly?`<small>${job.currency||'CAD'} $${job.hourly.toFixed(2)} / ${t('小时','hr')}</small>`:''}
    </div>
  </article>`
}
export function choosePair(board,ids){
  const jobs=ids.map(id=>board.jobs.find(j=>j.id===id))
  return `<div class="wl-pair wl-destinations">${jobs.map((j,i)=>destination(j,i)).join('')}</div>
    <div class="wl-pair wl-pickers">${ids.map((id,i)=>`<label><span>${i?'B':'A'} · ${t('换岗位','Change posting')}　⌄</span>
      <select data-job="${i}">${board.jobs.map(j=>`<option value="${j.id}" ${id===j.id?'selected':''}>${esc(j.employer+' · '+j.role+' · '+j.city)}</option>`).join('')}</select>
    </label>`).join('')}</div>`
}
export function report(lines){
  return `<div class="wl-pair wl-destinations">${lines.map((l,i)=>destination(l.stats.work,i,true)).join('')}</div>
    <div class="wl-pair wl-enter">${lines.map((l,i)=>route(l)?dayButton(l,i):'<span></span>').join('')}</div>
    <div class="wl-pair wl-applied">${lines.map(l=>`<small>${t('投递','Applied to')} · ${esc(l.posting.employer)}</small>`).join('')}</div>`
}

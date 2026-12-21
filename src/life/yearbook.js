import {pulse} from '../pulse.js'
import {EN} from '../locale.js'
import {address} from '../site.js'
import {termLabel} from './contacts.js'
import {memories} from './memories.js'
import './yearbook.css'
const t=(z,e)=>EN?e:z
const scenes=['mc','pac','campus']
const covers=['MC','PAC',t('全景','Skyline')]
const ivory='#fff6dd',gold='#ffcf76',cool='#d8e4ed'
const clean='-apple-system, "Helvetica Neue", "PingFang SC", sans-serif'
const serif='Georgia, "Songti SC", serif'
const theme=m=>m.done?t(m.date.slice(0,4)+' 届','Class of '+m.date.slice(0,4)):termLabel(m.date)
async function postcard(m,index,memory){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1440
 const ctx=canvas.getContext('2d')
 const img=new Image()
 img.src='/year-'+scenes[index]+'.jpg'
 await img.decode()
 ctx.fillStyle='#091429';ctx.fillRect(0,0,1080,1440)
 // Leave the upper sky to the year and the lower snow to the caption.
 ctx.drawImage(img,0,index===0?44:182,1080,1440)
 const veil=ctx.createLinearGradient(0,0,0,1440)
 for(const [pos,color] of [[0,'#071225'],[.14,'#071225ed'],[.29,'#08132669'],[.41,'#08132600'],[.55,'#08132605'],[.72,'#081326da'],[.85,'#081326fa'],[1,'#081326']])veil.addColorStop(pos,color)
 ctx.fillStyle=veil;ctx.fillRect(0,0,1080,1440)
 function type(str,x,y,size,face=clean,col=ivory,align='center',weight='400',width=940){
  ctx.textAlign=align;ctx.fillStyle=col
  do{ctx.font=weight+' '+size+'px '+face;size--}while(ctx.measureText(str).width>width&&size>22)
  ctx.fillText(str,x,y,width)
 }
 const rule=y=>{ctx.fillStyle='#eddbb666';ctx.fillRect(66,y,948,1.8)}
 type('WatLife',66,87,50,serif,ivory,'left','italic')
 type(m.demo?t('样 张   /   SAMPLE','SAMPLE   /   YEARBOOK'):t('校 园 纪 念 册','WATERLOO   /   YEARBOOK'),1014,82,24,clean,gold,'right','500')
 rule(119)
 type(theme(m),540,265,EN?131:126,serif)
 type(m.program,540,335,40,clean,gold)
 const values=[[m.terms,t('已修学期','Terms done')],[m.jobs,t('实习学期','Co-op terms')],[m.friends,t('朋友','Friends')]]
 for(let i=0;i<3;i++){
  const x=212+i*328
  type(String(values[i][0]),x,1032,86,serif)
  type(values[i][1],x,1083,32,clean,cool)
  if(i<2){ctx.fillStyle='#ffefcc69';ctx.fillRect(x+164,968,1.6,110)}
 }
 rule(1129)
 type(m.done?t('下 一 站','NEXT STOP'):t('进 度','SO FAR'),66,1218,26,clean,gold,'left','500')
 type(m.next||'Waterloo',1014,1221,43,clean,ivory,'right','500',723)
 type(t('带 走 的','KEEPSAKE'),66,1306,26,clean,gold,'left','500')
 type(memory,1014,1309,44,clean,ivory,'right','500',723)
 rule(1354)
 type(['MC   /   THE PINK TIE','PAC   /   AFTER FINALS','WATERLOO   /   AFTER DARK'][index],66,1402,22,clean,cool,'left')
 type(address,1014,1402,22,clean,gold,'right')
 type(t('非官方校园模拟游戏','UNOFFICIAL GAME')+'   ·',996-ctx.measureText(address).width,1402,22,clean,cool,'right')
 return new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('encode')),'image/jpeg',.95))
}
export function yearbook(life,log){
 const m=memories(life,log)
 const d=document.createElement('dialog')
 d.id='yearbook'
 d.setAttribute('aria-labelledby','yb-head')
 d.innerHTML=`<div class="yb-grid"><div class="yb-art"><img alt="${t('校园纪念海报','My campus postcard')}"/></div>
 <section><button class="yb-close" aria-label="${t('关闭','Close')}">×</button>
 <small>WATLIFE　 /　 ${m.demo?t('毕业样张','SAMPLE'):m.done?t('毕业纪念册','YEARBOOK'):t('在校纪念册','CAMPUS JOURNAL')}</small>
 <h2 id="yb-head">${theme(m)}</h2><p class="yb-desc"></p>
 <div class="yb-scenes">${covers.map((x,i)=>`<button data-art="${i}">${x}</button>`).join('')}</div>
 <label>${t('选一件纪念品','Choose a keepsake')}<select></select></label>
 <div class="yb-tools"><a>${t('保存海报 ↓','Save poster ↓')}</a><button data-send>${t('分享图片','Share image')}</button></div>
 <div class="yb-note" role="status"></div>
 <details><summary>${t('回顾这段人生','Look back')} · ${m.items.length}</summary><ol></ol></details>
 </section></div>`
 const $=s=>d.querySelector(s),pic=$('img'),save=$('a'),send=$('[data-send]'),note=$('.yb-note'),sel=$('select')
 $('.yb-desc').textContent=m.demo?t('示例人生，不会写入存档。入学后在「我」里制作自己的海报。','A sample life. Enrol and open Me for your own poster. This preview won’t save.'):m.program+' · '+m.next
 for(const x of m.souvenirs.length?m.souvenirs:[t('第一天的课表','My first timetable')])sel.add(new Option(x,x))
 for(const item of m.items){
  const row=document.createElement('li'),date=document.createElement('small')
  date.textContent=termLabel(item.term)+' · '+item.head
  row.append(date,document.createTextNode(item.text))
  for(const line of item.details||[]){
   const span=document.createElement('span');span.textContent=line;row.append(span)
  }
  $('ol').append(row)
 }
 let revision=0,url,file,index=0
 const help=t('长按图片也能保存。海报不含姓名、成绩或余额。','You can also long-press the image. No name, grades or balance.')
 async function render(){
  const seq=++revision
  send.disabled=true;pic.removeAttribute('src');save.removeAttribute('href');note.textContent=t('冲印中…','Developing…')
  for(const b of d.querySelectorAll('[data-art]'))b.setAttribute('aria-pressed',Number(b.dataset.art)===index)
  try{
   const blob=await postcard(m,index,sel.value)
   if(!d.open||seq!==revision)return
   if(url)URL.revokeObjectURL(url)
   url=URL.createObjectURL(blob);pic.src=save.href=url
   pulse('poster');save.download='WatLife-'+(m.demo?'sample-':'')+m.date+'-'+scenes[index]+'.jpg'
   file=new File([blob],save.download,{type:blob.type})
   send.hidden=!navigator.canShare?.({files:[file]})
   send.disabled=false;note.textContent=help
  }catch{
   if(seq===revision){note.textContent=t('未能生成，请切换封面重试。','Could not create poster. Try another cover.');pic.removeAttribute('src')}
  }
 }
 d.querySelectorAll('[data-art]').forEach(b=>b.onclick=()=>{index=Number(b.dataset.art);render()})
 sel.onchange=render
 send.onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')note.textContent=t('请先保存图片再分享。','Save the image first to share it.')}}
 $('.yb-close').onclick=()=>d.close()
 d.addEventListener('keydown',e=>e.stopPropagation())
 d.onclose=()=>{revision++;if(url)URL.revokeObjectURL(url);d.remove()}
 document.body.append(d);d.showModal();pulse('yearbook');render()
 return d
}

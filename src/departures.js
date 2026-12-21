import {menuHTML} from './menu.js'
import { EN } from './locale.js'
import './departures.css'
const t=(zh,en)=>EN?en:zh
export function departures(el,{select,open,signal}){
 const menu=document.createElement('div')
 menu.className='wl-start'
 menu.innerHTML=menuHTML(EN)
 const back=document.createElement('button')
 back.id='wl-back'
 back.textContent=t('← 玩法','← Start')
 el.querySelector('.arrival-links').prepend(back)
 el.append(menu)
 function show(home){
   document.body.classList.toggle('wl-home',home)
   menu.hidden=!home
   select(home?2:0)
 }
 back.onclick=()=>{show(true);menu.querySelector('button').focus({preventScroll:true})}
 menu.onclick=e=>{
   const id=e.target.closest('button')?.dataset.start
   if(!id)return
   if(id==='join'){show(false);back.focus({preventScroll:true})}
   else open(id)
 }
 signal.addEventListener('abort',()=>document.body.classList.remove('wl-home'))
 show(true)
}

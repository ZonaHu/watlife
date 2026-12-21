import {walkZ} from './detail/walking.js';
import {optics} from './optics.js';
import {EN,lang,msg} from './locale.js';
import * as T from 'three';
import {exam} from './exam.js';
import {ease,sat} from './venue.js';
import {view} from './shots.js';
import {rooms} from './rooms.js';
const spots={
 pac:[msg("PAC · 期末散场"),-151,6,-123,52,4,22],
 slc:['SLC · Great Hall',-35,4.8,-127,36,116,16],
 dc:[msg("DC · 图书馆"),190,8,-186,134,34,26],
 e7:[msg("E7 · 项目展"),423,15,-213,89,37,17],
 dp:[msg("DP · 窗边"),181,19,114,130,-9,22],
 mc:['MC · C&D',65,13,-107,85,21,16],
 uwp:[msg("UWP · 合厨"),762,4,8,49,37,25],
 v1:[msg("V1 · 搬入日"),-443,10,-86,130,-6,28]
};
function menu(params,out,click){
 const id=params.get(out?'outside':'places'),name=Object.hasOwn(spots,id)?id:'pac';
 document.getElementById('hud').hidden=true;
 const section=document.createElement('section');section.id='gallery';
 section.innerHTML=`<style>
 #hud{display:none!important}
 #gallery{position:fixed;inset:0;pointer-events:none;color:white;font:600 14px system-ui;z-index:80}
 #gallery header,#gallery nav{position:absolute;display:flex;align-items:center;gap:6px;left:50%;transform:translateX(-50%);width:max-content;max-width:96vw}
 #gallery nav button[data-bay]{background:#232632;color:#fff}#gallery nav button[data-bay][aria-pressed=true]{background:#ffd979;color:#14151a}
 @media(max-width:520px){#gallery nav:has([data-bay]){display:grid;grid-template-columns:1fr 1fr;width:90vw}}
 #gallery header{top:max(14px,env(safe-area-inset-top));width:min(94vw,950px);justify-content:space-between}
 #gallery nav{bottom:max(32px,env(safe-area-inset-bottom));padding:5px;background:#191c20cf;border:1px solid #fff2;border-radius:18px;backdrop-filter:blur(14px)}
 #gallery :is(a,button,select){pointer-events:auto;display:grid;place-items:center;border:none;background:#161a20dd;color:white;cursor:pointer;padding:0 14px;font:inherit;text-decoration:none;border-radius:13px;min-height:44px;white-space:nowrap;box-sizing:border-box}
 #gallery nav a{background:transparent}#gallery nav button[hidden]{display:none}#gallery button{background:#ffd260;color:#2a2119}
 #gallery small{position:absolute;bottom:9px;left:0;width:100%;text-align:center;text-shadow:0 1px 5px black;font-size:10px}
 @media(max-width:450px){#gallery :is(a,button,select){padding:0 9px;font-size:13px}#gallery nav{gap:1px;flex-wrap:wrap;justify-content:center}#gallery nav :is(a,button){padding:0 6px;font-size:12px}}
 #gallery .stops{display:grid;grid-template-columns:repeat(8,1fr);position:absolute;top:calc(max(14px,env(safe-area-inset-top)) + 53px);left:50%;transform:translateX(-50%);width:min(94vw,550px);gap:3px}
 #gallery .stops a{padding:0;font-size:13px;background:#0b1220da}
 #gallery .stops [aria-current]{color:#251905;background:#ffd260}
 @media(max-width:410px){#gallery .stops{grid-template-columns:repeat(4,1fr)}}
 @media(max-height:510px){#gallery .stops{display:none}}
 </style><header><a href="/">${msg("← 校园")}</a><select aria-label="${msg("切换地点")}">${Object.entries(spots).map(([k,[label]])=>'<option value="'+k+'" '+(k===name?'selected':'')+'>'+label+'</option>').join('')}</select></header>
 <div class="stops" role="group" aria-label="${msg("八栋楼")}">${['v1','uwp','mc','dc','e7','dp','slc','pac'].map(k=>`<a href="/?${out?'outside':'places'}=${k}" ${name===k?'aria-current="page"':''}>${k.toUpperCase()}</a>`).join('')}</div>
 <nav><a href="/?${out?'places':'outside'}=${name}">${out?msg("进楼"):msg("看外景")}</a><button></button>${name==='mc'?'<a href="/?memory">MC 1085</a>':''}</nav>
 <small>${out?msg("地图 © OpenStreetMap contributors"):name==='dp'?msg("拖动画面环顾 · © OpenStreetMap contributors"):msg("拖动画面环顾")}</small>`;
 document.body.append(section);
 section.querySelector('select').onchange=e=>location.search=(out?'outside=':'places=')+e.target.value+'&lang='+lang;
 const btn=section.querySelector('button');btn.textContent=out?msg("切换日夜"):name==='pac'?msg("交卷 · 看散场"):msg("走近看看");
 btn.onclick=()=>click(btn);return name;
}
export function outside({params,detail,setPose,ui,scene}){
 let dark=true;
 const id=menu(params,true,()=>{dark=!dark;ui.todTarget=dark?.83:.19});
 ui.labels=false;ui.tod=ui.todTarget=params.has('snow')?.87:id==='pac'?.74:.54;scene.background=scene.fog.color;
 const [,x,y,z,d,a,e]=spots[id];setPose(view(x,y,z,d*(innerWidth<600?1.21:1),a,e));
 let time=0,tracking=false,close=false,follow;
 const nav=document.querySelector('#gallery nav');
 if(id==='pac'){

  const stop=()=>{tracking=false};
  const c=document.querySelector('#c');
  c.addEventListener('pointerdown',stop);c.addEventListener('wheel',stop);
  follow=document.createElement('button');
  follow.textContent=EN?'Crowd':'人群';
  follow.onclick=()=>{
    close=!close;tracking=close;if(close)time=2.1;
    if(!close)setPose(view(x,y,z,d*(innerWidth<600?1.21:1),a,e));
    follow.textContent=close?(EN?'Wide':'全景'):(EN?'Crowd':'人群')
  };
  nav.append(follow);if(params.has('walk'))follow.click();
 }
 if(params.has('skyline'))setPose(view(106,15,-129,347,24,32,46));
 const snow=document.createElement('button');
 const check=document.getElementById('t-snow');
 const label=()=>{snow.textContent=check.checked?(EN?'Clear':'停雪'):(EN?'Snow':'下雪');snow.setAttribute('aria-pressed',String(check.checked))};
 snow.onclick=()=>{check.checked=!check.checked;check.dispatchEvent(new Event('change'));label()};
 nav.append(snow);
 label();
 return dt=>{
   if(id!=='pac')return;
   time=(time+dt)%44;
   const t=time+3;
   detail.release?.(t);
   if(tracking){
    const localZ=walkZ(t),u=ease((t-5)/5.6);
    const dist=Math.max(4.75,2.41*innerHeight/innerWidth);
    // Finish the conversation, then crane out to show the rest of the class.
    const pull=ease((t-10.6)/4.8);
    const blend=(from,to)=>from+(to-from)*pull;
    setPose(view(blend(-147.6-.285*localZ,x),blend(1.12,y),blend(-128.58+.9585*localZ,z),
      blend(dist+.65*(1-u),d*(innerWidth<600?1.21:1)),blend(-33+32*u,a),blend(7,e)));
    if(pull===1){
      tracking=close=false;
      follow.textContent=EN?'Crowd':'人群'
    }
   }
 };
}
export async function start(canvas,params){
 const record=params.has('record'),scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.012,150);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:record});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.setPixelRatio(record?1:Math.min(devicePixelRatio,1.75));
 function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight}
 resize();addEventListener('resize',resize);
 let bay=0;
 let desk=null,examView,begin=null,close=false,zoom=0,yaw=0,pitch=0,grip;
 const id=record?params.get('places'):menu(params,false,btn=>{
  yaw=pitch=0;bay=0;
  if(id==='pac'){desk=null;examView.hidden=true;begin=performance.now();btn.textContent=msg("重新散场")}
  else{close=!close;btn.textContent=close?msg("退后"):msg("走近看看")}
 });
 if(!record&&id==='dc'){
   const nav=document.querySelector('#gallery nav');
   const select=n=>{
    bay=bay===n?0:n;begin=performance.now();yaw=pitch=0;
    for(const el of nav.querySelectorAll('[data-bay]'))el.setAttribute('aria-pressed',String(+el.dataset.bay===bay));
   };
   for(const [n,title] of [[2,EN?'Typing':'打字'],[3,EN?'Notes':'笔记']]){
    const b=document.createElement('button');
    b.dataset.bay=n;b.textContent=title;b.onclick=()=>select(n);nav.append(b)
   }
   nav.querySelector('button').addEventListener('click',()=>select(0));
   if(params.has('study'))select(params.get('study')==='ink'?3:2)
 }
 if(!record&&id==='pac'){
  examView=document.createElement('button');
  examView.textContent=EN?'WatCard':'看试卷';
  examView.onclick=()=>{
    yaw=pitch=0;
    desk=desk==null?performance.now():null;
    examView.textContent=desk==null?(EN?'WatCard':'看试卷'):(EN?'Hall':'考场');
  };
  document.querySelector('#gallery nav').append(examView)
 }
 const lens=id==='dc'||id==='pac'?optics(renderer,cam,record,scene):null;
 const frame=id==='pac'?exam(scene):rooms(scene,id);
 function render(time,shot,u){
  const [x,y,z,a,b,c,fov]=frame(time,shot,u);
  cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.rotateY(yaw);cam.rotateX(pitch);
  const mobileMax=id==='dc'?1.52:1.32;
  cam.fov=fov*(record?1:Math.min(mobileMax,Math.max(1,.79/cam.aspect)));cam.updateProjectionMatrix();
  if(!lens) renderer.render(scene,cam);
  else lens(Math.hypot(a-x,b-y,c-z),id==='pac'?(shot===0?.009:.0017):.0045)
 }
 document.querySelector('#loading').classList.add('done');
 if(record){
  window.__roomShot=render;
  return
 }
 canvas.style.touchAction='none';
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);grip=[e.clientX,e.clientY,yaw,pitch]};
 canvas.onlostpointercapture=()=>grip=null;
 canvas.onpointermove=e=>{if(grip){yaw=grip[2]+(e.clientX-grip[0])*.005;pitch=Math.max(-.94,Math.min(.94,grip[3]+(e.clientY-grip[1])*.004))}};
 function play(now){
  const t=begin==null?0:(now-begin)/1000;
  if(id==='pac'&&begin!=null){
   const exit=document.querySelector('#gallery nav a');
   if(t>6&& !exit.dataset.follow){exit.href='/?outside=pac&snow&lang='+lang;exit.dataset.follow='true'}
   const label=t>6?msg("跟到门外"):msg("看外景");
   if(exit.textContent!==label)exit.textContent=label;
  }
  if(id==='pac'){
   if(desk!=null){const s=(now-desk)/1000;render(s,0,.48+.4*ease(s*.48))}
   else if(begin==null)render(0,4,0);
   else if(t<3)render(t+3,1,t/3);
   else if(t<7)render(t+3,2,(t-3)/4);
   else render(t+3,3,sat((t-7)/4))
  }else if(bay){render(t,bay,.5-.5*Math.cos(.62*t))}
  else{zoom+=((close?1:0)-zoom)*.054;render(now*.001,0,ease(zoom))}
  requestAnimationFrame(play)
 }
 requestAnimationFrame(play)
}

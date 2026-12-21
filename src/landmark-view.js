import {msg} from './locale.js';
import * as T from 'three';
import {landmarks} from './detail/landmarks.js';
import {view} from './shots.js';

// Comparison reuses the *original* shaded geometry in the picking mesh, including
// its vertex attributes and the current sky and snow uniforms. No second renderer.
function oldGeometry(bld) {
  const source=bld.proxy.geometry;
  const index=source.index.array, ref=source.attributes.bid;
  const keep=[];
  for(let i=0;i<index.length;i+=3){
    if(landmarks.has(bld.roots.get(ref.getX(index[i]))?.ref))keep.push(index[i],index[i+1],index[i+2]);
  }
  const geom=new T.BufferGeometry();
  for(const [key,a] of Object.entries(source.attributes))geom.setAttribute(key,a);
  geom.setIndex(keep);
  const mesh=new T.Mesh(geom,bld.mesh.material);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh
}
export function showcase({scene,detail,bld,ui,controls,setPose,params,canvas}){
 const previous=oldGeometry(bld);previous.visible=false;scene.add(previous);
 document.body.classList.add('comparing');
 const bar=document.createElement('section');
 bar.id='places';
 bar.innerHTML=`<style>
 .comparing #hud>:not(#card){display:none}
 .comparing #card{max-height:52vh;overflow:auto;top:16px;bottom:auto;z-index:40}
 #places{position:fixed;inset:0;pointer-events:none;z-index:5;font:14px system-ui;color:#fff}
 #places nav,#places header{position:absolute;display:flex;align-items:center;gap:5px}
 #places header{top:max(env(safe-area-inset-top),16px);left:4%;right:4%;text-shadow:0 1px 7px #091321}
 #places header strong{font-size:16px;letter-spacing:.03em}
 #places header a{margin-left:auto}
 #places nav{bottom:max(30px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);min-width:max-content}
 #places nav,#places header a,#places header strong{background:#0b101ce3;padding:5px;border-radius:17px;border:1px solid #f3f7ff30;box-shadow:0 6px 28px #01071033;backdrop-filter:blur(15px)}
 #places button,#places a,#places header strong{display:grid;place-items:center;pointer-events:auto;line-height:1.1;text-decoration:none;cursor:pointer;color:#edf4ff;background:none;border:none;border-radius:12px;padding:0 15px;font:600 14px system-ui;min-height:44px}
 #places header strong{cursor:default;pointer-events:none;padding:0 16px}
 #places header a{padding:0 15px}
 #places button:hover{background:#ffffff20}
 #places button[aria-pressed=true]{background:#ffcf62;color:#201a14}
 #places button[data-toggle]{border:1px solid #8895a999;padding:0 13px}
 #places small{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);font-size:10px;color:#e3ebff;text-shadow:0 1px 3px #000;white-space:nowrap}
 @media(max-width:640px){#places nav{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px;max-width:96vw;min-width:min(94vw,360px)}
 #places header strong{font-size:13px;padding:0 10px}#places button{font-size:13px;padding:0 6px}
 #places header a{font-size:12px;padding:0 10px}}
 </style><header><strong></strong><a href="/?explore">${msg("进校园 ↗")}</a></header>
 <nav aria-label="${msg("建筑对照")}"><button>${msg("DP 图书馆")}</button><button>${msg("DP 入口")}</button><button>QNC</button>
 <button data-toggle>${msg("看旧版")}</button><button>${msg("换光线")}</button><button>${msg("环绕")}</button></nav>
 <small>${msg("地图 © OpenStreetMap 贡献者　·　非官方校园模型")}</small>`;
 document.body.append(bar);
 const [dp,door,qnc,compare,light,ride]=bar.querySelectorAll('button');
 let mode=params.get('landmarks')==='qnc'?2:params.get('landmarks')==='door'?1:0;
 let sky=1;
 ui.tod=ui.todTarget=.51; ui.labels=false;
 function frame(){
   const aspect=innerWidth/innerHeight;
   const narrow=aspect<.65;
   const f=narrow?Math.max(.86,.446/aspect):aspect<1.15?1.06:1;
   const positions=[[181,17,114,141*f,5,narrow?26:19],[191.5,5.16,136,43*f,23,9],[29,12,-53,166*f,-17,narrow?28:21]];
   setPose(view(...positions[mode]));
   controls.update()
 }
 function refresh(){
   bar.querySelector('strong').textContent=(previous.visible?msg("旧版"):msg("新版"))+'　/　'+['Dana Porter',msg("DP 入口"),'Quantum-Nano'][mode]+'　·　'+[msg("白天"),msg("黄昏"),msg("夜晚")][sky];
   [dp,door,qnc].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
   ride.setAttribute('aria-pressed',String(controls.autoRotate));
   compare.textContent=previous.visible?msg("看新版"):msg("看旧版")
 }
 function stop(){controls.autoRotate=false;refresh()}
 [dp,door,qnc].forEach((b,i)=>b.onclick=()=>{
   mode=i;document.getElementById('card').hidden=true;
   stop();frame()
 });
 compare.onclick=()=>{stop();previous.visible=!previous.visible;detail.sites.group.visible=!previous.visible;refresh()};
 light.onclick=()=>{sky=(sky+1)%3;ui.todTarget=[.06,.51,1][sky];refresh()};
 ride.onclick=()=>{controls.autoRotate=!controls.autoRotate;refresh()};
 controls.autoRotateSpeed=.61;
 canvas.addEventListener('pointerdown',stop);
 window.addEventListener('resize',frame);
 frame();refresh();
}

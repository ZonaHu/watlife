import{f as e}from"./street-wHU7e_wa.js";import{W as t,c as n,l as r,wt as i}from"./main-TmiN9WaU.js";function a(e){let n=e.proxy.geometry,a=n.index.array,o=n.attributes.bid,s=[];for(let t=0;t<a.length;t+=3)r.has(e.roots.get(o.getX(a[t]))?.ref)&&s.push(a[t],a[t+1],a[t+2]);let c=new t;for(let[e,t]of Object.entries(n.attributes))c.setAttribute(e,t);c.setIndex(s);let l=new i(c,e.mesh.material);return l.castShadow=l.receiveShadow=!0,l}function o({scene:t,detail:r,bld:i,ui:o,controls:s,setPose:c,params:l,canvas:u}){let d=a(i);d.visible=!1,t.add(d),document.body.classList.add(`comparing`);let f=document.createElement(`section`);f.id=`places`,f.innerHTML=`<style>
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
 </style><header><strong></strong><a href="/watlife/?explore">${e(`进校园 ↗`)}</a></header>
 <nav aria-label="${e(`建筑对照`)}"><button>${e(`DP 图书馆`)}</button><button>${e(`DP 入口`)}</button><button>QNC</button>
 <button data-toggle>${e(`看旧版`)}</button><button>${e(`换光线`)}</button><button>${e(`环绕`)}</button></nav>
 <small>${e(`地图 © OpenStreetMap 贡献者　·　非官方校园模型`)}</small>`,document.body.append(f);let[p,m,h,g,_,v]=f.querySelectorAll(`button`),y=l.get(`landmarks`)===`qnc`?2:+(l.get(`landmarks`)===`door`),b=1;o.tod=o.todTarget=.51,o.labels=!1;function x(){let e=innerWidth/innerHeight,t=e<.65,r=t?Math.max(.86,.446/e):e<1.15?1.06:1,i=[[181,17,114,141*r,5,t?26:19],[191.5,5.16,136,43*r,23,9],[29,12,-53,166*r,-17,t?28:21]];c(n(...i[y])),s.update()}function S(){f.querySelector(`strong`).textContent=(d.visible?e(`旧版`):e(`新版`))+`　/　`+[`Dana Porter`,e(`DP 入口`),`Quantum-Nano`][y]+`　·　`+[e(`白天`),e(`黄昏`),e(`夜晚`)][b],[p,m,h].forEach((e,t)=>e.setAttribute(`aria-pressed`,String(t===y))),v.setAttribute(`aria-pressed`,String(s.autoRotate)),g.textContent=d.visible?e(`看新版`):e(`看旧版`)}function C(){s.autoRotate=!1,S()}[p,m,h].forEach((e,t)=>e.onclick=()=>{y=t,document.getElementById(`card`).hidden=!0,C(),x()}),g.onclick=()=>{C(),d.visible=!d.visible,r.sites.group.visible=!d.visible,S()},_.onclick=()=>{b=(b+1)%3,o.todTarget=[.06,.51,1][b],S()},v.onclick=()=>{s.autoRotate=!s.autoRotate,S()},s.autoRotateSpeed=.61,u.addEventListener(`pointerdown`,C),window.addEventListener(`resize`,x),x(),S()}export{o as showcase};
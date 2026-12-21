// Only loaded by the isolated, deterministic alumni film renderer.
import * as T from 'three';
import {Kit,sign,canvasTex} from './detail/kit.js';
import {optics} from './lens.js';
import {cast,ease} from './venue.js';
import {student} from './walk.js';
import {mulberry32} from './util.js';
const ink=0x182438,cream=0xffefca,pink=0xfb438f;
function objects(scene,set){
 const k=new Kit(),rand=mulberry32(3),night=set==='night',dc=set==='library';
 const b=k.box.bind(k);
 const display=(w,h,x,y,z,draw,tilt=0,rot=0)=>{
   const mat=new T.MeshBasicMaterial({map:canvasTex(1280,Math.round(1280*h/w),(c,W,H)=>{c.scale(W/1000,W/1000);draw(c,H*1000/W)})});
   const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);scene.add(m);m.position.set(x,y,z);m.rotation.order='YXZ';m.rotation.set(tilt,rot,0);return m
 };
 const type=(c,x,y,text,font,color)=>{c.font=font;c.fillStyle=color;c.fillText(text,x,y)};
 const page=(x,z,y,rot)=>{
   b(.245,.024,.309,x,y-.01,z,0x333d52,rot);
   b(.233,.015,.301,x,y+.004,z,0xf8f1db,rot);
   display(.233,.301,x,y+.013,z,(c,h)=>{
    c.fillStyle='#e6dfc7';c.fillRect(0,0,1000,h);
    c.fillStyle='#919eac';for(let i=0;i<16;i++)c.fillRect(0,165+68*i,1000,2);
    c.fillStyle='#d38a7a';c.fillRect(91,0,2,h);
    type(c,119,125,'Finals   /   review','italic 84px Georgia','#21344e');
    const line=(i,t)=>type(c,118,229+68*i,t,'italic 52px cursive','#21344e');
    line(1,'T(n) = 2T(n/2) + n');line(2,'       = 4T(n/4) + 2n');line(3,'       = 2ᵏ T(n/2ᵏ) + kn');
    line(5,'If n = 2ᵏ  then k = log₂ n');
    line(7,'T(n) = n T(1) + n log₂ n');
    c.fillStyle='#e4c05b';c.fillRect(208,822,411,80);
    line(10,'      ∴   Θ(n log n)');
    c.strokeStyle='#43436a';c.lineWidth=6;c.beginPath();
    for(let j=0;j<3;j++)for(let a=0;a<2**j;a++){
     let x=167+674*(a+.5)/(2**j),y=993+j*96;
     c.moveTo(x+19,y);c.arc(x,y,19,0,Math.PI*2);
     if(j>0){c.moveTo(x,y-19);c.lineTo(167+674*(Math.floor(a/2)+.5)/2**(j-1),y-78)}
    }c.stroke()
   },-Math.PI/2,rot);
   for(let i=0;i<13;i++)k.add(new T.TorusGeometry(.012,.0015,4,10),0x746c5e,x-.114*Math.cos(rot)+(i-6)*.021*Math.sin(rot),y,z+.114*Math.sin(rot)+(i-6)*.021*Math.cos(rot),rot,0);
 };
 if(dc){
  page(-.47,.24,.816,-.076);
  b(.016,.012,.177,-.298,.77,.323,0x1e3353,-.09);
  b(.036,.018,.175,.158,.77,.366,0xffad39,.095);
  b(.035,.019,.045,.151,.77,.302,0x443141,.095);
  display(.36,.207,-.085,.899,.13,(c,h)=>{
   c.fillStyle='#1e2b41';c.fillRect(0,0,1000,h);type(c,58,94,'Merge sort','bold 65px Georgia','#ffcf57');
   type(c,58,183,'divide, solve, merge','italic 37px Georgia','#cfdaed');
   for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    c.fillStyle=j===2?'#51b89b':i%2?'#6e809e':'#435879';c.fillRect(68+i*123,237+j*102,109,86);
    type(c,99+i*123,299+j*102,['7315642','1357246','1234567'][j][i],'51px monospace','#fff');
   }
  },-.12);
 }else{
  // Desk at Village 1. Clock, folded schedule, gooseneck lamp and the same mug at dusk.
  b(.256,.123,.102,.694,.83,-2.471,ink);b(.265,.024,.112,.694,.883,-2.471,0x30333b);
  display(.235,.099,.694,.83,-2.415,(c,h)=>{
   c.fillStyle='#1e1922';c.fillRect(0,0,1000,h);
   type(c,45,280,night?'10:42':'08:17','bold 257px monospace','#ffbf77');
   type(c,806,267,night?'PM':'AM','bold 95px Arial','#ffbf77')
  });
  if(!night){
   b(.396,.03,.29,1.191,.78,-2.18,0x485267);
   b(.069,.007,.053,1.191,.797,-2.18,0xb0b8c3);
   b(.242,.021,.321,.717,.774,-2.074,pink,-.14);
   display(.232,.31,.717,.787,-2.074,(c,h)=>{
    c.fillStyle='#fff2d2';c.fillRect(0,0,1000,h);c.fillStyle='#242129';c.fillRect(0,0,1000,217);
    type(c,44,142,'WATERLOO','bold 112px Helvetica','#fff1d6');
    type(c,51,389,'Tuesday','italic 120px Georgia','#2a2732');
    for(const [j,t] of ['09:30   CS 138','          MC 1085','12:00   C&D','14:00   DC'].entries())type(c,48,586+j*159,t,'bold 91px monospace','#343445')
   },-Math.PI/2,-.14);
   b(.014,.014,.187,.882,.771,-2.014,ink,-.28)
  }else{
   page(.704,-2.059,.773,-.14);
  }
  for(let j=0;j<3;j++){
   b(.283,.045,.224,1.721,.784+j*.048,-2.47,[0x915665,0x284258,0x6f7b65][j],j*.06);
   b(.255,.029,.227,1.721,.784+j*.048,-2.47,cream,j*.06)
  }
  k.cyl(.085,.026,1.514,.775,-2.455,ink,20);
  k.bar(1.514,.78,-2.455,1.565,1.17,-2.47,.023,ink,true);
  k.bar(1.565,1.17,-2.47,1.365,1.24,-2.35,.021,ink,true);
  k.cyl(.102,.108,1.365,1.192,-2.35,0xc48433,24,0,0,.042);
  const lamp=new T.PointLight(0xffb654,night?.47:.071,1.8);lamp.position.set(1.365,1.117,-2.35);scene.add(lamp);
  // Pink tie taped to the board, a line of small instant prints.
  for(let i=0;i<10;i++){
   const x=-1.48+.35*i,y=2.25+.065*(x-.18)**2;
   b(.195,.252,.018,x,y,-3.302,cream,0,0,Math.sin(i)*.1);
   b(.169,.166,.024,x,y+.021,-3.303,[0xb06c3e,0x5c9298,0x956078][i%3],0,0,Math.sin(i)*.1);
   b(.046,.062,.039,x,y+.126,-3.303,oak)
  }
  const light=new T.PointLight(night?0x4959ed:0xffcd74,night?1.76:7.8,5);
  light.position.set(.15,1.99,-2.97);scene.add(light);
 }
 scene.add(k.mesh(new T.MeshStandardMaterial({vertexColors:true})));
 if(!night)return ()=>{};
 const mail=(incoming)=>display(.359,.21,1.19,.901,-2.232,(c,h)=>{
    c.fillStyle='#152136';c.fillRect(0,0,1000,h);
    type(c,64,87,'WATERLOO   /   INBOX','bold 34px Helvetica','#e9c671');
    type(c,66,520,'10:42 PM','32px monospace','#96a4b1');
    c.fillStyle='#27364c';c.fillRect(59,139,883,272);
    if(incoming){
     c.fillStyle='#f4bf60';c.beginPath();c.arc(109,207,14,0,7);c.fill();
     type(c,149,226,'Congratulations!', 'bold 69px Helvetica','#f9f6e9');
     type(c,100,305,"You've been selected for an interview",'bold 45px Helvetica','#fff6e1');
     type(c,100,376,'(Co-op message)','42px Helvetica','#c1cad6')
    }else type(c,109,291,'No new messages','italic 59px Georgia','#bfc9db')
 },-.12);
 const off=mail(false),on=mail(true);
 const blue=new T.PointLight(0x80abff,.068,.72);blue.position.set(1.19,.96,-2.04);scene.add(blue);
 return t=>{on.visible=t>.73;off.visible=!on.visible;blue.intensity=.026+.062*ease((t-.7)*5)}
}
const oak=0xb58852;
export function remember(scene,renderer,cam,frame,set){
 cam.near=.022;cam.far=100;
 const draw=optics(scene,renderer,cam,true),hall=set==='hall',night=set==='night';
 const update=hall?()=>{}:objects(scene,set);
 const rand=mulberry32(99);
 if(night){
  scene.children.forEach(o=>{
   if(o.isDirectionalLight||o.isHemisphereLight){o.intensity*=.108;o.color.setHex(0x9cb3ff)}
   if(o.isPointLight&&o.position.z<-1.37&&o.position.z>-1.42)o.intensity*=.053;
   if(o.material?.map&&o.geometry?.parameters?.width===3.22)o.material.color.setRGB(.038,.068,.16);
   if(o.material?.vertexColors&&o.material.isMeshBasicMaterial)o.material.color.setScalar(.17)
  });scene.fog.color.setHex(0x16234b)
 }
 const p=hall?null:cast(scene,1,1,1,set==='dawn'?'high':'lecture');
 p?.wear(0,{...student,bag:set==='dawn'?1:0});
 const points=new T.BufferGeometry(),coords=Float32Array.from({length:852},()=>rand()*4-2);
 points.setAttribute('position',new T.BufferAttribute(coords,3));
 const dust=new T.Points(points,new T.PointsMaterial({size:.003,color:0xffdda8,transparent:true,opacity:night?.25:.46,depthWrite:false}));
 if(!hall)scene.add(dust);
 return (time,id,u)=>{
  const t=(id==='home'?3:id==='notes'?3:0)+time;
  update(t);dust.position.set(.31+.12*Math.sin(.4*t),1+t*.025,-1.42);
  if(set==='dawn')p.put(0,.146+.23*t,0,-1.13+t*1.22,.206,t*7.75,.31);
  if(set==='library')p.put(0,-.04,0,.92,Math.PI+.05*Math.sin(t*2),t,.022,1);
  if(night)p.put(0,1.17,0,-1.46,Math.PI+.045*Math.sin(t*2),t,.024,1);
  p?.commit();
  if(!hall)frame(t,0,0);
  const q=u*.68+ease(u)*.32;
  const shots={
    wake:[.489+.372*q,1.006+.39*q,-1.803+.368*q,.699+.012*q,.813+.045*q,-2.295+.25*q,45+11*q,.014],
    leaving:[-1.08+1.82*q,1.41+.21*q,2.62+.28*q,.05+.27*q,1.34,-1.33+1.33*q,52,.006],
    study:[-2.73+2.22*q,3.28-1.09*q,3.41-1.36*q,-2.31+2.27*q,2.14-1.108*q,-2.51+2.96*q,55,.0045],
    notes:[-.291-.153*q,1.356-.157*q,.532-.051*q,-.439-.025*q,.808,.25,47,.012],
    letter:[1.006+.206*q,1.091-.079*q,-1.68-.107*q,1.186,.902,-2.226,51,.016],
    home:[1.78+.88*q,1.33+.4*q,-1.04+1.43*q,1.21,1.08,-1.92,52,.007],
    paper:[.791+.173*q,1.341+.149*q,12.931,.782+.105*q,.78,12.706,47,.015]
  };
  let a=shots[id];
  if(hall){
   const filmed={paper:[0,0],hall:[1,3.02],crane:[2,6.36],exit:[3,10.08]}[id];
   const take=frame(filmed[1]+time,filmed[0],q);
   if(id!=='paper')a=[...take,id==='exit'?.0042:.0027];
  }
  const [x,y,z,X,Y,Z,f,ap]=a;
  cam.position.set(x,y,z);cam.fov=f;cam.lookAt(X,Y,Z);cam.updateProjectionMatrix();
  let focus=cam.position.distanceTo(new T.Vector3(X,Y,Z));
  if(id==='study')focus=focus*(1-ease(q))+1.48*ease(q);
  if(id==='leaving')focus=Math.hypot(x-.146-.23*t,y-1.31,z+1.13-t*1.22);
  draw(focus,ap)
 }
}

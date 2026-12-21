import {finishSurface,light,glints,pool} from './lightcraft.js';
import * as T from 'three';
import {Kit} from './detail/kit.js';
import {studio,cast,sat,ease} from './venue.js';
const ink=0x20242d,gold=0xffc72c,steel=0xb6bcc0;
const cols=24,rows=18,n=cols*rows;
const X=c=>(c-11.5)*1.82,Z=r=>(r-8.5)*1.95;

function court(c,w,h){
 const u=w/52;
 c.scale(u,u);c.translate(26,24);
 let seed=11;
 for(let i=-150;i<150;i++)for(let j=-10;j<10;j++){
  seed=16807*seed%2147483647;
  c.fillStyle=['#d79955','#dcab67','#edbf80','#e6b673','#e5b173','#eabe84'][seed%6];
  c.fillRect(j*3+(i%3)*.7,i*.16,3.01,.17);
 }
 for(const x of [-13,13]){
  c.strokeStyle='#342e29';c.lineWidth=.095;c.strokeRect(x-9,-16,18,32);
  c.strokeRect(x-9,0,18,.02);
  for(const z of [-10,0,10]){
   c.beginPath();c.arc(x,z,2.3,0,Math.PI*2);c.stroke()
  }
  c.lineWidth=.06;c.strokeStyle='#a03827';
  for(const z of [-12,0,12])c.strokeRect(x-10,z-4.4,20,8.8)
 }
 // Pooled contact shade underneath each table and chair
 const shade=c.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,'#35190070');shade.addColorStop(1,'#38130000');
 for(let r=0;r<rows;r++)for(let a=0;a<cols;a++){
  c.save();c.translate(X(a),Z(r)+.13);c.scale(.93,.84);c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore()
 }
}
function paper(c,w,h){
 c.scale(w/600,h/800);c.fillStyle='#fffdf3';c.fillRect(0,0,600,800);
 c.fillStyle='#182536';c.fillRect(37,38,12,74);c.font='bold 29px Helvetica';c.fillText('UNIVERSITY OF WATERLOO',63,66);
 c.font='bold 21px monospace';c.fillText('FINAL EXAMINATION    /    BOOKLET',63,102);
 c.fillRect(37,135,520,4);c.font='18px monospace';c.fillText('QUESTION 6                                      9 / 9',37,170,521);
 for(let i=0;i<12;i++){c.fillStyle='#b2c0c7';c.fillRect(40,227+i*45,520,1)}
 c.fillStyle='#22468c';c.font='italic 29px cursive';
 ['T(n) = 2T(n/2) + n','      = 4T(n/4) + 2n','      = 2ᵏ T(n/2ᵏ) + kn','','k = log₂ n','','T(n) = n T(1) + n log₂ n','       ∈ Θ(n log n)'].forEach((t,i)=>{c.save();c.translate(61,223+45*i);c.rotate(-.024);c.fillText(t,0,0);c.restore()});
 c.fillRect(148,545,218,2);c.fillStyle='#182536';c.font='bold 15px Helvetica';c.fillText('END OF EXAMINATION',213,764)
}
export function exam(scene){
 const {k,lit,rand,box,bar,bulb,tag,flat,finish}=studio(scene,true);
 const maple=flat(0,0,0,52,48,court,3072);
 maple.material.roughness=.33;
 finishSurface(maple.material,'desk');
 const lamps=[];
 for(const item of scene.children){
   if(item.isHemisphereLight){item.color.setHex(0xc3d6fa);item.intensity=1.03}
   if(item.isDirectionalLight&&!item.castShadow){item.intensity=.58}
 }
 for(const s of [-1,1])for(const a of [-1,1]){
   const x=a*19.35;
   light(scene,x,2.64,21.68*s,0xffb463,52,9.26);
   pool(scene,x,.014,s*21.6,11,9,0xffb772,.58);
   pool(scene,x,3,s*23.135,13,8,0xffbc73,.3,s>0?Math.PI:0,true)
 }
 for(const x of [-12,0,12]){
  light(scene,x,9,-3,0xffcf96,117,19);
  for(const z of [-14,-3,8,19])pool(scene,x,.016,z,13.4,9,0xffdfbb,.107)
 }
 // Banks of folded bleachers and the upper running track
 for(const s of [-1,1]){
  box(.36,17,48,s*26,8.5,0,0x9a9388);
  for(let j=0;j<16;j++){
   box(.35,.29,39,s*(23.3+j*.139),.15+j*.285,0,ink);
   box(.07,.048,39,s*(23.1+j*.139),.25+j*.285,0,j%6===0?gold:0x53525a)
  }
  box(2.95,.86,48,s*24.6,5.04,0,ink);
  tag(s*23.07,5.02,0,18,.82,'W A T E R L O O     W A R R I O R S','#191b21','#ffcd38',-s*Math.PI/2);
  for(let i=-22;i<=22;i+=2)box(.065,1.25,.065,s*23.2,6,i,steel);
  for(const y of [5.61,6.6])box(.08,.08,46,s*23.2,y,0,steel);
  for(let z=-21;z<=21;z+=6)box(.48,10,.62,s*25,10.5,z,steel);
  box(52,17,.3,0,8.5,s*24,0x94897f);
  box(51,6,.28,0,3,s*23.8,0x37353a);
  box(31,5.65,.24,0,2.83,s*23.6,0xd6cdbc);
  for(let j=-14;j<=14;j+=2)box(.038,5.6,.08,j,2.83,s*23.45,0xbcb3a6);
  for(const a of [-1,1]){
   let x=a*19.35;
   for(let j=0;j<6;j++){
    const u=x+(j-2.5)*1.21;
    box(1.18,2.95,.26,u,1.48,s*23.44,0x17212a);
    bulb(1.055,2.81,.03,u,1.42,s*23.28,0xffdeb0);
    box(.041,2.76,.069,u+.476,1.41,s*23.23,0x6c5b49);
    box(1.11,.052,.05,u,2.32,s*23.23,ink);
    box(.98,.093,.046,u,1.033,s*23.23,0xb89471);
    box(1.07,.018,1.33,u,.012,s*22.62,0x34363d);
    for(let z of [22.13,22.46,22.79])box(.98,.007,.029,u,.023,s*z,0x5d5954);
    box(.21,.118,.18,u-.319,2.72,s*23.21,steel);
    if(j===1||j===4)tag(u,2.3,s*23.19,.97,.5,'Where Do I Sit?','#ffda4e','#272122',s>0?Math.PI:0);
   }
   tag(x,3.71,s*23.2,7.44,1.04,(a<0?'RED':'BLUE')+(s>0?' SOUTH':' NORTH'),a<0?'#ac2935':'#174a88','#fff',s>0?Math.PI:0)
  }
 }
 for(const s of [-1,1])for(const a of [-1,1]){
   for(let j=0;j<3;j++)box(7.61,.037,.071,19.35*a,4.43+j*.146,23.29*s,0x666570);
   tag(19.35*a,4.975,23.24*s,1.01,.46,'EXIT','#10563e','#eaffde',s>0?Math.PI:0);
   for(let j=-4;j<5;j++)if(j!==0)bulb(.56,.035,.119,19.35*a+j*.812,3.041,23.18*s,0xffe0a3);
 }
 for(let z=-22;z<=22;z+=5.5){
  for(const h of [12.8,14.6])box(52,.21,.23,0,h,z,steel);
  for(let j=-25;j<25;j+=2.5)bar(j,12.8,z,j+1.25,14.6,z,.135,steel),bar(j+1.25,14.6,z,j+2.5,12.8,z,.135,steel);
  for(let x=-21;x<=21;x+=6){
   lamps.push([x,11.63,z]);box(.06,1,.06,x,12.3,z,ink);box(1.55,.24,1.17,x,11.86,z,ink);bulb(1.46,.09,1.12,x,11.7,z,0xfffef4)
  }
 }
 for(let x=-24;x<=24;x+=3)box(.14,.26,46,x,14.6,0,steel);
 bulb(54,.3,50,0,15,0,0x747377);
 for(let x=-11;x<=11;x++)if(x)for(let row=0;row<2;row++){
  const u=x*2.01,y=10.82-row*2.64;
  box(1.74,2.02,.085,u,y,-21.5,0xf6f1da);box(1.76,.15,.12,u,y+.93,-21.5,gold);
  k.add(new T.CylinderGeometry(1.22,.01,.53,4).rotateY(Math.PI/4).scale(1,1,.055),gold,u,y-1.25,-21.5);
  tag(u,y+.17,-21.43,1.72,1.39,'W','#f6f1da','#26252a');
  tag(u,y-.73,-21.42,1.73,.34,'WARRIORS','#1b1a21','#fff');
 }
 tag(0,9.45,-20.95,3.6,1.86,'','#fff','#fff',0,{draw(c,w,h){
  c.fillStyle='#cc1f31';for(let x of [0,.75])c.fillRect(x*w,0,w/4,h);
  c.translate(w/2,h/2);c.scale(h/100,h/100);c.beginPath();
  for(const [x,y] of [[0,-42],[8,-24],[17,-30],[13,-6],[26,-17],[27,-8],[40,-10],[35,3],[40,6],[19,22],[22,29],[2,26],[1,41],[-1,41],[-2,26],[-22,29],[-19,22],[-40,6],[-35,3],[-40,-10],[-27,-8],[-26,-17],[-13,-6],[-17,-30],[-8,-24]])c.lineTo(x,y);c.fill()
 }});
 tag(0,5.23,-22.92,5.3,1.26,'12 : 00','#0f141c','#ffad48');
 for(let a=0;a<cols;a++){
  const h=a<5||a>18?5.42:3.42;
  box(.018,12.8-h,.018,X(a),(12.8+h)/2,-21,steel);
  const letter='ABCDEFGHJKLMNPQRSTUVWXYZ'[a];
  tag(X(a),h,-21,1.14,1.03,letter,'#157451');
  if(a>=2&&a<=21){
   box(.02,12.8-h,.02,X(a),(12.8+h)/2,21,steel);
   tag(X(a),h,21,1.14,1.03,letter,'#157451','#fff',Math.PI)
  }
 }
 glints(scene,lamps,0xffe4a8,5).material.opacity=.41;
 const desk=new Kit();
 desk.box(.94,.05,.62,0,.75,0,0xf2dc8d).box(.93,.031,.61,0,.71,0,0x574533);
 for(let s of [-1,1]){
  for(let j of [-1,1])desk.bar(.406*s,.71,.22*j,.432*s,.016,.247*j,.028,ink,true);
  desk.bar(.42*s,.25,-.24,.42*s,.25,.24,.023,ink);
  desk.bar(.193*s,.9,.78,.212*s,0,.69,.025,ink);
  desk.bar(.193*s,.44,.38,.212*s,0,.29,.025,ink);
 }
 desk.box(.47,.06,.43,0,.438,.54,ink).box(.47,.25,.046,0,.79,.785,ink,0,.09);
 desk.box(.255,.005,.32,-.03,.779,.04,0xfffced,-.08);
 desk.box(.16,.009,.012,.223,.782,.081,0x24334a,1.24);
 const tables=new T.InstancedMesh(desk.build(),finishSurface(new T.MeshStandardMaterial({vertexColors:true,roughness:.46}),"desk"),n);
 tables.castShadow=tables.receiveShadow=true;scene.add(tables);
 const p=cast(scene,n,118,0,'exam'),actors=[];
 for(let i=0;i<n;i++){
  const a=i%cols,r=Math.floor(i/cols),x=X(a),z=Z(r);
  tables.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z));
  actors.push({x,z,a,r,delay:rand()*2.03+.114*Math.min(r,rows-1-r),speed:1.21+rand()*.49,phase:rand()*6,scale:.92+rand()*.13})
 }
 const x=X(12),z=Z(15);
 flat(x-.03,.783,z+.04,.255,.32,paper).rotation.order='YXZ';
 scene.children.at(-1).rotation.y=-.08;
 k.cyl(.039,.17,x-.337,.866,z-.14,0x569598,20);k.cyl(.041,.028,x-.337,.961,z-.14,ink,20);
 box(.116,.009,.065,x+.264,.782,z-.169,0xd8d7ca,.1);
 for(let j=0;j<4;j++)for(let a=0;a<6;a++)box(.012,.005,.009,x+.226+a*.015,.789,z-.182+j*.011,j===3&&a===5?gold:ink);
 // An illustrated, fictional WatCard left face-up beside the exam.
 const card=flat(x-.231,.785,z+.071,.13,.081,(c,w,h)=>{
   c.scale(w/420,h/254); c.fillStyle='#fbfbfb';c.fillRect(0,0,420,254);
   c.fillStyle='#17191c';c.fillRect(0,0,420,58);c.fillStyle='#ffda52';c.fillRect(0,58,420,13);c.font='bold 38px Helvetica';c.fillText('WatCard',16,42);
   c.fillStyle='#b4d1dd';c.fillRect(16,82,117,148);
   c.fillStyle='#e8ae2c';c.beginPath();c.arc(74,225,46,Math.PI,6.29);c.fill();
   c.fillStyle='#37291d';c.beginPath();c.arc(74,141,42,0,6.29);c.fill();
   c.fillStyle='#c4865c';c.beginPath();c.arc(74,152,34,0,6.29);c.fill();
   c.fillStyle='#121825';c.font='bold 27px Helvetica';c.fillText('WATERLOO',145,116);c.font='21px monospace';c.fillText('STUDENT',146,150);c.fillText('20 •• •• ••',146,183);
   for(let j=0;j<44;j++)c.fillRect(150+j*5,192,1+(j%3),34);
 },640);
 card.rotation.order='YXZ';card.rotation.y=.23;
 const pencil=new T.Group();scene.add(pencil);
 const pen=new Kit();pen.cyl(.006,.159,0,0,0,0x1a375c,16);pen.cyl(.00035,.022,0,-.09,0,steel,12,0,0,.006);
 pen.cyl(.0067,.01,0,.061,0,gold);pencil.add(pen.mesh(new T.MeshStandardMaterial({vertexColors:true})));
 finish();
 finishSurface(scene.children.at(-2).material);

 return function frame(time,shot,u){
  const drop=ease((time-.76)/.38);
  pencil.position.set(x+.076+.076*drop,.86-.07*drop,z+.085);pencil.rotation.set(-1.1-drop*.47,0,-.53+.41*drop);
  actors.forEach(({x,z,a,r,delay,speed,phase,scale},i)=>{
   const t=time-4.17-delay,side=a<12?-1:1,dir=r<9?-1:1;
   const d=Math.max(0,t-.48)*speed,lane=dir*(18+1.39*(a%3)),end=19.35*side+((a%6)-2.5)*1.21;
   const turn=Math.abs(lane-z-.54),along=Math.abs(end-x-.83),walk=Math.max(0,d-.9);
   if((shot===0&&a===12&&r===15)||walk>turn+along+6){p.hide(i);return}
   const px=x+.83*ease(d/.9)+(end-x-.83)*sat((walk-turn)/Math.max(.08,along));
   const pz=z+.54+dir*(Math.min(walk,turn)+Math.max(0,walk-turn-along));
   const yaw=Math.PI+(dir===1?-Math.PI:0)*ease(d)+(Math.atan2(Math.sign(end-x-.83),0)-(dir===1?0:Math.PI))*(ease((walk-turn+.35)*1.5)-ease((walk-turn-along+.35)*1.5));
   const writing=1-ease((t+.76)*1.35);
   p.gesture(i,.29*(1-writing)*Math.sin(phase+time*1.37),.21*writing+.23*Math.sin(Math.PI*ease(t*2.1)),-writing,0);
   p.put(i,px,0,pz,yaw+.048*Math.sin(time+phase),phase+Math.min(time,4.65+delay)*1.2+d*4.79/scale,.37*ease(d*2),1-ease(t*2.1),scale)
  });p.commit();
  if(shot===0)return [x+.047-.115*u,1.36+.18*u,z+.219+.021*u,x-.086,.78,z+.04,45];
  if(shot===1)return [1.82-1.82*u,1.59+4.45*u,14+3.2*u,0,3.42,-6,60];
  if(shot===2)return [-6+5*u,10.8,12-18*u,-.6-9*u,0,-9-10*u,67];
  if(shot===3)return [-12.2-5*u,2.4+3.62*u,12.4,-18,1.46,22,63];
  return [6,8,20,0,2,-4,60]
 }
}

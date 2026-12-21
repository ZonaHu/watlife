import {plaza,outflow} from './forecourt.js';
import {finishSurface} from '../lightcraft.js';
import * as T from 'three';
import {Kit,sign} from './kit.js';
import {cast,ease} from '../venue.js';
import {mulberry32} from '../util.js';
export function finalsPlaza(x,z){
 const a=x+147.6,b=z+128.58,d=-.285*a+.959*b;
 return d>0&&d<44&&Math.abs(.959*a+.285*b)<17+.36*d;
}
const dark=0x1d2937,yellow=0xffc326,alu=0xb1b6b4;
export function grounds(scene,clip){
 const showing=new URLSearchParams(location.search);
 const glow=new T.MeshBasicMaterial({vertexColors:true,clippingPlanes:clip});
 const shell=finishSurface(new T.MeshStandardMaterial({vertexColors:true,clippingPlanes:clip,roughness:.64}),'brick');
 function site(x,z,a){
  const root=new T.Group(),k=new Kit(),l=new Kit();
  root.position.set(x,0,z);root.rotation.y=a;scene.add(root);
  const label=(x,y,z,w,h,t,bg='#151921',fg='#ffce37')=>{
   const m=sign(w,h,[{t,size:.83,weight:800}],{bg,fg,px:90,lit:true});m.position.set(x,y,z);root.add(m)
  };
  const done=()=>{root.add(k.mesh(shell));if(l.n)root.add(l.mesh(glow,false))};
  return {root,k,l,label,done}
 }
 const {root,k,l,label,done}=site(-147.6,-128.58,-.289);
 k.box(34,16.9,.36,0,8.45,.18,0x977565);
 for(let i=0;i<41;i++)k.box(33.8,.029,.09,0,4.72+i*.285,.37,0x75584b);
 for(let i=-8;i<=8;i++){
  k.box(.29,12.5,.41,i*2,10.85,.46,0xa8866e);
  k.box(1.65,3,.11,i*2,11.9,.47,0x263342);
  for(let j=-1;j<2;j++){
   if((i*15+j*31)%4!==0)l.box(.49,2.52,.06,i*2+j*.54,11.97,.56,i%3===0?0xdcb790:0x809ca7);
  }
  k.box(1.78,.095,.14,i*2,11.6,.62,dark);
 }
 k.box(34,.46,.85,0,17,.44,0xc8b398);
 k.box(33,2.72,.61,0,6.85,.64,dark);
 label(0,6.87,.96,23,2.46,'P H Y S I C A L    A C T I V I T I E S    C O M P L E X','#1c2025','#fff1cd');
 for(const s of [-1,1]){
  label(s*14,6.9,1,3.32,2.4,'W');
  k.box(13,.46,3.6,s*7.63,4.18,1.92,dark);l.box(12.9,.083,3.53,s*7.63,3.94,1.91,0xffd692);
  l.box(13,.098,.16,s*7.63,4.28,3.76,yellow);
  for(let i=0;i<6;i++){
   const x=s*(2.48+i*1.91);
   k.box(1.91,3.96,.39,x,1.98,.66,dark);
   l.box(1.78,2.94,.021,x,1.49,.87,i%3?0xd7a87b:0xbd976d);
   l.box(1.72,.45,.04,x,3.3,.88,0xffedbd);
   k.box(.09,3,.075,x+.83,1.51,.95,alu);
   k.box(.08,2.88,1.41,x+.83,1.44,1.61,dark);
   k.box(.09,.085,1.33,x+.78,1.09,1.65,alu)
  }
  label(7.3*s,3.49,.93,7.44,.72,s<0?'RED    SOUTH':'BLUE    SOUTH',s<0?'#a53440':'#244476','#fff');
  for(const i of [1.12,14.06])k.box(.36,4,.36,s*i,2,3.38,alu);
  for(let i=0;i<4;i++){
   const z=5+i*5.75,x=s*(15.2+i*1.73);
   k.box(2.4,.67,4,x,.33,z,0x6e6561);k.box(2.54,.14,4.13,x,.69,z,alu);
   for(let j=0;j<8;j++)k.add(new T.IcosahedronGeometry(.69,0),j%2?0x617145:0x435237,x+(j%2-.5)*.87,.98,z+(Math.floor(j/2)-1.5)*.93);
   k.cyl(.091,5,x,2.51,z,dark);l.cyl(.26,.71,x,5.05,z,0xffdfab);k.cyl(.32,.105,x,5.46,z,dark)
  }
 }
 // Forecourt fans into the pedestrian space south of the gym.
 k.box(35,.13,8,0,.049,4,0xb5b0a8);
 k.box(40,.08,16,0,.049,16,0xa8998a);
 for(let j=0;j<16;j++)k.box(40,.011,.041,0,.091,8+j,0x675f5a);
 for(let j=-9;j<=9;j++)k.box(.034,.013,16,2*j,.091,16,0x675f5a);
 for(const s of [-1,1]){
  for(let i=0;i<3;i++){
   const x=s*(18+i*1.56),z=7+i*7;
   k.cyl(.23,6,x,3,z,0x473c31);
   for(let j=0;j<9;j++)k.add(new T.IcosahedronGeometry(1.82+.31*Math.sin(j*42),1),[0x50653e,0x6a7339,0x859452][j%3],x+1.51*Math.sin(j*4),5.4+Math.sin(j*12.3)*1.44,z+Math.cos(j*4)*1.44);
  }
  for(let i=0;i<2;i++){
   const u=s*(4.6+7.1*i);
   if(!showing.has('finals')&&showing.get('outside')!=='pac')continue;
   const light=new T.PointLight(0xffbc7d,36,9);light.position.set(u,3.2,2.42);root.add(light)
  }
 }
 
 for(let j=0;j<8;j++)k.box(35,.012,.031,0,.117,j,0x8e8886);
 for(let i=-8;i<=8;i++)k.box(.032,.012,8,i*2,.117,4,0x8e8886);
 label(0,4.85,1.07,5.48,1.48,'P A C');
 done();
 for(const [x,z,angle,name,col,wide] of [
  [-32.75,-129.2,2.05,'STUDENT LIFE CENTRE',0xf5b33a,22],
  [239.6,-186.5,2.04,'DAVIS CENTRE',0x34a6ba,17],
  [-451.9,-58.4,.464,'VILLAGE 1',0xb789cb,12],
  [764.3,11,.668,'UW PLACE',0xe0ab44,15],
  [68.9,-105.05,.462,'MATHEMATICS & COMPUTER',0xee82b4,10],
  [191.7,135.75,.455,'DANA PORTER LIBRARY',0xf2b34f,12],
  [426.55,-203.15,.48,'PEARL SULLIVAN ENGINEERING',0x9272b8,20]
 ]){
  const {k,l,label,done}=site(x,z,angle),mc=name.startsWith('M');
  if(!mc){
   k.box(wide,.32,3.5,0,3.51,1.48,dark);
   l.box(wide,.075,3.3,0,3.33,1.53,0xffd7a3);
   for(const a of [-1,1])k.box(.22,3.4,.22,a*(wide/2-.54),1.69,2.78,alu);
   for(let i=-3;i<=3;i++){
    k.box(1.17,3.26,.19,i*1.21,1.64,.17,dark);
    l.box(1.07,2.72,.052,i*1.21,1.75,.29,i%2?0x726655:0x5f6264);
    k.box(.96,.06,.12,i*1.21,1.16,.36,alu)
   }
  }
  label(0,mc?3.95:3.72,3.5,wide-.12,.84,name,'#1c2431','#fffbeb');
  l.box(wide,.086,.12,0,mc?3.49:3.24,3.48,col);
  for(let j=0;j<2;j++){
   const x=(wide*.5+1.8)*(j?1:-1);
   k.cyl(.055,5.5,x,2.75,5,dark);k.box(.83,2.23,.064,x+.43,4,5,col);
   for(let a=-1;a<=1;a++)k.box(2,.09,.19,x,.5,6+a*.209,0xb28159);
   for(let a of [-1,1])k.box(.12,.5,.6,x+a*.73,.25,6,dark)
  }
  done()
 }
 // E7 folded spandrel cladding, each bay has two differently lit faces.
 for(const [x,z,h,a,width] of [
  [-67.7,-125.3,13.2,.47,13],[-61.4,-168.9,13.2,-.29,12],
  [-73.8,-78.6,5.2,.47,18],[754.6,4,5.2,.67,11],[-442.8,-86.8,22.9,.45,15]
 ]){
  const {k,l,done}=site(x,z,a);
  k.box(width,.58,6.34,0,h+.27,0,dark);
  for(let s of [-1,1]){
   k.box(width,.18,3.33,0,h+1.01,s*1.53,0x53798b,0,s*.35);
   for(let i=0;i<width;i++)k.box(.062,.23,3.38,i-width/2+.5,h+1.04,s*1.53,alu,0,s*.35);
   l.box(width,.09,.08,0,h+.44,s*3.2,0xfac987)
  }
  for(let i=0;i<3;i++){
   k.box(2.14,.84,2.17,-3+2.4*i,h+.42,5.62,0x919697);
   k.cyl(.72,.095,-3+2.4*i,h+.87,5.62,dark,16)
  }
  done()
 }
 const e=site(426.55,-203.15,.48);
 for(let i=0;i<8;i++)for(let j=0;j<12;j++){
  const x=-14.64+j*2.44,y=3.93+i*4.15;
  const a=[x,y-.72,.12],b=[x+2.44,y-.72,.12],c=[x+2.44,y+.72,.12],d=[x,y+.72,.12],v=[x+1.22,y,.58];
  for(const [p,q,col] of [[a,b,0x74899c],[b,c,0x9aa9b4],[c,d,0xe8e4e3],[d,a,0xc5cdd2]]){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute([...p,...q,...v],3));g.computeVertexNormals();e.k.add(g,col)
  }
 }
 e.done();
 let release;
 if(location.search.includes('finals')||new URLSearchParams(location.search).get('outside')==='pac'){
  release=outflow(root);release(0)
 }
 const litPlaza=plaza(root);
 return {release,snowSurfaces:[...root.children.filter(m=>m.material===shell)],night(n){litPlaza(n);glow.color.setScalar(.64+.65*n)}}
}

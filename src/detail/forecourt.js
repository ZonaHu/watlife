import {companions} from './walking.js';
import * as T from 'three';
import {finishSurface,pool,glints} from '../lightcraft.js';
import {mulberry32} from '../util.js';
import {cast,ease} from '../venue.js';
import {randomLook} from './people.js';
import {Kit} from './kit.js';

// Paving in local coordinates. Reflect the vestibule colour only where
// the camera ray, mirrored off the paving, meets the line of doors.
function paving(root,night){
 const m=finishSurface(new T.MeshStandardMaterial({color:0x747988,roughness:.52}));
 const standard=m.onBeforeCompile;
 m.onBeforeCompile=(sh,r)=>{
  standard(sh,r);sh.uniforms.doorNight=night;
  sh.vertexShader='varying vec3 vFore;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFore=(modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader='varying vec3 vFore;uniform float doorNight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 dir=normalize(cameraPosition-vFore);
    vec2 local=mat2(.9585,.285,-.285,.9585)*(vFore.xz-vec2(-147.6,-128.58));
    vec2 ray=mat2(.9585,.285,-.285,.9585)*dir.xz;
    float distToDoor=max(0.,local.y-1.)/max(.12,ray.y);
    float x=abs(local.x-distToDoor*ray.x+.22*(broad-.5));
    float h=dir.y*distToDoor;
    vec2 tile=vec2(local.x*.84+mod(floor(local.y*1.68),2.)*.5,local.y*1.68);
    vec2 join=min(fract(tile),1.-fract(tile));
    float seam=smoothstep(.001,.013,min(join.x*2.,join.y));
    float gloss=.258+.26*streak+.105*grain;
    diffuseColor.rgb*=.69+.19*seam+speck(floor(tile))*.29;
    float under=(1.-smoothstep(2.1,5.9,h))*smoothstep(.4,1.9,x)*(1.-smoothstep(12.,14.,x));
    float panel=.21+.79*smoothstep(.1,.45,abs(fract((x-2.48)/1.91+.5)-.5));
    float strength=under*(1.-panel*.77)*smoothstep(.01,.65,ray.y);
    totalEmissiveRadiance+=vec3(1.,.48,.19)*gloss*seam*(strength+.38*exp(-local.y*.33))*doorNight;
  `);
 };
 m.customProgramCacheKey=()=> 'vestibule-reflection';
 const tile=(width,length,z,h)=>{
  const geo=new T.PlaneGeometry(width,length).rotateX(-Math.PI/2);
  const mesh=new T.Mesh(geo,m);mesh.position.set(0,h,z);mesh.receiveShadow=true;root.add(mesh)
 };
 tile(35,8,4,.124);tile(40,16,16,.102)
}
export function plaza(root){
 const night={value:1},trim=new Kit(),light=new Kit(),lights=[],glows=[];
 paving(root,night);
 // A sheltered recess with vertical fins behind the sign.
 trim.box(2.56,3.94,.18,0,2,.54,0x302933);
 for(let n=-7;n<=7;n++)trim.box(.093,3.83,.16,n*.168,2,.705,0x96604a);
 light.box(2.46,.034,.17,0,3.91,.84,0xffdeb2);
 glows.push(pool(root,0,3.49,.84,2.55,2.91,0xffad66,.26,0,true));
 for(const s of [-1,1]){
  for(let j=0;j<6;j++){
   const x=s*(2.48+1.91*j);
   // Recessed headers, door closers, crash bars and floor mats.
   trim.box(1.75,.089,.36,x,2.882,1.026,0x33363d);
   trim.box(.34,.08,.12,x+.49,2.77,1.029,0x858484);
   trim.box(.024,2.56,.041,x,1.48,.901,0x755539);
   trim.box(1.73,.09,.046,x,1.07,.917,0xa6805e);
   trim.box(1.76,.018,1.13,x,.134,1.55,0x302d32);
   for(let i=-6;i<=6;i++)trim.box(.028,.014,1.1,x+i*.125,.144,1.55,0x4b4645);
   light.box(.31,.016,.175,x,3.88,3.12,0xffebae);
   lights.push([x,3.76,3.13]);
  }
  for(let j=0;j<4;j++){
   const x=s*(15.2+j*1.73),z=5+j*5.75;
   lights.push([x,5.06,z]);
   glows.push(pool(root,x,.146,z,9,11,0xff9e4c,.32));
   for(let i=0;i<6;i++)trim.cyl(.286,.018,x,4.81+i*.101,z,0x34262b,18);
  }
  for(const x of [3.5,7,10.5]){
   glows.push(pool(root,s*x,.152,3.55,7.5,10.5,0xffad4c,.39));
  }
  for(let i=0;i<4;i++){
   const x=s*(1.9+4*i);
   trim.box(.39,.18,.28,x,8.33,.83,0x232c38);
   light.box(.32,.047,.22,x,8.447,.83,0xffedbf);
   glows.push(pool(root,x,9.71,.88,3.66,5.03,0xffad63,.37,0,true));
  }
 }
 const pin=glints(root,lights,0xffbc6a,3.5);
 root.add(trim.mesh(new T.MeshStandardMaterial({vertexColors:true,metalness:.41,roughness:.42})),light.mesh(new T.MeshBasicMaterial({vertexColors:true}),false));
 return n=>{night.value=n;pin.material.opacity=n*.68;glows.forEach(g=>g.material.opacity=.34*n*n)}
}
export function outflow(root){
 const duo=companions(root),rng=mulberry32(180),count=372,p=cast(root,count,118,.8,'walk');
 const wave=Array.from({length:count},(_,i)=>{
   const j=i%12,side=j<6?-1:1,lane=j%6,partner=lane%2===0?1:-1;
   const row=Math.floor(i/12),group=(row+Math.floor(j/2))%3===1;
   const phone=!group&&i%7===3;
   const look={...randomLook(rng,.83),phone,bottom:0};
   if(look.top===2)look.top=1;
   if(phone)look.bag=1;
   p.wear(i,look);
   const waveId=(j>>1)*8.53, rhythm=.5+.5*Math.sin(waveId+row*1.74);
   const start=row*.99+1.21*(.5+.5*Math.sin(waveId))+.4*rhythm+
     rng()*.18+((lane<2)?1.75:0)+(!group?.24*partner:0);
   return {start,side,partner,phone,group,dx:side*(2.48+lane*1.91),fan:side*(.021+.054*lane+.043*rhythm),
     v:1.315+.17*Math.sin(waveId)+(group?0:phone?-.088:rng()*.083),phase:rng()*6,scale:.9+rng()*.109}
 });
 return t=>{
   duo(t);
   // Rows enter in order. Exclude unopened rows from both colour and depth passes.
   let last=0;
   wave.forEach(({start,dx,side,partner,phone,group,fan,v,phase,scale},i)=>{
    const d=(t-start)*v;
    if(d<0||d>38){p.hide(i);return}
    last=i+1;
    const spread=Math.max(0,d-2.62),meet=ease(spread*.212);
    const z=1+d,x=dx+spread*fan+meet*(.157*Math.sin(d*.52+phase)+(group?(.42+spread*.022)*side*partner:0));
    const chat=group*meet*ease(.52+.69*Math.sin(d*1.6+partner*.56));
    p.gesture(i,phone?-.19:-side*partner*chat*.64,phone?.226:.041,0,phone?0:chat*(.38+.36*Math.sin(3*t+phase)));
    p.put(i,x,.147-.045*ease((d-6.6)/.76)-.063*ease((d-22)/1.1),z,Math.atan(fan)*meet+side*partner*chat*.12,phase+d*4.79/scale,.35,0,scale)
   });
   p.mesh.count=p.blob.count=last;
   p.commit()
 }
}

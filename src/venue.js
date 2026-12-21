import * as T from 'three';
import {Kit,sign,canvasTex} from './detail/kit.js';
import {People,randomLook} from './detail/people.js';
import {mulberry32} from './util.js';
export const sat=x=>Math.min(1,Math.max(0,x));
export const ease=x=>sat(x)**2*(3-2*sat(x));
export function cast(scene,n,seed=27,pack=.55,detail='low'){
 const rand=mulberry32(seed),p=new People(n,{value:.04},null,detail);
 p.mesh.count=n;scene.add(p.mesh);
 for(let i=0;i<n;i++)p.wear(i,{...randomLook(rand,pack),phone:false,...(!pack?{bag:0,hat:0}:{})});
 return p;
}
export function studio(scene,large=false){
 const k=new Kit(),lit=new Kit(),rand=mulberry32(120),box=k.box.bind(k),bar=k.bar.bind(k);
 const bulb=lit.box.bind(lit);
 const tag=(x,y,z,w,h,t,bg='#142330',fg='#fff',ry=0,extra={})=>{
  const m=sign(w,h,[{t,size:.81,weight:800}],{lit:true,px:Math.min(650,Math.max(84,165/h)),bg,fg,...extra});
  m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);return m
 };
 const flat=(x,y,z,w,h,draw,px=768,light=false)=>{
  const map=canvasTex(px,Math.round(px*h/w),draw);
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),light?new T.MeshBasicMaterial({map}):new T.MeshStandardMaterial({map,roughness:.56}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);return mesh
 };
 scene.background=new T.Color(0xf9cee0);
 scene.fog=new T.FogExp2(large?0xe1d9cc:0xffdcc3,large?.008:.015);
 scene.add(new T.HemisphereLight(large?0xfff9ef:0xffefd7,0xc7b6b1,1.62));
 const sun=new T.DirectionalLight(large?0xfff5e8:0xffc487,large?2.12:2.8);
 sun.position.set(-9,large?38:9,large?13:-8);sun.castShadow=true;
 const s=large?34:12;
 Object.assign(sun.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:.1,far:90});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.012;sun.shadow.bias=-.00015;scene.add(sun);
 const fill=new T.DirectionalLight(0xb9dbff,1);fill.position.set(1,3,4);scene.add(fill);
 const finish=()=>{
   scene.add(k.mesh(new T.MeshStandardMaterial({vertexColors:true})));
   if(lit.n)scene.add(lit.mesh(new T.MeshBasicMaterial({vertexColors:true}),false));
 };
 return {k,lit,rand,box,bar,bulb,tag,flat,finish}
}

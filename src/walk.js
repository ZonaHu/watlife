import * as T from 'three'
import {cast} from './venue.js'
import {Kit} from './detail/kit.js'
import {mulberry32} from './util.js'
export const student={topCol:'#e7a92f',bottomCol:'#212841',skin:'#d39870',hairCol:'#261711',bagCol:'#2b3945',hatCol:'#9e4226',bag:1,hair:2,hat:0,top:1,bottom:0,phone:false}
import {goose} from './goose.js'
import {ease} from './venue.js'
export function walk(scene){
 const greeter=goose()

 const rng=mulberry32(23),groups=[];
 for(const [x,z,a] of [[-451.9,-58.4,.464],[68.9,-105.05,.462]]){
  const root=new T.Group();root.position.set(x,0,z);root.rotation.y=a;scene.add(root);
  const k=new Kit(),v=x<0;
  k.box(7.6,.092,22,0,.048,11,0xbdb5aa);
  for(let i=0;i<12;i++)k.box(7.6,.007,.023,0,.096,2*i,0x887974);
  for(let i=-1;i<=1;i++)k.box(.023,.007,22,i*1.9,.096,11,0x8e8079);
  for(let i=0;i<210;i++) {
   const x=(rng()>.5?1:-1)*(.86+4*rng()),z=2.9+rng()*17.6;
   k.box(.047,.005,.084,x,.104,z,[0xbd6e30,0xc89437,0x924537][i%3],rng()*6.28)
  }
  if(v)for(const a of [-1,1])for(let i=0;i<3;i++){
   const x=a*(5.1+1.85*rng()),z=7.4+i*5;
   k.cyl(.23,6,x,3,z,0x644137);
   for(let j=0;j<18;j++){
    const X=x+rng()*4-2,Y=4+rng()*3,Z=z+rng()*4-2;
    k.bar(x,2.5,z,X,Y,Z,.084,0x4d3b36);
    k.add(new T.IcosahedronGeometry(.85+rng(),0),[0xd07935,0xb95530,0xfaba43,0x884c2c][j%4],X,Y,Z)
   }
  }
  if(v) {
   root.add(greeter.root);greeter.root.position.set(.136,.105,7.469)
  }
  root.add(k.mesh(new T.MeshStandardMaterial({vertexColors:true})));
  const p=cast(root,10,71,.93,'high');p.wear(0,student);groups.push({root,p})
 }
 return (id,u)=>{
  const j=id==='gate'?0:['door','math'].indexOf(id);
  groups.forEach(({root},i)=>root.visible=i===j);
  if(j<0)return;
  const {p}=groups[j],l=id==='gate'?1:u,dist=j?12-u*5:3.85+2.45*(l+Math.sin(l*Math.PI)*.14);
  const t=id==='gate'?u*1.5+2:u*2;
  greeter.root.rotation.y=Math.PI-.78+.76*ease(t-1.22)
  greeter.pose(t,ease((t-2.33)*25)*(1-ease((t-2.56)*8))+ease((t-2.924)*30)*(1-ease((t-3.08)*10)))
  p.put(0,0,.1,dist,j?Math.PI:0,l*(j?14:15.71),j?.39:.356*(1-ease((l-.76)*4.1)));
  for(let i=1;i<10;i++){
    const s=i%2?1:-1,forward=i%3===0?1:-1;
    if(!j&&(i===3||i===5||i===1||i===4)){p.hide(i);continue}
    p.put(i,s*(1.23+i%3*.74),.1,1.53+i*1.65+t*forward*1.545,forward>0?0:Math.PI,t*8.7+9*i,.33,0,.93+.04*(i%3))
  }
  p.commit()
 }
}

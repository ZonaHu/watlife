import {pool} from '../lightcraft.js';
import * as T from 'three';
import {Kit,sign} from './kit.js';

// A tribute to the giant orientation tie, draped across the concrete frontage.
export function mathFront(scene,clip){
 let seed=1085; const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const group=new T.Group(),k=new Kit();
 group.position.set(68.9,0,-105.05);group.rotation.y=.462;
 scene.add(group);
 for(let floor=0;floor<7;floor++){
   const y=floor*29.2/7;
   k.box(42,.18,.29,0,y+.95,.12,0xccc7be);
   for(let i=-7;i<=7;i++){
     k.box(.16,3.98,.39,i*2.78,y+2.09,.20,0x9c9287);
   }
 }
 k.box(7.1,29.86,1.46,0,14.93,.68,0x9e958a);
 for(let j=-5;j<=5;j++)k.box(.573,29.48,.11,j*.631,14.85,1.46,j%2?0xa39989:0xada396);
 k.box(7.24,.26,1.71,0,29.89,.77,0xb8b0a1);
 k.box(11,.42,3.18,0,3.92,1.79,0x605f62);
 k.box(10.9,.091,3.13,0,3.7,1.81,0xffdcac);
 k.box(7.12,3.54,.26,0,1.77,1.57,0x162234);
 for(let i=-2;i<=2;i++)k.box(.11,3.35,.21,i*1.33,1.65,1.81,0x998f81);
 for(let a of [-1,1])k.cyl(.21,3.8,a*4.13,1.9,2.6,0x8c8377);
 const glow=new Kit();
 for(let s of [-1,1]){
   for(let j=0;j<4;j++){
     const x=s*(6.25+j*3.05);
     k.box(2.97,1.25,.14,x,30,-4.8,0x76777d);
     for(let l=0;l<10;l++)k.box(2.87,.04,.1,x,29.5+.11*l,-4.68,0x474b52);
     for(let h=0;h<7;h++){
        let n=Math.round(random()*6);
        for(let m=0;m<n;m++)k.box(2.28,.085,.028,s*(6.2+j*2.78),h*29.2/7+3.24-m*.115,.08,0x888989)
     }
   }
   for(let j=0;j<3;j++){
     const x=s*(7+j*5.4);
     k.box(4.72,.56,1.59,x,.28,3.2,0x736f67);
     for(let i=0;i<14;i++)k.add(new T.IcosahedronGeometry(.6+random()*.23,0),i%2?0x345132:0x576b3b,x+random()*4-2,.68,3.26+random()*.29);
     k.cyl(.065,3.61,x,1.8,4.17,0x232f38);
     glow.cyl(.17,.56,x,3.8,4.17,0xffdf90);
     k.cyl(.236,.11,x,4.1,4.17,0x242929);
   }
   for(let j=0;j<2;j++){
     const x=s*(9.1+j*5.67),z=13+j*4;
     k.cyl(.31,6,x,3,z,0x654932,9,0,0,.15);
     for(let i=0;i<25;i++){
       const a=random()*6.28,R=random()*3.28,X=x+R*Math.sin(a),Z=z+R*Math.cos(a),Y=8-R*.66+random()*1.9;
       k.bar(x,3.5,z,X,Y,Z,.115,0x4b3631,true);
       k.add(new T.IcosahedronGeometry(1.13+random()*.98,0),[0xb35434,0xc47227,0xd58d38,0xcd6930][i%4],X,Y,Z)
     }
   }
   for(let i=0;i<4;i++){
     k.cyl(.056,3.76,s*(5.6+i*3.15),1.86,.66,0x63625c);
     glow.box(2.65,.09,.12,s*(5.62+i*3.15),3.35,.57,0xffe8a1)
   }
 }
 glow.box(10.68,.064,.117,0,3.665,3.36,0xffe4ac);
 group.add(glow.mesh(new T.MeshBasicMaterial({vertexColors:true,clippingPlanes:clip}),false));
 const exterior=k.mesh(new T.MeshStandardMaterial({vertexColors:true,clippingPlanes:clip}));group.add(exterior);
 const marker=sign(6.51,.86,[{t:'Mathematics & Computer',size:.74}],{bg:'#121722',lit:true,px:110});
 marker.position.set(0,3.13,2.01);group.add(marker);
 const geom=new T.PlaneGeometry(1,1,36,110),p=geom.attributes.position;
 for(let i=0;i<p.count;i++){
   const u=2*p.getX(i),v=.5-p.getY(i);
   const width=v<.14?2.45-8*v:v<.174?1.34-8*(v-.14):1.12+1.24*v;
   const y=30.22-v*25.68+Math.max(0,(v-.90)*19)*Math.abs(u);
   p.setXYZ(i,u*width+.27*Math.sin(12*v)*v,y,2.02+.24*Math.sin(v*14)+.15*Math.cos(u*9+v*4)+.08*Math.cos(u*19+v*8)+(v<.14?.39:0));
 }
 geom.computeVertexNormals();
 const cloth=new T.Mesh(geom,new T.MeshStandardMaterial({color:0xff3786,emissive:0x801533,emissiveIntensity:1.15,roughness:.62,side:T.DoubleSide,clippingPlanes:clip}));
 cloth.castShadow=cloth.receiveShadow=true;group.add(cloth);
 const pools=[];
 for(const a of [-1,1]){
   for(let j=0;j<3;j++){
     const x=a*(5.56+5.56*j);
     pools.push(pool(group,x,5.4,.54,5.1,10.7,0xffad66,.36,0,true));
     pools.push(pool(group,x,.11,5.1,7.8,10,0xffbc66,.29))
   }
   pools.push(pool(group,a*1.82,17,1.66,5.4,34,0xff4070,.35,0,true))
 }
 const doors=new Kit();
 for(let i=-2;i<2;i++){
   const x=(i+.5)*1.33;
   doors.box(1.21,2.52,.044,x,1.365,1.76,i%2?0xf6cb92:0xd7b685);
   for(const a of [-1,1])doors.box(.548,1.06,.044,x+a*.31,2,1.799,0xffdfa7);
   doors.box(1.27,.094,.04,x,1.19,1.83,0x574635)
 }
 const vestibule=doors.mesh(new T.MeshBasicMaterial({vertexColors:true,clippingPlanes:clip}),false);
 group.add(vestibule);
 exterior.userData.light=n=>{
   for(const lamp of pools)lamp.material.opacity=.42*n;
   vestibule.material.color.setScalar(.4+1.48*n)
 };
 return exterior;
}

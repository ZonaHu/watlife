import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Kit} from './detail/kit.js';

// The 2018 room inventory gives 158 FTSC places. Row breaks and pitch are estimates.
export const rows = [7,8,8,8,8,8,8,8,8,8];
export const seatCount=rows.reduce((n,x)=>n+x*2,0);

function shell(){
  // Swept, curved plastic back. The upper corners narrow and the back curls forward.
  const back=new RoundedBoxGeometry(.46,.362,.041,3,.021),p=back.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const edge=Math.min(1,Math.abs(x)/.23),round=Math.max(0,(y-.072)/.109);
    p.setXYZ(i,x*(1-.073*round**2),y-.04*edge**5*(.2+round),z-.061*edge**2+.11*y)
  }
  back.computeVertexNormals();
  const k=new Kit(), frame=0x393b3f, enamel=0x292728;
  k.add(back,enamel,0,.747,.22);
  k.add(new RoundedBoxGeometry(.456,.069,.437,3,.034),0x2f2d30,0,.435,.003);
  k.cyl(.077,.071,0,.373,0,frame,14);
  k.cyl(.053,.087,0,.33,0,0x959494,16);
  for(const s of [-1,1]){
    const x=s*.161;
    k.bar(x,.394,.005,x,.391,.21,.031,frame,true);
    k.bar(x,.391,.21,x,.708,.219,.032,frame,true);
    for(const y of [.616,.69])k.cyl(.009,.012,x,y,.223,0x9e9896,10,Math.PI/2);
  }
  return k.build()
}
export function furniture(scene,k){
 const matrix=new T.Matrix4(), frame=0x37393f,metal=0x7d7d7e;
 const chairs=new T.InstancedMesh(shell(),new T.MeshStandardMaterial({vertexColors:true,roughness:.32}),seatCount);
 chairs.castShadow=chairs.receiveShadow=true;
 scene.add(chairs);let idx=0,hero;
 const arm=new Kit();
 arm.box(.06,.059,.452,0,0,.226,frame);
 arm.cyl(.063,.096,0,.015,.452,frame,16);
 const pivot=arm.mesh(new T.MeshStandardMaterial({vertexColors:true}));
 scene.add(pivot);
 function place(x,y,z,s,active){
   const post=x+s*.248;
   k.box(.07,.734,.081,post,y+.367,z-.383,frame);
   k.box(.155,.025,.19,post,y+.014,z-.383,metal);
   k.box(.094,.04,.324,post,y+.713,z-.41,frame);
   k.cyl(.064,.146,post,y+.253,z-.383,frame,14);
   k.cyl(.065,.019,post,y+.308,z-.383,metal,14);
   if(active){
     pivot.position.set(post,y+.253,z-.383);
     hero={post,y,z,idx};
   }else{
     k.bar(post,y+.254,z-.383,x,y+.254,z,.06,frame);
     k.cyl(.067,.087,x,y+.265,z,frame,12);
   }
   matrix.makeRotationY(Math.sin(idx*1.43)*.085).setPosition(x,y,z);
   chairs.setMatrixAt(idx++,matrix)
 }
 function swing(t){
   if(idx!==seatCount)throw Error('incorrect seating capacity');
   // Spring return after the swivel is released, with a small overshoot.
   const {post,y,z,idx:id}=hero;
   const a=Math.max(0,t-.19);
   const angle=-.575-.73*Math.cos(5.9*a)*Math.exp(-3.35*a);
   pivot.rotation.y=angle;
   matrix.makeRotationY(1.01*Math.cos(5.3*a)*Math.exp(-2.87*a))
     .setPosition(post+.452*Math.sin(angle),y,z-.383+.452*Math.cos(angle));
   chairs.setMatrixAt(id,matrix);chairs.instanceMatrix.needsUpdate=true;
 }
 return {place,swing};
}
export function documentCamera(k){
 // Articulated arm, lens, bed and paper at the left of the instructor.
 const dark=0x31363f, alloy=0xd2d2ce;
 k.box(.515,.045,.438,-2.17,1.264,-4.02,dark);
 k.box(.44,.01,.348,-2.17,1.288,-4.02,alloy);
 k.box(.312,.006,.247,-2.17,1.3,-4.03,0xfffee6,.09);
 k.bar(-1.96,1.28,-4.17,-1.867,1.76,-4.071,.05,alloy);
 k.bar(-1.867,1.76,-4.071,-2.201,1.829,-4.01,.044,alloy);
 k.cyl(.052,.062,-1.867,1.76,-4.071,dark,16,Math.PI/2);
 k.box(.15,.075,.099,-2.201,1.819,-4.01,alloy);
 k.cyl(.038,.056,-2.201,1.769,-4.01,dark,18);
 for(let j=0;j<6;j++)k.cyl(.012,.006,-2.354+.035*j,1.29,-3.82,j===0?0x2cec9d:0x898b91,12)
}
// A nod to the 2013 competition, no borrowed imagery.
export function cube(k,x,y,z){
 k.frame=new T.Matrix4().makeRotationY(.49).setPosition(x,y+.033,z);
 k.add(new RoundedBoxGeometry(.065,.065,.065,1,.004),0x16191d);
 const paints=[0xf1e64c,0x358adf,0x2bba7e,0xff7031,0xef3c38,0xf9f8f1];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const u=i*.0215,v=j*.0215;
    k.box(.019,.001,.019,u,.0326,v,paints[(7+i+j*2)%6]);
    k.box(.019,.019,.001,u,v,.0326,paints[(8+i*3+j)%6]);
    for(let e of [-1,1])k.box(.001,.019,.019,e*.0326,v,u,paints[(11+e*2-i-j)%6]);
 }
 k.frame=null;
}

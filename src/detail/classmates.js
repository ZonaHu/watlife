import * as T from 'three';
import {piece,student} from './walking.js';
import {ease} from '../venue.js';

const {PI,sin,cos}=Math;
const hold=(t,a,b,r=.41)=>ease((t-a)/r)*ease((b-t)/r);
const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),pole=new T.Vector3(),joint=new T.Vector3();
const root=new T.Vector3(),goal=new T.Vector3(),dir=new T.Vector3();
function link(mesh,a,b,len){
  mesh.position.copy(a);
  dir.subVectors(b,a);
  mesh.scale.y=dir.length()/len;
  mesh.quaternion.setFromUnitVectors(down,dir.normalize())
}
// Work in chair space so the palms stay on the keys as the upper body shifts.
function reach(a,b,side){
  axis.subVectors(goal,root);
  const d=axis.length();
  axis.normalize();
  pole.set(.44*side,-1,-.12);
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  joint.copy(root).lerp(goal,.5).addScaledVector(pole,Math.sqrt(Math.max(0,.265**2-.25*d*d)));
  joint.y=Math.max(joint.y,.814);
  link(a,root,joint,.265);link(b,joint,goal,.265)
}
const cream=0xfff4d9,ink=0x181f39;
export function seat(scene,x,y,z,gold,library){
 const writing=library&&!gold;
 const {person,torso,head,eyes,smile,coat,trim,skin,pants}=student(scene,gold?1:-1,true,library);
 person.position.set(x,y,z);person.rotation.y=PI;
 piece(person,(b,o,k)=>{
  for(const a of [-1,1]){
   b(.109*a,.519,.171,.186,.186,.489,.077,pants);
   b(.109*a,.311,.353,.161,.453,.168,.064,pants);
   b(.109*a,.072,.389,.162,.127,.279,.041,ink);
   b(.109*a,.027,.389,.173,.044,.294,.019,cream)
  }
 });
 const arms=[-1,1].map(a=>{
   const upper=piece(person,(b,o,k)=>{
    k.add(new T.CapsuleGeometry(.084,.258,6,20).scale(1,1,1.1),coat,0,-.131,0);
    for(let j=0;j<2;j++)k.add(new T.CylinderGeometry(.088,.088,.021,24).scale(1,1,1.105),j?cream:gold?ink:0xf3ab24,0,-.137-j*.038,0)
   });
   const lower=piece(person,(b,o,k)=>{
    k.add(new T.CapsuleGeometry(.076,.192,6,20).scale(1,1,1.05),coat,0,-.099,0);
    b(0,-.234,0,.151,.058,.151,.024,trim)
   });
   const palm=piece(person,(b,o,k)=>{
    o(0,.002,.029,.068,.048,.073,skin);
    o(-a*.055,.001,.045,.026,.026,.05,skin,.22*a);
    for(let j=0;j<4;j++)o((j-1.5)*.025,-.009,.081-.006*Math.abs(j-1.4),.015,.024,.041,skin);
    if(writing&&a===-1){
     k.bar(.014,-.042,.084,-.056,.128,.021,.014,ink,true);
     k.bar(.014,-.042,.084,.02,-.057,.09,.008,0xaa6336,true);
     k.bar(-.056,.128,.021,-.05,.114,.026,.016,0xd5ad57,true)
    }
   });
   return {upper,lower,palm,a}
 });
 return time=>{
   const t=(time+12)%12;
   const look=library?0:hold(t,gold?1.62:1.48,gold?3.33:3.78);
   const up=library?hold(t,1.19,3.21):hold(t,.54,4.33);
   const answer=library?0:hold(t,2.32,3.55);
   const listen=library&&gold?hold(t,1.29,3.04,.54):0;
   const point=!library&&gold?hold(t,.48,1.94,.44):0;
   const jot=writing?1-hold(t,2.25,3.23):0;
   const breath=sin(2.72*time+(gold?.41:1.9));
   torso.position.set(.012*sin(time*1.92),.529+.004*breath,0);
   torso.rotation.set(.154-.161*up+.016*breath+.059*jot,(gold?-1:1)*look*.179,-.051*listen);
   head.rotation.set(.238-.336*up+(gold?0:.145*answer*sin(10*(t-2.26)))+.023*breath,
     (gold?-1:1)*look*.59+.063*sin(time*1.81)+.143*listen-.12*jot,
     (gold?.113:-.074)*look-.13*listen);
   eyes.scale.y=1-.958*hold((time+(gold?.36:1.77))%3.36,1.88,2.05,.08);
   smile.scale.y=1+(gold?look:answer)*(1.44+1.36*sin(time*18.1));
   for(const {upper,lower,palm,a} of arms){
    root.set(.236*a,.491,0).applyQuaternion(torso.quaternion).add(torso.position);
    const tap=(1-up)*Math.max(0,sin((a>0?16:21)*time+1.54*a));
    goal.set(.094*a+.011*sin(time*6+a), (library?.846:.863)+.013*tap, (library?.396:.372)+.018*sin(5*time+a));
    if(writing){
      const active=a<0;
      goal.set(active?-.053+.045*cos(2.78*time)+.009*sin(18*time):.124,
          active?.838+.002*sin(time*16)+.058*(1-jot):.831,
          active?.366+.009*cos(11*time)+.016*cos(2*time):.349);
    }
    if(a>0&&listen){
      const lift=dir.set(.331,-.019,.004).applyQuaternion(head.quaternion).add(head.position).applyQuaternion(torso.quaternion).add(torso.position);
      goal.lerp(lift,listen);
      goal.z+=.102*sin(PI*listen);
    }
    if(a>0&&point){
      goal.lerp(dir.set(.323,1.514+.014*breath,.16),point);
      goal.z+=.17*sin(PI*point)
    }
    reach(upper,lower,a);
    palm.position.copy(goal);
    palm.rotation.set(writing?0:.108+.08*tap-(listen*1.08+point*1.64)*(a>0?1:0),-a*.11,a>0?listen*1.37+point*.37:0)
   }
 }
}

import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Kit,canvasTex} from './kit.js';
import {ease} from '../venue.js';

const {sin,cos,PI}=Math;
const beat=(t,a,b,r=.38)=>ease((t-a)/r)*ease((b-t)/r);
// Slow down to compare answers, then pick up the pace again.
export const walkZ=t=>.98+1.36*t-1.26*ease((t-4.5)/6);
const lane=(z,s)=>s*(2.48-1.92*ease((z-3.12)/4.6)+.04*sin(z*1.13+s));
const paving=z=>.147-.045*ease((z-7.6)/.76)-.063*ease((z-23)/1.1);
const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
// Warm light from the doors along the edges, cool diffuse bounce from snow.
wool.onBeforeCompile=sh=>{
 sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.22,.247,.30)+rim*vec3(.48,.25,.09));
   totalEmissiveRadiance+=rim*vec3(.19,.083,.024)*smoothstep(-.48,.52,normal.y);
 `)
};
const ink=0x271a24, milk=0xffefd8, gold=0xffbd3c;
export function piece(parent,draw){
 const k=new Kit();
 const box=(x,y,z,w,h,d,r,c,roll=0)=>k.add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,0,0,roll);
 const oval=(x,y,z,w,h,d,c,roll=0)=>k.add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,0,0,roll);
 draw(box,oval,k);
 const mesh=k.mesh(wool);parent.add(mesh);return mesh
}
export function student(root,s,indoor=false,phones=false){
 const red=s===1,scale=red?.966:1.045,skin=red?0xffc09a:0xc47c56,hair=red?0x352335:0x39252a;
 const coat=red?(indoor?0xe89620:0xd43828):0x244479,trim=red?(indoor?0xb85918:0x962724):0x162d58,pants=red?0x283350:0x3c393e;
 const hat=0x117c71;
 const person=new T.Group();root.add(person);person.scale.setScalar(indoor?1:scale);
 const torso=piece(person,(b,o,k)=>{
  b(0,.045,0,.368,.19,.235,.073,pants);
  b(0,.312,0,.458,.56,.317,.129,coat);
  b(0,.097,0,.434,.086,.30,.039,trim);
  if(!indoor){
  b(0,.365,-.196,.42,.506,.21,.094,red?0x523639:0x181c2d);
  b(0,.26,-.314,.36,.196,.055,.027,trim);
  }
  for(const side of [-1,1]){
   if(!indoor){
   b(side*.152,.382,.127,.051,.367,.052,.022,0x262536,side*-.056);
   b(side*.152,.326,.154,.057,.031,.014,.006,0x959391);
   }
   b(side*.105,.179,.151,.022,.115,.019,.009,trim,-side*.49);
   if(indoor||!red)k.bar(side*.04,.54,.15,side*.056,.386,.175,.012,milk,true)
  }
  if(red&&!indoor){
   b(0,.298,.16,.011,.41,.01,.004,0x802226);
   b(0,.554,.022,.456,.124,.371,.06,milk);
   b(.082,.414,.184,.101,.28,.046,.022,0xf6d29d,.15);
   for(let j=0;j<2;j++)b(.097,.305+.022*j,.207,.098,.011,.008,.003,trim,.15)
  }else{
   o(0,.536,-.088,.255,.112,.168,trim);
   b(0,.325,.163,.153,.031,.009,.002,red?ink:gold);
   b(0,.28,.162,.126,.013,.008,.002,milk);
   b(.15,.428,.16,.03,.061,.012,.005,0xff3482,.07);
   b(.149,.461,.161,.038,.021,.012,.005,0xff75b5)
  }
 });
 const head=piece(torso,(b,o,k)=>{
  o(0,0,0,.207,.201,.192,skin);
  o(0,.075,-.039,.229,.196,.201,hair);
  for(const a of [-1,1]){
   o(a*.194,-.024,0,.034,.045,.028,skin);
   o(a*.103,-.064,.154,.036,.015,.01,red?0xf68d78:0xbb614d);
   o(a*.079,.021,.179,.036,.008,.009,hair,-a*.09);
   if(red)o(a*.18,-.05,-.045,.061,.19,.138,hair,.15*a);
   else {
    k.add(new T.TorusGeometry(.064,.007,6,24),ink,a*.078,-.022,.196,-a*.21);
    k.bar(a*.14,-.022,.184,a*.211,.002,.02,.012,ink)
   }
  }
  if(red){
   o(-.075,.093,.133,.129,.052,.074,hair,.36);
   if(indoor){
    o(.081,.127,.121,.116,.069,.081,hair,-.39);
    o(0,.089,-.209,.084,.079,.087,0xe43463);
    o(0,-.025,-.266,.115,.207,.109,hair,.14);
    if(phones){
      // Padded headband leans behind the fringe, with the hinges over the ears.
      k.add(new T.TorusGeometry(.238,.014,10,44,PI).scale(1,1.104,2.34).rotateX(-.255),0x253956,0,.016,.006);
      k.add(new T.TorusGeometry(.238,.006,8,44,PI).scale(1,1.104,1.12).rotateX(-.255),0xcba773,0,.016,.037);
      for(const a of [-1,1]){
        k.cyl(.094,.058,a*.221,-.024,.001,0x202533,32,0,PI/2);
        k.cyl(.083,.018,a*.253,-.024,.001,0xbe975c,32,0,PI/2);
        k.cyl(.079,.023,a*.267,-.024,.001,0x354d6d,32,0,PI/2);
        k.cyl(.06,.008,a*.279,-.024,.001,0x283e5c,32,0,PI/2);
        b(a*.26,.057,.004,.023,.076,.044,.01,0x2f455f);
        k.cyl(.015,.016,a*.273,.071,.004,0xd4b37c,20,0,PI/2);
      }
    }
   }else{
   o(0,.156,-.011,.244,.179,.232,hat);
   k.cyl(.244,.087,0,.116,0,0x219482,32);
   for(let j=0;j<48;j++)o(.243*sin(j*PI/24),.116,.243*cos(j*PI/24),.005,.045,.005,hat);
   b(.068,.115,.239,.061,.053,.012,.005,milk);
   o(.012,.339,-.042,.064,.061,.064,milk)
   }
  }else{
   b(0,-.012,.201,.032,.011,.012,.005,ink);
   for(let j=0;j<4;j++)o(-.095+j*.049,.109+j*.022,.123-j*.013,.134,.057,.091,0x472c2a+j*0x040301,.42);
   o(.144,.092,.077,.071,.095,.082,hair,.39)
  }
 });head.position.set(0,.745,.021);
 const eyes=piece(head,(b,o)=>{
  for(const a of [-1,1]){
   o(.076*a,0,.173,.017,.026,.014,ink);o(.076*a-.005,.008,.186,.005,.006,.004,milk)
  }
 });eyes.position.y=-.024;
 const smile=piece(head,(b,o,k)=>{
  k.bar(-.033,.008,.171,0,0,.174,.009,ink,true);k.bar(.033,.008,.171,0,0,.174,.009,ink,true);o(0,0,.173,.021,.004,.006,ink)
 });smile.position.y=-.093;
 return {person,torso,head,eyes,smile,coat,trim,skin,pants,scale,red}
}
function actors(root,s,shadow){
 const {person,torso,head,eyes,smile,coat,trim,skin,pants,scale,red}=student(root,s);
 const legs=[-1,1].map(a=>{
  const upper=piece(person,b=>b(0,-.184,0,.179,.455,.202,.076,pants));
  const lower=piece(person,b=>{
   b(0,-.178,0,.155,.421,.166,.058,pants);b(0,-.337,0,.155,.05,.172,.021,0x202334)
  });
  const shoe=piece(person,(b,o)=>{
   b(0,.029,.042,.174,.055,.294,.022,milk);
   b(0,.079,.044,.167,.091,.286,.044,red?0x8e362c:0xe3ddd3);
   b(0,.122,.004,.147,.046,.168,.021,trim);
   for(let j=0;j<3;j++)b(0,.138-.009*j,.056+.024*j,.107,.013,.012,.004,milk)
  });
  const arm=piece(torso,b=>{
   b(0,-.099,0,.173,.345,.193,.082,coat);
   if(!red)for(let j=0;j<2;j++)b(0,-.112-j*.042,0,.178,.026,.198,.012,j?milk:gold)
  });arm.position.set(a*.241,.507,0);
  const wrist=piece(arm,(b,o)=>{
   b(0,-.111,0,.163,.307,.172,.074,coat);b(0,-.227,0,.157,.052,.164,.023,trim);
   o(0,-.29,0,.068,.095,.076,red?milk:skin);o(-a*.057,-.269,.038,.032,.052,.034,red?milk:skin)
  });wrist.position.y=-.249;
  const sm=new T.Mesh(new T.PlaneGeometry(.56,.72),shadow);sm.rotation.x=-PI/2;sm.renderOrder=5;person.add(sm);
  return {a,upper,lower,shoe,arm,wrist,sm}
 });
 return t=>{
  const z=walkZ(t)+s*(.105+.086*sin(t*1.64)),x=lane(z,s);
  person.visible=z>=1.27&&z<32;
  if(!person.visible)return;
  person.position.set(x,paving(z),z);
  const stride=scale*(red?1.266:1.387),offset=red?.35:.12,cycle=z/stride+offset;
  const angle=Math.atan((lane(z+.03,s)-lane(z-.03,s))/.06);
  const bounce=cos((cycle-.25)*4*PI),sway=.028*sin(cycle*2*PI);
  const hip=.795+.019*bounce;
  const speak=red?beat(t,7.14,9.4):beat(t,5,7.14);
  const look=red?beat(t,5.55,9.32,.53):beat(t,4.61,6.9)+beat(t,7.55,9.8);
  const nod=t-(red?6.41:8.76),agree=beat(nod,0,1,.21);
  torso.position.set(sway,hip,0);
  torso.rotation.set(.033+.016*sin(cycle*PI*4),angle-s*.21*look+.105*sin(cycle*2*PI),-.019*sin(cycle*2*PI)-s*.05*speak);
  head.rotation.set(.014-.064*look+agree*(.098-.119*cos(12*nod))+.045*speak*sin(10*t),-s*(.736*look+.085*sin(t*3))-.07*sin(cycle*2*PI),s*(.098*look+.045*agree));
  eyes.scale.y=1-.96*beat((t+1.3*s)%3.24,.15,.32,.07);
  smile.scale.y=1+speak*(1.72+1.42*sin(t*19));
  for(const {a,upper,lower,shoe,arm,wrist,sm} of legs){
   // The support foot stays at a fixed plaza coordinate. Interpolate between
   // consecutive footprints only during swing, including the turn out of the door.
   const f=cycle+(a>0?.5:0),q=f-Math.floor(f),v=Math.max(0,(q-.55)/.45);
   const z0=z+(.275-q)*stride,z1=z0+stride,m=ease(v);
   const fx=(lane(z0,s)*(1-m)+lane(z1,s)*m-x)/scale+.105*a;
   const fz=(z0+m*stride-z)/scale,lift=.145*sin(PI*v);
   const fy=(paving(z0)*(1-m)+paving(z1)*m-paving(z))/scale;
   const roll=.41*sin(2*PI*v)*sin(PI*v);
   shoe.position.set(fx,lift+fy,fz);shoe.rotation.set(roll,Math.atan((lane(z0+.03,s)-lane(z0-.03,s))/.06)*(1-m)+Math.atan((lane(z1+.03,s)-lane(z1-.03,s))/.06)*m+.055*a,0);
   sm.position.set(fx,fy+.009,fz+.033);sm.scale.setScalar(1-.79*lift);
   const dy=hip-(lift+fy+.10),dist=Math.hypot(fz,dy);
   const bend=Math.acos(Math.min(1,dist/.777)),axis=-Math.atan2(fz,dy);
   upper.position.set(.105*a+sway,hip,0);upper.rotation.x=axis-bend;
   upper.rotation.z=Math.atan2(fx-upper.position.x,.3885*cos(axis-bend));
   lower.position.set(fx,hip-.3885*cos(axis-bend),-.3885*sin(axis-bend));lower.rotation.x=axis+bend;
   const palm=a===-s?speak:0,swing=.28*cos((q+.005)*2*PI);
   arm.rotation.set((1-palm)*swing-.39*palm,0,a*(.112+.24*palm));
   wrist.rotation.set(-.316+.12*swing-palm*(.99+.22*sin(8*t)),0,-a*.075)
  }
 }
}
export function companions(root){
 const map=canvasTex(64,64,c=>{
  const grad=c.createRadialGradient(32,32,3,32,32,32);grad.addColorStop(0,'#fff');grad.addColorStop(.48,'#ffffff91');grad.addColorStop(1,'#fff0');
  c.fillStyle=grad;c.fillRect(0,0,64,64)
 });
 const shadow=new T.MeshBasicMaterial({map,transparent:true,color:0x100d25,opacity:.87,depthWrite:false});
 const one=actors(root,-1,shadow),two=actors(root,1,shadow);
 return t=>{one(t);two(t)}
}

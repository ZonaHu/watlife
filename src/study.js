import {seat} from './detail/classmates.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Kit,canvasTex,sign} from './detail/kit.js';
import {finishSurface,glints,light,pool,motes} from './lightcraft.js';
import {cast} from './venue.js';
import {mulberry32} from './util.js';

const ink=0x172130, teal=0x294f61, silver=0x899399;
const pi=Math.PI;
function panel(parent,x,y,z,w,h,paint,lit=false,angle=-pi/2,yaw=0){
 const tex=canvasTex(768,Math.round(768*h/w),paint);
 const m=new T.Mesh(new T.PlaneGeometry(w,h),lit?new T.MeshBasicMaterial({map:tex}):new T.MeshStandardMaterial({map:tex,roughness:.61}));
 m.position.set(x,y,z);m.rotation.set(angle,yaw,0,'YXZ');m.receiveShadow=!lit;parent.add(m);return m
}
function paper(c,w,h){
 c.scale(w/680,h/460); c.fillStyle='#fff6e1';c.fillRect(0,0,680,460);
 c.strokeStyle='#8198b257';c.lineWidth=1;
 for(let i=0;i<=680;i+=20){c.beginPath();c.moveTo(i,0);c.lineTo(i,460);c.stroke()}
 for(let i=0;i<=460;i+=20){c.beginPath();c.moveTo(0,i);c.lineTo(680,i);c.stroke()}
 c.fillStyle='#efd1a0';c.fillRect(330,0,16,460);
 c.fillStyle='#6c6659';for(let y=13;y<460;y+=27)c.fillRect(319,y,39,6);
 c.rotate(-.021);
 c.fillStyle='#ffbf728c';c.fillRect(19,33,201,27);c.fillRect(384,37,217,25);
 c.fillStyle='#364357';c.font='bold 23px Helvetica';c.fillText('MATH  136',23,55);c.fillText('Eigenvectors',389,58);
 c.font='italic 24px cursive';
 for(const [i,line] of ['A v = λ v','(A − λI)v = 0','det(A − λI) = 0','','λ² − 5λ + 6 = 0','(λ − 2)(λ − 3) = 0','λ = 2, 3'].entries())c.fillText(line,28,105+i*43);
 c.strokeStyle='#374661';c.lineWidth=3;c.beginPath();c.moveTo(391,270);c.lineTo(635,270);c.moveTo(485,331);c.lineTo(485,99);c.stroke();
 c.strokeStyle='#d54660';c.lineWidth=5;c.beginPath();c.moveTo(485,270);c.lineTo(616,121);c.lineTo(613,143);c.moveTo(616,121);c.lineTo(593,130);c.stroke();
 c.fillStyle='#b63556';c.fillText('check sign!',398,398);
}
function screen(c,w,h,mode){
 c.scale(w/780,h/500);c.fillStyle=mode===1?'#e1e9ef':'#0d182c';c.fillRect(0,0,780,500);
 if(mode===2){c.fillStyle='#ffdfae';c.font='66px Menlo';c.fillText('11:48 PM',213,259);return}
 c.fillStyle='#293952';c.fillRect(0,0,780,55);
 for(let i=0;i<3;i++){c.fillStyle=['#fd7a7a','#f9bc6a','#7dda91'][i];c.beginPath();c.arc(25+i*24,27,7,0,7);c.fill()}
 c.fillStyle='#f4f7ff';c.font='22px Menlo';c.fillText(mode?'MATH 136    /    Review.pdf':'A5    /    list.cc',142,34);
 if(mode){c.fillStyle='#212940';c.font='bold 34px Georgia';c.fillText('Linear transformations',78,142);c.font='25px Georgia';c.fillText('Let T be a linear map. Find a basis for ker T.',78,217);c.fillText('T (x, y, z)  =  (x + y, y + z)',136,288);return}
 const lines=['Node *reverse(Node *head) {','  Node *prev = nullptr;','  while (head) {','    auto next = head->next;','    head->next = prev;','    prev = head;','    head = next;','  }','  return prev;','}'];
 c.font='27px Menlo';lines.forEach((s,i)=>{c.fillStyle='#5b7188';c.fillText(i+1,23,107+i*39);c.fillStyle=['#a0d4fa','#f4d09a','#da9dda','#e8e4e9'][i%4];c.fillText(s,88,107+i*39)})
}
export function study(scene,{k,box,bar,bulb,tag,finish}){
 const rnd=mulberry32(2427);
 scene.background=new T.Color(0x081628);scene.fog=new T.FogExp2(0x142742,.032);
 for(const m of scene.children){
  if(m.isHemisphereLight){m.color.setHex(0x9abfff);m.groundColor.setHex(0xb39787);m.intensity=.74}
  if(m.isDirectionalLight){m.intensity=m.castShadow?.71:.38;m.color.setHex(0x9dbbff);m.position.set(-2,10,1)}
  if(m.isPointLight){m.color.setHex(0xffbd78);m.intensity=7}
 }
 // Split-level transoms, the familiar exposed pipe colours, and distant windows.
 panel(scene,0,2.47,-5.97,20,4.94,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#091833');g.addColorStop(1,'#53688c');c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<21;i++){let y=41+rnd()*78;c.fillStyle='#172035';c.fillRect(i*39,y,39,h);
   for(let a=2;a<37;a+=7)for(let b=y+5;b<h;b+=10){c.fillStyle=rnd()<.4?['#c7c5af','#f5aa68','#9eafcc'][a%3]:'#23334a';c.fillRect(i*39+a,b,4,6)}
  }
 },true,0);
 for(let x=-9;x<=9;x+=1.5){
  box(.086,5,.19,x,2.5,-5.84,teal);
  if(x%3===0){k.cyl(.154,5,x,2.5,-5.55,0x23969b,18);for(let y=.4;y<5;y+=1.2)k.cyl(.162,.08,x,y,-5.55,silver,18)}
 }
 for(let y of [.62,2.53,3.71])box(20,.09,.18,0,y,-5.8,teal);
 for(let z=-4;z<8;z+=4){
  for(let j=0;j<3;j++){const y=4.28+j*.17;k.cyl(.076,20,0,y,z,j===1?0xb5363a:0x168592,16,0,pi/2);
    for(let x=-9;x<=9;x+=2)k.cyl(.094,.07,x,y,z,silver,14,0,pi/2)}
 }
 tag(-1.5,2.89,-5.31,5.55,.72,'Davis Centre Library','#13334b','#fff6db');
 tag(2.17,2.89,-5.31,1.71,.72,'QUIET','#c5923d','#151d22');
 for(const s of [-1,1])for(let j=0;j<3;j++){
  const x=s*6.82,z=-3+j*3.48;
  box(3.42,2.5,.42,x,1.25,z,ink);
  for(let i=0;i<6;i++){
   box(3.4,.04,.42,x,.18+i*.37,z+.16,silver);
   for(let p=-19;p<20;p++){const h=.19+rnd()*.14;box(.079,h,.2,x+p*.084,.2+i*.37+h/2,z+.234,[0x793945,teal,0xc19457,0x387971,0xa9ac9c][Math.floor(rnd()*5)])}
  }
 }
 // Both desk cameras face away from the glass wall. Continue the stacks
 // around the reading room, with shaded spines and recessed strip lights.
 const next=mulberry32(2511);
 for(let bay=-4;bay<=4;bay++){
  const x=bay*2.18;
  box(2.18,3.45,.38,x,1.726,6.35,0x142032);
  box(.085,3.45,.52,x-1.06,1.726,6.21,teal);
  bulb(1.86,.035,.045,x,2.95,5.996,0xffd094);
  for(let j=0;j<7;j++){
   box(2.1,.046,.419,x,.17+.381*j,6.084,teal);
   for(let n=0;n<23;n++){
    const h=.19+.16*next();
    box(.081,h,.217,x+.088*(n-11),.193+j*.381+h*.5,6.04,[0xbd7056,0x498599,0xcfa97b,0x50706d,0x84728b][Math.floor(5*next())])
   }
  }
 }
 for(const a of [-1,1]){
  box(.27,5,15,a*9,2.5,.61,0x2b4358);
  for(let i=0;i<7;i++){
   box(.156,3.92,.13,8.8*a,2,1.47+.846*i,teal);
   bulb(.072,.827,.72,8.82*a,2.29,1.864+.846*i,i%2?0xcb9563:0x6086a4)
  }
 }
 light(scene,0,2.45,4.77,0xffca88,18,5.38);
 const seats=[],pair=[],tops=new Kit(),lit=[],clocks=[];
 const mug=(x,z)=>{
  k.cyl(.045,.144,x,.838,z,0xb7222e,28,0,0,.056);k.cyl(.056,.01,x,.91,z,0xffedcf,28);
  k.cyl(.061,.01,x,.917,z,0xfff4ed,28);k.cyl(.055,.009,x,.926,z,0xffeadb,28);
  box(.024,.003,.008,x,.931,z+.041,ink);
  const logo=sign(.091,.047,[],{lit:false,px:3500,bg:'#b7222e',draw(c,w,h){c.font='bold italic '+.52*h+'px Georgia';c.fillStyle='#fffbef';c.textAlign='center';c.fillText('Tims',w/2,.69*h)}});
  logo.position.set(x,.852,z+.053);scene.add(logo)
 };
 for(let row=0;row<4;row++)for(let col=-2;col<=2;col++){
  const x=col*1.61,z=-3.46+2.04*row,n=5*row+col+2,hero=n===12;
  const absent=hero||[2,6,14,17,18].includes(n);
  tops.box(1.58,.066,.94,x,.731,z,0xcc935b);box(1.59,.022,.96,x,.697,z,ink);
  for(const s of [-1,1]){
   box(.047,1.44,.955,x+s*.777,.72,z,teal);
   box(.053,.028,.97,x+s*.777,1.45,z,0x96afb1);
   box(.05,.28,.051,x+s*.21,.26,z+.66,ink);
  }
  box(1.51,.69,.038,x,1.103,z-.453,0x346073);
  box(1.49,.069,.15,x,1.396,z-.37,ink);
  bulb(1.34,.016,.075,x,1.358,z-.321,n%5===3?0xb9e4ff:0xffe2ab);
  lit.push([x,1.344,z-.262]);
  // Numbered study bays with a real shelf, outlet, pencil tray and task light.
  const power=x+.53;
  box(.204,.081,.026,power,.917,z-.418,0xe1dbbe);
  for(let j=0;j<2;j++)for(let a of [-1,1])box(.009,.028,.008,power+.082*j-.041+a*.013,.923,z-.402,ink);
  tag(x-.64,1.29,z-.424,.176,.071,'DC  '+(201+n),'#132535','#f9eed2',0,{px:1630});
  if(n===11||n===13)pair.push(seat(scene,x,0,z+.57,n===13,true));
  else if(!absent)seats.push([x,z+.57,n]);
  if(!hero){
   box(.49,.078,.427,x,.45,z+.64,0x243958);box(.47,.466,.056,x,.762,z+.868,0x233651,0,.08);
   k.cyl(.041,.411,x,.205,z+.64,ink);for(let a=0;a<5;a++)bar(x,.1,z+.64,x+.29*Math.sin(a*1.257),.046,z+.64+.29*Math.cos(a*1.257),.041,ink);
  }
  if(n===6||n===14||n===17){
   const bag=(w,h,d,y,off,col)=>k.add(new RoundedBoxGeometry(w,h,d,2,.045),col,x,y,z+.72+off);
   bag(.39,.47,.208,.716,0,0x394e65);bag(.335,.18,.082,.62,.105,0x344a62);
   box(.27,.009,.017,x,.666,z+.872,ink);box(.083,.047,.009,x,.817,z+.831,0xba7954);
   k.add(new T.TorusGeometry(.057,.012,6,18),ink,x,.941,z+.72);continue
  }
  const dx=hero?x-.135:x,zl=z+(hero?.021:.123);
  if(n%5!==1){
   box(.447,.019,.281,dx,.777,zl,0x7c8896);
   box(.127,.002,.079,dx,.788,zl+.086,0x637489);
   for(let a=-6;a<=6;a++)for(let j=0;j<5;j++)box(.028,.007,.024,dx+a*.031,.79,zl-.106+.03*j,ink);
   box(.452,.293,.017,dx,.93,zl-.164,ink,0,-.166);
   panel(scene,dx,.93,zl-.153,.427,.262,(c,w,h)=>screen(c,w,h,hero?0:n%3),true,-.166);
   if(hero){
    const caret=new T.Mesh(new T.BoxGeometry(.003,.016,.002),new T.MeshBasicMaterial({color:0xffcf6e}));
    caret.position.set(dx-.147,.824,zl-.131);scene.add(caret);clocks.push(caret);
    const wire=new T.CatmullRomCurve3([[dx-.22,.78,zl],[dx-.32,.777,zl+.02],[x-.534,.773,z-.1],[x-.489,.777,z-.31],[x+.205,.776,z-.365],[x+.47,.835,z-.366],[power-.041,.92,z-.399]].map(p=>new T.Vector3(...p)));
    k.add(new T.TubeGeometry(wire,48,.0045,7),0xe9dccc);box(.052,.059,.082,power-.041,.914,z-.38,0xe8e5da)
   }
  }
  if(n%4!==1)mug(x+(hero?-.514:.496),z+.117);
  if(hero||n%3===1||n===11){
   const nx=x+(n===11?0:hero?.344:-.4);
   box(.431,.011,.292,nx,.77,z+.08,0x872932,-.16);
   panel(scene,nx,.777,z+.08,.423,.281,paper,false,-pi/2,-.16);
   if(n!==11)k.cyl(.007,.163,nx+.124,.785,z+.115,0x24426a,9,pi/2,.24);
   box(.087,.006,.066,nx+.134,.782,z-.046,0xffcf48,.13)
  }
  if(n%3!==0)for(let a=0;a<2+(n%2);a++)box(.29,.034,.223,x-.54,.784+a*.034,z-.245,[0x424a6d,0xd49145,0x742339][a],a*.095);
  if(row>0)pool(scene,x,.796,z-.16,1.56,.95,0xffc176,.29);
 }
 scene.add(tops.mesh(finishSurface(new T.MeshStandardMaterial({vertexColors:true,roughness:.45}),'desk')));
 for(const x of [-3.2,0,3.2])for(const z of [-2.86,1.09,4.62]){
  box(2.4,.08,.29,x,3.35,z,ink);bulb(2.3,.053,.25,x,3.293,z,0xffefd4);
  for(const a of [-1,1])box(.017,1.57,.017,x+a,4.16,z,ink);
 }
 light(scene,0,1.26,.374,0xffaf74,1.24,1.78);
 light(scene,-.14,1.04,.91,0x8bcaff,.33,1.13);
 light(scene,-1.69,1.63,.55,0xffac5b,1.04,2.44);
 light(scene,1.38,1.048,.709,0x93c5ff,.108,1.17);
 light(scene,1.63,1.44,.76,0xffdaa8,.18,2.1);
 light(scene,-1,3.24,-3.2,0x8bb6ff,13,7);
 light(scene,1.3,3.19,2.76,0xffc886,12.2,6.4);
 glints(scene,lit,0xffd6ad,.53).material.opacity=.14;
 // Fine legends on the closest keyboard and a wisp off the open lid.
 panel(scene,-.135,.794,.603,.4,.148,(c,w,h)=>{
  c.fillStyle='#1d2632';c.fillRect(0,0,w,h);
  ['1234567890-= ','QWERTYUIOP[] ','ASDFGHJKL;  ↵','⇧ZXCVBNM,.? ⇧','⌘ ⌥       ⌘ ←'].forEach((row,i)=>{
    for(let j=0;j<13;j++){c.fillStyle='#39404a';c.fillRect(59*j+2,i*h/5+1,54,h/5-4);c.fillStyle='#dddde1';c.font='24px Menlo';c.fillText(row[j],59*j+17,i*h/5+37)}
  })
 },true);
 const steam=glints(scene,Array.from({length:21},()=>[0,0,0]),0xede4da,.195);
 steam.material.opacity=.043;steam.frustumCulled=false;
 const dust=motes(scene,[0,1.49,.76],[3,1.45,2],200);
 const p=cast(scene,seats.length,54,0,'study');
 finish();
 return (time,shot,u)=>{
  pair.forEach(animate=>animate(time));
  seats.forEach(([x,z,n],i)=>{
   const t=time+.74*n,ponder=Math.pow(.5+.5*Math.cos(.86*t),3);
   p.gesture(i,.21*Math.sin(.74*t)*ponder,.19-.17*ponder,1-ponder);
   p.put(i,x,.016,z,pi+.062*Math.sin(t),t,.016,1,.99)
  });
  p.commit();dust(time);
  const mist=steam.geometry.attributes.position;
  for(let j=0;j<mist.count;j++){
    const v=(time*.47+j/21)%1;
    mist.setXYZ(j,-.514+.031*Math.sin(v*7+time*2)+v*.032,.935+v*.285,.769+.021*Math.cos(j+time));
  }
  mist.needsUpdate=true;
  for(const c of clocks)c.visible=time%1<.62;
  if(shot===1)return [-.412+.55*u,1.53-.071*u,1.94,-.06+.095*u,.909,.631,59];
  if(shot===2)return [.943+.089*u,1.284+.182*u,.423-.031*u,1.525,1.109,1.058,72];
  if(shot===3)return [-1.076+.139*u,1.546-.197*u,.389+.053*u,-1.595,1.072,1.03,66];
  const wide=[-1.96,2.97,5.44,-.78,1.65,-2.34,58],near=[-.16,1.5,1.94,-.006,.93,.623,60];
  return wide.map((a,i)=>a+(near[i]-a)*u)
 }
}

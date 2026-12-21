import {study} from './study.js';
import * as T from 'three';
import {studio,cast} from './venue.js';
const metal=0x293543,oak=0xc89158,birch=0xe2bc88,cream=0xe7dfce,scarlet=0xb03535,green=0x496b44;
const hues=[0x932f28,0x396682,0x34434d,0xc6ac72,0xc47c47,0x507360,0x734977];
export function rooms(scene,id){
 const {k,box,bar,bulb,flat,tag,rand,finish}=studio(scene);
 if(id==='dc')return study(scene,{k,box,bar,bulb,tag,finish});
 const alumni=new URLSearchParams(location.search).get('alumni');
 const people=[],home=['v1','uwp'].includes(id),eng=id==='e7';
 const w=home?4.2:10,h=eng?17:home?3.3:id==='slc'?8.4:5,b=home?-3.6:-6;
 const guest=(x,z,face=Math.PI,sit=0,y=0)=>people.push([x,y,z,face,sit]);
 const wood=home||id==='slc';
 flat(0,.001,0,2*w,18,(c,W,H)=>{
  for(let y=0;y<H;y+=wood?18:76)for(let x=-144;x<W;x+=wood?143:76){
   const offset=wood?(y%5)*27:0;
   c.fillStyle=(wood?['#a87251','#b6855e','#b88259','#ba8966']:id==='dp'?['#667074','#687377']:['#b1aca5','#bcb7b1','#c1bcb5'])[Math.floor(rand()*(wood?4:id==='dp'?2:3))];
   c.fillRect(x+offset,y,wood?144:77,wood?19:77)
  }
 },1024);
 for(let a of [-1,1]){box(.18,h,18,w*a,h/2,0,id==='mc'?0xa9a69e:cream);box(.16,.18,18,(w-.08)*a,.09,0,metal)}
 const ceiling=new T.Mesh(new T.BoxGeometry(w*2,.22,18),new T.MeshLambertMaterial({color:cream}));
 ceiling.position.set(0,h,0);scene.add(ceiling);
 // Recessed lights and off-axis pools on the walls, independent of the sun.
 for(const a of [-1,1]){
  const spot=new T.PointLight(a===1?0xffc583:0xffeed1,home?5:16,home?6:11);
  spot.position.set(a*w*.42,home?2.4:3.33,b+2.2);scene.add(spot)
 }
 for(let x=-w+1;x<w;x+=2)for(let z=b+1;z<7;z+=2.6){
  box(.63,.04,.64,x,h-.144,z,metal);bulb(.57,.046,.58,x,h-.16,z,0xfff7df)
 }
 
 function wall(color){box(2*w,h,.18,0,h/2,b,color)}
 function sky(x,width,height,z=b,level=0){
  const m=tag(x,height/2+level,z,width,height,'','#f2cdaa','#fff',0,{px:64,draw(c,W,H){
    const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#5976a6');g.addColorStop(.55,'#ffc78f');g.addColorStop(.71,'#f68d64');g.addColorStop(1,'#766386');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    c.fillStyle='#ffefbb';c.beginPath();c.arc(.57*W,.48*H,.077*H,0,7);c.fill();
    for(let layer=0;layer<3;layer++){
     for(let j=0;j<W;j+=44){
      let v=((home?.72:.51)+.11*layer+.19*rand())*H;
      c.fillStyle=['#927880','#625970','#35415b'][layer];c.fillRect(j,v,43,H);
      for(let q=j+2;q<j+40;q+=6)for(let o=v+4;o<H;o+=8){c.fillStyle=rand()<.32?'#ffd58a':'#282e464a';c.fillRect(q,o,4,3)}
     }
    }
    if(home)for(let j=0;j<24;j++){c.fillStyle=['#374840','#575c36','#2d413e'][j%3];c.beginPath();c.arc(rand()*W,H*(.81+.19*rand()),H*(.12+rand()*.21),0,7);c.fill()}
  }});
  if(id==='dp'){
    const view=new T.TextureLoader().load('/porter-view.jpg');view.colorSpace=T.SRGBColorSpace;
    m.material.map.dispose();m.material.map=view;
  }
  for(let i=0;i<=Math.ceil(width/1.9);i++)box(.092,height,.175,x-width/2+i*width/Math.ceil(width/1.9),level+height/2,z+.14,metal);
  for(let j of [.18,.79])box(width,.097,.17,x,level+height*j,z+.14,metal);
  return m
 }
 function lamp(x,y,z,width=1.65){
  box(width,.12,.31,x,y,z,metal);bulb(width-.06,.06,.29,x,y-.079,z,0xfff3d1);
  for(let a of [-1,1])box(.016,h-y,.016,x+a*width*.38,(h+y)/2,z,metal)
 }
 function table(x,z,width=1.46,d=.82,y=.76){
  box(width,.068,d,x,y-.034,z,birch);
  for(let a of [-1,1])for(let c of [-1,1])box(.05,y-.07,.05,x+a*(width/2-.087),y/2-.035,z+c*(d/2-.074),metal)
 }
 function chair(x,z,s=1,person=true,color=metal){
  box(.49,.082,.43,x,.44,z,color);box(.48,.43,.065,x,.745,z+.214*s,color,0,.08*s);
  for(let a of [-1,1])for(let c of [-1,1])box(.027,.41,.027,x+a*.19,.21,z+c*.18,metal);
  if(person)guest(x,z,s===1?Math.PI:0,1)
 }
 function coffee(x,z,y=.76){
  k.cyl(.044,.139,x,y+.07,z,0xb72e2a,16,0,0,.055);k.cyl(.058,.015,x,y+.145,z,cream,16);
  k.cyl(.052,.037,x,y+.073,z,0xc8a074,16)
 }
 function laptop(x,z,y=.76){
  box(.4,.02,.27,x,y+.012,z,0xadb1b7);
  box(.4,.253,.018,x,y+.136,z-.131,metal,0,-.12);
  bulb(.364,.216,.018,x,y+.136,z-.118,0x355278,0,-.12);
  for(let j=0;j<7;j++)bulb(.08+.2*rand(),.008,.008,x-.014,y+.078+j*.022,z-.099-j*.0026,j%3?0xf0c4a2:0x76c8d5);
  for(let j=0;j<5;j++)box(.334,.009,.017,x,y+.024,z-.067+.022*j,metal)
 }
 function books(x,y,z,len){
  for(let u=-len/2;u<len/2-.06;){const width=.036+rand()*.065,h=.21+rand()*.139;
   box(width-.003,h,.188,x+u+width/2,y+h/2,z,hues[Math.floor(rand()*7)]);
   box(width*.8,.026,.004,x+u+width/2,y+.062,z+.096,cream);u+=width
  }
 }
 function plant(x,z,s=1){
  k.cyl(s*.211,s*.42,x,s*.21,z,0xba643b,12,0,0,s*.28);
  for(let i=0;i<9;i++){
   const ang=i*2.4;k.add(new T.IcosahedronGeometry(.23*s,0).scale(.54,1.68,.52),i%2?green:0x759349,x+.22*s*Math.sin(ang),s*(.66+rand()*.31),z+.22*s*Math.cos(ang),ang,.65)
  }
 }
 function carton(x,z,y=0){
  box(.75,.54,.52,x,y+.27,z,0xbc8352);box(.115,.548,.532,x,y+.27,z,0xe3c490);
  box(.16,.082,.01,x+.193,y+.27,z+.267,cream)
 }
 function notes(x,y,z){
  box(1.6,.94,.06,x,y,z,oak);
  for(let i=0;i<9;i++){
   const a=x-.63+i%5*.31,d=y-.21+Math.floor(i/5)*.42;
   box(.268,.34,.012,a,d,z+.04,i%3?cream:0xe5b846,0,0,.12*Math.sin(i));
   box(.187,.12,.009,a,d+.047,z+.051,hues[i%7]);
   box(.043,.024,.02,a,d+.154,z+.06,scarlet)
  }
 }
 let wide,near;
 if(id==='slc'){
  wall(0x945b45);
  for(let i=0;i<22;i++)box(20,.026,.032,0,i*.206,b+.1,0xcb9877);
  sky(0,20,3.31,b+.13,4.92);
  for(let i=-2;i<=2;i++){
   box(.22,8.3,.32,4.66*i,4.15,b+.36,metal);
   for(let z=-4;z<7;z+=4){bar(i*4.66,7.4,z,i*4.66+2.32,8.25,z,.11,metal);bar(i*4.66+2.32,8.25,z,i*4.66+4.66,7.4,z,.11,metal)}
   lamp(i*3.65,5.75,-2,2.64)
  }
  box(20,.42,1.4,0,4.15,-5.04,metal);box(20,.09,.07,0,5.12,-4.34,metal);
  for(let i=-18;i<=18;i++)box(.042,.88,.043,i*.54,4.73,-4.35,metal);
  for(let a=-1;a<=1;a++){
   const x=a*6;
   tag(x,2.96,-4.77,5.55,.88,['GREAT HALL','TURNKEY DESK','SLC'][a+1],'#26242a','#ffcb47');
   box(5.4,1.16,.93,x,.58,-4,oak);box(5.58,.12,1,x,1.19,-4,cream);
   notes(x+1,1.96,-5.82);guest(x,-4.83,0);guest(x-.33,-3.15)
  }
  for(let i=-1;i<=1;i++){
   const x=i*4;
   table(x,-.85,2.87);box(2.87,.72,.033,x,.38,-.42,hues[i+2]);tag(x,.45,-.38,2.37,.46,['MATHSOC','CLUBS & SOCIETIES','WARRIORS'][i+1],'#202834','#fff');
   coffee(x-.96,-.73);box(.55,.066,.28,x+.66,.81,-.87,cream);
   guest(x-.6,-1.55,0);guest(x+.68,-1.6,.32);guest(x+.15,.11,3.13);
   table(x,3.2,2.9);chair(x-.37,3.83);chair(x+.57,2.54,-1);laptop(x-.37,3.21);coffee(x+.45,3.18)
  }
  for(let x of [-7,7]){plant(x,0,2);box(2.62,.46,1,x,.23,2,0x7d3538);box(2.62,.86,.25,x,.54,2.4,0x963d44);guest(x,2,3,1)}
  for(let i=0;i<4;i++){
   const x=5.57+.88*i;
   tag(x,2.25,-4.96,.84,1.11,['SOUP','PIZZA','WRAPS','SALADS'][i],'#403326','#ffd389');
   k.cyl(.22,.085,x,1.3,-3.73,cream,12);
   k.cyl(.18,.077,x,1.36,-3.73,i%2?green:0xd8934a,10);
  }
  wide=[2,4.16,7.7,0,1.86,-1.95,64];near=[-1.65,1.55,1.99,.26,1.75,-3.41,59]
 }else if(id==='dp'){
   sky(0,20,4.97);
   for(let x of [-6.6,6.6]){
    for(let z of [-2,1.2,4.4]){
     box(4.07,2.35,.34,x,1.17,z,0x70533e);
     for(let a=0;a<5;a++){box(4.16,.05,.5,x,.16+a*.442,z+.13,oak);books(x,.193+a*.442,z+.24,3.95)}
     tag(x,2.51,z+.18,1.21,.29,x>0?'QA  76':'QA  39')
    }
   }
   tag(-4.69,3.41,-5.63,4,.56,'DANA PORTER   /   09');
  for(let r=0;r<4;r++)for(let i=-2;i<=2;i++){
   const x=i*1.56,z=-4.69+r*2.17;
   table(x,z,1.54,.96);chair(x,z+.69,1,(!alumni||i!==0||r!==1)&&(i+2*r)%4!==0,0x52544b);
   for(let a of [-1,1])box(.049,.84,.95,x+a*.75,1.13,z,oak);
   box(1.52,.24,.05,x,.85,z-.461,oak);
   if(i||r!==2){laptop(x-.085,z);coffee(x+.41,z+.12);box(.25,.038,.31,x-.469,.78,z+.06,cream,.15)}
   if(i%2===0)lamp(x,3.93,z,2.26)
  }
  wide=[1.47,2.96,5.34,0,1.58,-3.61,59];
  near=[.16,1.54,-3.32,-.57,1.52,-5.87,69]
 }else if(eng){
  sky(0,20,17);
  for(let j=0;j<4;j++){
   let y=3.86+j*3.83;
   for(let s of [-1,1]){
    box(4.35,.47,14,s*8,y,.41,0xafada6);
    for(let z=-4;z<7;z+=2){box(.08,1.24,.081,s*5.94,y+.77,z,metal);guest(s*6.45,z,Math.PI*s*.47,0,y+.24)}
    box(.09,.08,14,s*5.94,y+1.32,.44,metal);
    bulb(.06,.065,14,s*5.94,y-.16,.44,0xffdfae)
   }
   const z=-4.2+j%2*2.32;
   box(12,.36,1.92,0,y,z,0x9a9ea3);box(12,.09,.08,0,y+1.18,z+1,metal);
   for(let q=-8;q<=8;q++)box(.054,1.13,.05,q*.71,y+.62,z+1,metal);
   for(let q=0;q<5;q++)guest(-4.2+q*1.8,z,Math.PI/2,0,y+.19);
   for(let q=-5;q<=5;q++)bar(q,y-.1,z+.97,q+1,y+.99,z+.97,.038,cream)
  }
  for(let s of [-1,1]){
   box(.43,16,.49,s*5.84,8,1.35,metal);
   tag(s*5.6,6.29,1.68,1.51,3.62,'E7','#562880');
   for(let j=0;j<4;j++){const x=s*(3.2+j*.74);
    box(.68,2.15,.16,x,1.08,-1.33,cream);box(.65,.27,.181,x,1.93,-1.33,0x632c8a);
    for(let i=0;i<3;i++){box(.51,.22,.18,x,1.58-i*.51,-1.33,hues[(i+j)%7]);box(.49,.044,.19,x,1.36-i*.51,-1.33,metal)}
   }
   guest(s*3,-.48,-s*1.1);guest(s*3.74,.73,3.31);guest(s*4.66,1.31,2.43)
  }
  for(let j=0;j<21;j++)box(4,.19*(j+1),.36,0,.095*(j+1),2.1-j*.336,oak);
  // Student-built open-wheel car on a low display plinth
  box(5.16,.22,2.86,0,.11,4.03,metal);
  box(3.75,.29,.72,0,.61,4,0x262731);box(1.32,.38,.89,-.72,.83,4,0xffbb23);
  box(1.73,.19,.52,.99,.81,4,0xf5b42d,0,0,-.16);
  for(let s of [-1,1])for(let a of [-1,1]){
   const x=s*1.29,z=4+a*.819;
   k.cyl(.357,.34,x,.586,z,0x17191d,24,Math.PI/2);
   k.cyl(.207,.37,x,.586,z,0x94734d,14,Math.PI/2);
   k.cyl(.113,.38,x,.586,z,metal,12,Math.PI/2);
   bar(x,.49,z,x*.6,.76,4,.047,metal)
  }
  box(.41,.12,1.91,1.9,.41,4,metal);
  for(let s of [-1,1])box(.049,.8,.071,-1.58,.92,4+s*.4,metal);
  box(.41,.113,1.86,-1.58,1.29,4,metal);
  tag(-.63,.78,4.47,1.04,.205,'WATERLOO','#171b22','#ffcf31');
  tag(0,2.63,-2.59,4.01,.64,'CAPSTONE DESIGN','#562880');
  for(let j=0;j<4;j++){
   for(let a of [-1,1]){
    const panel=new T.Mesh(new T.BoxGeometry(.045,1.04,13.9),new T.MeshPhysicalMaterial({color:0x7ec4df,transparent:true,opacity:.27}));
    panel.position.set(a*5.94,4.61+j*3.83,.4);scene.add(panel)
   }
   const panel=new T.Mesh(new T.BoxGeometry(12,1,.044),new T.MeshPhysicalMaterial({color:0x7ec4df,transparent:true,opacity:.3}));
   panel.position.set(0,4.56+j*3.83,-3.18+j%2*2.32);scene.add(panel)
  }
  for(const a of [-1,1]){
   bar(a*2.08,1.09,2.11,a*2.08,4.83,-4.67,.069,metal);
   for(let j=0;j<11;j++)box(.041,1,.041,a*2.08,.62+j*.38,2.08-j*.672,metal);
  }
  wide=[2.36,2.02,8.72,0,3.77,0,75];near=[2.66,1.46,7.04,-.06,.91,4,63]
 }else if(id==='mc'){
  wall(0xb3ada1);
  for(let j=0;j<15;j++)box(20,.018,.038,0,j*.34,b+.097,0x918f86);
  tag(-2.35,3.33,-5.4,5.85,.83,'MATH   Coffee & Donut','#361c2d','#ff9bcb');
  for(let x=-4;x<=0;x+=2){
   box(1.79,1.41,.14,x,2.05,-5.55,0x193d36);
   for(let j=0;j<5;j++)tag(x,2.57-j*.246,-5.47,1.67,.195,['Coffee','Tea','Bagel','Donut','Muffin'][(j+Math.abs(x))%5],'#193d36','#efebd6')
  }
  box(6.7,1,.91,-2, .5,-3.76,oak);
  box(6.9,.089,.99,-2,1.045,-3.76,cream);
  for(let j=0;j<3;j++){
   box(2.16,.04,.63,-1,1.13+j*.24,-3.71,metal);
   for(let i=-4;i<=4;i++)k.add(new T.TorusGeometry(.067,.033,7,16),[0xb96238,0xec9bb2,0x703d2d][(i+4+j)%3],-1+.223*i,1.21+j*.24,-3.69,0,1.22)
  }
  guest(-2.33,-4.58,0);guest(-3.15,-2.7);guest(-3.57,-1.61);guest(-3.21,-.29);
  coffee(-2.53,-3.6,1.09);notes(.4,2.05,-5.78);
  tag(4.47,3.33,-5.47,4.84,.63,'MFCF    /    COMPUTER LAB');
  for(let x of [1.82,7.5])box(.38,4.98,6.84,x,2.5,-2.27,0x999791);
  for(let i=0;i<3;i++)for(let r=0;r<3;r++){
   let x=3.18+i*1.46,z=-4.33+r*2;
   table(x,z);chair(x,z+.616,1,(r+i)%3!==2);
   box(.06,.52,.07,x,1.021,z,metal);box(.83,.51,.085,x,1.26,z,metal);bulb(.77,.43,.016,x,1.26,z+.049,0x5a86a9);
   box(.43,.032,.167,x,.78,z+.259,metal)
  }
  for(let x=-8;x<9;x+=3){lamp(x,4.07,-2.45);lamp(x,4.07,2)}
  for(let x of [-6,1.34,7.5]){box(.18,4.94,.21,x,2.5,2.53,0xaa9f92);tag(x,2.39,2.71,.62,1.36,'π','#b73479')}
  wide=[1.37,2.54,1.93,.55,1.96,-3.86,72];near=[-.37,1.98,-1.74,-1.92,1.95,-4.13,69]
 }else if(id==='uwp'){
  wall(cream);sky(2.6,2.87,1.75,b+.133,.99);
  for(let i=0;i<6;i++){
   let x=-2.1+i*.715;
   box(.696,.96,.76,x,.48,-3.02,oak);box(.71,.05,.81,x,.98,-3.02,0xb4b0a2);box(.24,.027,.035,x,.79,-2.624,metal);
   if(i<5){box(.701,1.023,.45,x,2.27,-3.23,birch);box(.037,.21,.046,x+.251,1.94,-2.991,metal)}
  }
  box(1.16,2.33,.91,-3.17,1.16,-2.92,0xeae7da);box(1.172,.025,.93,-3.17,1.61,-2.92,metal);
  box(.046,.73,.062,-2.73,1.18,-2.43,metal);
  for(let i=0;i<4;i++)box(.19,.23,.032,-3.49+i*.19,1.81+.16*Math.cos(i*4),-2.45,hues[i],0,0,.22*i);
  box(.78,.98,.84,-.68,.49,-2.97,cream);box(.657,.52,.043,-.68,.45,-2.545,metal);
  for(let j=0;j<4;j++)k.cyl(.128,.042,-.86+j%2*.35,1.019,-3.17+Math.floor(j/2)*.36,metal,16);
  k.cyl(.162,.222,-.86,1.14,-2.8,scarlet,20);
  table(.56,.028,2.3,1.21);chair(.136,.89);chair(1.09,-.86,-1);
  for(let i=0;i<2;i++){k.cyl(.19,.03,.22+i*.79,.78,.04,cream,24);k.cyl(.127,.048,.22+i*.79,.82,.04,i?green:scarlet,16);coffee(.48+i*.773,.32)}
  lamp(.57,2.28,0);plant(3.21,-2.15);carton(-2.41,.59);guest(-1.61,-2);
  box(1.02,.48,2.9,3.37,.24,1.24,0x4d6871);box(.31,.87,2.9,3.76,.54,1.24,0x455a67);
  wide=[-1.19,1.99,4.14,.19,1.21,-.89,65];near=[-2.79,1.58,1.62,.46,1.01,-.97,65]
 }else{
  wall(cream);sky(.2,3.22,2.1,b+.14,.87);
  box(1.48,.54,2.42,-1.06,.27,-1.58,oak);box(1.48,.27,2.44,-1.06,.661,-1.58,cream);
  box(1.54,.136,1.74,-1.06,.832,-1.25,0x637384);
  for(let j=0;j<12;j++){
   box(1.542,.008,.039,-1.06,.902,-2.06+j*.142,0xc5c6c6);
   box(.026,.01,1.74,-1.79+.133*j,.905,-1.25,0x324358)
  }
  box(1.13,.226,.54,-1.04,.913,-2.41,0xf9f0dd,0,.17);
  table(1.41,-2.28,1.924,1.104);if(alumni!=="dawn")laptop(1.19,-2.14);coffee(1.73,-2.13);chair(1.17,-1.46,1,false,0x374952);
  for(const x of [1.97,3.44])box(.084,2.21,.388,x,1.11,-3.13,oak);
  for(let j=0;j<4;j++){box(1.52,.058,.396,2.69,1+j*.39,-3.13,birch);books(2.68,1.04+j*.39,-3.11,1.28)}
  notes(-2.84,1.81,-2.06);lamp(0,2.94,-.64);
  box(1.45,2.56,1,-2.98,1.28,-2.78,oak);box(1.31,2.31,.2,-2.98,1.28,-2.23,birch);
  box(.038,2.3,.038,-2.98,1.28,-2.12,metal);
  carton(-1.67,.35);carton(-2.46,.42);carton(-2.34,.48,.54);plant(2.61,-1);
  if(!alumni){guest(2.19,.52,2.34);guest(3.08,-.17,-.78)}else guest(4,15,0);
  flat(.17,.019,1.01,2.14,1.44,(c,W,H)=>{c.fillStyle='#9a4142';c.fillRect(0,0,W,H);c.strokeStyle='#e5ab74';c.lineWidth=14;c.strokeRect(32,32,W-64,H-64)});
  wide=[-.46,1.96,3.69,.06,1.12,-1.66,65];near=[1.86,1.45,.29,.75,1.23,-2.31,64]
 }
 const p=cast(scene,people.length,243,.25,'high');finish();
 return (t,_,u)=>{
  people.forEach(([x,y,z,face,sit],i)=>p.put(i,x,y,z,face+.15*Math.sin(i+t*.89),t+i,.032,sit,.95+.046*Math.sin(i*8)));
  p.commit();return wide.map((v,i)=>v+(near[i]-v)*u)
 }
}


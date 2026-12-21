import {seat} from './detail/classmates.js';
import {optics} from './optics.js';
import {finishSurface,glints,pool,motes} from './lightcraft.js';
import {msg,EN} from './locale.js';
// SE 1B, winter 2020. An imagined lecture with the Tuesday timetable.
// Independent scene. No Life instance, network requests, analytics or storage.
import {furniture,rows,seatCount,documentCamera,cube} from './furniture.js';
import * as T from 'three';
import {Kit, sign} from './detail/kit.js';
import {People,randomLook} from './detail/people.js';
import {mulberry32} from './util.js';
const pi=Math.PI, r=mulberry32(1085);
const black=0x182131, steel=0x87898b,wood=0xc38956,pink=0xff4e96;
const world=new T.Scene(), scene=new T.Group(),door=new T.Group();
world.add(scene,door);
const move=(o,x,y,z,group=scene)=>{o.position.set(x,y,z);group.add(o);return o};
function panel(w,h,x,y,z,bg,draw,px=240,group=scene,lit=true){
 return move(sign(w,h,[],{bg,draw,lit,px}),x,y,z,group);
}
function text(c,s,x,y,size,col='#fff',font='bold 1px Arial',align='left'){
 c.font=font.replace('1px',size+'px');c.textAlign=align;c.fillStyle=col;c.fillText(s,x,y)
}
const line=(c,a,b,x,y,col='#1a2d45',d=3)=>{c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.strokeStyle=col;c.lineWidth=d;c.stroke()};
function tie(k,x,y,z,s){
 k.frame=new T.Matrix4().makeScale(s,s,s).setPosition(x,y,z);
 for(const [a,b,w,h,col] of [[.22,.14,0,.16,0xe72f7b],[.125,.235,.18,.77,pink],[.235,.002,.95,.19,0xf33483]]){
   const geo=new T.CylinderGeometry(a/Math.SQRT2,b/Math.SQRT2,h,4).rotateY(pi/4).scale(1,1,.24);
   k.add(geo,col,0,-w-h/2,0)
 }
 k.frame=null;
}
function built(k,group,lit=false){
 const mesh=k.mesh(lit?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),!lit);
 if(!lit)finishSurface(mesh.material,'desk');
 group.add(mesh);return mesh
}
function entry(){
 const k=new Kit();
 for(let i=-12;i<=12;i++)for(let j=0;j<15;j++){
   const n=174+Math.round(17*r());
   k.box(.394,.194,.14,i*.4+(j%2)*.2,j*.2+.1,-.09-r()*.006,n*65536+(n-4)*256+n-12)
 }
 k.box(8,3,.08,0,1.5,-.15,0x746857);
 k.box(1.35,2.49,.17,1.07,1.245,.05,0x293032);
 k.box(1.24,2.43,.15,1.07,1.215,.07,0x834528);
 for(let i=0;i<155;i++)k.box(.001+r()*.005,.3+r(),.003,.46+r()*1.2,.53+r()*1.42,.146,i%2?0x965839:0x743a23);
 k.box(.335,1.55,.05,.78,1.29,.16,steel);
 k.box(.28,1.495,.05,.78,1.29,.17,0x253340);
 for(let i=0;i<9;i++)k.box(.24,.035,.01,.78,1.02+.093*i,.20,0x9e9691);
 k.box(.13,.5,.03,.55,1.02,.16,steel);
 k.bar(.57,1,.17,.57,1,.255,.04,steel,true);k.bar(.57,1,.255,.73,1,.255,.04,steel,true);
 k.box(.71,.41,.043,-.087,1.57,.021,black);
 panel(.7,.395,-.087,1.57,.044,'#141c27',(c,w,h)=>{
  c.fillStyle='#ef4889';c.fillRect(0,0,18,h);
  text(c,'MC',51,66,41);text(c,'1085',43,198,150);text(c,'Mathematics & Computer',53,243,24,'#e6d6c9')
 },680,door);
 tie(k,.174,1.683,.093,.22);
 k.box(.016,.016,.025,.174,1.686,.11,0xffcb53);
 panel(.38,.41,-.10,1.08,.009,'#fff3d9',(c,w,h)=>{
  text(c,'SE  1B',21,52,34,'#222633');text(c,'W20',239,51,26,'#8a394b');
  line(c,20,69,w-20,69,'#211c1c');
  ['TUE    09:30    CS 138','THU   09:30    CS 138','LEC    001'].forEach((s,i)=>text(c,s,20,113+i*53,21,'#202023'));
  text(c,'MC 1085',20,322,21,'#242122')
 },900,door,false);
 for(let x of [-.23,.03])k.box(.057,.029,.005,x,1.282,.015,0xffe69e,.04,0,.13);
 built(k,door);
 move(new T.PointLight(0xffe1bb,4.7,3.5),-.65,2.36,.76,door)
}
function whiteboard(c,w,h,part,answer){
 const font='1px "Chalkboard SE","Comic Sans MS",sans-serif',q=mulberry32(71);
 const gold='#15468a',rose='#bf2f48';
 c.save();
 const light=c.createLinearGradient(0,0,0,h);
 light.addColorStop(0,'#bbbcb5');light.addColorStop(.08,'#ecece4');
 light.addColorStop(.4,'#f2f2e9');light.addColorStop(1,'#d5d8d3');
 c.fillStyle=light;c.fillRect(0,0,w,h);
 for(let i=0;i<3;i++){
   const x=w*(.19+.31*i);
   const refl=c.createRadialGradient(x,116,4,x,116,146);
   refl.addColorStop(0,'rgba(255,255,255,.42)');refl.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=refl;c.fillRect(x-150,0,300,300)
 }
 c.restore();
 c.lineJoin='round';c.lineCap='round';
 for(let i=0;i<960;i++)line(c,q()*w,q()*h,q()*w,q()*h,'rgba(131,151,181,.0013)',4+q()*29);
 const write=(s,x,y,n,col='#172736')=>text(c,s,x,y,n,col,font);
 if(part===0){
   write('CS 138',52,99,78);write('Linked lists',58,183,56,gold);
   line(c,57,204,394,198,rose,4);
   write('struct Node {',60,293,43);write('int data;',122,357,44);
   write('Node *next;',122,422,43);write('};',58,490,48);
 }else if(part===1){
   write('Insert  2  after  p',65,86,60);
   const arrow=(a,b,x,y,col)=>{line(c,a,b,x,y,col,5);const A=Math.atan2(y-b,x-a);for(let f of [-.46,.46])line(c,x,y,x-21*Math.cos(A+f),y-21*Math.sin(A+f),col,4)};
   function node(n,x,y,col){
     c.strokeStyle=col;c.lineWidth=4;c.strokeRect(x,y,147,89);
     line(c,x+77,y,x+77,y+89,col,4);write(n,x+23,y+63,52,col);
   }
   write('p',53,229,46);arrow(101,215,178,215);
   node('1',189,168,'#1a2d45');node('3',653,168,'#1a2d45');
   if(answer<2)arrow(300,215,642,215);
   arrow(761,215,860,215);write('nullptr',868,226,36);
   node('2',421,346,rose);write('n',357,412,41,rose);
   if(answer){arrow(529,390,672,271,gold);if(answer===2)arrow(296,215,447,340,rose)}
   else write('?',597,411,68,gold);
   write(answer?('n → next = p → next;'+(answer===2?'    p → next = n;':'')):'Which link changes first?',87,524,44,gold)
 }else{
   write('09 : 30',60,96,55,gold);write('Tue  /  Thu',54,151,34);
   write('Time complexity',55,258,47);
   write('find ( x )      O( n )',59,352,40);
   write('insert after p',62,434,38);write('O( 1 )',293,513,49,rose)
 }
 for(let i=0;i<34000;i++){c.fillStyle=i%3?'#212d2c0a':'#c7cce105';c.fillRect(q()*w,q()*h,q()*3,q()*4)}
}
const answers=[];
function boards(k,lit){
 for(const [i,x,w] of [[0,-3.75,3],[1,0,4.44],[2,3.75,3]]){
   k.box(w+.09,2.59,.085,x,2,-5.88,steel);
   for(let j=0;j<=(i===1?2:0);j++){
     const board=panel(w,2.46,x,2,-5.832,'#faf9ed',(c,w,h)=>whiteboard(c,w,h,i,j));
     if(i===1)answers.push(board);
   }
   k.box(w+.06,.039,.15,x,.742,-5.777,0x898d8b);
   k.box(w+.06,.016,.012,x,.767,-5.7,0xc2c5c3);
   for(let j=0;j<4;j++){
     const X=x-.89+.208*j;
     k.cyl(.019,.156,X,.784,-5.75,0xfcfaf1,12,0,pi/2);
     k.cyl(.021,.052,X+.071,.784,-5.75,[0x232336,0xce3146,0x144389,0x12644f][j],12,0,pi/2)
   }
   k.box(.185,.055,.081,x+.73,.792,-5.759,0x25272b);
   k.box(.185,.017,.081,x+.73,.768,-5.759,0x565764);
 }
 // Rolled projection screen. No fictional electronic room-name banner.
 k.box(5.66,.208,.235,0,3.735,-5.68,0x969797);
 k.box(5.62,.075,.076,0,3.618,-5.618,0x272c30);
 k.box(5.42,.106,.025,0,3.53,-5.618,0xe4e0db);
 k.cyl(.034,5.6,0,3.45,-5.619,black,16,0,pi/2);
 for(const s of [-1,1]){
   k.box(.34,.601,.238,s*5.043,3.881,-5.71,black);
   for(let j=0;j<20;j++)k.box(.28,.009,.012,s*5.043,3.631+j*.026,-5.585,0x515353);
 }
 // analog clock
 k.cyl(.378,.08,3.72,4.12,-5.8,black,48,pi/2);
 panel(.7,.7,3.72,4.12,-5.753,'#f9eada',(c,w,h)=>{
   c.translate(w/2,h/2);for(let i=0;i<60;i++){line(c,0,-146,0,i%5?-138:-122,'#1f2835',i%5?2:6);c.rotate(pi/30)}
   line(c,0,0,-81,-22,'#232629',11);line(c,0,0,0,115,'#1f242b',8);line(c,0,0,63,-101,'#f24743',4)
 },460).material.map.wrapS=T.ClampToEdgeWrapping;
 scene.children.at(-1).geometry=new T.CircleGeometry(.35,64);
 k.box(1.41,1.17,.67,-2.5,.585,-4.06,0x373942);
 k.box(1.6,.085,.72,-2.5,1.19,-4.06,0x9c968b);
 documentCamera(k);
 panel(1.09,.348,-2.5,.81,-3.68,'#211f27',(c,w,h)=>{text(c,'WATERLOO',24,62,37)});
 tie(k,-2.06,1.21,-3.62,.76);
 k.box(.56,.345,.045,-2.83,1.43,-4,black,0,.24);
 k.bar(-3.18,1.21,-4,-3.18,1.55,-4.15,.019,black,true);
 k.bar(-3.18,1.55,-4.15,-3.18,1.58,-4.26,.04,black,true)
}
const people=new People(seatCount+1,{value:.03},null,'lecture'), students=[],pair=[];
let swivels;
const demo=[];
function laptop(k,x,y,z,hero){
 k.box(.345,.014,.231,x,y+.008,z,0x707b88);
 k.box(.324,.007,.117,x,y+.017,z-.028,black);
 if(hero)for(let a=-6;a<=6;a++)for(let j=0;j<5;j++)
 k.box(.02,.003,.016,x+a*.024,y+.022,z-.074+j*.022,0x4a515b);
 if(hero){
   const keys=panel(.312,.111,x,y+.024,z-.028,'#1e2431',(c,w,h)=>{
     const rows=['1234567890−+=','QWERTYUIOP[]\\','ASDFGHJKL;:↵ ','⇧ZXCVBNM,.?⇧ ','⌃⌥⌘        ◄►'];
     for(let i=0;i<13;i++)for(let j=0;j<5;j++){
       c.fillStyle='#373b48';c.fillRect(1+i*48,j*44+1,45,40);
       text(c,rows[j][i]||'',24+i*48,27+j*44,19,'#fff','1px Menlo','center')
     }
   },2000);keys.rotation.x=-pi/2;
 }
 k.box(.113,.001,.07,x,y+.016,z+.069,steel);
 k.box(.345,.23,.012,x,y+.119,z-.131,black,0,-.19);
 for(let n=0;n<=(hero?1:0);n++){
 const bright=!hero&&r()<.37;
 const o=panel(.326,.206,x,y+.119,z-.124,bright?'#bed6e5':'#112136',(c,w,h)=>{
  c.scale(w/640,h/400);
  c.fillStyle=bright?'#e8e6d7':'#20334c';c.fillRect(0,0,640,58);
  for(let i=0;i<3;i++){c.fillStyle=['#f86f73','#f9d469','#63c694'][i];c.beginPath();c.arc(28+i*25,29,7,0,2*pi);c.fill()}
  const fg=bright?'#2f4564':'#fcf3e1',font='1px Menlo';
  text(c,'CS 138   /   list.cc',127,39,24,fg,font);
  const lines=['void insertAfter(Node *p) {','  Node *n = new Node;','  n->data = 2;',n?'  n->next = p->next;':'  // what goes here?', '  p->next = n;', '}'];
  lines.forEach((s,i)=>text(c,s,29,111+i*45,31,bright?fg:['#95c9ff',fg,'#ffcf80',n?'#a4ffbc':'#ff9abd',fg,fg][i],font));
 },hero?2200:720);o.rotation.x=-.19;
 if(hero)demo.push(o)
 }
}
let animateDust,projector;
function room(){
 const k=new Kit(),lit=new Kit(),shell=new Kit();
 shell.box(17,.25,19,0,-.14,2.6,0x696366);
 shell.box(17,6.5,.2,0,3.25,-6.04,0xdfd8c5);
 shell.box(17,.18,19,0,6.35,2.65,0xbfbdad);
 for(let j=-6;j<=10;j++)shell.box(17,.026,.021,0,6.24,j,0x575762);
 for(let j=-8;j<=8;j++)shell.box(.021,.026,18,j,6.24,2.5,0x575762);
 for(let s of [-1,1]){
   shell.box(.1,6.35,17,8*s,3.15,2.53,0xcac1ac);
   for(let i=0;i<7;i++){
     const z=-4.22+i*2.47;
     shell.box(.28,6.23,.254,s*7.89,3.11,z,0xd7cdb8);
     shell.box(.074,.12,2.46,s*7.85,2.39,z+.96,0xa39d94);
   }
   shell.box(3,5.34,.05,s*6.74,2.716,-5.908,0xd6cbb9);
   shell.box(1.45,2.41,.12,s*6.65,1.2,-5.76,black);
   shell.box(1.31,2.3,.1,s*6.65,1.15,-5.66,0x804635);
   shell.box(.24,1.1,.05,s*6.24,1.49,-5.56,0x273543);
   panel(.66,.24,s*6.65,2.71,-5.62,'#157249',(c,w,h)=>text(c,'EXIT',23,46,44));
 }
 for(let x of [-6,-2,2,6])for(let j=0;j<5;j++){
   let z=j*3.4-3.7;
   k.box(2.94,.125,.49,x,5.92,z,0xaaa89f);
   for(let n=-9;n<=9;n++)k.box(.022,.06,.44,x+.15*n,5.843,z,0xb5b1a7);
   for(let e of [-1,1]){
     k.box(.012,.4,.012,x+e*1.12,6.1,z,black);
     lit.box(2.85,.031,.17,x,5.85,z+e*.11,0xfffdf3);
   }
 }
 // Reverse angles from the desks look into the rear acoustic wall.
 shell.box(16.11,6.31,.19,0,3.14,10.77,0xbdb6a8);
 for(let i=-6;i<=6;i++){
   const x=i*1.197;
   shell.box(1.166,3.2,.102,x,4.38,10.62,i%2?0x958676:0xa59785);
   for(let h=-4;h<=4;h++)shell.box(.034,3.2,.035,x+.122*h,4.38,10.555,0xcdbba3);
   if(i%3===0){
     lit.box(.95,.082,.12,x,5.02,10.45,0xffe9af);
     pool(scene,x,4.89,10.42,2.15,3.22,0xffcb7b,.29,pi,true);
   }
 }
 for(const a of [-1,1]){
   shell.box(1.36,2.25,.201,a*5.87,3.22,10.42,black);
   shell.box(1.26,2.18,.21,a*5.87,3.22,10.39,0x824537);
   shell.box(.24,1.13,.091,a*5.6,3.52,10.23,0x334353);
   lit.box(.58,.23,.066,a*5.87,4.67,10.38,0x4cd499);
 }
 boards(k,lit);
 k.cyl(.048,.91,0,5.8,-.1,black);
 k.box(.72,.22,.52,0,5.24,-.1,0xe2dac5);
 for(let j=0;j<8;j++)k.box(.021,.13,.04,.31-.034*j,5.24,.152,0x31343b);
 // Lens assembly and bracket face the centre of the boards.
 k.cyl(.094,.13,-.194,5.245,-.404,black,28,pi/2);
 lit.cyl(.066,.014,-.194,5.245,-.476,0xd7faff,28,pi/2);
 lit.box(.029,.018,.019,-.243,5.27,.164,0x68fca4);
 projector=glints(scene,[[-.193,5.24,-.493]],0xbce7ff,1.28);
 const beam=new T.CylinderGeometry(.059,1.77,6.08,48,1,true);
 const shaft=new T.Mesh(beam,new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.58,.78,1.,.009+.063*pow(v.y,3.));}'
 }));
 shaft.position.set(-.096,3.67,-3.06);shaft.rotation.x=1.021;scene.add(shaft);
 animateDust=motes(scene,[-.1,3.56,-3.18],[3.15,2.15,4],540);
 pool(scene,0,2.13,-5.794,5.1,2.62,0xbbdeff,.11,0,true);
 for(const side of [-1,1]){
   for(let i=0;i<9;i++){
    const y=.217*i,z=-2.19+i*1.22;
    lit.box(.186,.026,.013,.671*side,y+.014,z-.071,0xffc870);
    if(i%2===0)pool(scene,side*.63,y+.014,z+.088,.62,.51,0xffab4d,.31)
   }
   for(let i=0;i<7;i++){
    const x=side*(1.33+i*.87);
    k.box(.75,.59,.165,x,5.19,-5.79,0xa39685);
    for(let j=0;j<11;j++)k.box(.73,.024,.041,x,4.958+j*.046,-5.704,0x565557)
   }
   k.bar(side*6.98,.86,-5.59,side*6.98,1.29,-5.59,.037,steel,true)
 }
 swivels=furniture(scene,k);
 for(let row=0;row<rows.length;row++){
   const y=row*.217,z=-1.64+row*1.22;
   shell.box(15.94,y+.04,1.22,0,y/2-.02,z-.03,0x45434a);
   for(let s of [-1,1]){
     const n=rows[row],pitch=.777,width=n*pitch,cx=s*(1.21+(n-1)*pitch/2);
     k.box(width,.048,.51,cx,y+.759,z-.434,0xccc5b6);
     k.box(width,.026,.014,cx,y+.757,z-.178,0xb2a99a);
     k.box(width-.024,.08,.058,cx,y+.66,z-.606,0x52514c);
     for(let b=1;b<n;b+=2)k.box(.003,.002,.507,s*(1.21+(b-.5)*pitch),y+.783,z-.434,0x887d70);
     shell.box(.763,.022,.052,.396*s,y+.001,z-.616,0x9e9b8f);
     for(let i=0;i<n;i++){
       const x=s*(1.21+i*pitch),hero=s===1&&row===4&&i===0,d=y+.785;
       swivels.place(x,y,z,s,hero);
       if(s===1&&row===4&&i===1){cube(k,x-.177,d,z-.392);continue}
       const featured=row===3&&s===1&&i<2;
       if(featured)pair.push(seat(scene,x,y,z,i===0,false));
       let active=null;
       if(!featured&&!hero&&(r()>.2||row===3&&i===0)){
          const id=students.length;
          const look=randomLook(r,.18);look.phone=false;
          look.bag=0;
          if(id%8===2)look.topCol='#de496b';
          if(id%11===6){ // headphones
            const ring=new T.TorusGeometry(.229,.018,7,26,pi);
            k.add(ring,black,x,y+1.227,z);
            for(const a of [-1,1])k.cyl(.085,.075,x+a*.212,y+1.221,z,black,16,0,pi/2)
          }
          people.wear(id,look);active=[x,y+.025,z,id,.982+r()*.056,row===2&&s===1&&i===0];students.push(active)
       }else if(!hero&&!featured)continue;
       const computer=featured||hero||r()<.61;
       if(active)active.push(computer);
       if(computer)laptop(k,x,d,z-.413,hero);
       else {
          k.box(.225,.018,.292,x,d+.012,z-.39,0xebe5d6,.13);
          k.box(.224,.01,.299,x,d+.005,z-.39,0x831828,.13);
          k.cyl(.007,.179,x+.067,d+.032,z-.42,0x253851,8,pi/2);
       }
       if(hero||(!featured&&r()<.19)){
         const X=x-.266,Z=z-.528;
         k.cyl(.039,.144,X,d+.072,Z,0xa12b23,18,0,0,.052);
         k.cyl(.056,.013,X,d+.151,Z,0xf9efd7,18);
         k.cyl(.05,.012,X,d+.16,Z,0xf9efd7,18);
         k.cyl(.046,.047,X,d+.081,Z,0xca9359,18,0,0,.048)
       }
       if(hero){
         k.box(.157,.009,.212,x+.277,d+.005,z-.367,0xe1326a,.075);
         const notes=panel(.149,.204,x+.277,d+.011,z-.367,'#fff3d7',(c,w,h)=>{
          text(c,'SE  1B',31,51,33,'#d34670');
          for(let i=0;i<7;i++)line(c,20,80+i*39,w-20,80+i*39,'#a9b8c7',1);
          text(c,'CS 138',19,112,27,'#283451');
          text(c,'p → 1 → 3',22,188,26,'#283451');
          text(c,'      ↳ 2 ?',20,227,26,'#e7538d')
         },1800);notes.rotation.order='YXZ';notes.rotation.set(-pi/2,.075,0);
         k.cyl(.005,.162,x+.339,d+.017,z-.365,0x223354,8,pi/2);
       }
     }
   }
 }
 people.wear(students.length,{...randomLook(r,0),top:0,topCol:'#b05434',bottom:0,hat:0,hair:0,glasses:true,phone:false});
 people.mesh.count=students.length+1;people.blob.visible=false;scene.add(people.mesh);
 built(k,scene);built(lit,scene,true);const m=built(shell,scene);m.castShadow=false;
 world.add(new T.HemisphereLight(0xb6cefa,0xb19783,.89));
 const light=move(new T.DirectionalLight(0xffe9d2,1.24),-5,11,-4);
 light.castShadow=true;light.shadow.mapSize.set(2048,2048);
 Object.assign(light.shadow.camera,{left:-10,right:10,top:11,bottom:-11,near:.1,far:35});
 light.shadow.normalBias=.008;light.shadow.bias=-.00015;light.shadow.radius=4;

  move(new T.PointLight(0xa6dafc,7.6,5),.15,3.07,-4.45);
  move(new T.PointLight(0xffba71,14,6.2),-3.1,3.17,2.64);
  move(new T.PointLight(0x8bcfff,.43,1.09),1.19,1.972,2.91);
 move(new T.PointLight(0xffe8c5,22,9),-2.8,3.74,-3.57);
 move(new T.PointLight(0xffedc5,16,8),4.9,4,-3.9);
 move(new T.PointLight(0x8ac1ff,43,10),3,4.94,4);
 move(new T.PointLight(0xffdaa5,2.32,2.82),1.42,2.86,1.1);
 move(new T.PointLight(0xffcc8b,2.81,2),1.05,2.73,2.89);
}
const shots=[
 [[-.76,1.66,1.48],[.025,1.42,.05],[.034,1.48,1.21],[-.049,1.415,.04],48,.021],
 [[-1.54,4.47,7.72],[0,1.71,-5],[.47,3.55,5.12],[0,1.68,-5],56,.0016],
 [[-3.2,2.7,-.5],[-.96,1.99,-5.19],[-1.55,2.01,-1.01],[-.38,2.09,-5.61],47,.0035],
 [[1.035,2.178,3.45],[1.241,1.767,2.69],[1.317,1.963,3.22],[1.217,1.769,2.725],51,.013],
 [[.39,2.33,2.42],[0,2.01,-5.45],[-.31,2.21,.59],[.15,1.96,-5.81],50,.0027],
 [[-5.5,4.8,1.97],[.3,1.42,2.43],[-4.64,3.56,4.73],[1,1.38,2.71],57,.002],
 [[.016,2.018,3.82],[1.36,1.535,3.046],[.304,2.18,3.94],[1.456,1.56,3.004],53,.004],
 [[.745,2.312,.336],[1.493,1.776,1.957],[1.145,2.112,.449],[1.571,1.786,1.963],61,.006]
];
export function start(canvas,params){
 const record=params.has('record');
 document.querySelectorAll('body > :not(canvas):not(script)').forEach(e=>e.hidden=true);
 document.getElementById('loading')?.remove();document.getElementById('hud')?.remove();
 entry();room();
 const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:record});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const cam=new T.PerspectiveCamera(44,1,.04,40),draw=optics(renderer,cam,record,world);
 function resize(){
   renderer.setPixelRatio(record?1:Math.min(devicePixelRatio,1.65,1580/Math.max(innerHeight,innerWidth)));
   renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight
 }
 resize();addEventListener('resize',resize);
 const at=new T.Vector3(),end=new T.Vector3();
 let offset=0,tilt=0;
 function show(i,t,solved=false,time=t*3,phase=time){
   scene.visible=i!==0;door.visible=!scene.visible;
   const [a,b,c,d,fov,ap]=shots[i];
   cam.position.fromArray(a).lerp(end.fromArray(c),t);
   at.fromArray(b).lerp(end.fromArray(d),t);
   cam.fov=2*Math.atan(Math.tan(fov*pi/360)*Math.min(1.67,Math.max(.735,.8/cam.aspect)))*180/pi;
   cam.updateProjectionMatrix();
   if(i===0&&cam.aspect<.67)cam.position.z+=.19;
   if(i===0&&cam.aspect>1)cam.position.z+=.18;
   if(i===3&&cam.aspect>1){cam.position.z+=.065;at.y-=.061}
   const dist=at.distanceTo(cam.position);
   at.x+=offset*dist;at.y+=tilt*dist;
   cam.lookAt(at);
   swivels.swing(i===6?time:3);
   demo.forEach((m,j)=>m.visible=j===+solved);
   answers.forEach((m,j)=>m.visible=j===(solved?(phase<.59?1:2):0));
   pair.forEach(animate=>animate(time));
   for(const [x,y,z,id,scale,near,computer]of students){
     if(near&&i===7){people.hide(id);continue}
     const rhythm=time*(.61+.13*(id%5))+id*3.74;
     const up=Math.pow(.5+.5*Math.sin(rhythm*.82),2);
     const distracted=id%9===0?.42*Math.sin(rhythm):.058*Math.sin(rhythm);
     people.gesture(id,distracted,.178-.227*up,(computer?1:-1)*(1-up));
     people.put(id,x,y,z,pi+.055*Math.sin(1.26*time+id)+.038*x,time*(.84+.071*(id%6))+id,.045,1,scale);
   }
   animateDust(time);
   projector.material.opacity=.69+.06*Math.sin(time*3.4);
   people.gesture(students.length,.36*Math.cos(time),.03,1,.53+.42*Math.cos(time*2.4));
   people.put(students.length,1.887+.53*Math.cos(time*1.38),.01,-4.7,-.78+Math.sin(time*1.86)*1.04,5*time,.27*Math.abs(Math.sin(time*1.38)),0,1.04);
   people.commit();draw(dist,record?ap:ap*.36)
 }
 show(0,.1);
 if(record){window.__memory=show;window.__roomCapacity=seatCount;return}
 const hud=document.createElement('div');
 hud.innerHTML=`<style>
 #classroom{position:fixed;bottom:max(19px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:grid;justify-items:center;gap:9px;font:14px system-ui;width:min(95vw,570px);color:white;z-index:30}
 #classroom nav,#classroom aside{padding:5px;background:#13171de8;border:1px solid #ffffff36;border-radius:18px;box-shadow:0 6px 24px #0004;backdrop-filter:blur(16px)}
 #classroom button,#classroom a{border:none;display:inline-block;text-decoration:none;font:600 clamp(12px,3.3vw,15px) system-ui;color:white;background:none;padding:12px clamp(8px,2vw,17px);cursor:pointer;border-radius:13px;min-height:44px}
 #classroom [aria-pressed=true]{background:#ffb7ce;color:#351324}
 #classroom aside{padding:12px;text-align:center;line-height:1.7}#classroom aside button{font:14px Menlo;background:#ffffff14;margin:5px 2px}#classroom aside[hidden]{display:none}
 @media (max-height:500px) and (orientation:landscape){
 #classroom{width:98vw;bottom:6px;display:flex;justify-content:space-between;align-items:end}
 #classroom nav{margin-left:auto}
 #classroom aside{max-width:44vw;font-size:12px;padding:3px}
 #classroom aside button{font-size:11px;padding:4px}
 }
 @media(max-width:410px){#classroom nav{display:flex;justify-content:space-evenly;width:100%}#classroom nav>*{padding:12px 3px!important;min-width:38px}}
 @media(max-height:500px) and (orientation:landscape){#classroom nav>*{padding:12px 4px!important}}
 html:lang(en) #classroom nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));width:min(94vw,460px);gap:2px}
 html:lang(en) #classroom nav>*{display:grid;place-items:center;padding:6px 1px!important;font-size:clamp(11px,3.1vw,14px)}
 html:lang(en) #classroom nav a{grid-column:span 1}
 @media(min-width:670px){html:lang(en) #classroom nav{width:auto;grid-template-columns:repeat(8,auto)}html:lang(en) #classroom nav>*{padding:6px 8px!important}html:lang(en) #classroom nav a{grid-column:auto}}
 @media(max-width:620px){#classroom nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));width:94vw;gap:2px}}
 #c{touch-action:none}
 </style><aside hidden></aside><nav><button>1085</button><button>${msg("后排")}</button><button>${msg("侧排")}</button><button>${msg("转椅")}</button><button>${msg("电脑")}</button><button>${msg("白板")}</button><button>${EN?'Classmates':'同桌'}</button><a href="/">${msg("校园 ↗")}</a></nav>`;
 hud.id='classroom';document.body.append(hud);
 const bar=hud.querySelector('nav'),box=hud.querySelector('aside');
 let shot=0,begin=performance.now(),solved=false;
 function change(i){
   shot=i;begin=performance.now();offset=tilt=0;
   [...bar.querySelectorAll('button')].forEach((b,n)=>b.setAttribute('aria-pressed',String([0,1,5,6,3,4,7][n]===i)));
   box.hidden=i!==3;
   if(i===3){
     box.innerHTML=`${msg("把 2 插进 1 和 3 之间。先写哪句？")}<br><button>p→next = n</button><button>n→next = p→next</button>`;
     const [a,b]=box.querySelectorAll('button');
     a.onclick=()=>{box.firstChild.nodeValue=msg("这样会丢掉通往 3 的指针，再试一次。")};
     b.onclick=()=>{solved=true;change(4);box.hidden=false;box.innerHTML=`${msg("先让 2 指向 3，再让 1 指向 2。")}<button>${msg("再做一次")}</button>`;box.querySelector('button').onclick=()=>{solved=false;change(3)}}
   }
 }
 [...bar.querySelectorAll('button')].forEach((b,n)=>b.onclick=()=>{if(n===4)solved=false;change([0,1,5,6,3,4,7][n])});
 change(params.get('view')==='classmates'?7:params.get('view')==='lecture'?1:0);
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
   if(canvas.hasPointerCapture(e.pointerId)){
    const limit=v=>Math.max(-.35,Math.min(.35,v));offset=limit(offset-e.movementX/innerWidth);tilt=limit(tilt+e.movementY/innerHeight)
   }
 };
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 renderer.setAnimationLoop(t=>{
  const elapsed=(t-begin)/1000;
  show(shot,reduced?.55:.5-.45*Math.cos(elapsed*.42),solved,reduced?3:shot===6||shot===7?elapsed:t/1000,reduced?2:elapsed)
 })
}

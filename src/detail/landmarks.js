import * as THREE from 'three';
import {Kit,sign} from './kit.js';
import {grain} from './props.js';
import {mulberry32} from '../util.js';

export const landmarks = new Set(['LIB','QNC']);
const dark=0x222830, silver=0x9da6ac, chalk=0xd9d5c9;
const PI=Math.PI;
const frame=(angle,x=0,y=0,z=0)=>new THREE.Matrix4().makeRotationY(angle).setPosition(x,y,z);

// The coordinate frames and setbacks follow the building parts in campus.json.
// Facade modules, equipment and landscaping are illustrative.
export function buildLandmarks(scene, clip){
 const group=new THREE.Group(), surfaces=[];
 group.name='Dana Porter & Quantum-Nano';scene.add(group);
 const night={value:0};
 const wall=grain(new THREE.MeshStandardMaterial({vertexColors:true,clippingPlanes:clip,roughness:.82}),1.45,.057,3.3);
 const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.34,clippingPlanes:clip});
 const glass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.21,metalness:.38,clippingPlanes:clip});
 // Cool reflected sky in daylight, pools of warm interior light as the campus goes dark.
 glass.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal=position;');
   s.uniforms.night=night;
   s.fragmentShader='varying vec3 vLocal; uniform float night;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float lightLevel = max(0.,vColor.r - .33);
     vec3 reflected = vec3(.105,.20,.29) * (.44+.56*vColor.r);
     diffuseColor.rgb=mix(reflected,vColor.rgb*.10,night);
     float silverPane=step(.54,vColor.b)*step(vColor.r,.445);
     float lightBand = smoothstep(.08, .86, fract((vLocal.y-.93)/3.58));
     float sky = smoothstep(7., 33., vLocal.y);
     float strength = (.47+.55*lightBand)*1.69;
     vec3 pearl=vec3(.245,.345,.50)*(.68+.4*vColor.b)*(.24+.76*sky);
     diffuseColor.rgb=mix(diffuseColor.rgb,pearl,silverPane);
     totalEmissiveRadiance+=vColor.rgb*lightLevel*night*strength + pearl*silverPane*(.25+.34*night);
     totalEmissiveRadiance+=vec3(.022,.031,.058)*(.5+sky);
   
   `);
 };
 const lamp=new THREE.MeshBasicMaterial({vertexColors:true,clippingPlanes:clip});
 for(const [fn,x,z,angle] of [[porter,180.72,113.31,.455],[quantum,30.3,-55.8,.46365]]){
   const root=new THREE.Group(),k=new Kit(),m=new Kit(),g=new Kit(),l=new Kit();
   root.position.set(x,0,z);root.rotation.y=angle;group.add(root);
   fn({root,k,m,g,l,rotate(a,x,y,z){k.frame=m.frame=g.frame=l.frame=frame(a,x,y,z)}});
   const shell=k.mesh(wall);
   const panes=g.mesh(glass,false);panes.receiveShadow=true;
   root.add(shell,m.mesh(metal),panes,l.mesh(lamp,false));
   surfaces.push(shell);
 }
 return {group,surfaces,setNight(n){night.value=n;lamp.color.setScalar(.48+2.1*n)}}
}
function label(root,name,x,y,z,w,h){
 const s=sign(w,h,[{t:name,size:.78,weight:600}],{lit:true,px:96,bg:'#151b22',fg:'#fff5dc'});
 s.position.set(x,y,z);root.add(s)
}
function equipment(k,m,x,y,z,n){
 for(let i=0;i<n;i++){
   const X=x+i*3.12;
   k.box(2.97,1.47,4.28,X,y+.735,z,0x777978);
   m.box(3.02,.1,4.32,X,y+1.48,z,silver);
   for(let j of [-1,1]){
     k.cyl(.879,.12,X,y+1.55,z+j,0x262930,18);
     m.cyl(.28,.16,X,y+1.59,z+j,0x747779,12);
     for(let h=-2;h<=2;h++)m.box(1.42,.038,.053,X,y+1.67,z+j+h*.24,silver)
   }
 }
}
function porter({root,k,m,g,l,rotate}){
 const rand=mulberry32(199);
 // The tower rises clear of a wider podium on a dark recessed collar.
 k.box(40.4,4.24,40.4,0,2.12,0,0x484444);
 k.box(49.3,.48,49.3,0,7.95,0,0x706e68);
 k.box(48.1,4.81,48.1,0,10.55,0,0x625f58);
 k.box(49.6,.62,49.6,0,13.06,0,0x656461);
 k.box(28.38,3.07,28.38,0,14.52,0,0x414143);
 k.box(32.1,25.12,32.1,0,28.56,0,0x474846);
 k.box(32.97,.27,32.97,0,41.07,0,0xbab6ac);
 k.box(31.94,.1,31.94,0,41.24,0,0x8b8a81);
 k.box(9.1,2.08,6.86,-1,42.24,-2.9,0x888882);
 k.box(9.46,.12,7.17,-1,43.34,-2.9,0xa9a9a2);
 equipment(k,m,-4,41.27,4,3);
 for(let face=0;face<4;face++){
   rotate(face*PI/2);
   m.box(32.94,.22,.39,0,40.71,16.41,dark);
   l.box(32.72,.093,.051,0,40.86,16.52,0xfacc83);
   for(const x of [-13,-6.5,0,6.5,13]){
     m.box(.62,.36,.81,x,15.91,16.54,dark);
     l.box(.51,.11,.62,x,15.77,16.61,0xffcc81)
   }
   // Narrow recessed glazing between precast white panels. The stepped edges
   // cast a real shadow on both reveals, including in grazing sunlight.
   const pitch=33/24;
   for(let i=0;i<24;i++){
     const x=(i-11.5)*pitch;
     k.box(.875,25.1,.331,x-.16,28.52,16.28,rand()<.6?0xe6e3da:0xdad8d1);
     k.box(.097,25.1,.208,x+.303,28.52,16.24,0xbab8ad);
     for(let j=0;j<7;j++){
       const y=16+j*3.58;
       k.box(.564,1.21,.342,x+.503,y+.608,16.286,chalk);
       const lit=rand()<.58;
       g.box(.485,2.36,.055,x+.49,y+2.39,16.275,lit?(rand()<.65?0xffcf88:0xe6eff4):0x385167);
       if(lit&&rand()<.36)k.box(.461,.55+rand()*.45,.034,x+.49,y+2.974,16.331,0x9c9785);
     }
   }
   for(let j=0;j<7;j++)m.box(33,.039,.024,0,16.012+j*3.58,16.447,0x6b6966);
   m.box(33,.119,.22,0,41.23,16.42,0xdcdad3);
   for(let i=-9;i<=9;i++){
     const x=i*2.576;
     m.box(.109,4.75,.48,x-1.25,10.54,24.38,0x434745);
     k.box(1.687,4.22,.15,x-.27,10.5,24.241,rand()<.5?0xc7c7bc:0xb9b8b2);
     g.box(.74,4.39,.065,x+.892,10.51,24.19,rand()<.71?0xffce86:0x426076);
   }
   for(let n=0;n<6;n++)k.box(.063,.033,8,(n-2.5)*7.54,13.39,20.5,0x414449);
   for(let i=-10;i<=10;i++){
     g.box(1.88,3.81,.093,i*1.92,5.97,20.262,rand()<.83?0xffc47a:0x59708a);
     m.box(.068,3.91,.17,i*1.92+.931,5.94,20.31,0x393630);
   }
   for(let i=-3;i<=3;i++){
     const x=i*7.12;
     if(face!==0||i!==0){
       // Inverted, flared concrete piers.
       k.cyl(.55,4.71,x,2.366,22.66,0xb9b5ac,12,0,0,.72);
       k.cyl(.72,1.46,x,5.44,22.66,0xb9b5ac,12,0,0,1.11);
       k.cyl(1.11,1.59,x,6.95,22.66,0xcac5b8,12,0,0,2.18);
     }
     l.box(2.74,.072,.21,x,7.66,21.03,0xffdeb0);
   }
   for(let j=0;j<6;j++)m.box(28.8,.112,.17,0,13.53+j*.4,14.22,0x69717b)
 }
 rotate(0);
 // Entrance set back under the overhang. OSM's two main entrance points are on +Z.
 k.box(33.3,1.33,7.8,0,.65,23.3,0xa6a39b);
 k.box(13,3.47,5.75,0,2.01,21.73,0x2c3237);
 m.box(14,.24,5.88,0,5.97,22.98,0x333639);
 label(root,'Dana Porter Library',0,5.295,25.09,10.4,1.12);
 for(let j=0;j<8;j++){
   let x=(j-3.5)*1.33;
   g.box(1.293,3.19,.128,x,2.985,24.79,j%3===0?0xc9b590:0xffc57a);
   m.box(.065,3.31,.21,x-.661,2.985,24.904,dark);
   m.box(1.31,.057,.12,x,2.49,24.97,0x514844);
   m.box(.036,.601,.087,x+(j%2?-.41:.41),2.49,25.032,silver);
 }
 k.box(22.54,.051,8.24,0,.029,33.89,0xa9a69f);
 for(let i=0;i<8;i++)k.slab(23,(8-i)*.166,.385,0,0,27.31+i*.38,0xbeb8ac);
 for(let j=0;j<8;j++){
   const x=(j-3.5)*1.33;
   m.box(1.29,.164,.057,x,3.873,24.937,0x433f3d);
   m.box(.089,.6,.047,x-.38,3.41,24.907,dark);
   m.box(.57,.345,.031,x+.11,3.11,24.921,0x949a93);
 }
 for(let i=0;i<11;i++)m.box(.033,.01,8.22,(i-5)*1.98,.057,33.89,0x74736b);
 for(let j=0;j<4;j++)m.box(22.5,.01,.037,0,.057,30.3+j*2,0x777670);
 for(const s of [-1,1]){
   grove(k,m,l,rand,s*19.8,28.32,s);
   for(let x of [2,10]){
     m.bar(x*s,2.325,26.7,x*s,1.088,30.29,.064,silver,true);
     for(let j=0;j<=3;j++)m.cyl(.036,1,x*s,1.813-j*.41,26.7+j*1.19,silver,8);
   }
   k.box(3.8,.155,14.8,s*14.35,.639,34.46,0xadaaa6,0,.089);
   for(let j of [-1,1]){
     const X=s*14.35+j*1.83;
     m.bar(X,2.37,27.1,X,1.054,41.76,.06,silver,true);
     for(let a=0;a<7;a++)m.cyl(.036,1.01,X,1.86-a*.217,27.12+2.43*a,silver,8)
   }
   for(let j=0;j<7;j++){
     const X=s*(6.2+j*1.23);
     m.add(new THREE.TorusGeometry(.489,.037,5,18),silver,X,1.81,26,PI*.5);
   }
 }
}

function grove(k,m,l,rand,x,z,s){
 k.box(9,.45,3.45,x,.24,z,0x8a8272);
 k.box(8.64,.061,3.16,x,.499,z,0x373d2a);
 for(let i=0;i<18;i++)k.add(new THREE.IcosahedronGeometry(.65+rand()*.39,0),i%2?0x486537:0x687332,x+rand()*8-4,.69,z+rand()*1.78-.89);
 k.cyl(.294,5.63,x,2.85,z,0x543e30,9,0,0,.161);
 for(let i=0;i<28;i++){
   const a=2*PI*i/28,d=rand()*3.38,X=x+Math.sin(a)*d,Y=9.39-d*.75+rand()*1.74,Z=z+Math.cos(a)*d;
   k.bar(x,3+rand()*1.3,z,X,Y,Z,.161,0x51332c,true);
   k.add(new THREE.IcosahedronGeometry(1.34+rand()*1.59,0),[0xb95428,0xd67826,0xc55d2c,0xe49e38][i%4],X,Y,Z)
 }
 const X=x-s*3.48;
 m.cyl(.065,4.77,X,2.4,z,0x394047);
 m.cyl(.226,.106,X,4.98,z,0x343d43);
 l.cyl(.193,.62,X,4.659,z,0xffdc98);
}
function quantum({root,k,m,g,l,rotate}){
 const rand=mulberry32(425);
 // Long IQC bar plus its central return, low plinth and the taller WIN volume.
 const block=(x,z,w,d,h,base,c)=>{
   k.box(w,h-base,d,x,(base+h)/2,z,c);
   k.box(w+.16,.195,d+.16,x,h,z,0x555861);
 };
 block(-3.5,-15.54,74,16.14,21.2,4.62,0x242e40);
 block(-30.5,-25.75,20.12,5.52,21.2,0,0x363b4a);
 block(.5,-25.8,41.91,5.22,17.2,0,0x686f71);
 block(14.99,-3.51,37.1,7.73,21.2,0,0x273541);
 block(-4,-15.29,66.15,15.14,5,0,0x373733);
 block(-49.12,-15.76,16.33,17.35,5.2,0,0x54545b);
 block(-19.49,12.13,21.71,38.35,9.2,0,0x434653);
 block(11.23,32.62,52,10.35,9.2,0,0x454853);
 block(14.46,13.8,45.43,26.87,29.2,8.4,0x354353);
 block(15,13,39.3,24,9,0,0x323944);
 block(18,11,25,8.15,30.45,29.21,0x62656a);
 equipment(k,m,-33,21.32,-16,6);
 equipment(k,m,7,29.31,20,5);
 equipment(k,m,5,21.32,-10,3);
 function fins(cx,z,az,w,base,h,n){
   rotate(az,cx,base,z);
   let dx=w/n;
   for(let j=0;j<n;j++){
     const x=dx*(j-(n-1)/2);
     const spandrel=rand()<.37;
     m.box(.085,h,.238,x-dx/2,h/2,.14,dark);
     if(spandrel){
       m.box(dx-.05,h,.145,x,h/2,.1,rand()<.4?0x2f425b:0x455671);
       continue
     }
     for(let f=0;f<4;f++){
       const y=h*(f+.5)/4,dy=h/4;
       g.box(dx-.028,dy-.036,.107,x,y,.09,rand()<.51?0xfee1ae:0x49617d);
       m.box(dx-.02,.155,.061,x,y-dy/2+.077,.177,0x293347);
       if(rand()<.29)k.box(dx-.05,dy*.4,.03,x,y+dy*.29,.175,0x7d898c)
     }
   }
   m.box(w,.32,.24,0,.04,.14,dark);
 }
 fins(-40.56,-18,-PI/2,21.04,4.68,16.5,15);
 fins(-22.21,-7.41,0,37,4.68,16.5,26);
 fins(15,.43,0,36.95,9.4,11.72,25);
 fins(-30.62,-28.61,PI,19.97,4.68,16.5,14);
 fins(-3.45,-23.75,PI,73.9,4.68,16.5,52);
 // Hexagonal outriggers sit off the glass, joined to it by steel spacers.
 function lattice(cx,z,az,w,base,h,n){
   rotate(az,cx,base,z);
   for(let j=0;j<n*6;j++){
     const dx=w/(n*6),x=(j+.5)*dx-w/2;
     m.box(.053,h,.088,x-dx*.5,h*.5,.16,0x626e83);
     for(let f=0;f<5;f++){
       const y=h*(f+.5)/5;
       g.box(dx-.02,h/5-.042,.082,x,y,.09,rand()<.085?0xf4dea9:0x88b2e4);
       m.box(dx,.063,.095,x,y-h/10,.142,0x8896a3);
     }
   }
   const beam=(x,y,X,Y)=>{
     for(const depth of [.61,1.13])m.bar(x,y,depth,X,Y,depth,.173,silver);
     m.bar(x,y,.11,x,y,1.23,.192,0x545969);
     m.cyl(.154,.175,x,y,1.238,0x9d9b96,8,PI/2)
   };
   const dx=w/n,dy=(h-.52)/2.5;
   const x0=-w/2,cap=.23;
   // Alternating high and low flat tops, with one shared edge per cell.
   for(let j=0;j<n;j++){
     const x=x0+j*dx;
     for(let i=0;i<=2;i++){
       const y=cap+dy*(i+(j%2?.5:0));
       beam(x+.17*dx,y,x+.83*dx,y);
       for(const s of [-1,1]){
         const Y=y+s*.5*dy;
         if(Y<0||Y>h)continue;
         if(j<n-1)beam(x+.83*dx,y,x+1.17*dx,Y);
         else beam(x+.83*dx,y,x+dx,(Y+y)/2);
         if(j===0)beam(x+.17*dx,y,x,(Y+y)/2);
       }
     }
   }
   m.box(w,.18,.46,0,h,.2,silver);
 }
 lattice(-8.27,13.798,-PI/2,26.7,9.24,19.92,4);
 lattice(14.46,27.31,0,45.4,9.24,19.92,7);
 lattice(37.221,13.793,PI/2,26.74,9.24,19.92,4);
 lattice(14.46,.327,PI,45.33,21.3,7.9,7);
 // Low orange-lit glazing, dark masonry and perforated bands.
 for(const [x,z,az,w]of [[-30.42,12.14,-PI/2,38.25],[11.22,37.881,0,51.98],[-14.85,34.47,-PI/2,7.04],[-22.55,31.41,0,15.56]]){
   rotate(az,x,0,z);
   const count=Math.round(w/1.29);
   for(let i=0;i<19;i++)k.box(w,.032,.117,0,3.15+i*.218,.035,0x686876);
   for(let i=0;i<8;i++)m.box(w,.037,.155,0,7.43+i*.203,.136,silver);
   for(let j=0;j<count;j++){
     const X=w*((j+.5)/count-.5);
     m.box(.066,2.6,.14,X-w/count*.5,1.49,.115,dark);
     g.box(w/count-.07,2.49,.057,X,1.485,.081,rand()<.7?0xff923d:0xffb45a);
     for(let r=0;r<10;r++) if(rand()<.22)k.box(1.075,.114,.062,X,3.34+r*.399,.081,0x747378);
     m.box(.059,1.775,.064,X,8.23,.087,0x9da3ae);
   }
   m.box(w,.225,.344,0,2.94,.12,dark);
   m.box(w,.065,.24,0,7.32,.18,silver);
 }
 rotate(0);
 for(let j=0;j<13;j++){
   const x=-39.9+j*1.08;
   g.box(1,3.94,.123,x,2.21,-7.14,rand()<.54?0xffbb69:0x778599);
   m.box(.049,4.1,.16,x+.515,2.1,-7.1,dark)
 }
 l.box(9.35,.079,.44,-35.75,4.56,-7.03,0xffd089);
 grove(k,m,l,rand,-23.29,34.52,-1);
 for(let j=0;j<7;j++)k.box(42,.038,.051,12,9.375,28.43+j*1.386,0x4b4848);
 label(root,'Quantum-Nano Centre',-35.58,4.034,-6.895,9.26,.94);
}

import * as THREE from 'three';
import { Kit, canvasTex, sign, place } from './kit.js';
import { mulberry32 } from '../util.js';

// Boardwalk edge studs, canopy lighting and the beads of light below the eaves.
export function platformTrim({group, F, shelters, hl, rw, edge, clip, signs}) {
  const metal = new Kit(), light = new Kit();
  metal.frame = light.frame = F;
  const glow = new THREE.MeshBasicMaterial({vertexColors:true, clippingPlanes:clip});
  const rnd=mulberry32(565);
  const amber='#ffc47c', white='#cbefff';
  for(const [lo,hi] of shelters){
    const len=hi-lo, mid=(hi+lo)/2;
    for(const e of [-1,1]){
      metal.box(.09,.3,len+.8,e*(rw+.11),3.41,mid,'#132238');
      light.box(.04,.037,len+.61,e*(rw+.165),3.32,mid,white);
      for(let z=lo+.35;z<hi;z+=1.55){
        metal.box(.13,.045,1.36,e*(rw-.25),3.29,z,'#18273a');
        light.box(.099,.026,1.29,e*(rw-.25),3.257,z,white);
        metal.box(.07,.15,.041,e*(rw+.177),3.45,z,'#748194');
      }
      for(let z=lo+1.7;z<hi-1;z+=5.7){
        const board=sign(3.23,.34,[{t:'University of Waterloo',size:.92}],{fg:'#f6f8ff',lit:true,band:'#229de6',bg:'#172332',px:220});
        signs.push(place(board,F,e*(rw+.215),3.08,z,e*Math.PI/2));
        for(const d of [-1.32,1.32])metal.box(.045,.28,.05,e*(rw+.17),3.22,z+d,'#384655');
      }
    }
    for(let z=lo+.2;z<hi;z+=2.24){
      for(const s of [-1,1])metal.bar(s*.42,3.55,z, s*rw,3.58,z+.68,.024,'#b2c2d1');
    }
  }
  for(let z=-hl+.3;z<hl;z+=1.5)for(let j=0;j<2;j++){
    const s=j?1:-1,x=edge(z)[j];
    light.box(.045,.019,.24,x-s*.115,.035,z,amber);
    metal.box(.13,.02,.32,x-s*.115,.02,z,'#333c45');
    if(rnd()<.24)light.box(.026,.065,1.44,x+s*.012,-.18,z,'#8296ad');
  }
  // Real relief catches highlights at glancing angles. One batch for both strips.
  const studs=[];
  for(let z=-hl+.2;z<hl-.2;z+=.105){
    const sides=edge(z);
    for(let j=0;j<2;j++)for(let i=0;i<5;i++)studs.push([sides[j]+(j?-1:1)*(.12+i*.11),.019,z]);
  }
  const batch=new THREE.InstancedMesh(new THREE.CylinderGeometry(.018,.028,.012,6),new THREE.MeshStandardMaterial({color:'#ebaf28',metalness:.28,roughness:.34}),studs.length);
  const m=new THREE.Matrix4();
  studs.forEach((p,i)=>batch.setMatrixAt(i,m.makeTranslation(...p)));
  batch.userData.horizon='studs';
  batch.applyMatrix4(F);batch.receiveShadow=true;
  group.add(batch,metal.mesh(new THREE.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.46})),new THREE.Mesh(light.build(),glow));
  return n=>glow.color.setScalar(.3+2.45*n*n);
}

// Baked radial falloff. A single draw for all street lamp halos.
export function lanterns(spots,group) {
 const tex=canvasTex(96,96,c=>{
  const g=c.createRadialGradient(48,48,0,48,48,48);
  for(const [at,a] of [[0,1],[.065,.9],[.18,.27],[.55,.049],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,96,96);
 });
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(spots.flatMap(([x,z])=>[x,6.33,z]),3));
 const mat=new THREE.PointsMaterial({map:tex,size:7,color:'#ffb158',depthWrite:false,transparent:true,blending:THREE.AdditiveBlending});
 const halo=new THREE.Points(geo,mat);
 group.add(halo);
 return n=>mat.opacity=.84*n*n;
}

// The planted verge is scenic dressing, kept clear of the rails and ramp ends.
export function verge(st) {
 const r=mulberry32(721), leaves=[],brush=[],posts=new Kit(),lamps=new Kit(),shadows=[];
 const F=new THREE.Matrix4().makeRotationY(st.theta).setPosition(st.centre[0],0,st.centre[1]);
 posts.frame=lamps.frame=F;
 const place=(x,y,z,s,h,c)=>{const w=st.toWorld(x,z);leaves.push([w.x,y,w.z,s,h,c])};
 const shade=(x,z,s)=>{const w=st.toWorld(x,z);shadows.push([w.x,.088,w.z,s,s,'#ffffff'])};
 const tones=['#254739','#597449','#244740','#9c803c','#416042','#82663c'];
 for(const side of [1,-1]){
  for(let i=0;i<350;i++){
   const z=r()*88-44,x=(7+r()*1.85)*side;
   if(Math.sin(z*.62)<-.6)continue;
   const h=.13+r()*.52;
   place(x,h*.4,z,.18+r()*.36,h,tones[i%tones.length]);
   shade(x,z,1.35);
   for(let j=0;j<3;j++){
    const w=st.toWorld(x+r()-.5,z+r()-.5);
    brush.push([w.x,h*.6,w.z,.032,h*.83,j===0?'#a99664':'#527048']);
   }
  }
  for(let i=0;i<12;i++){
   const z=i*7.4-42,x=side*(8+r()*.44);
   posts.cyl(.064,.82,x,.41,z,'#223039',8);
   lamps.cyl(.057,.18,x,.78,z,'#ffe1a2',8);
   posts.cyl(.069,.047,x,.90,z,'#122030',8);
   if(side<0&&i%4!==3)continue;
   if(side>0&&i%3===0)continue;
   const h=3.8+r()*3.5,tx=x+side*.82;
   posts.cyl(.12,h*.78,tx,h*.39,z,'#473731',7);
   shade(tx,z,7.8);
   for(let j=0;j<75;j++){
     const phi=r()*6.283, v=r()*2-1, rad=Math.sqrt(1-v*v)*h*.31*Math.cbrt(r());
     const dx=Math.cos(phi)*rad, dz=Math.sin(phi)*rad, y=h*(.73+v*.27);
     if(j%9===0)posts.bar(tx,h*.37,z,tx+dx,y,z+dz,.048,'#49372e',true);
     const c=new THREE.Color(tones[i%tones.length]).multiplyScalar(.6+r()*.63+v*.22);
     place(tx+dx,y,z+dz,h*(.07+r()*.099),h*(.076+r()*.11),c);
   }
  }
 }
 const geo=new THREE.IcosahedronGeometry(1,1);
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
   const m=1+.14*Math.sin(p.getX(i)*13+p.getY(i)*7+p.getZ(i)*39);
   p.setXYZ(i,p.getX(i)*m,p.getY(i)*m,p.getZ(i)*m);
 }
 geo.computeVertexNormals();
 const add=(g,items,mat,flat=false)=>{
  const batch=new THREE.InstancedMesh(g,mat,items.length),m=new THREE.Matrix4(),sc=new THREE.Vector3();
  items.forEach(([x,y,z,s,h,c],i)=>{
   m.makeRotationY(r()*6.28).scale(sc.set(s,h,s)).setPosition(x,y,z);
   batch.setMatrixAt(i,m);batch.setColorAt(i,new THREE.Color(c));
  });
  if(g===geo)batch.userData.horizon='bush';
  batch.receiveShadow=batch.castShadow=!flat;st.group.add(batch);
 };
 add(geo,leaves,new THREE.MeshStandardMaterial({roughness:.93}));
 add(new THREE.ConeGeometry(1,2,4),brush,new THREE.MeshLambertMaterial());
 add(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),shadows,new THREE.MeshBasicMaterial({
   map:canvasTex(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#050a13a0');g.addColorStop(1,'#050a1300');c.fillStyle=g;c.fillRect(0,0,64,64)}),
   transparent:true, depthWrite:false
 }),true);
 st.group.add(posts.mesh(new THREE.MeshStandardMaterial({vertexColors:true})),new THREE.Mesh(lamps.build(),new THREE.MeshBasicMaterial({color:new THREE.Color(2.3,1.7,1.2),vertexColors:true})));
}

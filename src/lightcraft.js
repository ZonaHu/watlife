import * as T from 'three';
import {canvasTex} from './detail/kit.js';
import {mulberry32} from './util.js';

// Project the finish in object space, even across merged meshes with no UVs.
export function finishSurface(material,kind='stone'){
 const before=material.onBeforeCompile.bind(material),base=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>base+'-finish-'+kind;
 material.onBeforeCompile=(sh,r)=>{
  before(sh,r);
  sh.vertexShader='varying vec3 vPiece; varying vec3 vAxis;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPiece=position;vAxis=abs(normal);');
  sh.fragmentShader=`
  varying vec3 vPiece,vAxis;
  float speck(vec2 st) {
   vec3 p=fract(st.xyx*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);
   return fract((p.x+p.y)*p.z);
  }
  float fleck(vec2 st) {
   vec2 a=floor(st),b=fract(st);b=b*b*(3.-2.*b);
   return mix(mix(speck(a),speck(a+vec2(1,0)),b.x),mix(speck(a+vec2(0,1)),speck(a+1.),b.x),b.y);
  }
  `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 st=vAxis.y>.55?vPiece.xz:(vAxis.x>.55?vPiece.zy:vPiece.xy);
    float broad=fleck(st*3.7);
    float detail=1.-smoothstep(.003,.033,length(fwidth(st)));
    float grain=(speck(floor(st*620.))-.5)*detail;
    float streak=fleck(vec2(st.x*4.,st.y*193.+.82*broad));
    diffuseColor.rgb*=.933+.11*broad+.127*grain+.036*streak;
    ${kind==='desk'?`if(vAxis.y>.8 && diffuseColor.r>diffuseColor.b*1.12)
       diffuseColor.rgb*=.89+.21*streak+.09*grain;`:''}
    ${kind==='brick'?`if(vAxis.z>.85&&vPiece.y>4.4&&diffuseColor.r>diffuseColor.b*1.32){
      vec2 uv=st*vec2(2.8,7.02);uv.x+=mod(floor(uv.y),2.)*.5;
      vec2 f=min(fract(uv),1.-fract(uv));
      float seam=smoothstep(0.,.035,min(f.x,f.y*.41));
      diffuseColor.rgb*=.74+.45*speck(floor(uv));
      diffuseColor.rgb=mix(vec3(.44,.352,.295),diffuseColor.rgb,.55+.45*seam);
    }`:''}
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.12*(broad-.5)+grain*.24,.15,1.);`);
 };
 return material;
}

export function pool(parent,x,y,z,w,d,color,strength=1,angle=0,wall=false){
 const tex=canvasTex(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64);
   for(const [at,a] of [[0,1],[.23,.68],[.66,.14],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')');
   c.fillStyle=g;c.fillRect(0,0,128,128)
 });
 const mat=new T.MeshBasicMaterial({map:tex,color,blending:T.AdditiveBlending,transparent:true,opacity:strength,depthWrite:false});
 const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);
 m.rotation.set(wall?0:-Math.PI/2,angle,0,'YXZ');m.position.set(x,y,z);parent.add(m);return m
}
export function light(parent,x,y,z,color,power,dist){
 const bulb=new T.PointLight(color,power,dist);bulb.position.set(x,y,z);parent.add(bulb);return bulb
}
export function glints(parent,points,col,size){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
 const map=canvasTex(96,96,c=>{
  const l=c.createRadialGradient(48,48,0,48,48,48);for(const [s,a]of [[0,1],[.08,.73],[.21,.25],[.48,.058],[1,0]])l.addColorStop(s,'rgba(255,255,255,'+a+')');
  c.fillStyle=l;c.fillRect(0,0,96,96)
 });
 const m=new T.Points(g,new T.PointsMaterial({color:col,map,size,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 parent.add(m);return m;
}
export function motes(parent,center,scale,count){
 const rnd=mulberry32(832);
 const cloud=glints(parent,Array.from({length:count},()=>scale.map(n=>n*(rnd()-.5))),0xffdea3,.046);
 cloud.material.opacity=.44;
 return t=>{cloud.position.set(center[0]+.17*Math.cos(t*.42),center[1]+.15*Math.sin(t*.52),center[2]);cloud.rotation.y=t*.033}
}

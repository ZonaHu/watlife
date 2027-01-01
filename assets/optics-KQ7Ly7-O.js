import{J as e,Pt as t,Qt as n,Tt as r,Vt as i,Xt as a,Zt as o,_ as s,b as c,en as l,g as u,jt as d,pt as f,rt as p,tt as m}from"./main-D1ZzFiYL.js";var{PI:h,sin:g,cos:_}=Math,v=(e,t,n,r=.41)=>c((e-t)/r)*c((n-e)/r),y=new n(0,-1,0),b=new n,x=new n,S=new n,C=new n,w=new n,T=new n;function E(e,t,n,r){e.position.copy(t),T.subVectors(n,t),e.scale.y=T.length()/r,e.quaternion.setFromUnitVectors(y,T.normalize())}function D(e,t,n){b.subVectors(w,C);let r=b.length();b.normalize(),x.set(.44*n,-1,-.12),x.addScaledVector(b,-b.dot(x)).normalize(),S.copy(C).lerp(w,.5).addScaledVector(x,Math.sqrt(Math.max(0,.265**2-.25*r*r))),S.y=Math.max(S.y,.814),E(e,C,S,.265),E(t,S,w,.265)}var O=0xfff4d9,k=1580857;function A(t,n,r,i,a,o){let c=o&&!a,{person:l,torso:d,head:f,eyes:p,smile:y,coat:b,trim:x,skin:S,pants:E}=s(t,a?1:-1,!0,o);l.position.set(n,r,i),l.rotation.y=h,u(l,(e,t,n)=>{for(let t of[-1,1])e(.109*t,.519,.171,.186,.186,.489,.077,E),e(.109*t,.311,.353,.161,.453,.168,.064,E),e(.109*t,.072,.389,.162,.127,.279,.041,k),e(.109*t,.027,.389,.173,.044,.294,.019,O)});let A=[-1,1].map(t=>({upper:u(l,(t,n,r)=>{r.add(new e(.084,.258,6,20).scale(1,1,1.1),b,0,-.131,0);for(let e=0;e<2;e++)r.add(new m(.088,.088,.021,24).scale(1,1,1.105),e?O:a?k:0xf3ab24,0,-.137-e*.038,0)}),lower:u(l,(t,n,r)=>{r.add(new e(.076,.192,6,20).scale(1,1,1.05),b,0,-.099,0),t(0,-.234,0,.151,.058,.151,.024,x)}),palm:u(l,(e,n,r)=>{n(0,.002,.029,.068,.048,.073,S),n(-t*.055,.001,.045,.026,.026,.05,S,.22*t);for(let e=0;e<4;e++)n((e-1.5)*.025,-.009,.081-.006*Math.abs(e-1.4),.015,.024,.041,S);c&&t===-1&&(r.bar(.014,-.042,.084,-.056,.128,.021,.014,k,!0),r.bar(.014,-.042,.084,.02,-.057,.09,.008,0xaa6336,!0),r.bar(-.056,.128,.021,-.05,.114,.026,.016,0xd5ad57,!0))}),a:t}));return e=>{let t=(e+12)%12,n=o?0:v(t,a?1.62:1.48,a?3.33:3.78),r=o?v(t,1.19,3.21):v(t,.54,4.33),i=o?0:v(t,2.32,3.55),s=o&&a?v(t,1.29,3.04,.54):0,l=!o&&a?v(t,.48,1.94,.44):0,u=c?1-v(t,2.25,3.23):0,m=g(2.72*e+(a?.41:1.9));d.position.set(.012*g(e*1.92),.529+.004*m,0),d.rotation.set(.154-.161*r+.016*m+.059*u,(a?-1:1)*n*.179,-.051*s),f.rotation.set(.238-.336*r+(a?0:.145*i*g(10*(t-2.26)))+.023*m,(a?-1:1)*n*.59+.063*g(e*1.81)+.143*s-.12*u,(a?.113:-.074)*n-.13*s),p.scale.y=1-.958*v((e+(a?.36:1.77))%3.36,1.88,2.05,.08),y.scale.y=1+(a?n:i)*(1.44+1.36*g(e*18.1));for(let{upper:t,lower:n,palm:i,a}of A){C.set(.236*a,.491,0).applyQuaternion(d.quaternion).add(d.position);let p=(1-r)*Math.max(0,g((a>0?16:21)*e+1.54*a));if(w.set(.094*a+.011*g(e*6+a),(o?.846:.863)+.013*p,(o?.396:.372)+.018*g(5*e+a)),c){let t=a<0;w.set(t?-.053+.045*_(2.78*e)+.009*g(18*e):.124,t?.838+.002*g(e*16)+.058*(1-u):.831,t?.366+.009*_(11*e)+.016*_(2*e):.349)}if(a>0&&s){let e=T.set(.331,-.019,.004).applyQuaternion(f.quaternion).add(f.position).applyQuaternion(d.quaternion).add(d.position);w.lerp(e,s),w.z+=.102*g(h*s)}a>0&&l&&(w.lerp(T.set(.323,1.514+.014*m,.16),l),w.z+=.17*g(h*l)),D(t,n,a),i.position.copy(w),i.rotation.set(c?0:.108+.08*p-(s*1.08+l*1.64)*(a>0),-a*.11,a>0?s*1.37+l*.37:0)}}}function j(e,n,s,c){let u=new l(1,1,{type:e.extensions.has(`EXT_color_buffer_float`)?f:a,samples:s?4:0,depthTexture:new p(1,1)}),m=new d(-1,1,1,-1,0,1),h={picture:{value:u.texture},depth:{value:u.depthTexture},size:{value:new o},focus:{value:1},ap:{value:1}},g=new i({uniforms:h,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 varying vec2 v;
 uniform vec2 size;
 uniform sampler2D picture,depth;
 uniform float focus,ap;
 float z(vec2 xy){return ${n.near.toFixed(6)}/(1.-texture2D(depth,xy).r*${(1-n.near/n.far).toFixed(9)});}
 void main(){
   float d=z(v), blur=min(${s?`.011`:`.004`}, abs(1.-focus/d)*ap);
   vec2 aspect=vec2(size.y/size.x,1.);
   vec3 c=texture2D(picture,v).rgb;
   float ao=0., s=1.;
   vec2 ray=vec2(.98,.2);
   for(int i=1;i<=${s?32:10};i++){
      float t=sqrt(float(i)/${s?`32.`:`10.`});
      ray=mat2(-.737,.676,-.676,-.737)*ray;
      vec2 q=v+aspect*ray*t*max(blur,.58/size.y);
      float off=d-z(q);
      float weight=smoothstep(-.1,0.,off/max(d,.05)+.012);
      c+=texture2D(picture,q).rgb*weight;
      s+=weight;
      float delta=(d-z(v+aspect*ray*t*min(.036,.12/d)))/min(d,.85);
      ao+=smoothstep(.011,.09,delta)*(1.-smoothstep(.14,.51,delta));
   }
   c/=s;
   c*=1.-min(.53,ao/${s?`27.`:`9.`});
   c*=1.0-.64*dot(v-.5,v-.5);
   // Soft halation limited to actual bright emitters. Shoulder for the brightest pools.
   vec3 glow=vec3(0.);
   for(int i=0;i<12;i++){
    ray=mat2(-.737,.676,-.676,-.737)*ray;
    vec3 nearLight=texture2D(picture,v+ray*aspect*(.0019+float(i)*.0016)).rgb;
    glow+=max(vec3(0.),min(nearLight,vec3(4.))-.79);
   }
   c+=glow*.022;
   c=c*(1.05+.065*c)/(1.+.29*c);
   c=pow(c,vec3(.985,1.,1.015))+vec3(.001,.002,.004);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`}),_=new r(new t(2,2),g);return(t,r)=>{e.getDrawingBufferSize(h.size.value),u.setSize(h.size.value.x,h.size.value.y),h.focus.value=t,h.ap.value=r,e.setRenderTarget(u),e.render(c,n),e.setRenderTarget(null),e.render(_,m)}}export{A as n,j as t};
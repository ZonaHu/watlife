import{$t as e,At as t,Bt as n,Nt as r,Xt as i,Yt as a,Zt as o,et as s,ft as c,g as l,h as u,nt as d,q as f,wt as p,y as m}from"./main-Bi6keora.js";var{PI:h,sin:g,cos:_}=Math,v=(e,t,n,r=.41)=>m((e-t)/r)*m((n-e)/r),y=new o(0,-1,0),b=new o,x=new o,S=new o,C=new o,w=new o,T=new o;function E(e,t,n,r){e.position.copy(t),T.subVectors(n,t),e.scale.y=T.length()/r,e.quaternion.setFromUnitVectors(y,T.normalize())}function D(e,t,n){b.subVectors(w,C);let r=b.length();b.normalize(),x.set(.44*n,-1,-.12),x.addScaledVector(b,-b.dot(x)).normalize(),S.copy(C).lerp(w,.5).addScaledVector(x,Math.sqrt(Math.max(0,.265**2-.25*r*r))),S.y=Math.max(S.y,.814),E(e,C,S,.265),E(t,S,w,.265)}var O=0xfff4d9,k=1580857;function A(e,t,n,r,i,a){let o=a&&!i,{person:c,torso:d,head:p,eyes:m,smile:y,coat:b,trim:x,skin:S,pants:E}=l(e,i?1:-1,!0,a);c.position.set(t,n,r),c.rotation.y=h,u(c,(e,t,n)=>{for(let t of[-1,1])e(.109*t,.519,.171,.186,.186,.489,.077,E),e(.109*t,.311,.353,.161,.453,.168,.064,E),e(.109*t,.072,.389,.162,.127,.279,.041,k),e(.109*t,.027,.389,.173,.044,.294,.019,O)});let A=[-1,1].map(e=>({upper:u(c,(e,t,n)=>{n.add(new f(.084,.258,6,20).scale(1,1,1.1),b,0,-.131,0);for(let e=0;e<2;e++)n.add(new s(.088,.088,.021,24).scale(1,1,1.105),e?O:i?k:0xf3ab24,0,-.137-e*.038,0)}),lower:u(c,(e,t,n)=>{n.add(new f(.076,.192,6,20).scale(1,1,1.05),b,0,-.099,0),e(0,-.234,0,.151,.058,.151,.024,x)}),palm:u(c,(t,n,r)=>{n(0,.002,.029,.068,.048,.073,S),n(-e*.055,.001,.045,.026,.026,.05,S,.22*e);for(let e=0;e<4;e++)n((e-1.5)*.025,-.009,.081-.006*Math.abs(e-1.4),.015,.024,.041,S);o&&e===-1&&(r.bar(.014,-.042,.084,-.056,.128,.021,.014,k,!0),r.bar(.014,-.042,.084,.02,-.057,.09,.008,0xaa6336,!0),r.bar(-.056,.128,.021,-.05,.114,.026,.016,0xd5ad57,!0))}),a:e}));return e=>{let t=(e+12)%12,n=a?0:v(t,i?1.62:1.48,i?3.33:3.78),r=a?v(t,1.19,3.21):v(t,.54,4.33),s=a?0:v(t,2.32,3.55),c=a&&i?v(t,1.29,3.04,.54):0,l=!a&&i?v(t,.48,1.94,.44):0,u=o?1-v(t,2.25,3.23):0,f=g(2.72*e+(i?.41:1.9));d.position.set(.012*g(e*1.92),.529+.004*f,0),d.rotation.set(.154-.161*r+.016*f+.059*u,(i?-1:1)*n*.179,-.051*c),p.rotation.set(.238-.336*r+(i?0:.145*s*g(10*(t-2.26)))+.023*f,(i?-1:1)*n*.59+.063*g(e*1.81)+.143*c-.12*u,(i?.113:-.074)*n-.13*c),m.scale.y=1-.958*v((e+(i?.36:1.77))%3.36,1.88,2.05,.08),y.scale.y=1+(i?n:s)*(1.44+1.36*g(e*18.1));for(let{upper:t,lower:n,palm:i,a:s}of A){C.set(.236*s,.491,0).applyQuaternion(d.quaternion).add(d.position);let m=(1-r)*Math.max(0,g((s>0?16:21)*e+1.54*s));if(w.set(.094*s+.011*g(e*6+s),(a?.846:.863)+.013*m,(a?.396:.372)+.018*g(5*e+s)),o){let t=s<0;w.set(t?-.053+.045*_(2.78*e)+.009*g(18*e):.124,t?.838+.002*g(e*16)+.058*(1-u):.831,t?.366+.009*_(11*e)+.016*_(2*e):.349)}if(s>0&&c){let e=T.set(.331,-.019,.004).applyQuaternion(p.quaternion).add(p.position).applyQuaternion(d.quaternion).add(d.position);w.lerp(e,c),w.z+=.102*g(h*c)}s>0&&l&&(w.lerp(T.set(.323,1.514+.014*f,.16),l),w.z+=.17*g(h*l)),D(t,n,s),i.position.copy(w),i.rotation.set(o?0:.108+.08*m-(c*1.08+l*1.64)*(s>0),-s*.11,s>0?c*1.37+l*.37:0)}}}function j(o,s,l,u){let f=new e(1,1,{type:o.extensions.has(`EXT_color_buffer_float`)?c:a,samples:l?4:0,depthTexture:new d(1,1)}),m=new t(-1,1,1,-1,0,1),h={picture:{value:f.texture},depth:{value:f.depthTexture},size:{value:new i},focus:{value:1},ap:{value:1}},g=new n({uniforms:h,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 varying vec2 v;
 uniform vec2 size;
 uniform sampler2D picture,depth;
 uniform float focus,ap;
 float z(vec2 xy){return ${s.near.toFixed(6)}/(1.-texture2D(depth,xy).r*${(1-s.near/s.far).toFixed(9)});}
 void main(){
   float d=z(v), blur=min(${l?`.011`:`.004`}, abs(1.-focus/d)*ap);
   vec2 aspect=vec2(size.y/size.x,1.);
   vec3 c=texture2D(picture,v).rgb;
   float ao=0., s=1.;
   vec2 ray=vec2(.98,.2);
   for(int i=1;i<=${l?32:10};i++){
      float t=sqrt(float(i)/${l?`32.`:`10.`});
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
   c*=1.-min(.53,ao/${l?`27.`:`9.`});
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
 }`}),_=new p(new r(2,2),g);return(e,t)=>{o.getDrawingBufferSize(h.size.value),f.setSize(h.size.value.x,h.size.value.y),h.focus.value=e,h.ap.value=t,o.setRenderTarget(f),o.render(u,s),o.setRenderTarget(null),o.render(_,m)}}export{A as n,j as t};
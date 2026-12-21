import * as T from 'three';
// focus distance is measured along the optical axis, in metres
export function optics(renderer,camera,record,world){
 const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,samples:record?4:0,depthTexture:new T.DepthTexture(1,1)});
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={picture:{value:target.texture},depth:{value:target.depthTexture},size:{value:new T.Vector2()},focus:{value:1},ap:{value:1}};
 const lens=new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform vec2 size;
 uniform sampler2D picture,depth;
 uniform float focus,ap;
 float z(vec2 xy){return ${camera.near.toFixed(6)}/(1.-texture2D(depth,xy).r*${(1-camera.near/camera.far).toFixed(9)});}
 void main(){
   float d=z(v), blur=min(${record?'.011':'.004'}, abs(1.-focus/d)*ap);
   vec2 aspect=vec2(size.y/size.x,1.);
   vec3 c=texture2D(picture,v).rgb;
   float ao=0., s=1.;
   vec2 ray=vec2(.98,.2);
   for(int i=1;i<=${record?32:10};i++){
      float t=sqrt(float(i)/${record?'32.':'10.'});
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
   c*=1.-min(.53,ao/${record?'27.':'9.'});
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
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),lens);
 return (focus,ap)=>{
   renderer.getDrawingBufferSize(u.size.value);target.setSize(u.size.value.x,u.size.value.y);
   u.focus.value=focus;u.ap.value=ap;
   renderer.setRenderTarget(target);renderer.render(world,camera);renderer.setRenderTarget(null);
   renderer.render(quad,ortho)
 }
}

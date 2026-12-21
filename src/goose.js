import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {sign,canvasTex} from './detail/kit.js'
import {cast,ease} from './venue.js'
import {student} from './walk.js'
import {optics} from './lens.js'
const ink=0x171c25,white=0xfff8e7,gold=0xffca39, rose=0xff4797
function prop(parent,geo,color,x,y,z){
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.82}))
 mesh.castShadow=mesh.receiveShadow=true;mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
const ball=(g,c,x,y,z,w,h,d)=>prop(g,new T.SphereGeometry(1,32,20).scale(w,h,d),c,x,y,z)
const box=(g,c,x,y,z,w,h,d,r=.01)=>prop(g,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
export function goose(dressed=false){
 const root=new T.Group(),head=new T.Group()
 root.add(head);head.position.set(0,.94,.18)
 ball(root,white,0,.353,-.1,.256,.208,.45)
 ball(root,0x93806a,0,.401,-.062,.263,.213,.423)
 ball(root,0x82715e,0,.50,.116,.189,.203,.183)
 const curve=new T.CatmullRomCurve3([[0,.52,.12],[0,.65,.16],[0,.792,.145],[0,.93,.177]].map(v=>new T.Vector3(...v)))
 prop(root,new T.TubeGeometry(curve,18,.08,20,false),ink,0,0,0)
 ball(head,ink,0,0,0,.151,.143,.169)
 ball(head,white,0,-.086,.014,.138,.066,.123)
 ball(head,ink,0,-.031,.121,.089,.062,.073)
 for(const a of [-1,1]){
  ball(root,ink,.087*a,.134,-.019,.025,.143,.026)
  ball(root,ink,.094*a,.024,.056,.069,.024,.125).rotation.y=a*.23
  ball(root,0x4d453e,.218*a,.42,-.184,.071,.153,.396).rotation.x=.08
  for(let i=0;i<4;i++)ball(root,[0x4d433a,0x605143,0x766451,0x8c7562][i],.245*a,.408+i*.028,-.292+i*.08,.046,.062,.246).rotation.x=.2
  ball(head,white,.124*a,-.052,.003,.032,.069,.109).rotation.x=-.42
  ball(head,0x4b352b,.088*a,.018,.128,.036,.038,.026)
  ball(head,0x05060a,.091*a,.019,.136,.031,.032,.025)
  ball(head,0xffffff,.087*a-.007,.031,.159,.008,.009,.006)
  box(head,0x343641,.093*a,.07,.111,.061,.012,.02,.006).rotation.z=a*.26
 }
 ball(head,0x292c35,0,-.029,.198,.076,.039,.111)
 const jaw=new T.Group();head.add(jaw);jaw.position.set(0,-.061,.12)
 ball(jaw,0x10121b,0,-.009,.079,.069,.022,.102)
 ball(jaw,0xe2757d,0,.006,.075,.049,.013,.071)
 for(const a of [-1,1])ball(head,0x060609,.043*a,-.01,.25,.009,.008,.018)
 if(dressed){
  for(const s of [-1,1])box(root,white,.076*s,.619,.235,.115,.103,.035).rotation.z=.55*s
  box(root,rose,0,.609,.266,.069,.069,.035).rotation.z=Math.PI/4
  const tie=new T.Shape();tie.moveTo(-.02,0);tie.lineTo(-.05,-.196);tie.lineTo(0,-.254);tie.lineTo(.05,-.196);tie.lineTo(.02,0);
  prop(root,new T.ExtrudeGeometry(tie,{depth:.012,bevelThickness:.002,bevelSize:.002,bevelSegments:2}),rose,0,.58,.291).rotation.x=-.12
 }
 const shadow=new T.Mesh(new T.PlaneGeometry(1.25,1.35),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasTex(192,192,c=>{const gr=c.createRadialGradient(96,96,0,96,96,94);gr.addColorStop(0,'#251911bc');gr.addColorStop(1,'#25191100');c.fillStyle=gr;c.fillRect(0,0,192,192)})}))
 shadow.rotation.x=-Math.PI*.5;shadow.position.set(0,.009,-.06);root.add(shadow)
 return {root,pose(t,call){
   head.rotation.set(.031*Math.sin(t*3)-.26*call,.29*Math.sin(t*2.9+.32),.115*Math.sin(t*3.7))
   head.position.z=.18+.076*call;head.position.y=.94+.022*Math.sin(t*4)
   jaw.rotation.x=.58*call
 }}
}
export function start(canvas,params){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.022,100),record=params.has('record')
 const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:record,antialias:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 function resize(){
  renderer.setPixelRatio(record?1:Math.min(1.75,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 }
 resize();addEventListener('resize',resize)
 const draw=optics(scene,renderer,cam,record)
 scene.background=new T.Color(0xffdfae)
 scene.add(new T.HemisphereLight(0xfff4eb,0xa6908a,1.52))
 const key=new T.DirectionalLight(0xffdfa5,3.24);key.position.set(-4,5,-2);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.005;scene.add(key)
 const fill=new T.DirectionalLight(0xe8efff,1.84);fill.position.set(2,2,4);scene.add(fill)
 const g=goose(true);g.root.position.set(0,.596,0);scene.add(g.root)
 box(scene,0x3b4044,0,1.01,-.39,.85,1.04,.125,.11)
 box(scene,0x262a32,0,.53,0,.84,.15,.81,.07)
 box(scene,0xb9885c,0,.772,1,3.83,.108,1.31,.04)
 box(scene,0x372e2b,0,.69,1,3.8,.08,1.26)
 box(scene,0xbfb6a4,0,1.8,-3.66,9,5,.2)
 for(let j=0;j<17;j++)box(scene,0x957440,-4.3+j*.174,1.8,-3.5,.132,5,.096)
 box(scene,0x202733,.22,1.69,-3.45,2.99,.89,.13)
 const wall=sign(2.91,.83,[{t:'TATHAM CENTRE',size:.32},{t:'INTERVIEWS    /    TC  2',size:.205,color:'#ffcd51'}],{bg:'#202733',px:460,lit:true,band:'#ffca39'})
 wall.position.set(.22,1.69,-3.37);scene.add(wall)
 for(let j=0;j<19;j++)box(scene,0xf8e8cb,2.96,j*.176,-3.39,2.19,.135,.076).rotation.x=.38
 for(let j=0;j<20;j++)ball(scene,j%2?0x335141:0x67874b,-1.58+.21*Math.sin(j*2),.39+j*.057,-1.78,.09,.255,.061).rotation.z=Math.cos(j*3.4)*.81
 const plaque=sign(.672,.174,[{t:'MR. GOOSE',size:.48,weight:850},{t:'HIRING MANAGER',size:.271,color:'#ffdc78'}],{px:1320,lit:true,band:'#ffca39',bg:'#202734'})
 plaque.position.set(.068,.927,.733);scene.add(plaque)
 box(scene,0xb39055,.068,.925,.708,.69,.19,.045,.009)
 box(scene,0x33353a,.068,.837,.696,.74,.022,.136)
 const laptop=box(scene,0x6e7885,-.653,1.032,.574,.62,.406,.029,.014);laptop.rotation.set(-.18,.41,0)
 box(scene,0x34383e,-.63,.837,.46,.61,.022,.35).rotation.y=.41
 prop(scene,new T.CylinderGeometry(.088,.069,.225,24),0x982d2c,.589,.941,.612)
 prop(scene,new T.CylinderGeometry(.094,.096,.03,24),white,.589,1.065,.612)
 for(let j=0;j<4;j++)box(scene,0xfff9e9,.087,.831+.003*j,1.054,.31,.004,.398).rotation.y=-.15-j*.06
 const p=cast(scene,1,33,0,'lecture');p.wear(0,{...student,bag:0})
 document.querySelector('#hud').hidden=true;document.querySelector('#loading').hidden=true
 function shot(time,id,u){
  const close=id==='beak',t=time+(close?3:0),clack=x=>ease((t-x)*28)*(1-ease((t-x-.183)*12))
  g.pose(t,clack(3.18)+clack(3.68)+clack(4.52))
  const q=ease(u),z=close?1.129-.261*ease(u*5):3.119-.989*q
  p.put(0,-.386,.112,1.837,Math.PI-.107,time,.04,1,1.09);p.commit()
  cam.position.set(close?.062+.038*q:.109+.179*q,close?1.568:1.733-.201*q,z)
  const target=new T.Vector3(0,close?1.531:1.327-.098*q,close?.235:.24)
  cam.lookAt(target);cam.fov=close?38:41;cam.updateProjectionMatrix()
  draw(cam.position.distanceTo(target),close?.009:.0033)
 }
 if(record){window.__roomShot=shot;return}
}


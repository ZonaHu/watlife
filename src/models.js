import * as T from 'three'
import {People as Current} from './detail/people.js'
import {People as Previous} from './detail/previous.js'
import {student} from './walk.js'
const scene=new T.Scene(),canvas=document.querySelector('canvas'),camera=new T.OrthographicCamera(-1,1,1,-1,.1,22)
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
scene.add(new T.HemisphereLight(0xfffafa,0xffe3d2,1.6))
for(const [x,y,z,intensity,c] of [[-4,6,4,2.1,0xfff6dd],[1,4,-4,3.27,0xffdcac],[4,1,2,.62,0xcaddff]]){
 const l=new T.DirectionalLight(c,intensity);l.position.set(x,y,z);scene.add(l)
}
const pair=[Previous,Current].map(Model=>{
 const p=new Model(1,{value:.08},null,'high')
 p.mesh.count=1;scene.add(p.mesh);return p
})
const outfits=[student,{...student,hat:1,hair:1,top:3,glasses:true,skin:'#f3c9ad',topCol:'#286073',hatCol:'#ab4a33'},
 {...student,hair:5,top:0,bag:0,topCol:'#aa4762',skin:'#965837',glasses:true},{...student,hat:2,hatCol:'#2b3846',top:2,topCol:'#236653',hair:0,bag:2,bottom:1},
 {...student,hair:3,bag:0,hat:6,top:4,topCol:'#242334',hatCol:'#242334',bagCol:'#c63268',skin:'#c4885d'}]
let index=0,angle=-.31,drag,phase=1,last=0,span
const step=document.querySelector('#step'),portrait=document.querySelector('#portrait')
const pressed=b=>b.getAttribute('aria-pressed')==='true'
if(matchMedia('(prefers-reduced-motion: reduce)').matches)step.setAttribute('aria-pressed','false')
function fit(){
 const aspect=canvas.clientWidth/canvas.clientHeight,detail=pressed(portrait)
 span=Math.max(detail?1.83:3.28,aspect*(detail?1.04:2.31))
 const y=detail?1.436:.942
 camera.position.set(0,y+.686,9);camera.lookAt(0,y,0)
 Object.assign(camera,{left:-span/2,right:span/2,top:span/aspect/2,bottom:-span/aspect/2});camera.updateProjectionMatrix()
 renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
}
for(const b of [step,portrait])b.onclick=()=>{b.setAttribute('aria-pressed',!pressed(b));fit()}
function dress(){for(const p of pair)p.wear(0,outfits[index])}
document.querySelector('#next').onclick=()=>{index=(index+1)%outfits.length;dress()}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
canvas.onpointermove=e=>{if(drag!=null){angle+=(e.clientX-drag)*.016;drag=e.clientX}}
canvas.onlostpointercapture=()=>drag=undefined
fit();dress();new ResizeObserver(fit).observe(canvas)
function draw(t){
 const stride=pressed(step)
 if(stride)phase+=Math.min(42,t-last)*.007
 last=t
 pair.forEach((p,i)=>{p.put(0,span*(i?.25:-.25),0,0,angle,phase,stride?.37:0);p.commit()})
 renderer.render(scene,camera);requestAnimationFrame(draw)
}
requestAnimationFrame(draw)

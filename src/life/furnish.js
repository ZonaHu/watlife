import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {canvasTex} from '../detail/kit.js'

// Built on first edit, in the existing room's local coordinates. Reuse all
// materials on tab changes and never touch the other students' furniture.
export function furnishings(parent,z){
 const root=new T.Group()
 root.position.z=z
 parent.add(root)
 function mesh(geometry,color,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.94}))
  m.position.set(x,y,z);m.receiveShadow=true;root.add(m)
  return m
 }
 const duvet=mesh(new RoundedBoxGeometry(1.13,.14,1.43,3,.05),0xffffff,-2,.679,-.88)
 const throwRug=mesh(new RoundedBoxGeometry(1.15,.045,.44,2,.018),0xffffff,-2,.76,-.42)
 function carpet(color,ink,accent,night){
  return canvasTex(512,336,(c,w,h)=>{
   c.fillStyle=color;c.fillRect(0,0,w,h)
   c.lineWidth=6;c.strokeStyle=ink;c.strokeRect(16,16,w-32,h-32)
   if(night){
    c.fillStyle=accent;c.beginPath();c.arc(256,155,80,0,7);c.fill()
    c.fillStyle=color;c.beginPath();c.arc(284,131,70,0,7);c.fill()
    c.fillStyle=ink
    for(let i=0;i<34;i++){
     const x=41+i*139%430,y=42+i*71%250
     if(Math.abs(x-256)<100)continue
     c.fillRect(x-7,y-2,14,4);c.fillRect(x-2,y-7,4,14)
    }
   }else{
    for(let i=0;i<5;i++){
     c.fillStyle=i%2?accent:ink;c.beginPath()
     const x=86+i*85;c.moveTo(x,56);c.lineTo(x+39,168);c.lineTo(x,280);c.lineTo(x-39,168);c.fill()
    }
   }
   c.fillStyle='#ffffff16';for(let j=0;j<h;j+=4)c.fillRect(0,j,w,1)
  })
 }
 const rug=mesh(new T.PlaneGeometry(2.22,1.5),0xffffff,.35,.025,.75)
 rug.rotation.x=-Math.PI/2
 const mats=[null,carpet('#9b4734','#ffdc98','#e5a279',false),carpet('#193c55','#b9d4d0','#ffcd89',true)]
 const ball=new T.SphereGeometry(1,14,10)
 function oval(col,x,y,z,a,b,c){const m=mesh(ball,col,x,y,z);m.scale.set(a,b,c);return m}
 const goose=new T.Group(),fern=new T.Group();root.add(goose,fern)
 function put(g,...args){const m=oval(...args);g.add(m);return m}
 goose.position.set(1.52,.035,1.21);goose.rotation.y=.24
 put(goose,0xae9371,0,.3,0,.32,.27,.35)
 put(goose,0xfff4d5,0,.29,.13,.27,.24,.27)
 for(const s of [-1,1]){
   put(goose,0x574336,.26*s,.31,0,.12,.2,.29)
   put(goose,0xdd893e,.135*s,.042,.19,.112,.052,.18)
 }
 put(goose,0x222834,0,.58,.12,.142,.31,.14)
 put(goose,0x20242a,0,.865,.14,.236,.214,.234)
 for(const s of [-1,1]){
   put(goose,0xfffbe9,.149*s,.808,.278,.089,.088,.069)
   put(goose,0x0d1013,.096*s,.91,.351,.033,.035,.028)
   put(goose,0xffffff,.095*s,.922,.376,.01,.011,.009)
 }
 put(goose,0x353334,0,.828,.387,.117,.054,.099)
 put(goose,0xfd558a,0,.607,.114,.169,.055,.173)
 put(goose,0xfd558a,0,.463,.34,.056,.147,.045).rotation.x=-.79
 fern.position.set(1.58,0,1.2)
 const pot=mesh(new T.CylinderGeometry(.25,.16,.38,24),0xcc6a45,0,.21,0);fern.add(pot)
 put(fern,0x47362c,0,.405,0,.22,.02,.22)
 for(let i=0;i<11;i++){
   const a=i*2.4,r=i<7?.22:.1
   const m=put(fern,[0x43805c,0x83aa68,0x246349][i%3],Math.cos(a)*r,i<7?.7:.94,Math.sin(a)*r,.126,i<7?.39:.58,.064)
   m.rotation.order='YXZ';m.rotation.y=Math.PI/2-a;m.rotation.x=i<7?.68:.22
 }
 return code=>{
  root.visible=code!=='000'
  const [a,b,c]=Array.from(code,Number)
  duvet.visible=throwRug.visible=!!a;duvet.material.color.setHex(a===1?0x4b927e:0xeb9975)
  throwRug.material.color.setHex(a===1?0xebdbac:0x81384c)
  rug.visible=!!b;rug.material.map=mats[b]||mats[1]
  goose.visible=c===1;fern.visible=c===2
 }
}

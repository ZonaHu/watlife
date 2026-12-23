import {msg} from '../locale.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Colour slots: 0 top, 1 bottom, 2 skin, 3 hair, 4 bag, 5 fixed (vertex colour as is), 6 hat.
// Limbs: 1/2 left/right thigh, 6/7 left/right shin and shoe, 3/4 left/right arm.
// Which pieces show (pl.z): 0 always; 1 backpack; 2 tote bag; 7 phone; 8 glasses;
// 100 + mask: hair, shown when bit <hair style> of mask is set (+64: only without a hat, +128: only under a hat);
// 400 + n: hat style n; 500 + mask: top styles; 600 + mask: bottom styles.
export const HAIR_STYLES = [msg("短发"), msg("长发"), msg("马尾"), msg("丸子头"), msg("寸头"), msg("卷发")];
export const HAT_STYLES = [msg("不戴"), msg("毛线帽"), msg("棒球帽"), msg("渔夫帽"), msg("发箍"), msg("猫耳发箍")];
export const TOP_STYLES = [msg("夹克"), msg("卫衣"), msg("T 恤"), msg("毛衣")];
export const BOTTOM_STYLES = [msg("长裤"), msg("短裤"), msg("裙子")];
export const BAG_STYLES = [msg("不背"), msg("双肩包"), msg("托特包")];
const HAIR = (...styles) => 100 + styles.reduce((m, k) => m | (1 << k), 0);
const NO_HAT = 64, UNDER_HAT = 128;
const TOP = (...styles) => 500 + styles.reduce((m, k) => m | (1 << k), 0);
const BOTTOM = (...styles) => 600 + styles.reduce((m, k) => m | (1 << k), 0);

function tag(g, slot, limb = 0, vis = 0, shade = 1) {
  // Preserve indexed spheres and tubes for instanced crowds.
  if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const rgb = Array.isArray(shade) ? shade : [shade, shade, shade];
  for (let i = 0; i < n; i++) col.set(rgb, i * 3);
  const pl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pl[i * 3] = slot; pl[i * 3 + 1] = limb; pl[i * 3 + 2] = vis; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pl', new THREE.BufferAttribute(pl, 3));
  g.deleteAttribute('uv');
  return g;
}
let LOW = false; // building the light model for crowds: plain boxes, coarser spheres, no small face details
// Rounded silhouettes for an instanced crowd, with no bevel subdivisions.
// Each ring shares vertices with both neighbours, including the shoulder.
let SOFT=false;
function puff(w,h,d,r){
  const a=[],idx=[],n=10;
  const lip=Math.min(.46*h,r),rx=w*.5,rz=d*.5;
  for(const [j,[y,f]] of [[-h*.5,.54],[-h*.5+.44*lip,.92],[-h*.5+lip,1],[h*.5-lip,1],[h*.5-.44*lip,.92],[h*.5,.54]].entries()){
    for(let i=0;i<n;i++){
      const u=i*2*Math.PI/n,round=v=>Math.sign(v)*Math.pow(Math.abs(v),.72);
      a.push(rx*f*round(Math.sin(u)),y,rz*f*round(Math.cos(u)));
      const k=j*n+i,l=j*n+(i+1)%n;
      if(j)idx.push(k-n,l-n,k,l-n,l,k);
    }
  }
  for(let i=1;i<n-1;i++)idx.push(0,i+1,i,n*5,n*5+i,n*5+i+1);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();
  return g;
}
const rbox = (w, h, d, r, x, y, z) => (LOW ? (SOFT && r>.026?puff(w,h,d,r):new THREE.BoxGeometry(w, h, d)) : new RoundedBoxGeometry(w, h, d, 1, r)).translate(x, y, z);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, ws = 10, hs = 7) => new THREE.SphereGeometry(r, LOW ? Math.max(5, Math.ceil(ws * 0.6)) : ws, LOW ? Math.max(3, Math.ceil(hs * 0.6)) : hs).scale(sx, sy, sz).translate(x, y, z);
/** Skull cap: the top of a sphere, tipped back so the hairline sits above the face. */
const cap = (r, cut, tip, x, y, z, ws = 12, hs = 6) => new THREE.SphereGeometry(r, LOW ? 8 : ws, LOW ? 4 : hs, 0, Math.PI * 2, 0, Math.PI * cut).rotateX(-tip).translate(x, y, z);

function figureGeometry(low = false,soft=false) {
  SOFT=soft;
  LOW = low;
  const P = [];
  const hi = (g) => { if (!low) P.push(g); }; // pieces only the detailed model has
  const face = g=>{if(!low||SOFT)P.push(g)};
  const HY = 1.556; // head centre
  const INK = [0.06, 0.05, 0.05];
  for (const s of [1, -1]) {
    const thigh = s > 0 ? 1 : 2, shin = s > 0 ? 6 : 7, arm = s > 0 ? 3 : 4;
    P.push(tag(rbox(0.165, 0.42, 0.19, 0.06, s * 0.1, 0.65, 0), 1, thigh));
    if(SOFT)P.push(tag(ball(.081,s*.1,.46,0,1,1,1.09,8,6),1,thigh));
    P.push(tag(rbox(0.15, 0.4, 0.17, 0.055, s * 0.1, 0.27, 0), 1, shin));
    P.push(tag(rbox(0.16, 0.1, 0.27, 0.045, s * 0.1, 0.05, 0.04), 5, shin, 0, 0.035));
    face(tag(rbox(0.165, 0.025, 0.275, 0.01, s * 0.1, 0.012, 0.04), 5, shin, 0, 0.75)); // sole
    P.push(tag((low?rbox(.165,.484,.178,.074,s*.254,1.15,0):new THREE.CapsuleGeometry(.083,.37,4,14).scale(1,1,1.063).translate(s*.254,1.15,0)), 0, arm, TOP(0,1,3,4)));
    P.push(tag(ball(0.066, s * 0.26, 0.86, 0, 1, 1.1, 1, 8, 6), 2, arm));
    P.push(tag(rbox(.169,.299,.187,.067,s*.254,1.239,0),0,arm,TOP(2)));
    // bare legs and forearms for the styles that show them
    P.push(tag(rbox(0.155, 0.36, 0.175, 0.055, s * 0.1, 0.29, 0), 2, shin, BOTTOM(1, 2)));
    P.push(tag(rbox(0.17, 0.16, 0.195, 0.06, s * 0.1, 0.52, 0), 2, thigh, BOTTOM(2)));
    P.push(tag(rbox(0.137, 0.301, 0.146, 0.06, s * 0.254, 1.032, 0), 2, arm, TOP(2)));
    hi(tag(rbox(0.158, 0.06, 0.175, 0.027, s * 0.254, 0.92, 0), 0, arm, TOP(0, 1, 3), 0.8)); // cuff
    hi(tag(new THREE.SphereGeometry(0.03, 6, 5).scale(0.55, 1, 0.8).translate(s * 0.132, HY, -0.005), 2)); // ear
  }
  P.push(tag(rbox(0.458, 0.554, 0.302, 0.127, 0, 1.133, 0), 0));              // torso
  P.push(tag(rbox(0.37, 0.2, 0.225, 0.07, 0, 0.84, 0), 1));            // hips
  P.push(tag(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8).translate(0, 1.45, 0), 2)); // neck
  // The same silhouette at both levels of detail. A softly squared jaw,
  // large hair masses, inset ink eyes, and arched embroidery-size accents.
  const head=ball(.186,0,0,0,1,1.042,.946,low?12:28,low?9:20);
  const pts=head.attributes.position;
  for(let j=0;j<pts.count;j++){
    const x=pts.getX(j), y=pts.getY(j), z=pts.getZ(j);
    pts.setXYZ(j,x*(1+.054*Math.cos(13*y)),HY+y,z*(1+.052*Math.cos(13*y))+.009);
  }
  head.computeVertexNormals();P.push(tag(head,2));
  const stroke=(points,r,slot,shade,vis=0,limb=0)=>{
    if(low&&!SOFT)return;
    if(SOFT&&slot!==5&&!(slot===3&&vis===0))return;
    const spline=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));
    P.push(tag(new THREE.TubeGeometry(spline,SOFT?3:7,r,SOFT?3:5,false),slot,limb,vis,shade));
  };
  for(const s of [-1,1]){
    P.push(tag(ball(.043,s*.187,HY-.017,-.006,.82,1.08,.75,10,7),2));
    hi(tag(ball(.022,s*.203,HY-.019,.014,.6,1,.48,8,5),2,0,0,[.93,.58,.54]));
    P.push(tag(ball(.021,s*.077,HY-.023,.181,.94,1.42,.63,12,8),5,5,0,[.016,.009,.013]));
    face(tag(ball(.0067,s*.077-.004,HY-.012,.193,.93,1.02,.55,6,5),5,5,0,2.8));
    hi(tag(ball(.0034,s*.077+.004,HY-.034,.191,1,1,.45,6,4),5,5,0,.52));
    face(tag(new THREE.SphereGeometry(.031,SOFT?6:12,SOFT?4:8).scale(1,.43,.21).rotateY(s*.6).translate(s*.111,HY-.059,.151),2,0,0,[1.14,.58,.58]));
    stroke([[s*.048,HY+.029,.186],[s*.072,HY+.036,.179],[s*.106,HY+.028,.161]],.0068,3,.67)
    stroke([[s*.127,HY-.017,.206],[s*.195,HY,.093],[s*.195,HY+.009,.015]],.006,5,.033,8);
    face(tag(new THREE.TorusGeometry(.055,.007,SOFT?4:6,SOFT?12:28).scale(1,.92,1).translate(s*.076,HY-.022,.206),5,0,8,.024))
  }
  face(tag(rbox(.048,.009,.009,.004,0,HY-.014,.206),5,0,8,.022))
  hi(tag(ball(.012,0,HY-.049,.189,1,.82,.65,10,6),2,0,0,[1,.88,.85]));
  stroke([[-.027,HY-.082,.177],[.001,HY-.088,.175],[.03,HY-.077,.178]],.0043,5,[.123,.045,.038]);
  // Side part. Each lock sits at a slightly different depth and angle.
  P.push(tag(cap(.21,.606,.67,0,HY+.016,-.021,24,14),3,0,HAIR(0,1,2,3,5)));
  for(const s of [-1,1]){
    P.push(tag(ball(.055,s*.176,HY+.061,.015,.55,1.63,1.92,10,7),3,0,HAIR(0,1,2,3,5)));
    if(!low)P.push(tag(ball(.038,s*.172,HY+.036,.085,.52,1.27,1.57),3,0,HAIR(0,1,2,3,5)));
  }
  for(const [x,y,w,h,z,a,c] of [[-.058,.116,.137,.069,.137,.36,1.17],[.118,.108,.082,.06,.114,-.82,.87],[-.091,.146,.114,.063,.081,.38,1],[.014,.181,.088,.04,.05,-.2,1.22]]){
   P.push(tag(new THREE.SphereGeometry(1,low?6:16,low?4:10).scale(w,h,.067).rotateZ(a).translate(x,HY+y,z),3,0,HAIR(0,1,2,3)+NO_HAT,c));
  }
  for(let j=0;j<3;j++)stroke([[-.144,.04+j*.015,.144],[-.083,.081+j*.022,.198],[.01,.115+j*.022,.195],[.06,.151+j*.018,.162]].map(([x,y,z])=>[x,HY+y,z]),.006,3,1.38,HAIR(0,1,2,3)+NO_HAT);
  P.push(tag(ball(.17,0,HY-.11,-.122,1.21,1.73,.6,14,10),3,0,HAIR(1)));
  for(const s of [-1,1])P.push(tag(ball(.064,s*.179,HY-.094,.022,.59,3.16,1.56),3,0,HAIR(1)));
  P.push(tag(ball(.088,0,HY+.095,-.19),3,0,HAIR(2)));
  P.push(tag(ball(.072,0,HY+.094,-.244,1,.89,.47),5,0,HAIR(2),[.91,.096,.23]));
  P.push(tag(new THREE.SphereGeometry(.08,12,9).scale(.86,1.92,1).rotateX(-.33).translate(0,HY-.036,-.269),3,0,HAIR(2)));
  P.push(tag(ball(.098,0,HY+.194,-.116,1.06,.92,1.06,14,9),3,0,HAIR(3)+NO_HAT));
  P.push(tag(cap(.204,.55,.53,0,HY+.008,-.014,20,12),3,0,HAIR(4),.85));
  for(let j=0;j<(low?7:13);j++){
    const a=j*6.283/(low?7:13);
    P.push(tag(ball(.073,.149*Math.sin(a),HY+.106+.032*Math.cos(a*5),.133*Math.cos(a)-.009,1,1,1,9,7),3,0,HAIR(5)+NO_HAT,.92+.17*Math.sin(72*a)))
  }
  P.push(tag(ball(.147,0,HY+.143,-.006,1.08,.63,1.02),3,0,HAIR(5)+NO_HAT));
  const hatStart=P.length;

  // hats
  P.push(tag(cap(0.152, 0.5, 0.22, 0, HY + 0.03, -0.004), 6, 0, 401));
  P.push(tag(new THREE.CylinderGeometry(0.153, 0.153, 0.05, 14, 1, true).rotateX(-0.22).translate(0, HY + 0.035, -0.01), 6, 0, 401, 0.85)); // cuff
  P.push(tag(ball(0.04, 0, HY + 0.185, -0.03, 1, 1, 1, 6, 4), 6, 0, 401, 0.85));
  P.push(tag(cap(0.15, 0.42, 0.12, 0, HY + 0.035, 0), 6, 0, 402));
  P.push(tag(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8, 1, false, -Math.PI / 2, Math.PI).scale(1.05, 1, 1.3).translate(0, HY + 0.075, 0.09), 6, 0, 402, 0.8));
  P.push(tag(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 14).translate(0, HY + 0.12, -0.01), 6, 0, 403));
  P.push(tag(new THREE.CylinderGeometry(0.22, 0.24, 0.02, 16).translate(0, HY + 0.06, -0.01), 6, 0, 403, 0.85));
  // X is ear to ear. Tilt the arch back slightly while keeping its tips by the ears.
  for (const style of [404,405]) {
    const arc = new THREE.TorusGeometry(.148,.009,low?5:8,low?18:32,Math.PI*1.06);
    arc.rotateZ(-Math.PI*.03).scale(1,1.005,1.84).rotateX(-.21).translate(0,HY+.025,.018);
    P.push(tag(arc,6,0,style));
  }
  for (const s of [-1,1]) {
    const ear=(r,h,z)=>new THREE.ConeGeometry(r,h,4).rotateY(Math.PI/4)
      .scale(1.22,1,.54).rotateZ(-s*.39).translate(s*.083,HY+.178,z);
    P.push(tag(ear(.046,.092,-.011),6,0,405));
    P.push(tag(ear(.029,.054,.001),5,0,405,[.95,.62,.66]));
  }
  for(const geo of P.slice(hatStart))geo.translate(0,-HY,0).scale(1.47,1.36,1.46).translate(0,HY,0);
  if(!low||SOFT){
    for(const a of [-1,1]){
      const arm=a>0?3:4;
      for(let j=0;j<2;j++)P.push(tag(new THREE.CylinderGeometry(.086,.086,.022,SOFT?10:18).scale(1,1,1.09).translate(a*.254,1.245-.037*j,0),5,arm,TOP(1),j?[1,.57,.06]:[.96,.94,.88]));
      P.push(tag(ball(.084,a*.254,1.155,0,1,1,1.08,8,6),0,arm,TOP(0,1,3),.91))
    }
    P.push(tag(rbox(.16,.039,.013,.006,0,1.19,.155),5,0,TOP(3),[1,.57,.06]));
    P.push(tag(rbox(.104,.013,.013,.004,0,1.148,.155),5,0,TOP(3),[.97,.94,.82]));
  }
  // tops: jacket collar and zip; hoodie hood, pocket and strings; sweater ribbing
  for (const s of [1, -1]) P.push(tag(rbox(0.11, 0.09, 0.04, 0.015, s * 0.07, 1.4, 0.11).rotateZ(0), 0, 0, TOP(0), 0.85));
  face(tag(new THREE.BoxGeometry(0.012, 0.5, 0.01).translate(0, 1.13, 0.15), 5, 0, TOP(0), 0.25));
  P.push(tag(new THREE.TorusGeometry(0.13, 0.05, 6, 14, Math.PI * 1.2).rotateZ(-Math.PI * 0.1).rotateX(Math.PI / 2 + 0.3).translate(0, 1.45, -0.04), 0, 0, TOP(1), 0.9));
  P.push(tag(rbox(0.26, 0.15, 0.03, 0.02, 0, 0.98, 0.124), 0, 0, TOP(1), 0.86));
  for (const s of [1, -1]) face(tag(new THREE.BoxGeometry(0.012, 0.13, 0.012).translate(s * 0.045, 1.33, 0.13), 5, 0, TOP(1), 0.92));
  P.push(tag(rbox(0.43, 0.07, 0.26, 0.03, 0, 0.86, 0), 0, 0, TOP(3), 0.82));
  P.push(tag(new THREE.TorusGeometry(0.075, 0.018, 5, 14).rotateX(Math.PI / 2).translate(0, 1.43, 0), 0, 0, TOP(3), 0.82));
  P.push(tag(new THREE.TorusGeometry(0.102, 0.017, 5, 14).rotateX(Math.PI / 2).translate(0, 1.393, 0), 0, 0, TOP(2), 0.82));
  // skirt
  P.push(tag(new THREE.CylinderGeometry(0.2, 0.29, 0.32, 14).translate(0, 0.72, 0), 1, 0, BOTTOM(2)));
  const gradStart=P.length;
  // graduation (not in the dressing room): gown = top 4, mortarboard = hat 6. The board takes the hat
  // colour, the stole the bag colour (no bag is worn with a gown), the tassel is gold.
  P.push(tag(new THREE.CylinderGeometry(0.235, 0.33, 0.78, 16).translate(0, 0.62, 0), 0, 0, TOP(4)));             // gown skirt
  P.push(tag(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 16).translate(0, 1.02, 0), 0, 0, TOP(4), 0.85));      // yoke seam
  for (const s of [1, -1]) {
    P.push(tag(new THREE.CylinderGeometry(0.085, 0.12, 0.2, 10).translate(s * 0.275, 0.97, 0), 0, s > 0 ? 3 : 4, TOP(4))); // bell sleeve
    P.push(tag(rbox(0.064, 0.6, 0.028, 0.01, s * 0.075, 1.13, 0.156).rotateZ(s * -0.06), 4, 0, TOP(4)));          // stole (bag colour)
  }
  P.push(tag(cap(0.15, 0.45, 0.1, 0, HY + 0.035, 0), 6, 0, 406));                                                  // skull cap
  P.push(tag(new THREE.BoxGeometry(0.36, 0.022, 0.36).rotateY(Math.PI / 4).translate(0, HY + 0.19, 0), 6, 0, 406)); // board
  P.push(tag(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 6).translate(0, HY + 0.207, 0), 5, 0, 406, [0.85, 0.66, 0.22])); // button
  P.push(tag(new THREE.BoxGeometry(0.012, 0.13, 0.012).translate(0.2, HY + 0.13, 0.04), 5, 0, 406, [0.85, 0.66, 0.22]));    // tassel
  for(const geo of P.slice(gradStart)) if(geo.attributes.pl.getZ(0)===406)geo.translate(0,-HY,0).scale(1.426,1.31,1.412).translate(0,HY,0);
  // Canvas backpack, bound seams, leather pull tab and padded straps.
  P.push(tag(rbox(.371,.42,.203,.089,0,1.15,-.205),4,0,1));
  P.push(tag(rbox(.295,.17,.069,.032,0,1.063,-.307),4,0,1,1.24));
  face(tag(rbox(.087,.052,.009,.004,0,1.227,-.311),5,0,1,[.72,.43,.217]));
  face(tag(rbox(.27,.011,.01,.004,0,1.125,-.34),5,0,1,.025));
  hi(tag(rbox(.017,.046,.011,.005,.082,1.105,-.345),5,0,1,[.98,.65,.26]));
  for(const s of [-1,1]){
    P.push(tag(rbox(.046,.365,.071,.019,s*.158,1.21,.12),4,0,1,.93));
    stroke([[s*.159,1.242,.14],[s*.15,1.39,.114],[s*.137,1.414,-.015],[s*.13,1.33,-.154]],.027,4,1.08,1);
    hi(tag(rbox(.049,.032,.011,.004,s*.16,1.19,.158),5,0,1,.038));
    hi(tag(rbox(.031,.012,.014,.004,s*.16,1.19,.16),4,0,1,.89));
    const arm=s>0?3:4,shin=s>0?6:7;
    P.push(tag(ball(.091,s*.237,1.304,0,1,1.1,1.07,10,7),0,arm));
    hi(tag(ball(.034,s*.239,.872,.049,.76,.81,.76),2,arm));
    face(tag(rbox(.141,.027,.159,.012,s*.26,.928,0),0,arm,TOP(0,1,3),.61));
    face(tag(rbox(.158,.054,.212,.033,s*.1,.065,.074),5,shin,0,.76));
    for(let j=0;j<3;j++)hi(tag(rbox(.093,.008,.011,.004,s*.1,.121-.008*j,.059+j*.022),5,shin,0,.83));
    stroke([[s*.045,1.371,.141],[s*.034,1.316,.153],[s*.044,1.256,.158]],.0072,5,.92,TOP(1));
    hi(tag(rbox(.018,.026,.013,.006,s*.044,1.244,.157),5,0,TOP(1),.054))
  }
  P.push(tag(rbox(.424,.067,.283,.03,0,.914,0),0,0,TOP(0,1),.76));
  hi(tag(rbox(.224,.103,.045,.022,0,1.014,.138),0,0,TOP(1),.92))
  // Tiny pink tie pin stitched to the left strap.
  face(tag(new THREE.BoxGeometry(.029,.029,.012).rotateZ(.785).translate(.158,1.32,.162),5,0,1,[1,.047,.24]));
  face(tag(new THREE.CylinderGeometry(.01,.021,.06,4).translate(.158,1.28,.163),5,0,1,[1,.045,.224]));

  P.push(tag(new THREE.BoxGeometry(0.075, 0.14, 0.016).translate(-0.275, 0.84, 0.05), 5, 4, 7, 0.08));
  P.push(tag(new THREE.BoxGeometry(0.066, 0.12, 0.004).translate(-0.275, 0.84, 0.06), 5, 4, 7, 2.4));
  P.push(tag(rbox(0.09, 0.27, 0.3, 0.03, 0.3, 0.68, 0), 4, 3, 2));
  for (const s of [1, -1]) P.push(tag(new THREE.TorusGeometry(0.075, 0.009, LOW ? 3 : 5, LOW ? 6 : 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.75, 1).translate(0.3 + s * 0.028, 0.805, 0), 4, 3, 2, 0.6)); // handles
  LOW = SOFT = false;
  return mergeGeometries(P);
}

/** Soft dark disc, shaded in the fragment shader (no texture needed). */
function blobMaterial(clip) {
  const m = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, clippingPlanes: clip });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlob = position.xz / 0.7;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float d = clamp(1.0 - length(vBlob), 0.0, 1.0); diffuseColor.a *= 0.62 * pow(d, 1.25); }');
  };
  return m;
}


export const JACKETS = ['#a8392f', '#2a4f86', '#c79a2c', '#22252b', '#cfcabf', '#3d6f4d', '#56467a', '#b3632c', '#1c2a4a', '#8f4a62', '#5d6b78', '#6e3a2c', '#2f6a70', '#111417', '#7f8389', '#b59774', '#2b3340', '#3a4a5e', '#1e2d44', '#4a5560'];
export const TROUSERS = ['#1f2a3d', '#16181c', '#2f4468', '#3a3d42', '#6b6252', '#24262b', '#4a5a72', '#20242a'];
export const SKINS = ['#f1c9a5', '#e0ac82', '#c68f63', '#a16d48', '#7a5236', '#f5d7bd', '#5c3d2a', '#eebf98'];
export const HAIR_COLS = ['#15120f', '#15120f', '#1c1410', '#2a1c12', '#3d2a1a', '#5a3d22', '#8a6a3a', '#c9a760', '#4a4a4c', '#8d8a86', '#7a2e1c'];
export const HATS = ['#9c3327', '#2a4f86', '#c79a2c', '#1b1d21', '#e6e2d9', '#1b3b2c', '#56467a', '#b3632c', '#3a3f48', '#2b3340'];
/** Looks chosen by players, by student id; figures of that student wear it everywhere. */
const LOOKS = new Map();
let lookVersion = 0;
export function setLook(id, look) { if (look) LOOKS.set(id, { ...look }); else LOOKS.delete(id); lookVersion++; }
export function getLook(id) { return LOOKS.get(id) || null; }
export function looksVersion() { return lookVersion; }
export const PACKS = ['#1b1d21', '#2b3340', '#3a3f48', '#8a2b26', '#3d4a32', '#1d3557', '#6a5a45', '#0f1114'];

/** A random outfit (same keys as a chosen look). packChance 0 means empty hands: no backpack and no tote. */
export function randomLook(rnd, packChance = 0.55) {
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const look = { topCol: pick(JACKETS), bottomCol: pick(TROUSERS), skin: pick(SKINS), hairCol: pick(HAIR_COLS), bagCol: pick(PACKS), hatCol: pick(HATS) };
  look.bag = rnd() < packChance ? 1 : 0;
  const h = rnd();
  look.hair = h < 0.3 ? 0 : h < 0.52 ? 1 : h < 0.64 ? 2 : h < 0.72 ? 3 : h < 0.86 ? 4 : 5;
  const c = rnd();
  look.hat = c < 0.7 ? 0 : c < 0.82 ? 1 : c < 0.92 ? 2 : c < 0.96 ? 3 : c < 0.995 ? 4 : 5;
  look.phone = rnd() < 0.2;
  look.glasses = rnd() < 0.16;
  if (!look.bag && rnd() < 0.3 && packChance > 0) look.bag = 2;
  const t = rnd();
  look.top = t < 0.4 ? 0 : t < 0.7 ? 1 : t < 0.85 ? 2 : 3;
  const b = rnd();
  look.bottom = b < 0.78 ? 0 : b < 0.88 ? 1 : 2;
  return look;
}

// At a few pixels tall, clothing colours, step and silhouette still matter.
// Use the normal pose shader and the original instance attributes.
export function distantFigure(){
  const box=(w,h,d,x,y,z,slot,limb=0,vis=0)=>tag(new THREE.BoxGeometry(w,h,d).translate(x,y,z),slot,limb,vis);
  const parts=[
    box(.46,.58,.31,0,1.14,0,0),
    box(.38,.22,.24,0,.81,0,1),
    tag(new THREE.IcosahedronGeometry(.21,0).translate(0,1.57,0),2),
    tag(new THREE.IcosahedronGeometry(.23,0).scale(1,.65,1).translate(0,1.68,-.03),3),
    box(.35,.44,.16,0,1.15,-.2,4,0,1)
  ];
  for(const s of [-1,1]){
    parts.push(box(.16,.72,.18,s*.105,.37,0,1,s>0?1:2));
    parts.push(box(.14,.55,.16,s*.26,1.12,0,0,s>0?3:4));
  }
  return mergeGeometries(parts);
}
const GEO = {};

/** A crowd of small articulated figures drawn as one instanced mesh; limbs swing in the vertex shader. */
export class People {
  /** detail: 'high' for the few figures seen up close (your own, rooms, the dressing room), 'low' for crowds. */
  constructor(max, glow, clip = null, detail = 'low') {
    this.max = max;
    const geo = (GEO[detail] ||= figureGeometry(['low','walk','exam'].includes(detail),detail==='walk'||detail==='exam')).clone();
    const mk = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    // six colours per figure, each packed into one float (WebGL allows only 16 vertex attributes)
    this.attr = { iP1: mk(3), iP2: mk(3), iAnim: mk(4), iStyle: mk(4), iGesture: mk(4), iLift: mk(1) };
    for (const k in this.attr) geo.setAttribute(k, this.attr[k]);
    const mat = ['mirror','lecture','study'].includes(detail)
      ? new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,clippingPlanes:clip})
      : new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip });
    const walking=['walk','mirror','exam'].includes(detail);
    const bend = `
      attribute vec3 pl;
      attribute vec3 iP1, iP2;
      vec3 unpackCol(float f) { return vec3(floor(f / 65536.0), mod(floor(f / 256.0), 256.0), mod(f, 256.0)) / 255.0; }
      attribute vec4 iAnim, iStyle, iGesture;
      attribute float iLift;
      vec3 rotX(vec3 p, float py, float a) { float c = cos(a), s = sin(a); vec3 r = p - vec3(0.0, py, 0.0); return vec3(r.x, r.y * c - r.z * s, r.y * s + r.z * c) + vec3(0.0, py, 0.0); }
      // pose one vertex (or normal, with w = 0): hips, knees, shoulders
      vec3 pose(vec3 p, float w) {
        float limb = pl.y, sit = clamp(iAnim.z, 0., 1.);
        // Nobody sits down with a bag in hand or on the back: it stands on the floor by the left foot.
        if (sit > .5 && (pl.z == 1. || pl.z == 2.)) {
          bool tote = pl.z == 2.;
          if (w < .5) return tote ? p : vec3(-p.z, p.y, p.x);
          float ground = .36 * iAnim.z - iLift;
          if (tote) return vec3(p.x + .015, p.y - .545 + ground, p.z + .30);
          p.z = min(p.z, -.10); // straps lie flat against the back panel
          return vec3(.165 - p.z, p.y - .94 + ground, p.x + .30);
        }
        float sw = sin(iAnim.x) * iAnim.y;
        vec3 o = vec3(0.0);
        if (limb > 0.5 && limb < 2.5 || limb > 5.5) {
          float left = (limb < 1.5 || (limb > 5.5 && limb < 6.5)) ? 1.0 : -1.0;
          ${walking ? `
          // Match the length of a stride to the distance travelled.
          float q=fract(iAnim.x/6.283185+(left>0.?0.:.5));
          float swing=max(0.,(q-.56)/.44);
          float move=smoothstep(0.,.32,iAnim.y);
          float z=1.312*(.28-q+smoothstep(0.,1.,swing));
          float h=.707-.137*sin(swing*3.14159)-.026*cos(12.56637*q);
          float bend=acos(min(1.,length(vec2(h,z))/.773));
          float hip=mix(mix(0.,-atan(z,h)-bend,move),-1.45,sit);
          float knee=mix(2.*bend*move,1.45,sit);
          if(limb>5.5){
            if(pl.x==5.&&position.y<.14)p=rotX(p,.074*w,-hip-knee+move*.25*sin(6.283*swing));
            p=rotX(p,.46*w,knee);
          }
          ` : `
          float hip = mix(sw * left, -1.45, sit);
          if (limb > 5.5) {
            float knee = mix(max(0.0, sin(iAnim.x + (left > 0.0 ? 1.9 : 5.04))) * iAnim.y * 1.5, 1.45, sit);
            p = w > 0.5 ? rotX(p, 0.46, knee) : rotX(p, 0.0, knee);
          }
          `}
          p = w > 0.5 ? rotX(p, 0.84, hip) : rotX(p, 0.0, hip);
        } else if (limb > 2.5 && limb < 4.5) {
          float left = limb < 3.5 ? 1.0 : -1.0;
          float a = mix(-sw * left * 0.79 - .12, -.54, sit);
          ${walking ? 'a=mix(-.08,.27*left*cos(iAnim.x)-.066,smoothstep(0.,.32,iAnim.y));' : ''}
          ${detail==='walk'?`if(w>.5&&iGesture.w<.05){
            float f=1.-smoothstep(1.07,1.24,p.y);
            p=mix(p,rotX(p,1.155,-.265+.15*left*cos(iAnim.x-.24)),f);
            p.x+=left*.034*f;
          }`:''}
          bool phone=left<0.&&mod(floor(iStyle.w/4.),2.)>.5;
          if(phone){
            a=-.59;
            if(w>.5){
              float flex=1.-smoothstep(1.05,1.23,p.y);
              if(pl.z==7.) p=rotX(p,.84,1.46);
              p=mix(p,rotX(p,1.155,-1.32),flex);
              p.x+=flex*.126;
            }
          }
          if(left>0.&&iGesture.w>.0) {
            a-=.49*iGesture.w;
            if(w>.5)p=mix(p,rotX(p,1.155,-1.36*iGesture.w),1.-smoothstep(1.04,1.24,p.y));
          }

          ${detail==='lecture'||detail==='study'||detail==='exam'||detail==='room' ? `
          // Bend at the elbow to reach the long desk. Small alternating key taps.
          if(sit>0.5 ${detail==='room'?'&&abs(iGesture.z)>.0001':''}) {
            a=-.62-.046*sin(iAnim.x*1.9+left)-.15*iGesture.y;
            float elbow=-.99+.088*sin((8.4+left*.78)*iAnim.x+left*1.6)*iGesture.z+.27*iGesture.y;
            float scratch=iGesture.z<0.?-iGesture.z:0.;
            if(w>0.5) {
              float f=clamp((1.174-p.y)*16.,0.,1.);
              p=mix(p,rotX(p,1.155,elbow),f);
              p.x*=1.-.57*f;
              p.x+=f*scratch*(.042*sin(iAnim.x*3.7)+.012*cos(iAnim.x*17.));
              p.z+=f*(.023*sin(iAnim.x*1.68+left)+scratch*.009*cos(iAnim.x*11.));
            }
          } else if(left<0.&&!phone&&iGesture.z>0.) {
            a=-.95+.72*cos(.85*iAnim.x);
          }
          ` : ''}
          p = w > 0.5 ? rotX(p, 1.38, a) : rotX(p, 0.0, a);
        }
        if (limb>4.5 && limb<5.5 && w>0.5) {
          float b=1.-smoothstep(.004,.018,abs(fract(.236*iAnim.x+.197)-.5));
          p.y=mix(p.y,1.533,.9*b);
        }
        if(w>0.5){
          // Compress only the hair underneath a hat. Keep the side
          // locks visible and tuck loose ends below the cap rim.
          if(pl.x==3. && pl.z>=100. && ((iStyle.y>=1. && iStyle.y<=3.) || iStyle.y==6.)){
            // The toque sits lower than the baseball and graduation caps.
            bool lowRim=iStyle.y==1.;
            float tuck=lowRim?smoothstep(1.504,1.641,p.y):smoothstep(1.617,1.766,p.y);
            p.xz*=1.-(lowRim?.13:.075)*tuck;
            p.y-=(lowRim?.07:.046)*tuck;
          }
          // Keep arms and backpack straps on the shoulders during head turns.
          float head=limb==5.||pl.x==3.||pl.x==6.||pl.z==8.?1.:
            (limb==0.&&pl.z==0.&&pl.x!=0.?smoothstep(1.34,1.43,position.y):0.);
          if(head>0.){
            p.xz*=1.09;
            p.y=1.556+(p.y-1.556)*1.072+.048;
          }
          float yaw=(.082*sin(iAnim.x*.28+.5)+iGesture.x)*head;
          float bend=smoothstep(.87,1.38,position.y);
          p=rotX(p,.9,bend*iGesture.y);
          if(limb>2.5&&limb<4.5)p.y-=sit*.029;
          p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
          p=rotX(p,1.38,head*(.046*sin(iAnim.x*.55)+sit*.076+iGesture.y*.82));
          ${detail==='walk'?`
          float swing=.094*sin(iAnim.x)*smoothstep(.91,1.33,position.y);
          p.xz=mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*p.xz;
          `:''}
          p.x+=smoothstep(.12,1.36,position.y)*.044*iAnim.y*cos(iAnim.x);
          p.y+=smoothstep(.19,1.22,position.y)*(.076*iAnim.y*(.5+.5*cos(2.*iAnim.x))+.004*sin(iAnim.x*.3));
        }
        return p;
      }
      bool shown() {
        int v = int(pl.z + 0.5);
        if (v == 0) return true;
        int hair = int(iStyle.x + 0.5), hat = int(iStyle.y + 0.5), top = int(iStyle.z + 0.5), w = int(iStyle.w + 0.5), bag = int(iAnim.w + 0.5);
        if (v == 1) return bag == 1;
        if (v == 2) return bag == 2;
        if (v == 7) return ((w >> 2) & 1) == 1;
        if (v == 8) return ((w >> 3) & 1) == 1;
        bool tallHat = (hat >= 1 && hat <= 3) || hat == 6;
        if (v < 400) {
          int m = v - 100;
          if ((m & 64) != 0 && tallHat) return false;
          if ((m & 128) != 0 && !tallHat) return false;
          return ((m >> hair) & 1) == 1;
        }
        if (v < 500) return v - 400 == hat;
        if (v < 600) return (((v - 500) >> top) & 1) == 1;
        return (((v - 600) >> (w & 3)) & 1) == 1;
      }`;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = glow;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + bend)
        .replace('#include <color_vertex>', `#include <color_vertex>
          vColor.rgb *= pl.x < 0.5 ? unpackCol(iP1.x) : pl.x < 1.5 ? unpackCol(iP1.y) : pl.x < 2.5 ? unpackCol(iP1.z) : pl.x < 3.5 ? unpackCol(iP2.x) : pl.x < 4.5 ? unpackCol(iP2.y) : pl.x < 5.5 ? vec3(1.0) : unpackCol(iP2.z);`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = pose(objectNormal, 0.0);')
        .replace('#include <begin_vertex>', `vec3 transformed = pose(vec3(position), 1.0);
          if (!shown()) transformed = vec3(0.0, 1.1, 0.0);
          transformed.y -= 0.36 * iAnim.z;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
    };
    // the shadow pass needs the same pose, or shadows would show every hat at once and stiff legs
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + bend)
        .replace('#include <begin_vertex>', `vec3 transformed = pose(vec3(position), 1.0);
          if (!shown()) transformed = vec3(0.0, 1.1, 0.0);
          transformed.y -= 0.36 * iAnim.z;`);
    };
    mat.customProgramCacheKey=depth.customProgramCacheKey=()=>detail;
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    this.mesh.customDepthMaterial = depth;
    if(detail==='low')this.mesh.userData.horizon='walkers';
    // soft contact shadow under every figure; shares the figures' instance matrices
    const bg = new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
    this.blob = new THREE.InstancedMesh(bg, blobMaterial(clip), max);
    this.blob.frustumCulled = false;
    this.blob.renderOrder = 3;
    this.blob.onBeforeRender = () => { this.blob.count = this.mesh.count; };
    this.mesh.add(this.blob);
    this._m = new THREE.Matrix4();
    this._c = new THREE.Color();
    this.dirty = false;
  }

  _set(slot, i, hex) {
    const c = this._c.set(hex);
    const packed = Math.round(c.r * 255) * 65536 + Math.round(c.g * 255) * 256 + Math.round(c.b * 255);
    (slot < 3 ? this.attr.iP1 : this.attr.iP2).array[i * 3 + (slot % 3)] = packed;
  }

  /** Give figure i a random outfit, or the chosen look of student `id` if one is set. Returns whether it carries a backpack. */
  dress(i, rnd, packChance = 0.55, id = null) {
    return this.wear(i, (id !== null && LOOKS.get(id)) || randomLook(rnd, packChance));
  }

  /** Dress figure i in a given look (see LOOK_KEYS). */
  wear(i, look) {
    this._set(0, i, look.topCol);
    this._set(1, i, look.bottomCol);
    this._set(2, i, look.skin);
    this._set(3, i, look.hairCol);
    this._set(4, i, look.bagCol);
    this._set(5, i, look.hatCol);
    this.attr.iAnim.array[i * 4 + 3] = look.bag || 0;
    const st = this.attr.iStyle.array;
    st[i * 4] = look.hair || 0;
    st[i * 4 + 1] = look.hat || 0;
    st[i * 4 + 2] = look.top || 0;
    st[i * 4 + 3] = (look.bottom || 0) + (look.phone ? 4 : 0) + (look.glasses ? 8 : 0);
    for (const k of ['iP1', 'iP2', 'iStyle', 'iAnim']) this.attr[k].needsUpdate = true;
    return look.bag === 1 ? 1 : 0;
  }

  /**
   * Place figure i. heading: radians about Y (0 faces +z). amp: stride swing in radians.
   * lift: how far y is above the floor (or seat) that a seated figure's bag stands on.
   */
  put(i, x, y, z, heading, phase = 0, amp = 0, sit = 0, scale = 1, lift = 0) {
    const m = this._m, c = Math.cos(heading) * scale, s = Math.sin(heading) * scale;
    m.set(c, 0, s, x, 0, scale, 0, y, -s, 0, c, z, 0, 0, 0, 1);
    this.mesh.setMatrixAt(i, m);
    m.set(scale, 0, 0, x, 0, 1, 0, y, 0, 0, scale, z, 0, 0, 0, 1);
    this.blob.setMatrixAt(i, m);
    const a = this.attr.iAnim.array;
    a[i * 4] = phase; a[i * 4 + 1] = amp; a[i * 4 + 2] = sit;
    this.attr.iLift.array[i] = lift / scale;
    this.dirty = true;
  }

  // Stagger short glances away from the desk, without changing the
  // simulation clock, the student's activity or any saved attributes.
  atDesk(i,t,seed,typing) {
    const phase=t*(.83+.048*(seed%8))+(seed%199)*2.43;
    const pause=(.5+.5*Math.cos(.87*phase))**4;
    this.gesture(i,.214*Math.sin(.42*phase)*pause,.166-.211*pause,
        (typing?1:-1)*(1-.997*pause),0);
    return phase;
  }

  gesture(i,look=0,lean=0,tap=0,talk=0) {
    this.attr.iGesture.setXYZW(i,look,lean,tap,talk);
    this.gesturing=true;
  }

  hide(i) {
    this._m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this._m);
    this.blob.setMatrixAt(i, this._m);
    this.dirty = true;
  }

  commit() {
    if (!this.dirty) return;
    if(this.gesturing)this.attr.iGesture.needsUpdate=true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.blob.instanceMatrix.needsUpdate = true;
    this.attr.iAnim.needsUpdate = true;
    this.attr.iLift.needsUpdate = true;
    this.dirty = false;
  }
}

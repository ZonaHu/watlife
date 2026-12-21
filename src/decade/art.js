// Original vector panoramas shared by the interactive view and exported poster.
import {cities,ending,money,t,titles} from './model.js'
import {address} from '../site.js'
const palettes={
 sf:['#182444','#905983','#ffb479','#512f58','#24233d','#10182d'],
 palo:['#192849','#846388','#ffc18d','#76405f','#302843','#152238'],
 tor:['#142440','#395581','#eb9291','#514669','#243457','#101a30'],
 sea:['#0a2239','#225971','#e3ad87','#326271','#15354c','#0b2137'],
 loo:['#121d42','#424679','#efa197','#504165','#282542','#10192e']
}
export function panorama(c,city,year,kind){
 let seed=773
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const [top,mid,sun,far,ink,black]=palettes[city]
 const fill=color=>c.fillStyle=color
 const box=(x,y,w,h,color)=>{fill(color);c.fillRect(x,y,w,h)}
 const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);fill(color);c.fill()}
 const line=(x,y,u,v,w,color)=>{c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 const grad=(a,b,...cols)=>{const g=c.createLinearGradient(0,a,0,b);cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g}
 const light='#ffda88'
 const bay=['sf','palo'].includes(city)
 c.save();c.beginPath();c.rect(0,0,1080,620);c.clip()
 box(0,0,1080,620,grad(0,410,top,mid,sun))
 for(let j=0;j<170;j++)dot(rnd()*1080,rnd()*234,rnd()*1.35,'#fff9e099')
 const sx=bay?748:335,sy=260-year*3
 const g=c.createRadialGradient(sx,sy,10,sx,sy,231)
 g.addColorStop(0,'#fff4ceaa');g.addColorStop(1,'#ffbd7100')
 dot(sx,sy,232,g);dot(sx,sy,67,'#ffedbe')
 for(let j=0;j<42;j++)box(1080*rnd(),170+rnd()*171,15+rnd()*127,rnd()*2.7,'#ffd19b3b')
 for(let k=0;k<2;k++){
  for(let x=0;x<=1080;x+=2){
   const y=336+26*Math.sin(x*.009+k)+14*Math.sin(x*.017+2*k)+rnd()*6+22*k
   box(x,y,2,451-y,k?ink:far)
  }
 }
 function block(x,y,w,h,col,ratio=.24){
  box(x,y,w,h,col);box(x,y,w,3,'#ffcdac56')
  for(let k=6;k<w-4;k+=8)for(let j=8;j<h-6;j+=11)if(rnd()<ratio)box(x+k,y+j,4,4,rnd()<.6?'#ffe7a3b5':'#ffc08852')
 }
 for(let i=0;i<74;i++){
  const x=rnd()*1080,h=26+rnd()**2*(bay?73:170)
  block(x,437-h,14+rnd()*40,h,rnd()<.5?ink:far)
 }
 box(0,431,1080,189,grad(431,620,mid,ink,black))
 for(let j=0;j<990;j++){
  const x=rnd()*1080,y=431+rnd()*189
  box(x,y,3+rnd()*41,rnd()*2.3,Math.abs(x-sx)<rnd()*100?'#ffce8975':rnd()<.5?'#ffcee029':'#10162c40')
 }
 if(bay){
  const cable='#52223a',steel='#b34a45'
  for(const offset of [0,18]){
   c.beginPath();c.moveTo(-15,351+offset);c.quadraticCurveTo(186,301,282,81+offset)
   c.quadraticCurveTo(484,520+offset,871,193+offset);c.quadraticCurveTo(1011,335,1130,337)
   c.strokeStyle=cable;c.lineWidth=4;c.stroke()
  }
  for(let i=1;i<38;i++){
   const a=i/38,b=1-a,x=282*b*b+968*a*b+871*a*a,y=81*b*b+1040*a*b+193*a*a
   line(x,y,x,401+.047*(x-282),1.3,cable)
  }
  for(const [x,y,k] of [[871,191,.65],[282,79,1]]){
   const w=67*k
   for(const d of [0,w]){
    box(x+d-9*k,y,19*k,480-y,cable);box(x+d-7*k,y,11*k,470-y,steel)
    box(x+d-7*k,y,3*k,465-y,'#fe9062');dot(x+d,y-4,3,'#ffdf93')
   }
   for(let j=y+18*k;j<420;j+=72*k){
    box(x,j,w,13*k,cable);box(x,j,w,6*k,steel)
    line(x,j+8,x+w*.5,j+18,4,cable);line(x+w,j+8,x+w*.5,j+18,4,cable)
   }
   box(x-29*k,462,w+58*k,22*k,black)
  }
  c.save();c.translate(0,389);c.rotate(.047)
  box(-15,0,1120,16,black);box(-15,0,1120,4,'#ed8352')
  for(let x=0;x<1090;x+=18)dot(x,-3,1.8,light)
  c.restore()
 }else if(city==='loo'){
  for(let i=0;i<6;i++)block(244+i*101,216,100,236,black,.65)
  for(let i=0;i<7;i++)box(239+i*101,215,11,241,far)
  box(230,202,631,18,ink)
  for(const y of [253,298,343,388])box(241,y,610,10,ink)
  c.beginPath();for(const [x,y] of [[511,218],[582,218],[562,258],[572,390],[545,414],[519,390],[531,258]])c.lineTo(x,y)
  fill('#f14b89');c.fill();line(531,256,562,256,4,'#a63769')
  if(kind==='cafe'){box(369,391,350,105,black);for(let i=0;i<5;i++)box(390+63*i,415,54,70,'#f4aa64');box(360,391,365,20,'#8c3941')}
 }else{
  const x=731,tor=city==='tor'
  for(let i=0;i<2;i++)line(x+(i?1:-1)*(tor?22:57),431,x,136,11,ink)
  line(x,49,x,189,6,ink);dot(x,47,4,light)
  for(const [y,w,h,col] of [[174,54,10,ink],[165,69,8,ink],[161,61,3,light],[154,54,6,ink]]){
   c.beginPath();c.ellipse(x,y,tor?w*.59:w,h,0,0,7);fill(col);c.fill()
  }
 }
 for(let i=0;i<48;i++){
  const x=rnd()*1100-30,h=(Math.abs(x-500)/510)**2*130*rnd()+rnd()*45+15
  block(x,620-h,30+rnd()*65,h,black,.28)
 }
 for(const [x,y,k] of [[432,138,1],[469,121,.65],[450,158,.7]]){
  line(x-14*k,y-6*k,x,y,2,ink);line(x,y,x+12*k,y-5*k,2,ink)
 }
 c.restore()
}
export function poster(s,reveal){
 const a=document.createElement('canvas');a.width=1080;a.height=1440
 const c=a.getContext('2d'),cream='#fff3d6',gold='#ffd082',dim='#afbdd2'
 const text=(v,x,y,size,color=cream,font='sans-serif',align='left',w=926)=>{
  c.textAlign=align;c.fillStyle=color
  do{c.font=size--+'px '+font}while(c.measureText(v).width>w&&size>21)
  c.fillText(v,x,y,w)
 }
 const divider=y=>{c.fillStyle='#fff4d646';c.fillRect(68,y,944,2)}
 c.fillStyle='#101a30';c.fillRect(0,0,1080,1440)
 c.save();c.translate(0,178);panorama(c,s.city,10,ending(s));c.restore()
 const haze=c.createLinearGradient(0,170,0,876)
 for(const [v,color] of [[0,'#101a30'],[.15,'#101a3000'],[.66,'#101a3000'],[.87,'#101a30'],[1,'#101a30']])haze.addColorStop(v,color)
 c.fillStyle=haze;c.fillRect(0,170,1080,708)
 text('WatLife',68,78,48,cream,'Georgia')
 text((s.mode==='demo'?t('体验局','DEMO'):s.mode==='preview'?t('预演','PREVIEW'):'ALUMNI')+'   /   '+s.program+'   '+s.grad+' — '+(s.grad+10),1012,76,26,gold,'sans-serif','right')
 divider(105)
 text('10 Years Later',540,238,128,cream,'Georgia','center')
 const city=cities[s.city]
 text(city.toUpperCase().split('').join(' '),70,804,28,gold)
 text(titles[ending(s)],68,919,96,cream,'Georgia, "Songti SC", serif')
 const lines=reveal?[
  [t('个人净资产','PERSONAL NET WORTH'),money(s.wealth)],
  [s.track==='founder'?t('公司估值 / 持股','VALUATION / STAKE'):s.price?t('出售所得','SALE PROCEEDS'):t('每周工作','HOURS PER WEEK'),s.track==='founder'?money(s.value)+'  /  '+s.stake+'%':s.price?money(s.payout):s.hours+' h']
 ]:[[t('大学的选择','ON CAMPUS'),s.events[0].id==='hack'?'Hack the North':s.events[0].id==='lab'?t('加入实验室','Research lab'):t('个人项目','Solo project')],
 [t('毕业第一站','FIRST STOP'),cities[s.events[3].city]]]
 lines.push([t('十年之间','TEN YEARS ON'),s.attempt?(s.track==='retired'?t('周一不用上班了','Mondays off, for good'):s.track==='sold'?t('签下收购协议','Signed the deal'):!s.connected?t('和联合创始人散伙','Parted ways as founders'):s.partner?t('还在和同学一起创业','Still building together'):t('创业 '+s.attempt+' 次，关停 '+s.losses+' 次',s.attempt+' launched · '+s.losses+' closed')):t(s.friends+' 位朋友，健康 '+s.health+'/100',s.friends+' friends · Health '+s.health+'/100')])
 for(let i=0;i<3;i++){
  const y=981+i*117
  divider(y);text(lines[i][0],70,y+74,25,dim,'sans-serif','left',380);text(lines[i][1],1010,y+78,46,cream,'sans-serif','right',545)
 }
 divider(1332)
 text(t('非官方模拟游戏','UNOFFICIAL GAME')+'   ·   '+address,68,1393,24,dim,'sans-serif','left',620)
 text(reveal?t('模拟金额  /  加元','SIMULATED   /   CAD'):'WATERLOO   /   ON',1012,1393,24,gold,'sans-serif','right')
 return a
}

import {pulse} from './pulse.js'
import {EN} from './locale.js';
import {mulberry32} from './util.js';
import {outcome,alternative} from './life/detours.js';
import {chase} from './chase.js';
import {album} from './yearbook.js';
import './breaks.css';

const t=(zh,en)=>EN?en:zh;
const key='watlife-discoveries-v1';
const places={
 goose:[t('大鹅追人','Goose chase'),'SLC → MC','waterloo'],
 rank:['Ranking Day','WaterlooWorks','code'],
 desk:[t('DC 抢座','Find a desk'),'Davis Centre','study'],
 spice:[t('几道辣酱？','How many lines?'),'Lazeez','friends'],
 link:[t('冬季连廊','Out of the cold'),'MC → DC','home'],
 lore:[t('校园传说','Campus lore'),'Ring Road','write'],
 album:[t('毕业回忆相册','Campus yearbook'),'WatLife','home']
};
const button=(id,text,cls='')=>`<button class="${cls}" data-go="${id}">${text}</button>`;
export function mountBreaks({game,weather,d,shell,book,icon}){
 let cleanup=()=>{},round=0,offline=false,found={};
 const find=s=>d.querySelector(s);
 const stop=()=>{cleanup();cleanup=()=>{};d.classList.remove('breaks')};
 function read(){
   const o=JSON.parse(localStorage.getItem(key)||'{}');
   if(!o||typeof o!=='object'||Array.isArray(o))throw Error();
   return Object.fromEntries(Object.entries(o).filter(([k,v])=>['goose','desk','spice','link','bells','snow','moon','ties'].includes(k)&&Number.isInteger(v)&&v>0&&v<=12));
 }
 try{found=read()}catch{offline=true}
 function remember(id,n=1){
   if(!offline)try{found={...found,...read()}}catch{offline=true}
   found[id]=Math.max(found[id]||0,n);
   if(!offline)try{localStorage.setItem(key,JSON.stringify(found))}catch{offline=true}
 }
 const stars=()=>['bells','moon','snow'].filter(k=>found[k]).length;
 const date=()=>game.life.cal.dateText;
 const day=()=>Math.floor(game.life.now/86400000);
 function screen(id,html){
   shell(places[id]?.[0]||t('校园奇遇','Side trips'),'<div class="field">'+html+'</div>');
   d.classList.add('breaks');
   find('[data-back]').onclick=id?home:book;
   find('[data-back]').setAttribute('aria-label',id?t('返回奇遇','All side trips'):t('返回护照','Passport'));
   for(const b of d.querySelectorAll('[data-go]'))b.onclick=()=>open(b.dataset.go);
 }
 function home(){
   screen('',`<div class="season"><b>${EN?'Campus clock paused':'校园时钟已暂停'}</b><span>${date()}</span></div>
     <div class="trips">${Object.entries(places).map(([id,[name,label,img]])=>`<button data-go="${id}" style="--pic:url('/path-${img}.jpg')">
       <small>${label}</small><strong>${name}</strong><i>${id==='lore'?stars()+'/3':found[id]?'✓':'↗'}</i></button>`).join('')}</div>
     <footer>${offline?t('浏览器存储不可用，本次体验有效。','Browser storage unavailable. Session only.'):t('自由试玩。只有选择保存分支，才会新增人生。','Play freely. New lives are added only when you save them.')}</footer>`);
 }
 function branch(id,n){
   if(!game.canBranch){find('footer').textContent=t('请先完成面试或等待存档载入。','Finish the interview or wait until loading completes.');return}
   d.close();game.openParallel(false,{id,n})
 }
 function finish(id,n,note,score=0){
   remember(id);if(score)remember('ties',score);
   const own=game.life.canOuting(id);
   screen(id,`<div class="result" style="--pic:url('/path-${places[id][2]}.jpg')"><span>${places[id][1]}</span><strong>${outcome(id,n,EN)}</strong></div>
    <p>${note}${id==='goose'?t(' 最高纪录 '+(found.ties||0)+' 条。',' Best run · '+(found.ties||0)+' ties.'):''}</p>
    <div class="split"><small>${own?t('用当前人生预览','Preview your life'):t('用 Lin 的体验局预览','Preview Lin’s sample life')}</small>
    <strong>${EN?'What if you chose “'+outcome(id,alternative(id,n),true)+'”?':'如果改选「'+outcome(id,alternative(id,n),false)+'」呢？'}</strong>
    <button class="action" data-fork>${t('看看两条人生','Compare both lives')}</button></div>
    <div class="again">${button(id,t('再玩一次','Play again'))}${button('album',t('看相册','Yearbook'))}</div>
    <footer>${t('预览不会修改学期进度。每条人生每个游戏日各限一次。','Preview leaves your term intact. One event per type per game day in each life.')}</footer>`);
   find('[data-fork]').onclick=()=>branch(id,n);
 }
 function desk(timed=false){
   const r=mulberry32(day()+round++*777),seats=Array.from({length:12},(_,i)=>({win:i<4,plug:r()>.6,busy:r()>.55}));
   const good=Math.floor(r()*4);
   for(let i=0;i<4;i++)seats[i]={win:true,plug:i===good||i===(good+1)%4,busy:i===(good+1)%4};
   seats[5]={plug:true,busy:false};seats[10]={plug:false,busy:false};
   screen('desk',`<p>${t('电脑只剩 3% 电。抢一个窗边带插座的空位。','Battery at 3%. Find a free desk with power by the window.')}</p>
     <div class="window">☀　${t('窗边','Windows')}</div><div class="seats">${seats.map((s,i)=>`<button data-seat="${i}" ${s.busy?'disabled':''} aria-label="${i+1} · ${s.busy?t('有人','Taken'):s.plug?t('有插座','Power'):t('空位','Free')}"><b>${s.busy?'●':s.plug?'ϟ':'○'}</b>${i+1}</button>`).join('')}</div>
     <small>ϟ ${t('插座　○ 空位　● 有人','Power　○ Free　● Taken')}</small><p role="status">${t('选座后可以再换。','You can change seats before sitting down.')}</p>
     <button class="action" data-sit disabled>${t('坐下自习','Sit down')}</button>
     <button class="quiet" data-rush>${timed?t('切回不限时','Untimed mode'):t('挑战期末周 · 5 秒抢座','Finals rush · 5 seconds')}</button>`);
   find('[data-rush]').onclick=()=>desk(!timed);
   if(timed){
     const status=find('[role=status]');
     let left=5;
     const update=()=>status.textContent=t('还剩 '+left+' 秒，抢先选座！',left+'s to claim a seat!');
     update();
     const timer=setInterval(()=>{
       if(document.hidden)return;
       if(--left===0){clearInterval(timer);finish('desk',0,t('最后一张桌子被别人抢到了。','Someone else grabbed the last spot.'))}
       else update();
     },1000);
     cleanup=()=>clearInterval(timer);
   }
   let chosen=0;
   for(const b of d.querySelectorAll('[data-seat]'))b.onclick=()=>{
     if(timed){
       cleanup();
       for(const other of d.querySelectorAll('[data-seat]'))other.disabled=other!==b;
     }
     find('[data-seat][aria-pressed=true]')?.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');
     const s=seats[b.dataset.seat];chosen=s.win&&s.plug?2:1;
     find('[role=status]').textContent=chosen===2?t('有光，有电。完美。','Sunlight and a socket. Perfect.'):s.plug?t('有插座，离窗户有点远。','Power, but no view.'):t('没插座，只能用纸笔了。','No power. Pen and paper it is.');
     find('[data-sit]').disabled=false;
   };
   find('[data-sit]').onclick=()=>finish('desk',chosen,chosen===2?t('电脑充上了电，压力也小了些。','Your laptop is charging. One less worry.'):t('至少找到了座位。','At least you got a seat.'));
 }
 function spice(){
   const sauces=Array.from({length:10},(_,i)=>`<path d="M${78+i*16} 65q-6 16 1 35t-1 36" stroke-width="7" stroke-linecap="round" stroke="#ce3d23" fill="none"/>`).join('');
   const rice=Array.from({length:80},(_,i)=>`<circle cx="${54+i*41%210}" cy="${54+i*21%90}" r="${4+i%6}" fill="${['#af582d','#f3cc86','#e68a40','#cc874f'][i%4]}"/>`).join('');
   screen('spice',`<p>${t('明天早八。今晚的鸡肉饭，加几道辣酱？','8 AM lecture tomorrow. How many lines of hot sauce tonight?')}</p>
    <svg class="meal" viewBox="0 0 320 198"><rect width="320" height="198" rx="18" fill="#275653"/>
    <g transform="rotate(-6 160 99)"><rect x="29" y="25" width="262" height="152" rx="29" fill="#fff8dc"/><rect x="39" y="36" width="242" height="127" rx="23" fill="#f2d497"/>${rice}
    <path d="M63 67Q170 91 251 64Q273 70 251 80L62 94Q42 98 62 105L252 113Q272 118 251 123L62 134" fill="none" stroke="#fff8db" stroke-width="10" stroke-linecap="round"/><g id="sauces">${sauces}</g></g></svg>
    <div class="stepper"><button data-change="-1" aria-label="−">−</button><strong role="status"></strong><button data-change="1" aria-label="+">+</button></div>
    <input type="range" min="0" max="10" value="3" aria-label="${t('辣酱数量','Lines of hot sauce')}">
    <p data-warning></p><button class="action" data-eat>${t('就这么点','Place order')}</button>`);
   const slider=find('input');
   const update=()=>{
     const n=+slider.value;
     [...find('#sauces').children].forEach((p,i)=>p.style.opacity=i<n?1:0);
     find('[role=status]').textContent=outcome('spice',n,EN);
     find('[data-warning]').textContent=n<5?t('今晚解馋，明早照常。','A little kick. See you in class.'):t('今晚更解压，明早精力会少一些。','Less stress tonight. Less energy tomorrow.');
     find('[data-change="-1"]').disabled=!n;find('[data-change="1"]').disabled=n===10;
   };
   slider.oninput=update;update();
   for(const b of d.querySelectorAll('[data-change]'))b.onclick=()=>{slider.value=+slider.value+Number(b.dataset.change);update()};
   find('[data-eat]').onclick=()=>finish('spice',+slider.value,find('[data-warning]').textContent);
 }
 function link(){
   // Fictional schematic, not a wayfinding map.
   const nodes=[['MC'],['M3','QNC'],['SLC','PHY'],['EIT','C2'],['DC']];
   const safe=[0,1,1,0,0],path=[0];
   function draw(){
     const step=path.length,cold=path.reduce((s,v,i)=>s+Number(safe[i]!==v),0);
     const map=nodes.map((row,i)=>`<div>${row.map((code,j)=>`<span class="${path[i]===j?'here':''}">${code}</span>`).join('')}</div>`).join('');
     screen('link',`<p>${t('从 MC 到 DC。跟着实线走室内，虚线要吹风。','MC to DC. Solid lines stay indoors. Dashed lines go outside.')}</p>
       <div class="links">${map}${nodes.slice(1).map((row,i)=>row.map((_,j)=>{
         const x=(k,v)=>nodes[k].length===1?150:v?225:75;
         return `<svg viewBox="0 0 300 250" preserveAspectRatio="none"><path d="M${x(i,path[i]??safe[i])} ${25+50*i} L${x(i+1,j)} ${75+50*i}" stroke="${path[i+1]===j?'#ffcd6f':'#9bd9d6'}" stroke-width="3" ${j===safe[i+1]?'':'stroke-dasharray="4 5"'}/></svg>`;
       }).join('')).join('')}</div>
       <small>${t('游戏示意路线 · 非导航','Fictional route · not for navigation')} · ❄ ${cold}</small>
       <div class="again">${nodes[step].map((code,i)=>`<button data-node="${i}">${code}</button>`).join('')}</div>
       <button class="quiet" data-undo ${step===1?'disabled':''}>${t('退一步','Undo')}</button>`);
     find('[data-undo]').onclick=()=>{path.pop();draw()};
     for(const b of d.querySelectorAll('[data-node]'))b.onclick=()=>{
       path.push(+b.dataset.node);
       if(path.length<5)draw();else finish('link',cold,cold?t('还是吹了几段冷风。','A few chilly shortcuts.'):t('外套都不用穿就到了。','Made it without putting on a coat.'));
     };
   }
   draw();
 }
 function lore(){
   const {light,snow}=weather(),winter=game.life.cal.season==='W';
   const tales=[
     ['bells',light<=.78&&!snow,t('入夜前的第一班课','Before nightfall'),t('课铃响了。讲台上的鹅已经替你签完到了。','The bell rings. The goose at the lectern has already marked you present.')],
     ['moon',light>.78,t('夜里的 MC','MC after dark'),t('灯都灭了，粉领带上还亮着一道没解完的证明。','The lights are off. A half-finished proof glows on the pink tie.')],
     ['snow',snow||winter,t('雪天或冬季学期','Snow or winter term'),t('雪地上有两排脚印。走到 DC 门口，只剩下鹅掌印。','Two sets of tracks lead to DC. Only webbed footprints come back.')]
   ];
   screen('lore',`<div class="legends ${light>.78?'night':''}">${icon(1)}<strong>${date()}　·　${snow?'❄':light>.78?'☾':'☀'}</strong></div>
    <p>${t('用全景里的光线和降雪开关，找出三段校园怪谈。','Change the campus lighting and snow to find three tall tales.')}</p>
    ${tales.map(([id,ok,name,story])=>`<button class="tale" data-tale="${id}" ${ok||found[id]?'':'disabled'}><strong>${found[id]?'✓ ':ok?'✦ ':'○ '}${name}</strong><small>${found[id]?story:ok?t('点开传说','Reveal story'):t('还没到时候','Try different conditions')}</small></button>`).join('')}
    <button class="action" data-weather>${t('回全景调光线和天气','Open sky controls')}</button>`);
   for(const el of d.querySelectorAll('[data-tale]'))el.onclick=()=>{remember(el.dataset.tale);lore()};
   find('[data-weather]').onclick=()=>{d.close();if(!findMenu())document.body.classList.add('menu');document.getElementById('tod').scrollIntoView({block:'center'})};
 }
 function findMenu(){return document.getElementById('panel').offsetWidth}
 function open(id){
   if(Object.hasOwn(places,id))pulse(id)
   if(id==='rank')return branch(id);
   if(id==='goose')return chase({screen,find,t,day:day(),finish,onStop:fn=>cleanup=fn,round:round++});
   if(id==='album')return album({game,screen,find,t,found,stars:stars()});
   ({desk,spice,link,lore}[id]||home)();
 }
 return {open,stop};
}

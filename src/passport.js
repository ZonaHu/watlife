import {pulse} from './pulse.js'
import './passport.css';
import { EN } from './locale.js';
import { mulberry32 } from './util.js';

const t = (zh,en) => EN ? en : zh;
const key='watlife-passport-v1';
const names=[t('粉领带','Pink tie'),t('大鹅','Goose'),t('咖啡','Coffee'),t('书','Book'),t('匹克球拍','Paddle'),t('铅笔','Pencil')];
const drawings=[
  '<path fill="#f26796" d="M20 6h24l-5 13H25zM26 22h12l5 27-11 10-11-10z"/><path d="M24 39l15-9M23 48l18-11"/>',
  '<path fill="#faefcb" d="M5 33q13 6 23-2l8-9 8 16q-3 19-30 8z"/><path fill="#253640" d="M28 33q9-3 6-16-1-9 9-9 12 0 9 12l-8 5 1 12z"/><path fill="#fffdf2" d="M38 16q6 6 13 1-6 11-13 4z"/><path fill="#efa742" d="M52 13l9 6-10 1z"/><circle fill="white" stroke="none" cx="45" cy="13" r="2"/><path d="M23 51v5h6m6-6v6h6"/>',
  '<path d="M21 7l2 5-2 4m11-9 2 5-2 4m11-9 2 5-2 4M47 26q21-2 0 15"/><path fill="#ee9965" d="M12 23h36v16q0 11-10 11H22q-10 0-10-11z"/><path d="M9 55h45M14 32h32"/>',
  '<path fill="#9bccc0" d="M5 15q15-5 27 4 12-9 27-4v35q-16-4-27 3-11-7-27-3z"/><path d="M32 19v34M12 24l12 2m-12 6 12 2m16-8 12-2m-12 10 12-2"/>',
  '<path fill="#72bdaf" d="M8 48l13-12q-8-12 4-24 12-11 24 1t0 23Q38 48 27 42L15 55z"/><path d="M21 36l6 6M29 15l17 17M8 48l7 7"/><circle cx="47" cy="50" r="8" fill="#efc540"/>',
  '<path fill="#ffd577" d="M10 43L42 9l13 13-32 34-16 3z"/><path d="M11 43l12 13M17 49l26-27M36 16l12 12"/><path fill="#ef95a3" d="M42 9l5-5 13 13-5 5z"/>'
];
const icon=i=>'<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#23353d" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+drawings[i]+'</svg>';
const games={
 dc:[3,t('DC 自习桌','DC study break'),t('翻开卡片，找齐六对校园物件。','Flip the cards to match six campus pairs.')],
 pac:[4,t('PAC · 和鹅对打','PAC vs. Mr. Goose'),t('球落进金色区时点击球场，连击五次。','Tap as the ball enters the gold zone. Return five in a row.')],
 mc:[0,t('MC 夜访','MC after dark'),t('天黑以后，找找数学楼上那抹粉色。','Look for a flash of pink after dark.')]
};
const title=t('校园护照','Campus passport');
const best=(id,n)=>id==='pac'? t('最长 '+n+' 拍',n+' returns') : t('最少 '+n+' 步',n+' turns');
const count=s=>Object.keys(games).filter(id=>s[id]).length;
function read(){
 const values=JSON.parse(localStorage.getItem(key)||'{}');
 if(!values || Array.isArray(values) || typeof values!=='object')throw Error();
 return Object.fromEntries(['dc','pac','mc','rally'].filter(k=>Number.isSafeInteger(values[k])&&values[k]>0).map(k=>[k,values[k]]));
}
export function mountPassport({day, drawPhoto,game,weather}) {
 const launch=document.createElement('button'),d=document.createElement('dialog');
 let extras=null,serial=0;
 let scores={},offline=false, raf=0, timer=0, round=0,photo=false,sky=.5,renderKey='';
 try{scores=read()}catch{offline=true}
 launch.id='passport-btn';
 launch.setAttribute('aria-haspopup','dialog');
 document.querySelector('#panel section').append(launch);
 d.id='passport';d.setAttribute('aria-label',title);
 document.body.append(d);
 const $=s=>d.querySelector(s);
 function sync(){
   launch.innerHTML=icon(count(scores)===3?1:3)+'<span>'+title+'</span><b>'+count(scores)+' / 3</b>';
 }
 function award(id,n=1){
   if(!offline)try{scores={...scores,...read()}}catch{offline=true}
   if(id==='dc')scores.dc=Math.min(scores.dc||Infinity,n);
   if(id==='mc')scores.mc=1;
   if(id==='pac'){
     scores.rally=Math.max(scores.rally||0,n);
     if(n>=5)scores.pac=scores.rally;
   }
   if(!offline)try{localStorage.setItem(key,JSON.stringify(scores))}catch{offline=true}
   sync();
 }
 function stop(){
   serial++;extras?.stop();
   clearTimeout(timer);cancelAnimationFrame(raf);
   photo=false;renderKey='';d.classList.remove('finding');
 }
 function shell(name,body,home=false){
   stop();
   d.innerHTML='<header><button data-back aria-label="'+t('返回护照','Back to passport')+'" '+(home?'hidden':'')+'>←</button><h2>'+name+'</h2><button data-close aria-label="'+t('关闭','Close')+'">×</button></header>'+body;
   $('[data-close]').onclick=()=>d.close();
   $('[data-back]').onclick=book;
   d.scrollTop=0;
   $('h2').tabIndex=-1;$('h2').focus({preventScroll:true});
 }
 function book(){
   const full=count(scores)===3;
   const heading=full?t('三枚章，大鹅毕业！','Mr. Goose just graduated!'):t('两场课间游戏，一个夜间彩蛋','Two games and a night hunt');
   const items=Object.entries(games).map(([id,[i,name,desc]])=>{
     const n=scores[id];
     const label=n?(id==='mc'?t('找到粉领带了','Pink tie spotted'):best(id,n)):id==='pac'&&scores.rally?best(id,scores.rally)+' / 5':desc;
     return '<button class="stop" data-stop="'+id+'"><span class="seal '+(n?'inked':'')+'">'+icon(i)+'</span><span><strong>'+name+'</strong><small>'+label+'</small></span><b>'+(n?'✓':'›')+'</b></button>';
   }).join('');
   shell(title,'<div class="page"><div class="stripe">'+icon(1)+'<div><strong>'+heading+'</strong><small>'+t('游戏时钟暂停中','Campus clock paused')+'</small></div><b>'+count(scores)+'/3</b></div>'+items+
    (full?'<button class="action" data-card>'+t('打开毕业纪念卡','Open your grad postcard')+'</button>':'')+
    '<button data-extra class="more-trips">'+t('校园奇遇 · 大鹅追人等 7 项 →','Side trips · 7 more stories →')+'</button>'+
    '<footer>'+ (offline?t('存储不可用，集章仅本次有效。','Storage unavailable. Stamps last this session.'):t('印章仅存于此浏览器，各条人生共享。','Stamps stay in this browser across all lives.'))+'</footer></div>',true);
   for(const b of d.querySelectorAll('[data-stop]'))b.onclick=()=>play[b.dataset.stop]();
   $('[data-extra]').onclick=()=>more('trips');
   if(full)$('[data-card]').onclick=()=>postcard();
 }
 function postcard(gold=false){
   const unlocked=scores.dc<=8 || scores.pac>=10;
   const sparks=gold?'<g fill="#ffe891">'+[[44,55],[168,32],[225,93],[303,30],[318,127],[176,181],[72,192],[135,170]].map(([x,y])=>'<path transform="translate('+x+' '+y+')" d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z"/>').join('')+'</g><path fill="#ffce57" stroke="#7c4817" d="M229 125l14 7 9-10 4 15-13-3-10 9z"/><path fill="none" stroke="#ffce57" d="M6 6h328v226H6z"/>':'';
   const sky=gold?'#4a284f':'#152e46';
   const panes=Array.from({length:48},(_,i)=>'<rect x="'+(36+(i%8)*21)+'" y="'+(80+Math.floor(i/8)*14)+'" width="15" height="9" fill="'+(i%5===0||i%4===2?'#ffd797':'#435975')+'"/>').join('');
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 238" width="1020" height="714"><rect width="340" height="238" fill="'+sky+'"/><circle cx="270" cy="48" r="24" fill="#ffdc95"/><path fill="#8196a5" d="M26 70h180v115H26z"/>'+panes+'<svg x="58" y="66" width="108" height="109" viewBox="0 0 64 64">'+icon(0)+'</svg><path fill="#65a595" d="M0 170q95 21 184-6t156-8v82H0z"/><svg x="158" y="50" width="160" height="160" viewBox="0 0 64 64">'+icon(1)+'</svg><path d="M233 66l35-10 35 10-35 10z" fill="#141c25" stroke="#ffcc74" stroke-width="2"/><path d="M295 67v21" stroke="#ffcc74" stroke-width="3"/><g font-family="sans-serif" fill="#fff2d7" font-weight="bold"><text x="23" y="38" font-size="22">WatLife</text><text x="24" y="219" font-size="14">WATERLOO  ·  MC  /  DC  /  PAC</text></g>'+sparks+'</svg>';
   const edition=gold?t('金领结限定款','Gold bow tie edition'):t('毕业纪念卡','Grad postcard');
   const bonus=unlocked?'<button class="swap">'+(gold?t('看原版','Original edition'):t('换上金领结 ✦','Try the gold bow tie ✦'))+'</button>':'<footer>'+t('DC 用 8 步以内配完，或 PAC 连击 10 拍，解锁金领结版。','Finish DC in 8 turns or fewer or return 10 shots at PAC for a gold bow tie.')+'</footer>';
   shell(edition,'<div class="page">'+svg+'<p>'+t('数学楼的领带是借的。学位是鹅自己的。','Borrowed tie. Earned degree.')+'</p><a class="action" download="WatLife-Goose.svg">'+t('保存明信片','Save postcard')+'</a>'+bonus+'</div>');
   if(unlocked)$('.swap').onclick=()=>postcard(!gold);
   // Keep a vector fallback until this browser has rasterized the card locally.
   const link=$('a'),img=new Image();
   link.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
   img.onload=()=>{
     const canvas=document.createElement('canvas');
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
     const ctx=canvas.getContext('2d');
     if(!ctx)return;
     ctx.drawImage(img,0,0);
     link.href=canvas.toDataURL('image/png');
     link.download=gold?'WatLife-Gold.png':'WatLife-Goose.png';
   };
   img.src=link.href;
 }
 function memory(){
   pulse('dc')
   const cards=Array.from({length:12},(_,i)=>i%6), random=mulberry32(day()+7919*round++);
   for(let i=11;i>0;i--){const j=Math.floor(random()*(i+1));[cards[j],cards[i]]=[cards[i],cards[j]]}
   let first=-1,turns=0,pairs=0,miss;
   shell(games.dc[1],'<div class="page"><p>'+games.dc[2]+'</p><div class="cards">'+cards.map((_,i)=>'<button data-tile="'+i+'"></button>').join('')+'</div><p role="status"></p><button class="action" data-repeat>'+t('重新洗牌','Shuffle')+'</button></div>');
   const tiles=[...d.querySelectorAll('[data-tile]')];
   const show=(i,on)=>{
     tiles[i].innerHTML=on?icon(cards[i]):'<span>W</span>';
     tiles[i].classList.toggle('revealed',on);
     tiles[i].setAttribute('aria-label',(i+1)+' · '+(on?names[cards[i]]:t('翻牌','Flip')));
   };
   const update=()=>{$('[role=status]').textContent=pairs+' / 6   ·   '+turns+t(' 步',' turns')};
   const hide=()=>{if(miss){for(const i of miss)show(i,false);miss=null;clearTimeout(timer)}};
   tiles.forEach((tile,i)=>{
     show(i,false);
     tile.onclick=()=>{
       if(first===i||tile.disabled)return;
       hide();show(i,true);
       if(first<0){first=i;return}
       turns++;
       if(cards[first]===cards[i]){
         tile.disabled=tiles[first].disabled=true;
         pairs++;
       }else{miss=[first,i];timer=setTimeout(hide,950)}
       first=-1;update();
       if(pairs===6){
         const fresh=!scores.dc;award('dc',turns);
         $('[role=status]').textContent=(fresh?t('盖章成功','Stamped'):t('配对完成','All matched'))+' · '+turns+t(' 步',' turns')+' · '+best('dc',scores.dc);
         $('[data-repeat]').textContent=t('再来一局','Play again');
       }
     };
   });
   $('[data-repeat]').onclick=memory;update();
 }
 function rally(){
   pulse('pac')
   let running=false,score=0,phase=0,returning=false,previous=0,contact=1;
   const easy=matchMedia('(prefers-reduced-motion: reduce)').matches;
   shell(games.pac[1],'<div class="page"><p>'+games.pac[2]+'</p><button class="court" aria-label="'+t('点击发球或回球','Serve or return')+'">'+icon(1)+'<i class="net"></i><i class="zone"></i><i class="ball"></i>'+icon(4)+'</button><p role="status"></p><button class="action" data-serve></button><label><input type="checkbox" '+(easy?'checked':'')+'> '+t('慢速练习','Slow practice')+'</label></div>');
   const target=$('.court'),ball=$('.ball'),hit=$('[data-serve]'),slow=$('input'),status=$('[role=status]');
   hit.textContent=t('发球','Serve');status.textContent=scores.rally?best('pac',scores.rally):t('对手是 Mr. Goose。','Your opponent is Mr. Goose.');
   function end(early){
     running=false;slow.disabled=false;target.classList.remove('ready');
     status.textContent=(score>=5?t('拿到 PAC 印章！','PAC stamped!'):early?t('早了一点','A little early'):t('晚了一点','A little late'))+' · '+score+t(' 拍',' returns');
     hit.textContent=t('再发一球','Serve again');
   }
   function frame(now){
     if(!running||!d.open)return;
     const elapsed=previous?Math.min(65,now-previous):0;previous=now;
     const duration=Math.max(780,1600-score*85)*(slow.checked?1.65:1);
     phase+=elapsed/(returning?540:duration);
     if(phase>1){
       if(!returning){end(false);return}
       phase=0;returning=false;
     }
     const u=returning?contact*(1-phase):phase;
     ball.style.top=(14+76*u)+'%';
     ball.style.left=(50+((score-Number(returning))%2?1:-1)*15*Math.sin(Math.PI*u))+'%';
     target.classList.toggle('ready',!returning&&u>=.72);
     raf=requestAnimationFrame(frame);
   }
   function swing(){
     if(!running){
       score=phase=previous=0;returning=false;running=true;slow.disabled=true;
       hit.textContent=t('回球','Return');status.textContent='0 / 5';
       raf=requestAnimationFrame(frame);return;
     }
     if(returning)return;
     if(phase<.72){cancelAnimationFrame(raf);end(true);return}
     contact=phase;score++;returning=true;phase=0;target.classList.remove('ready');
     if(score>(scores.rally||0))award('pac',score);
     status.textContent=score===10?t('解锁金领结！10 拍','Gold bow tie! 10 returns'):score>=5?t('已盖章！连击 '+score+' 拍','Stamped! '+score+' returns'):score+' / 5';
   }
   hit.onclick=target.onclick=swing;
 }
 function hunt(){
   pulse('mc')
   shell(games.mc[1],'<button class="tie" aria-label="'+names[0]+'"></button><div class="hunt-bar"><p role="status">'+games.mc[2]+'</p><nav>'+[t('白天','Day'),t('黄昏','Sunset'),t('夜晚','Night')].map((n,i)=>'<button data-sky="'+i+'">'+n+'</button>').join('')+'</nav></div>');
   photo=true;d.classList.add('finding');
   const select=n=>{
     sky=n/2;
     $('[role=status]').textContent=n===2?t('夜幕降临。点一下粉领带。','After dark. Tap the pink tie.'):games.mc[2];
     for(const b of d.querySelectorAll('[data-sky]'))b.setAttribute('aria-pressed',String(+b.dataset.sky===n));
   };
   for(const b of d.querySelectorAll('[data-sky]'))b.onclick=()=>select(+b.dataset.sky);
   select(1);
   $('.tie').onclick=()=>{
     if(sky!==1){$('[role=status]').textContent=t('找对了！等天黑再点它。','Right spot. Tap it after dark.');return}
     award('mc');
     $('.tie').classList.add('found');
     $('[role=status]').textContent=t('找到粉领带！MC 已盖章。','Found the pink tie! MC stamped.');
     for(const b of d.querySelectorAll('[data-sky]'))b.disabled=true;
     $('.tie').disabled=true;
     const done=document.createElement('button');done.textContent=t('查看护照','See passport');done.onclick=book;
     $('nav').replaceChildren(done);done.focus();
   };
 }
 const play={dc:memory,pac:rally,mc:hunt};
 async function more(id){
   if(!extras){
     const seq=++serial;
     try{
       const {mountBreaks}=await import('./breaks.js');
       if(seq!==serial||!d.open)return;
       extras=mountBreaks({game,weather,d,shell,book,icon});
     }catch{book();$('footer').textContent=t('载入失败，请刷新后重试。','Could not load. Refresh to retry.');return}
   }
   extras.open(id);
 }
 const trips=document.createElement('button');
 trips.id='trips-btn';trips.textContent=t('校园奇遇 · 大鹅追人 ↗','Side trips · Goose chase ↗');
 launch.after(trips);
 const ride=document.createElement('a');ride.id='ride-link';ride.href=t('/?ride','/en.html?ride');ride.textContent=t('骑车逛校园 ↗','Campus ride ↗');trips.after(ride);trips.onclick=()=>open('trips');
 function open(id){
   if(d.open||document.querySelector('dialog[open]'))return;
   document.body.classList.remove('menu');
   d.showModal();
   if(id&&!play[id]){book();more(id)}else (play[id]||book)();
 }
 launch.onclick=()=>open();
 d.addEventListener('keydown',e=>e.stopPropagation());
 d.addEventListener('close',stop);
 sync();
 return {
   open,
   get active(){return d.open},
   frame(){
     if(!photo)return;
     const next=sky+'-'+innerWidth+'-'+innerHeight;
     if(next!==renderKey){drawPhoto(sky,$('.tie'));renderKey=next}
   }
 };
}

import {EN} from './locale.js';
import {outcome} from './life/detours.js';

export function album({game,screen,find,t,found,stars}){
  const life=game.life,p=life.player,stats=life.lifeStats(),mem=game.memories;
  const last=p?.transcript?.at(-1),friend=stats?.friends[0],job=p?.coop.job||p?.coop.history.at(-1);
  const trip=mem.events.filter(e=>e[1]==='outing').at(-1);
  const dates=life.cal.dateText;
  const grad=p?.status==='graduated';
  const pages=[
    {title:grad?t('毕业那年','Graduation'):t('我的校园','My campus'),pic:grad?'aisle':'home',
      over:dates+'   /   '+(p?'#'+mem.id+'   '+p.program.toUpperCase()+'   '+p.level:'WatLife'),
      cards:[
        ['study',p?.home||t('入住第一天','Move-in day'),p?last?.termId||t('第一个学期','My first term'):t('入学后记录宿舍与学期','Enrol to add your home and term')],
        ['friends',friend?.name||t('校园里的朋友','Friends on campus'),friend?friend.program.toUpperCase()+' · '+t('好友共 ','Friends · ')+stats.friendCount:t('交到朋友后会出现在这里','Meet a friend to fill this frame')]]},
    {title:t('我的岔路口','The road I took'),pic:job?.city==='Toronto'?'toronto':'waterloo',
     over:'#'+mem.id+'   /   '+(mem.origin?new Date(mem.origin.at).toISOString().slice(0,10):dates),
     cards:[
       [job?.research?'study':'code',job?.employer||t('下一份实习','My next co-op'),job?.city||t('等待匹配结果','Waiting for a match')],
       [trip?.[2]==='spice'?'friends':'aisle',trip?outcome(trip[2],trip[3],EN):t('另一种选择','A different choice'),trip?new Date(trip[0]).toISOString().slice(0,10):t('继续一条奇遇分支后点亮','Play a saved side trip to fill this frame')]]},
    {title:t('那些校园怪谈','Campus folklore'),pic:'write',over:t('本机收藏   /   所有人生','LOCAL COLLECTION   /   ALL LIVES'),
     cards:[['aisle',t('大鹅追人','Goose chase'),t('最多收集 '+(found.ties||0)+' 条领带',(found.ties||0)+' ties in one run')],
     ['waterloo',t('传说 ','Legends ')+stars+'/3',t('奇遇足迹 ','Trips played · ')+['desk','goose','link','spice'].filter(k=>found[k]).length+'/4']]}
  ];
  function show(i){
    const page=pages[i];
    screen('album',`<div class="folio"><button data-prev aria-label="${t('上一页','Previous')}">←</button><strong>${page.title} · ${i+1}/3</strong><button data-next aria-label="${t('下一页','Next')}">→</button></div>
      <canvas width="900" height="1200" role="img"></canvas>
      <a hidden class="action" download="WatLife-${i+1}.png">${t('保存这一页','Save this page')}</a>
      <button data-poster class="action">${t("制作人生海报","Make my poster")}</button>
      <footer>${t('在本机生成，仅含游戏记录。毕业时会换上毕业封面。','Created here using game memories. Graduate to unlock the graduation cover.')}</footer>`);
    find('[data-poster]').onclick=()=>game.yearbook();
    find('[data-prev]').onclick=()=>show((i+2)%3);
    find('[data-next]').onclick=()=>show((i+1)%3);
    const c=find('canvas'),ctx=c.getContext('2d'),a=find('a');
    c.setAttribute('aria-label',page.cards.map(([,h,b])=>h+' · '+b).join(' / '));
    const text=(s,x,y,size,color='#152f39',max=780)=>{
      ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui,sans-serif';
      ctx.fillText(s,x,y,max);
    };
    ctx.fillStyle='#f7f2df';ctx.fillRect(0,0,900,1200);
    text('WatLife',44,84,62);text('0'+(i+1)+'   /   03',691,78,28);
    text(page.over,48,138,28,'#32675f');
    ctx.fillStyle='#1e4850';ctx.fillRect(44,168,812,436);
    text(page.title,75,557,64,'#fff6df');
    function photo(name,x,y,w,h){
      const im=new Image();
      im.src='/path-'+name+'.jpg';
      return im.decode().then(()=>{
        const s=Math.max(w/im.naturalWidth,h/im.naturalHeight);
        ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
        ctx.drawImage(im,x+(w-im.naturalWidth*s)/2,y+(h-im.naturalHeight*s)/2,im.naturalWidth*s,im.naturalHeight*s);
        ctx.restore();
      }).catch(()=>{ctx.fillStyle='#285151';ctx.fillRect(x,y,w,h)});
    }
    const jobs=[photo(page.pic,44,168,812,436).then(()=>{
      const g=ctx.createLinearGradient(0,350,0,604);g.addColorStop(0,'#07213400');g.addColorStop(1,'#072134ed');
      ctx.fillStyle=g;ctx.fillRect(44,350,812,254);text(page.title,75,557,64,'#fff6df');
    })];
    page.cards.forEach(([pic,title,desc],k)=>{
      const y=632+k*218;
      jobs.push(photo(pic,44,y,242,194));
      text(title,312,y+82,37,'#142e38',536);text(desc,312,y+137,30,'#38635e',534);
    });
    ctx.fillStyle='#bdc1ac';ctx.fillRect(44,1084,812,3);
    text('W A T E R L O O     /     O N',44,1153,26);
    text('✦',790,1156,48,'#e25a81');
    Promise.all(jobs).then(()=>{if(c.isConnected){a.href=c.toDataURL('image/png');a.hidden=false}});
  }
  show(0);
}

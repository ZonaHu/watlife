// Branch-local vignettes for two specific matches. No grades, fake placement
// bonuses or random draws. Only the choices and their position are stored.
import {EN} from '../locale.js'
const t=(zh,en)=>EN?en:zh
export function route(l){
 const j=l.stats?.work
 if(j?.employer==='Goose Crossing Games'&&j.city==='Toronto'&&/数据工程|data engineering/i.test(j.role))return 'desk'
 if(j?.research&&j.city==='Waterloo'&&j.role.includes('Hollingsworth'))return 'board'
 return null
}
export function diary(l){
 const a=l.workday
 return a&&['desk','board'].includes(a.route)&&/^[01]{2}$/.test(a.answers)?a:null
}
const paths={
 desk:{
  place:'Toronto',host:'Maya',next:'tea',
  scenes:[
    [t('Maya · 数据工程师','Maya · Data engineer'),t('“你刚才只赢了一次吧？”','“You only won once, right?”'),
      t('测试服把同一场胜利记了两次。十点就要发版，Maya 把电脑转向你。','Your test win showed up twice. The build ships at ten. Maya turns her laptop around.'),
      t('和 Maya 一起追日志','Trace the events with Maya'),t('叫测试员 Dev 试试断线重连','Ask Dev in QA to reconnect')],
    [t('18:10 · 办公室露台','6:10 pm · Rooftop'),t('“下班再来一局？”','“Rematch after work?”'),
      t('你和 Maya 发现结算页重复发了消息。修好后，她拿着两杯咖啡在楼顶等你。','You and Maya catch a duplicate event on the results screen. She saves you a coffee upstairs.'),
      t('组队挑战隔壁组','Team up against the next pod'),t('约她每周一起看代码','Ask to pair every Friday')],
    [t('18:10 · 办公室露台','6:10 pm · Rooftop'),t('“Dev 还在找人测双人模式。”','“Dev needs a second player.”'),
      t('一断网，旧消息就又发了一次。Dev 录下了重现步骤，Maya 带着咖啡来谢你。','Reconnecting sent the same win again. Dev filmed the bug. Maya brings coffee to say thanks.'),
      t('留下来和 Dev 测一局','Play a round with Dev'),t('约 Dev 一起写回归测试','Build a regression test together')]
  ],
  ends:[
   ['Maya',t('周四的固定队友','Thursday doubles partner'),t('第一场你们输了。Maya 把队名改成了「只算一次」。','You lose the first match. Maya renames the team “Count Us Once.”')],
   ['Maya',t('每周五结对编程','Friday coding partner'),t('你的日历多了一个固定邀请。第一周，你来给 Maya 做代码评审。','A weekly invite lands on your calendar. First up, you review Maya’s code.')],
   ['Dev',t('试玩组的新搭档','Playtest partner'),t('Dev 给你留了第二个手柄。下一款游戏的试玩名单上也有你。','Dev saves you controller two and puts you on the next playtest list.')],
   ['Dev',t('测试工具合作者','QA collaborator'),t('你们的测试在周一拦住了另一个重复计分的 bug。Dev 把你的名字写进了更新日志。','Your test catches another double score on Monday. Dev credits you in the release notes.')]
  ]
 },
 board:{
  place:'Waterloo',host:'Prof. Hollingsworth',next:'poster',
  scenes:[
    [t('Hollingsworth 教授 · MC','Prof. Hollingsworth · MC'),t('“找一条记录，要读完一百万条？”','“Do we need to read every row?”'),
     t('查询跑了 2.8 秒。教授递给你一支粉笔，等你在白板上画出下一步。','Your query took 2.8 seconds. The professor hands you the chalk.'),
     t('和教授画出索引路径','Sketch the index with the prof'),t('找研究生 Jo 一起跑基准测试','Benchmark with Jo, a grad student')],
    [t('16:00 · 研究海报展','4 pm · Poster session'),t('“我来讲，你答问题？”','“I’ll present. You take questions?”'),
     t('索引把查询缩短到 14 毫秒。Jo 指着你们的海报，教授正带着第一批观众走过来。','The index gets it down to 14 ms. Jo points at your poster as the professor brings over the first visitors.'),
     t('接过粉笔，解释为什么更快','Explain why the index works'),t('请 Jo 一起演示查询','Run a live demo with Jo')],
    [t('16:00 · 研究海报展','4 pm · Poster session'),t('“他们问，换一组数据还管用吗？”','“Does it work on other data?”'),
     t('你们复现了 14 毫秒的结果。Jo 把新的数据集拷到了笔记本里。','You reproduced the 14 ms result. Jo has a fresh dataset on the laptop.'),
     t('当场用新数据再跑一次','Try the new data together'),t('和教授讨论极端情况','Discuss edge cases with the prof')]
  ],
  ends:[
   ['Prof. Hollingsworth',t('下周组会主讲','Next lab meeting speaker'),t('散场后，教授把下周组会的第一栏留给了你。题目就是今天这张图。','The professor gives you the first slot at next week’s lab meeting. Bring that diagram.')],
   ['Jo',t('数据库演示搭档','Demo partner'),t('Jo 邀你一起给下一届本科生带实验。你负责白板，她负责现场演示。','Jo invites you to teach the next lab. You get the whiteboard, Jo gets the demo.')],
   ['Jo',t('新实验的合作者','Research partner'),t('新数据慢了三倍。你和 Jo 约好周三在 DC 见，查清楚为什么。','Three times slower. You and Jo book a table at DC on Wednesday to find out why.')],
   ['Prof. Hollingsworth',t('周五论文讨论班','Friday reading group'),t('教授把论文发给你，在第一页圈出了一个问题。周五见。','The professor emails you a paper with a question circled on page one. See you Friday.')]
  ]
 }
}
export function memory(l){
 const m=diary(l)
 return m?paths[m.route].ends[parseInt(m.answers,2)]:null
}
export function dayButton(l,i,current=false){
 const key=route(l)||diary(l)?.route
 if(!key)return ''
 const record=memory(l)
 const name=record?record[0]:paths[key].host
 const title=record?record[1]:key==='desk'?t('走进工作室','Visit the studio'):t('去实验室','Visit the lab')
 return `<button type="button" data-day="${i}"><span>${record&&(current||!route(l))?t('实习手记 · ','Work journal · '):''}${name}</span><strong>${title} ↗</strong></button>`
}
export function view(key,answers,saved=false,current=false){
 const path=paths[key],stage=answers.length,clip=stage?path.next:key
 const [byline,title,body,one,two]=stage===2?path.ends[parseInt(answers,2)]:path.scenes[stage?1+Number(answers[0]):0]
 const button=(a,label,cls='')=>`<button type="button" class="${cls}" data-step="${a}">${label}</button>`
 const finished=stage===2
 return `<section class="work-story">
   <div class="work-film"><video muted playsinline controls preload="metadata" poster="/day-${clip}.jpg" src="/day-${clip}.mp4" aria-label="${path.place}"></video></div>
   <div class="work-script">
    <small>${path.place}　/　${finished?t('实习手记','Work journal'):stage?'02 · 02':'01 · 02'}</small>
    <h4>${byline}</h4><h3>${title}</h3>
    <p>${body}</p>
    ${finished?button('back',current?t('回到时间节点','Back to moments'):t('回到两条人生','Back to both lives'),'gold')+button('again',saved?t('另存一种选择','Try a new branch'):t('重选这一天','Try again')):
      button('0',one,'gold')+button('1',two)}
    <small>${finished?(saved?t('已保存在这条人生的实习手记中。','Saved in this life’s journal.'):t('先回到结果页，选「保存两条人生」保留手记。','Choose Save both lives on the results page to keep this journal.')):''}</small>
    ${finished?'':button('back',t('← 返回','← Back'),'quiet')}
   </div>
 </section>`
}

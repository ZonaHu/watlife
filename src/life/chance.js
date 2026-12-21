// All flavour text is reconstructed on replay. Only reply choices enter the log.
import {EN} from '../locale.js'
const t=(zh,en)=>EN?en:zh
const scene=(art,text,...options)=>({art,text,options})

export function newStory(key,h){
 const [a,b,c]=h.map(x=>x.answer)
 if(key==='mc'){
  if(a==null)return scene('class',t('MC 1085。老师讲到第三块黑板了，我还在抄第一块。你有照片吗？','MC 1085. He’s on board three. I’m still copying board one. Got a photo?'),t('下课一起把证明补出来','Rebuild the proof after class'),t('发过去，圈出我也没懂的那行','Send it with my question circled'))
  if(b==null)return a?scene('study',t('你圈的那行真的漏了一个负号。老师说下次让咱俩来找错。','Your circle caught a missing minus sign. We’ve been appointed official typo hunters.'),t('做一份勘误表','Start an errata sheet'),t('把负号印成贴纸','Print minus-sign stickers')):
    scene('write',t('你留下的半页证明还在我包里。周三有新生问我能不能讲一次。','I still have our half-page proof. A first-year asked if we could teach it on Wednesday.'),t('借间教室开小课','Book a room to teach it'),t('录一版三分钟语音','Record a three-minute version'))
  if(c==null)return scene(b?'home':'class',[
   t('第一排坐着我们的 TA。他举手问，下周能带朋友来吗？','Our TA sat in the front row. He asked if he could bring a friend next week.'),
   t('有人把我们的证明当睡前播客听。要录最后一期了。','Someone falls asleep to our proofs. One last episode?'),
   t('勘误表最后一行是老师亲手写的：谢谢两位。','Our prof wrote the last line of the errata sheet. “Thank you both.”'),
   t('我的滑板车丢了。靠你那张负号贴纸找回来了。','I lost my scooter. Your minus sticker got it back to me.')
  ][2*a+b],t('留一份给明年的 1A','Pass it down to next year’s 1As'),t('藏进咱俩的毕业纪念册','Save it for our yearbooks'))
  return scene('friends',c?t('翻开纪念册，最早那张照片上还有半个你的后脑勺。','I opened the yearbook. Half the first photo is still the back of your head.'):a?t('新生寄回来一个加号，说我们还差一笔。','The first-years sent us a plus sign. Said we were one stroke short.'):t('新生接手了。第一期就把咱俩的证明缩成了两行。','The new students took over. Our proof is down to two lines.'))
 }
 if(a==null)return scene('home',t('SLC 的微波炉前排了七个人。我俩的饭还有救吗？','Seven people ahead of me at the SLC microwave. Any hope for our lunches?'),t('一起去排另一台','Scout the other microwave together'),t('给你留座，今天吃凉的','Save a seat and eat cold lunch'))
 if(b==null)return a?scene('friends',t('你留的那个位子成了实习吐槽角。隔壁桌想加入。','Your table turned into a co-op vent circle. The next table wants in.'),t('组个拒信读书会','Start a rejection letter club'),t('午饭时间不聊求职','Make lunch a job-free zone')):
   scene('study',t('咱俩找到的那台也坏了。要不要做个微波炉地图，当作品集？','Our backup microwave broke too. A microwave map for the portfolio?'),t('我写代码，你去踩点','I’ll code, you scout'),t('手绘一张贴在门口','Draw one and tape it to the door'))
 if(c==null)return scene(a?'friends':'code',[
  t('面试官点开了地图，当场报了一个 bug。','My interviewer opened the map and filed a bug on the spot.'),
  t('地图上多了一行小字：周三中午，这里有免费饺子。','Someone wrote “free dumplings, Wednesdays” on our map.'),
  t('收到 offer 了！拒信读书会规定，得请你们吃饭。','Got an offer! Club rules say lunch is on me.'),
  t('整个学期，每周三我都能有半小时忘掉 WaterlooWorks。','Every Wednesday this term I got thirty minutes without WaterlooWorks.')
 ][2*a+b],t('这周三还坐老地方','Same table this Wednesday?'),t('约好下次实习再见','Meet up on our next work term'))
 return scene(c?'toronto':'friends',c?t('我在办公室找到一台没人排队的微波炉。终于轮到我给你留座了。','Found an office microwave with no queue. My turn to save you a seat.'):t('今天看到两个新生坐在咱们的位置上，也在分一盒饭。','Two first-years were in our seats today. Sharing lunch, just like us.'))
}
export function token(key,h){
 const [a,b,c]=h.map(x=>x.answer)
 if(key==='mc')return c!=null?(c?t('黑板合照','Blackboard photo'):t('传给 1A 的笔记','Notes for 1A')):b==null?(a?t('丢失的负号','Missing minus'):t('半页证明','Half a proof')):[t('周三小课','Wednesday class'),t('睡前证明','Bedtime proofs'),t('签名勘误表','Signed errata'),t('负号贴纸','Minus sticker')][a*2+b]
 if(key==='slc')return c!=null?(c?t('实习午餐约定','Lunch pact'):t('周三老位子','Wednesday table')):b==null?(a?t('留座纸条','Reserved seat'):t('微波炉线索','Microwave tip')):[t('微波炉地图','Microwave map'),t('手绘路线','Hand-drawn map'),t('拒信读书会','Rejection club'),t('无求职午餐','Job-free lunch')][a*2+b]
 const item=h.at(-1)
 return deck[item.event].tokens[item.answer]
}
const card=(art,zh,en)=>{const [text,a,b,x,y,u,v]=t(zh,en);return {...scene(art,text,a,b),after:[x,y],tokens:[u,v]}}
const deck=[
 card('waterloo',['Ring Road 被鹅封路了。有个新生快迟到了。','带他绕路','发张安全路线图','他后来也带了一队新生绕路。','你的地图成了群头像。','护鹅小队','绕鹅地图'],
 ['A goose blocked Ring Road. A first-year is late.','Walk them around it','Send a detour map','They guided a whole group around it later.','Your detour map became our group icon.','Goose patrol','Goose detour']),
 card('code',['通宵写完的项目，演示前五分钟跑不起来了。','一起查日志','换成录屏演示','查出来了，文件名里有个空格。','录屏救了场。现在每次都录。','最后一次提交','备用录屏'],
 ['Our project died five minutes before the demo.','Read the logs together','Use a screen recording','Found it. A space in the filename.','The recording worked. I always make one now.','Last commit','Backup video']),
 card('friends',['校报征集一张最有滑铁卢味道的照片。','去拍 DC 排队','投一张空荡荡的 PAC','排队照登上了封面。','空场照下有人留言：我还在做这场梦。','校报封面','空考场'],
 ['The paper needs a photo that screams Waterloo.','Photograph the DC queue','Send an empty PAC','The queue made the cover.','Someone commented “I still have this dream.”','Front page','Empty PAC']),
 card('home',['宿舍厨房多了二十个没署名的饺子。','一起找失主','贴张招领启事','失主分了我们一半。','启事下面多了一份食谱。','十个饺子','神秘食谱'],
 ['Twenty unclaimed dumplings in residence.','Find the owner','Put up a lost notice','The owner gave us half.','Someone posted the recipe under our note.','Ten dumplings','Mystery recipe']),
 card('study',['DP 电梯停了，楼上还有本今天到期的书。','走楼梯去拿','帮我查续借','数错楼层了，多爬一层。','续借成功。我终于读完了序言。','楼梯纪录','续借回执'],
 ['The DP lift is out. My book upstairs is due today.','Take the stairs','Help me renew it','We climbed an extra floor by mistake.','Renewed! Finally finished the preface.','Stair record','Renewal slip']),
 card('work',['社团展位只剩一张折叠桌和一支笔。','一起摆摊','画张招新海报','招到了三个人，还有一只鹅。','海报被隔壁设计社借走了。','社团名册','招新海报'],
 ['Clubs Day. One folding table, one pen.','Staff the table','Draw a recruiting poster','Three signups and a goose.','The design club borrowed our poster.','Club roster','Club poster']),
 card('write',['MC 里捡到一本笔记，最后一页写着一首歌。','去失物招领处','把旋律哼给我听','失主送了两张演出票。','歌名居然是《又一份作业》。','演出票','手写乐谱'],
 ['Found a notebook in MC. There’s music on the last page.','Visit lost and found','Hum it for me','The owner sent us concert tickets.','It was called “Another Assignment”.','Concert tickets','Sheet music']),
 card('aisle',['末班 ION 快到了，朋友的车链掉了。','停下帮忙','发过去公交时刻表','车修好了，我们骑回了家。','他赶上了最后一班车。','车链印','末班车票'],
 ['Last ION coming. Our friend’s bike chain just fell off.','Stop and fix it','Send the bus timetable','Fixed it. We rode home together.','He made the last bus.','Chain mark','Last ticket'])
]
// A separate seeded shuffle per cycle; opening mail never advances simulation RNG.
export function draw(seed,program,home,id){
 const term=Number(id.slice(0,4))*3+'WSF'.indexOf(id.at(-1))-2026*3-2
 let n=seed^Math.imul(1+Math.floor(term/deck.length),2654435761)
 for(const ch of program+home)n=Math.imul(n^ch.charCodeAt(0),16777619)
 const order=deck.map((_,i)=>i)
 for(let i=order.length-1;i;i--){
  n=(Math.imul(n,1664525)+1013904223)>>>0
  const j=Math.floor(n/4294967296*(i+1))
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 return order[(term%order.length+order.length)%order.length]
}
export function surprise(history,event){
 const last=history.at(-1),card=deck[event]
 const echo=last?deck[last.event].after[last.answer]:''
 return card?{...card,echo,previousArt:last&&deck[last.event].art}:scene('friends',echo)
}

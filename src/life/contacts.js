// Only stable thread keys and answers enter the save. Resolve the dialogue in
// the current locale, even for a conversation started in another language.
import {newStory,token,surprise} from './chance.js'
import {EN} from '../locale.js'
export const threads=['dc','pac','mc','slc','ring']
export const validReply=(key,n)=>threads.includes(key)&&(n===0||n===1)
const t=(zh,en)=>EN?en:zh
export const title=key=>key==='ring'?t('学期奇遇','Term surprise'):key==='mc'?t('MC 的半页证明','Half a proof'):key==='slc'?t('SLC 午饭搭子','Lunch at SLC'):key==='dc'?t('DC 的插座','The DC outlet'):t('PAC 那张照片','The PAC photo')
export const termLabel=id=>EN?({F:'Fall',W:'Winter',S:'Spring'}[id.at(-1)]+' '+id.slice(0,4)):id.slice(0,4)+({F:' 秋',W:' 冬',S:' 春'}[id.at(-1)])
export const label=n=>[t('认识的人','Acquaintance'),t('朋友','Friend'),t('好朋友','Close friend')][n]
const scene=(art,text,a,b)=>({art,text,options:a?[a,b]:[]})
export function episode(key,history,event){
 if(key==='mc'||key==='slc')return newStory(key,history)
 if(key==='ring')return surprise(history,event)
 const [a,b,c]=history.map(h=>h.answer)
 if(key==='dc'){
  if(a==null)return scene('study',t('你也在 DC 群里吧？我电脑剩 2%，靠窗那排到底哪个插座有电？','Saw you in the DC chat. I’m at 2%. Which outlet by the windows actually works?'),
    t('二号桌。来吧，插排还有空。','Desk 2. Share my power bar.'),t('发一张标着坏插座的平面图','Send a map of the dead outlets'))
  if(b==null)return a===0?scene('code',t('还记得那根插排吗？靠它交上的项目拿到面试了。我一紧张就语速翻倍……','That power bar saved my project. Now I have an interview and I talk at 2× speed when I’m nervous.'),
    t('我来当面试官，开个视频？','Video call? I’ll be the interviewer.'),t('给你录一遍我的开场白。','I’ll record my intro for you.')):
    scene('write',t('你的图被传了六个群。昨天我去插第三个，发现有人给它贴了张遗照。','Your map made it into six group chats. Someone put a tiny memorial on outlet three.'),
    t('一起做个实时版？','Let’s build a live version.'),t('打印一份，给新生留着。','Print it for the first-years.'))
  if(c==null){
   if(a===0)return scene(b?'home':'work',b?t('我听了你那段录音二十遍。面试开头差点报成你的名字。你那边怎么样？','I played your intro twenty times. Almost introduced myself as you. How’s your term going?'):t('面试官问了你陪我练的那题！这次换你坐对面？','They asked the exact question we practised! Want to swap seats this time?'),
    t('发去一段没剪过的自我介绍','Send my unedited intro'),t('先不聊工作了。周五打个电话？','No shop talk. Call on Friday?'))
   return scene(b?'aisle':'code',b?t('有人把纸质地图折成了小册子，还给我寄了一本。封底留给我们了。','A first-year folded our map into a zine. They left us the back cover.'):t('我们的网站收到第一条报错：“插座没坏，是我没带充电器。” 要加点什么？','First bug report on our site. “Outlet works. Forgot my charger.” What should we add?'),
    t('加一栏可以借充电器的地方','List charger loans'),t('写上第三个插座的生平','Write an obituary for number three'))
  }
  return scene(a?'write':'friends',a?(c?t('新生还在给三号插座献花。我把第一版地图裱起来了。','People still leave flowers at number three. I framed our first map.'):t('借充电器那栏救了我。今天又是 2%，这次轮到我把插排借出去了。','Our loan list saved me at 2% again. Today I lent someone my power bar.')):(c?t('周五的电话打了仨小时。一次都没提 Co-op。下周老时间？','Three hours on Friday and neither of us said “co-op” once. Same time next week?'):t('我把你第一次练习的录音发回来了。听到最后，我还在小声给你鼓掌。','Sent back your first practice take. Listen to the end. That’s me clapping.')))
 }
 if(a==null)return scene('friends',t('PAC 门口这张合照，鹅刚好把我挡严实了。你会修图吗？','A goose is covering my entire face in our PAC group shot. Can you fix it?'),
   t('我把自己也换成鹅，陪你。','I’ll give myself a goose head too.'),t('我有一张没挡住的，私发你。','I have a clean shot. DMing you.'))
 if(b==null)return a===0?scene('friends',t('双鹅头像火了。有人问咱俩是不是羽毛球双打搭档。要不要来真的？','Our two-goose picture got us mistaken for a badminton duo. Should we make it official?'),
   t('报名。队名就叫羽绒服。','Sign us up as The Down Jackets.'),t('我当摄影，帮你拍第一场。','I’ll photograph your first match.')):
   scene('aisle',t('谢谢你没往群里发。照片我寄给我妈了，她说想看看我每天经过的地方。','Thanks for keeping it private. Mum loved it. Now she wants to see my walk to class.'),
   t('一起拍一条从宿舍到 MC 的路线','Make a photo walk to MC'),t('把夜里的粉领带画给她吧。','Sketch the pink tie at night'))
 if(c==null)return scene(a?'waterloo':'friends',[
   t('羽绒服首战 0 比 21。好消息，我们的合照终于没有鹅了。怎么纪念？','The Down Jackets lost 0–21. Good news, no geese in the team photo. What do we do with it?'),
   t('你抓拍到我第一次得分了。仔细看，观众席上就一只鹅。','You caught my first point on camera. Zoom in. Our entire audience is one goose.'),
   t('我妈照着咱们拍的路线，自己找到 MC 了。她想回寄张明信片。','Mum followed our photos all the way to MC. She wants to send a postcard back.'),
   t('我妈把咱们画的粉领带缝在围巾上了。她问还有谁想要。','Mum stitched our pink tie onto a scarf. She wants to know who else needs one.')
 ][a*2+b],a?(b?t('给下届新生也织一条','Make one for a first-year'):t('寄给宿舍前台','Send it to the residence desk')):t('挂在 PAC 社团摊位上','Put it on our club table'),t('给我们俩各留一份','Keep a copy for each of us'))
 return scene('friends',c?t('我的那份就放在桌上。你看，边上还是第一次那张，鹅挡着脸的。','Mine’s on my desk next to our first photo. The one where I’m all goose.'):
   a?(b?t('今天收到了新生戴着围巾的照片。粉领带还是歪的，跟咱们画的一样。','A first-year just sent a photo. The tie on the scarf is still crooked, just like our sketch.'):t('前台贴出了那张明信片。现在有人跟着我们走去上第一节课了。','Residence put up the postcard. Someone used it to find their first class.')):
   b?t('社团招到第一位摄影师了。对方问那只鹅下次还来吗。','We recruited a photographer. They want to know if the goose is a regular.'):t('新队员说，看到 0 比 21 的照片就敢报名了。训练见。','Our new teammate said the 0–21 photo gave them the courage to join. See you at practice.'))
}

// Shared objects distinguish paths even when ordinary class and meal interactions
// brought both friendships to the same closeness.
export function keepsake(who){
 const [a,b,c]=who.history.map(h=>h.answer)
 if(a==null)return ''
 if(['mc','slc','ring'].includes(who.key))return token(who.key,who.history)
 const dc=who.key==='dc'
 if(b==null)return dc?[t('共用的插排','Shared power bar'),t('坏插座地图','Outlet map')][a]:
   [t('双鹅头像','Two-goose portrait'),t('私藏合照','Private photo')][a]
 if(c==null)return (dc?[t('模拟面试搭档','Interview buddies'),t('开场白录音','Voice note'),t('插座地图开发组','Map developers'),t('新生小册子','First-year zine')]:
   [t('羽绒服双打队','The Down Jackets'),t('场边摄影师','Courtside photographer'),t('去 MC 的相册','Photo walk to MC'),t('粉领带手绘稿','Pink tie sketch')])[2*a+b]
 if(dc)return (a?[t('充电器借用指南','Charger guide'),t('三号插座讣告','Outlet obituary')]:
   [t('录音里的掌声','Applause on tape'),t('周五的三小时','Three hours on Friday')])[c]
 return c?t('桌上的纪念品','Desk souvenir'):
   [t('0 比 21 的合影','0–21 team photo'),t('第一分的抓拍','First point'),t('宿舍明信片','Residence postcard'),t('粉领带围巾','Pink tie scarf')][2*a+b]
}

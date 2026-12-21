// Monetary units are thousands of fictional CAD. A financing round never pays
// the founder. Personal assets exclude unlisted shares, including at year 10.
import {EN} from '../locale.js'
export const t=(z,e)=>EN?e:z
export const money=v=>(v<0?'−':'')+'$'+(Math.abs(v)>=1e6?(Math.abs(v)/1e6).toFixed(2)+'B':Math.abs(v)>=1000?(Math.abs(v)/1000).toFixed(2)+'M':Math.round(Math.abs(v))+'k')
const clamp=n=>Math.max(0,Math.min(100,Math.round(n)))
export const years=13
export const titles={
 unicorn:t('独角兽创始人','Unicorn founder'),sold:t('公司被收购','Acquired'),bay:t('硅谷工程师','Cali or bust'),
 prof:t('回 MC 当教授','Back at MC'),research:t('研究员','Research scientist'),toronto:t('在多伦多安家','Toronto roots'),
 cafe:t('回滑铁卢开咖啡店','The coffee shop'),serial:t('连续创业者','Serial founder'),retired:t('提前退休','Early retirement'),
 founder:t('独立创业者','Independent founder'),reset:t('从头再来','Starting over'),seattle:t('西雅图技术主管','Seattle tech lead')
}
export const cities={sf:'San Francisco',palo:'Palo Alto',sea:'Seattle',tor:'Toronto',loo:'Waterloo'}
const roots={mc:'MC 1085',slc:'SLC',dc:'DC',pac:'PAC',ring:'Ring Road'}
export function campus(life,plan,diary){
 const p=life?.player
 if(!p)return {mode:'demo',grad:2031,program:'SE',funds:8,health:84,friends:5,coop:4,research:1,offer:true,alumni:'MC 1085',peer:'Emma',bond:2,project:'mc',seed:231,completed:[],origin:'Toronto'}
 const L=life.lifeStats(),P=life.path()
 const who=(p._contacts?life.contacts():[]).filter(c=>c.history.length)
 .sort((a,b)=>(b.level-a.level)*5+b.history.length-a.history.length)[0]
 const friend=who||L.friends[0]
 const co=p.coop.history
 const bay=co.some(j=>['San Francisco','Palo Alto'].includes(j.city))||['San Francisco','Palo Alto'].includes(p.coop.job?.city)
 const grad=p.status==='graduated'
 const completed=plan?.picks||[]
 return {mode:grad?'real':'preview',grad:grad?parseInt(p.gradTerm):parseInt(life.term.id)+Math.max(1,Math.ceil((8-p.transcript.length)/2)),
 program:p.program.toUpperCase(),funds:Math.round(L.money/1000),health:L.health,friends:L.friendCount,coop:co.length,
 research:(P?.uraTerms||0)+(P?.letters||0)+(p.outcome?.type==='grad'?3:0),offer:p.outcome?.type==='job'||!!P?.offers?.length,
 alumni:plan?.alumni||roots[who?.key]||(diary?'Co-op':t('同班','Class')),peer:plan?.peer||friend?.name.split(' ')[0]||diary?.[0]||t('同学','a classmate'),bay,mentor:diary?.[0]||'',
 bond:plan?Math.max(plan.bond,life.contacts().find(c=>c.key===plan.project)?.level||0):who?.level??(friend?.good?2:friend?1:0),project:plan?.project||who?.key||'',fixedCali:plan?.cali,seed:plan?.seed??(p.id+co.length*71+(who?.id||0)),completed,origin:co.at(-1)?.city||''}
}
function luck(s,salt){
 let a=(s.seed+Math.imul(s.i+3,7919)+salt*314159)>>>0
 a=Math.imul(a^(a>>>16),0x45d9f3b);a=Math.imul(a^(a>>>16),0x45d9f3b)
 return ((a^(a>>>16))>>>0)%100
}
export function initial(c){
 return {...c,i:0,track:'campus',city:'loo',wealth:c.funds,hours:36,trust:40+18*c.bond,connected:true,
  skill:2+Math.min(4,c.coop),paper:c.research,network:(c.offer?2:0)+(c.bay?3:0)+(c.mentor?1:0),team:false,partner:false,stake:0,cash:0,value:0,
  product:0,sales:0,attempt:0,round:0,streak:0,losses:0,payout:0,price:0,breaks:0,yearsTeaching:0,promotions:0,
  story:'',events:[],picks:[]}
}
const add=(id,z,e,zh,en)=>({id,title:t(z,e),note:t(zh,en)})
const launch=s=>add('found',s.attempt?'再创一家公司':'去硅谷创业',s.attempt?'Try another startup':'Found a startup',s.team&&s.connected?'和 '+s.peer+' 一起，平分股权':'独自开工，自己承担成本',s.team&&s.connected?'Split ownership with '+s.peer:'Go solo and cover the costs')
const rest=()=>add('cafe','回滑铁卢开咖啡店','Open a Waterloo café','用积蓄换回周末','Spend savings to get weekends back')
const canada=()=>add('tor','在多伦多安家','Settle in Toronto','稳定收入，留时间给朋友','Steady pay and time for friends')
const coast=()=>add('bay','去湾区写代码','Take the Bay Area job','高薪，高房租，长工时','High pay, high rent, long hours')
const retire=()=>add('retire','提前退休','Retire early','从积蓄里支付生活费','Live off savings')
const canRetire=s=>s.wealth>=1500&&s.track!=='retired'
export function menu(s){
 const n=s.peer
 if(s.i>=years)return []
 if(!s.i)return [add('hack','和 '+n+' 参加 Hack the North','Hack the North with '+n,'一起熬夜，做出原型','Build a prototype and a partnership'),add('solo','自己做个小项目','Ship a solo project','保留所有权，多练技术','Own the work and build skills'),add('lab','去教授的实验室','Join a research lab','跟导师做第一份研究','Find a mentor and start a paper')]
 if(s.i===1)return [s.bay?add('cali','联系湾区实习导师','Call my Bay Area mentor','从这份 Co-op 接上创业线','Ask for two introductions'):add('cali','争取 California Co-op','Apply for a California co-op','项目和实习经历影响结果','Experience improves your chances'),add('ura','留校做研究','Do research in Waterloo','积累论文和推荐信','Build a publication record'),add('local','去多伦多实习','Intern in Toronto','攒启动资金，也能常见面','Save up and stay close')]
 if(s.i===2)return [add('velocity','带原型去 Velocity','Pitch at Velocity','验证需求，找第一批用户','Find early users before moving'),add('return','争取全职 Offer','Pursue a return offer','为毕业后的工作做准备','Line up a job after graduation'),add('phd','申请博士','Apply for a PhD','争取研究资助','Seek a funded research position')]
 if(s.i===3)return [launch(s),coast(),add('school','留在 Waterloo 读博','Start a Waterloo PhD','论文、导师影响教职机会','Mentorship and papers matter'),canada()]
 let options=[]
 const {track,partner}=s
 if(track==='founder'){
  if(s.sales>=175&&s.value>=1200)options.push(add('sell','接受收购邀约','Accept the buyout','按持股结算，预计到手 '+money(proceeds(s)),'Estimated personal payout '+money(proceeds(s))))
  if(s.round<4)options.push(add('raise',s.round?'再融一轮':'申请 YC、找种子资金',s.round?'Raise another round':'Apply to YC and pitch angels','获投会稀释 '+(s.round?22:16)+'% 股份，可能被拒','Risk rejection or '+(s.round?22:16)+'% dilution'))
  options.push(add('scale','扩招，抢市场','Hire for growth','高消耗，估值和压力一起涨','High burn, rapid growth, high stress'),
   add('customer','亲自卖给客户','Sell to customers','优先回款，放慢扩张','Earn revenue at a sustainable pace'))
  if(partner)options.push(add('talk','和 '+n+' 重新分工','Reset roles with '+n,'修复信任，收紧开支','Repair trust and conserve cash'))
  else if(!s.team&&s.connected)options.push(add('recruit','邀请 '+n+' 加入','Recruit '+n,'用 25% 股份换一位合伙人','Trade 25% of your stake for a partner'))
  options.push(add('close','关掉公司回国','Close up and move back','股份清零，回多伦多工作','Write off the shares, take a Toronto job'))
 }else if(track==='school'){
  options=[add('publish','冲一篇论文','Submit a paper','晋升更快，挤占周末','Build a CV at the cost of weekends'),add('teach','回 MC 1085 带课','Teach in MC 1085','积累教学经历，结识学生','Gain teaching experience and meet students'),launch(s),canada()]
 }else if(track==='career'){
  options=[add('grind','带队冲晋升','Lead a product launch','奖金更多，身心更累','Chase a promotion at a cost'),add('steady','保住周末','Protect my weekends','照顾家人和朋友','Keep evenings for friends and family'),
  s.city==='tor'?coast():s.city==='sea'?canada():add('sea','转到西雅图','Transfer to Seattle','带团队，减少生活开销','Lead a team with lower expenses'),launch(s),rest()]
 }else if(track==='cafe'){
  options=[add('regulars','把店留给常客','Stay a neighbourhood spot','留一桌给学生','Keep a table for students'),add('roast','自己烘豆，做批发','Start a roastery','多一份收入，也更忙','Trade time for wholesale income'),launch(s)]
 }else if(track==='retired'){
  options=[add('mentor','回校带创业团队','Mentor founders','多一点朋友和成就感','Help a student team get started'),add('travel','和朋友去旅行','Travel with friends','花一部分积蓄','Spend a little more this year')]
 }else{
  options=[launch(s),coast(),canada(),rest()]
  if(track==='sold')options.unshift(add('angel','做天使投资人','Back student founders','收益不定，保留自由','Take a risk and keep your freedom'))
 }
 if(canRetire(s)&&track!=='founder')options.unshift(retire())
 return options
}
function proceeds(s){return Math.round(s.value*.85*s.stake/100*.77)}
const projects={mc:t('黑板笔记工具','lecture notes app'),slc:t('校园地图','campus map'),dc:t('自习室找座工具','study space finder'),pac:t('球场预约工具','court booking app'),ring:t('拼车工具','ride board')}
export function project(s){return projects[s.project]||t('课表助手','timetable app')}
function shutdown(s){
 s.partner=false;s.value=s.cash=s.stake=s.sales=0;s.losses++;s.track='reset';s.city='loo';s.hours=18
}
function start(s){
 s.city='palo';s.track='founder';s.attempt++
 s.partner=s.team&&s.connected
 s.round=0;s.stake=s.partner?50:100
 s.wealth-=12;s.cash=34+Math.min(100,8*s.network+5*s.product+7*s.losses)
 s.sales=10+s.product*6+s.losses*10;s.value=200+s.sales*7;s.hours=60
 s.story=s.partner?t('和 '+s.peer+' 在 Palo Alto 拼了张桌子。第一款产品是'+project(s)+'。','You and '+s.peer+' share a desk in Palo Alto. First up, a '+project(s)+'.'):t('在 Palo Alto 租了工位。今晚得自己修好登录页。','A desk in Palo Alto. Tonight the login bug is yours alone.')
}
function company(s,id,r){
 const boost=s.partner?1.18:1
 const burn=24+Math.ceil(s.sales*.13)+s.round*42
 s.hours=55
 if(id==='sell'){
  s.price=Math.round(s.value*.85);s.payout=proceeds(s);s.wealth+=s.payout
  s.story=t('买家出价 '+money(s.price)+'。按持股扣除模拟成本后，你拿到 '+money(s.payout)+'。','The buyer paid '+money(s.price)+'. Your share after simulated costs was '+money(s.payout)+'.')
  s.value=s.stake=s.cash=s.sales=0;s.track='sold';s.partner=false;s.hours=22;return
 }
 if(id==='close'){
  shutdown(s);s.track='career';s.city='tor';s.hours=40;s.wealth+=54
  s.story=t('你把代码开源，回多伦多上班。','You open-sourced the code and took a job in Toronto.');return
 }
 let growth=1.15,extra=0
 if(id==='raise'){
  s.hours=64
  const success=r<Math.min(96,24+s.skill*4+s.network*6+s.product*3+s.round*3+(s.partner?8:0))
  if(success){
   const amount=[380,2200,11500,51000][s.round]
   s.stake=+(s.stake*(s.round ? .78 : .84)).toFixed(2)
   s.cash+=amount;s.round++;s.network++;growth=1.7
   s.story=t('融资到账 '+money(amount)+'。这是公司的钱，你的持股降到 '+s.stake+'%。','Raised '+money(amount)+' for the company. Your stake fell to '+s.stake+'%.')
  }else s.story=t('投资人说“有进展再联系”。工资照付。','“Keep us posted.” Payroll is still due.')
 }else if(id==='scale'){
  s.hours=76;extra=130+Math.ceil(.38*s.sales);growth=2.65+r/105;s.trust-=15;s.product++
  s.story=s.sales<160?t('你请来了第一位工程师。工资单从一张变成两张。','Your first engineering hire starts Monday. Payroll just doubled.'):
    s.sales<600?t('一所学校想买全校授权。你们连夜迁了服务器。','A campus wants a site licence. You moved servers overnight.'):
    s.sales<2400?t('第一次跨时区开会。等你看到群消息，同学聚会已经散了。','Your first cross-time-zone launch. You missed the reunion.'):
    s.sales<8000?t('团队搬了办公室。创业那张折叠桌被摆进前台。','A new office. The folding table from day one is in reception.'):
    s.sales<30000?t('董事会催着开欧洲分部。你的周末全是航班。','The board wants a European office. Your weekends are all flights.'):
    t('母校邀请你回 MC 讲创业。你只找到十分钟视频连线。','MC invited you back to speak. You found ten minutes for a video call.')
 }else if(id==='customer'){
  growth=1.36+s.skill*.045;s.product++;s.trust+=4;s.hours=48
  s.story=t('你亲自跑完客户，签下约 '+money(s.sales)+' 的续约订单。','Customers renewed about '+money(s.sales)+' in contracts after your sales trip.')
 }else if(id==='talk'){
  s.trust+=32;s.hours=39;s.friends++;s.product++;growth=1.24
  s.story=s.trust<80?t(s.peer+' 把凌晨三点的消息改成早上再发。',s.peer+' finally stopped sending 3 a.m. messages.'):t('你们决定轮流值班。今晚换你准点下班。','You agreed to alternate on-call shifts. Tonight is yours.')
 }else if(id==='recruit'){
  s.partner=true;s.team=true;s.stake=+(s.stake*.75).toFixed(2);s.trust+=20
  s.story=t(s.peer+' 带着第一位客户加入。',s.peer+' joined and brought a customer along.')
 }
 s.trust=clamp(s.trust)
 s.cash+=Math.round(s.sales*.6)-burn-extra
 s.sales=Math.round(s.sales*growth*boost)
 s.wealth+=s.sales>=600?60:s.round?12:-15
 s.value=Math.round(s.sales*(7+s.round*3+s.product*.45))
 if(s.value>1000000)s.value=1000000+Math.round((s.value-1000000)*.16)
 if(s.partner&&s.trust<20){
  s.connected=false;s.partner=false;s.friends=Math.max(0,s.friends-1);s.network=Math.max(0,s.network-2);s.sales=Math.ceil(s.sales*.54);s.value=Math.round(s.value*.5)
  s.story=t(s.peer+' 退出了，带走了几个客户。股份仍然保留。',s.peer+' left with several customers and kept their shares.')
 }
 if(s.cash<0){
  const gap=money(-s.cash);shutdown(s)
  s.story=t('差 '+gap+' 发工资。公司关门，未上市的股份归零。','Payroll came up '+gap+' short. The company closed and your shares went to zero.')
 }
}
function move(s,id,r){
 const n=s.peer
 if(id==='hack'){
  s.team=true;s.trust+=12;s.product+=3;s.network++;s.health-=3
  s.story=t('周日早上，'+n+' 把你们的'+project(s)+'投上了大屏。','Sunday morning. '+n+' put your '+project(s)+' on the big screen.')
 }else if(id==='solo'){
  s.skill+=3;s.product+=2;s.story=t('第一个用户是你自己，第二个来自隔壁宿舍。','Your first user was you. The second lived next door.')
 }else if(id==='lab'){
  s.paper+=2;s.skill++;s.story=t('导师把实验室钥匙交给了你。','Your supervisor handed you a lab key.')
 }else if(id==='cali'){
  const success=s.bay||r<Math.min(96,29+s.skill*6+s.product*5+s.network*3)
  s.cali=s.fixedCali??success
  if(s.cali){s.network+=3;s.skill+=2;s.story=s.bay?t('在湾区实习认识的导师约你见两位投资人。','Your Bay Area mentor arranged two investor meetings.'):t('拿到湾区实习。导师愿意替你引荐投资人。','You landed a Bay Area co-op. Your mentor offered investor introductions.')}
  else{s.skill++;s.story=t('湾区申请没过。你在宿舍修了一整个夏天的 bug。','No Cali offer. A summer fixing bugs in residence.')}
 }else if(id==='ura'||id==='phd'){
  s.paper+=3;s.network++
  s.story=id==='ura'?t('研究海报上的第一行是你的名字。','You got the first line on a research poster.'):t('收到了博士项目的面试邀请。','A PhD interview invitation arrived.')
 }else if(id==='local'){
  s.trust+=12;s.friends++;s.network++;s.wealth+=12
  s.story=t('多伦多的老同学介绍了两个潜在客户。','A friend in Toronto introduced two potential customers.')
 }else if(id==='velocity'){
  s.network+=2;s.product+=3
  s.story=t('演示结束，三位学生留下来问什么时候能用。','Three students stayed after the demo to ask for access.')
 }else if(id==='return'){
  s.offer=s.offer||s.cali||s.skill>=5;s.skill++
  s.story=s.offer?t('毕业后有工作等你。要不要放弃它？','A job is waiting. Would you give it up?'):t('没有空位，面试练习倒是没白费。','No headcount. At least the interview practice helped.')
 }else if(id==='found')start(s)
 else if(s.track==='founder')company(s,id,r)
 else if(id==='retire'||id==='travel'||id==='mentor'){
  s.track='retired';s.hours=id==='mentor'?12:0;s.friends++;s.wealth-=id==='travel'?92:55
  s.story=id==='mentor'?t('第一位来求教的新生也想做'+project(s)+'。','Your first mentee also wants to build a '+project(s)+'.'):id==='travel'?t('周二买了一张单程票。','On a Tuesday you booked a one-way ticket.'):t('关掉工作日闹钟。周一去了趟 MC。','You deleted the weekday alarm and visited MC on Monday.')
 }else if(id==='angel'){
  s.hours=25;s.wealth+=r<45?240:-100;s.network++
  s.story=r<45?t('学生团队的第一笔分红到账了。','The student team paid its first dividend.'):t('投资的团队散伙了，支票没能收回来。','The team folded. Your cheque was gone.')
 }else if(id==='school'||id==='publish'||id==='teach'){
  s.track='school';s.city='loo';s.yearsTeaching++;s.paper+=id==='publish'?3:1
  if(id==='teach'){s.classes=(s.classes||0)+1;s.friends++}
  s.prof=s.prof||(s.paper>=17&&s.classes>=2&&s.yearsTeaching>=7)
  s.wealth+=s.prof?65:s.paper>=6?9:-4;s.hours=s.prof?43:id==='publish'?57:40
  s.story=s.prof?t('MC 1085 的黑板上写着你的 office hours。','Your office hours are on the board in MC 1085.'):id==='teach'?t('第一排问的，正是当年你没听懂的那一步。','A first-year asked about the step you never understood.'):id==='school'?t('搬回滑铁卢，开始第一组实验。','Back in Waterloo for your first experiment.'):r>38?t('审稿意见回来了，小修。','The reviews came back. Minor revisions.'):t('又一次改稿，导师带来了咖啡。','Another revision. Your supervisor brought coffee.')
 }else if(id==='cafe'||id==='regulars'||id==='roast'){
  s.track='cafe';s.city='loo';s.hours=id==='roast'?51:32
  s.wealth+=id==='cafe'?-65:id==='roast'?72:26
  if(id!=='roast')s.friends++
  s.story=id==='cafe'?t('店开在校园边。第一杯拿铁给了当年的室友。','You opened near campus. Your old roommate got the first latte.'):id==='roast'?t('烘焙机响了，DC 订的豆子该送了。','The roaster buzzed. Another order for DC.'):t('窗边的桌子总有人在改简历。你又加了一排插座。','Someone is always editing a résumé by the window. You added outlets.')
 }else{
  s.track='career'
  if(id==='tor'||id==='bay'||id==='sea'){
   s.city={tor:'tor',bay:'sf',sea:'sea'}[id]
   s.hours=id==='tor'?40:50
   s.wealth+=(id==='tor'?49:92)+(s.offer?30:0)+(id==='bay'&&s.cali?40:0)
   s.story=id==='tor'?t('在多伦多签了租约，周末赶得上回学校。','A Toronto lease, close enough for campus weekends.'):id==='sea'?t('搬到西雅图，第一次带自己的团队。','Your first team in Seattle.'):t('湾区第一笔工资到账，房租也扣了。','First Bay Area paycheque. First rent payment.')
  }else{
   const push=id==='grind',promoted=push&&r<Math.min(94,48+s.skill*5)
   s.hours=push?63:39
   if(promoted)s.promotions++
   if(!push){s.trust+=8;s.friends++}
   s.wealth+=Math.round((s.city==='tor'?65:s.city==='sea'?142:124)+s.promotions*26+(push?57:0))
   s.story=promoted?t('第 '+s.promotions+' 次晋升。又多了一组需要你带的新人。','Promotion number '+s.promotions+'. Another team to mentor.'):push?t('产品如期上线，晋升名额没了。','You shipped on time. The promotion went elsewhere.'):[
    t('周五下班，你约了老同学一起去打球。','Friday evening. A pickup game with old friends.'),
    t('你把客厅留给回城实习的学弟学妹。','Your couch has become the local co-op hostel.'),
    t(s.peer+' 发来一张毕业照。群里热闹了一整晚。',s.peer+' sent a graduation photo. The group chat lit up.'),
    t('家里多了一把备用钥匙。周日终于能一起吃早饭。','A spare key for someone special. Sunday breakfast together.'),
    t('你在当地办了场校友聚会，来了一桌人。','A whole table showed up to your alumni dinner.')
   ][s.i%5]
  }
 }
}
export function step(before,id){
 const pick=menu(before).find(x=>x.id===id)
 if(!pick)throw Error('Invalid decade choice')
 const s={...before,story:'',events:[...before.events],picks:[...before.picks,id]}
 const r=luck(s,2)
 move(s,id,r)
 if(s.i>=3){
  const over=s.hours>=60
  s.streak=over?s.streak+1:0
  s.health=clamp(s.health+(s.hours>=70?-13:over?-8:s.hours>50?-3:s.hours<=40?6:1))
  if(over&&s.streak%2===0)s.friends=Math.max(0,s.friends-1)
  if(s.health<=20&&s.hours>=50){
   s.breaks++;s.hours=12;s.health=42;s.wealth-=32;s.streak=0
   s.story+=t(' 身体撑不住了，停工休养三个月。',' Burnout forced a three-month break.')
  }
  s.trust=clamp(s.trust)
 }
 s.i++
 s.events.push({id,label:pick.title,text:s.story,year:s.i-3,wealth:s.wealth,city:s.city})
 return s
}
export function replay(c,picks){
 if(!Array.isArray(picks)||picks.length>years)throw Error('Invalid decade')
 return picks.reduce(step,initial(c))
}
export function ending(s){
 if(s.track==='founder')return s.value>=1e6?'unicorn':s.attempt>=2?'serial':'founder'
 if(s.track==='career')return ({tor:'toronto',sf:'bay',sea:'seattle'})[s.city]
 if(s.track==='school')return s.prof?'prof':'research'
 return s.track
}
export function autoplay(s){
 // Always use ordinary choices, including when financing fails.
 while(s.i<years){
  const wish=s.i<4?[['hack'],['cali'],['velocity'],['found']][s.i]:
   s.track==='founder'?(s.cash<260&&s.round<3?['raise','customer']:s.partner&&s.trust<=30?['talk']:['scale','customer']):
   s.track==='career'?['steady']:s.track==='school'?[s.yearsTeaching%3===1?'teach':'publish']:s.track==='cafe'?['regulars']:
   s.track==='sold'?['retire','angel']:s.track==='retired'?['mentor']:['tor']
  const possible=menu(s)
  s=step(s,wish.find(id=>possible.some(x=>x.id===id))||possible[0].id)
 }
 return s
}

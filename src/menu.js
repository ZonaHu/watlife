export function menuHTML(EN, welcome=true) {
const t=(zh,en)=>EN?en:zh
const routes=[
 ['join',t('从 1A 开始','Start in 1A'),t('捏个小人，选专业，搬进宿舍','Pick a program and move into residence')],
 ['goose',t('快跑，鹅来了','Outrun Mr. Goose'),t('从 SLC 冲到 MC，捡起粉领带','Dodge cones and collect pink ties')],
 ['coop',t('同一个夏天，两份 Co-op','One summer, two co-ops'),t('去多伦多上班，还是留校做研究？','A job in Toronto or research on campus?')]
]
const heading = `<div class="wl-welcome"><div class="wl-kicker">WATERLOO　/　ON</div>
 <h2>${t('这一次，怎么过？','Your Waterloo.')}</h2></div>`
return `${welcome ? heading : ''}
 <div class="wl-choices">${routes.map(([id,label,sub],i)=>`<button data-start="${id}"><span class="wl-number">0${i+1}</span><span><b>${label}</b><small>${sub}</small></span><i>↗</i></button>`).join('')}</div>
 <button data-start="decade" class="wl-future">${t("毕业十年后","10 Years Later")} <i>↗</i></button><div class="wl-more"><button data-start="friends">${t('同学来信','Classmate mail')}</button><button data-start="rank">Ranking Day</button><button data-start="yearbook">${t('毕业纪念册','Yearbook')}</button><a class="wl-ride" href="${t('/?ride','/en.html?ride')}">${t('骑车逛校园','Campus ride')}</a><a href="${t('/?timetable','/en.html?timetable')}">${t('我的课表','My timetable')}</a></div>`
}

// Built into both documents, also used when a saved language overrides the URL.
export function entryHTML(en){
 const t=(zh,eng)=>en?eng:zh
 return `<main id="gate" class="arriving" lang="${t('zh-Hans','en-CA')}">
 <section id="arrival">
 <header>
 <div class="wordmark"><div><strong class="watlife">WatLife</strong><small>WATERLOO　/　ON</small></div></div>
 <a data-language="${t('en','zh')}" lang="${t('en','zh-Hans')}" href="${t('/en.html','/')}">${t('English','中文')}</a>
 <button id="explore">${t('自由探索','Explore')} <span aria-hidden="true">↗</span></button>
 </header>
 <div class="wl-start">
 <h1>${t('滑铁卢大学校园模拟器','UWaterloo campus simulator')}</h1>
 ${menuHTML(en,false)}
 <p class="gate-info">${t('在 MC 1085 上课，去 DC 复习，到 PAC 考期末。回到同一个学期，试试另一个选择。','Go to class in MC 1085, study at DC and sit a final in PAC. Rewind a term to see where a different choice takes you.')}</p>
 <noscript><style>#gate button{pointer-events:none;opacity:.7}</style>${t('请开启 JavaScript 和 WebGL 2 后刷新页面。','Enable JavaScript and WebGL 2 to play.')}</noscript>
 </div>
 <footer>WatLife · ${t('非官方游戏','Unofficial game')} · <a href="#privacy" data-privacy>${t("匿名统计设置","Privacy")}</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://github.com/ZonaHu/watlife" target="_blank" rel="noopener">GitHub</a></footer>
 </section></main>`
}

import {pulse} from './pulse.js'
import './arrival.css'
import './departures.css'
import './typography.css'
import './entry.css'
import {entryHTML} from './menu.js'

// Only delay the engine on fresh visits. Deep links and returning players
// continue through the game's original loader, including language restores.
const params = new URLSearchParams(location.search)
let gate = document.getElementById('gate')
function shouldResume(){
  if (history.state?.languageUI) return true
  if ([...params.keys()].some(k=>!/^utm_|^(lang|measure|gclid|fbclid|ref|share)$/i.test(k))) return true
  try { return !!(localStorage.getItem('watlife-parallel-v1') || localStorage.getItem('uw-campus-life')) }
  catch { return false }
}
async function start(action){
  gate.remove()
  const loading=document.querySelector('#loading')
  try {
    const {ready}=await import('./main.js')
    await ready
    if (loading.classList.contains('failed')) {pulse('loadFail');return}
    pulse('play')
    if (params.has('explore'))pulse('explore')
    if (['places','memory','outside','landmarks'].some(k=>params.has(k)))pulse('buildings')
    if (!action) return
    const target=document.querySelector(action==='explore' ? '#arrival #explore' : '#arrival [data-start="'+action+'"]')
    target?.click()
  } catch(err) {
    pulse('loadFail');console.error(err)
    loading.classList.add('failed')
    loading.querySelector('.load-note').textContent=document.documentElement.lang.startsWith('en')?'Campus could not load. Please reload the page.':'校园暂时无法加载，请刷新重试。'
  }
}
// The timetable page needs the map, not the 3D campus.
if (params.has('timetable')) {
  gate.classList.add('opening')
  import('./timetable/index.js').then(m=>m.openTimetable(gate)).catch(err=>{
    console.error(err)
    gate.classList.remove('opening')
    gate.querySelector('.gate-info').textContent=document.documentElement.lang.startsWith('en')?'The timetable could not load. Please reload the page.':'课表暂时打不开，请刷新重试。'
  })
}
else if (shouldResume()) start()
else {
  let preferred=params.get('lang')
  try { preferred ||= localStorage.getItem('uw-campus-language') } catch {}
  const en=location.pathname==='/en.html'||preferred==='en'
  if(en!==gate.lang.startsWith('en')){
    gate.outerHTML=entryHTML(en)
    gate=document.querySelector('#gate')
    document.documentElement.lang=gate.lang
    document.title='WatLife — A UWaterloo Campus Simulator'
  }
  gate.addEventListener('click',e=>{
    const language=e.target.closest('a[data-language]')
    if(language && !e.metaKey && !e.ctrlKey && !e.shiftKey){
      try { localStorage.setItem('uw-campus-language',language.dataset.language) }
      catch { if(language.dataset.language==='zh') language.href='/?lang=zh' }
    }
    const button=e.target.closest('button')
    if(button) start(button.dataset.start||button.id)
  })
}

import {pages,metadata} from './site.js';
import {EN,lang,msg} from './locale.js';

document.documentElement.lang = EN ? 'en-CA' : 'zh-Hans';
if (EN) {
  const nodes = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const n = nodes.currentNode;
    if (n.parentElement.closest('script,style')) continue;
    const k = n.data.trim();
    if(k) n.data = n.data.replace(k,()=>msg(k));
  }
  // Local preference and legacy ?lang=en URLs may open the Chinese HTML.
  if (document.title !== pages.en.title) {
    const {tags,schema}=metadata('en');
    document.title=pages.en.title;
    document.querySelector('link[rel=canonical]').href=pages.en.url;
    for(const [key,value] of Object.entries(tags))
      document.querySelector('meta[property="'+key+'"],meta[name="'+key+'"]')?.setAttribute('content',value);
    document.querySelector('script[type="application/ld+json"]').textContent=JSON.stringify(schema);
  }
  for (const key of ['aria-label','placeholder','title','content']) {
    document.querySelectorAll('['+key+']').forEach(el=>el.setAttribute(key,msg(el.getAttribute(key))));
  }
}
function button() {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.language = EN ? 'zh' : 'en';
  b.lang = EN ? 'zh-Hans' : 'en';
  b.textContent = EN ? '中文' : 'English';
  b.onclick = () => {
    const game = window.__sandbox?.game;
    const join = document.querySelector('#join');
    const url = new URL(location.href);
    const ui = {tab:document.querySelector('#game [data-tab].on')?.dataset.tab,
      minimized:document.querySelector('#game')?.classList.contains('min')};
    if (game && !game.prepareLanguage()) {
      alert(EN?'Unable to save yet. Please try again.':'暂时无法保存，请稍后再试。');
      return;
    }
    if (join) {
      ui.program = join.elements.program.value;
      ui.enrolling = !!document.querySelector('#arrival')&&!document.body.classList.contains('wl-home');
      const name = join.elements.name;
      if (name.value !== name.defaultValue) ui.name = name.value;
    }
    if (game && !document.querySelector('#arrival') && !game.life.player) url.searchParams.set('explore','');
    url.pathname = b.dataset.language === 'en' ? '/en.html' : '/';
    url.searchParams.set('lang', b.dataset.language);
    try { localStorage.setItem('uw-campus-language', b.dataset.language); } catch {}
    history.replaceState({...history.state, languageUI:ui},'',url);
    location.reload();
  };
  return b;
}
function link(a) {
  if(!a || a.closest('#loading') || a.origin!==location.origin || a.pathname!=='/') return;
  const url=new URL(a.href);
  url.searchParams.set('lang',lang);
  a.href=url.href;
}
document.addEventListener('click',e=>link(e.target.closest?.('a')),true);
function buttonPanel(){ return document.querySelector('#panel section:nth-child(2)'); }
export function mountLanguage(){
  const params=new URLSearchParams(location.search);
  if(params.has('record')||params.has('capture')) return;
  document.querySelectorAll('a[href]').forEach(link);
  const header=document.querySelector('#arrival header');
  if(header) header.querySelector('#explore').before(button(),document.querySelector('#motion'));
  if(document.querySelector('#gallery header')) document.querySelector('#gallery header').append(button());
  else if(params.has('memory')||params.has('coop')||params.has('landmarks')) document.body.append(button());
  else buttonPanel()?.prepend(button());
  const {languageUI:ui,...rest}=history.state||{};
  if(!ui)return;
  history.replaceState(rest,'');
  function restore(){
    if(window.__sandbox?.game?.loading) return requestAnimationFrame(restore);
    if(!header&&ui.tab) {
      [...document.querySelectorAll('#game [data-tab]')].find(b=>b.dataset.tab===ui.tab)?.click();
      document.querySelector('#game')?.classList.toggle('min',!!ui.minimized);
    }
    const join=document.querySelector('#join');
    if(join && ui.program) {
      if(ui.enrolling)document.querySelector('[data-start="join"]')?.click();
      join.elements.program.value=ui.program;
      if(ui.name!=null)join.elements.name.value=ui.name;
    }
  }
  restore();
}

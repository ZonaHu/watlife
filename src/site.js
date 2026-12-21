// Keep this public origin stable when testing the production build on localhost.
export const home = 'https://campus.sola-spin.com/';
// The same address without the scheme, printed on saved posters so a shared copy leads back to the game.
export const address = home.replace(/^https:\/\/|\/$/g, '');
export const pages = {
  zh: {
    url: home, locale: 'zh_CN', language: 'zh-Hans',
    title: 'WatLife · 滑铁卢大学校园模拟器',
    description: '在浏览器里体验滑铁卢大学校园生活。从 1A 选专业、住进宿舍，到 MC 上课、DC 自习、PAC 期末考，再投递 Co-op 实习。WatLife 是一款非官方 3D 校园模拟游戏。',
    alt: 'WatLife 游戏里的滑铁卢大学数学楼夜景，外墙挂着粉领带',
  },
  en: {
    url: home + 'en.html', locale: 'en_CA', language: 'en-CA',
    title: 'WatLife — A UWaterloo Campus Simulator',
    description: 'Play WatLife, an unofficial 3D University of Waterloo campus game in your browser. Pick a program, go to class in MC, study at DC and apply for co-op jobs.',
    alt: 'WatLife at night with the pink tie on the University of Waterloo Mathematics and Computer building',
  },
};
export function metadata(lang) {
  const p = pages[lang];
  const image = home + 'watlife-' + lang + '.jpg';
  const tags = {
    description:p.description, robots:'index,follow,max-image-preview:large',
    'og:type':'website','og:site_name':'WatLife','og:title':p.title,'og:description':p.description,
    'og:url':p.url,'og:image':image,'og:image:type':'image/jpeg','og:image:width':'1200',
    'og:image:height':'630','og:image:alt':p.alt,'og:locale':p.locale,
    'og:locale:alternate':pages[lang==='zh'?'en':'zh'].locale,
    'twitter:card':'summary_large_image','twitter:image':image,'twitter:image:alt':p.alt,
    'twitter:title':p.title,'twitter:description':p.description,
  };
  const schema = {'@context':'https://schema.org','@graph':[
    {'@type':'WebSite','@id':home+'#site',name:'WatLife',url:home,inLanguage:['zh-Hans','en-CA']},
    {'@type':'WebPage','@id':p.url+'#page',url:p.url,name:p.title,description:p.description,
      inLanguage:p.language,isPartOf:{'@id':home+'#site'},mainEntity:{'@id':home+'#game'}},
    {'@type':'VideoGame','@id':home+'#game',name:'WatLife',url:home,image,description:p.description,
      inLanguage:['zh-Hans','en-CA'],genre:'Life simulation',gamePlatform:'Web browser'},
  ]};
  return {tags,schema};
}

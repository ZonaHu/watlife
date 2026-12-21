import {entryHTML} from './src/menu.js';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import en from './src/en.js';
import {home,pages,metadata} from './src/site.js';

const escapeHTML = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function head(lang) {
  const {tags,schema}=metadata(lang);
  return [
    '<title>'+escapeHTML(pages[lang].title)+'</title>',
    '<link rel="canonical" href="'+pages[lang].url+'">',
    ...Object.entries({'zh-Hans':home,en:pages.en.url,'x-default':home}).map(([code,url]) =>
      '<link rel="alternate" hreflang="'+code+'" href="'+url+'">'),
    ...Object.entries(tags).map(([key,value])=>
      '<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+escapeHTML(value)+'">'),
    '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
  ].join('\n    ');
}
function localize(html,lang) {
  const marker=/<!-- site:start -->[\s\S]*?<!-- site:end -->/;
  if(!marker.test(html)) throw Error('Missing WatLife metadata slot');
  return html.replace(/<!-- entry -->(?:[\s\S]*?<!-- end-entry -->)?/,
    ()=>'<!-- entry -->'+entryHTML(lang==='en')+'<!-- end-entry -->').replace(marker,()=>'<!-- site:start -->\n    '+head(lang)+'\n    <!-- site:end -->');
}
export default {
  plugins:[{
    name:'watlife-site',
    transformIndexHtml(html,ctx) {
      return localize(html,ctx.path==='/en.html'?'en':'zh');
    },
    async writeBundle({dir}) {
      const html=await readFile(join(dir,'index.html'),'utf8');
      const start=html.indexOf('<body>');
      if(start<0) throw Error('Missing game body');
      const body=html.slice(start).replace(/>([^<>]+)<|(?:title|aria-label)="([^"]+)"/g,(match,t,a)=>{
        const key=(t||a||'').trim();
        return Object.hasOwn(en,key)?match.replace(key,()=>escapeHTML(en[key])):match;
      });
      const english=localize(html.slice(0,start)+body,'en').replace('lang="zh-Hans"','lang="en-CA"');
      await writeFile(join(dir,'en.html'),english);
      await writeFile(join(dir,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+home+'sitemap.xml\n');
      await writeFile(join(dir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
        Object.values(pages).map(p=>'  <url><loc>'+p.url+'</loc></url>').join('\n')+'\n</urlset>\n');
    }
  }]
};

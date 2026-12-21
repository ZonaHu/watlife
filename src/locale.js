import english from './en.js';
function language() {
  if (typeof window === 'undefined') return 'zh';
  if (location.pathname === '/en.html') return 'en';
  const query = new URLSearchParams(location.search).get('lang');
  if (query === 'en' || query === 'zh') return query;
  try { return localStorage.getItem('uw-campus-language') === 'en' ? 'en' : 'zh'; }
  catch { return 'zh'; }
}
export const lang = language();
export const EN = lang === 'en';
export function msg(key, ...args) {
  const line = EN && Object.hasOwn(english,key) ? english[key] : key;
  return args.length ? line.replace(/\{(\d+)\}/g, (_,i) => String(args[i-1])) : line;
}

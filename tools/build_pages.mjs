// Builds the GitHub Pages edition (https://zonahu.github.io/watlife/) into dist-pages/.
// The game's addresses start at "/", so this works on a temporary copy of the source: it adds the
// /watlife/ prefix, points canonical links at the main site and uses the shared stats endpoint.
// Each edit must match, so the build stops when the code it relies on has changed.
import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {build} from 'vite'

const work = resolve('.pages-src'), out = resolve('dist-pages')
const BASE = '/watlife/', HOST = 'zonahu.github.io'

async function edit(file, ...pairs) {
  const path = join(work, file)
  let text = await readFile(path, 'utf8')
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw Error(`${file} no longer contains: ${from}\nUpdate tools/build_pages.mjs to match.`)
    text = text.replaceAll(from, () => to)
  }
  await writeFile(path, text)
}

const publicNames = await readdir('public')
await rm(work, {recursive: true, force: true})
await mkdir(work)
try {
  for (const name of ['src', 'public', 'index.html', 'vite.config.js', 'package.json']) await cp(name, join(work, name), {recursive: true})

  // Vite adds the prefix to paths in HTML and CSS. Paths inside JavaScript strings are ours to change.
  const prefixes = ['/?', '/en.html', '/path-', '/day-', '/year-', ...publicNames.map((name) => '/' + name)]
  for (const file of await readdir(join(work, 'src'), {recursive: true})) {
    if (!file.endsWith('.js')) continue
    const path = join(work, 'src', file)
    let text = await readFile(path, 'utf8')
    for (const prefix of new Set(prefixes)) for (const quote of ['"', "'", '`']) {
      text = text.replaceAll(quote + prefix, () => quote + BASE + prefix.slice(1))
    }
    text = text.replaceAll('href="/"', `href="${BASE}"`)
    await writeFile(path, text)
  }
  await edit('src/menu.js', ["'/'", `'${BASE}'`])
  await edit('src/language-ui.js', ["'/'", `'${BASE}'`],
    ['import {pages,metadata}', 'import {pages,metadata,canonical}'], ['.href=pages.en.url;', ".href=canonical('en');"])
  await edit('src/life/gradphoto.js', ['campus.sola-spin.com', HOST + BASE])
  await edit('src/en.js', ['campus.sola-spin.com', HOST + BASE])
  await edit('index.html', ['href="/?', `href="${BASE}?`], ['href="/en.html', `href="${BASE}en.html`])
  await edit('src/site.js', ["export const home = 'https://campus.sola-spin.com/';",
    `export const home = 'https://${HOST}${BASE}';\nexport const canonical = lang => 'https://campus.sola-spin.com/' + (lang==='en'?'en.html':'');`])
  await edit('src/counts.js', ["h!=='campus.sola-spin.com'", `h!=='campus.sola-spin.com'&&h!=='${HOST}'`])
  await edit('src/pulse.js',
    ["location.hostname==='campus.sola-spin.com'", `(location.origin==='https://${HOST}'&&location.pathname.startsWith('${BASE}'))`],
    ["fetch('/api/pulse',{method:", "fetch(local?'/api/pulse':'https://campus.sola-spin.com/api/pulse',{redirect:'error',method:"],
    ['We count page views, play time, features and return days.',
      'We send anonymous counts of visits, source category, language, device type, play time, features and return days to the shared WatLife dashboard.'],
    ['统计浏览量、来源类别', '向两个入口共用的 WatLife 看板发送浏览量、来源类别'])
  await edit('vite.config.js', ['import {home,pages,metadata}', 'import {home,pages,metadata,canonical}'],
    ['pages[lang].url', 'canonical(lang)'],
    ["'zh-Hans':home,en:pages.en.url,'x-default':home", "'zh-Hans':canonical('zh'),en:canonical('en'),'x-default':canonical('zh')"])

  await rm(out, {recursive: true, force: true})
  await build({root: work, base: BASE, configFile: join(work, 'vite.config.js'), build: {outDir: out, emptyOutDir: true}, logLevel: 'warn'})
} finally {
  await rm(work, {recursive: true, force: true})
}

// Crawlers only read these at the root of a domain, which belongs to another site.
for (const name of ['robots.txt', 'sitemap.xml']) await rm(join(out, name), {force: true})
await writeFile(join(out, '.nojekyll'), '')

// A path without the prefix would load from the wrong place and only fail once it is live.
const missed = []
for (const file of await readdir(out, {recursive: true})) {
  if (!/\.(js|css|html)$/.test(file)) continue
  const text = await readFile(join(out, file), 'utf8')
  for (const [match] of text.matchAll(/["'`(]\/(?!watlife\/|\/)[\w-]*(?:\.(?:jpg|png|svg|mp4|json|html)|\?)/g)) missed.push(`${file}: ${match}`)
}
if (missed.length) {
  console.error('These addresses are missing the /watlife/ prefix:\n' + missed.join('\n'))
  process.exit(1)
}
console.log('Built the GitHub Pages edition in dist-pages/')

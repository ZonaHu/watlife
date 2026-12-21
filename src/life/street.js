// The street view: a full-screen frame showing /?ride&trip, where the camera follows one student between buildings.
// It is a page of its own because that look changes every material. The game below stops drawing while it is open.
import { EN } from '../locale.js';

const t = (zh, en) => (EN ? en : zh);
const LIMIT = 90; // seconds before giving up on loading

export function createStreet() {
  const root = document.createElement('div'); root.id = 'street'; root.dataset.on = '0';
  root.innerHTML = `<div class="cover" role="status"><b></b><p>${t('正在走到街上。第一次要十几秒，之后几乎立刻切换。', 'Heading down to the street. The first time takes ten seconds or so; after that it is almost instant.')}</p><button type="button">${t('不等了', 'Cancel')}</button></div>`;
  document.body.append(root);
  const cover = root.querySelector('.cover'), light = matchMedia('(max-width: 720px)').matches || matchMedia('(pointer: coarse)').matches;
  let page = null, job = null, shown = false, since = 0, timer = 0;
  const ride = () => { try { const r = page?.contentWindow?.__ride; return r?.ready ? r : null; } catch { return null; } };
  function load() {
    if (page) return;
    page = document.createElement('iframe'); page.title = t('街景', 'Street view');
    page.src = EN ? '/en.html?ride&trip&record' : '/?ride&trip&record'; // `record` keeps this inner page out of the visitor counts
    root.prepend(page);
  }
  function drop() { page?.remove(); page = null; }
  function poll() {
    timer = 0; if (!job || shown) return;
    const r = ride();
    if (r) { shown = true; cover.hidden = true; r.show(job); page.contentWindow.focus(); return; }
    if ((performance.now() - since) / 1000 > LIMIT) { cover.querySelector('p').textContent = t('这台设备打不开街景，先看俯瞰吧。', 'The street view does not open on this device. The map view still works.'); drop(); return; }
    timer = setTimeout(poll, 120);
  }
  const api = {
    get on() { return !!job; }, get shown() { return shown; }, load,
    open(next) {
      job = next; shown = false; since = performance.now(); root.dataset.on = '1'; cover.hidden = false; cover.querySelector('b').textContent = `${next.from.code} → ${next.to.code}`;
      load(); clearTimeout(timer); poll();
    },
    say(text) { ride()?.trip.say(text); },
    close() {
      if (!job) return;
      job = null; shown = false; clearTimeout(timer); root.dataset.on = '0'; ride()?.hide(); window.focus();
      if (light) drop(); // phones have no memory to spare for two campuses
    },
  };
  cover.querySelector('button').onclick = () => job?.leave(false);
  return api;
}

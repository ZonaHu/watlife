// The timetable page (/?timetable): a student's own week, and whether each change of class can be walked in time.
// It loads the map but not the 3D campus. The street view opens only when asked for.
import { EN } from '../locale.js';
import { drawMap } from '../life/wayfinding.js';
import { createStreet } from '../life/street.js';
import { campus, clean, decode, encode, dayPlan, hhmm, toMinutes, minutesOnFoot, SAMPLE, PACES, MARGIN, KEY, LIMIT, NAME } from './rules.js';
import './timetable.css';
import '../life/street.css';

const t = (zh, en) => (EN ? en : zh);
const DAYS = [t('周一', 'Mon'), t('周二', 'Tue'), t('周三', 'Wed'), t('周四', 'Thu'), t('周五', 'Fri')];
const VERDICT = { ok: t('来得及', 'In time'), tight: t('有点赶', 'Tight'), late: t('来不及', 'Too far'), clash: t('时间重叠', 'Overlap') };
const PACE_NAME = { slow: t('慢走', 'Slow'), normal: t('普通', 'Normal'), fast: t('快走', 'Brisk') };
// Whoever walks in the street view: the page has no character of its own.
const LOOK = { topCol: '#2a4f86', bottomCol: '#1f2a3d', skin: '#e0ac82', hairCol: '#15120f', bagCol: '#1b1d21', hatCol: '#1b1d21', bag: 1, hair: 1, hat: 0, top: 0, bottom: 0 };
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const metresText = (m) => `${Math.round(m)} ${t('米', 'm')}`;
const minutesText = (m) => t(`约 ${m} 分钟`, `about ${m} min`);

export async function openTimetable(gate) {
  document.documentElement.lang = EN ? 'en-CA' : 'zh-Hans';
  document.title = t('我的课表 · WatLife', 'My timetable · WatLife');
  const root = document.createElement('main');
  root.id = 'timetable';
  root.innerHTML = `<header>
      <a class="watlife" href="${EN ? '/en.html' : '/?lang=zh'}">WatLife</a>
      <a data-language="${t('en', 'zh')}" lang="${t('en', 'zh-Hans')}" href="${EN ? '/?timetable&lang=zh' : '/en.html?timetable'}">${t('English', '中文')}</a>
    </header>
    <section class="tt-head">
      <p class="tt-kicker">WATERLOO　/　ON</p>
      <h1>${t('这张课表，走得到吗？', 'Can you walk your timetable?')}</h1>
      <p>${t('填上每节课的时间和教学楼，看每个课间来不来得及走到下一栋楼。', 'Add each class with its time and building, and see whether you can walk to the next one in time.')}</p>
    </section>
    <p class="tt-wait" role="status">${t('正在读取校园地图…', 'Loading the campus map…')}</p>`;
  gate.replaceWith(root);
  const language = root.querySelector('[data-language]');
  language.addEventListener('click', () => { language.href += location.hash; try { localStorage.setItem('uw-campus-language', language.dataset.language); } catch { /* the address carries the language */ } });

  let data;
  try { data = await (await fetch('/campus.json')).json(); } catch (err) {
    console.error(err);
    root.querySelector('.tt-wait').textContent = t('校园地图暂时读不出来，请刷新重试。', 'The campus map could not load. Please reload the page.');
    return;
  }
  const map = campus(data);
  const label = (code) => { const b = map.get(code); return b ? `${code} · ${EN ? b.name : b.zh || b.name}` : code; };

  // ---- whose timetable is on screen: the reader's own, a shared one, or the example
  let mine = clean(null, map), stored = true;
  try { mine = clean(JSON.parse(localStorage.getItem(KEY) || 'null'), map); } catch { stored = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); stored = true; } catch { stored = false; } };
  let guest = null, guestKind = '', broken = false; // a timetable being looked at without saving it
  const hash = /^#t=(.+)$/.exec(location.hash);
  if (hash) {
    const shared = decode(hash[1], map);
    if (!shared) broken = true;
    else if (encode(shared) !== encode(mine)) { guest = { ...shared, pace: mine.pace }; guestKind = 'shared'; }
  }
  if (!guest && !mine.items.length) { guest = { ...clean(SAMPLE, map), pace: mine.pace }; guestKind = 'sample'; }
  const shown = () => guest || mine;
  const dropGuest = () => { guest = null; guestKind = ''; broken = false; if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); };

  let day = Math.min(4, Math.max(0, (new Date().getDay() + 6) % 7)); // today, or Friday at the weekend
  const busy = shown().items.flatMap((it) => it.days);
  if (busy.length && !busy.includes(day)) day = Math.min(...busy);
  let picked = null; // the walk shown on the map: { from, to, why }
  let editing = -1; // index of the class in the form, or -1 for a new one
  let confirming = ''; // which two-step button is waiting for its second press

  root.querySelector('.tt-wait').remove();
  const body = document.createElement('div');
  body.className = 'tt-body';
  body.innerHTML = `<section class="tt-week">
      <div class="tt-note" hidden><p></p><div></div></div>
      <div class="tt-set">
        <label>${t('从哪出发（选填）', 'Starting from (optional)')}<select name="home"><option value="">${t('不选', 'Not set')}</option>${map.list.filter((b) => b.home).map((b) => `<option value="${esc(b.code)}">${esc(label(b.code))}</option>`).join('')}</select></label>
        <div role="group" aria-label="${t('步行速度', 'Walking pace')}"><span>${t('步速', 'Pace')}</span>${Object.keys(PACES).map((p) => `<button type="button" data-pace="${p}" title="${t(`每分钟 ${PACES[p]} 米`, `${PACES[p]} m a minute`)}">${PACE_NAME[p]}</button>`).join('')}</div>
      </div>
      <div class="tt-days" role="tablist" aria-label="${t('星期', 'Day of the week')}">${DAYS.map((d, i) => `<button type="button" role="tab" data-day="${i}"><b>${d}</b><small></small></button>`).join('')}</div>
      <ol class="tt-day" aria-live="polite"></ol>
      <div class="tt-actions">
        <button type="button" data-do="add" class="gold">＋ ${t('加一节课', 'Add a class')}</button>
        <button type="button" data-do="share">${t('复制分享链接', 'Copy share link')}</button>
        <button type="button" data-do="clear">${t('清空', 'Clear all')}</button>
      </div>
      <input class="tt-link" readonly hidden aria-label="${t('分享链接', 'Share link')}">
      <form class="tt-form" hidden novalidate>
        <h2></h2>
        <label>${t('课名（选填）', 'Course (optional)')}<input name="name" maxlength="${NAME}" placeholder="MATH 135" autocomplete="off"></label>
        <label>${t('教学楼', 'Building')}<select name="at">${map.list.map((b) => `<option value="${esc(b.code)}">${esc(label(b.code))}</option>`).join('')}</select></label>
        <fieldset><legend>${t('星期', 'Days')}</legend>${DAYS.map((d, i) => `<label><input type="checkbox" name="days" value="${i}"><span>${d}</span></label>`).join('')}</fieldset>
        <div class="tt-times"><label>${t('开始', 'Starts')}<input type="time" name="start" required></label><label>${t('结束', 'Ends')}<input type="time" name="end" required></label></div>
        <p class="tt-error" role="alert" hidden></p>
        <div class="tt-actions"><button type="submit" class="gold"></button><button type="button" data-do="cancel">${t('取消', 'Cancel')}</button></div>
      </form>
    </section>
    <aside class="tt-map" aria-live="polite">
      <small></small><h2></h2><p class="tt-facts"></p>
      <div class="map"><canvas></canvas><span>${t('↑ 北', '↑ N')}</span></div>
      <p class="tt-rough" hidden></p>
      <button type="button" data-do="walk">${t('跟着走一遍', 'Walk it at street level')} ↗</button>
    </aside>`;
  const foot = document.createElement('footer');
  foot.innerHTML = `<p data-note="estimate"></p>
    <p>${t('课表只存在这台设备的浏览器里，不会上传。分享链接把课表写在地址里，拿到链接的人都能看到。', 'Your timetable stays in this browser and is not uploaded. A share link carries the timetable in the address, so anyone with the link can read it.')}</p>
    <p>WatLife · ${t('非官方作品，与滑铁卢大学无关', 'Unofficial, not affiliated with the University of Waterloo')} · ${t('地图数据', 'Map data')} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>${t(' 贡献者', ' contributors')}</p>`;
  root.append(body, foot);

  const $ = (q) => root.querySelector(q);
  const note = $('.tt-note'), list = $('.tt-day'), form = $('.tt-form'), card = $('.tt-map'), canvas = $('canvas'), linkBox = $('.tt-link');
  const street = createStreet();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function drawWalk() {
    const w = picked && map.way(picked.from, picked.to);
    card.hidden = !w || w.pts.length < 2;
    if (card.hidden) return;
    const minutes = minutesOnFoot(w.metres, shown().pace);
    $('.tt-map small').textContent = picked.why;
    $('.tt-map h2').textContent = `${picked.from} → ${picked.to}`;
    $('.tt-facts').textContent = `${metresText(w.metres)} · ${minutesText(minutes)}　${t(`室外 ${Math.round(w.outdoors)} 米，楼内 ${Math.round(w.indoors)} 米`, `${Math.round(w.outdoors)} m outdoors, ${Math.round(w.indoors)} m indoors`)}`;
    const rough = [picked.from, picked.to].filter((c) => !map.get(c).mapped);
    $('.tt-rough').hidden = !rough.length;
    $('.tt-rough').textContent = t(`地图上没有标 ${rough.join('、')} 的入口，这一段按最近的步道估算，误差会大一些。`, `The map has no entrances for ${rough.join(' or ')}, so this walk is measured to the nearest footpath and is rougher.`);
    canvas.setAttribute('aria-label', `${picked.from} → ${picked.to}, ${metresText(w.metres)}`);
    drawMap(canvas, data, map.list, { pts: w.pts }, picked.from, picked.to);
  }

  function render() {
    const table = shown(), locked = !!guest;
    // the note above the week
    const say = [
      broken && t('这个分享链接打不开，可能不完整。', 'This share link could not be opened. It may be incomplete.'),
      guestKind === 'shared' && t('这是别人分享的课表。你自己的课表没有被改动。', 'This is a shared timetable. Your own has not been changed.'),
      guestKind === 'sample' && t('这是一张示例课表：课号是真实的，时间和教室是虚构的。', 'This is an example timetable. The course codes are real; the times and rooms are made up.'),
      !guest && !stored && t('这个浏览器不让保存，关掉页面后课表就没了。', 'This browser does not allow saving, so the timetable is lost when the page closes.'),
    ].filter(Boolean);
    note.hidden = !say.length;
    if (say.length) {
      note.dataset.kind = guestKind || (broken ? 'broken' : 'unsaved');
      note.querySelector('p').textContent = say.join(EN ? ' ' : '');
      const buttons = note.querySelector('div');
      buttons.textContent = '';
      const button = (act, text, gold) => { const b = el('button', gold ? 'gold' : '', text); b.type = 'button'; b.dataset.do = act; buttons.append(b); };
      if (guestKind === 'shared') {
        button('keep', confirming === 'keep' ? t(`会换掉你现有的 ${mine.items.length} 节课，再点一次确认`, `This replaces your ${mine.items.length} classes. Press again to confirm`) : t('存成我的课表', 'Save as mine'), true);
        button('mine', mine.items.length ? t('回到我的课表', 'Back to mine') : t('填我自己的', 'Start my own'));
      } else if (guestKind === 'sample') button('mine', t('填我自己的课表', 'Enter my own'), true);
      else if (broken) button('mine', t('知道了', 'OK'));
    }
    // settings
    const homeSelect = $('[name=home]');
    homeSelect.value = table.home;
    homeSelect.disabled = locked;
    for (const b of root.querySelectorAll('[data-pace]')) b.setAttribute('aria-pressed', b.dataset.pace === table.pace);
    // the day tabs, each with how many classes it has and its worst change
    const plans = DAYS.map((_, d) => dayPlan(table, d, map));
    root.querySelectorAll('[data-day]').forEach((b, d) => {
      const worst = ['clash', 'late', 'tight'].find((v) => plans[d].some((r) => r.verdict === v)) || '', n = plans[d].filter((r) => r.kind === 'class').length;
      b.setAttribute('aria-selected', d === day);
      b.dataset.worst = worst;
      b.querySelector('small').textContent = n ? (worst ? `${n} · ${VERDICT[worst]}` : t(`${n} 节`, n === 1 ? '1 class' : `${n} classes`)) : t('没课', 'Free');
    });
    // the chosen day
    list.textContent = '';
    const rows = plans[day];
    if (picked && !rows.some((r) => r.kind !== 'class' && r.from === picked.from && r.to === picked.to)) picked = null;
    if (!picked) { const first = rows.find((r) => r.verdict === 'late') || rows.find((r) => r.kind === 'change' && r.metres) || rows.find((r) => r.kind === 'leave'); if (first) picked = pick(first, rows); }
    if (!rows.length) list.append(el('li', 'tt-empty', t('这一天没有课。', 'No classes on this day.')));
    for (const r of rows) {
      const li = el('li', 'tt-' + r.kind);
      if (r.kind === 'class') {
        const it = r.item;
        li.append(el('time', '', `${hhmm(it.start)}–${hhmm(it.end)}`), el('b', '', it.name || t('未命名的课', 'Unnamed class')), el('span', '', label(it.at)));
        if (!locked) {
          const index = table.items.indexOf(it), tools = el('span', 'tt-tools');
          for (const [act, text] of [['edit', t('改', 'Edit')], ['remove', confirming === 'remove' + index ? t('确认删除', 'Confirm') : t('删', 'Remove')]]) { const b = el('button', '', text); b.type = 'button'; b.dataset.do = act; b.dataset.index = index; tools.append(b); }
          li.append(tools);
        }
      } else {
        const b = el('button');
        b.type = 'button';
        b.dataset.do = 'pick';
        b.dataset.from = r.from;
        b.dataset.to = r.to;
        b.setAttribute('aria-pressed', !!picked && picked.from === r.from && picked.to === r.to);
        if (r.kind === 'leave') b.append(el('strong', '', t(`最晚 ${hhmm(Math.max(0, r.by))} 从 ${r.from} 出门`, `Leave ${r.from} by ${hhmm(Math.max(0, r.by))}`)), el('span', '', `${metresText(r.metres)} · ${minutesText(r.minutes)}`));
        else if (r.verdict === 'clash') { b.disabled = true; b.append(el('strong', 'v-clash', VERDICT.clash), el('span', '', t(`上一节 ${hhmm(rows[rows.indexOf(r) + 1].item.start - r.gap)} 才下课`, `The class before ends at ${hhmm(rows[rows.indexOf(r) + 1].item.start - r.gap)}`))); }
        else {
          b.disabled = !r.metres;
          b.append(el('strong', 'v-' + r.verdict, VERDICT[r.verdict]), el('span', '', r.metres ? `${r.from} → ${r.to} · ${metresText(r.metres)} · ${minutesText(r.minutes)} · ${t(`课间 ${r.gap} 分钟`, `${r.gap} min between`)}` : t(`同一栋楼 · 课间 ${r.gap} 分钟`, `Same building · ${r.gap} min between`)));
        }
        li.append(b);
      }
      list.append(li);
    }
    // buttons under the week
    $('[data-do=add]').hidden = locked || !form.hidden || table.items.length >= LIMIT;
    $('[data-do=share]').hidden = locked || !table.items.length;
    $('[data-do=clear]').hidden = locked || !table.items.length;
    $('[data-do=clear]').textContent = confirming === 'clear' ? t('再点一次，全部清空', 'Press again to clear everything') : t('清空', 'Clear all');
    $('[data-note=estimate]').textContent = t(
      `步行时间是估算：从楼中间直线走到地图上标注的入口，再沿室外道路走，按每分钟 ${PACES[table.pace]} 米算。不含上下楼、等电梯和找教室，也没有算天桥、地下通道和楼内近路。剩下不到 ${MARGIN} 分钟算「有点赶」。`,
      `Walking times are estimates: a straight line from the middle of the building to an entrance on the map, then outdoor paths, at ${PACES[table.pace]} m a minute. Stairs, lifts and finding the room are not included, and neither are bridges, tunnels or shortcuts through buildings. Less than ${MARGIN} minutes to spare counts as tight.`);
    drawWalk();
  }
  const pick = (r, rows) => {
    const next = rows[rows.indexOf(r) + 1].item;
    return { from: r.from, to: r.to, start: next.start, why: `${DAYS[day]} ${hhmm(next.start)}　${next.name || next.at}` };
  };

  function openForm(index) {
    editing = index;
    const it = index >= 0 ? mine.items[index] : null, last = mine.items.filter((c) => c.days.includes(day)).sort((p, q) => p.end - q.end).at(-1);
    const start = it ? it.start : last ? Math.min(last.end + 10, 1380) : 510;
    form.hidden = false;
    $('[data-do=add]').hidden = true;
    form.querySelector('h2').textContent = it ? t('改这节课', 'Edit this class') : t('加一节课', 'Add a class');
    form.querySelector('[type=submit]').textContent = it ? t('保存', 'Save') : t('加入课表', 'Add to timetable');
    form.elements.name.value = it ? it.name : '';
    form.elements.at.value = it ? it.at : last ? last.at : 'MC';
    for (const box of form.elements.days) box.checked = it ? it.days.includes(+box.value) : +box.value === day;
    form.elements.start.value = hhmm(start);
    form.elements.end.value = hhmm(it ? it.end : Math.min(start + 50, 1439));
    $('.tt-error').hidden = true;
    form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    form.elements.name.focus({ preventScroll: true });
  }
  form.elements.start.addEventListener('change', () => { // keep the usual 50 minutes until the end is set by hand
    const start = toMinutes(form.elements.start.value), end = toMinutes(form.elements.end.value);
    if (start != null && (end == null || end <= start)) form.elements.end.value = hhmm(Math.min(start + 50, 1439));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const days = [...form.elements.days].filter((b) => b.checked).map((b) => +b.value), start = toMinutes(form.elements.start.value), end = toMinutes(form.elements.end.value);
    const problem = !days.length ? t('至少选一天。', 'Pick at least one day.') : start == null || end == null ? t('填上开始和结束时间。', 'Enter the start and end times.') : end <= start ? t('结束时间要晚于开始时间。', 'The class has to end after it starts.') : '';
    $('.tt-error').hidden = !problem;
    $('.tt-error').textContent = problem;
    if (problem) return;
    const item = { days, start, end, at: form.elements.at.value, name: form.elements.name.value }, items = mine.items.slice();
    if (editing >= 0) items[editing] = item; else items.push(item);
    mine = clean({ ...mine, items }, map);
    save();
    if (!days.includes(day)) day = days[0];
    form.hidden = true; confirming = ''; picked = null;
    render();
  });

  root.addEventListener('change', (e) => {
    if (e.target.name === 'home' && !guest) { mine = clean({ ...mine, home: e.target.value }, map); save(); picked = null; render(); }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    const act = b.dataset.do, was = confirming;
    confirming = '';
    if (b.dataset.day) { day = +b.dataset.day; picked = null; form.hidden = true; }
    else if (b.dataset.pace) { if (guest) guest.pace = b.dataset.pace; mine = { ...mine, pace: b.dataset.pace }; save(); }
    else if (act === 'pick') { const rows = dayPlan(shown(), day, map); picked = pick(rows.find((r) => r.kind !== 'class' && r.from === b.dataset.from && r.to === b.dataset.to), rows); render(); if (matchMedia('(max-width: 860px)').matches) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    else if (act === 'mine') { const start = guestKind === 'sample' || !mine.items.length; dropGuest(); picked = null; render(); if (start) openForm(-1); return; }
    else if (act === 'keep') { if (mine.items.length && was !== 'keep') confirming = 'keep'; else { mine = { ...guest, pace: mine.pace }; save(); dropGuest(); } }
    else if (act === 'add') return openForm(-1);
    else if (act === 'edit') return openForm(+b.dataset.index);
    else if (act === 'cancel') form.hidden = true;
    else if (act === 'remove') { const key = 'remove' + b.dataset.index; if (was !== key) confirming = key; else { mine = clean({ ...mine, items: mine.items.filter((_, i) => i !== +b.dataset.index) }, map); save(); form.hidden = true; picked = null; } }
    else if (act === 'clear') { if (was !== 'clear') confirming = 'clear'; else { mine = clean({ pace: mine.pace }, map); save(); form.hidden = true; picked = null; } }
    else if (act === 'share') {
      const url = `${location.origin}${location.pathname}?timetable#t=${encode(mine)}`;
      let copied = false;
      try { await navigator.clipboard.writeText(url); copied = true; } catch { /* shown below to copy by hand */ }
      linkBox.hidden = copied; linkBox.value = url;
      if (!copied) linkBox.select();
      b.textContent = copied ? t('已复制', 'Copied') : t('长按下面的链接复制', 'Copy the link below');
      setTimeout(() => { b.textContent = t('复制分享链接', 'Copy share link'); }, 2400);
      return;
    }
    else if (act === 'walk') {
      const w = picked && map.way(picked.from, picked.to);
      if (!w || w.pts.length < 2) return;
      const [fx, fz] = w.pts[0], [tx, tz] = w.pts.at(-1);
      street.open({ from: { code: picked.from, x: fx, z: fz }, to: { code: picked.to, x: tx, z: tz }, who: '', look: LOOK, mode: 'walk', at: 0, tod: picked.start < 1020 ? 0 : picked.start < 1140 ? 0.5 : 1, live: false, why: picked.why, leave() { street.close(); } });
      return;
    }
    render();
  });
  new ResizeObserver(drawWalk).observe(canvas);
  render();
}

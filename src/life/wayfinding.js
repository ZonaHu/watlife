import {msg} from '../locale.js';
// A north-up pocket map of the game's walking network. Use the same points as
// the walking animation, including the outdoor nodes chosen for each doorway.
export function drawMap(canvas, data, places, path, from, to) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const xs = path.pts.map(p => p[0]), zs = path.pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const k = Math.min((w - 96) / Math.max(100, x1 - x0), (h - 86) / Math.max(100, z1 - z0));
  const x = v => w / 2 + (v - (x0 + x1) / 2) * k;
  const y = v => h / 2 + (v - (z0 + z1) / 2) * k;
  g.lineJoin = g.lineCap = 'round';
  function trace(p) {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(x(p[i]), y(p[i + 1]));
  }
  for (const [areas, color] of [[data.grass, '#1c3738'], [data.wood, '#214443'], [data.water, '#214a69'], [data.buildings, '#435165']]) {
    g.fillStyle = color;
    for (const a of areas) { trace(a.p); g.fill(); }
  }
  for (const r of data.roads) {
    g.strokeStyle = r.k === 'path' ? '#506969' : '#344252';
    g.lineWidth = Math.max(0.7, k * r.w);
    trace(r.p);
    g.stroke();
  }
  const used = [];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  function label(text, u, v, primary) {
    used.push([u, v]);
    g.font = primary ? 'bold 14px system-ui' : '600 11px system-ui';
    g.fillStyle = primary ? '#ffcf55' : '#b7c5cf';
    g.strokeStyle = '#101a2c';
    g.lineWidth = 5;
    g.strokeText(text, u, v);
    g.fillText(text, u, v);
  }
  trace(path.pts.flat());
  g.lineWidth = 8;
  g.strokeStyle = '#0e1628';
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = '#ffcf55';
  g.stroke();
  for (const [i, name] of [[0, from], [xs.length - 1, to]]) {
    const u = x(xs[i]), v = y(zs[i]);
    g.beginPath();
    g.arc(u, v, 7, 0, 2 * Math.PI);
    g.fillStyle = i ? '#ffcf55' : '#142131';
    g.fill();
    g.strokeStyle = i ? '#fff' : '#ffcf55';
    g.lineWidth = 3;
    g.stroke();
    label(name, u, v + (v > h / 2 ? 23 : -23), true);
  }
  for (const p of places) {
    const u = x(p.x), v = y(p.z);
    if (p.kind === 'gate' || p.code === from || p.code === to || u < 22 || v < 16 || u > w - 22 || v > h - 16) continue;
    if (used.some(([a, b]) => Math.abs(a - u) < 46 && Math.abs(b - v) < 30)) continue;
    if (path.pts.some(([a, b]) => Math.hypot(x(a) - u, y(b) - v) < 25)) continue;
    label(p.code, u, v, false);
  }
}

export function showWayfinding({ data, places, route, from, lessons, time, pick, walk }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'wayfinding';
  dialog.setAttribute('aria-label', msg("从宿舍去上课"));
  dialog.innerHTML = `<form method="dialog"><button aria-label="${msg("关闭路线")}">×</button></form>
    <small>${msg("今日课表　/　查看时已暂停")}</small><h2></h2>
    <div class="map"><canvas></canvas><span>${msg("↑ 北")}</span></div>
    <p aria-live="polite"></p><div class="street"><button data-mode="walk">${msg("跟着走一遍")}</button><button data-mode="car">${msg("开车走一遍")}</button></div><nav aria-label="${msg("选择目的地")}"></nav>
    <footer>${msg("模拟步行路线 · 地图数据 © ")}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>${msg(" 贡献者")}</footer>`;
  const canvas = dialog.querySelector('canvas'), nav = dialog.querySelector('nav');
  let current;
  function draw() {
    const to = current.building;
    const path = route(from, to);
    const description = msg("{1} → {2}　约 {3} 米", from, to, Math.round(path.len));
    dialog.querySelector('h2').textContent = description;
    canvas.setAttribute('aria-label', description);
    dialog.querySelector('p').textContent = `${time(current.start)}–${time(current.end)}　${current.course} · ${current.room || to}`;
    drawMap(canvas, data, places, path, from, to);
  }
  for (const lesson of lessons) {
    const button = document.createElement('button');
    button.textContent = `${time(lesson.start)}  ${lesson.course}`;
    button.onclick = () => {
      current = lesson;
      for (const b of nav.children) b.setAttribute('aria-pressed', b === button);
      draw();
    };
    nav.append(button);
  }
  dialog.querySelector('.street').onclick = e => { const b = e.target.closest('button'); if (b) walk(current.building, b.dataset.mode, current); };
  dialog.onkeydown = e => e.stopPropagation();
  const resize = new ResizeObserver(draw);
  dialog.onclose = () => { resize.disconnect(); dialog.remove(); };
  document.body.append(dialog);
  dialog.showModal();
  nav.children[Math.max(0, lessons.indexOf(pick))].click();
  resize.observe(canvas);
  return dialog;
}

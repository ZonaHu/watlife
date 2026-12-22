// What the screens of the car show: a map with the way ahead, and the speed.
import { EN } from '../locale.js';
import { unflat } from '../util.js';

const K = 2, TILE = 1840, wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FONT = (w, s) => `${w} ${s}px "SF Pro Display", system-ui, "PingFang SC", sans-serif`;

export function buildGuide(data, nav, gauge) {
  const big = data.buildings.filter((b) => b.k !== 'part').map((b) => ({ p: unflat(b.p), c: b.c, r: b.r })), roads = data.roads.map((r) => ({ p: unflat(r.p), w: r.w, k: r.k })).sort((a, b) => a.w - b.w), rails = (data.rails || []).map((r) => unflat(r.p));
  const sheet = document.createElement('canvas'); sheet.width = sheet.height = TILE; const s = sheet.getContext('2d'); let mid = null, known = null, turns = [];
  const path = (g, pts, cx, cz, close) => { g.beginPath(); for (const [x, z] of pts) g.lineTo(x - cx, z - cz); if (close) g.closePath(); };
  /** The map around (cx, cz), drawn once and then only turned. */
  function survey(cx, cz) {
    mid = [cx, cz]; const R = TILE / K / 2 + 20, near = (p) => p.some(([x, z]) => Math.abs(x - cx) < R && Math.abs(z - cz) < R);
    s.setTransform(1, 0, 0, 1, 0, 0); s.fillStyle = '#12171d'; s.fillRect(0, 0, TILE, TILE); s.setTransform(-K, 0, 0, -K, TILE / 2, TILE / 2); s.lineJoin = s.lineCap = 'round';
    const on = roads.filter((r) => near(r.p)); for (const r of on) if (r.k === 'path') { path(s, r.p, cx, cz); s.strokeStyle = '#1e262f'; s.lineWidth = 1.6; s.stroke(); }
    for (const b of big) if (near(b.p)) { path(s, b.p, cx, cz, true); s.fillStyle = '#212a34'; s.fill(); s.strokeStyle = '#303c49'; s.lineWidth = .9; s.stroke(); }
    for (const r of on) if (r.k !== 'path') { path(s, r.p, cx, cz); s.strokeStyle = r.k === 'major' ? '#4c5a69' : r.k === 'minor' ? '#3e4a57' : '#2f3944'; s.lineWidth = Math.max(4, r.w); s.stroke(); }
    for (const r of rails) if (near(r)) { path(s, r, cx, cz); s.strokeStyle = '#51718a'; s.lineWidth = 1.1; s.stroke(); }
  }
  /** Corners of the route: [metres along it, which way]. +1 is left. */
  function corners(line, step) {
    const out = [], at = (i) => line[Math.max(0, Math.min(line.length - 1, i))], dir = (i) => { const a = at(i - 5), b = at(i + 5); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, reach = Math.round(9 / step);
    for (let i = reach; i < line.length - reach; i++) { const d = wrapA(dir(i + reach) - dir(i - reach)); if (Math.abs(d) < .6) continue; let j = i; while (j < line.length - reach && Math.abs(wrapA(dir(j + reach) - dir(j - reach))) >= .6) j++; out.push([(i + j) / 2 * step, Math.sign(d)]); i = j + reach; }
    return out;
  }
  function arrow(g, x, y, r, way) { // straight on, or round a corner
    g.save(); g.translate(x, y); if (way > 0) g.scale(-1, 1); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = r * .30; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    if (way) { g.moveTo(-r * .5, r * .85); g.lineTo(-r * .5, r * .05); g.quadraticCurveTo(-r * .5, -r * .35, -r * .1, -r * .35); g.lineTo(r * .25, -r * .35); g.stroke(); g.beginPath(); g.moveTo(r * .25, -r * .85); g.lineTo(r * .92, -r * .35); g.lineTo(r * .25, r * .15); }
    else { g.moveTo(0, r * .85); g.lineTo(0, -r * .2); g.stroke(); g.beginPath(); g.moveTo(-r * .5, -r * .2); g.lineTo(0, -r * .9); g.lineTo(r * .5, -r * .2); }
    g.closePath(); g.fill(); g.restore();
  }
  return ({ line, at, step, yaw, left, kmh, name }) => {
    const i = Math.min(line.length - 1, Math.round(at / step)), [cx, cz] = line[i], C = Math.cos(yaw), N = Math.sin(yaw); if (known !== line) { known = line; turns = corners(line, step); }
    if (!mid || Math.hypot(cx - mid[0], cz - mid[1]) > 90) survey(cx, cz);
    const next = turns.find(([m]) => m > at + 2), away = next ? Math.max(0, Math.round((next[0] - at) / 10) * 10) : 0, metres = EN ? 'm' : '米';
    { const { g, w, h, map } = nav, X = w * .44, Y = h * .76, z = 1.12; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12171d'; g.fillRect(0, 0, w, h);
      g.translate(X, Y); g.rotate(yaw); g.scale(z, z); g.drawImage(sheet, -TILE / 2 + (cx - mid[0]) * K, -TILE / 2 + (cz - mid[1]) * K); g.scale(-K, -K); g.lineJoin = g.lineCap = 'round';
      const trace = (a, b, c, width) => { g.beginPath(); for (let j = a; j < b; j += 4) g.lineTo(line[j][0] - cx, line[j][1] - cz); if (b > a) g.lineTo(line[b - 1][0] - cx, line[b - 1][1] - cz); g.strokeStyle = c; g.lineWidth = width; g.stroke(); };
      trace(Math.max(0, i - 400), i + 1, '#46525f', 6); trace(i, line.length, '#0d3f7a', 9); trace(i, line.length, '#3d9bff', 6);
      g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT(600, 21); g.fillStyle = '#8b98a6';
      for (const b of big) { if (!b.r) continue; const dx = -(b.c[0] - cx) * K * z, dz = -(b.c[1] - cz) * K * z, x = X + C * dx - N * dz, y = Y + N * dx + C * dz; if (x > 60 && x < w - 340 && y > 16 && y < h - 16) g.fillText(b.r, x, y); }
      g.fillStyle = 'rgba(61, 155, 255, .22)'; g.beginPath(); g.arc(X, Y, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X, Y - 24); g.lineTo(X + 17, Y + 17); g.lineTo(X, Y + 8); g.lineTo(X - 17, Y + 17); g.fill();
      const E = w - 306, shade = g.createLinearGradient(E - 120, 0, E - 10, 0); shade.addColorStop(0, 'rgba(18, 23, 29, 0)'); shade.addColorStop(1, '#12171d'); g.fillStyle = shade; g.fillRect(E - 120, 0, w - E + 120, h);
      g.fillStyle = '#1667c7'; g.beginPath(); g.roundRect(E, 24, 282, 156, 22); g.fill(); arrow(g, E + 66, 102, 40, next ? next[1] : 0); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = FONT(600, 58); g.fillText(next ? away : left.replace(/[^\d.]/g, ''), E + 124, 104); { const n = g.measureText(next ? away : left.replace(/[^\d.]/g, '')).width; g.font = FONT(500, 30); g.fillText(next ? metres : left.replace(/[\d.\s]/g, ''), E + 134 + n, 112); }
      g.fillStyle = '#f2f5f8'; g.font = FONT(600, 46); g.fillText(name, E + 6, 236); g.fillStyle = '#93a1af'; g.font = FONT(500, 32); g.fillText(left, E + 6, 296); map.needsUpdate = true; }
    { const { g, w, h, map } = gauge; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b0e12'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center'; const x = 352, y = 206, r = 142, a0 = Math.PI * .80, a1 = Math.PI * 2.20, k = Math.min(1, kmh / 60);
      g.lineCap = 'butt'; g.lineWidth = 14; g.strokeStyle = '#1c232b'; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); const sweep = g.createLinearGradient(x - r, 0, x + r, 0); sweep.addColorStop(0, '#2b6fd0'); sweep.addColorStop(1, '#8fd0ff'); g.strokeStyle = sweep; g.beginPath(); g.arc(x, y, r, a0, a0 + (a1 - a0) * k + .001); g.stroke();
      for (let q = 0; q <= 6; q++) { const a = a0 + (a1 - a0) * q / 6; g.strokeStyle = '#5b6672'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 14), y + Math.sin(a) * (r - 14)); g.lineTo(x + Math.cos(a) * (r - 26), y + Math.sin(a) * (r - 26)); g.stroke(); }
      g.fillStyle = '#f5f8fb'; g.font = FONT(500, 124); g.fillText(Math.round(kmh), x, y - 4); g.fillStyle = '#8c99a6'; g.font = FONT(500, 28); g.fillText('km/h', x, y + 80);
      // the lane ahead, bending the way the road does
      const ox = 668, base = h - 26, look = [], P = []; for (let q = 0; q <= 18; q++) { const d = 2 + q * 3.4, p = line[Math.min(line.length - 1, i + Math.round(d / step))], dx = p[0] - cx, dz = p[1] - cz, side = -(dx * C - dz * N), f = 26 / (26 + d * 2.2); look.push([ox + side * f * 26, base - (1 - f) * 330, f]); }
      for (const [off, c, wd] of [[-62, '#e8edf2', 5], [62, '#e8edf2', 5]]) { g.beginPath(); for (const [a, b, f] of look) g.lineTo(a + off * f * 1.25, b); g.strokeStyle = c; g.globalAlpha = .75; g.lineWidth = wd; g.stroke(); g.globalAlpha = 1; }
      g.beginPath(); for (const [a, b, f] of look) P.push([a - 24 * f, b]), g.lineTo(a - 24 * f, b); for (const [a, b, f] of look.slice().reverse()) g.lineTo(a + 24 * f, b); g.closePath(); const fade = g.createLinearGradient(0, base, 0, 40); fade.addColorStop(0, 'rgba(61, 155, 255, .75)'); fade.addColorStop(1, 'rgba(61, 155, 255, .02)'); g.fillStyle = fade; g.fill();
      g.textAlign = 'left'; g.fillStyle = '#f2f5f8'; g.font = FONT(600, 56); g.fillText(name, 868, 128); g.fillStyle = '#93a1af'; g.font = FONT(500, 36); g.fillText(left, 870, 192); if (next) { arrow(g, 896, 270, 26, next[1]); g.fillStyle = '#d5dde5'; g.font = FONT(500, 36); g.fillText(away + ' ' + metres, 938, 272); } g.fillStyle = '#8fd0ff'; g.font = FONT(600, 44); g.fillText('D', 1100, 272); map.needsUpdate = true; }
  };
}

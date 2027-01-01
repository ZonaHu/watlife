import { EN } from './locale.js';

/** Shown when the browser draws without a graphics card. It stays until closed, over the loading screen and the game. */
export function slowNote() {
  if (window.top !== window || document.getElementById('slow-note')) return; // not inside the game's own street view
  const note = document.createElement('div'), text = document.createElement('p'), close = document.createElement('button');
  note.id = 'slow-note';
  note.setAttribute('role', 'status');
  // “加速” and “acceleration” find the switch in Chrome, Edge and Firefox, whatever each one calls it.
  text.textContent = EN
    ? 'This browser isn’t using your graphics card, so it will be slow. Search its settings for “acceleration”, turn it on, then restart it.'
    : '浏览器没有用上显卡，会很卡。在浏览器设置里搜“加速”，打开后重启浏览器。';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', EN ? 'Close' : '关闭');
  close.onclick = () => note.remove();
  note.append(text, close);
  document.body.append(note);
}

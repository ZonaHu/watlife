import {msg} from '../locale.js';
import * as THREE from 'three';
import { People, randomLook, HAIR_STYLES, HAT_STYLES, TOP_STYLES, BOTTOM_STYLES, BAG_STYLES, JACKETS, TROUSERS, SKINS, HAIR_COLS, HATS, PACKS } from '../detail/people.js';

// The dressing room: pick a look for your own student, with a turning 3D preview.
// Only the player's own figure wears it; it is kept in this browser.

const uniq = (list) => [...new Set(list)];
const PALETTE = {
  skin: SKINS,
  hairCol: uniq([...HAIR_COLS, '#d98aa6', '#5b7fd1', '#e8e2d6']),
  hatCol: HATS,
  topCol: uniq([...JACKETS, '#e9e4da', '#f0b6c2', '#9cc3e6']),
  bottomCol: uniq([...TROUSERS, '#c9b89a', '#7d8fa8', '#8a2f3a', '#e6e1d6']),
  bagCol: PACKS,
};
const ROWS = [
  ['skin', msg("肤色")],
  ['hair', msg("发型"), HAIR_STYLES], ['hairCol', msg("发色")],
  ['hat', msg("头饰"), HAT_STYLES], ['hatCol', msg("头饰颜色")],
  ['top', msg("上衣"), TOP_STYLES], ['topCol', msg("上衣颜色")],
  ['bottom', msg("下装"), BOTTOM_STYLES], ['bottomCol', msg("下装颜色")],
  ['bag', msg("包"), BAG_STYLES], ['bagCol', msg("包的颜色")],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * Open the dressing room over the page.
 * @param {object} opt
 * @param {object} [opt.look] look to start from (a random one if missing)
 * @param {(look: object) => void} opt.onSave
 * @param {string} [opt.title]
 */
export function openDresser({ look, onSave, title = msg("捏你的小人") }) {
  let cur = { ...(look || randomLook(Math.random, 0.7)), phone: false };
  const el = document.createElement('div');
  el.id = 'dresser';
  el.innerHTML = `<div class="box" role="dialog" aria-label="${esc(title)}">
    <div class="stage"><canvas></canvas><div class="hint">${msg("拖动转身")}</div><button data-walk>${msg("走两步")}</button></div>
    <div class="opts"><h3>${esc(title)}</h3><div class="rows"></div>
      <label class="tog"><input type="checkbox" data-glasses />${msg(" 戴眼镜")}</label>
      <p class="note">${msg("只改你自己的小人,存在这个浏览器里;其他学生的穿着是随机的。")}</p></div>
    <div class="acts"><button data-rand>${msg("随机一套")}</button><span></span><button data-cancel>${msg("取消")}</button><button class="on" data-save>${msg("就这样")}</button></div>
  </div>`;
  document.body.appendChild(el);
  const rows = el.querySelector('.rows');
  function draw() {
    rows.innerHTML = ROWS.map(([k, label, styles]) => {
      if (k === 'hatCol' && !cur.hat) return '';
      if (k === 'bagCol' && !cur.bag) return '';
      const items = styles
        ? styles.map((t, i) => `<button class="chip${cur[k] === i ? ' on' : ''}" data-k="${k}" data-v="${i}">${esc(t)}</button>`)
        : PALETTE[k].map((c) => `<button class="sw${cur[k] === c ? ' on' : ''}" data-k="${k}" data-c="${c}" style="background:${c}" aria-label="${esc(label)} ${c}"></button>`);
      return `<div class="row"><b>${esc(label)}</b><div>${items.join('')}</div></div>`;
    }).join('');
    el.querySelector('[data-glasses]').checked = !!cur.glasses;
    people.wear(0, cur);
  }

  // preview
  const canvas = el.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight('#e8eeff', '#6a5a4c', 2.2));
  const sun = new THREE.DirectionalLight('#fff3e0', 2.8);
  sun.position.set(2.5, 4, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5, near: 0.5, far: 12 });
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#9fc0ff', 1.1);
  rim.position.set(-3, 2.5, -3);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3a4250' }));
  floor.receiveShadow = true;
  scene.add(floor);
  const people = new People(1, { value: 0 }, null, 'mirror');
  people.mesh.count = 1;
  people.blob.visible = false;
  scene.add(people.mesh);

  let heading = 0.35, walk = false, phase = 0, drag = null, raf = 0, last = performance.now(), idle = 0;
  function size() {
    const {width:w,height:h}=canvas.getBoundingClientRect();
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // frame the whole figure (about 1.85 m tall, 0.9 m across with a bag)
    const t = Math.tan(THREE.MathUtils.degToRad(13));
    camera.position.set(0, 1.25, Math.max(1.085 / t, 0.47 / (t * camera.aspect)));
    camera.lookAt(0, 0.93, 0);
    camera.updateProjectionMatrix();
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!drag) { idle += dt; if (idle > 2.5) heading += dt * 0.35; }
    phase += dt * (walk ? 5.94 : 1.24);
    people.gesture(0,.071*Math.sin(phase*.42),walk?.036:.013+.01*Math.sin(phase),0,0);
    people.put(0, 0, 0, 0, heading, phase, walk ? 0.35 : 0, 0, 1);
    people.commit();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, h: heading }; idle = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag) heading = drag.h + (e.clientX - drag.x) * 0.012; });
  const end = () => { drag = null; idle = 0; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // A grid change, mobile browser bars or a recording crop can resize only
  // this panel. Keep the camera in CSS pixels and the backing store in DPR.
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  function close() {
    observer.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', size);
    people.mesh.geometry.dispose();
    people.mesh.material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    el.remove();
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', size);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === el) close(); return; }
    if (b.dataset.k) {
      cur[b.dataset.k] = b.dataset.c || +b.dataset.v;
      draw();
    } else if (b.dataset.rand !== undefined) { cur = { ...randomLook(Math.random, 0.7), phone: false }; draw(); }
    else if (b.dataset.walk !== undefined) { walk = !walk; b.classList.toggle('on', walk); b.textContent = walk ? msg("停下") : msg("走两步"); }
    else if (b.dataset.cancel !== undefined) close();
    else if (b.dataset.save !== undefined) { const out = { ...cur }; close(); onSave(out); }
  });
  el.querySelector('[data-glasses]').addEventListener('change', (e) => { cur.glasses = e.target.checked; draw(); });
  draw();
  size();
  raf = requestAnimationFrame(tick);
  return { close, get look() { return { ...cur }; } };
}

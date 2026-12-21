import {msg} from '../locale.js';
import * as THREE from 'three';
import { People } from '../detail/people.js';

// The graduation photo: your own figure in a gown and mortarboard, with up to three good friends,
// in front of a plain studio backdrop. Rendered once, off screen, into a JPEG blob URL.
// A generic "Class of" card: no university name or logo.

const GOWN = { top: 4, topCol: '#17191e', hat: 6, hatCol: '#17191e', bag: 0, bagCol: '#c9a44c', phone: false };
const FONT = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif';

/**
 * @param {object} o
 * @param {object} o.me        the player's look
 * @param {object[]} o.friends looks of up to three friends
 * @param {string} o.name      caption name
 * @param {string} o.program   caption program
 * @param {number} o.year      graduation year
 * @param {string[]} o.with    friends' names, for the caption
 * @returns {Promise<string>} blob URL of a 1600×1000 JPEG
 */
export async function gradPhoto({ me, friends = [], name, program, year, with: names = [] }) {
  const W = 1600, H = 1000;
  const glCanvas = document.createElement('canvas');
  glCanvas.width = W; glCanvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#f3f0ea', '#4a4038', 1.9));
  const key = new THREE.DirectionalLight('#fff4e4', 2.6);
  key.position.set(2.2, 4, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -0.5, near: 0.5, far: 14 });
  scene.add(key);
  const rim = new THREE.DirectionalLight('#b9cdf5', 1.2);
  rim.position.set(-3, 3, -3);
  scene.add(rim);
  // a soft floor only for the contact shadows
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 4).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 }));
  floor.receiveShadow = true;
  scene.add(floor);

  const crew = [me, ...friends.slice(0, 3)];
  const people = new People(crew.length, { value: 0 }, null, 'high');
  people.blob.visible = false;
  people.mesh.count = crew.length;
  scene.add(people.mesh);
  // you in the middle, friends either side, the outer ones a step back
  const order = crew.length === 1 ? [0] : crew.length === 2 ? [0, 1] : crew.length === 3 ? [1, 0, 2] : [3, 1, 0, 2];
  const gap = 0.8, mid = (crew.length - 1) / 2;
  order.forEach((who, slot) => {
    const x = (slot - mid) * gap, z = -Math.abs(slot - mid) * 0.18;
    people.wear(who, { ...crew[who], ...GOWN });
    people.put(who, x, 0, z, -x * 0.25, 0, 0, 0, 1);
  });
  people.commit();

  // frame about 3.2 m of height: feet near the caption strip, hats under the "Class of" line
  const camera = new THREE.PerspectiveCamera(20, W / H, 0.1, 60);
  const dist = 1.6 / Math.tan(THREE.MathUtils.degToRad(10));
  camera.position.set(0, 1.15, dist);
  camera.lookAt(0, 0.92, 0);
  renderer.render(scene, camera);

  // compose: backdrop, the figures, the captions
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const g = out.getContext('2d');
  const bg = g.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.5, W * 0.75);
  bg.addColorStop(0, '#3b4658');
  bg.addColorStop(0.55, '#232a36');
  bg.addColorStop(1, '#12151b');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // a faint floor line
  const fl = g.createLinearGradient(0, H * 0.78, 0, H);
  fl.addColorStop(0, 'rgba(255,255,255,0)');
  fl.addColorStop(1, 'rgba(255,255,255,0.05)');
  g.fillStyle = fl;
  g.fillRect(0, H * 0.78, W, H * 0.22);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(232, 200, 120, 0.9)';
  g.font = `300 30px ${FONT}`;
  spaced(g, `CLASS OF ${year}`, W / 2, 92, 14);
  g.fillStyle = 'rgba(232, 200, 120, 0.5)';
  g.fillRect(W / 2 - 28, 118, 56, 1.5);
  g.drawImage(glCanvas, 0, 0);
  // caption strip
  const strip = g.createLinearGradient(0, H - 190, 0, H);
  strip.addColorStop(0, 'rgba(10,12,16,0)');
  strip.addColorStop(1, 'rgba(10,12,16,0.75)');
  g.fillStyle = strip;
  g.fillRect(0, H - 190, W, 190);
  g.fillStyle = '#f2efe8';
  g.font = `400 40px ${FONT}`;
  g.fillText(`${name} · ${program}`, W / 2, H - 92);
  g.fillStyle = 'rgba(242, 239, 232, 0.7)';
  g.font = `300 24px ${FONT}`;
  g.fillText(names.length ? msg("和 {1} 一起毕业", names.join('、')) : msg("{1} 届毕业", year), W / 2, H - 52);
  g.fillStyle = 'rgba(242, 239, 232, 0.4)';
  g.font = `300 17px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(msg("游戏截图 · 非官方作品,与滑铁卢大学无关"), W - 28, H - 18);
  // where the photo came from, so a shared copy leads back to the game
  g.fillStyle = 'rgba(232, 200, 120, 0.75)';
  g.font = `400 20px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('WatLife  ·  campus.sola-spin.com', 28, H - 18);

  people.mesh.geometry.dispose();
  people.mesh.material.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  const blob = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.92));
  return URL.createObjectURL(blob);
}

function spaced(g, text, x, y, track) {
  const w = [...text].reduce((a, ch) => a + g.measureText(ch).width + track, -track);
  let cx = x - w / 2;
  g.textAlign = 'left';
  for (const ch of text) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + track; }
  g.textAlign = 'center';
}

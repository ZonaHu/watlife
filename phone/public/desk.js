// Mr. Goose's office. The goose himself comes from WatLife (MIT), the campus game he was hired from.
import * as T from 'three';
import { RoundedBoxGeometry } from '/vendor/RoundedBoxGeometry.js';

const C = { ink: 0x171c25, white: 0xfff8e7, gold: 0xffca39, rose: 0xff4797, wood: 0xa9744a, dark: 0x6b442b, beige: 0xd9cdb4, paper: 0xfbf6e9 };

function add(parent, geometry, colour, x, y, z, more = {}) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: colour, roughness: 0.82, ...more }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const ball = (g, c, x, y, z, w, h, d) => add(g, new T.SphereGeometry(1, 32, 20).scale(w, h, d), c, x, y, z);
const box = (g, c, x, y, z, w, h, d, r = 0.01, more) => add(g, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, more);
const tube = (g, c, points, radius, more) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), 60, radius, 10, false), c, 0, 0, 0, more);

function sign(w, h, rows, bg) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = Math.round((1024 * h) / w);
  const c = canvas.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, canvas.width, canvas.height);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const { text, size, y, colour } of rows) {
    c.font = `800 ${size * canvas.height}px Slip, "Arial Narrow", sans-serif`;
    c.fillStyle = colour; c.fillText(text, 512, y * canvas.height);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 2;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.7 }));
}

function goose() {
  const root = new T.Group(), head = new T.Group(), jaw = new T.Group(), brows = [];
  root.add(head); head.position.set(0, 0.94, 0.18);
  ball(root, C.white, 0, 0.353, -0.1, 0.256, 0.208, 0.45);
  ball(root, 0x93806a, 0, 0.401, -0.062, 0.263, 0.213, 0.423);
  ball(root, 0x82715e, 0, 0.5, 0.116, 0.189, 0.203, 0.183);
  tube(root, C.ink, [[0, 0.52, 0.12], [0, 0.65, 0.16], [0, 0.792, 0.145], [0, 0.93, 0.177]], 0.08);
  ball(head, C.ink, 0, 0, 0, 0.151, 0.143, 0.169);
  ball(head, C.white, 0, -0.086, 0.014, 0.138, 0.066, 0.123);
  ball(head, C.ink, 0, -0.031, 0.121, 0.089, 0.062, 0.073);
  for (const a of [-1, 1]) {
    ball(root, 0x4d453e, 0.218 * a, 0.42, -0.184, 0.071, 0.153, 0.396).rotation.x = 0.08;
    for (let i = 0; i < 4; i += 1) ball(root, [0x4d433a, 0x605143, 0x766451, 0x8c7562][i], 0.245 * a, 0.408 + i * 0.028, -0.292 + i * 0.08, 0.046, 0.062, 0.246).rotation.x = 0.2;
    ball(head, C.white, 0.124 * a, -0.052, 0.003, 0.032, 0.069, 0.109).rotation.x = -0.42;
    ball(head, 0x4b352b, 0.088 * a, 0.018, 0.128, 0.036, 0.038, 0.026);
    ball(head, 0x05060a, 0.091 * a, 0.019, 0.136, 0.031, 0.032, 0.025);
    ball(head, 0xffffff, 0.087 * a - 0.007, 0.031, 0.159, 0.008, 0.009, 0.006);
    const brow = box(head, 0x4a4d5c, 0.093 * a, 0.07, 0.111, 0.066, 0.014, 0.024, 0.006);
    brow.userData.side = a; brows.push(brow);
  }
  ball(head, 0x292c35, 0, -0.029, 0.198, 0.076, 0.039, 0.111);
  head.add(jaw); jaw.position.set(0, -0.061, 0.12);
  ball(jaw, 0x10121b, 0, -0.009, 0.079, 0.069, 0.022, 0.102);
  ball(jaw, 0xe2757d, 0, 0.006, 0.075, 0.049, 0.013, 0.071);
  for (const a of [-1, 1]) ball(head, 0x060609, 0.043 * a, -0.01, 0.25, 0.009, 0.008, 0.018);
  for (const s of [-1, 1]) box(root, C.white, 0.076 * s, 0.619, 0.235, 0.115, 0.103, 0.035).rotation.z = 0.55 * s;
  box(root, C.rose, 0, 0.609, 0.266, 0.069, 0.069, 0.035).rotation.z = Math.PI / 4;
  const tie = new T.Shape();
  tie.moveTo(-0.02, 0); tie.lineTo(-0.05, -0.196); tie.lineTo(0, -0.254); tie.lineTo(0.05, -0.196); tie.lineTo(0.02, 0);
  add(root, new T.ExtrudeGeometry(tie, { depth: 0.012, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), C.rose, 0, 0.58, 0.291).rotation.x = -0.12;

  // The receiver, tucked against his cheek, and the wing that holds it there.
  const receiver = new T.Group();
  head.add(receiver); receiver.position.set(-0.185, -0.03, 0.06); receiver.rotation.set(-0.5, 0.16, 0.1);
  box(receiver, C.beige, 0, 0, 0, 0.042, 0.29, 0.05, 0.02);
  for (const y of [-1, 1]) box(receiver, C.beige, 0.026, 0.135 * y, 0, 0.07, 0.078, 0.082, 0.026);
  const wing = new T.Group();
  root.add(wing); wing.position.set(-0.2, 0.5, 0.05);
  ball(wing, 0x605143, -0.062, 0.12, 0.05, 0.052, 0.21, 0.088).rotation.z = 0.3;
  ball(wing, 0x4d433a, -0.062, 0.31, 0.13, 0.036, 0.135, 0.062).rotation.z = -0.42;
  for (let i = 0; i < 3; i += 1) ball(wing, 0x5a4d42, -0.012 + i * 0.004, 0.335 + i * 0.047, 0.195 - i * 0.02, 0.043, 0.02, 0.03).rotation.z = 0.12;
  return { root, head, jaw, brows, receiver, wing };
}

export function openOffice(canvas) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.5, 20);
  scene.background = new T.Color(0xc9a679);
  scene.add(new T.HemisphereLight(0xfff1dc, 0x8a6a55, 1.5));
  const key = new T.DirectionalLight(0xffe2b4, 3.1);
  key.position.set(-3, 4.2, 3.4); key.target.position.set(0, 1, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.022; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -2, near: 1, far: 12 });
  scene.add(key, key.target);
  const rim = new T.DirectionalLight(0xcfe0ff, 1.5); rim.position.set(3, 2.4, -1.6); scene.add(rim);

  // the room
  box(scene, 0x8f6a44, 0, 2, -1.75, 14, 7, 0.1).receiveShadow = false;
  for (let i = 0; i < 76; i += 1) box(scene, i % 2 ? 0xb58a5e : 0xbf9466, -6 + i * 0.16, 2, -1.66, 0.125, 7, 0.07, 0.012).castShadow = false;
  box(scene, 0x202734, 0, 2.27, -1.55, 1.62, 0.4, 0.05);
  const board = sign(1.56, 0.35, [{ text: 'POND AND ASSOCIATES', size: 0.46, y: 0.36, colour: '#fff8e7' }, { text: 'HIRING', size: 0.27, y: 0.77, colour: '#ffca39' }], '#202734');
  board.position.set(0, 2.27, -1.51); scene.add(board);

  // the desk
  box(scene, C.wood, 0, 0.72, 0.72, 4.6, 0.1, 1.15, 0.03);
  box(scene, C.dark, 0, 0.3, 0.78, 4.4, 0.78, 0.95);
  box(scene, 0x31573f, 0.02, 0.774, 0.86, 1.15, 0.012, 0.62, 0.006);

  // four hundred résumés, and him on top
  for (let i = 0; i < 26; i += 1) box(scene, i % 5 === 3 ? 0xe9dfc8 : C.paper, 0.02 * Math.sin(i * 7.1), 0.06 + i * 0.034, -0.16 + 0.018 * Math.cos(i * 4.3), 0.68, 0.031, 0.82, 0.004).rotation.y = 0.07 * Math.sin(i * 2.7);
  const mr = goose();
  mr.root.position.set(0, 0.76, -0.12); scene.add(mr.root);

  const plaque = new T.Group(); scene.add(plaque); plaque.position.set(0.05, 0.86, 1.13); plaque.rotation.x = -0.16;
  box(plaque, 0xb39055, 0, 0, 0, 0.66, 0.17, 0.04, 0.008);
  const name = sign(0.62, 0.135, [{ text: 'MR. GOOSE', size: 0.6, y: 0.34, colour: '#fff8e7' }, { text: 'HIRING MANAGER', size: 0.3, y: 0.78, colour: '#ffca39' }], '#202734');
  name.position.z = 0.024; plaque.add(name);

  // the telephone
  const phone = new T.Group(); scene.add(phone); phone.position.set(-0.68, 0.77, 0.72); phone.rotation.y = 0.35;
  box(phone, C.beige, 0, 0.045, 0, 0.36, 0.08, 0.4, 0.03).rotation.x = 0.14;
  for (const z of [-0.115, 0.105]) box(phone, 0x8d8069, -0.115, 0.092 - z * 0.14, z, 0.085, 0.012, 0.09, 0.005).rotation.x = 0.14;
  for (let i = 0; i < 12; i += 1) box(phone, 0xf7f1e2, 0.005 + (i % 3) * 0.055, 0.112 - Math.floor(i / 3) * 0.0075, -0.035 + Math.floor(i / 3) * 0.052, 0.04, 0.02, 0.037, 0.006).rotation.x = 0.14;
  const lamp = box(phone, 0x7a1f1f, 0.06, 0.13, -0.13, 0.13, 0.018, 0.045, 0.006, { emissive: 0xff3b2f, emissiveIntensity: 0 });
  const cord = add(scene, new T.BufferGeometry(), 0xcabd9f, 0, 0, 0);
  const cordFrom = new T.Vector3(-0.82, 0.85, 0.62), cordTo = new T.Vector3();
  const hung = new T.Vector3(9, 9, 9);
  function hangCord() {
    mr.receiver.localToWorld(cordTo.set(0, -0.17, 0));
    if (hung.distanceToSquared(cordTo) < 4e-6) return;           // he has not moved enough to matter
    hung.copy(cordTo);
    const middle = cordFrom.clone().lerp(cordTo, 0.5).add(new T.Vector3(-0.1, -0.13, 0.12));
    const line = new T.CatmullRomCurve3([cordFrom, middle, cordTo]);
    const coil = [];
    for (let i = 0; i <= 180; i += 1) {
      const u = i / 180, p = line.getPoint(u), a = u * Math.PI * 2 * 22, r = 0.017 * Math.min(1, u * 12, (1 - u) * 12);
      coil.push(p.add(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.5, Math.sin(a) * r)));
    }
    cord.geometry.dispose();
    cord.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(coil), 330, 0.0055, 5, false);
  }

  // things a goose keeps on a desk
  add(scene, new T.CylinderGeometry(0.075, 0.06, 0.17, 32), 0x982d2c, 0.5, 0.855, 0.74);
  add(scene, new T.CylinderGeometry(0.066, 0.066, 0.01, 32), 0x3a2417, 0.5, 0.937, 0.74);
  add(scene, new T.TorusGeometry(0.045, 0.012, 12, 24), 0x982d2c, 0.58, 0.86, 0.74);
  const loaf = box(scene, 0xc98545, 0.86, 0.835, 0.5, 0.3, 0.13, 0.16, 0.06); loaf.rotation.y = 0.3;
  const evidence = sign(0.2, 0.075, [{ text: 'EVIDENCE', size: 0.62, y: 0.54, colour: '#7c1f3d' }], '#ffca39');
  evidence.position.set(0.86, 0.822, 0.61); evidence.rotation.set(-0.3, 0.3, 0.08); scene.add(evidence);
  for (let i = 0; i < 3; i += 1) box(scene, 0xf6b6c6, -0.22, 0.785 + i * 0.006, 1.02, 0.2, 0.005, 0.15, 0.002).rotation.y = 0.18 + i * 0.05;

  const s = { mood: 50, brow: 0, open: 0, speaking: false, thinking: false, listening: false, honkAt: -9, ringing: false, on: 1 };
  let time = 0, last = performance.now();

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const wide = w > 820;
    const spare = wide ? Math.min(0.62, 520 / w) : 0;           // the part of the view the slip covers
    camera.fov = wide ? 30 : camera.aspect < 0.9 ? 34 : 27;
    camera.updateProjectionMatrix();
    if (wide) camera.setViewOffset(w, h, (w * spare) / 2, 0, w, h); else camera.clearViewOffset();
  }
  new ResizeObserver(size).observe(canvas); size();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    const move = calm.matches ? 0.15 : 1;
    const sinceHonk = time - s.honkAt;
    const honk = sinceHonk < 0.32 ? Math.sin((sinceHonk / 0.32) * Math.PI) : sinceHonk > 0.37 && sinceHonk < 0.8 ? Math.sin(((sinceHonk - 0.37) / 0.43) * Math.PI) : 0;
    const chatter = s.speaking ? 0.22 + 0.2 * Math.sin(time * 21) + 0.13 * Math.sin(time * 33.7) : 0;
    s.open += (Math.max(honk * 0.62, chatter) - s.open) * Math.min(1, dt * 34);
    mr.jaw.rotation.x = Math.max(0, s.open);
    const lean = s.listening ? 0.1 : 0;
    mr.head.rotation.set(
      0.03 * Math.sin(time * 1.3) * move - 0.24 * honk - (s.thinking ? 0.16 : 0) + (s.speaking ? 0.05 * Math.sin(time * 5.1) * move : 0),
      0.1 * Math.sin(time * 0.73) * move + (s.thinking ? 0.34 : 0) + (s.speaking ? 0.06 * Math.sin(time * 2.3) * move : 0),
      0.04 * Math.sin(time * 0.9) * move + lean,
    );
    mr.head.position.set(0, 0.94 + 0.006 * Math.sin(time * 1.9) * move, 0.18 + 0.09 * honk);
    mr.wing.rotation.z = -0.04 * honk;
    s.brow += ((s.mood - 50) / 50 - s.brow) * Math.min(1, dt * 3);
    for (const brow of mr.brows) {
      brow.rotation.z = brow.userData.side * (0.3 - 0.42 * s.brow);
      brow.position.y = 0.07 + 0.016 * Math.max(0, s.brow) - 0.006 * Math.max(0, -s.brow);
    }
    lamp.material.emissiveIntensity = s.ringing ? 1.4 + 1.4 * Math.sign(Math.sin(time * 9)) : s.on * 0.9;
    const wide = canvas.clientWidth > 820;
    const drift = calm.matches ? 0 : Math.sin(time * 0.17) * 0.07;
    camera.position.set(0.16 + drift, wide ? 1.72 : 1.74, wide ? 4.35 : 4.0 + Math.max(0, 1.1 - camera.aspect) * 1.2);
    camera.lookAt(wide ? 0 : 0, wide ? 1.36 : 1.42, 0.1);
    if (honk && !calm.matches) { camera.position.x += 0.012 * Math.sin(time * 71) * honk; camera.position.y += 0.01 * Math.sin(time * 83) * honk; }
    mr.root.updateMatrixWorld(true);
    hangCord();
    renderer.render(scene, camera);
  }
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(frame);

  return {
    set(changes) { Object.assign(s, changes); },
    honk() { s.honkAt = time; },
  };
}

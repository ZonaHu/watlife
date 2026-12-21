// Trees made of leaf cards, grass that follows the rider, and fallen leaves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../util.js';
import { dress } from './look.js';

/** Left half: a spray of broad leaves. Right half: a conifer twig. */
function leafTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S;
  const g = c.getContext('2d'), r = mulberry32(77);
  g.fillStyle = 'rgba(96,104,70,0)'; g.fillRect(0, 0, S * 2, S);
  const leaf = (x, y, a, l, v) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(0, -l * .3, 0, l * .3); gr.addColorStop(0, `rgb(${v + 26},${v + 26},${v + 18})`); gr.addColorStop(1, `rgb(${v - 26},${v - 24},${v - 26})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    // a rough maple outline: five points
    for (const [u, w] of [[.18, -.10], [.20, -.36], [.38, -.22], [.62, -.36], [.66, -.14], [1, 0], [.66, .14], [.62, .36], [.38, .22], [.20, .36], [.18, .10]]) g.lineTo(u * l, w * l);
    g.closePath(); g.fill();
    g.strokeStyle = `rgba(${v + 50},${v + 48},${v + 26},.55)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore();
  };
  g.strokeStyle = 'rgb(84,66,48)'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = r() * 6.28; g.lineWidth = 5; g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo(S / 2 + Math.cos(a) * 90, S / 2 + Math.sin(a) * 90, S / 2 + Math.cos(a + .3) * 205, S / 2 + Math.sin(a + .3) * 205); g.stroke(); }
  for (let i = 0; i < 150; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * S * .37, l = 44 + r() * 38;
    leaf(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a + (r() - .5) * 1.7, l * (1 - d / S * .5), 118 + r() * 96);
  }
  g.save(); g.beginPath(); g.rect(S, 0, S, S); g.clip();
  for (let b = 0; b < 7; b++) {
    const a0 = -1.1 + b * .37, x0 = S * 1.5, y0 = S * .96, L = S * (.62 + .3 * Math.cos(a0));
    for (let i = 0; i < 90; i++) {
      const t = i / 90, x = x0 + Math.sin(a0) * L * t, y = y0 - Math.cos(a0) * L * t, v = 90 + r() * 100, n = 40 * (1.1 - t);
      g.strokeStyle = `rgb(${v},${v + 8},${v})`; g.lineWidth = 3.4;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a0 + s * .95) * n, y - Math.cos(a0 + s * .95) * n); g.stroke(); }
    }
  }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Cards on ellipsoid shells. Normals point outwards so the crown shades like one soft volume. */
function cards(list, half) {
  const n = list.length, P = new Float32Array(n * 12), N = new Float32Array(n * 12), U = new Float32Array(n * 8), C = new Float32Array(n * 12), I = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  list.forEach((k, i) => {
    q.setFromEuler(e.set(k.rx, k.ry, k.rz, 'YXZ'));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => {
      v.set(a * k.s, b * k.s, 0).applyQuaternion(q);
      const o = i * 12 + j * 3;
      P[o] = k.x + v.x; P[o + 1] = k.y + v.y; P[o + 2] = k.z + v.z;
      const nx = k.nx + v.x * .45 / k.s, ny = k.ny + v.y * .45 / k.s, nz = k.nz + v.z * .45 / k.s, l = Math.hypot(nx, ny, nz) || 1;
      N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l;
      C[o] = C[o + 1] = C[o + 2] = k.c;
      U[i * 8 + j * 2] = (a + 1) / 4 * .99 + .0025 + half * .5; U[i * 8 + j * 2 + 1] = (b + 1) / 2;
    });
    const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}

/** lobes: [x, y, z, rx, ry]; count cards share them by volume. */
function crown(lobes, count, size, seed) {
  const r = mulberry32(seed), out = [], total = lobes.reduce((s, l) => s + l[3] * l[3] * l[4], 0);
  let y0 = Infinity, y1 = -Infinity; for (const l of lobes) { y0 = Math.min(y0, l[1] - l[4]); y1 = Math.max(y1, l[1] + l[4]); }
  for (const [x, y, z, rx, ry] of lobes) {
    const n = Math.max(3, Math.round(count * rx * rx * ry / total));
    for (let i = 0; i < n; i++) {
      const u = 1 - 2 * (i + .5) / n, a = i * 2.39996 + r(), s = Math.sqrt(1 - u * u), d = .62 + .42 * Math.sqrt(r());
      const nx = Math.cos(a) * s, nz = Math.sin(a) * s, X = x + nx * rx * d, Y = y + u * ry * d, Z = z + nz * rx * d;
      const h = (Y - y0) / (y1 - y0);
      out.push({ x: X, y: Y, z: Z, nx, ny: u + .25, nz, s: size * (.75 + r() * .55), rx: (r() - .5) * 2.2, ry: r() * 6.28, rz: r() * 6.28, c: (.42 + .58 * h) * (.55 + .45 * d) * (.82 + r() * .36) });
    }
  }
  return cards(out, 0);
}
function conifer(tiers, per, seed) {
  const r = mulberry32(seed), out = [];
  for (let t = 0; t < tiers; t++) {
    const h = t / tiers, y = 1.5 + h * 9.2, R = 2.7 * (1 - h) + .25, n = Math.max(3, Math.round(per * (1.1 - h)));
    for (let i = 0; i < n; i++) {
      const a = (i + r() * .6) / n * 6.283 + t, nx = Math.cos(a), nz = Math.sin(a), s = R * .62 + .22;
      out.push({ x: nx * R * .5, y: y - R * .16, z: nz * R * .5, nx, ny: .5, nz, s, rx: 1.15 + r() * .3, ry: Math.PI / 2 - a, rz: Math.PI, c: (.5 + .5 * h) * (.75 + r() * .4) });
    }
  }
  return cards(out, 1);
}
function trunk(seed, top = 5.2) {
  const r = mulberry32(seed), parts = [], pt = new THREE.Vector3();
  const limb = (a, b, r0, r1, seg) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, true).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); parts.push(g); };
  const root = new THREE.Vector3(0, -.1, 0), fork = new THREE.Vector3(.08, 2.3, .05);
  limb(root, new THREE.Vector3(.02, .5, 0), .36, .24, 9); limb(new THREE.Vector3(.02, .5, 0), fork, .24, .19, 9);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .5, m = pt.set(Math.cos(a) * (.7 + r() * .4), 3.3 + r() * .8, Math.sin(a) * (.7 + r() * .4)).clone(); limb(fork, m, .13, .08, 6); limb(m, new THREE.Vector3(m.x * 2.1, top + r() * 1.1, m.z * 2.1), .08, .025, 5); }
  return mergeGeometries(parts);
}

const WIND = `
  float wa = uClock * 1.3 + rwp.x * .22 + rwp.z * .17, wb = uClock * 3.7 + position.x * 2.3 + position.y * 1.7;`;

export function buildPlants({ scene, world, data, renderer, tier, blobs }) {
  const tex = leafTexture(), group = new THREE.Group(); group.name = 'plants'; scene.add(group);
  const leafMat = (cone) => {
    const m = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide });
    m.alphaToCoverage = true;
    return dress(m, { key: 'leaf' + cone, vertexPars: 'uniform float uClock;\n',
      vertex: `{ vec4 rwp = vec4(position, 1.);
        #ifdef USE_INSTANCING
        rwp = instanceMatrix * rwp;
        #endif
        ${WIND} float k = smoothstep(1.5, 8., position.y); transformed.x += (sin(wa) * .10 + sin(wb) * .03) * k; transformed.z += (cos(wa * .8) * .08 + cos(wb * 1.1) * .03) * k; }`,
      pars: 'uniform vec3 uSunD;',
      // leaves right in front of the lens thin out instead of blocking the view
      albedo: 'clearView(vRw, 1.8, 4.2);',
      // keep the outward normal on both faces, and let sunlight through thin leaves
      normal: 'normal = viewN(normalize(vRn));',
      final: `{ vec3 V = normalize(vRw - cameraPosition); float thru = pow(max(dot(V, uSunD), 0.), 3.) * (1. - uNightK); outgoingLight += diffuseColor.rgb * uSunC * (.10 * uDay + .42 * thru) * vec3(1.05, 1.1, .55); }` });
  };
  const bark = dress(new THREE.MeshLambertMaterial({ color: '#6d5a48' }), { key: 'bark', albedo: 'clearView(vRw, .8, 3.4); { float a = atan(vRn.z, vRn.x); diffuseColor.rgb *= .55 + .7 * rn(vec2(a * 9., vRw.y * 2.2)) * (.7 + .6 * rn(vec2(a * 26., vRw.y * 9.))); }' });
  const round = [[0, 5.6, 0, 2.35, 1.9], [1.5, 4.9, .7, 1.7, 1.35], [-1.45, 5.0, -.6, 1.7, 1.35], [.2, 7.0, .2, 1.65, 1.3], [-.5, 4.7, 1.5, 1.5, 1.2], [.6, 5.0, -1.6, 1.5, 1.2]];
  const tall = [[0, 5.2, 0, 1.9, 2.0], [.5, 7.0, .3, 1.55, 1.7], [-.6, 6.2, -.4, 1.6, 1.6], [.2, 8.5, 0, 1.05, 1.3], [-.2, 3.9, .8, 1.35, 1.1]];
  const N = tier.low ? [150, 46, 12] : [430, 90, 16], SZ = [.60, 1.05, 2.1];
  const kinds = [
    { crowns: N.map((n, i) => crown(round, n, SZ[i], 11 + i)), trunk: trunk(3), mat: leafMat(0) },
    { crowns: N.map((n, i) => crown(tall, n, SZ[i], 31 + i)), trunk: trunk(8, 6), mat: null },
    { crowns: [conifer(17, 11, 5), conifer(9, 7, 6), conifer(5, 4, 7)], trunk: new THREE.CylinderGeometry(.06, .26, 9.5, 7).translate(0, 4.7, 0), mat: null },
  ];
  kinds[1].mat = kinds[2].mat = kinds[0].mat;

  // every tree of the campus model, with a colour of its own
  const trees = [], m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), rnd = mulberry32(904), col = new THREE.Color();
  for (const [name, cone] of [['crowns', 0], ['cones', 1]]) {
    const im = world.group.getObjectByName(name); im.visible = false;
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m4); m4.decompose(p, q, sc);
      const f = rnd(), v = rnd();
      if (cone) col.setRGB(.13 + .04 * v, .22 + .05 * v, .12);
      else if (f < .70) col.setRGB(.24 + .13 * v, .36 + .08 * v, .10); // green
      else if (f < .86) col.setRGB(.74, .47 + .13 * v, .10); // gold
      else col.setRGB(.70, .20 + .16 * v, .07); // maple red
      trees.push({ x: p.x, z: p.z, s: sc.x, kind: cone ? 2 : rnd() < .55 ? 0 : 1, m: new THREE.Matrix4().compose(p.setY(0), q, sc.set(sc.x * 1.12, sc.y * (1.12 + .12 * v), sc.z * 1.12)), c: col.clone() });
    }
  }
  world.group.getObjectByName('trunks').visible = false;

  const caps = tier.low ? [40, 260, 1500] : [130, 700, 3000], LIM = tier.low ? [34, 130, 420] : [62, 210, 640];
  const sets = kinds.map((k) => k.crowns.map((g, l) => { const im = new THREE.InstancedMesh(g, k.mat, caps[l]); im.count = 0; im.frustumCulled = false; im.castShadow = l < 2; im.receiveShadow = l < 2; im.setColorAt(0, col); group.add(im); return im; }));
  const stems = kinds.map((k) => { const im = new THREE.InstancedMesh(k.trunk, bark, caps[0] + caps[1]); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; group.add(im); return im; });
  let last = null;
  function place(x, z) {
    if (last && Math.hypot(x - last[0], z - last[1]) < 7) return false;
    last = [x, z];
    for (const s of sets) for (const im of s) im.count = 0;
    for (const im of stems) im.count = 0;
    for (const t of trees) {
      const d = Math.hypot(t.x - x, t.z - z), l = d < LIM[0] ? 0 : d < LIM[1] ? 1 : d < LIM[2] ? 2 : 3;
      if (l === 3) continue;
      const im = sets[t.kind][l];
      if (im.count >= caps[l]) continue;
      im.setColorAt(im.count, t.c); im.setMatrixAt(im.count++, t.m);
      if (l < 2) { const s = stems[t.kind]; if (s.count < caps[0] + caps[1]) s.setMatrixAt(s.count++, t.m); }
    }
    for (const s of [...sets.flat(), ...stems]) { s.instanceMatrix.needsUpdate = true; if (s.instanceColor) s.instanceColor.needsUpdate = true; }
    return true;
  }

  // Bushes and planted trees that belong to the detailed models: one clump of leaves for each faceted ball.
  if (blobs.length) {
    const clump = crown([[0, 0, 0, .8, .8]], tier.low ? 16 : 30, .44, 91), im = new THREE.InstancedMesh(clump, kinds[0].mat, blobs.length);
    blobs.forEach((b, i) => { m4.makeRotationY(i * 1.7).scale(sc.setScalar(b.r * 1.12)).setPosition(b.at); im.setMatrixAt(i, m4); col.set(b.hex); im.setColorAt(i, col.multiplyScalar(1.9)); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  }
  const small = crown([[0, 0, 0, .8, .8]], 12, .5, 17);
  scene.traverse((o) => { if (o.isInstancedMesh && o.userData.horizon === 'bush') { o.geometry = small; o.material = kinds[0].mat; for (let i = 0; i < o.instanceColor.array.length; i++) o.instanceColor.array[i] *= 1.9; } });

  // Grass: one patch of tufts that wraps around the rider and only grows where the map says lawn.
  const wrap = (count, size, blade, mat, y) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; for (const k in blade.attributes) g.setAttribute(k, blade.attributes[k]);
    const at = new Float32Array(count * 4), r = mulberry32(count);
    for (let i = 0; i < count; i++) { at[i * 4] = r() * size; at[i * 4 + 1] = r() * size; at[i * 4 + 2] = r(); at[i * 4 + 3] = r(); }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.position.y = y; group.add(m); return m;
  };
  const uEye = { value: new THREE.Vector2() };
  const P = [], NN = [], CC = [], II = [], br = mulberry32(5);
  for (let b = 0; b < 6; b++) {
    const a = br() * 6.28, ox = (br() - .5) * .30, oz = (br() - .5) * .30, h = .085 + br() * .085, w = .0085, lx = Math.cos(a), lz = Math.sin(a), bend = .02 + br() * .055, k = P.length / 3, t = .75 + br() * .5;
    for (const [s, yy, f] of [[-1, 0, .35], [1, 0, .35], [-.75, .55, .8], [.75, .55, .8], [0, 1, 1.25]]) { P.push(ox + lz * w * s + lx * bend * yy * yy, h * yy, oz - lx * w * s + lz * bend * yy * yy); NN.push(0, 1, 0); CC.push(f * t, f * t, f * t); }
    II.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); tuft.setAttribute('color', new THREE.Float32BufferAttribute(CC, 3)); tuft.setIndex(II);
  const SIZE = tier.low ? 26 : 46, count = tier.low ? 9000 : 42000;
  const spot = (size, body) => `{ vec2 c = uEye + mod(at.xy - uEye, ${size.toFixed(1)}) ; c -= step(uEye + ${(size / 2).toFixed(1)}, c) * ${size.toFixed(1)};
      float far = length(c - uEye) / ${(size / 2).toFixed(1)}; vec4 cm = texture2D(uMap, vec2(c.x + uHalf, uHalf - c.y) / (2. * uHalf)); float a = at.z * 6.283; mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a)); ${body} transformed.x += c.x; transformed.z += c.y; }`;
  const pars = 'attribute vec4 at; uniform vec2 uEye; uniform sampler2D uMap; uniform float uHalf, uClock; varying float vTone;\n';
  const grassMat = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'blades', uniforms: { uEye }, vertexPars: pars, pars: 'varying float vTone;',
    vertex: spot(SIZE, `float k = smoothstep(.55, .9, cm.r) * (1. - smoothstep(.72, 1., far)) * (.55 + .75 * at.w); vTone = at.w; transformed.xz = rot * transformed.xz * (.5 + .5 * k); transformed.y *= k; transformed.x += position.y * position.y * 5. * sin(uClock * 1.8 + c.x * .7 + c.y * .4) * .35; if (k < .02) transformed.y = -9.;`),
    normal: 'normal = viewN(vec3(0., 1., 0.));',
    albedo: 'diffuseColor.rgb *= mix(vec3(.17,.27,.070), vec3(.29,.33,.115), vTone) * (.62 + .5 * rn(vRw.xz * .19)); { vec4 cm = campusAt(vRw.xz); diffuseColor.rgb *= mix(1., .55, smoothstep(0., .75, cm.g)); }' });
  const grass = wrap(count, SIZE, tuft, grassMat, 0);

  // Fallen leaves gather under the trees and drift on to the paths.
  const lf = new THREE.PlaneGeometry(.11, .11).rotateX(-Math.PI / 2); { const u = lf.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .19 + u.getX(i) * .055, .36 + u.getY(i) * .11); }
  const litter = dress(new THREE.MeshLambertMaterial({ map: tex, alphaTest: .4, side: THREE.DoubleSide }), { key: 'litter', uniforms: { uEye }, vertexPars: pars, pars: 'varying float vTone;',
    vertex: spot(60, `float k = step(at.w, .10 + cm.a * 1.5) * step(cm.g, .9) * (1. - smoothstep(.8, 1., far)); vTone = fract(at.w * 57.); transformed.xz = rot * transformed.xz * (.7 + .7 * fract(at.w * 31.)); transformed.y += .012 + .035 * cm.r * fract(at.w * 13.) + (position.x * sin(at.z * 40.) + position.z * cos(at.z * 40.)) * .30; if (k < .5) transformed.y = -9.;`),
    normal: 'normal = viewN(vec3(0., 1., 0.));',
    albedo: 'diffuseColor.rgb *= vTone < .4 ? vec3(.86,.52,.13) : vTone < .7 ? vec3(.74,.25,.08) : vTone < .88 ? vec3(.50,.30,.14) : vec3(.42,.48,.12);' });
  wrap(tier.low ? 2500 : 9000, 60, lf, litter, 0);

  return { group, trees, place, grass, frame(x, z) { uEye.value.set(x, z); return place(x, z); } };
}

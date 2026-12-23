// The rider: one student, dressed for cycling or in the clothes from the dressing room. No real brands or logos.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from './solids.js';
import { dress } from './look.js';
import { V, outline, loft, pipe, rod, strap, Parts, gear, cloth, strands, resting } from './shape.js';
import { limb, along } from './limb.js';
import { buildBike, R, CRANK, BB, GRIP } from './bike.js';

const UP = V(0, 1, 0), tmp = V(0, 0, 0);
// the jacket and the backpack as outlines at each height: [height, half width, half depth, how far forward]
const TORSO = [[.02, .154, .120, 0], [.05, .166, .128, 0], [.10, .163, .122, 0], [.18, .158, .114, -.002], [.26, .163, .114, -.006], [.34, .172, .119, -.010], [.42, .182, .120, -.014], [.48, .184, .112, -.016], [.525, .170, .096, -.016], [.555, .134, .080, -.012], [.580, .094, .068, -.006], [.600, .070, .060, -.002], [.606, .058, .050, 0]];
const PACK = [[-.217, .105, .046, 0], [-.206, .136, .066, 0], [-.18, .150, .076, 0], [-.05, .156, .083, -.004], [.06, .153, .079, -.002], [.14, .146, .069, .004], [.185, .130, .055, .012], [.208, .098, .037, .018], [.217, .052, .018, .020]];
const POCKET = [[-.182, .092, .018, 0], [-.174, .112, .032, 0], [-.10, .120, .040, 0], [-.03, .118, .036, 0], [.002, .108, .024, 0], [.010, .090, .012, 0]];
const at = (rows, y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], A = rows[i - 1] || a, B = rows[i + 2] || b, t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), h = b[0] - a[0]; return [1, 2, 3].map((k) => { const m0 = (b[k] - A[k]) / (b[0] - A[0]) * h, m1 = (B[k] - a[k]) / (B[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; }); };
const solid = (rows, n, steps, seg = 36) => loft(Array.from({ length: steps + 1 }, (_, i) => { const y = rows[0][0] + (rows.at(-1)[0] - rows[0][0]) * (.5 - .5 * Math.cos(i / steps * Math.PI)), [w, d, z] = at(rows, y); return outline(w, d, n, seg).map(([a, b]) => [a, y, b + z]); }));
/** Depth of the surface at (x, y), front (+1) or back (-1). */
const skinAt = (rows, n, x, y, side) => { const [w, d, z] = at(rows, y); return z + side * d * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** n) ** (1 / n); };

export function buildRider(scene, { fine = true } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); scene.add(root); root.name = 'rider';
  const mat = (color, rough = .8, metal = 0, extra = {}) => dress(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }), { key: 'rider', form: true });
  const M = {
    jacket: cloth('#e2d9c7', .72), sleeve: cloth('#e2d9c7', .72), cuff: cloth('#cfc5b2', .9), pants: cloth('#46607f', .92), shin: cloth('#46607f', .92), glove: cloth('#23272f', .8), skirt: cloth('#2b3342', .92, { side: THREE.DoubleSide }), pack: cloth('#5d4633', .88),
    skin: mat('#c99572', .58), hair: strands('#2b1d15'), vent: mat('#1d2126', .6), strap: mat('#cfd6dd', .35), saddle: mat('#5b3a26', .6), hat: mat('#9c3327', .85),
  };
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const cap = (r, l, s = 14) => new THREE.CapsuleGeometry(r, l, 6, s), box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, r), tube = rod, kit = gear();
  const sew = (list, m, parent, fold) => add(parent, mergeGeometries(list.map((g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return resting(g, fold); })), m);

  // ---- bicycle, and the soft shadow under its tyres
  const { group: bike, back, front, crank, pedals, tail, beam } = buildBike(kit, fine); lean.add(bike);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(.9, 2.3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uBike: { value: 1 } }, vertexShader: 'varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; uniform float uBike; float dab(vec2 c, vec2 r){ return exp(-dot((q - c) / r, (q - c) / r)); } void main(){ float a = uBike > .5 ? max(max(dab(vec2(0., -.5), vec2(.045, .13)), dab(vec2(0., .55), vec2(.045, .13))) * .75, dab(vec2(0.), vec2(.20, .62)) * .42) : dab(vec2(0.), vec2(.20, .20)) * .5; gl_FragColor = vec4(0., 0., 0., a); }' }));
  shade.position.y = .012; shade.renderOrder = 3; root.add(shade);
  const lamp = new THREE.SpotLight('#ffe6c4', 0, 34, .40, 1, 1.35); lamp.position.set(0, .95, .45); lamp.target.position.set(0, -.2, 12); lean.add(lamp, lamp.target); // not on the bike: hiding a light makes every material compile again
  const red = new THREE.PointLight('#ff2a18', 0, 3.2, 1.8); lean.add(red);

  // ---- rider
  const body = new THREE.Group(); lean.add(body);
  const hips = new THREE.Group(); body.add(hips);
  sew([solid([[-.082, .070, .060, 0], [-.070, .128, .104, 0], [-.03, .160, .128, 0], [.02, .163, .130, 0], [.06, .154, .120, 0], [.085, .146, .112, 0]], 2.5, 12)], M.pants, hips, .55);
  const torso = new THREE.Group(); hips.add(torso);
  sew([solid(TORSO, 2.5, fine ? 40 : 24)], M.jacket, torso, (x, y, z) => .30 + .75 * Math.exp(-(((y - .13) / .08) ** 2)) + .55 * Math.exp(-(((y - .41) / .06) ** 2)) * Math.min(1, Math.abs(x) / .15));
  sew([solid([[.002, .146, .112, 0], [.008, .160, .125, 0], [.022, .167, .131, 0], [.040, .168, .131, 0], [.050, .160, .123, 0]], 2.5, 8), solid([[.586, .080, .070, -.002], [.600, .075, .069, 0], [.640, .070, .066, .003], [.650, .064, .060, .004], [.644, .056, .052, .004]], 2.1, 8)], M.cuff, torso, -1);
  { const p = new Parts(), z = (y) => skinAt(TORSO, 2.5, 0, y, 1) + .0015; p.add(pipe(Array.from({ length: 12 }, (_, i) => { const y = .055 + i * .0475; return [0, y, z(y)]; }), .0036, 40, 6), '#3a3f47', .4, .5); p.add(box(.007, .024, .004, .002), '#c3c8ce', .3, .8, 0, .555, z(.555) + .006, -.5); p.mesh(kit, torso); }
  add(torso, new THREE.CylinderGeometry(.05, .055, .08, 14), M.skin, 0, .63, .01);
  const skull = new THREE.Group(); skull.position.set(0, .765, .02); torso.add(skull);
  add(skull, new THREE.SphereGeometry(.112, 24, 18).scale(.93, 1.12, 1.02), M.skin); add(skull, new THREE.SphereGeometry(.118, 22, 16, 0, 6.3, 0, 1.75).scale(.98, 1.06, 1.04), M.hair, 0, -.005, -.018, -.42);
  add(skull, new THREE.SphereGeometry(.03, 10, 8).scale(.5, 1, .7), M.skin, .105, -.01, 0); add(skull, new THREE.SphereGeometry(.03, 10, 8).scale(.5, 1, .7), M.skin, -.105, -.01, 0);
  // a simple face: eyes, brows, nose and a small smile
  const ink = mat('#2a1c17', .5), lip = mat('#a4604f', .7);
  for (const s of [-1, 1]) { add(skull, new THREE.SphereGeometry(.0115, 12, 10).scale(1, 1.25, .5), ink, s * .038, .004, .109); add(skull, box(.034, .006, .008, .003), M.hair, s * .039, .034, .108, -.1, 0, s * -.12); }
  add(skull, new THREE.SphereGeometry(.013, 12, 10).scale(.8, 1.1, 1), M.skin, 0, -.022, .115); add(skull, new THREE.TorusGeometry(.021, .003, 6, 14, 2.1).rotateZ(Math.PI + .52), lip, 0, -.042, .105, .22);
  // helmet: a shell with real channels, a rear lamp and straps
  const hel = new THREE.Group(); hel.position.set(0, .030, -.004); hel.rotation.x = -.06; skull.add(hel);
  { const LANES = [-.088, -.045, 0, .045, .088], bump = (x, z) => { let v = 0; for (const c of LANES) for (const [zc, l] of [[.082, .046], [-.030, .046], [-.118, .030]]) { const u = Math.abs(x - c * (1 - Math.abs(z) * 1.1)) / .0115, w = Math.abs(z - zc) / l; v = Math.max(v, 1 - Math.min(1, Math.max(0, (Math.max(u, w ** 3) - .75) / .5))); } return v; };
    const n = fine ? 84 : 44, m = fine ? 40 : 22, pos = [], col = [], mr = [], idx = [], shell = new THREE.Color('#eceae4'), dark = new THREE.Color('#0c0e11'), trim = new THREE.Color('#1d2126'), c = new THREE.Color();
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, low = 1.50 + .20 * Math.max(0, -Math.cos(a)) - .10 * Math.sin(a) ** 2, f = i / m * low, s = Math.sin(f), x = Math.sin(a) * s * .137, z = Math.cos(a) * s * .172, y = Math.cos(f) * .140, v = f > .22 ? bump(x, z) * Math.min(1, (low - f) * 5) : bump(x, z), k = 1 - .085 * v + (f > low - .10 ? .018 : 0);
      pos.push(x * k, y * k, z * k - .004); c.copy(f > low - .085 ? trim : shell).lerp(dark, v ** 1.5); col.push(c.r, c.g, c.b); mr.push(.24 + .6 * v, 0); }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('mr', new THREE.Float32BufferAttribute(mr, 2)); g.setIndex(idx); g.computeVertexNormals(); add(hel, g, kit);
    const p = new Parts(); p.add(box(.066, .030, .016, .007), '#15171a', .4, 0, 0, .028, -.171, -.12); p.add(box(.050, .046, .018, .008), '#1b1e22', .5, 0, 0, -.052, -.118, .25); p.mesh(kit, hel); }
  add(hel, box(.052, .017, .006, .003), tail, 0, .029, -.1795, -.12);
  const chin2 = new THREE.Group(); skull.add(chin2); { const p = new Parts(); for (const s of [-1, 1]) for (const q of [[[.116, .045, .055], [.112, -.02, .038], [.098, -.080, .028]], [[.114, .030, -.070], [.112, -.03, -.018], [.098, -.080, .026]], [[.098, -.080, .027], [.070, -.112, .040], [0, -.126, .050]]]) p.add(strap(q.map(([x, y, z]) => [x * s, y, z]), .013, .0022, () => V(0, .02, 0), 10), '#23262b', .7); p.mesh(kit, chin2); }
  // the hair and hats a student can choose; the rider wears the helmet instead
  const under = new THREE.Group(), styles = [], hats = []; under.visible = false; skull.add(under);
  const style = (list, i, build) => { const g = new THREE.Group(); g.visible = false; build(g); (list === hats ? skull : under).add(g); list[i] = g; };
  const scalp = (g, r = .124, low = 1.75, tilt = -.42) => add(g, new THREE.SphereGeometry(r, 26, 18, 0, 6.3, 0, low).scale(.98, 1.07, 1.05), M.hair, 0, 0, -.016, tilt);
  const lock = (g, a, b, r) => add(g, new THREE.CapsuleGeometry(r, V(...a).distanceTo(V(...b)), 6, 12), M.hair, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).quaternion.setFromUnitVectors(UP, V(...b).sub(V(...a)).normalize());
  const fringe = (g) => { for (let i = -3; i <= 3; i++) lock(g, [i * .024, .105, .055], [i * .029 + .008, .062 + Math.abs(i) * .004, .104 - Math.abs(i) * .011], .015); };
  style(styles, 0, (g) => { scalp(g); fringe(g); });
  style(styles, 1, (g) => { scalp(g, .128); fringe(g); add(g, new THREE.CapsuleGeometry(.088, .17, 8, 18).scale(1.22, 1, .55), M.hair, 0, -.13, -.075); for (const x of [-1, 1]) lock(g, [x * .105, .05, .005], [x * .112, -.17, .015], .026); });
  style(styles, 3, (g) => { scalp(g); fringe(g); add(g, new THREE.SphereGeometry(.052, 16, 12), M.hair, 0, .135, -.075); });
  style(styles, 2, (g) => { scalp(g); fringe(g); lock(g, [0, .06, -.125], [0, -.02, -.175], .034); lock(g, [0, -.02, -.175], [.012, -.17, -.160], .027); });
  style(styles, 5, (g) => { scalp(g, .122); for (let i = 0; i < 46; i++) { const y = 1 - i / 46 * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, z = Math.sin(a) * r; if (z > .55 && y < .55) continue; add(g, new THREE.SphereGeometry(.034, 9, 7), M.hair, Math.cos(a) * r * .118, y * .13 + .012, z * .125 - .018); } });
  style(styles, 4, (g) => scalp(g, .1165, 1.66, -.27));
  style(hats, 2, (g) => { add(g, new THREE.SphereGeometry(.133, 28, 16, 0, 6.3, 0, 1.5).scale(.97, .98, 1.06), M.hat, 0, .032, -.010, -.10); add(g, new THREE.CylinderGeometry(.098, .098, .010, 26, 1, false, -1.57, 3.14).scale(1, 1, 1.25), M.hat, 0, .052, .085, .14); });
  style(hats, 1, (g) => { add(g, new THREE.SphereGeometry(.137, 28, 18, 0, 6.3, 0, 1.6).scale(.97, 1.12, 1.03), M.hat, 0, .035, -.012, -.12); add(g, new THREE.TorusGeometry(.126, .021, 10, 32).rotateX(Math.PI / 2).scale(.97, 1.2, 1.03), M.hat, 0, .040, -.012, -.12); });
  style(hats, 3, (g) => add(g, new THREE.LatheGeometry([[.205, -.045], [.200, -.032], [.140, .035], [.128, .105], [.108, .128], [0, .134]].map(([x, y]) => new THREE.Vector2(x, y)), 30).scale(.97, 1, 1.05), M.hat, 0, .035, -.012, -.08));
  style(hats, 4, (g) => add(g, new THREE.TorusGeometry(.131, .008, 8, 40, 3.3).rotateZ(-.08).scale(.97, 1.03, 1), M.hat, 0, .004, .005, -.25));
  style(hats, 5, (g) => { add(g, new THREE.TorusGeometry(.131, .007, 8, 40, 3.3).rotateZ(-.08).scale(.97, 1.03, 1), M.hat, 0, .004, .005, -.25); for (const x of [-1, 1]) add(g, new THREE.ConeGeometry(.034, .062, 4).scale(1, 1, .5), M.hat, x * .066, .142, -.028, -.2, 0, x * -.32); });
  const hood = new THREE.Group(); torso.add(hood); // part of the cycling outfit; wear() decides for everyone else
  sew([new THREE.TorusGeometry(.086, .034, 12, 30).rotateX(Math.PI / 2 + .28).scale(1.12, 1, 1.05).translate(0, .572, -.030), new THREE.SphereGeometry(.092, 20, 16).scale(1.12, .92, .60).translate(0, .515, -.118)], M.jacket, hood, .7);
  // a skirt that goes round both thighs, wherever they are
  const RING = 44, DROP = 12, skirtG = new THREE.CylinderGeometry(.16, .24, .40, RING, DROP, true); skirtG.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(skirtG.attributes.position.count * 4), 4));
  { const p = skirtG.attributes.position, q = skirtG.attributes.rest; for (let i = 0; i < p.count; i++) q.setXYZW(i, p.getX(i), p.getY(i), p.getZ(i), .55); }
  const skirt = new THREE.Mesh(skirtG, M.skirt); skirt.visible = false; skirt.castShadow = skirt.receiveShadow = true; skirt.frustumCulled = false; body.add(skirt);
  const drape = (hip, kn) => { // hip and knee of the left and right leg
    const p = skirtG.attributes.position, mx = (hip[0].x + hip[1].x) / 2, dy = (kn[0].y + kn[1].y - hip[0].y - hip[1].y) / 2, dz = (kn[0].z + kn[1].z - hip[0].z - hip[1].z) / 2, l = Math.hypot(dy, dz), fy = -dz / l, fz = dy / l;
    for (let i = 0, k = 0; i <= DROP; i++) {
      const t = i / DROP, u = t * .90, r = .098 + .030 * Math.min(1, t * 3) + .012 * t, blend = Math.min(1, t * 2.2), ny = fy * blend, nz = -1 + (fz + 1) * blend, m = Math.hypot(ny, nz) || 1, ey = ny / m, ez = nz / m, c = kn.map((q, j) => [hip[j].x + (q.x - hip[j].x) * u, hip[j].y + .075 * (1 - t) + (q.y - hip[j].y) * u, hip[j].z + (q.z - hip[j].z) * u]);
      for (let j = 0; j <= RING; j++, k++) {
        const a = j / RING * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), d = c.map((q) => (q[0] - mx) * ca + q[1] * ey * sa + q[2] * ez * sa), w = 1 / (1 + Math.exp((d[1] - d[0]) * 60)), R = r * (1 + .035 * t * Math.sin(a * 9 + 1) * (1 - .5 * Math.abs(sa)));
        p.setXYZ(k, c[0][0] * w + c[1][0] * (1 - w) + ca * R, c[0][1] * w + c[1][1] * (1 - w) + ey * sa * R, c[0][2] * w + c[1][2] * (1 - w) + ez * sa * R);
      }
    }
    p.needsUpdate = true; skirtG.computeVertexNormals();
    const n = skirtG.attributes.normal; for (let i = 0; i <= DROP; i++) { const a = i * (RING + 1), b = a + RING, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), m = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / m, y / m, z / m); n.setXYZ(b, x / m, y / m, z / m); }
  };
  const specs = new THREE.Group(); specs.visible = false; skull.add(specs); for (const x of [-1, 1]) { add(specs, new THREE.TorusGeometry(.026, .0032, 6, 24), ink, x * .038, .004, .119); add(specs, tube(V(x * .064, .006, .114), V(x * .104, .008, .0), .003, 6), ink); }
  // backpack: main bag, front pocket, zips, webbing and a bottle
  const pack = new THREE.Group(); pack.position.set(0, .315, -.208); torso.add(pack);
  sew([solid(PACK, 3.4, fine ? 26 : 16)], M.pack, pack, .42); sew([solid(POCKET, 3.6, 16).translate(0, 0, -.066)], M.pack, pack, .30);
  { const p = new Parts(), DARK = '#12151b', back = (x, y, o = .002) => skinAt(PACK, 3.4, x, y, -1) - o, U = [[-.122, -.03], [-.124, .06], [-.118, .115], [-.085, .160], [0, .176], [.085, .160], [.118, .115], [.124, .06], [.122, -.03]];
    p.add(pipe(U.map(([x, y]) => [x, y, back(x, y)]), .0032, 60, 6), '#0c0e12', .5, .2); p.add(pipe([-.098, -.05, 0, .05, .098].map((x) => [x, -.022 - Math.abs(x) * .12, -.066 + skinAt(POCKET, 3.6, x, -.022 - Math.abs(x) * .12, -1) - .001]), .0030, 24, 6), '#0c0e12', .5, .2);
    for (const [x, y, z] of [[.060, .1705, back(.060, .1705) - .004], [.082, -.044, -.110]]) p.add(box(.006, .026, .004, .002), '#c9ced4', .3, .8, x, y - .013, z, .1);
    p.add(pipe([[-.030, .200, .030], [-.026, .238, .026], [0, .246, .025], [.026, .238, .026], [.030, .200, .030]], .0055, 20, 8), DARK, .8); // haul loop
    for (const y of [.075, -.135]) p.add(strap([[-.150, y, .040], [-.1585, y, -.010], [-.146, y, -.068], [-.09, y, -.0885], [0, y, -.0895], [.09, y, -.0885], [.146, y, -.068], [.1585, y, -.010], [.150, y, .040]].map(([x, h, z]) => [x, h, Math.abs(x) < .15 ? (y < 0 && Math.abs(x) < .1 ? -.066 + skinAt(POCKET, 3.6, x, h, -1) - .002 : Math.min(z, back(x, h))) : z]), .017, .0028, undefined, 50), DARK, .75);
    for (const s of [-1, 1]) { p.add(box(.026, .021, .009, .003), '#0c0e11', .45, 0, s * .105, .075, back(.105, .075, .005)); p.add(solid([[-.200, .030, .044, 0], [-.190, .040, .054, 0], [-.09, .043, .057, 0], [-.060, .041, .055, 0], [-.056, .036, .050, 0]], 2.4, 10, 20), '#161b24', .85, 0, s * .146, 0, .004); }
    p.add(new THREE.LatheGeometry([[0, -.18], [.030, -.18], [.0325, -.172], [.0325, .012], [.029, .028], [.020, .040]].map(([r, y]) => new THREE.Vector2(r, y)), 24), '#b9c4cc', .26, .75, .160, 0, .004); p.add(new THREE.LatheGeometry([[.0215, .036], [.0225, .040], [.0225, .066], [.018, .072], [0, .072]].map(([r, y]) => new THREE.Vector2(r, y)), 20), '#17191c', .5, 0, .160, 0, .004); p.mesh(kit, pack); }
  add(pack, box(.150, .014, .004, .002), M.strap, 0, -.085, -.1085); // reflective strip
  const straps = [new THREE.Group()]; torso.add(straps[0]);
  { const p = new Parts(), f = (x, y, o = .006) => skinAt(TORSO, 2.5, x, y, 1) + o, b = (x, y, o = .006) => skinAt(TORSO, 2.5, x, y, -1) - o; for (const s of [-1, 1]) { p.add(strap([[.080 * s, .47, b(.08, .47)], [.090 * s, .535, b(.09, .535, .008)], [.100 * s, .566, -.018], [.108 * s, .535, f(.108, .535, .008)], [.112 * s, .47, f(.112, .47)], [.118 * s, .36, f(.118, .36)], [.128 * s, .27, f(.128, .27)]], .046, .011, (q) => V(0, q.y - .05, 0), 36), '#161a22', .85); p.add(strap([[.128 * s, .275, f(.128, .275, .009)], [.150 * s, .20, f(.150, .20, .012)], [.176 * s, .165, -.01], [.150 * s, .150, -.09]], .018, .003, undefined, 24), '#0f1218', .8); p.add(box(.028, .030, .008, .003), '#0c0e11', .45, 0, .127 * s, .268, f(.127, .268, .012), -.05, s * .5); }
    p.add(strap([[-.108, .40, f(.108, .40, .013)], [-.05, .398, f(.05, .398, .008)], [0, .397, f(0, .397, .007)], [.05, .398, f(.05, .398, .008)], [.108, .40, f(.108, .40, .013)]], .015, .003, undefined, 20), '#0f1218', .8); p.add(box(.034, .022, .009, .003), '#0c0e11', .45, 0, 0, .397, f(0, .397, .010)); p.mesh(kit, straps[0]); }
  // a little goose rides along on the zip
  const goose = new THREE.Group(); goose.position.set(-.085, .045, -.125); pack.add(goose); add(goose, new THREE.SphereGeometry(.024, 12, 10).scale(1, .8, 1.35), M.saddle); add(goose, cap(.008, .028, 8), M.vent, 0, .024, .02, .3); add(goose, new THREE.SphereGeometry(.012, 10, 8), M.vent, 0, .045, .027); add(goose, new THREE.SphereGeometry(.0085, 8, 6), M.strap, 0, .040, .029);

  // limbs: one bending tube each, posed by a two-bone solver, with a shoe or a hand at the end
  const plan = (y, k) => Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, z = .054 + Math.cos(a) * .124 * k, w = z < .02 ? .037 + (z + .07) * .02 : .039 + Math.sin(Math.min(1, (z - .02) / .10) * 1.57) * .011; return [Math.sin(a) * w * k * (1 + .12 * Math.sin(a) ** 2), y, z]; });
  const foot = () => {
    const g = new THREE.Group(), p = new Parts(), S = [[-.070, .018, -.012], [-.063, .032, .020], [-.042, .038, .036], [-.008, .040, .037], [.026, .041, .022], [.058, .043, .001], [.100, .046, -.017], [.138, .044, -.027], [.164, .034, -.035], [.176, .016, -.046]];
    p.add(loft(S.map(([z, w, top]) => outline(1, 1, 2.5, 26).map(([a, b]) => [a * w * (1 - .24 * Math.max(0, b)), -.060 + (b * .5 + .5) * (top + .060), z]))), '#dedad1', .78); p.add(loft([plan(-.0700, .985), plan(-.0665, 1.02), plan(-.0560, 1.03), plan(-.0500, 1.0)]), '#f7f5ef', .55); p.add(loft([plan(-.0805, .95), plan(-.0785, .985), plan(-.0690, .99)]), '#a8743f', .8);
    p.add(box(.030, .036, .010, .004), '#33506e', .7, 0, 0, .004, -.0665, -.12); for (const s of [-1, 1]) p.add(pipe([[.036 * s, -.046, -.040], [.040 * s, -.022, -.010], [.039 * s, -.014, .022], [.040 * s, -.040, .062], [.043 * s, -.050, .090]], .0032, 18, 5), '#33506e', .7); for (let i = 0; i < 4; i++) p.add(pipe([[-.020, .010 - i * .0095, .040 + i * .017], [0, .0215 - i * .0105, .038 + i * .018], [.020, .010 - i * .0095, .040 + i * .017]], .0024, 8, 5), '#c4c8cc', .8); p.mesh(kit, g);
    sew([new THREE.SphereGeometry(.043, 20, 14).scale(1, 1.05, 1.08).translate(0, .012, -.010)], M.cuff, g, -1); return g; };
  const hand = (s) => { // palm, four fingers and a thumb closed round a grip
    const g = new THREE.Group(), curl = (x, from, len, r) => { const a = new THREE.TorusGeometry(.0262, r, 8, 12, len).rotateZ(from).rotateY(Math.PI / 2).translate(x, -.070, -.031), e = from + len; return [a, new THREE.SphereGeometry(r, 9, 7).translate(x, -.070 + Math.sin(e) * .0262, -.031 - Math.cos(e) * .0262)]; };
    const palm = loft([[.012, .024, .017], [0, .027, .018], [-.022, .035, .0175], [-.048, .041, .0165], [-.068, .041, .0135], [-.080, .037, .009]].map(([y, w, d]) => outline(w, d, 2.7, 20).map(([a, b]) => [a, y, b - .002])));
    sew([palm, ...[-.030, -.0102, .0102, .030].flatMap((x, i) => curl(x, 3.35, 3.1 - Math.abs(i - 1.4) * .16, .0098)), ...curl(-s * .040, 1.15, -1.9, .0105)], M.glove, g, .35); g.userData.cuff = sew([new THREE.CylinderGeometry(.031, .035, .05, 18, 3).translate(0, .026, 0)], M.cuff, g, -1); return g; };
  const legs = [-1, 1].map((s) => ({ ...limb({ l1: .44, l2: .45, bend: .075, split: .37, seed: s, mats: [M.pants, M.shin], r: along([[0, .092], [.10, .089], [.24, .077], [.38, .066], [.46, .064], [.56, .065], [.70, .060], [.82, .057], [.89, .060]]), skin: along([[.36, .056], [.44, .054], [.53, .057], [.64, .050], [.80, .037], [.89, .035]]), creases: [[0, .75], [.16, .30], [.34, .55], [.44, .95], [.56, .45], [.70, .40], [.82, .95], [.89, 1]] }), end: foot() }));
  const arms = [-1, 1].map((s) => ({ ...limb({ l1: .29, l2: .28, bend: .055, split: .24, seed: s + 5, mats: [M.jacket, M.sleeve], r: along([[0, .063], [.08, .060], [.18, .054], [.28, .049], [.38, .046], [.48, .041], [.57, .036]]), skin: along([[.23, .040], [.29, .039], [.36, .041], [.46, .034], [.57, .027]]), creases: [[0, .7], [.10, .40], [.20, .65], [.29, 1], [.40, .6], [.50, .75], [.57, .5]] }), end: hand(s) }));
  for (const L of [...legs, ...arms]) body.add(L.mesh, L.end);
  const mid = V(0, 0, 0), dir = V(0, 0, 0), hint = V(0, 0, 0), knee = V(0, 0, 0);
  function solve(L, from, to, bend) {
    dir.subVectors(to, from); const d = Math.min(dir.length(), L.l1 + L.l2 - .004); dir.normalize();
    const x = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
    hint.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize(); knee.copy(from).addScaledVector(dir, x).addScaledVector(hint, h); mid.copy(from).addScaledVector(dir, d);
    L.pose(from, knee, mid, hint); L.end.position.copy(mid); (L.from ||= V(0, 0, 0)).copy(from); (L.knee ||= V(0, 0, 0)).copy(knee);
  }
  // hands lie along the swept bar
  const hold = [-1, 1].map((s) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * .40, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.18, 0, 0))); return { q, wrist: V(GRIP.x * s, GRIP.y, GRIP.z).sub(V(0, -.070, -.031).applyQuaternion(q)) }; });
  const hipP = V(0, 0, 0), sh = V(0, 0, 0), to = V(0, 0, 0), fw = V(0, .2, 1);
  let spin = 0, step = 0, breathe = 0;
  return {
    root, head: skull, body,
    /** Wear a student's outfit (the same keys as in the dressing room). */
    wear(look) {
      for (const [m, hex] of [['jacket', look.topCol], ['pants', look.bottomCol], ['skin', look.skin], ['hair', look.hairCol], ['pack', look.bagCol], ['hat', look.hatCol], ['glove', look.skin], ['skirt', look.bottomCol], ['sleeve', look.top === 2 ? look.skin : look.topCol], ['shin', look.bottom ? look.skin : look.bottomCol]]) if (hex) M[m].color.set(hex);
      M.cuff.color.set('#262b35');
      arms.forEach((A) => { A.dress(look.top === 2); A.end.userData.cuff.visible = look.top !== 2; }); legs.forEach((L) => L.dress(!!look.bottom, look.bottom === 2)); hood.visible = look.top === 1; skirt.visible = look.bottom === 2; if (skirt.visible) M.pants.color.copy(M.skin.color);
      hel.visible = chin2.visible = goose.visible = false; under.visible = true; pack.visible = look.bag === 1; for (const o of straps) o.visible = pack.visible; specs.visible = !!look.glasses;
      const hat = look.hat || 0, flat = hat && hat < 4 && (look.hair === 3 || look.hair === 5); // a bun or curls do not fit under a hat
      styles.forEach((g, i) => { g.visible = i === (flat ? 0 : look.hair || 0); g.scale.setScalar(hat && hat < 4 ? .955 : 1); }); hats.forEach((g, i) => { g.visible = i === hat; if (i < 4) g.scale.setScalar(1.045); });
    },
    /** Leave only the lamp, for someone else on foot or in a car. */
    lend(night, car, show) { bike.visible = false; shade.visible = show; shade.material.uniforms.uBike.value = 0; body.visible = show; lean.rotation.set(0, 0, 0); lamp.position.set(0, .7, car ? 2.3 : .45); lamp.intensity = car ? 260 * night * night : 0; red.position.set(0, car ? .42 : .75, car ? -3.5 : -.95); red.intensity = car ? .9 * night : 0; },
    /** state: { riding, speed, turn, dt, night } */
    pose({ riding, speed, turn, dt, night }) {
      breathe += dt; bike.visible = riding; body.visible = shade.visible = true; shade.material.uniforms.uBike.value = riding ? 1 : 0;
      lamp.position.set(0, .95, .45); lamp.intensity = riding ? 60 * night * night : 0; red.position.set(0, .35, -1.05); red.intensity = riding ? .12 * night : 0; // low, so that it colours the ground and not a light jacket
      tail.color.setRGB(1 + 5 * night, .05 + .12 * night, .03 + .08 * night); beam.color.setScalar(.8 + 5 * night);
      if (riding) {
        const w = speed / R * dt; back.rotation.x += w; front.rotation.x += w; spin += Math.abs(speed) > .3 ? w * .42 : 0; crank.rotation.x = spin; for (const p of pedals) p.rotation.x = -spin;
        lean.rotation.z += (-turn * Math.min(1, speed / 6) * .26 - lean.rotation.z) * Math.min(1, dt * 6);
        const push = Math.min(1, speed / 7), sway = Math.sin(spin) * .012 * push;
        hips.position.set(sway, 1.02, -.27); hips.rotation.set(0, 0, sway); torso.rotation.set(.52 + .10 * push, 0, 0); skull.rotation.set(-.42 - .08 * push, turn * .22, 0);
        legs.forEach((L, i) => { const s = i ? 1 : -1, a = spin + (i ? Math.PI : 0); hipP.set(s * .085 + sway, 1.0, -.25); to.set(s * .118, BB.y + Math.cos(a) * CRANK + .092, BB.z + Math.sin(a) * CRANK - .055); solve(L, hipP, to, fw.set(s * .08, .4, 1)); L.end.rotation.set(.18 + .22 * Math.sin(a), 0, 0); });
      } else {
        lean.rotation.z *= .8; const run = Math.min(1, speed / 5); step += speed * dt * (speed > 3 ? 2.35 : 3.6); const amp = Math.min(1, speed / 1.4), bob = Math.abs(Math.cos(step)) * .035 * amp;
        hips.position.set(0, .90 + bob - .03 * amp + .004 * Math.sin(breathe * 1.8), 0); hips.rotation.set(0, Math.sin(step) * .10 * amp, 0); torso.rotation.set(.05 + .16 * run, -Math.sin(step) * .16 * amp, 0); skull.rotation.set(-.04 - .10 * run, Math.sin(breathe * .5) * .1 * (1 - amp), 0);
        legs.forEach((L, i) => { const s = i ? 1 : -1, a = step + (i ? Math.PI : 0), st = (.27 + .16 * run) * amp; hipP.set(s * .085, .87 + bob, 0); const lift = Math.max(0, Math.cos(a)) * (.12 + .16 * run) * amp; to.set(s * .09, .085 + lift, Math.sin(a) * st); solve(L, hipP, to, fw.set(0, .1, 1)); L.end.rotation.set(-Math.sin(a) * .35 * amp, 0, 0); });
      }
      if (skirt.visible) drape(legs.map((L) => L.from), legs.map((L) => L.knee));
      torso.updateWorldMatrix(true, false); const inv = body.matrixWorld.clone().invert();
      arms.forEach((A, i) => {
        const s = i ? 1 : -1; sh.set(s * .19, .465, 0).applyMatrix4(torso.matrixWorld).applyMatrix4(inv);
        if (riding) { solve(A, sh, hold[i].wrist, fw.set(s * .8, -.7, -.1)); A.end.quaternion.copy(hold[i].q); }
        else { const amp = Math.min(1, speed / 1.4), run = Math.min(1, speed / 5), a = Math.sin(step + (i ? 0 : Math.PI)) * (.45 + .35 * run) * amp; to.set(s * (.25 - .03 * run), sh.y - .50 + Math.abs(a) * .14 + .16 * run, sh.z + a * .42 + .05 + .1 * run); solve(A, sh, to, fw.set(s * .3, -.1, -1)); A.end.rotation.set(-a, 0, 0); }
      });
    },
  };
}

// The bicycle: a steel city bike with mudguards, a rack and lamps, pointing along +z. +x is the rider's left, so the
// chain runs on the -x side. No real brand or logo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './solids.js';
import { V, outline, loft, rod, pipe, turned, Parts } from './shape.js';

export const R = .34, CRANK = .165, BB = V(0, .29, -.06), GRIP = V(.238, 1, .299);
const PAINT = '#17695a', CREAM = '#e8dcc0', ALLOY = '#c9cdd2', STEEL = '#aeb4bb', BLACK = '#17191c', RUBBER = '#121316', TAN = '#a77b4d', LEATHER = '#74451f', AMBER = '#ff8a1c';
const REAR = -.5, FRONT = .55, box = (w, h, d, r = .004) => new RoundedBoxGeometry(w, h, d, 2, r);

/** A sprocket seen from the side, `n` teeth on radius `r`, with `holes` cut out around the middle. */
function sprocket(r, n, holes, x, t = .003) {
  const s = new THREE.Shape(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, q = r + [-.0035, .001, .0045, .001][i % 4]; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); }
  for (let i = 0; i < holes; i++) { const a0 = i / holes * Math.PI * 2 + .16, a1 = (i + 1) / holes * Math.PI * 2 - .16, h = new THREE.Path(); h.absarc(0, 0, r * .82, a0, a1, false); h.absarc(0, 0, r * .42, a1, a0, true); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -t / 2).rotateY(Math.PI / 2).translate(x, 0, 0);
}
function wheel(rear, seg) {
  const p = new Parts(), arc = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [R - .0205 + Math.cos(t) * .0205, Math.sin(t) * .0205]; });
  p.add(turned(arc(-1.36, 1.36, 10), seg), RUBBER, .92); for (const s of [-1, 1]) { p.add(turned(s < 0 ? arc(-2.05, -1.36, 4) : arc(1.36, 2.05, 4), seg), TAN, .78); p.add(turned(s < 0 ? arc(-2.5, -2.05, 3) : arc(2.05, 2.5, 3), seg), RUBBER, .9); }
  p.add(turned([[.281, 0], [.283, -.007], [.290, -.0118], [.302, -.0135], [.306, -.0125], [.306, .0125], [.302, .0135], [.290, .0118], [.283, .007], [.281, 0]], seg), ALLOY, .30, .85);
  const hw = rear ? .031 : .029, hr = rear ? .034 : .020; // spokes cross three times on the way from hub to rim
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, side = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 1 : -1) * 1.12, x = side * hw; p.add(rod(V(x, Math.sin(b) * hr, Math.cos(b) * hr), V(side * .004, Math.sin(a) * .2825, Math.cos(a) * .2825), .0011, .0011, 4), '#dfe3e7', .28, .7); p.add(rod(V(side * .0043, Math.sin(a) * .271, Math.cos(a) * .271), V(side * .004, Math.sin(a) * .283, Math.cos(a) * .283), .0021, .0021, 5), '#d8b36a', .35, .7); }
  p.add(turned((rear ? [[0, -.046], [.012, -.046], [.014, -.036], [.040, -.034], [.040, -.028], [.031, -.025], [.031, .025], [.040, .028], [.040, .034], [.014, .036], [.012, .046], [0, .046]] : [[0, -.042], [.009, -.042], [.010, -.033], [.024, -.032], [.024, -.027], [.012, -.018], [.012, .018], [.024, .027], [.024, .032], [.010, .033], [.009, .042], [0, .042]]), 24), ALLOY, .26, .85);
  { const s = new THREE.Shape(), h = new THREE.Path(); s.absarc(0, 0, .072, 0, 6.2832); h.absarc(0, 0, .055, 0, 6.2832, true); s.holes.push(h); for (let i = 0; i < 18; i++) for (const q of [.060, .067]) { const a = i / 18 * 6.2832 + (q > .063 ? .17 : 0), o = new THREE.Path(); o.absarc(Math.cos(a) * q, Math.sin(a) * q, .0021, 0, 6.2832, true); s.holes.push(o); }
    p.add(new THREE.ExtrudeGeometry(s, { depth: .0018, bevelEnabled: false, curveSegments: 7 }).rotateY(Math.PI / 2).translate(.0425, 0, 0), '#9aa0a7', .3, .85); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; p.add(rod(V(.0434, Math.sin(a) * .016, Math.cos(a) * .016), V(.0434, Math.sin(a + .35) * .057, Math.cos(a + .35) * .057), .0028, .0022, 5), '#2a2d31', .5, .4); } }
  if (rear) p.add(sprocket(.034, 16, 0, -.045), STEEL, .35, .8);
  p.add(rod(V(0, .283, .012), V(0, .245, .0105), .0026, .0022, 7), BLACK, .5); // valve
  for (const s of [-1, 1]) p.add(box(.007, .030, .050, .003), AMBER, .22, 0, 0, s * .185, 0, s * .2); return p;
}
/** Mudguard: a thin curved shell over the tyre from angle a to b, measured from the top towards the back. */
function guard(z, a, b, r = R + .020) {
  const n = 34, w = .0265, sec = [[-1, -.013], [-.92, -.004], [-.6, .003], [0, .005], [.6, .003], [.92, -.004], [1, -.013]];
  return loft(Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n, end = Math.min(1, Math.min(i, n - i) / 2.2 + .55), row = (o) => sec.map(([u, h]) => [u * w * end, R + Math.cos(t) * (r + h + o), z - Math.sin(t) * (r + h + o)]); return [...row(0), ...row(-.0022).reverse()]; }));
}
function chain(p) { // two straight runs and the wrap round each sprocket
  const a = V(0, BB.y, BB.z), b = V(0, R, REAR), ra = .083, rb = .034, dy = b.y - a.y, dz = b.z - a.z, D = Math.hypot(dy, dz), base = Math.atan2(dy, dz), off = Math.acos((ra - rb) / D), pts = [];
  const on = (c, r, t) => [c.y + Math.sin(t) * r, c.z + Math.cos(t) * r], line = (p0, p1) => { const n = Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / .0127); for (let i = 0; i < n; i++) pts.push([p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n]); };
  const bend = (c, r, t0, t1) => { const n = Math.round(Math.abs(t1 - t0) * r / .0127); for (let i = 0; i < n; i++) pts.push(on(c, r, t0 + (t1 - t0) * i / n)); };
  line(on(a, ra, base + off), on(b, rb, base + off)); bend(b, rb, base + off, base - off); line(on(b, rb, base - off), on(a, ra, base - off)); bend(a, ra, base - off, base + off - Math.PI * 2);
  pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; p.add(new THREE.BoxGeometry(i % 2 ? .0066 : .0042, .0082, .0118), i % 2 ? '#8d9299' : '#5f646b', .34, .8, -.045, (q[0] + n[0]) / 2, (q[1] + n[1]) / 2, -Math.atan2(n[0] - q[0], n[1] - q[1])); });
}

export function buildBike(mat, fine = true) {
  const g = new THREE.Group(), p = new Parts(), seat = V(0, .775, -.238), head = V(0, .815, .362), crown = V(0, .655, .402), seg = fine ? 72 : 40;
  const spin = (z, rear) => { const w = new THREE.Group(); w.position.set(0, R, z); wheel(rear, seg).mesh(mat, w); g.add(w); return w; }, back = spin(REAR, true), front = spin(FRONT, false);
  const paint = (geo, ...a) => p.add(geo, PAINT, .24, .30, ...a), black = (geo, ...a) => p.add(geo, BLACK, .5, .1, ...a), alloy = (geo, ...a) => p.add(geo, ALLOY, .28, .85, ...a), on = (a, b, t) => a.clone().lerp(b, t);
  // main triangle, with collars where the tubes meet
  const topA = V(0, .742, -.226), topB = V(0, .782, .370), downB = V(0, .690, .393);
  paint(rod(BB, seat, .0155, .0150, 18)); paint(rod(topA, topB, .0140, .0150, 18)); paint(rod(BB, downB, .0190, .0180, 18)); paint(rod(crown, head, .0215, .0215, 22));
  for (const [a, b, t0, t1, r] of [[BB, seat, .0, .10, .0195], [BB, downB, .03, .09, .0225], [BB, downB, .92, 1, .0215], [topA, topB, 0, .06, .0178], [topA, topB, .93, .99, .0185], [BB, seat, .88, .97, .0192]]) paint(rod(on(a, b, t0), on(a, b, t1), r, r, 18));
  for (const t of [.02, .96]) p.add(rod(on(crown, head, t), on(crown, head, t + .05), .0245, .0245, 22), '#22252a', .3, .6);
  for (const [t, w] of [[.40, .018], [.45, .006], [.36, .006]]) p.add(rod(on(BB, seat, t), on(BB, seat, t + w * 2), .0161, .0161, 18), CREAM, .35);
  for (const [t, w] of [[.62, .03], [.67, .008]]) p.add(rod(on(BB, downB, t), on(BB, downB, t + w), .0191, .0190, 18), CREAM, .35);
  paint(new THREE.CylinderGeometry(.0225, .0225, .072, 22).rotateZ(Math.PI / 2), BB.x, BB.y, BB.z); for (const s of [-1, 1]) p.add(new THREE.CylinderGeometry(.019, .019, .006, 18).rotateZ(Math.PI / 2), '#2a2d32', .4, .5, s * .038, BB.y, BB.z);
  for (const s of [-1, 1]) {
    paint(pipe([[.020 * s, .291, -.088], [.036 * s, .299, -.20], [.050 * s, .327, -.42], [.054 * s, .338, -.482]], .0085, 16, 10)); paint(pipe([[.016 * s, .728, -.232], [.030 * s, .66, -.275], [.047 * s, .46, -.405], [.054 * s, .352, -.488]], .0068, 18, 10));
    p.add(box(.006, .040, .046, .003), ALLOY, .35, .8, .055 * s, R, REAR + .006); p.add(new THREE.CylinderGeometry(.0095, .0095, .012, 6).rotateZ(Math.PI / 2), STEEL, .3, .9, .063 * s, R, REAR);
    // fork: crown, then a leg that sweeps forward to the axle
    paint(pipe([[.018 * s, .652, .404], [.040 * s, .640, .409], [.047 * s, .600, .421], [.050 * s, .48, .463], [.051 * s, .395, .515], [.051 * s, .348, .546]], .0105, 26, 12)); p.add(box(.007, .032, .030, .003), ALLOY, .35, .8, .051 * s, .342, .549); p.add(new THREE.CylinderGeometry(.0085, .0085, .012, 6).rotateZ(Math.PI / 2), STEEL, .3, .9, .058 * s, R, FRONT);
    // mudguard stays, rack legs
    for (const [z, a, y] of [[REAR, 1.05, .012], [REAR, 1.62, -.006], [FRONT, 1.25, 0]]) { const e = R + .020; p.add(rod(V(.057 * s, R + y, z), V(.0262 * s, R + Math.cos(a) * e, z - Math.sin(a) * e), .0021, .0021, 6), STEEL, .3, .85); }
    alloy(pipe([[.062 * s, .352, -.503], [.062 * s, .56, -.535], [.058 * s, .728, -.560]], .0045, 10, 8)); alloy(pipe([[.062 * s, .352, -.503], [.062 * s, .56, -.60], [.058 * s, .728, -.690]], .0045, 10, 8)); alloy(rod(V(.055 * s, .738, -.395), V(.018 * s, .705, -.248), .0038, .0038, 8));
  }
  paint(new THREE.SphereGeometry(.026, 18, 12).scale(1.5, .62, .85), 0, .650, .405);
  p.add(guard(REAR, -.80, 1.98), PAINT, .26, .28); p.add(guard(FRONT, -.42, 1.92), PAINT, .26, .28); for (const [z, a] of [[REAR, 1.98], [FRONT, 1.92]]) black(box(.044, .060, .003, .001), 0, R + Math.cos(a + .08) * (R + .021), z - Math.sin(a + .08) * (R + .021), a - Math.PI / 2 + 1.45);
  p.add(new THREE.CircleGeometry(.0115, 18).rotateY(Math.PI), '#d5231a', .22, .1, 0, R + Math.cos(1.52) * (R + .0268), REAR - Math.sin(1.52) * (R + .0268), 0);
  // rack: a hoop, slats and a spring clip
  alloy(pipe([[.055, .740, -.375], [.060, .741, -.45], [.060, .741, -.70], [.048, .741, -.742], [0, .741, -.752], [-.048, .741, -.742], [-.060, .741, -.70], [-.060, .741, -.45], [-.055, .740, -.375]], .0052, 60, 8)); for (const z of [-.41, -.50, -.60, -.69]) alloy(rod(V(-.060, .741, z), V(.060, .741, z), .0036, .0036, 8)); for (const x of [-.022, .022]) alloy(rod(V(x, .7425, -.400), V(x, .7425, -.748), .0036, .0036, 8));
  black(pipe([[.030, .752, -.44], [.034, .757, -.58], [.022, .755, -.705], [-.022, .755, -.705], [-.034, .757, -.58], [-.030, .752, -.44]], .0025, 30, 6));
  // seat post and a sprung-leather saddle with copper rivets
  alloy(rod(seat, V(0, .925, -.292), .0136, .0136, 18)); black(new THREE.TorusGeometry(.0175, .0055, 8, 22).rotateX(Math.PI / 2 - .34), 0, .772, -.237); alloy(box(.032, .022, .040, .005), 0, .925, -.292); for (const s of [-1, 1]) alloy(pipe([[.020 * s, .948, -.395], [.022 * s, .930, -.35], [.022 * s, .930, -.25], [.007 * s, .950, -.178]], .0036, 20, 7));
  { const S = [[-.428, .030, .966, .012], [-.424, .058, .972, .024], [-.405, .073, .977, .036], [-.375, .079, .976, .044], [-.335, .072, .972, .046], [-.295, .052, .969, .043], [-.255, .034, .968, .038], [-.215, .025, .969, .034], [-.180, .020, .969, .028], [-.166, .012, .964, .016]];
    p.add(loft(S.map(([z, w, y, h]) => outline(1, 1, 2.6, 26).map(([a, b]) => [a * w * (b < 0 ? 1.03 : 1), b > 0 ? y - h * .30 * (1 - b) - .0045 * a * a * 3 : y - h * .30 + b * h * .70, z]))), LEATHER, .40);
    for (const x of [-.046, -.018, .018, .046]) p.add(new THREE.SphereGeometry(.0042, 8, 6), '#c98a52', .3, .8, x, .969 - Math.abs(x) * .12, -.4245 + Math.abs(x) * .10); }
  // stem, swept bar, grips, brake levers, bell
  alloy(rod(V(0, .818, .361), V(0, .955, .327), .0112, .0112, 16)); alloy(pipe([[0, .945, .330], [0, .972, .334], [0, .985, .356], [0, .986, .380]], .0125, 14, 14)); alloy(new THREE.CylinderGeometry(.0185, .0185, .042, 20).rotateZ(Math.PI / 2), 0, .986, .380);
  const bar = (s) => [[0, .986, .380], [.045 * s, .986, .380], [.10 * s, .992, .368], [.16 * s, .999, .336], [.20 * s, 1.0, .316], [.29 * s, 1.0, .275]];
  for (const s of [-1, 1]) {
    alloy(pipe(bar(s), .0108, 36, 12)); const a = V(.184 * s, 1, .3235), b = V(.298 * s, 1, .2715); p.add(rod(a, b, .0158, .0166, 16), LEATHER, .55); for (let i = 1; i < 12; i++) p.add(new THREE.TorusGeometry(.0162, .0011, 5, 18).rotateY(Math.PI / 2 + s * .428), '#53300f', .7, 0, ...on(a, b, i / 12).toArray()); for (const e of [a, b]) p.add(new THREE.CylinderGeometry(.0182, .0182, .005, 18).rotateZ(Math.PI / 2).rotateY(s * .428), ALLOY, .3, .85, e.x, e.y, e.z);
    black(new THREE.CylinderGeometry(.0165, .0165, .020, 16).rotateZ(Math.PI / 2).rotateY(s * .5), .158 * s, .998, .338); black(box(.030, .018, .030, .006), .160 * s, .990, .357, 0, s * .4); p.add(pipe([[.150 * s, .987, .372], [.178 * s, .981, .378], [.215 * s, .974, .364], [.258 * s, .970, .342], [.268 * s, .971, .339]], .0046, 20, 8), ALLOY, .28, .85);
    black(pipe(s > 0 ? [[.150, .990, .374], [.095, .985, .432], [.055, .90, .468], [.052, .70, .440], [.054, .52, .462], [.060, .425, .512]] : [[-.150, .990, .374], [-.090, .975, .425], [-.030, .86, .420], [-.021, .74, .378], [-.020, .60, .310], [-.024, .42, .115]], .0024, 40, 6)); }
  p.add(new THREE.SphereGeometry(.019, 18, 10, 0, 6.3, 0, 1.6).scale(1, .75, 1), '#c9a24e', .22, .9, .088, 1.002, .372); black(new THREE.CylinderGeometry(.017, .013, .008, 14), .088, .999, .372);
  for (const [x, y, z, rx] of [[.049, .405, .528, -.5], [.046, .375, -.425, .5]]) { p.add(box(.024, .040, .030, .006), '#25282d', .35, .5, x, y, z, rx); p.add(new THREE.CylinderGeometry(.0075, .0075, .004, 12).rotateZ(Math.PI / 2), ALLOY, .3, .85, x + .013, y, z); } // brake calipers
  // bottle on the down tube
  const d = downB.clone().sub(BB).normalize(), up = V(0, d.z, -d.y), at = (t, h) => BB.clone().addScaledVector(d, t).addScaledVector(up, h), tilt = Math.atan2(d.z, d.y), bottle = (pairs, ...m) => p.add(new THREE.LatheGeometry(pairs.map(([r, y]) => new THREE.Vector2(r, y)), 24).rotateX(tilt), ...m, ...at(.20, .058).toArray());
  bottle([[0, 0], [.030, 0], [.034, .005], [.035, .06], [.032, .075], [.032, .092], [.035, .106], [.035, .138], [.028, .152]], '#dbe4e2', .35, 0); bottle([[.029, .150], [.029, .166], [.013, .171], [.012, .186], [0, .187]], BLACK, .45, 0); for (const t of [.20, .27, .315]) black(new THREE.TorusGeometry(.0365, .0021, 6, 26).rotateX(tilt - Math.PI / 2), ...at(t + .004, .058).toArray()); black(rod(at(.19, .021), at(.33, .021), .0045, .0045, 8));
  // lamp in front, lamp behind, kickstand
  p.add(new THREE.LatheGeometry([[0, -.040], [.012, -.036], [.022, -.020], [.029, .004], [.031, .014]].map(([r, y]) => new THREE.Vector2(r, y)), 26).rotateX(Math.PI / 2), '#2a2d32', .28, .6, 0, .902, .445); p.add(new THREE.TorusGeometry(.0305, .0028, 8, 28), ALLOY, .2, .9, 0, .902, .459); black(pipe([[0, .872, .378], [0, .874, .420], [0, .884, .436]], .0052, 10, 8));
  black(box(.066, .036, .020, .007), 0, .716, -.752); black(rod(V(0, .735, -.735), V(0, .718, -.745), .005, .005, 8)); alloy(pipe([[.030, .300, -.150], [.058, .290, -.180], [.066, .300, -.300], [.068, .312, -.400]], .0055, 14, 8)); black(new THREE.SphereGeometry(.0085, 10, 8), .068, .313, -.408);
  if (fine) chain(p); else p.add(rod(V(-.045, .372, -.06), V(-.045, .374, REAR), .003, .003, 4), '#6d7278', .4, .8).add(rod(V(-.045, .208, -.06), V(-.045, .306, REAR), .003, .003, 4), '#6d7278', .4, .8);
  p.mesh(mat, g).name = 'frame';

  const crank = new THREE.Group(), c = new Parts(); crank.position.copy(BB); g.add(crank); c.add(sprocket(.083, 42, 5, -.045), '#a5abb2', .3, .85); const pedals = [];
  for (const s of [-1, 1]) {
    c.add(loft([[-.012, .013, .0085], [0, .0165, .0100], [.03, .0135, .0085], [.12, .0100, .0068], [CRANK, .0125, .0070], [CRANK + .010, .0085, .0060]].map(([t, w, h]) => outline(h, w, 3, 18).map(([x, z]) => [.064 * s + x + s * .010 * Math.max(0, t) / CRANK, -t * s, z]))), ALLOY, .25, .88); c.add(new THREE.CylinderGeometry(.0085, .0085, .006, 14).rotateZ(Math.PI / 2), '#33373c', .35, .7, .076 * s, 0, 0);
    const u = new THREE.Group(), q = new Parts(); u.position.set(.118 * s, -CRANK * s, 0); crank.add(u); pedals.push(u);
    q.add(new THREE.CylinderGeometry(.0052, .0052, .100, 10).rotateZ(Math.PI / 2), STEEL, .3, .9, -.008 * s); q.add(box(.074, .016, .022, .005), BLACK, .6); for (const z of [-.032, .032]) { q.add(box(.078, .013, .008, .003), '#24272b', .5, .3, 0, 0, z); q.add(box(.050, .009, .003, .001), AMBER, .2, 0, 0, 0, z * 1.13); for (let i = -3; i <= 3; i++) q.add(new THREE.ConeGeometry(.0022, .005, 4), '#8c9198', .4, .7, i * .0115, .0085, z); }
    for (const x of [-.036, .036]) q.add(box(.006, .013, .066, .002), '#24272b', .5, .3, x); q.mesh(mat, u);
  }
  c.mesh(mat, crank);

  // lit parts
  const tail = new THREE.MeshBasicMaterial({ color: '#ff1d10' }), beam = new THREE.MeshBasicMaterial({ color: '#fff2d8' }), lit = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); };
  lit(box(.050, .022, .006, .003), tail, 0, .717, -.762); lit(new THREE.CircleGeometry(.0285, 26), beam, 0, .902, .4595);
  return { group: g, back, front, crank, pedals, tail, beam };
}

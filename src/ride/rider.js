// The rider and the bicycle. Everything is built from simple solids; no real brands or logos.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from './solids.js';
import { dress } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), tmp = V(0, 0, 0), tq = new THREE.Quaternion();

export function buildRider(scene) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); scene.add(root); root.name = 'rider';
  const mat = (color, rough = .8, metal = 0, extra = {}) => dress(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }), { key: 'rider' });
  const M = {
    jacket: mat('#e2a21b', .78), cuff: mat('#2a2f3a', .85), pants: mat('#2c3444', .9), skin: mat('#c99572', .62), hair: mat('#2b1d15', .7), shoe: mat('#e9e6df', .7), sole: mat('#30343a', .8),
    helmet: mat('#f2f0ea', .32), vent: mat('#1d2126', .6), pack: mat('#23344f', .85), trim: mat('#101b2c', .8), strap: mat('#cfd6dd', .35),
    frame: mat('#1f7a6b', .28, .35), black: mat('#17191d', .55), rubber: mat('#111214', .92), steel: mat('#c5cad0', .25, .9), saddle: mat('#5b3a26', .6), hat: mat('#9c3327', .85), sleeve: mat('#e2a21b', .78), shin: mat('#2c3444', .9), glove: mat('#2a2f3a', .85), skirt: mat('#2c3444', .9, 0, { side: THREE.DoubleSide }),
  };
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const cap = (r, l, s = 14) => new THREE.CapsuleGeometry(r, l, 6, s);
  const tube = (a, b, r, s = 10) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, s); g.applyQuaternion(tq.setFromUnitVectors(UP, d.normalize())); tmp.addVectors(a, b).multiplyScalar(.5); g.translate(tmp.x, tmp.y, tmp.z); return g; };
  const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, r);

  // ---- bicycle, pointing along +z
  const bike = new THREE.Group(); lean.add(bike);
  const R = .34, wheel = (z) => {
    const g = new THREE.Group(); g.position.set(0, R, z); bike.add(g);
    add(g, new THREE.TorusGeometry(R - .022, .022, 10, 48).rotateY(Math.PI / 2), M.rubber);
    add(g, new THREE.TorusGeometry(R - .048, .010, 6, 48).rotateY(Math.PI / 2), M.steel);
    const sp = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; sp.push(tube(V((i % 2 - .5) * .05, 0, 0), V(0, Math.sin(a) * (R - .05), Math.cos(a) * (R - .05)), .0016, 4)); }
    add(g, mergeGeometries(sp), M.steel).castShadow = false;
    add(g, new THREE.CylinderGeometry(.022, .022, .09, 12).rotateZ(Math.PI / 2), M.black);
    return g;
  };
  const back = wheel(-.5), front = wheel(.55);
  const bb = V(0, .29, -.06), seat = V(0, .78, -.24), head = V(0, .82, .36), fork = V(0, .62, .41);
  add(bike, mergeGeometries([tube(bb, seat, .019), tube(seat.clone().setY(.74), head, .018), tube(bb, fork, .022), tube(fork, head, .022)]), M.frame);
  for (const s of [-1, 1]) add(bike, mergeGeometries([tube(V(.03 * s, .29, -.08), V(.055 * s, R, -.5), .010), tube(V(.025 * s, .72, -.23), V(.055 * s, R, -.5), .009), tube(V(.03 * s, .62, .41), V(.055 * s, R, .55), .012)]), M.frame);
  add(bike, tube(seat, V(0, .93, -.29), .013), M.steel); add(bike, box(.15, .055, .25, .025), M.saddle, 0, .95, -.30);
  add(bike, tube(head, V(0, .98, .33), .014), M.black);
  const bars = [tube(V(-.27, 1.0, .30), V(.27, 1.0, .30), .012)]; add(bike, mergeGeometries(bars), M.black);
  for (const s of [-1, 1]) add(bike, new THREE.CylinderGeometry(.018, .018, .11, 10).rotateZ(Math.PI / 2), M.rubber, s * .235, 1.0, .30);
  // mudguards and a rear rack
  add(bike, new THREE.TorusGeometry(R + .028, .014, 6, 24, 2.0).rotateY(Math.PI / 2).rotateX(.25), M.black, 0, R, -.5);
  add(bike, mergeGeometries([tube(V(-.05, .74, -.32), V(-.05, .74, -.74), .006), tube(V(.05, .74, -.32), V(.05, .74, -.74), .006), tube(V(-.05, .74, -.74), V(.05, .74, -.74), .006), tube(V(-.05, .74, -.62), V(-.06, R, -.5), .006), tube(V(.05, .74, -.62), V(.06, R, -.5), .006)]), M.steel);
  const crank = new THREE.Group(); crank.position.copy(bb); bike.add(crank);
  add(crank, new THREE.CylinderGeometry(.085, .085, .008, 28).rotateZ(Math.PI / 2), M.black, .05); const pedals = [];
  for (const s of [-1, 1]) { add(crank, tube(V(.07 * s, 0, 0), V(.075 * s, -.165 * s, 0), .010), M.steel); const p = add(crank, box(.085, .02, .07, .006), M.black, .115 * s, -.165 * s, 0); pedals.push(p); }
  const tail = new THREE.MeshBasicMaterial({ color: '#ff1d10' }), beam = new THREE.MeshBasicMaterial({ color: '#fff2d8' });
  add(bike, box(.05, .035, .02, .006), tail, 0, .79, -.765).castShadow = false;
  add(bike, new THREE.CylinderGeometry(.026, .022, .05, 14).rotateX(Math.PI / 2), M.black, 0, .93, .40); add(bike, new THREE.CircleGeometry(.022, 16), beam, 0, .93, .427).castShadow = false;
  const lamp = new THREE.SpotLight('#ffe6c4', 0, 34, .40, 1, 1.35); lamp.position.set(0, .95, .45); lamp.target.position.set(0, -.2, 12); lean.add(lamp, lamp.target); // not on the bike: hiding a light makes every material compile again
  const red = new THREE.PointLight('#ff2a18', 0, 3.2, 1.8); red.position.set(0, .75, -.95); lean.add(red);

  // ---- rider
  const body = new THREE.Group(); lean.add(body);
  const hips = new THREE.Group(); body.add(hips);
  add(hips, box(.30, .20, .23, .08), M.pants);
  const torso = new THREE.Group(); hips.add(torso);
  const T = new THREE.LatheGeometry([[0, 0], [.135, 0], [.155, .05], [.158, .16], [.172, .30], [.185, .40], [.165, .475], [.10, .52], [.06, .55], [0, .555]].map(([x, y]) => new THREE.Vector2(x, y)), 26); T.scale(1.06, 1, .74);
  add(torso, T, M.jacket, 0, .04, 0); add(torso, new THREE.TorusGeometry(.145, .02, 8, 26).rotateX(Math.PI / 2).scale(1.1, 1, .76), M.cuff, 0, .055, 0);
  for (const s of [-1, 1]) add(torso, new THREE.SphereGeometry(.085, 16, 12), M.jacket, s * .175, .47, 0);
  add(torso, new THREE.CylinderGeometry(.075, .088, .07, 18), M.cuff, 0, .585, 0);
  add(torso, new THREE.CylinderGeometry(.05, .055, .08, 14), M.skin, 0, .63, .01);
  const skull = new THREE.Group(); skull.position.set(0, .765, .02); torso.add(skull);
  add(skull, new THREE.SphereGeometry(.112, 24, 18).scale(.93, 1.12, 1.02), M.skin); add(skull, new THREE.SphereGeometry(.118, 22, 16, 0, 6.3, 0, 1.75).scale(.98, 1.06, 1.04), M.hair, 0, -.005, -.018, -.42);
  add(skull, new THREE.SphereGeometry(.03, 10, 8).scale(.5, 1, .7), M.skin, .105, -.01, 0); add(skull, new THREE.SphereGeometry(.03, 10, 8).scale(.5, 1, .7), M.skin, -.105, -.01, 0);
  // a simple face: eyes, brows, nose and a small smile
  const ink = mat('#2a1c17', .5), lip = mat('#a4604f', .7);
  for (const s of [-1, 1]) { add(skull, new THREE.SphereGeometry(.0115, 12, 10).scale(1, 1.25, .5), ink, s * .038, .004, .109); add(skull, box(.034, .006, .008, .003), M.hair, s * .039, .034, .108, -.1, 0, s * -.12); }
  add(skull, new THREE.SphereGeometry(.013, 12, 10).scale(.8, 1.1, 1), M.skin, 0, -.022, .115); add(skull, new THREE.TorusGeometry(.021, .003, 6, 14, 2.1).rotateZ(Math.PI + .52), lip, 0, -.042, .105, .22);
  // helmet: shell, vents and strap
  const hel = new THREE.Group(); hel.position.set(0, .035, 0); hel.rotation.x = -.06; skull.add(hel);
  add(hel, new THREE.SphereGeometry(.148, 30, 18, 0, 6.3, 0, 1.55).scale(.92, .92, 1.16), M.helmet); add(hel, new THREE.TorusGeometry(.142, .012, 8, 34).rotateX(Math.PI / 2).scale(.93, 1, 1.17), M.vent, 0, .005, 0);
  for (const x of [-.075, -.026, .026, .075]) add(hel, box(.018, .02, .20 - Math.abs(x) * .7, .008), M.vent, x, .131 - x * x * 5.2, -.012);
  add(hel, box(.07, .03, .012, .005), tail, 0, .055, -.168);
  const chin = new THREE.TorusGeometry(.112, .006, 6, 20, 3.14).rotateZ(Math.PI); const chin2 = add(skull, chin, M.vent, 0, .02, .03);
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
  const hood = new THREE.Group(); hood.visible = false; torso.add(hood); add(hood, new THREE.TorusGeometry(.082, .036, 10, 24).rotateX(Math.PI / 2).scale(1.15, 1, 1.05), M.jacket, 0, .575, -.035, .28); add(hood, new THREE.SphereGeometry(.09, 18, 14).scale(1.1, .85, .62), M.jacket, 0, .52, -.115);
  const skirt = add(hips, new THREE.CylinderGeometry(.155, .235, .40, 28, 1, true).scale(1, 1, .82), M.skirt, 0, -.12, 0); skirt.visible = false;
  const specs = new THREE.Group(); specs.visible = false; skull.add(specs); for (const x of [-1, 1]) { add(specs, new THREE.TorusGeometry(.026, .0032, 6, 24), ink, x * .038, .004, .119); add(specs, tube(V(x * .064, .006, .114), V(x * .104, .008, .0), .003, 6), ink); }
  // backpack
  const pack = new THREE.Group(); pack.position.set(0, .315, -.205); torso.add(pack);
  add(pack, box(.30, .42, .15, .055), M.pack); add(pack, box(.235, .19, .06, .03), M.pack, 0, -.085, -.085); add(pack, box(.24, .012, .012, .004), M.trim, 0, .012, -.108); add(pack, box(.285, .02, .155, .008), M.trim, 0, .125, 0);
  add(pack, box(.20, .017, .008, .003), M.strap, 0, -.06, -.117); add(pack, new THREE.TorusGeometry(.035, .008, 6, 16, 3.14), M.trim, 0, .205, .02);
  const straps = []; for (const s of [-1, 1]) { add(pack, box(.05, .15, .09, .02), M.trim, s * .165, -.10, 0); straps.push(add(torso, box(.035, .34, .018, .007), M.trim, s * .10, .37, .115, -.12)); }
  add(pack, new THREE.CylinderGeometry(.027, .027, .17, 14), M.strap, .172, -.03, 0);
  // a little goose rides along on the zip
  const goose = new THREE.Group(); goose.position.set(-.085, .045, -.125); pack.add(goose); add(goose, new THREE.SphereGeometry(.024, 12, 10).scale(1, .8, 1.35), M.saddle); add(goose, cap(.008, .028, 8), M.vent, 0, .024, .02, .3); add(goose, new THREE.SphereGeometry(.012, 10, 8), M.vent, 0, .045, .027); add(goose, new THREE.SphereGeometry(.0085, 8, 6), M.strap, 0, .040, .029);

  // limbs: two capsules and a joint, posed by a two-bone solver
  const limb = (r1, r2, l1, l2, m1, m2, end) => { const a = add(body, cap(r1, l1 - r1), m1), b = add(body, cap(r2, l2 - r2), m2), j = add(body, new THREE.SphereGeometry((r1 + r2) / 2 * 1.02, 14, 10), m1); body.add(end); return { a, b, j, l1, l2, end }; };
  const foot = () => { const g = new THREE.Group(); add(g, box(.088, .075, .235, .034), M.shoe, 0, -.028, .055); add(g, box(.092, .024, .245, .01), M.sole, 0, -.068, .055); add(g, new THREE.CylinderGeometry(.05, .046, .06, 12), M.cuff, 0, .035, 0); return g; };
  const hand = () => { const g = new THREE.Group(); add(g, box(.075, .045, .09, .02), M.glove); return g; };
  const legs = [-1, 1].map(() => limb(.078, .056, .44, .45, M.pants, M.shin, foot())), arms = [-1, 1].map(() => limb(.054, .044, .29, .28, M.jacket, M.sleeve, hand()));
  const mid = V(0, 0, 0), dir = V(0, 0, 0), hint = V(0, 0, 0), knee = V(0, 0, 0);
  const span = (o, p, q) => { o.position.addVectors(p, q).multiplyScalar(.5); o.quaternion.setFromUnitVectors(UP, tmp.subVectors(q, p).normalize()); };
  function solve(L, from, to, bend) {
    dir.subVectors(to, from); let d = Math.min(dir.length(), L.l1 + L.l2 - .004); dir.normalize();
    const x = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
    hint.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize(); knee.copy(from).addScaledVector(dir, x).addScaledVector(hint, h); mid.copy(from).addScaledVector(dir, d);
    span(L.a, from, knee); span(L.b, knee, mid); L.j.position.copy(knee); L.end.position.copy(mid);
  }
  const hipP = V(0, 0, 0), sh = V(0, 0, 0), to = V(0, 0, 0), fw = V(0, .2, 1);
  let spin = 0, step = 0, breathe = 0;
  return {
    root, head: skull, body,
    /** Wear a student's outfit (the same keys as in the dressing room). */
    wear(look) {
      for (const [m, hex] of [['jacket', look.topCol], ['pants', look.bottomCol], ['skin', look.skin], ['hair', look.hairCol], ['pack', look.bagCol], ['hat', look.hatCol], ['glove', look.skin], ['skirt', look.bottomCol], ['sleeve', look.top === 2 ? look.skin : look.topCol], ['shin', look.bottom ? look.skin : look.bottomCol]]) if (hex) M[m].color.set(hex);
      hood.visible = look.top === 1; skirt.visible = look.bottom === 2; if (skirt.visible) M.pants.color.copy(M.skin.color);
      hel.visible = chin2.visible = goose.visible = false; under.visible = true; pack.visible = look.bag === 1; for (const o of straps) o.visible = pack.visible; specs.visible = !!look.glasses;
      const hat = look.hat || 0, flat = hat && hat < 4 && (look.hair === 3 || look.hair === 5); // a bun or curls do not fit under a hat
      styles.forEach((g, i) => { g.visible = i === (flat ? 0 : look.hair || 0); }); hats.forEach((g, i) => { g.visible = i === hat; });
    },
    /** Leave only the lamp, for someone else on foot or in a car. */
    lend(night, car, show) { bike.visible = false; body.visible = show; lean.rotation.set(0, 0, 0); lamp.position.set(0, .7, car ? 2.3 : .45); lamp.intensity = car ? 260 * night * night : 0; red.intensity = 0; },
    /** state: { riding, speed, turn, dt, night } */
    pose({ riding, speed, turn, dt, night }) {
      breathe += dt; bike.visible = riding; body.visible = true;
      lamp.position.set(0, .95, .45); lamp.intensity = riding ? 60 * night * night : 0; red.intensity = riding ? .3 * night : 0; tail.color.setRGB(1 + 5 * night, .05 + .12 * night, .03 + .08 * night); beam.color.setScalar(.8 + 5 * night);
      if (riding) {
        const w = speed / R * dt; back.rotation.x += w; front.rotation.x += w; spin += Math.abs(speed) > .3 ? w * .42 : 0; crank.rotation.x = spin; for (const p of pedals) p.rotation.x = -spin;
        lean.rotation.z += (-turn * Math.min(1, speed / 6) * .26 - lean.rotation.z) * Math.min(1, dt * 6);
        const push = Math.min(1, speed / 7), sway = Math.sin(spin) * .012 * push;
        hips.position.set(sway, 1.02, -.27); hips.rotation.set(0, 0, sway); torso.rotation.set(.52 + .10 * push, 0, 0); skull.rotation.set(-.42 - .08 * push, turn * .22, 0);
        legs.forEach((L, i) => { const s = i ? 1 : -1, a = spin + (i ? Math.PI : 0); hipP.set(s * .085 + sway, 1.0, -.25); to.set(s * .115, .29 + Math.cos(a) * .165 + .085, -.06 + Math.sin(a) * .165 - .05); solve(L, hipP, to, fw.set(s * .08, .4, 1)); L.end.rotation.set(.18 + .22 * Math.sin(a), 0, 0); });
      } else {
        lean.rotation.z *= .8; const run = Math.min(1, speed / 5); step += speed * dt * (speed > 3 ? 2.35 : 3.6); const amp = Math.min(1, speed / 1.4), bob = Math.abs(Math.cos(step)) * .035 * amp;
        hips.position.set(0, .90 + bob - .03 * amp + .004 * Math.sin(breathe * 1.8), 0); hips.rotation.set(0, Math.sin(step) * .10 * amp, 0); torso.rotation.set(.05 + .16 * run, -Math.sin(step) * .16 * amp, 0); skull.rotation.set(-.04 - .10 * run, Math.sin(breathe * .5) * .1 * (1 - amp), 0);
        legs.forEach((L, i) => { const s = i ? 1 : -1, a = step + (i ? Math.PI : 0), st = (.27 + .16 * run) * amp; hipP.set(s * .085, .87 + bob, 0); const lift = Math.max(0, Math.cos(a)) * (.12 + .16 * run) * amp; to.set(s * .09, .085 + lift, Math.sin(a) * st); solve(L, hipP, to, fw.set(0, .1, 1)); L.end.rotation.set(-Math.sin(a) * .35 * amp, 0, 0); });
      }
      torso.updateWorldMatrix(true, false); const inv = body.matrixWorld.clone().invert();
      arms.forEach((A, i) => {
        const s = i ? 1 : -1; sh.set(s * .19, .465, 0).applyMatrix4(torso.matrixWorld).applyMatrix4(inv);
        if (riding) { to.set(s * .235, 1.03, .285); solve(A, sh, to, fw.set(s * .8, -.7, -.1)); A.end.rotation.set(.2, 0, 0); }
        else { const amp = Math.min(1, speed / 1.4), run = Math.min(1, speed / 5), a = Math.sin(step + (i ? 0 : Math.PI)) * (.45 + .35 * run) * amp; to.set(s * (.25 - .03 * run), sh.y - .50 + Math.abs(a) * .14 + .16 * run, sh.z + a * .42 + .05 + .1 * run); solve(A, sh, to, fw.set(s * .3, -.1, -1)); A.end.rotation.set(-a, 0, 0); }
      });
    },
  };
}

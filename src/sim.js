import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Path, unflat, mulberry32, pointInPoly, clamp } from './util.js';
import { canvasTex } from './detail/kit.js';
import { People } from './detail/people.js';
import { createFleet, MODULES, TRAIN_LEN, RAIL_Y } from './detail/lrv.js';
import { carGeometries, busGeometries } from './detail/props.js';

const UP = new THREE.Vector3(0, 1, 0);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const ps = new THREE.Vector3(), sc = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const o4 = [0, 0, 0, 0];

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** Lambert material that keeps a little of its own colour at night, so small figures stay readable. */
function selfLit(params, glow) {
  const mat = new THREE.MeshLambertMaterial(params);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = glow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  return mat;
}

const VMAX = 13, ACC = 0.9, DEC = 1.3, DWELL = 18;
const DOOR_OPEN = 1.4, DOOR_LEAD = 0.5; // seconds for the doors to move, and the pause before they do

export class Sim {
  constructor(data, world, scene, clip) {
    this.data = data;
    this.world = world;
    this.H = data.meta.half;
    this.time = 0;
    this.rnd = mulberry32(8675309);
    this.glow = { value: 0 };
    this.cabin = { value: 0.3 };
    this.systems = []; // extra simulated things (station riders, ...) with step(dt) / update()
    this.group = new THREE.Group();
    scene.add(this.group);
    this.clip = clip;
    this.night = 1;
    this._initTrains();
    this._initTraffic();
    this._initWalkers();
    this._initGeese();
    this._initSkein();
    this.update();
  }

  // ================================================================ ION light rail
  _initTrains() {
    const raw = this.data.lrtPaths.slice(0, 2).map((p) => unflat(p));
    // right-hand running: travel so that the other track is on the left
    const paths = raw.map((pts, i) => {
      let path = new Path(pts);
      const other = raw[1 - i] && new Path(raw[1 - i]);
      if (other) {
        const a = path.at(path.length / 2, [0, 0, 0, 0]);
        const pr = other.project(a[0], a[1]);
        const b = other.at(pr.s, [0, 0, 0, 0]);
        const left = (b[0] - a[0]) * a[3] + (b[1] - a[1]) * -a[2]; // >0 when other is to the left of travel
        if (left < 0) path = new Path(pts.slice().reverse());
      }
      return path;
    });
    this.lrt = paths.map((path) => {
      const stops = [];
      for (const pf of this.data.platforms) {
        if (!pf.rail) continue;
        const pts = unflat(pf.p);
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const pr = path.project(cx, cz);
        if (pr.dist < 6.5) {
          const a = path.at(pr.s, [0, 0, 0, 0]);
          // +1 when the platform is on the left of travel
          const side = (cx - a[0]) * a[3] - (cz - a[1]) * a[2] > 0 ? 1 : -1;
          stops.push({ s: pr.s + TRAIN_LEN / 2, x: cx, z: cz, side });
        }
      }
      stops.sort((a, b) => a.s - b.s);
      // the two halves of an island platform are one stop
      for (let i = stops.length - 1; i > 0; i--) if (stops[i].s - stops[i - 1].s < 40) stops.splice(i, 1);
      for (const st of stops) {
        let best = null, bd = 1e9;
        for (const s of this.data.stations) {
          const d = Math.hypot(s.x - st.x, s.z - st.z);
          if (d < bd) { bd = d; best = s; }
        }
        st.name = best ? best.n : '';
      }
      return { path, stops };
    });
    this.trains = [];
    this.lrt.forEach((line, li) => {
      for (let k = 0; k < 2; k++) {
        const s = k === 0 ? line.path.length * (0.1 + 0.25 * li) : line.path.length * (0.62 + 0.2 * li);
        this.trains.push({ line: li, s, v: VMAX * 0.8, dwell: 0, wait: 0, door: 0, side: 1, stop: line.stops.findIndex((st) => st.s > s + 30) });
      }
    });

    this.fleet = createFleet(this.clip, this.cabin);
    this.headMat = this.fleet.mats.head;
    this.tailMat = this.fleet.mats.tail;
    this.trainWinMat = new THREE.MeshBasicMaterial({ color: '#ffe6b0', clippingPlanes: this.clip });
    const ends = ['301 Conestoga', '301 Fairway'];
    this.trains.forEach((t, i) => {
      t.model = this.fleet.makeTrain(i, ends[t.line % 2], 501 + i * 3);
      this.group.add(t.model.group);
    });
    this.fleet.build();
    this.group.add(this.fleet.group);
  }

  _stepTrains(dt) {
    for (const t of this.trains) {
      const line = this.lrt[t.line];
      const L = line.path.length;
      if (t.wait > 0) { t.wait -= dt; continue; }
      if (t.dwell > 0) {
        t.dwell -= dt;
        const since = DWELL - t.dwell;
        t.door = clamp(Math.min((since - DOOR_LEAD) / DOOR_OPEN, (t.dwell - DOOR_LEAD) / DOOR_OPEN), 0, 1);
        if (t.dwell <= 0) { t.stop++; t.door = 0; }
        continue;
      }
      const st = line.stops[t.stop];
      let vLim = VMAX;
      if (st && st.s > t.s) {
        const d = st.s - t.s;
        vLim = Math.min(VMAX, Math.sqrt(2 * DEC * d) + 0.25);
      }
      t.v = Math.min(t.v + ACC * dt, vLim);
      t.s += t.v * dt;
      if (st && st.s - t.s < 0.08 && t.stop >= 0) {
        t.s = st.s;
        t.v = 0;
        t.dwell = DWELL;
        t.side = st.side;
        continue;
      }
      if (t.s > L + TRAIN_LEN + 6) {
        t.s = -4;
        t.v = VMAX;
        t.stop = 0;
        t.wait = 6 + this.rnd() * 14;
      }
    }
  }

  /** Make a train arrive at the named station `eta` seconds from now. Returns the train index. */
  cueTrain(nameLike, eta, lineIdx = 0) {
    const line = this.lrt[lineIdx];
    if (!line) return -1;
    const si = line.stops.findIndex((s) => s.name.includes(nameLike));
    if (si < 0) return -1;
    const sStop = line.stops[si].s;
    let bestD = 5, bestErr = 1e9;
    for (let D = 2; D < Math.min(sStop + 3, 420); D += 1) {
      let s = 0, v = Math.min(VMAX, Math.sqrt(2 * DEC * D)), T = 0;
      while (D - s > 0.08 && T < 120) {
        v = Math.min(v + ACC / 60, Math.min(VMAX, Math.sqrt(2 * DEC * (D - s)) + 0.25));
        s += v / 60;
        T += 1 / 60;
      }
      const err = Math.abs(T - eta);
      if (err < bestErr) { bestErr = err; bestD = D; }
    }
    const idx = this.trains.findIndex((t) => t.line === lineIdx);
    const t = this.trains[idx];
    Object.assign(t, { s: sStop - bestD, v: Math.min(VMAX, Math.sqrt(2 * DEC * bestD)), dwell: 0, wait: 0, door: 0, stop: si });
    // keep its sibling well clear
    for (const o of this.trains) if (o !== t && o.line === lineIdx) Object.assign(o, { s: -4, v: VMAX, dwell: 0, door: 0, stop: 0, wait: 40 });
    return idx;
  }

  trainPose(i, out = {}) {
    const t = this.trains[i];
    const p = this.lrt[t.line].path;
    p.at(clamp(t.s - TRAIN_LEN / 2, 0, p.length), o4);
    out.x = o4[0]; out.z = o4[1]; out.dx = o4[2]; out.dz = o4[3]; out.v = t.v;
    return out;
  }

  _drawTrains() {
    for (const t of this.trains) {
      const path = this.lrt[t.line].path;
      let back = 0;
      for (let k = 0; k < MODULES.length; k++) {
        const len = MODULES[k];
        const sc_ = t.s - back - len / 2;
        back += len;
        const mod = t.model.modules[k];
        mod.visible = !(t.wait > 0 || sc_ < -len || sc_ > path.length + len);
        if (!mod.visible) continue;
        // extrapolate straight past either end so the train slides off the board
        const cl = clamp(sc_, 0, path.length);
        path.at(cl, o4);
        mod.position.set(o4[0] + o4[2] * (sc_ - cl), RAIL_Y, o4[1] + o4[3] * (sc_ - cl));
        mod.rotation.y = Math.atan2(o4[2], o4[3]);
      }
      t.model.setDoors(t.side, t.door);
    }
    this.fleet.update();
  }

  // ================================================================ road traffic (closed-form, loops along each road)
  _initTraffic() {
    const rnd = this.rnd;
    const lanes = [];
    for (const d of this.data.drive) {
      const pts = unflat(d.p);
      const ring = d.n === 'Ring Road';
      const speed = ring ? 7.5 : d.n.includes('Phillip') || d.n.includes('Seagram') ? 9 : 12.5;
      const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 2;
      if (d.oneway) lanes.push({ path: new Path(pts), off: 0, speed, ring, closed });
      else {
        lanes.push({ path: new Path(pts), off: 1.8, speed, ring, closed });
        lanes.push({ path: new Path(pts.slice().reverse()), off: 1.8, speed, ring, closed });
      }
    }
    this.cars = [];
    this.buses = [];
    for (const lane of lanes) {
      const n = Math.max(1, Math.round(lane.path.length / (lane.ring ? 150 : 62)));
      for (let i = 0; i < n; i++) {
        const s0 = ((i + rnd() * 0.6) / n) * lane.path.length;
        this.cars.push({ lane, s0, col: Math.floor(rnd() * 8) });
      }
      if (lane.ring) for (let i = 0; i < 2; i++) this.buses.push({ lane, s0: ((i + 0.37) / 2) * lane.path.length });
    }
    const clip = this.clip;
    const carG = carGeometries(), busG = busGeometries();
    this.carBody = new THREE.InstancedMesh(carG.paint, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4, clippingPlanes: clip }), this.cars.length);
    this.carCab = new THREE.InstancedMesh(carG.dark, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4, clippingPlanes: clip }), this.cars.length);
    const palette = ['#d9dde2', '#2a2d33', '#8d949c', '#f2f2ee', '#3c5a8a', '#8a2f2f', '#56606b', '#c9c2b2'];
    const col = new THREE.Color();
    this.cars.forEach((c, i) => this.carBody.setColorAt(i, col.set(palette[c.col])));
    const nV = this.cars.length + this.buses.length;
    this.vHead = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), this.headMat, nV);
    this.vTail = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.14, 0.1), this.tailMat, nV);
    // Project twin pools along each vehicle's heading with one shared instanced draw.
    const beam=canvasTex(128,256,(ctx,w,h)=>{
      for(const x of [49,79]){
        ctx.save();ctx.translate(x,74);ctx.scale(.26,1);
        const spot=ctx.createRadialGradient(0,0,0,0,0,152);
        spot.addColorStop(0,'#f9f6e4cd');spot.addColorStop(1,'#c5dfff00');
        ctx.fillStyle=spot;ctx.fillRect(-152,-152,304,304);ctx.restore()
      }
    });
    this.pools=new THREE.InstancedMesh(new THREE.PlaneGeometry(8,14).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:beam,depthWrite:false,blending:THREE.AdditiveBlending,transparent:true,clippingPlanes:clip}),nV);
    this.pools.frustumCulled=false;this.group.add(this.pools);
    // GRT-style bus: white, blue band
    this.busBody = new THREE.InstancedMesh(busG.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, clippingPlanes: clip }), this.buses.length);
    this.busWin = new THREE.InstancedMesh(busG.glass, this.trainWinMat, this.buses.length);
    this.carBody.castShadow = this.busBody.castShadow = true;
    for (const im of [this.carBody, this.carCab, this.vHead, this.vTail, this.busBody, this.busWin]) {
      im.frustumCulled = false;
      this.group.add(im);
    }
  }

  _vehiclePose(v, out) {
    const L = v.lane.path.length;
    const s = (((v.s0 + v.lane.speed * this.time) % L) + L) % L;
    v.lane.path.at(s, o4);
    out.dx = o4[2]; out.dz = o4[3];
    // right-hand side of the direction of travel
    out.x = o4[0] - o4[3] * v.lane.off;
    out.z = o4[1] + o4[2] * v.lane.off;
    return out;
  }

  busPose(i, out = {}) {
    return this._vehiclePose(this.buses[i % this.buses.length], out);
  }

  _drawTraffic() {
    const p = {};
    const one = sc.set(1, 1, 1);
    const draw = (v, i, body, cab, half, lampY, lampIdx) => {
      this._vehiclePose(v, p);
      q.setFromAxisAngle(UP, Math.atan2(p.dx, p.dz));
      ps.set(p.x, 0, p.z);
      m4.compose(ps, q, one);
      body.setMatrixAt(i, m4);
      if (cab) cab.setMatrixAt(i, m4);
      ps.set(p.x + p.dx * half, lampY, p.z + p.dz * half);
      m4.compose(ps, q, one);
      this.vHead.setMatrixAt(lampIdx, m4);
      ps.set(p.x+p.dx*(half+5),.096,p.z+p.dz*(half+5));
      this.pools.setMatrixAt(lampIdx,m4.compose(ps,q,one));
      ps.set(p.x - p.dx * half, lampY, p.z - p.dz * half);
      m4.compose(ps, q, one);
      this.vTail.setMatrixAt(lampIdx, m4);
    };
    this.cars.forEach((c, i) => draw(c, i, this.carBody, this.carCab, 2.2, 0.72, i));
    this.buses.forEach((b, i) => {
      draw(b, i, this.busBody, null, 6.0, 0.9, this.cars.length + i);
      this.busWin.setMatrixAt(i, this.busBody.getMatrixAt(i, m4) || m4);
    });
    for (const im of [this.carBody, this.carCab, this.vHead, this.vTail, this.busBody, this.busWin,this.pools]) im.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ pedestrians on the real footpath network
  _initWalkers() {
    const { nodes, edges } = this.data.walk;
    const n = nodes.length / 2;
    const adj = Array.from({ length: n }, () => []);
    for (let i = 0; i < edges.length; i += 2) {
      adj[edges[i]].push(edges[i + 1]);
      adj[edges[i + 1]].push(edges[i]);
    }
    this.walkNodes = nodes;
    this.walkAdj = adj;
    const usable = [], core = [];
    for (let i = 0; i < n; i++) {
      if (!adj[i].length) continue;
      usable.push(i);
      if (this.world.inCampus(nodes[i * 2], nodes[i * 2 + 1]) && Math.hypot(nodes[i * 2] - 120, nodes[i * 2 + 1]) < 620) core.push(i);
    }
    this.walkUsable = usable;
    this.walkCore = core.length ? core : usable;
    this.MAX_WALKERS = 1600;
    this.walkers = [];
    this.walkerCount = 0;
    this.people = new People(this.MAX_WALKERS, this.glow, this.clip);
    this.group.add(this.people.mesh);
    this.setWalkerCount(700);
  }

  _spawnWalker() {
    const rnd = this.rnd;
    const pool = rnd() < 0.82 ? this.walkCore : this.walkUsable;
    const a = pool[Math.floor(rnd() * pool.length)];
    const nb = this.walkAdj[a];
    const b = nb[Math.floor(rnd() * nb.length)];
    return { a, b, t: rnd(), speed: 1.05 + rnd() * 0.75, off: (rnd() - 0.5) * 1.3, ph: rnd() * 6.28, scale: 1.02 + rnd() * 0.14 };
  }

  setWalkerCount(n) {
    n = Math.max(0, Math.min(this.MAX_WALKERS, Math.round(n)));
    while (this.walkers.length < n) {
      this.people.dress(this.walkers.length, this.rnd);
      this.walkers.push(this._spawnWalker());
    }
    this.walkerCount = n;
    this.people.mesh.count = n;
  }

  _stepWalkers(dt) {
    const N = this.walkNodes, adj = this.walkAdj;
    for (let i = 0; i < this.walkerCount; i++) {
      const w = this.walkers[i];
      const ax = N[w.a * 2], az = N[w.a * 2 + 1], bx = N[w.b * 2], bz = N[w.b * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az) || 0.01;
      w.t += (w.speed * dt) / len;
      if (w.t >= 1) {
        const nb = adj[w.b];
        let next = w.a;
        if (nb.length > 1) {
          do next = nb[Math.floor(this.rnd() * nb.length)]; while (next === w.a);
        }
        w.a = w.b;
        w.b = next;
        w.t = 0;
      }
    }
  }

  /** Where background walker i is standing (same maths as _drawWalkers). */
  walkerAt(i, out) {
    const N = this.walkNodes, w = this.walkers[i];
    const ax = N[w.a * 2], az = N[w.a * 2 + 1], bx = N[w.b * 2], bz = N[w.b * 2 + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    out.x = ax + dx * w.t - (dz / len) * w.off;
    out.z = az + dz * w.t + (dx / len) * w.off;
    return out;
  }

  _drawWalkers() {
    const N = this.walkNodes;
    for (let i = 0; i < this.walkerCount; i++) {
      const w = this.walkers[i];
      const ax = N[w.a * 2], az = N[w.a * 2 + 1], bx = N[w.b * 2], bz = N[w.b * 2 + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
      const x = ax + dx * w.t - (dz / len) * w.off, z = az + dz * w.t + (dx / len) * w.off;
      const ph = this.time * w.speed * 4.4 + w.ph;
      this.people.put(i, x, Math.abs(Math.sin(ph)) * 0.03, z, Math.atan2(dx, dz), ph, 0.55, 0, w.scale);
    }
    this.people.commit();
  }

  // ================================================================ Canada geese
  _initGeese() {
    const rnd = this.rnd;
    this.MAX_GEESE = 500;
    this.geese = [];
    const body = paint(new THREE.SphereGeometry(1, 8, 6).scale(0.27, 0.24, 0.46).translate(0, 0.44, 0), '#8a7560');
    const breast = paint(new THREE.SphereGeometry(1, 8, 6).scale(0.2, 0.2, 0.2).translate(0, 0.42, 0.3), '#d8cfc0');
    const tail = paint(new THREE.ConeGeometry(0.13, 0.3, 5).rotateX(-Math.PI / 2).translate(0, 0.5, -0.5), '#2a2622');
    const neck = paint(new THREE.CylinderGeometry(0.055, 0.075, 0.52, 5).rotateX(0.35).translate(0, 0.8, 0.42), '#17161a');
    const head = paint(new THREE.SphereGeometry(0.1, 6, 5).translate(0, 1.06, 0.53), '#17161a');
    const cheek = paint(new THREE.SphereGeometry(0.06, 5, 4).scale(1.75, 1, 1).translate(0, 1.03, 0.52), '#f2efe8');
    const beak = paint(new THREE.ConeGeometry(0.04, 0.16, 4).rotateX(Math.PI / 2).translate(0, 1.05, 0.68), '#1b1a1c');
    const geo = mergeGeometries([body, breast, tail, neck, head, cheek, beak].map((g) => g.toNonIndexed()));
    this.gooseMesh = new THREE.InstancedMesh(geo, selfLit({ vertexColors: true, clippingPlanes: this.clip }, this.glow), this.MAX_GEESE);
    this.gooseMesh.frustumCulled = false;
    this.gooseMesh.castShadow = true;
    this.group.add(this.gooseMesh);

    // flocks hang around water and the bigger lawns on campus
    const anchors = [];
    for (const w of this.data.water) {
      const pts = unflat(w.p);
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const r = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
      if (r < 6 || Math.abs(cx) > this.H - 60 || Math.abs(cz) > this.H - 60) continue;
      anchors.push({ x: cx, z: cz, r: r + 16, n: this.world.inCampus(cx, cz) ? 12 : 6, water: pts });
    }
    const lawns = this.data.grass
      .map((g) => {
        const pts = unflat(g.p);
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        let a = 0;
        for (let i = 0; i < pts.length; i++) { const p = pts[i], qq = pts[(i + 1) % pts.length]; a += p[0] * qq[1] - qq[0] * p[1]; }
        return { cx, cz, a: Math.abs(a) / 2, pts };
      })
      .filter((g) => g.a > 1500 && this.world.inCampus(g.cx, g.cz) && Math.hypot(g.cx - 100, g.cz) < 560)
      .sort((a, b) => b.a - a.a)
      .slice(0, 9);
    for (const g of lawns) anchors.push({ x: g.cx, z: g.cz, r: Math.min(26, Math.sqrt(g.a) * 0.4), n: 7 + Math.floor(rnd() * 5) });
    this.flocks = [];
    for (const a of anchors) this.addGeese(a.x, a.z, a.n, a.r, a.water);
  }

  addGeese(x, z, n = 6, r = 12, water = null) {
    const rnd = this.rnd;
    const flock = { x, z, r, water };
    this.flocks.push(flock);
    for (let i = 0; i < n && this.geese.length < this.MAX_GEESE; i++) {
      const g = { flock, x, z, tx: x, tz: z, yaw: rnd() * 6.28, pause: rnd() * 4, speed: 0.45 + rnd() * 0.35, ph: rnd() * 6.28, scale: 0.92 + rnd() * 0.2 };
      this._gooseTarget(g);
      g.x = g.tx; g.z = g.tz;
      this._gooseTarget(g);
      this.geese.push(g);
    }
    this.gooseMesh.count = this.geese.length;
  }

  _gooseTarget(g) {
    const f = g.flock, rnd = this.rnd;
    for (let k = 0; k < 12; k++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * f.r;
      const x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
      if (Math.abs(x) > this.H - 4 || Math.abs(z) > this.H - 4) continue;
      if (this.world.inBuilding(x, z, 1)) continue;
      if (f.water && pointInPoly(x, z, f.water)) continue; // stay on the bank
      g.tx = x; g.tz = z;
      return;
    }
  }

  _stepGeese(dt) {
    for (const g of this.geese) {
      if (g.pause > 0) { g.pause -= dt; continue; }
      const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz);
      if (d < 0.3) {
        g.pause = 1.5 + this.rnd() * 7;
        this._gooseTarget(g);
        continue;
      }
      const want = Math.atan2(dx, dz);
      let diff = want - g.yaw;
      while (diff > Math.PI) diff -= 6.2832;
      while (diff < -Math.PI) diff += 6.2832;
      g.yaw += clamp(diff, -2.5 * dt, 2.5 * dt);
      g.x += Math.sin(g.yaw) * g.speed * dt;
      g.z += Math.cos(g.yaw) * g.speed * dt;
    }
  }

  _drawGeese() {
    this.geese.forEach((g, i) => {
      const moving = g.pause <= 0;
      const waddle = moving ? Math.sin(this.time * 9 + g.ph) * 0.12 : 0;
      q.setFromAxisAngle(UP, g.yaw);
      q2.setFromAxisAngle(ps.set(0, 0, 1), waddle);
      q.multiply(q2);
      // paused geese dip to graze now and then
      const graze = !moving && Math.sin(this.time * 0.9 + g.ph) > 0.55 ? 0.55 : 0;
      if (graze) { q2.setFromAxisAngle(ps.set(1, 0, 0), graze); q.multiply(q2); }
      ps.set(g.x, 0, g.z);
      sc.set(g.scale, g.scale, g.scale);
      m4.compose(ps, q, sc);
      this.gooseMesh.setMatrixAt(i, m4);
    });
    this.gooseMesh.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ a skein of geese overhead
  _initSkein() {
    const N = 11;
    this.skeinN = N;
    const wing = new THREE.BoxGeometry(1.5, 0.06, 0.5).translate(0.75, 0, 0);
    const mat = selfLit({ color: '#6f6457', clippingPlanes: null }, this.glow);
    this.wingL = new THREE.InstancedMesh(wing, mat, N);
    this.wingR = new THREE.InstancedMesh(wing, mat, N);
    this.skeinBody = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5).scale(0.22, 0.2, 0.75), selfLit({ color: '#3a3430' }, this.glow), N);
    for (const im of [this.wingL, this.wingR, this.skeinBody]) {
      im.frustumCulled = false;
      this.group.add(im);
    }
  }

  _drawSkein() {
    const R = 520, alt = 85, w = 0.028;
    const a = this.time * w + 0.8;
    const cx = 60 + Math.cos(a) * R, cz = -40 + Math.sin(a) * R * 0.8;
    const dirx = -Math.sin(a), dirz = Math.cos(a) * 0.8;
    const dl = Math.hypot(dirx, dirz);
    const fx = dirx / dl, fz = dirz / dl;
    const yaw = Math.atan2(fx, fz);
    for (let i = 0; i < this.skeinN; i++) {
      const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      const back = rank * 3.4, lat = rank * 2.6 * side;
      const x = cx - fx * back + fz * lat, z = cz - fz * back - fx * lat;
      const y = alt + Math.sin(this.time * 0.7 + i) * 0.8;
      const flap = Math.sin(this.time * 7.5 + i * 0.9) * 0.55;
      ps.set(x, y, z);
      sc.set(1.6, 1.6, 1.6);
      q.setFromAxisAngle(UP, yaw);
      m4.compose(ps, q, sc);
      this.skeinBody.setMatrixAt(i, m4);
      q2.setFromAxisAngle(sc.set(0, 0, 1), flap);
      q.multiply(q2);
      sc.set(1.6, 1.6, 1.6);
      m4.compose(ps, q, sc);
      this.wingL.setMatrixAt(i, m4);
      q.setFromAxisAngle(UP, yaw + Math.PI);
      q2.setFromAxisAngle(sc.set(0, 0, 1), flap);
      q.multiply(q2);
      sc.set(1.6, 1.6, 1.6);
      m4.compose(ps, q, sc);
      this.wingR.setMatrixAt(i, m4);
    }
    this.wingL.instanceMatrix.needsUpdate = this.wingR.instanceMatrix.needsUpdate = this.skeinBody.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ driver
  /** Advance by dt seconds in fixed 1/60 s ticks so runs are repeatable. */
  step(dt) {
    const tick = 1 / 60;
    let n = Math.max(1, Math.round(dt / tick));
    n = Math.min(n, 600);
    for (let i = 0; i < n; i++) {
      this.time += tick;
      this._stepTrains(tick);
      this._stepWalkers(tick);
      this._stepGeese(tick);
      for (const sys of this.systems) sys.step(tick);
    }
  }

  update() {
    this._drawTrains();
    this._drawTraffic();
    this._drawWalkers();
    this._drawGeese();
    this._drawSkein();
    for (const sys of this.systems) sys.update();
  }

  setNight(n) {
    this.night = n;this.pools.material.opacity=.79*n*n;
    this.glow.value = 0.1 + 0.5 * n;
    this.cabin.value = 0.3 + 1.15 * n;
    this.fleet.mats.lights.color.setRGB(0.95 + 1.1 * n, 0.92 + 0.85 * n, 0.85 + 0.35 * n);
    this.trainWinMat.color.set('#1b2530').lerp(new THREE.Color(0.6, 0.52, 0.38), n);
    this.headMat.color.set('#c8ccd0').lerp(new THREE.Color(3.2, 3.0, 2.5), n);
    this.tailMat.color.set('#7a1a14').lerp(new THREE.Color(3.0, 0.25, 0.15), n);
  }

  get counts() {
    return { walkers: this.walkerCount, geese: this.geese.length, trains: this.trains.length, cars: this.cars.length, buses: this.buses.length };
  }
}

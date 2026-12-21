import {finalsPlaza} from './detail/grounds.js';
import { lanterns } from './detail/night.js';
import * as THREE from 'three';
import { GeoBuilder, fillPolygon, ribbon, unflat, pointInPoly, mulberry32, makeLabelTexture, Path } from './util.js';
import { grain, carGeometries, treeGeometries } from './detail/props.js';

const C = (hex) => new THREE.Color(hex);

function flatLayer(gb, order, opts = {}) {
  const mat = grain(new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false, ...opts }), 0.8, order < 3 ? .36 : .14);
  const m = new THREE.Mesh(gb.build(), mat);
  m.renderOrder = order - 100;
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

function bboxOf(pts) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
  }
  return { x0, x1, z0, z1 };
}

/** Longest edge direction of a polygon, as a unit vector. */
function mainAxis(pts) {
  let best = 0, ax = [1, 0];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > best) { best = l; ax = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }
  }
  return ax;
}

export function buildWorld(data, scene) {
  const H = data.meta.half;
  const rnd = mulberry32(519);
  const group = new THREE.Group();
  scene.add(group);
  const night = { lampGlow: null, lampBulbs: null, emissives: [] };

  // ------------------------------------------------------------ plinth
  const plinthH = 34;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(H * 2 + 14, plinthH, H * 2 + 14),
    [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i === 2 ? '#1c222c' : '#11141b', roughness: 0.7, metalness: 0.1 })),
  );
  slab.position.y = -plinthH / 2 - 0.9;
  slab.receiveShadow = true;
  group.add(slab);
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(H * 2 + 14.6, 1.2, H * 2 + 14.6),
    new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.35, metalness: 0.8, emissive: '#5a3d10', emissiveIntensity: 0.5 }),
  );
  trim.position.y = -0.62;
  group.add(trim);

  // engraved title on the south face
  {
    const cv = document.createElement('canvas');
    cv.width = 2048; cv.height = 96;
    const g = cv.getContext('2d');
    g.fillStyle = '#11141b';
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#d8b56a';
    g.font = '600 46px "Helvetica Neue","PingFang SC",Arial,sans-serif';
    g.textBaseline = 'middle';
    g.fillText('WatLife  ·  UNIVERSITY OF WATERLOO', 40, 50);
    g.textAlign = 'right';
    g.font = '400 30px "Helvetica Neue","PingFang SC",Arial,sans-serif';
    g.fillStyle = 'rgba(216,181,106,0.7)';
    g.fillText('43.4708°N 80.5445°W  ·  © OpenStreetMap contributors', cv.width - 40, 52);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(H * 2 + 14, (H * 2 + 14) * (96 / 2048)),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    plate.position.set(0, -plinthH * 0.45, H + 7.05);
    group.add(plate);
  }

  // table under the model
  const table = new THREE.Mesh(
    new THREE.CircleGeometry(9000, 64),
    new THREE.MeshStandardMaterial({ color: '#0a0c11', roughness: 0.55, metalness: 0.2 }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -plinthH - 0.05;
  table.receiveShadow = true;
  group.add(table);

  // ------------------------------------------------------------ ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), new THREE.MeshLambertMaterial({ color: '#5d6b58' }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  ground.renderOrder = -100;
  group.add(ground);
  const snowSurfaces = [ground];

  const campusRings = data.campus.map(unflat);
  const inCampus = (x, z) => campusRings.some((r) => pointInPoly(x, z, r));

  // campus tint
  {
    const gb = new GeoBuilder();
    for (const ring of campusRings) fillPolygon(gb, ring.map((p) => [Math.max(-H, Math.min(H, p[0])), Math.max(-H, Math.min(H, p[1]))]), [], 0.01, C('#445548'));
    const campus = flatLayer(gb, 1);
    snowSurfaces.push(campus);
    group.add(campus);
  }
  // grass / woods / pitches
  {
    const gb = new GeoBuilder();
    for (const a of data.grass) fillPolygon(gb, unflat(a.p), a.holes.map(unflat), 0.02, C('#516a4a').offsetHSL(0, 0, (rnd() - 0.5) * 0.04));
    for (const a of data.wood) fillPolygon(gb, unflat(a.p), a.holes.map(unflat), 0.02, C('#4c7a4a'));
    for (const a of data.pitch) fillPolygon(gb, unflat(a.p), a.holes.map(unflat), 0.02, C(a.sport === 'tennis' ? '#4f86a6' : a.sport === 'basketball' ? '#b07a55' : '#7fb565'));
    const lawn = flatLayer(gb, 2);
    snowSurfaces.push(lawn);
    group.add(lawn);
  }
  // parking lots
  {
    const gb = new GeoBuilder();
    for (const a of data.parking) fillPolygon(gb, unflat(a.p), a.holes.map(unflat), 0.02, C('#565a62'));
    group.add(flatLayer(gb, 3));
  }
  // water
  {
    const gb = new GeoBuilder();
    for (const a of data.water) fillPolygon(gb, unflat(a.p), a.holes.map(unflat), 0.03, C('#1c455c'));
    for (const s of data.streams) ribbon(gb, unflat(s.p), s.n ? 5 : 2.6, 0.03, C('#1c455c'));
    const m = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.55, depthTest: false, depthWrite: false, emissive: '#0b2a44', emissiveIntensity: 0.6 }));
    m.renderOrder = 4 - 100;
    m.frustumCulled = false;
    grain(m.material,2.2,.53);group.add(m);
  }
  // roads: draw wide -> narrow so junctions stay tidy
  {
    const order = { service: 5, minor: 6, major: 7, plaza: 8, path: 9 };
    const colour = { service: '#4b4f57', minor: '#454952', major: '#3d414a', plaza: '#b9b0a0', path: '#c9bfa9' };
    const layers = {};
    for (const k of Object.keys(order)) layers[k] = new GeoBuilder();
    for (const pl of data.plazas) fillPolygon(layers.plaza, unflat(pl.p), pl.holes.map(unflat), 0.03, C(colour.plaza));
    for (const r of data.roads) ribbon(layers[r.k], unflat(r.p), r.w, 0.03, C(colour[r.k]));
    // centre line on major roads
    const marks = new GeoBuilder();
    for (const r of data.roads) if (r.k === 'major') ribbon(marks, unflat(r.p), 0.35, 0.03, C('#d9c25a'));
    for (const k of Object.keys(order)) group.add(flatLayer(layers[k], order[k]));
    group.add(flatLayer(marks, 10));
  }
  // rails
  {
    const bed = new GeoBuilder(), rail = new GeoBuilder();
    for (const r of data.rails) {
      const pts = unflat(r.p);
      ribbon(bed, pts, 3.3, 0.03, C(r.k === 'lrt' ? '#6b655c' : '#5c574f'));
      ribbon(rail, pts, 0.16, 0.03, C('#cfd3d8'), {}, 0.72);
      ribbon(rail, pts, 0.16, 0.03, C('#cfd3d8'), {}, -0.72);
    }
    group.add(flatLayer(bed, 11));
    const rm = new THREE.Mesh(rail.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9, depthTest: false, depthWrite: false, emissive: '#3a4048', emissiveIntensity: 0.5 }));
    rm.renderOrder = 12 - 100;
    rm.frustumCulled = false;
    group.add(rm);
  }

  // ------------------------------------------------------------ building footprints (for placement tests)
  const cellSize = 40;
  const grid = new Map();
  const footprints = [];
  data.buildings.forEach((b) => {
    if (b.k === 'part' && b.parent >= 0) return;
    const pts = unflat(b.p);
    const bb = bboxOf(pts);
    const fp = { pts, bb };
    footprints.push(fp);
    for (let gx = Math.floor(bb.x0 / cellSize); gx <= Math.floor(bb.x1 / cellSize); gx++)
      for (let gz = Math.floor(bb.z0 / cellSize); gz <= Math.floor(bb.z1 / cellSize); gz++) {
        const key = gx + ',' + gz;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(fp);
      }
  });
  const inBuilding = (x, z, pad = 0) => {
    const list = grid.get(Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize));
    if (!list) return false;
    for (const fp of list) {
      if (x < fp.bb.x0 - pad || x > fp.bb.x1 + pad || z < fp.bb.z0 - pad || z > fp.bb.z1 + pad) continue;
      if (pointInPoly(x, z, fp.pts)) return true;
    }
    return false;
  };

  // ------------------------------------------------------------ trees
  {
    const spots = [];
    for (let i = 0; i < data.trees.length; i += 2) spots.push([data.trees[i], data.trees[i + 1], 1]);
    for (const a of data.wood) {
      const pts = unflat(a.p), bb = bboxOf(pts);
      const n = Math.min(260, Math.floor(((bb.x1 - bb.x0) * (bb.z1 - bb.z0)) / 70));
      for (let i = 0; i < n; i++) {
        const x = bb.x0 + rnd() * (bb.x1 - bb.x0), z = bb.z0 + rnd() * (bb.z1 - bb.z0);
        if (pointInPoly(x, z, pts) && !inBuilding(x, z, 2)) spots.push([x, z, 1.15]);
      }
    }
    // a light scatter over lawns so the campus does not look bare
    for (const a of data.grass) {
      const pts = unflat(a.p), bb = bboxOf(pts);
      const n = Math.min(18, Math.floor(((bb.x1 - bb.x0) * (bb.z1 - bb.z0)) / 900));
      for (let i = 0; i < n; i++) {
        const x = bb.x0 + rnd() * (bb.x1 - bb.x0), z = bb.z0 + rnd() * (bb.z1 - bb.z0);
        if (pointInPoly(x, z, pts) && !inBuilding(x, z, 3)) spots.push([x, z, 0.9]);
      }
    }
    const trunkG = new THREE.CylinderGeometry(0.28, 0.4, 3.2, 5);
    trunkG.translate(0, 1.6, 0);
    const { crown: crownG, cone: coneG } = treeGeometries();
    const trunkM = new THREE.MeshLambertMaterial({ color: '#5a4636' });
    const leafM = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const isCone = spots.map(() => rnd() < 0.2);
    const nCone = isCone.filter(Boolean).length;
    const trunks = new THREE.InstancedMesh(trunkG, trunkM, spots.length);
    const crowns = new THREE.InstancedMesh(crownG, leafM, spots.length - nCone);
    const cones = new THREE.InstancedMesh(coneG, leafM, nCone);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    const col = new THREE.Color();
    let ci = 0, ki = 0;
    spots.forEach((s, i) => {
      const k = (0.7 + rnd() * 0.65) * s[2];
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() * 6.28);
      ps.set(s[0], 0, s[1]);
      sc.set(k, k * (0.9 + rnd() * 0.3), k);
      m4.compose(ps, q, sc);
      trunks.setMatrixAt(i, m4);
      if (isCone[i]) {
        col.setHSL(0.36 + rnd() * 0.04, 0.34, 0.2 + rnd() * 0.06);
        cones.setMatrixAt(ki, m4);
        cones.setColorAt(ki++, col);
      } else {
        col.setHSL(0.27 + rnd() * 0.08, 0.38 + rnd() * 0.12, 0.27 + rnd() * 0.1);
        crowns.setMatrixAt(ci, m4);
        crowns.setColorAt(ci++, col);
      }
    });
    crowns.userData.horizon='crowns';
    trunks.name='trunks';crowns.name='crowns';cones.name='cones';
    snowSurfaces.push(crowns, cones);
    for (const im of [trunks, crowns, cones]) {
      im.castShadow = true;
      im.receiveShadow = true;
      group.add(im);
    }
  }

  // ------------------------------------------------------------ street lamps
  {
    const spots = [];
    for (let i = 0; i < data.lamps.length; i += 2) spots.push([data.lamps[i], data.lamps[i + 1]]);
    const near = (x, z, d) => spots.some((s) => (s[0] - x) ** 2 + (s[1] - z) ** 2 < d * d);
    // roads OSM has no lamps for: decorative lamps every ~42 m
    for (const r of data.roads) {
      if (r.k !== 'major' && r.k !== 'minor') continue;
      const path = new Path(unflat(r.p));
      const o = [0, 0, 0, 0];
      let side = 1;
      for (let s = 12; s < path.length - 6; s += 42) {
        path.at(s, o);
        const x = o[0] - o[3] * (r.w / 2 + 1.5) * side, z = o[1] + o[2] * (r.w / 2 + 1.5) * side;
        side = -side;
        if (Math.abs(x) > H - 3 || Math.abs(z) > H - 3 || near(x, z, 26) || inBuilding(x, z, 1)) continue;
        spots.push([x, z]);
      }
    }
    // Path lights in the pedestrian core, spaced from mapped street lights.
    for(const r of data.roads)if(r.k==='path'&&r.p.length>=4){
      const path=new Path(unflat(r.p)),o=[];
      for(let d=9;d<path.length;d+=24){
        path.at(d,o);
        const x=o[0]-o[3]*(r.w*.5+.48),z=o[1]+o[2]*(r.w*.5+.48);
        if(Math.hypot(x-48,z+96)>358||near(x,z,17)||inBuilding(x,z,1))continue;
        spots.push([x,z])
      }
    }
    const poleG = new THREE.CylinderGeometry(0.09, 0.13, 6.2, 5);
    poleG.translate(0, 3.1, 0);
    const bulbG = new THREE.CylinderGeometry(0.3, 0.2, 0.34, 8);
    bulbG.translate(0, 6.28, 0);
    const poles = new THREE.InstancedMesh(poleG, new THREE.MeshLambertMaterial({ color: '#2c3038' }), spots.length);
    const bulbM = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
    const bulbs = new THREE.InstancedMesh(bulbG, bulbM, spots.length);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,167,77,0.91)');
    gr.addColorStop(0.3, 'rgba(255,147,49,0.42)');
    gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const poolG = new THREE.PlaneGeometry(24, 24);
    poolG.rotateX(-Math.PI / 2);
    const poolM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, opacity: 0.5 });
    const pools = new THREE.InstancedMesh(poolG, poolM, spots.length);
    pools.renderOrder = 20;
    const m4 = new THREE.Matrix4();
    spots.forEach((s, i) => {
      m4.makeTranslation(s[0], 0, s[1]);
      poles.setMatrixAt(i, m4);
      bulbs.setMatrixAt(i, m4);
      m4.makeTranslation(s[0], 0.115, s[1]);
      const tint=.64+.33*(.5+.5*Math.cos(i*5.478));
      m4.scale(new THREE.Vector3(.94*tint,1,.75+tint*.37));
      pools.setMatrixAt(i, m4);
      pools.setColorAt(i,new THREE.Color(tint,tint*(i%5===0?.86:.64),tint*(i%5===0?1.04:.49)));
    });
    pools.frustumCulled = false;
    pools.name='lamp-pools';
    group.add(poles, bulbs, pools);
    night.halo=lanterns(spots,group);
    night.lampGlow = poolM;
    night.lampBulbs = bulbM;
  }

  // ------------------------------------------------------------ parked cars
  {
    const cars = [];
    for (const a of data.parking) {
      const pts = unflat(a.p);
      if (pts.length < 4) continue;
      const bb = bboxOf(pts), ax = mainAxis(pts);
      const px = -ax[1], pz = ax[0];
      const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2;
      const R = Math.hypot(bb.x1 - bb.x0, bb.z1 - bb.z0) / 2;
      // rows of bays: 2 x 5.2 m bays back to back, 6.5 m aisle
      for (let v = -R; v < R; v += 16.9) {
        for (const off of [0, 5.3]) {
          for (let u = -R; u < R; u += 2.75) {
            if (rnd() > 0.5) continue;
            const x = cx + ax[0] * u + px * (v + off), z = cz + ax[1] * u + pz * (v + off);
            if (!pointInPoly(x, z, pts)) continue;
            const e = 2.6;
            if (!pointInPoly(x + px * e, z + pz * e, pts) || !pointInPoly(x - px * e, z - pz * e, pts)) continue;
            if(finalsPlaza(x,z))continue;
            cars.push([x, z, Math.atan2(px, pz) + (off ? Math.PI : 0)]);
          }
        }
      }
    }
    const n = Math.min(cars.length, 2600);
    const carG = carGeometries();
    const body = new THREE.InstancedMesh(carG.paint, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4 }), n);
    const cab = new THREE.InstancedMesh(carG.dark, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4 }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), col = new THREE.Color();
    const palette = ['#d9dde2', '#2a2d33', '#8d949c', '#f2f2ee', '#3c5a8a', '#8a2f2f', '#56606b', '#c9c2b2'];
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, c[2]);
      ps.set(c[0], 0, c[1]);
      m4.compose(ps, q, one);
      body.setMatrixAt(i, m4);
      cab.setMatrixAt(i, m4);
      body.setColorAt(i, col.set(palette[Math.floor(rnd() * palette.length)]));
    }
    body.castShadow = cab.castShadow = true;
    body.receiveShadow = true;
    cab.userData.horizon='cab';
    group.add(body, cab);
  }

  // ------------------------------------------------------------ transit platforms + canopies
  const labelAnchors = [];
  {
    const gb = new GeoBuilder();
    const glow = new GeoBuilder();
    const slabC = C('#b9b6ae'), edgeC = C('#e8c23a'), roofC = C('#39424f'), postC = C('#2b3038');
    const box = (g, cx, y0, cz, ax, hl, hw, h, col) => {
      const px = -ax[1], pz = ax[0];
      const cs = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, v]) => [cx + ax[0] * u + px * v, cz + ax[1] * u + pz * v]);
      for (let s = 0; s < 4; s++) {
        const p = cs[s], q = cs[(s + 1) % 4];
        const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
        const nx = dz / l, nz = -dx / l;
        const a = g.vert(p[0], y0, p[1], nx, 0, nz, col, {}), b = g.vert(q[0], y0, q[1], nx, 0, nz, col, {});
        const c = g.vert(q[0], y0 + h, q[1], nx, 0, nz, col, {}), d = g.vert(p[0], y0 + h, p[1], nx, 0, nz, col, {});
        g.tri(a, b, c);
        g.tri(a, c, d);
      }
      fillPolygon(g, cs, [], y0 + h, col);
      return cs;
    };
    for (const pf of data.platforms) {
      const pts = unflat(pf.p);
      if (pts.length < 3 || pf.rail) continue; // the rail platform is modelled in detail/station.js
      const bb = bboxOf(pts);
      const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2;
      // extruded slab
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k], q = pts[(k + 1) % pts.length];
        const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
        const a = gb.vert(p[0], 0, p[1], dz / l, 0, -dx / l, slabC, {}), b = gb.vert(q[0], 0, q[1], dz / l, 0, -dx / l, slabC, {});
        const c = gb.vert(q[0], 0.42, q[1], dz / l, 0, -dx / l, slabC, {}), d = gb.vert(p[0], 0.42, p[1], dz / l, 0, -dx / l, slabC, {});
        gb.tri(a, b, c);
        gb.tri(a, c, d);
      }
      fillPolygon(gb, pts, [], 0.42, pf.rail ? slabC : C('#a9a69f'));
      if (!pf.rail) continue;
      const ax = mainAxis(pts);
      let len = 0;
      for (const p of pts) len = Math.max(len, Math.abs((p[0] - cx) * ax[0] + (p[1] - cz) * ax[1]));
      let wid = 0;
      for (const p of pts) wid = Math.max(wid, Math.abs((p[0] - cx) * -ax[1] + (p[1] - cz) * ax[0]));
      box(gb, cx, 0.42, cz, ax, len * 0.98, wid * 0.98, 0.03, edgeC);
      box(gb, cx, 0.45, cz, ax, len * 0.98, Math.max(0.2, wid - 0.45), 0.02, slabC);
      // canopy
      const cl = len * 0.55;
      box(gb, cx, 3.5, cz, ax, cl, Math.max(1.1, wid * 0.8), 0.22, roofC);
      box(glow, cx, 3.44, cz, ax, cl * 0.96, 0.22, 0.06, C('#fff1cf'));
      for (let u = -cl * 0.9; u <= cl * 0.9 + 0.1; u += Math.max(4, (cl * 1.8) / 5)) box(gb, cx + ax[0] * u, 0.42, cz + ax[1] * u, ax, 0.12, 0.12, 3.1, postC);
    }
    const m = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true });
    group.add(new THREE.Mesh(glow.build(), gm));
    night.emissives.push(gm);
    for (const s of data.stations) labelAnchors.push({ key: 'station:' + s.n, text: 'ION', sub: s.n, x: s.x, z: s.z, y: 14, tier: 1, kind: 'transit' });
  }

  // ------------------------------------------------------------ overhead line masts along the LRT
  {
    const paths = data.lrtPaths.map((p) => new Path(unflat(p)));
    const mastG = new THREE.CylinderGeometry(0.11, 0.14, 6.6, 5);
    mastG.translate(0, 3.3, 0);
    const armG = new THREE.BoxGeometry(0.1, 0.1, 2.9);
    armG.translate(0, 6.1, -1.45);
    const spots = [];
    const o = [0, 0, 0, 0];
    paths.forEach((path, pi) => {
      const other = paths[1 - pi];
      for (let s = 10; s < path.length; s += 38) {
        path.at(s, o);
        let side = 1;
        if (other) {
          const pr = other.project(o[0], o[1]);
          const oo = other.at(pr.s, [0, 0, 0, 0]);
          // put the mast on the side away from the other track
          side = (oo[0] - o[0]) * -o[3] + (oo[1] - o[1]) * o[2] > 0 ? -1 : 1;
        }
        const x = o[0] - o[3] * 2.9 * side, z = o[1] + o[2] * 2.9 * side;
        if (Math.abs(x) > H - 2 || Math.abs(z) > H - 2) continue;
        spots.push([x, z, Math.atan2(-o[3] * side, o[2] * side) + Math.PI]);
      }
    });
    const mat = new THREE.MeshLambertMaterial({ color: '#3a3f47' });
    const masts = new THREE.InstancedMesh(mastG, mat, spots.length);
    const arms = new THREE.InstancedMesh(armG, mat, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3();
    spots.forEach((s, i) => {
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, s[2]);
      ps.set(s[0], 0, s[1]);
      m4.compose(ps, q, one);
      masts.setMatrixAt(i, m4);
      arms.setMatrixAt(i, m4);
    });
    group.add(masts, arms);
    // contact wires
    const pos = [];
    for (const path of paths) for (let i = 0; i < path.pts.length - 1; i++) pos.push(path.pts[i][0], 5.9, path.pts[i][1], path.pts[i + 1][0], 5.9, path.pts[i + 1][1]);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#7d8590', transparent: true, opacity: 0.7 })));
  }

  // ------------------------------------------------------------ bus stop shelters
  {
    const g1 = new THREE.BoxGeometry(3.6, 0.12, 1.5);
    g1.translate(0, 2.5, 0);
    const g2 = new THREE.BoxGeometry(3.4, 2.3, 0.08);
    g2.translate(0, 1.25, -0.7);
    const roof = new THREE.InstancedMesh(g1, new THREE.MeshLambertMaterial({ color: '#2f6fb3' }), data.busStops.length);
    const back = new THREE.InstancedMesh(g2, new THREE.MeshStandardMaterial({ color: '#9fc4dd', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 }), data.busStops.length);
    const m4 = new THREE.Matrix4();
    data.busStops.forEach((s, i) => {
      m4.makeRotationY(rnd() * Math.PI);
      if (Math.hypot(s.x - 250, s.z + 265) < 275) m4.makeScale(0, 0, 0); // the loop by the ION stop is modelled in detail/terminal.js
      m4.setPosition(s.x, 0, s.z);
      roof.setMatrixAt(i, m4);
      back.setMatrixAt(i, m4);
    });
    group.add(roof, back);
  }

  return { group, ground, snowSurfaces, night, inCampus, inBuilding, labelAnchors, plinthH };
}

// ------------------------------------------------------------------ labels
const TIER1 = { DC: 'DC', MC: 'MC', LIB: 'DP', QNC: 'QNC', SLC: 'SLC', PAC: 'PAC', E5: 'E5', PSE: 'E7', STC: 'STC', V1: 'V1', REV: 'REV', TC: 'TC', HH: 'HH', NH: 'NH', EIT: 'EIT' };
const TIER1_NAME = { 'Mathematics 3': 'M3', 'Claudette Millar Hall': 'CMH' };

export function buildLabels(roots, anchors, scene) {
  const group = new THREE.Group();
  group.renderOrder = 900;
  scene.add(group);
  const items = [];
  const add = (text, sub, x, y, z, tier, kind, key) => {
    const { tex, w, h } = makeLabelTexture(text, sub, kind === 'transit' ? { fg: '#bfe3ff', stroke: 'rgba(120,190,255,0.6)' } : {});
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true });
    const sp = new THREE.Sprite(mat);
    const k = kind === 'transit' ? 0.00034 : tier === 1 ? 0.00036 : 0.00027;
    sp.scale.set(w * k, h * k, 1);
    sp.center.set(0.5, 0);
    sp.position.set(x, y, z);
    sp.renderOrder = 900;
    group.add(sp);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([x, y - 0.5, z, x, Math.max(0, y - 16), z], 3));
    const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: kind === 'transit' ? '#8fc8ff' : '#ffd98a', transparent: true, opacity: 0.6, depthTest: false }));
    line.renderOrder = 899;
    group.add(line);
    items.push({ sp, line, tier, key, x, y, z, base: 1 });
  };
  for (const r of roots.values()) {
    const short = TIER1[r.ref] || TIER1_NAME[r.name];
    if (short) add(short, null, r.c[0], r.h + 20, r.c[1], 1, 'b', r.ref || r.name);
    else if (r.ref && r.uw && r.area > 600) add(r.ref, null, r.c[0], r.h + 13, r.c[1], 2, 'b', r.ref);
  }
  for (const a of anchors) add(a.text, a.sub, a.x, a.y + 14, a.z, a.tier, a.kind, a.key);
  return { group, items };
}

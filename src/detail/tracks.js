import { grain } from './props.js';
import * as THREE from 'three';
import { GeoBuilder, ribbon, unflat, Path } from '../util.js';
import { RAIL_Y } from './lrv.js';

const GAUGE = 1.435;

/** Extruded rail: a little box section swept along an offset of the path. */
function rail(gb, pts, off, top, col, colSide) {
  const n = pts.length, hw = 0.035, y0 = top - 0.13;
  const base = gb.n;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    const nx = dz, nz = -dx; // left of travel
    const cx = p[0] + nx * off, cz = p[1] + nz * off;
    gb.vert(cx + nx * hw, y0, cz + nz * hw, nx, 0, nz, colSide, {});
    gb.vert(cx + nx * hw, top, cz + nz * hw, nx, 0, nz, colSide, {});
    gb.vert(cx + nx * hw, top, cz + nz * hw, 0, 1, 0, col, {});
    gb.vert(cx - nx * hw, top, cz - nz * hw, 0, 1, 0, col, {});
    gb.vert(cx - nx * hw, top, cz - nz * hw, -nx, 0, -nz, colSide, {});
    gb.vert(cx - nx * hw, y0, cz - nz * hw, -nx, 0, -nz, colSide, {});
    if (i > 0) {
      const k = base + i * 6, j = k - 6;
      for (const o of [0, 2, 4]) {
        gb.tri(j + o, j + o + 1, k + o);
        gb.tri(j + o + 1, k + o + 1, k + o);
        gb.tri(j + o, k + o, j + o + 1);
        gb.tri(j + o + 1, k + o, k + o + 1);
      }
    }
  }
}

/** Densify a polyline so offsets and sleepers follow curves smoothly. */
function resample(pts, step) {
  const path = new Path(pts), out = [], o = [0, 0, 0, 0];
  const n = Math.max(2, Math.ceil(path.length / step));
  for (let i = 0; i <= n; i++) {
    path.at((path.length * i) / n, o);
    out.push([o[0], o[1], o[2], o[3]]);
  }
  return out;
}

/**
 * Ballast, sleepers and running rails for the light rail line. Where a street or a footpath crosses
 * the tracks the sleepers give way to flush crossing panels.
 */
export function buildTracks(data, clip) {
  const group = new THREE.Group();
  const segs = [];
  for (const r of data.roads) {
    if (r.k === 'plaza') continue;
    const pts = unflat(r.p);
    const half = (r.k === 'path' ? Math.max(1.6, (r.w || 2) / 2 + 0.6) : (r.w || 6) / 2 + 0.8);
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], half]);
  }
  // Road pieces by 16 m square, so each sleeper only looks at the roads around it.
  const cells = new Map(), cell = (v) => Math.floor(v / 16);
  for (const s of segs) {
    for (let i = cell(Math.min(s[0], s[2]) - s[4]); i <= cell(Math.max(s[0], s[2]) + s[4]); i++) {
      for (let j = cell(Math.min(s[1], s[3]) - s[4]); j <= cell(Math.max(s[1], s[3]) + s[4]); j++) {
        const k = i + ',' + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(s);
      }
    }
  }
  const onRoad = (x, z) => {
    for (const s of cells.get(cell(x) + ',' + cell(z)) || []) {
      if (Math.min(s[0], s[2]) - s[4] > x || Math.max(s[0], s[2]) + s[4] < x || Math.min(s[1], s[3]) - s[4] > z || Math.max(s[1], s[3]) + s[4] < z) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
      if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) < s[4]) return true;
    }
    return false;
  };

  const bed = new GeoBuilder(), steel = new GeoBuilder();
  const cBed = new THREE.Color('#8a8780'), cBed2 = new THREE.Color('#77746e'), cTop = new THREE.Color('#c4c8cc'), cSide = new THREE.Color('#5a4a40');
  const sleepers = [], panels = [];
  for (const fl of data.lrtPaths) {
    const fine = resample(unflat(fl), 2.5);
    ribbon(bed, fine, 3.3, 0.035, cBed2);
    ribbon(bed, fine, 2.7, 0.07, cBed);
    rail(steel, fine, GAUGE / 2, RAIL_Y, cTop, cSide);
    rail(steel, fine, -GAUGE / 2, RAIL_Y, cTop, cSide);
    for (const p of resample(unflat(fl), 0.68)) (onRoad(p[0], p[1]) ? panels : sleepers).push(p);
  }
  const bedMesh = new THREE.Mesh(bed.build(), new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  grain(bedMesh.material, 18, .47);
  bedMesh.receiveShadow = true;
  const steelMesh = new THREE.Mesh(steel.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.23, emissive: 0x48516d, metalness: 0.54, clippingPlanes: clip }));
  group.add(bedMesh, steelMesh);

  const m = new THREE.Matrix4();
  const lay = (list, geo, mat) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => im.setMatrixAt(i, m.makeRotationY(Math.atan2(p[2], p[3])).setPosition(p[0], 0, p[1])));
    im.receiveShadow = true;
    im.frustumCulled = false;
    group.add(im);
  };
  const plates = [], clamps = [];
  for(const [x,z,dx,dz] of sleepers) {
    if(Math.hypot(x-262,z+289)>132) continue;
    for(const d of [-.7175,.7175]){
      plates.push([x+d*dz,z-d*dx,dx,dz]);
      for(const off of [d-.104,d+.104])clamps.push([x+off*dz,z-off*dx,dx,dz]);
    }
  }
  lay(plates,new THREE.BoxGeometry(.34,.02,.19).translate(0,.142,0),new THREE.MeshStandardMaterial({color:'#25232c'}));
  lay(clamps,new THREE.CylinderGeometry(.038,.046,.047,6).translate(0,.17,0),new THREE.MeshStandardMaterial({color:'#a27c61'}));
  lay(sleepers, new THREE.BoxGeometry(2.45, 0.1, 0.24).translate(0, 0.085, 0), new THREE.MeshLambertMaterial({ color: '#b9b5ac', clippingPlanes: clip }));
  lay(panels, new THREE.BoxGeometry(3.1, 0.12, 0.7).translate(0, RAIL_Y - 0.072, 0), new THREE.MeshLambertMaterial({ color: '#4f5258', clippingPlanes: clip }));
  return { group, sleepers: sleepers.length, panels: panels.length };
}

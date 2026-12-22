import {grounds} from './grounds.js';
import {landmarks,buildLandmarks} from './landmarks.js';
import {mathFront} from './math.js';
import * as THREE from 'three';
import { verge } from './night.js';
import { buildTracks } from './tracks.js';
import { buildStation } from './station.js';
import { buildFacades } from './facade.js';
import { buildStreet } from './props.js';
import { buildDcInside } from './dcinside.js';
import { buildTerminal } from './terminal.js';
import { buildFountain } from './fountain.js';

// The close-up area: the ION stop, the Davis Centre and the engineering buildings around them.
export const ZONE = { x: 250, z: -265, r: 215 };

/** Root buildings that get real-geometry facades instead of the shaded massing. */
export function detailIds(data) {
  const ids = new Set();
  data.buildings.forEach((b, i) => {
    if (b.k === 'part' && b.parent >= 0) return;
    if (['PAC','SLC','V1','UWP','ESC','STC','B1','B2','NH','PHY'].includes(b.r) || /^(Wilmot|Waterloo|Wellesley) Court$/.test(b.n) || landmarks.has(b.r) || b.r === 'MC' || b.sn === 'DC' || b.r === 'DC' || Math.hypot(b.c[0] - ZONE.x, b.c[1] - ZONE.z) < ZONE.r) ids.add(i);
  });
  return ids;
}

/** Close-up detail layered over the OSM massing model. */
export function buildDetail(data, world, scene, sim, clip, ids) {
  const tracks = buildTracks(data, clip);
  scene.add(tracks.group);
  const sites=buildLandmarks(scene,clip);
  const facades = buildFacades(data, new Set([...ids].filter(i=>!landmarks.has(data.buildings[i].r))), clip);
  scene.add(facades.group);
  const pinkTie=mathFront(scene,clip);
  const yards=grounds(scene,clip);
  const fountain = buildFountain(data, scene, sim, clip);
  const street = buildStreet(data, clip);
  scene.add(street.group);
  const station = buildStation(data, sim, clip);
  if (station) {
    verge(station);
    scene.add(station.group);
    sim.systems.push(station);
  }
  const inside = buildDcInside(data, facades, sim, clip);
  if (inside) {
    scene.add(inside.group);
    sim.systems.push(inside);
  }
  const terminal = buildTerminal(data, ZONE, sim, clip);
  if (terminal) scene.add(terminal.group);
  let cut = false;
  // A model-section plane peels away the upper floors without crossing the lens.
  const axis = facades.dc?.axis || [1,0];
  const normal = new THREE.Vector3(axis[0],0,axis[1]).normalize();
  const slice = new THREE.Plane(normal,0);
  const origin = normal.dot(new THREE.Vector3(185,0,-205));
  for (const mesh of facades.top.children) {
    const mat=mesh.material, custom = mat.clone();
    custom.onBeforeCompile = mat.onBeforeCompile;
    custom.customProgramCacheKey = () => mat.customProgramCacheKey()+'-slice';
    custom.clippingPlanes = [...clip,slice];
    custom.clipShadows = true;
    mesh.material=custom;
  }
  slice.constant=185-origin;
  return {
    snowSurfaces:[pinkTie,...yards.snowSurfaces],fountain,release:yards.release,tracks, station, facades, street, inside, terminal,sites,
    /** Lift the roof and upper floors off the Davis Centre. */
    setCut(on) { this.setLift(on ? 1 : 0); },
    /** 0 = roof on, 1 = roof gone; in between it rises out of the way. */
    setLift(k) { cut = k > 0.5; slice.constant = 185 - origin - k * 370; facades.top.visible = k < 0.999; },
    get cut() { return cut; },
    setNight(n) {
      if (station) station.setNight(n);
      facades.setNight(n);sites.setNight(n);yards.night(n);pinkTie.userData.light(n);
      street.setNight(n);
      fountain?.setNight(n);
      if (inside) inside.setNight(n);
      if (terminal) terminal.setNight(n);
    },
  };
}

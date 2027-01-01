import assert from 'node:assert/strict';
import * as T from 'three';
import { horizon, localLights } from '../src/detail/horizon.js';
import { carGeometries, treeGeometries } from '../src/detail/props.js';

const scene = new T.Scene();
const renderer = { domElement: { height: 1024 } };
const camera = new T.PerspectiveCamera(45, .46, .5, 24000);
function mesh(kind, geometry) {
  const object = new T.InstancedMesh(geometry, new T.MeshStandardMaterial(), 2);
  object.userData.horizon = kind;
  scene.add(object);
  return object;
}
const crowd = mesh('walkers', new T.BoxGeometry());
const poses = new T.InstancedBufferAttribute(new Float32Array(6), 3);
crowd.geometry.setAttribute('iAnim', poses);
const trees = mesh('crowns', treeGeometries().crown);
const cars = mesh('cab', carGeometries().dark);
const studs = mesh('studs', new T.CylinderGeometry());
const subject = mesh(null, new T.BoxGeometry());
const board = new T.Mesh(new T.PlaneGeometry(2, 1), new T.MeshBasicMaterial());
board.userData.lit = false; // what every sign carries
scene.add(board);
const originals = scene.children.map(obj => obj.geometry);
const adapt = horizon(scene,renderer);
const setScale = px => {
  camera.position.y = 32 + renderer.domElement.height * camera.projectionMatrix.elements[5] * .5 / px;
  return adapt(camera);
};
assert.equal(setScale(15),false);
assert.equal(setScale(.6),true);
assert(!studs.visible);
assert(!board.visible);
assert.equal(subject.geometry,originals[4]);
assert.equal(crowd.geometry.attributes.iAnim,poses);
assert.ok(trees.geometry.attributes.position.count < originals[1].attributes.position.count);
assert.ok(cars.geometry.attributes.position.count < originals[2].attributes.position.count);
const distant = trees.geometry;
assert.equal(setScale(1.8),false);
assert.equal(trees.geometry,distant);
assert.equal(setScale(2),true);
assert.equal(trees.geometry,originals[1]);
assert.equal(setScale(1.8),false);
assert.equal(setScale(1.7),true);
assert.equal(trees.geometry,distant);
assert.equal(setScale(20),true);
for (const [i,obj] of scene.children.entries()) {
  assert.equal(obj.geometry,originals[i]);
  assert.ok(obj.visible);
}
const shader = {uniforms: {}, fragmentShader: '#include <lights_fragment_begin>'};
let chained = false;
subject.material.onBeforeCompile = () => { chained = true; };
localLights(scene);
subject.material.onBeforeCompile(shader,renderer);
assert(chained);
assert.match(shader.fragmentShader,/pointLight.distance <= 0.0/);
assert.match(shader.fragmentShader,/getPointLightInfo/);
assert.match(shader.fragmentShader,/getSpotLightInfo/);
assert.match(shader.fragmentShader,/i < min\( uLamps, NUM_POINT_LIGHTS \)/); // still a loop, of a length the driver cannot know
assert(shader.uniforms.uLamps.value >= 18);
console.log('PASS near geometry restoration, LOD hysteresis, pose data, light falloff and shader chaining');

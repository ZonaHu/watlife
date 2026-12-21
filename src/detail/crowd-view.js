import * as THREE from 'three';
import { People } from './people.js';

// The simulation owns the original slots. Pack only the visible students for drawing,
// without changing identities, outfits, walk cycles or the deterministic capture path.
export function crowdView(group, source, glow, clip, reach = 45) {
  const near = new People(source.max, glow, clip, 'high');
  const far = new People(source.max, glow, clip, 'low');
  group.add(near.mesh, far.mesh);
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 4);
  const attributes = Object.keys(source.attr);
  const points = source.mesh.instanceMatrix.array;
  function append(batch, i) {
    const n = batch.mesh.count++;
    batch.mesh.instanceMatrix.copyAt(n, source.mesh.instanceMatrix, i);
    batch.blob.instanceMatrix.copyAt(n, source.blob.instanceMatrix, i);
    for (const key of attributes) batch.attr[key].copyAt(n, source.attr[key], i);
  }
  function publish(batch) {
    batch.mesh.visible = batch.mesh.count > 0;
    if (!batch.mesh.visible) return;
    batch.mesh.instanceMatrix.needsUpdate = batch.blob.instanceMatrix.needsUpdate = true;
    for (const key of attributes) batch.attr[key].needsUpdate = true;
  }
  return (camera, visible = true) => {
    source.mesh.visible = false;
    near.mesh.count = far.mesh.count = 0;
    if (visible) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (let i = 0; i < source.mesh.count; i++) {
        const p = bounds.center.fromArray(points, i * 16 + 12);
        p.y += 1;
        if (!frustum.intersectsSphere(bounds)) continue;
        append(p.distanceToSquared(camera.position) < reach * reach ? near : far, i);
      }
    }
    publish(near);
    publish(far);
  };
}

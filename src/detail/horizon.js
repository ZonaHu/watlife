import * as THREE from 'three';
import { carGeometries, treeGeometries } from './props.js';
import { distantFigure } from './people.js';

// Keep the world, transforms, snow hooks and per-instance uniforms intact.
// Only swap the geometry on an existing draw. No new materials on zoom.
export function horizon(scene, renderer) {
  const trees=treeGeometries(true).crown, cars=carGeometries(true).dark;
  const bushes=new THREE.IcosahedronGeometry(1,0);
  const items=[];
  const figure=distantFigure();
  // Every sign has a texture of its own, so each one costs a draw call even when it is too small to see.
  const signs=[], at=new THREE.Vector3();
  scene.traverse(obj=>{
    if(obj.userData.lit!==undefined&&obj.geometry?.parameters?.height){
      obj.updateWorldMatrix(true,false);
      signs.push({obj,height:obj.geometry.parameters.height,distant:false});
      return;
    }
    const kind=obj.userData.horizon;
    if(!kind)return;
    const full=obj.geometry;
    let far,limit;
    switch(kind){
      case 'crowns': far=trees;limit=1.75;break;
      case 'cab': far=cars;limit=3;break;
      case 'studs': limit=9;break;
      case 'bush': far=bushes;limit=2.25;break;
      case 'bikes': limit=.85;break;
      case 'walkers': {
        far=new THREE.BufferGeometry();
        far.setIndex(figure.index);
        for(const [k,a] of Object.entries(figure.attributes))far.setAttribute(k,a);
        for(const [k,a] of Object.entries(full.attributes))if(a.isInstancedBufferAttribute)far.setAttribute(k,a);
        limit=3.4;
        break;
      }
      default:return;
    }
    items.push({obj,full,far,limit,distant:false});
  });
  return camera=>{
    // Camera height bounds the projected size, even while flying or zooming.
    // The margin and hysteresis keep the near models through close approaches.
    const scale=renderer.domElement.height*camera.projectionMatrix.elements[5]*.5/Math.max(1,camera.position.y-32);
    let changed=false;
    const lens=renderer.domElement.height*camera.projectionMatrix.elements[5]*.5;
    for(const s of signs){
      const px=lens*s.height/Math.max(1,camera.position.distanceTo(at.setFromMatrixPosition(s.obj.matrixWorld)));
      const distant=px<(s.distant?.9:.8);
      if(s.distant!==distant)s.obj.visible=!(s.distant=distant);
    }
    for(const it of items){
      const distant=scale<it.limit*(it.distant?1.12:1);
      if(it.distant===distant)continue;
      if(it.far)it.obj.geometry=distant?it.far:it.full;
      else it.obj.visible=!distant;
      it.distant=distant;changed=true;
    }
    return changed;
  };
}

// Three's point light attenuation is exactly zero outside a finite radius.
// Reject whole patches of pavement before normalizing, pow and BRDF work.
// Keep the standard light path intact for all pixels inside each light.
export function localLights(scene) {
  const chunk=THREE.ShaderChunk.lights_fragment_begin;
  const begin='getPointLightInfo( pointLight, geometryPosition, directLight );';
  const start=chunk.indexOf(begin);
  const end=chunk.indexOf('}',start);
  // Leave Three's default shader alone if an upgrade changes the loop.
  if(start<0 || end<0 || !/^}\s*#pragma unroll_loop_end/.test(chunk.slice(end)) ||
    !chunk.slice(start,end).includes('RE_Direct('))return;
  const guarded=chunk.slice(0,end).replace(begin,`
    {
      vec3 reach = pointLight.position - geometryPosition;
      if (pointLight.distance <= 0.0 || dot(reach,reach) < pointLight.distance*pointLight.distance) {
        ${begin}`)+'\n }\n }\n'+chunk.slice(end);
  // Three writes this loop out once per light, and graphics drivers do the same to a loop of known length. With the
  // 18 lamps on campus that doubled the compile time of a first visit, so keep it a loop and hide its length in a
  // uniform. No lamp casts a shadow of its own, so that part can go.
  const open='#pragma unroll_loop_start', close='#pragma unroll_loop_end', from=guarded.lastIndexOf(open,start);
  const looped=guarded.slice(0,from)+guarded.slice(from+open.length)
    .replace('i < NUM_POINT_LIGHTS','i < min( uLamps, NUM_POINT_LIGHTS )')
    .replace(/#if defined\( USE_SHADOWMAP \) && \( UNROLLED[\s\S]*?#endif/,'').replace(close,'');
  const lamps={value:1000};
  const seen=new Set();
  scene.traverse(object=>{
    const m=object.material;
    if(!(m?.isMeshStandardMaterial||m?.isMeshLambertMaterial)||seen.has(m))return;
    seen.add(m);
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-localLights';
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.uLamps=lamps;
      shader.fragmentShader='uniform int uLamps;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',looped);
    };
  });
}

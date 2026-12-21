import * as THREE from 'three';
import { mulberry32 } from './util.js';

// A visual layer only. Use the surface normal before the camera transform so
// the white caps stay on top of trees and buildings when the viewer orbits.
export function winterLayer(scene, surfaces) {
  const snow = { value: 0 };
  let flakes;
  const night={value:0};
  function init() {
    const tile=document.createElement('canvas');tile.width=tile.height=256;
    const c=tile.getContext('2d'),rndTex=mulberry32(75),pixels=c.createImageData(256,256);
    for(let i=0;i<pixels.data.length;i+=4){
      const v=255*rndTex(); pixels.data.set([v,v,v,255],i)
    }
    c.putImageData(pixels,0,0);
    const noise=new THREE.CanvasTexture(tile);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;noise.magFilter=THREE.LinearFilter;
    for (const material of new Set(surfaces.map(m => m.material))) {
      const compile = material.onBeforeCompile.bind(material);
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => key + '-snow';
      material.onBeforeCompile = (shader, renderer) => {
        compile(shader, renderer);
        shader.uniforms.uSnow = snow;
        shader.uniforms.uBlue=night;shader.uniforms.uDrift={value:noise};
        shader.vertexShader = 'varying float vCap;varying vec3 vSnowPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vCap = smoothstep(0.08, 0.83, (mat3(modelMatrix)*normal).y); vSnowPoint=(modelMatrix*vec4(position,1.)).xyz;');
        shader.fragmentShader = 'varying float vCap; varying vec3 vSnowPoint; uniform float uSnow,uBlue; uniform sampler2D uDrift;\n' + shader.fragmentShader.replace('#include <color_fragment>',
          `#include <color_fragment>
           vec2 qIce=vSnowPoint.xz;
           float drift=texture2D(uDrift,qIce*.00041).r*.43+texture2D(uDrift,qIce*.0022).r*.35+texture2D(uDrift,qIce*.029).r*.22;
           float dusting=clamp((drift-.5)*1.24+.88,0.,1.);
           vec3 ice=mix(vec3(.77,.86,.94),vec3(.169,.237,.361),uBlue);
           if(vSnowPoint.y>3.)ice*=.76;else if(vSnowPoint.y>.09)ice*=.29;
           diffuseColor.rgb=mix(diffuseColor.rgb,ice*(.72+.52*drift),uSnow*vCap*dusting);`);
      };
      material.needsUpdate = true;
    }
    const rnd = mulberry32(4321);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 4800 * 3 }, rnd), 3));
    flakes = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { seconds: { value: 0 }, span: { value: 0 }, pixels: { value: 0 } },
      vertexShader: `
        uniform float seconds, span, pixels;
        varying float alpha;
        void main() {
          float t = seconds;
          float seed = position.x * 37.0;
          vec3 wind = vec3(0.42*t + 0.4*sin(t+seed), -t*(0.85+position.z), 0.2*cos(t*1.2+seed));
          vec3 offset = (fract(position + (wind-cameraPosition)/span + 0.5) - 0.5) * span;
          vec3 p = cameraPosition + offset;
          vec4 eye = viewMatrix * vec4(p,1.0);
          gl_Position = projectionMatrix * eye;
          float size = clamp(span / max(1.0, -eye.z) * 0.52, 1.1, 5.0);
          gl_PointSize = size * pixels;
          alpha = smoothstep(0.0, 1.0, p.y) * (1.0 - smoothstep(0.34,0.5,length(offset)/span)) * (0.36+position.y*0.52);
        }`,
      fragmentShader: `
        varying float alpha;
        void main() {
          float a = 1.0 - smoothstep(0.12,0.50,length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(1.18,1.32,1.5,a * alpha);
        }`,
    }));
    flakes.frustumCulled = false;
    scene.add(flakes);
  }
  return {
    set(on) {
      if (on && !flakes) init();
      snow.value = on ? 1 : 0;
      if (flakes) flakes.visible = on;
    },
    frame(camera, seconds, pixels, outside, blue=1) {
      night.value=blue;
      if (!flakes) return;
      flakes.visible = !!snow.value && outside;
      const u = flakes.material.uniforms;
      u.seconds.value = seconds;
      u.pixels.value = Math.max(0.8, pixels / 880);
      u.span.value = Math.min(425,54+camera.position.y*1.21);
    },
  };
}

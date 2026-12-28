import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const shader = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, wet: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 reflected; varying vec3 world;
    void main() { reflected = textureMatrix * vec4(position,1.0); world = (modelMatrix * vec4(position,1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float wet; varying vec4 reflected; varying vec3 world;
    void main() {
      vec2 uv = reflected.xy / reflected.w;
      float ripple = sin(world.x*3.1 + sin(world.z*2.7)) * cos(world.z*4.3);
      uv += vec2(ripple, sin(world.z*5.0 + world.x*1.7)) * 0.00018;
      vec3 c = texture2D(tDiffuse, clamp(uv,0.001,0.999)).rgb;
      float grazing = 1.0 - abs(normalize(cameraPosition-world).y);
      gl_FragColor = vec4(c, wet * (0.07 + 0.29 * pow(grazing,2.0)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createWetRoad(scene: THREE.Scene, geometry: THREE.BufferGeometry) {
  const reflector = new Reflector(geometry, { textureWidth: 1024, textureHeight: 576, multisample: 0, shader, clipBias: 0.003 });
  reflector.rotation.x = -Math.PI/2; reflector.position.y = 0.075; reflector.visible = false;
  const material = reflector.material as THREE.ShaderMaterial;
  material.transparent = true; material.depthWrite = false; reflector.renderOrder = 1; scene.add(reflector);
  let width=1024;
  return { update(rain:number, x:number, z:number, quality:'low'|'medium'|'high'|'ultra'='high', y=0) {
    const next=quality==='low' ? 512 : quality==='medium' ? 768 : 1024;
    if(next!==width) { reflector.getRenderTarget().setSize(next,Math.round(next*9/16)); width=next; }
    reflector.visible = rain > 0.04 && Math.hypot(x,z) < 1000 && y<55;
    material.uniforms.wet.value = rain;
  } };
}

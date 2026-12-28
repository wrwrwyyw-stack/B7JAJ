import { WATER_LEVEL } from './terrain';

// Directional gravity waves. Angular speed follows deep-water dispersion.
const WAVES=[
  [0.23,0.12,0.12],
  [-0.28,0.43,0.065],
  [0.82,0.65,0.035],
  [1.7,-1.1,0.015],
] as const;
export function waterSample(x:number,z:number,t:number) {
  let height=0,dx=0,dz=0;
  for(let i=0;i<WAVES.length;i++) {
    const [kx,kz,a]=WAVES[i];
    const phase=kx*x+kz*z-Math.sqrt(9.81*Math.hypot(kx,kz))*t+i*1.7;
    height+=a*Math.sin(phase);
    const slope=a*Math.cos(phase); dx+=slope*kx; dz+=slope*kz;
  }
  return {y:WATER_LEVEL-0.18+height,dx,dz};
}

export const WATER_WAVES_GLSL=`
  vec3 waveSample(vec2 p, float t) {
    vec3 s=vec3(0.0);
    ${WAVES.map(([x,z,a],i)=>`{
      vec2 k=vec2(${x.toFixed(3)},${z.toFixed(3)});
      float phase=dot(k,p)-${Math.sqrt(9.81*Math.hypot(x,z)).toFixed(6)}*t+${(i*1.7).toFixed(3)};
      s.x+=${a.toFixed(3)}*sin(phase);
      s.yz+=${a.toFixed(3)}*cos(phase)*k;
    }`).join('\n')}
    return s;
  }`;

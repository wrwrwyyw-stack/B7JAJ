import * as THREE from 'three';
import { EXPANSION_SITES as S } from './expansionData';
import { ammanCollisions } from './collisions';

export function registerPalaceCollisions() {
  const box=(s:typeof S.palace|typeof S.castle,x:number,z:number,w:number,d:number,bottom:number,top:number)=>
    ammanCollisions.addBox(s.x+x,s.z+z,w,d,s.height+bottom,s.height+top,0,false,'palace');
  const p=S.palace;
  box(p,0,-24,94,1.2,0,12);
  for(const x of [-46,46]) box(p,x,-6,1.2,36,0,12);
  for(const x of [-18,18]) box(p,x,-6,.8,36,0,12);
  for(const x of [-32,32]) box(p,x,12,28,1.1,0,12);
  for(const x of [-10.5,10.5]) box(p,x,12,14.5,1.1,0,12);
  box(p,0,12,6.5,1.1,6.8,12);
  for(const x of [-8,-4.7,4.7,8]) box(p,x,17,1.5,1.5,0,8.8);
  for(const x of [-3.25,3.25]) box(p,x,-13,.22,12,0,5.6);
  for(const z of [52,85]) ammanCollisions.addCircle(p.x,p.z+z,4.5,p.height,p.height+3.5,{tag:'fountain'});
  const c=S.castle;
  for(const x of [-24,24]) box(c,x,0,1.8,50,0,7.2);
  box(c,0,-25,49,1.8,0,7.2);
  for(const x of [-14,14]) box(c,x,24,20,2,0,7.2);
  box(c,0,24,8,2,6,9.4);
  for(const x of [-23,23]) for(const z of [-23,23])
    ammanCollisions.addCircle(c.x+x,c.z+z,4.1,c.height,c.height+26,{tag:'castle-tower'});
  box(c,0,-21.5,26,1,0,14);
  for(const x of [-12.5,12.5]) box(c,x,-14,1,16,0,14);
  for(const x of [-7.35,7.35]) box(c,x,-6.4,11.3,1,0,14);
  box(c,0,-6.4,3.5,1,5.2,14);
}

export function addPalaceLights(scene:THREE.Scene) {
  const lights=[[-9,-12],[9,-12],[0,2]].map(([x,z])=>{
    const l=new THREE.PointLight(0xffcf8c,0,22,2);
    l.position.set(S.palace.x+x,S.palace.height+9,S.palace.z+z); scene.add(l); return l;
  });
  return (x:number,z:number)=>{
    const near=Math.hypot(x-S.palace.x,z-S.palace.z)<85;
    for(const light of lights) light.intensity=near ? 110 : 0;
  };
}

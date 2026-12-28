import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPANSION_SITES as S } from './expansionData';
import { makeArchitectureMap, applyArchitectureMap } from './architectureMaterials';

export function buildMayaRuins(scene:THREE.Scene) {
  const root=new THREE.Group(); root.position.set(S.maya.x,S.maya.height,S.maya.z); scene.add(root);
  const mats=[0xb4a389,0xd0bfa0,0x8c7c65,0xc6af8d,0x536e51].map(color=>new THREE.MeshStandardMaterial({color,roughness:0.9}));
  applyArchitectureMap(mats[0],makeArchitectureMap('stone'),4);
  applyArchitectureMap(mats[1],makeArchitectureMap('stone'),3);
  const batches=mats.map(()=>[] as THREE.BufferGeometry[]);
  function add(k:number,g:THREE.BufferGeometry,x:number,y:number,z:number) {
    const geo=g.index ? g.toNonIndexed() : g; if(geo!==g) g.dispose();
    geo.translate(x,y,z); batches[k].push(geo);
  }
  function box(k:number,x:number,y:number,z:number,w:number,h:number,d:number) {add(k,new THREE.BoxGeometry(w,h,d),x,y,z);}
  box(0,0,0.05,0,112,0.1,112);
  for(let i=0;i<9;i++) {
    const r=43-i*3.3, y=i*2.4;
    box(0,0,y+1.1,0,r*2,2.2,r*2);
    box(1,0,y+2.28,0,r*2+0.5,0.24,r*2+0.5);
    // Recessed panels along the terrace faces.
    for(let j=-r+2;j<r-1;j+=3.5) for(const s of [-1,1]) {
      box(2,j,y+1.05,s*(r+0.02),1.4,1.1,0.13);
      box(2,s*(r+0.02),y+1.05,j,0.13,1.1,1.4);
    }
  }
  for(let i=0;i<60;i++) {
    const z=51-(i+0.5)*38/60, h=(i+1)*0.36;
    box(1,0,h/2,z,12,h,38/60+0.025);
    for(const s of [-1,1]) box(3,s*6.5,h/2+0.25,z,0.9,h+0.5,38/60+0.025);
  }
  const top=21.6;
  box(1,0,top+0.25,0,17,0.5,15);
  box(0,0,top+3.4,-5.4,15,6.4,2.2);
  for(const x of [-6.5,6.5]) box(0,x,top+3.4,0,2,6.4,12);
  for(const x of [-4.4,4.4]) box(1,x,top+3.4,5.4,3,6.4,2);
  box(1,0,top+6.2,0,16,1.2,14); box(0,0,top+7.2,0,17,0.8,15);
  // A smaller temple and an observatory in the plaza.
  for(let i=0;i<6;i++) box(i%2,76,1+i*1.8,-24,36-i*4,1.9,36-i*4);
  box(1,76,12,-24,10,3,10);
  for(let i=0;i<4;i++) {
    const g=new THREE.CylinderGeometry(14-i*2,15-i*2,2.2,40); add(i%2,g,75,1.1+i*2.2,40);
  }
  for(let x=-90;x<=90;x+=15) for(const z of [-82,82]) {
    add(2,new THREE.CylinderGeometry(0.35,0.55,5,8),x,2.5,z);
    const crown=new THREE.DodecahedronGeometry(3.6,1); crown.scale(1,0.7,1); add(4,crown,x,6,z);
  }
  batches.forEach((list,i)=>{if(!list.length)return; const geo=mergeGeometries(list,false); if(geo){const m=new THREE.Mesh(geo,mats[i]);m.castShadow=true;m.receiveShadow=true;root.add(m);} list.forEach(g=>g.dispose());});
  return root;
}

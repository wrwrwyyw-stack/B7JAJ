import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPANSION_SITES as S } from './expansionData';
import { ammanCollisions } from './collisions';

export function buildLeisureDistrict(scene:THREE.Scene) {
  const site=S.sports, root=new THREE.Group(); root.position.set(site.x,site.height,site.z); scene.add(root);
  const mats={
    stone:new THREE.MeshStandardMaterial({color:0xc4b49a,roughness:0.86}),
    trim:new THREE.MeshStandardMaterial({color:0xe2d5be,roughness:0.78}),
    dark:new THREE.MeshStandardMaterial({color:0x454b4c,roughness:0.8}),
    roof:new THREE.MeshStandardMaterial({color:0x687876,roughness:0.55,metalness:0.18}),
    glass:new THREE.MeshStandardMaterial({color:0x39545d,roughness:0.18,metalness:0.48}),
    grass:new THREE.MeshStandardMaterial({color:0x547c45,roughness:0.96}),
    track:new THREE.MeshStandardMaterial({color:0x9d5743,roughness:0.9}),
    white:new THREE.MeshStandardMaterial({color:0xe1dfd1,roughness:0.8}),
    water:new THREE.MeshStandardMaterial({color:0x3e8796,metalness:0.38,roughness:0.16}),
    glow:new THREE.MeshStandardMaterial({color:0xe5b17e,emissive:0xff9d5b,emissiveIntensity:0,roughness:0.5}),
  };
  type Key=keyof typeof mats;
  const batches=new Map<Key,THREE.BufferGeometry[]>();
  function add(k:Key,g:THREE.BufferGeometry,x:number,y:number,z:number,sx=1,sy=1,sz=1) {
    const geom=g.index ? g.toNonIndexed() : g; if(geom!==g) g.dispose();
    geom.scale(sx,sy,sz); geom.translate(x,y,z);
    let list=batches.get(k); if(!list) {list=[]; batches.set(k,list);} list.push(geom);
  }
  function box(k:Key,x:number,y:number,z:number,w:number,h:number,d:number) {add(k,new THREE.BoxGeometry(w,h,d),x,y,z);}
  function cyl(k:Key,x:number,y:number,z:number,r:number,h:number,r2=r) {add(k,new THREE.CylinderGeometry(r,r2,h,32),x,y,z);}
  function ring(k:Key,x:number,y:number,z:number,inner:number,outer:number,sx:number,sz:number) {
    const g=new THREE.RingGeometry(inner,outer,80); g.rotateX(-Math.PI/2); add(k,g,x,y,z,sx,1,sz);
  }
  function dome(x:number,y:number,z:number,r:number) {
    cyl('trim',x,y,z,r*1.03,2); const g=new THREE.SphereGeometry(r,32,16,0,Math.PI*2,0,Math.PI/2);
    add('roof',g,x,y+1,z,1,0.8,1); cyl('trim',x,y+r*0.8+1.8,z,0.22,2);
  }
  function solid(x:number,z:number,w:number,d:number,h:number) {
    ammanCollisions.addBox(site.x+x,site.z+z,w,d,site.height,site.height+h,0,false,'leisure');
  }
  box('stone',0,0.04,0,470,0.08,470);
  // Stadium with tiered seating, running track, field and four lighting towers.
  const ax=-103, az=-40;
  add('dark',new THREE.CylinderGeometry(1,1,0.3,80),ax,0.2,az,91,1,66);
  add('track',new THREE.CylinderGeometry(1,1,0.2,80),ax,0.42,az,72,1,48);
  box('grass',ax,0.57,az,105,0.12,66);
  for(const z of [-32,0,32]) box('white',ax,0.65,az+z,104,0.025,0.18);
  for(const x of [-52,0,52]) box('white',ax+x,0.65,az,0.18,0.025,64);
  ring('white',ax,0.67,az,8.8,9,1,1);
  for(let i=0;i<10;i++) {
    const r=1+i*0.026;
    ring(i%3===0?'roof':'trim',ax,1+i*1.15,az,1,1.028,73*r,49*r);
    const wall=new THREE.CylinderGeometry(1,1,1.15,80,1,true);
    add('stone',wall,ax,0.45+i*1.15,az,73*r,1,49*r);
  }
  for(const x of [-78,78]) for(const z of [-53,53]) {
    cyl('dark',ax+x,15,az+z,0.7,30); box('dark',ax+x,30,az+z,8,3,1.2);
    for(let j=-3;j<=3;j++) box('glow',ax+x+j,30,az+z+0.65,0.75,1.5,0.12);
  }
  for(let i=0;i<24;i++) {
    const a=i*Math.PI*2/24;
    ammanCollisions.addCircle(site.x+ax+86*Math.cos(a),site.z+az+58*Math.sin(a),6,site.height,site.height+13,{tag:'stadium'});
  }
  // Palace with courtyard, columns, wings and a reflecting pool.
  const px=110,pz=-132;
  box('stone',px,0.3,pz,92,0.6,67); box('trim',px,6,pz-23,80,12,18);
  for(const x of [-35,35]) {box('stone',px+x,4.5,pz,12,9,52); box('roof',px+x,9.1,pz,13,0.5,53);}
  box('roof',px,12.1,pz-23,82,0.7,20);
  for(let x=-32;x<=32;x+=8) {cyl('trim',px+x,4,pz-10,0.65,8); box('glass',px+x,6,pz-13.8,3.5,5,0.2);}
  box('water',px,0.68,pz+8,38,0.12,20); solid(px,pz-23,80,18,13);
  for(const x of [-35,35]) solid(px+x,pz,12,52,10);
  // Mosque with a dome, courtyard and paired minarets.
  const mx=165,mz=-22;
  box('trim',mx,0.2,mz,52,0.4,47); box('stone',mx,5,mz-5,38,10,28);
  box('trim',mx,10,mz-5,40,0.6,30); dome(mx,11,mz-5,11);
  for(const x of [-22,22]) {cyl('trim',mx+x,14,mz-12,1.35,28,1.8); cyl('stone',mx+x,22,mz-12,2.2,1);
    add('roof',new THREE.ConeGeometry(1.8,5,20),mx+x,30,mz-12);}
  for(let x=-15;x<=15;x+=6) box('glass',mx+x,5,mz+9.1,2.7,4.4,0.25);
  solid(mx,mz-5,38,28,12);
  // Swimming complex, sports club and a music venue.
  box('trim',95,0.23,72,75,0.46,52); box('water',95,0.49,72,58,0.12,32);
  for(let x=-24;x<=24;x+=8) box('white',95+x,0.57,72,0.13,0.03,30);
  box('stone',-8,5,135,46,10,25); box('roof',-8,10.2,135,48,0.6,27);
  for(let x=-27;x<=11;x+=6) box('glass',x,5,147.6,4.5,5,0.25);
  solid(-8,135,46,25,11);
  box('dark',-105,4.5,140,43,9,28); box('roof',-105,9.2,140,45,0.7,30);
  box('glow',-105,7.5,154.2,32,0.4,0.2);
  for(let x=-120;x<=-90;x+=5) box('glass',x,3.5,154.2,3.6,4.7,0.25);
  solid(-105,140,43,28,10);
  batches.forEach((list,k)=>{const g=mergeGeometries(list,false); if(g) {const m=new THREE.Mesh(g,mats[k]); m.castShadow=true; m.receiveShadow=true; root.add(m);} list.forEach(g=>g.dispose());});
  const lights=[[-103,28,-40],[110,9,-130],[165,12,-22],[95,5,72],[-105,8,140]].map(([x,y,z])=>{
    const l=new THREE.PointLight(0xffd3a1,0,65,2); l.position.set(site.x+x,site.height+y,site.z+z); scene.add(l); return l;
  });
  return {update(night:number,x:number,z:number) {
    mats.glow.emissiveIntensity=night*2; lights.forEach(l=>l.intensity=Math.hypot(x-l.position.x,z-l.position.z)<250 ? night*400 : 0);
  }};
}

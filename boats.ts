import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL, WORLD_PLAY_RADIUS } from './terrain';
import { ammanCollisions } from './collisions';
import type { InputState } from './types';
import { waterSample } from './waterSimulation';

export interface BoatState { x:number; y:number; z:number; yaw:number; speed:number; roll:number; pitch:number }
export function createBoatState():BoatState {
  return {x:2080,y:WATER_LEVEL-0.06,z:300,yaw:Math.PI/2,speed:0,roll:0,pitch:0};
}
export function stepBoat(b:BoatState,input:InputState,dt:number,era:boolean,time=0) {
  const oldX=b.x, oldZ=b.z;
  const target=(Number(input.forward)-Number(input.backward))*(input.boostOrDown ? 22 : 13);
  b.speed+=(target-b.speed)*(1-Math.exp(-2.2*dt));
  const turn=Number(input.left)-Number(input.right);
  b.yaw+=turn*Math.min(1,Math.abs(b.speed)/5)*1.1*dt*Math.sign(b.speed);
  const nx=b.x+Math.sin(b.yaw)*b.speed*dt, nz=b.z+Math.cos(b.yaw)*b.speed*dt;
  const hit=ammanCollisions.resolveCylinder(nx,nz,1.5,WATER_LEVEL,WATER_LEVEL+2.8,era);
  if(getTerrainHeight(nx,nz)<WATER_LEVEL-0.35 && Math.hypot(nx,nz)<WORLD_PLAY_RADIUS && !hit.hit) {
    b.x=nx; b.z=nz;
  } else b.speed*=Math.exp(-12*dt);
  const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw);
  const bow=waterSample(b.x+fx*2.6,b.z+fz*2.6,time).y;
  const stern=waterSample(b.x-fx*2.6,b.z-fz*2.6,time).y;
  const left=waterSample(b.x-fz,b.z+fx,time).y;
  const right=waterSample(b.x+fz,b.z-fx,time).y;
  const blend=1-Math.exp(-5*dt);
  b.y+=((bow+stern+left+right)*0.25+0.12-b.y)*blend;
  b.pitch+=(-Math.atan2(bow-stern,5.2)-b.pitch)*blend;
  b.roll+=(-turn*0.10+Math.atan2(left-right,2)-b.roll)*blend;
  return Math.hypot(b.x-oldX,b.z-oldZ);
}
export function createBoatMesh() {
  const root=new THREE.Group();
  const hullMat=new THREE.MeshStandardMaterial({color:0x286579,roughness:0.38,metalness:0.22,side:THREE.DoubleSide});
  const white=new THREE.MeshStandardMaterial({color:0xf3ece0,roughness:0.42});
  const glass=new THREE.MeshStandardMaterial({color:0x173f58,roughness:0.18,metalness:0.55});
  function mesh(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number) {
    const o=new THREE.Mesh(g,m); o.position.set(x,y,z); root.add(o); return o;
  }
  const outline=[[-1.25,-3.5],[1.25,-3.5],[1.35,0.9],[0.75,2.7],[0,4],[-0.75,2.7],[-1.35,0.9]];
  const pos:number[]=[];
  for(let i=0;i<outline.length;i++) {
    const [x,z]=outline[i], [xx,zz]=outline[(i+1)%outline.length];
    pos.push(x,0.5,z,xx,0.5,zz,xx*0.63,-0.55,zz*0.88,
      x,0.5,z,xx*0.63,-0.55,zz*0.88,x*0.63,-0.55,z*0.88);
    pos.push(0,0.5,0,x,0.5,z,xx,0.5,zz);
  }
  const hull=new THREE.BufferGeometry(); hull.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); hull.computeVertexNormals();
  mesh(hull,hullMat,0,0,0);
  mesh(new THREE.BoxGeometry(2.15,0.16,5.1),white,0,0.55,-0.3);
  mesh(new THREE.BoxGeometry(1.85,1.55,2.5),white,0,1.36,-0.1);
  mesh(new THREE.BoxGeometry(1.9,0.78,2.35),glass,0,1.65,0);
  mesh(new THREE.BoxGeometry(2.18,0.2,2.8),white,0,2.2,-0.1);
  mesh(new THREE.CylinderGeometry(0.055,0.07,1.4,8),white,0,2.95,-0.7);
  const wakeGeometry=new THREE.BufferGeometry();
  const wp:number[]=[];
  for(const s of [-1,1]) wp.push(
    s*0.8,0,-3.1, s*1.15,0,-3.1, s*4.3,0,-15,
    s*0.8,0,-3.1, s*4.3,0,-15, s*3.8,0,-15
  );
  wakeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));
  const wake=new THREE.Mesh(wakeGeometry,new THREE.MeshBasicMaterial({
    color:0xc2eff2,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide
  }));
  wake.position.y=0.03; root.add(wake);
  return {root,wake};
}

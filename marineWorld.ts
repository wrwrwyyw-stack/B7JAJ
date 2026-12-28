import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLASS_PASSAGE as P } from './marineData';
import { EXPANSION_SITES } from './expansionData';
import { getTerrainHeight, WATER_LEVEL } from './terrain';

export function createMarineWorld(scene:THREE.Scene) {
  const group=new THREE.Group(); scene.add(group);
  const loader=new GLTFLoader(), dummy=new THREE.Object3D();
  let fish:THREE.InstancedMesh[]=[];
  const swimmers:{x:number;y:number;z:number;phase:number;scale:number}[]=[];
  let seed=31921;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<64;i++) {
    const x=P.x+(random()-.5)*65,z=P.z+(random()-.5)*115;
    const floor=getTerrainHeight(x,z);
    swimmers.push({x,y:Math.max(floor+1.2,WATER_LEVEL-3-random()*10),z,phase:random()*Math.PI*2,scale:.45+random()*.9});
  }
  const addModel=async(name:string,x:number,y:number,z:number,rotation=0)=>{
    try {
      const root=(await loader.loadAsync('/assets/'+name+'.glb')).scene;
      root.position.set(x,y,z);root.rotation.y=rotation;group.add(root);
    } catch { /* Other marine assets can still load. */ }
  };
  void addModel('glass-passage',P.x,P.floor,P.z);
  void addModel('sea-cave',P.x+13,getTerrainHeight(P.x+13,P.z-43),P.z-43);
  const alpine=EXPANSION_SITES.alpine;
  void addModel('cave-sign',alpine.x+12,alpine.height,alpine.z+7);
  void addModel('cave-sign',P.x+4,P.floor,P.z+31,Math.PI/2);
  void addModel('cave-sign',P.x+4,P.floor,P.z-31,Math.PI/2);

  void loader.loadAsync('/assets/reef-garden.glb').then(gltf=>{
    const positions=Array.from({length:38},()=>{
      const x=P.x+(random()-.5)*75,z=P.z+(random()-.5)*130;
      return {x,y:getTerrainHeight(x,z),z,angle:random()*Math.PI*2,scale:.65+random()*1.15};
    }).filter(p=>p.y<WATER_LEVEL-3 && Math.abs(p.x-P.x)>4);
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
      const mesh=new THREE.InstancedMesh(geometry,o.material,positions.length);
      positions.forEach((p,i)=>{
        dummy.position.set(p.x,p.y+.05,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.receiveShadow=true;group.add(mesh);
    });
  }).catch(()=>{});
  void loader.loadAsync('/assets/reef-fish.glb').then(gltf=>{
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mesh=new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material,swimmers.length);
      mesh.frustumCulled=false;group.add(mesh);fish.push(mesh);
    });
  }).catch(()=>{});
  return {update(time:number,x:number,z:number) {
    group.visible=Math.hypot(x-P.x,z-P.z)<350 || Math.hypot(x-alpine.x,z-alpine.z)<100;
    if(!group.visible || !fish.length)return;
    swimmers.forEach((p,i)=>{
      const a=time*.27+p.phase;
      dummy.position.set(p.x+Math.cos(a)*2.8,p.y+Math.sin(a*1.7)*.35,p.z+Math.sin(a)*2.8);
      dummy.rotation.set(0,Math.atan2(-Math.sin(a),Math.cos(a)),Math.sin(a*5)*.06);
      dummy.scale.setScalar(p.scale);dummy.updateMatrix();
      for(const m of fish)m.setMatrixAt(i,dummy.matrix);
    });
    for(const m of fish)m.instanceMatrix.needsUpdate=true;
  }};
}

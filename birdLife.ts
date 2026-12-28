import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getDriveSurfaceHeight, ROAD_Z_NORTH_CORNICHE, ROAD_WIDTH_WIDE } from './terrain';

type Part={mesh:THREE.InstancedMesh; base:THREE.Matrix4; pivot?:THREE.Matrix4; inverse?:THREE.Matrix4; side:number};
export function createBirdLife(scene:THREE.Scene) {
  const root=new THREE.Group();scene.add(root);
  const sets:{parts:Part[]; kind:number; count:number}[]=[];
  const dummy=new THREE.Object3D(), wing=new THREE.Matrix4(), transform=new THREE.Matrix4(), spin=new THREE.Matrix4();
  const rotation=new THREE.Euler(), quaternion=new THREE.Quaternion(), one=new THREE.Vector3(1,1,1);
  const loader=new GLTFLoader();
  for(const [kind,name] of ['crow','pigeon','gull'].entries()) {
    void loader.loadAsync('/assets/bird-'+name+'.glb').then(gltf=>{
      gltf.scene.updateMatrixWorld(true);
      const count=kind===0 ? 20 : 18, parts:Part[]=[];
      gltf.scene.traverse(o=>{
        if(!(o instanceof THREE.Mesh))return;
        let p:THREE.Object3D|null=o.parent;
        while(p && !p.name.startsWith('Wing_'))p=p.parent;
        const mesh=new THREE.InstancedMesh(o.geometry,o.material,count);
        mesh.frustumCulled=false;root.add(mesh);
        const pivot=p?.matrixWorld.clone();
        parts.push({mesh,base:o.matrixWorld.clone(),pivot,inverse:pivot?.clone().invert(),side:p?.name==='Wing_R'?1:-1});
      });
      sets.push({parts,kind,count});
    }).catch(()=>{});
  }
  let last=-Infinity;
  return {update(time:number,x:number,z:number) {
    if(time-last<0.04)return;last=time;
    for(const {parts,kind,count} of sets) {
      for(let i=0;i<count;i++) {
        const perched=kind===0 && i<8;
        if(perched) {
          const px=-220+i*13, pz=ROAD_Z_NORTH_CORNICHE+ROAD_WIDTH_WIDE*.5+2.1;
          dummy.position.set(px,getDriveSurfaceHeight(px,pz)+.26,pz);
          dummy.rotation.set(0,i*2.1,0);dummy.scale.setScalar(.78);
        } else {
          const a=time*(.12+kind*.025)+i*1.73;
          const cx=kind===2 ? 1500 : kind===1 ? 280 : -80, cz=kind===2 ? 280 : kind===1 ? -315 : 0;
          dummy.position.set(cx+Math.cos(a)*(35+i*3),24+kind*12+Math.sin(a*2)*3+i*.45,cz+Math.sin(a)*(35+i*3));
          dummy.rotation.set(0,Math.atan2(-Math.sin(a),Math.cos(a)),Math.sin(time*1.5+i)*.12);
          dummy.scale.setScalar(kind===2?1.1:.8);
        }
        dummy.updateMatrix();
        for(const part of parts) {
          if(part.pivot && part.inverse) {
            const flap=perched ? 0 : Math.sin(time*(kind===0?8:10)+i)*.85;
            rotation.set(0,perched?part.side*1.05:0,part.side*flap);
            quaternion.setFromEuler(rotation);
            wing.compose(new THREE.Vector3(),quaternion,one);
            transform.copy(dummy.matrix).multiply(part.pivot).multiply(wing).multiply(part.inverse).multiply(part.base);
          } else transform.copy(dummy.matrix).multiply(part.base);
          part.mesh.setMatrixAt(i,transform);
        }
      }
      for(const part of parts) part.mesh.instanceMatrix.needsUpdate=true;
    }
    root.visible=Number.isFinite(x+z);
  }};
}

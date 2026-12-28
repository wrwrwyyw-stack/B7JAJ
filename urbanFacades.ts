import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCityStreaming } from './cityStreaming';

// Reuse the Blender facade modules across buildings of the same floor count.
export function createUrbanFacades(scene:THREE.Scene, bodies:THREE.InstancedMesh, floors:number[], modern:boolean[]) {
  let streaming:ReturnType<typeof createCityStreaming> | undefined;
  const glass:THREE.MeshStandardMaterial[]=[];
  let night=0;
  const loader=new GLTFLoader();
  const modules=[...[2,3].map(count=>({count,asset:'modern-villa',modern:true})),
    ...[2,3,4,5,6].map(count=>({count,asset:count<=3?'american-villa':'amman-facade',modern:false}))];
  void Promise.all(modules.map(async ({count,asset,modern:style})=>{
    const model=await loader.loadAsync(`/assets/${asset}-${count}.glb`);
    return {count,style,root:model.scene};
  })).then(models=>{
    const sources:THREE.InstancedMesh[]=[];
    const coarse:number[]=[];
    const matrix=new THREE.Matrix4();
    for(const {count,style,root} of models) {
      root.updateMatrixWorld(true);
      const indices=floors.flatMap((f,i)=>f===count && modern[i]===style ? [i] : []);
      root.traverse(o=>{
        if(!(o instanceof THREE.Mesh)) return;
        const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
        const source=new THREE.InstancedMesh(geometry,o.material,indices.length);
        const color=new THREE.Color();
        indices.forEach((index,i)=>{
          bodies.getMatrixAt(index,matrix);source.setMatrixAt(i,matrix);
          if(o.material instanceof THREE.Material && o.material.name.startsWith('Siding')) {
            bodies.getColorAt(index,color);source.setColorAt(i,color);
          }
        });
        source.receiveShadow=true;
        if(count<=3 && o.material instanceof THREE.Material &&
          (o.material.name.startsWith('Shingle') || o.material.name.startsWith('Concrete'))) coarse.push(sources.length);
        sources.push(source);
        if(o.material instanceof THREE.MeshStandardMaterial && o.material.name.startsWith('Window glass')) {
          o.material.emissive.setHex(0xffc485); glass.push(o.material);
        }
      });
    }
    streaming=createCityStreaming(scene,sources,coarse);
  }).catch(()=>{ /* The original building facades remain available. */ });
  return {
    update(x:number,z:number,nightFactor?:number) {
      if(nightFactor!==undefined && Math.abs(nightFactor-night)>0.005) {
        night=nightFactor; glass.forEach(m=>{m.emissiveIntensity=night*0.6;});
      }
      streaming?.update(x,z);
    }
  };
}

import * as THREE from 'three';

type Lamp = { x: number; z: number; rotY: number };

export function createStreetLighting(scene: THREE.Scene, lamps: Lamp[]) {
  const pool=Array.from({length:5},()=>{ const l=new THREE.PointLight(0xffd6a0,0,22,2); scene.add(l); return l; });
  let elapsed=1;
  return {
    update(x:number,z:number,night:number,_rain:number,dt:number) {
      elapsed+=dt; if(elapsed<0.35) return; elapsed=0;
      const near=lamps.map(l=>({l,d:(l.x-x)**2+(l.z-z)**2})).filter(v=>v.d<85**2)
        .sort((a,b)=>a.d-b.d).slice(0,pool.length);
      pool.forEach((light,i)=>{
        const lamp=near[i]?.l; if(!lamp) {light.intensity=0; return;}
        const accent=Math.abs(lamp.x+140)<100 && Math.abs(lamp.z+160)<75;
        light.color.setHex(accent ? (Math.abs(Math.round(lamp.x/26))%2 ? 0x55cbff : 0xff75b9) : 0xffd6a0);
        light.position.set(lamp.x+Math.cos(lamp.rotY)*1.55,7.1,lamp.z-Math.sin(lamp.rotY)*1.55);
        light.intensity=105*night;
      });
    },
    dispose() { pool.forEach(l=>scene.remove(l)); },
  };
}

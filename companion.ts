import * as THREE from 'three';
import { createCharacter } from './characterModel';
import { createFoot, stepFoot, type FootState } from './character';
import type { InputState } from './types';

export function createCompanion(scene:THREE.Scene) {
  const model=createCharacter('companion'); scene.add(model.root); model.root.visible=false;
  model.root.traverse(o=>{
    if(!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    if(o.material.color.getHex()===0x326a75 || o.material.color.getHex()===0x214851) {
      const m=o.material.clone(); m.color.setHex(o.material.color.getHex()===0x326a75 ? 0x90658c : 0x614960); o.material=m;
    }
  });
  const hair=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),new THREE.MeshStandardMaterial({color:0x33251e,roughness:0.95}));
  hair.position.set(0,0.74,-0.15); hair.scale.set(0.075,0.16,0.075); model.root.children[0].add(hair);
  let state:FootState|null=null, enabled=true;
  const input:InputState={forward:true,backward:false,left:false,right:false,brakeOrUp:false,boostOrDown:false,pitchUp:false,pitchDown:false};
  return {
    setStreetStyle(street:boolean) { model.setStreetStyle(street); },
    toggle() { enabled=!enabled; return enabled; },
    update(player:FootState|null,dt:number) {
      model.root.visible=!!player && enabled; if(!player || !enabled) return;
      const tx=player.x-Math.sin(player.yaw)*2+Math.cos(player.yaw)*1.3;
      const tz=player.z-Math.cos(player.yaw)*2-Math.sin(player.yaw)*1.3;
      if(!state || Math.hypot(state.x-tx,state.z-tz)>35) {
        state=createFoot(tx,tz,player.yaw); state.y=player.y; state.underground=player.underground;
      }
      if(state.underground!==player.underground) { state=createFoot(tx,tz,player.yaw); state.y=player.y; state.underground=player.underground; }
      const d=Math.hypot(tx-state.x,tz-state.z);
      if(d>0.7) { state.viewYaw=Math.atan2(tx-state.x,tz-state.z); input.boostOrDown=d>4; stepFoot(state,input,Math.min(dt,0.05),true); }
      else state.speed=0;
      model.update(state,dt);
    },
  };
}

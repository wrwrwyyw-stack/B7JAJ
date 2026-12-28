import * as THREE from 'three';
import { ammanCollisions } from './collisions';
import { getDriveSurfaceHeight, WATER_LEVEL, WORLD_PLAY_RADIUS } from './terrain';
import { GLASS_PASSAGE, insideGlassPassage } from './marineData';
import { UNDERGROUND as U } from './expansionData';
import type { InputState } from './types';

export interface FootState {
  x:number; y:number; z:number; vx:number; vz:number; vy:number;
  yaw:number; viewYaw:number; phase:number; speed:number; grounded:boolean;
  jumpHeld:boolean; underground:boolean; swimming:boolean;
}
export function createFoot(x:number,z:number,yaw:number):FootState {
  return {x,y:getDriveSurfaceHeight(x,z),z,vx:0,vz:0,vy:0,yaw,viewYaw:yaw,
    phase:0,speed:0,grounded:true,jumpHeld:false,underground:false,swimming:false};
}
function angleDelta(a:number,b:number) { return Math.atan2(Math.sin(b-a),Math.cos(b-a)); }
export function stepFoot(p:FootState,input:InputState,dt:number,era:boolean) {
  const forward=Number(input.forward)-Number(input.backward);
  const side=Number(input.right)-Number(input.left);
  const len=Math.max(1,Math.hypot(forward,side));
  const speed=input.boostOrDown ? 6.1 : 2.65;
  const dx=(Math.sin(p.viewYaw)*forward-Math.cos(p.viewYaw)*side)*speed/len;
  const dz=(Math.cos(p.viewYaw)*forward+Math.sin(p.viewYaw)*side)*speed/len;
  const blend=1-Math.exp(-dt*(forward||side ? 10 : 14));
  p.vx+=(dx-p.vx)*blend; p.vz+=(dz-p.vz)*blend;
  let distance=0;
  // Small substeps prevent a low frame rate from skipping thin walls.
  const steps=Math.max(1,Math.ceil(dt/0.012));
  for(let i=0;i<steps;i++) {
    const ox=p.x, oz=p.z;
    let nx=p.x+p.vx*dt/steps, nz=p.z+p.vz*dt/steps;
    if(p.underground) {
      nx=Math.max(U.minX,Math.min(U.maxX,nx)); nz=Math.max(U.minZ,Math.min(U.maxZ,nz));
    } else {
      const r=Math.hypot(nx,nz);
      if(r>WORLD_PLAY_RADIUS) { nx*=WORLD_PLAY_RADIUS/r; nz*=WORLD_PLAY_RADIUS/r; }
      const ground=getDriveSurfaceHeight(nx,nz,p.y);
      if(ground-p.y>0.48 && p.grounded && !p.swimming) { nx=p.x; nz=p.z; }
      const hit=ammanCollisions.resolveCylinder(nx,nz,0.27,p.y+0.08,p.y+1.75,era);
      if(hit.hit) {
        nx=hit.x; nz=hit.z;
        const vn=p.vx*hit.nx+p.vz*hit.nz;
        if(vn<0) { p.vx-=vn*hit.nx; p.vz-=vn*hit.nz; }
      }
    }
    p.x=nx; p.z=nz; distance+=Math.hypot(nx-ox,nz-oz);
    const floor=p.underground ? U.floorY : getDriveSurfaceHeight(p.x,p.z,p.y);
    const inPassage=insideGlassPassage(p.x,p.z) && p.y<GLASS_PASSAGE.floor+3.2;
    p.swimming=!p.underground && !inPassage && floor<WATER_LEVEL-0.75 && p.y<WATER_LEVEL+0.65;
    if(p.swimming) {
      const surface=WATER_LEVEL-0.72;
      const vertical=input.boostOrDown ? -2.5 : input.brakeOrUp ? 2.5 : 0;
      const next=vertical ? p.y+vertical*dt/steps : p.y+(surface-p.y)*(1-Math.exp(-3*dt/steps));
      p.y=Math.max(floor+0.05,Math.min(surface,next));
      p.vy=0; p.grounded=false; p.jumpHeld=false;
      continue;
    }
    if(input.brakeOrUp && !p.jumpHeld && p.grounded) { p.vy=4.2; p.grounded=false; }
    p.jumpHeld=input.brakeOrUp;
    p.vy-=9.81*dt/steps;
    p.y+=p.vy*dt/steps;
    if(p.y<=floor) { p.y=floor; p.vy=0; p.grounded=true; }
    else p.grounded=false;
  }
  p.speed=distance/Math.max(dt,0.001);
  if(p.speed>0.15) {
    const target=Math.atan2(p.vx,p.vz);
    p.yaw+=angleDelta(p.yaw,target)*(1-Math.exp(-12*dt));
    p.phase+=distance*(input.boostOrDown ? 3.15 : 4.3);
  }
  return distance;
}
export function toggleUnderground(p:FootState):boolean {
  if(p.underground) {
    if(Math.hypot(p.x-U.entranceX,p.z+74)>9) return false;
    p.underground=false; p.x=U.entranceX; p.z=U.entranceZ+3;
    p.y=getDriveSurfaceHeight(p.x,p.z);
  } else {
    if(Math.hypot(p.x-U.entranceX,p.z-U.entranceZ)>8) return false;
    p.underground=true; p.x=U.entranceX; p.z=-74; p.y=U.floorY;
  }
  p.vx=p.vz=p.vy=0; p.grounded=true; p.jumpHeld=false;
  return true;
}

export { createCharacter } from './characterModel';

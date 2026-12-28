import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGES, getFlightGroundHeight, getBridgeDeckY } from './terrain';
import { createInitialHelicopterState, stepHelicopterPhysics } from './physics';
import type { InputState } from './types';

const forward:InputState={
  forward:true, backward:false, left:false, right:false,
  brakeOrUp:false, boostOrDown:false, pitchUp:false, pitchDown:false,
};

test('helicopter can cross below Abdoun Bridge without snapping onto its deck',()=>{
  const bridge=BRIDGES[0], z=20;
  assert.ok(getFlightGroundHeight(bridge.x,z,5)<10);
  assert.ok(getFlightGroundHeight(bridge.x,z,35)>=getBridgeDeckY(bridge,bridge.x,z));
  const heli=createInitialHelicopterState();
  Object.assign(heli,{x:bridge.x-25,z,y:5,targetAlt:5,yaw:Math.PI/2,vx:35,vz:0});
  for(let i=0;i<65;i++) stepHelicopterPhysics(heli,forward,1/60);
  assert.ok(heli.x>bridge.x+10,`crossed bridge at x=${heli.x}`);
  assert.ok(heli.y<10,`remained below deck at y=${heli.y}`);
});

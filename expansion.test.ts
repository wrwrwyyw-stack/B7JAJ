import test from 'node:test';
import assert from 'node:assert/strict';
import { createFoot, stepFoot, toggleUnderground } from './character';
import { createBoatState, stepBoat } from './boats';
import { EXPANSION_SITES as S, UNDERGROUND as U } from './expansionData';
import { getTerrainHeight, getDriveSurfaceHeight, WATER_LEVEL, WORLD_PLAY_RADIUS } from './terrain';
import type { InputState } from './types';

const input=():InputState=>({forward:false,backward:false,left:false,right:false,
  brakeOrUp:false,boostOrDown:false,pitchUp:false,pitchDown:false});

test('new districts are within the playable world and have usable surfaces',()=>{
  for(const s of Object.values(S)) {
    assert.ok(Math.hypot(s.x,s.z)<WORLD_PLAY_RADIUS);
    assert.equal(getTerrainHeight(s.x,s.z),s.height);
  }
  assert.ok(getTerrainHeight(S.berk.x+230,S.berk.z)<WATER_LEVEL);
  assert.ok(getTerrainHeight(2080,300)<WATER_LEVEL);
  assert.equal(getDriveSurfaceHeight(S.berk.x,S.berk.z+110),S.berk.height+0.46);
});
test('walking, sprinting and jumping remain grounded after landing',()=>{
  const p=createFoot(S.japan.x,S.japan.z+100,0), keys=input();
  keys.forward=true; keys.boostOrDown=true;
  const z=p.z;
  for(let i=0;i<30;i++) stepFoot(p,keys,1/60,true);
  assert.ok(p.z>z+1);
  keys.brakeOrUp=true; stepFoot(p,keys,1/60,true);
  assert.equal(p.grounded,false);
  keys.forward=false; keys.brakeOrUp=false;
  for(let i=0;i<120;i++) stepFoot(p,keys,1/60,true);
  assert.equal(p.grounded,true);
});
test('underground entrance and exit require proximity',()=>{
  const p=createFoot(U.entranceX,U.entranceZ,0);
  assert.equal(toggleUnderground(p),true);
  assert.equal(p.y,U.floorY);
  p.x=U.minX;
  assert.equal(toggleUnderground(p),false);
  p.x=U.entranceX;
  assert.equal(toggleUnderground(p),true);
  assert.equal(p.underground,false);
});
test('boats accelerate on open water and stay out of land',()=>{
  const b=createBoatState(), keys=input();
  keys.forward=true;
  const x=b.x;
  for(let i=0;i<30;i++) stepBoat(b,keys,1/60,true);
  assert.ok(b.x>x);
  assert.ok(getTerrainHeight(b.x,b.z)<WATER_LEVEL);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { waterSample } from './waterSimulation';
import { GLASS_PASSAGE as P, insideGlassPassage } from './marineData';
import { getDriveSurfaceHeight, WATER_LEVEL } from './terrain';
import { createFoot, stepFoot } from './character';
import type { InputState } from './types';
const input:InputState={forward:false,backward:false,left:false,right:false,brakeOrUp:false,boostOrDown:false,pitchUp:false,pitchDown:false};

test('wave slopes match height derivatives',()=>{
  const x=14,z=-9,t=5,e=.001,s=waterSample(x,z,t);
  assert.ok(Math.abs((waterSample(x+e,z,t).y-waterSample(x-e,z,t).y)/(2*e)-s.dx)<1e-6);
  assert.ok(Math.abs((waterSample(x,z+e,t).y-waterSample(x,z-e,t).y)/(2*e)-s.dz)<1e-6);
});
test('glass passage has a walkable floor below water',()=>{
  assert.ok(insideGlassPassage(P.x,P.z));
  assert.equal(getDriveSurfaceHeight(P.x,P.z,P.floor),P.floor);
});
test('swimmers can dive and return to the surface',()=>{
  const p=createFoot(P.x+15,P.z,0);p.y=WATER_LEVEL-.72;
  for(let i=0;i<60;i++)stepFoot(p,{...input,boostOrDown:true},1/60,false);
  assert.ok(p.swimming && p.y<WATER_LEVEL-2);
  const depth=p.y;
  for(let i=0;i<60;i++)stepFoot(p,{...input,brakeOrUp:true},1/60,false);
  assert.ok(p.y>depth+1);
});

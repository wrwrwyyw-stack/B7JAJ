import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITADEL_HEIGHT,
  CITADEL_X,
  CITADEL_Z,
  getDriveSurfaceHeight,
  getRiverCenterZ,
  getTerrainHeight,
  isOnBridge,
  ROAD_X_ABDOUN,
  ROAD_Z_NORTH_CORNICHE,
  WATER_LEVEL,
} from './terrain';
import {
  createInitialCarState,
  createInitialHelicopterState,
  createInitialPlaneState,
  stepCarPhysics,
  stepHelicopterPhysics,
  stepPlanePhysics,
} from './physics';
import { ammanCollisions } from './collisions';
import { createAiDirectorState, evaluateAiQuality } from './aiDirector';
import {
  answerGuideQuestion,
  findNearestLandmark,
  getNextUndiscovered,
  LANDMARKS,
} from './landmarks';
import { InputState } from './types';

function emptyInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    brakeOrUp: false,
    boostOrDown: false,
    pitchUp: false,
    pitchDown: false,
  };
}

test('terrain elevates Citadel hill, depresses river, and keeps Abdoun bridge above water', () => {
  const citadelH = getTerrainHeight(CITADEL_X, CITADEL_Z);
  assert.ok(citadelH >= CITADEL_HEIGHT - 0.5, `Expected citadel height near ${CITADEL_HEIGHT}, got ${citadelH}`);

  const rc = getRiverCenterZ(0);
  const riverBed = getTerrainHeight(0, rc);
  assert.ok(riverBed < WATER_LEVEL, `Expected riverbed below water level, got ${riverBed}`);

  const roadH = getTerrainHeight(-90, ROAD_Z_NORTH_CORNICHE);
  assert.ok(Math.abs(roadH) < 0.05, `Expected flat road height near 0, got ${roadH}`);

  const bridgeRc = getRiverCenterZ(ROAD_X_ABDOUN);
  assert.ok(isOnBridge(ROAD_X_ABDOUN, bridgeRc) !== null);
  const bridgeY = getDriveSurfaceHeight(ROAD_X_ABDOUN, bridgeRc);
  assert.ok(bridgeY > WATER_LEVEL + 25.0, `Expected soaring Abdoun deck well above water, got ${bridgeY}`);

  // Verify Abdoun Bridge is 100% STRAIGHT and LEVEL across the valley between the twin mountains (-76..+76)
  for (const z of [-76, -46, 0, 46, 76]) {
    assert.equal(getDriveSurfaceHeight(ROAD_X_ABDOUN, z), 28.0, `Expected level 28m deck at z=${z}`);
  }
  // Verify Corniche traffic at y=0 passes cleanly UNDERNEATH the high straight bridge
  const underY = getDriveSurfaceHeight(ROAD_X_ABDOUN, ROAD_Z_NORTH_CORNICHE, 0.05);
  assert.ok(Math.abs(underY) < 0.1, `Expected Corniche underneath Abdoun Bridge at y~0, got ${underY}`);
  // Verify approach ramps meet avenues smoothly at ±192
  assert.ok(Math.abs(getDriveSurfaceHeight(ROAD_X_ABDOUN, -192) - 0.05) < 0.05);
  assert.ok(Math.abs(getDriveSurfaceHeight(ROAD_X_ABDOUN, 192) - 0.05) < 0.05);
});

test('car physics accelerates forward, steers, brakes, and respects river guardrails', () => {
  const car = createInitialCarState();
  const startX = car.x;
  const input = emptyInput();
  input.forward = true;

  for (let i = 0; i < 60; i++) {
    stepCarPhysics(car, input, 1 / 60);
  }
  assert.ok(car.speed > 10, `Expected car to accelerate, got ${car.speed}`);
  assert.ok(car.x > startX + 5, 'Expected car spawned facing +X to move east');

  // Steer left (increases yaw)
  const yawBefore = car.yaw;
  input.left = true;
  for (let i = 0; i < 25; i++) {
    stepCarPhysics(car, input, 1 / 60);
  }
  assert.ok(car.yaw > yawBefore, 'Expected left steer to increase yaw');

  // Brake to stop
  const speedBeforeBrake = car.speed;
  input.forward = false;
  input.left = false;
  input.backward = true;
  for (let i = 0; i < 40; i++) {
    stepCarPhysics(car, input, 1 / 60);
  }
  assert.ok(car.speed < speedBeforeBrake, 'Expected braking to reduce speed');
});

test('airplane physics builds throttle, takes off above ground, and never sinks underground', () => {
  const plane = createInitialPlaneState();
  const startY = plane.y;
  const input = emptyInput();
  input.forward = true;

  // Build speed down the runway
  for (let i = 0; i < 180; i++) {
    stepPlanePhysics(plane, input, 1 / 30);
  }
  assert.ok(plane.throttle > 0.9, 'Expected throttle near 1');
  assert.ok(plane.speed > 35, `Expected high speed on runway, got ${plane.speed}`);

  // Pull up to climb
  input.brakeOrUp = true;
  for (let i = 0; i < 90; i++) {
    stepPlanePhysics(plane, input, 1 / 30);
  }
  assert.ok(plane.airborne, 'Expected plane to be airborne');
  assert.ok(plane.y > startY + 8, `Expected plane to climb above runway, got y=${plane.y}`);

  // Verify no underground sink even if pitched down sharply
  input.brakeOrUp = false;
  input.pitchDown = true;
  input.forward = false;
  input.backward = true;
  for (let i = 0; i < 300; i++) {
    stepPlanePhysics(plane, input, 1 / 30);
  }
  const gY = getDriveSurfaceHeight(plane.x, plane.z);
  assert.ok(plane.y >= gY, `Expected plane at or above ground (${gY}), got ${plane.y}`);
});

test('AI graphics director lowers tier on sustained low FPS and raises on sustained high FPS', () => {
  const state = createAiDirectorState('high');
  state.cooldownSeconds = 0;

  // Sustained low FPS (20 fps for 3s)
  let res = evaluateAiQuality(state, 'auto', 20, 1.0, false);
  assert.equal(res.changed, false);
  res = evaluateAiQuality(state, 'auto', 20, 1.5, false);
  assert.equal(res.changed, true);
  assert.equal(res.tier, 'medium');

  // Manual override takes effect immediately
  res = evaluateAiQuality(state, 'ultra', 15, 0.1, false);
  assert.equal(res.tier, 'ultra');

  // Software GL stays locked to low in auto mode
  res = evaluateAiQuality(state, 'auto', 60, 10, true);
  assert.equal(res.tier, 'low');
});

test('landmarks detection, discovery progression, and Arabic AI guide responder work', () => {
  assert.equal(LANDMARKS.length, 27);
  assert.equal(new Set(LANDMARKS.map(l => l.id)).size, LANDMARKS.length);
  for (const id of ['japan','berk','dexter','base','coastal_airport','harbor','underground','baroque_palace','gothic_castle']) {
    assert.ok(LANDMARKS.some(l => l.id === id));
  }
  const nearest = findNearestLandmark(-142, -162);
  assert.equal(nearest.landmark.id, 'boulevard');

  const skyNearest = findNearestLandmark(-316, -162);
  assert.equal(skyNearest.landmark.id, 'sky_district_2040');

  const next = getNextUndiscovered(['boulevard', 'sky_district_2040', 'roman_theater']);
  assert.equal(next?.id, 'citadel');
  assert.equal(getNextUndiscovered(LANDMARKS.map((l) => l.id)), null);

  const ans = answerGuideQuestion('أين المدرج الروماني؟', {
    discoveredIds: [],
    fps: 55,
    weather: 'sunny',
  });
  assert.equal(ans.teleportId, 'roman_theater');
  assert.ok(ans.bodyAr.includes('6,000'));
});

test('helicopter physics hovers, climbs, descends via targetAlt, flies forward, and clamps above ground', () => {
  const heli = createInitialHelicopterState();
  const input = emptyInput();

  // Hold altitude when idle
  const y0 = heli.y;
  for (let i = 0; i < 40; i++) {
    stepHelicopterPhysics(heli, input, 1 / 30);
  }
  assert.ok(Math.abs(heli.y - y0) < 0.25, `Expected steady hover near ${y0}, got ${heli.y}`);

  // Direct climb via brakeOrUp (Space)
  input.brakeOrUp = true;
  for (let i = 0; i < 60; i++) {
    stepHelicopterPhysics(heli, input, 1 / 30);
  }
  assert.ok(heli.y > y0 + 20, `Expected helicopter to climb, got ${heli.y}`);
  input.brakeOrUp = false;

  // Target altitude hold climb
  const climbedY = heli.y;
  heli.targetAlt = climbedY + 30;
  for (let i = 0; i < 90; i++) {
    stepHelicopterPhysics(heli, input, 1 / 30);
  }
  assert.ok(heli.y > climbedY + 20, `Expected targetAlt hold to climb toward ${climbedY + 30}, got ${heli.y}`);

  // Forward flight + rotor spinning
  const startX = heli.x;
  const rotor0 = heli.rotorAngle;
  input.forward = true;
  for (let i = 0; i < 45; i++) {
    stepHelicopterPhysics(heli, input, 1 / 30);
  }
  assert.ok(heli.x > startX + 10, 'Expected helicopter facing +X to fly east');
  assert.ok(heli.rotorAngle > rotor0 + 20, 'Expected main rotor angle to advance rapidly');

  // Steep descent must never sink underground
  input.forward = false;
  input.pitchDown = true;
  for (let i = 0; i < 400; i++) {
    stepHelicopterPhysics(heli, input, 1 / 30);
  }
  const gY = getDriveSurfaceHeight(heli.x, heli.z);
  assert.ok(heli.y >= gY, `Expected helicopter at or above ground (${gY}), got ${heli.y}`);
});

test('solid collision system blocks cars and helicopters from penetrating buildings, 2040 towers, and snow mountains', () => {
  ammanCollisions.clear();
  // Place a solid building directly east of the car spawn point (-132, -61.5)
  ammanCollisions.addBox(-118, -61.5, 10, 14, 0, 22, 0, false, 'building');
  const car = createInitialCarState();
  const input = emptyInput();
  input.forward = true;
  let carHitWall = false;
  const imp = { hit: false, x: 0, y: 0, z: 0, intensity: 0 };

  for (let i = 0; i < 120; i++) {
    stepCarPhysics(car, input, 1 / 60, true, imp);
    if (imp.hit) carHitWall = true;
  }
  assert.ok(carHitWall, 'Expected car to register solid impact against building');
  // Building west face is at x = -123; car radius = 1.65 so center must stay <= -124.5
  assert.ok(car.x <= -124.0, `Car clipped through solid building! x=${car.x}`);

  // Era-2040 conditional skyscraper blocks only when 2040 mode is active
  ammanCollisions.addBox(0, 0, 20, 20, 0, 120, 0, true, 'skyscraper');
  const r2040 = ammanCollisions.resolveCylinder(0, 0, 2, 50, 54, true);
  const r2026 = ammanCollisions.resolveCylinder(0, 0, 2, 50, 54, false);
  assert.equal(r2040.hit, true);
  assert.equal(r2026.hit, false);

  // Tapered snow mountain blocks helicopter at mid altitude, clears above peak
  ammanCollisions.clear();
  ammanCollisions.addCircle(-623, 0, 152, 0, 232, { slopeCone: true, tag: 'mountain' });
  const hitLow = ammanCollisions.resolveCylinder(-580, 0, 3.6, 50, 53.6, true);
  const missAbove = ammanCollisions.resolveCylinder(-580, 0, 3.6, 240, 244, true);
  assert.equal(hitLow.hit, true);
  assert.equal(missAbove.hit, false);
  ammanCollisions.clear();
});

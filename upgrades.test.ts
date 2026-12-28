import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeGearAndRpm,
  computeSlopeGravityAccel,
  computeSurfaceGripMultiplier,
  createInitialCarState,
} from './physics.ts';
import { parseQualityMode, QUALITY_TIERS } from './aiDirector.ts';

test('car initial state initializes transmission and suspension cleanly', () => {
  const car = createInitialCarState();
  assert.equal(car.gear, 1);
  assert.ok(car.rpm >= 0.1 && car.rpm <= 0.2);
  assert.equal(car.suspensionOffset, 0);
  assert.equal(car.suspensionVel, 0);
});

test('automatic gear & RPM progression climbs smoothly from G1 to G6', () => {
  const idle = computeGearAndRpm(0);
  assert.equal(idle.gear, 1);
  assert.equal(idle.rpm, 0.14);

  const g1 = computeGearAndRpm(8);
  const g3 = computeGearAndRpm(28);
  const g6 = computeGearAndRpm(62, true);
  assert.equal(g1.gear, 1);
  assert.equal(g3.gear, 3);
  assert.equal(g6.gear, 6);
  assert.ok(g6.rpm >= 0.24 && g6.rpm <= 0.98);
});

test('slope gravity resists uphill climbs and assists downhill runs', () => {
  assert.equal(computeSlopeGravityAccel(0), 0);
  assert.ok(computeSlopeGravityAccel(0.25) < 0, 'uphill should decelerate');
  assert.ok(computeSlopeGravityAccel(-0.25) > 0, 'downhill should accelerate');
});

test('weather lowers tire grip progressively without dropping below safe floor', () => {
  const dry = computeSurfaceGripMultiplier(0, 0, 0);
  const rain = computeSurfaceGripMultiplier(1, 0, 0);
  const snow = computeSurfaceGripMultiplier(0, 1, 0);
  const extreme = computeSurfaceGripMultiplier(1, 1, 1);
  assert.equal(dry, 1);
  assert.ok(rain < dry && snow < rain);
  assert.ok(extreme >= 0.52);
});

test('quality tier parsing and progressive shadow/bloom scaling', () => {
  assert.equal(parseQualityMode('ultra'), 'ultra');
  assert.equal(parseQualityMode('low'), 'low');
  assert.equal(parseQualityMode('invalid-value'), 'auto');
  assert.equal(parseQualityMode(null), 'auto');

  assert.equal(QUALITY_TIERS.low.bloomEnabled, false);
  assert.equal(QUALITY_TIERS.low.shadows, false);
  assert.equal(QUALITY_TIERS.high.bloomEnabled, true);
  assert.ok(QUALITY_TIERS.ultra.shadowFrustum > QUALITY_TIERS.low.shadowFrustum);
  assert.ok(QUALITY_TIERS.ultra.fogFarScale > QUALITY_TIERS.medium.fogFarScale);
});

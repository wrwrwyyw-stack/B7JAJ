import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMMAN_TRAFFIC_LOOPS,
  AMMAN_TRAFFIC_LOOP_SPECS,
  AMMAN_TRAFFIC_RAW_LOOPS,
  buildRightHandRectLoop,
  computeInitialTrafficSpawns,
  computeSafeTargetSpeed,
  sampleSmoothedLoop,
  type TrafficPeerSnapshot,
} from './trafficLogic';
import { ROAD_X_ABDOUN } from './terrain';

test('all Amman traffic loops strictly obey Jordan right-hand drive on every edge', () => {
  for (const spec of AMMAN_TRAFFIC_LOOP_SPECS) {
    const pts = buildRightHandRectLoop(spec);
    assert.equal(pts.length, 4, `Loop ${spec.id} must have 4 corners`);

    for (let i = 0; i < 4; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      const dx = b.x - a.x;
      const dz = b.z - a.z;

      if (Math.abs(dx) > Math.abs(dz)) {
        const centerZ = Math.abs(a.z - spec.zMin) < Math.abs(a.z - spec.zMax) ? spec.zMin : spec.zMax;
        const offsetFromCenter = a.z - centerZ;
        if (dx > 0) {
          assert.ok(offsetFromCenter > 2.5, `${spec.id} eastbound must stay on +Z side (got ${offsetFromCenter})`);
        } else {
          assert.ok(offsetFromCenter < -2.5, `${spec.id} westbound must stay on -Z side (got ${offsetFromCenter})`);
        }
      } else {
        const xRef = Math.abs(a.x - spec.xMin) < Math.abs(a.x - spec.xMax) ? spec.xMin : spec.xMax;
        const offsetFromCenter = a.x - xRef;
        if (dz > 0) {
          assert.ok(offsetFromCenter < -2.5, `${spec.id} southbound must stay on -X side (got ${offsetFromCenter})`);
        } else {
          assert.ok(offsetFromCenter > 2.5, `${spec.id} northbound must stay on +X side (got ${offsetFromCenter})`);
        }
      }
    }
  }
});

test('Abdoun Bridge serves separated northbound (+4.4) and southbound (-4.4) lanes', () => {
  let hasNorth = false;
  let hasSouth = false;

  for (const loop of AMMAN_TRAFFIC_RAW_LOOPS) {
    for (let i = 0; i < loop.waypoints.length; i++) {
      const a = loop.waypoints[i];
      const b = loop.waypoints[(i + 1) % loop.waypoints.length];
      if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.x - ROAD_X_ABDOUN) < 8) {
        if (b.z < a.z) {
          assert.ok(a.x > ROAD_X_ABDOUN + 3.5, `Northbound Abdoun lane must be +X side, got ${a.x}`);
          hasNorth = true;
        } else {
          assert.ok(a.x < ROAD_X_ABDOUN - 3.5, `Southbound Abdoun lane must be -X side, got ${a.x}`);
          hasSouth = true;
        }
      }
    }
  }

  assert.ok(hasNorth && hasSouth, 'Expected both northbound and southbound lanes on Abdoun Bridge');
});

test('smoothed loops turn smoothly without 90-degree instant yaw snaps', () => {
  for (const loop of AMMAN_TRAFFIC_LOOPS) {
    let prev = sampleSmoothedLoop(loop, 0);
    const step = 1.5;
    for (let d = step; d < loop.totalLength; d += step) {
      const cur = sampleSmoothedLoop(loop, d);
      let dYaw = cur.yaw - prev.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      assert.ok(
        Math.abs(dYaw) < 0.48,
        `Loop ${loop.id} had excessive yaw snap ${dYaw.toFixed(3)} rad at d=${d}`
      );
      prev = cur;
    }
  }
});

test('initial traffic spawns maintain guaranteed non-overlapping clearance', () => {
  const spawns = computeInitialTrafficSpawns(76, AMMAN_TRAFFIC_LOOPS, (i) => (i % 10 === 0 ? 22 : 14));
  assert.equal(spawns.length, 76);
  let minPairDist = Infinity;
  for (let i = 0; i < spawns.length; i++) {
    for (let j = i + 1; j < spawns.length; j++) {
      const d = Math.hypot(spawns[i].x - spawns[j].x, spawns[i].z - spawns[j].z);
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(minPairDist >= 11.5, `Expected non-overlapping spawns (>=11.5m), got ${minPairDist.toFixed(2)}m`);
});

test('elevation-aware traffic stops for same-level cars but ignores vehicles 28m below on Corniche', () => {
  const streetCar: TrafficPeerSnapshot = {
    id: 2,
    x: -30 + 4.4,
    y: 0,
    z: -66,
    dirX: 1,
    dirZ: 0,
    isBus: false,
    speed: 0,
  };

  // Overhead Abdoun Bridge car at y = 28m must NOT stop for streetCar at y = 0m or Corniche red light
  const bridgeSpeed = computeSafeTargetSpeed({
    id: 1,
    x: -30 + 4.4,
    y: 28,
    z: -56,
    dirX: 0,
    dirZ: -1,
    isBus: false,
    isTurn: false,
    baseSpeed: 16,
    time: 0,
    playerX: -30 + 4.4,
    playerY: 0,
    playerZ: -66,
    peers: [streetCar],
    getSignal: () => 'red',
  });
  assert.equal(bridgeSpeed, 16);

  // Same-level car behind a stopped car MUST stop cleanly
  const sameLevelCar: TrafficPeerSnapshot = {
    id: 3,
    x: -100,
    y: 0,
    z: -61.8,
    dirX: 1,
    dirZ: 0,
    isBus: false,
    speed: 0,
  };
  const trailingSpeed = computeSafeTargetSpeed({
    id: 1,
    x: -108,
    y: 0,
    z: -61.8,
    dirX: 1,
    dirZ: 0,
    isBus: false,
    isTurn: false,
    baseSpeed: 16,
    time: 0,
    playerX: 500,
    playerY: 0,
    playerZ: 500,
    peers: [sameLevelCar],
    getSignal: () => 'green',
  });
  assert.equal(trailingSpeed, 0);
});

test('vehicles yield before entering an intersection occupied by crossing traffic', () => {
  const crossingPeer: TrafficPeerSnapshot = {
    id: 2,
    x: -30,
    y: 0,
    z: -255,
    dirX: 0,
    dirZ: 1,
    isBus: false,
    speed: 10,
  };
  const approachingSpeed = computeSafeTargetSpeed({
    id: 1,
    x: -46,
    y: 0,
    z: -251.2,
    dirX: 1,
    dirZ: 0,
    isBus: false,
    isTurn: false,
    baseSpeed: 16,
    time: 0,
    playerX: 500,
    playerY: 0,
    playerZ: 500,
    peers: [crossingPeer],
    getSignal: () => 'green',
  });
  assert.equal(approachingSpeed, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGES,
  getDriveSurfaceHeight,
  getRiverCenterZ,
  getTerrainHeight,
  HIGHWAY_X_EAST,
  HIGHWAY_X_WEST,
  HIGHWAY_Z_NORTH,
  HIGHWAY_Z_SOUTH,
  isInsideSuburb,
  isOnBridge,
  isOnHighway,
  isOnRoad,
  RADIAL_EAST_END,
  RADIAL_NORTH_END,
  RADIAL_SOUTH_END,
  RADIAL_WEST_END,
  ROAD_X_ABDOUN,
  ROAD_X_EAST,
  ROAD_Z_NORTH_CORNICHE,
  SUBURB_DISTRICTS,
  WORLD_PLAY_RADIUS,
  WORLD_TERRAIN_SIZE,
} from './terrain';
import { AMMAN_TRAFFIC_LOOPS } from './trafficLogic';

test('world bounds and terrain dimensions expanded for Greater Amman', () => {
  assert.ok(WORLD_PLAY_RADIUS >= 1300, `Expected WORLD_PLAY_RADIUS >= 1300, got ${WORLD_PLAY_RADIUS}`);
  assert.ok(WORLD_TERRAIN_SIZE >= 5000, `Expected WORLD_TERRAIN_SIZE >= 5000, got ${WORLD_TERRAIN_SIZE}`);
});

test('Grand Ring Highway and all 4 radial expressways are detected and level', () => {
  const samples: [number, number][] = [
    [0, HIGHWAY_Z_NORTH],
    [0, HIGHWAY_Z_SOUTH],
    [HIGHWAY_X_WEST, -260],
    [HIGHWAY_X_EAST, 260],
    [RADIAL_WEST_END + 20, ROAD_Z_NORTH_CORNICHE],
    [RADIAL_EAST_END - 20, ROAD_Z_NORTH_CORNICHE],
    [ROAD_X_ABDOUN, RADIAL_NORTH_END + 20],
    [ROAD_X_EAST, RADIAL_SOUTH_END - 20],
  ];
  for (const [x, z] of samples) {
    assert.equal(isOnHighway(x, z), true, `Expected (${x}, ${z}) to be on highway`);
    assert.equal(isOnRoad(x, z), true, `Expected (${x}, ${z}) to be on road`);
    const h = getTerrainHeight(x, z);
    assert.ok(Math.abs(h) < 0.05, `Expected flat highway terrain at (${x}, ${z}), got y=${h}`);
  }
});

test('Grand Ring Highway includes two wide river bridges spanning the extended river', () => {
  for (const hx of [HIGHWAY_X_WEST, HIGHWAY_X_EAST]) {
    const rc = getRiverCenterZ(hx);
    const b = isOnBridge(hx, rc);
    assert.ok(b !== null, `Expected highway bridge at x=${hx}, z=${rc}`);
    assert.ok(b.halfWidth >= 14, `Expected wide highway bridge deck at x=${hx}, got halfWidth=${b.halfWidth}`);
    const deckY = getDriveSurfaceHeight(hx, rc);
    assert.ok(deckY >= 7.0, `Expected elevated highway bridge deck above river, got y=${deckY}`);
  }
  assert.ok(BRIDGES.length >= 6, `Expected >= 6 bridges including 2 outer highway bridges, got ${BRIDGES.length}`);
});

test('all 5 Greater Amman suburbs are flat, non-overlapping, and connected to the Ring Highway', () => {
  assert.equal(SUBURB_DISTRICTS.length, 5);
  for (let i = 0; i < SUBURB_DISTRICTS.length; i++) {
    const s = SUBURB_DISTRICTS[i];
    assert.equal(isInsideSuburb(s.cx, s.cz)?.id, s.id);
    const h = getTerrainHeight(s.cx, s.cz);
    assert.ok(Math.abs(h) < 0.05, `Expected flat suburb ground at ${s.id} (${s.cx}, ${s.cz}), got ${h}`);
    assert.equal(
      isOnHighway(s.connector.x1, s.connector.z1, 2),
      true,
      `Expected suburb ${s.id} connector start to meet Grand Ring Highway`
    );
    assert.equal(
      isOnRoad(s.connector.x2, s.connector.z2, 2),
      true,
      `Expected suburb ${s.id} connector end to be drivable road`
    );
    for (let j = i + 1; j < SUBURB_DISTRICTS.length; j++) {
      const o = SUBURB_DISTRICTS[j];
      const overlapX = Math.abs(s.cx - o.cx) < s.halfW + o.halfW;
      const overlapZ = Math.abs(s.cz - o.cz) < s.halfD + o.halfD;
      assert.equal(overlapX && overlapZ, false, `Suburbs ${s.id} and ${o.id} overlap!`);
    }
  }
});

test('traffic network covers both downtown and outer Grand Ring Highway loops', () => {
  const ids = new Set(AMMAN_TRAFFIC_LOOPS.map((l) => l.id));
  assert.ok(ids.has('ring_highway_cw'));
  assert.ok(ids.has('ring_highway_ccw'));
  assert.ok(ids.has('highway_west_link_cw'));
  assert.ok(ids.has('highway_east_link_cw'));
  assert.equal(AMMAN_TRAFFIC_LOOPS.length, 12);
});

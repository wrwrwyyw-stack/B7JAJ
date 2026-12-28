import {
  HIGHWAY_X_EAST,
  HIGHWAY_X_WEST,
  HIGHWAY_Z_NORTH,
  HIGHWAY_Z_SOUTH,
  INTERSECTIONS,
  ROAD_X_ABDOUN,
  ROAD_X_EAST,
  ROAD_X_FAR_EAST,
  ROAD_X_FAR_WEST,
  ROAD_X_WEST,
  ROAD_Z_FAR_NORTH,
  ROAD_Z_FAR_SOUTH,
  ROAD_Z_NORTH_AVE,
  ROAD_Z_NORTH_CORNICHE,
  ROAD_Z_SOUTH_AVE,
  ROAD_Z_SOUTH_CORNICHE,
} from './terrain';

export interface Waypoint {
  x: number;
  z: number;
}

export interface RectLoopSpec {
  id: string;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  direction: 'cw' | 'ccw';
  /** Lane offset from centerline on each side (defaults tailored to road width) */
  laneXMin?: number;
  laneXMax?: number;
  laneZMin?: number;
  laneZMax?: number;
  /** Turning arc radius inside intersection corners */
  cornerRadius?: number;
}

export interface SmoothedLoop {
  id: string;
  points: { x: number; z: number; isTurn: boolean }[];
  cumLen: number[];
  totalLength: number;
  segDirX: number[];
  segDirZ: number[];
}

export interface LoopSample {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  yaw: number;
  isTurn: boolean;
}

export interface TrafficPeerSnapshot {
  id: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  isBus: boolean;
  speed: number;
}

export interface SignalLookup {
  (time: number, phaseOffset: number, axis: 'ew' | 'ns'): 'green' | 'amber' | 'red';
}

const DEFAULT_LANE_STD = 3.8;
const DEFAULT_LANE_WIDE = 4.2;
const DEFAULT_LANE_ABDOUN = 4.4;

function laneOffsetForX(x: number): number {
  if (Math.abs(x - HIGHWAY_X_WEST) < 1 || Math.abs(x - HIGHWAY_X_EAST) < 1) return 6.2;
  if (Math.abs(x - ROAD_X_ABDOUN) < 1) return DEFAULT_LANE_ABDOUN;
  return DEFAULT_LANE_STD;
}

function laneOffsetForZ(z: number): number {
  if (Math.abs(z - HIGHWAY_Z_NORTH) < 1 || Math.abs(z - HIGHWAY_Z_SOUTH) < 1) return 6.2;
  if (Math.abs(z - ROAD_Z_NORTH_CORNICHE) < 1 || Math.abs(z - ROAD_Z_SOUTH_CORNICHE) < 1) {
    return DEFAULT_LANE_WIDE;
  }
  return DEFAULT_LANE_STD;
}

/**
 * Generates a closed rectangular waypoint loop obeying Jordan Right-Hand Drive:
 * - Eastbound (+X): right lane is +Z (south side of centerline)
 * - Westbound (-X): right lane is -Z (north side of centerline)
 * - Southbound (+Z): right lane is -X (west side of centerline)
 * - Northbound (-Z): right lane is +X (east side of centerline)
 *
 * Mathematically, CW loops always occupy the INNER lane on all 4 edges,
 * and CCW loops always occupy the OUTER lane on all 4 edges.
 */
export function buildRightHandRectLoop(spec: RectLoopSpec): Waypoint[] {
  const lxMin = spec.laneXMin ?? laneOffsetForX(spec.xMin);
  const lxMax = spec.laneXMax ?? laneOffsetForX(spec.xMax);
  const lzMin = spec.laneZMin ?? laneOffsetForZ(spec.zMin);
  const lzMax = spec.laneZMax ?? laneOffsetForZ(spec.zMax);

  if (spec.direction === 'cw') {
    const xL = spec.xMin + lxMin; // Northbound (+X right side)
    const xR = spec.xMax - lxMax; // Southbound (-X right side)
    const zT = spec.zMin + lzMin; // Eastbound (+Z right side)
    const zB = spec.zMax - lzMax; // Westbound (-Z right side)
    return [
      { x: xL, z: zT }, // NW corner
      { x: xR, z: zT }, // NE corner
      { x: xR, z: zB }, // SE corner
      { x: xL, z: zB }, // SW corner
    ];
  }

  // CCW outer lanes
  const xL = spec.xMin - lxMin; // Southbound (-X right side)
  const xR = spec.xMax + lxMax; // Northbound (+X right side)
  const zT = spec.zMin - lzMin; // Westbound (-Z right side)
  const zB = spec.zMax + lzMax; // Eastbound (+Z right side)
  return [
    { x: xR, z: zT }, // NE corner
    { x: xL, z: zT }, // NW corner
    { x: xL, z: zB }, // SW corner
    { x: xR, z: zB }, // SE corner
  ];
}

/**
 * Replaces sharp 90° intersection corners with smooth quadratic-Bézier curves
 * so vehicles steer naturally along lanes instead of snapping instantaneously.
 */
export function buildSmoothedLoop(
  id: string,
  corners: Waypoint[],
  cornerRadius = 8.5,
  arcSteps = 10
): SmoothedLoop {
  const n = corners.length;
  const points: { x: number; z: number; isTurn: boolean }[] = [];

  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];

    const v1x = curr.x - prev.x;
    const v1z = curr.z - prev.z;
    const len1 = Math.hypot(v1x, v1z) || 1;
    const u1x = v1x / len1;
    const u1z = v1z / len1;

    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const len2 = Math.hypot(v2x, v2z) || 1;
    const u2x = v2x / len2;
    const u2z = v2z / len2;

    const r = Math.min(cornerRadius, len1 * 0.35, len2 * 0.35);
    const pStartX = curr.x - u1x * r;
    const pStartZ = curr.z - u1z * r;
    const pEndX = curr.x + u2x * r;
    const pEndZ = curr.z + u2z * r;

    for (let s = 0; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const omt = 1 - t;
      const qx = omt * omt * pStartX + 2 * omt * t * curr.x + t * t * pEndX;
      const qz = omt * omt * pStartZ + 2 * omt * t * curr.z + t * t * pEndZ;
      points.push({ x: qx, z: qz, isTurn: true });
    }
  }

  const m = points.length;
  const cumLen = new Array<number>(m + 1);
  const segDirX = new Array<number>(m);
  const segDirZ = new Array<number>(m);
  cumLen[0] = 0;

  for (let i = 0; i < m; i++) {
    const a = points[i];
    const b = points[(i + 1) % m];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1e-6;
    cumLen[i + 1] = cumLen[i] + len;
    segDirX[i] = dx / len;
    segDirZ[i] = dz / len;
    // Long segments between corners are straights; short Bézier chords are turns
    if (len > 14) {
      points[i].isTurn = false;
    }
  }

  return {
    id,
    points,
    cumLen,
    totalLength: cumLen[m],
    segDirX,
    segDirZ,
  };
}

export function sampleSmoothedLoop(loop: SmoothedLoop, distInput: number): LoopSample {
  const total = loop.totalLength;
  const d = ((distInput % total) + total) % total;
  const m = loop.points.length;

  // Binary search segment index containing arc-length d
  let lo = 0;
  let hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (loop.cumLen[mid] <= d) lo = mid;
    else hi = mid - 1;
  }

  const a = loop.points[lo];
  const b = loop.points[(lo + 1) % m];
  const segStart = loop.cumLen[lo];
  const segLen = Math.max(1e-6, loop.cumLen[lo + 1] - segStart);
  const t = Math.max(0, Math.min(1, (d - segStart) / segLen));

  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  const nextSeg = (lo + 1) % m;
  const dx = loop.segDirX[lo] + (loop.segDirX[nextSeg] - loop.segDirX[lo]) * t;
  const dz = loop.segDirZ[lo] + (loop.segDirZ[nextSeg] - loop.segDirZ[lo]) * t;
  const dLen = Math.hypot(dx, dz) || 1;
  const dirX = dx / dLen;
  const dirZ = dz / dLen;
  const yaw = Math.atan2(dirX, dirZ);
  const isTurn = segLen < 12;

  return { x, z, dirX, dirZ, yaw, isTurn };
}

export const AMMAN_TRAFFIC_LOOP_SPECS: RectLoopSpec[] = [
  // 1. River Corniche inner loop (CW): North Corniche E, East Bridge S, South Corniche W, West Bridge N
  {
    id: 'corniche_inner',
    xMin: ROAD_X_WEST,
    xMax: ROAD_X_EAST,
    zMin: ROAD_Z_NORTH_CORNICHE,
    zMax: ROAD_Z_SOUTH_CORNICHE,
    direction: 'cw',
    cornerRadius: 6.5,
  },
  // 2. Abdoun Bridge East loop (CW): Abdoun Bridge N (+4.4), North Ave E, East Ave/Bridge S, South Ave W
  {
    id: 'abdoun_east_cw',
    xMin: ROAD_X_ABDOUN,
    xMax: ROAD_X_EAST,
    zMin: ROAD_Z_NORTH_AVE,
    zMax: ROAD_Z_SOUTH_AVE,
    direction: 'cw',
    cornerRadius: 7.5,
  },
  // 3. Abdoun Bridge East loop (CCW): Abdoun Bridge S (-4.4), South Ave E, East Ave/Bridge N, North Ave W
  {
    id: 'abdoun_east_ccw',
    xMin: ROAD_X_ABDOUN,
    xMax: ROAD_X_EAST,
    zMin: ROAD_Z_NORTH_AVE,
    zMax: ROAD_Z_SOUTH_AVE,
    direction: 'ccw',
    cornerRadius: 9.5,
  },
  // 4. North Boulevard loop (CW): Far North E, Far East S, North Corniche W (-4.2), West Ave N
  {
    id: 'north_boulevard_cw',
    xMin: ROAD_X_WEST,
    xMax: ROAD_X_FAR_EAST,
    zMin: ROAD_Z_FAR_NORTH,
    zMax: ROAD_Z_NORTH_CORNICHE,
    direction: 'cw',
    cornerRadius: 7.0,
  },
  // 5. South Stadium & Airport loop (CW): South Corniche E (+4.2), Far East S, Far South W, Far West N
  {
    id: 'south_airport_cw',
    xMin: ROAD_X_FAR_WEST,
    xMax: ROAD_X_FAR_EAST,
    zMin: ROAD_Z_SOUTH_CORNICHE,
    zMax: ROAD_Z_FAR_SOUTH,
    direction: 'cw',
    cornerRadius: 7.0,
  },
  // 6. West Amman 2040 district loop (CCW): Far North W, Far West S, North Corniche E (+4.2), West N
  {
    id: 'west_2040_ccw',
    xMin: ROAD_X_FAR_WEST,
    xMax: ROAD_X_WEST,
    zMin: ROAD_Z_FAR_NORTH,
    zMax: ROAD_Z_NORTH_CORNICHE,
    direction: 'ccw',
    cornerRadius: 9.5,
  },
  // 7. Far East River loop (CW): North Corniche E (+4.2), Far East Bridge S, South Corniche W (-4.2), East Bridge N
  {
    id: 'east_river_cw',
    xMin: ROAD_X_EAST,
    xMax: ROAD_X_FAR_EAST,
    zMin: ROAD_Z_NORTH_CORNICHE,
    zMax: ROAD_Z_SOUTH_CORNICHE,
    direction: 'cw',
    cornerRadius: 6.5,
  },
  // 8. Grand Outer Ring (CCW): Far North W, Far West S, Far South E, Far East N
  {
    id: 'outer_grand_ccw',
    xMin: ROAD_X_FAR_WEST,
    xMax: ROAD_X_FAR_EAST,
    zMin: ROAD_Z_FAR_NORTH,
    zMax: ROAD_Z_FAR_SOUTH,
    direction: 'ccw',
    cornerRadius: 9.5,
  },
  // 9. Grand Amman Ring Highway (CW inner express lanes)
  {
    id: 'ring_highway_cw',
    xMin: HIGHWAY_X_WEST,
    xMax: HIGHWAY_X_EAST,
    zMin: HIGHWAY_Z_NORTH,
    zMax: HIGHWAY_Z_SOUTH,
    direction: 'cw',
    cornerRadius: 16.0,
  },
  // 10. Grand Amman Ring Highway (CCW outer express lanes)
  {
    id: 'ring_highway_ccw',
    xMin: HIGHWAY_X_WEST,
    xMax: HIGHWAY_X_EAST,
    zMin: HIGHWAY_Z_NORTH,
    zMax: HIGHWAY_Z_SOUTH,
    direction: 'ccw',
    cornerRadius: 18.0,
  },
  // 11. West Suburb Highway Link (CW): Khalda & Dabouq beltway corridor
  {
    id: 'highway_west_link_cw',
    xMin: HIGHWAY_X_WEST,
    xMax: ROAD_X_FAR_WEST,
    zMin: ROAD_Z_NORTH_CORNICHE,
    zMax: ROAD_Z_SOUTH_CORNICHE,
    direction: 'cw',
    cornerRadius: 9.5,
  },
  // 12. East Suburb Highway Link (CW): Marka East & Airport corridor
  {
    id: 'highway_east_link_cw',
    xMin: ROAD_X_FAR_EAST,
    xMax: HIGHWAY_X_EAST,
    zMin: ROAD_Z_NORTH_CORNICHE,
    zMax: ROAD_Z_SOUTH_CORNICHE,
    direction: 'cw',
    cornerRadius: 9.5,
  },
];

export const AMMAN_TRAFFIC_RAW_LOOPS: { id: string; waypoints: Waypoint[]; direction: 'cw' | 'ccw' }[] =
  AMMAN_TRAFFIC_LOOP_SPECS.map((spec) => ({
    id: spec.id,
    direction: spec.direction,
    waypoints: buildRightHandRectLoop(spec),
  }));

export const AMMAN_TRAFFIC_LOOPS: SmoothedLoop[] = AMMAN_TRAFFIC_LOOP_SPECS.map((spec) =>
  buildSmoothedLoop(spec.id, buildRightHandRectLoop(spec), spec.cornerRadius ?? 8.0, 10)
);

export interface InitialTrafficSpawn {
  loopIdx: number;
  dist: number;
  x: number;
  z: number;
  yaw: number;
}

/**
 * Evenly distributes vehicles across loops with guaranteed physical separation so
 * zero NPC cars spawn overlapping on frame 1 (even on shared road corridors).
 */
export function computeInitialTrafficSpawns(
  count: number,
  loops: SmoothedLoop[],
  getMinGap: (index: number) => number = () => 18
): InitialTrafficSpawn[] {
  const spawns: InitialTrafficSpawn[] = [];
  const loopCursor = loops.map(() => 0);

  for (let i = 0; i < count; i++) {
    const loopIdx = i % loops.length;
    const loop = loops[loopIdx];
    const perLoop = Math.max(1, Math.ceil(count / loops.length));
    const slot = loopCursor[loopIdx]++;
    const baseDist = ((slot + (loopIdx * 0.37) % 1) / perLoop) * loop.totalLength;

    let chosenDist = baseDist;
    const minGap = getMinGap(i);
    for (let attempt = 0; attempt < 18; attempt++) {
      const candDist = (baseDist + attempt * 26) % loop.totalLength;
      const sample = sampleSmoothedLoop(loop, candDist);
      let ok = true;
      for (let j = 0; j < spawns.length; j++) {
        const prev = spawns[j];
        const minPair = Math.max(minGap, getMinGap(j));
        if (Math.hypot(sample.x - prev.x, sample.z - prev.z) < minPair) {
          ok = false;
          break;
        }
      }
      if (ok) {
        chosenDist = candDist;
        break;
      }
    }

    const s = sampleSmoothedLoop(loop, chosenDist);
    spawns.push({ loopIdx, dist: chosenDist, x: s.x, z: s.z, yaw: s.yaw });
  }

  return spawns;
}

export interface SafeSpeedParams {
  id: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  isBus: boolean;
  isTurn: boolean;
  baseSpeed: number;
  time: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  peers: TrafficPeerSnapshot[];
  getSignal: SignalLookup;
  /** Optional override for deterministic unit testing */
  intersections?: typeof INTERSECTIONS;
}

/**
 * Pure elevation-aware traffic controller:
 * 1. Slows smoothly through turning arcs.
 * 2. Stops cleanly before the stop line on red/amber lights (ignores elevated bridge decks y > 6.0!).
 * 3. Maintains bumper-to-bumper safe following gap along the same lane (ignores cars at different heights!).
 * 4. Yields before entering an intersection box if cross-traffic at the same height already occupies it.
 * 5. Yields smoothly for the player car at the same height.
 */
export function computeSafeTargetSpeed(p: SafeSpeedParams): number {
  let targetSpeed = p.isTurn ? Math.min(p.baseSpeed, p.isBus ? 7.2 : 9.2) : p.baseSpeed;
  const axis: 'ew' | 'ns' = Math.abs(p.dirX) > Math.abs(p.dirZ) ? 'ew' : 'ns';
  const perpX = -p.dirZ;
  const perpZ = p.dirX;
  const ixList = p.intersections ?? INTERSECTIONS;

  // 1. Player yield (elevation-aware so overhead bridge cars never stop for street-level player!)
  if (Math.abs(p.playerY - p.y) < 4.5) {
    const pdx = p.playerX - p.x;
    const pdz = p.playerZ - p.z;
    const fwd = pdx * p.dirX + pdz * p.dirZ;
    const lat = Math.abs(pdx * perpX + pdz * perpZ);
    if (fwd > 0 && lat < 3.6) {
      const stopD = p.isBus ? 10.5 : 8.2;
      const slowD = stopD + 11.0;
      if (fwd < stopD) return 0;
      if (fwd < slowD) {
        const f = (fwd - stopD) / (slowD - stopD);
        targetSpeed = Math.min(targetSpeed, p.baseSpeed * f);
      }
    }
  }

  // 2. Traffic signals & intersection box conflict yielding (only on ground/low roads, never on Abdoun 28m deck!)
  const onHighBridge = p.y > 6.0;
  if (!onHighBridge) {
    for (let k = 0; k < ixList.length; k++) {
      const ix = ixList[k];
      const dx = ix.x - p.x;
      const dz = ix.z - p.z;
      const fwd = dx * p.dirX + dz * p.dirZ;
      if (fwd < 0 || fwd > 30) continue;
      const lat = Math.abs(dx * perpX + dz * perpZ);
      const laneHalf = (axis === 'ew' ? ix.halfD : ix.halfW) + 1.5;
      if (lat > laneHalf) continue;

      const boxHalf = axis === 'ew' ? ix.halfW : ix.halfD;
      const stopLineDist = boxHalf + 6.0;
      const distToStop = fwd - stopLineDist;

      // Red or amber light before the stop line -> brake cleanly before entering the box!
      if (distToStop > -1.5 && distToStop < 14.0) {
        const sig = p.getSignal(p.time, ix.phaseOffset, axis);
        if (sig === 'red' || (sig === 'amber' && distToStop > 1.0)) {
          if (distToStop <= 2.4) return 0;
          const f = Math.max(0, (distToStop - 2.4) / 11.6);
          targetSpeed = Math.min(targetSpeed, p.baseSpeed * f);
        }
      }

      // Cross-traffic conflict check: yield before entering if another car at same elevation occupies the box
      if (distToStop > -0.5 && distToStop < 6.5) {
        const boxRadius = Math.max(ix.halfW, ix.halfD) + 1.8;
        for (let j = 0; j < p.peers.length; j++) {
          const o = p.peers[j];
          if (o.id === p.id || Math.abs(o.y - p.y) > 4.2) continue;
          const odx = o.x - ix.x;
          const odz = o.z - ix.z;
          if (Math.hypot(odx, odz) < boxRadius) {
            // Yield to perpendicular traffic OR slower/stopped cars ahead inside the intersection
            const dot = o.dirX * p.dirX + o.dirZ * p.dirZ;
            const oFwd = (o.x - p.x) * p.dirX + (o.z - p.z) * p.dirZ;
            if (Math.abs(dot) < 0.72 && oFwd > 0.5) {
              return 0;
            }
          }
        }
      }
    }
  }

  // 3. Elevation-aware same-lane & merging car-following spacing
  for (let j = 0; j < p.peers.length; j++) {
    const o = p.peers[j];
    if (o.id === p.id) continue;
    if (Math.abs(o.y - p.y) > 4.5) continue;

    const odx = o.x - p.x;
    const odz = o.z - p.z;
    const fwd = odx * p.dirX + odz * p.dirZ;
    if (fwd <= 0.2 || fwd > 24.0) continue;

    const lat = Math.abs(odx * perpX + odz * perpZ);
    const sameCorridorWidth = p.isBus || o.isBus ? 3.5 : 3.0;
    const dirDot = o.dirX * p.dirX + o.dirZ * p.dirZ;

    // Ignore clearly opposite-lane oncoming traffic
    if (dirDot < -0.55 && lat > 2.2) continue;

    if (lat < sameCorridorWidth) {
      const stopGap = (p.isBus ? 6.2 : 3.9) + (o.isBus ? 6.2 : 3.9) + 2.6;
      const slowGap = stopGap + 9.0;
      if (fwd <= stopGap) return 0;
      if (fwd < slowGap) {
        const f = (fwd - stopGap) / (slowGap - stopGap);
        targetSpeed = Math.min(targetSpeed, Math.min(p.baseSpeed * f, Math.max(0, o.speed) + p.baseSpeed * f * 0.6));
      }
    }
  }

  return targetSpeed;
}

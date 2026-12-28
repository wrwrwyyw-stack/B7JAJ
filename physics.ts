import { CarState, DroneState, HelicopterState, InputState, PlaneState } from './types';
import { ammanCollisions, PushResult } from './collisions';
import {
  getDriveSurfaceHeight,
  getFlightGroundHeight,
  getBridgeDeckY,
  getRiverDistance,
  isOnBridge,
  RIVER_HALF_WIDTH,
  ROAD_Z_NORTH_CORNICHE,
  RUNWAY_Z,
  WORLD_PLAY_RADIUS,
} from './terrain';

export interface ImpactEvent {
  hit: boolean;
  x: number;
  y: number;
  z: number;
  intensity: number;
  tag?: string;
}

const _pushOut: PushResult = { hit: false, x: 0, z: 0, nx: 0, nz: 0, penetration: 0 };

export function createInitialCarState(): CarState {
  // Spawn on open North Corniche Avenue facing East (+X) toward Abdoun Bridge, Mosque & 2040 Monorail
  const x = -132;
  const z = ROAD_Z_NORTH_CORNICHE + 4.5;
  return {
    x,
    y: getDriveSurfaceHeight(x, z),
    z,
    vx: 0,
    vz: 0,
    speed: 0,
    yaw: Math.PI * 0.5,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    wheelSpin: 0,
    grounded: true,
    braking: false,
    drifting: false,
    boosting: false,
    impactTrauma: 0,
    gear: 1,
    rpm: 0.14,
    suspensionOffset: 0,
    suspensionVel: 0,
  };
}

export function createInitialPlaneState(): PlaneState {
  const x = 64;
  const z = RUNWAY_Z;
  return {
    x,
    y: getDriveSurfaceHeight(x, z) + 0.05,
    z,
    speed: 0,
    throttle: 0,
    yaw: Math.PI * 0.5,
    pitch: 0,
    roll: 0,
    airborne: false,
    gearDeployed: true,
    impactTrauma: 0,
  };
}

export function createInitialHelicopterState(): HelicopterState {
  const x = -60;
  const z = -92;
  return {
    x,
    y: 46,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI * 0.5,
    pitch: 0,
    roll: 0,
    rotorAngle: 0,
    targetAlt: 46,
  };
}

export function createInitialDroneState(): DroneState {
  return {
    x: -110,
    y: 58,
    z: -42,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI * 0.42,
    pitch: -0.22,
  };
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface CarWeatherContext {
  rainFactor?: number;
  dustFactor?: number;
  snowFactor?: number;
}

const GEAR_MAX_SPEEDS = [0, 12, 22, 32, 43, 55, 72];

/** Pure helper computing automatic transmission gear (1..6) and normalized engine RPM (0.14..0.98). */
export function computeGearAndRpm(speedMs: number, boosting = false): { gear: number; rpm: number } {
  const s = Math.max(0, speedMs);
  if (s < 0.8) return { gear: 1, rpm: 0.14 };
  let gear = 1;
  while (gear < 6 && s > GEAR_MAX_SPEEDS[gear]) {
    gear += 1;
  }
  const minS = gear === 1 ? 0 : GEAR_MAX_SPEEDS[gear - 1] * 0.72;
  const maxS = GEAR_MAX_SPEEDS[gear] * (boosting ? 1.06 : 1.0);
  const ratio = clamp((s - minS) / Math.max(1, maxS - minS), 0, 1);
  return { gear, rpm: clamp(0.24 + ratio * 0.72, 0.14, 0.98) };
}

/** Pure helper returning longitudinal gravitational acceleration along a road slope (negative when climbing uphill). */
export function computeSlopeGravityAccel(slopeSin: number): number {
  const val = -clamp(slopeSin, -0.55, 0.55) * 14.5;
  return Math.abs(val) < 1e-9 ? 0 : val;
}

/** Pure helper returning lateral tire grip multiplier based on rain, snow, and sandstorm weather. */
export function computeSurfaceGripMultiplier(
  rainFactor = 0,
  snowFactor = 0,
  dustFactor = 0
): number {
  const penalty = rainFactor * 0.24 + snowFactor * 0.36 + dustFactor * 0.14;
  return clamp(1 - penalty, 0.52, 1.0);
}

// High-precision car physics with 4-corner wheel elevation sampling, slope gravity, gears, spring suspension & weather grip
export function stepCarPhysics(
  car: CarState,
  input: InputState,
  rawDt: number,
  era2040Active = true,
  impactOut?: ImpactEvent,
  weatherCtx?: CarWeatherContext
): number {
  if (impactOut) impactOut.hit = false;
  const dt = Math.min(rawDt, 0.05);
  if (dt <= 0) return 0;

  const prevX = car.x;
  const prevZ = car.z;
  const prevY = car.y;
  car.impactTrauma = Math.max(0, car.impactTrauma - dt * 2.2);

  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const rx = Math.cos(car.yaw);
  const rz = -Math.sin(car.yaw);

  let fwdVel = car.vx * fx + car.vz * fz;
  let latVel = car.vx * rx + car.vz * rz;

  const boosting = input.boostOrDown && input.forward;
  car.boosting = boosting;
  const maxSpeed = boosting ? 68 : 48; // snappy scale feel across larger city (~245 / 172 km/h)
  const maxReverse = -16;
  const accelForce = boosting ? 42 : 28;
  const brakeForce = 42;

  car.braking = false;
  car.drifting = false;

  if (input.forward) {
    if (fwdVel < -1.0) {
      fwdVel += brakeForce * dt;
      car.braking = true;
    } else {
      fwdVel += accelForce * dt;
    }
  } else if (input.backward) {
    if (fwdVel > 1.0) {
      fwdVel -= brakeForce * dt;
      car.braking = true;
    } else {
      fwdVel -= 18 * dt;
    }
  } else {
    // Natural coasting drag
    const drag = Math.sign(fwdVel) * Math.min(Math.abs(fwdVel), 9.0 * dt);
    fwdVel -= drag;
  }

  // Handbrake drift
  if (input.brakeOrUp) {
    car.braking = true;
    const hb = Math.sign(fwdVel) * Math.min(Math.abs(fwdVel), 26 * dt);
    fwdVel -= hb;
    if (Math.abs(fwdVel) > 10 && (input.left || input.right)) {
      car.drifting = true;
    }
  }

  // Slope gravity contribution along current hill pitch (uphill resists, downhill accelerates)
  const slopeAccel = computeSlopeGravityAccel(-Math.sin(car.pitch));
  fwdVel += slopeAccel * dt;

  // Subtle quadratic aero drag
  fwdVel -= fwdVel * Math.abs(fwdVel) * 0.0038 * dt;
  fwdVel = clamp(fwdVel, maxReverse, maxSpeed);

  // Smooth progressive steering curve (nimble at low speed, stable at highway speed)
  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const speedRatio = clamp(Math.abs(fwdVel) / maxSpeed, 0, 1);
  const maxSteer = 0.62 - speedRatio * 0.28;
  const steerRate = steerInput !== 0 ? 12 : 16;
  car.steerAngle = damp(car.steerAngle, steerInput * maxSteer, steerRate, dt);

  if (Math.abs(fwdVel) > 0.2) {
    const dirSign = fwdVel >= 0 ? 1 : -1;
    const turnGain = car.drifting ? 3.15 : 2.55;
    const yawRate = turnGain * car.steerAngle * dirSign * Math.min(1, Math.abs(fwdVel) / 7);
    car.yaw += yawRate * dt;
  }

  // Crisp lateral tire grip adjusted by weather (rain / snow / sandstorm)
  const gripMult = computeSurfaceGripMultiplier(
    weatherCtx?.rainFactor ?? 0,
    weatherCtx?.snowFactor ?? 0,
    weatherCtx?.dustFactor ?? 0
  );
  const grip = (car.drifting ? 2.5 : 10.8) * gripMult;
  latVel = damp(latVel, 0, grip, dt);

  const nfx = Math.sin(car.yaw);
  const nfz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw);
  const nrz = -Math.sin(car.yaw);
  car.vx = nfx * fwdVel + nrx * latVel;
  car.vz = nfz * fwdVel + nrz * latVel;

  let nextX = car.x + car.vx * dt;
  let nextZ = car.z + car.vz * dt;

  // River embankment guardrail collision (unless driving over one of the bridges or underneath Abdoun viaduct)
  const nextBridge = isOnBridge(nextX, nextZ);
  const onHighBridge = nextBridge !== null && nextBridge.deckHeight > 10 && car.y > nextBridge.deckHeight - 8;
  const onLowBridge = nextBridge !== null && nextBridge.deckHeight <= 10;
  if (!onHighBridge && !onLowBridge) {
    const dRiver = getRiverDistance(nextX, nextZ);
    const guardDist = RIVER_HALF_WIDTH + 2.4;
    if (dRiver < guardDist) {
      const pushDir = getRiverDistance(car.x, car.z + 1) > getRiverDistance(car.x, car.z - 1) ? 1 : -1;
      nextZ = car.z + pushDir * 0.35;
      car.vz *= -0.25;
      car.vx *= 0.82;
      car.impactTrauma = Math.min(1, car.impactTrauma + Math.abs(fwdVel) / 60);
    }
  }

  // Wide city boundary
  const radial = Math.hypot(nextX, nextZ);
  if (radial > WORLD_PLAY_RADIUS) {
    const scale = WORLD_PLAY_RADIUS / radial;
    nextX *= scale;
    nextZ *= scale;
    car.vx *= -0.28;
    car.vz *= -0.28;
    car.impactTrauma = Math.min(1, car.impactTrauma + 0.25);
  }

  // Soft cliff guard
  const nextY = getDriveSurfaceHeight(nextX, nextZ, car.y);
  const currY = getDriveSurfaceHeight(car.x, car.z, car.y);
  const stepDist = Math.max(0.05, Math.hypot(nextX - car.x, nextZ - car.z));
  if ((nextY - currY) / stepDist > 0.78 && !isOnBridge(nextX, nextZ)) {
    nextX = car.x;
    nextZ = car.z;
    car.vx *= -0.25;
    car.vz *= -0.25;
    car.impactTrauma = Math.min(1, car.impactTrauma + 0.2);
  }

  // Solid static world collision (buildings, villas, landmarks, fountains, monuments, trees, piers, bus stops, poles)
  // Sub-step high-speed movement so fast turbo runs NEVER tunnel through walls!
  const carRadius = 1.65;
  const moveDist = Math.hypot(nextX - car.x, nextZ - car.z);
  const steps = moveDist > 1.0 ? Math.min(4, Math.ceil(moveDist / 0.85)) : 1;
  const startX = car.x;
  const startZ = car.z;
  const targetDx = nextX - startX;
  const targetDz = nextZ - startZ;

  let curX = startX;
  let curZ = startZ;
  for (let s = 0; s < steps; s++) {
    curX += targetDx / steps;
    curZ += targetDz / steps;
    const res = ammanCollisions.resolveCylinder(
      curX,
      curZ,
      carRadius,
      currY + 0.1,
      currY + 1.85,
      era2040Active,
      _pushOut
    );
    if (res.hit) {
      curX = res.x;
      curZ = res.z;
      const vn = car.vx * res.nx + car.vz * res.nz;
      if (vn < 0) {
        const impactSpeed = -vn;
        // Restitution bounce + realistic wall scraping friction
        const restitution = res.tag === 'tree' || res.tag === 'pole' ? 0.34 : 0.24;
        car.vx -= (1 + restitution) * vn * res.nx;
        car.vz -= (1 + restitution) * vn * res.nz;
        // Damp tangential velocity slightly when scraping a wall
        const tx = -res.nz;
        const tz = res.nx;
        const vt = car.vx * tx + car.vz * tz;
        car.vx -= tx * vt * 0.18;
        car.vz -= tz * vt * 0.18;

        if (impactSpeed > 2.2) {
          const intensity = clamp(impactSpeed / 28, 0.2, 1);
          car.impactTrauma = Math.min(1, car.impactTrauma + intensity * 0.72);
          if (impactOut) {
            impactOut.hit = true;
            impactOut.x = curX - res.nx * carRadius;
            impactOut.y = currY + 0.9;
            impactOut.z = curZ - res.nz * carRadius;
            impactOut.intensity = intensity;
            impactOut.tag = res.tag;
          }
        }
      }
      break;
    }
  }
  nextX = curX;
  nextZ = curZ;

  car.x = nextX;
  car.z = nextZ;

  // 4-corner wheel elevation sampling for ultra-smooth bridge ramp transitions
  const wbHalf = 1.4;
  const twHalf = 0.92;
  const hFront =
    (getDriveSurfaceHeight(car.x + nfx * wbHalf + nrx * twHalf, car.z + nfz * wbHalf + nrz * twHalf, currY) +
      getDriveSurfaceHeight(car.x + nfx * wbHalf - nrx * twHalf, car.z + nfz * wbHalf - nrz * twHalf, currY)) *
    0.5;
  const hRear =
    (getDriveSurfaceHeight(car.x - nfx * wbHalf + nrx * twHalf, car.z - nfz * wbHalf + nrz * twHalf, currY) +
      getDriveSurfaceHeight(car.x - nfx * wbHalf - nrx * twHalf, car.z - nfz * wbHalf - nrz * twHalf, currY)) *
    0.5;
  const hLeft =
    (getDriveSurfaceHeight(car.x + nfx * wbHalf + nrx * twHalf, car.z + nfz * wbHalf + nrz * twHalf, currY) +
      getDriveSurfaceHeight(car.x - nfx * wbHalf + nrx * twHalf, car.z - nfz * wbHalf + nrz * twHalf, currY)) *
    0.5;
  const hRight =
    (getDriveSurfaceHeight(car.x + nfx * wbHalf - nrx * twHalf, car.z + nfz * wbHalf - nrz * twHalf, currY) +
      getDriveSurfaceHeight(car.x - nfx * wbHalf - nrx * twHalf, car.z - nfz * wbHalf - nrz * twHalf, currY)) *
    0.5;

  const targetY = (hFront + hRear) * 0.5;
  car.y = damp(car.y, targetY, 22, dt);
  car.grounded = Math.abs(car.y - targetY) < 0.4;

  // Spring-damper chassis suspension impulse from elevation changes & curbs
  const yDelta = car.y - prevY;
  const suspForce = -car.suspensionOffset * 58 - car.suspensionVel * 11 - clamp(yDelta, -0.35, 0.35) * 28;
  car.suspensionVel += suspForce * dt;
  car.suspensionOffset = clamp(car.suspensionOffset + car.suspensionVel * dt, -0.22, 0.22);

  const slopePitch = -Math.atan2(hFront - hRear, wbHalf * 2);
  const slopeRoll = Math.atan2(hRight - hLeft, twHalf * 2);
  const accelPitch = input.forward ? (boosting ? -0.062 : -0.036) : car.braking && Math.abs(fwdVel) > 2 ? 0.06 : 0;
  const turnRoll = -car.steerAngle * clamp(fwdVel / 22, -1, 1) * 0.14;

  car.pitch = damp(car.pitch, slopePitch + accelPitch, 11, dt);
  car.roll = damp(car.roll, slopeRoll + turnRoll, 11, dt);
  car.speed = Math.hypot(car.vx, car.vz);
  const tx = computeGearAndRpm(car.speed, boosting);
  car.gear = tx.gear;
  car.rpm = damp(car.rpm, tx.rpm, 10, dt);
  car.wheelSpin += (fwdVel / 0.38) * dt;

  return Math.hypot(car.x - prevX, car.z - prevZ);
}

// Silky-smooth banking jet physics over the expanded Amman 2040 skyline
export function stepPlanePhysics(
  plane: PlaneState,
  input: InputState,
  rawDt: number,
  era2040Active = true,
  impactOut?: ImpactEvent
): number {
  if (impactOut) impactOut.hit = false;
  const dt = Math.min(rawDt, 0.05);
  if (dt <= 0) return 0;

  const prevX = plane.x;
  const prevY = plane.y;
  const prevZ = plane.z;
  plane.impactTrauma = Math.max(0, plane.impactTrauma - dt * 1.8);

  if (input.forward) {
    plane.throttle = clamp(plane.throttle + 0.72 * dt, 0, 1);
  } else if (input.backward) {
    plane.throttle = clamp(plane.throttle - 0.8 * dt, 0, 1);
  }
  if (input.boostOrDown && !plane.airborne) {
    plane.throttle = clamp(plane.throttle + 0.5 * dt, 0, 1);
  }

  const maxSpeed = 115;
  const takeoffSpeed = 30;
  const targetSpeed = plane.throttle * maxSpeed - Math.sin(plane.pitch) * 22;
  plane.speed = damp(plane.speed, clamp(targetSpeed, 0, maxSpeed + 18), plane.airborne ? 1.4 : 1.75, dt);

  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const pitchInput =
    (input.brakeOrUp || input.pitchUp ? 1 : 0) - (input.pitchDown || (input.boostOrDown && plane.airborne) ? 1 : 0);

  if (plane.airborne) {
    const targetRoll = -steerInput * 0.76;
    plane.roll = damp(plane.roll, targetRoll, 5.2, dt);
    plane.yaw -= Math.sin(plane.roll) * 1.25 * dt;

    const targetPitch = pitchInput !== 0 ? pitchInput * 0.55 : 0;
    plane.pitch = damp(plane.pitch, targetPitch, 3.8, dt);
  } else {
    plane.roll = damp(plane.roll, 0, 9, dt);
    if (plane.speed > 1.2) {
      plane.yaw += steerInput * 0.95 * Math.min(1, plane.speed / 12) * dt;
    }
    if (plane.speed >= takeoffSpeed && (input.brakeOrUp || input.pitchUp)) {
      plane.pitch = damp(plane.pitch, 0.24, 5.0, dt);
      plane.airborne = true;
    } else if (plane.speed >= takeoffSpeed + 14 && plane.throttle > 0.85) {
      plane.pitch = damp(plane.pitch, 0.14, 2.8, dt);
      plane.airborne = true;
    } else {
      plane.pitch = damp(plane.pitch, 0, 7, dt);
    }
  }

  const cosP = Math.cos(plane.pitch);
  const fx = Math.sin(plane.yaw) * cosP;
  const fy = Math.sin(plane.pitch);
  const fz = Math.cos(plane.yaw) * cosP;

  let climbRate = fy * plane.speed;
  if (plane.airborne && plane.speed < 24) {
    climbRate -= (24 - plane.speed) * 0.45;
  }

  plane.x += fx * plane.speed * dt;
  plane.y += climbRate * dt;
  plane.z += fz * plane.speed * dt;

  // Solid 3D aircraft collision against skyscrapers, towers, mountains, dome, Citadel & terminals!
  const planeRes = ammanCollisions.resolveCylinder(
    plane.x,
    plane.z,
    5.8,
    plane.y + 0.2,
    plane.y + 4.0,
    era2040Active,
    _pushOut
  );
  if (planeRes.hit) {
    plane.x = planeRes.x;
    plane.z = planeRes.z;
    plane.speed *= 0.62;
    plane.impactTrauma = Math.min(1, plane.impactTrauma + 0.65);
    // Deflect heading cleanly away from skyscraper/mountain face
    plane.yaw = Math.atan2(planeRes.nx, planeRes.nz);
    plane.y = Math.min(380, plane.y + 2.2);
    if (impactOut) {
      impactOut.hit = true;
      impactOut.x = plane.x - planeRes.nx * 5.2;
      impactOut.y = plane.y + 2.0;
      impactOut.z = plane.z - planeRes.nz * 5.2;
      impactOut.intensity = 0.85;
      impactOut.tag = planeRes.tag;
    }
  }

  plane.y = Math.min(plane.y, 460);
  const maxFlyR = WORLD_PLAY_RADIUS;
  const radial = Math.hypot(plane.x, plane.z);
  if (radial > maxFlyR) {
    const scale = maxFlyR / radial;
    plane.x *= scale;
    plane.z *= scale;
    const inwardYaw = Math.atan2(-plane.x, -plane.z);
    let diff = inwardYaw - plane.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    plane.yaw += diff * 0.08;
  }

  const groundY = getDriveSurfaceHeight(plane.x, plane.z) + 0.05;
  if (plane.y <= groundY) {
    if (plane.airborne && climbRate < -14) {
      plane.impactTrauma = 0.48;
    }
    plane.y = groundY;
    plane.airborne = false;
    plane.pitch = Math.max(0, plane.pitch);
  }

  plane.gearDeployed = plane.y - groundY < 16;

  return Math.hypot(plane.x - prevX, plane.y - prevY, plane.z - prevZ);
}

// Buttery inertial free-camera drone with acceleration & smooth deceleration
export function stepDronePhysics(
  drone: DroneState,
  input: InputState,
  rawDt: number,
  era2040Active = true
): number {
  const dt = Math.min(rawDt, 0.05);
  if (dt <= 0) return 0;

  const prevX = drone.x;
  const prevY = drone.y;
  const prevZ = drone.z;

  const targetSpeed = input.boostOrDown ? 135 : 72;
  const fx = Math.sin(drone.yaw) * Math.cos(drone.pitch);
  const fy = Math.sin(drone.pitch);
  const fz = Math.cos(drone.yaw) * Math.cos(drone.pitch);
  const rx = Math.cos(drone.yaw);
  const rz = -Math.sin(drone.yaw);

  const moveF = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const moveS = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const moveU = (input.brakeOrUp || input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0);

  const tvx = (fx * moveF + rx * moveS) * targetSpeed;
  const tvy = (fy * moveF + moveU) * targetSpeed;
  const tvz = (fz * moveF + rz * moveS) * targetSpeed;

  drone.vx = damp(drone.vx, tvx, 6.5, dt);
  drone.vy = damp(drone.vy, tvy, 6.5, dt);
  drone.vz = damp(drone.vz, tvz, 6.5, dt);

  drone.x += drone.vx * dt;
  drone.y += drone.vy * dt;
  drone.z += drone.vz * dt;

  // Prevent drone from clipping straight inside solid walls/mountains
  const dRes = ammanCollisions.resolveCylinder(drone.x, drone.z, 2.2, drone.y - 1.5, drone.y + 1.5, era2040Active, _pushOut);
  if (dRes.hit) {
    drone.x = dRes.x;
    drone.z = dRes.z;
    const vn = drone.vx * dRes.nx + drone.vz * dRes.nz;
    if (vn < 0) {
      drone.vx -= vn * dRes.nx;
      drone.vz -= vn * dRes.nz;
    }
  }

  const maxR = WORLD_PLAY_RADIUS;
  const r = Math.hypot(drone.x, drone.z);
  if (r > maxR) {
    drone.x = (drone.x / r) * maxR;
    drone.z = (drone.z / r) * maxR;
  }

  const minY = getDriveSurfaceHeight(drone.x, drone.z) + 4;
  drone.y = clamp(drone.y, minY, 440);
  drone.pitch = clamp(drone.pitch, -1.35, 1.15);

  return Math.hypot(drone.x - prevX, drone.y - prevY, drone.z - prevZ);
}

// Responsive hover-capable Helicopter physics with direct vertical altitude controls (Space/Q Up, E/Shift Down, plus targetAlt nudging!)
export function stepHelicopterPhysics(
  heli: HelicopterState,
  input: InputState,
  rawDt: number,
  era2040Active = true,
  impactOut?: ImpactEvent
): number {
  if (impactOut) impactOut.hit = false;
  const dt = Math.min(rawDt, 0.05);
  if (dt <= 0) return 0;

  const prevX = heli.x;
  const prevY = heli.y;
  const prevZ = heli.z;

  const moveF = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const moveU = (input.brakeOrUp || input.pitchUp ? 1 : 0) - (input.pitchDown || input.boostOrDown ? 1 : 0);

  heli.yaw += turn * 1.95 * dt;

  const fx = Math.sin(heli.yaw);
  const fz = Math.cos(heli.yaw);
  const maxSpeed = 48;
  const targetVx = fx * moveF * maxSpeed;
  const targetVz = fz * moveF * maxSpeed;

  heli.vx = damp(heli.vx, targetVx, 3.6, dt);
  heli.vz = damp(heli.vz, targetVz, 3.6, dt);

  let targetVy = 0;
  if (moveU !== 0) {
    targetVy = moveU * 24;
    heli.targetAlt = heli.y;
  } else if (heli.targetAlt !== null) {
    targetVy = clamp((heli.targetAlt - heli.y) * 2.4, -22, 22);
  }
  heli.vy = damp(heli.vy, targetVy, 5.5, dt);

  heli.x += heli.vx * dt;
  heli.y += heli.vy * dt;
  heli.z += heli.vz * dt;

  // Keep the rotor envelope below the deck or above it while crossing the bridge.
  const overhead=isOnBridge(heli.x,heli.z);
  if(overhead) {
    const deck=getBridgeDeckY(overhead,heli.x,heli.z), underside=deck-2.5;
    if(deck>10 && heli.y+3.6>underside && heli.y<deck+0.7) {
      if(isOnBridge(prevX,prevZ)===overhead && prevY+3.6<=underside) {
        heli.y=underside-3.6; heli.vy=Math.min(0,heli.vy); heli.targetAlt=heli.y;
      } else if(isOnBridge(prevX,prevZ)===overhead && prevY>=deck+0.7) {
        heli.y=deck+0.7; heli.vy=Math.max(0,heli.vy);
      } else {
        heli.x=prevX; heli.z=prevZ; heli.vx=0; heli.vz=0;
      }
    }
  }

  // Solid 3D helicopter collision against buildings, skyscrapers, dome, Citadel & snow-capped mountains!
  const hRes = ammanCollisions.resolveCylinder(heli.x, heli.z, 3.6, heli.y + 0.1, heli.y + 3.6, era2040Active, _pushOut);
  if (hRes.hit) {
    heli.x = hRes.x;
    heli.z = hRes.z;
    const vn = heli.vx * hRes.nx + heli.vz * hRes.nz;
    if (vn < 0) {
      const imp = -vn;
      heli.vx -= 1.38 * vn * hRes.nx;
      heli.vz -= 1.38 * vn * hRes.nz;
      if (imp > 2.5 && impactOut) {
        impactOut.hit = true;
        impactOut.x = heli.x - hRes.nx * 3.4;
        impactOut.y = heli.y + 1.8;
        impactOut.z = heli.z - hRes.nz * 3.4;
        impactOut.intensity = clamp(imp / 28, 0.25, 1);
        impactOut.tag = hRes.tag;
      }
    }
  }

  const maxR = WORLD_PLAY_RADIUS;
  const r = Math.hypot(heli.x, heli.z);
  if (r > maxR) {
    heli.x = (heli.x / r) * maxR;
    heli.z = (heli.z / r) * maxR;
  }

  const groundY = getFlightGroundHeight(heli.x, heli.z, heli.y) + 0.1;
  heli.y = clamp(heli.y, groundY, 440);
  if (heli.targetAlt !== null) {
    heli.targetAlt = clamp(heli.targetAlt, groundY, 440);
  }

  // Realistic forward pitch & banking roll
  heli.pitch = damp(heli.pitch, moveF * 0.22, 6.0, dt);
  heli.roll = damp(heli.roll, -turn * 0.28, 6.0, dt);
  heli.rotorAngle += dt * 26.0;

  return Math.hypot(heli.x - prevX, heli.y - prevY, heli.z - prevZ);
}

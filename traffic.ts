import * as THREE from 'three';
import { getDriveSurfaceHeight } from './terrain';
import {
  AMMAN_TRAFFIC_LOOPS,
  computeInitialTrafficSpawns,
  computeSafeTargetSpeed,
  sampleSmoothedLoop,
  SmoothedLoop,
  TrafficPeerSnapshot,
} from './trafficLogic';
import {
  createPlayerHelicopterMesh,
  createPlayerPlaneMesh,
  PlayerHelicopterMesh,
  PlayerPlaneMesh,
} from './vehicles3d';
import { getSignalState } from './worldBuilder';

interface TrafficAgent {
  id: number;
  loop: SmoothedLoop;
  dist: number;
  baseSpeed: number;
  speed: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  yaw: number;
  pitch: number;
  isBus: boolean;
  isTaxi: boolean;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  // Physical displacement / crash recoil when slammed by the player!
  offX: number;
  offZ: number;
  bumpVx: number;
  bumpVz: number;
  bumpYaw: number;
  stunTimer: number;
}

const MAX_TRAFFIC = 76;

// Authentic Amman traffic palette (heavy presence of iconic Amman yellow taxis!)
const TRAFFIC_PALETTE = [
  0xf2b705, // Amman yellow taxi
  0xf4f5f7, // Pearl white
  0xd0d5dc, // Silver metallic
  0x252b34, // Charcoal obsidian
  0x1d4f8f, // Royal blue
  0x8e242b, // Deep burgundy
  0xe4dfd3, // Warm sand
  0xf2b705, // Amman yellow taxi
  0x525b66, // Graphite
  0x2a6953, // Forest green
];

// Sculpt realistic contoured sedan silhouette via ExtrudeGeometry (faces +Z)
function createRealisticCarBodyGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.15, 0.25);
  s.lineTo(2.15, 0.25);
  s.lineTo(2.22, 0.62);
  s.lineTo(1.85, 0.86);
  s.lineTo(0.88, 0.94);  // hood -> windshield base
  s.lineTo(0.28, 1.38);  // sloped windshield
  s.lineTo(-0.85, 1.38); // roof
  s.lineTo(-1.45, 0.96); // sloped rear window
  s.lineTo(-2.05, 0.9);  // trunk deck
  s.lineTo(-2.22, 0.58);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Center Z depth around 0, then rotate so front hood (+X in shape) faces +Z!
  geo.translate(0, 0, -0.88);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function overlapsCar(x:number,z:number,dx:number,dz:number,bus:boolean, o:TrafficPeerSnapshot) {
  const axes = [[dx,dz],[-dz,dx],[o.dirX,o.dirZ],[-o.dirZ,o.dirX]];
  const ax = bus ? 5.8 : 2.1, aw = bus ? 1.3 : 0.96, bx = o.isBus ? 5.8 : 2.1, bw = o.isBus ? 1.3 : 0.96;
  for (const [u,v] of axes) {
    const a = ax*Math.abs(u*dx+v*dz)+aw*Math.abs(-u*dz+v*dx);
    const b = bx*Math.abs(u*o.dirX+v*o.dirZ)+bw*Math.abs(-u*o.dirZ+v*o.dirX);
    if (Math.abs((x-o.x)*u+(z-o.z)*v) > a+b+0.12) return false;
  }
  return true;
}

export interface VehicleCollisionHit {
  hit: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  impactX: number;
  impactY: number;
  impactZ: number;
  intensity: number;
}

export interface TrafficSystem {
  setActiveCount: (count: number) => void;
  update: (time: number, dt: number, nightFactor: number, playerX: number, playerZ: number, playerY?: number) => void;
  resolvePlayerCarCollision: (
    px: number,
    py: number,
    pz: number,
    pvx: number,
    pvz: number,
    playerRadius?: number
  ) => VehicleCollisionHit;
  resolvePlayerAirCollision: (
    px: number,
    py: number,
    pz: number,
    radius: number
  ) => { hit: boolean; nx: number; nz: number; x: number; z: number };
}

export function createTrafficSystem(scene: THREE.Scene, shadowTex: THREE.Texture): TrafficSystem {
  const spawns = computeInitialTrafficSpawns(
    MAX_TRAFFIC,
    AMMAN_TRAFFIC_LOOPS,
    (i) => (i % 10 === 0 ? 22 : 14)
  );
  const agents: TrafficAgent[] = [];
  const peerSnapshots: TrafficPeerSnapshot[] = [];

  for (let i = 0; i < MAX_TRAFFIC; i++) {
    const sp = spawns[i];
    const loop = AMMAN_TRAFFIC_LOOPS[sp.loopIdx];
    const isBus = i % 10 === 0;
    const isSuv = !isBus && i % 4 === 1;
    const paletteHex = TRAFFIC_PALETTE[i % TRAFFIC_PALETTE.length];
    const isTaxi = !isBus && paletteHex === 0xf2b705;
    const sample = sampleSmoothedLoop(loop, sp.dist);
    const y = getDriveSurfaceHeight(sample.x, sample.z);
    const isHighwayLoop = loop.id.startsWith('ring_highway_');
    const speedBonus = isHighwayLoop ? 7.5 : 0;
    agents.push({
      id: i,
      loop,
      dist: sp.dist,
      baseSpeed: (isBus ? 10.5 : 13.5 + (i % 5) * 1.4) + speedBonus,
      speed: (isBus ? 9.5 : 12) + speedBonus * 0.8,
      x: sample.x,
      y,
      z: sample.z,
      dirX: sample.dirX,
      dirZ: sample.dirZ,
      yaw: sample.yaw,
      pitch: 0,
      isBus,
      isTaxi,
      scaleX: isBus ? 1.28 : isSuv ? 1.06 : 1.0,
      scaleY: isBus ? 1.85 : isSuv ? 1.18 : 1.0,
      scaleZ: isBus ? 2.15 : isSuv ? 1.05 : 1.0,
      offX: 0,
      offZ: 0,
      bumpVx: 0,
      bumpVz: 0,
      bumpYaw: 0,
      stunTimer: 0,
    });
    peerSnapshots.push({
      id: i,
      x: sample.x,
      y,
      z: sample.z,
      dirX: sample.dirX,
      dirZ: sample.dirZ,
      isBus,
      speed: 12,
    });
  }

  // Realistic multi-part instanced cars (contoured body + tinted glass + 4 tires/rims + LED headlights + crimson taillights + taxi roof beacon!)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.85,
  });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.1, metalness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e8, roughness: 0.2, metalness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c8, emissiveIntensity: 0.35 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xff1e1e, emissiveIntensity: 0.35 });
  const taxiMat = new THREE.MeshStandardMaterial({ color: 0xfffae0, emissive: 0xffcf40, emissiveIntensity: 0.95 });

  const bodyInst = new THREE.InstancedMesh(createRealisticCarBodyGeo(), bodyMat, MAX_TRAFFIC);
  const cabinInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.74, 0.36, 1.98), cabinMat, MAX_TRAFFIC);
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelInst = new THREE.InstancedMesh(wheelGeo, tireMat, MAX_TRAFFIC * 4);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.26, 7);
  rimGeo.rotateZ(Math.PI / 2);
  const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, MAX_TRAFFIC * 4);
  const headInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), headMat, MAX_TRAFFIC);
  const tailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.54, 0.16, 0.1), tailMat, MAX_TRAFFIC);
  const taxiInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.2, 0.24), taxiMat, MAX_TRAFFIC);

  for (let i = 0; i < MAX_TRAFFIC; i++) {
    const hex = agents[i].isBus ? 0x1a5fa8 : TRAFFIC_PALETTE[i % TRAFFIC_PALETTE.length];
    _color.setHex(hex);
    bodyInst.setColorAt(i, _color);
  }
  bodyInst.instanceColor!.needsUpdate = true;

  [bodyInst, cabinInst, wheelInst, rimInst, headInst, tailInst, taxiInst].forEach((m) => {
    m.frustumCulled = false;
    scene.add(m);
  });

  // 2 ambient cruising airliners flying gracefully over the expanded Amman 2040 skyline
  const ambientPlanes: { mesh: PlayerPlaneMesh; radius: number; height: number; speed: number; phase: number }[] = [
    { mesh: createPlayerPlaneMesh(shadowTex, true), radius: 440, height: 165, speed: 0.065, phase: 0.4 },
    { mesh: createPlayerPlaneMesh(shadowTex, true), radius: 520, height: 205, speed: -0.052, phase: 3.5 },
  ];
  ambientPlanes.forEach((ap) => scene.add(ap.mesh.root));

  // 4 patrolling animated helicopters (Police, News, Rescue & Royal VIP) with spinning rotors!
  const ambientHelis: {
    mesh: PlayerHelicopterMesh;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    height: number;
    speed: number;
    phase: number;
  }[] = [
    { mesh: createPlayerHelicopterMesh(shadowTex, 0x1b4f8c, true), cx: -142, cz: -145, rx: 135, rz: 95, height: 84, speed: 0.24, phase: 0.2 },
    { mesh: createPlayerHelicopterMesh(shadowTex, 0xb8292f, true), cx: 120, cz: -85, rx: 185, rz: 125, height: 68, speed: -0.2, phase: 1.8 },
    { mesh: createPlayerHelicopterMesh(shadowTex, 0xf2f4f7, true), cx: -320, cz: 30, rx: 165, rz: 110, height: 112, speed: 0.17, phase: 3.2 },
    { mesh: createPlayerHelicopterMesh(shadowTex, 0x266b46, true), cx: 195, cz: 145, rx: 155, rz: 105, height: 78, speed: -0.22, phase: 4.9 },
  ];
  ambientHelis.forEach((ah) => scene.add(ah.mesh.root));

  let activeCount = 44;

  return {
    setActiveCount: (count: number) => {
      activeCount = Math.max(12, Math.min(MAX_TRAFFIC, count));
      bodyInst.count = activeCount;
      cabinInst.count = activeCount;
      wheelInst.count = activeCount * 4;
      rimInst.count = activeCount * 4;
      headInst.count = activeCount;
      tailInst.count = activeCount;
      taxiInst.count = activeCount;
    },
    update: (time, dt, nightFactor, playerX, playerZ, playerY = 0) => {
      headMat.emissiveIntensity = 0.35 + nightFactor * 2.8;
      tailMat.emissiveIntensity = 0.35 + nightFactor * 2.2;

      // Refresh reusable peer snapshot array (zero GC) so spacing & intersection checks see current frame positions
      peerSnapshots.length = activeCount;
      for (let i = 0; i < activeCount; i++) {
        const ag = agents[i];
        let snap = peerSnapshots[i];
        if (!snap) {
          snap = {
            id: ag.id,
            x: ag.x,
            y: ag.y,
            z: ag.z,
            dirX: ag.dirX,
            dirZ: ag.dirZ,
            isBus: ag.isBus,
            speed: ag.speed,
          };
          peerSnapshots[i] = snap;
        } else {
          snap.id = ag.id;
          snap.x = ag.x;
          snap.y = ag.y;
          snap.z = ag.z;
          snap.dirX = ag.dirX;
          snap.dirZ = ag.dirZ;
          snap.isBus = ag.isBus;
          snap.speed = ag.speed;
        }
      }

      for (let i = 0; i < activeCount; i++) {
        const ag = agents[i];
        const curSample = sampleSmoothedLoop(ag.loop, ag.dist);
        let targetSpeed = computeSafeTargetSpeed({
          id: ag.id,
          x: ag.x,
          y: ag.y,
          z: ag.z,
          dirX: curSample.dirX,
          dirZ: curSample.dirZ,
          isBus: ag.isBus,
          isTurn: curSample.isTurn,
          baseSpeed: ag.baseSpeed,
          time,
          playerX,
          playerY,
          playerZ,
          peers: peerSnapshots,
          getSignal: getSignalState,
        });

        // Handle post-crash recoil recovery
        if (ag.stunTimer > 0) {
          ag.stunTimer = Math.max(0, ag.stunTimer - dt);
          targetSpeed = 0;
        }
        const dampRec = Math.exp(-3.5 * dt);
        ag.offX = (ag.offX + ag.bumpVx * dt) * (ag.stunTimer > 0 ? 1 : Math.exp(-1.4 * dt));
        ag.offZ = (ag.offZ + ag.bumpVz * dt) * (ag.stunTimer > 0 ? 1 : Math.exp(-1.4 * dt));
        ag.bumpVx *= dampRec;
        ag.bumpVz *= dampRec;
        ag.bumpYaw *= Math.exp(-2.2 * dt);

        const brakeRate = targetSpeed < ag.speed ? 7.5 : 3.8;
        ag.speed += (targetSpeed - ag.speed) * Math.min(1, dt * brakeRate);
        if (ag.speed < 0.08 && targetSpeed === 0) ag.speed = 0;

        const nextDist = (ag.dist + ag.speed * dt) % ag.loop.totalLength;
        const proposed = sampleSmoothedLoop(ag.loop, nextDist);
        const blocked = peerSnapshots.some(o => o.id !== ag.id && Math.abs(o.y-ag.y)<4.2 &&
          (proposed.x+ag.offX-o.x)**2+(proposed.z+ag.offZ-o.z)**2 < 225 &&
          overlapsCar(proposed.x+ag.offX,proposed.z+ag.offZ,proposed.dirX,proposed.dirZ,ag.isBus,o) &&
          (!overlapsCar(ag.x,ag.z,ag.dirX,ag.dirZ,ag.isBus,o) ||
           Math.hypot(proposed.x+ag.offX-o.x,proposed.z+ag.offZ-o.z)<Math.hypot(ag.x-o.x,ag.z-o.z)));
        if (blocked) ag.speed = 0;
        else ag.dist = nextDist;
        const nextSample = sampleSmoothedLoop(ag.loop, ag.dist);
        ag.x = nextSample.x + ag.offX;
        ag.z = nextSample.z + ag.offZ;
        ag.dirX = nextSample.dirX;
        ag.dirZ = nextSample.dirZ;
        ag.y = getDriveSurfaceHeight(ag.x, ag.z, ag.y);

        // Smooth shortest-angle yaw interpolation around curves & recoil recovery
        const desiredYaw = nextSample.yaw + ag.bumpYaw;
        let dYaw = desiredYaw - ag.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        ag.yaw += dYaw * Math.min(1, dt * 11.0);

        // Keep live peer snapshot updated immediately so following cars in the same tick see exact spacing
        const liveSnap = peerSnapshots[i];
        liveSnap.x = ag.x;
        liveSnap.y = ag.y;
        liveSnap.z = ag.z;
        liveSnap.dirX = ag.dirX;
        liveSnap.dirZ = ag.dirZ;
        liveSnap.speed = ag.speed;

        const sinY = Math.sin(ag.yaw);
        const cosY = Math.cos(ag.yaw);
        const rightX = cosY;
        const rightZ = -sinY;

        const aheadY = getDriveSurfaceHeight(ag.x + sinY * 2.4, ag.z + cosY * 2.4, ag.y);
        ag.pitch = -Math.atan2(aheadY - ag.y, 2.4);

        // Sculpted lower+upper chassis body
        _dummy.position.set(ag.x, ag.y + 0.08, ag.z);
        _dummy.rotation.set(ag.pitch, ag.yaw, 0, 'YXZ');
        _dummy.scale.set(ag.scaleX, ag.scaleY, ag.scaleZ);
        _dummy.updateMatrix();
        bodyInst.setMatrixAt(i, _dummy.matrix);

        // Tinted glass greenhouse
        _dummy.position.set(
          ag.x + sinY * (ag.isBus ? 0.1 : -0.25) * ag.scaleZ,
          ag.y + (ag.isBus ? 2.02 : 1.15 * ag.scaleY),
          ag.z + cosY * (ag.isBus ? 0.1 : -0.25) * ag.scaleZ
        );
        _dummy.scale.set(ag.scaleX * (ag.isBus ? 1.04 : 0.99), ag.scaleY * (ag.isBus ? 1.25 : 1.0), ag.scaleZ * (ag.isBus ? 1.85 : 0.95));
        _dummy.updateMatrix();
        cabinInst.setMatrixAt(i, _dummy.matrix);

        // 4 real tires & bright silver alloy rims
        const wOffX = 0.9 * ag.scaleX;
        const wOffZ = 1.38 * ag.scaleZ;
        const wheelPositions: [number, number][] = [
          [wOffX, wOffZ],
          [-wOffX, wOffZ],
          [wOffX, -wOffZ],
          [-wOffX, -wOffZ],
        ];
        for (let w = 0; w < 4; w++) {
          const lx = wheelPositions[w][0];
          const lz = wheelPositions[w][1];
          _dummy.position.set(
            ag.x + rightX * lx + sinY * lz,
            ag.y + 0.35,
            ag.z + rightZ * lx + cosY * lz
          );
          _dummy.rotation.set(ag.pitch, ag.yaw, 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          wheelInst.setMatrixAt(i * 4 + w, _dummy.matrix);
          rimInst.setMatrixAt(i * 4 + w, _dummy.matrix);
        }

        // LED Headlights
        _dummy.position.set(ag.x + sinY * 2.26 * ag.scaleZ, ag.y + 0.62 * (ag.isBus ? 1.15 : 1), ag.z + cosY * 2.26 * ag.scaleZ);
        _dummy.scale.set(ag.scaleX, 1, 1);
        _dummy.updateMatrix();
        headInst.setMatrixAt(i, _dummy.matrix);

        // Crimson Taillights
        _dummy.position.set(ag.x - sinY * 2.28 * ag.scaleZ, ag.y + 0.66 * (ag.isBus ? 1.15 : 1), ag.z - cosY * 2.28 * ag.scaleZ);
        _dummy.updateMatrix();
        tailInst.setMatrixAt(i, _dummy.matrix);

        // Iconic Amman Taxi rooftop beacon (scaled to zero for non-taxis)
        if (ag.isTaxi) {
          _dummy.position.set(ag.x, ag.y + 1.54 * ag.scaleY, ag.z);
          _dummy.scale.set(1, 1, 1);
        } else {
          _dummy.scale.set(0, 0, 0);
        }
        _dummy.updateMatrix();
        taxiInst.setMatrixAt(i, _dummy.matrix);
      }

      bodyInst.instanceMatrix.needsUpdate = true;
      cabinInst.instanceMatrix.needsUpdate = true;
      wheelInst.instanceMatrix.needsUpdate = true;
      rimInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      tailInst.instanceMatrix.needsUpdate = true;
      taxiInst.instanceMatrix.needsUpdate = true;

      // Update ambient airliners orbiting Amman
      const blink = Math.sin(time * 7.5) > 0.72 ? 3.0 : 0.1;
      for (let i = 0; i < ambientPlanes.length; i++) {
        const ap = ambientPlanes[i];
        const angle = time * ap.speed + ap.phase;
        const px = Math.cos(angle) * ap.radius;
        const pz = Math.sin(angle) * ap.radius * 0.78;
        const tangentX = -Math.sin(angle) * Math.sign(ap.speed);
        const tangentZ = Math.cos(angle) * 0.78 * Math.sign(ap.speed);
        ap.mesh.root.position.set(px, ap.height + Math.sin(time * 0.4 + i) * 3, pz);
        ap.mesh.root.rotation.set(0, Math.atan2(tangentX, tangentZ), ap.speed > 0 ? -0.18 : 0.18, 'YXZ');
        ap.mesh.strobeMat.emissiveIntensity = blink;
        ap.mesh.afterburnerMat.emissiveIntensity = 0.6;
      }

      // Update patrolling helicopters with spinning main & tail rotors
      for (let i = 0; i < ambientHelis.length; i++) {
        const ah = ambientHelis[i];
        const a = time * ah.speed + ah.phase;
        const hx = ah.cx + Math.cos(a) * ah.rx;
        const hz = ah.cz + Math.sin(a) * ah.rz;
        const tx = -Math.sin(a) * ah.rx * Math.sign(ah.speed);
        const tz = Math.cos(a) * ah.rz * Math.sign(ah.speed);
        ah.mesh.root.position.set(hx, ah.height + Math.sin(time * 1.1 + i) * 3.5, hz);
        ah.mesh.root.rotation.set(0, Math.atan2(tx, tz), 0);
        ah.mesh.tiltGroup.rotation.set(0.14, 0, ah.speed > 0 ? -0.16 : 0.16, 'YXZ');
        ah.mesh.mainRotor.rotation.y += dt * 28;
        ah.mesh.tailRotor.rotation.x += dt * 42;
        ah.mesh.strobeMat.emissiveIntensity = blink;
      }
    },
    resolvePlayerCarCollision: (px, py, pz, pvx, pvz, playerRadius = 1.65) => {
      let curX = px;
      let curZ = pz;
      let curVx = pvx;
      let curVz = pvz;
      let hit = false;
      let impX = px;
      let impY = py + 0.9;
      let impZ = pz;
      let maxIntensity = 0;

      for (let i = 0; i < activeCount; i++) {
        const ag = agents[i];
        if (Math.abs(py - ag.y) > 2.8) continue;
        const agRadius = ag.isBus ? 2.65 : 1.8;
        const dx = curX - ag.x;
        const dz = curZ - ag.z;
        const minD = playerRadius + agRadius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const pen = minD - d;

          // Mass ratio: buses are much heavier than sedans!
          const agMassRatio = ag.isBus ? 0.25 : 0.62;
          const plMassRatio = 1 - agMassRatio;
          curX += nx * pen * plMassRatio;
          curZ += nz * pen * plMassRatio;
          ag.offX -= nx * pen * agMassRatio;
          ag.offZ -= nz * pen * agMassRatio;
          ag.x -= nx * pen * agMassRatio;
          ag.z -= nz * pen * agMassRatio;

          const agVx = Math.sin(ag.yaw) * ag.speed;
          const agVz = Math.cos(ag.yaw) * ag.speed;
          const rvx = curVx - agVx;
          const rvz = curVz - agVz;
          const relVn = rvx * nx + rvz * nz;

          if (relVn < 0) {
            const j = -(1 + 0.35) * relVn;
            curVx += nx * j * plMassRatio;
            curVz += nz * j * plMassRatio;
            // Knock the NPC car sideways with realistic spin recoil!
            ag.bumpVx -= nx * j * agMassRatio * 1.15;
            ag.bumpVz -= nz * j * agMassRatio * 1.15;
            ag.bumpYaw += (nx * Math.cos(ag.yaw) - nz * Math.sin(ag.yaw)) * Math.min(0.45, Math.abs(relVn) * 0.025);
            ag.speed *= 0.25;
            ag.stunTimer = Math.max(ag.stunTimer, 1.35);

            const intensity = Math.max(0.2, Math.min(1, -relVn / 24));
            if (intensity > maxIntensity) {
              maxIntensity = intensity;
              impX = curX - nx * playerRadius;
              impY = py + 0.9;
              impZ = curZ - nz * playerRadius;
            }
          }
          hit = true;
        }
      }
      return {
        hit,
        x: curX,
        z: curZ,
        vx: curVx,
        vz: curVz,
        impactX: impX,
        impactY: impY,
        impactZ: impZ,
        intensity: maxIntensity,
      };
    },
    resolvePlayerAirCollision: (px, py, pz, radius) => {
      for (let i = 0; i < ambientHelis.length; i++) {
        const p = ambientHelis[i].mesh.root.position;
        if (Math.abs(py - p.y) < 5.5) {
          const dx = px - p.x;
          const dz = pz - p.z;
          const minD = radius + 4.8;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD) {
            const d = Math.sqrt(dSq) || 1;
            const nx = dx / d;
            const nz = dz / d;
            return { hit: true, nx, nz, x: p.x + nx * minD, z: p.z + nz * minD };
          }
        }
      }
      for (let i = 0; i < ambientPlanes.length; i++) {
        const p = ambientPlanes[i].mesh.root.position;
        if (Math.abs(py - p.y) < 6.5) {
          const dx = px - p.x;
          const dz = pz - p.z;
          const minD = radius + 7.5;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD) {
            const d = Math.sqrt(dSq) || 1;
            const nx = dx / d;
            const nz = dz / d;
            return { hit: true, nx, nz, x: p.x + nx * minD, z: p.z + nz * minD };
          }
        }
      }
      return { hit: false, nx: 0, nz: 0, x: px, z: pz };
    },
  };
}

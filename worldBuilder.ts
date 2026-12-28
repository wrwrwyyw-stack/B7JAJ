import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BridgeSpec,
  BRIDGES,
  CORNICHE_WIDTH,
  getBridgeDeckY,
  getDriveSurfaceHeight,
  getRiverCenterZ,
  getRiverDistance,
  getTerrainHeight,
  INTERSECTIONS,
  isInsideLandmarkZone,
  isInsideSuburb,
  isOnHighway,
  isOnRoad,
  RIVER_HALF_WIDTH,
  ROAD_WIDTH_STD,
  ROAD_WIDTH_WIDE,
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
  WATER_LEVEL,
  WORLD_TERRAIN_SIZE,
} from './terrain';
import { buildHighwaysAndSuburbs } from './suburbs';
import { createCityStreaming } from './cityStreaming';
import { createUrbanFacades } from './urbanFacades';
import { WATER_WAVES_GLSL, waterSample } from './waterSimulation';
import { createStreetLighting } from './streetLighting';
import { createWetRoad } from './wetRoad';
import { ammanCollisions } from './collisions';
import { ProceduralTextures } from './textures';
import {
  CROWD_HEADWEAR_COLORS,
  CROWD_OUTFIT_COLORS,
  CROWD_PANTS_COLORS,
  CROWD_SKIN_COLORS,
  CrowdPose,
  generateCityCrowds,
  stepCrowdAgent,
} from './pedestrianCrowds';

export interface WorldHandles {
  streamAround: (x: number, z: number) => void;
  waterUniforms: { uTime: { value: number } };
  waterMaterial: THREE.MeshStandardMaterial;
  roadMaterial: THREE.MeshStandardMaterial;
  buildingMaterial: THREE.MeshStandardMaterial;
  lampBulbMaterial: THREE.MeshStandardMaterial;
  bridgeGlowMaterial: THREE.MeshStandardMaterial;
  update: (time: number, dt: number, nightFactor: number, rainFactor: number, x?: number, z?: number,
    quality?:'low'|'medium'|'high'|'ultra', y?:number) => void;
}

// Shared traffic-signal phase timing (cycle = 16s: 6.5s green, 1.5s amber, 8.0s red)
export function getSignalState(time: number, phaseOffset: number, axis: 'ew' | 'ns'): 'green' | 'amber' | 'red' {
  const cyc = ((time + phaseOffset + (axis === 'ns' ? 8.0 : 0)) % 16 + 16) % 16;
  if (cyc < 6.4) return 'green';
  if (cyc < 8.0) return 'amber';
  return 'red';
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildCurvedRibbonGeometry(
  xMin: number,
  xMax: number,
  segments: number,
  halfWidth: number,
  zOffsetFn: (x: number) => number,
  y: number,
  uvScaleX = 0.08,
  uvScaleY = 1
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = xMin + (xMax - xMin) * t;
    const zc = zOffsetFn(x);
    const vIdx = i * 2;
    positions[vIdx * 3] = x;
    positions[vIdx * 3 + 1] = y;
    positions[vIdx * 3 + 2] = zc - halfWidth;

    positions[(vIdx + 1) * 3] = x;
    positions[(vIdx + 1) * 3 + 1] = y;
    positions[(vIdx + 1) * 3 + 2] = zc + halfWidth;

    const u = (x - xMin) * uvScaleX;
    uvs[vIdx * 2] = u;
    uvs[vIdx * 2 + 1] = 0;
    uvs[(vIdx + 1) * 2] = u;
    uvs[(vIdx + 1) * 2 + 1] = uvScaleY;

    if (i < segments) {
      indices.push(vIdx, vIdx + 1, vIdx + 2);
      indices.push(vIdx + 1, vIdx + 3, vIdx + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildQuayWallGeometry(
  xMin: number,
  xMax: number,
  segments: number,
  zOffset: number,
  yBottom: number,
  yTop: number,
  flipNormal: boolean
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const x = xMin + ((xMax - xMin) * i) / segments;
    const z = getRiverCenterZ(x) + zOffset;
    const vIdx = i * 2;
    positions[vIdx * 3] = x;
    positions[vIdx * 3 + 1] = yBottom;
    positions[vIdx * 3 + 2] = z;

    positions[(vIdx + 1) * 3] = x;
    positions[(vIdx + 1) * 3 + 1] = yTop;
    positions[(vIdx + 1) * 3 + 2] = z;

    if (i < segments) {
      if (flipNormal) {
        indices.push(vIdx, vIdx + 2, vIdx + 1);
        indices.push(vIdx + 1, vIdx + 2, vIdx + 3);
      } else {
        indices.push(vIdx, vIdx + 1, vIdx + 2);
        indices.push(vIdx + 1, vIdx + 3, vIdx + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBridgeDeckMesh(
  spec: BridgeSpec,
  roadMat: THREE.Material,
  stoneMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const { x: bridgeX, halfWidth, zHalfSpan, deckHeight } = spec;
  const group = new THREE.Group();
  const isHigh = deckHeight > 14;
  const segs = isHigh ? 64 : 32;

  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -zHalfSpan + t * zHalfSpan * 2;
    const y = getBridgeDeckY(spec, bridgeX, z) + 0.06;
    const vIdx = i * 2;
    positions[vIdx * 3] = bridgeX - halfWidth;
    positions[vIdx * 3 + 1] = y;
    positions[vIdx * 3 + 2] = z;
    positions[(vIdx + 1) * 3] = bridgeX + halfWidth;
    positions[(vIdx + 1) * 3 + 1] = y;
    positions[(vIdx + 1) * 3 + 2] = z;

    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = t * (isHigh ? 22 : 7.5);
    uvs[(vIdx + 1) * 2] = 1;
    uvs[(vIdx + 1) * 2 + 1] = t * (isHigh ? 22 : 7.5);

    if (i < segs) {
      indices.push(vIdx, vIdx + 2, vIdx + 1);
      indices.push(vIdx + 1, vIdx + 2, vIdx + 3);
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  deckGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  deckGeo.setIndex(indices);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, roadMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Structural box-girder underside (deeper & richer on high cable-stayed Abdoun Bridge)
  const underDepth = isHigh ? 2.1 : 0.85;
  const underGeo = deckGeo.clone();
  underGeo.translate(0, -underDepth, 0);
  const underMesh = new THREE.Mesh(
    underGeo,
    new THREE.MeshStandardMaterial({ color: isHigh ? 0xcfc4b1 : 0xb7aa95, roughness: 0.82, side: THREE.DoubleSide })
  );
  group.add(underMesh);

  const segLen = (zHalfSpan * 2) / segs;
  const fasciaGeo = new THREE.BoxGeometry(1.15, isHigh ? 2.65 : 1.45, segLen + 0.35);
  const stripGeo = new THREE.BoxGeometry(0.24, 0.28, segLen + 0.3);
  const ribGeo = isHigh ? new THREE.BoxGeometry(halfWidth * 2 + 0.6, 1.35, 1.1) : null;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const z = -zHalfSpan + t * zHalfSpan * 2;
    const y = getBridgeDeckY(spec, bridgeX, z);
    const zNext = z + segLen;
    const yNext = getBridgeDeckY(spec, bridgeX, zNext);
    const pitch = Math.atan2(yNext - y, zNext - z);

    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(fasciaGeo, stoneMat);
      f.position.set(bridgeX + side * (halfWidth + 0.48), y - (isHigh ? 0.55 : 0.12), z);
      f.rotation.x = -pitch;
      group.add(f);

      if (i % 2 === 0) {
        const s = new THREE.Mesh(stripGeo, glowMat);
        s.position.set(bridgeX + side * (halfWidth + 1.05), y + 0.32, z);
        s.rotation.x = -pitch;
        group.add(s);
      }
    }

    if (ribGeo && i % 3 === 0 && Math.abs(z) < zHalfSpan - 12) {
      const rib = new THREE.Mesh(ribGeo, stoneMat);
      rib.position.set(bridgeX, y - 1.55, z);
      rib.rotation.x = -pitch;
      group.add(rib);
    }
  }

  // Supporting concrete piers along approach ramps / riverbanks (skip Corniche roads at ±66!)
  const pierZs = isHigh ? [-154, -116, -80, 80, 116, 154] : [-20, 20];
  for (const dz of pierZs) {
    const py = getBridgeDeckY(spec, bridgeX, dz);
    if (py < 2.2) continue;
    const h = py + 4.8;
    const pierGeo = new THREE.CylinderGeometry(isHigh ? 1.55 : 1.4, isHigh ? 2.1 : 1.9, h, 12);
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, stoneMat);
      pier.position.set(bridgeX + side * (halfWidth - 2.8), py - h * 0.5 - 0.5, dz);
      pier.castShadow = true;
      group.add(pier);
    }
    if (isHigh) {
      const capBeam = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.9, 1.8, 3.2), stoneMat);
      capBeam.position.set(bridgeX, py - 1.9, dz);
      group.add(capBeam);
    }
  }

  return group;
}

function buildAbdounBridge(
  roadMat: THREE.Material,
  bridgeGlowMat: THREE.Material,
  textures: ProceduralTextures
): THREE.Group {
  const b = BRIDGES[0];
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.concreteFacade,
    bumpMap: textures.concreteBump,
    bumpScale: 0.22,
    color: 0xe6dfd2,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.35,
    emissive: new THREE.Color(0x6ba8ff),
    emissiveIntensity: 0,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xdff2ff,
    roughness: 0.18,
    metalness: 0.72,
    emissive: new THREE.Color(0x1f9bff),
    emissiveIntensity: 0.18,
  });
  const accentRedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b4a,
    emissive: new THREE.Color(0xff1e33),
    emissiveIntensity: 0.35,
  });
  const accentGreenMat = new THREE.MeshStandardMaterial({
    color: 0x2de07d,
    emissive: new THREE.Color(0x00d964),
    emissiveIntensity: 0.35,
  });
  const whiteBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xf2f8ff),
    emissiveIntensity: 0.5,
  });
  const deckLampMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: new THREE.Color(0xffbd4a),
    emissiveIntensity: 0.3,
  });

  const group = buildBridgeDeckMesh(b, roadMat, stoneMat, bridgeGlowMat);

  // Streetlamps along the entire straight suspended bridge + mountain approach viaducts
  const lampPostGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.4, 6);
  const lampHeadGeo = new THREE.BoxGeometry(0.68, 0.22, 1.4);
  for (let lz = -168; lz <= 168; lz += 16) {
    const dy = getBridgeDeckY(b, b.x, lz);
    for (const side of [-1, 1]) {
      const lp = new THREE.Mesh(lampPostGeo, stoneMat);
      lp.position.set(b.x + side * (b.halfWidth + 0.18), dy + 2.7, lz);
      group.add(lp);
      const lh = new THREE.Mesh(lampHeadGeo, deckLampMat);
      lh.position.set(b.x + side * (b.halfWidth - 0.58), dy + 5.45, lz);
      group.add(lh);
    }
  }

  // Continuous sleek cyan LED edge ribbon framing the straight soaring bridge deck & approaches at night
  for (const side of [-1, 1]) {
    for (let rz = -176; rz < 176; rz += 8) {
      const y0 = getBridgeDeckY(b, b.x, rz) + 0.58;
      const y1 = getBridgeDeckY(b, b.x, rz + 8) + 0.58;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 8.2), cableMat);
      seg.position.set(b.x + side * (b.halfWidth + 0.32), (y0 + y1) * 0.5, rz + 4);
      seg.rotation.x = Math.atan2(-(y1 - y0), 8);
      group.add(seg);
    }
  }

  // Real Wadi Abdoun 3 iconic Y-shaped pylons soaring high along the 152m STRAIGHT level span (-46, 0, +46)
  // Legs & foundations stand strictly OUTSIDE the road deck (±12.55m), leaving ALL traffic lanes wide open!
  // Supporting 60 total harp-arranged steel stay cables (10 anchors × 2 sides × 3 pylons = 60 cables!)
  const pylonZs = [-46, 0, 46];
  const pylonHeights = [54, 66, 54];
  const pylonTips: THREE.MeshStandardMaterial[] = [accentRedMat, whiteBeaconMat, accentGreenMat];
  const legOuterX = b.halfWidth + 1.55;
  const deckClearH = 12.6;

  // Sleek raised concrete curb barriers framing both edges of the straight deck
  const curbGeo = new THREE.BoxGeometry(0.55, 0.72, 154);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, stoneMat);
    curb.position.set(b.x + side * (b.halfWidth + 0.28), b.deckHeight + 0.36, 0);
    group.add(curb);
  }

  pylonZs.forEach((zPos, idx) => {
    const h = pylonHeights[idx];
    const deckY = b.deckHeight; // Guaranteed 100% level horizontal span!
    const joinY = deckY + h * 0.54;

    for (const side of [-1, 1]) {
      // Massive grounded outer canyon pier column diving from deckClearH down to Wadi floor (y = -4.5)
      const colH = deckY + deckClearH + 4.5;
      const basePier = new THREE.Mesh(new THREE.BoxGeometry(2.3, colH, 3.6), stoneMat);
      basePier.position.set(b.x + side * legOuterX, -4.5 + colH * 0.5, zPos);
      basePier.castShadow = true;
      basePier.receiveShadow = true;
      group.add(basePier);

      // Decorative chamfered pier footing collar at ground/waterline
      const footing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 4.8), stoneMat);
      footing.position.set(b.x + side * legOuterX, -0.6, zPos);
      group.add(footing);

      // Upper gracefully-angled inverted-Y arm rising OUTSIDE clearance height to meet central mast
      const pStart = new THREE.Vector3(b.x + side * (legOuterX - 0.1), deckY + deckClearH - 0.4, zPos);
      const pEnd = new THREE.Vector3(b.x + side * 0.78, joinY, zPos);
      const armDir = new THREE.Vector3().subVectors(pEnd, pStart);
      const armLen = armDir.length();
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.05, armLen + 1.1, 2.75), stoneMat);
      leg.position.copy(pStart).addScaledVector(armDir, 0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armDir.normalize());
      leg.castShadow = true;
      group.add(leg);
    }

    // High overhead portal cross-beam far above road traffic (12.6m clearance!)
    const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(legOuterX * 2 + 0.8, 1.9, 2.9), stoneMat);
    portalBeam.position.set(b.x, deckY + deckClearH, zPos);
    portalBeam.castShadow = true;
    group.add(portalBeam);

    // Secondary upper tie-beam inside the inverted-Y triangle
    const upperCross = new THREE.Mesh(new THREE.BoxGeometry(b.halfWidth * 1.15, 1.5, 2.3), stoneMat);
    upperCross.position.set(b.x, deckY + h * 0.37, zPos);
    group.add(upperCross);

    // Slender upper pylon spire mast with luminous floodlit tip (Jordanian flag triad!)
    const spireH = h * 0.49;
    const spire = new THREE.Mesh(new THREE.BoxGeometry(2.35, spireH, 2.45), stoneMat);
    spire.position.set(b.x, joinY + spireH * 0.5 - 0.6, zPos);
    spire.castShadow = true;
    group.add(spire);

    const ledBand = new THREE.Mesh(new THREE.BoxGeometry(0.82, spireH - 1.2, 2.72), pylonTips[idx]);
    ledBand.position.set(b.x, joinY + spireH * 0.5 - 0.6, zPos);
    group.add(ledBand);
    const ledBandCross = new THREE.Mesh(new THREE.BoxGeometry(2.62, spireH - 1.8, 0.62), pylonTips[idx]);
    ledBandCross.position.set(b.x, joinY + spireH * 0.5 - 0.6, zPos);
    group.add(ledBandCross);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 10), pylonTips[idx]);
    tip.position.set(b.x, deckY + h + 0.6, zPos);
    group.add(tip);

    // 20 double stay-cables per pylon (60 total!) fanning in a crisp harp onto outer deck edge brackets
    const topPos = new THREE.Vector3(b.x, deckY + h * 0.94, zPos);
    const anchors = [-26, -21, -16, -11, -6, 6, 11, 16, 21, 26];
    for (const aDz of anchors) {
      const targetZ = zPos + aDz;
      if (Math.abs(targetZ) > 75) continue;
      const targetY = deckY + 0.85;
      for (const side of [-1, 1]) {
        const end = new THREE.Vector3(b.x + side * (b.halfWidth + 0.78), targetY, targetZ);
        const dir = new THREE.Vector3().subVectors(end, topPos);
        const len = dir.length();
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 6), cableMat);
        cable.position.copy(topPos).addScaledVector(dir, 0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group.add(cable);
      }
    }
  });

  // Real dynamic PointLights bathing the deep Wadi Abdoun valley below in royal-blue & golden-white glow
  const riverGlowA = new THREE.PointLight(0x2896ff, 0, 260, 1.2);
  riverGlowA.position.set(b.x, b.deckHeight + 24, 0);
  group.add(riverGlowA);
  const riverGlowB = new THREE.PointLight(0xffcb78, 0, 220, 1.25);
  riverGlowB.position.set(b.x, b.deckHeight - 8, 0);
  group.add(riverGlowB);

  // Monumental Twin Terraced Limestone Mountains flanking the North (جبل عمّان) & South (جبل عبدون) ends
  // Built with flat-shaded stratified limestone ridges (NO potato spheres!) positioned strictly OUTSIDE
  // the Corniche roads & river promenade (|z| >= 100) so under-bridge views stay wide open and majestic!
  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.cliffRock,
    bumpMap: textures.cliffBump,
    bumpScale: 0.42,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.24,
    flatShading: true,
  });
  const retainingMat = new THREE.MeshStandardMaterial({
    map: textures.concreteFacade,
    bumpMap: textures.concreteBump,
    bumpScale: 0.2,
    color: 0xd0c2aa,
    roughness: 0.9,
    envMapIntensity: 0.26,
  });
  const retainingDarkMat = new THREE.MeshStandardMaterial({
    map: textures.concreteFacade,
    bumpMap: textures.concreteBump,
    bumpScale: 0.24,
    color: 0x9b8a72,
    roughness: 0.94,
    envMapIntensity: 0.22,
  });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x455e36, roughness: 0.92, envMapIntensity: 0.22, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x264427, roughness: 0.9, envMapIntensity: 0.22, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.92 });
  const villaMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.72 });
  const villaTrimMat = new THREE.MeshStandardMaterial({ color: 0xdcccb2, roughness: 0.78 });
  const villaWinMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b3b,
    emissive: new THREE.Color(0xffc970),
    emissiveIntensity: 0.48,
    roughness: 0.25,
  });

  // Stepped, buttressed Amman limestone abutment portals cleanly outside Corniche edge (z = ±79..±102)
  const abutmentPortals = [
    { z: -79, dir: -1 }, // North mountain abutment (Jabal Amman)
    { z: 79, dir: 1 },   // South mountain abutment (Jabal Abdoun)
  ];
  abutmentPortals.forEach((p) => {
    for (const side of [-1, 1]) {
      const tiers = [
        { w: 7.5, h: b.deckHeight + 1.4, d: 18, xOff: b.halfWidth + 4.0, zOff: p.dir * 9 },
        { w: 9.8, h: b.deckHeight * 0.62, d: 21, xOff: b.halfWidth + 5.2, zOff: p.dir * 10.5 },
        { w: 12.2, h: b.deckHeight * 0.28, d: 24, xOff: b.halfWidth + 6.4, zOff: p.dir * 12 },
      ];
      tiers.forEach((tr, ti) => {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(tr.w, tr.h, tr.d),
          ti === 1 ? retainingDarkMat : retainingMat
        );
        wall.position.set(b.x + side * tr.xOff, tr.h * 0.5 - 1.0, p.z + tr.zOff);
        wall.castShadow = true;
        wall.receiveShadow = true;
        group.add(wall);

        const coping = new THREE.Mesh(new THREE.BoxGeometry(tr.w + 0.7, 0.75, tr.d + 0.7), stoneMat);
        coping.position.set(b.x + side * tr.xOff, tr.h - 0.85, p.z + tr.zOff);
        group.add(coping);
      });

      // Vertical stone pilaster buttresses for authentic Amman architectural rhythm
      for (const bz of [4, 10, 16]) {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.5, b.deckHeight + 1.2, 1.8), stoneMat);
        buttress.position.set(b.x + side * (b.halfWidth + 7.6), (b.deckHeight - 0.8) * 0.5, p.z + p.dir * bz);
        group.add(buttress);
      }
    }
  });

  // Helper generating craggy, terraced, flat-topped Amman karst limestone ridge cliffs
  const cRock = new THREE.Color();
  const buildLimestoneCliff = (rx: number, ry: number, rz: number, seed: number): THREE.Mesh => {
    const geo = new THREE.CylinderGeometry(0.66, 1.08, 1.0, 13, 6, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      const vyRaw = pos.getY(i); // -0.5..+0.5
      let vz = pos.getZ(i);
      const hNorm = Math.max(0, Math.min(1, vyRaw + 0.5));
      const ang = Math.atan2(vz, vx);
      // Angular karst ridge facets + subtle horizontal rock strata shelves
      const strataStep = Math.floor(hNorm * 4.99) * 0.045;
      const ridge =
        1.0 +
        Math.sin(ang * 3.0 + seed * 1.7) * 0.14 +
        Math.cos(ang * 5.0 - seed * 2.1 + hNorm * 3.2) * 0.09 +
        strataStep * (1.0 - hNorm * 0.55);
      // Slight gentle terrace slope inward from outer rim while keeping center plateau solid & flat
      const rLen = Math.hypot(vx, vz);
      const cap = hNorm > 0.98 && rLen < 0.05 ? 0.0 : 0.0;
      vx = vx * rx * ridge;
      vz = vz * rz * ridge;
      const yFinal = (hNorm + cap) * ry;
      pos.setXYZ(i, vx, yFinal, vz);

      if (hNorm >= 0.88) {
        cRock.setHex(Math.sin(ang * 4.0 + seed) > 0.1 ? 0x5c6e41 : 0x737f50); // olive scrub plateau
      } else if (hNorm >= 0.66) {
        cRock.setHex(0xcab698); // bright Amman limestone band
      } else if (hNorm >= 0.45) {
        cRock.setHex(0xae9878); // warm ochre rock stratum
      } else if (hNorm >= 0.25) {
        cRock.setHex(0x917e63); // shadowed karst cliff band
      } else {
        cRock.setHex(0x7c6d56); // weathered limestone base talus
      }
      cols[i * 3] = cRock.r;
      cols[i * 3 + 1] = cRock.g;
      cols[i * 3 + 2] = cRock.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, cliffMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  group.userData.cableMat = cableMat;
  group.userData.stoneMat = stoneMat;
  group.userData.accentRedMat = accentRedMat;
  group.userData.accentGreenMat = accentGreenMat;
  group.userData.whiteBeaconMat = whiteBeaconMat;
  group.userData.deckLampMat = deckLampMat;
  group.userData.riverGlowA = riverGlowA;
  group.userData.riverGlowB = riverGlowB;
  return group;
}

function createRiverBoat(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.32, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f568c, roughness: 0.36, metalness: 0.2 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe0aa46, roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b344a, roughness: 0.14, metalness: 0.75 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.2, 3.0), hullMat);
  hull.position.y = 0.4;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.8, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.scale.set(0.42, 1, 1);
  bow.position.set(5.4, 0.4, 0);
  g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.3, 3.08), trimMat);
  stripe.position.y = 0.7;
  g.add(stripe);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 2.2), glassMat);
  cabin.position.set(-0.3, 1.6, 0);
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.22, 2.55), canopyMat);
  roof.position.set(-0.3, 2.35, 0);
  g.add(roof);
  return g;
}

export function buildAmmanWorld(scene: THREE.Scene, textures: ProceduralTextures): WorldHandles {
  ammanCollisions.clear();
  const rand = seededRandom(204011);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  // 1. Lush Mediterranean Amman Mountains & Stratified Limestone Terrain
  const terrainGeo = new THREE.PlaneGeometry(WORLD_TERRAIN_SIZE, WORLD_TERRAIN_SIZE, 460, 460);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setY(i, getTerrainHeight(posAttr.getX(i), posAttr.getZ(i)));
  }
  terrainGeo.computeVertexNormals();
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = normAttr.getY(i); // slope indicator (1 = flat, < 0.9 = limestone cliff!)
    const dRiver = getRiverDistance(x, z);
    const patch = Math.sin(x * 0.022) * Math.cos(z * 0.024) + Math.sin((x - z) * 0.015) * 0.5;
    const strata = Math.sin(y * 0.42) * 0.5 + 0.5;

    if ((Math.hypot(x - 1050, z + 1510) < 175 && y > 1) || (y > 55 && z < -1150 && x > 450) || y > 175 && z < -1600) {
      cTmp.setHex(patch > 0 ? 0xf1f6ff : 0xd4e3ee);
    } else if (y < -2) {
      cTmp.setHex(0x466b6c);
    } else if (dRiver < RIVER_HALF_WIDTH + 1.5) {
      cTmp.setHex(0x2c4042);
    } else if (ny < 0.87 && y > 8) {
      // Exposed warm stratified Amman limestone cliffs on steep mountain faces!
      cTmp.setHex(strata > 0.5 ? 0xb4a083 : 0x8f7e64);
    } else if (y > 72) {
      // High Amman mountain crests (pine/olive + weathered limestone outcrops)
      cTmp.setHex(patch > 0.12 ? 0x566444 : 0xa69882);
    } else if (y > 18) {
      // Arid-Mediterranean terraced olive hillsides
      cTmp.setHex(patch > -0.15 ? 0x586643 : 0x898068);
    } else {
      // Natural Mediterranean urban basin lawns & warm stone ground (no neon lime!)
      cTmp.setHex(patch > 0.2 ? 0x536344 : patch > -0.45 ? 0x677052 : 0x99907f);
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.terrainGrain,
    bumpMap: textures.cliffBump,
    bumpScale: 0.16,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Water with a moving high-resolution surface near the viewer.
  const waterUniforms={uTime:{value:0}};
  const waterCenter={value:new THREE.Vector2()};
  const waterMaterial=new THREE.MeshStandardMaterial({
    color:0x164a5d,roughness:0.24,metalness:0.26,envMapIntensity:0.68,
    transparent:true,opacity:0.77,depthWrite:false,side:THREE.DoubleSide,
  });
  const seaGeometry=new THREE.PlaneGeometry(WORLD_TERRAIN_SIZE,WORLD_TERRAIN_SIZE,100,100).rotateX(-Math.PI/2);
  const sea=new THREE.Mesh(seaGeometry,waterMaterial);
  sea.position.y=WATER_LEVEL-0.18; scene.add(sea);
  function configureWater(shader:Parameters<THREE.Material['onBeforeCompile']>[0],local:boolean) {
    shader.uniforms.uTime=waterUniforms.uTime;
    shader.uniforms.uWaterCenter=waterCenter;
    const common='uniform float uTime; uniform vec2 uWaterCenter; varying vec3 vWaterWorld;\n'+WATER_WAVES_GLSL;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+common)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 worldXZ=(modelMatrix*vec4(position,1.0)).xz;
        float extent=max(abs(worldXZ.x-uWaterCenter.x),abs(worldXZ.y-uWaterCenter.y));
        transformed.y+=waveSample(worldXZ,uTime).x*(1.0-smoothstep(110.0,145.0,extent));
        vWaterWorld=(modelMatrix*vec4(transformed,1.0)).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      ${common}
      float waterHash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float waterNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(waterHash(i),waterHash(i+vec2(1,0)),f.x),
          mix(waterHash(i+vec2(0,1)),waterHash(i+vec2(1,1)),f.x),f.y);
      }`).replace('#include <color_fragment>',`#include <color_fragment>
        float extent=max(abs(vWaterWorld.x-uWaterCenter.x),abs(vWaterWorld.z-uWaterCenter.y));
        ${local?'if(extent>148.0) discard;':'if(extent<=148.0) discard;'}
        float r1=sin(vWaterWorld.x*.42+uTime*2.1)*cos(vWaterWorld.z*.54-uTime*1.6);
        float r2=sin(vWaterWorld.x*1.15-uTime*3.0+vWaterWorld.z*.72);
        float r3=cos(vWaterWorld.x*2.2+uTime*3.7-vWaterWorld.z*1.9);
        float microWave=r1*.45+r2*.35+r3*.2;
        float riverDist=abs(vWaterWorld.z-sin(vWaterWorld.x*.0052)*18.0);
        float riverFoam=smoothstep(17.5,21.5,riverDist)*(1.0-smoothstep(23.0,28.0,riverDist));
        float coastFoam=1.0-smoothstep(0.0,10.0,abs(abs(vWaterWorld.x)-1920.0+r1*2.0));
        float islandDist=distance(vWaterWorld.xz,vec2(1050.0,-1510.0));
        float islandFoam=1.0-smoothstep(0.0,8.0,abs(islandDist-190.0+r2*2.0));
        float edgeFoam=max(riverFoam,max(coastFoam,islandFoam));
        float n=.65*waterNoise(vWaterWorld.xz*1.8+vec2(uTime*.28,-uTime*.18))
          +.35*waterNoise(vWaterWorld.xz*4.7+uTime*.16);
        float foam=smoothstep(.42,.75,n+edgeFoam*.18)*edgeFoam;
        diffuseColor.rgb=mix(vec3(.025,.15,.19),vec3(.07,.32,.39),.45+.35*microWave);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.85,.84),foam*.85);
        diffuseColor.a=mix(.67,.96,foam);
        if(!gl_FrontFacing) { diffuseColor.rgb*=vec3(.55,.84,.88); diffuseColor.a=.38; }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 w=waveSample(vWaterWorld.xz,uTime);
        float detail=1.0-smoothstep(80.0,260.0,distance(cameraPosition,vWaterWorld));
        normal=normalize(mat3(viewMatrix)*vec3(-w.y-r2*.035*detail,1.0,-w.z-r3*.035*detail));
        if(!gl_FrontFacing) normal=-normal;`);
  }
  waterMaterial.onBeforeCompile=shader=>configureWater(shader,false);
  waterMaterial.customProgramCacheKey=()=> 'water-global';
  const patchMaterial=waterMaterial.clone();
  patchMaterial.onBeforeCompile=shader=>configureWater(shader,true);
  patchMaterial.customProgramCacheKey=()=> 'water-local';
  const waterPatch=new THREE.Mesh(new THREE.PlaneGeometry(300,300,180,180).rotateX(-Math.PI/2),patchMaterial);
  waterPatch.position.y=WATER_LEVEL-0.18; waterPatch.frustumCulled=false; scene.add(waterPatch);

  // 2B. Towering Snow-Capped River Source Mountain & Alpine Waterfall Cascade (West Headwaters!)
  const sourceX = -1120;
  const sourceZ = getRiverCenterZ(sourceX);
  const snowMtn = new THREE.Group();
  snowMtn.position.set(sourceX - 58, 0, sourceZ);

  const mGeo = new THREE.ConeGeometry(165, 238, 20, 10);
  const mPos = mGeo.attributes.position as THREE.BufferAttribute;
  const mCols = new Float32Array(mPos.count * 3);
  for (let i = 0; i < mPos.count; i++) {
    const vx = mPos.getX(i);
    const vy = mPos.getY(i);
    const vz = mPos.getZ(i);
    // Craggy natural alpine facets (avoid uniform cone look)
    const hNorm = (vy + 119) / 238;
    const radScale = 1 + Math.sin(vx * 0.045 + vz * 0.03) * 0.14 * (1 - hNorm * 0.45);
    mPos.setX(i, vx * radScale);
    mPos.setZ(i, vz * radScale);

    if (hNorm > 0.56 + Math.sin(vx * 0.05) * 0.06) {
      // Crisp bright alpine snowcap!
      cTmp.setHex(0xf4f8fc);
    } else if (hNorm > 0.34) {
      // Rocky slate/granite cliff ledges
      cTmp.setHex(Math.sin(vx * 0.08 + vy * 0.12) > 0 ? 0x69707a : 0x555c66);
    } else {
      // Pine-forested lower foothills
      cTmp.setHex(0x3a5a3c);
    }
    mCols[i * 3] = cTmp.r;
    mCols[i * 3 + 1] = cTmp.g;
    mCols[i * 3 + 2] = cTmp.b;
  }
  mGeo.setAttribute('color', new THREE.BufferAttribute(mCols, 3));
  mGeo.computeVertexNormals();
  const mainPeak = new THREE.Mesh(
    mGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 })
  );
  mainPeak.position.y = 112;
  snowMtn.add(mainPeak);

  // Secondary jagged snow-dusted twin shoulder peaks flanking the headwaters gorge
  const sPeakGeo = new THREE.ConeGeometry(115, 165, 14, 7);
  const spPos = sPeakGeo.attributes.position as THREE.BufferAttribute;
  const spCols = new Float32Array(spPos.count * 3);
  for (let i = 0; i < spPos.count; i++) {
    const hN = (spPos.getY(i) + 82.5) / 165;
    cTmp.setHex(hN > 0.58 ? 0xf2f7fc : hN > 0.32 ? 0x666d78 : 0x3f603f);
    spCols[i * 3] = cTmp.r;
    spCols[i * 3 + 1] = cTmp.g;
    spCols[i * 3 + 2] = cTmp.b;
  }
  sPeakGeo.setAttribute('color', new THREE.BufferAttribute(spCols, 3));
  sPeakGeo.computeVertexNormals();
  const spMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const flankN = new THREE.Mesh(sPeakGeo, spMat);
  flankN.position.set(16, 76, -125);
  snowMtn.add(flankN);
  const flankS = new THREE.Mesh(sPeakGeo, spMat);
  flankS.position.set(12, 72, 128);
  flankS.scale.set(0.95, 0.9, 1.05);
  snowMtn.add(flankS);

  // Cascading animated Waterfall pouring straight from the snowy glacier into the river!
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xdff8ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const fallGeo = new THREE.PlaneGeometry(34, 138, 6, 12);
  const fPos = fallGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const t = (fy + 69) / 138;
    // Curve naturally down the eastern rock face right into the river head
    fPos.setZ(i, -t * 58);
  }
  fallGeo.computeVertexNormals();
  const waterfall = new THREE.Mesh(fallGeo, waterfallMat);
  waterfall.position.set(112, 62, 0);
  waterfall.rotation.y = Math.PI * 0.5;
  snowMtn.add(waterfall);

  // Billowing white mist ring at the waterfall plunge pool
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.55 });
  const mistPuffs: THREE.Mesh[] = [];
  for (let m = 0; m < 6; m++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(11 + (m % 3) * 4, 0), mistMat);
    puff.position.set(118 + (m % 2) * 8, 2.5 + (m % 3) * 3, (m - 2.5) * 9);
    snowMtn.add(puff);
    mistPuffs.push(puff);
  }
  scene.add(snowMtn);
  // Solid tapered alpine mountain colliders matching the snow-capped peaks!
  ammanCollisions.addCircle(sourceX - 58, sourceZ, 152, 0, 232, { slopeCone: true, tag: 'mountain' });
  ammanCollisions.addCircle(sourceX - 42, sourceZ - 125, 106, 0, 162, { slopeCone: true, tag: 'mountain' });
  ammanCollisions.addCircle(sourceX - 46, sourceZ + 128, 102, 0, 152, { slopeCone: true, tag: 'mountain' });

  // 3. Corniche Limestone Promenades, Lush Lawn Strips & Quay Walls
  const cornicheMat = new THREE.MeshStandardMaterial({
    map: textures.cornicheTile,
    color: 0xd6cab6,
    roughness: 0.8,
  });
  const grassStripMat = new THREE.MeshStandardMaterial({
    map: textures.parkGrass,
    color: 0xffffff,
    roughness: 0.9,
  });
  const quayMat = new THREE.MeshStandardMaterial({ color: 0xbdaea0, roughness: 0.82 });

  for (const side of [-1, 1]) {
    const promGeo = buildCurvedRibbonGeometry(
      -610,
      610,
      140,
      CORNICHE_WIDTH * 0.5,
      (x) => getRiverCenterZ(x) + side * (RIVER_HALF_WIDTH + CORNICHE_WIDTH * 0.5),
      0.16,
      0.14,
      1.6
    );
    const prom = new THREE.Mesh(promGeo, cornicheMat);
    prom.receiveShadow = true;
    scene.add(prom);

    const lawnGeo = buildCurvedRibbonGeometry(
      -620,
      620,
      115,
      6.5,
      (x) => getRiverCenterZ(x) + side * (RIVER_HALF_WIDTH + CORNICHE_WIDTH + 6.5),
      0.015, // strictly underneath asphalt (0.05) and sidewalks (0.24) so it NEVER bleeds over roads!
      0.08,
      1
    );
    scene.add(new THREE.Mesh(lawnGeo, grassStripMat));

    scene.add(new THREE.Mesh(buildQuayWallGeometry(-610, 610, 140, side * RIVER_HALF_WIDTH, -4.2, 0.78, side === 1), quayMat));

    const capGeo = buildCurvedRibbonGeometry(
      -610,
      610,
      140,
      0.55,
      (x) => getRiverCenterZ(x) + side * (RIVER_HALF_WIDTH + 0.45),
      0.8,
      0.2,
      0.2
    );
    scene.add(new THREE.Mesh(capGeo, quayMat));
  }

  // 4. Shaded Corniche Cafes & Colorful Patio Umbrellas
  const cafeWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3f28, roughness: 0.82 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.82 });
  const umbColors = [0xc94238, 0x1b6ca8, 0xe09f2d, 0x2c8248, 0xf2ece1];
  const cafeXs = [-290, -180, -105, 55, 130, 255, 340];
  cafeXs.forEach((cx, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const cz = getRiverCenterZ(cx) + side * (RIVER_HALF_WIDTH + 7.2);
    const cafe = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 6.2), cafeWoodMat);
    deck.position.y = 0.25;
    cafe.add(deck);
    for (const px of [-6.0, 0, 6.0]) {
      for (const pz of [-2.6, 2.6]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), cafeWoodMat);
        post.position.set(px, 1.85, pz);
        cafe.add(post);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.22, 6.6), canopyMat);
    roof.position.y = 3.5;
    cafe.add(roof);
    for (let u = 0; u < 3; u++) {
      const uMat = new THREE.MeshStandardMaterial({ color: umbColors[(i + u) % umbColors.length], roughness: 0.72 });
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.85, 7), uMat);
      umb.position.set(-4.5 + u * 4.5, 2.6, side * -4.2);
      cafe.add(umb);
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 5), cafeWoodMat);
      uPole.position.set(-4.5 + u * 4.5, 1.3, side * -4.2);
      cafe.add(uPole);
    }
    cafe.position.set(cx, 0, cz);
    scene.add(cafe);
    ammanCollisions.addBox(cx, cz, 14.2, 6.4, 0, 3.8, 0, false, 'cafe');
  });

  // 5. PRO-GRADE CONNECTED ROAD NETWORK (Flush Intersections, Zero Overlapping Lines, Raised Tiled Sidewalks + Yellow/Black Curbs!)
  const roadLoader = new THREE.TextureLoader();
  const roadMap = roadLoader.load('/assets/asphalt-diff.jpg');
  const roadNormal = roadLoader.load('/assets/asphalt-normal.jpg');
  const roadRough = roadLoader.load('/assets/asphalt-rough.jpg');
  roadMap.colorSpace = THREE.SRGBColorSpace;
  for (const tex of [roadMap, roadNormal, roadRough]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 16;
  }
  const roadMaterial = new THREE.MeshStandardMaterial({
    map: roadMap,
    normalMap: roadNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: roadRough,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.06,
    envMapIntensity: 0.38,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plainAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e35,
    roughnessMap: textures.roadRoughness,
    roughness: 0.9,
    metalness: 0.06,
    envMapIntensity: 0.32,
  });
  const roadMats: THREE.MeshStandardMaterial[] = [roadMaterial, plainAsphaltMat];

  const sidewalkBaseMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkTile,
    color: 0xffffff,
    roughness: 0.84,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curbStripe,
    color: 0xffffff,
    roughness: 0.65,
  });
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: textures.crosswalk,
    transparent: true,
    roughness: 0.78,
    depthWrite: false,
  });
  const stopLineMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ee });

  const roadXs = [
    { x: ROAD_X_FAR_WEST, w: ROAD_WIDTH_STD },
    { x: ROAD_X_WEST, w: ROAD_WIDTH_STD },
    { x: ROAD_X_ABDOUN, w: ROAD_WIDTH_WIDE },
    { x: ROAD_X_EAST, w: ROAD_WIDTH_STD },
    { x: ROAD_X_FAR_EAST, w: ROAD_WIDTH_STD },
  ];
  const roadZs = [
    { z: ROAD_Z_FAR_NORTH, d: ROAD_WIDTH_STD },
    { z: ROAD_Z_NORTH_AVE, d: ROAD_WIDTH_STD },
    { z: ROAD_Z_NORTH_CORNICHE, d: ROAD_WIDTH_WIDE },
    { z: ROAD_Z_SOUTH_CORNICHE, d: ROAD_WIDTH_WIDE },
    { z: ROAD_Z_SOUTH_AVE, d: ROAD_WIDTH_STD },
    { z: ROAD_Z_FAR_SOUTH, d: ROAD_WIDTH_STD },
  ];

  // Collect raised sidewalk edge coordinates for streetlamps, planters, benches, bollards, and trees!
  const lampTransforms: { x: number; z: number; rotY: number }[] = [];
  const avenueTrees: { x: number; z: number; kind: number }[] = [];
  const benchTransforms: { x: number; z: number; rotY: number }[] = [];
  const busStopTransforms: { x: number; z: number; rotY: number }[] = [];
  const planterCoords: { x: number; z: number }[] = [];
  const bollardCoords: { x: number; z: number }[] = [];

  const SW_WIDTH = 3.8;
  const SW_HEIGHT = 0.28; // top at y = 0.24, cleanly 19cm ABOVE asphalt y = 0.05!

  const reflectionSegments: THREE.BufferGeometry[] = [];
  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    hasSidewalks = true
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 2) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(x2 - x1, z2 - z1);
    reflectionSegments.push(new THREE.PlaneGeometry(width, len).rotateZ(angle).translate(cx, -cz, 0));

    const tex = roadMap.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, width / 3), Math.max(1, len / 3));
    const mat = roadMaterial.clone();
    mat.map = tex;
    for (const key of ['normalMap', 'roughnessMap'] as const) {
      const map = roadMaterial[key]!.clone();
      map.repeat.copy(tex.repeat); map.needsUpdate = true; mat[key] = map;
    }
    roadMats.push(mat);

    const geo = new THREE.PlaneGeometry(width, len);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0.05, cz);
    mesh.rotation.y = angle;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (!hasSidewalks) return;

    // Right & Left raised interlocking concrete sidewalks + yellow-black painted Jordanian curb!
    const nx = Math.cos(angle);
    const nz = -Math.sin(angle);
    const swTex = textures.sidewalkTile.clone();
    swTex.needsUpdate = true;
    swTex.repeat.set(1.2, Math.max(1, len / 6));
    const swMat = sidewalkBaseMat.clone();
    swMat.map = swTex;

    const cbTex = textures.curbStripe.clone();
    cbTex.needsUpdate = true;
    cbTex.repeat.set(Math.max(1, len / 3.6), 1);
    const cbMat = curbMat.clone();
    cbMat.map = cbTex;

    for (const side of [-1, 1]) {
      const off = width * 0.5 + SW_WIDTH * 0.5;
      const sx = cx + nx * side * off;
      const sz = cz + nz * side * off;

      const sw = new THREE.Mesh(new THREE.BoxGeometry(SW_WIDTH, SW_HEIGHT, len), swMat);
      sw.position.set(sx, SW_HEIGHT * 0.5 - 0.04, sz);
      sw.rotation.y = angle;
      sw.receiveShadow = true;
      scene.add(sw);

      // Painted yellow-and-black Jordanian curb stone right on the road-side lip!
      const curbOff = width * 0.5 + 0.16;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, SW_HEIGHT + 0.02, len), cbMat);
      curb.position.set(cx + nx * side * curbOff, SW_HEIGHT * 0.5 - 0.03, cz + nz * side * curbOff);
      curb.rotation.y = angle;
      scene.add(curb);

      // Populate curved-arm LED streetlamps, lush avenue trees, benches, planters & bus stops along sidewalks!
      const itemOff = width * 0.5 + 1.9;
      const isEastWest = Math.abs(x2 - x1) > Math.abs(z2 - z1);
      const stepLamp = 26;
      const countLamp = Math.floor(len / stepLamp);
      for (let k = 0; k < countLamp; k++) {
        const t = (k + 0.5) / Math.max(1, countLamp);
        const px = x1 + (x2 - x1) * t + nx * side * (width * 0.5 + 0.85);
        const pz = z1 + (z2 - z1) * t + nz * side * (width * 0.5 + 0.85);
        lampTransforms.push({
          x: px,
          z: pz,
          rotY: angle + (side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5),
        });
      }

      // Lush boulevard tree row right along the sidewalk (Olive, Jacaranda, Cypress, Palm!)
      const treeStep = 21;
      const countTree = Math.floor((len - 10) / treeStep);
      for (let k = 0; k < countTree; k++) {
        const t = (k + 0.5) / Math.max(1, countTree);
        const tx = x1 + (x2 - x1) * t + nx * side * (width * 0.5 + 2.55);
        const tz = z1 + (z2 - z1) * t + nz * side * (width * 0.5 + 2.55);
        // Never block bridge junctions or airport runway
        if (Math.abs(tz) < 62) continue;
        if (tx > 28 && tz > 105 && tz < 235) continue;
        const kind = (k + (isEastWest ? 0 : 2) + (side > 0 ? 1 : 0)) % 5 === 0
          ? 2 // blooming purple Jacaranda!
          : (k % 4 === 1 ? 3 : k % 3 === 0 ? 1 : 0); // 3 = palm, 1 = cypress, 0 = olive
        avenueTrees.push({ x: tx, z: tz, kind });
      }

      // Add street bench & planter mid-block on wider avenues
      if (len >= 90) {
        const midX = cx + nx * side * (itemOff + 0.6);
        const midZ = cz + nz * side * (itemOff + 0.6);
        benchTransforms.push({ x: midX, z: midZ, rotY: angle + (side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5) });
        planterCoords.push({
          x: x1 + (x2 - x1) * 0.25 + nx * side * (itemOff + 0.5),
          z: z1 + (z2 - z1) * 0.25 + nz * side * (itemOff + 0.5),
        });
        planterCoords.push({
          x: x1 + (x2 - x1) * 0.75 + nx * side * (itemOff + 0.5),
          z: z1 + (z2 - z1) * 0.75 + nz * side * (itemOff + 0.5),
        });
        if (side === -1 && Math.abs(len) > 130) {
          busStopTransforms.push({
            x: cx + nx * side * (width * 0.5 + 2.95),
            z: cz + nz * side * (width * 0.5 + 2.95),
            rotY: angle + Math.PI * 0.5,
          });
        }
      }
    }
  };

  // Build East-West segments strictly BETWEEN intersections so every street connects cleanly!
  roadZs.forEach(({ z, d }) => {
    const startOuter = z === ROAD_Z_NORTH_CORNICHE || z === ROAD_Z_SOUTH_CORNICHE ? -540 : -450;
    const endOuter = z === ROAD_Z_NORTH_CORNICHE || z === ROAD_Z_SOUTH_CORNICHE ? 540 : 460;
    // West tail
    addRoadSegment(startOuter, z, roadXs[0].x - roadXs[0].w * 0.5, z, d);
    // Segments between each vertical avenue
    for (let i = 0; i < roadXs.length - 1; i++) {
      const xStart = roadXs[i].x + roadXs[i].w * 0.5;
      const xEnd = roadXs[i + 1].x - roadXs[i + 1].w * 0.5;
      addRoadSegment(xStart, z, xEnd, z, d);
    }
    // East tail
    const lastX = roadXs[roadXs.length - 1];
    addRoadSegment(lastX.x + lastX.w * 0.5, z, endOuter, z, d);
  });

  // Build North-South segments strictly BETWEEN intersections!
  roadXs.forEach(({ x, w }) => {
    for (let j = 0; j < roadZs.length - 1; j++) {
      // Skip the river span (handled by bridges!)
      if (roadZs[j].z === ROAD_Z_NORTH_CORNICHE && roadZs[j + 1].z === ROAD_Z_SOUTH_CORNICHE) continue;
      // Abdoun elevated viaduct handles z = -192..+192, so start ground segments beyond its portals!
      if (x === ROAD_X_ABDOUN) {
        if (roadZs[j].z === ROAD_Z_NORTH_AVE && roadZs[j + 1].z === ROAD_Z_NORTH_CORNICHE) {
          addRoadSegment(x, roadZs[j].z + roadZs[j].d * 0.5, x, -192, w);
          continue;
        }
        if (roadZs[j].z === ROAD_Z_SOUTH_CORNICHE && roadZs[j + 1].z === ROAD_Z_SOUTH_AVE) {
          addRoadSegment(x, 192, x, roadZs[j + 1].z - roadZs[j + 1].d * 0.5, w);
          continue;
        }
      }
      const zStart = roadZs[j].z + roadZs[j].d * 0.5;
      const zEnd = roadZs[j + 1].z - roadZs[j + 1].d * 0.5;
      addRoadSegment(x, zStart, x, zEnd, w);
    }
  });

  // Clean flush asphalt INTERSECTION BOXES + 4 white zebra CROSSWALKS + corner safety bollards + corner sidewalk aprons!
  const cornerApronGeo = new THREE.BoxGeometry(4.2, SW_HEIGHT, 4.2);
  const crosswalkGeoEW = new THREE.PlaneGeometry(3.4, 1);
  crosswalkGeoEW.rotateX(-Math.PI / 2);

  INTERSECTIONS.forEach((ix) => {
    const isUnderAbdoun =
      ix.x === ROAD_X_ABDOUN && (ix.z === ROAD_Z_NORTH_CORNICHE || ix.z === ROAD_Z_SOUTH_CORNICHE);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(ix.halfW * 2 + 0.12, ix.halfD * 2 + 0.12),
      plainAsphaltMat
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ix.x, 0.058, ix.z);
    pad.receiveShadow = true;
    scene.add(pad);
    if (isUnderAbdoun) return;

    const isLowBridgeX =
      ix.x === ROAD_X_WEST || ix.x === ROAD_X_EAST || ix.x === ROAD_X_FAR_EAST;

    // 4 white zebra crosswalks flanking the intersection (skip river-facing bridge ramp edge!)
    for (const side of [-1, 1]) {
      // East/West crossing (pedestrians walk N-S)
      const cwEW = new THREE.Mesh(new THREE.PlaneGeometry(3.4, ix.halfD * 2 - 0.8), crosswalkMat);
      cwEW.rotation.x = -Math.PI / 2;
      cwEW.position.set(ix.x + side * (ix.halfW + 1.9), 0.068, ix.z);
      scene.add(cwEW);

      const stopEW = new THREE.Mesh(new THREE.PlaneGeometry(0.45, ix.halfD * 0.9), stopLineMat);
      stopEW.rotation.x = -Math.PI / 2;
      stopEW.position.set(ix.x + side * (ix.halfW + 4.1), 0.068, ix.z + side * ix.halfD * 0.45);
      scene.add(stopEW);

      const skipBridgeSide =
        isLowBridgeX &&
        ((ix.z === ROAD_Z_NORTH_CORNICHE && side === 1) ||
          (ix.z === ROAD_Z_SOUTH_CORNICHE && side === -1));
      if (!skipBridgeSide) {
        // North/South crossing (pedestrians walk E-W)
        const cwNS = new THREE.Mesh(new THREE.PlaneGeometry(ix.halfW * 2 - 0.8, 3.4), crosswalkMat);
        cwNS.rotation.x = -Math.PI / 2;
        cwNS.position.set(ix.x, 0.068, ix.z + side * (ix.halfD + 1.9));
        scene.add(cwNS);

        const stopNS = new THREE.Mesh(new THREE.PlaneGeometry(ix.halfW * 0.9, 0.45), stopLineMat);
        stopNS.rotation.x = -Math.PI / 2;
        stopNS.position.set(ix.x - side * ix.halfW * 0.45, 0.068, ix.z + side * (ix.halfD + 4.1));
        scene.add(stopNS);
      }
    }

    // 4 smooth tiled corner sidewalk aprons closing every intersection seam!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const apron = new THREE.Mesh(cornerApronGeo, sidewalkBaseMat);
        apron.position.set(ix.x + sx * (ix.halfW + 2.0), SW_HEIGHT * 0.5 - 0.04, ix.z + sz * (ix.halfD + 2.0));
        apron.receiveShadow = true;
        scene.add(apron);

        bollardCoords.push({
          x: ix.x + sx * (ix.halfW + 0.55),
          z: ix.z + sz * (ix.halfD + 0.55),
        });
      }
    }
  });

  // (West Amman bridge approach at ROAD_X_WEST / ROAD_Z_NORTH_CORNICHE is kept flat and open — no roundabout on the ramp!)

  // 7. Bridges (flush from -66 to +66!)
  const bridgeGlowMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x52a8ff),
    emissiveIntensity: 0.15,
    roughness: 0.25,
  });
  const wetRoad = createWetRoad(scene, mergeGeometries(reflectionSegments, false)!);
  reflectionSegments.forEach(g => g.dispose());
  const abdounBridge = buildAbdounBridge(roadMaterial, bridgeGlowMaterial, textures);
  scene.add(abdounBridge);
  const abdounCableMat = abdounBridge.userData.cableMat as THREE.MeshStandardMaterial;
  const abdounStoneMat = abdounBridge.userData.stoneMat as THREE.MeshStandardMaterial;
  const abdounRedMat = abdounBridge.userData.accentRedMat as THREE.MeshStandardMaterial;
  const abdounGreenMat = abdounBridge.userData.accentGreenMat as THREE.MeshStandardMaterial;
  const abdounWhiteMat = abdounBridge.userData.whiteBeaconMat as THREE.MeshStandardMaterial;
  const abdounDeckLampMat = abdounBridge.userData.deckLampMat as THREE.MeshStandardMaterial;
  const abdounRiverGlowA = abdounBridge.userData.riverGlowA as THREE.PointLight;
  const abdounRiverGlowB = abdounBridge.userData.riverGlowB as THREE.PointLight;
  // Solid Abdoun bridge outer pylon legs & twin Wadi Abdoun cliff mountains (Corniche roads stay 100% open underneath!)
  const abdB = BRIDGES[0];
  [-46, 0, 46].forEach((pz) => {
    for (const side of [-1, 1]) {
      ammanCollisions.addCircle(abdB.x + side * (abdB.halfWidth + 1.55), pz, 1.45, 0, 96, { tag: 'bridge_pylon' });
    }
  });
  const stdBridgeStone = new THREE.MeshStandardMaterial({ color: 0xcfc2ac, roughness: 0.78 });
  for (let i = 1; i < BRIDGES.length; i++) {
    scene.add(buildBridgeDeckMesh(BRIDGES[i], roadMaterial, stdBridgeStone, bridgeGlowMaterial));
  }

  // 7B. Greater Amman Grand Ring Highway, 4 Radial Expressways & 5 Suburbs
  const suburbsHandles = buildHighwaysAndSuburbs(scene, textures);

  // 8. LIVE CYCLING TRAFFIC LIGHTS (`إشارات مرور`) on Cantilevered Mast Arms at Every Intersection!
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x20262f, roughness: 0.42, metalness: 0.78 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.5, metalness: 0.6 });
  const signalPosts: {
    phaseOffset: number;
    axis: 'ew' | 'ns';
    red: THREE.MeshBasicMaterial;
    amber: THREE.MeshBasicMaterial;
    green: THREE.MeshBasicMaterial;
  }[] = [];

  // Create shared mast-arm signal assembly (red/amber/green lamps)
  const addTrafficLight = (x: number, z: number, rotY: number, phaseOffset: number, axis: 'ew' | 'ns') => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.2, 7), poleMat);
    pole.position.y = 3.1;
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 6), poleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(2.5, 5.85, 0);
    g.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.0, 0.56), housingMat);
    head.position.set(4.55, 5.35, 0);
    g.add(head);

    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const ambMat = new THREE.MeshBasicMaterial({ color: 0x3b2a08 });
    const grnMat = new THREE.MeshBasicMaterial({ color: 0x0b3a1f });

    const lensGeo = new THREE.CircleGeometry(0.24, 10);
    [-1, 1].forEach((face) => {
      const fz = face * 0.29;
      const rM = new THREE.Mesh(lensGeo, redMat);
      rM.position.set(4.55, 5.95, fz);
      if (face === -1) rM.rotation.y = Math.PI;
      g.add(rM);

      const aM = new THREE.Mesh(lensGeo, ambMat);
      aM.position.set(4.55, 5.35, fz);
      if (face === -1) aM.rotation.y = Math.PI;
      g.add(aM);

      const gM = new THREE.Mesh(lensGeo, grnMat);
      gM.position.set(4.55, 4.75, fz);
      if (face === -1) gM.rotation.y = Math.PI;
      g.add(gM);
    });

    scene.add(g);
    signalPosts.push({ phaseOffset, axis, red: redMat, amber: ambMat, green: grnMat });
  };

  INTERSECTIONS.forEach((ix) => {
    // Skip under-bridge Abdoun viaduct span!
    if (ix.x === ROAD_X_ABDOUN && (ix.z === ROAD_Z_NORTH_CORNICHE || ix.z === ROAD_Z_SOUTH_CORNICHE)) return;
    // Two diagonal cantilever poles covering both EW & NS traffic approaches cleanly
    addTrafficLight(ix.x - ix.halfW - 1.1, ix.z + ix.halfD + 1.1, 0, ix.phaseOffset, 'ns');
    addTrafficLight(ix.x + ix.halfW + 1.1, ix.z - ix.halfD - 1.1, Math.PI * 0.5, ix.phaseOffset, 'ew');
  });

  // 9. GREEN ARABIC OVERHEAD HIGHWAY DIRECTIONAL SIGNS
  const signMat = new THREE.MeshStandardMaterial({ map: textures.streetSign, roughness: 0.45, metalness: 0.15 });
  const gantrySpots = [
    { x: -102, z: ROAD_Z_NORTH_CORNICHE, rotY: Math.PI * 0.5, span: 23, y: 0 },
    { x: 52, z: ROAD_Z_NORTH_CORNICHE, rotY: Math.PI * 0.5, span: 23, y: 0 },
    { x: -102, z: ROAD_Z_SOUTH_CORNICHE, rotY: Math.PI * 0.5, span: 23, y: 0 },
    { x: ROAD_X_ABDOUN, z: -135, rotY: 0, span: 24, y: getDriveSurfaceHeight(ROAD_X_ABDOUN, -135) },
  ];
  gantrySpots.forEach((gs) => {
    const gg = new THREE.Group();
    gg.position.set(gs.x, gs.y, gs.z);
    gg.rotation.y = gs.rotY;
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 9.2, 8), poleMat);
      p.position.set(side * (gs.span * 0.5), 4.6, 0);
      gg.add(p);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(gs.span + 0.6, 0.48, 0.48), poleMat);
    truss.position.set(0, 9.95, 0);
    gg.add(truss);
    const board = new THREE.Mesh(new THREE.BoxGeometry(12.6, 3.05, 0.44), signMat);
    board.position.set(0, 8.2, 0);
    gg.add(board);
    scene.add(gg);
    // Register vertical side gantry legs as solid poles
    const gx = Math.cos(gs.rotY) * (gs.span * 0.5);
    const gz = -Math.sin(gs.rotY) * (gs.span * 0.5);
    ammanCollisions.addCircle(gs.x + gx, gs.z + gz, 0.45, 0, 9.6, { tag: 'pole' });
    ammanCollisions.addCircle(gs.x - gx, gs.z - gz, 0.45, 0, 9.6, { tag: 'pole' });
  });

  // 10. CURVED-ARM LED STREETLAMPS (Along BOTH Sides of EVERY Road + Corniche!)
  const lampBulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: new THREE.Color(0xffbe59),
    emissiveIntensity: 0.12,
  });
  for (let x = -400; x <= 400; x += 26) {
    if (BRIDGES.some((b) => Math.abs(x - b.x) < 14)) continue;
    const rc = getRiverCenterZ(x);
    lampTransforms.push({ x, z: rc - RIVER_HALF_WIDTH - 2.6, rotY: 0 });
    lampTransforms.push({ x, z: rc + RIVER_HALF_WIDTH + 2.6, rotY: Math.PI });
  }
  const lampPoleGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.11, 0.17, 7.2, 6).translate(0, 3.6, 0),
    new THREE.BoxGeometry(1.9, 0.14, 0.14).translate(0.9, 7.1, 0),
  ])!;
  const poleInst = new THREE.InstancedMesh(lampPoleGeo, poleMat, lampTransforms.length);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.16, 0.34), lampBulbMaterial, lampTransforms.length);
  lampTransforms.forEach((p, idx) => {
    dummy.position.set(p.x, 0.15, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    const bx = p.x + Math.cos(p.rotY) * 1.55;
    const bz = p.z - Math.sin(p.rotY) * 1.55;
    dummy.position.set(bx, 7.18, bz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  scene.add(poleInst, bulbInst);
  const streetLighting = createStreetLighting(scene, lampTransforms);
  lampTransforms.forEach((p) => {
    ammanCollisions.addCircle(p.x, p.z, 0.28, 0, 7.6, { tag: 'pole' });
  });

  // 11. INSTANCED STREET FURNITURE (Benches, Glass Bus Stop Shelters, Stone Planters, Corner Bollards!)
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.8 });
  const benchGeo = mergeGeometries([
    new THREE.BoxGeometry(2.4, 0.16, 0.72).translate(0, 0.55, 0),
    new THREE.BoxGeometry(2.4, 0.55, 0.12).translate(0, 0.88, -0.32),
    new THREE.BoxGeometry(0.18, 0.52, 0.6).translate(-0.95, 0.26, 0),
    new THREE.BoxGeometry(0.18, 0.52, 0.6).translate(0.95, 0.26, 0),
  ])!;
  const benchInst = new THREE.InstancedMesh(benchGeo, benchMat, benchTransforms.length);
  benchTransforms.forEach((b, i) => {
    dummy.position.set(b.x, 0.24, b.z);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(benchInst);

  const busGlassMat = new THREE.MeshStandardMaterial({ color: 0x99cce6, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.68 });
  const busFrameGeo = mergeGeometries([
    new THREE.BoxGeometry(4.6, 0.16, 1.9).translate(0, 2.75, 0),
    new THREE.BoxGeometry(0.14, 2.75, 0.14).translate(-2.15, 1.38, -0.82),
    new THREE.BoxGeometry(0.14, 2.75, 0.14).translate(2.15, 1.38, -0.82),
    new THREE.BoxGeometry(0.14, 2.75, 0.14).translate(-2.15, 1.38, 0.82),
    new THREE.BoxGeometry(0.14, 2.75, 0.14).translate(2.15, 1.38, 0.82),
  ])!;
  const busInst = new THREE.InstancedMesh(busFrameGeo, poleMat, busStopTransforms.length);
  const busGlassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 2.2, 0.08), busGlassMat, busStopTransforms.length);
  busStopTransforms.forEach((b, i) => {
    dummy.position.set(b.x, 0.24, b.z);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    busInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(b.x, 1.48, b.z);
    dummy.updateMatrix();
    busGlassInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(busInst, busGlassInst);
  busStopTransforms.forEach((b) => {
    ammanCollisions.addBox(b.x, b.z, 4.6, 1.9, 0, 3.0, b.rotY, false, 'bus_stop');
  });

  const planterStoneMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b6, roughness: 0.84 });
  const planterShrubMat = new THREE.MeshStandardMaterial({ color: 0x357a3c, roughness: 0.82 });
  const planterInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, 0.72, 1.45), planterStoneMat, planterCoords.length);
  const shrubInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.75, 0), planterShrubMat, planterCoords.length);
  planterCoords.forEach((p, i) => {
    dummy.position.set(p.x, 0.6, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 1.15, p.z);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);
    ammanCollisions.addBox(p.x, p.z, 1.48, 1.48, 0, 1.8, 0, false, 'planter');
  });
  scene.add(planterInst, shrubInst);

  const bollardInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.92, 6),
    new THREE.MeshStandardMaterial({ color: 0xe5aa2b, roughness: 0.45, metalness: 0.35 }),
    bollardCoords.length
  );
  bollardCoords.forEach((p, i) => {
    dummy.position.set(p.x, 0.68, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(bollardInst);

  // 12. AUTHENTIC Multi-Part West-Amman & Hillside Limestone Villas, Apartments & Townhouses (zero flat boxes!)
  const buildingMaterial = new THREE.MeshStandardMaterial({
    map: textures.limestoneFacade,
    emissiveMap: textures.limestoneEmissive,
    emissive: new THREE.Color(0xffcf82),
    emissiveIntensity: 0,
    bumpMap: textures.limestoneBump,
    bumpScale: 0.34,
    roughnessMap: textures.limestoneRoughness,
    color: 0xfbf7ee,
    roughness: 0.94,
    metalness: 0.04,
    envMapIntensity: 0.52,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xb9ab94, roughness: 0.88, metalness: 0.03 });
  const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0xf0e8da, roughness: 0.68, metalness: 0.04 });
  const railGlassMat = new THREE.MeshStandardMaterial({
    color: 0x26445e,
    roughness: 0.18,
    metalness: 0.68,
    transparent: true,
    opacity: 0.86,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xbcb09c, roughness: 0.9 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb0482b, roughness: 0.72, metalness: 0.04 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.3, metalness: 0.15 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x162e4d, roughness: 0.18, metalness: 0.8 });
  const pergolaWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.82 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe7ecf0, roughness: 0.36, metalness: 0.3 });
  const gardenHedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.88 });
  const entryGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: new THREE.Color(0xffb84a),
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });

  interface BldSpec {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    floors: number;
    rot: number;
    tint: number;
    isVilla: boolean;
    villaRoof: boolean;
    hasPenthouse: boolean;
    hasPergola: boolean;
    hasDish: boolean;
  }
  const buildings: BldSpec[] = [];
  const limestoneTints = [0xf2ebe0, 0xe8ddca, 0xdfd0b7, 0xf6f1e8, 0xd8c9af, 0xece0cc, 0xe4d5be];
  const sidingTints = [0xb9cbd4,0xd0ba94,0xc0c8ad,0xe0d3b6,0xc8b5a5,0xd6d5cd];

  // Lay out streets and parcels first. Buildings occupy distinct, level lots.
  function placeBlock(x:number,z:number,outer:boolean) {
    const w=outer ? 17+rand()*8 : 16+rand()*7;
    const d=outer ? 16+rand()*8 : 15+rand()*7;
    if(getRiverDistance(x,z)<RIVER_HALF_WIDTH+CORNICHE_WIDTH+Math.max(w,d)*0.6+3) return;
    if(isInsideLandmarkZone(x,z,Math.max(w,d)*0.5+3) || isInsideSuburb(x,z,18)) return;
    if(Math.hypot(x+132,z-(ROAD_Z_NORTH_CORNICHE+4.5))<26) return;
    for(const dx of [-w/2-2,0,w/2+2]) for(const dz of [-d/2-2,0,d/2+2]) {
      if(isOnRoad(x+dx,z+dz,2) || isOnHighway(x+dx,z+dz,3)) return;
    }
    const heights:number[]=[];
    for(const dx of [-w/2,0,w/2]) for(const dz of [-d/2,0,d/2])
      heights.push(getTerrainHeight(x+dx,z+dz));
    const lo=Math.min(...heights), hi=Math.max(...heights);
    if(hi-lo>2.1 || hi>115 || lo< -1) return;
    const floors=outer ? 2+Math.floor(rand()*3) : 3+Math.floor(rand()*4);
    const isVilla=floors<=3;
    // Alternate front doors toward the nearest east-west street.
    const streets=[ROAD_Z_FAR_NORTH,ROAD_Z_NORTH_AVE,ROAD_Z_NORTH_CORNICHE,
      ROAD_Z_SOUTH_CORNICHE,ROAD_Z_SOUTH_AVE,ROAD_Z_FAR_SOUTH];
    let nearest=streets[0];
    for(const s of streets) if(Math.abs(s-z)<Math.abs(nearest-z)) nearest=s;
    buildings.push({
      x,y:lo-2.6,z,w,d,h:floors*3.45,floors,rot:nearest>z ? 0 : Math.PI,
      tint:isVilla ? sidingTints[Math.floor(rand()*sidingTints.length)] : limestoneTints[Math.floor(rand()*limestoneTints.length)],isVilla,
      villaRoof:isVilla && rand()>0.35,hasPenthouse:!isVilla && rand()>0.4,
      hasPergola:rand()>0.55,hasDish:rand()>0.55
    });
  }
  for(let z=-445;z<=445;z+=32) for(let x=-512;x<=512;x+=32)
    placeBlock(x,z,false);
  for(let z=-925;z<=925;z+=40) for(let x=-1050;x<=1050;x+=40) {
    if(Math.abs(x)<540 && Math.abs(z)<480) continue;
    placeBlock(x,z,true);
  }
  const N = buildings.length;
  const vRoofCount = Math.max(1, buildings.filter((b) => b.villaRoof).length);
  const phCount = Math.max(1, buildings.filter((b) => b.hasPenthouse).length);
  const pgCount = Math.max(1, buildings.filter((b) => b.hasPergola).length);
  const dishCount = Math.max(1, buildings.filter((b) => b.hasDish).length);
  const balcSlots = N * 2; // Up to 2 projecting balcony tiers per building

  const plinthInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plinthMat, N);
  const bInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMaterial, N);
  const crownInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.07, 0.78, 1.07), trimStoneMat, N);
  const parapetInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 0.7, 1.04), roofMat, N);
  const balcSlabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.34, 1), trimStoneMat, balcSlots);
  const balcRailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.85, 1), railGlassMat, balcSlots);
  const porchInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.42, 2.3), trimStoneMat, N);
  const pillarLInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.26, 3.6, 8), trimStoneMat, N);
  const pillarRInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.26, 3.6, 8), trimStoneMat, N);
  const entryGlowInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 2.4, 0.16), entryGlowMat, N);
  const hedgeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.15, 0.9), gardenHedgeMat, N * 2);

  const phInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMaterial, phCount);
  const phRoofInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.08, 0.45, 1.08), trimStoneMat, phCount);
  const vInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.79, 3.4, 4), terracottaMat, vRoofCount);
  const vEaveInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.36, 1.1), trimStoneMat, vRoofCount);
  const pergolaInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.28, 3.2), pergolaWoodMat, pgCount);
  const dishInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.18, 0.24, 10), dishMat, dishCount);

  const tInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.48, 0.48, 1.3, 8), tankMat, N);
  const sInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.9, 0.16, 1.7), solarMat, N);
  const aInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.42, 1.5), awningMat, N);
  const bayInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,14), buildingMaterial, N);
  const bayCap = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.08,1.08,0.3,14), trimStoneMat, N);
  let bayCount=0;

  bInst.castShadow = true;
  bInst.receiveShadow = true;
  plinthInst.receiveShadow = true;
  balcSlabInst.castShadow = true;
  vInst.castShadow = true;
  phInst.castShadow = true;

  const awningPalette = [0xa8382c, 0x1a5682, 0x266e3c, 0xc2862b, 0x3b4859];
  const localPos = (b: BldSpec, lx: number, ly: number, lz: number) => {
    const cos = Math.cos(b.rot);
    const sin = Math.sin(b.rot);
    dummy.position.set(b.x + lx * cos + lz * sin, b.y + ly, b.z - lx * sin + lz * cos);
  };

  let vIdx = 0;
  let phIdx = 0;
  let pgIdx = 0;
  let dishIdx = 0;
  let balcIdx = 0;
  let hedgeIdx = 0;

  buildings.forEach((b, i) => {
    // Grounded carved limestone garden plinth / foundation base
    dummy.position.set(b.x, b.y + 1.4, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w * 1.12, 2.8, b.d * 1.12);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(i, dummy.matrix);

    // Main sculpted limestone facade body
    dummy.position.set(b.x, b.y + b.h * 0.5, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    bInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(b.tint);
    bInst.setColorAt(i, cTmp);
    // Detached homes use the Blender siding, gable and porch modules.
    if(b.isVilla) return;
    if(b.isVilla || i%7===0) {
      localPos(b,0,b.h*0.5,b.d*0.48);
      dummy.rotation.set(0,b.rot,0); dummy.scale.set(1.8,b.h*0.98,1.8); dummy.updateMatrix();
      bayInst.setMatrixAt(bayCount,dummy.matrix); bayInst.setColorAt(bayCount,cTmp);
      localPos(b,0,b.h+0.2,b.d*0.48); dummy.scale.set(1.8,1,1.8); dummy.updateMatrix();
      bayCap.setMatrixAt(bayCount,dummy.matrix); bayCount++;
    }

    // Protruding classical cornice molding + parapet roof lip
    dummy.position.set(b.x, b.y + b.h + 0.1, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w, 1, b.d);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(b.x, b.y + b.h + 0.55, b.z);
    dummy.scale.set(b.w * 0.96, 1, b.d * 0.96);
    dummy.updateMatrix();
    parapetInst.setMatrixAt(i, dummy.matrix);

    // Multi-tier projecting balconies with tinted-glass balustrades wrapping the front facade!
    const tierCount = b.floors >= 4 ? 2 : 1;
    for (let t = 0; t < tierCount; t++) {
      const by = 4.6 + t * 7.6;
      if (by >= b.h - 1.2) continue;
      localPos(b, 0, by, b.d * 0.5 + 0.9);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.w * 0.86, 1, 1.9);
      dummy.updateMatrix();
      balcSlabInst.setMatrixAt(balcIdx, dummy.matrix);

      localPos(b, 0, by + 0.58, b.d * 0.5 + 1.72);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.w * 0.84, 1, 0.14);
      dummy.updateMatrix();
      balcRailInst.setMatrixAt(balcIdx, dummy.matrix);
      balcIdx++;
    }

    // Front Entrance Portico Canopy, twin limestone columns & warm glowing entrance doorway!
    localPos(b, 0, 5.15, b.d * 0.5 + 1.05);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    porchInst.setMatrixAt(i, dummy.matrix);

    localPos(b, -1.8, 3.2, b.d * 0.5 + 1.75);
    dummy.updateMatrix();
    pillarLInst.setMatrixAt(i, dummy.matrix);

    localPos(b, 1.8, 3.2, b.d * 0.5 + 1.75);
    dummy.updateMatrix();
    pillarRInst.setMatrixAt(i, dummy.matrix);

    localPos(b, 0, 3.2, b.d * 0.5 + 0.06);
    dummy.updateMatrix();
    entryGlowInst.setMatrixAt(i, dummy.matrix);

    // Front garden privacy hedges framing the villa/building entry
    for (const side of [-1, 1]) {
      localPos(b, side * (b.w * 0.34), 2.55, b.d * 0.5 + 1.45);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.w * 0.24, 1, 1);
      dummy.updateMatrix();
      hedgeInst.setMatrixAt(hedgeIdx++, dummy.matrix);
    }

    // Pitched red terracotta roof with white stone eaves for West Amman villas!
    if (b.villaRoof && vIdx < vRoofCount) {
      dummy.position.set(b.x, b.y + b.h + 0.55, b.z);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.w * 0.99, 1, b.d * 0.99);
      dummy.updateMatrix();
      vEaveInst.setMatrixAt(vIdx, dummy.matrix);

      dummy.position.set(b.x, b.y + b.h + 2.35, b.z);
      dummy.rotation.set(0, b.rot + Math.PI * 0.25, 0);
      dummy.scale.set(b.w * 1.0, 1, b.d * 1.0);
      dummy.updateMatrix();
      vInst.setMatrixAt(vIdx, dummy.matrix);
      vIdx++;
    }

    // Stepped luxury rooftop penthouse ("Roof Studio") with sunlit terrace!
    const topBaseY = b.hasPenthouse ? b.h + 3.4 : b.h;
    if (b.hasPenthouse && phIdx < phCount) {
      localPos(b, -b.w * 0.08, b.h + 1.75, -b.d * 0.08);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.w * 0.58, 3.2, b.d * 0.58);
      dummy.updateMatrix();
      phInst.setMatrixAt(phIdx, dummy.matrix);
      cTmp.setHex(b.tint);
      phInst.setColorAt(phIdx, cTmp);

      localPos(b, -b.w * 0.08, b.h + 3.55, -b.d * 0.08);
      dummy.scale.set(b.w * 0.6, 1, b.d * 0.6);
      dummy.updateMatrix();
      phRoofInst.setMatrixAt(phIdx, dummy.matrix);
      phIdx++;
    }

    // Shaded timber terrace pergola on flat roofs
    if (b.hasPergola && !b.villaRoof && pgIdx < pgCount) {
      localPos(b, b.w * 0.14, topBaseY + 2.1, b.d * 0.12);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pergolaInst.setMatrixAt(pgIdx++, dummy.matrix);
    }

    // Rooftop satellite dish
    if (b.hasDish && !b.villaRoof && dishIdx < dishCount) {
      localPos(b, b.w * 0.28, topBaseY + 1.25, -b.d * 0.22);
      dummy.rotation.set(0.65, b.rot + 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dishInst.setMatrixAt(dishIdx++, dummy.matrix);
    }

    // Iconic Jordanian white water tank + tilted solar heater panel
    localPos(b, -b.w * 0.22, topBaseY + 1.35, -b.d * 0.12);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tInst.setMatrixAt(i, dummy.matrix);

    localPos(b, b.w * 0.1, topBaseY + 1.25, -b.d * 0.12);
    dummy.rotation.set(0.4, b.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sInst.setMatrixAt(i, dummy.matrix);

    // Colorful ground-floor café/balcony fabric awning
    localPos(b, 0, 4.9, b.d * 0.5 + 0.72);
    dummy.rotation.set(0.22, b.rot, 0);
    dummy.scale.set(b.w * 0.62, 1, 1);
    dummy.updateMatrix();
    aInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(awningPalette[i % awningPalette.length]);
    aInst.setColorAt(i, cTmp);
  });

  balcSlabInst.count = balcIdx;
  balcRailInst.count = balcIdx;
  hedgeInst.count = hedgeIdx;
  vInst.count = vIdx;
  bayInst.count=bayCount; bayCap.count=bayCount;
  vEaveInst.count = vIdx;
  phInst.count = phIdx;
  phRoofInst.count = phIdx;
  pergolaInst.count = pgIdx;
  dishInst.count = dishIdx;

  bInst.instanceColor!.needsUpdate = true;
  phInst.instanceColor!.needsUpdate = true;
  aInst.instanceColor!.needsUpdate = true;
  bInst.computeBoundingSphere();
  plinthInst.computeBoundingSphere();
  balcSlabInst.computeBoundingSphere();

  const cityStreaming = createCityStreaming(scene, [
    plinthInst,
    bInst,
    crownInst,
    parapetInst,
    balcSlabInst,
    balcRailInst,
    porchInst,
    pillarLInst,
    pillarRInst,
    entryGlowInst,
    hedgeInst,
    phInst,
    phRoofInst,
    vInst,
    vEaveInst,
    pergolaInst,
    dishInst,
    tInst,
    sInst,
    aInst, bayInst, bayCap
  ], [0, 1, 2, 10, 11, 12]);
  const urbanFacades=createUrbanFacades(scene,bInst,buildings.map(b=>b.floors),
    buildings.map(b=>b.isVilla && Math.abs(Math.round(b.x*3+b.z*7))%3===0));
  // Register every single Amman house, villa & apartment building as a SOLID 3D collider!
  buildings.forEach((b) => {
    ammanCollisions.addBox(b.x, b.z, b.w * 1.08, b.d * 1.08, b.y, b.y + b.h + (b.villaRoof ? 3.8 : b.hasPenthouse ? 3.8 : 1.5), b.rot, false, 'building');
  });

  // 13. LUSH AMMAN VEGETATION: Organic multi-cluster Mediterranean trees & curved arched palms!
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x57402c, roughness: 0.95, envMapIntensity: 0.18 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b6337, roughness: 0.86, envMapIntensity: 0.24 });
  const oliveLeafMat = new THREE.MeshStandardMaterial({ color: 0x546945, roughness: 0.92, envMapIntensity: 0.22 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x264429, roughness: 0.9, envMapIntensity: 0.2 });
  const jacarandaMat = new THREE.MeshStandardMaterial({ color: 0x7664a8, roughness: 0.88, envMapIntensity: 0.22 });

  // Gracefully drooping arched 3-segment palm fronds (9 fronds per crown!)
  const frondGeos: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 9; f++) {
    const angle = (f / 9) * Math.PI * 2;
    const tilt = (f % 2 === 0 ? 0.06 : -0.1);
    const s1 = new THREE.BoxGeometry(0.66, 0.08, 1.85);
    s1.translate(0, 0.18, 0.92);
    s1.rotateX(-0.32 + tilt);
    s1.rotateY(angle);
    frondGeos.push(s1);
    const s2 = new THREE.BoxGeometry(0.56, 0.07, 1.75);
    s2.translate(0, 0.32, 2.38);
    s2.rotateX(0.18 + tilt);
    s2.rotateY(angle);
    frondGeos.push(s2);
    const s3 = new THREE.BoxGeometry(0.32, 0.05, 1.5);
    s3.translate(0, -0.58, 3.65);
    s3.rotateX(0.64 + tilt);
    s3.rotateY(angle);
    frondGeos.push(s3);
  }
  const palmCrownGeo = mergeGeometries(frondGeos)!;
  frondGeos.forEach((g) => g.dispose());

  // Multi-lobe organic merged canopies (replaces harsh single-polygon lollipop blobs at zero extra draw calls!)
  const buildOrganicCanopyGeo = (radius: number, squashY: number): THREE.BufferGeometry => {
    const lobes = [
      { x: 0, y: 0.2, z: 0, r: radius * 0.82 },
      { x: radius * 0.56, y: -0.05, z: radius * 0.28, r: radius * 0.62 },
      { x: -radius * 0.52, y: 0.05, z: radius * 0.34, r: radius * 0.58 },
      { x: 0.08 * radius, y: 0.12, z: -radius * 0.52, r: radius * 0.6 },
    ];
    const parts = lobes.map((lb) => {
      const g = new THREE.IcosahedronGeometry(lb.r, 1);
      g.scale(1.06, squashY, 1.0);
      g.translate(lb.x, lb.y, lb.z);
      return g;
    });
    const merged = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    return merged;
  };
  const oliveCrownGeo = buildOrganicCanopyGeo(2.85, 0.72);
  const jacarandaCrownGeo = buildOrganicCanopyGeo(3.2, 0.62);

  // 3-tier slender organic Mediterranean cypress geometry
  const cyParts = [
    new THREE.ConeGeometry(1.75, 4.8, 8).translate(0, -1.6, 0),
    new THREE.ConeGeometry(1.42, 4.6, 8).translate(0, 1.1, 0),
    new THREE.ConeGeometry(0.92, 3.8, 8).translate(0, 3.5, 0),
  ];
  const cypressCrownGeo = mergeGeometries(cyParts)!;
  cyParts.forEach((p) => p.dispose());

  const palms: { x: number; y: number; z: number; s: number }[] = [];
  for (let x = -405; x <= 405; x += 20) {
    if (BRIDGES.some((b) => Math.abs(x - b.x) < 14)) continue;
    const rc = getRiverCenterZ(x);
    palms.push({ x: x + 4, y: 0.14, z: rc - RIVER_HALF_WIDTH - 10.5, s: 0.92 + rand() * 0.35 });
    palms.push({ x: x + 4, y: 0.14, z: rc + RIVER_HALF_WIDTH + 10.5, s: 0.92 + rand() * 0.35 });
  }
  avenueTrees.filter((t) => t.kind === 3).forEach((t) => palms.push({ x: t.x, y: 0.24, z: t.z, s: 0.85 }));

  const palmTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.38, 7.6, 7), trunkMat, palms.length);
  const palmCrowns = new THREE.InstancedMesh(palmCrownGeo, palmLeafMat, palms.length);
  palms.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 3.8 * p.s, p.z);
    dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.06);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.y + 7.5 * p.s, p.z);
    dummy.rotation.y += 0.3;
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 === 0 ? 0xffffff : 0xcde3c1);
    palmCrowns.setColorAt(i, cTmp);
  });
  palmCrowns.instanceColor!.needsUpdate = true;
  scene.add(palmTrunks, palmCrowns);
  palms.forEach((p) => {
    ammanCollisions.addCircle(p.x, p.z, 0.45 * p.s, p.y, p.y + 8.5 * p.s, { tag: 'tree' });
  });

  const olives: { x: number; y: number; z: number; s: number }[] = [];
  const cypresses: { x: number; y: number; z: number; s: number }[] = [];
  const jacarandas: { x: number; y: number; z: number; s: number }[] = [];

  // Push sidewalk avenue trees straight into their species buckets!
  avenueTrees.forEach((t) => {
    if (t.kind === 0) olives.push({ x: t.x, y: 0.24, z: t.z, s: 0.92 });
    else if (t.kind === 1) cypresses.push({ x: t.x, y: 0.24, z: t.z, s: 0.9 });
    else if (t.kind === 2) jacarandas.push({ x: t.x, y: 0.24, z: t.z, s: 0.95 });
  });

  // Add lush hillside & park groves climbing up the Amman mountains!
  for (let i = 0; i < 2000 && olives.length + cypresses.length + jacarandas.length < 1150; i++) {
    const x = (rand() - 0.5) * 1240;
    const z = (rand() - 0.5) * 1140;
    if (getRiverDistance(x, z) < RIVER_HALF_WIDTH + CORNICHE_WIDTH + 4) continue;
    if (isOnRoad(x, z, 11) || isInsideLandmarkZone(x, z, 8)) continue;
    if(buildings.some(b => Math.abs(x-b.x)<b.w*0.6+3 && Math.abs(z-b.z)<b.d*0.6+3)) continue;
    const y = getTerrainHeight(x, z);
    if (y > 95) continue;
    const s = 0.95 + rand() * 0.85;
    if (i % 7 === 0) jacarandas.push({ x, y, z, s });
    else if (i % 3 === 0) cypresses.push({ x, y, z, s });
    else olives.push({ x, y, z, s });
  }

  const oTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.36, 2.9, 6), trunkMat, olives.length);
  const oCrown = new THREE.InstancedMesh(oliveCrownGeo, oliveLeafMat, olives.length);
  olives.forEach((o, i) => {
    dummy.position.set(o.x, o.y + 1.35 * o.s, o.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(o.s, o.s, o.s);
    dummy.updateMatrix();
    oTrunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(o.x, o.y + 3.85 * o.s, o.z);
    dummy.scale.set(o.s * 1.15, o.s * 0.95, o.s * 1.08);
    dummy.updateMatrix();
    oCrown.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xd2dfc7 : 0xb5c9a8);
    oCrown.setColorAt(i, cTmp);
    ammanCollisions.addCircle(o.x, o.z, 0.48 * o.s, o.y, o.y + 5.2 * o.s, { tag: 'tree' });
  });
  oCrown.instanceColor!.needsUpdate = true;
  scene.add(oTrunk, oCrown);

  const cCrown = new THREE.InstancedMesh(cypressCrownGeo, cypressMat, cypresses.length);
  cypresses.forEach((c, i) => {
    dummy.position.set(c.x, c.y + 4.4 * c.s, c.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(c.s, c.s, c.s);
    dummy.updateMatrix();
    cCrown.setMatrixAt(i, dummy.matrix);
    ammanCollisions.addCircle(c.x, c.z, 0.95 * c.s, c.y, c.y + 9.2 * c.s, { tag: 'tree' });
  });
  scene.add(cCrown);

  const jTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 3.5, 6), trunkMat, jacarandas.length);
  const jCrown = new THREE.InstancedMesh(jacarandaCrownGeo, jacarandaMat, jacarandas.length);
  jacarandas.forEach((j, i) => {
    dummy.position.set(j.x, j.y + 1.65 * j.s, j.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(j.s, j.s, j.s);
    dummy.updateMatrix();
    jTrunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(j.x, j.y + 4.8 * j.s, j.z);
    dummy.scale.set(j.s * 1.32, j.s * 0.8, j.s);
    dummy.updateMatrix();
    jCrown.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 === 0 ? 0xffffff : 0xccb3ff);
    jCrown.setColorAt(i, cTmp);
    ammanCollisions.addCircle(j.x, j.z, 0.5 * j.s, j.y, j.y + 6.0 * j.s, { tag: 'tree' });
  });
  jCrown.instanceColor!.needsUpdate = true;
  scene.add(jTrunk, jCrown);

  // 14. 145 ARTICULATED WALKING PEDESTRIANS (Sidewalks, Corniche & Mosque Courtyard)
  // Plus 310 high-detail animated crowd members in Downtown Boulevard & Roman Theater / Hashemite Plaza!
  const pedCount = 145;
  interface PedSpec {
    x: number;
    z: number;
    minX: number;
    maxX: number;
    speed: number;
    dir: number;
    phase: number;
    y: number;
    isRiver: boolean;
    side: number;
  }
  const pedData: PedSpec[] = [];
  for (let i = 0; i < pedCount; i++) {
    let px = 0;
    let pz = 0;
    let minX = -320;
    let maxX = 320;
    let py = 0.24;
    let isRiver = false;
    const side = i % 2 === 0 ? -1 : 1;

    if (i < 60) {
      // Right on the North & South Corniche AVENUE SIDEWALKS where the player car spawns!
      minX = -340;
      maxX = 340;
      px = -210 + rand() * 380;
      const roadZ = i % 4 < 2 ? ROAD_Z_NORTH_CORNICHE : ROAD_Z_SOUTH_CORNICHE;
      pz = roadZ + side * (ROAD_WIDTH_WIDE * 0.5 + 2.0 + (rand() - 0.5) * 0.9);
      py = 0.24;
    } else if (i < 115) {
      // Corniche riverwalk promenade
      isRiver = true;
      px = -320 + rand() * 640;
      pz = getRiverCenterZ(px) + side * (RIVER_HALF_WIDTH + 6.5);
      py = 0.16;
    } else {
      // King Abdullah I Mosque courtyard (walk south of reflecting pool so zero pedestrians enter water!)
      minX = 28;
      maxX = 116;
      px = minX + rand() * (maxX - minX);
      pz = -104 + (rand() - 0.5) * 14;
      py = 0.35;
    }
    pedData.push({
      x: px,
      z: pz,
      minX,
      maxX,
      speed: 1.6 + rand() * 1.4,
      dir: rand() > 0.5 ? 1 : -1,
      phase: rand() * Math.PI * 2,
      y: py,
      isRiver,
      side,
    });
  }

  const pedTorso = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.72, 0.28), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }), pedCount);
  const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 7, 7), new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.7 }), pedCount);
  const pedLegL = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.72, 0.2), new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.85 }), pedCount);
  const pedLegR = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.72, 0.2), new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.85 }), pedCount);
  const outfitColors = [0x1e4e79, 0xb83838, 0x2e7540, 0xf2eee6, 0x3b4252, 0xd48c28, 0x6e448c, 0x16808f];
  for (let i = 0; i < pedCount; i++) {
    cTmp.setHex(outfitColors[i % outfitColors.length]);
    pedTorso.setColorAt(i, cTmp);
  }
  pedTorso.instanceColor!.needsUpdate = true;
  pedTorso.frustumCulled = false;
  pedHead.frustumCulled = false;
  pedLegL.frustumCulled = false;
  pedLegR.frustumCulled = false;
  scene.add(pedTorso, pedHead, pedLegL, pedLegR);

  // 14B. 310 ARTICULATED ANIMATED CROWDS (Downtown Boulevard & Roman Theater / Hashemite Plaza)
  const crowdAgents = generateCityCrowds();
  const crowdCount = crowdAgents.length;
  const crowdPose: CrowdPose = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    bobY: 0,
    legSwingL: 0,
    legSwingR: 0,
    armSwingL: 0,
    armSwingR: 0,
    armRaiseL: 0,
    armRaiseR: 0,
    torsoLeanX: 0,
    torsoSwayZ: 0,
    seated: false,
  };
  const crowdDummy = new THREE.Object3D();
  crowdDummy.rotation.order = 'YXZ';

  // Pivoted limb geometries so legs swing from hips & arms swing from shoulders naturally!
  const crowdTorsoGeo = new THREE.BoxGeometry(0.48, 0.68, 0.29);
  const crowdHeadGeo = new THREE.SphereGeometry(0.21, 8, 8);
  const crowdHeadwearGeo = new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const crowdLegGeo = new THREE.BoxGeometry(0.17, 0.72, 0.19).translate(0, -0.35, 0);
  const crowdArmGeo = new THREE.BoxGeometry(0.135, 0.56, 0.15).translate(0, -0.26, 0);
  const crowdShadowGeo = new THREE.CircleGeometry(0.38, 10).rotateX(-Math.PI / 2);

  const crowdTorso = new THREE.InstancedMesh(
    crowdTorsoGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76 }),
    crowdCount
  );
  const crowdHead = new THREE.InstancedMesh(
    crowdHeadGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 }),
    crowdCount
  );
  const crowdHeadwear = new THREE.InstancedMesh(
    crowdHeadwearGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
    crowdCount
  );
  const crowdLegL = new THREE.InstancedMesh(
    crowdLegGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }),
    crowdCount
  );
  const crowdLegR = new THREE.InstancedMesh(
    crowdLegGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }),
    crowdCount
  );
  const crowdArmL = new THREE.InstancedMesh(
    crowdArmGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    crowdCount
  );
  const crowdArmR = new THREE.InstancedMesh(
    crowdArmGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    crowdCount
  );
  const crowdShadow = new THREE.InstancedMesh(
    crowdShadowGeo,
    new THREE.MeshBasicMaterial({ color: 0x0b0e14, transparent: true, opacity: 0.24, depthWrite: false }),
    crowdCount
  );

  for (let i = 0; i < crowdCount; i++) {
    const a = crowdAgents[i];
    cTmp.setHex(CROWD_OUTFIT_COLORS[a.outfitIdx]);
    crowdTorso.setColorAt(i, cTmp);
    crowdArmL.setColorAt(i, cTmp);
    crowdArmR.setColorAt(i, cTmp);

    cTmp.setHex(CROWD_PANTS_COLORS[a.pantsIdx]);
    crowdLegL.setColorAt(i, cTmp);
    crowdLegR.setColorAt(i, cTmp);

    cTmp.setHex(CROWD_SKIN_COLORS[a.skinIdx]);
    crowdHead.setColorAt(i, cTmp);

    cTmp.setHex(CROWD_HEADWEAR_COLORS[a.headwearIdx]);
    crowdHeadwear.setColorAt(i, cTmp);
  }
  crowdTorso.instanceColor!.needsUpdate = true;
  crowdArmL.instanceColor!.needsUpdate = true;
  crowdArmR.instanceColor!.needsUpdate = true;
  crowdLegL.instanceColor!.needsUpdate = true;
  crowdLegR.instanceColor!.needsUpdate = true;
  crowdHead.instanceColor!.needsUpdate = true;
  crowdHeadwear.instanceColor!.needsUpdate = true;

  [crowdTorso, crowdHead, crowdHeadwear, crowdLegL, crowdLegR, crowdArmL, crowdArmR, crowdShadow].forEach((m) => {
    m.frustumCulled = false;
    scene.add(m);
  });

  // 15. Graceful White Doves Circling Above Citadel & Corniche
  const birdCount = 24;
  const birdGeo = mergeGeometries([
    new THREE.BoxGeometry(0.25, 0.14, 0.75),
    new THREE.BoxGeometry(1.1, 0.06, 0.32).translate(-0.55, 0.08, 0),
    new THREE.BoxGeometry(1.1, 0.06, 0.32).translate(0.55, 0.08, 0),
  ])!;
  const birdInst = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0xf8f9fb }), birdCount);
  birdInst.frustumCulled = false;
  birdInst.visible=false;
  scene.add(birdInst);

  // 16. Volumetric drifting sky clouds are now rendered natively in the GLSL sky dome shader (weather.ts) for photorealism!

  // 17. Leisure River Boats cruising the Artificial River
  const boats = [
    { mesh: createRiverBoat(), x: -240, dir: 1, speed: 5.8, offsetZ: -7.0, phase: 0.4 },
    { mesh: createRiverBoat(), x: 80, dir: -1, speed: 4.8, offsetZ: 7.0, phase: 1.9 },
    { mesh: createRiverBoat(), x: 245, dir: 1, speed: 6.2, offsetZ: -6.5, phase: 3.1 },
    { mesh: createRiverBoat(), x: -65, dir: -1, speed: 4.2, offsetZ: 7.5, phase: 4.7 },
    { mesh: createRiverBoat(), x: -340, dir: 1, speed: 5.1, offsetZ: 6.0, phase: 2.5 },
  ];
  boats.forEach((b) => scene.add(b.mesh));

  return {
    streamAround: (x,z)=>{ cityStreaming.update(x,z); urbanFacades.update(x,z); },
    waterUniforms,
    waterMaterial,
    roadMaterial,
    buildingMaterial,
    lampBulbMaterial,
    bridgeGlowMaterial,
    update: (time, dt, nightFactor, rainFactor, x = 0, z = 0, quality='high', y=0) => {
      cityStreaming.update(x, z);
      urbanFacades.update(x,z,nightFactor);
      streetLighting.update(x, z, nightFactor, rainFactor, dt);
      wetRoad.update(rainFactor, x, z, quality, y);
      waterUniforms.uTime.value = time;
      waterCenter.value.set(Math.round(x/12)*12,Math.round(z/12)*12);
      waterPatch.position.x=waterCenter.value.x; waterPatch.position.z=waterCenter.value.y;

      const targetRough = 0.8 - rainFactor * 0.56;
      const targetMetal = 0.08 + rainFactor * 0.36;
      for (let i = 0; i < roadMats.length; i++) {
        roadMats[i].roughness = targetRough;
        roadMats[i].metalness = targetMetal;
      }

      buildingMaterial.emissiveIntensity = nightFactor * 1.32;
      entryGlowMat.emissiveIntensity = 0.2 + nightFactor * 2.8;
      lampBulbMaterial.emissiveIntensity = 0.12 + nightFactor * 3.2;
      bridgeGlowMaterial.emissiveIntensity = 0.18 + nightFactor * 3.1;
      abdounCableMat.emissiveIntensity = 0.22 + nightFactor * 3.8;
      abdounStoneMat.emissiveIntensity = nightFactor * 0.36;
      const pulse = 0.85 + Math.sin(time * 2.4) * 0.15;
      abdounRedMat.emissiveIntensity = (0.35 + nightFactor * 4.2) * pulse;
      abdounGreenMat.emissiveIntensity = (0.35 + nightFactor * 4.2) * (1.05 - pulse * 0.12);
      abdounWhiteMat.emissiveIntensity = 0.45 + nightFactor * 4.0;
      abdounDeckLampMat.emissiveIntensity = 0.25 + nightFactor * 3.8;
      abdounRiverGlowA.intensity = nightFactor * 220;
      abdounRiverGlowB.intensity = nightFactor * 165;

      // Update live cycling Traffic Lights
      for (let i = 0; i < signalPosts.length; i++) {
        const sp = signalPosts[i];
        const st = getSignalState(time, sp.phaseOffset, sp.axis);
        sp.red.color.setHex(st === 'red' ? 0xff2b2b : 0x3b0b0b);
        sp.amber.color.setHex(st === 'amber' ? 0xffb82b : 0x3b2a08);
        sp.green.color.setHex(st === 'green' ? 0x22ff66 : 0x0b3a1f);
      }

      // Move boats
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        b.x += b.dir * b.speed * dt;
        if (b.x > 410) b.x = -410;
        if (b.x < -410) b.x = 410;
        const z = getRiverCenterZ(b.x) + b.offsetZ;
        const zNext = getRiverCenterZ(b.x + b.dir * 3) + b.offsetZ;
        const yaw=Math.atan2(-(zNext-z),b.dir*3), surface=waterSample(b.x,z,time);
        b.mesh.position.set(b.x,surface.y+0.12,z);
        b.mesh.rotation.set(-surface.dx*Math.sin(yaw)-surface.dz*Math.cos(yaw),yaw,
          surface.dx*Math.cos(yaw)-surface.dz*Math.sin(yaw),'YXZ');
      }

      // Gently animate alpine waterfall mist puffs
      for (let i = 0; i < mistPuffs.length; i++) {
        const p = mistPuffs[i];
        p.position.y = 2.5 + (i % 3) * 3.0 + Math.sin(time * 1.9 + i * 1.2) * 1.6;
        p.scale.setScalar(0.92 + Math.sin(time * 1.4 + i) * 0.14);
      }

      // Animate articulated strolling pedestrians (legs swinging cleanly!)
      for (let i = 0; i < pedCount; i++) {
        const p = pedData[i];
        p.x += p.dir * p.speed * dt;
        if (p.x > p.maxX || p.x < p.minX) p.dir *= -1;
        const stride = Math.sin(time * 6.8 + p.phase);
        const bob = Math.abs(stride) * 0.08;
        const pz = p.isRiver ? getRiverCenterZ(p.x) + p.side * (RIVER_HALF_WIDTH + 6.5) : p.z;
        const yaw = p.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        dummy.scale.set(1.08, 1.08, 1.08);
        dummy.position.set(p.x, p.y + 1.12 + bob, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        pedTorso.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y + 1.72 + bob, pz);
        dummy.updateMatrix();
        pedHead.setMatrixAt(i, dummy.matrix);

        // Animated legs
        dummy.scale.set(1, 1, 1);
        dummy.position.set(p.x, p.y + 0.42, pz + (p.dir > 0 ? -0.14 : 0.14));
        dummy.rotation.set(stride * 0.45, yaw, 0);
        dummy.updateMatrix();
        pedLegL.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y + 0.42, pz + (p.dir > 0 ? 0.14 : -0.14));
        dummy.rotation.set(-stride * 0.45, yaw, 0);
        dummy.updateMatrix();
        pedLegR.setMatrixAt(i, dummy.matrix);
      }
      pedTorso.instanceMatrix.needsUpdate = true;
      pedHead.instanceMatrix.needsUpdate = true;
      pedLegL.instanceMatrix.needsUpdate = true;
      pedLegR.instanceMatrix.needsUpdate = true;

      // Animate 310 articulated Downtown Boulevard & Roman Theater crowd pedestrians!
      for (let i = 0; i < crowdCount; i++) {
        const a = crowdAgents[i];
        stepCrowdAgent(a, dt, time, crowdPose);
        const hs = a.heightScale;
        const ws = a.widthScale;
        const cosY = Math.cos(crowdPose.yaw);
        const sinY = Math.sin(crowdPose.yaw);

        const hipBaseY = crowdPose.seated ? 0.38 * hs : 0.74 * hs;
        const torsoBaseY = crowdPose.seated ? 0.72 * hs : 1.09 * hs;
        const headBaseY = crowdPose.seated ? 1.24 * hs : 1.62 * hs;
        const shoulderY = crowdPose.seated ? 0.99 * hs : 1.38 * hs;

        // Ground contact shadow (tiny on seated cavea stone)
        crowdDummy.position.set(crowdPose.x, crowdPose.y + 0.03, crowdPose.z);
        crowdDummy.rotation.set(0, 0, 0);
        const shadowS = crowdPose.seated ? 0.001 : ws;
        crowdDummy.scale.set(shadowS, shadowS, shadowS);
        crowdDummy.updateMatrix();
        crowdShadow.setMatrixAt(i, crowdDummy.matrix);

        // Torso
        crowdDummy.position.set(crowdPose.x, crowdPose.y + torsoBaseY + crowdPose.bobY, crowdPose.z);
        crowdDummy.rotation.set(crowdPose.torsoLeanX, crowdPose.yaw, crowdPose.torsoSwayZ);
        crowdDummy.scale.set(ws, hs, ws);
        crowdDummy.updateMatrix();
        crowdTorso.setMatrixAt(i, crowdDummy.matrix);

        // Head
        crowdDummy.position.set(crowdPose.x, crowdPose.y + headBaseY + crowdPose.bobY, crowdPose.z);
        crowdDummy.rotation.set(0, crowdPose.yaw, crowdPose.torsoSwayZ * 0.5);
        crowdDummy.scale.set(hs, hs, hs);
        crowdDummy.updateMatrix();
        crowdHead.setMatrixAt(i, crowdDummy.matrix);

        // Headwear (hair cap / hijab drape / Jordanian keffiyeh / cap)
        if (a.headwearKind === 'none') {
          crowdDummy.scale.set(0.001, 0.001, 0.001);
        } else if (a.headwearKind === 'hijab') {
          crowdDummy.position.set(crowdPose.x, crowdPose.y + headBaseY + 0.02 * hs + crowdPose.bobY, crowdPose.z);
          crowdDummy.scale.set(hs * 1.08, hs * 1.28, hs * 1.08);
        } else if (a.headwearKind === 'keffiyeh') {
          crowdDummy.position.set(crowdPose.x, crowdPose.y + headBaseY + 0.03 * hs + crowdPose.bobY, crowdPose.z);
          crowdDummy.scale.set(hs * 1.15, hs * 1.1, hs * 1.15);
        } else {
          crowdDummy.position.set(crowdPose.x, crowdPose.y + headBaseY + 0.04 * hs + crowdPose.bobY, crowdPose.z);
          crowdDummy.scale.set(hs * 1.02, hs * 0.92, hs * 1.02);
        }
        crowdDummy.updateMatrix();
        crowdHeadwear.setMatrixAt(i, crowdDummy.matrix);

        // Legs pivoted from hip joint!
        const hipOff = 0.135 * ws;
        crowdDummy.scale.set(ws, hs, ws);
        crowdDummy.position.set(
          crowdPose.x - hipOff * cosY,
          crowdPose.y + hipBaseY + crowdPose.bobY * 0.4,
          crowdPose.z + hipOff * sinY
        );
        crowdDummy.rotation.set(crowdPose.legSwingL, crowdPose.yaw, 0);
        crowdDummy.updateMatrix();
        crowdLegL.setMatrixAt(i, crowdDummy.matrix);

        crowdDummy.position.set(
          crowdPose.x + hipOff * cosY,
          crowdPose.y + hipBaseY + crowdPose.bobY * 0.4,
          crowdPose.z - hipOff * sinY
        );
        crowdDummy.rotation.set(crowdPose.legSwingR, crowdPose.yaw, 0);
        crowdDummy.updateMatrix();
        crowdLegR.setMatrixAt(i, crowdDummy.matrix);

        // Arms pivoted from shoulder joint!
        const shOff = 0.31 * ws;
        crowdDummy.position.set(
          crowdPose.x - shOff * cosY,
          crowdPose.y + shoulderY + crowdPose.bobY,
          crowdPose.z + shOff * sinY
        );
        crowdDummy.rotation.set(crowdPose.armSwingL, crowdPose.yaw, -crowdPose.armRaiseL);
        crowdDummy.updateMatrix();
        crowdArmL.setMatrixAt(i, crowdDummy.matrix);

        crowdDummy.position.set(
          crowdPose.x + shOff * cosY,
          crowdPose.y + shoulderY + crowdPose.bobY,
          crowdPose.z - shOff * sinY
        );
        crowdDummy.rotation.set(crowdPose.armSwingR, crowdPose.yaw, crowdPose.armRaiseR);
        crowdDummy.updateMatrix();
        crowdArmR.setMatrixAt(i, crowdDummy.matrix);
      }
      crowdShadow.instanceMatrix.needsUpdate = true;
      crowdTorso.instanceMatrix.needsUpdate = true;
      crowdHead.instanceMatrix.needsUpdate = true;
      crowdHeadwear.instanceMatrix.needsUpdate = true;
      crowdLegL.instanceMatrix.needsUpdate = true;
      crowdLegR.instanceMatrix.needsUpdate = true;
      crowdArmL.instanceMatrix.needsUpdate = true;
      crowdArmR.instanceMatrix.needsUpdate = true;

      // Animate circling white doves
      for (let i = 0; i < birdCount; i++) {
        const cx = i < 12 ? 280 : 15;
        const cz = i < 12 ? -315 : 0;
        const r = 38 + (i % 6) * 14;
        const a = time * (0.28 + (i % 5) * 0.04) + i * 0.52;
        const bx = cx + Math.cos(a) * r;
        const bz = cz + Math.sin(a) * r;
        const by = (i < 12 ? 78 : 34) + Math.sin(time * 1.4 + i) * 4.5;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, -a, Math.sin(time * 9 + i) * 0.15);
        dummy.scale.setScalar(1.25);
        dummy.updateMatrix();
        birdInst.setMatrixAt(i, dummy.matrix);
      }
      birdInst.instanceMatrix.needsUpdate = true;

      suburbsHandles.update(time, nightFactor);
    },
  };
}

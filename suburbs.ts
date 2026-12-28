import * as THREE from 'three';
import { ammanCollisions } from './collisions';
import {
  HIGHWAY_WIDTH,
  HIGHWAY_X_EAST,
  HIGHWAY_X_WEST,
  HIGHWAY_Z_NORTH,
  HIGHWAY_Z_SOUTH,
  RADIAL_EAST_END,
  RADIAL_NORTH_END,
  RADIAL_SOUTH_END,
  RADIAL_WEST_END,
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
  SUBURB_DISTRICTS,
  SuburbDef,
} from './terrain';
import { ProceduralTextures } from './textures';

export interface SuburbsHandles {
  root: THREE.Group;
  update: (time: number, nightFactor: number) => void;
}

function createHighwaySignTexture(line1: string, line2: string, arrowText: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 768;
  const ctx = c.getContext('2d')!;
  ctx.scale(4,4);

  ctx.fillStyle = '#0e5a3a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Cairo", "Tajawal", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, 68);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 30px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(line2, 256, 122);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(arrowText, 256, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildHighwaysAndSuburbs(
  scene: THREE.Scene,
  textures: ProceduralTextures
): SuburbsHandles {
  const root = new THREE.Group();
  root.name = 'greater_amman_expansion';
  scene.add(root);

  const rand = seededRand(202699);
  const dummy = new THREE.Object3D();

  // Shared materials calibrated for crisp Amman sunlit PBR contrast
  const highwayAsphaltBase = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    color: 0xc2c6cc,
    roughness: 0.88,
    metalness: 0.04,
  });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.86, metalness: 0.04 });
  const guardrailMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.42, metalness: 0.72 });
  const limestoneMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneFacade,
    bumpMap: textures.limestoneBump,
    bumpScale: 0.08,
    roughnessMap: textures.limestoneRoughness,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });
  const mosqueWallMat = new THREE.MeshStandardMaterial({
    color: 0xf1eadc,
    bumpMap: textures.limestoneBump,
    bumpScale: 0.05,
    roughness: 0.78,
    metalness: 0.02,
  });
  const archDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b2f3c, roughness: 0.45, metalness: 0.25 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0xc2b8a3, roughness: 0.94 });
  const hangarRoofMat = new THREE.MeshStandardMaterial({ color: 0x45515e, roughness: 0.55, metalness: 0.45 });
  const bayDoorMat = new THREE.MeshStandardMaterial({ color: 0x2f3b47, roughness: 0.48, metalness: 0.52 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xddd0bc, roughness: 0.84 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb45534, roughness: 0.76 });
  const glassOfficeMat = new THREE.MeshStandardMaterial({
    map: textures.glassTower,
    emissiveMap: textures.glassTowerEmissive,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.05,
    color: 0xc4d8e8,
    roughness: 0.18,
    metalness: 0.62,
  });
  const solarPanelMat = new THREE.MeshStandardMaterial({
    color: 0x163860,
    roughness: 0.16,
    metalness: 0.82,
  });
  const plazaTileMat = new THREE.MeshStandardMaterial({
    map: textures.cornicheTile,
    color: 0xe6dccb,
    roughness: 0.86,
  });
  const parkGrassMat = new THREE.MeshStandardMaterial({
    map: textures.parkGrass,
    color: 0xcfd6c3,
    roughness: 0.94,
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x525c66, roughness: 0.48, metalness: 0.68 });
  const hwBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: new THREE.Color(0xffc166),
    emissiveIntensity: 0.16,
    roughness: 0.25,
  });
  const mosqueDomeMat = new THREE.MeshStandardMaterial({
    map: textures.mosqueDome,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2b046, roughness: 0.25, metalness: 0.85 });
  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: new THREE.Color(0xff1a1a),
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const whiteMastMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.22 });
  const warehouseMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd2, roughness: 0.68, metalness: 0.24 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x543c2a, roughness: 0.95 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x355336, roughness: 0.9 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x5b6c48, roughness: 0.9 });

  const lampTransforms: { x: number; z: number; rotY: number; wide: boolean }[] = [];

  // Helper to lay a straight road or divided expressway cleanly flush at y = 0.05
  const addHighwaySegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    divided: boolean
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 2) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(x2 - x1, z2 - z1);

    const tex = textures.roadAsphalt.clone();
    tex.needsUpdate = true;
    tex.repeat.set(divided ? 2 : 1, Math.max(1, len / 22));
    const mat = highwayAsphaltBase.clone();
    mat.map = tex;

    const roadGeo = new THREE.PlaneGeometry(width, len);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMesh = new THREE.Mesh(roadGeo, mat);
    roadMesh.position.set(cx, 0.048, cz);
    roadMesh.rotation.y = angle;
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    const nx = Math.cos(angle);
    const nz = -Math.sin(angle);

    // Subtle paved shoulders on both sides
    for (const side of [-1, 1]) {
      const shGeo = new THREE.BoxGeometry(2.6, 0.16, len);
      const sh = new THREE.Mesh(shGeo, stoneTrimMat);
      sh.position.set(cx + nx * side * (width * 0.5 + 1.3), 0.06, cz + nz * side * (width * 0.5 + 1.3));
      sh.rotation.y = angle;
      sh.receiveShadow = true;
      root.add(sh);
    }

    if (divided && len > 28) {
      // Concrete median Jersey barrier down the highway centerline (gap at intersections left by caller)
      const medLen = Math.max(4, len - 22);
      const med = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, medLen), barrierMat);
      med.position.set(cx, 0.48, cz);
      med.rotation.y = angle;
      med.castShadow = true;
      med.receiveShadow = true;
      root.add(med);

      // Center median double-arm LED highway poles
      const step = 44;
      const count = Math.floor(medLen / step);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / Math.max(1, count) - 0.5;
        const lx = cx + Math.sin(angle) * (t * medLen);
        const lz = cz + Math.cos(angle) * (t * medLen);
        lampTransforms.push({ x: lx, z: lz, rotY: angle, wide: true });
      }
    } else if (len > 40) {
      // Single-side streetlamps along connectors
      const step = 38;
      const count = Math.floor(len / step);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / Math.max(1, count) - 0.5;
        const lx = cx + Math.sin(angle) * (t * len) + nx * (width * 0.5 + 1.1);
        const lz = cz + Math.cos(angle) * (t * len) + nz * (width * 0.5 + 1.1);
        lampTransforms.push({ x: lx, z: lz, rotY: angle - Math.PI * 0.5, wide: false });
      }
    }
  };

  // =========================================================================
  // 1. GRAND AMMAN RING HIGHWAY (4-lane divided expressway at x=±640, z=±560)
  // =========================================================================
  // Split North & South Ring legs around intersecting avenues so medians never block turns
  const ringNorthSplits = [HIGHWAY_X_WEST, ROAD_X_FAR_WEST, ROAD_X_WEST, ROAD_X_ABDOUN, ROAD_X_EAST, ROAD_X_FAR_EAST, HIGHWAY_X_EAST];
  for (let i = 0; i < ringNorthSplits.length - 1; i++) {
    addHighwaySegment(ringNorthSplits[i] + 10, HIGHWAY_Z_NORTH, ringNorthSplits[i + 1] - 10, HIGHWAY_Z_NORTH, HIGHWAY_WIDTH, true);
    addHighwaySegment(ringNorthSplits[i] + 10, HIGHWAY_Z_SOUTH, ringNorthSplits[i + 1] - 10, HIGHWAY_Z_SOUTH, HIGHWAY_WIDTH, true);
  }
  // West & East Ring legs (split cleanly at river bridges z = ±64!)
  const ringSideSplits: [number, number][] = [
    [HIGHWAY_Z_NORTH + 14, ROAD_Z_NORTH_AVE - 8],
    [ROAD_Z_NORTH_AVE + 8, ROAD_Z_NORTH_CORNICHE - 10],
    [ROAD_Z_SOUTH_CORNICHE + 10, ROAD_Z_SOUTH_AVE - 8],
    [ROAD_Z_SOUTH_AVE + 8, HIGHWAY_Z_SOUTH - 14],
  ];
  ringSideSplits.forEach(([za, zb]) => {
    addHighwaySegment(HIGHWAY_X_WEST, za, HIGHWAY_X_WEST, zb, HIGHWAY_WIDTH, true);
    addHighwaySegment(HIGHWAY_X_EAST, za, HIGHWAY_X_EAST, zb, HIGHWAY_WIDTH, true);
  });

  // Corner junction asphalt aprons on all 4 Grand Ring Highway corners
  const cornerApronGeo = new THREE.PlaneGeometry(HIGHWAY_WIDTH + 2, HIGHWAY_WIDTH + 2);
  cornerApronGeo.rotateX(-Math.PI / 2);
  const cornerAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x2d3239, roughness: 0.88 });
  for (const cx of [HIGHWAY_X_WEST, HIGHWAY_X_EAST]) {
    for (const cz of [HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH]) {
      const apron = new THREE.Mesh(cornerApronGeo, cornerAsphaltMat);
      apron.position.set(cx, 0.056, cz);
      apron.receiveShadow = true;
      root.add(apron);
    }
  }

  // =========================================================================
  // 2. FOUR RADIAL EXPRESSWAYS & INNER-TO-RING CONNECTORS
  // =========================================================================
  // Radial outward highways
  addHighwaySegment(RADIAL_WEST_END, ROAD_Z_NORTH_CORNICHE, HIGHWAY_X_WEST - 14, ROAD_Z_NORTH_CORNICHE, 24, true); // Salt Expressway
  addHighwaySegment(HIGHWAY_X_EAST + 14, ROAD_Z_NORTH_CORNICHE, RADIAL_EAST_END, ROAD_Z_NORTH_CORNICHE, 24, true); // Zarqa Expressway
  addHighwaySegment(ROAD_X_ABDOUN, RADIAL_NORTH_END, ROAD_X_ABDOUN, HIGHWAY_Z_NORTH - 14, 24, true);               // Jerash/Irbid Expressway
  addHighwaySegment(ROAD_X_EAST, HIGHWAY_Z_SOUTH + 14, ROAD_X_EAST, RADIAL_SOUTH_END, 24, true);                  // Airport/Desert Expressway

  // Scenic round turnaround plaza at West Salt Expressway overlook facing snow waterfall
  const turnPad = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 0.14, 24), cornerAsphaltMat);
  turnPad.position.set(RADIAL_WEST_END, 0.02, ROAD_Z_NORTH_CORNICHE);
  root.add(turnPad);
  const turnIsland = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.2, 0.55, 20), parkGrassMat);
  turnIsland.position.set(RADIAL_WEST_END, 0.28, ROAD_Z_NORTH_CORNICHE);
  root.add(turnIsland);

  // Inner city grid to Ring Highway connectors (seamless grid link!)
  addHighwaySegment(HIGHWAY_X_WEST + 14, ROAD_Z_NORTH_CORNICHE, -540, ROAD_Z_NORTH_CORNICHE, ROAD_WIDTH_WIDE, false);
  addHighwaySegment(540, ROAD_Z_NORTH_CORNICHE, HIGHWAY_X_EAST - 14, ROAD_Z_NORTH_CORNICHE, ROAD_WIDTH_WIDE, false);
  addHighwaySegment(HIGHWAY_X_WEST + 14, ROAD_Z_SOUTH_CORNICHE, -540, ROAD_Z_SOUTH_CORNICHE, ROAD_WIDTH_WIDE, false);
  addHighwaySegment(540, ROAD_Z_SOUTH_CORNICHE, HIGHWAY_X_EAST - 14, ROAD_Z_SOUTH_CORNICHE, ROAD_WIDTH_WIDE, false);
  addHighwaySegment(HIGHWAY_X_WEST + 14, ROAD_Z_NORTH_AVE, -450, ROAD_Z_NORTH_AVE, ROAD_WIDTH_STD, false);
  addHighwaySegment(460, ROAD_Z_NORTH_AVE, HIGHWAY_X_EAST - 14, ROAD_Z_NORTH_AVE, ROAD_WIDTH_STD, false);
  addHighwaySegment(HIGHWAY_X_WEST + 14, ROAD_Z_SOUTH_AVE, -450, ROAD_Z_SOUTH_AVE, ROAD_WIDTH_STD, false);
  addHighwaySegment(460, ROAD_Z_SOUTH_AVE, HIGHWAY_X_EAST - 14, ROAD_Z_SOUTH_AVE, ROAD_WIDTH_STD, false);

  [ROAD_X_FAR_WEST, ROAD_X_WEST, ROAD_X_ABDOUN, ROAD_X_EAST, ROAD_X_FAR_EAST].forEach((rx) => {
    const w = rx === ROAD_X_ABDOUN ? ROAD_WIDTH_WIDE : ROAD_WIDTH_STD;
    addHighwaySegment(rx, HIGHWAY_Z_NORTH + 14, rx, ROAD_Z_FAR_NORTH - 8, w, false);
    addHighwaySegment(rx, ROAD_Z_FAR_SOUTH + 8, rx, HIGHWAY_Z_SOUTH - 14, w, false);
  });

  // Suburb feeder roads linking each of the 5 Greater Amman Suburbs straight into the Ring Highway
  SUBURB_DISTRICTS.forEach((s) => {
    addHighwaySegment(s.connector.x1, s.connector.z1, s.connector.x2, s.connector.z2, 16, false);
  });

  // Highway overhead green Arabic directional gantries
  const highwaySigns = [
    { x: -330, z: HIGHWAY_Z_NORTH, rotY: Math.PI * 0.5, l1: 'الحزام الدائري الشمالي', l2: 'دابوق · تلاع العلي', ar: '← غرب    شرق →' },
    { x: 310, z: HIGHWAY_Z_SOUTH, rotY: Math.PI * 0.5, l1: 'الحزام الدائري الجنوبي', l2: 'المقابلين · طريق المطار', ar: '← غرب    شرق →' },
    { x: HIGHWAY_X_WEST, z: -200, rotY: 0, l1: 'طريق خلدا - دابوق', l2: 'الطريق السريع الغربي', ar: '↑ شمال    جنوب ↓' },
    { x: HIGHWAY_X_EAST, z: -200, rotY: 0, l1: 'ماركا الشرقية - الزرقاء', l2: 'الطريق السريع الشرقي', ar: '↑ شمال    جنوب ↓' },
    { x: ROAD_X_ABDOUN, z: -690, rotY: 0, l1: 'طريق جرش وإربد', l2: 'شمال عمّان السريع', ar: '↑' },
    { x: ROAD_X_EAST, z: 685, rotY: Math.PI, l1: 'طريق المطار الصحراوي', l2: 'مطار الملكة علياء الدولي', ar: '↓' },
    { x: -775, z: ROAD_Z_NORTH_CORNICHE, rotY: Math.PI * 0.5, l1: 'طريق السلط السريع', l2: 'الضواحي الغربية', ar: '←' },
    { x: 785, z: ROAD_Z_NORTH_CORNICHE, rotY: Math.PI * 0.5, l1: 'طريق الزرقاء السريع', l2: 'المفرق · ماركا الشرقية', ar: '→' },
  ];
  highwaySigns.forEach((hs) => {
    const gg = new THREE.Group();
    gg.position.set(hs.x, 0, hs.z);
    gg.rotation.y = hs.rotY;
    const span = HIGHWAY_WIDTH + 2;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 10.6, 8), poleMat);
      leg.position.set(side * span * 0.5, 5.3, 0);
      gg.add(leg);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 0.55, 0.55), guardrailMat);
    truss.position.set(0, 10.4, 0);
    gg.add(truss);

    const tex = createHighwaySignTexture(hs.l1, hs.l2, hs.ar);
    const sMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.12 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.1, 0.42), sMat);
    board.position.set(0, 8.9, 0);
    gg.add(board);
    root.add(gg);

    const gx = Math.cos(hs.rotY) * span * 0.5;
    const gz = -Math.sin(hs.rotY) * span * 0.5;
    ammanCollisions.addCircle(hs.x + gx, hs.z + gz, 0.55, 0, 11, { tag: 'pole' });
    ammanCollisions.addCircle(hs.x - gx, hs.z - gz, 0.55, 0, 11, { tag: 'pole' });
  });

  // Instanced highway LED poles
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 9.2, 6), poleMat, lampTransforms.length);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.16, 0.18), poleMat, lampTransforms.length);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.18, 0.42), hwBulbMat, lampTransforms.length);
  lampTransforms.forEach((lt, idx) => {
    dummy.position.set(lt.x, 4.6, lt.z);
    dummy.rotation.set(0, lt.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lt.x, 9.15, lt.z);
    dummy.scale.set(lt.wide ? 1.0 : 0.45, 1, 1);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lt.x, 9.0, lt.z);
    dummy.scale.set(lt.wide ? 2.4 : 1.0, 1, 1);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  root.add(poleInst, armInst, bulbInst);

  // =========================================================================
  // 3. FIVE DISTINCT GREATER AMMAN SUBURBS (Instanced + Iconic Landmarks)
  // =========================================================================
  const houseTransforms: { x: number; z: number; w: number; h: number; d: number; rot: number; redRoof: boolean; tint: number }[] = [];
  const treeCoords: { x: number; z: number; s: number; cypress: boolean }[] = [];

  const scatterSuburbHouses = (
    s: SuburbDef,
    count: number,
    minFloors: number,
    maxFloors: number,
    redRoofProb: number,
    clearCenterRadius = 34
  ) => {
    const tints = [0xf5efe4, 0xeae0cf, 0xdfd3be, 0xf2e7d5, 0xd8cbb6];
    let tries = 0;
    let added = 0;
    while (added < count && tries < count * 12) {
      tries++;
      const x = s.cx + (rand() - 0.5) * (s.halfW * 1.72);
      const z = s.cz + (rand() - 0.5) * (s.halfD * 1.72);
      if (Math.hypot(x - s.cx, z - s.cz) < clearCenterRadius) continue;
      // Keep connector lane clear
      const c = s.connector;
      const onConnX = Math.abs(c.x1 - c.x2) < 1 && Math.abs(x - c.x1) < 17;
      const onConnZ = Math.abs(c.z1 - c.z2) < 1 && Math.abs(z - c.z1) < 17;
      if (onConnX || onConnZ) continue;

      const w = 11 + rand() * 11;
      const d = 10 + rand() * 10;
      let hit = false;
      for (let i = 0; i < houseTransforms.length; i++) {
        const o = houseTransforms[i];
        if (Math.abs(x - o.x) < (w + o.w) * 0.62 && Math.abs(z - o.z) < (d + o.d) * 0.62) {
          hit = true;
          break;
        }
      }
      if (hit) continue;
      const floors = minFloors + Math.floor(rand() * (maxFloors - minFloors + 1));
      houseTransforms.push({
        x,
        z,
        w,
        h: floors * 3.8,
        d,
        rot: Math.floor(rand() * 4) * (Math.PI * 0.5),
        redRoof: rand() < redRoofProb,
        tint: tints[Math.floor(rand() * tints.length)],
      });
      added++;
      if (added % 2 === 0) {
        treeCoords.push({
          x: x + (rand() > 0.5 ? w * 0.72 : -w * 0.72),
          z: z + (rand() - 0.5) * d * 0.8,
          s: 0.9 + rand() * 0.45,
          cypress: rand() > 0.42,
        });
      }
    }
  };

  SUBURB_DISTRICTS.forEach((s) => {
    // Subtle circular turnaround plaza closing each feeder road cleanly before the landmark!
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.8, 0.14, 24), cornerAsphaltMat);
    apron.position.set(s.connector.x2, 0.03, s.connector.z2);
    apron.receiveShadow = true;
    root.add(apron);
    const island = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.48, 16), plazaTileMat);
    island.position.set(s.connector.x2, 0.24, s.connector.z2);
    root.add(island);

    if (s.theme === 'villas') {
      // DABOUQ: Upscale red-roof limestone villas + Hilltop Dabouq Mosque (warm carved limestone + arched windows)
      const plazaGeo = new THREE.CircleGeometry(28, 28);
      plazaGeo.rotateX(-Math.PI / 2);
      const plaza = new THREE.Mesh(plazaGeo, plazaTileMat);
      plaza.position.set(s.cx, 0.025, s.cz);
      plaza.receiveShadow = true;
      root.add(plaza);

      const m = new THREE.Group();
      m.position.set(s.cx, 0, s.cz);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(31, 1.2, 27), stoneTrimMat);
      plinth.position.y = 0.6;
      m.add(plinth);
      const base = new THREE.Mesh(new THREE.BoxGeometry(28, 11.2, 24), mosqueWallMat);
      base.position.y = 6.8;
      base.castShadow = true;
      m.add(base);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(29.2, 0.9, 25.2), stoneTrimMat);
      cornice.position.y = 12.6;
      m.add(cornice);
      // Recessed dark arched portals / windows along front & back walls
      for (const side of [-1, 1]) {
        for (const wx of [-8, 0, 8]) {
          const arch = new THREE.Mesh(new THREE.BoxGeometry(wx === 0 ? 4.4 : 2.6, wx === 0 ? 6.2 : 4.2, 0.4), archDarkMat);
          arch.position.set(wx, wx === 0 ? 4.4 : 6.2, side * 12.05);
          m.add(arch);
        }
      }
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.0, 2.2, 20), mosqueWallMat);
      drum.position.y = 13.8;
      m.add(drum);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(8.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), mosqueDomeMat);
      dome.position.y = 14.5;
      m.add(dome);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 4.5, 8), goldMat);
      finial.position.y = 24.8;
      m.add(finial);
      for (const sx of [-12.5, 12.5]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.55, 34, 12), mosqueWallMat);
        min.position.set(sx, 17, 10);
        min.castShadow = true;
        m.add(min);
        const balc = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.6, 1.1, 12), stoneTrimMat);
        balc.position.set(sx, 27.5, 10);
        m.add(balc);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.4, 10), mosqueDomeMat);
        cap.position.set(sx, 36.2, 10);
        m.add(cap);
      }
      root.add(m);
      ammanCollisions.addBox(s.cx, s.cz, 31, 27, 0, 38, 0, false, 'landmark');
      scatterSuburbHouses(s, 36, 2, 3, 0.78, 38);
    } else if (s.theme === 'commercial') {
      // KHALDA: Modern glass office towers + limestone commercial plaza
      const plazaGeo = new THREE.PlaneGeometry(92, 88);
      plazaGeo.rotateX(-Math.PI / 2);
      const plaza = new THREE.Mesh(plazaGeo, plazaTileMat);
      plaza.position.set(s.cx, 0.025, s.cz);
      plaza.receiveShadow = true;
      root.add(plaza);

      const specs = [
        { ox: -22, oz: -16, w: 20, h: 42, d: 18 },
        { ox: 22, oz: -16, w: 18, h: 34, d: 16 },
        { ox: 0, oz: 28, w: 26, h: 16, d: 16 },
      ];
      specs.forEach((sp) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, sp.d), glassOfficeMat);
        tower.position.set(s.cx + sp.ox, sp.h * 0.5, s.cz + sp.oz);
        tower.castShadow = true;
        root.add(tower);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 1.2, 1.4, sp.d + 1.2), stoneTrimMat);
        crown.position.set(s.cx + sp.ox, sp.h + 0.6, s.cz + sp.oz);
        root.add(crown);
        ammanCollisions.addBox(s.cx + sp.ox, s.cz + sp.oz, sp.w, sp.d, 0, sp.h + 2, 0, false, 'building');
      });
      scatterSuburbHouses(s, 28, 3, 5, 0.25, 50);
    } else if (s.theme === 'campus') {
      // TLA'A AL-ALI / JUBAIHA: University library dome + clock tower + residential apartments
      const plazaGeo = new THREE.CircleGeometry(36, 28);
      plazaGeo.rotateX(-Math.PI / 2);
      const plaza = new THREE.Mesh(plazaGeo, plazaTileMat);
      plaza.position.set(s.cx, 0.025, s.cz);
      plaza.receiveShadow = true;
      root.add(plaza);

      const cg = new THREE.Group();
      cg.position.set(s.cx, 0, s.cz);
      const lib = new THREE.Mesh(new THREE.BoxGeometry(36, 13, 24), mosqueWallMat);
      lib.position.y = 6.5;
      lib.castShadow = true;
      cg.add(lib);
      const libTrim = new THREE.Mesh(new THREE.BoxGeometry(37.2, 0.9, 25.2), stoneTrimMat);
      libTrim.position.y = 13.2;
      cg.add(libTrim);
      const libDome = new THREE.Mesh(new THREE.SphereGeometry(9.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), glassOfficeMat);
      libDome.position.y = 13.4;
      cg.add(libDome);
      const clock = new THREE.Mesh(new THREE.BoxGeometry(6.8, 36, 6.8), mosqueWallMat);
      clock.position.set(-24, 18, 0);
      clock.castShadow = true;
      cg.add(clock);
      const clockCap = new THREE.Mesh(new THREE.ConeGeometry(5.6, 8, 4), terracottaMat);
      clockCap.position.set(-24, 40, 0);
      clockCap.rotation.y = Math.PI * 0.25;
      cg.add(clockCap);
      root.add(cg);
      ammanCollisions.addBox(s.cx, s.cz, 36, 24, 0, 24, 0, false, 'landmark');
      ammanCollisions.addBox(s.cx - 24, s.cz, 7, 7, 0, 44, 0, false, 'landmark');
      scatterSuburbHouses(s, 42, 3, 5, 0.32, 44);
    } else if (s.theme === 'solar') {
      // MARKA EAST: Jordan Solar Energy Park on gravel pad + detailed composite logistics hangars!
      const yardGeo = new THREE.PlaneGeometry(102, 76);
      yardGeo.rotateX(-Math.PI / 2);
      const yard = new THREE.Mesh(yardGeo, gravelMat);
      yard.position.set(s.cx + 2, 0.025, s.cz - 24);
      yard.receiveShadow = true;
      root.add(yard);

      const pvRows = 5;
      const pvCols = 6;
      const pvGeo = new THREE.BoxGeometry(10.5, 0.32, 5.2);
      const pvInst = new THREE.InstancedMesh(pvGeo, solarPanelMat, pvRows * pvCols);
      const pvLegGeo = new THREE.CylinderGeometry(0.18, 0.22, 2.2, 6);
      const pvLegInst = new THREE.InstancedMesh(pvLegGeo, poleMat, pvRows * pvCols);
      let pvIdx = 0;
      for (let r = 0; r < pvRows; r++) {
        for (let c = 0; c < pvCols; c++) {
          const px = s.cx - 36 + c * 15;
          const pz = s.cz - 52 + r * 14;
          dummy.position.set(px, 2.2, pz);
          dummy.rotation.set(0.38, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pvInst.setMatrixAt(pvIdx, dummy.matrix);

          dummy.position.set(px, 1.1, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          pvLegInst.setMatrixAt(pvIdx, dummy.matrix);
          pvIdx++;
        }
      }
      pvInst.computeBoundingSphere();
      pvLegInst.computeBoundingSphere();
      root.add(pvInst, pvLegInst);

      // Detailed modern logistics hangars flanking the south side of Marka East
      for (const wx of [-46, 0, 46]) {
        const hg = new THREE.Group();
        hg.position.set(s.cx + wx, 0, s.cz + 52);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(34.6, 1.4, 22.6), stoneTrimMat);
        plinth.position.y = 0.7;
        hg.add(plinth);
        const wh = new THREE.Mesh(new THREE.BoxGeometry(34, 10, 22), warehouseMat);
        wh.position.y = 6.2;
        wh.castShadow = true;
        wh.receiveShadow = true;
        hg.add(wh);
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(34.8, 1.1, 22.8), hangarRoofMat);
        fascia.position.y = 11.4;
        hg.add(fascia);
        const skylight = new THREE.Mesh(new THREE.BoxGeometry(26, 0.5, 4.4), glassOfficeMat);
        skylight.position.y = 12.1;
        hg.add(skylight);
        for (const dx of [-9, 0, 9]) {
          const door = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 0.3), bayDoorMat);
          door.position.set(dx, 3.3, -11.05);
          hg.add(door);
        }
        root.add(hg);
        ammanCollisions.addBox(s.cx + wx, s.cz + 52, 34.6, 22.6, 0, 12.5, 0, false, 'building');
      }
      scatterSuburbHouses(s, 18, 2, 3, 0.1, 80);
    } else if (s.theme === 'broadcast') {
      // AL-MUQABALAYN: Iconic tall Jordan TV Broadcast Tower overlooking south Amman!
      const plazaGeo = new THREE.CircleGeometry(34, 28);
      plazaGeo.rotateX(-Math.PI / 2);
      const plaza = new THREE.Mesh(plazaGeo, plazaTileMat);
      plaza.position.set(s.cx, 0.025, s.cz);
      plaza.receiveShadow = true;
      root.add(plaza);

      const tg = new THREE.Group();
      tg.position.set(s.cx, 0, s.cz);

      const studio = new THREE.Mesh(new THREE.BoxGeometry(32, 10, 20), limestoneMat);
      studio.position.set(0, 5, 16);
      studio.castShadow = true;
      tg.add(studio);

      const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 2.4, 16), stoneTrimMat);
      towerBase.position.y = 1.2;
      tg.add(towerBase);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 7.2, 82, 12), whiteMastMat);
      shaft.position.y = 41;
      shaft.castShadow = true;
      tg.add(shaft);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 8.2, 7.5, 16), glassOfficeMat);
      pod.position.y = 78;
      tg.add(pod);
      const podCap = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 10.6, 3.2, 16), stoneTrimMat);
      podCap.position.y = 83.2;
      tg.add(podCap);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.5, 42, 8), guardrailMat);
      mast.position.y = 104;
      tg.add(mast);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 10), redBeaconMat);
      beacon.position.y = 125.5;
      tg.add(beacon);

      root.add(tg);
      ammanCollisions.addCircle(s.cx, s.cz, 8.5, 0, 126, { tag: 'landmark' });
      ammanCollisions.addBox(s.cx, s.cz + 16, 32, 20, 0, 11, 0, false, 'landmark');
      scatterSuburbHouses(s, 36, 2, 4, 0.52, 42);
    }
  });

  // Render all suburb limestone residences & red-roof villas via fast InstancedMesh batches
  const hCount = houseTransforms.length;
  if (hCount > 0) {
    const bInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), limestoneMat, hCount);
    const roofList = houseTransforms.filter((h) => h.redRoof);
    const rInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.78, 3.2, 4), terracottaMat, Math.max(1, roofList.length));
    const pInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.06, 0.65, 1.06), stoneTrimMat, hCount);
    const cTmp = new THREE.Color();
    let rIdx = 0;
    houseTransforms.forEach((h, i) => {
      dummy.position.set(h.x, h.h * 0.5, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.w, h.h, h.d);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
      cTmp.setHex(h.tint);
      bInst.setColorAt(i, cTmp);

      dummy.position.set(h.x, h.h + 0.3, h.z);
      dummy.scale.set(h.w, 1, h.d);
      dummy.updateMatrix();
      pInst.setMatrixAt(i, dummy.matrix);

      if (h.redRoof) {
        dummy.position.set(h.x, h.h + 2.1, h.z);
        dummy.rotation.set(0, h.rot + Math.PI * 0.25, 0);
        dummy.scale.set(h.w, 1, h.d);
        dummy.updateMatrix();
        rInst.setMatrixAt(rIdx++, dummy.matrix);
      }

      ammanCollisions.addBox(h.x, h.z, h.w, h.d, 0, h.h + 3, h.rot, false, 'building');
    });
    bInst.castShadow = true;
    bInst.receiveShadow = true;
    bInst.computeBoundingSphere();
    pInst.computeBoundingSphere();
    rInst.computeBoundingSphere();
    root.add(bInst, pInst, rInst);
  }

  // Instanced Mediterranean Cypress & Olive trees around suburbs
  if (treeCoords.length > 0) {
    const tTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.34, 2.8, 6), treeTrunkMat, treeCoords.length);
    const cypList = treeCoords.filter((t) => t.cypress);
    const oliList = treeCoords.filter((t) => !t.cypress);
    const cypMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 7.6, 7), cypressMat, Math.max(1, cypList.length));
    const oliMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1), oliveMat, Math.max(1, oliList.length));
    let ci = 0;
    let oi = 0;
    treeCoords.forEach((t, idx) => {
      dummy.position.set(t.x, 1.4 * t.s, t.z);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      tTrunk.setMatrixAt(idx, dummy.matrix);
      if (t.cypress) {
        dummy.position.set(t.x, 5.4 * t.s, t.z);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.updateMatrix();
        cypMesh.setMatrixAt(ci++, dummy.matrix);
      } else {
        dummy.position.set(t.x, 4.1 * t.s, t.z);
        dummy.scale.set(t.s * 1.15, t.s * 0.72, t.s * 1.05);
        dummy.updateMatrix();
        oliMesh.setMatrixAt(oi++, dummy.matrix);
      }
    });
    tTrunk.computeBoundingSphere();
    cypMesh.computeBoundingSphere();
    oliMesh.computeBoundingSphere();
    root.add(tTrunk, cypMesh, oliMesh);
  }

  return {
    root,
    update: (time, nightFactor) => {
      hwBulbMat.emissiveIntensity = 0.14 + nightFactor * 2.1;
      glassOfficeMat.emissiveIntensity = 0.04 + nightFactor * 1.15;
      redBeaconMat.emissiveIntensity = Math.sin(time * 3.6) > 0.35 ? 2.6 : 0.25;
    },
  };
}

import * as THREE from 'three';
import { ammanCollisions } from './collisions';

export interface MetroStationDef {
  id: string;
  nameAr: string;
  x: number;
  z: number;
  rotY: number;
  t: number; // normalized track position [0..1] for realistic slowing & station stops
}

export const METRO_HEIGHT = 12.2;

// Grand Amman Metro Elevated Loop running unobstructed past Boulevard, Mosque, Roman Theater & Stadium
export const METRO_STATIONS: MetroStationDef[] = [
  { id: 'abdali', nameAr: 'محطة العبدلي', x: -138, z: -86, rotY: 0, t: 0.08 },
  { id: 'mosque', nameAr: 'محطة المسجد', x: 74, z: -86, rotY: 0, t: 0.25 },
  { id: 'theater', nameAr: 'محطة المدرج', x: 268, z: -86, rotY: 0, t: 0.41 },
  { id: 'airport', nameAr: 'محطة المطار', x: 112, z: 88, rotY: Math.PI, t: 0.72 },
  { id: 'stadium', nameAr: 'محطة الاستاد', x: -140, z: 88, rotY: Math.PI, t: 0.89 },
];

export const METRO_LOOP_POINTS: [number, number][] = [
  [-266, -86],
  [-138, -86],
  [74, -86],
  [268, -86],
  [346, -86],
  [346, 88],
  [112, 88],
  [-140, 88],
  [-266, 88],
];

export interface MetroHandles {
  root: THREE.Group;
  update: (time: number, dt: number, nightFactor: number) => void;
}

function createStationSignTexture(labelAr: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.scale(4,4);
  ctx.fillStyle = '#0d2238';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#e5a93c';
  ctx.font = 'bold 42px "Cairo", "Tajawal", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`مترو عمّان · ${labelAr}`, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

function createMetroTrain(
  bodyMat: THREE.Material,
  stripeMat: THREE.Material,
  winMat: THREE.Material,
  headMat: THREE.Material,
  tailMat: THREE.Material
): THREE.Group[] {
  // 3 articulated streamlined carriages following the curve cleanly
  const cars: THREE.Group[] = [];
  for (let c = 0; c < 3; c++) {
    const g = new THREE.Group();
    const isLead = c === 0;
    const isTail = c === 2;

    const shell = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 11.4), bodyMat);
    shell.position.y = 2.0;
    shell.castShadow = true;
    g.add(shell);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.42, 11.5), stripeMat);
    stripe.position.y = 1.0;
    g.add(stripe);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.15, 9.8), winMat);
    winBand.position.y = 2.4;
    g.add(winBand);

    // Roof HVAC pods + pantograph strip
    const roofPod = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 6.2), new THREE.MeshStandardMaterial({ color: 0x3b4552, roughness: 0.6 }));
    roofPod.position.y = 3.7;
    g.add(roofPod);

    // Aerodynamic nose on lead & tail carriages
    if (isLead || isTail) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.2, 1.8), bodyMat);
      nose.position.set(0, 1.65, isLead ? 6.2 : -6.2);
      nose.rotation.x = isLead ? 0.25 : -0.25;
      g.add(nose);

      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 0.35), winMat);
      frontGlass.position.set(0, 2.35, isLead ? 6.95 : -6.95);
      g.add(frontGlass);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.2), isLead ? headMat : tailMat);
      lamp.position.set(0, 1.2, isLead ? 7.12 : -7.12);
      g.add(lamp);
    }

    cars.push(g);
  }
  return cars;
}

export function buildAmmanMetro(scene: THREE.Scene): MetroHandles {
  const root = new THREE.Group();
  scene.add(root);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd0c8b8, roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x263240, roughness: 0.42, metalness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7ec8e8,
    roughness: 0.14,
    metalness: 0.52,
    transparent: true,
    opacity: 0.62,
  });
  const railGlowMat = new THREE.MeshStandardMaterial({
    color: 0x9de6ff,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe5a93c,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const trainBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fa,
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.85,
  });
  const trainWinMat = new THREE.MeshStandardMaterial({
    color: 0x10283d,
    emissive: new THREE.Color(0xffe19c),
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.8,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

  // Build smooth closed elevated Metro viaduct curve
  const pts = METRO_LOOP_POINTS.map(([x, z]) => new THREE.Vector3(x, METRO_HEIGHT, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.18);

  // Twin steel rails + solid concrete deck box + glowing cyan guideway accent!
  const deckGeo = new THREE.TubeGeometry(curve, 180, 1.35, 4, true);
  deckGeo.scale(1, 0.45, 1);
  // Note: scaling tube geometry Y scales position.y too — reposition vertically cleanly!
  deckGeo.translate(0, METRO_HEIGHT * 0.55 - 0.1, 0);
  const deckMesh = new THREE.Mesh(deckGeo, concreteMat);
  deckMesh.castShadow = true;
  root.add(deckMesh);

  // Exact height-preserving guideway ribbon extruded along curve samples
  const railSegs = 180;
  const deckBoxGeo = new THREE.BoxGeometry(5.6, 1.15, 1);
  const glowStripGeo = new THREE.BoxGeometry(5.85, 0.26, 1);
  const deckInst = new THREE.InstancedMesh(deckBoxGeo, concreteMat, railSegs);
  const glowInst = new THREE.InstancedMesh(glowStripGeo, railGlowMat, railSegs);
  deckInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();

  for (let i = 0; i < railSegs; i++) {
    const t0 = i / railSegs;
    const t1 = ((i + 1) % railSegs) / railSegs;
    curve.getPointAt(t0, pA);
    curve.getPointAt(t1, pB);
    const segLen = Math.max(2, pA.distanceTo(pB) * 1.18);
    dummy.position.set((pA.x + pB.x) * 0.5, METRO_HEIGHT - 0.6, (pA.z + pB.z) * 0.5);
    dummy.rotation.set(0, Math.atan2(pB.x - pA.x, pB.z - pA.z), 0);
    dummy.scale.set(1, 1, segLen);
    dummy.updateMatrix();
    deckInst.setMatrixAt(i, dummy.matrix);

    dummy.position.y = METRO_HEIGHT - 0.12;
    dummy.updateMatrix();
    glowInst.setMatrixAt(i, dummy.matrix);
  }
  root.add(deckInst, glowInst);
  // Remove placeholder scaled tube
  root.remove(deckMesh);
  deckGeo.dispose();

  // Solid architectural T-piers grounding the viaduct (with solid collision cylinders!)
  const pierCount = 46;
  const pierShaftGeo = new THREE.CylinderGeometry(0.92, 1.28, METRO_HEIGHT - 1.0, 10);
  const pierCapGeo = new THREE.BoxGeometry(6.8, 0.9, 2.2);
  for (let i = 0; i < pierCount; i++) {
    const p = curve.getPointAt(i / pierCount);
    const pNext = curve.getPointAt((i / pierCount + 0.01) % 1);
    // Skip piers directly inside station footprints
    if (METRO_STATIONS.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 16)) continue;
    // Skip piers falling inside the middle of the river bridge crossings
    if (Math.abs(p.z) < 42) continue;

    const rotY = Math.atan2(pNext.x - p.x, pNext.z - p.z);
    const shaft = new THREE.Mesh(pierShaftGeo, concreteMat);
    shaft.position.set(p.x, (METRO_HEIGHT - 1.0) * 0.5, p.z);
    shaft.castShadow = true;
    root.add(shaft);

    const cap = new THREE.Mesh(pierCapGeo, concreteMat);
    cap.position.set(p.x, METRO_HEIGHT - 1.35, p.z);
    cap.rotation.y = rotY;
    root.add(cap);

    ammanCollisions.addCircle(p.x, p.z, 1.35, 0, METRO_HEIGHT + 1, { tag: 'metro_pier' });
  }

  // Build 5 Iconic Architectural Amman Metro Stations with Arabic signage & glass canopies!
  METRO_STATIONS.forEach((st) => {
    const sg = new THREE.Group();
    sg.position.set(st.x, 0, st.z);
    sg.rotation.y = st.rotY;

    // Twin elevated boarding platforms flanking the central rail track
    for (const side of [-1, 1]) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 4.4), concreteMat);
      plat.position.set(0, METRO_HEIGHT - 0.1, side * 5.2);
      plat.receiveShadow = true;
      sg.add(plat);

      const tactile = new THREE.Mesh(new THREE.BoxGeometry(36, 0.12, 0.5), goldAccentMat);
      tactile.position.set(0, METRO_HEIGHT + 0.52, side * 3.25);
      sg.add(tactile);

      const railGlass = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 0.18), glassMat);
      railGlass.position.set(0, METRO_HEIGHT + 1.25, side * 7.2);
      sg.add(railGlass);
    }

    // Sweeping arched canopy roof overhead
    const roof = new THREE.Mesh(new THREE.BoxGeometry(38, 0.85, 16.5), darkMetalMat);
    roof.position.y = METRO_HEIGHT + 5.6;
    roof.castShadow = true;
    sg.add(roof);
    const skylight = new THREE.Mesh(new THREE.BoxGeometry(32, 0.3, 8.2), glassMat);
    skylight.position.y = METRO_HEIGHT + 6.08;
    sg.add(skylight);

    // 4 Support steel columns + street-level stair/elevator core towers
    for (const sx of [-13, 13]) {
      for (const sz of [-6.4, 6.4]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), darkMetalMat);
        col.position.set(sx, METRO_HEIGHT + 2.6, sz);
        sg.add(col);
      }
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(7.5, METRO_HEIGHT + 0.2, 4.8), glassMat);
    core.position.set(0, (METRO_HEIGHT + 0.2) * 0.5, 8.2);
    sg.add(core);
    const coreBase = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 5.4), concreteMat);
    coreBase.position.set(0, 0.4, 8.2);
    sg.add(coreBase);

    // Glowing Arabic Metro Station Name Board visible from streets & air!
    const signTex = createStationSignTexture(st.nameAr);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(16, 2.8, 0.4), signMat);
      board.position.set(0, METRO_HEIGHT + 4.9, side * 8.45);
      if (side === -1) board.rotation.y = Math.PI;
      sg.add(board);
    }

    root.add(sg);

    // Register solid station elevator/stair core tower collider (never blocks track above or main road!)
    const wx = st.x + Math.sin(st.rotY) * 8.2;
    const wz = st.z + Math.cos(st.rotY) * 8.2;
    ammanCollisions.addBox(wx, wz, 8.2, 5.4, 0, METRO_HEIGHT + 1, st.rotY, false, 'metro_station');
  });

  // 3 Articulated 3-car Rapid-Transit Metro Trains gliding along the elevated track!
  const trains = [
    { cars: createMetroTrain(trainBodyMat, goldAccentMat, trainWinMat, headMat, tailMat), t: 0.0, speed: 0.022, wait: 0 },
    { cars: createMetroTrain(trainBodyMat, railGlowMat, trainWinMat, headMat, tailMat), t: 0.34, speed: 0.022, wait: 0 },
    { cars: createMetroTrain(trainBodyMat, goldAccentMat, trainWinMat, headMat, tailMat), t: 0.67, speed: 0.022, wait: 0 },
  ];
  trains.forEach((tr) => tr.cars.forEach((c) => root.add(c)));

  const _p = new THREE.Vector3();
  const _pAhead = new THREE.Vector3();

  return {
    root,
    update: (_time, dt, nightFactor) => {
      railGlowMat.emissiveIntensity = 0.55 + nightFactor * 2.5;
      trainWinMat.emissiveIntensity = 0.38 + nightFactor * 1.65;

      for (let i = 0; i < trains.length; i++) {
        const tr = trains[i];
        // Brief realistic station dwell slowdown
        let nearStation = false;
        for (let s = 0; s < METRO_STATIONS.length; s++) {
          const dT = Math.abs(((tr.t - METRO_STATIONS[s].t + 1.5) % 1) - 0.5);
          if (dT < 0.012) {
            nearStation = true;
            break;
          }
        }
        const effSpeed = nearStation ? tr.speed * 0.38 : tr.speed;
        tr.t = (tr.t + effSpeed * dt) % 1;

        for (let c = 0; c < tr.cars.length; c++) {
          const ct = (tr.t - c * 0.0068 + 1) % 1;
          curve.getPointAt(ct, _p);
          curve.getPointAt((ct + 0.004) % 1, _pAhead);
          tr.cars[c].position.set(_p.x, METRO_HEIGHT + 0.05, _p.z);
          tr.cars[c].lookAt(_pAhead.x, METRO_HEIGHT + 0.05, _pAhead.z);
        }
      }
    },
  };
}

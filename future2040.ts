import * as THREE from 'three';
import { ammanCollisions } from './collisions';
import { getRiverCenterZ } from './terrain';
import { ProceduralTextures } from './textures';

export interface Future2040Handles {
  root: THREE.Group;
  setVisible: (v: boolean) => void;
  update: (time: number, dt: number, nightFactor: number) => void;
}

function createTwistedTower(
  w: number,
  h: number,
  floors: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  twistTotal: number
): THREE.Group {
  const g = new THREE.Group();
  const segH = h / floors;
  for (let i = 0; i < floors; i++) {
    const t = i / floors;
    const scale = 1 - t * 0.24;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w * scale, segH * 0.92, w * 0.72 * scale), mat);
    slab.position.y = i * segH + segH * 0.5;
    slab.rotation.y = t * twistTotal;
    slab.castShadow = true;
    g.add(slab);

    if (i % 2 === 1) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w * scale + 0.5, 0.55, w * 0.72 * scale + 0.5), trimMat);
      band.position.y = (i + 1) * segH;
      band.rotation.y = t * twistTotal;
      g.add(band);
    }
  }
  return g;
}

function createAirTaxiMesh(glowMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(1.1, 2.8, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.22, metalness: 0.45 })
  );
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x0f2538, roughness: 0.1, metalness: 0.9 })
  );
  canopy.scale.set(0.95, 0.65, 1.6);
  canopy.position.set(0, 0.55, 0.7);
  g.add(canopy);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 6, 12), glowMat);
  ring.rotation.x = Math.PI / 2;
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-1.4, 1.4]) {
      const r = ring.clone();
      r.position.set(sx, 0.1, sz);
      g.add(r);
    }
  }
  return g;
}

export function buildAmman2040(scene: THREE.Scene, textures: ProceduralTextures): Future2040Handles {
  const root = new THREE.Group();
  scene.add(root);

  const glowCyanMat = new THREE.MeshStandardMaterial({
    color: 0xbef2ff,
    emissive: new THREE.Color(0x2ad1ff),
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const glowGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: new THREE.Color(0xf5b942),
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const greenFacade = new THREE.MeshStandardMaterial({
    map: textures.greenTower,
    emissiveMap: textures.glassTowerEmissive,
    emissive: new THREE.Color(0xbceeff),
    emissiveIntensity: 0,
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.55,
  });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5df, roughness: 0.24, metalness: 0.85 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b5, roughness: 0.72 });

  // 1. AMMAN 2040 WEST SKY-DISTRICT (-316, -162): Eco-Skyscrapers & Twisted Spires
  const district = new THREE.Group();
  district.position.set(-316, 0, -162);

  const distPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(102, 0.36, 134),
    new THREE.MeshStandardMaterial({ map: textures.cornicheTile, color: 0xd9d2c4, roughness: 0.82 })
  );
  distPlaza.position.y = 0.16;
  district.add(distPlaza);

  const greenGarden = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 122),
    new THREE.MeshStandardMaterial({ map: textures.parkGrass, color: 0xffffff, roughness: 0.9 })
  );
  greenGarden.rotation.x = -Math.PI / 2;
  greenGarden.position.y = 0.36;
  district.add(greenGarden);

  // Iconic Twisted Horizon Spire (154m!)
  const spire2040 = createTwistedTower(26, 154, 12, greenFacade, glowCyanMat, 0.78);
  spire2040.position.set(-12, 0.4, -18);
  district.add(spire2040);

  const spirePad = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 20),
    new THREE.MeshStandardMaterial({ map: textures.helipad, color: 0xffffff, roughness: 0.65 })
  );
  spirePad.rotation.x = -Math.PI / 2;
  spirePad.position.set(-12, 154.6, -18);
  district.add(spirePad);

  // Twin Eco-Towers joined by an elevated Sky-Bridge garden
  const tA = createTwistedTower(20, 114, 9, greenFacade, silverMat, -0.35);
  tA.position.set(22, 0.4, -26);
  district.add(tA);

  const tB = createTwistedTower(19, 98, 8, greenFacade, silverMat, 0.35);
  tB.position.set(20, 0.4, 24);
  district.add(tB);

  const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(10, 4.8, 52), greenFacade);
  skyBridge.position.set(21, 74, -1);
  district.add(skyBridge);
  const skyEdge = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.6, 52.6), glowCyanMat);
  skyEdge.position.set(21, 71.8, -1);
  district.add(skyEdge);

  // Low Solar Canopy Pavilion at base
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(22, 14, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e3f5c, roughness: 0.18, metalness: 0.78 })
  );
  canopy.position.set(-16, 12, 34);
  district.add(canopy);
  const canopyPost = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.6, 12, 10), silverMat);
  canopyPost.position.set(-16, 6, 34);
  district.add(canopyPost);

  root.add(district);
  // Era-2040 conditional solid colliders for West Sky-District (-316, -162)
  const dX = -316;
  const dZ = -162;
  ammanCollisions.addBox(dX - 12, dZ - 18, 25, 21, 0, 156, 0, true, 'skyscraper'); // Twisted Horizon Spire
  ammanCollisions.addBox(dX + 22, dZ - 26, 20, 16, 0, 115, 0, true, 'skyscraper'); // Twin Tower A
  ammanCollisions.addBox(dX + 20, dZ + 24, 19, 15, 0, 99, 0, true, 'skyscraper'); // Twin Tower B
  ammanCollisions.addBox(dX + 21, dZ - 1, 10, 52, 71, 77, 0, true, 'skyscraper'); // Sky-Bridge
  ammanCollisions.addCircle(dX - 16, dZ + 34, 2.8, 0, 14, { era2040Only: true, tag: 'pole' }); // Canopy column

  // 2. Futuristic Glass Sky-Arch at Abdali Boulevard Entrance
  const abdaliPortal = new THREE.Mesh(new THREE.TorusGeometry(28, 0.85, 8, 28, Math.PI), glowGoldMat);
  abdaliPortal.position.set(-80, 0.2, -162);
  abdaliPortal.rotation.y = Math.PI / 2;
  root.add(abdaliPortal);

  // 3. Smart Illuminated River Arches over the Artificial River
  for (const ax of [-290, -145, 72, 265]) {
    const cz = getRiverCenterZ(ax);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(28, 0.55, 8, 24, Math.PI), glowCyanMat);
    arch.position.set(ax, -0.5, cz);
    arch.rotation.y = Math.PI / 2;
    root.add(arch);
  }

  // 4. Amman 2040 Elevated Monorail / Sky-Train sweeping across the city!
  const trackCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-335, 16.5, -52),
      new THREE.Vector3(-145, 17.5, -52),
      new THREE.Vector3(75, 16.5, -52),
      new THREE.Vector3(240, 17.5, -52),
      new THREE.Vector3(240, 17.5, 82),
      new THREE.Vector3(45, 16.5, 82),
      new THREE.Vector3(-145, 17.5, 82),
      new THREE.Vector3(-335, 16.5, 82),
    ],
    true
  );
  const trackGeo = new THREE.TubeGeometry(trackCurve, 140, 0.95, 6, true);
  const trackMesh = new THREE.Mesh(trackGeo, silverMat);
  root.add(trackMesh);

  // Sleek piers grounding the elevated monorail
  const pierGeo = new THREE.CylinderGeometry(0.75, 1.05, 17.5, 8);
  for (let i = 0; i < 36; i++) {
    const pt = trackCurve.getPointAt(i / 36);
    const pier = new THREE.Mesh(pierGeo, pillarMat);
    pier.position.set(pt.x, pt.y * 0.5 - 0.5, pt.z);
    root.add(pier);
    ammanCollisions.addCircle(pt.x, pt.z, 1.1, 0, pt.y + 1.5, { era2040Only: true, tag: 'monorail_pier' });
  }

  // 2 Sleek Multi-Car Futuristic Sky-Trains gliding in opposite directions
  const trains: { group: THREE.Group; t: number; speed: number }[] = [];
  for (let tr = 0; tr < 2; tr++) {
    const tg = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.5, 18),
      new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.2, metalness: 0.45 })
    );
    carBody.position.y = 2.0;
    tg.add(carBody);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.9, 16.5), glowCyanMat);
    winBand.position.y = 2.2;
    tg.add(winBand);
    root.add(tg);
    trains.push({ group: tg, t: tr * 0.5, speed: tr === 0 ? 0.032 : -0.028 });
  }

  // 5. Autonomous Flying eVTOL Air-Taxis connecting Rotana, 2040 Spire & Airport!
  const airTaxis = [
    { mesh: createAirTaxiMesh(glowCyanMat), cx: -215, cz: -120, rx: 140, rz: 95, y: 122, spd: 0.24, ph: 0 },
    { mesh: createAirTaxiMesh(glowCyanMat), cx: 20, cz: 10, rx: 210, rz: 125, y: 92, spd: -0.19, ph: 2.1 },
    { mesh: createAirTaxiMesh(glowCyanMat), cx: 145, cz: 105, rx: 165, rz: 95, y: 78, spd: 0.28, ph: 4.3 },
    { mesh: createAirTaxiMesh(glowCyanMat), cx: -90, cz: 45, rx: 180, rz: 110, y: 108, spd: -0.22, ph: 1.2 },
  ];
  airTaxis.forEach((a) => root.add(a.mesh));

  const _pt = new THREE.Vector3();
  const _pt2 = new THREE.Vector3();

  return {
    root,
    setVisible: (v: boolean) => {
      root.visible = v;
    },
    update: (time, dt, nightFactor) => {
      if (!root.visible) return;
      greenFacade.emissiveIntensity = nightFactor * 1.2;
      glowCyanMat.emissiveIntensity = 0.4 + nightFactor * 2.8;
      glowGoldMat.emissiveIntensity = 0.35 + nightFactor * 2.6;

      for (let i = 0; i < trains.length; i++) {
        const tr = trains[i];
        tr.t = (tr.t + tr.speed * dt + 1) % 1;
        trackCurve.getPointAt(tr.t, _pt);
        trackCurve.getPointAt((tr.t + Math.sign(tr.speed) * 0.008 + 1) % 1, _pt2);
        tr.group.position.copy(_pt);
        tr.group.lookAt(_pt2);
      }

      for (let i = 0; i < airTaxis.length; i++) {
        const at = airTaxis[i];
        const a = time * at.spd + at.ph;
        const x = at.cx + Math.cos(a) * at.rx;
        const z = at.cz + Math.sin(a) * at.rz;
        const x2 = at.cx + Math.cos(a + Math.sign(at.spd) * 0.05) * at.rx;
        const z2 = at.cz + Math.sin(a + Math.sign(at.spd) * 0.05) * at.rz;
        at.mesh.position.set(x, at.y + Math.sin(time * 1.5 + at.ph) * 4, z);
        at.mesh.lookAt(x2, at.y, z2);
      }
    },
  };
}

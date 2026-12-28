import * as THREE from 'three';
import { CITADEL_HEIGHT, CITADEL_X, CITADEL_Z, RUNWAY_WIDTH, RUNWAY_X_END, RUNWAY_X_START, RUNWAY_Z } from './terrain';
import { ammanCollisions } from './collisions';
import { ProceduralTextures } from './textures';
import { createPlayerPlaneMesh } from './vehicles3d';

export interface LandmarksHandles {
  update: (time: number, dt: number, nightFactor: number) => void;
}

export function buildAmmanLandmarks(scene: THREE.Scene, textures: ProceduralTextures): LandmarksHandles {
  const emissiveMats: { mat: THREE.MeshStandardMaterial; day: number; night: number }[] = [];
  const registerGlow = (mat: THREE.MeshStandardMaterial, day: number, night: number) => {
    emissiveMats.push({ mat, day, night });
    return mat;
  };

  const limestoneMat = new THREE.MeshStandardMaterial({
    map: textures.concreteFacade,
    bumpMap: textures.concreteBump,
    bumpScale: 0.16,
    color: 0xe3d8c3,
    roughness: 0.86,
    envMapIntensity: 0.28,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    map: textures.cliffRock,
    bumpMap: textures.cliffBump,
    bumpScale: 0.22,
    color: 0xd0bc98,
    roughness: 0.9,
    envMapIntensity: 0.24,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: textures.cliffRock,
    bumpMap: textures.cliffBump,
    bumpScale: 0.26,
    color: 0xa6906f,
    roughness: 0.93,
    envMapIntensity: 0.2,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    map: textures.cornicheTile,
    bumpMap: textures.concreteBump,
    bumpScale: 0.1,
    color: 0xddd2c0,
    roughness: 0.88,
    envMapIntensity: 0.24,
  });
  const grassMat = new THREE.MeshStandardMaterial({ map: textures.parkGrass, color: 0xffffff, roughness: 0.94, envMapIntensity: 0.16 });
  const silverFinMat = new THREE.MeshStandardMaterial({ color: 0xc8d2dc, roughness: 0.22, metalness: 0.86 });

  const glassTowerMat = registerGlow(
    new THREE.MeshStandardMaterial({
      map: textures.glassTower,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xcceeff),
      emissiveIntensity: 0,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.68,
    }),
    0,
    1.2
  );

  // =========================================================================
  // 1. AL-ABDALI BOULEVARD & HERO AMMAN ROTANA TOWER (-142, -162)
  // =========================================================================
  const abdali = new THREE.Group();
  abdali.position.set(-142, 0, -162);

  const abdaliDeck = new THREE.Mesh(new THREE.BoxGeometry(176, 0.36, 146), plazaMat);
  abdaliDeck.position.y = 0.14;
  abdaliDeck.receiveShadow = true;
  abdali.add(abdaliDeck);

  // Subtle dark basalt inlay strips framing the central Boulevard promenade
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.72, metalness: 0.08 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.62, metalness: 0.12 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x8d6e4c, roughness: 0.34, metalness: 0.76 });
  const tensileMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3ec,
    roughness: 0.56,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.78 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3d6336, roughness: 0.84 });
  const oliveFoliageMat = new THREE.MeshStandardMaterial({ color: 0x566c49, roughness: 0.86 });

  for (const side of [-1, 1]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(162, 16), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.34, side * 56);
    abdali.add(lawn);

    const inlay = new THREE.Mesh(new THREE.BoxGeometry(118, 0.06, 0.55), basaltMat);
    inlay.position.set(22, 0.33, side * 9.8);
    abdali.add(inlay);
  }

  // Hero Amman Rotana Tower (188m real -> monumental 132m centerpiece!)
  const rotana = new THREE.Group();
  rotana.position.set(-54, 0, 0);

  // Stepped podium collar + curved drop-off portico canopy facing East (+X) onto the Boulevard
  const rotanaPodiumBase = new THREE.Mesh(new THREE.CylinderGeometry(19.2, 20.6, 5.2, 28), limestoneMat);
  rotanaPodiumBase.position.y = 2.6;
  rotanaPodiumBase.castShadow = true;
  rotanaPodiumBase.receiveShadow = true;
  rotana.add(rotanaPodiumBase);

  const rotanaPodium = new THREE.Mesh(new THREE.CylinderGeometry(17.8, 18.8, 9.6, 28), glassTowerMat);
  rotanaPodium.position.y = 9.4;
  rotanaPodium.castShadow = true;
  rotana.add(rotanaPodium);

  const podiumCornice = new THREE.Mesh(new THREE.CylinderGeometry(18.6, 18.4, 0.95, 28), silverFinMat);
  podiumCornice.position.y = 14.3;
  rotana.add(podiumCornice);

  // Iconic Rotana grand entrance canopy facing Boulevard
  const porticoCanopy = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.8, 16.5), silverFinMat);
  porticoCanopy.position.set(17.8, 6.4, 0);
  porticoCanopy.castShadow = true;
  rotana.add(porticoCanopy);
  const lobbyGlow = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xffe4b2, emissive: 0xffb85c, emissiveIntensity: 0.4 }),
    0.4,
    2.4
  );
  const porticoDoor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.6, 11.2), lobbyGlow);
  porticoDoor.position.set(18.9, 2.9, 0);
  rotana.add(porticoDoor);
  for (const sz of [-6.2, 6.2]) {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 10), silverFinMat);
    pCol.position.set(21.4, 3.1, sz);
    rotana.add(pCol);
  }

  const rgMap = textures.glassTower.clone();
  rgMap.needsUpdate = true;
  rgMap.repeat.set(4, 9);
  const rgeMap = textures.glassTowerEmissive.clone();
  rgeMap.needsUpdate = true;
  rgeMap.repeat.set(4, 9);
  const rotanaGlass = registerGlow(
    new THREE.MeshStandardMaterial({
      map: rgMap,
      emissiveMap: rgeMap,
      emissive: new THREE.Color(0xdcf2ff),
      emissiveIntensity: 0,
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.72,
    }),
    0,
    1.35
  );

  // Graceful slender curved bow shaft (LatheGeometry)
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const bulge = Math.sin(t * Math.PI) * 2.05;
    const r = 10.2 + bulge - t * 3.35;
    pts.push(new THREE.Vector2(r, 14 + t * 116));
  }
  const rotanaBody = new THREE.Mesh(new THREE.LatheGeometry(pts, 30), rotanaGlass);
  rotanaBody.scale.set(1.22, 1, 0.78);
  rotanaBody.castShadow = true;
  rotana.add(rotanaBody);

  // Signature horizontal white architectural louver rings wrapping the curved glass tower
  const bandGeo = new THREE.TorusGeometry(1, 0.042, 6, 30);
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xeff2f6, roughness: 0.32, metalness: 0.55 });
  for (let b = 1; b <= 9; b++) {
    const t = b / 10;
    const bulge = Math.sin(t * Math.PI) * 2.05;
    const r = 10.2 + bulge - t * 3.35 + 0.14;
    const ring = new THREE.Mesh(bandGeo, whiteTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(r * 1.22, r * 0.78, 5.4);
    ring.position.y = 14 + t * 116;
    rotana.add(ring);
  }

  // Sculpted vertical aluminum brise-soleil fins
  const finGeo = new THREE.BoxGeometry(0.4, 114, 1.35);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, silverFinMat);
    fin.position.set(Math.cos(a) * 12.15, 71, Math.sin(a) * 7.85);
    fin.rotation.y = -a;
    rotana.add(fin);
  }

  // Sculpted architectural crown collar + glowing golden-white halo + rooftop helipad
  const crownMat = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd278, emissiveIntensity: 0.28 }),
    0.28,
    3.1
  );
  const crownCollar = new THREE.Mesh(new THREE.CylinderGeometry(8.1, 8.6, 4.2, 24, 1, true), silverFinMat);
  crownCollar.scale.set(1.22, 1, 0.78);
  crownCollar.position.y = 128.2;
  rotana.add(crownCollar);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.48, 8, 28), crownMat);
  crown.rotation.x = Math.PI / 2;
  crown.scale.set(1.22, 0.78, 1);
  crown.position.y = 130.0;
  rotana.add(crown);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 16, 8), silverFinMat);
  spire.position.y = 138.2;
  rotana.add(spire);

  const rotanaPad = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 20),
    new THREE.MeshStandardMaterial({ map: textures.helipad, color: 0xffffff, roughness: 0.65 })
  );
  rotanaPad.rotation.x = -Math.PI / 2;
  rotanaPad.position.y = 130.6;
  rotana.add(rotanaPad);
  abdali.add(rotana);

  // Pedestrian Boulevard blocks + recessed balconies + warm glowing storefronts + iconic tensile shade sails
  const storefrontMat = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xffe9c4, emissive: 0xffbc5e, emissiveIntensity: 0.24 }),
    0.24,
    2.2
  );
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb9724a, roughness: 0.74 });
  const archGlowMat = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd175, emissiveIntensity: 0.22 }),
    0.22,
    2.6
  );

  // Shared geometries for Boulevard outdoor cafe life & planters
  const parasolConeGeo = new THREE.ConeGeometry(2.1, 0.75, 8);
  const parasolPoleGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.7, 6);
  const tableGeo = new THREE.CylinderGeometry(0.75, 0.65, 0.14, 10);
  const planterGeo = new THREE.BoxGeometry(3.2, 0.9, 1.8);
  const benchGeo = new THREE.BoxGeometry(2.6, 0.42, 0.68);
  const cypressGeo = new THREE.ConeGeometry(0.85, 3.6, 8);
  const bollardPoleGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8);
  const bollardBulbGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8);

  // Curved tensile canopy sail geometry spanning the Boulevard promenade
  const sailShape = new THREE.Shape();
  sailShape.moveTo(-4.0, -11.4);
  sailShape.quadraticCurveTo(-1.1, 0, -4.0, 11.4);
  sailShape.lineTo(4.0, 11.4);
  sailShape.quadraticCurveTo(1.1, 0, 4.0, -11.4);
  sailShape.closePath();
  const sailGeo = new THREE.ShapeGeometry(sailShape, 12);
  sailGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const bx = -18 + i * 26;
    for (const side of [-1, 1]) {
      const bh = 22 + ((i + (side > 0 ? 1 : 0)) % 2) * 5;
      const b = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(21, bh, 14), limestoneMat);
      body.position.y = bh * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      b.add(body);

      // Curtain-wall recessed glazing + vertical bronze mullions
      const win = new THREE.Mesh(new THREE.BoxGeometry(19, bh - 7.5, 0.46), glassTowerMat);
      win.position.set(0, bh * 0.5 + 1.8, -side * 6.96);
      b.add(win);
      for (let m = -2; m <= 2; m++) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.32, bh - 7.2, 0.72), bronzeMat);
        mullion.position.set(m * 3.8, bh * 0.5 + 1.8, -side * 7.05);
        b.add(mullion);
      }

      // Stepped limestone parapet cornice + recessed upper balcony deck lines
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(21.6, 1.05, 14.6), whiteTrimMat);
      parapet.position.y = bh + 0.35;
      b.add(parapet);
      for (let fy = 9.5; fy < bh - 3.0; fy += 5.2) {
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.42, 1.1), graniteMat);
        ledge.position.set(0, fy, -side * 7.35);
        b.add(ledge);
      }

      // Warm backlit retail arcade + terracotta cantilevered awning
      const shop = new THREE.Mesh(new THREE.BoxGeometry(19.6, 4.6, 0.6), storefrontMat);
      shop.position.set(0, 2.4, -side * 7.0);
      b.add(shop);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(21.8, 0.62, 3.0), terracottaMat);
      canopy.position.set(0, 5.15, -side * 7.75);
      canopy.castShadow = true;
      b.add(canopy);
      const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.18, 0.25), bronzeMat);
      canopyFascia.position.set(0, 5.15, -side * 9.25);
      b.add(canopyFascia);

      // Outdoor Boulevard cafe terrace parasols & tables fronting each shop
      for (const cx of [-5.8, 0, 5.8]) {
        const pPole = new THREE.Mesh(parasolPoleGeo, basaltMat);
        pPole.position.set(cx, 1.35, -side * 9.2);
        b.add(pPole);
        const pCone = new THREE.Mesh(parasolConeGeo, i % 2 === 0 ? tensileMat : terracottaMat);
        pCone.position.set(cx, 2.8, -side * 9.2);
        b.add(pCone);
        const tbl = new THREE.Mesh(tableGeo, woodBenchMat);
        tbl.position.set(cx, 0.78, -side * 9.2);
        b.add(tbl);
      }

      b.position.set(bx, 0.3, side * 18.5);
      abdali.add(b);
    }

    // Iconic Abdali tensile white shade sail spanning between the facing retail blocks
    const sail = new THREE.Mesh(sailGeo, tensileMat);
    sail.position.set(bx, 14.2 + (i % 2) * 0.8, 0);
    sail.castShadow = true;
    abdali.add(sail);

    // Bronze illuminated rib arch supporting the tensile canopy
    const arch = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.28, 6, 22, Math.PI), archGlowMat);
    arch.position.set(bx, 11.4, 0);
    arch.rotation.y = Math.PI / 2;
    abdali.add(arch);

    // Central raised granite planters with olive/cypress trees & timber seating benches
    if (Math.abs(bx - 22) > 9) {
      for (const pz of [-5.6, 5.6]) {
        const planter = new THREE.Mesh(planterGeo, graniteMat);
        planter.position.set(bx + 8.5, 0.72, pz);
        abdali.add(planter);
        const shrub = new THREE.Mesh(cypressGeo, pz < 0 ? foliageMat : oliveFoliageMat);
        shrub.position.set(bx + 8.5, 2.75, pz);
        abdali.add(shrub);
        const bench = new THREE.Mesh(benchGeo, woodBenchMat);
        bench.position.set(bx + 8.5, 0.54, pz + (pz < 0 ? -1.25 : 1.25));
        abdali.add(bench);
      }
    }
  }

  // Sleek modernist bollard pathway lights along the Boulevard promenade
  for (let lx = -28; lx <= 66; lx += 14) {
    if (Math.abs(lx - 22) < 9) continue;
    for (const side of [-1, 1]) {
      const bPole = new THREE.Mesh(bollardPoleGeo, basaltMat);
      bPole.position.set(lx, 0.86, side * 9.8);
      abdali.add(bPole);
      const bLight = new THREE.Mesh(bollardBulbGeo, archGlowMat);
      bLight.position.set(lx, 1.38, side * 9.8);
      abdali.add(bLight);
    }
  }

  // Multi-tier sculpted octagonal Boulevard centerpiece fountain
  const fOuterRim = new THREE.Mesh(new THREE.CylinderGeometry(6.7, 7.2, 0.95, 8), graniteMat);
  fOuterRim.position.set(22, 0.76, 0);
  fOuterRim.castShadow = true;
  abdali.add(fOuterRim);
  const fWater = new THREE.Mesh(
    new THREE.CircleGeometry(5.9, 16),
    new THREE.MeshStandardMaterial({ color: 0x20a4cc, roughness: 0.12, metalness: 0.28 })
  );
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.set(22, 1.26, 0);
  abdali.add(fWater);
  const fInnerTier = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 1.65, 8), limestoneMat);
  fInnerTier.position.set(22, 1.4, 0);
  abdali.add(fInnerTier);
  const fGlowRing = new THREE.Mesh(new THREE.TorusGeometry(6.05, 0.1, 6, 24), archGlowMat);
  fGlowRing.rotation.x = Math.PI / 2;
  fGlowRing.position.set(22, 1.28, 0);
  abdali.add(fGlowRing);

  // Boulevard central promenade palms (curved arched fronds) & glowing water jets
  const bPalmTrunk = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.92 });
  const bPalmLeaf = new THREE.MeshStandardMaterial({
    color: 0x416635,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const bPalmSeg = new THREE.BoxGeometry(0.46, 0.06, 1.35);
  for (let px = -30; px <= 68; px += 18) {
    if (Math.abs(px - 22) < 9) continue;
    for (const side of [-1, 1]) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 6.2, 7), bPalmTrunk);
      tr.position.set(px, 3.4, side * 7.2);
      abdali.add(tr);
      const crown = new THREE.Group();
      crown.position.set(px, 6.45, side * 7.2);
      const frondCount = 8;
      for (let f = 0; f < frondCount; f++) {
        const a = (f / frondCount) * Math.PI * 2 + ((px * 0.13) % 0.6);
        const pivot = new THREE.Group();
        pivot.rotation.y = a;
        const s1 = new THREE.Mesh(bPalmSeg, bPalmLeaf);
        s1.position.set(0, 0.28, 0.62);
        s1.rotation.x = -0.34;
        const s2 = new THREE.Mesh(bPalmSeg, bPalmLeaf);
        s2.position.set(0, 0.34, 1.82);
        s2.rotation.x = 0.22;
        s2.scale.set(0.86, 1, 0.92);
        const s3 = new THREE.Mesh(bPalmSeg, bPalmLeaf);
        s3.position.set(0, -0.14, 2.86);
        s3.rotation.x = 0.68;
        s3.scale.set(0.55, 1, 0.78);
        pivot.add(s1, s2, s3);
        crown.add(pivot);
      }
      abdali.add(crown);
    }
  }
  const fJetMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.65 });
  const jetCol = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.78, 5.4, 12), fJetMat);
  jetCol.position.set(22, 4.1, 0);
  abdali.add(jetCol);
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * Math.PI * 2;
    const arc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(22 + Math.cos(a) * 4.8, 1.35, Math.sin(a) * 4.8),
      new THREE.Vector3(22 + Math.cos(a) * 2.5, 4.1, Math.sin(a) * 2.5),
      new THREE.Vector3(22 + Math.cos(a) * 0.5, 2.2, Math.sin(a) * 0.5),
    ]);
    const jetArc = new THREE.Mesh(new THREE.TubeGeometry(arc, 10, 0.08, 6, false), fJetMat);
    abdali.add(jetArc);
  }

  // Flanking Abdali Skyline Towers (W Amman faceted glass + Abdali Mall)
  const skyline = [
    { x: -48, z: -44, w: 22, h: 86, d: 18 },
    { x: -12, z: -46, w: 18, h: 68, d: 16 },
    { x: 32, z: -44, w: 24, h: 78, d: 18 },
    { x: 52, z: 44, w: 20, h: 64, d: 16 },
  ];
  skyline.forEach((s, idx) => {
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), glassTowerMat);
    tMesh.position.set(s.x, s.h * 0.5 + 0.3, s.z);
    tMesh.castShadow = true;
    abdali.add(tMesh);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.9, 1.3, s.d + 0.9), silverFinMat);
    cap.position.set(s.x, s.h + 0.7, s.z);
    abdali.add(cap);
    // Horizontal sky-frame band for W Amman faceted silhouette
    if (idx === 0 || idx === 2) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.8, 1.8, s.d + 0.8), whiteTrimMat);
      band.position.set(s.x, s.h * 0.62, s.z);
      abdali.add(band);
    }
  });
  const mallMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneFacade,
    emissiveMap: textures.limestoneEmissive,
    emissive: new THREE.Color(0xffd28c),
    emissiveIntensity: 0,
    color: 0xffffff,
    roughness: 0.76,
  });
  registerGlow(mallMat, 0, 1.1);
  const mall = new THREE.Mesh(new THREE.BoxGeometry(52, 26, 22), mallMat);
  mall.position.set(-14, 13.3, 44);
  mall.castShadow = true;
  abdali.add(mall);
  const mallGlass = new THREE.Mesh(new THREE.BoxGeometry(44, 12, 22.4), glassTowerMat);
  mallGlass.position.set(-14, 11.0, 44);
  abdali.add(mallGlass);
  const mallCanopy = new THREE.Mesh(new THREE.BoxGeometry(24, 0.9, 5.5), bronzeMat);
  mallCanopy.position.set(-14, 6.2, 31.2);
  abdali.add(mallCanopy);
  for (const lz of [17.8, 22.2]) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(53, 0.7, 23.2), whiteTrimMat);
    louver.position.set(-14, lz, 44);
    abdali.add(louver);
  }
  const mallCrown = new THREE.Mesh(new THREE.BoxGeometry(53, 1.2, 23), silverFinMat);
  mallCrown.position.set(-14, 26.6, 44);
  abdali.add(mallCrown);

  scene.add(abdali);
  // Solid colliders for Abdali Boulevard & Rotana Tower (-142, -162)
  const aX = -142;
  const aZ = -162;
  ammanCollisions.addCircle(aX - 54, aZ, 19.5, 0, 14.5, { tag: 'building' }); // Rotana podium
  ammanCollisions.addCircle(aX - 54, aZ, 13.5, 14, 138, { tag: 'skyscraper' }); // Rotana shaft
  for (let i = 0; i < 4; i++) {
    const bx = -18 + i * 26;
    for (const side of [-1, 1]) {
      const bh = 22 + ((i + (side > 0 ? 1 : 0)) % 2) * 5;
      ammanCollisions.addBox(aX + bx, aZ + side * 18.5, 21, 14, 0, bh + 0.5, 0, false, 'building');
    }
  }
  ammanCollisions.addCircle(aX + 22, aZ, 7.0, 0, 2.2, { tag: 'fountain' }); // Boulevard fountain
  skyline.forEach((s) => {
    ammanCollisions.addBox(aX + s.x, aZ + s.z, s.w, s.d, 0, s.h + 1.5, 0, false, 'skyscraper');
  });
  ammanCollisions.addBox(aX - 14, aZ + 44, 52, 22, 0, 27.5, 0, false, 'building'); // Abdali Mall

  // =========================================================================
  // 2. KING ABDULLAH I MOSQUE (72, -162) — COMPLETELY UNOBSTRUCTED
  // =========================================================================
  const mosque = new THREE.Group();
  mosque.position.set(72, 0, -162);

  // Grand green park surround + geometric courtyard
  const mPark = new THREE.Mesh(new THREE.PlaneGeometry(156, 146), grassMat);
  mPark.rotation.x = -Math.PI / 2;
  mPark.position.y = 0.08;
  mosque.add(mPark);

  const mCourt = new THREE.Mesh(new THREE.BoxGeometry(108, 0.38, 102), plazaMat);
  mCourt.position.y = 0.16;
  mCourt.receiveShadow = true;
  mosque.add(mCourt);

  // Reflecting pool facing south
  const mPool = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 10),
    new THREE.MeshStandardMaterial({ color: 0x1680a6, roughness: 0.12, metalness: 0.35 })
  );
  mPool.rotation.x = -Math.PI / 2;
  mPool.position.set(0, 0.38, 36);
  mosque.add(mPool);

  // Perimeter arched limestone colonnade framing the courtyard cleanly
  for (const sx of [-1, 1]) {
    const colWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 84), limestoneMat);
    colWall.position.set(sx * 48, 2.8, 0);
    mosque.add(colWall);
  }

  // Octagonal white limestone prayer hall drum with dark arch niches
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(23, 24.5, 14.5, 8), limestoneMat);
  drum.position.y = 7.4;
  drum.castShadow = true;
  mosque.add(drum);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(22.2, 23.2, 2.2, 16), darkStoneMat);
  collar.position.y = 14.6;
  mosque.add(collar);

  // Iconic turquoise-blue mosaic dome (35m diameter feel!)
  const domeMat = new THREE.MeshStandardMaterial({
    map: textures.mosqueDome,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.26,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(21.2, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
  dome.position.y = 14.8;
  dome.castShadow = true;
  mosque.add(dome);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.22, metalness: 0.92 });
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 5.6, 8), goldMat);
  finial.position.y = 38.2;
  mosque.add(finial);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.26, 6, 16, Math.PI * 1.5), goldMat);
  crescent.position.y = 42.1;
  crescent.rotation.z = Math.PI * 0.25;
  mosque.add(crescent);

  // Ornamental arched niches around the octagonal prayer drum & secondary corner domes
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.55 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const niche = new THREE.Mesh(new THREE.BoxGeometry(5.8, 8.2, 0.8), nicheMat);
    niche.position.set(Math.cos(a) * 23.0, 6.2, Math.sin(a) * 23.0);
    niche.rotation.y = -a + Math.PI / 2;
    mosque.add(niche);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const miniDome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
      miniDome.position.set(sx * 36, 4.4, sz * 28);
      mosque.add(miniDome);
      const miniBase = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 4.4, 10), limestoneMat);
      miniBase.position.set(sx * 36, 2.2, sz * 28);
      mosque.add(miniBase);
    }
  }
  // Cypress trees flanking reflecting pool
  const mCypMat = new THREE.MeshStandardMaterial({ color: 0x244f2c, roughness: 0.85 });
  for (let x = -22; x <= 22; x += 11) {
    if (Math.abs(x) < 6) continue;
    const cy = new THREE.Mesh(new THREE.ConeGeometry(1.5, 8.5, 7), mCypMat);
    cy.position.set(x, 4.4, 46);
    mosque.add(cy);
  }

  // Twin slender minarets
  for (const side of [-1, 1]) {
    const mx = side * 30;
    const mz = -22;
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 8.5, 4.8), limestoneMat);
    base.position.set(mx, 4.25, mz);
    mosque.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 38, 12), limestoneMat);
    shaft.position.set(mx, 27, mz);
    shaft.castShadow = true;
    mosque.add(shaft);
    const balc = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.1, 1.5, 12), domeMat);
    balc.position.set(mx, 39, mz);
    mosque.add(balc);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 6.2, 12), domeMat);
    cap.position.set(mx, 49, mz);
    mosque.add(cap);
  }
  scene.add(mosque);
  // Solid colliders for King Abdullah I Mosque (72, -162)
  const mX = 72;
  const mZ = -162;
  ammanCollisions.addCircle(mX, mZ, 24.5, 0, 42, { tag: 'landmark' }); // Main prayer drum + turquoise dome
  ammanCollisions.addBox(mX - 48, mZ, 2.6, 84, 0, 5.5, 0, false, 'wall');
  ammanCollisions.addBox(mX + 48, mZ, 2.6, 84, 0, 5.5, 0, false, 'wall');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      ammanCollisions.addCircle(mX + sx * 36, mZ + sz * 28, 4.9, 0, 9.5, { tag: 'landmark' });
    }
    ammanCollisions.addCircle(mX + sx * 30, mZ - 22, 2.8, 0, 54, { tag: 'landmark' }); // Twin minarets
  }

  // =========================================================================
  // 3. ROMAN THEATER, HASHEMITE PLAZA & ODEON (280, -158)
  // =========================================================================
  const roman = new THREE.Group();
  roman.position.set(280, 0, -158);

  const hPlaza = new THREE.Mesh(new THREE.BoxGeometry(142, 0.36, 76), plazaMat);
  hPlaza.position.set(0, 0.16, -42);
  hPlaza.receiveShadow = true;
  roman.add(hPlaza);

  // Dark basalt geometric runner & star borders across Hashemite Plaza
  for (const rz of [-18.5, -69.5]) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(122, 0.06, 0.9), basaltMat);
    border.position.set(0, 0.34, rz);
    roman.add(border);
  }
  for (const sx of [-1, 1]) {
    const garden = new THREE.Mesh(new THREE.PlaneGeometry(24, 52), grassMat);
    garden.rotation.x = -Math.PI / 2;
    garden.position.set(sx * 56, 0.36, -44);
    roman.add(garden);

    // Classic Hashemite Plaza white curved tensile shade pergolas on east/west flanks
    const pGroup = new THREE.Group();
    pGroup.position.set(sx * 43, 0.34, -44);
    for (const pz of [-15, 0, 15]) {
      const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 8), whiteTrimMat);
      pPost.position.set(0, 3.1, pz);
      pPost.castShadow = true;
      pGroup.add(pPost);
      const canopyWing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 11.5), tensileMat);
      canopyWing.position.set(sx * -2.2, 6.3, pz);
      canopyWing.rotation.z = sx * 0.11;
      canopyWing.castShadow = true;
      pGroup.add(canopyWing);
    }
    roman.add(pGroup);

    // Raised limestone garden planter border + cypress trees & plaza benches
    const pCurb = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.65, 53.2), limestoneMat);
    pCurb.position.set(sx * 56, 0.32, -44);
    roman.add(pCurb);
    for (const tz of [-60, -44, -28]) {
      const cTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 7), woodBenchMat);
      cTrunk.position.set(sx * 56, 1.35, tz);
      roman.add(cTrunk);
      const cCrown = new THREE.Mesh(new THREE.ConeGeometry(1.65, 6.8, 9), foliageMat);
      cCrown.position.set(sx * 56, 5.2, tz);
      cCrown.castShadow = true;
      roman.add(cCrown);
    }
  }

  // Plaza warm glowing limestone plinth lanterns framing Hashemite Plaza walkway
  const lanternGlowMat = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc668, emissiveIntensity: 0.25 }),
    0.25,
    2.6
  );
  for (const sx of [-18, 18]) {
    for (const lz of [-62, -44, -26]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.95), limestoneMat);
      plinth.position.set(sx, 0.85, lz);
      roman.add(plinth);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 8), basaltMat);
      shaft.position.set(sx, 3.1, lz);
      roman.add(shaft);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), lanternGlowMat);
      globe.position.set(sx, 5.05, lz);
      roman.add(globe);
    }
  }

  // Multi-tier octagonal Hashemite Plaza centerpiece fountain with water arcs
  const pfRim = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.2, 0.92, 8), warmStoneMat);
  pfRim.position.set(0, 0.62, -44);
  pfRim.castShadow = true;
  roman.add(pfRim);
  const pfWater = new THREE.Mesh(
    new THREE.CircleGeometry(7.7, 16),
    new THREE.MeshStandardMaterial({ color: 0x22a6cf, roughness: 0.12, metalness: 0.26 })
  );
  pfWater.rotation.x = -Math.PI / 2;
  pfWater.position.set(0, 1.1, -44);
  roman.add(pfWater);
  const pfCore = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.85, 8), limestoneMat);
  pfCore.position.set(0, 1.35, -44);
  roman.add(pfCore);
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * Math.PI * 2;
    const pArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 6.2, 1.2, -44 + Math.sin(a) * 6.2),
      new THREE.Vector3(Math.cos(a) * 3.1, 4.4, -44 + Math.sin(a) * 3.1),
      new THREE.Vector3(Math.cos(a) * 0.5, 2.35, -44 + Math.sin(a) * 0.5),
    ]);
    roman.add(new THREE.Mesh(new THREE.TubeGeometry(pArc, 10, 0.08, 6, false), fJetMat));
  }

  // Semicircular marble orchestra floor with recessed geometric inner ring
  const orch = new THREE.Mesh(new THREE.CircleGeometry(15.5, 32, 0, Math.PI), warmStoneMat);
  orch.rotation.x = -Math.PI / 2;
  orch.rotation.z = Math.PI;
  orch.position.y = 0.26;
  roman.add(orch);
  const orchInlay = new THREE.Mesh(new THREE.RingGeometry(8.2, 10.6, 28, 1, 0, Math.PI), limestoneMat);
  orchInlay.rotation.x = -Math.PI / 2;
  orchInlay.rotation.z = Math.PI;
  orchInlay.position.y = 0.29;
  roman.add(orchInlay);

  // Monumental 3-tier Roman Cavea (ima / media / summa cavea) carved facing North (-Z)
  const tiers = [
    { rows: 6, rStart: 15.5, rStep: 2.0, yStart: 0.8, yStep: 1.45 },
    { rows: 6, rStart: 29.8, rStep: 2.1, yStart: 10.6, yStep: 1.55 },
    { rows: 5, rStart: 44.5, rStep: 2.2, yStart: 21.2, yStep: 1.65 },
  ];
  tiers.forEach((tg, tierIdx) => {
    for (let r = 0; r < tg.rows; r++) {
      const innerR = tg.rStart + r * tg.rStep;
      const outerR = innerR + tg.rStep + 0.22;
      const h = tg.yStart + (r + 1) * tg.yStep;
      const shape = new THREE.Shape();
      shape.absarc(0, 0, outerR, 0, Math.PI, false);
      shape.absarc(0, 0, innerR, Math.PI, 0, true);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 20 });
      geo.rotateX(Math.PI / 2);
      const step = new THREE.Mesh(geo, r % 2 === 0 ? warmStoneMat : darkStoneMat);
      step.position.y = h;
      step.castShadow = true;
      step.receiveShadow = true;
      roman.add(step);
    }

    // Authentic curved praecinctio parapet walkway wall separating the 3 seating tiers
    if (tierIdx < 2) {
      const wallR = tg.rStart + tg.rows * tg.rStep + 0.9;
      const wallH = tierIdx === 0 ? 10.7 : 21.3;
      const wShape = new THREE.Shape();
      wShape.absarc(0, 0, wallR + 1.35, 0, Math.PI, false);
      wShape.absarc(0, 0, wallR, Math.PI, 0, true);
      const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 1.6, bevelEnabled: false, curveSegments: 20 });
      wGeo.rotateX(Math.PI / 2);
      const parapet = new THREE.Mesh(wGeo, limestoneMat);
      parapet.position.y = wallH + 1.1;
      parapet.castShadow = true;
      roman.add(parapet);
    }
  });

  // Rock-cut Summit Temple / Shrine of Athena portico overlooking Hashemite Plaza
  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(0, 29.8, 55.2);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.4, 7.6), darkStoneMat);
  sBase.position.y = 0.7;
  shrineGroup.add(sBase);
  const sCella = new THREE.Mesh(new THREE.BoxGeometry(9.6, 7.2, 5.2), warmStoneMat);
  sCella.position.set(0, 4.9, 1.0);
  sCella.castShadow = true;
  shrineGroup.add(sCella);
  const sNiche = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.8, 0.7), basaltMat);
  sNiche.position.set(0, 3.8, -1.62);
  shrineGroup.add(sNiche);
  for (const cx of [-3.9, -1.45, 1.45, 3.9]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 6.2, 10), limestoneMat);
    sc.position.set(cx, 4.4, -2.55);
    sc.castShadow = true;
    shrineGroup.add(sc);
  }
  const sEntab = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.15, 7.4), limestoneMat);
  sEntab.position.set(0, 8.1, -0.1);
  shrineGroup.add(sEntab);
  // Classical triangular pediment gable
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-5.5, 0);
  pedShape.lineTo(0, 2.55);
  pedShape.lineTo(5.5, 0);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 7.4, bevelEnabled: false });
  pedGeo.translate(0, 0, -3.7);
  const sPediment = new THREE.Mesh(pedGeo, limestoneMat);
  sPediment.position.set(0, 8.65, -0.1);
  sPediment.castShadow = true;
  shrineGroup.add(sPediment);
  roman.add(shrineGroup);

  // Sculpted Roman Stage (Pulpitum / Scaenae Frons) with recessed classical niches & corner columns
  const stage = new THREE.Mesh(new THREE.BoxGeometry(40, 2.1, 7.8), darkStoneMat);
  stage.position.set(0, 1.05, -4.5);
  stage.receiveShadow = true;
  roman.add(stage);
  const stageLip = new THREE.Mesh(new THREE.BoxGeometry(40.8, 0.42, 8.2), limestoneMat);
  stageLip.position.set(0, 2.12, -4.5);
  roman.add(stageLip);
  for (let n = -3; n <= 3; n++) {
    const niche = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.45), basaltMat);
    niche.position.set(n * 5.2, 1.05, -0.58);
    roman.add(niche);
  }

  // Vaulted side museum wings (Folklore & Popular Traditions Museums) with dark arched vomitoria portals
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14, 10.6, 13.2), warmStoneMat);
    wing.position.set(side * 28, 5.3, -2.0);
    wing.castShadow = true;
    wing.receiveShadow = true;
    roman.add(wing);
    const wingCornice = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.9, 14.1), limestoneMat);
    wingCornice.position.set(side * 28, 10.8, -2.0);
    roman.add(wingCornice);
    // Dark recessed vaulted arch portal (Vomitorium entrance)
    const archPortal = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.8, 0.7), basaltMat);
    archPortal.position.set(side * 28, 3.0, -8.72);
    roman.add(archPortal);
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.75, 14), basaltMat);
    archTop.rotation.x = Math.PI / 2;
    archTop.position.set(side * 28, 5.9, -8.72);
    roman.add(archTop);
    const archTrim = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.28, 6, 16, Math.PI), limestoneMat);
    archTrim.position.set(side * 28, 5.9, -8.92);
    roman.add(archTrim);
  }

  // Authentic Corinthian colonnade along the forum edge (plinth base + torus + fluted shaft + capital + abacus + stepped entablature!)
  const plinthGeo = new THREE.BoxGeometry(2.05, 1.0, 2.05);
  const torusBaseGeo = new THREE.TorusGeometry(0.82, 0.14, 6, 14);
  const colGeo = new THREE.CylinderGeometry(0.62, 0.78, 9.6, 12);
  const capGeo = new THREE.CylinderGeometry(1.06, 0.64, 1.05, 12);
  const abacusGeo = new THREE.BoxGeometry(2.0, 0.36, 2.0);
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) < 2) continue;
    const cx = i * 7.6;
    const plinth = new THREE.Mesh(plinthGeo, limestoneMat);
    plinth.position.set(cx, 0.75, -18);
    roman.add(plinth);
    const torusB = new THREE.Mesh(torusBaseGeo, warmStoneMat);
    torusB.rotation.x = Math.PI / 2;
    torusB.position.set(cx, 1.32, -18);
    roman.add(torusB);
    const col = new THREE.Mesh(colGeo, warmStoneMat);
    col.position.set(cx, 6.1, -18);
    col.castShadow = true;
    roman.add(col);
    const cap = new THREE.Mesh(capGeo, limestoneMat);
    cap.position.set(cx, 11.2, -18);
    roman.add(cap);
    const abacus = new THREE.Mesh(abacusGeo, limestoneMat);
    abacus.position.set(cx, 11.88, -18);
    roman.add(abacus);
  }
  for (const side of [-1, 1]) {
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(26, 0.85, 1.9), warmStoneMat);
    architrave.position.set(side * 26.6, 12.45, -18);
    roman.add(architrave);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(26.9, 0.62, 2.45), limestoneMat);
    cornice.position.set(side * 26.6, 13.15, -18);
    roman.add(cornice);
  }

  // 7 Radial stone stair aisles (klimakes) dividing the cavea into authentic Roman wedges (cunei)
  const stairAngs = [
    Math.PI * 0.14,
    Math.PI * 0.27,
    Math.PI * 0.39,
    Math.PI * 0.5,
    Math.PI * 0.61,
    Math.PI * 0.73,
    Math.PI * 0.86,
  ];
  const _upY = new THREE.Vector3(0, 1, 0);
  for (const ang of stairAngs) {
    const pBot = new THREE.Vector3(Math.cos(ang) * 16.0, 2.2, Math.sin(ang) * 16.0);
    const pTop = new THREE.Vector3(Math.cos(ang) * 56.5, 30.8, Math.sin(ang) * 56.5);
    const dir = new THREE.Vector3().subVectors(pTop, pBot);
    const len = dir.length();
    const stair = new THREE.Mesh(new THREE.BoxGeometry(1.75, len, 1.38), limestoneMat);
    stair.position.copy(pBot).addScaledVector(dir, 0.5);
    stair.quaternion.setFromUnitVectors(_upY, dir.normalize());
    roman.add(stair);
  }

  // Odeon Theater right beside Hashemite Plaza (with stage platform!)
  for (let r = 0; r < 5; r++) {
    const ir = 6.5 + r * 1.5;
    const or = ir + 1.65;
    const h = (r + 1) * 1.25;
    const sh = new THREE.Shape();
    sh.absarc(0, 0, or, 0, Math.PI, false);
    sh.absarc(0, 0, ir, Math.PI, 0, true);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 14 });
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, r % 2 === 0 ? warmStoneMat : darkStoneMat);
    m.position.set(48, h, -38);
    m.rotation.y = Math.PI * 0.5;
    roman.add(m);
  }
  const odeonStage = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 15.0), darkStoneMat);
  odeonStage.position.set(46.2, 0.8, -38);
  roman.add(odeonStage);

  scene.add(roman);
  // Solid colliders for Roman Theater, Hashemite Plaza & Odeon (280, -158)
  const rX = 280;
  const rZ = -158;
  ammanCollisions.addCircle(rX, rZ - 44, 9.2, 0, 2.2, { tag: 'fountain' }); // Plaza fountain
  ammanCollisions.addBox(rX, rZ - 4.5, 40, 7.6, 0, 2.4, 0, false, 'landmark'); // Stage
  ammanCollisions.addBox(rX - 28, rZ - 2, 14, 13, 0, 11, 0, false, 'landmark'); // West wing
  ammanCollisions.addBox(rX + 28, rZ - 2, 14, 13, 0, 11, 0, false, 'landmark'); // East wing
  ammanCollisions.addBox(rX, rZ + 38, 102, 42, 0, 26, 0, false, 'landmark'); // Stepped Cavea mass
  ammanCollisions.addBox(rX, rZ + 55, 8.5, 6.5, 0, 37, 0, false, 'landmark'); // Summit shrine
  ammanCollisions.addCircle(rX + 54, rZ - 38, 13, 0, 8, { tag: 'landmark' }); // Odeon

  // =========================================================================
  // 4. AMMAN CITADEL (JABAL AL-QAL'A) & RAGHADAN FLAGPOLE (280, -325)
  // =========================================================================
  const citadel = new THREE.Group();
  citadel.position.set(CITADEL_X, CITADEL_HEIGHT - 1.0, CITADEL_Z);

  const citBase = new THREE.Mesh(new THREE.CylinderGeometry(52, 58, 3.2, 18), darkStoneMat);
  citBase.position.y = 0.2;
  citBase.receiveShadow = true;
  citadel.add(citBase);

  // Temple of Hercules (6 towering fluted Corinthian columns + entablature!)
  const temple = new THREE.Group();
  temple.position.set(-16, 1.8, 6);
  const tPod = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 32), warmStoneMat);
  tPod.position.y = 1.6;
  temple.add(tPod);
  const hColGeo = new THREE.CylinderGeometry(0.95, 1.15, 21, 12);
  for (let i = 0; i < 6; i++) {
    const cx = -9.5 + i * 3.8;
    const c = new THREE.Mesh(hColGeo, limestoneMat);
    c.position.set(cx, 13.7, 11.5);
    c.castShadow = true;
    temple.add(c);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(21.5, 2.2, 2.8), limestoneMat);
  lintel.position.set(0, 25.0, 11.5);
  temple.add(lintel);
  for (let i = 0; i < 6; i++) {
    const cx = -9.5 + i * 3.8;
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 2.8), warmStoneMat);
    basePlinth.position.set(cx, 3.6, 11.5);
    temple.add(basePlinth);
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 2.6), limestoneMat);
    colCap.position.set(cx, 23.6, 11.5);
    temple.add(colCap);
  }
  citadel.add(temple);

  // Ancient defensive stone battlements ringing the Citadel hilltop
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.4, 2.2), warmStoneMat);
    wall.position.set(Math.cos(a) * 48, 2.8, Math.sin(a) * 48);
    wall.rotation.y = -a + Math.PI / 2;
    citadel.add(wall);
  }

  // Umayyad Palace with dark ribbed dome
  const palace = new THREE.Group();
  palace.position.set(22, 1.8, -8);
  const pHall = new THREE.Mesh(new THREE.BoxGeometry(20, 9.2, 20), warmStoneMat);
  pHall.position.y = 4.6;
  palace.add(pHall);
  const pDome = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.72 })
  );
  pDome.position.y = 9.2;
  palace.add(pDome);
  citadel.add(palace);

  // Monumental Raghadan Flagpole with animated waving Jordanian Flag
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.98, 86, 10),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.3, metalness: 0.55 })
  );
  pole.position.set(28, 43, 22);
  pole.castShadow = true;
  citadel.add(pole);

  const flagGeo = new THREE.PlaneGeometry(26, 13, 14, 4);
  flagGeo.translate(13, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    map: textures.jordanFlag,
    color: 0xffffff,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(28, 79, 22);
  citadel.add(flagMesh);

  scene.add(citadel);
  // Solid colliders for Amman Citadel hilltop structures & Raghadan Flagpole
  ammanCollisions.addBox(CITADEL_X - 16, CITADEL_Z + 6, 24, 32, CITADEL_HEIGHT - 1, CITADEL_HEIGHT + 27, 0, false, 'landmark');
  ammanCollisions.addBox(CITADEL_X + 22, CITADEL_Z - 8, 20, 20, CITADEL_HEIGHT - 1, CITADEL_HEIGHT + 20, 0, false, 'landmark');
  ammanCollisions.addCircle(CITADEL_X + 28, CITADEL_Z + 22, 1.3, CITADEL_HEIGHT - 1, CITADEL_HEIGHT + 86, { tag: 'pole' });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ammanCollisions.addBox(
      CITADEL_X + Math.cos(a) * 48,
      CITADEL_Z + Math.sin(a) * 48,
      11.5,
      2.4,
      CITADEL_HEIGHT - 1,
      CITADEL_HEIGHT + 6,
      -a + Math.PI / 2,
      false,
      'wall'
    );
  }

  // =========================================================================
  // 5. AMMAN INTERNATIONAL STADIUM (-142, +162) — ARCHITECTURAL REALISM
  // =========================================================================
  const stadium = new THREE.Group();
  stadium.position.set(-142, 0, 162);
  stadium.scale.set(1.18,1,1.18);

  // Green Sports City Park apron
  const sPark = new THREE.Mesh(new THREE.PlaneGeometry(168, 146), grassMat);
  sPark.rotation.x = -Math.PI / 2;
  sPark.position.y = 0.08;
  stadium.add(sPark);

  // Terracotta running track oval
  const track = new THREE.Mesh(
    new THREE.CylinderGeometry(39, 39, 0.28, 36),
    new THREE.MeshStandardMaterial({ color: 0xa64e38, roughness: 0.86 })
  );
  track.scale.set(1.38, 1, 0.92);
  track.position.y = 0.14;
  stadium.add(track);

  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 48),
    new THREE.MeshStandardMaterial({ map: textures.pitch, color: 0xffffff, roughness: 0.88 })
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.3;
  pitchMesh.receiveShadow = true;
  stadium.add(pitchMesh);

  const goalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  for (const side of [-1, 1]) {
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 8.6), goalMat);
    crossbar.position.set(side * 35.4, 3.0, 0);
    stadium.add(crossbar);
    for (const gz of [-4.2, 4.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.32), goalMat);
      post.position.set(side * 35.4, 1.5, gz);
      stadium.add(post);
    }
  }

  // Refined muted architectural seating bowl (NO garish plastic rainbow!)
  const seatColors = [0xbdb6a8, 0x8f2d32, 0x223b5c, 0xc9c2b4];
  for (let t = 0; t < 4; t++) {
    const ir = 40 + t * 3.4;
    const or = ir + 3.6;
    const h = 4.2 + t * 4.2;
    const sh = new THREE.Shape();
    sh.absarc(0, 0, or, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, ir, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 28 });
    geo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: seatColors[t], roughness: 0.8 }));
    ring.scale.set(1.38, 1, 0.92);
    ring.position.y = h;
    ring.castShadow = true;
    stadium.add(ring);
  }

  // Exterior structural architectural fins around the bowl
  const finMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.65 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18.5, 4.5), finMat);
    f.position.set(Math.cos(a) * 56.2 * 1.38 * 0.98, 9.2, Math.sin(a) * 56.2 * 0.92 * 0.98);
    f.rotation.y = -a + Math.PI / 2;
    stadium.add(f);
  }

  // Sleek cantilevered arched white canopy over main north stand
  const canopySh = new THREE.Shape();
  canopySh.absarc(0, 0, 58, Math.PI * 0.14, Math.PI * 0.86, false);
  canopySh.absarc(0, 0, 39, Math.PI * 0.86, Math.PI * 0.14, true);
  const canopyGeo = new THREE.ExtrudeGeometry(canopySh, { depth: 1.2, bevelEnabled: false, curveSegments: 24 });
  canopyGeo.rotateX(Math.PI / 2);
  const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.36 }));
  canopy.scale.set(1.38, 1, 0.92);
  canopy.position.y = 24.5;
  canopy.castShadow = true;
  stadium.add(canopy);

  // Digital LED scoreboard with dark architectural frame
  const scoreBoard = new THREE.Mesh(
    new THREE.BoxGeometry(16, 7.5, 1.2),
    registerGlow(new THREE.MeshStandardMaterial({ color: 0x0c1a2e, emissive: 0x1a5ea8, emissiveIntensity: 0.45 }), 0.45, 2.0)
  );
  scoreBoard.position.set(0, 22, 54);
  stadium.add(scoreBoard);

  // 4 Floodlight masts
  const floodMat = registerGlow(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6dc, emissiveIntensity: 0.3 }),
    0.3,
    4.0
  );
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.48, metalness: 0.78 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.2, 48, 8), mastMat);
      mast.position.set(sx * 72, 24, sz * 44);
      stadium.add(mast);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.8, 1.3), floodMat);
      bank.position.set(sx * 69, 46.5, sz * 42);
      bank.lookAt(stadium.position.x, 4, stadium.position.z);
      stadium.add(bank);
    }
  }
  const stadiumLight = new THREE.PointLight(0xfff4d6, 0, 220, 1.2);
  stadiumLight.position.set(0, 42, 0);
  stadium.add(stadiumLight);
  scene.add(stadium);
  // Solid stadium seating bowl perimeter walls & 4 floodlight masts (-142, 162)
  const sX = -142;
  const sZ = 162;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ammanCollisions.addBox(
      sX + Math.cos(a) * 65.5 * 1.18,
      sZ + Math.sin(a) * 43.5 * 1.18,
      18 * 1.18,
      15 * 1.18,
      0,
      24,
      -a + Math.PI / 2,
      false,
      'stadium'
    );
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      ammanCollisions.addCircle(sX + sx * 72 * 1.18, sZ + sz * 44 * 1.18, 1.5, 0, 49, { tag: 'pole' });
    }
  }

  // =========================================================================
  // 6. AMMAN INTERNATIONAL AIRPORT, GLASS TERMINAL, RUNWAY & VERTIPORTS
  // =========================================================================
  const airport = new THREE.Group();
  const rwLen = RUNWAY_X_END - RUNWAY_X_START;
  const rwCenterX = (RUNWAY_X_START + RUNWAY_X_END) * 0.5;

  const rwMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(rwLen, RUNWAY_WIDTH),
    new THREE.MeshStandardMaterial({ map: textures.runway, color: 0xffffff, roughness: 0.74, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  rwMesh.rotation.x = -Math.PI / 2;
  rwMesh.position.set(rwCenterX, 0.08, RUNWAY_Z);
  rwMesh.receiveShadow = true;
  airport.add(rwMesh);

  // Large concrete apron
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(310, 56),
    new THREE.MeshStandardMaterial({ color: 0x454b54, roughness: 0.88 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(rwCenterX - 10, 0.04, RUNWAY_Z + 44);
  apron.receiveShadow = true;
  airport.add(apron);

  // Modern Queen-Alia-inspired Curved Glass Terminal with Domed Roof Pods!
  const term = new THREE.Group();
  term.position.set(205, 0, RUNWAY_Z + 62);
  const termBase = new THREE.Mesh(new THREE.BoxGeometry(92, 11, 22), glassTowerMat);
  termBase.position.y = 5.5;
  term.add(termBase);
  for (let i = -3; i <= 3; i++) {
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 4.2, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xc9bca4, roughness: 0.55, metalness: 0.2 })
    );
    pod.position.set(i * 12, 13.0, 0);
    term.add(pod);
  }
  airport.add(term);

  // Air Traffic Control Tower
  const atc = new THREE.Group();
  atc.position.set(112, 0, RUNWAY_Z + 52);
  const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 34, 12), limestoneMat);
  atcShaft.position.y = 17;
  atcShaft.castShadow = true;
  atc.add(atcShaft);
  const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 4.4, 6.2, 14), glassTowerMat);
  atcCab.position.y = 36.5;
  atc.add(atcCab);
  const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.2, 1.2, 14), silverFinMat);
  atcRoof.position.y = 40.1;
  atc.add(atcRoof);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.4, 0.55), silverFinMat);
  radar.position.y = 42.2;
  atc.add(radar);
  airport.add(atc);

  // Twin curved hangars
  for (let h = 0; h < 2; h++) {
    const hRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 34, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd0d7df, roughness: 0.44, metalness: 0.52 })
    );
    hRoof.rotation.z = Math.PI / 2;
    hRoof.rotation.y = Math.PI / 2;
    hRoof.position.set(302 + h * 36, 0, RUNWAY_Z + 52);
    hRoof.castShadow = true;
    airport.add(hRoof);
  }

  // Static parked airliner at terminal apron
  const parkedJet = createPlayerPlaneMesh(textures.contactShadow, true);
  parkedJet.root.scale.setScalar(1.1);
  parkedJet.root.position.set(172, 0.08, RUNWAY_Z + 38);
  parkedJet.root.rotation.y = Math.PI * 0.85;
  parkedJet.gearGroup.visible = true;
  airport.add(parkedJet.root);

  // Glass passenger jet bridge connecting Queen Alia terminal to parked airliner
  const jetBridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 16), silverFinMat);
  jetBridge.position.set(178, 4.6, RUNWAY_Z + 48);
  jetBridge.rotation.y = 0.25;
  airport.add(jetBridge);

  // Dual illuminated Helipads / Vertiports + Parked Rescue Helicopter
  for (let p = 0; p < 2; p++) {
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 24),
      new THREE.MeshStandardMaterial({ map: textures.helipad, color: 0xffffff, roughness: 0.65 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(365 + p * 30, 0.1, RUNWAY_Z + 38);
    airport.add(pad);
  }
  const heli = new THREE.Group();
  heli.position.set(365, 1.3, RUNWAY_Z + 38);
  const hBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.8, 6, 10), new THREE.MeshStandardMaterial({ color: 0x1b4d85, roughness: 0.25, metalness: 0.4 }));
  hBody.rotation.x = Math.PI / 2;
  heli.add(hBody);
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 4.2), silverFinMat);
  hTail.position.set(0, 0.2, -3.4);
  heli.add(hTail);
  const hRotor = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 0.35), new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.6 }));
  hRotor.position.set(0, 1.45, 0);
  heli.add(hRotor);
  airport.add(heli);

  // Runway edge & threshold lights
  const rwEdgeMat = registerGlow(new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xffd26a, emissiveIntensity: 0.35 }), 0.35, 3.4);
  const rwThreshMat = registerGlow(new THREE.MeshStandardMaterial({ color: 0x7dff9b, emissive: 0x22e060, emissiveIntensity: 0.45 }), 0.45, 3.4);
  const lGeo = new THREE.SphereGeometry(0.4, 6, 6);
  for (let x = RUNWAY_X_START + 6; x <= RUNWAY_X_END - 6; x += 22) {
    for (const side of [-1, 1]) {
      const lm = new THREE.Mesh(lGeo, rwEdgeMat);
      lm.position.set(x, 0.48, RUNWAY_Z + side * (RUNWAY_WIDTH * 0.5 + 0.8));
      airport.add(lm);
    }
  }
  for (let z = RUNWAY_Z - 9; z <= RUNWAY_Z + 9; z += 4.5) {
    const lt = new THREE.Mesh(lGeo, rwThreshMat);
    lt.position.set(RUNWAY_X_START, 0.48, z);
    airport.add(lt);
  }

  scene.add(airport);
  // Solid airport terminal, ATC control tower, hangars & parked aircraft
  ammanCollisions.addBox(205, RUNWAY_Z + 62, 92, 22, 0, 16, 0, false, 'building'); // Terminal
  ammanCollisions.addCircle(112, RUNWAY_Z + 52, 7.6, 0, 43, { tag: 'skyscraper' }); // ATC Tower
  ammanCollisions.addBox(302, RUNWAY_Z + 52, 34, 28, 0, 15, 0, false, 'building'); // Hangar 1
  ammanCollisions.addBox(338, RUNWAY_Z + 52, 34, 28, 0, 15, 0, false, 'building'); // Hangar 2
  ammanCollisions.addCircle(172, RUNWAY_Z + 38, 10.5, 0, 6.5, { tag: 'aircraft' }); // Parked airliner
  ammanCollisions.addCircle(365, RUNWAY_Z + 38, 3.8, 0, 4.0, { tag: 'aircraft' }); // Parked rescue heli

  return {
    update: (time, dt, nightFactor) => {
      for (let i = 0; i < emissiveMats.length; i++) {
        const e = emissiveMats[i];
        e.mat.emissiveIntensity = e.day + (e.night - e.day) * nightFactor;
      }
      stadiumLight.intensity = nightFactor * 165;
      radar.rotation.y += dt * 1.9;

      const fPos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const factor = fx / 26;
        const wave = Math.sin(fx * 0.32 - time * 4.4) * 1.75 * factor + Math.cos(fx * 0.18 - time * 2.6) * 0.5 * factor;
        fPos.setZ(i, wave);
      }
      fPos.needsUpdate = true;
      flagGeo.computeVertexNormals();
    },
  };
}

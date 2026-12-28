import * as THREE from 'three';
import { ammanCollisions } from './collisions';
import { getRiverCenterZ, RIVER_HALF_WIDTH, WATER_LEVEL } from './terrain';
import { ProceduralTextures } from './textures';

export interface GlobalDistrictsHandles {
  root: THREE.Group;
  update: (time: number, dt: number, nightFactor: number) => void;
}

function createNeonBillboardTexture(
  bg: string,
  accentA: string,
  accentB: string,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.scale(2,2);

  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bg);
  g.addColorStop(1, accentA);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal energetic graphic stripes (NYC Times Square + Tokyo feel)
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.lineTo(i * 110 + 48, 0);
    ctx.lineTo(i * 110 - 30, 256);
    ctx.lineTo(i * 110 - 78, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = accentB;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Cairo", "Tajawal", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 105);

  ctx.fillStyle = accentB;
  ctx.font = 'bold 34px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(subtitle, 256, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVerticalTokyoSignTexture(
  bg: string,
  fg: string,
  chars: string[]
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.scale(2,2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 500);

  ctx.fillStyle = fg;
  ctx.font = '900 54px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = 440 / Math.max(1, chars.length);
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 62 + idx * step);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildGlobalDistricts(
  scene: THREE.Scene,
  textures: ProceduralTextures
): GlobalDistrictsHandles {
  const root = new THREE.Group();
  scene.add(root);

  const emissiveMats: { mat: THREE.MeshStandardMaterial; day: number; night: number; pulse?: number }[] = [];
  const regGlow = (mat: THREE.MeshStandardMaterial, day: number, night: number, pulse?: number) => {
    emissiveMats.push({ mat, day, night, pulse });
    return mat;
  };

  // Shared vivid NYC / Miami / Tokyo materials
  const pinkNeonMat = regGlow(
    new THREE.MeshStandardMaterial({ color: 0xff80c8, emissive: 0xff2b9e, emissiveIntensity: 0.75, roughness: 0.2 }),
    0.75,
    3.0,
    2.2
  );
  const cyanNeonMat = regGlow(
    new THREE.MeshStandardMaterial({ color: 0x8ef5ff, emissive: 0x00d9ff, emissiveIntensity: 0.75, roughness: 0.2 }),
    0.75,
    3.0,
    1.8
  );
  const goldNeonMat = regGlow(
    new THREE.MeshStandardMaterial({ color: 0xffe885, emissive: 0xffb703, emissiveIntensity: 0.65, roughness: 0.2 }),
    0.65,
    2.8,
    1.4
  );
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, roughness: 0.22, metalness: 0.85 });
  const limestoneLight = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.72 });

  // =========================================================================
  // 1. NEW YORK — MANHATTAN ART-DECO SPIRE & TIMES SQUARE NEON BILLBOARDS
  // =========================================================================
  const nycGroup = new THREE.Group();
  // Positioned cleanly in the open plaza south-east of Mosque / north of North Corniche (-210, -295)
  const empireX = -152;
  const empireZ = -322;
  const empireGlass = new THREE.MeshStandardMaterial({
    map: textures.glassTower,
    emissiveMap: textures.glassTowerEmissive,
    emissive: new THREE.Color(0xffe6b0),
    emissiveIntensity: 0,
    color: 0xe8dfd0,
    roughness: 0.22,
    metalness: 0.55,
  });
  regGlow(empireGlass, 0.0, 1.3);

  const empireTiers = [
    { w: 34, h: 36, d: 28, y: 18 },
    { w: 26, h: 48, d: 22, y: 60 },
    { w: 19, h: 42, d: 16, y: 105 },
    { w: 12, h: 24, d: 11, y: 138 },
  ];
  empireTiers.forEach((tr) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(tr.w, tr.h, tr.d), empireGlass);
    m.position.set(empireX, tr.y, empireZ);
    m.castShadow = true;
    nycGroup.add(m);
    const band = new THREE.Mesh(new THREE.BoxGeometry(tr.w + 0.8, 0.9, tr.d + 0.8), goldNeonMat);
    band.position.set(empireX, tr.y + tr.h * 0.5, empireZ);
    nycGroup.add(band);
  });
  const empireNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.8, 34, 10), steelMat);
  empireNeedle.position.set(empireX, 167, empireZ);
  nycGroup.add(empireNeedle);
  const needleTip = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), cyanNeonMat);
  needleTip.position.set(empireX, 184, empireZ);
  nycGroup.add(needleTip);
  ammanCollisions.addBox(empireX, empireZ, 34, 28, 0, 186, 0, false, 'skyscraper');

  // Times Square / Tokyo LED Digital Billboards flanking the North Corniche & Abdali skyline!
  const billboards = [
    {
      x: -102, y: 20, z: -120, w: 16, h: 8.5, rotY: 0.12,
      tex: createNeonBillboardTexture('#0d102b', '#e11d48', '#fde047', 'AMMAN NY', 'عمّان تايمز سكوير'),
    },
    {
      x: -178, y: 24, z: -124, w: 15, h: 8.0, rotY: -0.1,
      tex: createNeonBillboardTexture('#09203f', '#0ea5e9', '#ff70c8', 'MIAMI VIBES', 'كورنيش النهر الحديث'),
    },
    {
      x: 16, y: 20, z: -118, w: 15, h: 8.0, rotY: -0.08,
      tex: createNeonBillboardTexture('#2b0d38', '#ec4899', '#38bdf8', '東京 TOKYO', 'أضواء عمّان المستقبل'),
    },
    {
      x: -56, y: 22, z: -182, w: 18, h: 9.0, rotY: Math.PI * 0.5,
      tex: createNeonBillboardTexture('#111827', '#f59e0b', '#38bdf8', 'METRO 2040', 'مترو عمّان السريع'),
    },
  ];
  billboards.forEach((bb) => {
    const bMat = regGlow(
      new THREE.MeshStandardMaterial({
        map: bb.tex,
        emissiveMap: bb.tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        roughness: 0.25,
      }),
      0.72,
      1.65
    );
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bb.w + 0.9, bb.h + 0.9, 0.8), steelMat);
    frame.position.set(bb.x, bb.y, bb.z);
    frame.rotation.y = bb.rotY;
    nycGroup.add(frame);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(bb.w, bb.h), bMat);
    screen.position.set(bb.x, bb.y, bb.z);
    screen.rotation.y = bb.rotY;
    screen.translateZ(0.46);
    nycGroup.add(screen);

    const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(bb.w, bb.h), bMat);
    screenBack.position.set(bb.x, bb.y, bb.z);
    screenBack.rotation.y = bb.rotY + Math.PI;
    screenBack.translateZ(0.46);
    nycGroup.add(screenBack);

    // Steel mounting pylon grounding billboard safely beside sidewalk
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, bb.y - bb.h * 0.5, 8), steelMat);
    post.position.set(bb.x, (bb.y - bb.h * 0.5) * 0.5, bb.z);
    nycGroup.add(post);
    ammanCollisions.addCircle(bb.x, bb.z, 0.85, 0, bb.y, { tag: 'pole' });
  });
  root.add(nycGroup);

  // =========================================================================
  // 2. MIAMI — OCEAN DRIVE ART-DECO STRIP, SANDY COVE, LIFEGUARD TOWERS & YACHTS
  // =========================================================================
  const miamiGroup = new THREE.Group();
  const artDecoSpecs = [
    { x: -190, z: 108, w: 20, h: 19, d: 14, color: 0xffd1dc, neon: pinkNeonMat }, // pastel coral pink
    { x: -162, z: 108, w: 18, h: 24, d: 14, color: 0xb2f0ea, neon: cyanNeonMat }, // South Beach aqua mint
    { x: -112, z: 108, w: 22, h: 17, d: 14, color: 0xfff3d4, neon: goldNeonMat }, // sunlit ivory
    { x: -82, z: 108, w: 18, h: 22, d: 14, color: 0xd4e8ff, neon: cyanNeonMat },  // ocean blue deco
    { x: 24, z: 108, w: 20, h: 20, d: 14, color: 0xffd6e0, neon: pinkNeonMat },   // flamingo deco
    { x: 52, z: 108, w: 18, h: 25, d: 14, color: 0xc2f5e9, neon: cyanNeonMat },   // palm mint
  ];
  artDecoSpecs.forEach((ad) => {
    const adMat = new THREE.MeshStandardMaterial({ color: ad.color, roughness: 0.45, metalness: 0.08 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f3b54, roughness: 0.14, metalness: 0.72 });
    const g = new THREE.Group();
    g.position.set(ad.x, 0, ad.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(ad.w, ad.h, ad.d), adMat);
    body.position.y = ad.h * 0.5;
    body.castShadow = true;
    g.add(body);

    // Classic Miami stepped Art-Deco crown parapet + glowing vertical neon fins
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(ad.w * 0.58, 3.6, ad.d * 0.75), adMat);
    parapet.position.y = ad.h + 1.8;
    g.add(parapet);

    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, ad.h + 2.4, 0.6), ad.neon);
      fin.position.set(side * (ad.w * 0.46), ad.h * 0.5 + 0.8, -ad.d * 0.51);
      g.add(fin);
    }
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(ad.w + 0.6, 0.48, ad.d + 0.6), ad.neon);
    roofTrim.position.y = ad.h + 0.1;
    g.add(roofTrim);

    // Rounded horizontal eyebrow balconies facing the river
    for (let fl = 4; fl < ad.h - 2; fl += 4.2) {
      const balc = new THREE.Mesh(new THREE.BoxGeometry(ad.w - 1.5, 0.45, 2.2), limestoneLight);
      balc.position.set(0, fl, -ad.d * 0.5 - 0.8);
      g.add(balc);
      const win = new THREE.Mesh(new THREE.BoxGeometry(ad.w - 3.2, 2.5, 0.25), glassMat);
      win.position.set(0, fl + 1.4, -ad.d * 0.5 - 0.08);
      g.add(win);
    }

    miamiGroup.add(g);
    ammanCollisions.addBox(ad.x, ad.z, ad.w, ad.d, 0, ad.h + 4, 0, false, 'building');
  });

  // Miami Sandy South-Beach Riverfront Cove + Pastel Lifeguard Watchtowers + Beach Umbrellas!
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xf2dfc0, roughness: 0.94 });
  const beachPatch = new THREE.Mesh(new THREE.BoxGeometry(118, 0.28, 12.5), sandMat);
  const bCx = 102;
  const bCz = getRiverCenterZ(bCx) + RIVER_HALF_WIDTH + 6.4;
  beachPatch.position.set(bCx, 0.14, bCz);
  beachPatch.receiveShadow = true;
  miamiGroup.add(beachPatch);

  // Two colorful iconic Miami South Beach lifeguard watchtowers
  const lgColors = [0xff6fa8, 0x26c6da];
  lgColors.forEach((hex, idx) => {
    const lx = 72 + idx * 58;
    const lz = getRiverCenterZ(lx) + RIVER_HALF_WIDTH + 6.2;
    const lg = new THREE.Group();
    lg.position.set(lx, 0.28, lz);
    const lMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 6), whiteMat);
        leg.position.set(sx, 1.9, sz);
        lg.add(leg);
      }
    }
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.4), lMat);
    booth.position.y = 5.0;
    lg.add(booth);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.6, 4), whiteMat);
    roof.position.y = 7.2;
    roof.rotation.y = Math.PI / 4;
    lg.add(roof);
    miamiGroup.add(lg);
    ammanCollisions.addBox(lx, lz, 3.6, 3.6, 0, 8, 0, false, 'landmark');
  });

  // Luxury White Miami Super-Yachts moored gently along the riverfront marina!
  const yachtHullMat = new THREE.MeshPhysicalMaterial({ color: 0xfafcff, roughness: 0.18, metalness: 0.15, clearcoat: 0.9 });
  const yachtGlassMat = new THREE.MeshStandardMaterial({ color: 0x0b2540, roughness: 0.08, metalness: 0.88 });
  const yachts: THREE.Group[] = [];
  [-115, 62, 145].forEach((yx, i) => {
    const yg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(15.5, 2.1, 4.6), yachtHullMat);
    hull.position.y = 0.7;
    yg.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(3.2, 5.2, 4), yachtHullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.scale.set(0.45, 1, 1);
    bow.position.set(10.0, 0.7, 0);
    yg.add(bow);
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.9, 3.6), yachtHullMat);
    deck1.position.set(-1.2, 2.6, 0);
    yg.add(deck1);
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 3.74), yachtGlassMat);
    win1.position.set(-1.0, 2.7, 0);
    yg.add(win1);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 2.8), yachtHullMat);
    deck2.position.set(-2.0, 4.2, 0);
    yg.add(deck2);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.2, 4.72), i % 2 === 0 ? cyanNeonMat : pinkNeonMat);
    trim.position.y = 1.5;
    yg.add(trim);
    const yz = getRiverCenterZ(yx) + (i % 2 === 0 ? 11.5 : -11.5);
    yg.position.set(yx, WATER_LEVEL + 0.15, yz);
    miamiGroup.add(yg);
    yachts.push(yg);
  });
  root.add(miamiGroup);

  // =========================================================================
  // 3. JAPAN — TOKYO VERTICAL NEON, KYOTO PAGODA, TORII GATE & SAKURA BLOSSOMS!
  // =========================================================================
  const japanGroup = new THREE.Group();

  // Iconic Tokyo Vertical Neon Kanban Signs mounted right on skyline corners
  const kanbanDefs = [
    { x: -162, y: 38, z: -128, tex: createVerticalTokyoSignTexture('#1b062e', '#ff4ecd', ['東', '京', ' عمّان', '2040']) },
    { x: -126, y: 32, z: -128, tex: createVerticalTokyoSignTexture('#041c2c', '#00f0ff', ['メ', 'ト', 'ロ', '快']) },
    { x: -84, y: 28, z: -128, tex: createVerticalTokyoSignTexture('#2b1502', '#ffb703', ['渋', '谷', '空', '街']) },
  ];
  kanbanDefs.forEach((kb) => {
    const kMat = regGlow(
      new THREE.MeshStandardMaterial({
        map: kb.tex,
        emissiveMap: kb.tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        roughness: 0.22,
      }),
      0.85,
      2.1
    );
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.5, 0.7), kMat);
    box.position.set(kb.x, kb.y, kb.z);
    japanGroup.add(box);
  });

  // Traditional Kyoto Zen Garden Park on North Riverbank (between Mosque & Corniche: x = 72..140, z = -38..-28)
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.42 });
  const pagodaRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e2b38, roughness: 0.55, metalness: 0.28 });
  const lanternMat = regGlow(
    new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: 0xff6b35, emissiveIntensity: 0.85 }),
    0.85,
    2.6
  );

  // Classic 5-tier Illuminated Japanese Pagoda at (142, 0, -40)
  const pagX = 142;
  const pagZ = -34;
  const pagoda = new THREE.Group();
  pagoda.position.set(pagX, 0.2, pagZ);
  for (let tier = 0; tier < 5; tier++) {
    const s = 1 - tier * 0.13;
    const baseY = tier * 4.4;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(7.6 * s, 3.3, 7.6 * s), tier % 2 === 0 ? limestoneLight : vermilionMat);
    walls.position.y = baseY + 1.65;
    walls.castShadow = true;
    pagoda.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2 * s, 2.0, 4), pagodaRoofMat);
    roof.position.y = baseY + 3.85;
    roof.rotation.y = Math.PI / 4;
    pagoda.add(roof);

    // Warm hanging corner lanterns on each pagoda tier
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), lanternMat);
        lan.position.set(sx * 4.1 * s, baseY + 2.75, sz * 4.1 * s);
        pagoda.add(lan);
      }
    }
  }
  const pSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 5.5, 6), goldNeonMat);
  pSpire.position.y = 24.5;
  pagoda.add(pSpire);
  japanGroup.add(pagoda);
  ammanCollisions.addBox(pagX, pagZ, 8.2, 8.2, 0, 27, 0, false, 'landmark');

  // Grand Vermilion Torii Gate framing the Japanese Garden entrance at (106, 0, -34)
  const torii = new THREE.Group();
  torii.position.set(106, 0.2, -34);
  for (const sx of [-3.6, 3.6]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 8.8, 10), vermilionMat);
    pillar.position.set(sx, 4.4, 0);
    pillar.castShadow = true;
    torii.add(pillar);
    ammanCollisions.addCircle(106 + sx, -34, 0.6, 0, 9, { tag: 'pole' });
  }
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.95, 1.3), vermilionMat);
  kasagi.position.y = 8.9;
  torii.add(kasagi);
  const kasagiTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.35, 1.5), pagodaRoofMat);
  kasagiTop.position.y = 9.45;
  torii.add(kasagiTop);
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.62, 0.72), vermilionMat);
  nuki.position.y = 6.9;
  torii.add(nuki);
  japanGroup.add(torii);

  // Lush Blooming Pink Japanese Sakura Cherry Blossom Trees lining the Corniche & Zen Garden!
  const sakuraCoords: { x: number; z: number; s: number }[] = [
    { x: 96, z: -26, s: 1.15 },
    { x: 118, z: -26, s: 1.08 },
    { x: 132, z: -42, s: 1.12 },
    { x: 156, z: -30, s: 1.18 },
    { x: -165, z: -48, s: 1.1 },
    { x: -110, z: -48, s: 1.05 },
    { x: -55, z: -48, s: 1.12 },
    { x: -12, z: -32, s: 1.0 },
    { x: 24, z: -34, s: 1.12 },
    { x: 64, z: -36, s: 1.1 },
    { x: -182, z: 48, s: 1.12 },
    { x: -124, z: 48, s: 1.18 },
    { x: -72, z: 48, s: 1.06 },
    { x: 42, z: 48, s: 1.12 },
    { x: 175, z: -38, s: 1.1 },
    { x: -215, z: -50, s: 1.08 },
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3828, roughness: 0.94 });
  const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xdeb0ba, roughness: 0.9, envMapIntensity: 0.2 });
  const sakuraDeepMat = new THREE.MeshStandardMaterial({ color: 0xc28796, roughness: 0.92, envMapIntensity: 0.2 });
  const sTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.36, 3.8, 7), trunkMat, sakuraCoords.length);
  const sCrownA = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 1), sakuraMat, sakuraCoords.length);
  const sCrownB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.65, 1), sakuraDeepMat, sakuraCoords.length);
  const sCrownC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.5, 1), sakuraMat, sakuraCoords.length);
  const dummy = new THREE.Object3D();

  sakuraCoords.forEach((sc, i) => {
    const zPos = Math.abs(sc.z) > 40 ? getRiverCenterZ(sc.x) + Math.sign(sc.z) * (RIVER_HALF_WIDTH + 9.2) : sc.z;
    dummy.position.set(sc.x, 1.9 * sc.s, zPos);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(sc.s);
    dummy.updateMatrix();
    sTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sc.x, 4.7 * sc.s, zPos);
    dummy.scale.set(sc.s * 1.25, sc.s * 0.72, sc.s * 1.1);
    dummy.updateMatrix();
    sCrownA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sc.x + 1.5 * sc.s, 4.5 * sc.s, zPos - 0.85 * sc.s);
    dummy.scale.set(sc.s * 1.1, sc.s * 0.65, sc.s * 0.98);
    dummy.updateMatrix();
    sCrownB.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sc.x - 1.35 * sc.s, 4.9 * sc.s, zPos + 0.9 * sc.s);
    dummy.scale.set(sc.s * 1.05, sc.s * 0.68, sc.s * 0.95);
    dummy.updateMatrix();
    sCrownC.setMatrixAt(i, dummy.matrix);

    ammanCollisions.addCircle(sc.x, zPos, 0.55 * sc.s, 0, 6.2 * sc.s, { tag: 'tree' });
  });
  japanGroup.add(sTrunkInst, sCrownA, sCrownB, sCrownC);
  root.add(japanGroup);

  return {
    root,
    update: (time, _dt, nightFactor) => {
      for (let i = 0; i < emissiveMats.length; i++) {
        const e = emissiveMats[i];
        const pulse = e.pulse ? 0.86 + Math.sin(time * e.pulse) * 0.14 : 1;
        e.mat.emissiveIntensity = (e.day + (e.night - e.day) * nightFactor) * pulse;
      }
      for (let i = 0; i < yachts.length; i++) {
        yachts[i].position.y = WATER_LEVEL + 0.15 + Math.sin(time * 1.8 + i * 2.1) * 0.14;
        yachts[i].rotation.z = Math.sin(time * 1.3 + i) * 0.025;
      }
    },
  };
}

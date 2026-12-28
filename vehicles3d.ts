import * as THREE from 'three';
import { CarColorId } from './types';

export const CAR_COLORS: Record<CarColorId, { hex: number; labelAr: string; swatch: string; isTaxi?: boolean }> = {
  orange: { hex: 0xe66b15, labelAr: 'برتقالي', swatch: '#e66b15' },
  pearl: { hex: 0xf4f5f7, labelAr: 'أبيض لؤلؤي', swatch: '#f4f5f7' },
  taxi: { hex: 0xf2b705, labelAr: 'تاكسي عمّان', swatch: '#f2b705', isTaxi: true },
  crimson: { hex: 0xc2252c, labelAr: 'أحمر ملكي', swatch: '#c2252c' },
  obsidian: { hex: 0x1e242d, labelAr: 'أسود ليلي', swatch: '#1e242d' },
};

export interface PlayerCarMesh {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  taxiSign: THREE.Mesh;
  headlightBeam: THREE.SpotLight;
  setColor: (id: CarColorId) => void;
}

export function createPlayerCarMesh(shadowTex: THREE.Texture): PlayerCarMesh {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: CAR_COLORS.pearl.hex,
    roughness: 0.16,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const cabinGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1722,
    roughness: 0.06,
    metalness: 0.9,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x13161b, roughness: 0.42, metalness: 0.48 });
  const glossBlackMat = new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, roughness: 0.12, metalness: 0.65, clearcoat: 1.0 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.14, metalness: 0.96 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xeef7ff,
    emissiveIntensity: 0.85,
    roughness: 0.12,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd91924,
    emissive: 0xff1e2d,
    emissiveIntensity: 0.95,
    roughness: 0.15,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    emissive: 0xddeeff,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });

  // Real crisp Jordanian license plate CanvasTexture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 256;
  pCanvas.height = 64;
  const pctx = pCanvas.getContext('2d')!;
  pctx.fillStyle = '#f8f8f5';
  pctx.fillRect(0, 0, 256, 64);
  pctx.strokeStyle = '#14171c';
  pctx.lineWidth = 6;
  pctx.strokeRect(3, 3, 250, 58);
  pctx.fillStyle = '#1a7a3e';
  pctx.fillRect(6, 6, 40, 52);
  pctx.fillStyle = '#ffffff';
  pctx.font = 'bold 14px sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('JOR', 26, 30);
  pctx.fillText('الأردن', 26, 50);
  pctx.fillStyle = '#111419';
  pctx.font = 'bold 34px monospace';
  pctx.fillText('10-48215', 148, 43);
  const plateTex = new THREE.CanvasTexture(pCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.32, metalness: 0.12 });

  // Sculpted fastback sports sedan side silhouette extruded cleanly with beveled edges!
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.22, 0.34);
  sideShape.lineTo(2.18, 0.34);
  sideShape.quadraticCurveTo(2.36, 0.42, 2.34, 0.68);
  sideShape.quadraticCurveTo(2.26, 0.86, 1.98, 0.90);
  sideShape.lineTo(0.82, 1.00);
  sideShape.quadraticCurveTo(0.32, 1.44, -0.32, 1.46);
  sideShape.quadraticCurveTo(-1.05, 1.43, -1.56, 1.04);
  sideShape.lineTo(-2.06, 0.98);
  sideShape.quadraticCurveTo(-2.28, 0.92, -2.28, 0.66);
  sideShape.lineTo(-2.22, 0.34);

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 14,
  });
  // Rotate so shape +X maps to local +Z (car forward) and extrude centers on X=0
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyTilt.add(bodyMesh);

  // Dark gloss-black aerodynamic lower skirt & side rocker blades
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.11, 4.46), glossBlackMat);
  skirt.position.set(0, 0.30, 0);
  bodyTilt.add(skirt);

  // Flush sculpted panoramic greenhouse (tinted windshield + rear fastback glass + side glass!)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.46, 1.03);
  glassShape.lineTo(0.76, 1.01);
  glassShape.quadraticCurveTo(0.28, 1.38, -0.32, 1.40);
  glassShape.quadraticCurveTo(-0.98, 1.37, -1.46, 1.03);
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 12,
  });
  glassGeo.translate(0, 0, -0.78);
  glassGeo.rotateY(-Math.PI / 2);
  const glassMesh = new THREE.Mesh(glassGeo, cabinGlassMat);
  bodyTilt.add(glassMesh);

  // Sleek painted panoramic roof strip + shark-fin antenna
  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 1.18), glossBlackMat);
  roofStrip.position.set(0, 1.45, -0.3);
  bodyTilt.add(roofStrip);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), glossBlackMat);
  fin.scale.set(0.55, 1, 2.2);
  fin.position.set(0, 1.52, -0.78);
  bodyTilt.add(fin);

  // Sculpted subtle wheel arch flare brows
  const archGeo = new THREE.TorusGeometry(0.45, 0.06, 6, 12, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const wz of [1.38, -1.35]) {
      const arch = new THREE.Mesh(archGeo, paintMat);
      arch.position.set(side * 0.94, 0.39, wz);
      bodyTilt.add(arch);
    }
  }

  // Optional iconic Amman Taxi roof sign (hidden unless 'taxi' color)
  const taxiSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.22, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xfffae0,
      emissive: 0xffd24c,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    })
  );
  taxiSign.position.set(0, 1.59, -0.18);
  taxiSign.visible = false;
  bodyTilt.add(taxiSign);

  // Sleek ducktail carbon lip spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.055, 0.18), glossBlackMat);
  spoiler.position.set(0, 1.06, -2.18);
  spoiler.rotation.x = -0.25;
  bodyTilt.add(spoiler);

  // Smoked full-width modern LED lightbar taillight housing (NO giant flat red boxes!)
  const lightHousing = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.13, 0.1), glossBlackMat);
  lightHousing.position.set(0, 0.82, -2.35);
  bodyTilt.add(lightHousing);

  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.045, 0.06), taillightMat);
  ledBar.position.set(0, 0.82, -2.39);
  bodyTilt.add(ledBar);

  // Recessed illuminated Arabic Jordanian license plate pocket
  const platePocket = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.23, 0.07), glossBlackMat);
  platePocket.position.set(0, 0.56, -2.35);
  bodyTilt.add(platePocket);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.03), plateMat);
  plate.position.set(0, 0.56, -2.40);
  bodyTilt.add(plate);

  // Aggressive sculpted rear diffuser with 4 aero fins + QUAD chrome exhaust tips!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.20, 0.16), trimMat);
  diffuser.position.set(0, 0.34, -2.32);
  bodyTilt.add(diffuser);
  for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
    const finAero = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.14), glossBlackMat);
    finAero.position.set(fx, 0.34, -2.41);
    bodyTilt.add(finAero);
  }

  const exhaustGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.22, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const exX of [-0.66, -0.52, 0.52, 0.66]) {
    const ex = new THREE.Mesh(exhaustGeo, chromeMat);
    ex.position.set(exX, 0.32, -2.42);
    bodyTilt.add(ex);
  }

  // Front sculpted honeycomb grille & chrome surround
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.26, 0.1), glossBlackMat);
  grille.position.set(0, 0.54, 2.41);
  bodyTilt.add(grille);

  for (const side of [-1, 1]) {
    // Sleek painted mirrors with chrome stem
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.16), paintMat);
    mirror.position.set(side * 1.03, 1.00, 0.56);
    bodyTilt.add(mirror);

    // Slim Matrix LED DRL Headlights
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.1), headlightMat);
    hl.position.set(side * 0.68, 0.72, 2.41);
    bodyTilt.add(hl);

    // Signature sculpted tail light blade accents + crisp white reverse strip
    const tlBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.07), taillightMat);
    tlBlade.position.set(side * 0.69, 0.82, -2.39);
    bodyTilt.add(tlBlade);

    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.05), reverseLightMat);
    rev.position.set(side * 0.55, 0.77, -2.40);
    bodyTilt.add(rev);
  }

  // Headlight spotlight (illuminates road at night)
  const headlightBeam = new THREE.SpotLight(0xfff6e0, 0, 56, Math.PI * 0.3, 0.55, 1.35);
  headlightBeam.position.set(0, 0.85, 2.2);
  headlightBeam.target.position.set(0, 0.18, 24);
  bodyTilt.add(headlightBeam);
  bodyTilt.add(headlightBeam.target);

  // 4 detailed sports wheels with 5-spoke metallic alloy rims & ventilated dark brake discs!
  const tireGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.29, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12);
  discGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.31, 0.44, 0.055);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.88 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x444b54, roughness: 0.4, metalness: 0.78 });

  const makeWheel = () => {
    const w = new THREE.Mesh(tireGeo, tireMat);
    const disc = new THREE.Mesh(discGeo, discMat);
    w.add(disc);
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeGeo, chromeMat);
      sp.rotation.x = (s / 5) * Math.PI;
      w.add(sp);
    }
    w.castShadow = true;
    return w;
  };

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(0.94, 0.38, 1.38);
  const wFL = makeWheel();
  frontLeftPivot.add(wFL);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(-0.94, 0.38, 1.38);
  const wFR = makeWheel();
  frontRightPivot.add(wFR);
  root.add(frontRightPivot);

  const wRL = makeWheel();
  wRL.position.set(0.94, 0.38, -1.35);
  root.add(wRL);

  const wRR = makeWheel();
  wRR.position.set(-0.94, 0.38, -1.35);
  root.add(wRR);

  // Soft contact shadow disc grounded beneath car
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 5.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    root,
    bodyTilt,
    frontLeftPivot,
    frontRightPivot,
    wheels: [wFL, wFR, wRL, wRR],
    headlightMat,
    taillightMat,
    paintMat,
    taxiSign,
    headlightBeam,
    setColor: (id) => {
      const spec = CAR_COLORS[id];
      paintMat.color.setHex(spec.hex);
      taxiSign.visible = Boolean(spec.isTaxi);
    },
  };
}

export interface PlayerPlaneMesh {
  root: THREE.Group;
  gearGroup: THREE.Group;
  afterburnerMat: THREE.MeshStandardMaterial;
  strobeMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
}

export function createPlayerPlaneMesh(shadowTex: THREE.Texture, isAmbient = false): PlayerPlaneMesh {
  const root = new THREE.Group();

  // Sleek Royal-inspired dark charcoal/ivory & crimson-gold jet livery (faces +Z)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isAmbient ? 0xf2f4f7 : 0xf6f6f4,
    roughness: 0.24,
    metalness: 0.32,
    clearcoat: 0.85,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x9e1b24, roughness: 0.3, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.25, metalness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.45, metalness: 0.65 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x11202e, roughness: 0.08, metalness: 0.92 });
  const afterburnerMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff7b24,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  });

  // Main fuselage cylinder + tapered nose cone + tail cone
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 9.2, 16), bodyMat);
  fuse.rotation.x = Math.PI / 2;
  fuse.position.set(0, 1.6, 0.2);
  fuse.castShadow = !isAmbient;
  root.add(fuse);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 16), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.6, 6.4);
  root.add(nose);

  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.8, 16), crimsonMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, 1.6, -6.3);
  root.add(tailCone);

  // Gold & crimson cheatline stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 9.0), goldMat);
  stripe.position.set(0, 1.5, 0.2);
  root.add(stripe);

  // Tinted cockpit canopy
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.86, 14, 10), canopyMat);
  cockpit.scale.set(0.92, 0.68, 2.2);
  cockpit.position.set(0, 2.25, 3.8);
  root.add(cockpit);

  // Swept main wings + upward winglets
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 2.4), bodyMat);
    wing.position.set(side * 3.8, 1.25, -0.3);
    wing.rotation.y = side * 0.26;
    wing.rotation.z = side * 0.05;
    wing.castShadow = !isAmbient;
    root.add(wing);

    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 1.1), crimsonMat);
    winglet.position.set(side * 7.05, 1.9, -1.2);
    winglet.rotation.z = -side * 0.22;
    root.add(winglet);

    // Wingtip strobe & nav light
    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: side === 1 ? 0xff2b2b : 0x22ff66 })
    );
    nav.position.set(side * 7.15, 1.5, -0.9);
    root.add(nav);

    // Twin rear-mounted jet engine nacelles
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 2.5, 12), darkMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(side * 1.48, 1.95, -4.1);
    root.add(eng);

    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.38, 10), afterburnerMat);
    glow.rotation.y = Math.PI;
    glow.position.set(side * 1.48, 1.95, -5.38);
    root.add(glow);
  }

  // Vertical tail fin & horizontal T-tail stabilizers
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 2.6), crimsonMat);
  vFin.position.set(0, 3.4, -5.6);
  vFin.rotation.x = -0.32;
  root.add(vFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 1.25), bodyMat);
  hStab.position.set(0, 4.75, -6.2);
  root.add(hStab);

  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), strobeMat);
  strobe.position.set(0, 5.0, -6.6);
  root.add(strobe);

  // Retractable landing gear
  const gearGroup = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const strutGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6);
  const gearCoords: [number, number][] = [
    [0, 4.2],
    [-1.8, -0.6],
    [1.8, -0.6],
  ];
  gearCoords.forEach(([gx, gz]) => {
    const s = new THREE.Mesh(strutGeo, darkMat);
    s.position.set(gx, 0.72, gz);
    gearGroup.add(s);
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(gx, 0.28, gz);
    gearGroup.add(w);
  });
  root.add(gearGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.48 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  root.add(shadow);

  if (isAmbient) {
    gearGroup.visible = false;
    shadow.visible = false;
    root.scale.setScalar(1.35);
  }

  return { root, gearGroup, afterburnerMat, strobeMat, shadow };
}

export interface PlayerHelicopterMesh {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  strobeMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
}

export function createPlayerHelicopterMesh(
  shadowTex: THREE.Texture,
  bodyHex = 0x1a5696,
  isAmbient = false
): PlayerHelicopterMesh {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.28, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2030, roughness: 0.08, metalness: 0.92 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.45, metalness: 0.78 });
  const strobeMat = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2424, emissiveIntensity: 0.4 });

  // Fuselage pod facing +Z
  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.8, 8, 12), hullMat);
  pod.rotation.x = Math.PI / 2;
  pod.scale.set(1.02, 1.0, 0.95);
  pod.position.set(0, 1.75, 0.35);
  pod.castShadow = !isAmbient;
  tiltGroup.add(pod);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), glassMat);
  cockpit.scale.set(0.96, 0.78, 1.25);
  cockpit.position.set(0, 1.85, 1.45);
  tiltGroup.add(cockpit);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 3.1), stripeMat);
  stripe.position.set(0, 1.65, 0.15);
  tiltGroup.add(stripe);

  // Tail boom + horizontal stabilizer + vertical fin
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 5.2, 8), hullMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 1.92, -3.5);
  tiltGroup.add(boom);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.75, 1.15), stripeMat);
  vFin.position.set(0, 2.45, -5.85);
  vFin.rotation.x = -0.25;
  tiltGroup.add(vFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.55), metalMat);
  hStab.position.set(0, 1.95, -5.4);
  tiltGroup.add(hStab);

  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), strobeMat);
  strobe.position.set(0, 3.4, -6.05);
  tiltGroup.add(strobe);

  // Landing skids
  for (const side of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 6), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(side * 1.1, 0.25, 0.35);
    tiltGroup.add(skid);
    for (const sz of [-0.7, 1.35]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 6), metalMat);
      strut.position.set(side * 0.9, 0.85, sz);
      strut.rotation.z = side * 0.32;
      tiltGroup.add(strut);
    }
  }

  // Mast & Spinning 4-blade Main Rotor
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.85, 8), metalMat);
  mast.position.set(0, 3.0, 0.15);
  tiltGroup.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.42, 0.15);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 5.2), metalMat);
    const a = (b / 4) * Math.PI * 2;
    blade.position.set(Math.sin(a) * 2.55, 0, Math.cos(a) * 2.55);
    blade.rotation.y = a;
    mainRotor.add(blade);
  }
  tiltGroup.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.22, 2.35, -5.95);
  for (let b = 0; b < 2; b++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.14), stripeMat);
    tBlade.rotation.x = b * Math.PI * 0.5;
    tailRotor.add(tBlade);
  }
  tiltGroup.add(tailRotor);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 10.5),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  root.add(shadow);

  if (isAmbient) {
    shadow.visible = false;
    root.scale.setScalar(1.25);
  }

  return { root, tiltGroup, mainRotor, tailRotor, strobeMat, shadow };
}

import * as THREE from 'three';

export interface ProceduralTextures {
  limestoneFacade: THREE.CanvasTexture;
  limestoneEmissive: THREE.CanvasTexture;
  limestoneBump: THREE.CanvasTexture;
  limestoneRoughness: THREE.CanvasTexture;
  glassTower: THREE.CanvasTexture;
  glassTowerEmissive: THREE.CanvasTexture;
  greenTower: THREE.CanvasTexture;
  roadAsphalt: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  concreteFacade: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  cliffRock: THREE.CanvasTexture;
  cliffBump: THREE.CanvasTexture;
  cornicheTile: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  streetSign: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  pitch: THREE.CanvasTexture;
  mosqueDome: THREE.CanvasTexture;
  jordanFlag: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  terrainGrain: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function setupTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. High-detail 512px authentic carved Amman limestone (حجر معان / عجلون) with varied ashlar courses, deep mortar, lintels, balcony railings & weathering
  const [lsC, ls] = makeCanvas(512, 512);
  const [lseC, lse] = makeCanvas(512, 512);
  const [lsbC, lsb] = makeCanvas(512, 512);
  const [lsrC, lsr] = makeCanvas(512, 512);

  ls.fillStyle = '#ddd1bb';
  ls.fillRect(0, 0, 512, 512);
  lse.fillStyle = '#000000';
  lse.fillRect(0, 0, 512, 512);
  lsb.fillStyle = '#b8b8b8';
  lsb.fillRect(0, 0, 512, 512);
  lsr.fillStyle = '#e8e8e8'; // chalky matte limestone default
  lsr.fillRect(0, 0, 512, 512);

  // Individual coursed ashlar limestone blocks with warm honey/ivory tonal shifts & chiselled edge bevels
  const courseH = 24;
  for (let row = 0; row < Math.ceil(512 / courseH); row++) {
    const y = row * courseH;
    const h = Math.min(courseH, 512 - y);
    const offset = (row % 2) * 34 + ((row * 13) % 14);
    for (let bx = -64; bx < 540; bx += 68) {
      const bw = 64 + ((row * 7 + bx) % 11);
      const hash = Math.abs(Math.sin(row * 19.7 + bx * 0.13) * 43758.5453) % 1;
      const base = 206 + Math.floor(hash * 28);
      const warm = Math.floor(hash * 8);
      ls.fillStyle = `rgb(${base + warm}, ${base - 4 + Math.floor(warm * 0.5)}, ${base - 19})`;
      ls.fillRect(bx + offset + 2, y + 2, bw - 3, h - 3);

      // Upper sunlight bevel on dressed limestone face
      ls.fillStyle = 'rgba(255, 252, 244, 0.34)';
      ls.fillRect(bx + offset + 2, y + 2, bw - 3, 2);
      // Lower shadow chamfer + recessed mortar joint (كحلة)
      ls.fillStyle = 'rgba(84, 70, 54, 0.38)';
      ls.fillRect(bx + offset + 2, y + h - 2, bw - 3, 2);
      ls.fillRect(bx + offset + bw - 1, y, 2, h);

      // Corresponding high-contrast bump block relief
      const bVal = 172 + Math.floor(hash * 46);
      lsb.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      lsb.fillRect(bx + offset + 2, y + 2, bw - 3, h - 3);
      lsb.fillStyle = '#484848';
      lsb.fillRect(bx + offset, y + h - 2, bw, 2);
      lsb.fillRect(bx + offset + bw - 2, y, 2, h);

      // Subtle roughness variation per stone block
      const rVal = 216 + Math.floor(hash * 30);
      lsr.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      lsr.fillRect(bx + offset + 2, y + 2, bw - 3, h - 3);
    }
  }

  // Architectural floor belt-courses (زنار حجري), recessed windows, carved lintels & wrought-iron balconies
  for (let f = 0; f < 4; f++) {
    const fy = f * 128;
    // Projecting carved cornice / string course band between floors
    ls.fillStyle = '#efe6d6';
    ls.fillRect(0, fy, 512, 8);
    ls.fillStyle = 'rgba(72, 60, 44, 0.38)';
    ls.fillRect(0, fy + 8, 512, 6);
    lsb.fillStyle = '#ececec';
    lsb.fillRect(0, fy, 512, 8);
    lsb.fillStyle = '#505050';
    lsb.fillRect(0, fy + 8, 512, 5);

    const wy = fy + 34;
    for (let c = 0; c < 4; c++) {
      const wx = c * 128 + 24;
      const ww = 80;
      const wh = 64;

      // Soft ambient occlusion & subtle rainwater drip under window sill
      const drip = ls.createLinearGradient(0, wy + wh + 6, 0, wy + wh + 28);
      drip.addColorStop(0, 'rgba(76, 66, 52, 0.30)');
      drip.addColorStop(1, 'rgba(76, 66, 52, 0)');
      ls.fillStyle = drip;
      ls.fillRect(wx - 4, wy + wh + 6, ww + 8, 22);

      // Dressed limestone window surround frame & projecting lintel + sill
      ls.fillStyle = '#ebe1d0';
      ls.fillRect(wx - 8, wy - 9, ww + 16, 10); // lintel
      ls.fillRect(wx - 6, wy - 2, 7, wh + 4); // left jamb
      ls.fillRect(wx + ww - 1, wy - 2, 7, wh + 4); // right jamb
      ls.fillRect(wx - 9, wy + wh, ww + 18, 9); // sill
      ls.fillStyle = 'rgba(78, 66, 50, 0.32)';
      ls.fillRect(wx - 8, wy + wh + 8, ww + 16, 3);
      lsb.fillStyle = '#f2f2f2';
      lsb.fillRect(wx - 8, wy - 9, ww + 16, 10);
      lsb.fillRect(wx - 9, wy + wh, ww + 18, 9);

      // Subtle arched keystone relief on top center of lintel
      ls.fillStyle = '#f5ede0';
      ls.fillRect(wx + ww * 0.5 - 7, wy - 13, 14, 14);
      lsb.fillStyle = '#ffffff';
      lsb.fillRect(wx + ww * 0.5 - 7, wy - 13, 14, 14);

      // Deep recessed window glass with realistic sky reflection gradient
      const lit = (f * 7 + c * 11 + f * c) % 5 < 2;
      ls.fillStyle = '#182432';
      ls.fillRect(wx, wy, ww, wh);
      const grad = ls.createLinearGradient(wx, wy, wx, wy + wh);
      grad.addColorStop(0, 'rgba(140, 186, 224, 0.48)');
      grad.addColorStop(0.45, 'rgba(38, 62, 86, 0.72)');
      grad.addColorStop(1, 'rgba(16, 24, 34, 0.94)');
      ls.fillStyle = grad;
      ls.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

      // Warm interior curtains on subtle alternating windows
      if (!lit && (f + c) % 3 === 0) {
        ls.fillStyle = 'rgba(220, 206, 182, 0.20)';
        ls.fillRect(wx + 4, wy + 4, 18, wh - 8);
        ls.fillRect(wx + ww - 22, wy + 4, 18, wh - 8);
      }

      // Crisp aluminum/wood mullions
      ls.fillStyle = '#cfc5b2';
      ls.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      ls.fillRect(wx, wy + wh * 0.48, ww, 3);

      // Low wrought-iron Juliet balcony rail on lower half of windows
      if ((f + c) % 2 === 0 && f < 3) {
        ls.fillStyle = 'rgba(30, 34, 40, 0.85)';
        ls.fillRect(wx - 2, wy + wh - 20, ww + 4, 3);
        for (let gx = wx + 4; gx < wx + ww - 2; gx += 9) {
          ls.fillRect(gx, wy + wh - 20, 2, 20);
        }
      }

      if (lit) {
        lse.fillStyle = (f + c) % 2 === 0 ? '#ffd082' : '#ffe8be';
        lse.fillRect(wx + 5, wy + 5, ww * 0.5 - 7, wh - 10);
        lse.fillRect(wx + ww * 0.5 + 2, wy + 5, ww * 0.5 - 7, wh - 10);
      }

      lsb.fillStyle = '#181818';
      lsb.fillRect(wx, wy, ww, wh);
      lsr.fillStyle = '#202020'; // crisp specular reflective glass
      lsr.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
    }
  }

  // Fine natural limestone pitting & fossilized speckle across the full 512px facade
  for (let i = 0; i < 6400; i++) {
    const px = (i * 157 + (i >> 4) * 53) % 512;
    const py = (i * 283 + (i >> 5) * 41) % 512;
    ls.fillStyle = i % 2 === 0 ? 'rgba(255, 251, 242, 0.11)' : 'rgba(84, 70, 52, 0.10)';
    ls.fillRect(px, py, 2 + (i % 2), 2);
  }

  // 2. Sleek contemporary blue-silver curtain wall with vertical aluminum fins
  const [gtC, gt] = makeCanvas(256, 256);
  const [gteC, gte] = makeCanvas(256, 256);
  gt.fillStyle = '#1f364d';
  gt.fillRect(0, 0, 256, 256);
  gte.fillStyle = '#000000';
  gte.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    gt.fillStyle = '#162738';
    gt.fillRect(0, y, 256, 4);
    for (let col = 0; col < 16; col++) {
      const x = col * 16;
      const shade = ((row * 5 + col * 3) % 7) * 6;
      const grad = gt.createLinearGradient(x, y + 4, x, y + 15);
      grad.addColorStop(0, `rgb(${78 + shade}, ${134 + shade}, ${182 + shade})`);
      grad.addColorStop(1, `rgb(${38 + shade}, ${76 + shade}, ${114 + shade})`);
      gt.fillStyle = grad;
      gt.fillRect(x + 2, y + 4, 12, 11);
      gt.fillStyle = '#c4cfd9';
      gt.fillRect(x, y, 2, 16);

      if ((row * 13 + col * 7) % 8 < 3) {
        gte.fillStyle = (row + col) % 3 === 0 ? '#a8e0ff' : (row % 2 === 0 ? '#ffd894' : '#ffffff');
        gte.fillRect(x + 3, y + 5, 10, 9);
      }
    }
  }

  // 3. Amman 2040 Eco-Tower facade (glass + lush planted horizontal sky-garden bands)
  const [grC, gr] = makeCanvas(256, 256);
  gr.drawImage(gtC, 0, 0);
  for (let y = 0; y < 256; y += 64) {
    gr.fillStyle = '#dfd9cc';
    gr.fillRect(0, y, 256, 8);
    gr.fillStyle = '#2d7a42';
    gr.fillRect(0, y - 4, 256, 6);
    for (let x = 0; x < 256; x += 12) {
      gr.fillStyle = x % 24 === 0 ? '#42a357' : '#266b38';
      gr.beginPath();
      gr.arc(x + 6, y - 2, 5 + (x % 3), 0, Math.PI * 2);
      gr.fill();
    }
  }

  // 4. High-detail 512px charcoal asphalt road with fine mineral aggregate, tire tracks, cracks & crisp lines
  const [rdC, rd] = makeCanvas(512, 512);
  rd.fillStyle = '#262a31';
  rd.fillRect(0, 0, 512, 512);
  // Multi-scale mineral aggregate grain
  for (let i = 0; i < 16000; i++) {
    const x = (i * 137 + (i >> 4) * 53) % 512;
    const y = (i * 293 + (i >> 5) * 41) % 512;
    const v = 28 + (i % 34);
    const sz = i % 9 === 0 ? 3 : 2;
    rd.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    rd.fillRect(x, y, sz, sz);
  }
  // Subtle dark worn tire-track lanes + slight light oil/dust sheen between them
  rd.fillStyle = 'rgba(12, 14, 18, 0.34)';
  [76, 178, 334, 436].forEach((tx) => rd.fillRect(tx, 0, 32, 512));
  rd.fillStyle = 'rgba(180, 176, 168, 0.04)';
  [124, 384].forEach((tx) => rd.fillRect(tx, 0, 26, 512));
  // Subtle tar crack lines & patched asphalt square for realism
  rd.strokeStyle = 'rgba(12, 13, 16, 0.55)';
  rd.lineWidth = 2;
  rd.beginPath();
  rd.moveTo(42, 60);
  rd.lineTo(68, 128);
  rd.lineTo(54, 195);
  rd.moveTo(420, 310);
  rd.lineTo(445, 390);
  rd.stroke();
  rd.fillStyle = 'rgba(30, 33, 39, 0.45)';
  rd.fillRect(365, 118, 48, 56);
  // Concrete shoulder strips & crisp amber edge lines
  rd.fillStyle = 'rgba(180, 176, 168, 0.25)';
  rd.fillRect(0, 0, 14, 512);
  rd.fillRect(498, 0, 14, 512);
  rd.fillStyle = '#e8b038';
  rd.fillRect(16, 0, 7, 512);
  rd.fillRect(489, 0, 7, 512);
  // Sharp double-yellow centerline
  rd.fillStyle = '#f2c04e';
  rd.fillRect(245, 0, 7, 512);
  rd.fillRect(260, 0, 7, 512);
  // Crisp dashed white lane dividers
  rd.fillStyle = 'rgba(244, 242, 236, 0.92)';
  for (let y = 18; y < 512; y += 128) {
    rd.fillRect(131, y, 8, 66);
    rd.fillRect(373, y, 8, 66);
  }

  // Matching road roughness map (rough matte aggregate vs slightly smoother worn tire lanes)
  const [rdrC, rdr] = makeCanvas(512, 512);
  rdr.fillStyle = '#dcdcdc';
  rdr.fillRect(0, 0, 512, 512);
  rdr.fillStyle = '#848484';
  [76, 178, 334, 436].forEach((tx) => rdr.fillRect(tx, 0, 32, 512));
  for (let i = 0; i < 5000; i++) {
    const rx = (i * 157) % 512;
    const ry = (i * 271) % 512;
    rdr.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(110,110,110,0.2)';
    rdr.fillRect(rx, ry, 3, 3);
  }

  // 4B. Architectural board-formed poured concrete (for Abdoun Bridge pylons, piers, portal beams & viaducts)
  const [cfC, cf] = makeCanvas(512, 512);
  const [cfbC, cfb] = makeCanvas(512, 512);
  cf.fillStyle = '#cfc5b4';
  cf.fillRect(0, 0, 512, 512);
  cfb.fillStyle = '#a8a8a8';
  cfb.fillRect(0, 0, 512, 512);
  for (let py = 0; py < 512; py += 64) {
    const panelShade = 198 + ((py / 64) * 7) % 16;
    cf.fillStyle = `rgb(${panelShade}, ${panelShade - 8}, ${panelShade - 21})`;
    cf.fillRect(0, py, 512, 62);
    cf.fillStyle = 'rgba(72, 65, 55, 0.34)';
    cf.fillRect(0, py + 62, 512, 2);
    cfb.fillStyle = '#555555';
    cfb.fillRect(0, py + 62, 512, 2);
    for (let px = ((py / 64) % 2) * 64; px < 512; px += 128) {
      cf.fillStyle = 'rgba(72, 65, 55, 0.25)';
      cf.fillRect(px, py, 2, 64);
      cfb.fillRect(px, py, 2, 64);
      // Tie-rod dimples
      for (const tx of [px + 22, px + 106]) {
        for (const ty of [py + 18, py + 46]) {
          cf.fillStyle = 'rgba(65, 58, 48, 0.42)';
          cf.beginPath();
          cf.arc(tx % 512, ty, 3, 0, Math.PI * 2);
          cf.fill();
          cfb.fillStyle = '#383838';
          cfb.beginPath();
          cfb.arc(tx % 512, ty, 3, 0, Math.PI * 2);
          cfb.fill();
        }
      }
    }
    // Subtle vertical rain weathering streaks
    for (let sx = 0; sx < 512; sx += 19) {
      cf.fillStyle = sx % 2 === 0 ? 'rgba(90, 82, 70, 0.06)' : 'rgba(255, 252, 246, 0.05)';
      cf.fillRect(sx, py, 5, 64);
    }
  }
  for (let i = 0; i < 8000; i++) {
    const gx = (i * 113 + (i >> 4) * 37) % 512;
    const gy = (i * 239 + (i >> 5) * 43) % 512;
    cf.fillStyle = i % 2 === 0 ? 'rgba(255,250,242,0.09)' : 'rgba(70,62,52,0.1)';
    cf.fillRect(gx, gy, 2, 2);
  }

  // 4C. Stratified weathered karst limestone rock cliff texture + bump
  const [rkC, rk] = makeCanvas(512, 512);
  const [rkbC, rkb] = makeCanvas(512, 512);
  rk.fillStyle = '#b4a287';
  rk.fillRect(0, 0, 512, 512);
  rkb.fillStyle = '#909090';
  rkb.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 12) {
    const band = Math.sin(y * 0.075) * 18 + Math.cos(y * 0.21) * 11;
    const v = Math.round(176 + band);
    rk.fillStyle = `rgb(${v}, ${v - 16}, ${v - 38})`;
    rk.fillRect(0, y, 512, 12);
    const bv = Math.round(138 + band * 2.1);
    rkb.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    rkb.fillRect(0, y, 512, 12);
  }
  for (let i = 0; i < 12000; i++) {
    const kx = (i * 149 + (i >> 4) * 61) % 512;
    const ky = (i * 263 + (i >> 5) * 31) % 512;
    rk.fillStyle = i % 2 === 0 ? 'rgba(248, 240, 224, 0.14)' : 'rgba(64, 54, 42, 0.18)';
    rk.fillRect(kx, ky, 4 + (i % 5), 2);
    rkb.fillStyle = i % 2 === 0 ? 'rgba(235, 235, 235, 0.22)' : 'rgba(42, 42, 42, 0.26)';
    rkb.fillRect(kx, ky, 4 + (i % 5), 2);
  }
  // Natural diagonal rock fissure seams
  rk.strokeStyle = 'rgba(56, 46, 36, 0.35)';
  rkb.strokeStyle = '#202020';
  rk.lineWidth = 2;
  rkb.lineWidth = 3;
  for (let f = 0; f < 10; f++) {
    const sx = (f * 59) % 512;
    rk.beginPath();
    rkb.beginPath();
    rk.moveTo(sx, 0);
    rkb.moveTo(sx, 0);
    for (let fy = 64; fy <= 512; fy += 64) {
      const ox = sx + Math.sin(fy * 0.04 + f * 1.7) * 26;
      rk.lineTo(ox, fy);
      rkb.lineTo(ox, fy);
    }
    rk.stroke();
    rkb.stroke();
  }

  // 5. High-detail 512px Corniche & Boulevard ashlar Amman limestone promenade paving
  const [ctC, ct] = makeCanvas(512, 512);
  ct.fillStyle = '#b4a58f';
  ct.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * 64 + offset;
      const tone = 204 + ((row * 17 + col * 29 + 100) % 24);
      ct.fillStyle = `rgb(${tone}, ${tone - 11}, ${tone - 27})`;
      ct.fillRect(x + 2, y + 2, 60, 28);
      ct.fillStyle = 'rgba(255, 252, 244, 0.22)';
      ct.fillRect(x + 2, y + 2, 60, 3);
      ct.fillStyle = 'rgba(85, 72, 56, 0.22)';
      ct.fillRect(x + 2, y + 28, 60, 2);
    }
  }
  // Fine limestone grain speckle
  for (let i = 0; i < 6500; i++) {
    const x = (i * 109) % 512;
    const y = (i * 227) % 512;
    ct.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.16)' : 'rgba(92,78,60,0.14)';
    ct.fillRect(x, y, 2, 2);
  }
  // Warm travertine inlay border strip
  ct.fillStyle = '#a8764c';
  ct.fillRect(0, 238, 512, 34);
  ct.fillStyle = '#dfd2bc';
  ct.fillRect(0, 246, 512, 6);
  ct.fillRect(0, 258, 512, 6);

  // 6. Crisp 512px interlocking Amman sidewalk pavers with beveled grout joints
  const [swC, sw] = makeCanvas(512, 512);
  sw.fillStyle = '#9c9284';
  sw.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const shift = ((y / 32) % 2) * 16;
    for (let x = -16; x < 512; x += 32) {
      const idx = ((x / 32) * 13 + (y / 32) * 7 + 50) % 18;
      const v = 200 + idx;
      sw.fillStyle = `rgb(${v}, ${v - 7}, ${v - 18})`;
      sw.fillRect(x + shift + 2, y + 2, 28, 28);
      sw.fillStyle = 'rgba(255,255,250,0.22)';
      sw.fillRect(x + shift + 2, y + 2, 28, 2);
    }
  }
  sw.strokeStyle = 'rgba(92, 80, 66, 0.35)';
  sw.lineWidth = 4;
  sw.strokeRect(0, 0, 512, 512);

  // 7. Iconic Jordanian yellow-and-black painted curbstone texture
  const [cbC, cb] = makeCanvas(128, 32);
  for (let x = 0; x < 128; x += 32) {
    cb.fillStyle = (x / 32) % 2 === 0 ? '#e5aa2b' : '#20242c';
    cb.fillRect(x, 0, 32, 32);
    cb.fillStyle = 'rgba(255,255,255,0.14)';
    cb.fillRect(x, 0, 32, 4);
  }

  // 8. Bold white zebra crosswalk stripes (alpha transparent between bars!)
  const [cwC, cw] = makeCanvas(256, 128);
  cw.clearRect(0, 0, 256, 128);
  cw.fillStyle = 'rgba(248, 248, 244, 0.94)';
  for (let x = 14; x < 244; x += 30) {
    cw.fillRect(x, 8, 17, 112);
  }

  // 9. Jordanian green overhead Arabic directional highway sign board
  const [sgC, sg] = makeCanvas(512, 128);
  sg.fillStyle = '#0f6a3f';
  sg.fillRect(0, 0, 512, 128);
  sg.strokeStyle = '#f8f9fa';
  sg.lineWidth = 6;
  sg.strokeRect(8, 8, 496, 112);
  sg.fillStyle = '#ffffff';
  sg.font = 'bold 28px Cairo, sans-serif';
  sg.textAlign = 'center';
  sg.textBaseline = 'middle';
  sg.fillText('العبدلي  ·  جسر عبدون  ·  وسط البلد', 256, 48);
  sg.font = 'bold 19px monospace';
  sg.fillStyle = '#ffe082';
  sg.fillText('ABDALI  ◄   ABDOUN   ►  DOWNTOWN', 256, 90);

  // 10. Natural Mediterranean olive-sage park grass texture
  const [pgC, pg] = makeCanvas(256, 256);
  pg.fillStyle = '#4e633b';
  pg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = (i * 89) % 256;
    const y = (i * 179) % 256;
    const g = 90 + (i % 34);
    pg.fillStyle = `rgb(${68 + (i % 20)}, ${g}, ${48 + (i % 16)})`;
    pg.fillRect(x, y, 3, 2);
  }

  // 11. Airport Runway (09 / 27)
  const [rwC, rw] = makeCanvas(1024, 128);
  rw.fillStyle = '#252930';
  rw.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197) % 1024;
    const y = (i * 83) % 128;
    const v = 30 + (i % 18);
    rw.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    rw.fillRect(x, y, 2, 2);
  }
  rw.fillStyle = '#f2f2ee';
  rw.fillRect(0, 6, 1024, 4);
  rw.fillRect(0, 118, 1024, 4);
  for (let y = 16; y <= 106; y += 12) {
    if (Math.abs(y - 61) < 6) continue;
    rw.fillRect(20, y, 54, 7);
    rw.fillRect(950, y, 54, 7);
  }
  for (let x = 135; x < 890; x += 62) {
    rw.fillRect(x, 62, 34, 4);
  }
  rw.fillRect(195, 26, 52, 12);
  rw.fillRect(195, 90, 52, 12);
  rw.fillRect(777, 26, 52, 12);
  rw.fillRect(777, 90, 52, 12);
  rw.fillStyle = '#f5f5f0';
  rw.font = 'bold 34px monospace';
  rw.textAlign = 'center';
  rw.textBaseline = 'middle';
  rw.save();
  rw.translate(106, 64);
  rw.rotate(Math.PI / 2);
  rw.fillText('09', 0, 0);
  rw.restore();
  rw.save();
  rw.translate(918, 64);
  rw.rotate(-Math.PI / 2);
  rw.fillText('27', 0, 0);
  rw.restore();

  // 12. Football pitch
  const [ptC, pt] = makeCanvas(512, 320);
  for (let i = 0; i < 16; i++) {
    pt.fillStyle = i % 2 === 0 ? '#2b7d3b' : '#338e44';
    pt.fillRect(i * 32, 0, 32, 320);
  }
  pt.strokeStyle = 'rgba(255,255,255,0.94)';
  pt.lineWidth = 4;
  pt.strokeRect(20, 20, 472, 280);
  pt.beginPath();
  pt.moveTo(256, 20);
  pt.lineTo(256, 300);
  pt.stroke();
  pt.beginPath();
  pt.arc(256, 160, 44, 0, Math.PI * 2);
  pt.stroke();
  pt.strokeRect(20, 82, 74, 156);
  pt.strokeRect(418, 82, 74, 156);
  pt.strokeRect(20, 118, 28, 84);
  pt.strokeRect(464, 118, 28, 84);

  // 13. King Abdullah I Mosque rich royal-turquoise mosaic dome texture
  const [mdC, md] = makeCanvas(256, 256);
  md.fillStyle = '#0e4c8a';
  md.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const alt = (x / 16 + y / 16) % 2 === 0;
      md.fillStyle = alt ? '#135ea8' : '#0b3e73';
      md.fillRect(x + 1, y + 1, 14, 14);
      md.fillStyle = 'rgba(110, 210, 240, 0.25)';
      md.fillRect(x + 5, y + 5, 6, 6);
    }
  }
  md.strokeStyle = '#55c5e8';
  md.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    md.beginPath();
    md.moveTo(0, y);
    md.lineTo(256, y);
    md.stroke();
  }

  // 14. Jordanian Flag
  const [jfC, jf] = makeCanvas(256, 128);
  jf.fillStyle = '#111111';
  jf.fillRect(0, 0, 256, 43);
  jf.fillStyle = '#f8f8f6';
  jf.fillRect(0, 43, 256, 42);
  jf.fillStyle = '#007a3d';
  jf.fillRect(0, 85, 256, 43);
  jf.fillStyle = '#ce1126';
  jf.beginPath();
  jf.moveTo(0, 0);
  jf.lineTo(116, 64);
  jf.lineTo(0, 128);
  jf.closePath();
  jf.fill();
  jf.fillStyle = '#ffffff';
  jf.beginPath();
  for (let i = 0; i < 14; i++) {
    const r = i % 2 === 0 ? 11 : 5;
    const a = (i * Math.PI) / 7 - Math.PI / 2;
    if (i === 0) jf.moveTo(38 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    else jf.lineTo(38 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  jf.closePath();
  jf.fill();

  // 15. Helipad / eVTOL Vertiport
  const [hpC, hp] = makeCanvas(256, 256);
  hp.fillStyle = '#2d333d';
  hp.fillRect(0, 0, 256, 256);
  hp.strokeStyle = '#f0be4a';
  hp.lineWidth = 10;
  hp.beginPath();
  hp.arc(128, 128, 108, 0, Math.PI * 2);
  hp.stroke();
  hp.strokeStyle = '#4ad1ff';
  hp.lineWidth = 3;
  hp.beginPath();
  hp.arc(128, 128, 92, 0, Math.PI * 2);
  hp.stroke();
  hp.fillStyle = '#f5f5f2';
  hp.fillRect(82, 68, 22, 120);
  hp.fillRect(152, 68, 22, 120);
  hp.fillRect(104, 117, 48, 22);

  // 16. Soft radial contact shadow
  const [csC, cs] = makeCanvas(128, 128);
  const csGrad = cs.createRadialGradient(64, 64, 10, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  csGrad.addColorStop(0.65, 'rgba(0,0,0,0.24)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  cs.fillStyle = csGrad;
  cs.fillRect(0, 0, 128, 128);

  // 17. High-detail 512px earthy Mediterranean terrain grain with pebbles & soil variation
  const [tgC, tg] = makeCanvas(512, 512);
  tg.fillStyle = '#d6d0c3';
  tg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const x = (i * 151 + (i >> 4) * 53) % 512;
    const y = (i * 277 + (i >> 5) * 37) % 512;
    const v = 166 + (i % 66);
    tg.fillStyle = `rgb(${v},${v - 4},${v - 13})`;
    tg.fillRect(x, y, 2 + (i % 3), 2 + ((i >> 2) % 2));
  }
  // Tiny limestone pebble flecks for crisp close-up detail
  for (let i = 0; i < 900; i++) {
    const x = (i * 97 + (i >> 2) * 71) % 512;
    const y = (i * 193 + (i >> 3) * 43) % 512;
    tg.fillStyle = i % 2 === 0 ? 'rgba(245, 240, 228, 0.48)' : 'rgba(104, 96, 82, 0.32)';
    tg.fillRect(x, y, 3, 2);
  }

  const limestoneFacade = setupTex(lsC, true, maxAnisotropy);
  const limestoneEmissive = setupTex(lseC, true, maxAnisotropy);
  const limestoneBump = setupTex(lsbC, false, maxAnisotropy);
  const limestoneRoughness = setupTex(lsrC, false, maxAnisotropy);
  const glassTower = setupTex(gtC, true, maxAnisotropy);
  const glassTowerEmissive = setupTex(gteC, true, maxAnisotropy);
  const greenTower = setupTex(grC, true, maxAnisotropy);
  const roadAsphalt = setupTex(rdC, true, maxAnisotropy);
  const roadRoughness = setupTex(rdrC, false, maxAnisotropy);
  const concreteFacade = setupTex(cfC, true, maxAnisotropy);
  const concreteBump = setupTex(cfbC, false, maxAnisotropy);
  const cliffRock = setupTex(rkC, true, maxAnisotropy);
  const cliffBump = setupTex(rkbC, false, maxAnisotropy);
  const cornicheTile = setupTex(ctC, true, maxAnisotropy);
  const sidewalkTile = setupTex(swC, true, maxAnisotropy);
  const curbStripe = setupTex(cbC, true, maxAnisotropy);
  const crosswalk = setupTex(cwC, true, maxAnisotropy, false);
  const streetSign = setupTex(sgC, true, maxAnisotropy, false);
  const parkGrass = setupTex(pgC, true, maxAnisotropy);
  parkGrass.repeat.set(8, 8);
  const runway = setupTex(rwC, true, maxAnisotropy, false);
  const pitch = setupTex(ptC, true, maxAnisotropy, false);
  const mosqueDome = setupTex(mdC, true, maxAnisotropy);
  mosqueDome.repeat.set(3, 2);
  const jordanFlag = setupTex(jfC, true, maxAnisotropy, false);
  const helipad = setupTex(hpC, true, maxAnisotropy, false);
  const contactShadow = setupTex(csC, true, 1, false);
  const terrainGrain = setupTex(tgC, true, maxAnisotropy, true);
  terrainGrain.repeat.set(88, 88);

  const all = [
    limestoneFacade,
    limestoneEmissive,
    limestoneBump,
    limestoneRoughness,
    glassTower,
    glassTowerEmissive,
    greenTower,
    roadAsphalt,
    roadRoughness,
    concreteFacade,
    concreteBump,
    cliffRock,
    cliffBump,
    cornicheTile,
    sidewalkTile,
    curbStripe,
    crosswalk,
    streetSign,
    parkGrass,
    runway,
    pitch,
    mosqueDome,
    jordanFlag,
    helipad,
    contactShadow,
    terrainGrain,
  ];

  return {
    limestoneFacade,
    limestoneEmissive,
    limestoneBump,
    limestoneRoughness,
    glassTower,
    glassTowerEmissive,
    greenTower,
    roadAsphalt,
    roadRoughness,
    concreteFacade,
    concreteBump,
    cliffRock,
    cliffBump,
    cornicheTile,
    sidewalkTile,
    curbStripe,
    crosswalk,
    streetSign,
    parkGrass,
    runway,
    pitch,
    mosqueDome,
    jordanFlag,
    helipad,
    contactShadow,
    terrainGrain,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

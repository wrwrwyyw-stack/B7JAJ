import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPANSION_SITES as S, UNDERGROUND as U } from './expansionData';
import { getRiverCenterZ, getDriveSurfaceHeight, WATER_LEVEL } from './terrain';
import { ammanCollisions } from './collisions';
import { createBoatMesh } from './boats';
import { createDragon } from './dragonModel';
import { makeArchitectureMap, applyArchitectureMap } from './architectureMaterials';

// All scenery is built from original procedural meshes. Static pieces are batched by material.
export function buildExpansionWorld(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const colors = {
    wood: 0x694332, dark: 0x352a28, red: 0xb83e29, gold: 0xd7a441,
    tile: 0x314960, snow: 0xe9f3fc, stone: 0x989b9b, cream: 0xe6d6b7,
    glass: 0x36748a, green: 0x477347, pink: 0xef9bb7, asphalt: 0x414957,
    white: 0xf4efdd, steel: 0x586778, teal: 0x179b9a, orange: 0xe88b35,
    light: 0xffd68a, black: 0x20252c, blue: 0x3f64a6, skin: 0xc58d68, window: 0x385362,
  };
  type Color = keyof typeof colors;
  const mats = new Map<Color, THREE.MeshStandardMaterial>();
  const batches = new Map<string, {color:Color; geometries:THREE.BufferGeometry[]; section:'house'|'berk'|null}>();
  const houseFallback=new THREE.Group();
  const berkFallback=new THREE.Group();
  root.add(houseFallback,berkFallback);
  let houseSection=false;
  let berkSection=false;
  function mat(c: Color) {
    let m = mats.get(c);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: colors[c], roughness: c === 'glass' ? 0.2 : 0.76,
        metalness: c === 'glass' || c === 'steel' ? 0.35 : 0.05,
        side: THREE.DoubleSide,
        emissive: c === 'light' || c === 'window' ? 0xffbd72 : 0x000000,
        emissiveIntensity: c === 'light' ? 1 : 0,
      });
      mats.set(c, m);
    }
    return m;
  }
  let ox = 0, oy = 0, oz = 0;
  function origin(x: number, y: number, z: number) { ox = x; oy = y; oz = z; }
  function add(g: THREE.BufferGeometry, c: Color, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    geo.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(ox + x, oy + y, oz + z), q, new THREE.Vector3(1, 1, 1)
    ));
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    // Standardize attributes for merging.
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    const section=houseSection ? 'house' : berkSection ? 'berk' : null;
    const key=(section||'')+':'+c+':'+Math.floor((ox+x)/700)+':'+Math.floor((oz+z)/700);
    let batch=batches.get(key);
    if(!batch) { batch={color:c,geometries:[],section}; batches.set(key,batch); }
    batch.geometries.push(geo);
  }
  function box(c: Color, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) {
    add(new THREE.BoxGeometry(w, h, d), c, x, y, z, ry, rx, rz);
  }
  function ball(c: Color, x: number, y: number, z: number, a: number, b: number, d: number) {
    const g = new THREE.SphereGeometry(1, 9, 7);
    g.scale(a, b, d); add(g, c, x, y, z);
  }
  function cyl(c: Color, x: number, y: number, z: number, top: number, bottom: number, h: number, n = 10) {
    add(new THREE.CylinderGeometry(top, bottom, h, n), c, x, y, z);
  }
  function solid(x: number, z: number, w: number, d: number, h: number) {
    ammanCollisions.addBox(ox + x, oz + z, w, d, oy, oy + h, 0, false, 'district');
  }
  // Four sided roof with gently upturned eaves, used by the Japanese pavilion.
  function hipRoof(x: number, y: number, z: number, w: number, d: number, h: number, c: Color) {
    const verts: number[] = [];
    const rings: number[][][] = [];
    for (const [scale, level] of [[1, 0], [0.82, 0.13], [0.40, 0.67], [0.06, 1]]) {
      rings.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) =>
        [a * w * scale / 2, h * level + (scale === 1 ? 0.48 : 0), b * d * scale / 2]));
    }
    for (let r = 0; r < rings.length - 1; r++) for (let j = 0; j < 4; j++) {
      const a = rings[r][j], b = rings[r][(j+1)%4], c1 = rings[r+1][(j+1)%4], d1 = rings[r+1][j];
      verts.push(...a,...b,...c1,...a,...c1,...d1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals(); add(g, c, x, y, z);
  }
  function sign(label: string, x: number, y: number, z: number, w: number, h: number) {
    const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(4,4);
    ctx.fillStyle = '#172b3a'; ctx.fillRect(0,0,512,128);
    ctx.fillStyle = '#d5a748'; ctx.fillRect(0,0,512,6);
    ctx.fillStyle = '#fff2d5'; ctx.font = 'bold 39px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label,256,66,490);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy=16;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({map:tex, side:THREE.DoubleSide}));
    mesh.position.set(ox+x,oy+y,oz+z); root.add(mesh);
  }
  function setSite(s: {x:number;z:number;height:number}) { origin(s.x,s.height,s.z); }
  for(const [color,kind,scale] of [
    ['wood','wood',4],['stone','stone',4],['cream','plaster',3],['tile','roof',3],['red','wood',4]
  ] as const) applyArchitectureMap(mat(color),makeArchitectureMap(kind),scale);

  // Japanese quarter: tiered pavilion, vermilion gates, station and blossom promenade.
  setSite(S.japan);
  box('stone', 0,0.16,0,260,0.32,240);
  box('cream', 0,0.38,0,20,0.12,235);
  for (let level=0; level<5; level++) {
    const w=32-level*4.5, d=30-level*4.2, y=1+level*7;
    box('red',0,y+2.6,-56,w*0.78,5.2,d*0.78);
    box('wood',0,y+0.3,-56,w,0.5,d);
    for (let k=-2;k<=2;k++) {
      box('light',k*w*0.135,y+2.7,-56+d*0.395,1.45,2.7,0.2);
      box('dark',k*w*0.135,y+2.7,-56+d*0.405,0.14,2.8,0.25);
    }
    hipRoof(0,y+4.8,-56,w+5,d+5,3.5,'tile');
  }
  cyl('gold',0,38,-56,0.15,0.45,4);
  solid(0,-56,32,30,40);
  for (let z=15;z<=95;z+=20) {
    for (const x of [-5,5]) { cyl('red',x,3.4,z,0.48,0.6,6.8); cyl('dark',x,0.55,z,0.75,0.75,1.1); }
    box('red',0,5.3,z,13,0.65,0.75);
    box('red',0,6.7,z,15,0.8,0.95);
    box('dark',0,7.2,z,16,0.32,1.1);
  }
  for (let z=-105;z<=105;z+=17) for (const x of [-23,23,-100,100]) {
    if(x===100 && z<0) continue;
    cyl('wood',x,1.7,z,0.24,0.45,3.4);
    ball('pink',x,4.3,z,3.2,2.3,3.1);
    ball('pink',x+2,4.6,z-1.3,2.1,1.7,2.1);
  }
  for (const x of [-65,65]) {
    box('cream',x,3.5,-42,38,7,32); hipRoof(x,7,-42,42,36,4,'tile');
    solid(x,-42,38,32,10);
    for(let i=-3;i<=3;i++) box('glass',x+i*4.7,3.8,-25.8,3.6,3,0.25);
  }
  sign('الحي الياباني',0,3,113,12,3);
  // A walkable grotto in a layered rocky outcrop.
  function rock(x:number,y:number,z:number,a:number,b:number,d:number,c:Color='stone') {
    const g=new THREE.DodecahedronGeometry(1,1); g.scale(a,b,d); add(g,c,x,y,z);
  }
  for(const x of [108,128]) for(let z=-100;z<=-50;z+=8) {
    rock(x,4,z,5.8,7+(z%3),7);
    solid(x,z,7,8,10);
  }
  for(let z=-100;z<=-52;z+=8) rock(118,12,z,14,5.5,8);
  box('stone',118,0.25,-76,14,0.5,56);
  box('dark',118,4,-104,18,8,3); solid(118,-104,18,3,8);
  for(let z=-96;z<=-52;z+=10) {
    cyl('glass',112,0.7,z,0.2,0.3,1.4);
    add(new THREE.ConeGeometry(0.55,2,6),'teal',112,1.8,z);
    box('light',124,3,z,0.3,1,0.9);
  }
  sign('كهف الساكورا',118,8,-44,10,2.5);

  // Snowbound island: timber great hall, steep roofs, forge, arena and docks.
  setSite(S.berk);
  berkSection=true;
  box('wood',0,0.2,105,15,0.5,55);
  for(let z=78;z<=132;z+=1.5) box('dark',0,0.46,z,15,0.025,0.06);
  box('wood',0,4,-48,48,8,36); solid(0,-48,48,36,13);
  // Gabled roof panels, snow cap, ridge and carved posts.
  for(const side of [-1,1]) {
    box('wood',side*13,12,-48,30,1.3,41,0,0,side*-0.49);
    box('snow',side*13,12.8,-48,30,0.65,41,0,0,side*-0.49);
  }
  box('dark',0,19,-48,1.1,1.2,43);
  for(let x=-20;x<=20;x+=8) {
    box('dark',x,4,-29.6,0.8,8,0.9);
    box('light',x+3,4.6,-29.4,2.7,2.5,0.3);
  }
  box('red',0,3,-29,5,6,0.5);
  for(const x of [-88,-58,58,88]) for(const z of [0,38,76]) {
    box('wood',x,2.7,z,15,5.4,14);
    for(const side of [-1,1]) {
      box('dark',x+side*4,7,z,10,0.9,16,0,0,side*-0.67);
      box('snow',x+side*4,7.55,z,10,0.55,16,0,0,side*-0.67);
    }
    box('light',x,3.2,z+7.1,3,2,0.3); solid(x,z,15,14,10);
  }
  // Training arena, concentric timber rails.
  for(let i=0;i<28;i++) {
    const a=i*Math.PI*2/28, x=65+Math.sin(a)*23, z=-52+Math.cos(a)*23;
    box('wood',x,1.8,z,5.8,3.6,1,a);
    box('snow',x,3.7,z,5.9,0.3,1.1,a);
  }
  box('stone',-65,3,-56,22,6,19); hipRoof(-65,6,-56,25,22,5,'snow'); solid(-65,-56,22,19,11);
  cyl('steel',-72,10,-60,1.8,2.1,8);
  for(let i=0;i<20;i++) {
    const a=i*2.399, x=Math.sin(a)*125, z=Math.cos(a)*115;
    if(Math.abs(x)<30 || Math.abs(z)<25) continue;
    cyl('wood',x,1.6,z,0.25,0.45,3.2);
    cyl('green',x,5,z,0,2.5,7,7); cyl('snow',x,6.6,z,0,1.4,4,7);
  }
  // Snow covered basalt crags at the back of the island.
  for(const x of [-118,-95,96,120]) {
    rock(x,5,-102,15,18+(Math.abs(x)%9),18,'stone');
    rock(x,18,-102,10,8+(Math.abs(x)%5),12,'snow');
    solid(x,-102,22,27,28);
  }
  sign('جزيرة بيرك',0,3,122,12,3);
  berkSection=false;

  // Miami inspired waterfront residence and the mystery van village.
  setSite(S.dexter);
  houseSection=true;
  box('stone',-24,0.12,-12,75,0.24,55);
  // Open ground floor with a doorway facing the street.
  box('wood',-24,0.26,-12,38,0.22,24);
  box('cream',-24,4,-23.7,38,8,0.6);
  for(const x of [-42.7,-5.3]) box('cream',x,4,-12,0.6,8,24);
  for(const [x,w] of [[-34.1,17.8],[-13.9,17.8]]) box('cream',x,4,-0.25,w,8,0.5);
  box('cream',-24,6.8,-0.25,2.4,2.4,0.5);
  box('white',-24,8.4,-12,41,0.8,27);
  // Recessed upper apartment and a continuous waterfront balcony.
  box('cream',-24,11,-23.4,37,5,0.7);
  for(const x of [-42.2,-5.8]) box('cream',x,11,-15,0.65,5,17);
  box('wood',-24,8.92,-14,36,0.18,18);
  box('white',-24,13.7,-14,40,0.65,22);
  box('cream',-24,14.18,-24.3,39,0.45,0.35);
  for(const x of [-39,-32,-16,-9]) {
    box('dark',x,4,0.02,4.8,3.6,0.3);
    box('window',x,4,0.21,4.4,3.2,0.18);
    for(const dx of [-2.25,0,2.25]) box('white',x+dx,4,0.36,0.13,3.5,0.25);
    for(const dy of [-1.7,0.4,1.7]) box('white',x,4+dy,0.36,4.6,0.13,0.25);
    box('stone',x,2.22,0.46,4.9,0.22,0.7);
  }
  for(const x of [-25.25,-22.75]) box('wood',x,2.1,0.1,0.18,4.2,0.55);
  box('white',-24,5.9,3,13,0.6,6);
  for(const x of [-30,-18]) box('white',x,3,5,0.55,6,0.55);
  for(const x of [-27,-21]) { box('steel',x,3.1,0.55,0.45,0.95,0.45); box('light',x,3.1,0.8,0.32,0.65,0.28); }
  for(const x of [-42.8,-5.2]) cyl('steel',x,4,0.15,0.12,0.12,8);
  for(const z of [-25.2,1.2]) box('white',-24,8.95,z,41,0.55,0.35);
  for(const x of [-44.3,-3.7]) box('white',x,8.95,-12,0.35,0.55,26);
  for(const x of [-38.4,-33.6,-28.8,-24,-19.2,-14.4,-9.6]) {
    box('window',x,11.2,-5.7,4.65,4.15,0.18);
    for(const dx of [-2.37,0,2.37]) box('white',x+dx,11.2,-5.53,0.12,4.35,0.23);
    for(const dy of [-2.13,2.13]) box('white',x,11.2+dy,-5.53,4.8,0.14,0.23);
  }
  for(let x=-43;x<=-5;x+=2) box('white',x,9.85,1.4,0.13,1.9,0.13);
  for(const y of [9.45,10.05,10.75]) box('white',-24,y,1.4,39,0.1,0.13);
  for(let i=0;i<20;i++) box('stone',-45.3,0.23+i*0.42,15-i*0.8,2.8,0.46,0.85);
  for(let i=0;i<10;i++) box('white',-46.65,1.25+i*0.84,15-i*1.6,0.14,1.8,0.14);
  function wall(x:number,z:number,w:number,d:number) {
    ammanCollisions.addBox(ox+x,oz+z,w,d,oy,oy+8,0,false,'house_wall');
  }
  wall(-24,-24,76,.65); wall(-61.7,-14,.65,20); wall(13.7,-14,.65,20);
  for(let i=0;i<8;i++) {
    const x=-57.25+i*9.5;
    if(i===3) { wall(x-4.29,-6.1,.92,.6); wall(x+1.1875,-6.1,7.125,.6); }
    else wall(x,-6.1,9.5,.6);
    wall(x-4.7,-15,.45,18);
  }
  box('dark',-35,0.7,-17,7,1.1,3); box('wood',-35,1.4,-17,7,0.3,3);
  box('wood',-13,0.9,-18,5,1.5,2.5); box('white',-13,1.7,-18,5.2,0.2,2.6);
  for(const x of [-65,20,45]) {
    box('wood',x,1.7,25,0.5,3.4,0.5); cyl('wood',x,3.4,25,0.4,0.5,1);
    for(let j=0;j<5;j++) ball('green',x+Math.cos(j*1.25)*2,5,25+Math.sin(j*1.25)*2,2,0.6,1.2);
  }
  sign('بيت ديكستر مورغان',-24,17,-10,19,4);
  houseSection=false;
  // The Mystery Machine and the gang.
  box('teal',42,2,0,9,3.2,4.1); box('orange',42,2.2,0,9.1,0.9,4.2);
  box('teal',42,4.1,0,8.8,1.2,4);
  for(let x=39;x<=45;x+=2.5) box('glass',x,3.5,2.08,1.9,1.2,0.13);
  for(const x of [39,45]) for(const z of [-2.15,2.15]) {
    const g=new THREE.CylinderGeometry(0.85,0.85,0.48,12); add(g,'black',x,0.9,z,0,Math.PI/2);
  }
  for(const [x,shirt] of [[25,'blue'],[29,'orange'],[33,'red'],[37,'green']] as [number,Color][]) {
    box('dark',x-0.22,0.85,12,0.32,1.7,0.4); box('dark',x+0.22,0.85,12,0.32,1.7,0.4);
    box(shirt,x,2.1,12,0.95,1.15,0.52); ball('skin',x,3.1,12,0.46,0.55,0.46);
    ball('wood',x,3.48,12,0.49,0.24,0.49);
    for(const s of [-1,1]) box(shirt,x+s*0.65,2.05,12,0.3,1.05,0.4);
  }
  sign('فريق الغموض',42,6,2.5,10,2.4);
  // Tropical palms, broad leaves and undergrowth around the waterfront.
  for(let i=0;i<32;i++) {
    const a=i*2.39996, x=Math.cos(a)*(55+(i%4)*9), z=Math.sin(a)*(42+(i%3)*8);
    if(x>10 && z>-15 && z<26) continue;
    const h=5+(i%5)*0.8;
    cyl('wood',x,h/2,z,0.24,0.48,h,8);
    for(let j=0;j<7;j++) {
      const t=j*Math.PI*2/7;
      const leaf=new THREE.SphereGeometry(1,7,5); leaf.scale(0.7,0.23,2.6);
      add(leaf,'green',x+Math.sin(t)*1.8,h-0.1,z+Math.cos(t)*1.8,t,0.16);
    }
    for(let j=0;j<3;j++) ball('green',x+Math.cos(j*2.1)*1.4,0.7,z+Math.sin(j*2.1)*1.4,1.4,0.8,1.3);
  }

  // Airfield with a terminal, control tower, hangars and runway markings.
  setSite(S.airport);
  box('asphalt',0,0.1,35,390,0.22,36);
  for(let x=-180;x<=180;x+=16) box('white',x,0.24,35,8,0.06,0.7);
  for(const x of [-182,182]) for(let z=22;z<=48;z+=4) box('white',x,0.25,z,8,0.06,1.2);
  box('asphalt',0,0.1,-20,360,0.2,45);
  box('cream',0,6,-65,135,12,30); solid(0,-65,135,30,12);
  box('glass',0,7,-49.8,129,7,0.4); box('steel',0,12.3,-65,140,0.9,34);
  for(let x=-60;x<=60;x+=6) box('white',x,7,-49.5,0.45,8,0.55);
  cyl('cream',88,13,-64,3.3,4.5,26); cyl('glass',88,27,-64,6,4.5,5,12);
  cyl('steel',88,30,-64,6.3,6.3,1,12); solid(88,-64,10,10,31);
  for(const x of [-140,145]) {
    box('steel',x,7,-65,35,14,32); box('dark',x,6,-48.8,28,11,0.5);
    box('white',x,14.3,-65,38,0.8,35); solid(x,-65,35,32,15);
  }
  sign('مطار الساحل الدولي',0,11,-49,24,3.6);

  // Military base exterior and parked tracked support vehicles.
  setSite(S.base);
  box('asphalt',0,0.12,0,230,0.24,200);
  for(const x of [-75,0,75]) {
    box('green',x,5,-55,52,10,32); box('steel',x,10.3,-55,55,0.8,35);
    box('dark',x,4.7,-38.8,35,9,0.5); solid(x,-55,52,32,11);
  }
  for(const x of [-84,-56,-28,0,28,56,84]) {
    box('black',x,1,25,6.6,1.8,4.1);
    box('green',x,2.15,25,6.1,1.6,3.5);
    box('green',x-0.5,3.35,25,3.3,1.25,2.8);
    for(const z of [22.9,27.1]) for(let j=-2;j<=2;j++) ball('steel',x+j*1.05,0.95,z,0.65,0.65,0.18);
    solid(x,25,6.6,4.1,4);
  }
  for(const x of [-113,113]) box('stone',x,1.4,0,1.5,2.8,200);
  box('stone',0,1.4,-99,228,2.8,1.5);
  for(const x of [-105,105]) { cyl('steel',x,5,86,0.35,0.55,10); box('light',x,10,86,2,0.6,1.4); }
  sign('قاعدة السهل',0,4,95,16,3.5);

  // Marina and timber piers run from the coastal promenade out to open water.
  origin(S.harbor.x, S.harbor.height, S.harbor.z);
  box('stone',0,0.13,0,100,0.26,90);
  box('wood',92,-3.7,0,190,0.7,12);
  for(let x=5;x<=185;x+=12) {
    box('dark',x,-3.32,0,0.12,0.05,12);
    for(const z of [-5.4,5.4]) cyl('wood',x,-6,z,0.4,0.55,6);
  }
  for(const x of [115,150,185]) for(const side of [-1,1]) {
    box('wood',x,-3.7,side*18,5,0.7,27);
    cyl('wood',x,-6,side*30,0.45,0.55,6);
  }
  sign('مرسى الساحل',0,3,15,14,3);
  origin(0,0,0);
  // Sea arches, with a clear passage for boats.
  for(const x of [2120,2150]) for(let z=420;z<=450;z+=10)
    rock(x,-1,z,7,9+(z%7),9,'stone');
  for(let x=2120;x<=2150;x+=8) rock(x,10,435,9,5,13,'stone');

  // Street fittings along the existing corniche and avenues.
  for(const z of [-66,66,-255,255]) for(let x=-600;x<=600;x+=38) {
    const y=getDriveSurfaceHeight(x,z);
    if(y>3) continue;
    cyl('steel',x,y+0.035,z+2,0.63,0.63,0.045,16);
    for(let k=-2;k<=2;k++) box('dark',x+k*0.18,y+0.066,z+2,0.07,0.025,0.85);
    for(const side of [-1,1]) {
      box('black',x,y+0.04,z+side*7.1,1.5,0.05,0.55);
      for(let k=-2;k<=2;k++) box('steel',x+k*0.25,y+0.07,z+side*7.1,0.09,0.04,0.55);
    }
  }

  // Causeway to the island, with a walkable deck above the lagoon.
  origin(S.berk.x,0,S.berk.z);
  berkSection=true;
  box('stone',0,5.5,245,13,1.2,175);
  for(const x of [-6,6]) box('steel',x,6.8,245,0.35,1.4,175);
  for(let z=170;z<330;z+=25) cyl('stone',0,-3,z,1.2,1.6,18);
  berkSection=false;

  // Underground station: platform, tiled walls, lighting, stairs entrance and rails.
  origin(0,0,0);
  box('stone',-110,0.2,-73,10,0.4,5);
  box('steel',-110,2.7,-75,10,0.4,1);
  for(const x of [-114.5,-105.5]) box('steel',x,1.4,-75,0.45,2.8,0.6);
  for(const x of [-113.6,-106.4]) {
    box('teal',x,0.55,-70,0.2,1.1,5);
    box('gold',x,1.12,-70,0.26,0.12,5);
  }
  box('dark',-110,0.42,-73.1,5,0.08,3.4);
  for(let i=0;i<5;i++) box('stone',-110,0.46+i*0.025,-71.7-i*0.6,4.7,0.07,0.19);
  sign('المترو · E',-110,2.6,-74.45,7,1.8);
  box('stone',-110,U.floorY-0.5,-74,140,1,12);
  box('cream',-110,U.floorY+3,-67.8,140,6,0.6);
  box('dark',-110,U.floorY+6.2,-82,140,0.7,30);
  box('stone',-110,U.floorY-0.9,-89,140,0.6,16);
  box('dark',-110,U.floorY-0.5,-89,140,0.2,8);
  for(const z of [-87,-91]) box('steel',-110,U.floorY-0.25,z,140,0.22,0.25);
  box('gold',-110,U.floorY+0.02,-79,138,0.08,0.55);
  for(let x=-175;x<=-45;x+=10) {
    box('light',x,U.floorY+5.7,-74,4,0.25,1.5);
    box('teal',x,U.floorY+1.5,-68.2,0.5,3,0.4);
  }
  sign('محطة الكورنيش',-110,U.floorY+3.5,-68.2,17,3);

  for(const {color:c,geometries:geos,section} of batches.values()) {
    const merged=mergeGeometries(geos, false);
    if(merged) {
      const mesh=new THREE.Mesh(merged,mat(c)); mesh.castShadow=true; mesh.receiveShadow=true;
      (section==='house'?houseFallback:section==='berk'?berkFallback:root).add(mesh);
    }
    geos.forEach(g=>g.dispose());
  }

  // Animated dragons have separate articulated wings and tails.
  function part(g: THREE.BufferGeometry, c: Color, parent: THREE.Group, x:number,y:number,z:number) {
    const m=new THREE.Mesh(g,mat(c)); m.position.set(x,y,z); parent.add(m); return m;
  }
  const dragons=[createDragon(0x344d62),createDragon(0x694337),createDragon(0x467b69),createDragon(0x775879)];
  dragons[2].root.scale.setScalar(0.85); dragons[3].root.scale.setScalar(0.72);
  dragons.forEach(d=>root.add(d.root));  // Scooby: a friendly, long legged dog with a blue collar and gold tag.
  const dog=new THREE.Group(); root.add(dog);
  const dogBody=part(new THREE.SphereGeometry(1,12,9),'orange',dog,0,1.35,0);
  dogBody.scale.set(0.55,0.65,1.15);
  const dogHead=part(new THREE.SphereGeometry(1,12,9),'orange',dog,0,2,0.9);
  dogHead.scale.set(0.65,0.72,0.73);
  const muzzle=part(new THREE.SphereGeometry(1,12,9),'cream',dog,0,1.85,1.43); muzzle.scale.set(0.52,0.36,0.65);
  part(new THREE.SphereGeometry(0.24,10,8),'black',dog,0,2,1.94);
  part(new THREE.CylinderGeometry(0.49,0.48,0.22,12),'teal',dog,0,1.65,0.67);
  part(new THREE.SphereGeometry(0.16,8,6),'gold',dog,0,1.43,1.06);
  for(const s of [-1,1]) {
    const ear=part(new THREE.SphereGeometry(1,8,7),'wood',dog,s*0.48,2.05,0.77); ear.scale.set(0.2,0.58,0.25);
    part(new THREE.SphereGeometry(0.11,8,6),'black',dog,s*0.28,2.22,1.47);
    for(const z of [-0.7,0.6]) {
      part(new THREE.CylinderGeometry(0.17,0.13,1.15,8),'orange',dog,s*0.34,0.67,z);
      const paw=part(new THREE.SphereGeometry(1,8,6),'cream',dog,s*0.34,0.13,z+0.1); paw.scale.set(0.22,0.15,0.35);
    }
    const spot=part(new THREE.SphereGeometry(1,8,6),'dark',dog,s*0.49,1.48,-0.24); spot.scale.set(0.1,0.25,0.35);
  }
  const dogTail=new THREE.Group(); dogTail.position.set(0,1.55,-0.95); dog.add(dogTail);
  const dtail=part(new THREE.ConeGeometry(0.17,1.05,8),'orange',dogTail,0,0.18,-0.4); dtail.rotation.x=-1.2;

  // Station train, animated along the tunnel.
  const train=new THREE.Group(); root.add(train);
  for(let i=0;i<3;i++) {
    const car=new THREE.Group(); train.add(car); car.position.x=-i*13;
    part(new THREE.BoxGeometry(12,3.2,3.4),'white',car,0,1.8,0);
    part(new THREE.BoxGeometry(12.1,0.45,3.5),'teal',car,0,1.1,0);
    for(let x=-4.5;x<=4.5;x+=2.2) part(new THREE.BoxGeometry(1.7,1.25,3.46),'glass',car,x,2.25,0);
  }
  const boats=Array.from({length:5},()=>{ const b=createBoatMesh(); root.add(b.root); return b; });
  let dragonsVisible=true;
  const districtLights=[
    [S.dexter.x-24,S.dexter.height+5,S.dexter.z-9,0xffd19b],
    [S.dexter.x-24,S.dexter.height+3.5,S.dexter.z+3,0xffbd78],
    [S.japan.x,S.japan.height+4,S.japan.z+15,0xff9659],
    [S.berk.x,S.berk.height+5,S.berk.z+20,0xffc27a],
  ].map(([x,y,z,color])=>{ const l=new THREE.PointLight(color,0,26,2); l.position.set(x,y,z); scene.add(l); return l; });
  return {
    root,
    useBlenderHouse() { houseFallback.visible=false; },
    useBlenderBerk() { berkFallback.visible=false; },
    toggleDragons() { dragonsVisible=!dragonsVisible; dragons.forEach(d=>d.root.visible=dragonsVisible); return dragonsVisible; },
    update(time:number,night=0,x=0,z=0) {
      districtLights.forEach(l=>{ l.intensity=Math.hypot(l.position.x-x,l.position.z-z)<160 ? night*220 : 0; });
      const windowMat=mats.get('window'); if(windowMat) windowMat.emissiveIntensity=night*1.35;
      const lightMat=mats.get('light'); if(lightMat) lightMat.emissiveIntensity=0.25+night*2.8;
      dragons.forEach((d,i)=>{
        if(i!==1) {
          const a=time*0.055+i*2.1;
          d.root.position.set(S.berk.x+Math.cos(a)*(72+i*12),S.berk.height+36+i*7+Math.sin(a*2)*3,S.berk.z+Math.sin(a)*(65+i*10));
          d.root.rotation.set(0,Math.atan2(-Math.sin(a)*72,Math.cos(a)*65),Math.sin(a*2)*0.08);
        } else {
          d.root.position.set(S.berk.x+65,S.berk.height+2.28,S.berk.z-52);
          d.root.rotation.set(0,Math.PI,0);
        }
        const pulse=(time*0.14+i*0.46)%1;
        const breath=pulse>0.70 ? Math.sin((pulse-0.70)/0.30*Math.PI) : 0;
        d.update(time,i===1,breath);
      });      dog.position.set(S.dexter.x+22,S.dexter.height+0.25,S.dexter.z+15);
      dog.rotation.y=-0.65+Math.sin(time*0.6)*0.18;
      dogTail.rotation.y=Math.sin(time*5)*0.65;
      train.position.set(-65+Math.sin(time*0.13)*18,U.floorY-0.15,-89);
      boats.forEach((b,i)=>{
        if(i<3) {
          const dir=i%2===0 ? 1 : -1;
          const x=((time*5*dir+i*570+12000)%2200)-1100;
          b.root.position.set(x,WATER_LEVEL+0.12+Math.sin(time*1.8+i)*0.05,getRiverCenterZ(x)+(i-1)*7);
          b.root.rotation.y=dir>0 ? Math.PI/2 : -Math.PI/2;
        } else {
          const a=time*0.024+(i-3)*Math.PI;
          b.root.position.set(S.berk.x+Math.cos(a)*235,WATER_LEVEL+0.12+Math.sin(time*2+i)*0.05,S.berk.z+Math.sin(a)*235);
          b.root.rotation.y=-a;
        }
        (b.wake.material as THREE.MeshBasicMaterial).opacity=0.2;
      });
    }
  };
}

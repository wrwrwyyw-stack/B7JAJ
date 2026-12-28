import { EXPANSION_SITES } from './expansionData';
import { GLASS_PASSAGE, insideGlassPassage } from './marineData';

export const WORLD_PLAY_RADIUS = 3400;
export const WORLD_TERRAIN_SIZE = 9200;
export const WATER_LEVEL = -1.6;
export const RIVER_HALF_WIDTH = 22;
export const CORNICHE_WIDTH = 14;

// Expanded symmetrical city road grid (in meters)
export const ROAD_Z_NORTH_CORNICHE = -66;
export const ROAD_Z_SOUTH_CORNICHE = 66;
export const ROAD_Z_NORTH_AVE = -255;
export const ROAD_Z_SOUTH_AVE = 255;
export const ROAD_Z_FAR_NORTH = -390;
export const ROAD_Z_FAR_SOUTH = 390;

export const ROAD_X_FAR_WEST = -380;
export const ROAD_X_WEST = -250;
export const ROAD_X_ABDOUN = -30;
export const ROAD_X_EAST = 175;
export const ROAD_X_FAR_EAST = 385;

// Greater Amman Grand Ring Highway & 4 Radial Expressways
export const HIGHWAY_X_WEST = -640;
export const HIGHWAY_X_EAST = 640;
export const HIGHWAY_Z_NORTH = -560;
export const HIGHWAY_Z_SOUTH = 560;
export const HIGHWAY_WIDTH = 28;

export const RADIAL_WEST_END = -900;  // Salt / Wadi Al-Seer Expressway
export const RADIAL_EAST_END = 960;   // Zarqa / Mafraq Expressway
export const RADIAL_NORTH_END = -880; // Jerash / Irbid Expressway
export const RADIAL_SOUTH_END = 900;  // Queen Alia Airport / Desert Expressway

export const ROAD_WIDTH_WIDE = 20;
export const ROAD_WIDTH_STD = 16;

// Expanded International Airport runway (390m long!)
export const RUNWAY_Z = 155;
export const RUNWAY_X_START = 38;
export const RUNWAY_X_END = 428;
export const RUNWAY_WIDTH = 24;

// Commanding Amman Citadel Hill (Jabal al-Qal'a)
export const CITADEL_X = 280;
export const CITADEL_Z = -325;
export const CITADEL_HEIGHT = 34;

export interface SuburbDef {
  id: 'dabouq' | 'khalda' | 'tlaa_al_ali' | 'marka_east' | 'al_muqabalayn';
  nameAr: string;
  shortAr: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  theme: 'villas' | 'commercial' | 'campus' | 'solar' | 'broadcast';
  /** Connector road axis linking this suburb cleanly to the Grand Ring Highway */
  connector: { x1: number; z1: number; x2: number; z2: number };
}

export const SUBURB_DISTRICTS: SuburbDef[] = [
  {
    id: 'dabouq',
    nameAr: 'ضاحية دابوق',
    shortAr: 'دابوق',
    cx: -490,
    cz: -720,
    halfW: 120,
    halfD: 95,
    theme: 'villas',
    connector: { x1: -490, z1: -560, x2: -490, z2: -686 },
  },
  {
    id: 'khalda',
    nameAr: 'ضاحية خلدا',
    shortAr: 'خلدا',
    cx: -820,
    cz: -260,
    halfW: 110,
    halfD: 110,
    theme: 'commercial',
    connector: { x1: -640, z1: -260, x2: -768, z2: -260 },
  },
  {
    id: 'tlaa_al_ali',
    nameAr: 'تلاع العلي والجبيهة',
    shortAr: 'تلاع العلي',
    cx: 220,
    cz: -735,
    halfW: 145,
    halfD: 100,
    theme: 'campus',
    connector: { x1: 220, z1: -560, x2: 220, z2: -698 },
  },
  {
    id: 'marka_east',
    nameAr: 'ماركا الشرقية',
    shortAr: 'ماركا الشرقية',
    cx: 825,
    cz: -265,
    halfW: 115,
    halfD: 110,
    theme: 'solar',
    connector: { x1: 640, z1: -265, x2: 752, z2: -265 },
  },
  {
    id: 'al_muqabalayn',
    nameAr: 'المقابلين وبرج التلفزيون',
    shortAr: 'المقابلين',
    cx: -95,
    cz: 745,
    halfW: 145,
    halfD: 105,
    theme: 'broadcast',
    connector: { x1: -95, z1: 560, x2: -95, z2: 706 },
  },
];

export interface BridgeSpec {
  x: number;
  halfWidth: number;
  zHalfSpan: number;
  deckHeight: number;
  flatHalfSpan?: number;
}

// Abdoun Bridge soars straight and 100% level (y = 28m) across Wadi Abdoun (-76..+76) between twin mountains,
// with smooth elevated viaduct approach ramps descending gently down to y = 0.05 at z = ±192.
// Other low bridges span flush from North Corniche (-66) to South Corniche (+66).
// Outer Grand Ring Highway adds two wide 4-lane river bridges at x = ±640.
export const BRIDGES: BridgeSpec[] = [
  { x: ROAD_X_ABDOUN, halfWidth: 11.0, zHalfSpan: 192, flatHalfSpan: 76, deckHeight: 28.0 },
  { x: ROAD_X_WEST, halfWidth: 8.5, zHalfSpan: 56, flatHalfSpan: 34, deckHeight: 6.2 },
  { x: ROAD_X_EAST, halfWidth: 8.5, zHalfSpan: 56, flatHalfSpan: 34, deckHeight: 6.2 },
  { x: ROAD_X_FAR_EAST, halfWidth: 8.5, zHalfSpan: 56, flatHalfSpan: 34, deckHeight: 6.2 },
  { x: HIGHWAY_X_WEST, halfWidth: HIGHWAY_WIDTH * 0.5, zHalfSpan: 64, flatHalfSpan: 36, deckHeight: 7.4 },
  { x: HIGHWAY_X_EAST, halfWidth: HIGHWAY_WIDTH * 0.5, zHalfSpan: 64, flatHalfSpan: 36, deckHeight: 7.4 },
];

// Major signalized intersections used for live traffic lights, crosswalks, and AI car stopping
export interface IntersectionDef {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  phaseOffset: number;
}

export const INTERSECTIONS: IntersectionDef[] = (() => {
  const xs = [
    { x: ROAD_X_FAR_WEST, hw: ROAD_WIDTH_STD * 0.5 },
    { x: ROAD_X_WEST, hw: ROAD_WIDTH_STD * 0.5 },
    { x: ROAD_X_ABDOUN, hw: ROAD_WIDTH_WIDE * 0.5 },
    { x: ROAD_X_EAST, hw: ROAD_WIDTH_STD * 0.5 },
    { x: ROAD_X_FAR_EAST, hw: ROAD_WIDTH_STD * 0.5 },
  ];
  const zs = [
    { z: ROAD_Z_FAR_NORTH, hd: ROAD_WIDTH_STD * 0.5 },
    { z: ROAD_Z_NORTH_AVE, hd: ROAD_WIDTH_STD * 0.5 },
    { z: ROAD_Z_NORTH_CORNICHE, hd: ROAD_WIDTH_WIDE * 0.5 },
    { z: ROAD_Z_SOUTH_CORNICHE, hd: ROAD_WIDTH_WIDE * 0.5 },
    { z: ROAD_Z_SOUTH_AVE, hd: ROAD_WIDTH_STD * 0.5 },
    { z: ROAD_Z_FAR_SOUTH, hd: ROAD_WIDTH_STD * 0.5 },
  ];
  const out: IntersectionDef[] = [];
  zs.forEach((zr, zi) => {
    xs.forEach((xr, xi) => {
      out.push({
        x: xr.x,
        z: zr.z,
        halfW: xr.hw,
        halfD: zr.hd,
        phaseOffset: ((xi + zi) % 2) * 8.0,
      });
    });
  });
  return out;
})();

// Sweeping curved artificial river winding cleanly east-west through the center of Amman
export function getRiverCenterZ(x: number): number {
  return Math.sin(x * 0.0052) * 18;
}

export function getRiverDistance(x: number, z: number): number {
  return Math.abs(z - getRiverCenterZ(x));
}

export function isOnBridge(x: number, z: number): BridgeSpec | null {
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    if (Math.abs(x - b.x) <= b.halfWidth && Math.abs(z) <= b.zHalfSpan) {
      return b;
    }
  }
  return null;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Abdoun Bridge stays 100% straight and horizontal across the canyon valley (-flatHalf..+flatHalf),
// then descends smoothly down its mountain approach viaducts to meet the avenues flush at y = 0.05.
export function getBridgeDeckY(b: BridgeSpec, _x: number, z: number): number {
  const dz = Math.abs(z);
  const flatHalf = b.flatHalfSpan ?? (b.deckHeight > 14 ? 24 : 22);
  if (dz >= b.zHalfSpan) return 0.05;
  if (dz <= flatHalf) return b.deckHeight;
  const rampT = 1 - smoothstep(flatHalf, b.zHalfSpan, dz);
  return 0.05 + (b.deckHeight - 0.05) * rampT;
}

export function isOnHighway(x: number, z: number, margin = 0): boolean {
  const hwHalf = HIGHWAY_WIDTH * 0.5 + margin;
  const radialHalf = 12 + margin;

  // Grand Ring Highway loop
  if (
    x >= HIGHWAY_X_WEST - hwHalf &&
    x <= HIGHWAY_X_EAST + hwHalf &&
    (Math.abs(z - HIGHWAY_Z_NORTH) <= hwHalf || Math.abs(z - HIGHWAY_Z_SOUTH) <= hwHalf)
  ) {
    return true;
  }
  if (
    z >= HIGHWAY_Z_NORTH - hwHalf &&
    z <= HIGHWAY_Z_SOUTH + hwHalf &&
    (Math.abs(x - HIGHWAY_X_WEST) <= hwHalf || Math.abs(x - HIGHWAY_X_EAST) <= hwHalf)
  ) {
    return true;
  }

  // 4 Radial Expressways extending outward from the city grid past the Ring Highway
  if (
    x >= RADIAL_WEST_END - margin &&
    x <= ROAD_X_FAR_WEST + margin &&
    Math.abs(z - ROAD_Z_NORTH_CORNICHE) <= radialHalf
  ) {
    return true;
  }
  if (
    x >= ROAD_X_FAR_EAST - margin &&
    x <= RADIAL_EAST_END + margin &&
    Math.abs(z - ROAD_Z_NORTH_CORNICHE) <= radialHalf
  ) {
    return true;
  }
  if (
    z >= RADIAL_NORTH_END - margin &&
    z <= ROAD_Z_FAR_NORTH + margin &&
    Math.abs(x - ROAD_X_ABDOUN) <= radialHalf
  ) {
    return true;
  }
  if (
    z >= ROAD_Z_FAR_SOUTH - margin &&
    z <= RADIAL_SOUTH_END + margin &&
    Math.abs(x - ROAD_X_EAST) <= radialHalf
  ) {
    return true;
  }

  return false;
}

export function isInsideSuburb(x: number, z: number, pad = 0): SuburbDef | null {
  for (let i = 0; i < SUBURB_DISTRICTS.length; i++) {
    const s = SUBURB_DISTRICTS[i];
    if (
      x >= s.cx - s.halfW - pad &&
      x <= s.cx + s.halfW + pad &&
      z >= s.cz - s.halfD - pad &&
      z <= s.cz + s.halfD + pad
    ) {
      return s;
    }
  }
  return null;
}

export function isOnRoad(x: number, z: number, margin = 0): boolean {
  if (isOnHighway(x, z, margin)) return true;

  // Expanded east-west arterial connectors reaching the Grand Ring Highway
  if (x >= HIGHWAY_X_WEST - margin && x <= HIGHWAY_X_EAST + margin) {
    if (Math.abs(z - ROAD_Z_NORTH_CORNICHE) <= ROAD_WIDTH_WIDE * 0.5 + margin) return true;
    if (Math.abs(z - ROAD_Z_SOUTH_CORNICHE) <= ROAD_WIDTH_WIDE * 0.5 + margin) return true;
    if (Math.abs(z - ROAD_Z_NORTH_AVE) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
    if (Math.abs(z - ROAD_Z_SOUTH_AVE) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
  }
  if (x >= -385 - margin && x <= 390 + margin) {
    if (Math.abs(z - ROAD_Z_FAR_NORTH) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
    if (Math.abs(z - ROAD_Z_FAR_SOUTH) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
  }
  // North-south avenues extending to connect cleanly with the Grand Ring Highway
  if (z >= HIGHWAY_Z_NORTH - margin && z <= HIGHWAY_Z_SOUTH + margin) {
    if (Math.abs(x - ROAD_X_ABDOUN) <= ROAD_WIDTH_WIDE * 0.5 + margin) return true;
    if (Math.abs(x - ROAD_X_WEST) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
    if (Math.abs(x - ROAD_X_EAST) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
    if (Math.abs(x - ROAD_X_FAR_WEST) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
    if (Math.abs(x - ROAD_X_FAR_EAST) <= ROAD_WIDTH_STD * 0.5 + margin) return true;
  }
  // Suburb feeder connectors to the Ring Highway
  for (let i = 0; i < SUBURB_DISTRICTS.length; i++) {
    const c = SUBURB_DISTRICTS[i].connector;
    const minX = Math.min(c.x1, c.x2) - 8 - margin;
    const maxX = Math.max(c.x1, c.x2) + 8 + margin;
    const minZ = Math.min(c.z1, c.z2) - 8 - margin;
    const maxZ = Math.max(c.z1, c.z2) + 8 + margin;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  if (
    x >= RUNWAY_X_START - 20 - margin &&
    x <= RUNWAY_X_END + 20 + margin &&
    z >= RUNWAY_Z - 26 - margin &&
    z <= RUNWAY_Z + 85 + margin
  ) {
    return true;
  }
  return false;
}

// Sculpted limestone peak helper for dramatic Amman mountain silhouette
function peak(x: number, z: number, px: number, pz: number, rx: number, rz: number, h: number): number {
  const d = Math.hypot((x - px) / rx, (z - pz) / rz);
  if (d >= 1) return 0;
  const t = 1 - smoothstep(0.18, 1.0, d);
  const terrace = Math.sin(t * Math.PI * 5.0) * 0.035 * t;
  return h * (t * t * 0.35 + t * 0.65 + terrace);
}

export function getTerrainHeight(x: number, z: number): number {
  const rc = getRiverCenterZ(x);
  const dRiver = Math.abs(z - rc);

  // Cleanly excavated riverbed
  if (dRiver < RIVER_HALF_WIDTH + 6) {
    const bankT = smoothstep(RIVER_HALF_WIDTH - 2, RIVER_HALF_WIDTH + 5, dRiver);
    const baseDepth = -4.2 + bankT * 4.2;
    if (dRiver <= RIVER_HALF_WIDTH + 3) {
      return baseDepth;
    }
  }

  let h = 0;

  // Commanding Jabal al-Qal'a (Citadel Hill)
  const dCitadel = Math.hypot((x - CITADEL_X) * 0.78, (z - CITADEL_Z) * 1.05);
  if (dCitadel < 86) {
    const t = 1 - smoothstep(42, 86, dCitadel);
    h = Math.max(h, CITADEL_HEIGHT * t);
  }

  // Sculpted natural hill rising behind the outer south wall of the Roman Theater (never poking through the cavea!)
  const dTheaterHill = Math.hypot((x - 280) * 0.72, (z - -88) * 1.45);
  if (dTheaterHill < 34 && z < -72) {
    const t = 1 - smoothstep(10, 34, dTheaterHill);
    h = Math.max(h, 24 * t);
  }
  // Keep Roman Theater orchestra & concave seating bowl cleanly excavated (z <= -104)
  if (z < -104 && Math.hypot(x - 280, z - -158) < 58) {
    h = 0;
  }

  // Iconic Named Outer Highlands of Greater Amman framing the expanded 5.2km basin!
  const jabalPeaks = Math.max(
    peak(x, z, -760, -1180, 420, 280, 178),  // Far NW Dabouq / Al-Salt highlands
    peak(x, z, 200, -1280, 480, 280, 198),   // Far North Jerash / Jubaiha escarpment
    peak(x, z, 980, -1140, 420, 290, 212),   // Far NE Zarqa highlands
    peak(x, z, -1280, -560, 340, 420, 186),  // West Khalda / Al-Salt ridge
    peak(x, z, -1320, 480, 360, 440, 174),   // SW Na'ur hills
    peak(x, z, -560, 1220, 460, 290, 184),   // South Al-Muqabalayn / Yadudeh ridge
    peak(x, z, 540, 1260, 480, 280, 168),    // SE Queen Alia highway hills
    peak(x, z, 1340, -420, 360, 420, 178),   // East Marka desert escarpment
    peak(x, z, 1380, 520, 380, 420, 182),    // Far SE Sahab mountains
    peak(x, z, -1580, 120, 420, 520, 232),   // Far West snow-fed highlands
    peak(x, z, 1620, -820, 440, 480, 224)    // Far East horizon mountains
  );
  h = Math.max(h, jabalPeaks);
  h = Math.max(h, peak(x,z,-850,-1450,410,380,120));
  for (const [mx,mz,rx,rz,height] of [
    [-900,-2720,620,480,285],[300,-2850,580,450,340],[1300,-2580,500,540,265],
    [-950,2640,620,480,290],[200,2820,650,480,350],[1150,2520,520,490,260]
  ]) h = Math.max(h, peak(x,z,mx,mz,rx,rz,height));

  // Continuous dramatic outer ring of stratified Amman limestone mountains across the 5200m terrain
  const distFromCenter = Math.hypot(x * 0.88, z * 0.94);
  if (distFromCenter > 960) {
    const ringT = smoothstep(960, 1320, distFromCenter);
    const farT = smoothstep(1260, 2180, distFromCenter);
    const ridge =
      0.64 +
      Math.sin(x * 0.0044 + 0.4) * Math.cos(z * 0.0048 - 0.5) * 0.36 +
      Math.sin((x + z) * 0.0026) * 0.28 +
      Math.cos((x - z) * 0.0062) * 0.16;
    const fineRock = Math.sin(x * 0.018) * Math.cos(z * 0.016) * 0.09;
    const riverCorridor = smoothstep(48, 175, dRiver);
    const runwayApproach = x > 380 ? smoothstep(56, 175, Math.abs(z - RUNWAY_Z)) : 1;
    const northPass = Math.abs(x - ROAD_X_ABDOUN) < 62 && z < -420 ? smoothstep(22, 62, Math.abs(x - ROAD_X_ABDOUN)) : 1;
    const southPass = Math.abs(x - ROAD_X_EAST) < 62 && z > 420 ? smoothstep(22, 62, Math.abs(x - ROAD_X_EAST)) : 1;
    const rawHill = (ringT * 96 + farT * 188) * Math.max(0.28, ridge + fineRock);
    // Subtle limestone terrace steps characteristic of Amman hills
    const stepped = rawHill + Math.sin(rawHill * 0.18) * 2.8 * ringT;
    h = Math.max(h, stepped * riverCorridor * runwayApproach * northPass * southPass);
  }

  // Keep roads, highways, and suburb footprints inside the Greater Amman basin strictly level
  if (Math.abs(x) < 1040 && Math.abs(z) < 960 && (isOnRoad(x, z, 6) || isInsideSuburb(x, z, 18) !== null)) {
    h = 0;
  }

  // A volcanic island, with a lagoon separating its cliffs from the mainland.
  const berk = EXPANSION_SITES.berk;
  const islandD = Math.hypot(x - berk.x, z - berk.z);
  if (islandD < 360) {
    const island = berk.height;
    const shore = 1 - smoothstep(145, 195, islandD);
    const lagoon = 1 - smoothstep(280, 360, islandD);
    h = h * (1 - lagoon) + (-18 + (island + 18) * shore) * lagoon;
  }
  // A broad cone and a smaller shoulder frame the Japanese quarter.
  const fujiD = Math.hypot(x / 1.12, z + 1900);
  if (fujiD < 330) {
    const cone = 260 * Math.pow(1 - smoothstep(20, 330, fujiD), 1.35);
    h = Math.max(h, cone);
  }
  for (const site of [EXPANSION_SITES.japan, EXPANSION_SITES.dexter, EXPANSION_SITES.base, EXPANSION_SITES.airport, EXPANSION_SITES.harbor, EXPANSION_SITES.alpine, EXPANSION_SITES.valley, EXPANSION_SITES.sports, EXPANSION_SITES.maya, EXPANSION_SITES.palace, EXPANSION_SITES.castle]) {
    const d = Math.hypot(x - site.x, z - site.z);
    const blend = 1 - smoothstep(site.radius, site.radius + 85, d);
    h = h * (1 - blend) + site.height * blend;
  }
  // Two coastal shelves open onto the sea.
  const coast = smoothstep(1700, 2050, Math.abs(x));
  h = h * (1 - coast) - 20 * coast;
  return h;
}

export function getDriveSurfaceHeight(x: number, z: number, currentY?: number): number {
  if(insideGlassPassage(x,z) && currentY!==undefined && currentY<GLASS_PASSAGE.floor+3.2) return GLASS_PASSAGE.floor;
  const palace=EXPANSION_SITES.palace, px=x-palace.x, pz=z-palace.z;
  if(Math.abs(px)<=3.1 && pz<=-7 && pz>=-23.8) {
    const step=pz<=-19 ? 14 : Math.min(14,Math.floor((-7-pz)/12*14)+1);
    return palace.height+0.18+step*0.3;
  }
  if(Math.abs(px)<=48 && pz>=-25 && pz<=22) return palace.height+0.18;
  const castle=EXPANSION_SITES.castle;
  if(Math.abs(x-castle.x)<=26.5 && Math.abs(z-castle.z)<=27.5) return castle.height+0.16;
  const dexter=EXPANSION_SITES.dexter, dx=x-dexter.x, dz=z-dexter.z;
  if(dx>=-64.7 && dx<=-62.3 && dz<=13 && dz>=-2.84) {
    const step=Math.min(22,Math.floor((13-dz)/.72)+1);
    return dexter.height+step*.2;
  }
  if(currentY!==undefined && currentY>dexter.height+3.7 &&
    ((dx>=-62.5 && dx<=14.5 && dz>=-25.5 && dz<=-2.5) ||
     (dx>=-65.2 && dx<=-61.2 && dz>=-5.3 && dz<=-2.3))) return dexter.height+4.475;
  if(dx>=-71 && dx<=51 && dz>=-34 && dz<=34) return dexter.height+.24;
  const maya=EXPANSION_SITES.maya;
  const mx=x-maya.x, mz=z-maya.z;
  if(Math.abs(mx)<6 && mz>=13 && mz<=51) return maya.height+Math.min(21.6,Math.max(0,Math.floor((51-mz)/38*60)*0.36));
  const edge=Math.max(Math.abs(mx),Math.abs(mz));
  if(edge<43) return maya.height+Math.min(9,Math.floor((43-edge)/3.3)+1)*2.4;
  const berk = EXPANSION_SITES.berk;
  if(Math.abs(x-berk.x)<7.5 && z>=berk.z+77.5 && z<=berk.z+132.5) return berk.height+0.46;
  const japan=EXPANSION_SITES.japan;
  if(Math.abs(x-japan.x)<=130 && Math.abs(z-japan.z)<=120) return japan.height+0.32;
  const base=EXPANSION_SITES.base;
  if(Math.abs(x-base.x)<=115 && Math.abs(z-base.z)<=100) return base.height+0.24;
  const airport=EXPANSION_SITES.airport;
  if(Math.abs(x-airport.x)<=195 && Math.abs(z-airport.z-35)<=18) return airport.height+0.22;
  if (Math.abs(x - berk.x) < 6.5 && z >= berk.z + 157 && z <= berk.z + 332) {
    return Math.max(6.1, getTerrainHeight(x, z));
  }
  const bridge = isOnBridge(x, z);
  if (bridge) {
    const deckY = getBridgeDeckY(bridge, x, z);
    // Allow driving cleanly underneath high suspended bridges (e.g. Corniche passing beneath Abdoun Bridge)
    if (currentY !== undefined && deckY > 10 && Math.abs(currentY - deckY) > 7.5 && currentY < deckY - 3) {
      return getTerrainHeight(x, z);
    }
    return deckY;
  }
  return getTerrainHeight(x, z);
}

export function getFlightGroundHeight(x:number,z:number,y:number):number {
  const b=isOnBridge(x,z);
  if(b) {
    const deck=getBridgeDeckY(b,x,z);
    if(deck>10 && y<deck+0.7) return Math.max(WATER_LEVEL+0.2,getTerrainHeight(x,z));
  }
  return Math.max(WATER_LEVEL+0.2,getDriveSurfaceHeight(x,z,y));
}

export function getSurfaceNormal(
  x: number,
  z: number
): { nx: number; ny: number; nz: number } {
  const eps = 1.0;
  const hL = getDriveSurfaceHeight(x - eps, z);
  const hR = getDriveSurfaceHeight(x + eps, z);
  const hD = getDriveSurfaceHeight(x, z - eps);
  const hU = getDriveSurfaceHeight(x, z + eps);
  const dx = hL - hR;
  const dz = hD - hU;
  const dy = 2 * eps;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { nx: dx / len, ny: dy / len, nz: dz / len };
}

export interface FlatZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Generous exclusion pads so NO random house EVER blocks a major landmark or hand-crafted suburb!
export const LANDMARK_ZONES: FlatZone[] = [
  { minX: -236, maxX: -48, minZ: -242, maxZ: -80 },  // Abdali Boulevard & Rotana + 2040 Towers
  { minX: -12, maxX: 156, minZ: -240, maxZ: -82 },   // King Abdullah I Mosque grand courtyard
  { minX: 196, maxX: 368, minZ: -242, maxZ: -82 },   // Roman Theater, Hashemite Plaza & Odeon
  { minX: 192, maxX: 368, minZ: -380, maxZ: -268 },  // Amman Citadel Hilltop
  { minX: -232, maxX: -52, minZ: 84, maxZ: 240 },    // Amman International Stadium & Sports Park
  { minX: 20, maxX: 446, minZ: 102, maxZ: 244 },     // Amman International Airport & Vertiport
  { minX: -368, maxX: -264, minZ: -240, maxZ: -82 }, // Amman 2040 West Sky-District
  { minX: 196, maxX: 368, minZ: -50, maxZ: 50 },     // Reserved wide riverfront sightline
  { minX: -24, maxX: 158, minZ: -52, maxZ: 52 },     // Central Corniche Park vista
  ...SUBURB_DISTRICTS.map((s) => ({
    minX: s.cx - s.halfW - 14,
    maxX: s.cx + s.halfW + 14,
    minZ: s.cz - s.halfD - 14,
    maxZ: s.cz + s.halfD + 14,
  })),
];

export function isInsideLandmarkZone(x: number, z: number, pad = 6): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const r = LANDMARK_ZONES[i];
    if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
      return true;
    }
  }
  return false;
}

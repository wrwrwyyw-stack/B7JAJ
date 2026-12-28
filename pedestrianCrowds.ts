import { getDriveSurfaceHeight } from './terrain.ts';

export type CrowdHeadwearKind = 'none' | 'hair' | 'hijab' | 'keffiyeh' | 'cap';
export type CrowdBehavior = 'stroll_boulevard' | 'stroll_plaza' | 'cluster_chat' | 'seated_theater';

export interface CrowdAgent {
  id: number;
  behavior: CrowdBehavior;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseZ: number;
  dir: number;
  speed: number;
  phase: number;
  yaw: number;
  minCoord: number;
  maxCoord: number;
  lateralOffset: number;
  heightScale: number;
  widthScale: number;
  outfitIdx: number;
  pantsIdx: number;
  skinIdx: number;
  headwearIdx: number;
  headwearKind: CrowdHeadwearKind;
}

export interface CrowdPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bobY: number;
  legSwingL: number;
  legSwingR: number;
  armSwingL: number;
  armSwingR: number;
  armRaiseL: number;
  armRaiseR: number;
  torsoLeanX: number;
  torsoSwayZ: number;
  seated: boolean;
}

export const CROWD_OUTFIT_COLORS = [
  0xe8eef5, 0x2f5f8f, 0x3b6e57, 0xb8523f, 0xd4a24c,
  0x262d38, 0x7c4f6b, 0xc7bfb0, 0x4b7f8c, 0x6b3f36,
];

export const CROWD_PANTS_COLORS = [
  0x1e2530, 0x2e3b4e, 0x4d463c, 0x35353a, 0x5c5346,
];

export const CROWD_SKIN_COLORS = [
  0xe7c2a2, 0xdcb18d, 0xcf9e79, 0xbd8b67, 0xf0d2b6,
];

export const CROWD_HEADWEAR_COLORS = [
  0x1d1a18, 0x3b2c22, 0xf2ece1, 0xa8282b, 0x2b3f54, 0xd9cbb8, 0x4e5d4e,
];

// Deterministic PRNG so crowd layouts match identically between server/tests/browser runs
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEADWEAR_KINDS: CrowdHeadwearKind[] = ['hair', 'hair', 'hijab', 'hijab', 'keffiyeh', 'cap', 'none'];

export function generateCityCrowds(): CrowdAgent[] {
  const rng = mulberry32(20260912);
  const agents: CrowdAgent[] = [];
  let id = 0;

  // 1. Abdali Boulevard Promenade strollers (center around x=-142, z=-162, east-west spine)
  for (let i = 0; i < 120; i++) {
    const laneSide = rng() > 0.5 ? 1 : -1;
    const baseZ = -162 + laneSide * (3.2 + rng() * 9.5);
    const x = -205 + rng() * 126;
    const y = getDriveSurfaceHeight(x, baseZ);
    const dir = rng() > 0.5 ? 1 : -1;
    const kind = HEADWEAR_KINDS[Math.floor(rng() * HEADWEAR_KINDS.length)];
    agents.push({
      id: id++,
      behavior: 'stroll_boulevard',
      x,
      y,
      z: baseZ,
      baseX: x,
      baseZ,
      dir,
      speed: 1.1 + rng() * 1.15,
      phase: rng() * Math.PI * 2,
      yaw: dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      minCoord: -206,
      maxCoord: -78,
      lateralOffset: (rng() - 0.5) * 0.4,
      heightScale: 0.9 + rng() * 0.22,
      widthScale: 0.88 + rng() * 0.22,
      outfitIdx: Math.floor(rng() * CROWD_OUTFIT_COLORS.length),
      pantsIdx: Math.floor(rng() * CROWD_PANTS_COLORS.length),
      skinIdx: Math.floor(rng() * CROWD_SKIN_COLORS.length),
      headwearIdx: kind === 'keffiyeh' ? 3 : Math.floor(rng() * CROWD_HEADWEAR_COLORS.length),
      headwearKind: kind,
    });
  }

  // 2. Hashemite Plaza walkers & chatting clusters (in front of Roman Theater: x=280, z=-158)
  for (let i = 0; i < 110; i++) {
    const isChat = i < 42;
    const clusterAngle = (Math.floor(i / 4) * 2.13) % (Math.PI * 2);
    const cx = isChat ? 280 + Math.cos(clusterAngle) * (12 + (i % 3) * 8) : 244 + rng() * 72;
    const cz = isChat ? -200 + Math.sin(clusterAngle) * (7 + (i % 2) * 6) : -224 + rng() * 36;
    const x = isChat ? cx + Math.cos((i % 4) * Math.PI * 0.5) * 1.3 : cx;
    const z = isChat ? cz + Math.sin((i % 4) * Math.PI * 0.5) * 1.3 : cz;
    const y = getDriveSurfaceHeight(x, z);
    const dir = rng() > 0.5 ? 1 : -1;
    const kind = HEADWEAR_KINDS[Math.floor(rng() * HEADWEAR_KINDS.length)];
    agents.push({
      id: id++,
      behavior: isChat ? 'cluster_chat' : 'stroll_plaza',
      x,
      y,
      z,
      baseX: x,
      baseZ: z,
      dir,
      speed: isChat ? 0 : 0.85 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      yaw: isChat ? Math.atan2(cx - x, cz - z) : (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
      minCoord: 242,
      maxCoord: 318,
      lateralOffset: (rng() - 0.5) * 0.8,
      heightScale: 0.9 + rng() * 0.22,
      widthScale: 0.88 + rng() * 0.22,
      outfitIdx: Math.floor(rng() * CROWD_OUTFIT_COLORS.length),
      pantsIdx: Math.floor(rng() * CROWD_PANTS_COLORS.length),
      skinIdx: Math.floor(rng() * CROWD_SKIN_COLORS.length),
      headwearIdx: kind === 'keffiyeh' ? 3 : Math.floor(rng() * CROWD_HEADWEAR_COLORS.length),
      headwearKind: kind,
    });
  }

  // 3. Roman Theater Cavea seated spectators (aligned along curved tiers facing the stage)
  const theaterBaseY = getDriveSurfaceHeight(280, -158);
  for (let i = 0; i < 80; i++) {
    const tierFrac = rng();
    const radius = 19 + tierFrac * 33;
    const ang = 0.2 + rng() * (Math.PI - 0.4);
    const x = 280 + Math.cos(ang) * radius;
    const z = -158 + Math.sin(ang) * radius;
    // Matches the cavea seating slope from landmarks3d.ts (16->2.2m to 56.5->30.8m)
    const y = theaterBaseY + 2.2 + ((radius - 16) / (56.5 - 16)) * (30.8 - 2.2) - 0.35;
    const kind = HEADWEAR_KINDS[Math.floor(rng() * HEADWEAR_KINDS.length)];
    agents.push({
      id: id++,
      behavior: 'seated_theater',
      x,
      y,
      z,
      baseX: x,
      baseZ: z,
      dir: 1,
      speed: 0,
      phase: rng() * Math.PI * 2,
      yaw: Math.atan2(280 - x, -158 - z),
      minCoord: 0,
      maxCoord: 0,
      lateralOffset: 0,
      heightScale: 0.9 + rng() * 0.18,
      widthScale: 0.9 + rng() * 0.18,
      outfitIdx: Math.floor(rng() * CROWD_OUTFIT_COLORS.length),
      pantsIdx: Math.floor(rng() * CROWD_PANTS_COLORS.length),
      skinIdx: Math.floor(rng() * CROWD_SKIN_COLORS.length),
      headwearIdx: kind === 'keffiyeh' ? 3 : Math.floor(rng() * CROWD_HEADWEAR_COLORS.length),
      headwearKind: kind,
    });
  }

  return agents;
}

export function stepCrowdAgent(agent: CrowdAgent, dt: number, time: number, out: CrowdPose): void {
  if (agent.behavior === 'seated_theater') {
    const cheer = Math.sin(time * 2.1 + agent.phase) > 0.72;
    out.x = agent.baseX;
    out.y = agent.y;
    out.z = agent.baseZ;
    out.yaw = agent.yaw + Math.sin(time * 0.6 + agent.phase) * 0.08;
    out.bobY = Math.sin(time * 1.4 + agent.phase) * 0.025;
    out.legSwingL = -1.45;
    out.legSwingR = -1.45;
    out.armSwingL = cheer ? -2.4 : -0.4;
    out.armSwingR = cheer ? -2.4 : -0.4;
    out.armRaiseL = cheer ? 0.35 + Math.sin(time * 6 + agent.phase) * 0.14 : 0.08;
    out.armRaiseR = cheer ? 0.35 + Math.cos(time * 6 + agent.phase) * 0.14 : 0.08;
    out.torsoLeanX = 0.06;
    out.torsoSwayZ = Math.sin(time * 0.9 + agent.phase) * 0.03;
    out.seated = true;
    return;
  }

  if (agent.behavior === 'cluster_chat') {
    const g = Math.sin(time * 2.4 + agent.phase);
    out.x = agent.baseX;
    out.y = agent.y;
    out.z = agent.baseZ;
    out.yaw = agent.yaw + Math.sin(time * 0.8 + agent.phase) * 0.14;
    out.bobY = Math.abs(Math.sin(time * 1.6 + agent.phase)) * 0.02;
    out.legSwingL = 0;
    out.legSwingR = 0;
    out.armSwingL = g * 0.25;
    out.armSwingR = -g * 0.32;
    out.armRaiseL = 0.06;
    out.armRaiseR = 0.06 + Math.max(0, g) * 0.14;
    out.torsoLeanX = 0.03 * Math.sin(time * 1.2 + agent.phase);
    out.torsoSwayZ = 0.025 * Math.cos(time * 1.1 + agent.phase);
    out.seated = false;
    return;
  }

  // Walking behaviors (boulevard & plaza)
  agent.x += agent.dir * agent.speed * dt;
  if (agent.x > agent.maxCoord) {
    agent.x = agent.maxCoord;
    agent.dir = -1;
  } else if (agent.x < agent.minCoord) {
    agent.x = agent.minCoord;
    agent.dir = 1;
  }
  const stridePhase = time * (agent.speed * 4.2) + agent.phase;
  const stride = Math.sin(stridePhase);
  const z = agent.baseZ + Math.sin(time * 0.5 + agent.phase) * 0.18;
  agent.z = z;
  agent.y = getDriveSurfaceHeight(agent.x, z);
  agent.yaw = agent.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

  out.x = agent.x;
  out.y = agent.y;
  out.z = z;
  out.yaw = agent.yaw;
  out.bobY = Math.abs(Math.sin(stridePhase)) * 0.06;
  out.legSwingL = stride * 0.52;
  out.legSwingR = -stride * 0.52;
  out.armSwingL = -stride * 0.42;
  out.armSwingR = stride * 0.42;
  out.armRaiseL = 0.05;
  out.armRaiseR = 0.05;
  out.torsoLeanX = 0.04;
  out.torsoSwayZ = Math.cos(stridePhase) * 0.03;
  out.seated = false;
}

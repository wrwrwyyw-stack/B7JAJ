import { SeasonId, WeatherPreset } from './types';

export interface SeasonVisualPalette {
  id: SeasonId;
  labelAr: string;
  labelEn: string;
  /** Multiplier/tint applied to instanced tree & shrub materials */
  oliveTint: number;
  cypressTint: number;
  jacarandaTint: number;
  palmTint: number;
  grassTint: number;
  terrainTint: number;
  roofTint: number;
  /** Ambient atmosphere shift blended gently into sky & sun */
  skyWarmthTint: number;
  skyWarmthStrength: number;
  /** Water surface tint (deep turquoise -> crisp alpine blue) */
  waterTintR: number;
  waterTintG: number;
  waterTintB: number;
  /** Ambient seasonal floating particles (petals / falling leaves / light flurries) */
  ambientParticleColor: number;
  ambientParticleKind: 'petals' | 'none' | 'leaves' | 'flurries';
  ambientParticleSpeedY: number;
  ambientParticleDriftX: number;
  /** Baseline snow dusting intensity (0..1) */
  baseSnowCover: number;
}

export const SEASONS: SeasonVisualPalette[] = [
  {
    id: 'spring',
    labelAr: 'الربيع',
    labelEn: 'Spring',
    oliveTint: 0x5c8c42,
    cypressTint: 0x2d6235,
    jacarandaTint: 0xa474f0,
    palmTint: 0x3b8c42,
    grassTint: 0xdff5cc,
    terrainTint: 0xe6f2dc,
    roofTint: 0xc2b6a2,
    skyWarmthTint: 0xffeef6,
    skyWarmthStrength: 0.08,
    waterTintR: 0.05,
    waterTintG: 0.36,
    waterTintB: 0.48,
    ambientParticleColor: 0xe6b8ff,
    ambientParticleKind: 'petals',
    ambientParticleSpeedY: 2.2,
    ambientParticleDriftX: 4.5,
    baseSnowCover: 0,
  },
  {
    id: 'summer',
    labelAr: 'الصيف',
    labelEn: 'Summer',
    oliveTint: 0x456b38,
    cypressTint: 0x254f2d,
    jacarandaTint: 0x8b6ad6,
    palmTint: 0x2f7539,
    grassTint: 0xedf0d0,
    terrainTint: 0xfff5e0,
    roofTint: 0xd1c4ae,
    skyWarmthTint: 0xfff1d6,
    skyWarmthStrength: 0.1,
    waterTintR: 0.04,
    waterTintG: 0.34,
    waterTintB: 0.46,
    ambientParticleColor: 0xfff4c2,
    ambientParticleKind: 'none',
    ambientParticleSpeedY: 0,
    ambientParticleDriftX: 0,
    baseSnowCover: 0,
  },
  {
    id: 'autumn',
    labelAr: 'الخريف',
    labelEn: 'Autumn',
    oliveTint: 0xc77e28,
    cypressTint: 0x8a5824,
    jacarandaTint: 0xd94e2a,
    palmTint: 0x9c7b2c,
    grassTint: 0xd9be8c,
    terrainTint: 0xebd7b5,
    roofTint: 0xbba890,
    skyWarmthTint: 0xffc88f,
    skyWarmthStrength: 0.18,
    waterTintR: 0.05,
    waterTintG: 0.27,
    waterTintB: 0.36,
    ambientParticleColor: 0xe68432,
    ambientParticleKind: 'leaves',
    ambientParticleSpeedY: 3.4,
    ambientParticleDriftX: 8.5,
    baseSnowCover: 0,
  },
  {
    id: 'winter',
    labelAr: 'الشتاء',
    labelEn: 'Winter',
    oliveTint: 0xaabcc9,
    cypressTint: 0x5c7582,
    jacarandaTint: 0x949eb0,
    palmTint: 0x627d7a,
    grassTint: 0xdce8f2,
    terrainTint: 0xe4edf7,
    roofTint: 0xf2f7fc,
    skyWarmthTint: 0xcce2ff,
    skyWarmthStrength: 0.2,
    waterTintR: 0.06,
    waterTintG: 0.26,
    waterTintB: 0.4,
    ambientParticleColor: 0xf2f8ff,
    ambientParticleKind: 'flurries',
    ambientParticleSpeedY: 5.5,
    ambientParticleDriftX: 3.8,
    baseSnowCover: 0.72,
  },
];

export function getSeasonPalette(id: SeasonId): SeasonVisualPalette {
  return SEASONS.find((s) => s.id === id) ?? SEASONS[1];
}

/** Linearly blends two 24-bit RGB hex colors (t clamped 0..1). */
export function blendHexColor(hexA: number, hexB: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const rA = (hexA >> 16) & 255;
  const gA = (hexA >> 8) & 255;
  const bA = hexA & 255;
  const rB = (hexB >> 16) & 255;
  const gB = (hexB >> 8) & 255;
  const bB = hexB & 255;
  const r = Math.round(rA + (rB - rA) * k);
  const g = Math.round(gA + (gB - gA) * k);
  const b = Math.round(bA + (bB - bA) * k);
  return (r << 16) | (g << 8) | b;
}

/** Computes effective ground/roof snow cover combining season baseline and active snowfall. */
export function computeEffectiveSnowCover(season: SeasonId, activeSnowFactor: number): number {
  const base = getSeasonPalette(season).baseSnowCover;
  return Math.max(0, Math.min(1, Math.max(base, activeSnowFactor)));
}

/** Suggests a natural weather transition when user switches season (never overriding rain/night unexpectedly). */
export function resolveWeatherForSeasonChange(season: SeasonId, currentWeather: WeatherPreset): WeatherPreset {
  if (season === 'winter' && currentWeather === 'sandstorm') return 'snow';
  if (season === 'summer' && currentWeather === 'snow') return 'sunny';
  if (season === 'spring' && currentWeather === 'snow') return 'sunny';
  if (season === 'autumn' && currentWeather === 'snow') return 'sunset';
  return currentWeather;
}

/** Returns resolved seasonal surface colors blended with any active snowfall dusting. */
export function resolveSeasonSurfaceColors(season: SeasonId, activeSnowFactor: number) {
  const p = getSeasonPalette(season);
  const extraSnow = Math.max(0, Math.min(1, activeSnowFactor));
  return {
    olive: blendHexColor(p.oliveTint, 0xdce6ee, extraSnow * 0.72),
    cypress: blendHexColor(p.cypressTint, 0x8ea4b5, extraSnow * 0.65),
    jacaranda: blendHexColor(p.jacarandaTint, 0xd8e1eb, extraSnow * 0.72),
    palm: blendHexColor(p.palmTint, 0x99aeb8, extraSnow * 0.58),
    grass: blendHexColor(p.grassTint, 0xf2f7fc, extraSnow * 0.85),
    terrain: blendHexColor(p.terrainTint, 0xf0f6fc, extraSnow * 0.78),
    roof: blendHexColor(p.roofTint, 0xf7fbff, extraSnow * 0.92),
    snowCover: computeEffectiveSnowCover(season, extraSnow),
  };
}

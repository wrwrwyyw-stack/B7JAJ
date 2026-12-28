import { WeatherPreset } from './types';

export type LightingPresetId = 'sunrise' | 'golden' | 'midnight' | 'noon';

export interface LightingPresetDef {
  id: LightingPresetId;
  labelAr: string;
  labelEn: string;
  hour: number;
  weather: WeatherPreset;
  /** Hour tolerance around preset.hour to highlight button as active */
  matchToleranceH: number;
}

export const LIGHTING_PRESETS: LightingPresetDef[] = [
  {
    id: 'sunrise',
    labelAr: 'شروق الشمس',
    labelEn: 'Sunrise',
    hour: 6.25,
    weather: 'sunny',
    matchToleranceH: 0.65,
  },
  {
    id: 'noon',
    labelAr: 'الظهيرة',
    labelEn: 'Noon',
    hour: 12.0,
    weather: 'sunny',
    matchToleranceH: 0.9,
  },
  {
    id: 'golden',
    labelAr: 'الساعة الذهبية',
    labelEn: 'Golden Hour',
    hour: 17.5,
    weather: 'sunset',
    matchToleranceH: 0.75,
  },
  {
    id: 'midnight',
    labelAr: 'منتصف الليل نيون',
    labelEn: 'Midnight Neon',
    hour: 0.0,
    weather: 'night',
    matchToleranceH: 1.0,
  },
];

export function getLightingPresetDef(id: LightingPresetId): LightingPresetDef {
  return LIGHTING_PRESETS.find((p) => p.id === id) ?? LIGHTING_PRESETS[1];
}

/** Circular distance between two hours on a 24-hour clock (0..12). */
export function hourCircularDistance(a: number, b: number): number {
  const normA = ((a % 24) + 24) % 24;
  const normB = ((b % 24) + 24) % 24;
  const diff = Math.abs(normA - normB);
  return Math.min(diff, 24 - diff);
}

/**
 * Determines which quick-select lighting preset is currently active,
 * or null if the user scrubbed to a custom hour or an overcast weather preset.
 */
export function getActiveLightingPreset(weather: WeatherPreset, hour: number): LightingPresetId | null {
  if (weather === 'rain' || weather === 'snow' || weather === 'sandstorm') return null;

  for (const preset of LIGHTING_PRESETS) {
    if (preset.weather !== weather) continue;
    if (hourCircularDistance(hour, preset.hour) <= preset.matchToleranceH) {
      return preset.id;
    }
  }
  return null;
}

/** Returns true when hour falls in the Midnight Neon window (23:00–02:15). */
export function isMidnightNeonHour(hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return h >= 23.0 || h <= 2.25;
}

/** Returns 0..1 sunrise dawn factor peaking at 06:25. */
export function getSunriseFactor(hour: number): number {
  const dist = hourCircularDistance(hour, 6.25);
  return Math.max(0, 1 - dist / 1.5);
}

/** Resolves weather preset when the user manually scrubs the time-of-day slider. */
export function resolveWeatherForSliderHour(current: WeatherPreset, hour: number): WeatherPreset {
  if (current === 'rain' || current === 'snow' || current === 'sandstorm') return current;
  const h = ((hour % 24) + 24) % 24;
  if (h >= 20.0 || h < 5.25) return 'night';
  if (h >= 17.0 && h < 20.0) return 'sunset';
  return 'sunny';
}

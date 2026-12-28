import { QualityConfig, QualityMode, ResolvedQualityTier } from './types';

export const QUALITY_STORAGE_KEY = 'amman3d.qualityMode.v1';
export const SHARPEN_STORAGE_KEY = 'amman3d.aiSharpen.v1';

export const QUALITY_TIERS: Record<ResolvedQualityTier, QualityConfig> = {
  low: {
    tier: 'low',
    labelAr: 'منخفض',
    pixelRatioCap: 0.9,
    shadows: false,
    shadowMapSize: 512,
    shadowFrustum: 180,
    fogFarScale: 0.82,
    trafficCount: 16,
    particleRatio: 0.35,
    bloomEnabled: false,
    aiSharpenDefault: true,
    descAr: 'أعلى سلاسة · بدون ظلال أو توهج',
  },
  medium: {
    tier: 'medium',
    labelAr: 'متوسط',
    pixelRatioCap: 1.15,
    shadows: true,
    shadowMapSize: 1024,
    shadowFrustum: 220,
    fogFarScale: 0.92,
    trafficCount: 28,
    particleRatio: 0.65,
    bloomEnabled: false,
    aiSharpenDefault: true,
    descAr: 'ظلال قياسية · حركة مرور متوازنة',
  },
  high: {
    tier: 'high',
    labelAr: 'عالي',
    pixelRatioCap: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    shadowFrustum: 245,
    fogFarScale: 1.04,
    trafficCount: 40,
    particleRatio: 0.9,
    bloomEnabled: true,
    aiSharpenDefault: true,
    descAr: 'ظلال ناعمة عالية الدقة · توهج ليلي',
  },
  ultra: {
    tier: 'ultra',
    labelAr: 'فائق',
    pixelRatioCap: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    shadowFrustum: 290,
    fogFarScale: 1.24,
    trafficCount: 54,
    particleRatio: 1.0,
    bloomEnabled: true,
    aiSharpenDefault: true,
    descAr: 'أقصى مدى رؤية وظلال وازدحام مروري',
  },
};

const TIER_ORDER: ResolvedQualityTier[] = ['low', 'medium', 'high', 'ultra'];
const VALID_MODES = new Set<QualityMode>(['auto', 'low', 'medium', 'high', 'ultra']);

export function parseQualityMode(raw: string | null | undefined): QualityMode {
  if (raw && VALID_MODES.has(raw as QualityMode)) {
    return raw as QualityMode;
  }
  return 'auto';
}

export function loadSavedQualityMode(): QualityMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    return parseQualityMode(window.localStorage.getItem(QUALITY_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

export function saveQualityMode(mode: QualityMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(QUALITY_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors in private/restricted browsers
  }
}

export function loadSavedAiSharpen(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(SHARPEN_STORAGE_KEY);
    if (raw === null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

export function saveAiSharpen(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SHARPEN_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors in private/restricted browsers
  }
}

export interface AiDirectorState {
  currentTier: ResolvedQualityTier;
  lowFpsSeconds: number;
  highFpsSeconds: number;
  cooldownSeconds: number;
  statusAr: string;
}

export function createAiDirectorState(initialTier: ResolvedQualityTier = 'high'): AiDirectorState {
  return {
    currentTier: initialTier,
    lowFpsSeconds: 0,
    highFpsSeconds: 0,
    cooldownSeconds: 2.5,
    statusAr: 'المحسن الذكي نشط',
  };
}

export function getQualityConfig(tier: ResolvedQualityTier): QualityConfig {
  return QUALITY_TIERS[tier];
}

// Evaluate adaptive graphics scaling without thrashing
export function evaluateAiQuality(
  state: AiDirectorState,
  mode: QualityMode,
  fps: number,
  dt: number,
  isSoftwareGl: boolean
): { tier: ResolvedQualityTier; changed: boolean; statusAr: string } {
  if (mode !== 'auto') {
    const changed = state.currentTier !== mode;
    state.currentTier = mode;
    state.lowFpsSeconds = 0;
    state.highFpsSeconds = 0;
    state.statusAr = `وضع يدوي: ${QUALITY_TIERS[mode].labelAr}`;
    return { tier: mode, changed, statusAr: state.statusAr };
  }

  // On software WebGL, stay stable on low cost without flickering
  if (isSoftwareGl) {
    state.currentTier = 'low';
    state.statusAr = 'توافق برمجي مستقر';
    return { tier: 'low', changed: false, statusAr: state.statusAr };
  }

  if (state.cooldownSeconds > 0) {
    state.cooldownSeconds = Math.max(0, state.cooldownSeconds - dt);
    return { tier: state.currentTier, changed: false, statusAr: state.statusAr };
  }

  const idx = TIER_ORDER.indexOf(state.currentTier);
  let changed = false;

  if (fps > 1 && fps < 30) {
    state.lowFpsSeconds += dt;
    state.highFpsSeconds = 0;
    if (state.lowFpsSeconds >= 2.2 && idx > 0) {
      state.currentTier = TIER_ORDER[idx - 1];
      state.lowFpsSeconds = 0;
      state.cooldownSeconds = 4.0;
      state.statusAr = `خفّض الذكاء الجودة إلى ${QUALITY_TIERS[state.currentTier].labelAr} للسلاسة`;
      changed = true;
    }
  } else if (fps >= 54) {
    state.highFpsSeconds += dt;
    state.lowFpsSeconds = 0;
    if (state.highFpsSeconds >= 4.0 && idx < TIER_ORDER.length - 1) {
      state.currentTier = TIER_ORDER[idx + 1];
      state.highFpsSeconds = 0;
      state.cooldownSeconds = 5.0;
      state.statusAr = `رفع الذكاء الجودة إلى ${QUALITY_TIERS[state.currentTier].labelAr}`;
      changed = true;
    }
  } else {
    state.lowFpsSeconds = Math.max(0, state.lowFpsSeconds - dt * 0.5);
    state.highFpsSeconds = Math.max(0, state.highFpsSeconds - dt * 0.5);
    state.statusAr = `أداء متوازن · ${QUALITY_TIERS[state.currentTier].labelAr}`;
  }

  return { tier: state.currentTier, changed, statusAr: state.statusAr };
}

import { VehicleMode } from './types';

export type DofPreset = 'off' | 'portrait' | 'tilt-shift' | 'cinematic';

export type PhotoFilterId =
  | 'natural'
  | 'golden'
  | 'cinema'
  | 'bw'
  | 'vintage'
  | 'amman2040';

export type PhotoFrameId = 'none' | 'letterbox' | 'polaroid' | 'viewfinder';

export type CameraAngleId =
  | 'orbit'
  | 'low_hero'
  | 'aerial'
  | 'side_profile'
  | 'front_showcase'
  | 'dutch_cinema';

export interface CameraAngleDef {
  id: CameraAngleId;
  labelAr: string;
  yawOffset: number;
  pitchOffset: number;
  distanceMult: number;
  heightOffset: number;
  rollDeg: number;
  fov: number;
}

export interface DofPresetDef {
  id: DofPreset;
  labelAr: string;
  defaultAperture: number;
  defaultFocusY: number;
  bokehAperture: number;
  maxBlur: number;
}

export interface PhotoFilterDef {
  id: PhotoFilterId;
  labelAr: string;
  swatch: string;
  contrast: number;
  saturation: number;
  brightness: number;
  sepia: number;
  hueRotate: number;
  tintColor?: string;
  tintOpacity?: number;
  vignette: number;
}

export interface PhotoFrameDef {
  id: PhotoFrameId;
  labelAr: string;
}

export interface PhotoStickerDef {
  id: string;
  labelAr: string;
  category: 'brand' | 'landmark' | 'badge';
  primaryText: string;
  secondaryText?: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  shape: 'stamp' | 'banner' | 'crest' | 'flag' | 'badge' | 'heart' | 'plane' | 'crescent' | 'compass' | 'frame';
}

export interface PlacedSticker {
  uid: string;
  defId: string;
  /** Normalized viewport coordinates [0..1] */
  x: number;
  y: number;
  /** Scale multiplier [0.45..2.4] */
  scale: number;
  /** Rotation in degrees [-180..180] */
  rotation: number;
}

export interface PhotoSettings {
  angle: CameraAngleId;
  fov: number;
  rollDeg: number;
  distanceScale: number;
  dofPreset: DofPreset;
  /** Blur intensity 0..100 */
  dofStrength: number;
  /** Normalized vertical focus center 0.15..0.85 */
  focusY: number;
  /** Normalized horizontal focus center 0.15..0.85 */
  focusX: number;
  filter: PhotoFilterId;
  exposure: number; // -25..25
  contrast: number; // -25..25
  saturation: number; // -40..40
  frame: PhotoFrameId;
  showGrid: boolean;
  showStamp: boolean;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  timestamp: string;
  landmarkAr: string;
  era: '2026' | '2040';
  filterLabelAr: string;
}

export const PHOTO_ANGLES: CameraAngleDef[] = [
  {
    id: 'orbit',
    labelAr: 'حر',
    yawOffset: 0.55,
    pitchOffset: 0.18,
    distanceMult: 1.0,
    heightOffset: 0.4,
    rollDeg: 0,
    fov: 54,
  },
  {
    id: 'low_hero',
    labelAr: 'بطولي منخفض',
    yawOffset: 0.62,
    pitchOffset: -0.22,
    distanceMult: 0.85,
    heightOffset: -1.6,
    rollDeg: 0,
    fov: 48,
  },
  {
    id: 'aerial',
    labelAr: 'جوي علوي',
    yawOffset: 0.3,
    pitchOffset: 0.72,
    distanceMult: 2.15,
    heightOffset: 8,
    rollDeg: 0,
    fov: 56,
  },
  {
    id: 'side_profile',
    labelAr: 'جانبي',
    yawOffset: Math.PI * 0.5,
    pitchOffset: 0.04,
    distanceMult: 1.05,
    heightOffset: -0.2,
    rollDeg: 0,
    fov: 44,
  },
  {
    id: 'front_showcase',
    labelAr: 'أمامي استعراضي',
    yawOffset: Math.PI - 0.38,
    pitchOffset: 0.06,
    distanceMult: 0.92,
    heightOffset: 0.1,
    rollDeg: 0,
    fov: 46,
  },
  {
    id: 'dutch_cinema',
    labelAr: 'مائل سينمائي',
    yawOffset: 0.78,
    pitchOffset: -0.1,
    distanceMult: 0.95,
    heightOffset: -0.7,
    rollDeg: -9,
    fov: 50,
  },
];

export const DOF_PRESETS: DofPresetDef[] = [
  {
    id: 'off',
    labelAr: 'إيقاف',
    defaultAperture: 0,
    defaultFocusY: 0.52,
    bokehAperture: 0,
    maxBlur: 0,
  },
  {
    id: 'portrait',
    labelAr: 'بورتريه',
    defaultAperture: 58,
    defaultFocusY: 0.52,
    bokehAperture: 0.0022,
    maxBlur: 0.011,
  },
  {
    id: 'tilt-shift',
    labelAr: 'تيلي-شيفت',
    defaultAperture: 68,
    defaultFocusY: 0.5,
    bokehAperture: 0.0012,
    maxBlur: 0.008,
  },
  {
    id: 'cinematic',
    labelAr: 'سينمائي',
    defaultAperture: 75,
    defaultFocusY: 0.48,
    bokehAperture: 0.0032,
    maxBlur: 0.014,
  },
];

export const PHOTO_FILTERS: PhotoFilterDef[] = [
  {
    id: 'natural',
    labelAr: 'طبيعي',
    swatch: '#94a3b8',
    contrast: 1.0,
    saturation: 1.0,
    brightness: 1.0,
    sepia: 0,
    hueRotate: 0,
    vignette: 0.12,
  },
  {
    id: 'golden',
    labelAr: 'الساعة الذهبية',
    swatch: '#e5a93c',
    contrast: 1.08,
    saturation: 1.18,
    brightness: 1.04,
    sepia: 0.22,
    hueRotate: -6,
    tintColor: '#f59e0b',
    tintOpacity: 0.12,
    vignette: 0.28,
  },
  {
    id: 'cinema',
    labelAr: 'سينمائي',
    swatch: '#0ea5e9',
    contrast: 1.16,
    saturation: 1.06,
    brightness: 0.98,
    sepia: 0.06,
    hueRotate: -8,
    tintColor: '#0284c7',
    tintOpacity: 0.1,
    vignette: 0.36,
  },
  {
    id: 'bw',
    labelAr: 'أبيض وأسود',
    swatch: '#e5e7eb',
    contrast: 1.24,
    saturation: 0,
    brightness: 1.02,
    sepia: 0.04,
    hueRotate: 0,
    vignette: 0.34,
  },
  {
    id: 'vintage',
    labelAr: 'فيلم كلاسيكي',
    swatch: '#c08457',
    contrast: 0.96,
    saturation: 0.78,
    brightness: 1.04,
    sepia: 0.42,
    hueRotate: -10,
    tintColor: '#a16207',
    tintOpacity: 0.1,
    vignette: 0.42,
  },
  {
    id: 'amman2040',
    labelAr: 'عمّان 2040',
    swatch: '#38bdf8',
    contrast: 1.18,
    saturation: 1.26,
    brightness: 1.02,
    sepia: 0,
    hueRotate: 8,
    tintColor: '#0ea5e9',
    tintOpacity: 0.12,
    vignette: 0.3,
  },
];

export const PHOTO_FRAMES: PhotoFrameDef[] = [
  { id: 'none', labelAr: 'بدون إطار' },
  { id: 'letterbox', labelAr: 'سينمائي 21:9' },
  { id: 'polaroid', labelAr: 'بطاقة بريدية' },
  { id: 'viewfinder', labelAr: 'عدسة الكاميرا' },
];

export const PHOTO_STICKERS: PhotoStickerDef[] = [
  {
    id: 'amman_2030',
    labelAr: 'عمّان 2030',
    category: 'brand',
    primaryText: 'عمّان 2030',
    secondaryText: 'AMMAN VISION',
    accentColor: '#e5a93c',
    bgColor: '#11151e',
    textColor: '#f8fafc',
    shape: 'banner',
  },
  {
    id: 'amman_2040',
    labelAr: 'عمّان 2040',
    category: 'brand',
    primaryText: 'عمّان 2040',
    secondaryText: 'FUTURE CITY',
    accentColor: '#38bdf8',
    bgColor: '#091526',
    textColor: '#f0f9ff',
    shape: 'banner',
  },
  {
    id: 'jordan_flag',
    labelAr: 'الأردن',
    category: 'brand',
    primaryText: 'الأردن',
    secondaryText: 'JORDAN',
    accentColor: '#ce1126',
    bgColor: '#11151e',
    textColor: '#ffffff',
    shape: 'flag',
  },
  {
    id: 'postmark_amman',
    labelAr: 'ختم عمّان',
    category: 'badge',
    primaryText: 'عمّان',
    secondaryText: '31.95°N · 35.91°E',
    accentColor: '#e5a93c',
    bgColor: 'rgba(17, 21, 30, 0.72)',
    textColor: '#f8d483',
    shape: 'stamp',
  },
  {
    id: 'boulevard_tag',
    labelAr: 'البوليفارد',
    category: 'landmark',
    primaryText: 'البوليفارد',
    secondaryText: 'العبدلي',
    accentColor: '#f59e0b',
    bgColor: '#161b26',
    textColor: '#ffffff',
    shape: 'crest',
  },
  {
    id: 'roman_theater_tag',
    labelAr: 'المدرج الروماني',
    category: 'landmark',
    primaryText: 'المدرج الروماني',
    secondaryText: 'وسط البلد',
    accentColor: '#d97706',
    bgColor: '#1c1712',
    textColor: '#fef3c7',
    shape: 'crest',
  },
  {
    id: 'abdoun_bridge_tag',
    labelAr: 'جسر عبدون',
    category: 'landmark',
    primaryText: 'جسر عبدون',
    secondaryText: 'ABDOUN BRIDGE',
    accentColor: '#38bdf8',
    bgColor: '#0e1726',
    textColor: '#e0f2fe',
    shape: 'crest',
  },
  {
    id: 'citadel_tag',
    labelAr: 'جبل القلعة',
    category: 'landmark',
    primaryText: 'جبل القلعة',
    secondaryText: 'CITADEL HILL',
    accentColor: '#e5a93c',
    bgColor: '#1a1916',
    textColor: '#fef3c7',
    shape: 'crest',
  },
  {
    id: 'love_amman',
    labelAr: 'أحب عمّان',
    category: 'badge',
    primaryText: 'أحب عمّان',
    accentColor: '#ef4444',
    bgColor: '#11151e',
    textColor: '#ffffff',
    shape: 'heart',
  },
  {
    id: 'flight_badge',
    labelAr: 'رحلة جوية',
    category: 'badge',
    primaryText: 'جو عمّان',
    secondaryText: 'AERIAL SHOT',
    accentColor: '#38bdf8',
    bgColor: '#0c1624',
    textColor: '#ffffff',
    shape: 'plane',
  },
  {
    id: 'night_crescent',
    labelAr: 'ليل عمّان',
    category: 'badge',
    primaryText: 'ليل عمّان',
    secondaryText: 'NIGHT EDITION',
    accentColor: '#facc15',
    bgColor: '#0f172a',
    textColor: '#fef9c3',
    shape: 'crescent',
  },
  {
    id: 'explorer_compass',
    labelAr: 'مستكشف',
    category: 'badge',
    primaryText: 'مستكشف عمّان',
    secondaryText: 'EXPLORER',
    accentColor: '#10b981',
    bgColor: '#0d1b18',
    textColor: '#d1fae5',
    shape: 'compass',
  },
];

export const DEFAULT_PHOTO_SETTINGS: PhotoSettings = {
  angle: 'orbit',
  fov: 54,
  rollDeg: 0,
  distanceScale: 1.0,
  dofPreset: 'off',
  dofStrength: 58,
  focusY: 0.52,
  focusX: 0.5,
  filter: 'natural',
  exposure: 0,
  contrast: 0,
  saturation: 0,
  frame: 'none',
  showGrid: false,
  showStamp: true,
};

export function getAngleDef(id: CameraAngleId): CameraAngleDef {
  return PHOTO_ANGLES.find((a) => a.id === id) ?? PHOTO_ANGLES[0];
}

export function getDofPresetDef(id: DofPreset): DofPresetDef {
  return DOF_PRESETS.find((d) => d.id === id) ?? DOF_PRESETS[0];
}

export function getFilterDef(id: PhotoFilterId): PhotoFilterDef {
  return PHOTO_FILTERS.find((f) => f.id === id) ?? PHOTO_FILTERS[0];
}

export function getStickerDef(id: string): PhotoStickerDef | undefined {
  return PHOTO_STICKERS.find((s) => s.id === id);
}

export interface PhotoCameraPose {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
  rollRad: number;
}

/**
 * Computes deterministic 3D camera placement around the active player vehicle
 * or drone position for Photo Mode camera angle presets and manual orbit.
 */
export function computePhotoCameraPose(params: {
  vehicle: VehicleMode;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  angle: CameraAngleId;
  orbitYaw: number;
  orbitPitch: number;
  distanceScale: number;
  fov: number;
  rollDeg: number;
}): PhotoCameraPose {
  const {
    vehicle,
    targetX,
    targetY,
    targetZ,
    targetYaw,
    angle,
    orbitYaw,
    orbitPitch,
    distanceScale,
    fov,
    rollDeg,
  } = params;

  const angleDef = getAngleDef(angle);
  const baseRadius =
    vehicle === 'plane' ? 23 : vehicle === 'helicopter' ? 18 : vehicle === 'drone' ? 12 : 9.6;
  const clampedScale = Math.max(0.45, Math.min(3.5, distanceScale));
  const radius = baseRadius * angleDef.distanceMult * clampedScale;

  const totalYaw = targetYaw + Math.PI + angleDef.yawOffset + orbitYaw;
  const clampedPitch = Math.max(-0.32, Math.min(1.18, angleDef.pitchOffset + orbitPitch));
  const horizDist = Math.cos(clampedPitch) * radius;

  const lookOffsetY = vehicle === 'plane' ? 2.1 : vehicle === 'helicopter' ? 1.8 : 1.35;
  const camX = targetX + Math.sin(totalYaw) * horizDist;
  const camZ = targetZ + Math.cos(totalYaw) * horizDist;
  const camY = targetY + lookOffsetY + Math.sin(clampedPitch) * radius + angleDef.heightOffset;

  return {
    camX,
    camY,
    camZ,
    lookX: targetX,
    lookY: targetY + lookOffsetY,
    lookZ: targetZ,
    fov: Math.max(24, Math.min(92, fov)),
    rollRad: ((rollDeg * Math.PI) / 180),
  };
}

/**
 * Builds a CSS / Canvas2D filter string from a photo filter preset and manual sliders.
 */
export function buildCanvasFilterString(
  filterId: PhotoFilterId,
  exposureDelta = 0,
  contrastDelta = 0,
  saturationDelta = 0
): string {
  const f = getFilterDef(filterId);
  const b = Math.max(0.4, Math.min(1.8, f.brightness + exposureDelta / 100));
  const c = Math.max(0.5, Math.min(1.9, f.contrast + contrastDelta / 100));
  const s =
    f.id === 'bw'
      ? 0
      : Math.max(0, Math.min(2.2, f.saturation + saturationDelta / 100));

  const parts = [
    `brightness(${b.toFixed(2)})`,
    `contrast(${c.toFixed(2)})`,
    `saturate(${s.toFixed(2)})`,
  ];
  if (f.sepia > 0.005) parts.push(`sepia(${f.sepia.toFixed(2)})`);
  if (Math.abs(f.hueRotate) > 0.5) parts.push(`hue-rotate(${Math.round(f.hueRotate)}deg)`);
  return parts.join(' ');
}

export function clampStickerPosition(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(0.05, Math.min(0.95, x)),
    y: Math.max(0.06, Math.min(0.92, y)),
  };
}

let stickerUidSeq = 1;

export function createPlacedSticker(
  defId: string,
  existingCount: number
): PlacedSticker | null {
  if (!getStickerDef(defId)) return null;
  // Deterministic staggered placement so repeated additions remain individually grabbable
  const offsets = [
    { x: 0.78, y: 0.22 },
    { x: 0.22, y: 0.24 },
    { x: 0.5, y: 0.2 },
    { x: 0.76, y: 0.7 },
    { x: 0.24, y: 0.7 },
    { x: 0.5, y: 0.68 },
  ];
  const slot = offsets[existingCount % offsets.length];
  const jitter = Math.floor(existingCount / offsets.length) * 0.04;
  const pos = clampStickerPosition(slot.x - jitter, slot.y + jitter);
  return {
    uid: `stk_${Date.now()}_${stickerUidSeq++}`,
    defId,
    x: pos.x,
    y: pos.y,
    scale: 1,
    rotation: 0,
  };
}

export interface DofMetrics {
  blurPx: number;
  clearStartY: number;
  clearEndY: number;
  fadeSize: number;
  innerRadiusRatio: number;
  outerRadiusRatio: number;
}

/**
 * Computes consistent normalized DOF focus/blur metrics for both live preview
 * and exported PNG rendering.
 */
export function computeDofMetrics(
  preset: DofPreset,
  strengthPct: number,
  focusY: number,
  canvasHeight: number
): DofMetrics {
  const clampedStrength = Math.max(0, Math.min(100, strengthPct)) / 100;
  if (preset === 'off' || clampedStrength <= 0.01) {
    return {
      blurPx: 0,
      clearStartY: 0,
      clearEndY: 1,
      fadeSize: 0.1,
      innerRadiusRatio: 1,
      outerRadiusRatio: 1.5,
    };
  }

  const refScale = Math.max(0.6, canvasHeight / 720);
  if (preset === 'tilt-shift') {
    const bandHalf = 0.11 + (1 - clampedStrength) * 0.08;
    const fy = Math.max(0.15, Math.min(0.85, focusY));
    return {
      blurPx: Math.round((4 + clampedStrength * 11) * refScale * 10) / 10,
      clearStartY: Math.max(0, fy - bandHalf),
      clearEndY: Math.min(1, fy + bandHalf),
      fadeSize: 0.14,
      innerRadiusRatio: 0.25,
      outerRadiusRatio: 0.6,
    };
  }

  if (preset === 'cinematic') {
    return {
      blurPx: Math.round((5 + clampedStrength * 14) * refScale * 10) / 10,
      clearStartY: Math.max(0, focusY - 0.14),
      clearEndY: Math.min(1, focusY + 0.14),
      fadeSize: 0.2,
      innerRadiusRatio: 0.2 + (1 - clampedStrength) * 0.1,
      outerRadiusRatio: 0.56,
    };
  }

  // portrait (radial subject focus)
  return {
    blurPx: Math.round((3.5 + clampedStrength * 10) * refScale * 10) / 10,
    clearStartY: Math.max(0, focusY - 0.18),
    clearEndY: Math.min(1, focusY + 0.18),
    fadeSize: 0.2,
    innerRadiusRatio: 0.24 + (1 - clampedStrength) * 0.12,
    outerRadiusRatio: 0.66,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draws a single sticker onto a 2D canvas context so exported PNG screenshots
 * match the interactive DOM stickers crisply.
 */
export function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  def: PhotoStickerDef,
  cx: number,
  cy: number,
  scale: number,
  rotationDeg: number,
  baseScale: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const s = scale * baseScale;
  ctx.scale(s, s);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (def.shape === 'stamp') {
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fillStyle = def.bgColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = def.accentColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = def.textColor;
    ctx.font = '800 22px Cairo, sans-serif';
    ctx.fillText(def.primaryText, 0, -6);
    if (def.secondaryText) {
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#e5e7eb';
      ctx.fillText(def.secondaryText, 0, 18);
    }
  } else if (def.shape === 'flag') {
    const w = 166;
    const h = 56;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 12);
    ctx.fillStyle = def.bgColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();

    // Jordan flag emblem on the right
    const fx = w / 2 - 44;
    const fy = -16;
    const fw = 36;
    const fh = 32;
    ctx.save();
    drawRoundedRect(ctx, fx, fy, fw, fh, 4);
    ctx.clip();
    ctx.fillStyle = '#000000';
    ctx.fillRect(fx, fy, fw, fh / 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx, fy + fh / 3, fw, fh / 3);
    ctx.fillStyle = '#007a3d';
    ctx.fillRect(fx, fy + (2 * fh) / 3, fw, fh / 3);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + fw * 0.52, fy + fh / 2);
    ctx.lineTo(fx, fy + fh);
    ctx.closePath();
    ctx.fillStyle = '#ce1126';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx + 6.5, fy + fh / 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = def.textColor;
    ctx.font = '800 22px Cairo, sans-serif';
    ctx.fillText(def.primaryText, -20, -6);
    if (def.secondaryText) {
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(def.secondaryText, -20, 14);
    }
  } else if (def.shape === 'heart') {
    const w = 160;
    const h = 50;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 25);
    ctx.fillStyle = def.bgColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.accentColor;
    ctx.stroke();

    // Crisp vector heart
    ctx.save();
    ctx.translate(w / 2 - 28, -2);
    ctx.scale(0.85, 0.85);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-14, -4, -14, -16, -6, -16);
    ctx.bezierCurveTo(-2, -16, 0, -12, 0, -10);
    ctx.bezierCurveTo(0, -12, 2, -16, 6, -16);
    ctx.bezierCurveTo(14, -16, 14, -4, 0, 8);
    ctx.fillStyle = def.accentColor;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = def.textColor;
    ctx.font = '800 20px Cairo, sans-serif';
    ctx.fillText(def.primaryText, -14, 1);
  } else if (def.shape === 'banner') {
    const w = 188;
    const h = 62;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = def.bgColor;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = def.accentColor;
    ctx.stroke();

    ctx.fillStyle = def.textColor;
    ctx.font = '900 24px Cairo, sans-serif';
    ctx.fillText(def.primaryText, 0, -6);
    if (def.secondaryText) {
      ctx.fillStyle = def.accentColor;
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.fillText(def.secondaryText, 0, 17);
    }
  } else {
    // crest / plane / crescent / compass
    const w = 172;
    const h = 54;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 12);
    ctx.fillStyle = def.bgColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.accentColor;
    ctx.stroke();

    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(w / 2 - 22, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.bgColor;
    ctx.font = '900 13px sans-serif';
    const glyph =
      def.shape === 'plane'
        ? '✈'
        : def.shape === 'crescent'
          ? '☾'
          : def.shape === 'compass'
            ? '✦'
            : '◆';
    ctx.fillText(glyph, w / 2 - 22, 1);

    ctx.fillStyle = def.textColor;
    ctx.font = '800 18px Cairo, sans-serif';
    ctx.fillText(def.primaryText, -16, def.secondaryText ? -6 : 1);
    if (def.secondaryText) {
      ctx.fillStyle = def.accentColor;
      ctx.font = '700 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(def.secondaryText, -16, 13);
    }
  }

  ctx.restore();
}

/**
 * Renders the DOF-blurred & masked composite of a source WebGL canvas onto a 2D target canvas.
 * Used both for the live frozen-preview overlay (zero backdrop-filter!) and final PNG export.
 */
export function renderDofComposite(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  settings: PhotoSettings
) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  if (w < 2 || h < 2) return;
  if (targetCanvas.width !== w) targetCanvas.width = w;
  if (targetCanvas.height !== h) targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const filterStr = buildCanvasFilterString(
    settings.filter,
    settings.exposure,
    settings.contrast,
    settings.saturation
  );
  const fDef = getFilterDef(settings.filter);
  const dof = computeDofMetrics(settings.dofPreset, settings.dofStrength, settings.focusY, h);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. Sharp filtered base image
  ctx.filter = filterStr;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  ctx.filter = 'none';

  // 2. Depth-of-field blurred overlay masked outside the focal area
  if (dof.blurPx > 0.25) {
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = w;
    blurCanvas.height = h;
    const bctx = blurCanvas.getContext('2d');
    if (bctx) {
      bctx.filter = `${filterStr} blur(${dof.blurPx}px)`;
      // Slight bleed prevents darkened edges along viewport border
      const pad = Math.ceil(dof.blurPx * 2);
      bctx.drawImage(sourceCanvas, -pad, -pad, w + pad * 2, h + pad * 2);
      bctx.filter = 'none';

      // Erase focal region smoothly using destination-out
      bctx.globalCompositeOperation = 'destination-out';
      if (settings.dofPreset === 'tilt-shift') {
        const grad = bctx.createLinearGradient(0, 0, 0, h);
        const s0 = Math.max(0, dof.clearStartY - dof.fadeSize);
        const s1 = Math.max(0, dof.clearStartY);
        const e0 = Math.min(1, dof.clearEndY);
        const e1 = Math.min(1, dof.clearEndY + dof.fadeSize);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(s0, 'rgba(0,0,0,0)');
        grad.addColorStop(s1, 'rgba(0,0,0,1)');
        grad.addColorStop(e0, 'rgba(0,0,0,1)');
        grad.addColorStop(e1, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        bctx.fillStyle = grad;
        bctx.fillRect(0, 0, w, h);
      } else {
        const cx = w * settings.focusX;
        const cy = h * settings.focusY;
        const maxDim = Math.max(w, h);
        const rInner = maxDim * dof.innerRadiusRatio * 0.5;
        const rOuter = maxDim * dof.outerRadiusRatio * 0.68;
        const grad = bctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.85)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        bctx.fillStyle = grad;
        bctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(blurCanvas, 0, 0, w, h);
    }
  }

  // 3. Subtle color grade tint wash
  if (fDef.tintColor && fDef.tintOpacity && fDef.tintOpacity > 0) {
    ctx.fillStyle = fDef.tintColor;
    ctx.globalAlpha = fDef.tintOpacity;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  // 4. Cinematic radial vignette
  if (fDef.vignette > 0.01) {
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.34,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.56
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6,8,14,${fDef.vignette.toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/**
 * Full screenshot compositor: applies DOF, color filter, vignette, frame, stickers, and optional stamp.
 */
export function composeFinalPhoto(params: {
  sourceCanvas: HTMLCanvasElement;
  settings: PhotoSettings;
  stickers: PlacedSticker[];
  era: '2026' | '2040';
  landmarkAr: string;
}): string {
  const { sourceCanvas, settings, stickers, era, landmarkAr } = params;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  // Draw filtered + DOF image
  renderDofComposite(sourceCanvas, out, settings);

  // Draw optional frame
  if (settings.frame === 'letterbox') {
    const barH = Math.round(h * 0.1);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  } else if (settings.frame === 'polaroid') {
    const padX = Math.round(w * 0.032);
    const padTop = Math.round(h * 0.038);
    const padBottom = Math.round(h * 0.125);
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    temp.getContext('2d')?.drawImage(out, 0, 0);
    ctx.fillStyle = '#f6f2e9';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(temp, padX, padTop, w - padX * 2, h - padTop - padBottom);

    ctx.fillStyle = '#1b1916';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(h * 0.036)}px Cairo, sans-serif`;
    ctx.fillText(`عمّان ${era} · ${landmarkAr}`, w - padX - 8, h - padBottom * 0.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6c665c';
    ctx.font = `600 ${Math.round(h * 0.02)}px "IBM Plex Mono", monospace`;
    ctx.fillText('AMMAN 3D PHOTO MODE', padX + 8, h - padBottom * 0.5);
  } else if (settings.frame === 'viewfinder') {
    const m = Math.round(Math.min(w, h) * 0.055);
    const len = Math.round(Math.min(w, h) * 0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(2, Math.round(h * 0.004));
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    };
    drawCorner(m, m, 1, 1);
    drawCorner(w - m, m, -1, 1);
    drawCorner(m, h - m, 1, -1);
    drawCorner(w - m, h - m, -1, -1);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `700 ${Math.max(12, Math.round(h * 0.02))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`FOV ${Math.round(settings.fov)}° · F/${settings.dofPreset === 'off' ? '8.0' : '1.8'}`, m + 10, h - m - 12);
    ctx.textAlign = 'right';
    ctx.fillText(`AMMAN ${era}`, w - m - 10, m + 22);
  }

  // Draw placed stickers
  const baseScale = Math.max(0.65, Math.min(1.5, h / 720));
  for (const stk of stickers) {
    const def = getStickerDef(stk.defId);
    if (!def) continue;
    drawStickerOnCanvas(ctx, def, stk.x * w, stk.y * h, stk.scale, stk.rotation, baseScale);
  }

  // Subtle corner watermark stamp (unless polaroid already drew its caption bar)
  if (settings.showStamp && settings.frame !== 'polaroid') {
    const fontSize = Math.max(13, Math.round(h * 0.022));
    const padX = Math.round(w * 0.026);
    const padY = settings.frame === 'letterbox' ? Math.round(h * 0.05) : Math.round(h * 0.036);
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#f8d483';
    ctx.font = `800 ${fontSize}px Cairo, sans-serif`;
    ctx.fillText(`عمّان ${era} · ${landmarkAr}`, w - padX, h - padY);
    ctx.restore();
  }

  return out.toDataURL('image/png');
}

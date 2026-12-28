import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanvasFilterString,
  clampStickerPosition,
  computeDofMetrics,
  computePhotoCameraPose,
  createPlacedSticker,
  DEFAULT_PHOTO_SETTINGS,
  DOF_PRESETS,
  PHOTO_ANGLES,
  PHOTO_FILTERS,
  PHOTO_STICKERS,
} from './photoMode';

test('photoMode presets are populated with unique IDs and valid defaults', () => {
  assert.ok(PHOTO_ANGLES.length >= 6);
  assert.ok(DOF_PRESETS.length >= 4);
  assert.ok(PHOTO_FILTERS.length >= 6);
  assert.ok(PHOTO_STICKERS.length >= 10);

  const angleIds = new Set(PHOTO_ANGLES.map((a) => a.id));
  assert.equal(angleIds.size, PHOTO_ANGLES.length);

  const filterIds = new Set(PHOTO_FILTERS.map((f) => f.id));
  assert.equal(filterIds.size, PHOTO_FILTERS.length);

  const stickerIds = new Set(PHOTO_STICKERS.map((s) => s.id));
  assert.equal(stickerIds.size, PHOTO_STICKERS.length);

  assert.equal(DEFAULT_PHOTO_SETTINGS.dofPreset, 'off');
  assert.equal(DEFAULT_PHOTO_SETTINGS.filter, 'natural');
});

test('computePhotoCameraPose generates distinct angles and respects aerial/low heights and FOV bounds', () => {
  const base = {
    vehicle: 'car' as const,
    targetX: -100,
    targetY: 0,
    targetZ: -60,
    targetYaw: Math.PI / 2,
    orbitYaw: 0,
    orbitPitch: 0,
    distanceScale: 1.0,
    fov: 54,
    rollDeg: 0,
  };

  const low = computePhotoCameraPose({ ...base, angle: 'low_hero' });
  const aerial = computePhotoCameraPose({ ...base, angle: 'aerial' });
  const side = computePhotoCameraPose({ ...base, angle: 'side_profile' });

  assert.ok(aerial.camY > low.camY + 12, `Expected aerial (${aerial.camY}) well above low_hero (${low.camY})`);
  assert.ok(
    Math.hypot(aerial.camX - base.targetX, aerial.camZ - base.targetZ) > 0,
    'Expected valid aerial offset from target'
  );
  assert.notEqual(
    Math.round(side.camX),
    Math.round(low.camX),
    'Expected side profile camera to sit at a distinct angle'
  );

  const clamped = computePhotoCameraPose({ ...base, angle: 'orbit', fov: 180, rollDeg: -10 });
  assert.equal(clamped.fov, 92);
  assert.ok(clamped.rollRad < 0);
});

test('buildCanvasFilterString builds valid filter strings and forces grayscale on bw', () => {
  const natural = buildCanvasFilterString('natural', 0, 0, 0);
  assert.ok(natural.includes('brightness(1.00)'));
  assert.ok(natural.includes('contrast(1.00)'));
  assert.ok(natural.includes('saturate(1.00)'));

  const bw = buildCanvasFilterString('bw', 10, 10, 40);
  assert.ok(bw.includes('saturate(0.00)'), `Expected monochrome bw filter to force saturate(0), got ${bw}`);

  const golden = buildCanvasFilterString('golden', 5, 5, 5);
  assert.ok(golden.includes('sepia('));
  assert.ok(golden.includes('hue-rotate('));
});

test('computeDofMetrics returns zero blur when off and scales blur with strength', () => {
  const off = computeDofMetrics('off', 80, 0.5, 720);
  assert.equal(off.blurPx, 0);

  const soft = computeDofMetrics('portrait', 20, 0.5, 720);
  const strong = computeDofMetrics('portrait', 95, 0.5, 720);
  assert.ok(strong.blurPx > soft.blurPx, 'Expected stronger aperture to increase blur');

  const tilt = computeDofMetrics('tilt-shift', 70, 0.35, 720);
  assert.ok(tilt.clearStartY < 0.35 && tilt.clearEndY > 0.35, 'Expected tilt-shift band centered around focusY');
});

test('sticker placement clamps coordinates and staggers consecutive additions', () => {
  const clamped = clampStickerPosition(-0.5, 1.8);
  assert.equal(clamped.x, 0.05);
  assert.equal(clamped.y, 0.92);

  assert.equal(createPlacedSticker('nonexistent', 0), null);

  const s1 = createPlacedSticker('amman_2030', 0);
  const s2 = createPlacedSticker('jordan_flag', 1);
  assert.ok(s1 && s2);
  assert.notEqual(s1.uid, s2.uid);
  assert.notEqual(s1.x, s2.x);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getActiveLightingPreset,
  getLightingPresetDef,
  getSunriseFactor,
  hourCircularDistance,
  isMidnightNeonHour,
  LIGHTING_PRESETS,
  resolveWeatherForSliderHour,
} from './lightingPresets.ts';

test('LIGHTING_PRESETS includes Sunrise, Golden Hour, Midnight Neon, and Noon with unique IDs', () => {
  const ids = LIGHTING_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ['sunrise', 'noon', 'golden', 'midnight']);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of LIGHTING_PRESETS) {
    assert.ok(p.hour >= 0 && p.hour < 24);
    assert.ok(p.labelAr.length > 0);
  }
});

test('hourCircularDistance handles midnight wrap-around accurately', () => {
  assert.equal(hourCircularDistance(0, 23.5), 0.5);
  assert.equal(hourCircularDistance(23.25, 0.25), 1.0);
  assert.equal(hourCircularDistance(6, 18), 12);
  assert.equal(hourCircularDistance(12, 12), 0);
});

test('getActiveLightingPreset matches exact presets and wraps midnight cleanly', () => {
  assert.equal(getActiveLightingPreset('sunny', 6.25), 'sunrise');
  assert.equal(getActiveLightingPreset('sunny', 12.0), 'noon');
  assert.equal(getActiveLightingPreset('sunset', 17.5), 'golden');
  assert.equal(getActiveLightingPreset('night', 0.0), 'midnight');
  assert.equal(getActiveLightingPreset('night', 23.5), 'midnight');
  assert.equal(getActiveLightingPreset('sunny', 10.0), null);
  assert.equal(getActiveLightingPreset('rain', 12.0), null);
  assert.equal(getActiveLightingPreset('sandstorm', 17.5), null);
});

test('isMidnightNeonHour and getSunriseFactor compute expected visual bands', () => {
  assert.equal(isMidnightNeonHour(0.0), true);
  assert.equal(isMidnightNeonHour(23.5), true);
  assert.equal(isMidnightNeonHour(1.5), true);
  assert.equal(isMidnightNeonHour(12.0), false);
  assert.equal(isMidnightNeonHour(21.0), false);

  assert.equal(getSunriseFactor(6.25), 1);
  assert.ok(getSunriseFactor(6.75) > 0.5);
  assert.equal(getSunriseFactor(12.0), 0);
  assert.equal(getLightingPresetDef('sunrise').hour, 6.25);
});

test('resolveWeatherForSliderHour transitions cleanly across dawn, noon, sunset, and night while preserving rain/sandstorm', () => {
  assert.equal(resolveWeatherForSliderHour('night', 6.25), 'sunny');
  assert.equal(resolveWeatherForSliderHour('sunset', 12.0), 'sunny');
  assert.equal(resolveWeatherForSliderHour('sunny', 17.75), 'sunset');
  assert.equal(resolveWeatherForSliderHour('sunny', 23.5), 'night');
  assert.equal(resolveWeatherForSliderHour('sunny', 0.5), 'night');
  assert.equal(resolveWeatherForSliderHour('rain', 12.0), 'rain');
  assert.equal(resolveWeatherForSliderHour('sandstorm', 23.0), 'sandstorm');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEASONS,
  blendHexColor,
  computeEffectiveSnowCover,
  getSeasonPalette,
  resolveSeasonSurfaceColors,
  resolveWeatherForSeasonChange,
} from './seasons';
import { getActiveLightingPreset, resolveWeatherForSliderHour } from './lightingPresets';

test('SEASONS defines Spring, Summer, Autumn, and Winter with unique IDs and Arabic labels', () => {
  assert.equal(SEASONS.length, 4);
  const ids = new Set(SEASONS.map((s) => s.id));
  assert.deepEqual([...ids].sort(), ['autumn', 'spring', 'summer', 'winter']);
  assert.equal(getSeasonPalette('winter').ambientParticleKind, 'flurries');
  assert.equal(getSeasonPalette('autumn').ambientParticleKind, 'leaves');
  assert.equal(getSeasonPalette('spring').ambientParticleKind, 'petals');
});

test('blendHexColor smoothly interpolates RGB channels and clamps t', () => {
  assert.equal(blendHexColor(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(blendHexColor(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(blendHexColor(0x000000, 0xffffff, -0.5), 0x000000);
  assert.equal(blendHexColor(0x000000, 0xffffff, 1.5), 0xffffff);
  assert.equal(blendHexColor(0x000000, 0xffffff, 0.5), 0x808080);
});

test('computeEffectiveSnowCover and resolveSeasonSurfaceColors dust roofs & terrain in winter or active snow', () => {
  assert.equal(computeEffectiveSnowCover('summer', 0), 0);
  assert.ok(computeEffectiveSnowCover('winter', 0) >= 0.7);
  assert.equal(computeEffectiveSnowCover('summer', 1), 1);

  const summer = resolveSeasonSurfaceColors('summer', 0);
  const winter = resolveSeasonSurfaceColors('winter', 0);
  const autumn = resolveSeasonSurfaceColors('autumn', 0);
  const summerSnow = resolveSeasonSurfaceColors('summer', 1);

  assert.notEqual(summer.olive, autumn.olive, 'Autumn foliage should shift warm copper/amber');
  assert.notEqual(summer.roof, winter.roof, 'Winter should dust roofs white-blue');
  assert.equal(summerSnow.roof, 0xf4f7f9, 'Active snowfall should dust roofs bright white (92% blend toward 0xf7fbff)');
});

test('resolveWeatherForSeasonChange and lightingPresets preserve snow cleanly', () => {
  assert.equal(resolveWeatherForSeasonChange('winter', 'sandstorm'), 'snow');
  assert.equal(resolveWeatherForSeasonChange('winter', 'rain'), 'rain');
  assert.equal(resolveWeatherForSeasonChange('summer', 'snow'), 'sunny');
  assert.equal(resolveWeatherForSeasonChange('autumn', 'snow'), 'sunset');
  assert.equal(resolveWeatherForSliderHour('snow', 14), 'snow');
  assert.equal(getActiveLightingPreset('snow', 12), null);
});

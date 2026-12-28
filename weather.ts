import * as THREE from 'three';
import { getSunriseFactor, isMidnightNeonHour } from './lightingPresets';
import { getSeasonPalette } from './seasons';
import { SeasonId, WeatherPreset } from './types';

interface AtmosphereTarget {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  nightFactor: number;
  rainFactor: number;
  snowFactor: number;
  dustFactor: number;
}

const PRESET_DEFAULT_HOURS: Record<WeatherPreset, number> = {
  sunny: 10.5, // crisp golden-morning Mediterranean light — rich shadows & blue skies!
  sunset: 17.7,
  night: 22.0,
  rain: 14.5,
  snow: 13.5,
  sandstorm: 14.5,
};

export function getDefaultHourForPreset(preset: WeatherPreset): number {
  return PRESET_DEFAULT_HOURS[preset];
}

function computeTarget(
  preset: WeatherPreset,
  hour: number,
  fogScale: number,
  season: SeasonId
): AtmosphereTarget {
  const dayFactor = Math.max(0, Math.min(1, Math.sin(((hour - 6) / 12) * Math.PI)));
  const twilight = Math.max(0, 1 - Math.abs(dayFactor - 0.16) * 3.4);
  const nightFactor = Math.max(0, Math.min(1, 1 - dayFactor * 2.5));
  const seasonPal = getSeasonPalette(season);

  // Authentic sunlit Mediterranean sky gradient (less neon royal-blue, richer warm horizon haze!)
  const skyTop = new THREE.Color(0x050a18)
    .lerp(new THREE.Color(0x27578c), dayFactor)
    .lerp(new THREE.Color(0x2d3561), twilight * 0.65);

  const skyMid = new THREE.Color(0x0b1630)
    .lerp(new THREE.Color(0x6d9fcc), dayFactor)
    .lerp(new THREE.Color(0xc96c4c), twilight * 0.72);

  const skyHorizon = new THREE.Color(0x162442)
    .lerp(new THREE.Color(0xe2e5e8), dayFactor)
    .lerp(new THREE.Color(0xf2a96b), twilight * 0.85);

  const sunColor = new THREE.Color(0x7ca2e6)
    .lerp(new THREE.Color(0xffe9c2), dayFactor)
    .lerp(new THREE.Color(0xff9a52), twilight * 0.8);

  // Apply gentle seasonal sky grading during daytime
  if (dayFactor > 0.1 && preset !== 'night') {
    const sTint = new THREE.Color(seasonPal.skyWarmthTint);
    skyHorizon.lerp(sTint, seasonPal.skyWarmthStrength * dayFactor);
    sunColor.lerp(sTint, seasonPal.skyWarmthStrength * 0.65 * dayFactor);
  }

  let fog = skyHorizon.clone();
  let sunIntensity = 0.25 + dayFactor * 2.15;
  let hemiSky = new THREE.Color(0x1a2c54).lerp(new THREE.Color(0x9bc4e8), dayFactor).getHex();
  let hemiGround = new THREE.Color(0x191613).lerp(new THREE.Color(0x665e4d), dayFactor).getHex();
  let hemiIntensity = 0.24 + dayFactor * 0.28;
  let fogNear = 2000 * fogScale;
  let fogFar = 6500 * fogScale;
  let exposure = 0.90 + dayFactor * 0.06;
  let rainFactor = 0;
  let snowFactor = 0;
  let dustFactor = 0;

  if (season === 'winter' && preset === 'sunny') {
    skyTop.lerp(new THREE.Color(0x3a5d8a), 0.35);
    skyMid.lerp(new THREE.Color(0x8eb4d9), 0.35);
    skyHorizon.lerp(new THREE.Color(0xdce8f4), 0.45);
    fog = skyHorizon.clone();
    hemiSky = 0xb8d4f0;
    hemiGround = 0x768594;
    hemiIntensity = 0.68;
  } else if (season === 'autumn' && preset === 'sunny') {
    skyHorizon.lerp(new THREE.Color(0xf2d2b0), 0.35);
    fog = skyHorizon.clone();
    sunColor.lerp(new THREE.Color(0xffd29a), 0.3);
  }

  if (preset === 'rain') {
    skyTop.setHex(0x233242);
    skyMid.setHex(0x46586a);
    skyHorizon.setHex(0x77899b);
    fog.setHex(0x6d7f91);
    sunColor.setHex(0xc4d4e4);
    sunIntensity = 0.58;
    hemiSky = 0x738699;
    hemiGround = 0x383f3a;
    hemiIntensity = 0.54;
    fogNear = 1250 * fogScale;
    fogFar = 4300 * fogScale;
    rainFactor = 1;
    exposure = 0.92;
  } else if (preset === 'snow') {
    skyTop.setHex(0x3c4f66);
    skyMid.setHex(0x7f93a8);
    skyHorizon.setHex(0xd4e0eb);
    fog.setHex(0xcad7e3);
    sunColor.setHex(0xe2efff);
    sunIntensity = 0.85;
    hemiSky = 0xb8cce0;
    hemiGround = 0x8d9aa6;
    hemiIntensity = 0.72;
    fogNear = 1200 * fogScale;
    fogFar = 4200 * fogScale;
    snowFactor = 1;
    exposure = 0.98;
  } else if (preset === 'sandstorm') {
    skyTop.setHex(0x875c34);
    skyMid.setHex(0xb8854e);
    skyHorizon.setHex(0xdcb076);
    fog.setHex(0xcfa064);
    sunColor.setHex(0xffcf88);
    sunIntensity = 0.95;
    hemiSky = 0xd6a66c;
    hemiGround = 0x6e5132;
    hemiIntensity = 0.56;
    fogNear = 400 * fogScale;
    fogFar = 1800 * fogScale;
    dustFactor = 1;
    exposure = 0.92;
  } else if (preset === 'night') {
    const midnightNeon = isMidnightNeonHour(hour);
    skyTop.setHex(midnightNeon ? 0x05041a : 0x040814);
    skyMid.setHex(midnightNeon ? 0x16113a : 0x0a1630);
    skyHorizon.setHex(midnightNeon ? 0x2b1d52 : 0x182b4d);
    fog.setHex(midnightNeon ? 0x1c153b : 0x111e38);
    sunIntensity = midnightNeon ? 0.34 : 0.28;
    sunColor.setHex(midnightNeon ? 0x7fd4ff : 0x8db4f5);
    hemiSky = midnightNeon ? 0x3b48b8 : 0x1e3566;
    hemiGround = midnightNeon ? 0x281330 : 0x151412;
    hemiIntensity = midnightNeon ? 0.38 : 0.26;
    fogNear = 1250 * fogScale;
    fogFar = 4400 * fogScale;
    exposure = midnightNeon ? 1.06 : 0.98;
  } else if (preset === 'sunset') {
    skyTop.setHex(0x1f2854);
    skyMid.setHex(0xc96448);
    skyHorizon.setHex(0xfab56e);
    fog.setHex(0xe5a26e);
    sunColor.setHex(0xffb463);
    sunIntensity = 1.62;
    hemiSky = 0xffb380;
    hemiGround = 0x52453a;
    hemiIntensity = 0.58;
    fogNear = 1800 * fogScale;
    fogFar = 5900 * fogScale;
    exposure = 1.02;
  } else if (preset === 'sunny') {
    const sunrise = getSunriseFactor(hour);
    if (sunrise > 0.01) {
      skyTop.lerp(new THREE.Color(0x2f437d), sunrise * 0.85);
      skyMid.lerp(new THREE.Color(0xd9878c), sunrise * 0.82);
      skyHorizon.lerp(new THREE.Color(0xffcfa0), sunrise * 0.95);
      fog = skyHorizon.clone();
      sunColor.lerp(new THREE.Color(0xffc380), sunrise * 0.9);
      sunIntensity = sunIntensity * (1 - sunrise * 0.25) + 1.38 * (sunrise * 0.25);
      hemiSky = new THREE.Color(hemiSky).lerp(new THREE.Color(0xffc6a8), sunrise * 0.65).getHex();
      hemiGround = new THREE.Color(hemiGround).lerp(new THREE.Color(0x5d4945), sunrise * 0.55).getHex();
      hemiIntensity = hemiIntensity + sunrise * 0.12;
      exposure = exposure + sunrise * 0.06;
    }
  }

  return {
    skyTop: skyTop.getHex(),
    skyMid: skyMid.getHex(),
    skyHorizon: skyHorizon.getHex(),
    fog: fog.getHex(),
    fogNear,
    fogFar,
    sunColor: sunColor.getHex(),
    sunIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    exposure,
    nightFactor:
      preset === 'night'
        ? 1
        : preset === 'sunset'
          ? Math.max(nightFactor, 0.55)
          : preset === 'rain' || preset === 'snow'
            ? Math.max(nightFactor, 0.3)
            : nightFactor,
    rainFactor,
    snowFactor,
    dustFactor,
  };
}

export interface WeatherSystem {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  nightFactor: number;
  rainFactor: number;
  snowFactor: number;
  dustFactor: number;
  setParticleRatio: (ratio: number) => void;
  snapNext: () => void;
  update: (
    preset: WeatherPreset,
    hour: number,
    fogScale: number,
    dt: number,
    camX: number,
    camY: number,
    camZ: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    season?: SeasonId
  ) => void;
}

const MAX_RAIN = 1200;
const MAX_SNOW = 1400;
const MAX_SEASONAL = 420;
const MAX_DUST = 560;

function createSoftParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(245,250,255,0.88)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createWeatherSystem(scene: THREE.Scene): WeatherSystem {
  const skyHorizon = new THREE.Color(0xd9e8f5);
  const skyTop = new THREE.Color(0x1f5ca8);
  const skyMid = new THREE.Color(0x5da4e3);

  scene.background = skyHorizon;
  const fog = new THREE.Fog(skyHorizon.clone(), 560, 2480);
  scene.fog = fog;

  const softTex = createSoftParticleTexture();

  // Custom GLSL Photorealistic Atmospheric Sky Dome with Volumetric Drifting fBM Clouds, Sun Disc & Night Moon!
  const skyUniforms = {
    uTopColor: { value: skyTop.clone() },
    uMidColor: { value: skyMid.clone() },
    uHorizonColor: { value: skyHorizon.clone() },
    uSunDir: { value: new THREE.Vector3(0.5, 0.45, 0.3).normalize() },
    uSunGlowColor: { value: new THREE.Color(0xfff1cc) },
    uCloudLitColor: { value: new THREE.Color(0xffffff) },
    uCloudShadeColor: { value: new THREE.Color(0x9fb8d4) },
    uGlowIntensity: { value: 0.45 },
    uCloudDensity: { value: 0.48 },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform vec3 uCloudLitColor;
      uniform vec3 uCloudShadeColor;
      uniform float uGlowIntensity;
      uniform float uCloudDensity;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise2D(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
        col = mix(col, uTopColor, smoothstep(0.20, 0.82, h));

        // Subtle warm Amman city light-pollution bounce glow right along the night horizon
        col += vec3(0.09, 0.06, 0.04) * uNightFactor * pow(1.0 - h, 5.5);

        // Crisp sun/moon halo & blazing solar disc
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunGlowColor * (pow(sunAmt, 10.0) * 0.42 + pow(sunAmt, 420.0) * 2.1) * uGlowIntensity;

        // Soft glowing moon disc high in the night sky
        vec3 moonDir = normalize(vec3(-0.48, 0.42, -0.76));
        float moonAmt = max(dot(dir, moonDir), 0.0);
        float moonDisc = smoothstep(0.9983, 0.9989, moonAmt);
        float moonHalo = pow(moonAmt, 36.0) * 0.35;
        col += (vec3(0.82, 0.89, 1.0) * moonHalo + vec3(0.96, 0.98, 1.0) * moonDisc * 1.45) * uNightFactor;

        // Drifting volumetric fBM sky clouds projected cleanly onto sky dome
        if (dir.y > 0.025) {
          vec2 uv = dir.xz / (dir.y + 0.19) * 1.45;
          vec2 drift = vec2(uTime * 0.018, uTime * 0.006);
          float c = fbm(uv + drift);
          float cDetail = fbm(uv * 2.1 - drift * 0.6);
          float cloudShape = smoothstep(0.49 - uCloudDensity * 0.18, 0.78, c * 0.76 + cDetail * 0.24);
          float horizonFade = smoothstep(0.025, 0.22, dir.y);
          float lit = smoothstep(0.32, 0.76, cDetail * 0.6 + sunAmt * 0.65);
          vec3 cloudCol = mix(uCloudShadeColor, uCloudLitColor, lit);
          cloudCol += uSunGlowColor * pow(sunAmt, 6.0) * 0.45 * (1.0 - uNightFactor * 0.6);
          col = mix(col, cloudCol, cloudShape * horizonFade * (0.72 - uNightFactor * 0.25));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 20), skyMat);
  skyDome.name='SkyDome';
  scene.add(skyDome);

  const sunLight = new THREE.DirectionalLight(0xfff1d4, 1.78);
  sunLight.position.set(220, 280, 160);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 25;
  sunLight.shadow.camera.far = 920;
  const d = 240;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00028;
  sunLight.shadow.normalBias = 0.04;
  sunLight.shadow.radius = 2.4;
  scene.add(sunLight);

  // Subtle cool-blue sky bounce fill light so shadowed faces of white Amman limestone glow naturally instead of turning flat grey
  const fillLight = new THREE.DirectionalLight(0x9fc6eb, 0.36);
  fillLight.position.set(-220, 160, -180);
  fillLight.castShadow = false;
  scene.add(fillLight);

  const hemiLight = new THREE.HemisphereLight(0x8ec8fa, 0x6b604e, 0.66);
  scene.add(hemiLight);

  // Subtle crisp night stars
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 1720;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 45;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xeef5ff, size: 3.2, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Pooled 3D Rain Streaks
  const rainArr = new Float32Array(MAX_RAIN * 2 * 3);
  const rainOffsets = new Float32Array(MAX_RAIN * 3);
  for (let i = 0; i < MAX_RAIN; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * 165;
    rainOffsets[i * 3 + 1] = Math.random() * 82;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 165;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xcbe4f7, transparent: true, opacity: 0 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  // Pooled 3D Soft Swirling Snowflakes
  const snowArr = new Float32Array(MAX_SNOW * 3);
  const snowOffsets = new Float32Array(MAX_SNOW * 3);
  const snowSeeds = new Float32Array(MAX_SNOW);
  for (let i = 0; i < MAX_SNOW; i++) {
    snowOffsets[i * 3] = (Math.random() - 0.5) * 175;
    snowOffsets[i * 3 + 1] = Math.random() * 85;
    snowOffsets[i * 3 + 2] = (Math.random() - 0.5) * 175;
    snowSeeds[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xf6fbff,
    map: softTex,
    size: 1.35,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  // Pooled 3D Seasonal Drifting Particles (Spring petals / Autumn leaves / Winter light flurries)
  const seaArr = new Float32Array(MAX_SEASONAL * 3);
  const seaOffsets = new Float32Array(MAX_SEASONAL * 3);
  const seaSeeds = new Float32Array(MAX_SEASONAL);
  for (let i = 0; i < MAX_SEASONAL; i++) {
    seaOffsets[i * 3] = (Math.random() - 0.5) * 145;
    seaOffsets[i * 3 + 1] = Math.random() * 52;
    seaOffsets[i * 3 + 2] = (Math.random() - 0.5) * 145;
    seaSeeds[i] = Math.random() * Math.PI * 2;
  }
  const seaGeo = new THREE.BufferGeometry();
  seaGeo.setAttribute('position', new THREE.BufferAttribute(seaArr, 3));
  const seaMat = new THREE.PointsMaterial({
    color: 0xe6b8ff,
    map: softTex,
    size: 1.15,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const seaPoints = new THREE.Points(seaGeo, seaMat);
  seaPoints.frustumCulled = false;
  scene.add(seaPoints);

  // Pooled 3D Sandstorm Dust
  const dustArr = new Float32Array(MAX_DUST * 3);
  const dustOffsets = new Float32Array(MAX_DUST * 3);
  for (let i = 0; i < MAX_DUST; i++) {
    dustOffsets[i * 3] = (Math.random() - 0.5) * 180;
    dustOffsets[i * 3 + 1] = Math.random() * 56;
    dustOffsets[i * 3 + 2] = (Math.random() - 0.5) * 180;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xe3b87d, size: 2.0, transparent: true, opacity: 0 });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  const tmpColor = new THREE.Color();
  let particleRatio = 0.85;
  let curNight = 0;
  let curRain = 0;
  let curSnow = 0;
  let curDust = 0;
  let shouldSnap = true;
  let animClock = 0;

  return {
    sunLight,
    hemiLight,
    get nightFactor() {
      return curNight;
    },
    get rainFactor() {
      return curRain;
    },
    get snowFactor() {
      return curSnow;
    },
    get dustFactor() {
      return curDust;
    },
    setParticleRatio: (r: number) => {
      particleRatio = Math.max(0.2, Math.min(1, r));
    },
    snapNext: () => {
      shouldSnap = true;
    },
    update: (preset, hour, fogScale, dt, camX, camY, camZ, renderer, sc, season = 'summer') => {
      animClock += dt;
      const target = computeTarget(preset, hour, fogScale, season);
      const blend = shouldSnap ? 1 : 1 - Math.exp(-5.0 * Math.min(dt, 0.2));
      shouldSnap = false;

      tmpColor.setHex(target.skyTop);
      skyUniforms.uTopColor.value.lerp(tmpColor, blend);
      tmpColor.setHex(target.skyMid);
      skyUniforms.uMidColor.value.lerp(tmpColor, blend);
      tmpColor.setHex(target.skyHorizon);
      skyUniforms.uHorizonColor.value.lerp(tmpColor, blend);

      tmpColor.setHex(target.fog);
      fog.color.lerp(tmpColor, blend);
      sc.background = fog.color;
      fog.near += (target.fogNear - fog.near) * blend;
      fog.far += (target.fogFar - fog.far) * blend;

      tmpColor.setHex(target.sunColor);
      sunLight.color.lerp(tmpColor, blend);
      sunLight.intensity += (target.sunIntensity - sunLight.intensity) * blend;

      tmpColor.setHex(target.hemiSky);
      hemiLight.color.lerp(tmpColor, blend);
      tmpColor.setHex(target.hemiGround);
      hemiLight.groundColor.lerp(tmpColor, blend);
      hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * blend;

      renderer.toneMappingExposure += (target.exposure - renderer.toneMappingExposure) * blend;

      curNight += (target.nightFactor - curNight) * blend;
      curRain += (target.rainFactor - curRain) * blend;
      curSnow += (target.snowFactor - curSnow) * blend;
      curDust += (target.dustFactor - curDust) * blend;

      sc.environmentIntensity = 0.42 * (1 - curNight * 0.78);

      // Keep sky dome centered on camera
      skyDome.position.set(camX, 0, camZ);
      stars.position.set(camX, 0, camZ);

      const sunriseAmt = preset === 'sunny' ? getSunriseFactor(hour) : 0;
      const midnightNeon = preset === 'night' && isMidnightNeonHour(hour);
      const effectiveHour = preset === 'night' ? 22 : preset === 'sunset' ? 17.65 : hour;
      const sunAngle = ((effectiveHour - 6) / 12) * Math.PI;
      const sx = Math.cos(sunAngle) * 420;
      const sy = Math.max(42, Math.sin(sunAngle) * 380);
      const sz = 210;
      sunLight.position.set(sx, sy, sz);
      skyUniforms.uTime.value += dt;
      skyUniforms.uNightFactor.value = curNight;
      skyUniforms.uSunDir.value.set(sx, Math.sin(sunAngle) * 380, sz).normalize();
      if (midnightNeon) {
        skyUniforms.uSunGlowColor.value.setHex(0x63e6ff);
      } else if (preset === 'sunset') {
        skyUniforms.uSunGlowColor.value.setHex(0xffb35c);
      } else if (sunriseAmt > 0.2) {
        skyUniforms.uSunGlowColor.value.setHex(0xffc994);
      } else if (preset === 'night') {
        skyUniforms.uSunGlowColor.value.setHex(0x99bcff);
      } else if (preset === 'snow') {
        skyUniforms.uSunGlowColor.value.setHex(0xeaf4ff);
      } else {
        skyUniforms.uSunGlowColor.value.setHex(0xfff5d6);
      }
      skyUniforms.uGlowIntensity.value =
        preset === 'rain'
          ? 0.14
          : preset === 'snow'
            ? 0.22
            : preset === 'night'
              ? midnightNeon
                ? 0.34
                : 0.15
              : preset === 'sunset'
                ? 0.95
                : 0.78 + sunriseAmt * 0.22;
      skyUniforms.uCloudDensity.value =
        preset === 'rain'
          ? 0.92
          : preset === 'snow'
            ? 0.88
            : preset === 'sandstorm'
              ? 0.7
              : preset === 'sunset'
                ? 0.56
                : season === 'winter'
                  ? 0.64
                  : 0.46;
      if (preset === 'night') {
        skyUniforms.uCloudLitColor.value.setHex(midnightNeon ? 0x6249a8 : 0x3a4d78);
        skyUniforms.uCloudShadeColor.value.setHex(midnightNeon ? 0x10132e : 0x0c1426);
      } else if (preset === 'sunset') {
        skyUniforms.uCloudLitColor.value.setHex(0xffc98f);
        skyUniforms.uCloudShadeColor.value.setHex(0x6e475f);
      } else if (preset === 'rain') {
        skyUniforms.uCloudLitColor.value.setHex(0x8899ab);
        skyUniforms.uCloudShadeColor.value.setHex(0x3b4958);
      } else if (preset === 'snow') {
        skyUniforms.uCloudLitColor.value.setHex(0xf0f6fc);
        skyUniforms.uCloudShadeColor.value.setHex(0x8698ab);
      } else if (sunriseAmt > 0.2) {
        skyUniforms.uCloudLitColor.value.setHex(0xffe0c4);
        skyUniforms.uCloudShadeColor.value.setHex(0x8e728f);
      } else {
        skyUniforms.uCloudLitColor.value.setHex(0xffffff);
        skyUniforms.uCloudShadeColor.value.setHex(0xb8cfe6);
      }

      starMat.opacity = Math.max(0, (curNight - 0.32) * 1.5);
      stars.visible = starMat.opacity > 0.02;

      // Rain streaks
      rainMat.opacity = curRain * 0.64;
      rainLines.visible = rainMat.opacity > 0.02;
      if (rainLines.visible) {
        const count = Math.floor(MAX_RAIN * particleRatio);
        rainGeo.setDrawRange(0, count * 2);
        const pos = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          rainOffsets[i * 3 + 1] -= 68 * dt;
          if (rainOffsets[i * 3 + 1] < -10) rainOffsets[i * 3 + 1] = 72;
          const rx = camX + rainOffsets[i * 3];
          const ry = Math.max(0, camY - 12) + rainOffsets[i * 3 + 1];
          const rz = camZ + rainOffsets[i * 3 + 2];
          pos.setXYZ(i * 2, rx, ry, rz);
          pos.setXYZ(i * 2 + 1, rx - 0.72, ry - 3.3, rz);
        }
        pos.needsUpdate = true;
      }

      // Soft swirling snowfall
      const sPal = getSeasonPalette(season);
      snowMat.opacity = curSnow * 0.92;
      snowPoints.visible = snowMat.opacity > 0.02;
      if (snowPoints.visible) {
        const count = Math.floor(MAX_SNOW * particleRatio);
        snowGeo.setDrawRange(0, count);
        const pos = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          const ph = snowSeeds[i];
          const fall = 7.5 + (i % 5) * 1.4;
          snowOffsets[i * 3 + 1] -= fall * dt;
          snowOffsets[i * 3] += (Math.sin(animClock * 1.2 + ph) * 3.8 + 1.8) * dt;
          snowOffsets[i * 3 + 2] += Math.cos(animClock * 0.9 + ph) * 2.4 * dt;
          if (snowOffsets[i * 3 + 1] < -10) snowOffsets[i * 3 + 1] = 75;
          if (snowOffsets[i * 3] > 88) snowOffsets[i * 3] = -88;
          if (snowOffsets[i * 3 + 2] > 88) snowOffsets[i * 3 + 2] = -88;
          if (snowOffsets[i * 3 + 2] < -88) snowOffsets[i * 3 + 2] = 88;
          pos.setXYZ(
            i,
            camX + snowOffsets[i * 3],
            Math.max(0, camY - 12) + snowOffsets[i * 3 + 1],
            camZ + snowOffsets[i * 3 + 2]
          );
        }
        pos.needsUpdate = true;
      }

      // Seasonal drifting ambient particles (Spring blossom petals / Autumn leaves / Winter light flurries)
      const seaActive =
        sPal.ambientParticleKind !== 'none' && curRain < 0.35 && curDust < 0.35 && curSnow < 0.35;
      seaMat.color.setHex(sPal.ambientParticleColor);
      seaMat.size = sPal.ambientParticleKind === 'leaves' ? 1.45 : sPal.ambientParticleKind === 'petals' ? 1.05 : 0.95;
      seaMat.opacity = seaActive ? (sPal.ambientParticleKind === 'flurries' ? 0.62 : 0.72) : 0;
      seaPoints.visible = seaMat.opacity > 0.02;
      if (seaPoints.visible) {
        const count = Math.floor(MAX_SEASONAL * particleRatio);
        seaGeo.setDrawRange(0, count);
        const pos = seaGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          const ph = seaSeeds[i];
          seaOffsets[i * 3 + 1] -= sPal.ambientParticleSpeedY * (0.75 + (i % 4) * 0.14) * dt;
          seaOffsets[i * 3] += (sPal.ambientParticleDriftX + Math.sin(animClock * 1.4 + ph) * 3.2) * dt;
          seaOffsets[i * 3 + 2] += Math.cos(animClock * 1.1 + ph) * 2.2 * dt;
          if (seaOffsets[i * 3 + 1] < -6) seaOffsets[i * 3 + 1] = 46;
          if (seaOffsets[i * 3] > 72) seaOffsets[i * 3] = -72;
          if (seaOffsets[i * 3 + 2] > 72) seaOffsets[i * 3 + 2] = -72;
          if (seaOffsets[i * 3 + 2] < -72) seaOffsets[i * 3 + 2] = 72;
          pos.setXYZ(
            i,
            camX + seaOffsets[i * 3],
            Math.max(0.5, camY - 8) + seaOffsets[i * 3 + 1],
            camZ + seaOffsets[i * 3 + 2]
          );
        }
        pos.needsUpdate = true;
      }

      // Sandstorm dust
      dustMat.opacity = curDust * 0.62;
      dustPoints.visible = dustMat.opacity > 0.02;
      if (dustPoints.visible) {
        const count = Math.floor(MAX_DUST * particleRatio);
        dustGeo.setDrawRange(0, count);
        const pos = dustGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          dustOffsets[i * 3] += 32 * dt;
          if (dustOffsets[i * 3] > 90) dustOffsets[i * 3] = -90;
          pos.setXYZ(
            i,
            camX + dustOffsets[i * 3],
            Math.max(1, camY - 10) + dustOffsets[i * 3 + 1],
            camZ + dustOffsets[i * 3 + 2]
          );
        }
        pos.needsUpdate = true;
      }
    },
  };
}

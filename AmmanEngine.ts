import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VisualFilterShader, DetailShader } from './visualFilter';
import { createMultiplayer } from './multiplayer';
import { createRagdoll } from './ragdoll';
import { buildFuelStations, FUEL_STATIONS } from './fuel';
import { buildNature } from './nature';
import { buildLeisureDistrict } from './leisureDistrict';
import { createCompanion } from './companion';
import { buildMayaRuins } from './mayaRuins';
import { EXPANSION_SITES } from './expansionData';
import { createMarineWorld } from './marineWorld';
import { createBirdLife } from './birdLife';
import { GLASS_PASSAGE, insideGlassPassage } from './marineData';
import type { AircraftModel } from './aircraftModels';
import {
  CameraMode,
  CarColorId,
  EraMode,
  GamePhase,
  GuideMessage,
  HudSnapshot,
  InputState,
  LandmarkMarker,
  QualityMode,
  ResolvedQualityTier,
  VehicleMode,
  VrMode,
  WeatherPreset,
} from './types';
import {
  createAiDirectorState,
  evaluateAiQuality,
  getQualityConfig,
  loadSavedAiSharpen,
  loadSavedQualityMode,
  QUALITY_TIERS,
  saveAiSharpen,
  saveQualityMode,
} from './aiDirector';
import { AmmanAudioEngine } from './audio';
import {
  composeFinalPhoto,
  computePhotoCameraPose,
  DEFAULT_PHOTO_SETTINGS,
  PhotoSettings,
  PlacedSticker,
  renderDofComposite,
} from './photoMode';
import { buildAmman2040, Future2040Handles } from './future2040';
import { buildAmmanLandmarks, LandmarksHandles } from './landmarks3d';
import { buildAmmanMetro, MetroHandles } from './metro';
import { buildGlobalDistricts, GlobalDistrictsHandles } from './globalDistricts';
import { answerGuideQuestion, findNearestLandmark, LANDMARKS } from './landmarks';
import { getLightingPresetDef, LightingPresetId, resolveWeatherForSliderHour } from './lightingPresets';
import {
  createInitialCarState,
  createInitialDroneState,
  createInitialHelicopterState,
  createInitialPlaneState,
  damp,
  ImpactEvent,
  stepCarPhysics,
  stepDronePhysics,
  stepHelicopterPhysics,
  stepPlanePhysics,
} from './physics';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { createTrafficSystem, TrafficSystem } from './traffic';
import {
  CAR_COLORS,
  createPlayerCarMesh,
  createPlayerHelicopterMesh,
  createPlayerPlaneMesh,
  PlayerCarMesh,
  PlayerHelicopterMesh,
  PlayerPlaneMesh,
} from './vehicles3d';
import { createWeatherSystem, getDefaultHourForPreset, WeatherSystem } from './weather';
import { buildAmmanWorld, WorldHandles } from './worldBuilder';
import { getDriveSurfaceHeight, getFlightGroundHeight, getTerrainHeight, WATER_LEVEL } from './terrain';
import { buildExpansionWorld } from './expansionWorld';
import { registerPalaceCollisions, addPalaceLights } from './palaceWorld';
import { createCharacter, createFoot, stepFoot, toggleUnderground } from './character';
import { createBoatMesh, createBoatState, stepBoat } from './boats';
import { createCrashEffects } from './crashEffects';
import { createHeritageTrees } from './heritageTrees';

// Reusable scratch math helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _right = new THREE.Vector3();

const PARTICLE_POOL_SIZE = 140;

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGuideMessage: (msg: GuideMessage) => void;
  onPhotoOrbitChange?: () => void;
}

export class AmmanEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private filterPass: ShaderPass | null = null;
  private detailPass: ShaderPass | null = null;
  private filterMode: HudSnapshot['filterMode'] = 'natural';
  private multiplayer: ReturnType<typeof createMultiplayer>;
  private ragdoll: ReturnType<typeof createRagdoll>;
  private importedCar: THREE.Group | null = null;
  private marine:ReturnType<typeof createMarineWorld>;
  private birds:ReturnType<typeof createBirdLife>;
  private importedWheels: THREE.Object3D[] = [];
  private builtInCar: 'reference-coupe' | 'classic-sport' | 'modern-sport' | 'hyper-sport' | 'muscle-coupe' | 'classic-convertible' | 'formula-racer' | 'street-bike' = 'reference-coupe';
  private streetStyle=false;
  private carRequest=0;
  private aircraftModel:AircraftModel='swept-jet';
  private aircraftRequest=0;
  private customAircraft:THREE.Group|null=null;
  private aircraftProps:THREE.Object3D[]=[];
  private aircraftGear:THREE.Object3D[]=[];
  private skyDome:THREE.Object3D|undefined;
  private fuel = { car: 100, plane: 100, helicopter: 100 };
  private nature: ReturnType<typeof buildNature>;
  private leisure: ReturnType<typeof buildLeisureDistrict>;
  private companion: ReturnType<typeof createCompanion>;
  private envTex: THREE.Texture;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private stereoLeftCam: THREE.PerspectiveCamera;
  private stereoRightCam: THREE.PerspectiveCamera;
  private xrRig: THREE.Group;
  private textures: ProceduralTextures;
  private world: WorldHandles;
  private landmarks3d: LandmarksHandles;
  private metro: MetroHandles;
  private expansion: ReturnType<typeof buildExpansionWorld>;
  private palaceLights: ReturnType<typeof addPalaceLights>;
  private character = createCharacter();
  private boatMesh = createBoatMesh();
  private boat = createBoatState();
  private crashEffects: ReturnType<typeof createCrashEffects>;
  private heritageTrees: ReturnType<typeof createHeritageTrees>;
  private globalDistricts: GlobalDistrictsHandles;
  private future2040: Future2040Handles;
  private traffic: TrafficSystem;
  private weatherSys: WeatherSystem;
  private carMesh: PlayerCarMesh;
  private planeMesh: PlayerPlaneMesh;
  private heliMesh: PlayerHelicopterMesh;
  private audio: AmmanAudioEngine;
  private _impact: ImpactEvent = { hit: false, x: 0, y: 0, z: 0, intensity: 0 };

  // Zero-GC pooled exhaust / tire smoke / contrail particles
  private partPos: Float32Array;
  private partVel: Float32Array;
  private partLife: Float32Array;
  private partCursor = 0;
  private partGeo: THREE.BufferGeometry;
  private partPoints: THREE.Points;

  // Simulation state
  private phase: GamePhase = 'title';
  private era: EraMode = '2040';
  private showMarkers = true;
  private vehicle: VehicleMode = 'car';
  private cameraMode: CameraMode = 'chase';
  private weather: WeatherPreset = 'sunny';
  private timeOfDay = 10.5;
  private autoCycleTime = false;
  private qualityMode: QualityMode = 'auto';
  private activeTier: ResolvedQualityTier = 'high';
  private aiSharpen = true;
  private aiDirector = createAiDirectorState('high');
  private vrMode: VrMode = 'off';
  private webXrSupported = false;
  private activeXrSession: XRSession | null = null;
  private muted = false;
  private carColor: CarColorId = 'crimson';
  private discoveredIds = new Set<string>();
  private nearestLandmarkId: string | null = null;
  private distanceMeters = 0;
  private webglLost = false;
  private guideSeq = 1;

  private car = createInitialCarState();
  private plane = createInitialPlaneState();
  private heli = createInitialHelicopterState();
  private drone = createInitialDroneState();
  private foot = createFoot(this.car.x + 3, this.car.z + 3, this.car.yaw);

  private camPos = new THREE.Vector3(-185, 88, 128);
  private camLook = new THREE.Vector3(0, 18, -90);
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private zoomOffset = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private photoSettings: PhotoSettings = { ...DEFAULT_PHOTO_SETTINGS };
  private photoOrbitYaw = 0;
  private photoOrbitPitch = 0;
  private photoPrevFov = 60;
  private photoDragging = false;
  private photoOnOrbitChange: (() => void) | null = null;

  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    brakeOrUp: false,
    boostOrDown: false,
    pitchUp: false,
    pitchDown: false,
  };
  private keys = new Set<string>();

  // Loop & timing
  private disposed = false;
  private frameId = 0;
  private lastFrameMs = performance.now();
  private elapsed = 0;
  private fps = 60;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;

  // Sweeping panoramic tour highlighting West Amman 2040, Abdoun Bridge, Mosque, Roman Theater, Citadel, Ring Highway & Outer Suburbs
  private tourCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-250, 108, 165),
      new THREE.Vector3(-18, 76, 128),
      new THREE.Vector3(240, 88, 72),
      new THREE.Vector3(410, 118, -245),
      new THREE.Vector3(85, 110, -490),
      new THREE.Vector3(-480, 132, -420),
    ],
    true
  );

  constructor(container: HTMLElement, callbacks: EngineCallbacks, autostart = false) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.qualityMode = loadSavedQualityMode();
    this.aiSharpen = loadSavedAiSharpen();
    const initialTier: ResolvedQualityTier = this.isSoftwareGl
      ? 'low'
      : this.qualityMode === 'auto'
        ? 'high'
        : this.qualityMode;
    this.activeTier = initialTier;
    this.aiDirector = createAiDirectorState(this.activeTier);
    this.audio = new AmmanAudioEngine();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'amman-canvas');

    this.scene = new THREE.Scene();

    // Outdoor Mediterranean sky + warm limestone earth PMREM environment (replaces sterile indoor RoomEnvironment box!)
    const envScene = new THREE.Scene();
    const envSkyGeo = new THREE.SphereGeometry(20, 24, 16);
    const envSkyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 zenith = vec3(0.18, 0.42, 0.72);
          vec3 horizon = vec3(0.84, 0.80, 0.74);
          vec3 ground = vec3(0.28, 0.25, 0.20);
          vec3 col = y >= 0.0
            ? mix(horizon, zenith, pow(clamp(y, 0.0, 1.0), 0.55))
            : mix(horizon * 0.65, ground, pow(clamp(-y, 0.0, 1.0), 0.45));
          float sunDot = max(0.0, dot(normalize(vDir), normalize(vec3(0.45, 0.55, 0.7))));
          col += vec3(1.0, 0.90, 0.70) * pow(sunDot, 22.0) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const envSkyMesh = new THREE.Mesh(envSkyGeo, envSkyMat);
    envScene.add(envSkyMesh);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.55;
    envSkyGeo.dispose();
    envSkyMat.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 7000);
    this.multiplayer = createMultiplayer(this.scene, s => this.emitGuide('اللعب الجماعي', s));
    this.ragdoll = createRagdoll(this.scene);
    this.heritageTrees = createHeritageTrees(this.scene);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setSize(width, height);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.045, 0.08, 1.65);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.filterPass = new ShaderPass(VisualFilterShader);
      this.filterPass.uniforms.resolution.value.set(width, height);
      this.filterPass.enabled = false;
      this.composer.addPass(this.filterPass);
      this.detailPass = new ShaderPass(DetailShader);
      this.renderer.getDrawingBufferSize(this.detailPass.uniforms.resolution.value);
      this.detailPass.enabled = this.aiSharpen;
      this.composer.addPass(this.detailPass);
    }
    this.stereoLeftCam = new THREE.PerspectiveCamera(68, (width * 0.5) / height, 0.25, 3800);
    this.stereoRightCam = new THREE.PerspectiveCamera(68, (width * 0.5) / height, 0.25, 3800);
    this.xrRig = new THREE.Group();
    this.xrRig.add(this.camera);
    this.scene.add(this.xrRig);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.weatherSys = createWeatherSystem(this.scene);
    this.world = buildAmmanWorld(this.scene, this.textures);
    this.landmarks3d = buildAmmanLandmarks(this.scene, this.textures);
    this.metro = buildAmmanMetro(this.scene);
    this.expansion = buildExpansionWorld(this.scene);
    registerPalaceCollisions();
    this.palaceLights=addPalaceLights(this.scene);
    buildFuelStations(this.scene);
    this.nature = buildNature(this.scene);
    this.leisure = buildLeisureDistrict(this.scene);
    const mayaFallback=buildMayaRuins(this.scene);
    void this.loadLandmarkModels(mayaFallback);
    this.marine=createMarineWorld(this.scene);
    this.birds=createBirdLife(this.scene);
    this.companion = createCompanion(this.scene);
    this.crashEffects=createCrashEffects(this.scene);
    this.scene.add(this.character.root);
    this.character.root.visible = false;
    this.scene.add(this.boatMesh.root);
    this.boatMesh.root.visible=false;
    this.globalDistricts = buildGlobalDistricts(this.scene, this.textures);
    this.future2040 = buildAmman2040(this.scene, this.textures);
    this.future2040.setVisible(this.era === '2040');
    this.traffic = createTrafficSystem(this.scene, this.textures.contactShadow);

    this.carMesh = createPlayerCarMesh(this.textures.contactShadow);
    this.scene.add(this.carMesh.root);
    void this.loadBuiltInCar('reference-coupe');

    this.planeMesh = createPlayerPlaneMesh(this.textures.contactShadow, false);
    this.scene.add(this.planeMesh.root);
    void this.setAircraftModel('swept-jet');

    this.heliMesh = createPlayerHelicopterMesh(this.textures.contactShadow, 0x1a5696, false);
    this.scene.add(this.heliMesh.root);

    // Pooled particle trail buffer (drift smoke, boost puffs, jet contrails)
    this.partPos = new Float32Array(PARTICLE_POOL_SIZE * 3);
    this.partVel = new Float32Array(PARTICLE_POOL_SIZE * 3);
    this.partLife = new Float32Array(PARTICLE_POOL_SIZE);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.partPos[i * 3 + 1] = -999;
    }
    this.partGeo = new THREE.BufferGeometry();
    this.partGeo.setAttribute('position', new THREE.BufferAttribute(this.partPos, 3));
    const partMat = new THREE.PointsMaterial({
      color: 0xeff2f6,
      size: 2.2,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.partPoints = new THREE.Points(this.partGeo, partMat);
    this.partPoints.frustumCulled = false;
    this.scene.add(this.partPoints);

    this.syncVehicleMeshes(0);
    this.applyQualityTier(this.activeTier, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (typeof navigator !== 'undefined' && navigator.xr?.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          this.webXrSupported = supported;
          this.emitHud();
        })
        .catch(() => {});
    }

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (autostart) {
      this.startGame('car', true);
    } else {
      this.setPhase('title');
      this.camera.position.set(-215, 96, 132);
      this.camera.lookAt(-20, 24, -105);
    }

    // Force immediate synchronous atmosphere + scene + first frame render so canvas is NEVER blank on load!
    this.weatherSys.snapNext();
    this.weatherSys.update(
      this.weather,
      this.timeOfDay,
      QUALITY_TIERS[this.activeTier].fogFarScale,
      0.016,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this.renderer,
      this.scene
    );
    this.world.update(0, 0.016, this.weatherSys.nightFactor, this.weatherSys.rainFactor);
    this.landmarks3d.update(0, 0.016, this.weatherSys.nightFactor);
    this.metro.update(0, 0.016, this.weatherSys.nightFactor);
    this.expansion.update(0);
    this.globalDistricts.update(0, 0.016, this.weatherSys.nightFactor);
    this.future2040.update(0, 0.016, this.weatherSys.nightFactor);
    this.traffic.update(0, 0.016, this.weatherSys.nightFactor, this.car.x, this.car.z, this.car.y);
    this.syncVehicleMeshes(this.weatherSys.nightFactor);
    this.renderScene();

    this.emitHud();
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private emitParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) {
    const i = this.partCursor;
    this.partCursor = (this.partCursor + 1) % PARTICLE_POOL_SIZE;
    this.partPos[i * 3] = x;
    this.partPos[i * 3 + 1] = y;
    this.partPos[i * 3 + 2] = z;
    this.partVel[i * 3] = vx;
    this.partVel[i * 3 + 1] = vy;
    this.partVel[i * 3 + 2] = vz;
    this.partLife[i] = life;
  }

  private emitImpactBurst(x: number, y: number, z: number, intensity: number) {
    this.audio.playImpact(intensity);
    const count = Math.min(8, Math.max(3, Math.round(intensity * 7)));
    for (let k = 0; k < count; k++) {
      this.emitParticle(
        x + (Math.random() - 0.5) * 0.8,
        y + (Math.random() - 0.5) * 0.6,
        z + (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 8 * intensity,
        2.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 8 * intensity,
        0.45 + Math.random() * 0.25
      );
    }
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      if (this.partLife[i] > 0) {
        dirty = true;
        this.partLife[i] -= dt;
        if (this.partLife[i] <= 0) {
          this.partPos[i * 3 + 1] = -999;
        } else {
          this.partPos[i * 3] += this.partVel[i * 3] * dt;
          this.partPos[i * 3 + 1] += this.partVel[i * 3 + 1] * dt;
          this.partPos[i * 3 + 2] += this.partVel[i * 3 + 2] * dt;
        }
      }
    }
    if (dirty) {
      (this.partGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private setPhase(p: GamePhase) {
    this.phase = p;
    document.body.dataset.state = p;
    if (p !== 'playing') {
      this.clearInputs();
    }
    this.emitHud();
  }

  startGame(initialVehicle: VehicleMode = 'car', skipAudioUnlock = false) {
    if (!skipAudioUnlock) {
      this.audio.unlock();
    }
    this.vehicle = initialVehicle;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
    this.clearInputs();
    (document.activeElement as HTMLElement | null)?.blur?.();

    if (initialVehicle === 'car') {
      const fx = Math.sin(this.car.yaw);
      const fz = Math.cos(this.car.yaw);
      this.camPos.set(this.car.x - fx * 11, this.car.y + 4.4, this.car.z - fz * 11);
      this.camLook.set(this.car.x + fx * 16, this.car.y + 1.8, this.car.z + fz * 16);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (initialVehicle === 'plane') {
      this.camPos.set(this.plane.x - 24, this.plane.y + 8, this.plane.z);
      this.camLook.set(this.plane.x + 22, this.plane.y + 2, this.plane.z);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (initialVehicle === 'helicopter') {
      const fx = Math.sin(this.heli.yaw);
      const fz = Math.cos(this.heli.yaw);
      this.camPos.set(this.heli.x - fx * 19, this.heli.y + 7.5, this.heli.z - fz * 19);
      this.camLook.set(this.heli.x + fx * 22, this.heli.y + 1.5, this.heli.z + fz * 22);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (initialVehicle === 'boat') {
      this.camPos.set(this.boat.x-12,this.boat.y+5,this.boat.z);
      this.camLook.set(this.boat.x,this.boat.y+1,this.boat.z);
      this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    } else if (initialVehicle === 'foot') {
      this.foot = createFoot(this.car.x + 3, this.car.z + 3, this.car.yaw);
      this.camPos.set(this.foot.x - Math.sin(this.foot.viewYaw)*5, this.foot.y+2.4, this.foot.z-Math.cos(this.foot.viewYaw)*5);
      this.camLook.set(this.foot.x, this.foot.y+1.3, this.foot.z);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else {
      this.camPos.set(this.drone.x, this.drone.y, this.drone.z);
      this.camera.position.copy(this.camPos);
    }

    this.setPhase('playing');
    this.checkLandmarks();
  }

  setEra(era: EraMode) {
    this.audio.unlock();
    this.era = era;
    this.future2040.setVisible(era === '2040');
    this.emitGuide(
      era === '2040' ? 'رؤية عمّان 2040' : 'عمّان الحاضر 2026',
      era === '2040'
        ? 'تم تفعيل أبراج عمّان 2040 البيئية الملتوية، القطار المعلق، أقواس النهر الذكية والتكاسي الطائرة.'
        : 'تم التبديل إلى معالم عمّان الحالية دون إضافات عام 2040 للمقارنة المعمارية.',
      false
    );
    this.emitHud();
  }

  private nearbyVehicle(): 'car' | 'plane' | 'helicopter' | null {
    if (this.vehicle !== 'foot' || this.foot.underground) return null;
    const f=this.foot;
    const candidates = [
      { mode:'car' as const, p:this.car, radius:6, ready:Math.abs(this.car.speed)<2 },
      { mode:'plane' as const, p:this.plane, radius:22, ready:!this.plane.airborne && this.plane.speed<4 },
      { mode:'helicopter' as const, p:this.heli, radius:13, ready:Math.hypot(this.heli.vx,this.heli.vz)<3 && this.heli.y-getFlightGroundHeight(this.heli.x,this.heli.z,this.heli.y)<2.5 },
    ];
    return candidates.filter(c=>c.ready && Math.abs(c.p.y-f.y)<4 && Math.hypot(c.p.x-f.x,c.p.z-f.z)<c.radius)
      .sort((a,b)=>Math.hypot(a.p.x-f.x,a.p.z-f.z)-Math.hypot(b.p.x-f.x,b.p.z-f.z))[0]?.mode ?? null;
  }

  private canExit(): boolean {
    if(this.vehicle==='car') return Math.abs(this.car.speed)<2;
    if(this.vehicle==='plane') return !this.plane.airborne && this.plane.speed<4;
    if(this.vehicle==='helicopter') return Math.hypot(this.heli.vx,this.heli.vz)<3 && this.heli.y-getFlightGroundHeight(this.heli.x,this.heli.z,this.heli.y)<2.5;
    return false;
  }

  private nearFuel(): boolean {
    if (!['car','plane','helicopter'].includes(this.vehicle) || !this.canExit()) return false;
    const p=this.getPlayerPos();
    return FUEL_STATIONS.some(s=>(s.kind==='car' ? this.vehicle==='car' : this.vehicle!=='car') && Math.hypot(s.x-p.x,s.z-p.z)<25);
  }

  private interactionLabel(): string | null {
    if(this.nearFuel()) return 'تعبئة الوقود';
    if(this.canExit()) return 'النزول';
    if(this.vehicle!=='foot') return null;
    const near=this.nearbyVehicle();
    if(near) return near==='car' ? 'ركوب السيارة' : near==='plane' ? 'ركوب الطائرة' : 'ركوب المروحية';
    if(Math.hypot(this.foot.x+110,this.foot.z+73)<8 || (this.foot.underground && Math.hypot(this.foot.x+110,this.foot.z+74)<9))
      return this.foot.underground ? 'الخروج من المترو' : 'دخول المترو';
    return null;
  }

  interact() {
    if(this.phase!=='playing') return;
    this.audio.unlock();
    if(this.nearFuel() && (this.vehicle==='car' || this.vehicle==='plane' || this.vehicle==='helicopter')) {
      this.fuel[this.vehicle]=100; this.emitGuide('الوقود','تمت تعبئة الخزان.'); this.emitHud(); return;
    }
    if(this.canExit()) {
      const p=this.getPlayerPos();
      const yaw=this.vehicle==='car' ? this.car.yaw : this.vehicle==='plane' ? this.plane.yaw : this.heli.yaw;
      const offset=this.vehicle==='car' ? 3.5 : this.vehicle==='plane' ? 10 : 6;
      this.foot=createFoot(p.x+Math.cos(yaw)*offset,p.z-Math.sin(yaw)*offset,yaw);
      this.vehicle='foot'; this.cameraMode='chase'; this.orbitYawOffset=0; this.orbitPitchOffset=0;
      this.emitHud(); return;
    }
    if(this.vehicle==='foot') {
      const near=this.nearbyVehicle();
      if(near) {
        this.vehicle=near; this.cameraMode='chase'; this.orbitYawOffset=0; this.orbitPitchOffset=0;
        this.emitHud(); return;
      }
      if(toggleUnderground(this.foot)) {
        this.camPos.set(this.foot.x,this.foot.y+1.7,this.foot.z+3);
        this.camLook.set(this.foot.x,this.foot.y+1.3,this.foot.z);
        this.emitGuide(this.foot.underground ? 'رصيف المترو' : 'سطح المدينة','اضغط E قرب نقطة الدخول للخروج أو الدخول.');
        this.emitHud();
      }
    }
  }

  async loadBuiltInCar(style: typeof this.builtInCar) {
    const request=++this.carRequest;
    this.builtInCar=style;
    try {
      const response = await fetch(`/assets/${style}.glb`);
      if (!response.ok) throw new Error('Model unavailable');
      const file = new File([await response.blob()], `${style}.glb`, { type: 'model/gltf-binary' });
      if (request===this.carRequest) await this.importCar(file, true, request, style==='street-bike' ? 2.4 : style==='formula-racer' ? 5.1 : 4.4);
    } catch { /* Keep the procedural car available if the model cannot load. */ }
  }

  private async loadLandmarkModels(mayaFallback: THREE.Group) {
    const loader=new GLTFLoader();
    const attach=async (asset:string, site: {x:number; z:number; height:number}, ready:()=>void) => {
      try {
        const gltf=await loader.loadAsync(`/assets/${asset}.glb`);
        gltf.scene.position.set(site.x,site.height,site.z);
        gltf.scene.traverse(o=>{ if(o instanceof THREE.Mesh) { o.castShadow=true; o.receiveShadow=true; } });
        this.scene.add(gltf.scene);
        ready();
      } catch { /* Keep the procedural landmark if its asset cannot be loaded. */ }
    };
    await Promise.all([
      attach('dexter-residence',EXPANSION_SITES.dexter,()=>this.expansion.useBlenderHouse()),
      attach('maya-ruins',EXPANSION_SITES.maya,()=>{ mayaFallback.visible=false; }),
      attach('berk-cliffs',EXPANSION_SITES.berk,()=>this.expansion.useBlenderBerk()),
      attach('baroque-palace',EXPANSION_SITES.palace,()=>{}),
      attach('gothic-castle',EXPANSION_SITES.castle,()=>{}),
      attach('tracked-utility',{x:EXPANSION_SITES.base.x+60,z:EXPANSION_SITES.base.z+55,height:EXPANSION_SITES.base.height},()=>{}),
    ]);
  }

  toggleBuiltInCar() {
    const styles=['reference-coupe','hyper-sport','muscle-coupe','classic-sport','modern-sport','classic-convertible','formula-racer','street-bike'] as const;
    const style=styles[(styles.indexOf(this.builtInCar)+1)%styles.length];
    this.setCarColor(style==='hyper-sport' ? 'orange' : style==='modern-sport' || style==='classic-convertible' ? 'pearl' : style==='formula-racer' || style==='street-bike' ? 'obsidian' : 'crimson');
    void this.loadBuiltInCar(style);
  }

  async setAircraftModel(model:AircraftModel) {
    this.aircraftModel=model; const request=++this.aircraftRequest; this.emitHud();
    try {
      const gltf=await new GLTFLoader().loadAsync('/assets/air-'+model+'.glb');
      if(this.disposed || request!==this.aircraftRequest) return;
      const bounds=new THREE.Box3().setFromObject(gltf.scene),size=bounds.getSize(new THREE.Vector3());
      if(size.z<0.001) return;
      const center=bounds.getCenter(new THREE.Vector3()), wrapper=new THREE.Group(),inner=new THREE.Group();
      inner.position.set(-center.x,-bounds.min.y,-center.z);inner.add(gltf.scene);wrapper.add(inner);
      wrapper.scale.setScalar(15.8/size.z);
      if(this.customAircraft) this.planeMesh.root.remove(this.customAircraft);
      for(const child of this.planeMesh.root.children) if(child!==this.planeMesh.shadow) child.visible=false;
      this.aircraftProps=[];this.aircraftGear=[];
      wrapper.traverse(o=>{
        if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}
        if(o.name.startsWith('Propeller')) this.aircraftProps.push(o);
        if(o.name.startsWith('Landing_strut') || o.name.startsWith('Wheel')) this.aircraftGear.push(o);
      });
      this.planeMesh.root.add(wrapper);this.customAircraft=wrapper;
    } catch { /* Keep the previous aircraft if loading fails. */ }
  }

  async importCar(file: File, silent = false, request=++this.carRequest, targetLength=4.4) {
    try {
      if (!file.name.toLowerCase().endsWith('.glb') || file.size > 100 * 1024 * 1024) throw new Error('Invalid GLB');
      const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
      if (request!==this.carRequest || this.disposed) return false;
      const model = gltf.scene;
      let bounds = new THREE.Box3().setFromObject(model);
      let size = bounds.getSize(new THREE.Vector3());
      if (size.x > size.z) { model.rotation.y += Math.PI / 2; model.updateMatrixWorld(true); bounds = new THREE.Box3().setFromObject(model); size = bounds.getSize(new THREE.Vector3()); }
      if (!Number.isFinite(size.z) || size.z < 0.001) throw new Error('Empty model');
      const wrapper = new THREE.Group(), centered = new THREE.Group();
      const center = bounds.getCenter(new THREE.Vector3());
      centered.position.set(-center.x, -bounds.min.y, -center.z); centered.add(model);
      wrapper.add(centered); wrapper.scale.setScalar(targetLength / size.z);
      if (this.importedCar) {
        this.carMesh.bodyTilt.remove(this.importedCar);
        this.importedCar.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); } });
      }
      for (const child of this.carMesh.bodyTilt.children) if (child instanceof THREE.Mesh) child.visible = false;
      for (const child of this.carMesh.root.children) if (child !== this.carMesh.bodyTilt) child.visible = false;
      wrapper.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.carMesh.bodyTilt.add(wrapper); this.importedCar = wrapper;
      this.importedWheels = [];
      wrapper.traverse(o => { if (o.name.startsWith('Wheel_')) this.importedWheels.push(o); });
      this.paintImportedCar();
      if (!silent) this.emitGuide('السيارة', 'تم استيراد نموذج السيارة. اضغط U لتدويره 180 درجة عند الحاجة.');
      return true;
    } catch {
      if (!silent) this.emitGuide('السيارة', 'تعذر قراءة ملف GLB. اختر نموذج سيارة صالحاً بحجم أقل من 100 ميغابايت.');
      return false;
    }
  }

  private paintImportedCar() {
    this.importedCar?.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial && material.name.startsWith('Paint')) {
          material.color.setHex(CAR_COLORS[this.carColor].hex);
        }
      }
    });
  }

  cycleFilter() {
    const modes = ['natural', 'cartoon', 'cinematic'] as const;
    this.filterMode = modes[(modes.indexOf(this.filterMode) + 1) % modes.length];
    if (this.filterPass) {
      this.filterPass.enabled = this.filterMode !== 'natural';
      this.filterPass.uniforms.style.value = this.filterMode === 'cartoon' ? 1 : 2;
    } else {
      this.renderer.domElement.style.filter = this.filterMode === 'natural' ? '' :
        this.filterMode === 'cartoon' ? 'saturate(1.3) contrast(1.12)' : 'saturate(1.12) contrast(1.06)';
    }
  }

  toggleOnline() { this.multiplayer.connect(); }

  toggleMarkers() {
    this.showMarkers = !this.showMarkers;
    this.emitHud();
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  returnToTitle() {
    this.exitVr();
    this.setPhase('title');
  }

  enterPhotoMode(initialSettings?: Partial<PhotoSettings>, onOrbitChange?: () => void) {
    this.audio.unlock();
    if (this.vrMode !== 'off') this.exitVr();
    if (this.phase === 'photo') return;
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.photoPrevFov = this.camera.fov;
    this.photoSettings = { ...DEFAULT_PHOTO_SETTINGS, ...(initialSettings ?? {}) };
    this.photoOrbitYaw = 0;
    this.photoOrbitPitch = 0;
    this.photoDragging = false;
    this.photoOnOrbitChange = onOrbitChange ?? this.callbacks.onPhotoOrbitChange ?? null;
    this.clearInputs();
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.setPhase('photo');
    this.updateCamera(0.016);
    this.renderScene();
  }

  exitPhotoMode() {
    if (this.phase !== 'photo') return;
    this.photoDragging = false;
    this.photoOnOrbitChange = null;
    this.camera.fov = this.photoPrevFov;
    this.camera.updateProjectionMatrix();
    this.setPhase('playing');
  }

  updatePhotoSettings(next: PhotoSettings, resetOrbit = false) {
    this.photoSettings = { ...next };
    if (resetOrbit) {
      this.photoOrbitYaw = 0;
      this.photoOrbitPitch = 0;
    }
    if (this.phase === 'photo') {
      this.updateCamera(0.016);
      this.renderScene();
    }
  }

  renderPhotoDofOverlay(targetCanvas: HTMLCanvasElement, settings: PhotoSettings) {
    this.photoSettings = { ...settings };
    if (this.phase === 'photo') {
      this.updateCamera(0.016);
    }
    // Render a fresh frame directly before copying WebGL buffer (no preserveDrawingBuffer overhead!)
    this.renderScene();
    renderDofComposite(this.renderer.domElement, targetCanvas, settings);
  }

  capturePhotoDataUrl(settings: PhotoSettings, stickers: PlacedSticker[]): string {
    this.audio.unlock();
    this.audio.playCameraShutter();
    this.photoSettings = { ...settings };
    if (this.phase === 'photo') {
      this.updateCamera(0.016);
    }
    // Force fresh synchronous WebGL render right before reading pixels
    this.renderScene();
    const p = this.getPlayerPos();
    const { landmark } = findNearestLandmark(p.x, p.z);
    return composeFinalPhoto({
      sourceCanvas: this.renderer.domElement,
      settings,
      stickers,
      era: this.era,
      landmarkAr: landmark.shortAr,
    });
  }

  isPhotoDragging(): boolean {
    return this.photoDragging;
  }

  restartGame() {
    this.car = createInitialCarState();
    this.plane = createInitialPlaneState();
    this.heli = createInitialHelicopterState();
    this.drone = createInitialDroneState();
    this.foot = createFoot(this.car.x+3,this.car.z+3,this.car.yaw);
    this.boat=createBoatState();
    this.distanceMeters = 0;
    this.discoveredIds.clear();
    this.weather = 'sunny';
    this.timeOfDay = 10.5;
    this.startGame(this.vehicle);
  }

  setVehicle(v: VehicleMode) {
    this.audio.unlock();
    if (v === this.vehicle) return;
    const previous = this.vehicle;
    const pos = this.getPlayerPos();
    const oldYaw = previous === 'foot' ? this.foot.viewYaw : this.car.yaw;
    if (v === 'boat') {
      this.boat=createBoatState();
    } else if (v === 'foot') {
      const ground = getDriveSurfaceHeight(pos.x,pos.z,pos.y);
      this.foot = ground < -1 ? createFoot(this.car.x+3,this.car.z+3,this.car.yaw)
        : createFoot(pos.x+3,pos.z+3,oldYaw);
    } else if (previous === 'foot') {
      const f = this.foot;
      if (f.underground) {
        this.car.x=-110; this.car.z=-68; this.car.y=getDriveSurfaceHeight(-110,-68);
      } else {
        this.car.x=f.x+Math.cos(f.viewYaw)*3; this.car.z=f.z-Math.sin(f.viewYaw)*3;
        this.car.y=getDriveSurfaceHeight(this.car.x,this.car.z,f.y);
      }
      this.car.yaw=f.viewYaw; this.car.vx=0; this.car.vz=0; this.car.speed=0;
      if(v==='plane') {
        this.plane.x=this.car.x; this.plane.z=this.car.z;
        this.plane.y=this.car.y+45; this.plane.yaw=f.viewYaw;
        this.plane.pitch=0; this.plane.roll=0; this.plane.airborne=true;
        this.plane.speed=50; this.plane.throttle=0.55;
      }
    }
    this.vehicle = v;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
    if (v === 'helicopter') {
      const refX = this.car.x;
      const refZ = this.car.z;
      const alt = Math.max(46, getDriveSurfaceHeight(refX, refZ) + 36);
      this.heli.x = refX - 18;
      this.heli.z = refZ + 18;
      this.heli.y = alt;
      this.heli.targetAlt = alt;
      this.heli.vx = 0;
      this.heli.vy = 0;
      this.heli.vz = 0;
      this.heli.yaw = this.car.yaw;
      this.heli.pitch = 0;
      this.heli.roll = 0;
      const fx = Math.sin(this.heli.yaw);
      const fz = Math.cos(this.heli.yaw);
      this.camPos.set(this.heli.x - fx * 19, this.heli.y + 7.5, this.heli.z - fz * 19);
      this.camLook.set(this.heli.x + fx * 22, this.heli.y + 1.5, this.heli.z + fz * 22);
    } else if (v === 'drone') {
      const refX = this.car.x;
      const refZ = this.car.z;
      this.drone.x = refX - 28;
      this.drone.y = Math.max(42, getDriveSurfaceHeight(refX, refZ) + 32);
      this.drone.z = refZ + 28;
      this.drone.vx = 0;
      this.drone.vy = 0;
      this.drone.vz = 0;
    }
    this.emitHud();
  }

  nudgeAltitude(deltaM: number) {
    this.audio.unlock();
    if (this.vehicle === 'helicopter') {
      const groundY = getFlightGroundHeight(this.heli.x, this.heli.z, this.heli.y) + 0.5;
      const base = this.heli.targetAlt ?? this.heli.y;
      this.heli.targetAlt = Math.max(groundY, Math.min(340, base + deltaM));
      this.heli.vy = Math.sign(deltaM) * Math.min(20, Math.abs(deltaM) * 0.9);
      this.heli.y = Math.max(groundY, Math.min(340, this.heli.y + deltaM * 0.35));
    } else if (this.vehicle === 'plane') {
      const groundY = getDriveSurfaceHeight(this.plane.x, this.plane.z) + 0.05;
      const nextY = Math.max(groundY, Math.min(380, this.plane.y + deltaM));
      this.plane.y = nextY;
      if (nextY > groundY + 1.2) {
        this.plane.airborne = true;
        this.plane.speed = Math.max(this.plane.speed, 46);
        this.plane.throttle = Math.max(this.plane.throttle, 0.55);
      } else {
        this.plane.airborne = false;
      }
      this.plane.gearDeployed = nextY - groundY < 16;
    } else if (this.vehicle === 'drone') {
      const groundY = getDriveSurfaceHeight(this.drone.x, this.drone.z) + 4;
      this.drone.y = Math.max(groundY, Math.min(340, this.drone.y + deltaM));
    }
    this.emitHud();
  }

  cycleCamera() {
    const order: CameraMode[] = ['chase', 'cockpit', 'aerial'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  setWeather(preset: WeatherPreset) {
    this.weather = preset;
    this.timeOfDay = getDefaultHourForPreset(preset);
    this.weatherSys.snapNext();
    this.emitHud();
  }

  setTimeOfDay(hour: number) {
    this.timeOfDay = Math.max(0, Math.min(24, hour));
    this.weather = resolveWeatherForSliderHour(this.weather, this.timeOfDay);
    this.weatherSys.snapNext();
    this.emitHud();
  }

  applyLightingPreset(presetId: LightingPresetId) {
    const preset = getLightingPresetDef(presetId);
    this.autoCycleTime = false;
    this.weather = preset.weather;
    this.timeOfDay = preset.hour;
    this.weatherSys.snapNext();
    this.emitHud();
  }

  setAutoCycleTime(enabled: boolean) {
    this.autoCycleTime = enabled;
    this.emitHud();
  }

  setQualityMode(mode: QualityMode) {
    this.qualityMode = mode;
    saveQualityMode(mode);
    if (mode !== 'auto') {
      this.applyQualityTier(mode, false);
    }
    this.emitHud();
  }

  setAiSharpen(enabled: boolean) {
    this.aiSharpen = enabled;
    if (this.detailPass) this.detailPass.enabled=enabled;
    saveAiSharpen(enabled);
    this.emitHud();
  }

  honkHorn() {
    this.audio.unlock();
    this.audio.playHorn();
  }

  setCarColor(color: CarColorId) {
    this.carColor = color;
    this.carMesh.setColor(color);
    this.paintImportedCar();
    this.emitHud();
  }

  toggleMute() {
    this.audio.unlock();
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.emitHud();
  }

  setTouchInput(partial: Partial<InputState>) {
    this.audio.unlock();
    Object.assign(this.input, partial);
  }

  teleportToLandmark(id: string) {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    this.audio.unlock();
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
    if(id==='underground') {
      this.vehicle='foot'; this.foot=createFoot(-110,-65,Math.PI);
      this.camPos.set(-110,this.foot.y+2.4,-60); this.camLook.set(-110,this.foot.y+1.3,-65);
      this.emitHud(); this.emitGuide('مدخل المترو','اقترب من البوابة واضغط E للنزول إلى الرصيف.'); return;
    }
    if(id==='glass_passage') {
      this.vehicle='foot';
      this.foot=createFoot(GLASS_PASSAGE.x,GLASS_PASSAGE.z+26,Math.PI);
      this.foot.y=GLASS_PASSAGE.floor;
      this.camPos.set(this.foot.x,this.foot.y+2,this.foot.z+4);
      this.camLook.set(this.foot.x,this.foot.y+1.4,this.foot.z-3);
      this.emitHud(); return;
    }
    if(id==='coastal_airport' && this.vehicle!=='plane') {
      this.plane.x=930; this.plane.z=1145; this.plane.y=getDriveSurfaceHeight(930,1145)+0.05;
      this.plane.yaw=Math.PI/2; this.plane.speed=0; this.plane.throttle=0;
      this.plane.pitch=0; this.plane.roll=0; this.plane.airborne=false; this.plane.gearDeployed=true;
    }

    if (this.vehicle === 'boat' && id==='harbor') {
      this.boat=createBoatState();
    } else if (this.vehicle === 'boat') {
      this.setVehicle('foot');
      this.foot=createFoot(lm.carSpawn.x,lm.carSpawn.z,lm.carSpawn.yaw);
      this.camPos.set(this.foot.x-Math.sin(this.foot.viewYaw)*5,this.foot.y+2.4,this.foot.z-Math.cos(this.foot.viewYaw)*5);
      this.camLook.set(this.foot.x,this.foot.y+1.3,this.foot.z);
    } else if (this.vehicle === 'foot') {
      this.foot=createFoot(lm.carSpawn.x,lm.carSpawn.z,lm.carSpawn.yaw);
      this.camPos.set(this.foot.x-Math.sin(this.foot.viewYaw)*5,this.foot.y+2.4,this.foot.z-Math.cos(this.foot.viewYaw)*5);
      this.camLook.set(this.foot.x,this.foot.y+1.3,this.foot.z);
    } else if (this.vehicle === 'car') {
      this.car.x = lm.carSpawn.x;
      this.car.z = lm.carSpawn.z;
      this.car.y = getDriveSurfaceHeight(lm.carSpawn.x, lm.carSpawn.z);
      this.car.yaw = lm.carSpawn.yaw;
      this.car.vx = 0;
      this.car.vz = 0;
      this.car.speed = 0;
      this.camPos.set(
        this.car.x - Math.sin(this.car.yaw) * 11,
        this.car.y + 5.2,
        this.car.z - Math.cos(this.car.yaw) * 11
      );
      this.camLook.set(lm.x, Math.min(20, lm.labelHeight * 0.25), lm.z);
    } else if (this.vehicle === 'plane') {
      this.plane.x = lm.planeSpawn.x;
      this.plane.y = lm.planeSpawn.y;
      this.plane.z = lm.planeSpawn.z;
      this.plane.yaw = lm.planeSpawn.yaw;
      this.plane.pitch = 0;
      this.plane.roll = 0;
      this.plane.airborne = lm.planeSpawn.y > 5;
      this.plane.throttle = this.plane.airborne ? 0.65 : 0;
      this.plane.speed = this.plane.airborne ? 54 : 0;
      this.camPos.set(
        this.plane.x - Math.sin(this.plane.yaw) * 24,
        this.plane.y + 8,
        this.plane.z - Math.cos(this.plane.yaw) * 24
      );
    } else if (this.vehicle === 'helicopter') {
      this.heli.x = lm.droneSpawn.x;
      const targetY =
        lm.id === 'citadel' ? 42 : lm.id === 'boulevard' || lm.id === 'sky_district_2040' ? 48 : 20;
      const alt = Math.max(58, lm.droneSpawn.y, lm.labelHeight * 0.65);
      this.heli.y = alt;
      this.heli.targetAlt = alt;
      this.heli.z = lm.droneSpawn.z;
      this.heli.vx = 0;
      this.heli.vy = 0;
      this.heli.vz = 0;
      this.heli.yaw = Math.atan2(lm.x - this.heli.x, lm.z - this.heli.z);
      this.heli.pitch = 0;
      this.heli.roll = 0;
      const fx = Math.sin(this.heli.yaw);
      const fz = Math.cos(this.heli.yaw);
      this.camPos.set(this.heli.x - fx * 19, this.heli.y + 7.5, this.heli.z - fz * 19);
      this.camLook.set(lm.x, targetY, lm.z);
    } else {
      this.drone.x = lm.droneSpawn.x;
      this.drone.y = lm.droneSpawn.y;
      this.drone.z = lm.droneSpawn.z;
      this.drone.vx = 0;
      this.drone.vy = 0;
      this.drone.vz = 0;
      const dx = lm.x - this.drone.x;
      const dz = lm.z - this.drone.z;
      const targetY =
        lm.id === 'citadel' ? 42 : lm.id === 'sky_district_2040' ? 48 : lm.id === 'boulevard' ? 8.5 : 12;
      this.drone.yaw = Math.atan2(dx, dz);
      this.drone.pitch = Math.atan2(targetY - this.drone.y, Math.hypot(dx, dz));
      this.camPos.set(this.drone.x, this.drone.y, this.drone.z);
      this.camLook.set(lm.x, targetY, lm.z);
    }

    this.checkLandmarks();
    this.emitGuide(lm.nameAr, `${lm.factAr} ${lm.tipAr}`, false);
    this.emitHud();
  }

  askGuide(query: string) {
    const ans = answerGuideQuestion(query, {
      discoveredIds: Array.from(this.discoveredIds),
      fps: this.fps,
      weather: this.weather,
    });
    if (ans.teleportId && (query.includes('خذني') || query.includes('اذهب') || query.includes('انتقل'))) {
      this.teleportToLandmark(ans.teleportId);
      return;
    }
    this.emitGuide(ans.titleAr, ans.bodyAr, false);
  }

  async toggleVr() {
    this.audio.unlock();
    if (this.vrMode !== 'off') {
      this.exitVr();
      return;
    }

    if (this.webXrSupported && navigator.xr) {
      try {
        const session = await navigator.xr.requestSession('immersive-vr', {
          optionalFeatures: ['local-floor', 'bounded-floor'],
        });
        this.activeXrSession = session;
        session.addEventListener('end', () => {
          this.activeXrSession = null;
          this.vrMode = 'off';
          this.renderer.setAnimationLoop(null);
          this.camera.position.set(0, 0, 0);
          this.camera.rotation.set(0, 0, 0);
          this.scheduleNextFrame();
          this.emitHud();
        });
        await this.renderer.xr.setSession(session);
        this.vrMode = 'webxr';
        cancelAnimationFrame(this.frameId);
        clearTimeout(this.frameId);
        this.renderer.setAnimationLoop(() => this.stepAndRender());
        if (this.phase === 'title') this.startGame('car');
        this.emitHud();
        return;
      } catch {
        // Fall through cleanly to stereoscopic split-screen VR mode
      }
    }

    this.vrMode = 'stereo';
    if (this.phase === 'title') this.startGame('car');
    this.emitGuide(
      'وضع الواقع الافتراضي المجسم',
      'تم تفعيل العرض المزدوج للعينين (Stereoscopic VR). حرّك الماوس للنظر حولك، واضغط Esc أو زر الخروج للعودة.'
    );
    this.emitHud();
  }

  exitVr() {
    if (this.activeXrSession) {
      this.activeXrSession.end().catch(() => {});
      this.activeXrSession = null;
    }
    if (this.vrMode === 'stereo') {
      this.vrMode = 'off';
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.emitHud();
    }
  }

  private emitGuide(titleAr: string, bodyAr: string, isDiscovery = false) {
    this.callbacks.onGuideMessage({
      id: this.guideSeq++,
      titleAr,
      bodyAr,
      isDiscovery,
    });
  }

  private applyQualityTier(tier: ResolvedQualityTier, initial: boolean) {
    this.activeTier = tier;
    const cfg = getQualityConfig(tier);
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.pixelRatioCap);
    this.renderer.setPixelRatio(dpr);
    this.composer?.setPixelRatio(dpr);
    if(this.detailPass) this.renderer.getDrawingBufferSize(this.detailPass.uniforms.resolution.value);
    if(this.filterPass) this.renderer.getDrawingBufferSize(this.filterPass.uniforms.resolution.value);
    const shadowsOn = !this.isSoftwareGl && cfg.shadows;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.weatherSys.sunLight.castShadow = shadowsOn;
    if (shadowsOn) {
      const sc = this.weatherSys.sunLight.shadow.camera;
      const d = cfg.shadowFrustum;
      if (sc.right !== d) {
        sc.left = -d;
        sc.right = d;
        sc.top = d;
        sc.bottom = -d;
        sc.updateProjectionMatrix();
      }
      if (this.weatherSys.sunLight.shadow.mapSize.width !== cfg.shadowMapSize) {
        this.weatherSys.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
        this.weatherSys.sunLight.shadow.map?.dispose();
        this.weatherSys.sunLight.shadow.map = null;
      }
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && cfg.bloomEnabled;
    }
    this.traffic.setActiveCount(this.isSoftwareGl ? 32 : Math.min(76, Math.round(cfg.trafficCount * 1.35)));
    this.weatherSys.setParticleRatio(this.isSoftwareGl ? 0.65 : cfg.particleRatio);
    if (!initial) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private clearInputs() {
    this.keys.clear();
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.brakeOrUp = false;
    this.input.boostOrDown = false;
    this.input.pitchUp = false;
    this.input.pitchDown = false;
  }

  private syncKeysToInput() {
    this.input.forward = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    this.input.backward = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    this.input.left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    this.input.right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    this.input.brakeOrUp = this.keys.has('Space');
    this.input.boostOrDown = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.input.pitchUp = this.keys.has('KeyQ');
    this.input.pitchDown = this.keys.has('KeyE');
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startGame('car');
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (this.vrMode === 'stereo') {
        this.exitVr();
      } else if (this.phase === 'photo') {
        // PhotoModeOverlay handles Escape first when preview modal is open
        return;
      } else {
        this.togglePause();
      }
      return;
    }

    if (e.code === 'KeyF' && this.phase === 'playing') {
      e.preventDefault();
      this.enterPhotoMode();
      return;
    }

    if (this.phase === 'photo') {
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (e.code === 'KeyT' && this.phase === 'playing' && !e.repeat) { this.cycleFilter(); return; }
    if (e.code === 'KeyY' && this.phase === 'playing' && !e.repeat) {
      this.streetStyle=!this.streetStyle;
      this.character.setStreetStyle(this.streetStyle); this.companion.setStreetStyle(this.streetStyle);
      this.emitGuide('الشخصيات',this.streetStyle ? 'تم اختيار الملابس العصرية.' : 'تم اختيار المظهر الأصلي.'); return;
    }
    if (e.code === 'KeyH' && this.phase === 'playing' && !e.repeat) {
      const on=this.companion.toggle(); this.emitGuide('الرفيقة الرياضية',on ? 'سترافقك أثناء المشي والركض.' : 'تم إخفاء الرفيقة.'); return;
    }
    if (e.code === 'KeyU' && this.phase === 'playing' && this.importedCar && !e.repeat) { this.importedCar.rotation.y += Math.PI; return; }
    if (e.code === 'KeyK' && this.phase === 'playing' && !e.repeat) { this.toggleBuiltInCar(); return; }
    if (e.code === 'KeyR' && this.phase === 'playing') {
      this.restartGame();
      return;
    }
    if (e.code === 'KeyV' && this.phase === 'playing') {
      const order: VehicleMode[] = ['car', 'plane', 'helicopter', 'drone', 'foot', 'boat'];
      this.setVehicle(order[(order.indexOf(this.vehicle) + 1) % order.length]);
      return;
    }

    if (e.code === 'KeyE' && this.phase === 'playing' && this.interactionLabel()) {
      if(!e.repeat) this.interact();
      e.preventDefault(); return;
    }
    if(e.code==='KeyJ' && this.phase==='playing' && !e.repeat) {
      const visible=this.expansion.toggleDragons();
      this.emitGuide('التنانين',visible ? 'ظهرت التنانين في جزيرة بيرك.' : 'تم إخفاء التنانين. اضغط J لإظهارها.');
      return;
    }
    if (e.code === 'KeyC' && this.phase === 'playing') {
      this.cycleCamera();
      return;
    }
    if (e.code === 'KeyB' && this.phase === 'playing' && this.vehicle === 'car') {
      this.honkHorn();
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();
    this.keys.add(e.code);
    this.syncKeysToInput();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    this.syncKeysToInput();
  };

  private handleBlur = () => {
    this.clearInputs();
    this.isDragging = false;
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.clearInputs();
      this.isDragging = false;
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.phase === 'photo') {
      this.photoDragging = true;
      this.photoOnOrbitChange?.();
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    if (this.phase !== 'playing' && this.phase !== 'photo') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.phase === 'photo') {
      this.photoOrbitYaw -= dx * 0.0065;
      this.photoOrbitPitch = Math.max(-0.48, Math.min(1.05, this.photoOrbitPitch + dy * 0.005));
      this.updateCamera(0.016);
      return;
    }

    if (this.vehicle === 'foot') {
      this.foot.viewYaw -= dx * 0.005;
      this.orbitPitchOffset = Math.max(-0.25, Math.min(0.5, this.orbitPitchOffset + dy*0.004));
    } else if (this.vehicle === 'drone') {
      this.drone.yaw -= dx * 0.0045;
      this.drone.pitch = Math.max(-1.35, Math.min(1.15, this.drone.pitch - dy * 0.0045));
    } else {
      this.orbitYawOffset -= dx * 0.005;
      this.orbitPitchOffset = Math.max(-0.35, Math.min(0.65, this.orbitPitchOffset + dy * 0.004));
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase === 'photo') {
      const nextDist = Math.max(0.45, Math.min(3.5, this.photoSettings.distanceScale + e.deltaY * 0.0014));
      this.photoSettings = { ...this.photoSettings, distanceScale: nextDist };
      this.updateCamera(0.016);
      this.photoOnOrbitChange?.();
      return;
    }
    if (this.phase !== 'playing') return;
    if (this.vehicle === 'drone') {
      const fx = Math.sin(this.drone.yaw) * Math.cos(this.drone.pitch);
      const fy = Math.sin(this.drone.pitch);
      const fz = Math.cos(this.drone.yaw) * Math.cos(this.drone.pitch);
      const step = -Math.sign(e.deltaY) * 14;
      this.drone.vx += fx * step;
      this.drone.vy += fy * step;
      this.drone.vz += fz * step;
    } else {
      this.zoomOffset = Math.max(-3.5, Math.min(10, this.zoomOffset + e.deltaY * 0.01));
    }
  };

  private handlePointerUp = () => {
    this.isDragging = false;
    if (this.photoDragging) {
      this.photoDragging = false;
      this.photoOnOrbitChange?.();
    }
  };

  private handleResize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.stereoLeftCam.aspect = (w * 0.5) / h;
    this.stereoLeftCam.updateProjectionMatrix();
    this.stereoRightCam.aspect = (w * 0.5) / h;
    this.stereoRightCam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.filterPass) this.renderer.getDrawingBufferSize(this.filterPass.uniforms.resolution.value);
    if (this.detailPass) this.renderer.getDrawingBufferSize(this.detailPass.uniforms.resolution.value);
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.webglLost = true;
    this.emitHud();
  };

  private handleContextRestored = () => {
    this.webglLost = false;
    this.emitHud();
  };

  private getPlayerPos(): { x: number; y: number; z: number } {
    if (this.vehicle === 'boat') return this.boat;
    if (this.vehicle === 'foot') return this.foot;
    if (this.vehicle === 'car') return this.car;
    if (this.vehicle === 'plane') return this.plane;
    if (this.vehicle === 'helicopter') return this.heli;
    return this.drone;
  }

  private checkLandmarks() {
    const p = this.getPlayerPos();
    const { landmark, distance } = findNearestLandmark(p.x, p.z);
    if (this.era === '2026' && landmark.id === 'sky_district_2040') {
      this.nearestLandmarkId = null;
      return;
    }
    this.nearestLandmarkId = distance < landmark.radius * 1.65 ? landmark.id : null;
    if (distance <= landmark.radius && !this.discoveredIds.has(landmark.id)) {
      this.discoveredIds.add(landmark.id);
      this.audio.playDiscoveryChime();
      this.emitGuide(`اكتشاف معلم: ${landmark.nameAr}`, landmark.factAr, true);
    }
  }

  private syncVehicleMeshes(nightFactor: number) {
    this.boatMesh.root.visible=this.vehicle==='boat';
    this.boatMesh.root.position.set(this.boat.x,this.boat.y+Math.sin(this.elapsed*2)*0.045,this.boat.z);
    this.boatMesh.root.rotation.set(this.boat.pitch,this.boat.yaw,this.boat.roll,'YXZ');
    (this.boatMesh.wake.material as THREE.MeshBasicMaterial).opacity=Math.min(0.3,Math.abs(this.boat.speed)*0.02);
    this.character.root.visible=this.vehicle==='foot' && this.cameraMode!=='cockpit' && this.vrMode!=='webxr';
    this.character.update(this.foot,0);
    this.carMesh.root.position.set(this.car.x, this.car.y, this.car.z);
    this.carMesh.root.rotation.set(0, this.car.yaw, 0);
    this.carMesh.bodyTilt.position.y = this.car.suspensionOffset;
    this.carMesh.bodyTilt.rotation.set(this.car.pitch, 0, this.car.roll, 'YXZ');
    this.carMesh.frontLeftPivot.rotation.y = this.car.steerAngle;
    this.carMesh.frontRightPivot.rotation.y = this.car.steerAngle;
    for (let i = 0; i < this.carMesh.wheels.length; i++) {
      this.carMesh.wheels[i].rotation.x = this.car.wheelSpin;
    }
    for (const wheel of this.importedWheels) wheel.rotation.x = this.car.wheelSpin;
    this.carMesh.headlightMat.emissiveIntensity = 0.35 + nightFactor * 2.8;
    this.carMesh.taillightMat.emissiveIntensity = this.car.braking ? 3.2 : 0.35 + nightFactor * 1.8;
    this.carMesh.headlightBeam.intensity = nightFactor * 42;

    this.planeMesh.root.position.set(this.plane.x, this.plane.y, this.plane.z);
    this.planeMesh.root.rotation.set(-this.plane.pitch, this.plane.yaw, this.plane.roll, 'YXZ');
    this.planeMesh.gearGroup.visible = this.plane.gearDeployed;
    for(const prop of this.aircraftProps) prop.rotation.z=this.elapsed*55;
    for(const gear of this.aircraftGear) gear.visible=this.plane.gearDeployed;
    this.planeMesh.afterburnerMat.emissiveIntensity = 0.15 + this.plane.throttle * 2.8;
    this.planeMesh.strobeMat.emissiveIntensity = Math.sin(this.elapsed * 8) > 0.7 ? 3.5 : 0.1;
    const altAboveGround = Math.max(0, this.plane.y - getFlightGroundHeight(this.plane.x, this.plane.z, this.plane.y));
    this.planeMesh.shadow.visible = altAboveGround < 25;
    (this.planeMesh.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.48 * (1 - altAboveGround / 25));

    this.heliMesh.root.position.set(this.heli.x, this.heli.y, this.heli.z);
    this.heliMesh.root.rotation.set(0, this.heli.yaw, 0);
    this.heliMesh.tiltGroup.rotation.set(this.heli.pitch, 0, this.heli.roll, 'YXZ');
    this.heliMesh.mainRotor.rotation.y = this.heli.rotorAngle;
    this.heliMesh.tailRotor.rotation.x = this.heli.rotorAngle * 3.1;
    this.heliMesh.strobeMat.emissiveIntensity = Math.sin(this.elapsed * 9) > 0.65 ? 3.5 : 0.12;
    const heliAlt = Math.max(0, this.heli.y - getFlightGroundHeight(this.heli.x, this.heli.z, this.heli.y));
    this.heliMesh.shadow.visible = heliAlt < 24;
    (this.heliMesh.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.44 * (1 - heliAlt / 24));
  }

  private updateCamera(dt: number) {
    if (this.phase === 'title') {
      const t = (this.elapsed * 0.015) % 1;
      this.tourCurve.getPointAt(t, _vecA);
      this.camera.position.lerp(_vecA, 1 - Math.exp(-1.5 * dt));
      this.camLook.set(Math.sin(this.elapsed * 0.11) * 45, 22, -95 + Math.cos(this.elapsed * 0.08) * 35);
      this.camera.lookAt(this.camLook);
      this.xrRig.position.set(0, 0, 0);
      return;
    }

    if (this.phase === 'photo') {
      const p = this.getPlayerPos();
      const targetYaw =
        this.vehicle === 'car'
          ? this.car.yaw
          : this.vehicle === 'plane'
            ? this.plane.yaw
            : this.vehicle === 'helicopter'
              ? this.heli.yaw
              : this.drone.yaw;
      const pose = computePhotoCameraPose({
        vehicle: this.vehicle,
        targetX: p.x,
        targetY: p.y,
        targetZ: p.z,
        targetYaw,
        angle: this.photoSettings.angle,
        orbitYaw: this.photoOrbitYaw,
        orbitPitch: this.photoOrbitPitch,
        distanceScale: this.photoSettings.distanceScale,
        fov: this.photoSettings.fov,
        rollDeg: this.photoSettings.rollDeg,
      });
      const minY = getFlightGroundHeight(pose.camX, pose.camZ, p.y) + 1.1;
      const safeY = Math.max(minY, pose.camY);
      this.camPos.set(pose.camX, safeY, pose.camZ);
      this.camLook.set(pose.lookX, pose.lookY, pose.lookZ);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      if (Math.abs(pose.rollRad) > 0.001) {
        this.camera.rotateZ(pose.rollRad);
      }
      if (Math.abs(this.camera.fov - pose.fov) > 0.05) {
        this.camera.fov = pose.fov;
        this.camera.updateProjectionMatrix();
      }
      this.xrRig.position.set(0, 0, 0);
      this.xrRig.rotation.set(0, 0, 0);
      return;
    }

    if (!this.isDragging && this.vehicle !== 'drone' && this.vehicle !== 'foot' && this.vehicle !== 'boat' && this.input.forward) {
      this.orbitYawOffset = damp(this.orbitYawOffset, 0, 1.8, dt);
      this.orbitPitchOffset = damp(this.orbitPitchOffset, 0, 1.8, dt);
    }

    let trauma = 0;

    if (this.vehicle === 'boat') {
      const b=this.boat, yaw=b.yaw+this.orbitYawOffset, fx=Math.sin(yaw), fz=Math.cos(yaw);
      const d=this.cameraMode==='aerial' ? 25 : this.cameraMode==='cockpit' ? -1 : 12+this.zoomOffset;
      _vecA.set(b.x-fx*d,b.y+(this.cameraMode==='aerial' ? 20 : this.cameraMode==='cockpit' ? 1.8 : 4.8),b.z-fz*d);
      _vecB.set(b.x+fx*12,b.y+1.1,b.z+fz*12);
    } else if (this.vehicle === 'foot') {
      const f=this.foot, fx=Math.sin(f.viewYaw), fz=Math.cos(f.viewYaw);
      if(this.cameraMode==='cockpit' || this.vrMode==='webxr') {
        _vecA.set(f.x,f.y+1.62,f.z); _vecB.set(f.x+fx*15,f.y+1.6,f.z+fz*15);
      } else {
        const d=this.cameraMode==='aerial' ? 10 : Math.max(2.2,4.8+this.zoomOffset*0.35);
        _vecA.set(f.x-fx*d,f.y+(f.swimming ? 1.15 : this.cameraMode==='aerial' ? 8 : 2.3+this.orbitPitchOffset*4),f.z-fz*d);
        _vecB.set(f.x+fx*2,f.y+1.35,f.z+fz*2);
      }
      const targetFov=58+Math.min(5,f.speed);
      this.camera.fov=damp(this.camera.fov,targetFov,5,dt);
      this.camera.updateProjectionMatrix();
    } else if (this.vehicle === 'car') {
      trauma = this.car.impactTrauma;
      const yaw = this.car.yaw + this.orbitYawOffset;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);

      if (this.cameraMode === 'cockpit' || this.vrMode === 'webxr') {
        _vecA.set(this.car.x + Math.sin(this.car.yaw) * 0.25, this.car.y + 1.38, this.car.z + Math.cos(this.car.yaw) * 0.25);
        _vecB.set(this.car.x + fx * 28, this.car.y + 1.3, this.car.z + fz * 28);
      } else if (this.cameraMode === 'aerial') {
        _vecA.set(this.car.x - fx * (28 + this.zoomOffset), this.car.y + 28, this.car.z - fz * (28 + this.zoomOffset));
        _vecB.set(this.car.x + fx * 12, this.car.y + 1, this.car.z + fz * 12);
      } else {
        const dist = 10.6 + this.zoomOffset + (this.car.speed / 50) * 2.5;
        const height = 4.35 + this.orbitPitchOffset * 7;
        _vecA.set(this.car.x - fx * dist, this.car.y + height, this.car.z - fz * dist);
        _vecB.set(this.car.x + fx * 15, this.car.y + 1.85, this.car.z + fz * 15);
      }

      const targetFov = 58 + (this.car.speed / 55) * 14 + (this.car.boosting ? 5 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = damp(this.camera.fov, targetFov, 5, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (this.vehicle === 'plane') {
      trauma = this.plane.impactTrauma;
      const yaw = this.plane.yaw + this.orbitYawOffset;
      const fx = Math.sin(yaw) * Math.cos(this.plane.pitch);
      const fy = Math.sin(this.plane.pitch);
      const fz = Math.cos(yaw) * Math.cos(this.plane.pitch);

      if (this.cameraMode === 'cockpit' || this.vrMode === 'webxr') {
        _vecA.set(this.plane.x + fx * 3.8, this.plane.y + 2.55, this.plane.z + fz * 3.8);
        _vecB.set(this.plane.x + fx * 52, this.plane.y + 2.5 + fy * 42, this.plane.z + fz * 52);
      } else if (this.cameraMode === 'aerial') {
        _vecA.set(this.plane.x - fx * 42, this.plane.y + 28, this.plane.z - fz * 42);
        _vecB.set(this.plane.x + fx * 20, this.plane.y + 1, this.plane.z + fz * 20);
      } else {
        const pDist = 23 + this.zoomOffset;
        _vecA.set(this.plane.x - fx * pDist, this.plane.y + 7.4 - fy * 6 + this.orbitPitchOffset * 8, this.plane.z - fz * pDist);
        _vecB.set(this.plane.x + fx * 28, this.plane.y + 2.2 + fy * 14, this.plane.z + fz * 28);
      }

      const targetFov = 60 + (this.plane.speed / 110) * 16;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = damp(this.camera.fov, targetFov, 4, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (this.vehicle === 'helicopter') {
      const yaw = this.heli.yaw + this.orbitYawOffset;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);

      if (this.cameraMode === 'cockpit' || this.vrMode === 'webxr') {
        _vecA.set(this.heli.x + Math.sin(this.heli.yaw) * 1.45, this.heli.y + 1.9, this.heli.z + Math.cos(this.heli.yaw) * 1.45);
        _vecB.set(this.heli.x + fx * 38, this.heli.y + 1.3, this.heli.z + fz * 38);
      } else if (this.cameraMode === 'aerial') {
        _vecA.set(this.heli.x - fx * (34 + this.zoomOffset), this.heli.y + 32, this.heli.z - fz * (34 + this.zoomOffset));
        _vecB.set(this.heli.x + fx * 16, this.heli.y + 0.5, this.heli.z + fz * 16);
      } else {
        const hDist = 19 + this.zoomOffset;
        _vecA.set(this.heli.x - fx * hDist, this.heli.y + 7.2 + this.orbitPitchOffset * 9, this.heli.z - fz * hDist);
        _vecB.set(this.heli.x + fx * 20, this.heli.y + 1.4, this.heli.z + fz * 20);
      }

      const targetFov = 60 + (Math.hypot(this.heli.vx, this.heli.vz) / 60) * 8;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = damp(this.camera.fov, targetFov, 4, dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      const fx = Math.sin(this.drone.yaw) * Math.cos(this.drone.pitch);
      const fy = Math.sin(this.drone.pitch);
      const fz = Math.cos(this.drone.yaw) * Math.cos(this.drone.pitch);
      _vecA.set(this.drone.x, this.drone.y, this.drone.z);
      _vecB.set(this.drone.x + fx * 32, this.drone.y + fy * 32, this.drone.z + fz * 32);
    }

    if(this.vehicle==='foot' && this.foot.underground) {
      _vecA.x=Math.max(-178,Math.min(-42,_vecA.x));
      _vecA.z=Math.max(-80,Math.min(-68.5,_vecA.z));
      _vecA.y=Math.min(-9,_vecA.y);
    }
    const inPassage=this.vehicle==='foot' && insideGlassPassage(this.foot.x,this.foot.z) && this.foot.y<GLASS_PASSAGE.floor+3.2;
    if(inPassage) {
      _vecA.x=THREE.MathUtils.clamp(_vecA.x,GLASS_PASSAGE.x-2.2,GLASS_PASSAGE.x+2.2);
      _vecA.y=Math.min(_vecA.y,GLASS_PASSAGE.floor+2.5);
    }
    const minCamY = inPassage ? GLASS_PASSAGE.floor+0.6 :
      this.vehicle==='foot' && this.foot.underground ? -13.5 :
      this.vehicle==='foot' && this.foot.swimming ? getTerrainHeight(_vecA.x,_vecA.z)+0.4 :
      getFlightGroundHeight(_vecA.x, _vecA.z, this.getPlayerPos().y) + (this.cameraMode === 'cockpit' ? 1.1 : 1.8);
    if (_vecA.y < minCamY) _vecA.y = minCamY;

    const smooth = this.cameraMode === 'cockpit' ? 24 : 8.5;
    this.camPos.lerp(_vecA, 1 - Math.exp(-smooth * dt));
    this.camLook.lerp(_vecB, 1 - Math.exp(-smooth * 1.25 * dt));

    if (trauma > 0.01 && this.vrMode !== 'webxr') {
      const shake = trauma * trauma * 0.45;
      this.camPos.x += (Math.random() - 0.5) * shake;
      this.camPos.y += (Math.random() - 0.5) * shake;
    }

    if (this.vrMode === 'webxr') {
      this.xrRig.position.copy(this.camPos);
      this.xrRig.rotation.y =
        this.vehicle === 'foot' ? this.foot.viewYaw+Math.PI : this.vehicle === 'boat' ? this.boat.yaw+Math.PI : this.vehicle === 'car'
          ? this.car.yaw + Math.PI
          : this.vehicle === 'plane'
            ? this.plane.yaw + Math.PI
            : this.vehicle === 'helicopter'
              ? this.heli.yaw + Math.PI
              : this.drone.yaw + Math.PI;
    } else {
      this.xrRig.position.set(0, 0, 0);
      this.xrRig.rotation.set(0, 0, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }
  }

  private projectMarkers(): LandmarkMarker[] {
    if (this.phase !== 'playing' || !this.showMarkers || this.vrMode !== 'off') return [];
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return [];
    const p = this.getPlayerPos();
    const out: LandmarkMarker[] = [];

    for (let i = 0; i < LANDMARKS.length; i++) {
      const lm = LANDMARKS[i];
      const distM = Math.hypot(lm.x - p.x, lm.z - p.z);
      if (distM > 180) continue;
      if (this.era === '2026' && lm.id === 'sky_district_2040') continue;
      _proj.set(lm.x, lm.labelHeight, lm.z);
      _proj.project(this.camera);
      if (_proj.z < -1 || _proj.z > 1) continue;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      if (sx < 40 || sx > w - 40 || sy < 56 || sy > h - 140) continue;
      out.push({
        id: lm.id,
        labelAr: lm.shortAr,
        x: Math.round(sx),
        y: Math.round(sy),
        distM: Math.round(distM),
        discovered: this.discoveredIds.has(lm.id),
      });
    }
    return out;
  }

  private applyUnderwaterFog() {
    const p=this.camera.position;
    const underwater=this.vehicle==='foot' && !this.foot.underground && p.y<WATER_LEVEL-0.3 &&
      getTerrainHeight(p.x,p.z)<WATER_LEVEL-0.75;
    const sky=this.skyDome??=this.scene.getObjectByName('SkyDome');
    if(sky) sky.visible=!underwater;
    if(underwater && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(0x236575);
      this.scene.fog.near=1.5; this.scene.fog.far=55;
      this.scene.background=this.scene.fog.color;
    }
  }

  private renderScene() {
    this.applyUnderwaterFog();
    if (this.vrMode === 'stereo') {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const halfW = Math.floor(w * 0.5);
      const ipdHalf = 0.08;

      this.camera.updateMatrixWorld();
      _vecC.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);

      this.stereoLeftCam.position.copy(this.camera.position).addScaledVector(_right, -ipdHalf);
      this.stereoLeftCam.lookAt(this.camLook);
      this.stereoRightCam.position.copy(this.camera.position).addScaledVector(_right, ipdHalf);
      this.stereoRightCam.lookAt(this.camLook);

      this.renderer.setScissorTest(true);
      this.renderer.setViewport(0, 0, halfW, h);
      this.renderer.setScissor(0, 0, halfW, h);
      this.renderer.render(this.scene, this.stereoLeftCam);

      this.renderer.setViewport(halfW, 0, w - halfW, h);
      this.renderer.setScissor(halfW, 0, w - halfW, h);
      this.renderer.render(this.scene, this.stereoRightCam);
      this.renderer.setScissorTest(false);
    } else if (this.composer && this.vrMode === 'off') {
      if (this.bloomPass) {
        // Gentle golden bloom in daylight; richer glow for bridge beacons, lamps & neon at night
        this.bloomPass.strength = 0.025 + this.weatherSys.nightFactor * 0.045;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private stepAndRender = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    this.fpsAccumTime += rawDt;
    this.fpsAccumFrames += 1;
    if (this.fpsAccumTime >= 0.5) {
      this.fps = this.fpsAccumFrames / this.fpsAccumTime;
      this.fpsAccumTime = 0;
      this.fpsAccumFrames = 0;
    }

    if (this.phase === 'photo') {
      const fogScale = QUALITY_TIERS[this.activeTier].fogFarScale;
      this.updateCamera(dt);
      this.weatherSys.update(
        this.weather,
        this.timeOfDay,
        fogScale,
        dt,
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        this.renderer,
        this.scene
      );
      this.audio.update(false, this.vehicle, 0, 0, 0);
    } else if (this.phase !== 'paused') {
      this.elapsed += dt;

      if (this.autoCycleTime) {
        this.timeOfDay = (this.timeOfDay + dt * 0.18) % 24;
      }

      if (this.phase === 'playing') {
        const era2040On = this.era === '2040';
        const fuelMode = this.vehicle==='car' || this.vehicle==='plane' || this.vehicle==='helicopter' ? this.vehicle : null;
        if(fuelMode) {
          const rate = fuelMode==='car' ? (Math.abs(this.car.speed)>0.5 ? 0.085+Math.abs(this.car.speed)*0.002 : 0.012)
            : fuelMode==='plane' ? 0.06+this.plane.throttle*0.17 : 0.12;
          this.fuel[fuelMode]=Math.max(0,this.fuel[fuelMode]-rate*dt);
        }
        const empty = fuelMode !== null && this.fuel[fuelMode] <= 0;
        const driveInput = empty ? { ...this.input, forward:false, boostOrDown:false, brakeOrUp:false, pitchUp:false } : this.input;
        if(empty && this.vehicle==='plane') this.plane.throttle=0;
        if(empty && this.vehicle==='helicopter') this.heli.targetAlt=getFlightGroundHeight(this.heli.x,this.heli.z,this.heli.y);
        if (this.vehicle === 'boat') {
          this.distanceMeters+=stepBoat(this.boat,this.input,dt,era2040On,this.elapsed);
        } else if (this.vehicle === 'foot') {
          this.distanceMeters+=stepFoot(this.foot,this.input,dt,era2040On);
          if (this.foot.grounded && this.foot.speed > 0.6) this.audio.playStep(this.foot.speed > 3);
        } else if (this.vehicle === 'car') {
          this.distanceMeters += stepCarPhysics(this.car, driveInput, dt, era2040On, this._impact, {
            rainFactor: this.weatherSys.rainFactor,
            snowFactor: this.weatherSys.snowFactor,
            dustFactor: this.weatherSys.dustFactor,
          });
          if (this._impact.hit) {
            this.emitImpactBurst(this._impact.x, this._impact.y, this._impact.z, this._impact.intensity);
            if(this._impact.intensity>0.55) {
              this.crashEffects.trigger(this._impact.x,this._impact.y,this._impact.z,this._impact.intensity);
              this.ragdoll.spawn(this.car.x + Math.cos(this.car.yaw)*2.4, this.car.y, this.car.z - Math.sin(this.car.yaw)*2.4,
                this.car.yaw, this.car.vx + Math.cos(this.car.yaw)*2, this.car.vz - Math.sin(this.car.yaw)*2);
            }
          }
          const tHit = this.traffic.resolvePlayerCarCollision(
            this.car.x,
            this.car.y,
            this.car.z,
            this.car.vx,
            this.car.vz,
            1.65
          );
          if (tHit.hit) {
            this.car.x = tHit.x;
            this.car.z = tHit.z;
            this.car.vx = tHit.vx;
            this.car.vz = tHit.vz;
            this.car.speed = Math.hypot(this.car.vx, this.car.vz);
            if (tHit.intensity > 0.18) {
              if (tHit.intensity > 0.65) this.ragdoll.spawn(this.car.x + Math.cos(this.car.yaw)*2.4,
                this.car.y, this.car.z - Math.sin(this.car.yaw)*2.4, this.car.yaw, this.car.vx, this.car.vz);
              this.car.impactTrauma = Math.min(1, this.car.impactTrauma + tHit.intensity * 0.78);
              this.emitImpactBurst(tHit.impactX, tHit.impactY, tHit.impactZ, tHit.intensity);
            }
          }
          if ((this.car.drifting || this.car.boosting) && this.car.speed > 8) {
            const bx = this.car.x - Math.sin(this.car.yaw) * 2.3;
            const bz = this.car.z - Math.cos(this.car.yaw) * 2.3;
            this.emitParticle(bx, this.car.y + 0.35, bz, (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, 0.65);
          }
        } else if (this.vehicle === 'plane') {
          this.distanceMeters += stepPlanePhysics(this.plane, driveInput, dt, era2040On, this._impact);
          if (this._impact.hit) {
            this.emitImpactBurst(this._impact.x, this._impact.y, this._impact.z, this._impact.intensity);
            this.crashEffects.trigger(this._impact.x,this._impact.y,this._impact.z,this._impact.intensity);
          }
          const aHit = this.traffic.resolvePlayerAirCollision(this.plane.x, this.plane.y, this.plane.z, 5.5);
          if (aHit.hit) {
            this.plane.x = aHit.x;
            this.plane.z = aHit.z;
            this.plane.yaw = Math.atan2(aHit.nx, aHit.nz);
            this.plane.impactTrauma = Math.min(1, this.plane.impactTrauma + 0.65);
            this.emitImpactBurst(this.plane.x, this.plane.y + 1.5, this.plane.z, 0.78);
          }
          if (this.plane.throttle > 0.5 && this.plane.speed > 25) {
            const bx = this.plane.x - Math.sin(this.plane.yaw) * 5.6;
            const bz = this.plane.z - Math.cos(this.plane.yaw) * 5.6;
            this.emitParticle(bx, this.plane.y + 1.8, bz, (Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5, 1.1);
          }
        } else if (this.vehicle === 'helicopter') {
          this.distanceMeters += stepHelicopterPhysics(this.heli, driveInput, dt, era2040On, this._impact);
          if (this._impact.hit) {
            this.emitImpactBurst(this._impact.x, this._impact.y, this._impact.z, this._impact.intensity);
          }
          const aHit = this.traffic.resolvePlayerAirCollision(this.heli.x, this.heli.y, this.heli.z, 3.6);
          if (aHit.hit) {
            this.heli.x = aHit.x;
            this.heli.z = aHit.z;
            this.heli.vx = aHit.nx * 14;
            this.heli.vz = aHit.nz * 14;
            this.emitImpactBurst(this.heli.x, this.heli.y + 1.5, this.heli.z, 0.65);
          }
        } else {
          this.distanceMeters += stepDronePhysics(this.drone, this.input, dt, era2040On);
        }
        this.checkLandmarks();
      }
      if (this.vehicle !== 'helicopter') {
        this.heli.rotorAngle += dt * 16.0;
      }
      this.updateParticles(dt);

      const aiEval = evaluateAiQuality(this.aiDirector, this.qualityMode, this.fps, dt, this.isSoftwareGl);
      if (aiEval.changed) {
        this.applyQualityTier(aiEval.tier, false);
      }

      const pPos = this.getPlayerPos();
      const netYaw = this.vehicle === 'foot' ? this.foot.yaw : this.vehicle === 'car' ? this.car.yaw :
        this.vehicle === 'boat' ? this.boat.yaw : this.vehicle === 'plane' ? this.plane.yaw :
        this.vehicle === 'helicopter' ? this.heli.yaw : this.drone.yaw;
      this.multiplayer.update({ ...pPos, yaw: netYaw, mode: this.vehicle }, dt);
      const fogScale = QUALITY_TIERS[this.activeTier].fogFarScale;

      this.updateCamera(dt);
      this.weatherSys.update(
        this.weather,
        this.timeOfDay,
        fogScale,
        dt,
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        this.renderer,
        this.scene
      );
      this.world.update(this.elapsed, dt, this.weatherSys.nightFactor, this.weatherSys.rainFactor,
        this.camera.position.x, this.camera.position.z, this.isSoftwareGl ? 'low' : this.activeTier, this.camera.position.y);
      this.marine.update(this.elapsed,this.camera.position.x,this.camera.position.z);
      this.birds.update(this.elapsed,this.camera.position.x,this.camera.position.z);
      this.landmarks3d.update(this.elapsed, dt, this.weatherSys.nightFactor);
      this.metro.update(this.elapsed, dt, this.weatherSys.nightFactor);
      this.expansion.update(this.elapsed,this.weatherSys.nightFactor,pPos.x,pPos.z);
      this.palaceLights(pPos.x,pPos.z);
      this.nature.update(this.elapsed);
      this.leisure.update(this.weatherSys.nightFactor,pPos.x,pPos.z);
      this.companion.update(this.vehicle==='foot' ? this.foot : null,dt);
      this.heritageTrees.update(pPos.x, pPos.z);
      this.crashEffects.update(dt);
      this.ragdoll.update(dt);
      this.globalDistricts.update(this.elapsed, dt, this.weatherSys.nightFactor);
      this.future2040.update(this.elapsed, dt, this.weatherSys.nightFactor);
      this.traffic.update(this.elapsed, dt, this.weatherSys.nightFactor, this.car.x, this.car.z, this.car.y);
      this.syncVehicleMeshes(this.weatherSys.nightFactor);

      const activeSpeed =
        this.vehicle === 'car'
          ? this.car.speed
          : this.vehicle === 'plane'
            ? this.plane.speed
            : this.vehicle === 'helicopter'
              ? Math.hypot(this.heli.vx, this.heli.vz)
              : 0;
      const dBlvd = Math.hypot(pPos.x + 142, pPos.z + 162);
      const dRoman = Math.hypot(pPos.x - 280, pPos.z + 158);
      const crowdProx = Math.max(0, Math.min(1, 1 - Math.min(dBlvd, dRoman) / 140));
      this.audio.update(
        this.phase === 'playing',
        this.vehicle,
        activeSpeed,
        this.weatherSys.rainFactor,
        this.weatherSys.dustFactor,
        {
          gear: this.car.gear,
          rpm: this.car.rpm,
          drifting: this.car.drifting,
          braking: this.car.braking,
          boosting: this.car.boosting,
          crowdProximity: crowdProx,
        }
      );

      if (this.weatherSys.sunLight.castShadow) {
        this.weatherSys.sunLight.target.position.set(pPos.x, 0, pPos.z);
        this.weatherSys.sunLight.target.updateMatrixWorld();
      }
    } else {
      this.audio.update(false, this.vehicle, 0, 0, 0);
    }

    this.renderScene();

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.14) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.vrMode !== 'webxr') {
      this.scheduleNextFrame();
    }
  };

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.frameId = requestAnimationFrame(this.stepAndRender);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.stepAndRender, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 8);
    } else {
      this.frameId = window.setTimeout(this.stepAndRender, 90);
    }
  }

  private emitHud() {
    const p = this.getPlayerPos();
    const speedMs =
      this.vehicle === 'boat' ? Math.abs(this.boat.speed) : this.vehicle === 'foot' ? this.foot.speed : this.vehicle === 'car'
        ? this.car.speed
        : this.vehicle === 'plane'
          ? this.plane.speed
          : this.vehicle === 'helicopter'
            ? Math.hypot(this.heli.vx, this.heli.vz)
            : 0;
    const yaw =
      this.vehicle === 'boat' ? this.boat.yaw : this.vehicle === 'foot' ? this.foot.viewYaw : this.vehicle === 'car'
        ? this.car.yaw
        : this.vehicle === 'plane'
          ? this.plane.yaw
          : this.vehicle === 'helicopter'
            ? this.heli.yaw
            : this.drone.yaw;
    const headingDeg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;

    this.callbacks.onHudUpdate({
      fuelPct: this.vehicle==='car' || this.vehicle==='plane' || this.vehicle==='helicopter' ? Math.ceil(this.fuel[this.vehicle]) : 100,
      interactionAr: this.phase==='playing' ? this.interactionLabel() : null,
      filterMode: this.filterMode,
      online: this.multiplayer.connected,
      peerCount: this.multiplayer.count,
      phase: this.phase,
      era: this.era,
      vehicle: this.vehicle,
      camera: this.cameraMode,
      weather: this.weather,
      season: 'summer',
      timeOfDay: this.timeOfDay,
      autoCycleTime: this.autoCycleTime,
      speedKmh: Math.round(speedMs * 3.6),
      altitudeM: Math.max(0, Math.round(p.y)),
      throttlePct: Math.round(this.plane.throttle * 100),
      headingDeg,
      playerX: p.x,
      playerZ: p.z,
      fps: Math.round(this.fps),
      qualityMode: this.qualityMode,
      activeTier: this.activeTier,
      aiSharpen: this.aiSharpen,
      aiStatusAr: this.aiDirector.statusAr,
      vrMode: this.vrMode,
      webXrSupported: this.webXrSupported,
      muted: this.muted,
      carColor: this.carColor,
      aircraftModel:this.aircraftModel,
      discoveredIds: Array.from(this.discoveredIds),
      nearestLandmarkId: this.nearestLandmarkId,
      distanceKm: Number((this.distanceMeters / 1000).toFixed(1)),
      isSoftwareGl: this.isSoftwareGl,
      webglLost: this.webglLost,
      markers: this.projectMarkers(),
      showMarkers: this.showMarkers,
      boostActive: this.vehicle === 'car' && this.car.boosting,
      gear: this.car.gear,
      rpmPct: Math.round(this.car.rpm * 100),
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.setAnimationLoop(null);
    this.exitVr();
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.envTex.dispose();
    if (this.composer) {
      this.composer.dispose();
    }
    this.partGeo.dispose();
    this.crashEffects.dispose();
    this.multiplayer.dispose();
    this.ragdoll.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

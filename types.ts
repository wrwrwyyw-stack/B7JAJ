export type GamePhase = 'title' | 'playing' | 'paused' | 'photo';

export type VehicleMode = 'car' | 'plane' | 'helicopter' | 'drone' | 'foot' | 'boat';

export type CameraMode = 'chase' | 'cockpit' | 'aerial';

export type WeatherPreset = 'sunny' | 'sunset' | 'night' | 'rain' | 'snow' | 'sandstorm';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type QualityMode = 'auto' | 'low' | 'medium' | 'high' | 'ultra';

export type ResolvedQualityTier = 'low' | 'medium' | 'high' | 'ultra';

export type VrMode = 'off' | 'webxr' | 'stereo';

export type CarColorId = 'pearl' | 'taxi' | 'crimson' | 'obsidian' | 'orange';

export type EraMode = '2026' | '2040';

export interface LandmarkMarker {
  id: string;
  labelAr: string;
  x: number;
  y: number;
  distM: number;
  discovered: boolean;
}

export interface LandmarkDef {
  id: string;
  nameAr: string;
  shortAr: string;
  x: number;
  z: number;
  labelHeight: number;
  carSpawn: { x: number; z: number; yaw: number };
  planeSpawn: { x: number; y: number; z: number; yaw: number };
  droneSpawn: { x: number; y: number; z: number; yaw: number; pitch: number };
  radius: number;
  factAr: string;
  tipAr: string;
}

export interface QualityConfig {
  tier: ResolvedQualityTier;
  labelAr: string;
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  fogFarScale: number;
  trafficCount: number;
  particleRatio: number;
  aiSharpenDefault: boolean;
  bloomEnabled: boolean;
  shadowFrustum: number;
  descAr: string;
}

export interface HudSnapshot {
  fuelPct: number;
  interactionAr: string | null;
  filterMode: 'natural' | 'cartoon' | 'cinematic';
  online: boolean;
  peerCount: number;
  phase: GamePhase;
  era: EraMode;
  vehicle: VehicleMode;
  camera: CameraMode;
  weather: WeatherPreset;
  season: SeasonId;
  timeOfDay: number;
  autoCycleTime: boolean;
  speedKmh: number;
  altitudeM: number;
  throttlePct: number;
  headingDeg: number;
  playerX: number;
  playerZ: number;
  fps: number;
  qualityMode: QualityMode;
  activeTier: ResolvedQualityTier;
  aiSharpen: boolean;
  aiStatusAr: string;
  vrMode: VrMode;
  webXrSupported: boolean;
  muted: boolean;
  carColor: CarColorId;
  aircraftModel: import('./aircraftModels').AircraftModel;
  discoveredIds: string[];
  nearestLandmarkId: string | null;
  distanceKm: number;
  isSoftwareGl: boolean;
  webglLost: boolean;
  markers: LandmarkMarker[];
  showMarkers: boolean;
  boostActive: boolean;
  gear: number;
  rpmPct: number;
}

export interface GuideMessage {
  id: number;
  titleAr: string;
  bodyAr: string;
  isDiscovery?: boolean;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brakeOrUp: boolean;
  boostOrDown: boolean;
  pitchUp: boolean;
  pitchDown: boolean;
}

export interface CarState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  yaw: number;
  steerAngle: number;
  pitch: number;
  roll: number;
  wheelSpin: number;
  grounded: boolean;
  braking: boolean;
  drifting: boolean;
  boosting: boolean;
  impactTrauma: number;
  gear: number;
  rpm: number;
  suspensionOffset: number;
  suspensionVel: number;
}

export interface PlaneState {
  x: number;
  y: number;
  z: number;
  speed: number;
  throttle: number;
  yaw: number;
  pitch: number;
  roll: number;
  airborne: boolean;
  gearDeployed: boolean;
  impactTrauma: number;
}

export interface HelicopterState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  rotorAngle: number;
  targetAlt: number | null;
}

export interface DroneState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
}

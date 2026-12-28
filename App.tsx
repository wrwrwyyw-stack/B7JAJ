import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GoogleMapsPanel } from './components/GoogleMapsPanel';
import { PauseModal } from './components/PauseModal';
import { PhotoModeOverlay } from './components/PhotoModeOverlay';
import { TitleScreen } from './components/TitleScreen';
import { AmmanEngine } from './game/AmmanEngine';
import { findNearestLandmark } from './game/landmarks';
import { GuideMessage, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  fuelPct: 100, interactionAr: null,
  filterMode: 'natural', online: false, peerCount: 0,
  phase: 'title',
  era: '2040',
  vehicle: 'car',
  camera: 'chase',
  weather: 'sunny',
  season: 'summer',
  timeOfDay: 10.5,
  autoCycleTime: false,
  speedKmh: 0,
  altitudeM: 0,
  throttlePct: 0,
  headingDeg: 90,
  playerX: -132,
  playerZ: -61.5,
  fps: 60,
  qualityMode: 'auto',
  activeTier: 'high',
  aiSharpen: true,
  aiStatusAr: 'المحسن الذكي نشط',
  vrMode: 'off',
  webXrSupported: false,
  muted: false,
  carColor: 'crimson',
  aircraftModel: 'swept-jet',
  discoveredIds: [],
  nearestLandmarkId: null,
  distanceKm: 0,
  isSoftwareGl: false,
  webglLost: false,
  markers: [],
  showMarkers: true,
  boostActive: false,
  gear: 1,
  rpmPct: 14,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AmmanEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [guideMsg, setGuideMsg] = useState<GuideMessage | null>(null);
  const [photoOrbitTick, setPhotoOrbitTick] = useState(0);
  const [mapsOpen, setMapsOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const handleEnterPhotoMode = useCallback(() => {
    engineRef.current?.enterPhotoMode(undefined, () => {
      setPhotoOrbitTick((n) => n + 1);
    });
  }, []);

  const handleExitPhotoMode = useCallback(() => {
    engineRef.current?.exitPhotoMode();
  }, []);

  const handleUpdatePhotoSettings = useCallback(
    (settings: Parameters<AmmanEngine['updatePhotoSettings']>[0], resetOrbit?: boolean) => {
      engineRef.current?.updatePhotoSettings(settings, resetOrbit);
    },
    []
  );

  const handleRenderPhotoOverlay = useCallback(
    (canvas: HTMLCanvasElement, settings: Parameters<AmmanEngine['renderPhotoDofOverlay']>[1]) => {
      engineRef.current?.renderPhotoDofOverlay(canvas, settings);
    },
    []
  );

  const handleCapturePhoto = useCallback(
    (
      settings: Parameters<AmmanEngine['capturePhotoDataUrl']>[0],
      stickers: Parameters<AmmanEngine['capturePhotoDataUrl']>[1]
    ) => {
      return engineRef.current?.capturePhotoDataUrl(settings, stickers) ?? '';
    },
    []
  );

  const handleIsPhotoDragging = useCallback(() => {
    return engineRef.current?.isPhotoDragging() ?? false;
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new AmmanEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onGuideMessage: (msg) => {
          setGuideMsg(msg);
          if (dismissTimerRef.current) window.clearTimeout(dismissTimerRef.current);
          dismissTimerRef.current = window.setTimeout(() => {
            setGuideMsg((cur) => (cur?.id === msg.id ? null : cur));
          }, 5500);
        },
        onPhotoOrbitChange: () => {
          setPhotoOrbitTick((n) => n + 1);
        },
      },
      autostart
    );
    engineRef.current = engine;

    return () => {
      if (dismissTimerRef.current) window.clearTimeout(dismissTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className={`relative w-screen h-screen overflow-hidden bg-[#0e1117] ${hud.aiSharpen ? 'ai-sharpen' : ''}`}>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Isolated WebGL canvas mount — never re-rendered by React HUD updates */}
      <div ref={mountRef} className="w-full h-full" />

      {hud.webglLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0e1117] text-center p-6">
          <div>
            <p className="text-lg font-bold text-white">تعذّر الاتصال بمحرك الرسومات</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-5 py-2.5 rounded-lg bg-[#e5a93c] text-[#11141a] font-bold text-sm cursor-pointer"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          onStart={(v) => engineRef.current?.startGame(v)}
          onEnterVr={() => engineRef.current?.toggleVr()}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          guideMsg={guideMsg}
          onDismissGuide={() => setGuideMsg(null)}
          onSetVehicle={(v) => engineRef.current?.setVehicle(v)}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onSetCarColor={(c) => engineRef.current?.setCarColor(c)}
          onToggleCarModel={() => engineRef.current?.toggleBuiltInCar()}
          onSetAircraft={(model) => engineRef.current?.setAircraftModel(model)}
          onTeleport={(id) => engineRef.current?.teleportToLandmark(id)}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTime={(h) => engineRef.current?.setTimeOfDay(h)}
          onApplyLightingPreset={(id) => engineRef.current?.applyLightingPreset(id)}
          onToggleAutoTime={(en) => engineRef.current?.setAutoCycleTime(en)}
          onSetQuality={(q) => engineRef.current?.setQualityMode(q)}
          onToggleSharpen={(en) => engineRef.current?.setAiSharpen(en)}
          onAskGuide={(q) => engineRef.current?.askGuide(q)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleFilter={() => engineRef.current?.cycleFilter()}
          onToggleOnline={() => engineRef.current?.toggleOnline()}
          onInteract={() => engineRef.current?.interact()}
          onImportCar={(file) => engineRef.current?.importCar(file)}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartGame()}
          onToggleVr={() => engineRef.current?.toggleVr()}
          onExitVr={() => engineRef.current?.exitVr()}
          onSetEra={(era) => engineRef.current?.setEra(era)}
          onToggleMarkers={() => engineRef.current?.toggleMarkers()}
          onNudgeAltitude={(d) => engineRef.current?.nudgeAltitude(d)}
          onEnterPhotoMode={handleEnterPhotoMode}
          onToggleGoogleMaps={() => setMapsOpen((v) => !v)}
          mapsOpen={mapsOpen}
          onHonkHorn={() => engineRef.current?.honkHorn()}
          onTouchInput={(p) => engineRef.current?.setTouchInput(p)}
        />
      )}

      {hud.phase === 'playing' && (
        <GoogleMapsPanel
          open={mapsOpen}
          onClose={() => setMapsOpen(false)}
          activeLandmarkId={hud.nearestLandmarkId ?? 'abdoun_bridge'}
          onTeleport3D={(id) => engineRef.current?.teleportToLandmark(id)}
        />
      )}

      {hud.phase === 'photo' && (
        <PhotoModeOverlay
          era={hud.era}
          landmarkAr={findNearestLandmark(hud.playerX, hud.playerZ).landmark.shortAr}
          orbitTick={photoOrbitTick}
          isOrbitDragging={handleIsPhotoDragging}
          onUpdateSettings={handleUpdatePhotoSettings}
          onRenderOverlay={handleRenderPhotoOverlay}
          onCapture={handleCapturePhoto}
          onExit={handleExitPhotoMode}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}

export default App;

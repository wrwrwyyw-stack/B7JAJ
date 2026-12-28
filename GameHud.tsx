import React, { useEffect, useState } from 'react';
import {
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Cpu,
  Fan,
  Glasses,
  Map as MapIcon,
  MapPin,
  Moon,
  Pause,
  Plane,
  PersonStanding,
  Ship,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Wifi,
  Wind,
  X,
} from 'lucide-react';
import { QUALITY_TIERS } from '../game/aiDirector';
import { LANDMARKS } from '../game/landmarks';
import {
  CarColorId,
  GuideMessage,
  HudSnapshot,
  InputState,
  QualityMode,
  VehicleMode,
  WeatherPreset,
} from '../game/types';
import { CAR_COLORS } from '../game/vehicles3d';
import { getActiveLightingPreset, LIGHTING_PRESETS, LightingPresetId } from '../game/lightingPresets';
import { Minimap } from './Minimap';
import { AIRCRAFT_MODELS, type AircraftModel } from '../game/aircraftModels';

type DockTab = 'drive' | 'landmarks' | 'weather' | 'ai';

interface GameHudProps {
  hud: HudSnapshot;
  guideMsg: GuideMessage | null;
  onDismissGuide: () => void;
  onSetVehicle: (v: VehicleMode) => void;
  onCycleCamera: () => void;
  onSetCarColor: (c: CarColorId) => void;
  onToggleCarModel: () => void;
  onSetAircraft: (model:AircraftModel) => void;
  onTeleport: (id: string) => void;
  onSetWeather: (w: WeatherPreset) => void;
  onSetTime: (h: number) => void;
  onApplyLightingPreset: (id: LightingPresetId) => void;
  onToggleAutoTime: (enabled: boolean) => void;
  onSetQuality: (q: QualityMode) => void;
  onToggleSharpen: (enabled: boolean) => void;
  onAskGuide: (query: string) => void;
  onToggleMute: () => void;
  onToggleFilter: () => void;
  onToggleOnline: () => void;
  onInteract: () => void;
  onImportCar: (file: File) => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleVr: () => void;
  onExitVr: () => void;
  onSetEra: (era: '2026' | '2040') => void;
  onToggleMarkers: () => void;
  onNudgeAltitude: (deltaM: number) => void;
  onEnterPhotoMode: () => void;
  onToggleGoogleMaps: () => void;
  mapsOpen: boolean;
  onHonkHorn: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

const WEATHER_OPTIONS: { id: WeatherPreset; labelAr: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'sunny', labelAr: 'مشمس', Icon: Sun },
  { id: 'sunset', labelAr: 'غروب', Icon: Sunrise },
  { id: 'night', labelAr: 'ليل', Icon: Moon },
  { id: 'rain', labelAr: 'مطر', Icon: CloudRain },
  { id: 'sandstorm', labelAr: 'عاصفة رملية', Icon: Wind },
];

const QUALITY_OPTIONS: { id: QualityMode; labelAr: string }[] = [
  { id: 'auto', labelAr: 'تلقائي AI' },
  { id: 'low', labelAr: 'منخفض' },
  { id: 'medium', labelAr: 'متوسط' },
  { id: 'high', labelAr: 'عالي' },
  { id: 'ultra', labelAr: 'فائق' },
];

const CAMERA_LABELS: Record<HudSnapshot['camera'], string> = {
  chase: 'خلفية',
  cockpit: 'داخلية',
  aerial: 'علوية',
};

function formatHour(h: number): string {
  const total = Math.floor(h * 60) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  guideMsg,
  onDismissGuide,
  onSetVehicle,
  onCycleCamera,
  onSetCarColor,
  onToggleCarModel,
  onSetAircraft,
  onTeleport,
  onSetWeather,
  onSetTime,
  onApplyLightingPreset,
  onToggleAutoTime,
  onSetQuality,
  onToggleSharpen,
  onAskGuide,
  onToggleMute,
  onToggleFilter,
  onToggleOnline,
  onInteract,
  onImportCar,
  onTogglePause,
  onRestart,
  onToggleVr,
  onExitVr,
  onSetEra,
  onToggleMarkers,
  onNudgeAltitude,
  onEnterPhotoMode,
  onToggleGoogleMaps,
  mapsOpen,
  onHonkHorn,
  onTouchInput,
}) => {
  const [dockOpen, setDockOpen] = useState(false);
  const [tab, setTab] = useState<DockTab>('drive');
  const [question, setQuestion] = useState('');

  // Toggle collapsible bottom dock via 'H' shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (hud.vrMode === 'stereo') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none">
        {/* Center stereoscopic divider */}
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-black" />
        <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onExitVr}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#12161f] border border-white/25 text-white text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4 text-[#e5a93c]" />
            <span>خروج من VR</span>
          </button>
        </div>
      </div>
    );
  }

  const nearest = LANDMARKS.find((l) => l.id === hud.nearestLandmarkId);
  const discSet = new Set(hud.discoveredIds);

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    onAskGuide(question);
    setQuestion('');
  };

  const blurClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    fn();
    e.currentTarget.blur();
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* World-Projected Clickable Landmark Markers (NO backdrop-blur over WebGL!) */}
      {hud.showMarkers && hud.markers.length > 0 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {hud.markers.map((m) => (
            <button
              key={m.id}
              type="button"
              tabIndex={-1}
              onClick={blurClick(() => onTeleport(m.id))}
              style={{ left: m.x, top: m.y }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded bg-[#101520]/82 hover:bg-[#e5a93c] hover:text-[#11141a] border border-[#e5a93c]/45 text-[11px] font-bold text-white shadow cursor-pointer whitespace-nowrap transition-colors"
            >
              <span>{m.labelAr}</span>
              <span className="font-num text-[10px] opacity-80 mr-1">{m.distM}م</span>
            </button>
          ))}
        </div>
      )}

      {/* Top-Right Compact Utility Icons (RTL primary edge, stacked cleanly on mobile so zero clip/overlap with Minimap) */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col-reverse sm:flex-row items-end sm:items-center gap-1.5 pointer-events-auto">
        {/* Instant Day / Sunset / Night Switcher */}
        <div className="flex items-center rounded-lg bg-[#12161f]/90 border border-white/15 p-0.5" role="group" aria-label="الوقت والطقس">
          {(
            [
              { id: 'sunny', labelAr: 'نهار', Icon: Sun },
              { id: 'sunset', labelAr: 'غروب', Icon: Sunrise },
              { id: 'night', labelAr: 'ليل', Icon: Moon },
            ] as const
          ).map(({ id, labelAr, Icon }) => {
            const active = hud.weather === id;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={blurClick(() => onSetWeather(id))}
                aria-label={labelAr}
                title={labelAr}
                className={`h-7 sm:h-9 px-2 sm:px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#e5a93c] text-[#11141a]'
                    : 'text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{labelAr}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5">
        <label title="استيراد سيارة من ملف GLB محلي" className="h-7 sm:h-10 px-2 rounded-lg border border-white/15 bg-[#12161f]/90 text-stone-200 inline-flex items-center gap-1 text-xs cursor-pointer">
          <Car className="w-4 h-4" /> استيراد
          <input type="file" accept=".glb,model/gltf-binary" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onImportCar(f); e.target.value = ''; }} />
        </label>
        <button type="button" tabIndex={-1} onClick={blurClick(onToggleOnline)}
          title="غرفة اللاعبين على نفس الخادم" aria-label="تبديل اللعب الجماعي"
          className={`h-7 sm:h-10 px-2 rounded-lg border inline-flex items-center gap-1 text-xs ${hud.online ? 'bg-emerald-700 text-white' : 'bg-[#12161f]/90 text-stone-200 border-white/15'}`}>
          <Wifi className="w-4 h-4" /> {hud.online ? hud.peerCount + 1 : 'أونلاين'}
        </button>
        <button type="button" tabIndex={-1} onClick={blurClick(onToggleFilter)} title="تبديل فلتر الصورة (T)"
          className="h-7 sm:h-10 px-2 rounded-lg border border-white/15 bg-[#12161f]/90 text-stone-200 inline-flex items-center gap-1 text-xs">
          <Sparkles className="w-4 h-4" /> {hud.filterMode === 'natural' ? 'طبيعي' : hud.filterMode === 'cartoon' ? 'كرتوني' : 'سينمائي'}
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(() => onSetEra(hud.era === '2040' ? '2026' : '2040'))}
          aria-label="تبديل حقبة عمّان بين 2026 و 2040"
          title="مقارنة 2026 / 2040"
          className={`h-7 sm:h-10 px-1.5 sm:px-3 rounded-lg border text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap font-num ${
            hud.era === '2040'
              ? 'bg-[#0ea5e9] border-[#7dd3fc] text-[#08121e]'
              : 'bg-[#12161f]/90 hover:bg-[#1d2432] border-white/15 text-stone-100'
          }`}
        >
          <span>{hud.era}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onToggleMarkers)}
          aria-label={hud.showMarkers ? 'إخفاء أسماء المعالم' : 'إظهار أسماء المعالم'}
          title="علامات المعالم"
          className={`w-7 h-7 sm:w-10 sm:h-10 rounded-lg border inline-flex items-center justify-center transition cursor-pointer ${
            hud.showMarkers
              ? 'bg-[#e5a93c]/25 border-[#e5a93c]/70 text-[#f8d483]'
              : 'bg-[#12161f]/90 hover:bg-[#1d2432] border-white/15 text-stone-300'
          }`}
        >
          <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onToggleGoogleMaps)}
          aria-label="خريطة Google الحقيقية"
          title="مقارنة مع خريطة Google و Street View"
          data-testid="open-gmaps-btn"
          className={`h-7 w-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg border text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap ${
            mapsOpen
              ? 'bg-[#e5a93c] border-[#f6cf7c] text-[#11141a]'
              : 'bg-[#12161f]/90 hover:bg-[#1d2432] border-white/15 text-stone-100'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden lg:inline">Google Maps</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onEnterPhotoMode)}
          aria-label="وضع التصوير"
          title="وضع التصوير (F)"
          data-testid="photo-mode-btn"
          className="h-7 w-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg bg-[#12161f]/90 hover:bg-[#e5a93c] hover:text-[#11141a] border border-[#e5a93c]/55 text-[#f8d483] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden lg:inline">تصوير</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onToggleVr)}
          aria-label="تفعيل الواقع الافتراضي VR"
          title="الواقع الافتراضي VR"
          className={`h-7 w-7 sm:w-auto sm:h-10 sm:px-3 rounded-lg border text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap ${
            hud.vrMode !== 'off'
              ? 'bg-[#2563eb] border-[#60a5fa] text-white'
              : 'bg-[#12161f]/90 hover:bg-[#1d2432] border-white/15 text-stone-100'
          }`}
        >
          <Glasses className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline">VR</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onToggleMute)}
          aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          title="الصوت (M)"
          className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg bg-[#12161f]/90 hover:bg-[#1d2432] border border-white/15 text-stone-100 inline-flex items-center justify-center transition cursor-pointer"
        >
          {hud.muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onRestart)}
          aria-label="إعادة التشغيل"
          title="إعادة (R)"
          className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg bg-[#12161f]/90 hover:bg-[#1d2432] border border-white/15 text-stone-100 inline-flex items-center justify-center transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(onTogglePause)}
          aria-label="إيقاف مؤقت"
          title="إيقاف (P / Esc)"
          className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg bg-[#12161f]/90 hover:bg-[#1d2432] border border-white/15 text-stone-100 inline-flex items-center justify-center transition cursor-pointer"
        >
          <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
        </div>
      </div>

      {/* Top-Left ALWAYS-VISIBLE Minimap & Unboxed Exploration Counter */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col items-start gap-1.5 pointer-events-auto">
        <Minimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          headingDeg={hud.headingDeg}
          discoveredIds={hud.discoveredIds}
          era={hud.era}
          onTeleport={onTeleport}
        />
        {['car','plane','helicopter'].includes(hud.vehicle) && <div className="w-[148px] rounded-lg bg-[#12161f]/90 border border-white/15 px-2 py-1.5 text-xs text-white">
          <div className="flex justify-between"><span>الوقود</span><span>{hud.fuelPct}%</span></div>
          <div className="mt-1 h-1.5 rounded bg-white/15 overflow-hidden"><div className="h-full bg-emerald-400" style={{width:`${hud.fuelPct}%`}} /></div>
        </div>}
        {hud.interactionAr && <button onClick={blurClick(onInteract)} className="rounded-lg bg-[#e5a93c] px-3 py-2 text-xs font-bold text-[#11141a]">{hud.interactionAr} · E</button>}
        <div className="flex items-center gap-2 text-xs font-bold text-white bg-[#12161f]/85 border border-white/12 px-2.5 py-1 rounded-md shadow">
          <span>
            المعالم{' '}
            <span className="font-num text-[#e5a93c]">
              {hud.discoveredIds.length}/{LANDMARKS.length}
            </span>
          </span>
          {nearest && (
            <>
              <span aria-hidden="true" className="hidden sm:inline text-stone-400">
                ·
              </span>
              <span className="hidden sm:inline text-stone-100 truncate max-w-[140px]">{nearest.shortAr}</span>
            </>
          )}
        </div>
      </div>

      {guideMsg && (
        <div
          className="absolute top-[138px] sm:top-[66px] left-1/2 -translate-x-1/2 w-[min(440px,92vw)] rounded-lg bg-[#121721]/95 border border-[#e5a93c]/45 px-4 py-3 shadow-2xl pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-[#e5a93c]">{guideMsg.titleAr}</div>
              <p className="mt-1 text-xs leading-relaxed text-stone-200">{guideMsg.bodyAr}</p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={blurClick(onDismissGuide)}
              aria-label="إغلاق الرسالة"
              className="p-1 rounded text-stone-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Direct On-Screen Aircraft Altitude Controls (for Airplane, Helicopter, and Free Drone) */}
      {(hud.vehicle === 'plane' || hud.vehicle === 'helicopter' || hud.vehicle === 'drone') && (
        <div
          className={`pointer-events-auto absolute left-3 sm:left-4 top-[134px] sm:top-auto flex flex-col items-center gap-1 sm:gap-1.5 rounded-xl bg-[#11151e]/92 border border-[#e5a93c]/40 p-1.5 sm:p-2 shadow-2xl transition-all duration-200 ${
            dockOpen ? 'sm:bottom-36' : 'sm:bottom-16'
          }`}
          data-testid="altitude-controls"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="رفع الارتفاع 20 متر"
            onClick={blurClick(() => onNudgeAltitude(20))}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#08121e] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronUp className="w-4 h-4" />
            <span className="font-num">+20م</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="صعود مستمر"
            onPointerDown={() => onTouchInput({ brakeOrUp: true })}
            onPointerUp={() => onTouchInput({ brakeOrUp: false })}
            onPointerLeave={() => onTouchInput({ brakeOrUp: false })}
            className="w-full px-2.5 py-1 rounded-md bg-[#1a202c] hover:bg-[#273145] border border-white/15 text-stone-100 text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            صعود
          </button>
          <div className="py-0.5 text-center leading-tight">
            <div className="text-[10px] text-stone-400">الارتفاع</div>
            <div className="font-num text-sm sm:text-base font-extrabold text-[#e5a93c]" data-testid="altitude-readout">
              {hud.altitudeM}م
            </div>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="هبوط مستمر"
            onPointerDown={() => onTouchInput({ pitchDown: true })}
            onPointerUp={() => onTouchInput({ pitchDown: false })}
            onPointerLeave={() => onTouchInput({ pitchDown: false })}
            className="w-full px-2.5 py-1 rounded-md bg-[#1a202c] hover:bg-[#273145] border border-white/15 text-stone-100 text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            هبوط
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="خفض الارتفاع 20 متر"
            onClick={blurClick(() => onNudgeAltitude(-20))}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#e5a93c] hover:bg-[#f5c45e] text-[#11141a] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronDown className="w-4 h-4" />
            <span className="font-num">-20م</span>
          </button>
        </div>
      )}

      {/* Mobile Touch Controls (shown on narrow screens above dock) */}
      <div
        className={`md:hidden absolute inset-x-3 flex items-end justify-between pointer-events-none transition-all duration-200 ${
          dockOpen ? 'bottom-56' : 'bottom-16'
        }`}
      >
        <div className="flex gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label="يسار"
            onPointerDown={() => onTouchInput({ left: true })}
            onPointerUp={() => onTouchInput({ left: false })}
            onPointerLeave={() => onTouchInput({ left: false })}
            className="w-12 h-12 rounded-lg bg-[#12161f]/85 border border-white/20 text-white font-bold text-lg active:bg-[#e5a93c] active:text-black"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="يمين"
            onPointerDown={() => onTouchInput({ right: true })}
            onPointerUp={() => onTouchInput({ right: false })}
            onPointerLeave={() => onTouchInput({ right: false })}
            className="w-12 h-12 rounded-lg bg-[#12161f]/85 border border-white/20 text-white font-bold text-lg active:bg-[#e5a93c] active:text-black"
          >
            ▶
          </button>
        </div>
        <div className="flex gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label="خلف / إبطاء"
            onPointerDown={() => onTouchInput({ backward: true })}
            onPointerUp={() => onTouchInput({ backward: false })}
            onPointerLeave={() => onTouchInput({ backward: false })}
            className="w-12 h-12 rounded-lg bg-[#12161f]/85 border border-white/20 text-white font-bold text-sm active:bg-red-500"
          >
            كبح
          </button>
          <button
            type="button"
            aria-label="أمام / تسارع"
            onPointerDown={() => onTouchInput({ forward: true })}
            onPointerUp={() => onTouchInput({ forward: false })}
            onPointerLeave={() => onTouchInput({ forward: false })}
            className="w-14 h-14 rounded-lg bg-[#e5a93c]/95 text-[#11141a] font-extrabold text-sm active:bg-[#f5c45e]"
          >
            انطلاق
          </button>
        </div>
      </div>

      {/* Unified Collapsible Bottom-Center Control Dock */}
      <div
        className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(860px,95vw)] flex flex-col items-center pointer-events-none transition-transform duration-200"
      >
        {/* Attached Collapse / Expand Tab */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurClick(() => setDockOpen((p) => !p))}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg bg-[#12161f]/92 border border-b-0 border-white/15 text-[11px] font-bold text-stone-300 hover:text-white cursor-pointer whitespace-nowrap"
          aria-expanded={dockOpen}
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'إخفاء الأدوات' : 'إظهار الأدوات'}</span>
        </button>

        {dockOpen ? (
          <div className="pointer-events-auto w-full rounded-xl bg-[#11151e]/94 border border-white/15 shadow-2xl px-3 py-2.5 sm:px-4 sm:py-3">
            {/* Top Row: Live Hero Speed/Altitude Readout + 4 Clean Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              {/* Hero Tabular Readout */}
              <div className="flex items-baseline gap-3">
                <div className="flex items-baseline gap-1">
                  <span className="font-num text-2xl sm:text-3xl font-bold text-white leading-none" data-testid="speed-readout">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[11px] font-semibold text-stone-400">كم/س</span>
                  {hud.vehicle === 'car' && (
                    <div className="flex items-center gap-1.5 mr-2" aria-label="الغيار ودورات المحرك">
                      <span className="font-num text-[11px] font-extrabold text-[#e5a93c]">G{hud.gear}</span>
                      <div className="w-12 h-1.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-100 ${
                            hud.rpmPct > 84 ? 'bg-red-400' : hud.boostActive ? 'bg-[#38bdf8]' : 'bg-[#e5a93c]'
                          }`}
                          style={{ width: `${hud.rpmPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {hud.boostActive && (
                    <span className="mr-1 text-[10px] font-extrabold text-[#38bdf8]">تيربو</span>
                  )}
                </div>
                {(hud.vehicle === 'plane' || hud.vehicle === 'helicopter' || hud.vehicle === 'drone') && (
                  <div className="flex items-baseline gap-1 text-xs">
                    <span className="font-num font-bold text-[#e5a93c]">{hud.altitudeM}</span>
                    <span className="text-stone-400">م</span>
                    {hud.vehicle === 'plane' && (
                      <>
                        <span className="text-stone-600 mx-0.5">·</span>
                        <span className="font-num text-stone-300">{hud.throttlePct}%</span>
                      </>
                    )}
                  </div>
                )}
                <span className="hidden sm:inline text-[11px] font-num text-stone-400">
                  {hud.fps} FPS · {QUALITY_TIERS[hud.activeTier].labelAr}
                </span>
              </div>

              {/* 4 Dock Tabs */}
              <div className="flex items-center gap-1" role="tablist" aria-label="أقسام التحكم">
                {(
                  [
                    { id: 'drive', label: 'المركبة', Icon: Car },
                    { id: 'landmarks', label: 'المعالم', Icon: MapPin },
                    { id: 'weather', label: 'الطقس', Icon: Sun },
                    { id: 'ai', label: 'الجودة', Icon: Cpu },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    tabIndex={-1}
                    aria-selected={tab === id}
                    onClick={blurClick(() => setTab(id))}
                    className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      tab === id
                        ? 'bg-[#e5a93c] text-[#11141a]'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="pt-2.5">
              {tab === 'drive' && (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'car', label: 'سيارة', Icon: Car },
                        { id: 'plane', label: 'طائرة', Icon: Plane },
                        { id: 'helicopter', label: 'مروحية', Icon: Fan },
                        { id: 'drone', label: 'جولة حرة', Icon: Compass },
                        { id: 'foot', label: 'مشي وركض', Icon: PersonStanding },
                        { id: 'boat', label: 'قارب', Icon: Ship },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        tabIndex={-1}
                        onClick={blurClick(() => onSetVehicle(id))}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                          hud.vehicle === id
                            ? 'bg-white text-[#11141a] border-white'
                            : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={blurClick(onCycleCamera)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-[#1a202c] text-stone-200 border border-white/10 hover:border-white/25 transition cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#e5a93c]" />
                      <span>الكاميرا: {CAMERA_LABELS[hud.camera]}</span>
                    </button>
                  </div>

                  {hud.vehicle === 'car' ? (
                    <div className="flex items-center gap-2">
                      <button type="button" tabIndex={-1} onClick={blurClick(onToggleCarModel)}
                        title="تبديل السيارة الرياضية القديمة والحديثة (K)"
                        className="px-2.5 py-1 rounded-md bg-[#1a202c] hover:bg-[#2a3346] border border-white/15 text-[11px] font-bold text-stone-100 whitespace-nowrap">
                        تبديل السيارة (K)
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={blurClick(onHonkHorn)}
                        aria-label="بوري السيارة"
                        title="بوري السيارة (B)"
                        className="px-2.5 py-1 rounded-md bg-[#1a202c] hover:bg-[#2a3346] border border-white/15 text-[11px] font-bold text-stone-100 cursor-pointer whitespace-nowrap"
                      >
                        بوري (B)
                      </button>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-stone-400 ml-0.5">اللون:</span>
                        {(Object.keys(CAR_COLORS) as CarColorId[]).map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            tabIndex={-1}
                            onClick={blurClick(() => onSetCarColor(cid))}
                            aria-label={CAR_COLORS[cid].labelAr}
                            title={CAR_COLORS[cid].labelAr}
                            className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                              hud.carColor === cid ? 'border-[#e5a93c] scale-110' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: CAR_COLORS[cid].swatch }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : hud.vehicle==='plane' ? (
                    <label className="flex items-center gap-2 text-[11px] text-stone-300">
                      الطائرة
                      <select value={hud.aircraftModel} onChange={e=>onSetAircraft(e.target.value as AircraftModel)}
                        className="rounded bg-[#1a202c] border border-white/20 px-2 py-1 text-white">
                        {AIRCRAFT_MODELS.map(([id,label])=><option key={id} value={id}>{label}</option>)}
                      </select>
                    </label>
                  ) : (
                    <span className="text-[11px] text-stone-400">
                      {hud.vehicle === 'helicopter'
                          ? 'W/S أمام/خلف · A/D دوران · Space صعود · E نزول'
                          : hud.vehicle === 'foot'
                            ? 'WASD حركة · Shift ركض · Space قفز · اسحب للنظر · E مترو · J تنانين'
                            : hud.vehicle === 'boat'
                              ? 'W/S سرعة · A/D انعطاف · Shift تسارع'
                              : 'WASD تحرك · اسحب الماوس للنظر · Space ارتفاع · E نزول'}
                    </span>
                  )}
                </div>
              )}

              {tab === 'landmarks' && (
                <div className="flex flex-nowrap overflow-x-auto items-center gap-1.5 pb-0.5">
                  {LANDMARKS.map((lm) => {
                    const visited = discSet.has(lm.id);
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        tabIndex={-1}
                        onClick={blurClick(() => onTeleport(lm.id))}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                          visited
                            ? 'bg-[#e5a93c]/18 border-[#e5a93c]/55 text-[#f6cf7c] hover:bg-[#e5a93c]/28'
                            : 'bg-[#1a202c] border-white/10 text-stone-200 hover:border-white/30'
                        }`}
                      >
                        {lm.shortAr}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'weather' && (() => {
                const activeLighting = getActiveLightingPreset(hud.weather, hud.timeOfDay);
                const lightingIcons: Record<LightingPresetId, React.FC<{ className?: string }>> = {
                  sunrise: Sunrise,
                  noon: Sun,
                  golden: Sunset,
                  midnight: Sparkles,
                };
                const lightingActiveStyles: Record<LightingPresetId, string> = {
                  sunrise: 'bg-[#f6b17a] border-[#ffd6ad] text-[#1c120b]',
                  noon: 'bg-[#f8fafc] border-[#ffffff] text-[#0f172a]',
                  golden: 'bg-[#e5a93c] border-[#fcd37c] text-[#11141a]',
                  midnight: 'bg-[#4f46e5] border-[#38bdf8] text-white',
                };
                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {WEATHER_OPTIONS.map(({ id, labelAr, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            tabIndex={-1}
                            onClick={blurClick(() => onSetWeather(id))}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                              hud.weather === id
                                ? 'bg-white text-[#11141a] border-white'
                                : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{labelAr}</span>
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="time-slider"
                          className="text-[11px] text-stone-300 font-num whitespace-nowrap"
                          data-testid="time-readout"
                        >
                          {formatHour(hud.timeOfDay)}
                        </label>
                        <input
                          id="time-slider"
                          type="range"
                          min={0}
                          max={24}
                          step={0.25}
                          value={hud.timeOfDay}
                          onChange={(e) => onSetTime(parseFloat(e.target.value))}
                          className="amman-slider w-24 sm:w-32"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={blurClick(() => onToggleAutoTime(!hud.autoCycleTime))}
                          className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                            hud.autoCycleTime
                              ? 'bg-[#e5a93c]/25 border-[#e5a93c] text-[#f6cf7c]'
                              : 'bg-[#1a202c] border-white/10 text-stone-400'
                          }`}
                        >
                          تلقائي
                        </button>
                      </div>
                    </div>

                    {/* Quick-select Lighting Presets row */}
                    <div
                      className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10"
                      role="group"
                      aria-label="إعدادات الإضاءة السريعة"
                    >
                      <span className="text-[11px] font-semibold text-stone-400 ml-1 whitespace-nowrap">
                        إضاءة سريعة:
                      </span>
                      {LIGHTING_PRESETS.map((preset) => {
                        const Icon = lightingIcons[preset.id];
                        const isActive = activeLighting === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            tabIndex={-1}
                            aria-pressed={isActive}
                            data-testid={`lighting-preset-${preset.id}`}
                            onClick={blurClick(() => onApplyLightingPreset(preset.id))}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer whitespace-nowrap ${
                              isActive
                                ? lightingActiveStyles[preset.id]
                                : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-[#e5a93c]/60 hover:text-white'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{preset.labelAr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {tab === 'ai' && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {QUALITY_OPTIONS.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          tabIndex={-1}
                          onClick={blurClick(() => onSetQuality(q.id))}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer whitespace-nowrap ${
                            hud.qualityMode === q.id
                              ? 'bg-[#e5a93c] border-[#e5a93c] text-[#11141a]'
                              : 'bg-[#1a202c] border-white/10 text-stone-300 hover:border-white/25'
                          }`}
                        >
                          {q.labelAr}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={blurClick(() => onToggleSharpen(!hud.aiSharpen))}
                        className={`px-2 py-1 rounded border font-bold cursor-pointer whitespace-nowrap ${
                          hud.aiSharpen
                            ? 'bg-[#2563eb]/25 border-[#60a5fa] text-[#bfdbfe]'
                            : 'bg-[#1a202c] border-white/10 text-stone-400'
                        }`}
                      >
                        تحسين الحدة AI
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300">
                    <span>
                      المستوى الفعلي:{' '}
                      <strong className="text-[#f6cf7c]">{QUALITY_TIERS[hud.activeTier].labelAr}</strong>
                      {' · '}
                      {QUALITY_TIERS[hud.activeTier].descAr}
                    </span>
                    <span className="font-num text-stone-400">
                      {hud.fps} FPS · {hud.qualityMode === 'auto' ? 'تكيّف تلقائي' : 'تثبيت يدوي'}
                    </span>
                  </div>


                  {/* Smart Arabic AI Guide prompt row */}
                  <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="اسأل المرشد الذكي عن عمّان (مثال: خذني إلى البوليفارد، نصيحة أداء...)"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-md bg-[#0b0e15] border border-white/15 text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-[#e5a93c]"
                    />
                    <button
                      type="submit"
                      aria-label="إرسال السؤال للمرشد الذكي"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#e5a93c] hover:bg-[#f0b951] text-[#11141a] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>اسأل</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Minimal inline speedometer when dock is collapsed in Zen Mode */
          <div className="pointer-events-none px-4 py-1 text-center hud-text-shadow">
            <span className="font-num text-xl font-bold text-white">{hud.speedKmh}</span>
            <span className="text-[11px] text-stone-300 mr-1">كم/س</span>
          </div>
        )}
      </div>
    </div>
  );
};

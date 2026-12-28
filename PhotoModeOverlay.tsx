import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Aperture,
  Camera,
  Download,
  Eye,
  EyeOff,
  Grid,
  Images,
  RotateCcw,
  SlidersHorizontal,
  Sticker,
  Trash2,
  X,
} from 'lucide-react';
import {
  CapturedPhoto,
  clampStickerPosition,
  createPlacedSticker,
  DEFAULT_PHOTO_SETTINGS,
  DOF_PRESETS,
  getAngleDef,
  getFilterDef,
  getStickerDef,
  PHOTO_ANGLES,
  PHOTO_FILTERS,
  PHOTO_FRAMES,
  PHOTO_STICKERS,
  PhotoFilterId,
  PhotoSettings,
  PhotoStickerDef,
  PlacedSticker,
} from '../game/photoMode';

type PhotoTab = 'angles' | 'lens' | 'stickers' | 'gallery';

interface PhotoModeOverlayProps {
  era: '2026' | '2040';
  landmarkAr: string;
  orbitTick: number;
  isOrbitDragging: () => boolean;
  onUpdateSettings: (settings: PhotoSettings, resetOrbit?: boolean) => void;
  onRenderOverlay: (canvas: HTMLCanvasElement, settings: PhotoSettings) => void;
  onCapture: (settings: PhotoSettings, stickers: PlacedSticker[]) => string;
  onExit: () => void;
}

const StickerVisual: React.FC<{ def: PhotoStickerDef; compact?: boolean }> = ({ def, compact }) => {
  if (def.shape === 'stamp') {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-full border-2 text-center select-none ${
          compact ? 'w-14 h-14' : 'w-24 h-24'
        }`}
        style={{
          backgroundColor: def.bgColor,
          borderColor: def.accentColor,
          color: def.textColor,
          boxShadow: 'inset 0 0 0 3px rgba(229,169,60,0.28)',
        }}
      >
        <span className={compact ? 'text-xs font-extrabold leading-none' : 'text-lg font-extrabold leading-none'}>
          {def.primaryText}
        </span>
        {!compact && def.secondaryText && (
          <span className="mt-1 font-num text-[8px] font-bold text-stone-200 tracking-wide">
            {def.secondaryText}
          </span>
        )}
      </div>
    );
  }

  if (def.shape === 'flag') {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-xl border-2 select-none shadow-lg ${
          compact ? 'px-2 py-1' : 'px-3.5 py-2'
        }`}
        style={{ backgroundColor: def.bgColor, borderColor: 'rgba(255,255,255,0.3)', color: def.textColor }}
      >
        <svg viewBox="0 0 36 24" className={compact ? 'w-5 h-3.5 shrink-0' : 'w-8 h-5.5 shrink-0 rounded-[2px]'}>
          <rect width="36" height="8" y="0" fill="#000000" />
          <rect width="36" height="8" y="8" fill="#ffffff" />
          <rect width="36" height="8" y="16" fill="#007a3d" />
          <polygon points="0,0 18,12 0,24" fill="#ce1126" />
          <circle cx="6.2" cy="12" r="2.2" fill="#ffffff" />
        </svg>
        <div className="flex flex-col leading-tight text-right">
          <span className={compact ? 'text-xs font-extrabold' : 'text-base font-extrabold'}>{def.primaryText}</span>
          {!compact && def.secondaryText && (
            <span className="font-num text-[9px] text-stone-300 font-bold">{def.secondaryText}</span>
          )}
        </div>
      </div>
    );
  }

  if (def.shape === 'heart') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-full border-2 select-none shadow-lg ${
          compact ? 'px-2.5 py-1' : 'px-4 py-2'
        }`}
        style={{ backgroundColor: def.bgColor, borderColor: def.accentColor, color: def.textColor }}
      >
        <svg viewBox="0 0 24 24" className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-5 h-5 shrink-0'} fill={def.accentColor}>
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
        <span className={compact ? 'text-[11px] font-extrabold whitespace-nowrap' : 'text-base font-extrabold whitespace-nowrap'}>
          {def.primaryText}
        </span>
      </div>
    );
  }

  if (def.shape === 'banner') {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-lg border-2 select-none shadow-lg text-center ${
          compact ? 'px-2.5 py-1' : 'px-4 py-2'
        }`}
        style={{ backgroundColor: def.bgColor, borderColor: def.accentColor, color: def.textColor }}
      >
        <span className={compact ? 'text-xs font-black whitespace-nowrap' : 'text-lg font-black whitespace-nowrap'}>
          {def.primaryText}
        </span>
        {!compact && def.secondaryText && (
          <span className="font-num text-[9px] font-bold tracking-wider" style={{ color: def.accentColor }}>
            {def.secondaryText}
          </span>
        )}
      </div>
    );
  }

  const glyph =
    def.shape === 'plane' ? '✈' : def.shape === 'crescent' ? '☾' : def.shape === 'compass' ? '✦' : '◆';

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border-2 select-none shadow-lg ${
        compact ? 'px-2 py-1' : 'px-3 py-1.5'
      }`}
      style={{ backgroundColor: def.bgColor, borderColor: def.accentColor, color: def.textColor }}
    >
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 font-bold ${
          compact ? 'w-4 h-4 text-[10px]' : 'w-6 h-6 text-xs'
        }`}
        style={{ backgroundColor: def.accentColor, color: def.bgColor }}
      >
        {glyph}
      </span>
      <div className="flex flex-col leading-tight text-right">
        <span className={compact ? 'text-[11px] font-extrabold whitespace-nowrap' : 'text-sm font-extrabold whitespace-nowrap'}>
          {def.primaryText}
        </span>
        {!compact && def.secondaryText && (
          <span className="font-num text-[8.5px] font-bold whitespace-nowrap" style={{ color: def.accentColor }}>
            {def.secondaryText}
          </span>
        )}
      </div>
    </div>
  );
};

export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  era,
  landmarkAr,
  orbitTick,
  isOrbitDragging,
  onUpdateSettings,
  onRenderOverlay,
  onCapture,
  onExit,
}) => {
  const [settings, setSettings] = useState<PhotoSettings>({ ...DEFAULT_PHOTO_SETTINGS });
  const [tab, setTab] = useState<PhotoTab>('angles');
  const [uiHidden, setUiHidden] = useState(false);
  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [gallery, setGallery] = useState<CapturedPhoto[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhoto | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingStickerRef = useRef<{ uid: string; offsetX: number; offsetY: number } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const needsOverlay =
    settings.dofPreset !== 'off' ||
    settings.filter !== 'natural' ||
    settings.exposure !== 0 ||
    settings.contrast !== 0 ||
    settings.saturation !== 0;

  const showNotice = useCallback((text: string) => {
    setStatusNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setStatusNotice(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Re-composite live DOF & filter overlay whenever settings or orbit settle
  useEffect(() => {
    if (!needsOverlay) {
      setOverlayVisible(false);
      return;
    }
    if (isOrbitDragging()) {
      setOverlayVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const c = overlayCanvasRef.current;
      if (!c) return;
      onRenderOverlay(c, settings);
      setOverlayVisible(true);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [needsOverlay, settings, orbitTick, isOrbitDragging, onRenderOverlay]);

  const applySettings = useCallback(
    (patch: Partial<PhotoSettings>, resetOrbit = false) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        onUpdateSettings(next, resetOrbit);
        return next;
      });
    },
    [onUpdateSettings]
  );

  const handleCapture = useCallback(() => {
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 180);

    const dataUrl = onCapture(settings, stickers);
    if (!dataUrl) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const photo: CapturedPhoto = {
      id: `shot_${Date.now()}`,
      dataUrl,
      timestamp: `${hh}:${mm}:${ss}`,
      landmarkAr,
      era,
      filterLabelAr: getFilterDef(settings.filter).labelAr,
    };
    setGallery((prev) => [photo, ...prev].slice(0, 12));
    setPreviewPhoto(photo);
    showNotice('تم التقاط الصورة وحفظها في المعرض');
  }, [onCapture, settings, stickers, landmarkAr, era, showNotice]);

  // Keyboard shortcuts inside Photo Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (previewPhoto) {
          setPreviewPhoto(null);
        } else {
          onExit();
        }
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        onExit();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        setUiHidden((prev) => !prev);
      } else if ((e.code === 'Space' || e.code === 'Enter') && !previewPhoto) {
        e.preventDefault();
        handleCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPhoto, onExit, handleCapture]);

  // Sticker drag handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = draggingStickerRef.current;
      if (!drag) return;
      const nx = (e.clientX - drag.offsetX) / Math.max(1, window.innerWidth);
      const ny = (e.clientY - drag.offsetY) / Math.max(1, window.innerHeight);
      const clamped = clampStickerPosition(nx, ny);
      setStickers((prev) => prev.map((s) => (s.uid === drag.uid ? { ...s, x: clamped.x, y: clamped.y } : s)));
    };
    const onUp = () => {
      draggingStickerRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleAddSticker = (defId: string) => {
    const created = createPlacedSticker(defId, stickers.length);
    if (!created) return;
    setStickers((prev) => [...prev, created]);
    setSelectedStickerUid(created.uid);
  };

  const selectedSticker = stickers.find((s) => s.uid === selectedStickerUid) ?? null;

  const updateSelectedSticker = (patch: Partial<PlacedSticker>) => {
    if (!selectedStickerUid) return;
    setStickers((prev) => prev.map((s) => (s.uid === selectedStickerUid ? { ...s, ...patch } : s)));
  };

  const removeSticker = (uid: string) => {
    setStickers((prev) => prev.filter((s) => s.uid !== uid));
    if (selectedStickerUid === uid) setSelectedStickerUid(null);
  };

  const handleDownloadPhoto = (photo: CapturedPhoto) => {
    const link = document.createElement('a');
    link.href = photo.dataUrl;
    link.download = `amman-${photo.era}-${photo.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none" data-testid="photo-mode-overlay">
      {/* On-demand DOF + Color Grading preview canvas (zero backdrop-filter!) */}
      <canvas
        ref={overlayCanvasRef}
        className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-150 ${
          overlayVisible && needsOverlay ? 'opacity-100' : 'opacity-0'
        }`}
        data-testid="photo-dof-canvas"
      />

      {/* Active Frame Preview Overlay */}
      {settings.frame === 'letterbox' && (
        <>
          <div className="absolute inset-x-0 top-0 h-[10%] bg-[#07090d] pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-[10%] bg-[#07090d] pointer-events-none" />
        </>
      )}
      {settings.frame === 'polaroid' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            borderTop: '4vh solid #f6f2e9',
            borderLeft: '3.2vw solid #f6f2e9',
            borderRight: '3.2vw solid #f6f2e9',
            borderBottom: '12vh solid #f6f2e9',
          }}
        />
      )}
      {settings.frame === 'viewfinder' && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[5.5%] left-[5.5%] w-10 h-10 border-t-2 border-l-2 border-white/85" />
          <div className="absolute top-[5.5%] right-[5.5%] w-10 h-10 border-t-2 border-r-2 border-white/85" />
          <div className="absolute bottom-[5.5%] left-[5.5%] w-10 h-10 border-b-2 border-l-2 border-white/85" />
          <div className="absolute bottom-[5.5%] right-[5.5%] w-10 h-10 border-b-2 border-r-2 border-white/85" />
        </div>
      )}

      {/* Optional Rule-of-Thirds Grid */}
      {settings.showGrid && !uiHidden && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
        </div>
      )}

      {/* Subtle DOF Focus Guide */}
      {!uiHidden && settings.dofPreset !== 'off' && (
        <div
          className="absolute pointer-events-none"
          style={
            settings.dofPreset === 'tilt-shift'
              ? {
                  left: 0,
                  right: 0,
                  top: `${settings.focusY * 100}%`,
                  height: 0,
                  borderTop: '1px dashed rgba(229,169,60,0.45)',
                }
              : {
                  left: `${settings.focusX * 100}%`,
                  top: `${settings.focusY * 100}%`,
                  width: 96,
                  height: 96,
                  transform: 'translate(-50%, -50%)',
                  border: '1px dashed rgba(229,169,60,0.65)',
                  borderRadius: '999px',
                }
          }
        />
      )}

      {/* Placed Draggable Stickers Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" data-testid="photo-stickers-layer">
        {stickers.map((stk) => {
          const def = getStickerDef(stk.defId);
          if (!def) return null;
          const isSelected = !uiHidden && stk.uid === selectedStickerUid;
          return (
            <div
              key={stk.uid}
              role="button"
              tabIndex={0}
              aria-label={`ملصق ${def.labelAr}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelectedStickerUid(stk.uid);
                draggingStickerRef.current = {
                  uid: stk.uid,
                  offsetX: e.clientX - stk.x * window.innerWidth,
                  offsetY: e.clientY - stk.y * window.innerHeight,
                };
              }}
              style={{
                left: `${stk.x * 100}%`,
                top: `${stk.y * 100}%`,
                transform: `translate(-50%, -50%) scale(${stk.scale}) rotate(${stk.rotation}deg)`,
              }}
              className={`absolute pointer-events-auto cursor-grab active:cursor-grabbing transition-shadow ${
                isSelected ? 'ring-2 ring-[#e5a93c] ring-offset-2 ring-offset-transparent rounded-xl' : ''
              }`}
            >
              <StickerVisual def={def} />
            </div>
          );
        })}
      </div>

      {/* Subtle Corner Timestamp/Landmark Stamp Preview (hidden behind dock on narrow mobile when UI is open) */}
      {settings.showStamp && settings.frame !== 'polaroid' && (
        <div
          className={`absolute right-5 text-xs sm:text-sm font-extrabold text-[#f8d483] hud-text-shadow pointer-events-none ${
            settings.frame === 'letterbox'
              ? 'bottom-[12%]'
              : uiHidden
                ? 'bottom-6'
                : 'hidden sm:block sm:bottom-48'
          }`}
        >
          عمّان {era} · {landmarkAr}
        </div>
      )}

      {/* White Camera Flash Effect */}
      {flashActive && <div className="fixed inset-0 bg-white/85 pointer-events-none z-50 transition-opacity duration-150" />}

      {/* Top Bar (Minimal perimeter controls — unobstructed center!) */}
      <div className="absolute top-3 inset-x-3 sm:top-4 sm:inset-x-4 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            aria-label="خروج من وضع التصوير"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#12161f]/92 hover:bg-[#1d2432] border border-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4 text-[#e5a93c]" />
            <span>خروج</span>
          </button>
          {!uiHidden && (
            <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-stone-200 hud-text-shadow">
              <span>وضع التصوير</span>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <span>{getAngleDef(settings.angle).labelAr}</span>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <span>{getFilterDef(settings.filter).labelAr}</span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!uiHidden && (
            <button
              type="button"
              onClick={() => applySettings({ showGrid: !settings.showGrid })}
              aria-label={settings.showGrid ? 'إخفاء شبكة التوازن' : 'إظهار شبكة التوازن'}
              title="شبكة التثليث"
              className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center cursor-pointer transition ${
                settings.showGrid
                  ? 'bg-[#e5a93c] border-[#e5a93c] text-[#11141a]'
                  : 'bg-[#12161f]/92 border-white/15 text-stone-200 hover:bg-[#1d2432]'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setUiHidden((p) => !p)}
            aria-label={uiHidden ? 'إظهار أدوات التصوير' : 'إخفاء أدوات التصوير'}
            title="إخفاء/إظهار الواجهة (H)"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#12161f]/92 hover:bg-[#1d2432] border border-white/15 text-xs font-bold text-stone-100 cursor-pointer whitespace-nowrap"
          >
            {uiHidden ? <Eye className="w-4 h-4 text-[#e5a93c]" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden sm:inline">{uiHidden ? 'إظهار الواجهة' : 'إخفاء الواجهة'}</span>
          </button>
        </div>
      </div>

      {/* Transient status notice */}
      {statusNotice && !previewPhoto && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#12161f]/95 border border-[#e5a93c]/50 text-xs font-bold text-[#f8d483] shadow-lg pointer-events-none"
        >
          {statusNotice}
        </div>
      )}

      {/* Bottom Collapsible Photo Mode Studio Dock */}
      {!uiHidden && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(920px,95vw)] pointer-events-auto rounded-xl bg-[#11151e]/95 border border-white/15 shadow-2xl px-3 py-2.5 sm:px-4 sm:py-3">
          {/* Header Row: 4 Tabs + Primary Capture Shutter Button */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center justify-between sm:justify-start gap-1 overflow-x-auto" role="tablist" aria-label="أدوات وضع التصوير">
              {(
                [
                  { id: 'angles', label: 'الزاوية', shortLabel: 'الزاوية', Icon: Camera },
                  { id: 'lens', label: 'العدسة والفلاتر', shortLabel: 'العدسة', Icon: Aperture },
                  { id: 'stickers', label: `الملصقات (${stickers.length})`, shortLabel: `الملصقات (${stickers.length})`, Icon: Sticker },
                  { id: 'gallery', label: `المعرض (${gallery.length})`, shortLabel: `المعرض (${gallery.length})`, Icon: Images },
                ] as const
              ).map(({ id, label, shortLabel, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    tab === id ? 'bg-[#e5a93c] text-[#11141a]' : 'text-stone-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCapture}
              data-testid="photo-shutter-btn"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#e5a93c] hover:bg-[#f2bb52] text-[#11141a] text-xs font-extrabold shadow cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>التقاط الصورة</span>
            </button>
          </div>

          {/* Active Tab Body */}
          <div className="pt-2.5">
            {tab === 'angles' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PHOTO_ANGLES.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        applySettings(
                          { angle: a.id, fov: a.fov, rollDeg: a.rollDeg, distanceScale: 1.0 },
                          true
                        )
                      }
                      className={`px-3 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                        settings.angle === a.id
                          ? 'bg-white text-[#11141a] border-white'
                          : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-white/30'
                      }`}
                    >
                      {a.labelAr}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      applySettings(
                        {
                          angle: 'orbit',
                          fov: DEFAULT_PHOTO_SETTINGS.fov,
                          rollDeg: 0,
                          distanceScale: 1.0,
                        },
                        true
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold bg-[#1a202c] text-stone-300 border border-white/10 hover:border-white/30 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-[11px] text-stone-300">
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap w-16">العدسة</span>
                    <input
                      type="range"
                      min={28}
                      max={86}
                      step={1}
                      value={settings.fov}
                      onChange={(e) => applySettings({ fov: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                    <span className="font-num w-9 text-left text-white">{settings.fov}°</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap w-16">المسافة</span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.6}
                      step={0.05}
                      value={settings.distanceScale}
                      onChange={(e) => applySettings({ distanceScale: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                    <span className="font-num w-9 text-left text-white">{settings.distanceScale.toFixed(1)}x</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap w-16">الميلان</span>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      step={1}
                      value={settings.rollDeg}
                      onChange={(e) => applySettings({ rollDeg: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                    <span className="font-num w-9 text-left text-white">{settings.rollDeg}°</span>
                  </label>
                </div>
              </div>
            )}

            {tab === 'lens' && (
              <div className="flex flex-col gap-2.5">
                {/* DOF Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-stone-400 ml-1">عمق الميدان:</span>
                    {DOF_PRESETS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          applySettings({
                            dofPreset: d.id,
                            dofStrength: d.defaultAperture,
                            focusY: d.defaultFocusY,
                          })
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                          settings.dofPreset === d.id
                            ? 'bg-[#0ea5e9] text-[#08121e] border-[#7dd3fc]'
                            : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {d.labelAr}
                      </button>
                    ))}
                  </div>
                  {settings.dofPreset !== 'off' && (
                    <div className="flex items-center gap-3 text-[11px] text-stone-300">
                      <label className="flex items-center gap-1.5">
                        <span>الضبابية</span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={settings.dofStrength}
                          onChange={(e) => applySettings({ dofStrength: Number(e.target.value) })}
                          className="amman-slider w-20"
                        />
                        <span className="font-num text-white w-7">{settings.dofStrength}</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span>التركيز</span>
                        <input
                          type="range"
                          min={20}
                          max={80}
                          value={Math.round(settings.focusY * 100)}
                          onChange={(e) => applySettings({ focusY: Number(e.target.value) / 100 })}
                          className="amman-slider w-20"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Color Filters + Frame Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-stone-400 ml-1">الفلتر:</span>
                    {PHOTO_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => applySettings({ filter: f.id as PhotoFilterId })}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                          settings.filter === f.id
                            ? 'bg-white text-[#11141a] border-white'
                            : 'bg-[#1a202c] text-stone-200 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/30"
                          style={{ backgroundColor: f.swatch }}
                        />
                        <span>{f.labelAr}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {PHOTO_FRAMES.map((fr) => (
                      <button
                        key={fr.id}
                        type="button"
                        onClick={() => applySettings({ frame: fr.id })}
                        className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          settings.frame === fr.id
                            ? 'bg-[#e5a93c]/25 border-[#e5a93c] text-[#f8d483]'
                            : 'bg-[#1a202c] border-white/10 text-stone-300'
                        }`}
                      >
                        {fr.labelAr}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => applySettings({ showStamp: !settings.showStamp })}
                      className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                        settings.showStamp
                          ? 'bg-[#e5a93c]/25 border-[#e5a93c] text-[#f8d483]'
                          : 'bg-[#1a202c] border-white/10 text-stone-400'
                      }`}
                    >
                      الختم
                    </button>
                  </div>
                </div>

                {/* Fine Color Sliders */}
                <div className="grid grid-cols-3 gap-3 text-[11px] text-stone-300 pt-0.5">
                  <label className="flex items-center gap-2">
                    <SlidersHorizontal className="w-3 h-3 text-stone-400 hidden sm:inline shrink-0" />
                    <span className="whitespace-nowrap">الإضاءة</span>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      value={settings.exposure}
                      onChange={(e) => applySettings({ exposure: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap">التباين</span>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      value={settings.contrast}
                      onChange={(e) => applySettings({ contrast: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap">التشبع</span>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={settings.saturation}
                      onChange={(e) => applySettings({ saturation: Number(e.target.value) })}
                      className="amman-slider flex-1"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'stickers' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-nowrap overflow-x-auto items-center gap-2 pb-1">
                  {PHOTO_STICKERS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleAddSticker(s.id)}
                      aria-label={`إضافة ملصق ${s.labelAr}`}
                      className="shrink-0 p-1 rounded-lg bg-[#1a202c] hover:bg-[#252e40] border border-white/10 hover:border-[#e5a93c]/60 transition cursor-pointer"
                    >
                      <StickerVisual def={s} compact />
                    </button>
                  ))}
                </div>

                {selectedSticker ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10 text-[11px] text-stone-300">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-bold text-[#e5a93c]">
                        {getStickerDef(selectedSticker.defId)?.labelAr}
                      </span>
                      <label className="flex items-center gap-1.5">
                        <span>الحجم</span>
                        <input
                          type="range"
                          min={0.5}
                          max={2.0}
                          step={0.05}
                          value={selectedSticker.scale}
                          onChange={(e) => updateSelectedSticker({ scale: Number(e.target.value) })}
                          className="amman-slider w-20"
                        />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span>الدوران</span>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          step={1}
                          value={selectedSticker.rotation}
                          onChange={(e) => updateSelectedSticker({ rotation: Number(e.target.value) })}
                          className="amman-slider w-20"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => removeSticker(selectedSticker.uid)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                      {stickers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setStickers([]);
                            setSelectedStickerUid(null);
                          }}
                          className="px-2.5 py-1 rounded bg-[#1a202c] hover:bg-[#273145] border border-white/15 text-stone-300 font-bold cursor-pointer whitespace-nowrap"
                        >
                          مسح الكل
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-stone-400">
                    اختر ملصقاً لإضافته إلى المشهد، ثم اسحبه لتغيير موقعه أو انقر عليه لضبط الحجم والدوران.
                  </p>
                )}
              </div>
            )}

            {tab === 'gallery' && (
              <div>
                {gallery.length === 0 ? (
                  <p className="text-xs text-stone-400 py-2">
                    لا توجد صور ملتقطة في هذه الجلسة بعد. اضغط «التقاط الصورة» لحفظ لقطتك الأولى.
                  </p>
                ) : (
                  <div className="flex flex-nowrap overflow-x-auto gap-2.5 pb-1">
                    {gallery.map((photo) => (
                      <div
                        key={photo.id}
                        className="shrink-0 w-36 rounded-lg overflow-hidden bg-[#1a202c] border border-white/15 flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(photo)}
                          className="block w-full h-20 overflow-hidden cursor-pointer"
                          aria-label={`معاينة صورة ${photo.landmarkAr}`}
                        >
                          <img
                            src={photo.dataUrl}
                            alt={`لقطة ${photo.landmarkAr}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="px-2 py-1 flex items-center justify-between gap-1 text-[10px]">
                          <span className="truncate text-stone-200 font-bold">{photo.landmarkAr}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDownloadPhoto(photo)}
                              aria-label="تحميل الصورة"
                              className="p-1 text-[#e5a93c] hover:text-white cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setGallery((prev) => prev.filter((p) => p.id !== photo.id))}
                              aria-label="حذف الصورة"
                              className="p-1 text-stone-400 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Captured Screenshot Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة الصورة الملتقطة"
        >
          <div className="w-[min(780px,95vw)] rounded-xl bg-[#11151e] border border-white/20 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                <span>عمّان {previewPhoto.era}</span>
                <span aria-hidden="true" className="text-stone-500">·</span>
                <span className="text-[#e5a93c]">{previewPhoto.landmarkAr}</span>
                <span aria-hidden="true" className="text-stone-500">·</span>
                <span className="text-stone-300">{previewPhoto.filterLabelAr}</span>
                <span aria-hidden="true" className="text-stone-500 hidden sm:inline">·</span>
                <span className="font-num text-stone-400 hidden sm:inline">{previewPhoto.timestamp}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 rounded-lg hover:bg-white/10 text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#090c12] p-3 flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={previewPhoto.dataUrl}
                alt={`صورة عمّان ${previewPhoto.era} - ${previewPhoto.landmarkAr}`}
                className="max-w-full max-h-[64vh] rounded-lg object-contain shadow-xl"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="px-4 py-2 rounded-lg bg-[#1a202c] hover:bg-[#273145] border border-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                متابعة التصوير
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPhoto(previewPhoto)}
                data-testid="photo-download-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e5a93c] hover:bg-[#f2bb52] text-[#11141a] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>تحميل الصورة (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

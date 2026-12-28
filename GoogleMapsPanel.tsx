import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, Eye, Layers, MapPin, Navigation, Search, X } from 'lucide-react';
import { LANDMARKS } from '../game/landmarks';

// General city center used solely as the initial viewport framing for Amman.
// All specific landmark pins, place names, addresses, and Street View positions come live from Google Maps Platform APIs.
const AMMAN_VIEWPORT_CENTER: google.maps.LatLngLiteral = { lat: 31.9539, lng: 35.9106 };

type MapLayerId = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';

interface ResolvedPlaceInfo {
  id: string;
  title: string;
  address?: string;
  location: google.maps.LatLngLiteral;
  viewport?: google.maps.LatLngBoundsLiteral | google.maps.LatLngBounds | null;
  landmarkId?: string;
}

interface GoogleMapsPanelProps {
  open: boolean;
  onClose: () => void;
  activeLandmarkId: string | null;
  onTeleport3D: (landmarkId: string) => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError/i.test(msg);
}

/** Handles smooth pan/fit inside the GoogleMap instance when active place changes. */
const MapCameraController: React.FC<{
  target: ResolvedPlaceInfo | null;
}> = ({ target }) => {
  const map = useMap();
  const lastTargetKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || !target) return;
    const key = `${target.id}:${target.location.lat.toFixed(5)},${target.location.lng.toFixed(5)}`;
    if (lastTargetKeyRef.current === key) return;
    lastTargetKeyRef.current = key;
    if (target.viewport) {
      map.fitBounds(target.viewport, 48);
    } else {
      map.panTo(target.location);
      map.setZoom(16);
    }
  }, [map, target]);

  return null;
};

/** Renders an AdvancedMarker with anchored InfoWindow for the active live Google Place. */
const ActivePlaceMarker: React.FC<{
  place: ResolvedPlaceInfo;
  onOpenStreetView: () => void;
  onTeleport3D?: () => void;
}> = ({ place, onOpenStreetView, onTeleport3D }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    setInfoOpen(true);
  }, [place.id]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.title}
        onClick={() => setInfoOpen(true)}
      >
        <Pin background="#e5a93c" borderColor="#11141a" glyphColor="#11141a" scale={1.15} />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={250} onCloseClick={() => setInfoOpen(false)}>
          <div className="text-right text-[#11141a] p-0.5" dir="rtl">
            <div className="font-bold text-sm leading-snug">{place.title}</div>
            {place.address && <div className="text-xs text-stone-600 mt-0.5">{place.address}</div>}
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button
                type="button"
                onClick={onOpenStreetView}
                className="px-2 py-1 rounded bg-[#11141a] text-white text-[11px] font-bold cursor-pointer"
              >
                Street View
              </button>
              {onTeleport3D && (
                <button
                  type="button"
                  onClick={onTeleport3D}
                  className="px-2 py-1 rounded bg-[#e5a93c] text-[#11141a] text-[11px] font-bold cursor-pointer"
                >
                  الانتقال في 3D
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

/** Interactive 360-degree Google Street View viewer backed by StreetViewService availability check. */
const StreetViewFrame: React.FC<{
  location: google.maps.LatLngLiteral;
  title: string;
}> = ({ location, title }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const streetViewLib = useMapsLibrary('streetView');
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const lat = location.lat;
  const lng = location.lng;

  useEffect(() => {
    if (!streetViewLib || !containerRef.current) return;
    let cancelled = false;
    setStatus('loading');

    const service = new streetViewLib.StreetViewService();
    service
      .getPanorama({
        location: { lat, lng },
        radius: 180,
        preference: streetViewLib.StreetViewPreference.NEAREST,
      })
      .then((res) => {
        if (cancelled || !containerRef.current) return;
        const panoLoc = res.data?.location?.latLng;
        if (!panoLoc) {
          setStatus('unavailable');
          return;
        }
        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(containerRef.current, {
            position: panoLoc,
            pov: { heading: 90, pitch: 4 },
            zoom: 1,
            addressControl: true,
            linksControl: true,
            panControl: true,
            fullscreenControl: false,
            motionTracking: false,
          });
        } else {
          panoramaRef.current.setPosition(panoLoc);
          panoramaRef.current.setVisible(true);
        }
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setStatus('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [streetViewLib, lat, lng]);

  return (
    <div className="relative w-full h-full min-h-[280px] bg-[#0b0e15] rounded-lg overflow-hidden">
      <div ref={containerRef} className="w-full h-full min-h-[280px]" />
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0e15]/90 text-stone-200 text-xs font-bold">
          جارٍ تحميل معاينة Street View لـ «{title}»...
        </div>
      )}
      {status === 'unavailable' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0e15] px-5 text-center">
          <Eye className="w-7 h-7 text-stone-500 mb-2" />
          <div className="text-sm font-bold text-stone-200">لا تتوفر تغطية Street View في هذه النقطة الدقيقة</div>
          <p className="text-xs text-stone-400 mt-1 leading-relaxed">
            جرّب العودة إلى عرض القمر الصناعي أو اختيار معلم آخر على طريق رئيسي مثل جسر عبدون أو وسط البلد.
          </p>
        </div>
      )}
    </div>
  );
};

/** Debounced Places API (New) autocomplete + live Amman landmark lookup. */
const MapsPanelContent: React.FC<{
  activeLandmarkId: string | null;
  onTeleport3D: (landmarkId: string) => void;
  onClose: () => void;
}> = ({ activeLandmarkId, onTeleport3D, onClose }) => {
  const placesLib = useMapsLibrary('places');

  const [layer, setLayer] = useState<MapLayerId>('hybrid');
  const [viewMode, setViewMode] = useState<'map' | 'streetview'>('map');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [activePlace, setActivePlace] = useState<ResolvedPlaceInfo | null>(null);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>(activeLandmarkId);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastSearchKeyRef = useRef<string | null>(null);
  const lastLandmarkFetchKeyRef = useRef<string | null>(null);
  const placeCacheRef = useRef<Record<string, ResolvedPlaceInfo>>({});

  const resolveLandmarkLive = useCallback(
    async (lmId: string) => {
      const lm = LANDMARKS.find((item) => item.id === lmId);
      if (!lm || !placesLib) return;
      setSelectedLandmarkId(lmId);
      setLookupError(null);

      const cached = placeCacheRef.current[lmId];
      if (cached) {
        setActivePlace(cached);
        return;
      }

      setLookupLoading(true);
      try {
        const res = await placesLib.Place.searchByText({
          textQuery: `${lm.nameAr} عمان الأردن`,
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
          language: 'ar',
          region: 'JO',
          maxResultCount: 1,
        });
        const first = res.places?.[0];
        const loc = first?.location;
        if (!first || !loc) {
          setLookupError(`لم يتم العثور على نتيجة حية لـ «${lm.shortAr}».`);
          return;
        }
        const resolved: ResolvedPlaceInfo = {
          id: lmId,
          title: first.displayName || lm.nameAr,
          address: first.formattedAddress || undefined,
          location: { lat: loc.lat(), lng: loc.lng() },
          viewport: first.viewport || null,
          landmarkId: lmId,
        };
        placeCacheRef.current[lmId] = resolved;
        setActivePlace(resolved);
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setLookupError('تعذّر تحميل بيانات الموقع من Google Maps.');
      } finally {
        setLookupLoading(false);
      }
    },
    [placesLib]
  );

  // Sync to nearest landmark when panel opens or active landmark changes
  useEffect(() => {
    if (!placesLib || !activeLandmarkId) return;
    if (lastLandmarkFetchKeyRef.current === activeLandmarkId) return;
    lastLandmarkFetchKeyRef.current = activeLandmarkId;
    void resolveLandmarkLive(activeLandmarkId);
  }, [placesLib, activeLandmarkId, resolveLandmarkLive]);

  // Debounced Places API (New) AutocompleteSuggestion request with session token reuse
  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      lastSearchKeyRef.current = null;
      setSuggestions([]);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const reqKey = `${trimmed}::${retryTick}`;
    if (lastSearchKeyRef.current === reqKey) return;

    let cancelled = false;
    let completed = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastSearchKeyRef.current = reqKey;

      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      setSearchLoading(true);
      setSearchError(null);

      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        language: 'ar',
        region: 'JO',
        locationBias: { center: AMMAN_VIEWPORT_CENTER, radius: 25000 },
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setSearchLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setSuggestions([]);
          setSearchLoading(false);
          setSearchError('تعذّر البحث عن الأماكن حالياً.');
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (!completed && lastSearchKeyRef.current === reqKey) {
        lastSearchKeyRef.current = null;
      }
    };
  }, [placesLib, query, retryTick]);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const pred = suggestion.placePrediction;
    if (!pred) return;
    const place = pred.toPlace();
    setSearchLoading(true);
    setSearchError(null);
    try {
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      const loc = place.location;
      if (loc) {
        const resolved: ResolvedPlaceInfo = {
          id: pred.placeId || pred.text.text,
          title: place.displayName || pred.text.text,
          address: place.formattedAddress || undefined,
          location: { lat: loc.lat(), lng: loc.lng() },
          viewport: place.viewport || null,
        };
        setActivePlace(resolved);
        setSelectedLandmarkId(null);
        setViewMode('map');
      }
      setQuery('');
      setSuggestions([]);
      sessionTokenRef.current = null;
      lastSearchKeyRef.current = null;
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setSearchError('تعذّر جلب تفاصيل المكان المختار.');
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <aside
      dir="rtl"
      data-testid="google-maps-panel"
      className="fixed top-[62px] bottom-3 right-3 sm:top-[64px] sm:bottom-[178px] sm:right-4 z-30 w-[min(450px,calc(100vw-24px))] flex flex-col rounded-2xl bg-[#10141e]/96 border border-[#e5a93c]/40 shadow-2xl overflow-hidden pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-[#0d1119]">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[#e5a93c] shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white truncate">خريطة عمّان الحقيقية</div>
            <div className="text-[10px] text-stone-400 truncate">
              قارن الشوارع والجسور مع Google Maps و Street View
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق خريطة Google"
          data-testid="close-gmaps-btn"
          className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/16 text-stone-200 inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Places API (New) Autocomplete Search */}
      <div className="relative px-3 pt-2.5 pb-2 border-b border-white/10">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن مكان أو شارع حقيقي في عمّان..."
            className="w-full pr-8 pl-3 py-1.5 rounded-lg bg-[#090c12] border border-white/15 text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-[#e5a93c]"
          />
        </div>
        {searchLoading && <div className="text-[10px] text-stone-400 mt-1">جارٍ البحث...</div>}
        {searchError && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 mt-1">
            <span>{searchError}</span>
            <button
              type="button"
              onClick={() => {
                lastSearchKeyRef.current = null;
                setRetryTick((c) => c + 1);
              }}
              className="underline font-bold cursor-pointer"
            >
              إعادة
            </button>
          </div>
        )}
        {suggestions.length > 0 && (
          <ul className="absolute left-3 right-3 top-[46px] z-20 max-h-48 overflow-y-auto rounded-lg bg-[#141926] border border-white/15 shadow-xl divide-y divide-white/8">
            {suggestions.map((s) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return (
                <li key={pred.placeId || pred.text.text}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(s)}
                    className="w-full text-right px-3 py-2 hover:bg-[#e5a93c]/20 text-xs text-stone-100 cursor-pointer flex items-center gap-2"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
                    <span className="truncate">{pred.text.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Mode & Layer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 border-b border-white/10 bg-[#121622]">
        <div className="flex items-center gap-1" role="group" aria-label="وضع العرض">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
              viewMode === 'map'
                ? 'bg-[#e5a93c] text-[#11141a]'
                : 'bg-white/6 text-stone-300 hover:bg-white/12'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>الخريطة</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('streetview')}
            data-testid="gmaps-streetview-btn"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
              viewMode === 'streetview'
                ? 'bg-[#e5a93c] text-[#11141a]'
                : 'bg-white/6 text-stone-300 hover:bg-white/12'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Street View</span>
          </button>
        </div>

        {viewMode === 'map' && (
          <div className="flex items-center gap-1" role="group" aria-label="نوع الخريطة">
            {(
              [
                { id: 'hybrid', label: 'هجين' },
                { id: 'satellite', label: 'قمر صناعي' },
                { id: 'roadmap', label: 'طرق' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLayer(opt.id)}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  layer === opt.id
                    ? 'bg-white text-[#11141a]'
                    : 'bg-white/6 text-stone-300 hover:bg-white/12'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map / Street View Viewport */}
      <div className="flex-1 min-h-[260px] p-2.5 flex flex-col gap-2">
        {lookupLoading && (
          <div className="text-[11px] text-[#f6cf7c] px-1">جارٍ مطابقة المعلم على الخريطة الحقيقية...</div>
        )}
        {lookupError && <div className="text-[11px] text-amber-300 px-1">{lookupError}</div>}

        <div className="flex-1 min-h-[260px] rounded-xl overflow-hidden border border-white/15 relative">
          {viewMode === 'map' ? (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={AMMAN_VIEWPORT_CENTER}
              defaultZoom={12}
              mapTypeId={layer}
              gestureHandling="greedy"
              disableDefaultUI={false}
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <MapCameraController target={activePlace} />
              {activePlace && (
                <ActivePlaceMarker
                  place={activePlace}
                  onOpenStreetView={() => setViewMode('streetview')}
                  onTeleport3D={
                    activePlace.landmarkId
                      ? () => onTeleport3D(activePlace.landmarkId!)
                      : undefined
                  }
                />
              )}
            </GoogleMap>
          ) : (
            <StreetViewFrame
              location={activePlace?.location ?? AMMAN_VIEWPORT_CENTER}
              title={activePlace?.title ?? 'عمّان'}
            />
          )}
        </div>

        {/* Active place quick summary & jump to 3D */}
        {activePlace && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#161c2a] border border-white/10">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{activePlace.title}</div>
              {activePlace.address && (
                <div className="text-[10px] text-stone-400 truncate">{activePlace.address}</div>
              )}
            </div>
            {activePlace.landmarkId && (
              <button
                type="button"
                onClick={() => onTeleport3D(activePlace.landmarkId!)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#e5a93c] text-[#11141a] text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Navigation className="w-3 h-3" />
                <span>انتقل 3D</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Synced Amman Landmarks Quick Strip */}
      <div className="px-3 pb-3 pt-1 border-t border-white/10 bg-[#0d1119]">
        <div className="text-[10px] font-semibold text-stone-400 mb-1.5">
          مقارنة سريعة للمعالم (ينتقل في المحاكي وعلى Google Maps):
        </div>
        <div className="flex flex-nowrap overflow-x-auto items-center gap-1.5 pb-1">
          {LANDMARKS.map((lm) => {
            const active = selectedLandmarkId === lm.id;
            return (
              <button
                key={lm.id}
                type="button"
                onClick={() => {
                  onTeleport3D(lm.id);
                  void resolveLandmarkLive(lm.id);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#e5a93c] border-[#e5a93c] text-[#11141a]'
                    : 'bg-[#1a202c] border-white/12 text-stone-200 hover:border-[#e5a93c]/60'
                }`}
              >
                {lm.shortAr}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

export const GoogleMapsPanel: React.FC<GoogleMapsPanelProps> = ({
  open,
  onClose,
  activeLandmarkId,
  onTeleport3D,
}) => {
  if (!open) return null;
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <aside
        dir="rtl"
        className="fixed top-[62px] right-4 z-30 w-[min(360px,calc(100vw-24px))] rounded-xl bg-[#11151e]/96 border border-amber-400/40 p-4 shadow-2xl pointer-events-auto"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-sm font-bold text-amber-300">Google Maps غير مفعّل</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-stone-300 leading-relaxed">
          لم يتم العثور على مفتاح Google Maps في إعدادات التطبيق حالياً.
        </p>
      </aside>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="ar" region="JO">
      <MapsPanelContent
        activeLandmarkId={activeLandmarkId}
        onTeleport3D={onTeleport3D}
        onClose={onClose}
      />
    </APIProvider>
  );
};

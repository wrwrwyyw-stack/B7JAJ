import React from 'react';
import { Car, Glasses, Plane, PersonStanding, Ship } from 'lucide-react';
import { VehicleMode } from '../game/types';

interface TitleScreenProps {
  onStart: (vehicle: VehicleMode) => void;
  onEnterVr: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, onEnterVr }) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10">
      {/* Subtle top-down scrim for legible typography over sunlit sky without blocking the 3D skyline */}
      <div
        className="absolute inset-x-0 top-0 h-[44%] pointer-events-none"
        style={{ background: 'linear-gradient(180deg, rgba(10,14,22,0.72) 0%, rgba(10,14,22,0.28) 65%, rgba(10,14,22,0) 100%)' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[28%] pointer-events-none"
        style={{ background: 'linear-gradient(0deg, rgba(10,14,22,0.82) 0%, rgba(10,14,22,0.32) 60%, rgba(10,14,22,0) 100%)' }}
      />

      {/* Upper negative-space title lockup */}
      <div className="relative z-10 flex flex-col items-start max-w-xl">
        {/* Custom Amman skyline SVG emblem (Rotana bow, Abdoun pylon, Roman Theater arc, Mosque dome, Citadel columns) */}
        <svg
          viewBox="0 0 220 48"
          className="w-44 sm:w-56 h-auto mb-3 drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
          aria-hidden="true"
        >
          {/* Baseline */}
          <line x1="2" y1="45" x2="218" y2="45" stroke="#e5a93c" strokeWidth="2" strokeLinecap="round" />
          {/* Rotana Tower */}
          <path d="M22 44 C20 26 21 12 27 4 C33 12 34 26 32 44 Z" fill="#f5f3ef" />
          <line x1="27" y1="6" x2="27" y2="44" stroke="#0e1117" strokeWidth="1" />
          {/* Boulevard mid-rise */}
          <rect x="38" y="28" width="14" height="16" fill="#e6dcc9" />
          <rect x="55" y="24" width="12" height="20" fill="#d8ccb6" />
          {/* Abdoun Bridge Y-pylon */}
          <path d="M84 44 L91 26 L98 44 M91 26 L91 11" stroke="#f5f3ef" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M74 39 L91 14 L108 39" stroke="#e5a93c" strokeWidth="1" fill="none" opacity="0.85" />
          {/* King Abdullah I Mosque blue dome */}
          <path d="M120 44 L120 34 A11 11 0 0 1 142 34 L142 44 Z" fill="#2b7de9" />
          <rect x="115" y="20" width="2.8" height="24" fill="#f5f3ef" />
          <rect x="144" y="20" width="2.8" height="24" fill="#f5f3ef" />
          {/* Roman Theater tiers */}
          <path d="M158 44 A14 12 0 0 1 186 44 Z" fill="#e6dcc9" />
          <path d="M163 44 A9 7.5 0 0 1 181 44" stroke="#0e1117" strokeWidth="1.2" fill="none" />
          {/* Citadel columns */}
          <rect x="196" y="24" width="2.5" height="20" fill="#f5f3ef" />
          <rect x="202" y="24" width="2.5" height="20" fill="#f5f3ef" />
          <rect x="208" y="24" width="2.5" height="20" fill="#f5f3ef" />
          <rect x="194" y="21.5" width="19" height="2.6" fill="#e5a93c" />
        </svg>

        <h1 className="text-5xl sm:text-7xl font-black tracking-tight text-white hud-text-shadow leading-none">
          عالم عمّان <span className="text-[#e5a93c] font-num">3D</span>
        </h1>
        <p className="mt-2.5 text-base sm:text-lg font-semibold text-stone-200 hud-text-shadow">
          عالم مفتوح · جزيرة بيرك · الحي الياباني · السواحل والمترو
        </p>

        {/* <= 3 focused menu actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3 pointer-events-auto">
          <button type="button" onClick={() => onStart('foot')}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#141923]/90 border border-white/20 text-white font-bold shadow-lg">
            <PersonStanding className="w-5 h-5 text-[#e5a93c]" /> استكشف مشياً
          </button>
          <button type="button" onClick={() => onStart('boat')}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#141923]/90 border border-white/20 text-white font-bold shadow-lg">
            <Ship className="w-5 h-5 text-[#6cb6ff]" /> ابدأ بالقارب
          </button>
          <button
            type="button"
            data-start="true"
            onClick={() => onStart('car')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#e5a93c] hover:bg-[#f0b951] active:scale-[0.98] text-[#11141a] font-extrabold text-base sm:text-lg shadow-xl transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Car className="w-5 h-5" />
            <span>ابدأ الاستكشاف</span>
          </button>

          <button
            type="button"
            onClick={() => onStart('plane')}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#141923]/90 hover:bg-[#1e2636] border border-white/20 text-white font-bold text-sm sm:text-base shadow-lg transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plane className="w-4 h-4 text-[#e5a93c]" />
            <span>اقلع بالطائرة</span>
          </button>

          <button
            type="button"
            onClick={onEnterVr}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#141923]/90 hover:bg-[#1e2636] border border-white/20 text-white font-bold text-sm sm:text-base shadow-lg transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Glasses className="w-4 h-4 text-[#6cb6ff]" />
            <span>وضع VR</span>
          </button>
        </div>
      </div>

      {/* Single flat borderless bottom control hint */}
      <div className="relative z-10 text-center text-xs sm:text-sm font-medium text-stone-200/90 hud-text-shadow">
        WASD حركة · Shift ركض / تسريع · Space قفز · E مترو · J تنانين · V تبديل · C كاميرا · Esc إيقاف
      </div>
    </div>
  );
};

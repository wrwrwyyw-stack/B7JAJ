import React from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';
import { LANDMARKS } from '../game/landmarks';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({ hud, onResume, onRestart, onTitle }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#090c12]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#131822] border border-white/15 p-6 shadow-2xl text-right">
        <h2 id="pause-heading" className="text-2xl font-extrabold text-white">
          اللعبة متوقفة مؤقتاً
        </h2>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center">
          <div>
            <div className="font-num text-xl font-bold text-[#e5a93c]">
              {hud.discoveredIds.length}/{LANDMARKS.length}
            </div>
            <div className="text-xs text-stone-400 mt-0.5">المعالم</div>
          </div>
          <div>
            <div className="font-num text-xl font-bold text-white">{hud.distanceKm.toFixed(1)}</div>
            <div className="text-xs text-stone-400 mt-0.5">كم مقطوعة</div>
          </div>
          <div>
            <div className="font-num text-xl font-bold text-stone-100">{hud.fps}</div>
            <div className="text-xs text-stone-400 mt-0.5">إطار/ثانية</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#e5a93c] hover:bg-[#f0b951] text-[#11141a] font-extrabold text-sm transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>متابعة اللعب</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1d2432] hover:bg-[#263042] text-white font-bold text-sm transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة التشغيل</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-transparent hover:bg-white/5 border border-white/15 text-stone-300 font-semibold text-sm transition cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>القائمة الرئيسية</span>
          </button>
        </div>
      </div>
    </div>
  );
};

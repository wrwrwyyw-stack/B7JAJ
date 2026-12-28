import React, { useEffect, useRef, useState } from 'react';
import { LANDMARKS } from '../game/landmarks';
import { METRO_LOOP_POINTS, METRO_STATIONS } from '../game/metro';
import { EXPANSION_SITES as S, UNDERGROUND } from '../game/expansionData';
import { FUEL_STATIONS } from '../game/fuel';
import {
  getRiverCenterZ,
  HIGHWAY_X_EAST,
  HIGHWAY_X_WEST,
  HIGHWAY_Z_NORTH,
  HIGHWAY_Z_SOUTH,
  RADIAL_EAST_END,
  RADIAL_NORTH_END,
  RADIAL_SOUTH_END,
  RADIAL_WEST_END,
  ROAD_X_ABDOUN,
  ROAD_X_EAST,
  ROAD_X_FAR_EAST,
  ROAD_X_FAR_WEST,
  ROAD_X_WEST,
  ROAD_Z_FAR_NORTH,
  ROAD_Z_FAR_SOUTH,
  ROAD_Z_NORTH_AVE,
  ROAD_Z_NORTH_CORNICHE,
  ROAD_Z_SOUTH_AVE,
  ROAD_Z_SOUTH_CORNICHE,
  RUNWAY_X_END,
  RUNWAY_X_START,
  RUNWAY_Z,
  SUBURB_DISTRICTS,
} from '../game/terrain';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  headingDeg: number;
  discoveredIds: string[];
  era?: '2026' | '2040';
  onTeleport?: (id: string) => void;
}

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  headingDeg,
  discoveredIds,
  era = '2040',
  onTeleport,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expanded,setExpanded]=useState(false);
  const size=expanded ? 440 : 148;
  const scale=size/(expanded ? 7000 : 620);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const toX = (wx: number) => half + (wx - (expanded ? 0 : playerX)) * scale;
    const toY = (wz: number) => half + (wz - (expanded ? 0 : playerZ)) * scale;

    ctx.clearRect(0, 0, size, size);

    // Rich terrain base gradient representing green basin + surrounding mountains
    ctx.fillStyle = '#1b2621';
    ctx.fillRect(0, 0, size, size);

    const basin = ctx.createRadialGradient(half, half, 12, half, half, size * 0.56);
    basin.addColorStop(0, '#26382c');
    basin.addColorStop(0.68, '#1e2b25');
    basin.addColorStop(1, '#312f28');
    ctx.fillStyle = basin;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle='#24566a';
    ctx.fillRect(0,0,toX(-1800),size);
    ctx.fillRect(toX(1800),0,size-toX(1800),size);
    ctx.beginPath();
    ctx.arc(toX(S.berk.x),toY(S.berk.z),350*scale,0,Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toX(S.berk.x),toY(S.berk.z),155*scale,0,Math.PI*2);
    ctx.fillStyle='#d9e7eb'; ctx.fill();

    // Snow-capped river source mountain indicator on the far West edge!
    ctx.beginPath();
    ctx.arc(toX(-980), toY(getRiverCenterZ(-980)), 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(235, 245, 255, 0.85)';
    ctx.fill();

    // Artificial Amman River flowing east across the enlarged valley
    ctx.strokeStyle = '#1ea1cc';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let wx = -1010; wx <= 1010; wx += 28) {
      const mx = toX(wx);
      const my = toY(getRiverCenterZ(wx));
      if (wx === -1010) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();

    // Suburb footprints (muted olive/teal pads beneath road lines)
    SUBURB_DISTRICTS.forEach((s) => {
      ctx.fillStyle =
        s.theme === 'solar'
          ? 'rgba(56, 189, 248, 0.22)'
          : s.theme === 'commercial'
            ? 'rgba(245, 185, 66, 0.22)'
            : 'rgba(134, 197, 134, 0.22)';
      ctx.fillRect(
        toX(s.cx - s.halfW),
        toY(s.cz - s.halfD),
        s.halfW * 2 * scale,
        s.halfD * 2 * scale
      );
    });

    const hLine = (x1: number, x2: number, z: number, lw = 1.4) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(toX(x1), toY(z));
      ctx.lineTo(toX(x2), toY(z));
      ctx.stroke();
    };
    const vLine = (x: number, z1: number, z2: number, lw = 1.4) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(toX(x), toY(z1));
      ctx.lineTo(toX(x), toY(z2));
      ctx.stroke();
    };

    // Grand Amman Ring Highway & 4 Radial Expressways (highlighted golden-amber!)
    ctx.strokeStyle = 'rgba(245, 198, 92, 0.78)';
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, HIGHWAY_Z_NORTH, 2.2);
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, HIGHWAY_Z_SOUTH, 2.2);
    vLine(HIGHWAY_X_WEST, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 2.2);
    vLine(HIGHWAY_X_EAST, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 2.2);
    hLine(RADIAL_WEST_END, HIGHWAY_X_WEST, ROAD_Z_NORTH_CORNICHE, 1.8);
    hLine(HIGHWAY_X_EAST, RADIAL_EAST_END, ROAD_Z_NORTH_CORNICHE, 1.8);
    vLine(ROAD_X_ABDOUN, RADIAL_NORTH_END, HIGHWAY_Z_NORTH, 1.8);
    vLine(ROAD_X_EAST, HIGHWAY_Z_SOUTH, RADIAL_SOUTH_END, 1.8);

    // Inner Amman 5x6 Connected Road Grid & Connectors
    ctx.strokeStyle = 'rgba(225, 218, 204, 0.62)';
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, ROAD_Z_NORTH_CORNICHE, 1.6);
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, ROAD_Z_SOUTH_CORNICHE, 1.6);
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, ROAD_Z_NORTH_AVE, 1.1);
    hLine(HIGHWAY_X_WEST, HIGHWAY_X_EAST, ROAD_Z_SOUTH_AVE, 1.1);
    hLine(ROAD_X_FAR_WEST, ROAD_X_FAR_EAST, ROAD_Z_FAR_NORTH, 1.0);
    hLine(ROAD_X_FAR_WEST, ROAD_X_FAR_EAST, ROAD_Z_FAR_SOUTH, 1.0);
    vLine(ROAD_X_FAR_WEST, HIGHWAY_Z_NORTH, ROAD_Z_NORTH_CORNICHE, 1.0);
    vLine(ROAD_X_FAR_WEST, ROAD_Z_SOUTH_CORNICHE, HIGHWAY_Z_SOUTH, 1.0);
    vLine(ROAD_X_WEST, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 1.1);
    vLine(ROAD_X_ABDOUN, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 1.8);
    vLine(ROAD_X_EAST, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 1.1);
    vLine(ROAD_X_FAR_EAST, HIGHWAY_Z_NORTH, HIGHWAY_Z_SOUTH, 1.1);

    // Suburb connectors to Ring Highway
    SUBURB_DISTRICTS.forEach((s) => {
      hLine(s.connector.x1, s.connector.x2, s.connector.z1, 1.0);
      vLine(s.connector.x1, s.connector.z1, s.connector.z2, 1.0);
    });

    // Amman Metro Elevated Loop & 5 Stations (Cyan rapid-transit line!)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    METRO_LOOP_POINTS.forEach(([mx, mz], idx) => {
      if (idx === 0) ctx.moveTo(toX(mx), toY(mz));
      else ctx.lineTo(toX(mx), toY(mz));
    });
    ctx.closePath();
    ctx.stroke();
    METRO_STATIONS.forEach((st) => {
      ctx.beginPath();
      ctx.arc(toX(st.x), toY(st.z), 2.1, 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // Amman 2040 elevated river monorail loop
    if (era === '2040') {
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.52)';
      ctx.lineWidth = 1.0;
      ctx.strokeRect(toX(-335), toY(-52), (240 - -335) * scale, (82 - -52) * scale);
    }

    // 390m Airport Runway
    ctx.strokeStyle = '#f8f9fa';
    hLine(RUNWAY_X_START, RUNWAY_X_END, RUNWAY_Z, 2.8);

    // Landmarks
    ctx.fillStyle='#49e3d0';
    ctx.beginPath(); ctx.arc(toX(UNDERGROUND.entranceX),toY(UNDERGROUND.entranceZ),expanded ? 6 : 3.5,0,Math.PI*2); ctx.fill();
    if(expanded) { ctx.font='bold 12px sans-serif'; ctx.textAlign='center'; ctx.fillText('مدخل المترو',toX(UNDERGROUND.entranceX),toY(UNDERGROUND.entranceZ)-9); }
    for(const station of FUEL_STATIONS) {
      ctx.fillStyle='#4ade80'; ctx.fillRect(toX(station.x)-3,toY(station.z)-3,6,6);
    }
    const discSet = new Set(discoveredIds);
    LANDMARKS.forEach((lm) => {
      if (era === '2026' && lm.id === 'sky_district_2040') return;
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      ctx.beginPath();
      ctx.arc(lx, ly, discSet.has(lm.id) ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = discSet.has(lm.id) ? '#f5b942' : 'rgba(245, 185, 66, 0.65)';
      ctx.fill();
      if(expanded && ['japan','berk','dexter','base','coastal_airport','harbor'].includes(lm.id)) {
        ctx.font='bold 11px sans-serif'; ctx.textAlign='center'; ctx.fillStyle='#ffffff';
        ctx.fillText(lm.shortAr,lx,ly-6);
      }
    });

    // Compass 'N' tick
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', half, 10);

    // Player heading chevron
    const px = Math.max(7, Math.min(size - 7, toX(playerX)));
    const py = Math.max(7, Math.min(size - 7, toY(playerZ)));
    const rad = (headingDeg * Math.PI) / 180;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-rad + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0e1117';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.4, 4.6);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.4, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, headingDeg, discoveredIds, era, expanded, size, scale]);

  return (
    <div className={expanded
      ? "fixed inset-0 m-auto z-50 w-[min(92vw,480px)] h-fit p-3 rounded-xl border border-white/25 bg-[#12161f] shadow-xl"
      : "w-[88px] h-[88px] sm:w-[148px] sm:h-[148px] rounded-xl overflow-hidden border border-white/25 bg-[#12161f] shadow-xl"}>
      {expanded && <div className="flex items-center justify-between text-white text-sm mb-2">
        <span>خريطة العالم · اختر معلماً للانتقال</span>
        <button onClick={() => setExpanded(false)} className="px-3 py-1 rounded bg-white/10">إغلاق</button>
      </div>}
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        onClick={(e)=>{
          if(!expanded) { setExpanded(true); return; }
          const rect=e.currentTarget.getBoundingClientRect();
          const x=((e.clientX-rect.left)/rect.width-0.5)*7000;
          const z=((e.clientY-rect.top)/rect.height-0.5)*7000;
          let best:typeof LANDMARKS[number]|undefined, dist=100;
          for(const lm of LANDMARKS) {
            const d=Math.hypot(lm.x-x,lm.z-z);
            if(d<dist) { best=lm; dist=d; }
          }
          if(best && onTeleport) { onTeleport(best.id); setExpanded(false); }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e)=>{if(e.key==='Enter' || e.key===' ') setExpanded(!expanded);}}
        className="block w-full h-full"
        aria-label="خريطة مدينة عمّان المصغرة"
      />
    </div>
  );
};

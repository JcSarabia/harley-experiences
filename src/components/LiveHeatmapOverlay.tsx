import React, { useEffect, useState } from 'react';
import { ArrowLeft, Flame, X } from 'lucide-react';
import { AnalyticsDeviceType, HeatmapClickPoint } from '../types';
import { drawHeatmapCanvas } from './AnalyticsHeatmapPanel';

interface LiveHeatmapOverlayProps {
  isOpen: boolean;
  points: HeatmapClickPoint[];
  initialDeviceFilter: 'all' | AnalyticsDeviceType;
  onBackToPanel: () => void;
  onCloseAll: () => void;
}

export const LiveHeatmapOverlay: React.FC<LiveHeatmapOverlayProps> = ({
  isOpen,
  points,
  initialDeviceFilter,
  onBackToPanel,
  onCloseAll,
}) => {
  const [deviceFilter, setDeviceFilter] = useState<'all' | AnalyticsDeviceType>(initialDeviceFilter);
  const [docDimensions, setDocDimensions] = useState({ width: 1280, height: 3600 });
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setDeviceFilter(initialDeviceFilter);
  }, [initialDeviceFilter]);

  useEffect(() => {
    if (!isOpen) return;

    const measure = () => {
      const docEl = document.documentElement;
      const w = Math.max(window.innerWidth, docEl.scrollWidth, 320);
      const h = Math.max(docEl.scrollHeight, document.body.scrollHeight, window.innerHeight);
      setDocDimensions({ width: w, height: h });
    };

    measure();
    window.addEventListener('resize', measure);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBackToPanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onBackToPanel]);

  const visiblePoints = React.useMemo(() => {
    if (deviceFilter === 'all') return points;
    return points.filter((p) => p.deviceType === deviceFilter);
  }, [points, deviceFilter]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    drawHeatmapCanvas(canvasRef.current, visiblePoints, 34);
  }, [isOpen, visiblePoints, docDimensions]);

  if (!isOpen) return null;

  const canvasWidth = Math.min(1440, docDimensions.width);
  const scaleRatio = canvasWidth / Math.max(1, docDimensions.width);
  const canvasHeight = Math.max(400, Math.min(2600, Math.round(docDimensions.height * scaleRatio)));

  return (
    <>
      {/* Full-document non-blocking thermal canvas */}
      <div
        aria-hidden="true"
        data-analytics-ignore="true"
        style={{ height: `${docDimensions.height}px` }}
        className="absolute inset-x-0 top-0 z-[65] pointer-events-none"
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          className="w-full h-full opacity-90"
        />
      </div>

      {/* Compact Floating Control Pill for Admin */}
      <div
        data-analytics-ignore="true"
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#141413]/95 text-[#FAF9F6] border border-white/15 px-3.5 py-2 shadow-2xl backdrop-blur-md max-w-[95vw]"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5B88B] whitespace-nowrap">
          <Flame className="w-3.5 h-3.5" />
          <span>Mapa de Calor en Vivo · {visiblePoints.length} clics</span>
        </span>

        <div className="inline-flex items-center p-0.5 rounded-full bg-white/10">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'desktop', label: 'PC' },
              { id: 'mobile', label: 'Móvil' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDeviceFilter(tab.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                deviceFilter === tab.id
                  ? 'bg-[#FDF7E5] text-[#141413]'
                  : 'text-[#FAF9F6]/80 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onBackToPanel}
          className="h-8 px-3 rounded-full bg-[#A8541D] hover:bg-[#8E4516] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al panel</span>
        </button>

        <button
          type="button"
          onClick={onCloseAll}
          aria-label="Cerrar mapa de calor"
          className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
};

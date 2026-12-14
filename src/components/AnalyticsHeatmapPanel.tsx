import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Eye,
  Flame,
  Globe2,
  Laptop,
  MapPin,
  Monitor,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  AnalyticsAudienceFilter,
  AnalyticsDeviceType,
  AnalyticsGeoPoint,
  AnalyticsSummaryPayload,
  HeatmapClickPoint,
} from '../types';

export interface OwnerIpTogglePayload {
  action: 'add' | 'remove';
  ipHash?: string;
  ipMasked?: string;
  label?: string;
  useCurrent?: boolean;
}

interface AnalyticsHeatmapPanelProps {
  mode: 'visits' | 'heatmap';
  audienceFilter: AnalyticsAudienceFilter;
  onChangeAudienceFilter: (next: AnalyticsAudienceFilter) => void;
  onToggleOwnerIp: (payload: OwnerIpTogglePayload) => Promise<void>;
  data: AnalyticsSummaryPayload | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onResetAnalytics: () => Promise<void>;
  onLaunchLiveHeatmap: (deviceFilter: 'all' | AnalyticsDeviceType, points: HeatmapClickPoint[]) => void;
}

interface ServiceBasePin {
  key: string;
  label: string;
  x: number;
  y: number;
  aliases: string[];
}

const SERVICE_BASE_PINS: ServiceBasePin[] = [
  { key: 'valencia', label: 'Valencia', x: 264, y: 154, aliases: ['valencia', 'comunidad valenciana'] },
  { key: 'alicante', label: 'Alicante', x: 256, y: 186, aliases: ['alicante', 'benidorm', 'alacant', 'elche', 'altea'] },
  { key: 'murcia', label: 'Murcia', x: 238, y: 202, aliases: ['murcia', 'cartagena'] },
  { key: 'albacete', label: 'Albacete', x: 218, y: 168, aliases: ['albacete', 'castilla-la mancha'] },
  { key: 'almeria', label: 'Almería', x: 209, y: 230, aliases: ['almeria', 'almería'] },
  { key: 'granada', label: 'Granada', x: 184, y: 222, aliases: ['granada', 'andalucía', 'andalucia'] },
];

const FALLBACK_CITY_COORDS: Array<{ aliases: string[]; lat: number; lon: number }> = [
  { aliases: ['madrid'], lat: 40.4168, lon: -3.7038 },
  { aliases: ['barcelona', 'cataluña', 'catalunya', 'catalonia'], lat: 41.3874, lon: 2.1686 },
  { aliases: ['valencia', 'comunidad valenciana'], lat: 39.4699, lon: -0.3763 },
  { aliases: ['alicante', 'benidorm', 'alacant', 'elche', 'altea'], lat: 38.3452, lon: -0.481 },
  { aliases: ['murcia', 'cartagena'], lat: 37.9922, lon: -1.1307 },
  { aliases: ['albacete'], lat: 38.9943, lon: -1.8585 },
  { aliases: ['almeria', 'almería'], lat: 36.834, lon: -2.4637 },
  { aliases: ['granada'], lat: 37.1773, lon: -3.5986 },
  { aliases: ['malaga', 'málaga', 'marbella'], lat: 36.7213, lon: -4.4214 },
  { aliases: ['sevilla', 'seville'], lat: 37.3891, lon: -5.9845 },
  { aliases: ['bilbao', 'pais vasco', 'país vasco'], lat: 43.263, lon: -2.935 },
  { aliases: ['zaragoza', 'aragon', 'aragón'], lat: 41.6488, lon: -0.8891 },
  { aliases: ['vigo', 'coruña', 'coruna', 'galicia', 'santiago'], lat: 42.8782, lon: -8.5448 },
  { aliases: ['palma', 'mallorca', 'ibiza', 'baleares', 'balearic'], lat: 39.5696, lon: 2.6502 },
  { aliases: ['tenerife', 'palmas', 'canarias'], lat: 28.1235, lon: -15.4363 },
];

const BLUEPRINT_SECTIONS = [
  { id: 'header', label: 'Cabecera y Menú', startPct: 0, endPct: 3.5 },
  { id: 'hero', label: 'Portada / Hero Principal', startPct: 3.5, endPct: 22 },
  { id: 'harley-883-iron', label: 'Motocicletas y Reseñas', startPct: 22, endPct: 50 },
  { id: 'escapadas', label: 'Escapadas y Hoteles', startPct: 50, endPct: 74 },
  { id: 'eventos', label: 'Eventos y Sesiones', startPct: 74, endPct: 90 },
  { id: 'colaboradores', label: 'Colaboradores Oficiales', startPct: 90, endPct: 96 },
  { id: 'footer', label: 'Pie de página y Legal', startPct: 96, endPct: 100 },
];

const clamp = (val: number, min: number, max: number): number => Math.max(min, Math.min(max, val));

const resolveCoords = (geo: AnalyticsGeoPoint): { lat: number; lon: number; isEstimated: boolean } | null => {
  if (typeof geo.lat === 'number' && typeof geo.lon === 'number' && Number.isFinite(geo.lat) && Number.isFinite(geo.lon)) {
    return { lat: geo.lat, lon: geo.lon, isEstimated: false };
  }
  const hay = `${geo.city} ${geo.region}`.toLowerCase();
  for (const fallback of FALLBACK_CITY_COORDS) {
    if (fallback.aliases.some((alias) => hay.includes(alias))) {
      return { lat: fallback.lat, lon: fallback.lon, isEstimated: true };
    }
  }
  return null;
};

const projectToSpainSvg = (lat: number, lon: number): { x: number; y: number; area: 'peninsula' | 'canarias' } | null => {
  // Canary Islands inset box (x: 20..88, y: 238..268)
  if (lat >= 27.2 && lat <= 29.8 && lon >= -18.7 && lon <= -13.0) {
    const x = 22 + ((lon - -18.5) / (-13.2 - -18.5)) * 62;
    const y = 240 + ((29.4 - lat) / (29.4 - 27.5)) * 24;
    return { x: clamp(x, 22, 84), y: clamp(y, 240, 265), area: 'canarias' };
  }
  // Iberian Peninsula + Balearic Islands
  if (lat >= 35.5 && lat <= 44.3 && lon >= -9.8 && lon <= 4.8) {
    const x = 54 + ((lon - -9.5) / (4.4 - -9.5)) * 296;
    const y = 26 + ((43.9 - lat) / (43.9 - 35.9)) * 230;
    return { x: clamp(x, 48, 365), y: clamp(y, 22, 262), area: 'peninsula' };
  }
  return null;
};

const projectToWorldSvg = (lat: number, lon: number): { x: number; y: number } => {
  const x = clamp(((lon + 180) / 360) * 400, 8, 392);
  const y = clamp(((85 - lat) / 145) * 210, 8, 202);
  return { x, y };
};

export const drawHeatmapCanvas = (
  canvas: HTMLCanvasElement,
  points: HeatmapClickPoint[],
  radiusPx: number
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (points.length === 0 || w === 0 || h === 0) return;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = w;
  alphaCanvas.height = h;
  const actx = alphaCanvas.getContext('2d');
  if (!actx) return;

  const perClickAlpha = points.length > 60 ? 0.22 : points.length > 15 ? 0.34 : 0.48;

  for (const pt of points) {
    const cx = (clamp(pt.xPct, 0, 100) / 100) * w;
    const cy = (clamp(pt.yPct, 0, 100) / 100) * h;
    const grad = actx.createRadialGradient(cx, cy, 0, cx, cy, radiusPx);
    grad.addColorStop(0, `rgba(0,0,0,${perClickAlpha})`);
    grad.addColorStop(0.45, `rgba(0,0,0,${perClickAlpha * 0.45})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    actx.fill();
  }

  const imgData = actx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0) continue;

    const t = alpha / 255;
    let r = 0;
    let g = 0;
    let b = 0;

    if (t < 0.25) {
      const k = t / 0.25;
      r = 30;
      g = Math.round(120 + 135 * k);
      b = 245;
    } else if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      r = Math.round(30 + 190 * k);
      g = 230;
      b = Math.round(245 * (1 - k));
    } else if (t < 0.78) {
      const k = (t - 0.5) / 0.28;
      r = Math.round(220 + 35 * k);
      g = Math.round(230 - 115 * k);
      b = 15;
    } else {
      const k = (t - 0.78) / 0.22;
      r = 245;
      g = Math.round(115 * (1 - k));
      b = Math.round(20 * (1 - k));
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = Math.min(225, Math.round(alpha * 0.92 + 28));
  }

  ctx.putImageData(imgData, 0, 0);
};

const formatDuration = (sec: number): string => {
  if (!sec || sec <= 0) return '0s';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
};

const formatGeoLocationLabel = (geo: { city: string; region: string; countryName: string }): string => {
  if (geo.city && geo.region && geo.city.toLowerCase() !== geo.region.toLowerCase()) {
    return `${geo.city}, ${geo.region} (${geo.countryName})`;
  }
  if (geo.city) return `${geo.city}, ${geo.countryName}`;
  if (geo.region && geo.region !== geo.countryName) return `${geo.region}, ${geo.countryName}`;
  return geo.countryName;
};

interface PlottedVisitorPin {
  id: string;
  x: number;
  y: number;
  geo: AnalyticsGeoPoint;
  lat: number;
  lon: number;
  isEstimated: boolean;
}

export const AnalyticsHeatmapPanel: React.FC<AnalyticsHeatmapPanelProps> = ({
  mode,
  audienceFilter,
  onChangeAudienceFilter,
  onToggleOwnerIp,
  data,
  loading,
  error,
  onRefresh,
  onResetAnalytics,
  onLaunchLiveHeatmap,
}) => {
  const [deviceFilter, setDeviceFilter] = useState<'all' | AnalyticsDeviceType>('all');
  const [mapScope, setMapScope] = useState<'spain' | 'world'>('spain');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [togglingIpHash, setTogglingIpHash] = useState<string | null>(null);
  const [showOwnerIpList, setShowOwnerIpList] = useState(false);
  const [selectedPin, setSelectedPin] = useState<PlottedVisitorPin | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredHeatmapPoints = useMemo(() => {
    const pts = data?.heatmapPoints || [];
    if (deviceFilter === 'all') return pts;
    return pts.filter((p) => p.deviceType === deviceFilter);
  }, [data?.heatmapPoints, deviceFilter]);

  const blueprintPoints = useMemo(
    () =>
      filteredHeatmapPoints.filter(
        (p) => p.sectionId !== 'modal-reserva' && p.sectionId !== 'reserva-guiada'
      ),
    [filteredHeatmapPoints]
  );

  const modalClicksCount = useMemo(
    () =>
      filteredHeatmapPoints.filter(
        (p) => p.sectionId === 'modal-reserva' || p.sectionId === 'reserva-guiada'
      ).length,
    [filteredHeatmapPoints]
  );

  useEffect(() => {
    if (mode !== 'heatmap') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawHeatmapCanvas(canvas, blueprintPoints, 26);
  }, [mode, blueprintPoints]);

  const { spainPins, worldPins, outsideSpainCount, localPreviewCount } = useMemo(() => {
    const geoList = data?.geoBreakdown || [];
    const nextSpainPins: PlottedVisitorPin[] = [];
    const nextWorldPins: PlottedVisitorPin[] = [];
    let outsideCount = 0;
    let previewCount = 0;

    geoList.forEach((geo, idx) => {
      if (geo.region === 'Conexión local / Preview' || geo.city === 'Vista previa local') {
        previewCount += geo.count;
        return;
      }

      const coords = resolveCoords(geo);
      if (!coords) {
        if (geo.countryCode !== 'ES') {
          outsideCount += geo.count;
        }
        return;
      }

      const worldPt = projectToWorldSvg(coords.lat, coords.lon);
      nextWorldPins.push({
        id: `world-${geo.countryCode}-${geo.city}-${idx}`,
        x: worldPt.x,
        y: worldPt.y,
        geo,
        lat: coords.lat,
        lon: coords.lon,
        isEstimated: coords.isEstimated,
      });

      const spainPt = projectToSpainSvg(coords.lat, coords.lon);
      if (spainPt) {
        nextSpainPins.push({
          id: `spain-${geo.countryCode}-${geo.city}-${idx}`,
          x: spainPt.x,
          y: spainPt.y,
          geo,
          lat: coords.lat,
          lon: coords.lon,
          isEstimated: coords.isEstimated,
        });
      } else {
        outsideCount += geo.count;
      }
    });

    return {
      spainPins: nextSpainPins,
      worldPins: nextWorldPins,
      outsideSpainCount: outsideCount,
      localPreviewCount: previewCount,
    };
  }, [data?.geoBreakdown]);

  const spainTotalVisits = useMemo(
    () =>
      (data?.geoBreakdown || [])
        .filter((g) => g.countryCode === 'ES' && g.region !== 'Conexión local / Preview')
        .reduce((sum, g) => sum + g.count, 0),
    [data?.geoBreakdown]
  );

  const internationalVisits = useMemo(
    () =>
      (data?.geoBreakdown || []).filter(
        (g) => g.countryCode !== 'ES' && g.region !== 'Conexión local / Preview'
      ),
    [data?.geoBreakdown]
  );

  const maxDailyVal = useMemo(() => {
    const series = data?.dailySeries || [];
    return Math.max(1, ...series.map((d) => d.visits));
  }, [data?.dailySeries]);

  const topDeviceLabel = useMemo(() => {
    const list = data?.deviceBreakdown || [];
    if (list.length === 0 || (data?.totalVisits || 0) === 0) return 'Sin datos';
    return `${list[0].label} (${list[0].pct}%)`;
  }, [data?.deviceBreakdown, data?.totalVisits]);

  if (loading && !data) {
    return (
      <div className="rounded-xl bg-white border border-black/10 p-10 text-center text-sm text-[#615D57]">
        Cargando estadísticas reales de visitas y mapa de calor...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
        <span>{error}</span>
        <button
          type="button"
          onClick={onRefresh}
          className="px-3.5 py-1.5 rounded-full bg-[#141413] text-[#FAF9F6] font-semibold"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetAnalytics();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  const handleToggleIp = async (key: string, payload: OwnerIpTogglePayload) => {
    setTogglingIpHash(key);
    try {
      await onToggleOwnerIp(payload);
    } finally {
      setTogglingIpHash(null);
    }
  };

  const audienceOptions: Array<{
    id: AnalyticsAudienceFilter;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'clients',
      label: 'Solo Clientes',
      count: data?.totalClientVisits ?? 0,
      icon: Users,
    },
    {
      id: 'all',
      label: 'Todos',
      count: data?.totalAllVisits ?? 0,
      icon: Globe2,
    },
    {
      id: 'owner',
      label: 'Mis entradas',
      count: data?.totalOwnerVisits ?? 0,
      icon: UserCheck,
    },
  ];

  const renderAudienceBar = () => (
    <div className="rounded-xl bg-white border border-black/10 p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#615D57]">Mostrar tráfico de:</span>
        <div
          className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-[#FAF9F6] border border-black/10"
          role="group"
          aria-label="Filtrar tráfico entre clientes y propietario"
        >
          {audienceOptions.map((opt) => {
            const Icon = opt.icon;
            const active = audienceFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAudienceFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#141413] text-[#FAF9F6]'
                    : 'text-[#615D57] hover:text-[#141413]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>
                  {opt.label} ({opt.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className="inline-flex items-center gap-1.5 text-[#615D57]"
          title="Internet y Render ven la IP pública de tu router, no tu IP privada Wi-Fi/LAN (192.168.x.x)"
        >
          <Laptop className="w-3.5 h-3.5 text-[#A8541D]" />
          <span>Tu IP pública:</span>
          <span className="font-mono tabular-nums font-semibold text-[#141413]">
            {data?.currentIpMasked || '—'}
          </span>
          <span>·</span>
          <span className={data?.currentIpIsOwner ? 'text-[#15803D] font-medium' : 'text-[#A8541D] font-medium'}>
            {data?.currentIpIsOwner ? 'Propietario (excluida de Clientes)' : 'Contando como Cliente'}
          </span>
        </span>

        <button
          type="button"
          disabled={togglingIpHash === 'current'}
          onClick={() =>
            handleToggleIp('current', {
              action: data?.currentIpIsOwner ? 'remove' : 'add',
              useCurrent: true,
              label: 'Tu equipo',
            })
          }
          className={`h-7 px-2.5 rounded-md border text-[11px] font-medium transition-colors disabled:opacity-50 ${
            data?.currentIpIsOwner
              ? 'bg-[#FAF9F6] hover:bg-[#FEF2F2] border-black/12 text-[#615D57] hover:text-[#B91C1C]'
              : 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#15803D]/30 text-[#15803D]'
          }`}
        >
          {togglingIpHash === 'current'
            ? 'Guardando...'
            : data?.currentIpIsOwner
              ? 'Contar como cliente'
              : 'Excluir esta IP (es mía)'}
        </button>

        {(data?.ownerIps?.length || 0) > 0 && (
          <button
            type="button"
            onClick={() => setShowOwnerIpList((v) => !v)}
            className="h-7 px-2.5 rounded-md bg-[#FAF9F6] hover:bg-[#F1EEE7] border border-black/10 text-[11px] font-medium text-[#141413]"
          >
            {showOwnerIpList
              ? 'Ocultar mis IPs'
              : `Mis IPs (${data?.ownerIps?.length ?? 0})`}
          </button>
        )}
      </div>
    </div>
  );

  const renderOwnerIpDrawer = () => {
    if (!showOwnerIpList || (data?.ownerIps?.length || 0) === 0) return null;
    return (
      <div className="rounded-xl bg-white border border-black/10 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#15803D]" />
            <h4 className="text-xs font-semibold text-[#141413]">
              Equipos e IPs identificadas como tuyas (Propietario)
            </h4>
          </div>
          <span className="text-[11px] text-[#615D57]">
            Se separan automáticamente al iniciar sesión en Gestión o marcarlas manualmente
          </span>
        </div>
        <div className="divide-y divide-black/6">
          {(data?.ownerIps || []).map((entry) => (
            <div
              key={entry.ipHash}
              className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2 text-[#141413]">
                <span className="font-mono tabular-nums font-semibold">{entry.ipMasked}</span>
                <span className="text-[#615D57]">· {entry.label}</span>
                <span className="text-[#78716C] font-mono tabular-nums text-[11px]">
                  · {new Date(entry.addedAt).toLocaleDateString('es-ES')}
                </span>
              </div>
              <button
                type="button"
                disabled={togglingIpHash === entry.ipHash}
                onClick={() =>
                  handleToggleIp(entry.ipHash, {
                    action: 'remove',
                    ipHash: entry.ipHash,
                  })
                }
                className="h-7 px-2.5 rounded-md bg-[#FAF9F6] hover:bg-[#FEF2F2] border border-black/10 text-[11px] text-[#615D57] hover:text-[#B91C1C]"
              >
                {togglingIpHash === entry.ipHash ? 'Quitando...' : 'Quitar de mis IPs'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (mode === 'visits') {
    const activePins = mapScope === 'spain' ? spainPins : worldPins;

    return (
      <div className="space-y-4">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#141413]">
              Mapa de Visitas y Procedencia Real
            </h3>
            <p className="text-xs text-[#615D57]">
              Ubicación real por IP pública · Diferenciación automática entre tus dispositivos y clientes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="h-9 px-3.5 rounded-full bg-white hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Actualizar</span>
            </button>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="h-9 px-3.5 rounded-full bg-white hover:bg-[#FEF2F2] border border-black/12 text-xs font-medium text-[#615D57] hover:text-[#B91C1C] inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reiniciar</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleConfirmReset}
                  className="h-9 px-3.5 rounded-full bg-[#B91C1C] text-white text-xs font-semibold"
                >
                  {resetting ? 'Borrando...' : 'Confirmar borrado'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-9 px-3 rounded-full bg-white border border-black/12 text-xs text-[#615D57]"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Audience Filter & IP Ownership Bar */}
        {renderAudienceBar()}
        {renderOwnerIpDrawer()}

        {/* 4 Tabular KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white border border-black/10 p-3.5">
            <p className="text-[11px] text-[#615D57]">
              {audienceFilter === 'clients'
                ? 'Visitas de clientes'
                : audienceFilter === 'owner'
                  ? 'Tus entradas'
                  : 'Visitas totales'}
            </p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#141413] mt-0.5">
              {data?.totalVisits ?? 0}
            </p>
            <p className="text-[11px] text-[#615D57] font-mono tabular-nums mt-0.5">
              Hoy: {data?.todayVisits ?? 0} · 7 días: {data?.last7DaysVisits ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-white border border-black/10 p-3.5">
            <p className="text-[11px] text-[#615D57]">Clics registrados</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#A8541D] mt-0.5">
              {data?.totalClicks ?? 0}
            </p>
            <p className="text-[11px] text-[#615D57] mt-0.5">En botones, fotos y rutas</p>
          </div>
          <div className="rounded-xl bg-white border border-black/10 p-3.5">
            <p className="text-[11px] text-[#615D57]">Tiempo y scroll medio</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-[#141413] mt-0.5">
              {formatDuration(data?.avgDurationSec ?? 0)}
            </p>
            <p className="text-[11px] text-[#15803D] font-mono tabular-nums mt-0.5">
              Lectura media: {data?.avgScrollPct ?? 0}%
            </p>
          </div>
          <div className="rounded-xl bg-white border border-black/10 p-3.5">
            <p className="text-[11px] text-[#615D57]">Dispositivo principal</p>
            <p className="text-base sm:text-lg font-mono font-semibold tabular-nums text-[#141413] mt-1">
              {topDeviceLabel}
            </p>
          </div>
        </div>

        {/* Real Coordinate Map + Origin Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl bg-white border border-black/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#A8541D]" />
                <h4 className="text-sm font-semibold text-[#141413]">
                  Mapa Geográfico Real (Coordenadas IP)
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#FAF9F6] border border-black/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setMapScope('spain');
                      setSelectedPin(null);
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      mapScope === 'spain'
                        ? 'bg-[#141413] text-[#FAF9F6]'
                        : 'text-[#615D57] hover:text-[#141413]'
                    }`}
                  >
                    España ({spainTotalVisits})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMapScope('world');
                      setSelectedPin(null);
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      mapScope === 'world'
                        ? 'bg-[#141413] text-[#FAF9F6]'
                        : 'text-[#615D57] hover:text-[#141413]'
                    }`}
                  >
                    Europa y Mundo ({worldPins.reduce((s, p) => s + p.geo.count, 0)})
                  </button>
                </div>
              </div>
            </div>

            <div className="relative rounded-xl bg-[#FAF9F6] border border-black/8 p-3 overflow-hidden">
              {mapScope === 'spain' ? (
                <svg
                  viewBox="0 0 400 290"
                  className="w-full h-auto max-h-[285px]"
                  role="img"
                  aria-label="Mapa de coordenadas reales de visitas sobre España"
                >
                  {/* Iberian Peninsula */}
                  <path
                    d="M 54 34 L 96 26 L 146 28 L 210 30 L 266 44 L 336 66 L 348 86 L 314 114 L 292 132 L 278 164 L 268 194 L 246 218 L 222 240 L 186 248 L 154 256 L 136 246 L 116 234 L 96 228 L 100 202 L 102 162 L 88 122 L 86 84 L 58 72 Z"
                    fill={spainTotalVisits > 0 ? '#FDF7E5' : '#F3EFE6'}
                    stroke="#C9C2B6"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                  {/* Balearic Islands */}
                  <path
                    d="M 326 154 L 342 148 L 358 156 L 346 168 L 330 164 Z"
                    fill="#F3EFE6"
                    stroke="#C9C2B6"
                    strokeWidth="1.4"
                  />
                  {/* Canary Islands inset */}
                  <g>
                    <rect
                      x="18"
                      y="224"
                      width="74"
                      height="46"
                      rx="6"
                      fill="#FFFFFF"
                      stroke="#D6D0C4"
                      strokeWidth="1"
                    />
                    <text x="26" y="236" fontSize="8" fill="#615D57" fontWeight="600">
                      Canarias
                    </text>
                    <circle cx="38" cy="252" r="2.5" fill="#D6D0C4" />
                    <circle cx="52" cy="250" r="3" fill="#D6D0C4" />
                    <circle cx="68" cy="254" r="2.5" fill="#D6D0C4" />
                  </g>

                  {/* Subtle Harley Experiences Base References */}
                  {SERVICE_BASE_PINS.map((base) => (
                    <g key={base.key} transform={`translate(${base.x}, ${base.y})`}>
                      <circle r="2.6" fill="#141413" fillOpacity="0.45" />
                      <text
                        y="10"
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="500"
                        fill="#615D57"
                      >
                        {base.label}
                      </text>
                    </g>
                  ))}

                  {/* Real IP Plotted Visitor Pins */}
                  {spainPins.map((pin) => {
                    const isOwnerOnly = pin.geo.ownerCount > 0 && pin.geo.clientCount === 0;
                    const fillColor = isOwnerOnly ? '#15803D' : '#A8541D';
                    const radius = Math.min(13, 5.5 + Math.sqrt(pin.geo.count) * 2.1);
                    const isSelected = selectedPin?.id === pin.id;

                    return (
                      <g
                        key={pin.id}
                        transform={`translate(${pin.x}, ${pin.y})`}
                        className="cursor-pointer"
                        onClick={() => setSelectedPin(pin)}
                        onMouseEnter={() => setSelectedPin(pin)}
                      >
                        <circle r={radius + 5} fill={fillColor} fillOpacity="0.22" />
                        <circle
                          r={radius}
                          fill={fillColor}
                          stroke={isSelected ? '#141413' : '#FFFFFF'}
                          strokeWidth={isSelected ? '2' : '1.5'}
                        />
                        <text
                          y={-radius - 4}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill="#141413"
                        >
                          {pin.geo.city || pin.geo.region} ({pin.geo.count})
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <svg
                  viewBox="0 0 400 210"
                  className="w-full h-auto max-h-[285px]"
                  role="img"
                  aria-label="Mapa mundial de coordenadas reales de visitas"
                >
                  <rect x="0" y="0" width="400" height="210" rx="8" fill="#FAF9F6" />
                  {/* Subtle latitude / longitude grid */}
                  <line x1="0" y1="123" x2="400" y2="123" stroke="#E5E0D5" strokeWidth="0.7" strokeDasharray="3 3" />
                  <line x1="200" y1="0" x2="200" y2="210" stroke="#E5E0D5" strokeWidth="0.7" strokeDasharray="3 3" />

                  {/* North America */}
                  <path
                    d="M 42 36 L 106 28 L 136 46 L 118 76 L 96 96 L 86 106 L 72 92 L 54 66 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />
                  {/* South America */}
                  <path
                    d="M 108 112 L 134 118 L 148 142 L 134 176 L 118 192 L 108 158 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />
                  {/* Europe */}
                  <path
                    d="M 182 34 L 226 32 L 240 52 L 218 68 L 188 72 L 182 54 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />
                  {/* Africa */}
                  <path
                    d="M 184 78 L 224 78 L 244 106 L 228 156 L 204 166 L 194 128 L 176 104 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />
                  {/* Asia */}
                  <path
                    d="M 232 30 L 344 36 L 352 72 L 324 104 L 284 114 L 254 96 L 234 74 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />
                  {/* Oceania */}
                  <path
                    d="M 314 140 L 354 140 L 358 172 L 320 172 Z"
                    fill="#EFECE4"
                    stroke="#C9C2B6"
                    strokeWidth="1"
                  />

                  {/* Real IP Plotted Global Pins */}
                  {worldPins.map((pin) => {
                    const isOwnerOnly = pin.geo.ownerCount > 0 && pin.geo.clientCount === 0;
                    const fillColor = isOwnerOnly ? '#15803D' : '#A8541D';
                    const radius = Math.min(11, 4.5 + Math.sqrt(pin.geo.count) * 1.8);
                    const isSelected = selectedPin?.id === pin.id;

                    return (
                      <g
                        key={pin.id}
                        transform={`translate(${pin.x}, ${pin.y})`}
                        className="cursor-pointer"
                        onClick={() => setSelectedPin(pin)}
                        onMouseEnter={() => setSelectedPin(pin)}
                      >
                        <circle r={radius + 4} fill={fillColor} fillOpacity="0.22" />
                        <circle
                          r={radius}
                          fill={fillColor}
                          stroke={isSelected ? '#141413' : '#FFFFFF'}
                          strokeWidth={isSelected ? '2' : '1.4'}
                        />
                        <text
                          y={-radius - 3}
                          textAnchor="middle"
                          fontSize="7.5"
                          fontWeight="700"
                          fill="#141413"
                        >
                          {pin.geo.city || pin.geo.countryName} ({pin.geo.count})
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {selectedPin ? (
                <div className="mt-2 pt-2 border-t border-black/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#141413]">
                  <span className="font-medium">
                    {formatGeoLocationLabel(selectedPin.geo)} ·{' '}
                    <span className="font-mono tabular-nums text-[#615D57]">
                      {selectedPin.lat.toFixed(2)}, {selectedPin.lon.toFixed(2)}
                      {selectedPin.isEstimated ? ' (aprox.)' : ''}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[#615D57]">
                    Clientes: <strong className="text-[#A8541D]">{selectedPin.geo.clientCount}</strong> · Propietario:{' '}
                    <strong className="text-[#15803D]">{selectedPin.geo.ownerCount}</strong>
                  </span>
                </div>
              ) : (
                <div className="mt-2 pt-2 border-t border-black/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#615D57]">
                  <span>
                    Terracota: visitas de clientes · Verde: tus entradas · Negro: bases Harley Experiences
                  </span>
                  {activePins.length === 0 && (
                    <span className="text-[#141413] font-medium">
                      {localPreviewCount > 0
                        ? `${localPreviewCount} sesión(es) en vista previa local (sin IP pública)`
                        : 'Sin coordenadas públicas registradas para este filtro'}
                    </span>
                  )}
                </div>
              )}
            </div>

            {outsideSpainCount > 0 && mapScope === 'spain' && (
              <p className="text-[11px] text-[#A8541D]">
                Hay {outsideSpainCount} visita(s) fuera de España. Pulsa en{' '}
                <button
                  type="button"
                  onClick={() => setMapScope('world')}
                  className="underline font-semibold"
                >
                  Europa y Mundo
                </button>{' '}
                para ver su ubicación exacta.
              </p>
            )}
          </div>

          {/* Geographic Table + International Origins */}
          <div className="lg:col-span-5 rounded-xl bg-white border border-black/10 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#A8541D]" />
                <h4 className="text-sm font-semibold text-[#141413]">
                  Orígenes reales detectados
                </h4>
              </div>

              {(data?.geoBreakdown || []).length === 0 ? (
                <p className="text-xs text-[#615D57] py-4">
                  Todavía no hay sesiones registradas para este filtro. Cuando entren visitantes con IP pública verás aquí su ciudad, región y país reales.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[215px] overflow-y-auto pr-1">
                  {(data?.geoBreakdown || []).map((geo, idx) => (
                    <div key={`${geo.countryCode}-${geo.region}-${geo.city}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-[#141413] truncate">
                          {formatGeoLocationLabel(geo)}
                        </span>
                        <span className="font-mono tabular-nums text-[#615D57] shrink-0">
                          {geo.count} ({geo.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            geo.ownerCount > 0 && geo.clientCount === 0
                              ? 'bg-[#15803D]'
                              : 'bg-[#A8541D]'
                          }`}
                          style={{ width: `${Math.max(4, geo.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-black/8 space-y-2">
              <p className="text-[11px] font-semibold text-[#141413]">
                Resumen internacional y vista previa
              </p>
              {internationalVisits.length === 0 ? (
                <p className="text-[11px] text-[#615D57]">
                  {localPreviewCount > 0
                    ? `${localPreviewCount} sesión(es) proceden de vista previa local sin IP pública; el resto son de España.`
                    : 'Todas las visitas registradas hasta ahora proceden de España.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534E]">
                  {internationalVisits.map((intl, idx) => (
                    <span
                      key={`${intl.countryCode}-${intl.region}-${idx}`}
                      className="font-mono tabular-nums"
                    >
                      {intl.countryName}: <strong className="text-[#141413]">{intl.count}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Daily Visits Chart + Sources & Scroll Funnel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-xl bg-white border border-black/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#141413]">
                Visitas últimos 14 días
              </h4>
              <span className="text-[11px] text-[#615D57] font-mono tabular-nums">
                Máx: {maxDailyVal}/día
              </span>
            </div>
            <div className="h-36 flex items-end gap-1.5 pt-4">
              {(data?.dailySeries || []).map((day) => {
                const heightPct = Math.round((day.visits / maxDailyVal) * 100);
                return (
                  <div
                    key={day.date}
                    title={`${day.label}: ${day.visits} visitas · ${day.clicks} clics`}
                    className="flex-1 flex flex-col items-center justify-end gap-1 h-full"
                  >
                    <span className="text-[10px] font-mono tabular-nums text-[#615D57]">
                      {day.visits > 0 ? day.visits : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t transition-all ${
                          day.visits > 0 ? 'bg-[#A8541D]' : 'bg-[#EFECE4]'
                        }`}
                        style={{ height: `${Math.max(day.visits > 0 ? 12 : 4, heightPct)}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-mono tabular-nums text-[#78716C] -rotate-45 origin-top-left translate-y-2 whitespace-nowrap">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="h-3" />
          </div>

          <div className="lg:col-span-6 rounded-xl bg-white border border-black/10 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#141413]">
                  Fuente de entrada
                </h4>
                {(data?.sourceBreakdown || []).length === 0 ? (
                  <p className="text-xs text-[#615D57]">Sin datos aún</p>
                ) : (
                  <div className="space-y-1.5">
                    {(data?.sourceBreakdown || []).map((src) => (
                      <div key={src.source} className="flex items-center justify-between text-xs">
                        <span className="text-[#57534E]">{src.source}</span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          {src.count} · {src.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#141413]">
                  Dispositivos
                </h4>
                <div className="space-y-1.5">
                  {(data?.deviceBreakdown || []).map((dev) => {
                    const Icon =
                      dev.deviceType === 'mobile'
                        ? Smartphone
                        : dev.deviceType === 'tablet'
                          ? Tablet
                          : Monitor;
                    return (
                      <div key={dev.deviceType} className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#57534E]">
                          <Icon className="w-3.5 h-3.5 text-[#A8541D]" />
                          {dev.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          {dev.count} · {dev.pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-black/8 space-y-2">
              <h4 className="text-xs font-semibold text-[#141413]">
                Profundidad de lectura en página (Scroll)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(data?.scrollFunnel || []).map((step) => (
                  <div
                    key={step.threshold}
                    className="rounded-lg bg-[#FAF9F6] border border-black/8 px-2.5 py-2"
                  >
                    <span className="block text-[10px] text-[#615D57] truncate">{step.label}</span>
                    <span className="text-sm font-mono font-semibold tabular-nums text-[#141413]">
                      {step.pct}%
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[#615D57] ml-1">
                      ({step.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Visits Table with IP & Owner/Client Tagging */}
        <div className="rounded-xl bg-white border border-black/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#A8541D]" />
              <h4 className="text-sm font-semibold text-[#141413]">
                Últimas sesiones registradas
              </h4>
            </div>
            <span className="text-[11px] text-[#615D57]">
              Pulsa &laquo;Es mi IP&raquo; en cualquier fila para separar o incluir ese equipo en el tráfico real
            </span>
          </div>

          {(data?.recentVisits || []).length === 0 ? (
            <p className="text-xs text-[#615D57] py-4">
              No hay sesiones registradas en esta vista. Cambia entre &laquo;Solo Clientes&raquo;, &laquo;Todos&raquo; o &laquo;Mis entradas&raquo; según quieras revisar.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-[11px] text-[#615D57]">
                    <th className="py-2 pr-3 font-medium">Fecha y hora</th>
                    <th className="py-2 pr-3 font-medium">Ubicación real</th>
                    <th className="py-2 pr-3 font-medium">IP / Equipo</th>
                    <th className="py-2 pr-3 font-medium">Dispositivo</th>
                    <th className="py-2 pr-3 font-medium">Fuente</th>
                    <th className="py-2 pr-3 font-medium text-right">Scroll</th>
                    <th className="py-2 pr-3 font-medium text-right">Duración</th>
                    <th className="py-2 pr-3 font-medium text-right">Clics</th>
                    <th className="py-2 font-medium text-right">Clasificación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6">
                  {(data?.recentVisits || []).slice(0, 20).map((v) => {
                    const rowBusy = togglingIpHash === v.ipHash;
                    return (
                      <tr key={v.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2 pr-3 font-mono tabular-nums text-[#141413] whitespace-nowrap">
                          {new Date(v.visitedAt).toLocaleString('es-ES')}
                        </td>
                        <td className="py-2 pr-3 text-[#141413]">
                          {formatGeoLocationLabel(v)}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <span className="font-mono tabular-nums text-[#141413]">
                            {v.ipMasked || '—'}
                          </span>
                          <span className="text-[#615D57] mx-1">·</span>
                          <span
                            className={`font-medium ${
                              v.isOwner ? 'text-[#15803D]' : 'text-[#A8541D]'
                            }`}
                          >
                            {v.isOwner ? 'Propietario' : 'Cliente'}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-[#57534E] font-mono tabular-nums whitespace-nowrap">
                          {v.deviceType === 'mobile'
                            ? 'Móvil'
                            : v.deviceType === 'tablet'
                              ? 'Tablet'
                              : 'Ordenador'}{' '}
                          ({v.viewportW}×{v.viewportH})
                        </td>
                        <td className="py-2 pr-3 text-[#57534E]">{v.source}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#15803D]">
                          {v.maxScrollPct}%
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#57534E]">
                          {formatDuration(v.durationSec)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums font-semibold text-[#A8541D]">
                          {v.clicksCount}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          {v.ipHash ? (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() =>
                                handleToggleIp(v.ipHash, {
                                  action: v.isOwner ? 'remove' : 'add',
                                  ipHash: v.ipHash,
                                  ipMasked: v.ipMasked,
                                  label: v.city ? `Equipo en ${v.city}` : 'Tu equipo',
                                })
                              }
                              className={`h-7 px-2.5 rounded-md border text-[11px] font-medium transition-colors disabled:opacity-50 ${
                                v.isOwner
                                  ? 'bg-[#FAF9F6] hover:bg-[#FEF2F2] border-black/12 text-[#615D57] hover:text-[#B91C1C]'
                                  : 'bg-[#FAF9F6] hover:bg-[#F0FDF4] border-black/12 text-[#141413] hover:text-[#15803D]'
                              }`}
                            >
                              {rowBusy ? '...' : v.isOwner ? 'Quitar mía' : 'Es mi IP'}
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#78716C]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // HEATMAP VIEW
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#141413]">
            Mapa de Calor de Clics e Interacción
          </h3>
          <p className="text-xs text-[#615D57]">
            Zonas calientes reales filtrables por clientes o propietario sobre la web y el configurador
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-full bg-white border border-black/12">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'desktop', label: 'Ordenador' },
                { id: 'mobile', label: 'Móvil' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDeviceFilter(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  deviceFilter === tab.id
                    ? 'bg-[#141413] text-[#FAF9F6]'
                    : 'text-[#615D57] hover:text-[#141413]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onLaunchLiveHeatmap(deviceFilter, blueprintPoints)}
            className="h-9 px-4 rounded-full bg-[#A8541D] hover:bg-[#8E4516] text-[#FAF9F6] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver sobre la web real</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3.5 rounded-full bg-white hover:bg-[#F1EEE7] border border-black/12 text-xs font-medium text-[#141413] inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Audience Filter & IP Ownership Bar */}
      {renderAudienceBar()}
      {renderOwnerIpDrawer()}

      {/* Heatmap Color Scale Legend */}
      <div className="rounded-xl bg-white border border-black/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-[#141413] inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#A8541D]" />
            Intensidad de clics:
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#615D57]">Frío</span>
            <div
              className="w-32 h-2.5 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, #1E78F5 0%, #1EE6F5 28%, #DCE60F 55%, #F57314 80%, #DC2626 100%)',
              }}
            />
            <span className="text-[11px] text-[#B91C1C] font-semibold">Muy caliente</span>
          </div>
        </div>
        <div className="text-xs font-mono tabular-nums text-[#57534E]">
          En página: <strong className="text-[#141413]">{blueprintPoints.length}</strong> · En modales/reserva:{' '}
          <strong className="text-[#141413]">{modalClicksCount}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Visual Thermal Blueprint of the Page */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-black/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#141413]">
              Plano Térmico de la Página
            </h4>
            <span className="text-[11px] text-[#615D57]">
              De arriba (Portada) a abajo (Pie)
            </span>
          </div>

          <div className="relative w-full max-w-[540px] mx-auto rounded-xl border border-black/15 bg-[#FAF9F6] overflow-hidden shadow-inner">
            <div className="w-full h-[540px] flex flex-col divide-y divide-black/10 select-none">
              {BLUEPRINT_SECTIONS.map((sec) => {
                const heightPct = sec.endPct - sec.startPct;
                const count =
                  (data?.sectionBreakdown || []).find((s) => s.sectionId === sec.id)?.clicks || 0;
                return (
                  <div
                    key={sec.id}
                    style={{ height: `${heightPct}%` }}
                    className="px-3 flex items-center justify-between text-[11px] bg-[#FAF9F6]/90"
                  >
                    <span className="font-medium text-[#57534E] truncate">{sec.label}</span>
                    <span className="font-mono tabular-nums text-[#141413] font-semibold shrink-0 ml-2">
                      {count} clics
                    </span>
                  </div>
                );
              })}
            </div>

            <canvas
              ref={canvasRef}
              width={540}
              height={540}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {blueprintPoints.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px] p-6 text-center">
                <p className="text-xs text-[#57534E] max-w-xs">
                  Aún no hay clics registrados para este filtro. Cambia a &laquo;Todos&raquo; o espera nuevas interacciones de clientes para ver manchas térmicas reales.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Hotspots Ranking & Section Breakdown */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-white border border-black/10 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <MousePointerClick className="w-4 h-4 text-[#A8541D]" />
              <h4 className="text-sm font-semibold text-[#141413]">
                Botones y Zonas Más Pulsadas
              </h4>
            </div>

            {(data?.topElements || []).length === 0 ? (
              <p className="text-xs text-[#615D57] py-4">
                Todavía no hay clics registrados para este filtro.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                {(data?.topElements || []).map((el, idx) => (
                  <div key={`${el.sectionId}-${el.label}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#141413] truncate">
                        {idx + 1}. {el.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#A8541D] font-semibold shrink-0">
                        {el.clicks} ({el.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#DC2626]"
                        style={{ width: `${Math.max(5, el.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white border border-black/10 p-4 space-y-2.5">
            <h4 className="text-sm font-semibold text-[#141413]">
              Actividad por Bloque / Modal
            </h4>
            {(data?.sectionBreakdown || []).length === 0 ? (
              <p className="text-xs text-[#615D57]">Sin actividad registrada.</p>
            ) : (
              <div className="space-y-1.5">
                {(data?.sectionBreakdown || []).map((sec) => (
                  <div
                    key={sec.sectionId}
                    className="flex items-center justify-between text-xs py-1 border-b border-black/6 last:border-b-0"
                  >
                    <span className="text-[#57534E]">{sec.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#141413]">
                      {sec.clicks} · {sec.pct}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

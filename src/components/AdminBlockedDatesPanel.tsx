import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  buildContiguousDateRange,
  formatDateSpanish,
  formatIsoDate,
  parseIsoDate,
} from './DateRangeCalendar';

export interface BlockedDateEntry {
  date: string;
  note?: string;
  updatedAt: string;
}

interface AdminBlockedDatesPanelProps {
  entries: BlockedDateEntry[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onUpdateDates: (
    dates: string[],
    blocked: boolean,
    note?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onClearPast: () => Promise<{ ok: boolean; error?: string }>;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface GroupedRange {
  start: string;
  end: string;
  dates: string[];
  note?: string;
}

function groupBlockedRanges(entries: BlockedDateEntry[]): GroupedRange[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const groups: GroupedRange[] = [];

  for (const item of sorted) {
    const prev = groups[groups.length - 1];
    if (prev) {
      const prevDate = parseIsoDate(prev.end);
      prevDate.setDate(prevDate.getDate() + 1);
      const nextExpected = formatIsoDate(prevDate);
      if (item.date === nextExpected && (item.note || '') === (prev.note || '')) {
        prev.end = item.date;
        prev.dates.push(item.date);
        continue;
      }
    }
    groups.push({
      start: item.date,
      end: item.date,
      dates: [item.date],
      note: item.note,
    });
  }
  return groups;
}

export const AdminBlockedDatesPanel: React.FC<AdminBlockedDatesPanelProps> = ({
  entries,
  loading,
  error,
  onRefresh,
  onUpdateDates,
  onClearPast,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const todayIso = useMemo(() => formatIsoDate(today), [today]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [noteInput, setNoteInput] = useState<string>('Uso privado');
  const [rangeStart, setRangeStart] = useState<string>(todayIso);
  const [rangeEnd, setRangeEnd] = useState<string>(todayIso);
  const [saving, setSaving] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string>('');
  const [actionSuccess, setActionSuccess] = useState<string>('');

  const entryByDate = useMemo(() => {
    const map = new Map<string, BlockedDateEntry>();
    for (const item of entries) {
      map.set(item.date, item);
    }
    return map;
  }, [entries]);

  const upcomingEntries = useMemo(
    () => entries.filter((e) => e.date >= todayIso),
    [entries, todayIso]
  );
  const pastCount = entries.length - upcomingEntries.length;
  const groupedUpcoming = useMemo(
    () => groupBlockedRanges(upcomingEntries),
    [upcomingEntries]
  );

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const daysGrid = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ iso: string; day: number; isPast: boolean } | null> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d += 1) {
      const current = new Date(year, month, d);
      cells.push({
        iso: formatIsoDate(current),
        day: d,
        isPast: current.getTime() < today.getTime(),
      });
    }
    return cells;
  }, [year, month, today]);

  const showSuccess = (msg: string) => {
    setActionError('');
    setActionSuccess(msg);
    window.setTimeout(() => setActionSuccess(''), 3500);
  };

  const handleToggleSingleDay = async (iso: string) => {
    if (saving) return;
    setSaving(true);
    setActionError('');
    const currentlyBlocked = entryByDate.has(iso);
    const result = await onUpdateDates(
      [iso],
      !currentlyBlocked,
      !currentlyBlocked ? noteInput.trim() || undefined : undefined
    );
    setSaving(false);
    if (!result.ok) {
      setActionError(result.error || 'No se pudo actualizar ese día.');
      return;
    }
    showSuccess(
      currentlyBlocked
        ? `Día ${formatDateSpanish(iso)} marcado como disponible.`
        : `Día ${formatDateSpanish(iso)} bloqueado como no disponible.`
    );
  };

  const handleApplyRange = async (blocked: boolean) => {
    if (saving) return;
    if (!rangeStart || !rangeEnd || rangeEnd < rangeStart) {
      setActionError('Elige una fecha final igual o posterior a la fecha inicial.');
      return;
    }
    const dates = buildContiguousDateRange(rangeStart, rangeEnd);
    if (dates.length === 0) {
      setActionError('Rango de fechas no válido.');
      return;
    }
    setSaving(true);
    setActionError('');
    const result = await onUpdateDates(
      dates,
      blocked,
      blocked ? noteInput.trim() || undefined : undefined
    );
    setSaving(false);
    if (!result.ok) {
      setActionError(result.error || 'No se pudo actualizar el rango.');
      return;
    }
    showSuccess(
      blocked
        ? `${dates.length} ${dates.length === 1 ? 'día bloqueado' : 'días bloqueados'} para uso privado.`
        : `${dates.length} ${dates.length === 1 ? 'día liberado' : 'días liberados'} y disponibles al público.`
    );
  };

  const handleReleaseGroup = async (dates: string[]) => {
    if (saving) return;
    setSaving(true);
    setActionError('');
    const result = await onUpdateDates(dates, false);
    setSaving(false);
    if (!result.ok) {
      setActionError(result.error || 'No se pudieron liberar esos días.');
      return;
    }
    showSuccess(
      `${dates.length} ${dates.length === 1 ? 'día vuelve' : 'días vuelven'} a estar disponibles.`
    );
  };

  const handleClearPastClick = async () => {
    if (saving) return;
    setSaving(true);
    setActionError('');
    const result = await onClearPast();
    setSaving(false);
    if (!result.ok) {
      setActionError(result.error || 'No se pudieron limpiar los días pasados.');
      return;
    }
    showSuccess('Días pasados eliminados del listado.');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Interactive Calendar Grid */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-black/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#141413] flex items-center gap-2">
                <CalendarOff className="w-4 h-4 text-[#A8541D]" />
                <span>Calendario de disponibilidad y uso privado</span>
              </h3>
              <p className="text-[11px] text-[#615D57] mt-0.5">
                Pulsa cualquier día para alternar al instante entre{' '}
                <strong>Disponible</strong> y <strong>No disponible</strong> en la web pública.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || saving}
              className="h-8 px-3 rounded-full bg-[#FAF9F6] hover:bg-[#EFECE4] border border-black/10 text-[11px] font-medium text-[#141413] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              aria-label="Mes anterior"
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-black/10 text-[#141413] hover:bg-[#F6F4EF] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-[#141413]">
              {MONTHS_ES[month]} {year}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              aria-label="Mes siguiente"
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-black/10 text-[#141413] hover:bg-[#F6F4EF] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#57534E] bg-[#FAF9F6] border border-black/8 rounded-lg px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-white border border-black/25 inline-block" />
              <span>Disponible al público</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#FEF2F2] border border-[#DC2626]/55 inline-block" />
              <strong className="text-[#B91C1C]">No disponible (uso privado)</strong>
            </span>
          </div>

          <div>
            <div className="grid grid-cols-7 gap-1.5 mb-1">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-medium text-[#78746D] py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {daysGrid.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-10" />;
                }
                const entry = entryByDate.get(cell.iso);
                const isBlocked = Boolean(entry);
                const isToday = cell.iso === todayIso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleSingleDay(cell.iso)}
                    title={
                      isBlocked
                        ? `${formatDateSpanish(cell.iso)} · NO disponible${entry?.note ? ` (${entry.note})` : ''} — Pulsa para liberar`
                        : `${formatDateSpanish(cell.iso)} · Disponible — Pulsa para bloquear`
                    }
                    className={`relative h-10 rounded-lg text-xs font-mono tabular-nums border transition-all disabled:opacity-60 ${
                      isBlocked
                        ? 'bg-[#FEF2F2] border-[#DC2626]/55 text-[#B91C1C] font-semibold line-through hover:bg-[#FEE2E2]'
                        : cell.isPast
                          ? 'bg-[#FAF9F6] border-transparent text-[#B8B2A7] hover:border-black/15'
                          : isToday
                            ? 'bg-white border-[#A8541D] text-[#141413] font-semibold hover:bg-[#FDF7E5]'
                            : 'bg-white border-black/10 text-[#141413] hover:border-[#A8541D]/50 hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {cell.day}
                    {isBlocked && (
                      <Lock
                        aria-hidden="true"
                        className="w-2.5 h-2.5 text-[#DC2626] absolute top-1 right-1"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Range Controls + Private Note */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-3.5">
            <h4 className="text-sm font-semibold text-[#141413]">
              Bloquear o liberar varios días seguidos
            </h4>

            <div className="space-y-1">
              <label
                htmlFor="private-block-note"
                className="block text-[11px] font-medium text-[#615D57]"
              >
                Motivo interno (solo visible para ti, nunca en la web pública)
              </label>
              <input
                id="private-block-note"
                type="text"
                maxLength={120}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ej. Uso personal, revisión taller, boda..."
                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs text-[#141413] focus:border-[#A8541D] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="private-range-start"
                  className="block text-[11px] font-medium text-[#615D57]"
                >
                  Desde
                </label>
                <input
                  id="private-range-start"
                  type="date"
                  value={rangeStart}
                  onChange={(e) => {
                    const next = e.target.value;
                    setRangeStart(next);
                    if (rangeEnd < next) setRangeEnd(next);
                  }}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs font-mono tabular-nums text-[#141413] focus:border-[#A8541D] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="private-range-end"
                  className="block text-[11px] font-medium text-[#615D57]"
                >
                  Hasta
                </label>
                <input
                  id="private-range-end"
                  type="date"
                  value={rangeEnd}
                  min={rangeStart}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-black/12 text-xs font-mono tabular-nums text-[#141413] focus:border-[#A8541D] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleApplyRange(true)}
                className="flex-1 min-h-[38px] px-3.5 py-2 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarOff className="w-3.5 h-3.5 shrink-0" />
                <span>Marcar no disponible</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleApplyRange(false)}
                className="flex-1 min-h-[38px] px-3.5 py-2 rounded-full bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/30 disabled:opacity-50 text-[#15803D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span>Poner disponible</span>
              </button>
            </div>
          </div>

          {(error || actionError) && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#B91C1C] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionError || error}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 px-3.5 py-2.5 text-xs text-[#15803D] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionSuccess}</span>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#141413]">
                Próximos días bloqueados ({upcomingEntries.length})
              </h4>
              {pastCount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClearPastClick}
                  className="text-[11px] font-medium text-[#615D57] hover:text-[#B91C1C] inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Limpiar pasados ({pastCount})</span>
                </button>
              )}
            </div>

            {groupedUpcoming.length === 0 ? (
              <p className="text-xs text-[#615D57] bg-[#FAF9F6] border border-black/6 rounded-xl px-3.5 py-3">
                Todos los próximos días aparecen como <strong>disponibles</strong> en el calendario
                público.
              </p>
            ) : (
              <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {groupedUpcoming.map((group) => (
                  <li
                    key={`${group.start}-${group.end}`}
                    className="flex items-center justify-between gap-2.5 rounded-xl bg-[#FEF2F2]/70 border border-[#FECACA] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-[#991B1B] truncate">
                        {group.start === group.end
                          ? formatDateSpanish(group.start)
                          : `${formatDateSpanish(group.start)} → ${formatDateSpanish(group.end)}`}
                      </p>
                      <p className="text-[11px] text-[#7F1D1D]/80 truncate">
                        {group.dates.length} {group.dates.length === 1 ? 'día' : 'días'}
                        {group.note ? ` · ${group.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleReleaseGroup(group.dates)}
                      className="px-2.5 py-1 rounded-full bg-white hover:bg-[#F0FDF4] border border-black/12 text-[11px] font-semibold text-[#15803D] shrink-0 disabled:opacity-50"
                    >
                      Liberar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-[#78746D] leading-relaxed">
              Los clientes solo ven esos días como <strong>No disponible</strong>; nunca se muestra
              tu motivo interno.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

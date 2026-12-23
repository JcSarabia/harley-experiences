import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import {
  LONG_RENTAL_DEPOSIT_EUR,
  MAX_DAYS_WITHOUT_DEPOSIT,
} from '../data/catalog';

interface DateRangeCalendarProps {
  selectedDates: string[];
  onChangeSelectedDates: (dates: string[]) => void;
  getDayPriceEur?: (isoDate: string) => number;
  pricingLegend?: string;
  blockedDates?: string[];
}

const WEEKDAY_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const formatTooltipPrice = (eur: number): string => {
  const rounded = Math.round(eur * 100) / 100;
  return Number.isInteger(rounded)
    ? `${rounded} €`
    : `${rounded.toFixed(2).replace(/\.00$/, '').replace('.', ',')} €`;
};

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

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysIso(iso: string, offsetDays: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + offsetDays);
  return formatIsoDate(d);
}

export function buildContiguousDateRange(startIso: string, endIso: string): string[] {
  if (!startIso || !endIso) return [];
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (end.getTime() < start.getTime()) return [];

  const range: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor.getTime() <= end.getTime() && guard < 366) {
    range.push(formatIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return range;
}

export function diffDaysInclusive(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 0;
  const s = parseIsoDate(startIso).getTime();
  const e = parseIsoDate(endIso).getTime();
  if (e < s) return 0;
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

export function combineDateAndTime(isoDate: string, timeHHMM: string): Date {
  const base = parseIsoDate(isoDate);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  base.setHours(Number.isFinite(hh) ? hh : 10, Number.isFinite(mm) ? mm : 0, 0, 0);
  return base;
}

export function calculate24hRentalDays(
  startDate: string,
  pickupTime: string,
  endDate: string,
  returnTime: string
): {
  days: number;
  totalHours: number;
  returnedEarlyWithoutBonus: boolean;
} {
  if (!startDate || !endDate) {
    return { days: 0, totalHours: 0, returnedEarlyWithoutBonus: false };
  }
  const start = combineDateAndTime(startDate, pickupTime);
  const end = combineDateAndTime(endDate, returnTime);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) {
    return { days: 1, totalHours: 0, returnedEarlyWithoutBonus: true };
  }
  const exactHours = diffMs / (1000 * 60 * 60);
  const totalHours = Math.round(exactHours * 10) / 10;
  const days = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const remainderMs = diffMs % (1000 * 60 * 60 * 24);
  const returnedEarlyWithoutBonus = remainderMs > 0;
  return { days, totalHours, returnedEarlyWithoutBonus };
}

export function formatDateSpanish(iso: string): string {
  if (!iso) return '—';
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const DateRangeCalendar: React.FC<DateRangeCalendarProps> = ({
  selectedDates,
  onChangeSelectedDates,
  getDayPriceEur,
  pricingLegend,
  blockedDates = [],
}) => {
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const todayIso = useMemo(() => formatIsoDate(today), [today]);
  const blockedSet = useMemo(() => new Set(blockedDates), [blockedDates]);
  const [rangeBlockedNotice, setRangeBlockedNotice] = useState<string>('');

  const sortedDates = useMemo(() => {
    const raw = [...selectedDates].sort();
    if (raw.length <= 1) return raw;
    return buildContiguousDateRange(raw[0], raw[raw.length - 1]);
  }, [selectedDates]);
  const selectedSet = useMemo(() => new Set(sortedDates), [sortedDates]);
  const rangeStartIso = sortedDates[0] || '';
  const rangeEndIso = sortedDates[sortedDates.length - 1] || '';

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    if (selectedDates.length > 0) {
      const first = parseIsoDate([...selectedDates].sort()[0]);
      if (
        first.getFullYear() > today.getFullYear() ||
        (first.getFullYear() === today.getFullYear() && first.getMonth() >= today.getMonth())
      ) {
        return new Date(first.getFullYear(), first.getMonth(), 1);
      }
    }
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [hoveredCell, setHoveredCell] = useState<{
    iso: string;
    dayName: string;
    priceEur: number | null;
    isBlocked: boolean;
  } | null>(null);

  const previewDates = useMemo(() => {
    if (sortedDates.length !== 1 || !hoveredCell || hoveredCell.isBlocked) return [];
    const anchor = sortedDates[0];
    if (hoveredCell.iso <= anchor) return [];
    return buildContiguousDateRange(anchor, hoveredCell.iso);
  }, [sortedDates, hoveredCell]);
  const previewHasBlocked = useMemo(
    () => previewDates.some((d) => blockedSet.has(d)),
    [previewDates, blockedSet]
  );
  const previewRangeSet = useMemo(() => new Set(previewDates), [previewDates]);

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
      const iso = formatIsoDate(current);
      cells.push({
        iso,
        day: d,
        isPast: current.getTime() < today.getTime(),
      });
    }
    return cells;
  }, [year, month, today]);

  const handleDaySelect = (iso: string) => {
    if (blockedSet.has(iso)) {
      setRangeBlockedNotice(
        `El ${formatDateSpanish(iso)} no está disponible. Elige otra fecha libre.`
      );
      return;
    }
    setRangeBlockedNotice('');

    // Strict contiguous range selection: never allow gaps between selected days.
    if (sortedDates.length === 0) {
      onChangeSelectedDates([iso]);
      return;
    }

    if (sortedDates.length === 1) {
      const anchor = sortedDates[0];
      if (iso === anchor) {
        onChangeSelectedDates([]);
      } else if (iso > anchor) {
        const range = buildContiguousDateRange(anchor, iso);
        if (range.some((d) => blockedSet.has(d))) {
          setRangeBlockedNotice(
            'Ese tramo incluye días no disponibles. Selecciona un tramo seguido sin días ocupados.'
          );
          return;
        }
        onChangeSelectedDates(range);
      } else {
        onChangeSelectedDates([iso]);
      }
      return;
    }

    // A multi-day contiguous range is already active: clicking starts a fresh selection at `iso`.
    onChangeSelectedDates([iso]);
  };

  const canGoPrev =
    year > today.getFullYear() ||
    (year === today.getFullYear() && month > today.getMonth());

  return (
    <div className="rounded-xl bg-white border border-black/10 p-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)] space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => canGoPrev && setViewMonth(new Date(year, month - 1, 1))}
          disabled={!canGoPrev}
          aria-label="Mes anterior"
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-black/10 text-[#141413] hover:bg-[#F6F4EF] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="text-sm font-semibold text-[#141413] tracking-tight">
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

      {/* Clear Visual Selection Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] bg-[#FAF9F6] border border-black/8 rounded-lg px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-black/25 inline-block shrink-0" />
            <span>Disponible</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#141413] inline-block shrink-0" />
            <strong className="text-[#141413] font-medium">Seleccionado</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FEF2F2] border border-[#DC2626]/55 inline-block shrink-0" />
            <span className="text-[#B91C1C] font-medium">No disponible</span>
          </span>
        </div>
        {sortedDates.length > 0 && (
          <button
            type="button"
            onClick={() => onChangeSelectedDates([])}
            className="text-[11px] font-semibold text-[#A8541D] hover:text-[#141413] transition-colors"
          >
            Limpiar días ({sortedDates.length})
          </button>
        )}
      </div>

      <div>
        <div className="grid grid-cols-7 gap-1.5 mb-1">
          {WEEKDAYS.map((dayName) => (
            <div
              key={dayName}
              className="text-center text-[11px] font-medium text-[#78746D] py-1"
            >
              {dayName}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {daysGrid.map((cell, index) => {
            if (!cell) {
              return <div key={`empty-${index}`} className="h-9" />;
            }
            const isBlocked = !cell.isPast && blockedSet.has(cell.iso);
            const isSelected = !isBlocked && selectedSet.has(cell.iso);
            const isRangeEndpoint =
              isSelected && (cell.iso === rangeStartIso || cell.iso === rangeEndIso);
            const isRangeMiddle = isSelected && !isRangeEndpoint;
            const isInPreview = !isSelected && !isBlocked && previewRangeSet.has(cell.iso);
            const isToday = cell.iso === todayIso;
            const dayPrice = getDayPriceEur ? getDayPriceEur(cell.iso) : null;
            const dayName = WEEKDAY_SHORT_ES[parseIsoDate(cell.iso).getDay()];

            return (
              <div key={cell.iso} className="relative group">
                <button
                  type="button"
                  disabled={cell.isPast || isBlocked}
                  aria-pressed={isSelected}
                  aria-label={
                    isBlocked
                      ? `${formatDateSpanish(cell.iso)} — No disponible`
                      : `${formatDateSpanish(cell.iso)} — Disponible`
                  }
                  onClick={() => handleDaySelect(cell.iso)}
                  onMouseEnter={() => {
                    if (!cell.isPast) {
                      setHoveredCell({ iso: cell.iso, dayName, priceEur: dayPrice, isBlocked });
                    }
                  }}
                  onMouseLeave={() => setHoveredCell(null)}
                  onFocus={() => {
                    if (!cell.isPast) {
                      setHoveredCell({ iso: cell.iso, dayName, priceEur: dayPrice, isBlocked });
                    }
                  }}
                  onBlur={() => setHoveredCell(null)}
                  className={`relative w-full h-9 rounded-lg text-xs font-mono tabular-nums border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#A8541D] ${
                    cell.isPast
                      ? 'border-transparent text-[#C4BFB5] cursor-not-allowed'
                      : isBlocked
                        ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]/80 line-through cursor-not-allowed'
                        : isRangeEndpoint
                          ? 'bg-[#141413] border-[#141413] text-[#FAF9F6] font-semibold shadow-sm'
                          : isRangeMiddle
                            ? 'bg-[#2C2A27] border-[#2C2A27] text-[#FAF9F6] font-medium'
                            : isInPreview
                              ? previewHasBlocked
                                ? 'bg-[#FEE2E2]/60 border-[#DC2626]/35 text-[#B91C1C] font-medium'
                                : 'bg-[#F5E7D6] border-[#A8541D]/45 text-[#141413] font-medium'
                              : isToday
                                ? 'bg-white border-[#A8541D]/45 text-[#141413] font-semibold hover:bg-[#FAF9F6]'
                                : 'bg-white border-black/10 text-[#141413] hover:border-black/35 hover:bg-[#FAF9F6]'
                  }`}
                >
                  {cell.day}
                </button>

                {!cell.isPast && (isBlocked || dayPrice !== null) && (
                  <div
                    role="tooltip"
                    className={`pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-100 absolute -top-9 left-1/2 -translate-x-1/2 z-30 px-2 py-1 rounded-md text-[10px] font-mono tabular-nums whitespace-nowrap shadow-lg ${
                      isBlocked
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-[#141413] text-[#FAF9F6]'
                    }`}
                  >
                    {isBlocked
                      ? 'No disponible'
                      : `${dayName} · Disponible · ${formatTooltipPrice(dayPrice!)}`}
                    <span
                      className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 ${
                        isBlocked ? 'bg-[#B91C1C]' : 'bg-[#141413]'
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {rangeBlockedNotice && (
        <p
          role="alert"
          className="text-[11px] font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
        >
          {rangeBlockedNotice}
        </p>
      )}

      <div className="pt-3 border-t border-black/8 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#615D57]">
          {sortedDates.length === 0 ? (
            <span>
              <strong className="text-[#141413]">1.º</strong> Pulsa el día de inicio y{' '}
              <strong className="text-[#141413]">2.º</strong> pulsa el día de fin: todos los días intermedios quedan marcados seguidos, sin huecos.
            </span>
          ) : sortedDates.length === 1 ? (
            <>
              <span>
                Inicio:{' '}
                <strong className="text-[#141413] font-mono tabular-nums">
                  {formatDateSpanish(sortedDates[0])}
                </strong>{' '}
                · Pulsa un día posterior para marcar el tramo seguido (o deja 1 día).
              </span>
              {previewDates.length > 1 && (
                <span className="font-mono tabular-nums font-semibold text-[#A8541D]">
                  Vista previa: {previewDates.length} días seguidos
                  {previewDates.length > MAX_DAYS_WITHOUT_DEPOSIT
                    ? ` (+${LONG_RENTAL_DEPOSIT_EUR} € fianza)`
                    : ''}
                </span>
              )}
            </>
          ) : (
            <>
              <span>
                Días consecutivos:{' '}
                <strong className="text-[#141413] font-mono tabular-nums">
                  {sortedDates.length} días seguidos
                </strong>
                <span className="text-[#78746D]"> · Pulsa otro día para cambiar el inicio</span>
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#141413]">
                {formatDateSpanish(sortedDates[0])} →{' '}
                {formatDateSpanish(sortedDates[sortedDates.length - 1])}
              </span>
            </>
          )}
        </div>

        {sortedDates.length > MAX_DAYS_WITHOUT_DEPOSIT ? (
          <div className="flex items-start gap-2 rounded-lg bg-[#FDF7E5] border border-[#A8541D]/35 px-3 py-2 text-[11px] text-[#141413]">
            <ShieldCheck className="w-4 h-4 text-[#A8541D] shrink-0 mt-0.5" />
            <div className="leading-snug">
              <strong className="text-[#A8541D]">
                Reserva de {sortedDates.length} días · Fianza obligatoria de{' '}
                {LONG_RENTAL_DEPOSIT_EUR} €:
              </strong>{' '}
              no se pueden reservar más de {MAX_DAYS_WITHOUT_DEPOSIT} días sin fianza. Se añadirá
              en el desglose del proceso de reserva y es reembolsable al devolver la moto sin
              incidencias.
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[#78746D]">
            Hasta {MAX_DAYS_WITHOUT_DEPOSIT} días: sin fianza · Más de{' '}
            {MAX_DAYS_WITHOUT_DEPOSIT} días: requiere fianza reembolsable de{' '}
            {LONG_RENTAL_DEPOSIT_EUR} €.
          </p>
        )}

        {(pricingLegend || hoveredCell) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F6F4EF] px-2.5 py-1.5 text-[11px] text-[#57534E]">
            <span>{pricingLegend}</span>
            {hoveredCell && (
              hoveredCell.isBlocked ? (
                <span className="font-mono tabular-nums font-semibold text-[#B91C1C]">
                  {hoveredCell.dayName} {formatDateSpanish(hoveredCell.iso)}: No disponible
                </span>
              ) : hoveredCell.priceEur !== null ? (
                <span className="font-mono tabular-nums font-semibold text-[#A8541D]">
                  {hoveredCell.dayName} {formatDateSpanish(hoveredCell.iso)}: Disponible ·{' '}
                  {formatTooltipPrice(hoveredCell.priceEur)}
                </span>
              ) : null
            )}
          </div>
        )}
      </div>
    </div>
  );
};

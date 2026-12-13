import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface DateRangeCalendarProps {
  selectedDates: string[];
  onChangeSelectedDates: (dates: string[]) => void;
  getDayPriceEur?: (isoDate: string) => number;
  pricingLegend?: string;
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
}) => {
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);

  const sortedDates = useMemo(() => [...selectedDates].sort(), [selectedDates]);
  const selectedSet = useMemo(() => new Set(sortedDates), [sortedDates]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [hoveredCell, setHoveredCell] = useState<{
    iso: string;
    dayName: string;
    priceEur: number;
  } | null>(null);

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

  const handleDayToggle = (iso: string) => {
    if (selectedSet.has(iso)) {
      onChangeSelectedDates(sortedDates.filter((d) => d !== iso));
    } else {
      onChangeSelectedDates([...sortedDates, iso].sort());
    }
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
            <span className="w-3 h-3 rounded bg-[#141413] inline-block shrink-0" />
            <strong className="text-[#141413] font-medium">En negro: sí alquilar</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-black/25 inline-block shrink-0" />
            <span>Sin color: no seleccionado</span>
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
            const isSelected = selectedSet.has(cell.iso);
            const dayPrice = getDayPriceEur ? getDayPriceEur(cell.iso) : null;
            const dayName = WEEKDAY_SHORT_ES[parseIsoDate(cell.iso).getDay()];

            return (
              <div key={cell.iso} className="relative group">
                <button
                  type="button"
                  disabled={cell.isPast}
                  aria-pressed={isSelected}
                  onClick={() => handleDayToggle(cell.iso)}
                  onMouseEnter={() => {
                    if (!cell.isPast && dayPrice !== null) {
                      setHoveredCell({ iso: cell.iso, dayName, priceEur: dayPrice });
                    }
                  }}
                  onMouseLeave={() => setHoveredCell(null)}
                  onFocus={() => {
                    if (!cell.isPast && dayPrice !== null) {
                      setHoveredCell({ iso: cell.iso, dayName, priceEur: dayPrice });
                    }
                  }}
                  onBlur={() => setHoveredCell(null)}
                  className={`w-full h-9 rounded-lg text-xs font-mono tabular-nums border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#A8541D] ${
                    cell.isPast
                      ? 'border-transparent text-[#C4BFB5] cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#141413] border-[#141413] text-[#FAF9F6] font-semibold shadow-sm'
                        : 'bg-white border-black/10 text-[#141413] hover:border-black/35 hover:bg-[#FAF9F6]'
                  }`}
                >
                  {cell.day}
                </button>

                {!cell.isPast && dayPrice !== null && (
                  <div
                    role="tooltip"
                    className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-100 absolute -top-9 left-1/2 -translate-x-1/2 z-30 px-2 py-1 rounded-md bg-[#141413] text-[#FAF9F6] text-[10px] font-mono tabular-nums whitespace-nowrap shadow-lg"
                  >
                    {dayName} · {formatTooltipPrice(dayPrice)}
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#141413] rotate-45" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-black/8 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#615D57]">
          {sortedDates.length === 0 ? (
            <span>
              Haz clic sobre cada día en el calendario para marcarlo en{' '}
              <strong className="text-[#141413]">negro</strong> (días a alquilar).
            </span>
          ) : (
            <>
              <span>
                Días marcados:{' '}
                <strong className="text-[#141413] font-mono tabular-nums">
                  {sortedDates.length} {sortedDates.length === 1 ? 'día' : 'días'}
                </strong>
              </span>
              <span className="font-mono tabular-nums text-[#141413]">
                {sortedDates.length === 1
                  ? formatDateSpanish(sortedDates[0])
                  : `${formatDateSpanish(sortedDates[0])} → ${formatDateSpanish(
                      sortedDates[sortedDates.length - 1]
                    )}`}
              </span>
            </>
          )}
        </div>

        {(pricingLegend || hoveredCell) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F6F4EF] px-2.5 py-1.5 text-[11px] text-[#57534E]">
            <span>{pricingLegend}</span>
            {hoveredCell && (
              <span className="font-mono tabular-nums font-semibold text-[#A8541D]">
                {hoveredCell.dayName} {formatDateSpanish(hoveredCell.iso)}:{' '}
                {formatTooltipPrice(hoveredCell.priceEur)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

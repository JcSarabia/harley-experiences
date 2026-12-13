import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface WheelOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface AppleScrollWheelProps {
  options: WheelOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  label?: string;
  infinite?: boolean;
  className?: string;
}

const ITEM_HEIGHT = 34;
const CYCLES = 9;
const MIDDLE_CYCLE = 4;

export const AppleScrollWheel: React.FC<AppleScrollWheelProps> = ({
  options,
  value,
  onChange,
  ariaLabel,
  label,
  infinite = true,
  className = '',
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isInternalAdjustRef = useRef(false);
  const scrollEndTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startY: number;
    startScrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startY: 0,
    startScrollTop: 0,
    moved: false,
  });

  const safeOptions = useMemo(
    () => (options.length > 0 ? options : [{ value: '', label: '—' }]),
    [options]
  );
  const len = safeOptions.length;
  const shouldLoop = infinite && len >= 2;
  const totalCycles = shouldLoop ? CYCLES : 1;

  const repeatedItems = useMemo(() => {
    const out: Array<WheelOption & { cycle: number; logicalIndex: number; key: string }> = [];
    for (let c = 0; c < totalCycles; c += 1) {
      for (let i = 0; i < len; i += 1) {
        out.push({
          ...safeOptions[i],
          cycle: c,
          logicalIndex: i,
          key: `${c}-${safeOptions[i].value}-${i}`,
        });
      }
    }
    return out;
  }, [safeOptions, len, totalCycles]);

  const activeLogicalIndex = useMemo(() => {
    const idx = safeOptions.findIndex((o) => o.value === value);
    return idx >= 0 ? idx : 0;
  }, [safeOptions, value]);

  const getScrollTopForIndex = useCallback(
    (logicalIndex: number, cycle = shouldLoop ? MIDDLE_CYCLE : 0) => {
      const globalIndex = cycle * len + logicalIndex;
      if (shouldLoop) {
        return Math.max(0, (globalIndex - 2) * ITEM_HEIGHT);
      }
      return Math.max(0, logicalIndex * ITEM_HEIGHT);
    },
    [len, shouldLoop]
  );

  // Sync scroll position when `value` changes externally
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const currentCentered = shouldLoop
      ? Math.round(el.scrollTop / ITEM_HEIGHT) + 2
      : Math.round(el.scrollTop / ITEM_HEIGHT);
    const currentLogical = ((currentCentered % len) + len) % len;
    if (currentLogical === activeLogicalIndex && Math.abs(el.scrollTop % ITEM_HEIGHT) < 2) {
      return;
    }

    isInternalAdjustRef.current = true;
    el.scrollTo({
      top: getScrollTopForIndex(activeLogicalIndex),
      behavior: 'auto',
    });
    window.requestAnimationFrame(() => {
      isInternalAdjustRef.current = false;
    });
  }, [activeLogicalIndex, getScrollTopForIndex, len, shouldLoop]);

  const recenterIfNeeded = useCallback(
    (el: HTMLDivElement) => {
      if (!shouldLoop) return;
      const centeredGlobal = Math.round(el.scrollTop / ITEM_HEIGHT) + 2;
      const minBound = 2 * len;
      const maxBound = (CYCLES - 2) * len;
      if (centeredGlobal < minBound || centeredGlobal >= maxBound) {
        const logical = ((centeredGlobal % len) + len) % len;
        const remainder = el.scrollTop - Math.round(el.scrollTop / ITEM_HEIGHT) * ITEM_HEIGHT;
        isInternalAdjustRef.current = true;
        el.scrollTop = getScrollTopForIndex(logical, MIDDLE_CYCLE) + remainder;
        window.requestAnimationFrame(() => {
          isInternalAdjustRef.current = false;
        });
      }
    },
    [getScrollTopForIndex, len, shouldLoop]
  );

  const commitCenteredValue = useCallback(
    (el: HTMLDivElement) => {
      const centeredGlobal = shouldLoop
        ? Math.round(el.scrollTop / ITEM_HEIGHT) + 2
        : Math.round(el.scrollTop / ITEM_HEIGHT);
      const logical = ((centeredGlobal % len) + len) % len;
      const target = safeOptions[logical];
      if (target && target.value !== value) {
        onChange(target.value);
      }
    },
    [len, onChange, safeOptions, shouldLoop, value]
  );

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || isInternalAdjustRef.current) return;

    recenterIfNeeded(el);
    commitCenteredValue(el);

    if (scrollEndTimerRef.current) {
      window.clearTimeout(scrollEndTimerRef.current);
    }
    scrollEndTimerRef.current = window.setTimeout(() => {
      if (!scrollerRef.current) return;
      const targetSnap = Math.round(scrollerRef.current.scrollTop / ITEM_HEIGHT) * ITEM_HEIGHT;
      if (Math.abs(scrollerRef.current.scrollTop - targetSnap) > 1) {
        scrollerRef.current.scrollTo({ top: targetSnap, behavior: 'smooth' });
      }
    }, 90);
  };

  useEffect(() => {
    return () => {
      if (scrollEndTimerRef.current) {
        window.clearTimeout(scrollEndTimerRef.current);
      }
    };
  }, []);

  const stepBy = (delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (!shouldLoop) {
      const nextIdx = Math.max(0, Math.min(len - 1, activeLogicalIndex + delta));
      onChange(safeOptions[nextIdx].value);
      el.scrollTo({
        top: getScrollTopForIndex(nextIdx, 0),
        behavior: 'smooth',
      });
      return;
    }

    const centeredGlobal = Math.round(el.scrollTop / ITEM_HEIGHT) + 2;
    const targetGlobal = centeredGlobal + delta;
    const nextLogical = ((targetGlobal % len) + len) % len;
    onChange(safeOptions[nextLogical].value);
    el.scrollTo({
      top: Math.max(0, (targetGlobal - 2) * ITEM_HEIGHT),
      behavior: 'smooth',
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || !dragStateRef.current.active) return;
    const diffY = e.clientY - dragStateRef.current.startY;
    if (Math.abs(diffY) > 4) {
      dragStateRef.current.moved = true;
      el.scrollTop = dragStateRef.current.startScrollTop - diffY;
    }
  };

  const handlePointerUp = () => {
    const el = scrollerRef.current;
    if (!dragStateRef.current.active) return;
    const wasDragged = dragStateRef.current.moved;
    dragStateRef.current.active = false;
    if (wasDragged && el) {
      const snapTop = Math.round(el.scrollTop / ITEM_HEIGHT) * ITEM_HEIGHT;
      el.scrollTo({ top: snapTop, behavior: 'smooth' });
      commitCenteredValue(el);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepBy(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepBy(-1);
    }
  };

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {label && (
        <span className="text-[11px] font-semibold text-[#57534E] mb-1 tracking-tight">
          {label}
        </span>
      )}

      <div className="relative w-full rounded-xl bg-gradient-to-b from-[#E7E2D8] via-[#F4F1EA] to-[#E7E2D8] border border-black/15 overflow-hidden shadow-[inset_0_12px_20px_-10px_rgba(20,20,19,0.20),inset_0_-12px_20px_-10px_rgba(20,20,19,0.20),0_3px_8px_rgba(20,20,19,0.06)]">
        {/* Top / bottom cylindrical drum curvature shading */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[58px] z-20 bg-gradient-to-b from-[#E5E0D5] via-[#EFECE4]/88 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[58px] z-20 bg-gradient-to-t from-[#E5E0D5] via-[#EFECE4]/88 to-transparent"
        />

        {/* Floating 3D center selection lens */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 top-[68px] h-[34px] z-10 rounded-lg bg-white border border-[#A8541D]/45 shadow-[0_4px_12px_rgba(20,20,19,0.12),inset_0_1px_0_rgba(255,255,255,1)]"
        />

        {/* Subtle compact nudge controls */}
        <button
          type="button"
          onClick={() => stepBy(-1)}
          aria-label={`Anterior en ${ariaLabel}`}
          className="absolute top-0.5 left-1/2 -translate-x-1/2 z-30 h-5 w-10 rounded-full flex items-center justify-center text-[#57534E]/80 hover:text-[#141413] hover:bg-white/80 transition-colors"
        >
          <ChevronUp className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => stepBy(1)}
          aria-label={`Siguiente en ${ariaLabel}`}
          className="absolute bottom-0.5 left-1/2 -translate-x-1/2 z-30 h-5 w-10 rounded-full flex items-center justify-center text-[#57534E]/80 hover:text-[#141413] hover:bg-white/80 transition-colors"
        >
          <ChevronDown className="w-3 h-3" />
        </button>

        {/* Scrollable 5-row drum (5 * 34px = 170px) */}
        <div
          ref={scrollerRef}
          role="listbox"
          tabIndex={0}
          aria-label={ariaLabel}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="relative z-20 h-[170px] overflow-y-auto snap-y snap-mandatory cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#A8541D] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {!shouldLoop && <div className="h-[68px] shrink-0" aria-hidden="true" />}

          {repeatedItems.map((item) => {
            const isSelected = item.value === value;
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  if (dragStateRef.current.moved) return;
                  onChange(item.value);
                  const el = scrollerRef.current;
                  if (el) {
                    const globalIdx = item.cycle * len + item.logicalIndex;
                    const targetTop = shouldLoop
                      ? Math.max(0, (globalIdx - 2) * ITEM_HEIGHT)
                      : item.logicalIndex * ITEM_HEIGHT;
                    el.scrollTo({ top: targetTop, behavior: 'smooth' });
                  }
                }}
                className={`w-full h-[34px] px-2 snap-start flex flex-col items-center justify-center transition-all duration-100 ${
                  isSelected
                    ? 'text-[#141413] font-semibold scale-100'
                    : 'text-[#6E6A63] opacity-65 hover:opacity-95 scale-[0.90]'
                }`}
              >
                <span className="text-xs sm:text-sm font-mono tabular-nums truncate max-w-full leading-none">
                  {item.label}
                </span>
                {item.sublabel && (
                  <span className="text-[9px] text-[#A8541D] font-medium leading-none mt-0.5 truncate max-w-full">
                    {item.sublabel}
                  </span>
                )}
              </button>
            );
          })}

          {!shouldLoop && <div className="h-[68px] shrink-0" aria-hidden="true" />}
        </div>
      </div>
    </div>
  );
};

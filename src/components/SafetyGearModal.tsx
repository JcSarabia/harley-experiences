import React, { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Plus, RotateCw, Shield, X } from 'lucide-react';
import {
  calculateGearPricing,
  COMPLIMENTARY_GEAR_IDS,
  SAFETY_GEAR_CATALOG,
} from '../data/catalog';
import { SafetyGearCategory, SelectedGearEntry } from '../types';
import { SegmentedControl } from './AppleControls';
import { PhotoWatermark, SafeImage } from './HarleyLogo';

interface SafetyGearModalProps {
  isOpen: boolean;
  isEscapadaMode: boolean;
  rentalDays?: number;
  initialSelection: SelectedGearEntry[];
  onClose: () => void;
  onSaveSelection: (selection: SelectedGearEntry[]) => void;
}

type FilterTab = 'todos' | SafetyGearCategory;

export const SafetyGearModal: React.FC<SafetyGearModalProps> = ({
  isOpen,
  isEscapadaMode,
  rentalDays = 1,
  initialSelection,
  onClose,
  onSaveSelection,
}) => {
  const billableDays = Math.max(1, Math.round(rentalDays || 1));
  const [filterTab, setFilterTab] = useState<FilterTab>('todos');
  const [selectionMap, setSelectionMap] = useState<
    Record<string, { quantity: number; size: string }>
  >({});
  const [flippedItems, setFlippedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    const initial: Record<string, { quantity: number; size: string }> = {};
    for (const item of SAFETY_GEAR_CATALOG) {
      const existing = initialSelection.find((e) => e.itemId === item.id);
      initial[item.id] = {
        quantity: existing ? existing.quantity : 0,
        size: existing ? existing.size : item.sizes[1] || item.sizes[0] || '',
      };
    }
    setSelectionMap(initial);
    setFlippedItems({});
  }, [isOpen, initialSelection]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredItems = useMemo(() => {
    if (filterTab === 'todos') return SAFETY_GEAR_CATALOG;
    return SAFETY_GEAR_CATALOG.filter((item) => item.category === filterTab);
  }, [filterTab]);

  const { activeEntries, pricing } = useMemo(() => {
    const entries: SelectedGearEntry[] = [];
    for (const item of SAFETY_GEAR_CATALOG) {
      const state = selectionMap[item.id];
      if (state && state.quantity > 0) {
        entries.push({
          itemId: item.id,
          quantity: state.quantity,
          size: state.size,
        });
      }
    }
    return {
      activeEntries: entries,
      pricing: calculateGearPricing(entries, isEscapadaMode, billableDays),
    };
  }, [selectionMap, isEscapadaMode, billableDays]);

  if (!isOpen) return null;

  const updateQuantity = (itemId: string, delta: number) => {
    const catalogItem = SAFETY_GEAR_CATALOG.find((g) => g.id === itemId);
    const defaultSize = catalogItem ? catalogItem.sizes[1] || catalogItem.sizes[0] || '' : '';
    setSelectionMap((prev) => {
      const current = prev[itemId] || { quantity: 0, size: defaultSize };
      const nextQty = Math.max(0, Math.min(4, current.quantity + delta));
      return {
        ...prev,
        [itemId]: { ...current, quantity: nextQty },
      };
    });
  };

  const updateSize = (itemId: string, size: string) => {
    setSelectionMap((prev) => {
      const current = prev[itemId] || { quantity: 1, size };
      return {
        ...prev,
        [itemId]: { ...current, size },
      };
    });
  };

  const toggleBackView = (itemId: string) => {
    setFlippedItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const applyQuickPreset = (preset: 'free-pack' | 'sena-duo' | 'clear') => {
    const next: Record<string, { quantity: number; size: string }> = {};
    for (const item of SAFETY_GEAR_CATALOG) {
      const defaultSize = item.sizes[1] || item.sizes[0] || '';
      if (preset === 'clear') {
        next[item.id] = { quantity: 0, size: defaultSize };
      } else if (preset === 'free-pack') {
        const qty = COMPLIMENTARY_GEAR_IDS.has(item.id) ? 1 : 0;
        next[item.id] = { quantity: qty, size: defaultSize };
      } else {
        const qty =
          item.id === 'casco-sena-intercom' || item.id === 'guantes-degend-piel' ? 2 : 0;
        next[item.id] = { quantity: qty, size: defaultSize };
      }
    }
    setSelectionMap(next);
  };

  const handleSave = () => {
    onSaveSelection(activeEntries);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#141413]/55 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-gear-modal-title"
    >
      <div className="relative w-full max-w-4xl bg-[#FAF9F6] border border-black/12 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/8 bg-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#A8541D] font-medium">
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEscapadaMode
                  ? 'Pack cortesía incluido con tu escapada: 1× Casco Jet + 1× Guantes Degend'
                  : 'Modalidad solo moto: casco y guantes tienen cargo (cortesía solo en escapada con hotel)'}
              </span>
            </div>
            <h2
              id="safety-gear-modal-title"
              className="text-xl sm:text-2xl font-serif font-semibold text-[#141413] truncate"
            >
              Cascos Sena y Material de Seguridad
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selección de equipamiento"
            className="h-10 w-10 rounded-full bg-[#F1EEE7] hover:bg-[#E5E0D5] flex items-center justify-center text-[#141413] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter & Quick Presets */}
        <div className="px-6 py-3.5 bg-[#F6F4EF] border-b border-black/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="w-full sm:w-auto sm:min-w-[360px]">
            <SegmentedControl
              ariaLabel="Filtrar material de seguridad"
              value={filterTab}
              onChange={(v) => setFilterTab(v as FilterTab)}
              options={[
                { value: 'todos', label: 'Todo' },
                { value: 'cascos', label: 'Cascos Sena / Jet' },
                { value: 'equipamiento', label: 'Chaquetas, Vaqueros y Guantes' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => applyQuickPreset('free-pack')}
              className="px-3 py-1.5 rounded-full bg-[#141413] text-[#FAF9F6] hover:bg-[#2B2927] font-medium transition-colors whitespace-nowrap"
            >
              {isEscapadaMode ? 'Pack cortesía (Incluido)' : '1× Jet + 1× Guantes (11 €/día)'}
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset('sena-duo')}
              className="px-3 py-1.5 rounded-full bg-white border border-black/12 text-[#141413] hover:border-[#A8541D] font-medium transition-colors whitespace-nowrap"
            >
              2× Sena + Guantes
            </button>
            {pricing.totalUnits > 0 && (
              <button
                type="button"
                onClick={() => applyQuickPreset('clear')}
                className="px-3 py-1.5 rounded-full text-[#615D57] hover:text-[#141413] transition-colors whitespace-nowrap"
              >
                Vaciar
              </button>
            )}
          </div>
        </div>

        {/* Product Grid */}
        <div className="p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const state = selectionMap[item.id] || {
                quantity: 0,
                size: item.sizes[1] || item.sizes[0] || '',
              };
              const isSelected = state.quantity > 0;
              const isComplimentary = isEscapadaMode && COMPLIMENTARY_GEAR_IDS.has(item.id);
              const isComplimentaryItemType = COMPLIMENTARY_GEAR_IDS.has(item.id);
              const showingBack = Boolean(flippedItems[item.id] && item.backImage);
              const displayedSrc = showingBack && item.backImage ? item.backImage : item.image;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl bg-white border p-4 transition-all duration-150 ${
                    isSelected
                      ? 'border-[#141413] shadow-[0_4px_14px_rgba(20,20,19,0.08)]'
                      : 'border-black/10 hover:border-black/20'
                  }`}
                >
                  <div>
                    <div className="relative aspect-square rounded-xl bg-white border border-black/6 overflow-hidden mb-3 flex items-center justify-center p-3">
                      <SafeImage
                        src={displayedSrc}
                        alt={item.name}
                        className="w-full h-full object-contain"
                      />
                      <PhotoWatermark className="bottom-2 left-2 w-14 sm:w-16" />
                      {isComplimentary && (
                        <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-[#141413] text-[#FAF9F6] text-[10px] font-semibold tracking-tight">
                          Pack cortesía · Incluido
                        </span>
                      )}
                      {item.backImage && (
                        <button
                          type="button"
                          onClick={() => toggleBackView(item.id)}
                          className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-[#F6F4EF]/95 hover:bg-[#EAE6DD] border border-black/10 text-[11px] font-medium text-[#141413] inline-flex items-center gap-1 transition-colors"
                        >
                          <RotateCw className="w-3 h-3 text-[#A8541D]" />
                          <span>{showingBack ? 'Frontal' : 'Trasera'}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#141413] leading-snug">
                        {item.name}
                      </h3>
                      <div className="text-right shrink-0">
                        {isComplimentary ? (
                          <span className="text-xs font-semibold text-[#15803D] bg-[#15803D]/10 px-2 py-0.5 rounded-full">
                            Incluido
                          </span>
                        ) : (
                          <span className="text-sm font-mono font-semibold tabular-nums text-[#A8541D]">
                            {item.dailyRateEur} €/día
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#615D57] mt-1 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-black/8 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#615D57]">
                        {isComplimentary
                          ? `1.ª ud. cortesía en escapada (extra +${item.dailyRateEur} €/día)`
                          : isComplimentaryItemType
                            ? `Con cargo en solo moto (${item.dailyRateEur} €/día)`
                            : `Precio por día (${billableDays} ${billableDays === 1 ? 'día' : 'días'})`}
                      </span>

                      <div className="inline-flex items-center gap-1.5 bg-[#F6F4EF] border border-black/8 rounded-full p-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          disabled={state.quantity === 0}
                          aria-label={`Quitar una unidad de ${item.name}`}
                          className="h-7 w-7 rounded-full flex items-center justify-center text-[#141413] hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono font-semibold tabular-nums text-[#141413]">
                          {state.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          disabled={state.quantity >= 4}
                          aria-label={`Añadir una unidad de ${item.name}`}
                          className="h-7 w-7 rounded-full flex items-center justify-center bg-[#141413] text-[#FAF9F6] hover:bg-[#2B2927] disabled:opacity-30 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isSelected && !isComplimentary && item.sizes.length > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#615D57]">
                          {item.sizes.length === 1 ? 'Talla única disponible' : 'Talla orientativa'}
                        </span>
                        {item.sizes.length === 1 ? (
                          <span className="min-w-[28px] h-6 px-2 rounded-md bg-[#141413] text-[#FAF9F6] text-[11px] font-mono font-semibold inline-flex items-center justify-center">
                            {item.sizes[0]}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1">
                            {item.sizes.map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => updateSize(item.id, sz)}
                                className={`min-w-[28px] h-6 px-1.5 rounded-md text-[11px] font-mono transition-colors ${
                                  state.size === sz
                                    ? 'bg-[#141413] text-[#FAF9F6] font-semibold'
                                    : 'bg-[#F6F4EF] text-[#615D57] hover:text-[#141413]'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer Bar */}
        <div className="px-6 py-4 bg-white border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-xs text-[#615D57]">
              {pricing.totalUnits === 0
                ? 'Selecciona al menos una prenda o casco'
                : `${pricing.totalUnits} ${
                    pricing.totalUnits === 1 ? 'artículo seleccionado' : 'artículos seleccionados'
                  }${
                    pricing.hasComplimentaryPack
                      ? ` · Pack cortesía incluido (${billableDays} ${billableDays === 1 ? 'día' : 'días'})`
                      : isEscapadaMode
                        ? ` · Tarifa por día (${billableDays} ${billableDays === 1 ? 'día' : 'días'})`
                        : ` · Sin cortesía en solo moto (${billableDays} ${billableDays === 1 ? 'día' : 'días'})`
                  }`}
            </p>
            <p className="text-lg font-mono font-semibold tabular-nums text-[#141413]">
              {isEscapadaMode ? 'Equipamiento adicional:' : 'Cascos y equipamiento:'}{' '}
              <span className="text-[#A8541D]">{pricing.netTotalEur} €</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full text-sm text-[#615D57] hover:text-[#141413] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#141413] hover:bg-[#2B2927] text-[#FAF9F6] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>
                {pricing.totalUnits > 0
                  ? `Confirmar (${pricing.netTotalEur} €)`
                  : 'Continuar sin equipamiento'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

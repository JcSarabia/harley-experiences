import React from 'react';

interface AppleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  priceLabel?: string;
  id?: string;
}

export const AppleSwitch: React.FC<AppleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  priceLabel,
  id,
}) => {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-full min-h-[58px] flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D] ${
        checked
          ? 'bg-white border-[#A8541D]/60 shadow-[0_1px_4px_rgba(168,84,29,0.08)]'
          : 'bg-white border-black/10 hover:border-black/20'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-[#141413]">{label}</span>
          {priceLabel && (
            <span className="text-xs font-mono tabular-nums text-[#A8541D] font-medium">
              {priceLabel}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 text-xs text-[#615D57] leading-relaxed">{description}</p>
        )}
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
          checked ? 'bg-[#A8541D]' : 'bg-[#D6D2C9]'
        }`}
      >
        <span
          className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  const usesMultiRowGrid = options.length >= 5;
  const gridClass =
    options.length === 6
      ? 'grid grid-cols-2 sm:grid-cols-3 gap-1 p-1 bg-[#EAE6DD] border border-black/8 rounded-xl'
      : options.length >= 5
        ? 'grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 bg-[#EAE6DD] border border-black/8 rounded-xl'
        : 'grid gap-1 p-1 bg-[#EAE6DD] border border-black/8 rounded-xl';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={gridClass}
      style={
        usesMultiRowGrid
          ? undefined
          : { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
      }
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[42px] px-2.5 sm:px-3 py-2 rounded-lg text-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8541D] ${
              active
                ? 'bg-white text-[#141413] shadow-[0_1px_3px_rgba(20,20,19,0.10)]'
                : 'text-[#615D57] hover:text-[#141413]'
            }`}
          >
            <span className="block text-xs font-semibold whitespace-nowrap truncate">
              {option.label}
            </span>
            {option.sublabel && (
              <span
                className={`block text-[11px] font-mono tabular-nums whitespace-nowrap truncate mt-0.5 ${
                  active ? 'text-[#A8541D]' : 'text-[#78746D]'
                }`}
              >
                {option.sublabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

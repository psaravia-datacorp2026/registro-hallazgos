import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  Ship,
  Compass,
  Layers,
  MoreHorizontal,
  Check,
  X,
} from 'lucide-react';
import { PRODUCT_OPTIONS, QUESTION_TOOLTIPS } from '../../data/formConfig';
import { ProductOption } from '../../types/finding';
import { QuestionTooltip } from './QuestionTooltip';

interface ProductSelectorProps {
  value: ProductOption | '';
  onChange: (nextValue: ProductOption | '') => void;
  disabled?: boolean;
}

const PRODUCT_ICONS: Record<ProductOption, React.ComponentType<{ className?: string }>> = {
  Datasur: BarChart3,
  ImexDBusiness: Ship,
  'Datlas / EXIM': Compass,
  'Transversal / Datacorp': Layers,
  Otro: MoreHorizontal,
};

export const ProductSelector: React.FC<ProductSelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const handleToggle = (optionValue: ProductOption) => {
    if (disabled) return;
    if (value === optionValue) {
      onChange('');
    } else {
      onChange(optionValue);
    }
  };

  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#14213D]">
          <span>¿Con qué producto o servicio se relaciona?</span>
          <QuestionTooltip
            content={QUESTION_TOOLTIPS.product}
            questionLabel="¿Con qué producto o servicio se relaciona?"
          />
        </legend>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-[#526382] transition hover:bg-[#DDEEFF]/80 hover:text-[#14294D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>Quitar selección</span>
          </button>
        )}
      </div>

      {/* Balanced 6-column grid on sm+: 3 products on top row (2 cols each), 2 on bottom row (3 cols each) */}
      <div
        role="group"
        aria-label="¿Con qué producto o servicio se relaciona?"
        className="grid grid-cols-1 gap-2 sm:grid-cols-6"
      >
        {PRODUCT_OPTIONS.map((option, idx) => {
          const isSelected = value === option.value;
          const Icon = PRODUCT_ICONS[option.value];
          const colSpanClass = idx < 3 ? 'sm:col-span-2' : 'sm:col-span-3';

          return (
            <motion.button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleToggle(option.value)}
              whileTap={prefersReducedMotion || disabled ? undefined : { scale: 0.985 }}
              className={[
                colSpanClass,
                'group relative flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] font-semibold transition-all duration-180 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-1 cursor-pointer',
                isSelected
                  ? 'border-[#1689F8] bg-[#EAF4FF] text-[#0B1326] shadow-[0_6px_16px_-6px_rgba(22,137,248,0.32)] ring-1 ring-[#1689F8]'
                  : 'border-[#14294D]/15 bg-white/90 text-[#14213D] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] hover:border-[#1689F8]/55 hover:bg-white hover:shadow-sm',
                disabled ? 'opacity-60 cursor-not-allowed' : '',
              ].join(' ')}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className={[
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors',
                    isSelected
                      ? 'bg-[#1689F8] text-white'
                      : 'bg-[#EAF4FF] text-[#14294D] group-hover:bg-[#DDEEFF] group-hover:text-[#1689F8]',
                  ].join(' ')}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="leading-snug">{option.label}</span>
              </span>

              <span
                className={[
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all',
                  isSelected
                    ? 'border-[#1689F8] bg-[#1689F8] text-white'
                    : 'border-[#526382]/35 bg-transparent group-hover:border-[#1689F8]/60',
                ].join(' ')}
                aria-hidden="true"
              >
                {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
            </motion.button>
          );
        })}
      </div>
    </fieldset>
  );
};

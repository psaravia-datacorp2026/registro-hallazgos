import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { QUESTION_TOOLTIPS, SOURCE_OPTIONS } from '../../data/formConfig';
import { SourceOption } from '../../types/finding';
import { QuestionTooltip } from './QuestionTooltip';

interface SourceSelectorProps {
  value: SourceOption | '';
  onChange: (nextValue: SourceOption | '') => void;
  disabled?: boolean;
}

export const SourceSelector: React.FC<SourceSelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const handleToggle = (option: SourceOption) => {
    if (disabled) return;
    if (value === option) {
      onChange('');
    } else {
      onChange(option);
    }
  };

  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#14213D]">
          <span>¿De dónde surge el hallazgo?</span>
          <QuestionTooltip
            content={QUESTION_TOOLTIPS.source}
            questionLabel="¿De dónde surge el hallazgo?"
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

      <div
        role="group"
        aria-label="¿De dónde surge el hallazgo?"
        className="flex flex-wrap gap-2"
      >
        {SOURCE_OPTIONS.map((option) => {
          const isSelected = value === option;

          return (
            <motion.button
              key={option}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleToggle(option)}
              whileTap={prefersReducedMotion || disabled ? undefined : { scale: 0.98 }}
              className={[
                'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-[13px] font-semibold transition-all duration-180 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-1 cursor-pointer',
                isSelected
                  ? 'border-[#1689F8] bg-[#14294D] text-white shadow-[0_6px_16px_-6px_rgba(20,41,77,0.38)]'
                  : 'border-[#14294D]/15 bg-white/90 text-[#14213D] hover:border-[#1689F8]/55 hover:bg-white hover:shadow-sm',
                disabled ? 'opacity-60 cursor-not-allowed' : '',
              ].join(' ')}
            >
              {isSelected && (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" aria-hidden="true" />
              )}
              <span>{option}</span>
            </motion.button>
          );
        })}
      </div>
    </fieldset>
  );
};

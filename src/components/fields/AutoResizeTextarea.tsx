import React, { useEffect, useRef } from 'react';
import { QuestionTooltip } from './QuestionTooltip';

interface AutoResizeTextareaProps {
  id: string;
  label: string;
  placeholder: string;
  tooltipText: string;
  value: string;
  onChange: (nextValue: string) => void;
  maxLength?: number;
  disabled?: boolean;
}

export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  id,
  label,
  placeholder,
  tooltipText,
  value,
  onChange,
  maxLength = 6000,
  disabled = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(76, el.scrollHeight)}px`;
  }, [value, placeholder]);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center gap-1.5">
        <label
          htmlFor={id}
          className="text-[15px] font-bold text-[#14213D]"
        >
          {label}
        </label>
        <QuestionTooltip content={tooltipText} questionLabel={label} />
      </div>

      <textarea
        ref={textareaRef}
        id={id}
        name={id}
        rows={2}
        maxLength={maxLength}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="dc-input-field w-full resize-none overflow-hidden rounded-xl px-3.5 py-2.5 text-sm leading-relaxed text-[#14213D] disabled:opacity-60"
      />
    </div>
  );
};

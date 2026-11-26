import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CircleHelp } from 'lucide-react';

interface QuestionTooltipProps {
  content: string;
  questionLabel: string;
}

type HorizontalAlign = 'left' | 'center' | 'right';
type VerticalPlacement = 'top' | 'bottom';

export const QuestionTooltip: React.FC<QuestionTooltipProps> = ({
  content,
  questionLabel,
}) => {
  const tooltipId = useId();
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [hAlign, setHAlign] = useState<HorizontalAlign>('center');
  const [vPlacement, setVPlacement] = useState<VerticalPlacement>('top');

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn || typeof window === 'undefined') return;

    const rect = btn.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const halfTooltip = 145; // Half of ~280px max width + safety margin

    if (rect.left < halfTooltip) {
      setHAlign('left');
    } else if (viewportWidth - rect.right < halfTooltip) {
      setHAlign('right');
    } else {
      setHAlign('center');
    }

    if (rect.top < 115) {
      setVPlacement('bottom');
    } else {
      setVPlacement('top');
    }
  }, []);

  const openTooltip = useCallback(() => {
    updatePosition();
    setIsOpen(true);
  }, [updatePosition]);

  const closeTooltip = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Close on outside tap/click (mobile & desktop) and Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  const horizontalClasses =
    hAlign === 'left'
      ? '-left-2'
      : hAlign === 'right'
      ? '-right-2'
      : 'left-1/2 -translate-x-1/2';

  const verticalClasses =
    vPlacement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';

  const initialY = vPlacement === 'top' ? 5 : -5;

  return (
    <span
      ref={containerRef}
      onMouseEnter={openTooltip}
      onMouseLeave={closeTooltip}
      className="relative inline-flex items-center align-middle"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Ayuda sobre: ${questionLabel}`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onFocus={openTooltip}
        onBlur={closeTooltip}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isOpen) {
            closeTooltip();
          } else {
            openTooltip();
          }
        }}
        className={[
          'inline-flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer',
          isOpen
            ? 'text-[#1689F8]'
            : 'text-[#526382] hover:text-[#1689F8] focus-visible:text-[#1689F8]',
        ].join(' ')}
      >
        <CircleHelp className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: initialY, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: initialY, scale: 0.98 }
            }
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={[
              'pointer-events-none absolute z-50 block w-max max-w-[min(280px,calc(100vw-2.5rem))] rounded-xl border border-white/20 bg-[#0B1326]/95 px-3.5 py-2.5 text-left text-xs font-normal leading-relaxed text-[#F8FAFF] shadow-[0_14px_32px_-6px_rgba(11,19,38,0.45)] backdrop-blur-xl',
              horizontalClasses,
              verticalClasses,
            ].join(' ')}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

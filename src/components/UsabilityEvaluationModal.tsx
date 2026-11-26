import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Loader2, X } from 'lucide-react';
import { LikertRating } from '../types/finding';

export interface EvaluationFormValues {
  easeRating: LikertRating | null;
  clarityRating: LikertRating | null;
  speedRating: LikertRating | null;
  openComment: string;
}

interface UsabilityEvaluationModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmitEvaluation: (values: EvaluationFormValues) => void;
  onSkipEvaluation: (values: EvaluationFormValues) => void;
}

interface ScaleQuestionConfig {
  key: 'easeRating' | 'clarityRating' | 'speedRating';
  question: string;
  minLabel: string;
  maxLabel: string;
}

const SCALE_QUESTIONS: ScaleQuestionConfig[] = [
  {
    key: 'easeRating',
    question: '¿Qué tan fácil fue completar el formulario?',
    minLabel: '1: Muy difícil.',
    maxLabel: '5: Muy fácil.',
  },
  {
    key: 'clarityRating',
    question: '¿Qué tan claras te parecieron las preguntas?',
    minLabel: '1: Nada claras.',
    maxLabel: '5: Muy claras.',
  },
  {
    key: 'speedRating',
    question: '¿Qué tan rápido sentiste que fue completarlo?',
    minLabel: '1: Muy lento.',
    maxLabel: '5: Muy rápido.',
  },
];

const SCALE_VALUES: LikertRating[] = [1, 2, 3, 4, 5];

export const UsabilityEvaluationModal: React.FC<UsabilityEvaluationModalProps> = ({
  isOpen,
  isSubmitting,
  errorMessage,
  onSubmitEvaluation,
  onSkipEvaluation,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const modalRef = useRef<HTMLDivElement | null>(null);
  const firstFocusRef = useRef<HTMLButtonElement | null>(null);

  const [values, setValues] = useState<EvaluationFormValues>({
    easeRating: null,
    clarityRating: null,
    speedRating: null,
    openComment: '',
  });

  // Reset internal evaluation form whenever modal opens for a new participation
  useEffect(() => {
    if (isOpen) {
      setValues({
        easeRating: null,
        clarityRating: null,
        speedRating: null,
        openComment: '',
      });
      // Move focus inside modal shortly after entry
      const timer = setTimeout(() => {
        firstFocusRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Keyboard accessibility: Escape closes/skips modal, Tab traps focus inside
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onSkipEvaluation(values);
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onSkipEvaluation, values]);

  const handleToggleScale = (
    key: 'easeRating' | 'clarityRating' | 'speedRating',
    rating: LikertRating
  ) => {
    if (isSubmitting) return;
    setValues((prev) => ({
      ...prev,
      [key]: prev[key] === rating ? null : rating,
    }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    onSubmitEvaluation(values);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="evaluation-modal-overlay"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={() => {
            if (!isSubmitting) {
              onSkipEvaluation(values);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1326]/65 p-3 sm:p-5 backdrop-blur-md"
        >
          <motion.div
            ref={modalRef}
            key="evaluation-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="evaluation-modal-title"
            aria-describedby="evaluation-modal-desc"
            initial={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.95, y: 14 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="dc-glass-modal dc-custom-scroll relative flex max-h-[calc(100dvh-1.75rem)] w-full max-w-xl flex-col overflow-y-auto rounded-3xl p-5 sm:p-7 text-[#14213D]"
          >
            {/* Top Bar: Saved Pill + Close Button */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1689F8]/30 bg-[#EAF4FF] px-3 py-1 text-xs font-bold text-[#14294D]">
                <Check className="h-3.5 w-3.5 text-[#1689F8]" aria-hidden="true" />
                <span>Hallazgo guardado previamente</span>
              </span>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onSkipEvaluation(values)}
                aria-label="Cerrar evaluación"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#14294D]/12 bg-[#EAF4FF]/80 text-[#14294D] transition hover:bg-[#DDEEFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Header */}
            <div className="space-y-1.5">
              <h2
                id="evaluation-modal-title"
                className="text-xl font-extrabold tracking-tight text-[#0B1326] sm:text-2xl"
              >
                ¿Cómo fue tu experiencia?
              </h2>
              <p
                id="evaluation-modal-desc"
                className="text-xs sm:text-sm leading-relaxed text-[#526382]"
              >
                Queremos mejorar este formulario, no evaluar tu desempeño. Agradecemos que seas sincero con tus respuestas.
              </p>
            </div>

            {/* Evaluation Form */}
            <form onSubmit={handleFormSubmit} noValidate className="mt-5 space-y-5">
              {/* Preguntas 1, 2 y 3 — Escalas del 1 al 5 en azul corporativo */}
              {SCALE_QUESTIONS.map((item, qIdx) => {
                const selectedValue = values[item.key];

                return (
                  <fieldset
                    key={item.key}
                    className="space-y-2 rounded-2xl border border-[#14294D]/10 bg-white/75 p-3.5 sm:p-4"
                    disabled={isSubmitting}
                  >
                    <legend className="px-1 text-sm font-bold text-[#14213D]">
                      {item.question}
                    </legend>

                    <div
                      role="group"
                      aria-label={item.question}
                      className="grid grid-cols-5 gap-2"
                    >
                      {SCALE_VALUES.map((num, nIdx) => {
                        const isSelected = selectedValue === num;
                        const isFirstButton = qIdx === 0 && nIdx === 0;

                        return (
                          <motion.button
                            ref={isFirstButton ? firstFocusRef : undefined}
                            key={num}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={`${num} de 5`}
                            onClick={() => handleToggleScale(item.key, num)}
                            whileTap={
                              prefersReducedMotion || isSubmitting
                                ? undefined
                                : { scale: 0.96 }
                            }
                            className={[
                              'flex h-11 items-center justify-center rounded-xl border text-sm font-extrabold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-1 cursor-pointer',
                              isSelected
                                ? 'border-[#1689F8] bg-[#14294D] text-white shadow-[0_6px_16px_-4px_rgba(20,41,77,0.35)] ring-1 ring-[#1689F8]'
                                : 'border-[#14294D]/18 bg-white text-[#14213D] hover:border-[#1689F8]/60 hover:bg-[#EAF4FF]/60',
                            ].join(' ')}
                          >
                            {num}
                          </motion.button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold text-[#526382]">
                      <span>{item.minLabel}</span>
                      <span>{item.maxLabel}</span>
                    </div>
                  </fieldset>
                );
              })}

              {/* Pregunta 4 — ¿Hubo algo que no entendiste o que cambiarías? */}
              <div className="space-y-1.5">
                <label
                  htmlFor="evaluation-open-comment"
                  className="block text-sm font-bold text-[#14213D]"
                >
                  ¿Hubo algo que no entendiste o que cambiarías?
                </label>
                <textarea
                  id="evaluation-open-comment"
                  name="openComment"
                  rows={3}
                  maxLength={4000}
                  disabled={isSubmitting}
                  value={values.openComment}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, openComment: e.target.value }))
                  }
                  placeholder="Cuéntanos tu experiencia o sugerencias..."
                  className="w-full resize-y rounded-xl border border-[#14294D]/18 bg-white/90 px-3.5 py-2.5 text-sm text-[#14213D] placeholder-[#526382]/65 shadow-inner transition hover:border-[#1689F8]/50 focus:border-[#1689F8] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#1689F8]/15"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#14294D]/25 bg-[#EAF4FF] px-3.5 py-2.5 text-xs font-medium text-[#0B1326]"
                >
                  {errorMessage}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-[#14294D]/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onSkipEvaluation(values)}
                  className="inline-flex items-center justify-center rounded-xl border border-[#14294D]/18 bg-[#EAF4FF]/75 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#14294D] transition hover:bg-[#DDEEFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer disabled:opacity-50"
                >
                  Omitir evaluación
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#14294D] to-[#1689F8] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(22,137,248,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-1 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>Enviar evaluación</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

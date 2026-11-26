import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, MessageSquarePlus } from 'lucide-react';

interface SubmissionConfirmationProps {
  isModalOpen: boolean;
  onOpenEvaluationModal: () => void;
}

export const SubmissionConfirmation: React.FC<SubmissionConfirmationProps> = ({
  isModalOpen,
  onOpenEvaluationModal,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-6">
      <motion.section
        initial={
          prefersReducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: 14, scale: 0.98 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        role="status"
        aria-live="polite"
        className="dc-glass-surface mx-auto w-full max-w-lg rounded-3xl px-6 py-10 sm:px-9 sm:py-11 text-center space-y-5"
      >
        {/* Animated Check Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#1689F8] to-[#14294D] text-white shadow-[0_12px_28px_-6px_rgba(22,137,248,0.45)]">
          <motion.div
            initial={
              prefersReducedMotion ? { scale: 1 } : { scale: 0, rotate: -20 }
            }
            animate={{ scale: 1, rotate: 0 }}
            transition={{
              type: 'spring',
              stiffness: 280,
              damping: 18,
              delay: prefersReducedMotion ? 0 : 0.08,
            }}
          >
            <Check className="h-8 w-8 stroke-[2.75]" aria-hidden="true" />
          </motion.div>
        </div>

        {/* Confirmation Title & Message */}
        <div className="space-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#0B1326] sm:text-3xl">
            ¡Hallazgo registrado!
          </h2>
          <p className="mx-auto max-w-md text-sm sm:text-base leading-relaxed text-[#526382]">
            Gracias por compartir esta información con el equipo de Innovación.
          </p>
        </div>

        {/* Fallback button if modal isn't open yet */}
        {!isModalOpen && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenEvaluationModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#14294D] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0B1326] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
              <span>Abrir breve evaluación de experiencia</span>
            </button>
          </div>
        )}
      </motion.section>
    </div>
  );
};

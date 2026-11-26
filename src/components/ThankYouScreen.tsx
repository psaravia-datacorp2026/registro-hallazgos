import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, RotateCcw } from 'lucide-react';

interface ThankYouScreenProps {
  onRegisterAnother: () => void;
}

export const ThankYouScreen: React.FC<ThankYouScreenProps> = ({
  onRegisterAnother,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex min-h-[62vh] items-center justify-center py-6">
      <motion.section
        initial={
          prefersReducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: 14, scale: 0.98 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby="final-thank-you-title"
        className="dc-glass-surface mx-auto w-full max-w-lg rounded-3xl px-6 py-10 sm:px-10 sm:py-12 text-center space-y-6"
      >
        {/* Brief, Elegant & Satisfying Animated Confirmation Icon */}
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.75, opacity: 0.6 }}
              animate={{ scale: 1.35, opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 rounded-full bg-[#1689F8]/25"
            />
          )}
          <motion.div
            initial={
              prefersReducedMotion
                ? { scale: 1, opacity: 1 }
                : { scale: 0.65, opacity: 0 }
            }
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              type: 'spring',
              stiffness: 260,
              damping: 18,
              delay: prefersReducedMotion ? 0 : 0.06,
            }}
            className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#1689F8] to-[#14294D] text-white shadow-[0_14px_30px_-8px_rgba(22,137,248,0.45)]"
          >
            <Check className="h-8 w-8 stroke-[2.75]" aria-hidden="true" />
          </motion.div>
        </div>

        {/* Centered Title & Thank-You Text */}
        <div className="space-y-2.5">
          <h2
            id="final-thank-you-title"
            className="text-2xl font-extrabold tracking-tight text-[#0B1326] sm:text-3xl"
          >
            Gracias por ayudarnos a mejorar.
          </h2>
          <p className="mx-auto max-w-md text-sm sm:text-base leading-relaxed text-[#526382]">
            Tu participación nos ayudará a construir una mejor experiencia de registro de hallazgos.
          </p>
        </div>

        {/* Action: Registrar otro hallazgo */}
        <div className="pt-2">
          <motion.button
            type="button"
            onClick={onRegisterAnother}
            whileHover={prefersReducedMotion ? undefined : { y: -1.5 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#14294D]/18 bg-white px-6 py-3 text-sm font-bold text-[#14294D] shadow-xs transition hover:border-[#1689F8] hover:bg-[#EAF4FF]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-2 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-[#1689F8]" aria-hidden="true" />
            <span>Registrar otro hallazgo</span>
          </motion.button>
        </div>
      </motion.section>
    </div>
  );
};

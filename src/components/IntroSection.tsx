import React from 'react';
import { motion, Variants } from 'framer-motion';
import { Clock } from 'lucide-react';
import { isExplicitMockMode } from '../services/submissionService';

interface IntroSectionProps {
  itemVariants: Variants;
}

export const IntroSection: React.FC<IntroSectionProps> = ({ itemVariants }) => {
  const mockMode = isExplicitMockMode();

  return (
    <section aria-labelledby="form-main-title" className="mb-3.5 space-y-2">
      {/* Top Meta Bar: Time Objective (and explicit dev mock indicator only when ?mock=1) */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center justify-between gap-2"
      >
        <div
          className="inline-flex items-center gap-1.5 rounded-full border border-white/95 bg-white/85 px-3 py-1 text-xs font-semibold text-[#14294D] shadow-2xs backdrop-blur-md"
          title="Objetivo de diseño del formulario piloto, no una medición validada"
        >
          <Clock className="h-3.5 w-3.5 text-[#1689F8]" aria-hidden="true" />
          <span>Tiempo objetivo: 1–2 minutos.</span>
        </div>

        {mockMode && (
          <span className="inline-flex items-center rounded-full border border-[#1689F8]/30 bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#14294D]">
            Modo desarrollo visual (?mock=1)
          </span>
        )}
      </motion.div>

      {/* Main Heading & Introductory Description */}
      <motion.div variants={itemVariants} className="space-y-1">
        <h1
          id="form-main-title"
          className="text-2xl font-extrabold tracking-tight text-[#0B1326] sm:text-3xl"
        >
          Comparte un hallazgo
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#526382] sm:text-[15.5px]">
          ¿Detectaste una dificultad, una necesidad o una oportunidad de mejora? Cuéntanos qué ocurrió.
        </p>
      </motion.div>
    </section>
  );
};

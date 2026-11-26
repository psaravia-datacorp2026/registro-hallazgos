import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export type SubmitButtonState = 'idle' | 'submitting' | 'success' | 'error';

interface SubmitButtonProps {
  state: SubmitButtonState;
  disabled?: boolean;
}

export const SubmitButton: React.FC<SubmitButtonProps> = ({
  state,
  disabled = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isBusy = state === 'submitting' || state === 'success' || disabled;

  const getButtonLabel = () => {
    switch (state) {
      case 'submitting':
        return 'Enviando hallazgo...';
      case 'success':
        return '¡Hallazgo registrado!';
      case 'error':
        return 'Reintentar envío de hallazgo';
      default:
        return 'Enviar hallazgo';
    }
  };

  return (
    <motion.button
      type="submit"
      disabled={isBusy}
      whileHover={
        prefersReducedMotion || isBusy
          ? undefined
          : { y: -1.5, boxShadow: '0 14px 28px -8px rgba(22, 137, 248, 0.48)' }
      }
      whileTap={prefersReducedMotion || isBusy ? undefined : { scale: 0.985, y: 0 }}
      className={[
        'inline-flex w-full sm:w-auto min-w-[220px] items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-2',
        state === 'error'
          ? 'bg-[#14294D] hover:bg-[#0B1326] shadow-[0_10px_24px_-6px_rgba(20,41,77,0.4)] cursor-pointer'
          : state === 'success'
          ? 'bg-[#14294D] shadow-[0_10px_24px_-6px_rgba(22,137,248,0.35)] cursor-default'
          : state === 'submitting'
          ? 'bg-[#1689F8]/80 cursor-wait'
          : 'bg-gradient-to-r from-[#14294D] via-[#1258A8] to-[#1689F8] shadow-[0_10px_24px_-6px_rgba(22,137,248,0.4)] hover:brightness-105 cursor-pointer',
      ].join(' ')}
    >
      {state === 'submitting' && (
        <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
      )}
      {state === 'success' && (
        <CheckCircle2 className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
      )}
      {state === 'error' && (
        <AlertCircle className="h-4 w-4 text-[#DDEEFF]" aria-hidden="true" />
      )}
      {state === 'idle' && (
        <Send className="h-4 w-4 text-white" aria-hidden="true" />
      )}
      <span>{getButtonLabel()}</span>
    </motion.button>
  );
};

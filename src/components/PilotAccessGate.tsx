import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { KeyRound, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { verifyPilotAccessCode } from '../services/submissionService';

interface PilotAccessGateProps {
  onSuccess: () => void;
}

export const PilotAccessGate: React.FC<PilotAccessGateProps> = ({ onSuccess }) => {
  const prefersReducedMotion = useReducedMotion();
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isVerifying) return;

    const trimmed = code.trim();
    if (!trimmed) {
      setErrorMessage('Ingresa el código de acceso del piloto para continuar.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    const result = await verifyPilotAccessCode(trimmed);
    setIsVerifying(false);

    if (!result.ok) {
      setErrorMessage(
        result.error ?? 'El código de acceso ingresado no es válido.'
      );
      return;
    }

    onSuccess();
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-6">
      <motion.section
        initial={
          prefersReducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: 12, scale: 0.98 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby="pilot-gate-title"
        className="dc-glass-surface mx-auto w-full max-w-md rounded-3xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4FF] text-[#1689F8] shadow-inner">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1
              id="pilot-gate-title"
              className="text-xl font-extrabold tracking-tight text-[#0B1326]"
            >
              Acceso al piloto interno
            </h1>
            <p className="text-xs text-[#526382]">
              Innovación y Desarrollo · Datacorp
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#526382]">
          Ingresa el código compartido para esta sesión de prueba antes de acceder al formulario de hallazgos.
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="pilot-access-code"
              className="block text-xs font-bold uppercase tracking-wider text-[#14213D]"
            >
              Código de acceso
            </label>
            <input
              id="pilot-access-code"
              name="pilotAccessCode"
              type="password"
              autoComplete="off"
              autoFocus
              disabled={isVerifying}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ingresa el código del piloto"
              className="dc-input-field w-full rounded-xl px-3.5 py-2.5 text-sm text-[#14213D] disabled:opacity-60"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#14294D]/20 bg-[#EAF4FF] px-3 py-2 text-xs text-[#0B1326]"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1689F8]"
                aria-hidden="true"
              />
              <span className="font-medium">{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isVerifying}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#14294D] via-[#1258A8] to-[#1689F8] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(22,137,248,0.4)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verificando acceso...</span>
              </>
            ) : (
              <>
                <span>Continuar al formulario</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </motion.section>
    </div>
  );
};

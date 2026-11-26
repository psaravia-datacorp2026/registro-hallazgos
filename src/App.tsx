import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, Variants } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { FindingForm } from './components/FindingForm';
import { Header } from './components/Header';
import { IntroSection } from './components/IntroSection';
import { PilotAccessGate } from './components/PilotAccessGate';
import { SubmissionConfirmation } from './components/SubmissionConfirmation';
import { ThankYouScreen } from './components/ThankYouScreen';
import {
  EvaluationFormValues,
  UsabilityEvaluationModal,
} from './components/UsabilityEvaluationModal';
import { SubmitButtonState } from './components/fields/SubmitButton';
import { PendingEvidenceFile } from './services/evidenceStorageService';
import {
  checkPilotAuthStatus,
  generateUuid,
  RawFindingInput,
  skipEvaluation,
  submitEvaluation,
  submitFinding,
} from './services/submissionService';

type FlowPhase = 'form' | 'confirmed' | 'thank_you';
type AuthGateState = 'checking' | 'locked' | 'unlocked';

const INITIAL_FORM_DATA: RawFindingInput = {
  reporterName: '',
  product: '',
  source: '',
  whatHappened: '',
  needAndDifficulty: '',
};

const CONTAINER_VARIANTS: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      delayChildren: 0.03,
      staggerChildren: 0.045,
    },
  },
};

const ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
  },
};

const REDUCED_VARIANTS: Variants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0 },
};

export function App() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  // Access gate state (PILOT_CODE protection on server)
  const [authGateState, setAuthGateState] = useState<AuthGateState>('checking');

  // Participation & UX Research internal timing state (same id and token across the session and retries)
  const [participationId, setParticipationId] = useState<string>(() =>
    generateUuid()
  );
  const [participationToken, setParticipationToken] = useState<string>(() =>
    generateUuid()
  );
  const startedAtIsoRef = useRef<string>(new Date().toISOString());
  const firstInteractionAtIsoRef = useRef<string | null>(null);
  const startedAtPerfMsRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const firstInteractionPerfMsRef = useRef<number | null>(null);
  const evaluationStartedPerfMsRef = useRef<number | null>(null);

  // Flow & Form state
  const [phase, setPhase] = useState<FlowPhase>('form');
  const [formData, setFormData] = useState<RawFindingInput>(INITIAL_FORM_DATA);
  const [evidenceFiles, setEvidenceFiles] = useState<PendingEvidenceFile[]>([]);
  const [submitState, setSubmitState] = useState<SubmitButtonState>('idle');
  const [formError, setFormError] = useState<string | null>(null);

  // Evaluation Modal state
  const [isEvaluationModalOpen, setIsEvaluationModalOpen] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);

  // Check if PILOT_CODE is required on server when loading
  useEffect(() => {
    let active = true;

    checkPilotAuthStatus().then((status) => {
      if (!active) return;
      if (status.ok && status.required && !status.authenticated) {
        setAuthGateState('locked');
      } else {
        // Reset start timer right when the user actually accesses the form
        startedAtIsoRef.current = new Date().toISOString();
        startedAtPerfMsRef.current =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        setAuthGateState('unlocked');
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Automatically open evaluation modal shortly after confirmation screen renders
  useEffect(() => {
    if (phase !== 'confirmed') return;

    const delayMs = prefersReducedMotion ? 220 : 720;
    const timer = setTimeout(() => {
      if (evaluationStartedPerfMsRef.current === null) {
        evaluationStartedPerfMsRef.current =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
      setIsEvaluationModalOpen(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [phase, prefersReducedMotion]);

  const markFirstInteraction = useCallback(() => {
    if (firstInteractionPerfMsRef.current === null) {
      firstInteractionPerfMsRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      firstInteractionAtIsoRef.current = new Date().toISOString();
    }
  }, []);

  const handleFieldChange = useCallback(
    <K extends keyof RawFindingInput>(field: K, value: RawFindingInput[K]) => {
      markFirstInteraction();
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
      if (submitState === 'error') {
        setSubmitState('idle');
        setFormError(null);
      }
    },
    [markFirstInteraction, submitState]
  );

  const handleEvidenceChange = useCallback(
    (nextFiles: PendingEvidenceFile[]) => {
      markFirstInteraction();
      setEvidenceFiles(nextFiles);
      if (submitState === 'error') {
        setSubmitState('idle');
        setFormError(null);
      }
    },
    [markFirstInteraction, submitState]
  );

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitState === 'submitting' || submitState === 'success') return;

    setSubmitState('submitting');
    setFormError(null);

    const result = await submitFinding({
      participationId,
      token: participationToken,
      startedAtIso: startedAtIsoRef.current,
      firstInteractionAtIso: firstInteractionAtIsoRef.current,
      startedAtPerfMs: startedAtPerfMsRef.current,
      firstInteractionPerfMs: firstInteractionPerfMsRef.current,
      rawInput: formData,
      evidenceFiles,
    });

    if (result.codeRequired) {
      setSubmitState('idle');
      setAuthGateState('locked');
      return;
    }

    if (!result.success) {
      setSubmitState('error');
      setFormError(result.message);
      return;
    }

    setSubmitState('success');
    setPhase('confirmed');
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const handleOpenEvaluationModalManual = () => {
    if (evaluationStartedPerfMsRef.current === null) {
      evaluationStartedPerfMsRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
    setIsEvaluationModalOpen(true);
  };

  const handleSendEvaluation = async (values: EvaluationFormValues) => {
    if (isEvaluating) return;
    setIsEvaluating(true);
    setEvaluationError(null);

    const nowPerf =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const evalStart = evaluationStartedPerfMsRef.current ?? nowPerf;
    const durationMs = Math.max(0, Math.round(nowPerf - evalStart));

    const result = await submitEvaluation({
      participationId,
      token: participationToken,
      easeRating: values.easeRating,
      clarityRating: values.clarityRating,
      speedRating: values.speedRating,
      openComment: values.openComment,
      durationMs,
    });

    setIsEvaluating(false);

    if (!result.success) {
      setEvaluationError(result.message);
      return;
    }

    setIsEvaluationModalOpen(false);
    setPhase('thank_you');
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const handleSkipEvaluation = async () => {
    if (isEvaluating) return;
    setIsEvaluating(true);
    setEvaluationError(null);

    await skipEvaluation({
      participationId,
      token: participationToken,
    });

    setIsEvaluating(false);
    setIsEvaluationModalOpen(false);
    setPhase('thank_you');
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const handleRegisterAnother = () => {
    setParticipationId(generateUuid());
    setParticipationToken(generateUuid());
    startedAtIsoRef.current = new Date().toISOString();
    firstInteractionAtIsoRef.current = null;
    startedAtPerfMsRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    firstInteractionPerfMsRef.current = null;
    evaluationStartedPerfMsRef.current = null;

    setFormData(INITIAL_FORM_DATA);
    setEvidenceFiles([]);
    setSubmitState('idle');
    setFormError(null);
    setEvaluationError(null);
    setIsEvaluationModalOpen(false);
    setPhase('form');
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const handleAccessUnlocked = () => {
    startedAtIsoRef.current = new Date().toISOString();
    firstInteractionAtIsoRef.current = null;
    startedAtPerfMsRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    firstInteractionPerfMsRef.current = null;
    setAuthGateState('unlocked');
  };

  const activeItemVariants = prefersReducedMotion ? REDUCED_VARIANTS : ITEM_VARIANTS;

  return (
    <div className="relative min-h-screen w-full dc-ambient-bg flex flex-col justify-between overflow-x-hidden">
      {/* Subtle Discreet Dot Matrix Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 dc-dots-light"
      />

      {/* Ambient Electric Blue & Corporate Navy Radial Light Halos */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-36 right-[4%] h-[420px] w-[420px] rounded-full bg-[#1689F8]/18 blur-[130px] dc-ambient-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[38%] -left-32 h-[380px] w-[380px] rounded-full bg-[#1689F8]/14 blur-[125px] dc-ambient-orb-secondary"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 right-[18%] h-[360px] w-[360px] rounded-full bg-[#14294D]/12 blur-[130px] dc-ambient-orb"
      />

      {/* Compact Corporate Header */}
      <Header />

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
        {authGateState === 'checking' ? (
          <div className="flex min-h-[55vh] items-center justify-center">
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/80 px-5 py-3 text-xs font-semibold text-[#14294D] shadow-sm backdrop-blur-md">
              <Loader2 className="h-4 w-4 animate-spin text-[#1689F8]" aria-hidden="true" />
              <span>Preparando formulario...</span>
            </div>
          </div>
        ) : authGateState === 'locked' ? (
          <PilotAccessGate onSuccess={handleAccessUnlocked} />
        ) : (
          <AnimatePresence mode="wait">
            {phase === 'form' && (
              <motion.div
                key={`form-session-${participationId}`}
                initial="hidden"
                animate="visible"
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                variants={
                  prefersReducedMotion ? REDUCED_VARIANTS : CONTAINER_VARIANTS
                }
              >
                <IntroSection itemVariants={activeItemVariants} />
                <FindingForm
                  participationId={participationId}
                  formData={formData}
                  evidenceFiles={evidenceFiles}
                  onFieldChange={handleFieldChange}
                  onEvidenceChange={handleEvidenceChange}
                  onSubmit={handleFormSubmit}
                  submitState={submitState}
                  errorMessage={formError}
                  itemVariants={activeItemVariants}
                />
              </motion.div>
            )}

            {phase === 'confirmed' && (
              <SubmissionConfirmation
                key={`confirmed-${participationId}`}
                isModalOpen={isEvaluationModalOpen}
                onOpenEvaluationModal={handleOpenEvaluationModalManual}
              />
            )}

            {phase === 'thank_you' && (
              <ThankYouScreen
                key={`thank-you-${participationId}`}
                onRegisterAnother={handleRegisterAnother}
              />
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Discreet Footer */}
      <footer className="relative z-10 border-t border-[#14294D]/10 bg-white/45 py-3 text-center text-xs text-[#526382] backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>Datacorp · Departamento de Innovación y Desarrollo</span>
          <span className="font-medium text-[#14294D]">Piloto interno</span>
        </div>
      </footer>

      {/* Usability Evaluation Modal (Only appears after finding submission confirmation) */}
      <UsabilityEvaluationModal
        isOpen={isEvaluationModalOpen}
        isSubmitting={isEvaluating}
        errorMessage={evaluationError}
        onSubmitEvaluation={handleSendEvaluation}
        onSkipEvaluation={handleSkipEvaluation}
      />
    </div>
  );
}

export default App;

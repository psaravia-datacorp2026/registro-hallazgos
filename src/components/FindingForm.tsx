import React from 'react';
import { motion, Variants } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import {
  getContextualPlaceholders,
  QUESTION_TOOLTIPS,
  TEXT_FIELD_LIMITS,
} from '../data/formConfig';
import { PendingEvidenceFile } from '../services/evidenceStorageService';
import { RawFindingInput } from '../services/submissionService';
import { ProductOption, SourceOption } from '../types/finding';
import { AutoResizeTextarea } from './fields/AutoResizeTextarea';
import { EvidenceUploader } from './fields/EvidenceUploader';
import { ProductSelector } from './fields/ProductSelector';
import { QuestionTooltip } from './fields/QuestionTooltip';
import { SourceSelector } from './fields/SourceSelector';
import { SubmitButton, SubmitButtonState } from './fields/SubmitButton';

interface FindingFormProps {
  participationId: string;
  formData: RawFindingInput;
  evidenceFiles: PendingEvidenceFile[];
  onFieldChange: <K extends keyof RawFindingInput>(
    field: K,
    value: RawFindingInput[K]
  ) => void;
  onEvidenceChange: (files: PendingEvidenceFile[]) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  submitState: SubmitButtonState;
  errorMessage: string | null;
  itemVariants: Variants;
}

export const FindingForm: React.FC<FindingFormProps> = ({
  participationId,
  formData,
  evidenceFiles,
  onFieldChange,
  onEvidenceChange,
  onSubmit,
  submitState,
  errorMessage,
  itemVariants,
}) => {
  const isSubmitting = submitState === 'submitting' || submitState === 'success';
  const contextualPlaceholders = getContextualPlaceholders(formData.product);

  return (
    <motion.form
      variants={itemVariants}
      onSubmit={onSubmit}
      noValidate
      aria-label="Formulario de registro de hallazgos"
      className="dc-glass-surface rounded-3xl p-5 sm:p-7 space-y-4 sm:space-y-5"
    >
      {/* Pregunta 1 — ¿Quién reporta el hallazgo? */}
      <motion.div variants={itemVariants} className="space-y-2">
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="reporterName"
            className="text-[15px] font-bold text-[#14213D]"
          >
            ¿Quién reporta el hallazgo?
          </label>
          <QuestionTooltip
            content={QUESTION_TOOLTIPS.reporterName}
            questionLabel="¿Quién reporta el hallazgo?"
          />
        </div>
        <input
          id="reporterName"
          name="reporterName"
          type="text"
          autoComplete="name"
          maxLength={TEXT_FIELD_LIMITS.reporter}
          disabled={isSubmitting}
          value={formData.reporterName}
          onChange={(e) => onFieldChange('reporterName', e.target.value)}
          placeholder="Nombre y apellido"
          className="dc-input-field w-full rounded-xl px-3.5 py-2.5 text-sm text-[#14213D] disabled:opacity-60"
        />
      </motion.div>

      {/* Pregunta 2 — ¿Con qué producto o servicio se relaciona? */}
      <motion.div variants={itemVariants}>
        <ProductSelector
          value={formData.product}
          onChange={(val: ProductOption | '') => onFieldChange('product', val)}
          disabled={isSubmitting}
        />
      </motion.div>

      {/* Pregunta 3 — ¿De dónde surge el hallazgo? */}
      <motion.div variants={itemVariants}>
        <SourceSelector
          value={formData.source}
          onChange={(val: SourceOption | '') => onFieldChange('source', val)}
          disabled={isSubmitting}
        />
      </motion.div>

      {/* Pregunta 4 — ¿Qué ocurrió o qué detectaste? */}
      <motion.div variants={itemVariants}>
        <AutoResizeTextarea
          id="whatHappened"
          label="¿Qué ocurrió o qué detectaste?"
          tooltipText={QUESTION_TOOLTIPS.whatHappened}
          placeholder={contextualPlaceholders.whatHappened}
          maxLength={TEXT_FIELD_LIMITS.observation}
          value={formData.whatHappened}
          onChange={(val) => onFieldChange('whatHappened', val)}
          disabled={isSubmitting}
        />
      </motion.div>

      {/* Pregunta 5 — ¿Qué necesitaba resolver y qué dificultad o consecuencia tuvo? */}
      <motion.div variants={itemVariants}>
        <AutoResizeTextarea
          id="needAndDifficulty"
          label="¿Qué necesitaba resolver y qué dificultad o consecuencia tuvo?"
          tooltipText={QUESTION_TOOLTIPS.needAndDifficulty}
          placeholder={contextualPlaceholders.needAndDifficulty}
          maxLength={TEXT_FIELD_LIMITS.need}
          value={formData.needAndDifficulty}
          onChange={(val) => onFieldChange('needAndDifficulty', val)}
          disabled={isSubmitting}
        />
      </motion.div>

      {/* Sección opcional — Carga de evidencia */}
      <motion.div variants={itemVariants}>
        <EvidenceUploader
          participationId={participationId}
          files={evidenceFiles}
          onChange={onEvidenceChange}
          disabled={isSubmitting}
        />
      </motion.div>

      {/* Mensaje de error de almacenamiento/conexión si ocurre */}
      {errorMessage && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#14294D]/25 bg-[#EAF4FF] p-3 text-xs sm:text-sm text-[#0B1326]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#14294D]" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">No se pudo completar el guardado</p>
            <p className="text-[#526382]">{errorMessage}</p>
          </div>
        </motion.div>
      )}

      {/* Pie del formulario: Indicación discreta de opcionalidad + Botón de envío */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col gap-3 border-t border-[#14294D]/10 pt-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="text-xs font-medium text-[#526382]">
          Todas las preguntas son opcionales
        </span>

        <SubmitButton state={submitState} />
      </motion.div>
    </motion.form>
  );
};

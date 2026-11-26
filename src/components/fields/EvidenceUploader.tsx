import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Paperclip,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  X,
  AlertCircle,
} from 'lucide-react';
import { EVIDENCE_CONSTRAINTS, QUESTION_TOOLTIPS } from '../../data/formConfig';
import {
  formatFileSize,
  getTotalEvidenceBytes,
  PendingEvidenceFile,
  validateEvidenceFile,
} from '../../services/evidenceStorageService';
import { AllowedEvidenceExtension } from '../../types/finding';
import { QuestionTooltip } from './QuestionTooltip';

interface EvidenceUploaderProps {
  participationId: string;
  files: PendingEvidenceFile[];
  onChange: (nextFiles: PendingEvidenceFile[]) => void;
  disabled?: boolean;
}

function getFormatIcon(format: AllowedEvidenceExtension) {
  if (['JPG', 'JPEG', 'PNG', 'WEBP'].includes(format)) {
    return ImageIcon;
  }
  if (format === 'XLSX') {
    return FileSpreadsheet;
  }
  return FileText;
}

export const EvidenceUploader: React.FC<EvidenceUploaderProps> = ({
  participationId,
  files,
  onChange,
  disabled = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isMaxReached = files.length >= EVIDENCE_CONSTRAINTS.maxFiles;
  const totalBytes = getTotalEvidenceBytes(files);

  const processIncomingFiles = (incomingList: FileList | File[]) => {
    if (disabled) return;
    setValidationError(null);

    const incomingArray = Array.from(incomingList);
    if (incomingArray.length === 0) return;

    const updatedFiles = [...files];
    let firstError: string | null = null;

    for (const candidate of incomingArray) {
      const trimmedName = candidate.name.trim();
      const isDuplicate = updatedFiles.some(
        (existing) =>
          existing.meta.name === trimmedName &&
          existing.meta.sizeBytes === candidate.size
      );
      if (isDuplicate) {
        continue;
      }

      const check = validateEvidenceFile(candidate, updatedFiles);
      if (!check.valid || !check.extension) {
        if (!firstError) {
          firstError = check.error ?? 'No se pudo adjuntar el archivo.';
        }
        continue;
      }

      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      updatedFiles.push({
        file: candidate,
        meta: {
          id,
          participationId,
          name: trimmedName,
          format: check.extension,
          mimeType: candidate.type || 'application/octet-stream',
          sizeBytes: candidate.size,
          addedAt: new Date().toISOString(),
        },
      });
    }

    if (firstError) {
      setValidationError(firstError);
    }

    if (updatedFiles.length !== files.length) {
      onChange(updatedFiles);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (id: string) => {
    if (disabled) return;
    setValidationError(null);
    onChange(files.filter((item) => item.meta.id !== id));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isMaxReached) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processIncomingFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <label
            htmlFor="evidence-file-input"
            className="text-[15px] font-bold text-[#14213D]"
          >
            ¿Tienes alguna evidencia que quieras compartir?
          </label>
          <QuestionTooltip
            content={QUESTION_TOOLTIPS.evidence}
            questionLabel="¿Tienes alguna evidencia que quieras compartir?"
          />
        </div>
        {files.length > 0 && (
          <span className="rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#14294D]">
            {files.length} / {EVIDENCE_CONSTRAINTS.maxFiles} archivos ·{' '}
            {formatFileSize(totalBytes)} de 3 MiB
          </span>
        )}
      </div>

      {/* Compact Interactive Glassmorphism Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!disabled && !isMaxReached) {
            fileInputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={disabled || isMaxReached ? -1 : 0}
        aria-describedby="evidence-discreet-note"
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && !isMaxReached) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={[
          'group relative flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-all duration-200 backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] focus-visible:ring-offset-1',
          isDragging
            ? 'border-[#1689F8] bg-[#EAF4FF]/90 ring-4 ring-[#1689F8]/15'
            : isMaxReached
            ? 'border-[#14294D]/15 bg-white/60 cursor-default'
            : 'border-[#14294D]/22 bg-white/75 hover:border-[#1689F8] hover:bg-white/95 hover:shadow-sm cursor-pointer',
          disabled ? 'opacity-60 cursor-not-allowed' : '',
        ].join(' ')}
      >
        <input
          ref={fileInputRef}
          id="evidence-file-input"
          type="file"
          multiple
          disabled={disabled || isMaxReached}
          accept={EVIDENCE_CONSTRAINTS.acceptAttribute}
          onChange={(e) => {
            if (e.target.files) {
              processIncomingFiles(e.target.files);
            }
          }}
          className="sr-only"
        />

        <div className="flex items-center gap-3 text-center sm:text-left">
          <span
            className={[
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
              isDragging
                ? 'border-[#1689F8] bg-[#1689F8] text-white'
                : 'border-[#1689F8]/20 bg-[#EAF4FF] text-[#1689F8] group-hover:bg-[#1689F8] group-hover:text-white',
            ].join(' ')}
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
          </span>

          <div className="space-y-0.5">
            <p className="text-xs sm:text-[13.5px] font-semibold text-[#14213D]">
              {isMaxReached
                ? 'Límite de 3 archivos alcanzado'
                : 'Arrastra un archivo o selecciona desde tu equipo'}
            </p>
            <p className="text-[11px] text-[#526382]">
              JPG, JPEG, PNG, WEBP, PDF, DOCX, XLSX o TXT · Máx. 3 archivos (hasta 3 MiB en total)
            </p>
          </div>
        </div>

        {!isMaxReached && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#14294D]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#14294D] shadow-2xs transition group-hover:border-[#1689F8]/50 group-hover:text-[#1689F8]">
            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explorar</span>
          </span>
        )}
      </div>

      {/* Clear Validation Error Message */}
      <AnimatePresence>
        {validationError && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#14294D]/20 bg-[#EAF4FF] px-3 py-2 text-xs text-[#0B1326]"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1689F8]"
              aria-hidden="true"
            />
            <span className="flex-1 font-medium">{validationError}</span>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              aria-label="Cerrar aviso"
              className="text-[#526382] hover:text-[#0B1326] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Attached Files List */}
      <AnimatePresence initial={false}>
        {files.length > 0 && (
          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-label="Archivos adjuntos"
            className="space-y-1.5 pt-0.5"
          >
            {files.map(({ meta }) => {
              const FormatIcon = getFormatIcon(meta.format);

              return (
                <motion.li
                  key={meta.id}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 6, scale: 0.98 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: -4 }
                  }
                  transition={{ duration: 0.18 }}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#14294D]/14 bg-white/90 px-3 py-2 text-xs shadow-2xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FF] text-[#1689F8]">
                      <FormatIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#14213D]">
                        {meta.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#526382]">
                        <span className="rounded bg-[#EAF4FF] px-1.5 py-0.2 font-bold text-[#14294D]">
                          {meta.format}
                        </span>
                        <span>·</span>
                        <span>{formatFileSize(meta.sizeBytes)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveFile(meta.id)}
                    aria-label={`Eliminar archivo ${meta.name}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#526382] transition hover:bg-[#EAF4FF] hover:text-[#0B1326] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1689F8] cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>

      {/* Discreet Confidentiality Indication */}
      <p
        id="evidence-discreet-note"
        className="text-[11.5px] leading-snug text-[#526382]"
      >
        Opcional. Evita adjuntar información confidencial o datos personales de clientes.
      </p>
    </div>
  );
};

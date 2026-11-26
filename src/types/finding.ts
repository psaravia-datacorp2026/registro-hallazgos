/**
 * Datacorp — Formulario piloto de hallazgos (Iteración 04)
 * Contrato de datos para integración con Google Apps Script v2 via Vercel Serverless API (/api/submit)
 */

export type ProductOption =
  | 'Datasur'
  | 'ImexDBusiness'
  | 'Datlas / EXIM'
  | 'Transversal / Datacorp'
  | 'Otro';

export type SourceOption =
  | 'Cliente actual'
  | 'Prospecto'
  | 'Competencia'
  | 'Proveedor o partner'
  | 'Observación interna'
  | 'Investigación o información de mercado'
  | 'Otro';

export type FindingFieldKey =
  | 'reporterName'
  | 'product'
  | 'source'
  | 'whatHappened'
  | 'needAndDifficulty';

export type AllowedEvidenceExtension =
  | 'JPG'
  | 'JPEG'
  | 'PNG'
  | 'WEBP'
  | 'PDF'
  | 'DOCX'
  | 'XLSX'
  | 'TXT';

export type EvaluationStatus = 'pendiente' | 'enviada' | 'omitida';

export type LikertRating = 1 | 2 | 3 | 4 | 5;

/**
 * Metadatos de cada archivo de evidencia en la interfaz antes del envío.
 */
export interface EvidenceAttachmentMeta {
  id: string;
  participationId: string;
  name: string;
  format: AllowedEvidenceExtension;
  mimeType: string;
  sizeBytes: number;
  addedAt: string;
}

/**
 * Estructura de archivo adjunto requerida por Google Apps Script v2 (Base64 sin prefijo data:).
 */
export interface AppsScriptAttachment {
  name: string;
  base64: string;
}

/**
 * 1. Finding — Respuestas del formulario principal.
 */
export interface Finding {
  reporterName: string;
  product: ProductOption | '';
  source: SourceOption | '';
  whatHappened: string;
  needAndDifficulty: string;
  attachments: EvidenceAttachmentMeta[];
}

/**
 * 2. UsabilityEvaluation — Respuestas opcionales del modal de evaluación posterior al envío.
 */
export interface UsabilityEvaluation {
  easeRating: LikertRating | null;
  clarityRating: LikertRating | null;
  speedRating: LikertRating | null;
  openComment: string;
  evaluationStatus: EvaluationStatus;
  evaluationElapsedMs: number | null;
  evaluationElapsedSeconds: number | null;
  evaluatedAt: string | null;
}

/**
 * 3. ParticipationMetadata — Metadatos de tiempos de la participación.
 */
export interface ParticipationMetadata {
  participationId: string;
  token: string;
  formVersion: 'v3';
  startedAt: string;
  firstInteractionAt: string | null;
  submittedAt: string;
  durationMs: number;
  firstInteractionDurationMs: number | null;
}

/**
 * Contratos exactos enviados a /api/submit para Google Apps Script v2
 */
export interface AppsScriptFindingRequest {
  action: 'finding';
  id: string;
  token: string;
  finding: {
    reporter: string;
    product: string;
    source: string;
    observation: string;
    need: string;
  };
  metadata: {
    version: 'v3';
    startedAt: string;
    firstInteractionAt: string | null;
    submittedAt: string;
    durationMs: number;
    firstInteractionDurationMs: number | null;
  };
  attachments: AppsScriptAttachment[];
}

export interface AppsScriptEvaluationRequest {
  action: 'evaluation';
  id: string;
  token: string;
  evaluation: {
    ease: LikertRating | null;
    clarity: LikertRating | null;
    speed: LikertRating | null;
    comment: string;
    durationMs: number;
  };
}

export interface AppsScriptSkipRequest {
  action: 'skip';
  id: string;
  token: string;
}

export type AppsScriptSubmitPayload =
  | AppsScriptFindingRequest
  | AppsScriptEvaluationRequest
  | AppsScriptSkipRequest;

/**
 * 4. SubmissionResult — Resultado devuelto por la capa de servicio al frontend.
 */
export interface SubmissionResult {
  success: boolean;
  participationId: string;
  timestamp: string;
  mode: 'remote_api' | 'explicit_mock';
  operation: 'finding' | 'evaluation' | 'skip';
  message: string;
  duplicate?: boolean;
  emailStatus?: string | null;
  codeRequired?: boolean;
  errorCode?:
    | 'UNAUTHORIZED'
    | 'VALIDATION_ERROR'
    | 'PAYLOAD_TOO_LARGE'
    | 'NETWORK_ERROR'
    | 'SERVER_ERROR';
}

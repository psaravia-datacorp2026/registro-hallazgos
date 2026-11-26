import { EVIDENCE_CONSTRAINTS, TEXT_FIELD_LIMITS } from '../data/formConfig';
import {
  AppsScriptEvaluationRequest,
  AppsScriptFindingRequest,
  AppsScriptSkipRequest,
  LikertRating,
  ProductOption,
  SourceOption,
  SubmissionResult,
} from '../types/finding';
import {
  encodeEvidenceFilesToBase64,
  PendingEvidenceFile,
} from './evidenceStorageService';

const API_ENDPOINT = '/api/submit';
const SESSION_TOKEN_STORAGE_KEY = 'dc_pilot_session_token';
// Margen reservado para la propiedad `secret` añadida en el servidor dentro del límite de 4.400.000 caracteres
const SERVER_SECRET_CHAR_RESERVE = 512;

let inMemorySessionToken = '';

export interface RawFindingInput {
  reporterName: string;
  product: ProductOption | '';
  source: SourceOption | '';
  whatHappened: string;
  needAndDifficulty: string;
}

export interface SubmitFindingParams {
  participationId: string;
  token: string;
  startedAtIso: string;
  firstInteractionAtIso: string | null;
  startedAtPerfMs: number;
  firstInteractionPerfMs: number | null;
  rawInput: RawFindingInput;
  evidenceFiles: PendingEvidenceFile[];
}

export interface SubmitEvaluationParams {
  participationId: string;
  token: string;
  easeRating: LikertRating | null;
  clarityRating: LikertRating | null;
  speedRating: LikertRating | null;
  openComment: string;
  durationMs: number;
}

export interface SubmitSkipParams {
  participationId: string;
  token: string;
}

export interface PilotAuthStatusResult {
  ok: boolean;
  required: boolean;
  authenticated: boolean;
  error?: string;
}

/**
 * Determina si el modo simulado explícito para desarrollo visual está activo.
 * Solo se activa si el desarrollador añade `?mock=1` en la URL o define `VITE_MOCK_MODE=true`.
 * Nunca se activa silenciosamente como fallback ante errores del servidor.
 */
export function isExplicitMockMode(): boolean {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mock') === '1' || params.get('mode') === 'mock') {
      return true;
    }
  }
  return import.meta.env.VITE_MOCK_MODE === 'true';
}

/**
 * Genera un UUID v4 usando `crypto.randomUUID()` para `id` y `token`.
 */
export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 si el entorno de test no expone randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getStoredSessionToken(): string {
  if (inMemorySessionToken) {
    return inMemorySessionToken;
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      return window.sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

function setStoredSessionToken(token: string): void {
  inMemorySessionToken = token;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      if (token) {
        window.sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignorar si sessionStorage está restringido; inMemorySessionToken y la cookie HttpOnly siguen activos
    }
  }
}

function buildRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const token = getStoredSessionToken();
  if (token) {
    headers['x-pilot-session'] = token;
  }
  return headers;
}

/**
 * Consulta al servidor si el piloto requiere código de acceso (PILOT_CODE) y si la sesión actual está autenticada.
 */
export async function checkPilotAuthStatus(): Promise<PilotAuthStatusResult> {
  if (isExplicitMockMode()) {
    return {
      ok: true,
      required: false,
      authenticated: true,
    };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: buildRequestHeaders(),
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'auth_status' }),
    });

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || data.ok !== true) {
      return {
        ok: false,
        required: false,
        authenticated: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'No se pudo verificar el estado de acceso del piloto.',
      };
    }

    return {
      ok: true,
      required: Boolean(data.required),
      authenticated: Boolean(data.authenticated),
    };
  } catch {
    return {
      ok: false,
      required: false,
      authenticated: false,
      error:
        'No se pudo conectar con la API del formulario (/api/submit). Si estás en desarrollo local, ejecuta "vercel dev" o añade "?mock=1" para vista previa visual.',
    };
  }
}

/**
 * Valida el código de acceso del piloto en el servidor y establece una sesión temporal.
 */
export async function verifyPilotAccessCode(
  code: string
): Promise<{ ok: boolean; error?: string }> {
  if (isExplicitMockMode()) {
    return { ok: true };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: buildRequestHeaders(),
      credentials: 'same-origin',
      body: JSON.stringify({
        action: 'auth_verify',
        code: code.trim(),
      }),
    });

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || data.ok !== true) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'El código de acceso ingresado no es válido.',
      };
    }

    if (typeof data.sessionToken === 'string' && data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Error de conexión al validar el código de acceso. Inténtalo nuevamente.',
    };
  }
}

/**
 * Valida límites de longitud de texto del hallazgo antes de enviar.
 */
function validateFindingTextLengths(input: RawFindingInput): string | null {
  if (input.reporterName.trim().length > TEXT_FIELD_LIMITS.reporter) {
    return `El campo "¿Quién reporta el hallazgo?" no puede superar los ${TEXT_FIELD_LIMITS.reporter} caracteres.`;
  }
  if (input.product.trim().length > TEXT_FIELD_LIMITS.product) {
    return `El producto seleccionado no puede superar los ${TEXT_FIELD_LIMITS.product} caracteres.`;
  }
  if (input.source.trim().length > TEXT_FIELD_LIMITS.source) {
    return `El origen seleccionado no puede superar los ${TEXT_FIELD_LIMITS.source} caracteres.`;
  }
  if (input.whatHappened.trim().length > TEXT_FIELD_LIMITS.observation) {
    return `La respuesta de "¿Qué ocurrió o qué detectaste?" no puede superar los ${TEXT_FIELD_LIMITS.observation} caracteres.`;
  }
  if (input.needAndDifficulty.trim().length > TEXT_FIELD_LIMITS.need) {
    return `La respuesta de "¿Qué necesitaba resolver y qué dificultad o consecuencia tuvo?" no puede superar los ${TEXT_FIELD_LIMITS.need} caracteres.`;
  }
  return null;
}

/**
 * Operación 1: submitFinding (Acción "finding")
 * Convierte archivos adjuntos a Base64 (sin prefijo data:), valida tamaño total y envía a /api/submit.
 * Solo confirma el guardado cuando el servidor (y Google Apps Script) devuelve `ok: true`.
 */
export async function submitFinding(
  params: SubmitFindingParams
): Promise<SubmissionResult> {
  const nowIso = new Date().toISOString();
  const nowPerfMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();

  const textLengthError = validateFindingTextLengths(params.rawInput);
  if (textLengthError) {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: isExplicitMockMode() ? 'explicit_mock' : 'remote_api',
      operation: 'finding',
      errorCode: 'VALIDATION_ERROR',
      message: textLengthError,
    };
  }

  let encodedAttachments;
  try {
    encodedAttachments = await encodeEvidenceFilesToBase64(params.evidenceFiles);
  } catch (err) {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: isExplicitMockMode() ? 'explicit_mock' : 'remote_api',
      operation: 'finding',
      errorCode: 'PAYLOAD_TOO_LARGE',
      message:
        err instanceof Error
          ? err.message
          : 'No fue posible procesar los archivos adjuntos.',
    };
  }

  const durationMs = Math.max(
    0,
    Math.round(nowPerfMs - params.startedAtPerfMs)
  );
  const firstInteractionDurationMs =
    params.firstInteractionPerfMs !== null
      ? Math.max(0, Math.round(nowPerfMs - params.firstInteractionPerfMs))
      : null;

  const payload: AppsScriptFindingRequest = {
    action: 'finding',
    id: params.participationId,
    token: params.token,
    finding: {
      reporter: params.rawInput.reporterName.trim(),
      product: params.rawInput.product.trim(),
      source: params.rawInput.source.trim(),
      observation: params.rawInput.whatHappened.trim(),
      need: params.rawInput.needAndDifficulty.trim(),
    },
    metadata: {
      version: 'v3',
      startedAt: params.startedAtIso,
      firstInteractionAt: params.firstInteractionAtIso,
      submittedAt: nowIso,
      durationMs,
      firstInteractionDurationMs,
    },
    attachments: encodedAttachments,
  };

  const serializedPayload = JSON.stringify(payload);
  if (
    serializedPayload.length + SERVER_SECRET_CHAR_RESERVE >
    EVIDENCE_CONSTRAINTS.maxAppsScriptJsonChars
  ) {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: isExplicitMockMode() ? 'explicit_mock' : 'remote_api',
      operation: 'finding',
      errorCode: 'PAYLOAD_TOO_LARGE',
      message:
        'El tamaño total del registro supera el límite permitido de 4.400.000 caracteres. Por favor reduce el peso de los archivos adjuntos.',
    };
  }

  // Modo simulado explícito (solo cuando se activa explícitamente con ?mock=1 o VITE_MOCK_MODE=true)
  if (isExplicitMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'explicit_mock',
      operation: 'finding',
      message: 'Hallazgo procesado en modo simulado de desarrollo.',
      emailStatus: 'pendiente',
    };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: buildRequestHeaders(),
      credentials: 'same-origin',
      body: serializedPayload,
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (response.status === 401 && data.codeRequired === true) {
      setStoredSessionToken('');
      return {
        success: false,
        participationId: params.participationId,
        timestamp: nowIso,
        mode: 'remote_api',
        operation: 'finding',
        codeRequired: true,
        errorCode: 'UNAUTHORIZED',
        message:
          typeof data.error === 'string'
            ? data.error
            : 'Ingresa el código de acceso del piloto para enviar el hallazgo.',
      };
    }

    if (!response.ok || data.ok !== true) {
      return {
        success: false,
        participationId: params.participationId,
        timestamp: nowIso,
        mode: 'remote_api',
        operation: 'finding',
        errorCode: response.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'SERVER_ERROR',
        message:
          typeof data.error === 'string' && data.error.trim()
            ? data.error.trim()
            : 'No se pudo confirmar el guardado del hallazgo. Tus respuestas se mantienen en pantalla para que puedas reintentar.',
      };
    }

    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'finding',
      duplicate: Boolean(data.duplicate),
      emailStatus: typeof data.email === 'string' ? data.email : null,
      message: '¡Hallazgo registrado correctamente!',
    };
  } catch {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'finding',
      errorCode: 'NETWORK_ERROR',
      message:
        'Error de conexión al enviar el hallazgo. Tus respuestas siguen intactas para que puedas volver a intentarlo.',
    };
  }
}

/**
 * Operación 2: submitEvaluation (Acción "evaluation")
 * Envía la evaluación vinculada por el mismo `id` y `token` del hallazgo.
 * Nunca reenvía los archivos adjuntos.
 */
export async function submitEvaluation(
  params: SubmitEvaluationParams
): Promise<SubmissionResult> {
  const nowIso = new Date().toISOString();
  const trimmedComment = params.openComment.trim();

  if (trimmedComment.length > TEXT_FIELD_LIMITS.evaluationComment) {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: isExplicitMockMode() ? 'explicit_mock' : 'remote_api',
      operation: 'evaluation',
      errorCode: 'VALIDATION_ERROR',
      message: `El comentario no puede superar los ${TEXT_FIELD_LIMITS.evaluationComment} caracteres.`,
    };
  }

  const payload: AppsScriptEvaluationRequest = {
    action: 'evaluation',
    id: params.participationId,
    token: params.token,
    evaluation: {
      ease: params.easeRating,
      clarity: params.clarityRating,
      speed: params.speedRating,
      comment: trimmedComment,
      durationMs: Math.max(0, Math.round(params.durationMs)),
    },
  };

  if (isExplicitMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'explicit_mock',
      operation: 'evaluation',
      message: 'Evaluación procesada en modo simulado de desarrollo.',
    };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: buildRequestHeaders(),
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok || data.ok !== true) {
      return {
        success: false,
        participationId: params.participationId,
        timestamp: nowIso,
        mode: 'remote_api',
        operation: 'evaluation',
        errorCode: 'SERVER_ERROR',
        message:
          typeof data.error === 'string' && data.error.trim()
            ? data.error.trim()
            : 'No se pudo enviar la evaluación en este momento. Puedes reintentar u omitir este paso (tu hallazgo ya está guardado).',
      };
    }

    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'evaluation',
      duplicate: Boolean(data.duplicate),
      emailStatus: typeof data.email === 'string' ? data.email : null,
      message: 'Evaluación registrada correctamente.',
    };
  } catch {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'evaluation',
      errorCode: 'NETWORK_ERROR',
      message:
        'Problema de conexión al enviar la evaluación. Puedes reintentar u omitir (tu hallazgo ya quedó guardado).',
    };
  }
}

/**
 * Operación 3: skipEvaluation (Acción "skip")
 * Se invoca cuando el participante omite o cierra explícitamente el modal de evaluación.
 */
export async function skipEvaluation(
  params: SubmitSkipParams
): Promise<SubmissionResult> {
  const nowIso = new Date().toISOString();

  const payload: AppsScriptSkipRequest = {
    action: 'skip',
    id: params.participationId,
    token: params.token,
  };

  if (isExplicitMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'explicit_mock',
      operation: 'skip',
      message: 'Omisión procesada en modo simulado de desarrollo.',
    };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: buildRequestHeaders(),
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok || data.ok !== true) {
      return {
        success: false,
        participationId: params.participationId,
        timestamp: nowIso,
        mode: 'remote_api',
        operation: 'skip',
        errorCode: 'SERVER_ERROR',
        message:
          typeof data.error === 'string'
            ? data.error
            : 'No se pudo notificar la omisión, pero el hallazgo ya se encuentra guardado.',
      };
    }

    return {
      success: true,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'skip',
      emailStatus: typeof data.email === 'string' ? data.email : null,
      message: 'Evaluación omitida.',
    };
  } catch {
    return {
      success: false,
      participationId: params.participationId,
      timestamp: nowIso,
      mode: 'remote_api',
      operation: 'skip',
      errorCode: 'NETWORK_ERROR',
      message: 'El hallazgo ya fue guardado previamente.',
    };
  }
}

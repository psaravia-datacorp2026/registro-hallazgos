/**
 * Datacorp — Formulario piloto de hallazgos (Iteración 04)
 * Vercel Serverless Function: /api/submit
 *
 * Responsabilidades:
 * - Recibir únicamente solicitudes POST.
 * - Validar el código de acceso del piloto (PILOT_CODE) en el servidor mediante sesión firmada.
 * - Validar estrictamente el contrato de datos para las acciones: finding, evaluation y skip.
 * - Validar límites de texto, cantidad/formato/tamaño acumulado de adjuntos (máx. 3 MiB) y límite de 4.400.000 caracteres del JSON final.
 * - Incorporar RELAY_SECRET como propiedad `secret` del JSON enviado a Google Apps Script.
 * - Seguir redirecciones de Google Apps Script, comprobar explícitamente `ok: true` y manejar timeouts/errores sin exponer secretos ni PII en logs.
 */

export interface VercelRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: {
    remoteAddress?: string;
  };
}

export interface VercelResponseLike {
  status: (statusCode: number) => VercelResponseLike;
  setHeader: (name: string, value: string | string[]) => VercelResponseLike;
  json: (body: Record<string, unknown>) => void;
}

const MAX_APPS_SCRIPT_JSON_CHARS = 4_400_000;
const MAX_ATTACHMENTS_COUNT = 3;
const MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024; // 3 MiB (3.145.728 bytes)
const MAX_ATTACHMENT_NAME_LENGTH = 180;
const REQUEST_TIMEOUT_MS = 25_000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas
const SESSION_COOKIE_NAME = 'dc_pilot_session';

const ALLOWED_EXTENSIONS = new Set([
  'JPG',
  'JPEG',
  'PNG',
  'WEBP',
  'PDF',
  'DOCX',
  'XLSX',
  'TXT',
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const BASE64_CONTENT_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

// Control básico de tasa de peticiones por IP en memoria de la instancia serverless
const rateLimitMap = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

declare const process: {
  env: Record<string, string | undefined>;
};

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name.toLowerCase()] ?? headers[name];
  if (Array.isArray(val)) {
    return val[0] ?? '';
  }
  return typeof val === 'string' ? val : '';
}

function getClientIp(req: VercelRequestLike): string {
  const forwarded = getHeader(req.headers, 'x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitMap.set(ip, { count: 1, windowStart: now });
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}

/**
 * Comparación en tiempo constante para evitar ataques de temporización al validar PILOT_CODE.
 */
function safeCompareStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);

  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;

  for (let i = 0; i < maxLen; i += 1) {
    const byteA = i < aBytes.length ? aBytes[i] : 0;
    const byteB = i < bBytes.length ? bBytes[i] : 0;
    diff |= byteA ^ byteB;
  }

  return diff === 0;
}

/**
 * Firma y verifica un token temporal de sesión usando Web Crypto API (disponible en Node 18+ y Edge/Serverless).
 */
async function computeHmacHex(secretKey: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secretKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createPilotSessionToken(
  pilotCode: string,
  relaySecret: string
): Promise<string> {
  const issuedAt = Date.now().toString(36);
  const signingKey = `dc-pilot:${pilotCode}:${relaySecret || 'local'}`;
  const sig = await computeHmacHex(signingKey, issuedAt);
  return `${issuedAt}.${sig}`;
}

async function verifyPilotSessionToken(
  token: string,
  pilotCode: string,
  relaySecret: string
): Promise<boolean> {
  if (!token || !token.includes('.')) return false;
  const [issuedAtPart, sigPart] = token.split('.');
  if (!issuedAtPart || !sigPart) return false;

  const issuedAtMs = parseInt(issuedAtPart, 36);
  if (!Number.isFinite(issuedAtMs)) return false;

  const now = Date.now();
  if (now - issuedAtMs > SESSION_TTL_MS || issuedAtMs > now + 60_000) {
    return false;
  }

  const signingKey = `dc-pilot:${pilotCode}:${relaySecret || 'local'}`;
  const expectedSig = await computeHmacHex(signingKey, issuedAtPart);
  return safeCompareStrings(sigPart, expectedSig);
}

function parseCookieValue(cookieHeader: string, cookieName: string): string {
  if (!cookieHeader) return '';
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const [k, ...vParts] = pair.trim().split('=');
    if (k === cookieName) {
      return decodeURIComponent(vParts.join('='));
    }
  }
  return '';
}

function isIsoDateString(val: unknown): val is string {
  if (typeof val !== 'string' || val.length < 10 || val.length > 40) return false;
  const parsed = Date.parse(val);
  return !Number.isNaN(parsed);
}

function isNonNegativeInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0;
}

function isValidScaleValue(val: unknown): val is 1 | 2 | 3 | 4 | 5 | null {
  if (val === null) return true;
  return (
    typeof val === 'number' &&
    Number.isInteger(val) &&
    val >= 1 &&
    val <= 5
  );
}

function calculateDecodedBase64Bytes(base64: string): number {
  const cleaned = base64.trim();
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.floor((cleaned.length * 3) / 4) - padding;
}

type PayloadValidationSuccess = {
  valid: true;
  sanitized: Record<string, unknown>;
  error?: never;
};

type PayloadValidationFailure = {
  valid: false;
  error: string;
  sanitized?: never;
};

type PayloadValidationResult =
  | PayloadValidationSuccess
  | PayloadValidationFailure;

function validateFindingPayload(
  payload: Record<string, unknown>
): PayloadValidationResult {
  const { id, token, finding, metadata, attachments } = payload;

  if (typeof id !== 'string' || !UUID_REGEX.test(id)) {
    return { valid: false, error: 'El identificador de participación (id) no es un UUID válido.' };
  }
  if (typeof token !== 'string' || !UUID_REGEX.test(token)) {
    return { valid: false, error: 'El token de participación no es un UUID válido.' };
  }

  if (!finding || typeof finding !== 'object' || Array.isArray(finding)) {
    return { valid: false, error: 'La estructura de datos del hallazgo no es válida.' };
  }

  const f = finding as Record<string, unknown>;
  const reporter = typeof f.reporter === 'string' ? f.reporter.trim() : '';
  const product = typeof f.product === 'string' ? f.product.trim() : '';
  const source = typeof f.source === 'string' ? f.source.trim() : '';
  const observation = typeof f.observation === 'string' ? f.observation.trim() : '';
  const need = typeof f.need === 'string' ? f.need.trim() : '';

  if (reporter.length > 300) {
    return { valid: false, error: 'El campo "¿Quién reporta el hallazgo?" supera los 300 caracteres.' };
  }
  if (product.length > 300) {
    return { valid: false, error: 'El campo de producto supera los 300 caracteres.' };
  }
  if (source.length > 300) {
    return { valid: false, error: 'El campo de origen supera los 300 caracteres.' };
  }
  if (observation.length > 6000) {
    return { valid: false, error: 'La descripción de lo ocurrido supera el límite de 6000 caracteres.' };
  }
  if (need.length > 6000) {
    return { valid: false, error: 'La descripción de la necesidad o dificultad supera el límite de 6000 caracteres.' };
  }

  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return { valid: false, error: 'Los metadatos de la participación no son válidos.' };
  }

  const m = metadata as Record<string, unknown>;
  if (m.version !== 'v3') {
    return { valid: false, error: 'La versión del contrato de metadatos debe ser "v3".' };
  }
  if (!isIsoDateString(m.startedAt) || !isIsoDateString(m.submittedAt)) {
    return { valid: false, error: 'Las marcas de tiempo de inicio y envío deben estar en formato ISO 8601.' };
  }
  if (m.firstInteractionAt !== null && !isIsoDateString(m.firstInteractionAt)) {
    return { valid: false, error: 'La fecha de primera interacción no es válida.' };
  }
  if (!isNonNegativeInt(m.durationMs)) {
    return { valid: false, error: 'La duración del registro (durationMs) no es válida.' };
  }
  if (
    m.firstInteractionDurationMs !== null &&
    !isNonNegativeInt(m.firstInteractionDurationMs)
  ) {
    return { valid: false, error: 'La duración desde la primera interacción no es válida.' };
  }

  if (!Array.isArray(attachments)) {
    return { valid: false, error: 'La lista de archivos adjuntos no es válida.' };
  }
  if (attachments.length > MAX_ATTACHMENTS_COUNT) {
    return { valid: false, error: `Solo se permiten hasta ${MAX_ATTACHMENTS_COUNT} archivos adjuntos.` };
  }

  let totalDecodedBytes = 0;
  const sanitizedAttachments: { name: string; base64: string }[] = [];

  for (const item of attachments) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { valid: false, error: 'Uno de los archivos adjuntos tiene un formato inválido.' };
    }

    const att = item as Record<string, unknown>;
    const rawName = typeof att.name === 'string' ? att.name.trim() : '';
    const rawBase64 = typeof att.base64 === 'string' ? att.base64.trim() : '';

    if (!rawName || rawName.length > MAX_ATTACHMENT_NAME_LENGTH) {
      return {
        valid: false,
        error: `El nombre de cada archivo debe tener entre 1 y ${MAX_ATTACHMENT_NAME_LENGTH} caracteres.`,
      };
    }

    const extParts = rawName.split('.');
    const ext = extParts.length > 1 ? extParts[extParts.length - 1].toUpperCase() : '';
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        error: `El archivo "${rawName}" no tiene un formato permitido (JPG, JPEG, PNG, WEBP, PDF, DOCX, XLSX, TXT).`,
      };
    }

    if (!rawBase64 || /^data:/i.test(rawBase64) || !BASE64_CONTENT_REGEX.test(rawBase64)) {
      return {
        valid: false,
        error: `El contenido codificado del archivo "${rawName}" no es válido (no debe incluir el prefijo data:).`,
      };
    }

    const fileBytes = calculateDecodedBase64Bytes(rawBase64);
    totalDecodedBytes += fileBytes;

    if (totalDecodedBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      return {
        valid: false,
        error: 'El tamaño combinado de los archivos adjuntos supera el máximo permitido de 3 MiB.',
      };
    }

    sanitizedAttachments.push({
      name: rawName,
      base64: rawBase64,
    });
  }

  return {
    valid: true,
    sanitized: {
      action: 'finding',
      id,
      token,
      finding: {
        reporter,
        product,
        source,
        observation,
        need,
      },
      metadata: {
        version: 'v3',
        startedAt: m.startedAt,
        firstInteractionAt: m.firstInteractionAt,
        submittedAt: m.submittedAt,
        durationMs: m.durationMs,
        firstInteractionDurationMs: m.firstInteractionDurationMs,
      },
      attachments: sanitizedAttachments,
    },
  };
}

function validateEvaluationPayload(
  payload: Record<string, unknown>
): PayloadValidationResult {
  const { id, token, evaluation } = payload;

  if (typeof id !== 'string' || !UUID_REGEX.test(id)) {
    return { valid: false, error: 'El identificador de participación (id) no es un UUID válido.' };
  }
  if (typeof token !== 'string' || !UUID_REGEX.test(token)) {
    return { valid: false, error: 'El token de participación no es un UUID válido.' };
  }

  if (!evaluation || typeof evaluation !== 'object' || Array.isArray(evaluation)) {
    return { valid: false, error: 'La estructura de la evaluación no es válida.' };
  }

  const ev = evaluation as Record<string, unknown>;
  if (
    !isValidScaleValue(ev.ease) ||
    !isValidScaleValue(ev.clarity) ||
    !isValidScaleValue(ev.speed)
  ) {
    return {
      valid: false,
      error: 'Las escalas de evaluación deben ser números enteros entre 1 y 5, o null.',
    };
  }

  const comment = typeof ev.comment === 'string' ? ev.comment.trim() : '';
  if (comment.length > 4000) {
    return {
      valid: false,
      error: 'El comentario de evaluación supera el límite de 4000 caracteres.',
    };
  }

  if (!isNonNegativeInt(ev.durationMs)) {
    return {
      valid: false,
      error: 'El tiempo de evaluación (durationMs) no es válido.',
    };
  }

  return {
    valid: true,
    sanitized: {
      action: 'evaluation',
      id,
      token,
      evaluation: {
        ease: ev.ease,
        clarity: ev.clarity,
        speed: ev.speed,
        comment,
        durationMs: ev.durationMs,
      },
    },
  };
}

function validateSkipPayload(
  payload: Record<string, unknown>
): PayloadValidationResult {
  const { id, token } = payload;

  if (typeof id !== 'string' || !UUID_REGEX.test(id)) {
    return { valid: false, error: 'El identificador de participación (id) no es un UUID válido.' };
  }
  if (typeof token !== 'string' || !UUID_REGEX.test(token)) {
    return { valid: false, error: 'El token de participación no es un UUID válido.' };
  }

  return {
    valid: true,
    sanitized: {
      action: 'skip',
      id,
      token,
    },
  };
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      ok: false,
      error: 'Método no permitido. Utiliza únicamente solicitudes POST.',
    });
    return;
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    res.status(429).json({
      ok: false,
      error: 'Se han recibido demasiadas solicitudes seguidas. Por favor espera unos segundos e inténtalo de nuevo.',
    });
    return;
  }

  const appsScriptUrl = (process.env.APPS_SCRIPT_URL ?? '').trim();
  const relaySecret = (process.env.RELAY_SECRET ?? '').trim();
  const pilotCode = (process.env.PILOT_CODE ?? '').trim();
  const isPilotCodeRequired = pilotCode.length > 0;

  let parsedBody: Record<string, unknown>;
  try {
    if (typeof req.body === 'string') {
      if (req.body.length > MAX_APPS_SCRIPT_JSON_CHARS) {
        res.status(413).json({
          ok: false,
          error: 'El tamaño de la solicitud supera el límite máximo permitido.',
        });
        return;
      }
      parsedBody = JSON.parse(req.body) as Record<string, unknown>;
    } else if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      parsedBody = req.body as Record<string, unknown>;
    } else {
      res.status(400).json({
        ok: false,
        error: 'El cuerpo de la solicitud debe ser un objeto JSON válido.',
      });
      return;
    }
  } catch {
    res.status(400).json({
      ok: false,
      error: 'No fue posible procesar el formato JSON de la solicitud.',
    });
    return;
  }

  const action = typeof parsedBody.action === 'string' ? parsedBody.action : '';

  // 1. Verificación de estado de acceso del piloto (sin exponer PILOT_CODE al frontend)
  const cookieHeader = getHeader(req.headers, 'cookie');
  const cookieToken = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  const headerToken = getHeader(req.headers, 'x-pilot-session').trim();
  const activeToken = headerToken || cookieToken;

  if (action === 'auth_status') {
    if (!isPilotCodeRequired) {
      res.status(200).json({
        ok: true,
        required: false,
        authenticated: true,
      });
      return;
    }

    const isAuthenticated = await verifyPilotSessionToken(
      activeToken,
      pilotCode,
      relaySecret
    );

    res.status(200).json({
      ok: true,
      required: true,
      authenticated: isAuthenticated,
    });
    return;
  }

  // 2. Validación inicial del código de acceso del piloto
  if (action === 'auth_verify') {
    if (!isPilotCodeRequired) {
      res.status(200).json({
        ok: true,
        required: false,
        authenticated: true,
      });
      return;
    }

    const submittedCode =
      typeof parsedBody.code === 'string' ? parsedBody.code.trim() : '';

    if (!submittedCode || !safeCompareStrings(submittedCode, pilotCode)) {
      res.status(401).json({
        ok: false,
        authenticated: false,
        error: 'El código de acceso ingresado es incorrecto.',
      });
      return;
    }

    const sessionToken = await createPilotSessionToken(pilotCode, relaySecret);
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(
        sessionToken
      )}; HttpOnly; Path=/; Max-Age=43200; SameSite=Lax`
    );

    res.status(200).json({
      ok: true,
      required: true,
      authenticated: true,
      sessionToken,
    });
    return;
  }

  // 3. Para las acciones protegidas (finding, evaluation, skip), exigir sesión válida si PILOT_CODE está activo
  if (isPilotCodeRequired) {
    const isSessionValid = await verifyPilotSessionToken(
      activeToken,
      pilotCode,
      relaySecret
    );

    if (!isSessionValid) {
      res.status(401).json({
        ok: false,
        codeRequired: true,
        error: 'Tu sesión de acceso al piloto expiró o no es válida. Ingresa nuevamente el código de acceso.',
      });
      return;
    }
  }

  // 4. Validar que la acción corresponda exclusivamente a finding, evaluation o skip
  let validationResult: PayloadValidationResult;

  if (action === 'finding') {
    validationResult = validateFindingPayload(parsedBody);
  } else if (action === 'evaluation') {
    validationResult = validateEvaluationPayload(parsedBody);
  } else if (action === 'skip') {
    validationResult = validateSkipPayload(parsedBody);
  } else {
    res.status(400).json({
      ok: false,
      error: 'La acción solicitada no es válida.',
    });
    return;
  }

  if (validationResult.valid === false) {
    res.status(400).json({
      ok: false,
      error: validationResult.error,
    });
    return;
  }

  // 5. Verificar configuración de variables de servidor antes de contactar a Google Apps Script
  if (!appsScriptUrl || !relaySecret) {
    res.status(503).json({
      ok: false,
      error:
        'El servidor no tiene configuradas las credenciales de conexión con Google Apps Script (APPS_SCRIPT_URL / RELAY_SECRET).',
    });
    return;
  }

  // 6. Construir el JSON definitivo incorporando RELAY_SECRET como propiedad `secret` (sin incluir jamás PILOT_CODE)
  const outboundPayload = {
    secret: relaySecret,
    ...validationResult.sanitized,
  };

  const outboundJson = JSON.stringify(outboundPayload);
  if (outboundJson.length > MAX_APPS_SCRIPT_JSON_CHARS) {
    res.status(413).json({
      ok: false,
      error:
        'El tamaño total del registro codificado supera el límite de 4.400.000 caracteres de Google Apps Script. Reduce el peso de los archivos adjuntos.',
    });
    return;
  }

  // 7. Enviar solicitud POST a Google Apps Script siguiendo redirecciones y con control de timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const gasResponse = await fetch(appsScriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Accept: 'application/json',
      },
      body: outboundJson,
      redirect: 'follow',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const rawText = await gasResponse.text();
    let gasData: Record<string, unknown> | null = null;

    try {
      gasData = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      res.status(502).json({
        ok: false,
        error:
          'El servicio de almacenamiento devolvió una respuesta con formato inesperado. Tus datos se mantienen en el formulario para que puedas reintentar.',
      });
      return;
    }

    if (!gasResponse.ok || !gasData || gasData.ok !== true) {
      const upstreamError =
        gasData && typeof gasData.error === 'string' && gasData.error.trim()
          ? gasData.error.trim()
          : 'No se pudo confirmar el guardado en Google Sheets.';

      res.status(502).json({
        ok: false,
        error: `${upstreamError} Tus respuestas se conservan para que puedas reintentar.`,
      });
      return;
    }

    // Si Google devuelve ok: true (incluso si email: 'error' o duplicate: true), el registro ya está guardado en Sheets
    res.status(200).json({
      ok: true,
      action,
      id: validationResult.sanitized.id,
      duplicate: Boolean(gasData.duplicate),
      email: typeof gasData.email === 'string' ? gasData.email : null,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    const isTimeout =
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError');

    res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? 'El servidor de almacenamiento tardó demasiado en responder. Tus respuestas no se han perdido; por favor intenta enviar nuevamente.'
        : 'Ocurrió un problema de conexión con el servidor de almacenamiento. Tus respuestas siguen en pantalla para que puedas reintentar.',
    });
  }
}

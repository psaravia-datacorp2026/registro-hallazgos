import {
  AllowedEvidenceExtension,
  FindingFieldKey,
  ProductOption,
  SourceOption,
} from '../types/finding';

export const FORM_VERSION = 'v3' as const;

export const TEXT_FIELD_LIMITS = {
  reporter: 300,
  product: 300,
  source: 300,
  observation: 6000,
  need: 6000,
  evaluationComment: 4000,
} as const;

export const PRODUCT_OPTIONS: {
  value: ProductOption;
  label: string;
}[] = [
  { value: 'Datasur', label: 'Datasur' },
  { value: 'ImexDBusiness', label: 'ImexDBusiness' },
  { value: 'Datlas / EXIM', label: 'Datlas / EXIM' },
  { value: 'Transversal / Datacorp', label: 'Transversal / Datacorp' },
  { value: 'Otro', label: 'Otro' },
];

export const SOURCE_OPTIONS: SourceOption[] = [
  'Cliente actual',
  'Prospecto',
  'Competencia',
  'Proveedor o partner',
  'Observación interna',
  'Investigación o información de mercado',
  'Otro',
];

export const QUESTION_TOOLTIPS = {
  reporterName:
    'Indica tu nombre para que podamos contactarte si necesitamos conocer más detalles.',
  product:
    'Selecciona el producto o servicio relacionado con la situación. Si corresponde a otra solución, selecciona Otro.',
  source: 'Indica quién o qué originó esta información.',
  whatHappened:
    'Describe una situación concreta. Cuéntanos qué viste, escuchaste o leíste. Si recuerdas una frase textual, puedes incluirla.',
  needAndDifficulty:
    'Explica qué intentaba conseguir la persona, cómo lo resuelve actualmente o qué ocurre cuando no puede hacerlo. Incluye únicamente información que conozcas.',
  evidence:
    'Puedes adjuntar una captura de pantalla o un documento que ayude a entender lo ocurrido.',
} as const;

export interface ContextualPlaceholderPair {
  whatHappened: string;
  needAndDifficulty: string;
}

export const DEFAULT_CONTEXTUAL_PLACEHOLDERS: ContextualPlaceholderPair = {
  whatHappened:
    'Ej.: Durante una demo, un prospecto preguntó si podía comparar las importaciones de dos países en una misma búsqueda.',
  needAndDifficulty:
    'Ej.: Necesitaba comparar mercados sin descargar varios archivos y consolidarlos manualmente en Excel.',
};

export const PRODUCT_CONTEXTUAL_PLACEHOLDERS: Partial<
  Record<ProductOption, ContextualPlaceholderPair>
> = {
  Datasur: {
    whatHappened:
      'Ej.: Durante una demo, un cliente preguntó si podía visualizar el crecimiento anual de sus competidores sin descargar los datos.',
    needAndDifficulty:
      'Ej.: Necesitaba comparar el desempeño de distintas empresas y actualmente construye sus gráficos en Excel.',
  },
  ImexDBusiness: {
    whatHappened:
      'Ej.: Un prospecto consultó si los registros marítimos incluían un identificador permanente para cada embarcación.',
    needAndDifficulty:
      'Ej.: Necesitaba seguir el historial de un buque aunque este cambiara de nombre.',
  },
  'Datlas / EXIM': {
    whatHappened:
      'Ej.: Al recuperar una búsqueda guardada, el usuario encontró los parámetros completos, pero tuvo que ejecutar nuevamente la consulta.',
    needAndDifficulty:
      'Ej.: Esperaba recuperar sus resultados directamente para continuar trabajando sin repetir acciones.',
  },
};

export function getContextualPlaceholders(
  product: ProductOption | ''
): ContextualPlaceholderPair {
  if (!product) {
    return DEFAULT_CONTEXTUAL_PLACEHOLDERS;
  }
  return PRODUCT_CONTEXTUAL_PLACEHOLDERS[product] ?? DEFAULT_CONTEXTUAL_PLACEHOLDERS;
}

export const ALL_FINDING_FIELDS: FindingFieldKey[] = [
  'reporterName',
  'product',
  'source',
  'whatHappened',
  'needAndDifficulty',
];

export const FINDING_FIELD_LABELS: Record<FindingFieldKey, string> = {
  reporterName: '¿Quién reporta el hallazgo?',
  product: '¿Con qué producto o servicio se relaciona?',
  source: '¿De dónde surge el hallazgo?',
  whatHappened: '¿Qué ocurrió o qué detectaste?',
  needAndDifficulty: '¿Qué necesitaba resolver y qué dificultad o consecuencia tuvo?',
};

export const EVIDENCE_CONSTRAINTS = {
  maxFiles: 3,
  /** Máximo 3 MiB entre todos los archivos combinados (3 * 1024 * 1024 = 3.145.728 bytes) */
  maxTotalBytes: 3 * 1024 * 1024,
  /** Nombre de archivo de hasta 180 caracteres */
  maxFileNameLength: 180,
  /** Límite máximo de caracteres del JSON completo para Google Apps Script */
  maxAppsScriptJsonChars: 4_400_000,
  allowedExtensions: [
    'JPG',
    'JPEG',
    'PNG',
    'WEBP',
    'PDF',
    'DOCX',
    'XLSX',
    'TXT',
  ] as AllowedEvidenceExtension[],
  acceptAttribute:
    '.jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.txt,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain',
};

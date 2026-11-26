import { EVIDENCE_CONSTRAINTS } from '../data/formConfig';
import {
  AllowedEvidenceExtension,
  AppsScriptAttachment,
  EvidenceAttachmentMeta,
} from '../types/finding';

export interface PendingEvidenceFile {
  meta: EvidenceAttachmentMeta;
  file: File;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension?: AllowedEvidenceExtension;
}

/**
 * Calcula el tamaño acumulado en bytes de una lista de archivos pendientes.
 */
export function getTotalEvidenceBytes(files: PendingEvidenceFile[]): number {
  return files.reduce((sum, item) => sum + item.meta.sizeBytes, 0);
}

/**
 * Valida un archivo candidato frente a las restricciones de la Iteración 04:
 * - Máximo 3 archivos.
 * - Nombre de hasta 180 caracteres.
 * - Formatos permitidos: JPG, JPEG, PNG, WEBP, PDF, DOCX, XLSX y TXT.
 * - Máximo 3 MiB combinados entre todos los archivos adjuntos.
 */
export function validateEvidenceFile(
  file: File,
  existingFiles: PendingEvidenceFile[]
): FileValidationResult {
  if (existingFiles.length >= EVIDENCE_CONSTRAINTS.maxFiles) {
    return {
      valid: false,
      error: `Solo puedes adjuntar un máximo de ${EVIDENCE_CONSTRAINTS.maxFiles} archivos por hallazgo.`,
    };
  }

  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return {
      valid: false,
      error: 'El archivo seleccionado no tiene un nombre válido.',
    };
  }

  if (trimmedName.length > EVIDENCE_CONSTRAINTS.maxFileNameLength) {
    return {
      valid: false,
      error: `El nombre del archivo supera el máximo permitido de ${EVIDENCE_CONSTRAINTS.maxFileNameLength} caracteres.`,
    };
  }

  const parts = trimmedName.split('.');
  const rawExt = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';
  const allowed = EVIDENCE_CONSTRAINTS.allowedExtensions as readonly string[];

  if (!rawExt || !allowed.includes(rawExt)) {
    return {
      valid: false,
      error: `El archivo "${trimmedName}" tiene un formato no compatible. Formatos permitidos: JPG, JPEG, PNG, WEBP, PDF, DOCX, XLSX y TXT.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `El archivo "${trimmedName}" está vacío.`,
    };
  }

  const currentTotalBytes = getTotalEvidenceBytes(existingFiles);
  if (currentTotalBytes + file.size > EVIDENCE_CONSTRAINTS.maxTotalBytes) {
    const newTotalMib = ((currentTotalBytes + file.size) / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `El archivo "${trimmedName}" hace que el total acumulado (${newTotalMib} MiB) supere el límite máximo de 3 MiB entre todos los archivos.`,
    };
  }

  return {
    valid: true,
    extension: rawExt as AllowedEvidenceExtension,
  };
}

/**
 * Formatea el tamaño en bytes a una cadena legible (KB o MiB).
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mib = kb / 1024;
  return `${mib.toFixed(2)} MiB`;
}

/**
 * Convierte un archivo individual a Base64 puro, eliminando el prefijo `data:*;base64,`.
 */
function fileToRawBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error(`No se pudo codificar el archivo "${file.name}".`));
        return;
      }
      const commaIndex = result.indexOf(',');
      const pureBase64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      resolve(pureBase64.trim());
    };

    reader.onerror = () => {
      reject(new Error(`Error al leer el archivo "${file.name}".`));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Valida el tamaño acumulado antes de convertir y transforma los archivos adjuntos
 * a la estructura `{ name, base64 }` esperada por Google Apps Script v2.
 */
export async function encodeEvidenceFilesToBase64(
  files: PendingEvidenceFile[]
): Promise<AppsScriptAttachment[]> {
  if (files.length === 0) {
    return [];
  }

  if (files.length > EVIDENCE_CONSTRAINTS.maxFiles) {
    throw new Error(
      `Solo se permiten hasta ${EVIDENCE_CONSTRAINTS.maxFiles} archivos adjuntos.`
    );
  }

  const totalBytes = getTotalEvidenceBytes(files);
  if (totalBytes > EVIDENCE_CONSTRAINTS.maxTotalBytes) {
    throw new Error(
      'El tamaño acumulado de los archivos adjuntos supera el límite máximo de 3 MiB.'
    );
  }

  const encoded: AppsScriptAttachment[] = [];
  for (const item of files) {
    const cleanName = item.meta.name.trim();
    if (cleanName.length > EVIDENCE_CONSTRAINTS.maxFileNameLength) {
      throw new Error(
        `El nombre del archivo "${cleanName.slice(0, 30)}..." supera los ${
          EVIDENCE_CONSTRAINTS.maxFileNameLength
        } caracteres.`
      );
    }

    const base64 = await fileToRawBase64(item.file);
    encoded.push({
      name: cleanName,
      base64,
    });
  }

  return encoded;
}

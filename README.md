# Datacorp — Formulario piloto de hallazgos (Iteración 04)

Aplicación web construida para la **prueba de usabilidad interna** del Departamento de Innovación y Desarrollo de Datacorp, conectada con **Google Apps Script v2** (Google Sheets, Google Drive y notificación consolidada por correo) a través de una función serverless en **Vercel** (`/api/submit`).

---

## 1. Arquitectura de integración

```text
Frontend React/Vite ──(POST /api/submit)──► Vercel Serverless Function (api/submit.ts)
                                                      │
                                                      ├─► Valida sesión de PILOT_CODE en servidor
                                                      ├─► Valida contrato (finding | evaluation | skip)
                                                      ├─► Valida límites de texto y adjuntos Base64 (≤ 3 MiB / ≤ 4.4M chars)
                                                      └─► Añade RELAY_SECRET ("secret") y envía POST a Google Apps Script v2
                                                                    │
                                                                    ▼
                                                  Google Sheets + Google Drive + Email PDF
```

- El navegador **nunca** realiza solicitudes directas a Google Apps Script ni conoce `APPS_SCRIPT_URL`, `RELAY_SECRET` o `PILOT_CODE`.
- Toda la lógica de generación de PDF, cálculo de campos completados/omitidos, envío de un único correo por participación y activador de respaldo reside en Google Apps Script v2.

---

## 2. Archivos creados o modificados en la Iteración 04

| Archivo | Descripción |
| :--- | :--- |
| `.env.example` | Plantilla de variables de entorno requeridas exclusivamente en el servidor (`APPS_SCRIPT_URL`, `RELAY_SECRET`, `PILOT_CODE`). |
| `.gitignore` | Exclusión de `.env`, `.env.local` y variantes con credenciales privadas. |
| `api/submit.ts` | Función serverless de Vercel que valida `PILOT_CODE`, verifica el esquema de las acciones `finding`, `evaluation` y `skip`, inyecta `secret: RELAY_SECRET`, sigue redirecciones de Apps Script y comprueba explícitamente `ok: true`. |
| `tsconfig.node.json` | Incluye `api/**/*.ts` en la verificación estricta de tipos durante `npm run build`. |
| `src/types/finding.ts` | Contratos TypeScript para `AppsScriptFindingRequest`, `AppsScriptEvaluationRequest`, `AppsScriptSkipRequest` y `AppsScriptAttachment`. |
| `src/data/formConfig.ts` | Versión de contrato `v3`, límites de caracteres (`300` / `6000` / `4000`) y límite acumulado de evidencia (`3 MiB` combinados y `4.400.000` caracteres JSON). |
| `src/services/evidenceStorageService.ts` | Validación previa de tamaño acumulado (`≤ 3 MiB`), longitud de nombre (`≤ 180` caracteres) y conversión a Base64 puro (sin prefijo `data:`). |
| `src/services/submissionService.ts` | Cliente HTTP hacia `/api/submit` para `submitFinding` (`action: "finding"`), `submitEvaluation` (`action: "evaluation"`), `skipEvaluation` (`action: "skip"`) y validación de `PILOT_CODE`, más modo simulado explícito (`?mock=1`) separado para desarrollo visual. |
| `src/components/PilotAccessGate.tsx` | Pantalla de acceso coherente con el sistema visual Datacorp cuando `PILOT_CODE` está configurado en el servidor. |
| `src/components/fields/EvidenceUploader.tsx` | Actualización de restricciones visibles a máximo 3 archivos y 3 MiB acumulados en total. |
| `src/components/IntroSection.tsx`, `src/components/SubmissionConfirmation.tsx`, `src/App.tsx` | Limpieza completa de referencias a entorno local, guardado simulado o ausencia de conexión externa en el modo conectado, manteniendo el mismo `id` y `token` (UUID v4) durante toda la participación y reintentos. |

---

## 3. Variables de entorno necesarias

Crea un archivo `.env.local` en la raíz del proyecto (excluido de Git) a partir de `.env.example`:

```env
APPS_SCRIPT_URL=https://script.google.com/macros/s/AKfycbwB1jgbBvAz97CfC8SAZZ3Osfjji-8zW2dHXBO3mUz8Pr66PBokyM5_eQ_mKnNlIPjj/exec
RELAY_SECRET=TU_CLAVE_SECRETA_COMPARTIDA_CON_APPS_SCRIPT
PILOT_CODE=CODIGO_OPCIONAL_DE_ACCESO_AL_PILOTO
```

> **Seguridad:**
> - **Nunca** agregues el prefijo `VITE_` a estas variables.
> - Si `PILOT_CODE` se deja vacío, el formulario se abre directamente sin pantalla de código de acceso. Si se define un valor, el servidor solicitará el código una única vez por sesión antes de mostrar el formulario y validará la sesión firmada en cada envío (`finding`, `evaluation`, `skip`).

---

## 4. Ejecución local con `vercel dev` y modo visual simulado

### A. Ejecución completa con funciones serverless (`vercel dev`)

Para probar el flujo completo en local incluyendo la función serverless `api/submit.ts`:

1. Instala dependencias del proyecto:
   ```bash
   npm install
   ```
2. Configura tu archivo `.env.local` con `APPS_SCRIPT_URL`, `RELAY_SECRET` y (opcionalmente) `PILOT_CODE`.
3. Ejecuta el entorno local de Vercel:
   ```bash
   npx vercel dev
   ```
4. Abre la dirección local indicada por Vercel CLI (por defecto `http://localhost:3000`).

### B. Modo simulado explícito para desarrollo visual (`?mock=1`)

Si deseas revisar únicamente la interfaz visual con `npm run dev` sin conectar con el backend:

```bash
npm run dev
```

Y abre en el navegador:
`http://localhost:5173/?mock=1`

*(Este modo nunca se activa silenciosamente como respaldo ante errores del servidor; en el modo conectado normal, toda confirmación requiere `ok: true` desde `/api/submit`).*

---

## 5. Procedimiento para realizar una prueba integral (End-to-End)

Una vez introducido `RELAY_SECRET` en `.env.local` y ejecutado `npx vercel dev`:

1. **Verificación de acceso (`PILOT_CODE`):**
   - Si configuraste `PILOT_CODE`, comprueba que aparezca la tarjeta **Acceso al piloto interno**, que rechace un código incorrecto y que desbloquee el formulario al ingresar el código válido.
2. **Registro de hallazgo (`action: "finding"`):**
   - Selecciona un producto (ej. `Datasur`), un origen (ej. `Prospecto`), redacta una observación y adjunta 1 o 2 archivos de prueba (cuyo peso combinado sea menor a 3 MiB).
   - Presiona **Enviar hallazgo**.
   - Verifica en Google Sheets que se haya creado la fila con el `id` (UUID), los metadatos de tiempo (`version: "v3"`, `startedAt`, `firstInteractionAt`, `submittedAt`, `durationMs`, `firstInteractionDurationMs`), los archivos guardados en Google Drive y el estado de correo `pendiente`.
3. **Evaluación de usabilidad (`action: "evaluation"` o `action: "skip"`):**
   - Tras la confirmación **¡Hallazgo registrado!**, se abrirá automáticamente el modal **¿Cómo fue tu experiencia?**.
   - **Caso A (Envío de evaluación):** Selecciona valores en las escalas 1–5 y/o escribe un comentario, y presiona **Enviar evaluación**. Comprueba que se actualice la **misma fila** en Google Sheets y se envíe el correo con el PDF consolidado.
   - **Caso B (Omisión explícita):** En una segunda participación (`Registrar otro hallazgo`), presiona **Omitir evaluación** (o cierra el modal con `×` / `Escape`). Comprueba que se envíe `action: "skip"` con el mismo `id` y `token`, actualizando la fila y disparando el correo con el PDF del hallazgo.

---

## 6. Configuración requerida para el futuro despliegue en Vercel

Cuando el propietario decida desplegar la aplicación en Vercel:

1. Importar el repositorio en **Vercel** (Framework Preset: **Vite**).
2. En **Project Settings → Environment Variables**, registrar:
   - `APPS_SCRIPT_URL`: `https://script.google.com/macros/s/AKfycbwB1jgbBvAz97CfC8SAZZ3Osfjji-8zW2dHXBO3mUz8Pr66PBokyM5_eQ_mKnNlIPjj/exec`
   - `RELAY_SECRET`: *(valor privado configurado en Google Apps Script v2)*
   - `PILOT_CODE`: *(código de acceso interno para los participantes del piloto)*
3. Ejecutar el despliegue. Vercel detectará automáticamente el frontend en Vite y la función serverless en `api/submit.ts`.

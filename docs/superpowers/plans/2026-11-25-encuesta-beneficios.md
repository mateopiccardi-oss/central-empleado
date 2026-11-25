# Encuesta de beneficios Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una página `encuesta.html` donde cada empleado, identificado por su mail corporativo, evalúa los 8 beneficios, elige hasta 3 favoritos y propone beneficios nuevos; las respuestas se guardan en una Google Sheet.

**Architecture:** Página estática de un solo flujo en pasos, con la lógica pura (validación, favoritos, armado del payload) en `encuesta-logic.js` para poder testearla con `node --test`. Un Apps Script (`apps_script/encuesta.gs`) recibe el POST y hace upsert por mail en la hoja "Respuestas". Mismo mecanismo de envío que `formulario_inscripcion.html` (`fetch` POST con `JSON.stringify`, sin headers).

**Tech Stack:** HTML/CSS/JS vanilla, Google Apps Script, Google Sheets, `node --test` (Node ≥ 18, sin dependencias), Netlify (deploy manual).

**Spec:** `docs/superpowers/specs/2026-11-25-encuesta-beneficios-design.md`

## Global Constraints

- Solo mails `@movistararena.com.ar` (validado en cliente y en el script).
- Una respuesta por mail; reenviar reemplaza la fila anterior.
- Escala de 1 a 5 estrellas; máximo 3 favoritos.
- Los 8 beneficios, en este orden e ids: `social-lunch` Social Lunch, `samshop` Samshop, `club-beneficios` Club de Beneficios, `arcor` Arcor en Casa, `molinos` Tienda Molinos, `sportclub` SportClub, `motorola` Motorola, `medialunas` Las Medialunas del Abuelo.
- Categorías: `gastronomia`, `salud`, `educacion`, `viajes`, `otros`.
- Mismo estilo visual (variables CSS, fuentes Barlow / Barlow Condensed) que `formulario_inscripcion.html`; pensado para celular.
- Deploy: copiar archivos a `public/` y `netlify deploy --prod --dir=public`. Nunca `--dir=.` (publicaría archivos privados).
- No modificar `index.html` salvo que el usuario lo pida al final (Task 4).

## Review Focus

- Mail con mayúsculas o espacios (`" Ana@MovistarArena.com.ar "`): se acepta normalizado a minúsculas y sin espacios. (Task 1, Task 3)
- Dominio parecido (`ana@movistararena.com.ar.evil.com`, `ana@xmovistararena.com.ar`): se rechaza. (Task 1, Task 3)
- Intentar marcar un 4.º favorito: se ignora, no rompe ni reemplaza. (Task 1)
- Texto libre que empieza con `=`, `+`, `-` o `@` (inyección de fórmulas en Sheets): se guarda como texto literal. (Task 3)
- Reenvío con el mismo mail en distinto formato de mayúsculas: reemplaza la fila, no duplica. (Task 3)
- Beneficio marcado "No lo uso" sin estrellas: es válido; si lo usa ("sí"/"a veces") las estrellas son obligatorias. (Task 1)

---

### Task 1: Lógica de la encuesta

**Files:**
- Create: `encuesta-logic.js`
- Test: `tests/encuesta-logic.test.js`

**Interfaces:**
- Produces (exportado con `module.exports` si existe, y como global `EncuestaLogic` en el navegador):
  - `BENEFICIOS: {id: string, nombre: string}[]` y `CATEGORIAS: {id: string, nombre: string}[]` con los valores de Global Constraints.
  - `normalizarMail(s: string): string` — `trim()` + minúsculas.
  - `mailValido(s: string): boolean` — true solo si, normalizado, coincide con `^[^@\s]+@movistararena\.com\.ar$`.
  - `toggleFavorito(favs: string[], id: string, max = 3): string[]` — devuelve un array nuevo; si `id` está, lo quita; si no está y ya hay `max`, devuelve igual; si no, lo agrega.
  - `validarEstado(estado): {ok: boolean, error?: string}` donde `estado = {mail, beneficios: {[id]: {uso: 'si'|'a_veces'|'no'|undefined, estrellas: number|undefined}}, favoritos: string[], categorias: string[], propuesta: string}`. Falla si el mail es inválido, si algún beneficio no tiene `uso`, o si `uso` es `si`/`a_veces` sin `estrellas` entero de 1 a 5.
  - `construirPayload(estado): object` — `{action: 'enviar', mail: <normalizado>, beneficios, favoritos, categorias, propuesta: <trim, máx. 1000 caracteres>}`; para `uso === 'no'` fuerza `estrellas: null`.

- [ ] **Step 1: Write the failing tests** en `tests/encuesta-logic.test.js` (`node:test` + `node:assert`):
  - `mailValido` acepta `"ana@movistararena.com.ar"` y `" Ana@MovistarArena.com.ar "`; rechaza `"ana@gmail.com"`, `"ana@movistararena.com.ar.evil.com"`, `"ana@xmovistararena.com.ar"`, `""`, `"ana"`.
  - `toggleFavorito(['a','b','c'], 'd')` devuelve `['a','b','c']`; `toggleFavorito(['a','b','c'], 'b')` devuelve `['a','c']`; `toggleFavorito([], 'a')` devuelve `['a']`; no muta el array recibido.
  - `validarEstado` con `uso: 'no'` y sin estrellas → `ok: true`; con `uso: 'si'` sin estrellas → `ok: false`; con `estrellas: 6` o `2.5` → `ok: false`; con un beneficio sin `uso` → `ok: false`.
  - `construirPayload` pasa `estrellas` a `null` cuando `uso === 'no'`, normaliza el mail y recorta `propuesta` a 1000 caracteres.

- [ ] **Step 2: Run to verify failure** — `node --test tests/` → FAIL (`Cannot find module '../encuesta-logic.js'`).

- [ ] **Step 3: Implement** las funciones de Interfaces en `encuesta-logic.js`.

- [ ] **Step 4: Run to verify pass** — `node --test tests/` → todos PASS.

- [ ] **Step 5: Commit**

```bash
git add encuesta-logic.js tests/encuesta-logic.test.js
git commit -m "feat: logica de la encuesta de beneficios con tests"
```

---

### Task 2: Página `encuesta.html`

**Files:**
- Create: `encuesta.html`

**Interfaces:**
- Consumes: `EncuestaLogic` de Task 1 (`<script src="encuesta-logic.js">`).
- Produces: constante `SCRIPT_URL` al inicio del `<script>` inline (placeholder `"PEGAR_URL_DEL_SCRIPT_AQUI"` hasta Task 4), y función `enviar()` que hace `fetch(SCRIPT_URL, {method:'POST', body: JSON.stringify(payload)})` y espera `{ok: boolean, error?: string}`.

- [ ] **Step 1: Estructura y estilo.** Copiar de `formulario_inscripcion.html` el `<head>`, las variables `:root`, el fondo y los componentes de paso/botón/error (`.step`, `.step.on`, `showStep`, `showErr`, `setLoading`). Título: `Encuesta de beneficios — Movistar Arena`.

- [ ] **Step 2: Cinco pasos** (`#step-1` … `#step-5`):
  1. Mail corporativo; "Continuar" usa `mailValido`, error "Usá tu mail @movistararena.com.ar."
  2. Una tarjeta por cada elemento de `BENEFICIOS`: radios "Sí / A veces / No" y 5 estrellas clicables (las estrellas se ocultan si eligió "No"). "Continuar" usa `validarEstado` y muestra su `error`.
  3. Lista de los 8 beneficios como chips; el toque llama a `toggleFavorito`; contador "n/3".
  4. Checkboxes de `CATEGORIAS` y `<textarea maxlength="1000">` para la propuesta (ambos opcionales).
  5. Gracias. Si el envío falla, se queda en el paso 4 con el error visible y el botón habilitado.

- [ ] **Step 3: Verificar a mano** — abrir `encuesta.html` en el navegador (ancho 375 px y escritorio): se puede recorrer todo; un mail de gmail bloquea el paso 1; no se puede avanzar sin calificar un beneficio usado; el 4.º favorito no se marca. Con `SCRIPT_URL` sin configurar, enviar muestra el error de conexión sin romper la página.

- [ ] **Step 4: Commit**

```bash
git add encuesta.html
git commit -m "feat: pagina de la encuesta de beneficios"
```

---

### Task 3: Apps Script

**Files:**
- Create: `apps_script/encuesta.gs`

**Interfaces:**
- Consumes: payload de `construirPayload` (Task 1).
- Produces: `doPost(e): ContentService.TextOutput` JSON `{ok: true}` o `{ok: false, error: string}`; hoja "Respuestas" con encabezados, en este orden: `fecha, mail, ` y por cada beneficio `<id>_uso, <id>_estrellas` (8 pares, en el orden de Global Constraints), `favoritos, categorias, propuesta`. `favoritos` y `categorias` se guardan unidos con `", "`.

- [ ] **Step 1: Implement** en `encuesta.gs`:
  - `doPost(e)`: parsea `e.postData.contents`, ignora `action` distinto de `"enviar"`, normaliza el mail (trim + minúsculas) y rechaza con `{ok:false, error:"Mail no permitido"}` si no coincide con `^[^@\s]+@movistararena\.com\.ar$`. Valida `uso` ∈ {si, a_veces, no} y `estrellas` ∈ 1–5 o `null`; ante datos malformados devuelve `{ok:false, error:"Datos inválidos"}`.
  - `asegurarHoja_()`: crea la hoja "Respuestas" con los encabezados si no existe.
  - `sanitizar_(texto)`: si empieza con `=`, `+`, `-` o `@`, antepone `'` para que Sheets lo trate como texto. Se aplica a mail y propuesta.
  - Upsert: busca el mail en la columna B (comparación en minúsculas); si existe reescribe esa fila, si no agrega una al final. Usar `LockService.getScriptLock()` alrededor de la escritura.

- [ ] **Step 2: Verificar a mano** (tras desplegar en Task 4): `curl` con POST de un payload válido → `{"ok":true}` y fila nueva; el mismo mail con otro formato de mayúsculas → misma fila actualizada; `ana@gmail.com` → `{"ok":false,...}`; `propuesta: "=1+1"` → celda con el texto `=1+1`, no `2`.

- [ ] **Step 3: Commit**

```bash
git add apps_script/encuesta.gs
git commit -m "feat: apps script que guarda las respuestas de la encuesta"
```

---

### Task 4: Despliegue y prueba de punta a punta

**Files:**
- Modify: `encuesta.html` (solo la constante `SCRIPT_URL`)
- Copy a `public/`: `encuesta.html`, `encuesta-logic.js`

**Requiere al usuario** (no automatizable): crear una Google Sheet nueva, abrir Extensiones → Apps Script, pegar `apps_script/encuesta.gs`, desplegar como aplicación web (ejecutar como el propietario, acceso para cualquiera de la organización/dominio igual que el script del sorteo) y pasar la URL `/exec`.

- [ ] **Step 1:** Con la URL recibida, actualizar `SCRIPT_URL` en `encuesta.html`.
- [ ] **Step 2:** Correr los chequeos de Task 3 Step 2 contra el script real y repetir una encuesta completa desde el navegador; confirmar la fila en la Sheet.
- [ ] **Step 3:** Copiar `encuesta.html` y `encuesta-logic.js` a `public/` y ejecutar `netlify deploy --prod --dir=public`. Abrir la URL publicada y enviar una respuesta de prueba; borrar esa fila de la Sheet después.
- [ ] **Step 4:** Preguntar al usuario si quiere un link a la encuesta desde la Central (`index.html`) y dónde; si sí, hacerlo en un cambio aparte y repetir el deploy.
- [ ] **Step 5: Commit**

```bash
git add encuesta.html
git commit -m "chore: configura la URL del script de la encuesta"
```

---

## Addendum (2026-11-25): preguntas de conocimiento, prescindible y comentarios
Implementado con TDD sobre las Tasks 1–3 (ver "Cambio aprobado" en el spec). Interfaces nuevas: `PREGUNTAS_CONOCIMIENTO`, `validarBeneficios(estado)`, `validarConocimiento(estado)` (y `validarEstado` las compone); payload suma `conocimiento`, `prescindible`, `comentarios`; el script suma `CONOCIMIENTO_IDS` y las 5 columnas nuevas. La página pasó a 6 pantallas (5 pasos + gracias).

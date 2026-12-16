# Encuesta de beneficios — diseño

## Intención
Que los empleados de Movistar Arena (a través de la Central del Empleado) evalúen los beneficios actuales, marquen cuáles valoran más y propongan beneficios nuevos. El resultado le sirve a quien gestiona los beneficios para decidir qué mantener, mejorar o sumar.

## Objetivos
- Evaluar los 8 beneficios actuales: Social Lunch, Samshop, Club de Beneficios, Arcor en Casa, Tienda Molinos, SportClub, Motorola, Las Medialunas del Abuelo.
- Relevar los favoritos (elegir hasta 3).
- Recoger propuestas de beneficios nuevos (texto libre + categorías para tildar).
- Una respuesta por mail corporativo.

## No objetivos / anti-objetivos
- No verificar que el mail sea realmente de quien lo escribe (limitación de una página estática; se acepta).
- No es anónima: el mail queda guardado con la respuesta.
- No tocar `index.html` más allá, a lo sumo, de un link a la encuesta (a decidir con el usuario al final).
- Fracaso: que se pueda enviar con un mail ajeno al dominio, o que una persona duplique respuestas.

## Restricciones
- Sitio estático en Netlify con deploy manual: copiar a `public/` y `netlify deploy --prod --dir=public` (nunca `--dir=.`).
- Mismo estilo visual y mismo mecanismo de guardado que `formulario_inscripcion.html` (Google Apps Script + Google Sheet).

## Enfoques considerados
- **A) Página propia + Apps Script + Sheet (elegido por el usuario).** Coherente con el sitio, respuestas en una Sheet propia; requiere desplegar un script y el mail no queda verificado.
- B) Google Forms enlazado: más rápido y con mail verificado, pero no se ve como el sitio y es menos flexible.
- C) Sección dentro de `index.html`: descartado (archivo de 460 KB, mezcla responsabilidades).

## Diseño
**Página `encuesta.html`**, un solo flujo en pasos, pensado para celular:
1. Mail corporativo (valida formato y que termine en `@movistararena.com.ar`).
2. Por cada beneficio: "¿Lo usás?" (sí / a veces / no) y calificación de 1 a 5 estrellas.
3. Elegir hasta 3 favoritos.
4. Propuestas: categorías para tildar (gastronomía, salud y bienestar, educación, viajes, otros) y texto libre.
5. Pantalla de gracias.

**Backend (Apps Script)**: recibe el envío por POST y escribe una fila en la hoja "Respuestas" con: fecha, mail, uso y estrellas de cada beneficio, favoritos, categorías, propuesta. Si el mail ya existe, reemplaza esa fila. El script rechaza mails fuera del dominio.

## Mis decisiones (a revisar)
- Escala de 1 a 5 estrellas, máximo 3 favoritos y las categorías de arriba.
- Encuesta en pasos, no en una sola pantalla larga.
- El código del Apps Script lo escribo yo; el usuario lo pega y lo despliega una vez y me pasa la URL.
- Resumen de resultados fuera de alcance por ahora (se mira directo en la Sheet).

## Lo que queda al implementador
Textos exactos, validaciones de detalle, manejo de errores de red y diseño fino de los componentes.

## Cambio aprobado el 2026-11-25 (después del diseño original)
A partir de un modelo de encuesta que aportó el usuario, se suman tres preguntas. Se descartó la pregunta de retención (la encuesta no es anónima) y las secciones del modelo que ya cubría la calificación por beneficio.
- **Paso nuevo "Conocimiento"** (paso 4 de 5): tres afirmaciones de 1 a 5, todas obligatorias: `conoce` ("Conozco en detalle los beneficios que ofrece la empresa."), `claridad` ("Sé cómo acceder a cada beneficio y la información es clara."), `proceso` ("El proceso para usar los beneficios es simple y ágil.").
- **Paso final** suma dos textos libres opcionales (máx. 1000 caracteres): `prescindible` (beneficio que sirve poco o se reemplazaría) y `comentarios`.
- **Hoja "Respuestas"**: columnas nuevas `conocimiento_conoce`, `conocimiento_claridad`, `conocimiento_proceso` (antes de `favoritos`) y `prescindible`, `comentarios` (al final).
- Flujo resultante: mail → beneficios → favoritos → conocimiento → propuestas → gracias.

## Cambio aprobado el 2026-11-25 (escala de calificación)
La calificación de cada beneficio pasa de 1–5 estrellas a **1–10**, con botones numéricos (dos filas de 5). El campo `estrellas` se renombra `calificacion` y las columnas de la Sheet pasan a `<id>_calificacion`. Las tres afirmaciones de "Conocimiento" siguen de 1 a 5.

## Cambio aprobado el 2026-11-25 (rediseño visual)
Rediseño a pedido del usuario, con la identidad de la Central (fondo `#050D1A`, cian `#00C8F5`, Barlow Condensed + Barlow). El paso de beneficios muestra **un beneficio por pantalla** con su logo (`encuesta-img/`, extraídos del `index.html` y reducidos), y la calificación 1–10 se muestra como un marcador: número grande y medidor de 10 segmentos. Favoritos se eligen tocando los logos. Al publicar hay que copiar también la carpeta `encuesta-img/` a `public/`.

## Cambio aprobado el 2026-11-25 (lista de beneficios)
Tras repasar los beneficios uno por uno con el usuario: se mantienen Social Lunch, Samshop, Club de Beneficios, Arcor en Casa, Tienda Molinos, SportClub y Motorola; se **saca Las Medialunas del Abuelo**; se **agregan** `prepaga` (Prepaga médica), `adelanto-haberes` (Adelanto de haberes) y `sorteo-entradas` (Sorteo de entradas), al final y en ese orden. Son 10 beneficios. Los tres nuevos no tienen logo: llevan un ícono sobre el recuadro blanco. Las descripciones de los nuevos son propuesta de Claude, pendientes de revisión del usuario.

## Cambio aprobado el 2026-11-25 (lista de beneficios, segunda ronda)
Se **saca** `adelanto-haberes` (Adelanto de haberes) y se **agrega** `eventos-shows` ("Participación en eventos y shows", descripción: "Acceso gratis a los shows.") al final. Lista vigente (10), en orden: social-lunch, samshop, club-beneficios, arcor, molinos, sportclub, motorola, prepaga, sorteo-entradas, eventos-shows. Este beneficio lleva un ícono de estrella (sin logo).

## Cambio aprobado el 2026-11-25 (fusión de beneficios)
Se **fusionan** `sorteo-entradas` y `eventos-shows` en uno solo: `eventos-shows`, "Participación en eventos y shows", descripción "Acceso gratis a los shows y sorteo de entradas." (ícono de estrella). Lista vigente (9), en orden: social-lunch, samshop, club-beneficios, arcor, molinos, sportclub, motorola, prepaga, eventos-shows.

## Cambio aprobado el 2026-11-25 (lista vertical)
A pedido del usuario ("de arriba para abajo al votar") el paso de beneficios vuelve a ser **una sola pantalla con los 9 beneficios en lista vertical**, en vez de uno por pantalla. Cada tarjeta lleva logo/ícono, "¿Lo usás?" y la escala 1–10 horizontal (aparece si lo usa). Un contador "Respondiste N de 9" se actualiza en vivo, y si falta alguno, la página lleva a esa tarjeta y la marca en rojo. `validarBeneficios` devuelve el `id` del primero incompleto.

## Cambio aprobado el 2026-11-25 (último paso: opinión)
El paso 5 se titula **"Queremos conocer tu opinión"** y junta tres preguntas abiertas y opcionales (máx. 1000 caracteres): `agregar` ("¿Qué beneficio te gustaría que agreguemos?"), `sacar` ("¿Cuál sacarías?") y `modificar` ("¿Cuál modificarías y cómo?"). Reemplazan a las categorías, la propuesta, el "prescindible" y los comentarios, que se eliminaron. Columnas finales de la hoja: `…, favoritos, agregar, sacar, modificar`.

## Cambio (2026-11-25): el script no depende de una Sheet previa
El usuario creó solo el proyecto de Apps Script (sin Sheet). Como el script usaba la hoja activa, habría fallado. Ahora `obtenerSpreadsheet_()` crea la Sheet "Encuesta de beneficios - respuestas" la primera vez, guarda su id en las propiedades del script (`SHEET_ID`) y la reabre en cada envío; la hoja se llama "Respuestas". La función `urlDeLaSheet()` se ejecuta a mano desde el editor para autorizar permisos y ver el link. Una hoja "Respuestas" vacía recibe los encabezados antes de la primera fila.

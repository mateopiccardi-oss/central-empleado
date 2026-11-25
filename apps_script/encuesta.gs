// Apps Script de la encuesta de beneficios.
// Es un proyecto independiente (no hace falta crear una Sheet): la primera vez que llega
// una respuesta, el script crea la Sheet "Encuesta de beneficios - respuestas" en el Drive
// de quien lo despliega y guarda su id. Para ver el link de esa Sheet, ejecutar a mano
// la función urlDeLaSheet desde el editor.

var BENEFICIO_IDS = ['social-lunch', 'samshop', 'club-beneficios', 'arcor', 'molinos', 'sportclub', 'motorola', 'prepaga', 'eventos-shows'];
var CONOCIMIENTO_IDS = ['conoce', 'claridad', 'proceso'];
var USOS = ['si', 'a_veces', 'no'];
var HOJA = 'Respuestas';
var PROP_SHEET_ID = 'SHEET_ID';
// Cambia en cada versión importante; doGet la muestra para verificar qué está publicado.
var VERSION = '2026-11-25-sheet-propia';
var MAIL_RE = /^[^@\s]+@movistararena\.com\.ar$/;

function encabezados_() {
  var h = ['fecha', 'mail'];
  BENEFICIO_IDS.forEach(function (id) { h.push(id + '_uso', id + '_calificacion'); });
  CONOCIMIENTO_IDS.forEach(function (id) { h.push('conocimiento_' + id); });
  h.push('favoritos', 'agregar', 'sacar', 'modificar');
  return h;
}

function respuesta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Evita que Sheets interprete como fórmula un texto que empieza con = + - @
function sanitizar_(texto) {
  var s = String(texto == null ? '' : texto);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// Abre la Sheet guardada; si todavía no existe, la crea y guarda su id.
function obtenerSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_SHEET_ID);
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.create('Encuesta de beneficios - respuestas');
  props.setProperty(PROP_SHEET_ID, ss.getId());
  return ss;
}

function asegurarHoja_() {
  var ss = obtenerSpreadsheet_();
  var hoja = ss.getSheetByName(HOJA);
  if (!hoja) {
    var hojas = ss.getSheets();
    // Sheet recién creada: aprovechar su hoja por defecto en vez de dejar una vacía.
    if (hojas.length === 1 && hojas[0].getLastRow() === 0) {
      hoja = hojas[0];
      hoja.setName(HOJA);
    } else {
      hoja = ss.insertSheet(HOJA);
    }
  }
  if (hoja.getLastRow() === 0) hoja.appendRow(encabezados_());
  return hoja;
}

// Ejecutar a mano desde el editor: autoriza el script, deja la Sheet lista y muestra su link.
function urlDeLaSheet() {
  asegurarHoja_();
  var url = obtenerSpreadsheet_().getUrl();
  Logger.log(url);
  return url;
}

// Deja solo ids conocidos, sin repetidos, en el orden recibido.
function filtrarIds_(lista, validos, max) {
  var out = [];
  (Array.isArray(lista) ? lista : []).forEach(function (x) {
    if (validos.indexOf(x) !== -1 && out.indexOf(x) === -1) out.push(x);
  });
  return out.slice(0, max);
}

// 'no' no lleva puntaje; si lo usa, entero entre 1 y max.
function puntajeValido_(uso, e, max) {
  if (uso === 'no') return e === null || e === undefined;
  return typeof e === 'number' && e % 1 === 0 && e >= 1 && e <= max;
}

function construirFila_(d, mail) {
  var fila = [new Date(), sanitizar_(mail)];
  for (var i = 0; i < BENEFICIO_IDS.length; i++) {
    var b = d.beneficios && d.beneficios[BENEFICIO_IDS[i]];
    if (!b || USOS.indexOf(b.uso) === -1 || !puntajeValido_(b.uso, b.calificacion, 10)) return null;
    fila.push(b.uso, b.uso === 'no' ? '' : b.calificacion);
  }
  for (var j = 0; j < CONOCIMIENTO_IDS.length; j++) {
    var v = d.conocimiento && d.conocimiento[CONOCIMIENTO_IDS[j]];
    if (!puntajeValido_('si', v, 5)) return null;
    fila.push(v);
  }
  fila.push(
    filtrarIds_(d.favoritos, BENEFICIO_IDS, 3).join(', '),
    sanitizar_(String(d.agregar || '').slice(0, 1000)),
    sanitizar_(String(d.sacar || '').slice(0, 1000)),
    sanitizar_(String(d.modificar || '').slice(0, 1000))
  );
  return fila;
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return respuesta_({ ok: false, error: 'Datos inválidos' }); }
  if (!d || d.action !== 'enviar') return respuesta_({ ok: false, error: 'Acción desconocida' });

  var mail = String(d.mail || '').trim().toLowerCase();
  if (!MAIL_RE.test(mail)) return respuesta_({ ok: false, error: 'Mail no permitido' });

  var fila = construirFila_(d, mail);
  if (!fila) return respuesta_({ ok: false, error: 'Datos inválidos' });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var hoja = asegurarHoja_();
    var ult = hoja.getLastRow();
    var destino = 0;
    if (ult > 1) {
      var mails = hoja.getRange(2, 2, ult - 1, 1).getValues();
      for (var i = 0; i < mails.length; i++) {
        // la celda puede tener el apóstrofo de escape; se compara sin él
        if (String(mails[i][0]).replace(/^'/, '').toLowerCase() === mail) { destino = i + 2; break; }
      }
    }
    if (destino) hoja.getRange(destino, 1, 1, fila.length).setValues([fila]);
    else hoja.appendRow(fila);
    SpreadsheetApp.flush(); // confirmar escrituras antes de soltar el lock
  } finally {
    lock.releaseLock();
  }
  return respuesta_({ ok: true });
}

// Abrir el link del script directo en el navegador (GET): solo avisa que está activo.
function doGet() {
  return respuesta_({ ok: true, version: VERSION, mensaje: 'Servicio de la encuesta de beneficios activo. Completá la encuesta desde la página.' });
}

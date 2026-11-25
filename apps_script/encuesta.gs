// Apps Script de la encuesta de beneficios.
// Se pega en Extensiones > Apps Script de la Google Sheet que guarda las respuestas
// y se despliega como aplicación web.

var BENEFICIO_IDS = ['social-lunch', 'samshop', 'club-beneficios', 'arcor', 'molinos', 'sportclub', 'motorola', 'medialunas'];
var USOS = ['si', 'a_veces', 'no'];
var HOJA = 'Respuestas';
var MAIL_RE = /^[^@\s]+@movistararena\.com\.ar$/;

function encabezados_() {
  var h = ['fecha', 'mail'];
  BENEFICIO_IDS.forEach(function (id) { h.push(id + '_uso', id + '_estrellas'); });
  h.push('favoritos', 'categorias', 'propuesta');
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

function asegurarHoja_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = ss.getSheetByName(HOJA);
  if (!hoja) {
    hoja = ss.insertSheet(HOJA);
    hoja.appendRow(encabezados_());
  }
  return hoja;
}

function estrellasValidas_(uso, e) {
  if (uso === 'no') return e === null || e === undefined;
  return typeof e === 'number' && e % 1 === 0 && e >= 1 && e <= 5;
}

function construirFila_(d, mail) {
  var fila = [new Date(), sanitizar_(mail)];
  for (var i = 0; i < BENEFICIO_IDS.length; i++) {
    var b = d.beneficios && d.beneficios[BENEFICIO_IDS[i]];
    if (!b || USOS.indexOf(b.uso) === -1 || !estrellasValidas_(b.uso, b.estrellas)) return null;
    fila.push(b.uso, b.uso === 'no' ? '' : b.estrellas);
  }
  fila.push(
    (Array.isArray(d.favoritos) ? d.favoritos.slice(0, 3) : []).join(', '),
    (Array.isArray(d.categorias) ? d.categorias : []).join(', '),
    sanitizar_(String(d.propuesta || '').slice(0, 1000))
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
  } finally {
    lock.releaseLock();
  }
  return respuesta_({ ok: true });
}

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const L = require('../encuesta-logic.js');

// Carga encuesta.gs con una planilla simulada en memoria.
function cargar() {
  const filas = []; // filas[0] = encabezados
  const eventos = [];
  const sheet = {
    getLastRow: () => filas.length,
    appendRow: r => { filas.push(r.slice()); },
    getRange: (row, col, nrows, ncols) => ({
      getValues: () => filas.slice(row - 1, row - 1 + nrows).map(f => f.slice(col - 1, col - 1 + ncols)),
      setValues: v => { filas[row - 1] = v[0].slice(); },
    }),
  };
  let hojaCreada = false;
  const ss = {
    getSheetByName: () => (hojaCreada ? sheet : null),
    insertSheet: () => { hojaCreada = true; return sheet; },
  };
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush: () => { eventos.push('flush'); } },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() { eventos.push('release'); } }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: t => ({ texto: t, setMimeType() { return this; } }),
    },
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps_script', 'encuesta.gs'), 'utf8'), ctx);
  const enviar = payload => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(payload) } }).texto);
  return { filas, enviar, eventos };
}

const payloadBase = (extra = {}) => ({
  action: 'enviar',
  mail: 'ana@movistararena.com.ar',
  beneficios: Object.fromEntries(L.BENEFICIOS.map(b => [b.id, { uso: 'si', estrellas: 4 }])),
  favoritos: ['samshop', 'arcor'],
  categorias: ['salud', 'viajes'],
  propuesta: 'Farmacias',
  ...extra,
});

test('guarda una respuesta valida con encabezados y favoritos unidos', () => {
  const { filas, enviar } = cargar();
  assert.deepStrictEqual(enviar(payloadBase()), { ok: true });
  assert.strictEqual(filas.length, 2);
  const h = Array.from(filas[0]); // los arrays de vm son de otro realm
  assert.deepStrictEqual(h.slice(0, 4), ['fecha', 'mail', 'social-lunch_uso', 'social-lunch_estrellas']);
  assert.deepStrictEqual(h.slice(-3), ['favoritos', 'categorias', 'propuesta']);
  assert.strictEqual(filas[1][h.indexOf('mail')], 'ana@movistararena.com.ar');
  assert.strictEqual(filas[1][h.indexOf('favoritos')], 'samshop, arcor');
  assert.strictEqual(filas[1][h.indexOf('categorias')], 'salud, viajes');
});

test('rechaza mails de otro dominio y dominios parecidos', () => {
  const { filas, enviar } = cargar();
  for (const mail of ['ana@gmail.com', 'ana@movistararena.com.ar.evil.com', 'ana@xmovistararena.com.ar']) {
    const r = enviar(payloadBase({ mail }));
    assert.strictEqual(r.ok, false, mail);
  }
  assert.strictEqual(filas.length, 0);
});

test('reenviar con el mismo mail en otro formato reemplaza la fila', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase());
  enviar(payloadBase({ mail: ' ANA@MovistarArena.com.ar ', propuesta: 'Gimnasio' }));
  assert.strictEqual(filas.length, 2);
  assert.strictEqual(filas[1][filas[0].indexOf('propuesta')], 'Gimnasio');
});

test('otro mail agrega una fila nueva', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase());
  enviar(payloadBase({ mail: 'luis@movistararena.com.ar' }));
  assert.strictEqual(filas.length, 3);
});

test('texto que empieza con = + - @ se guarda como texto literal', () => {
  for (const t of ['=1+1', '+54', '-2', '@x']) {
    const { filas, enviar } = cargar();
    enviar(payloadBase({ propuesta: t }));
    assert.strictEqual(filas[1][filas[0].indexOf('propuesta')], "'" + t, t);
  }
});

test('rechaza datos invalidos: uso desconocido, estrellas fuera de rango, accion distinta', () => {
  const { filas, enviar } = cargar();
  const malUso = payloadBase();
  malUso.beneficios.samshop = { uso: 'tal vez', estrellas: 3 };
  assert.strictEqual(enviar(malUso).ok, false);
  const malEstrellas = payloadBase();
  malEstrellas.beneficios.samshop = { uso: 'si', estrellas: 9 };
  assert.strictEqual(enviar(malEstrellas).ok, false);
  assert.strictEqual(enviar(payloadBase({ action: 'otra' })).ok, false);
  assert.strictEqual(filas.length, 0);
});

test('favoritos y categorias solo guardan ids conocidos, sin repetidos, maximo 3 favoritos', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase({
    favoritos: ['=IMAGE("x")', 'samshop', 'samshop', 'arcor', 'molinos', 'motorola'],
    categorias: ['+cmd', 'salud', 'salud', 'viajes'],
  }));
  const h = Array.from(filas[0]);
  assert.strictEqual(filas[1][h.indexOf('favoritos')], 'samshop, arcor, molinos');
  assert.strictEqual(filas[1][h.indexOf('categorias')], 'salud, viajes');
});

test('hace flush antes de soltar el lock para que un reenvio rapido vea la fila', () => {
  const { enviar, eventos } = cargar();
  enviar(payloadBase());
  assert.deepStrictEqual(Array.from(eventos), ['flush', 'release']);
});

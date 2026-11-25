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
  const abrir = () => JSON.parse(ctx.doGet().texto);
  return { filas, enviar, eventos, abrir };
}

const payloadBase = (extra = {}) => ({
  action: 'enviar',
  mail: 'ana@movistararena.com.ar',
  beneficios: Object.fromEntries(L.BENEFICIOS.map(b => [b.id, { uso: 'si', calificacion: 4 }])),
  conocimiento: { conoce: 5, claridad: 3, proceso: 4 },
  favoritos: ['samshop', 'arcor'],
  categorias: ['salud', 'viajes'],
  propuesta: 'Farmacias',
  prescindible: 'Ninguno',
  comentarios: 'Mas difusion',
  ...extra,
});

test('guarda una respuesta valida con encabezados y favoritos unidos', () => {
  const { filas, enviar } = cargar();
  assert.deepStrictEqual(enviar(payloadBase()), { ok: true });
  assert.strictEqual(filas.length, 2);
  const h = Array.from(filas[0]); // los arrays de vm son de otro realm
  assert.deepStrictEqual(h.slice(0, 4), ['fecha', 'mail', 'social-lunch_uso', 'social-lunch_calificacion']);
  assert.deepStrictEqual(h.slice(-8), ['conocimiento_conoce', 'conocimiento_claridad', 'conocimiento_proceso',
    'favoritos', 'categorias', 'propuesta', 'prescindible', 'comentarios']);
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

test('rechaza datos invalidos: uso desconocido, calificacion fuera de rango, accion distinta', () => {
  const { filas, enviar } = cargar();
  const malUso = payloadBase();
  malUso.beneficios.samshop = { uso: 'tal vez', calificacion: 3 };
  assert.strictEqual(enviar(malUso).ok, false);
  const malCalificacion = payloadBase();
  malCalificacion.beneficios.samshop = { uso: 'si', calificacion: 11 };
  assert.strictEqual(enviar(malCalificacion).ok, false);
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

test('guarda conocimiento, prescindible y comentarios', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase());
  const h = Array.from(filas[0]);
  assert.deepStrictEqual(
    ['conocimiento_conoce', 'conocimiento_claridad', 'conocimiento_proceso'].map(c => filas[1][h.indexOf(c)]),
    [5, 3, 4]);
  assert.strictEqual(filas[1][h.indexOf('prescindible')], 'Ninguno');
  assert.strictEqual(filas[1][h.indexOf('comentarios')], 'Mas difusion');
});

test('rechaza conocimiento ausente o fuera de rango', () => {
  const { filas, enviar } = cargar();
  assert.strictEqual(enviar(payloadBase({ conocimiento: { conoce: 5, claridad: 3 } })).ok, false);
  assert.strictEqual(enviar(payloadBase({ conocimiento: { conoce: 0, claridad: 3, proceso: 4 } })).ok, false);
  assert.strictEqual(enviar(payloadBase({ conocimiento: undefined })).ok, false);
  assert.strictEqual(filas.length, 0);
});

test('prescindible y comentarios que empiezan con = se guardan como texto', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase({ prescindible: '=1+1', comentarios: '@x' }));
  const h = Array.from(filas[0]);
  assert.strictEqual(filas[1][h.indexOf('prescindible')], "'=1+1");
  assert.strictEqual(filas[1][h.indexOf('comentarios')], "'@x");
});

test('acepta calificacion 10 en beneficios; conocimiento sigue limitado a 5', () => {
  const { filas, enviar } = cargar();
  const ok = payloadBase();
  ok.beneficios.samshop = { uso: 'si', calificacion: 10 };
  assert.strictEqual(enviar(ok).ok, true);
  assert.strictEqual(filas.length, 2);
  const malo = payloadBase({ mail: 'luis@movistararena.com.ar', conocimiento: { conoce: 6, claridad: 3, proceso: 4 } });
  assert.strictEqual(enviar(malo).ok, false);
});

test('abrir el link directo (GET) responde un aviso y no escribe nada', () => {
  const { filas, abrir } = cargar();
  const r = abrir();
  assert.strictEqual(r.ok, true);
  assert.match(r.mensaje, /encuesta/i);
  assert.strictEqual(filas.length, 0);
});

test('las columnas de beneficios del script siguen la misma lista que la logica del cliente', () => {
  const { filas, enviar } = cargar();
  enviar(payloadBase());
  const esperado = ['fecha', 'mail'];
  L.BENEFICIOS.forEach(b => esperado.push(b.id + '_uso', b.id + '_calificacion'));
  assert.deepStrictEqual(Array.from(filas[0]).slice(0, esperado.length), esperado);
});

test('rechaza una respuesta a la que le falta un beneficio nuevo', () => {
  const { filas, enviar } = cargar();
  const p = payloadBase();
  delete p.beneficios['sorteo-entradas'];
  assert.strictEqual(enviar(p).ok, false);
  assert.strictEqual(filas.length, 0);
});

const test = require('node:test');
const assert = require('node:assert');
const L = require('../encuesta-logic.js');

const estadoBase = () => ({
  mail: 'ana@movistararena.com.ar',
  beneficios: Object.fromEntries(L.BENEFICIOS.map(b => [b.id, { uso: 'no' }])),
  conocimiento: { conoce: 4, claridad: 4, proceso: 4 },
  favoritos: [],
  agregar: '',
  sacar: '',
  modificar: '',
});

test('mailValido acepta mail corporativo con espacios y mayusculas', () => {
  assert.strictEqual(L.mailValido('ana@movistararena.com.ar'), true);
  assert.strictEqual(L.mailValido(' Ana@MovistarArena.com.ar '), true);
});

test('mailValido rechaza otros dominios, dominios parecidos y vacios', () => {
  for (const m of ['ana@gmail.com', 'ana@movistararena.com.ar.evil.com',
    'ana@xmovistararena.com.ar', '', 'ana']) {
    assert.strictEqual(L.mailValido(m), false, m);
  }
});

test('toggleFavorito ignora un 4to favorito', () => {
  assert.deepStrictEqual(L.toggleFavorito(['a', 'b', 'c'], 'd'), ['a', 'b', 'c']);
});

test('toggleFavorito quita y agrega sin mutar', () => {
  const orig = ['a', 'b', 'c'];
  assert.deepStrictEqual(L.toggleFavorito(orig, 'b'), ['a', 'c']);
  assert.deepStrictEqual(orig, ['a', 'b', 'c']);
  assert.deepStrictEqual(L.toggleFavorito([], 'a'), ['a']);
});

test('validarEstado acepta uso "no" sin calificacion', () => {
  assert.strictEqual(L.validarEstado(estadoBase()).ok, true);
});

test('validarEstado exige calificacion si lo usa', () => {
  const e = estadoBase();
  e.beneficios.samshop = { uso: 'si' };
  assert.strictEqual(L.validarEstado(e).ok, false);
});

test('validarEstado rechaza calificacion fuera de rango o no enteras', () => {
  for (const est of [11, 0, 2.5]) {
    const e = estadoBase();
    e.beneficios.samshop = { uso: 'a_veces', calificacion: est };
    assert.strictEqual(L.validarEstado(e).ok, false, String(est));
  }
});

test('validarEstado rechaza beneficio sin uso y mail invalido', () => {
  const e = estadoBase();
  e.beneficios.motorola = {};
  assert.strictEqual(L.validarEstado(e).ok, false);
  const f = estadoBase();
  f.mail = 'ana@gmail.com';
  assert.strictEqual(L.validarEstado(f).ok, false);
});

test('construirPayload normaliza mail, anula calificacion de "no" y recorta agregar', () => {
  const e = estadoBase();
  e.mail = ' Ana@MovistarArena.com.ar ';
  e.beneficios.sportclub = { uso: 'si', calificacion: 5 };
  e.beneficios.arcor = { uso: 'no', calificacion: 4 };
  e.agregar = '  ' + 'x'.repeat(1500) + '  ';
  const p = L.construirPayload(e);
  assert.strictEqual(p.action, 'enviar');
  assert.strictEqual(p.mail, 'ana@movistararena.com.ar');
  assert.strictEqual(p.beneficios.sportclub.calificacion, 5);
  assert.strictEqual(p.beneficios.arcor.calificacion, null);
  assert.strictEqual(p.agregar.length, 1000);
});

test('PREGUNTAS_CONOCIMIENTO define conoce, claridad y proceso', () => {
  assert.deepStrictEqual(L.PREGUNTAS_CONOCIMIENTO.map(p => p.id), ['conoce', 'claridad', 'proceso']);
});

test('validarEstado exige las 3 preguntas de conocimiento con 1 a 5', () => {
  const sin = estadoBase();
  delete sin.conocimiento.proceso;
  assert.strictEqual(L.validarEstado(sin).ok, false);
  const malo = estadoBase();
  malo.conocimiento.conoce = 6;
  assert.strictEqual(L.validarEstado(malo).ok, false);
  const nada = estadoBase();
  delete nada.conocimiento;
  assert.strictEqual(L.validarEstado(nada).ok, false);
});

test('construirPayload incluye conocimiento y recorta sacar y modificar a 1000', () => {
  const e = estadoBase();
  e.sacar = '  ' + 'a'.repeat(1500);
  e.modificar = ' hola ';
  const p = L.construirPayload(e);
  assert.deepStrictEqual(p.conocimiento, { conoce: 4, claridad: 4, proceso: 4 });
  assert.strictEqual(p.sacar.length, 1000);
  assert.strictEqual(p.modificar, 'hola');
});

test('validarBeneficios no exige el conocimiento (paso 2 viene antes)', () => {
  const e = estadoBase();
  e.conocimiento = {};
  assert.strictEqual(L.validarBeneficios(e).ok, true);
  e.beneficios.samshop = { uso: 'si' };
  assert.strictEqual(L.validarBeneficios(e).ok, false);
});

test('validarConocimiento falla si falta una afirmacion y pasa si estan las 3', () => {
  const e = estadoBase();
  assert.strictEqual(L.validarConocimiento(e).ok, true);
  e.conocimiento = { conoce: 3 };
  assert.strictEqual(L.validarConocimiento(e).ok, false);
});

test('validarEstado acepta calificacion de 1 a 10 y la de conocimiento sigue de 1 a 5', () => {
  for (const c of [1, 6, 10]) {
    const e = estadoBase();
    e.beneficios.samshop = { uso: 'si', calificacion: c };
    assert.strictEqual(L.validarEstado(e).ok, true, String(c));
  }
  const k = estadoBase();
  k.conocimiento.conoce = 6;
  assert.strictEqual(L.validarEstado(k).ok, false);
});

test('validarBeneficio valida un solo beneficio y nombra cual falta', () => {
  assert.strictEqual(L.validarBeneficio({ uso: 'no' }, 'Samshop').ok, true);
  assert.strictEqual(L.validarBeneficio({ uso: 'si', calificacion: 10 }, 'Samshop').ok, true);
  const sinUso = L.validarBeneficio({}, 'Samshop');
  assert.strictEqual(sinUso.ok, false);
  assert.match(sinUso.error, /Samshop/);
  const sinNota = L.validarBeneficio({ uso: 'a_veces' }, 'Motorola');
  assert.strictEqual(sinNota.ok, false);
  assert.match(sinNota.error, /Motorola/);
  assert.strictEqual(L.validarBeneficio({ uso: 'si', calificacion: 11 }, 'Motorola').ok, false);
});

test('BENEFICIOS tiene los 9 beneficios vigentes en orden, sin Medialunas, Adelanto de haberes ni Sorteo aparte', () => {
  assert.deepStrictEqual(L.BENEFICIOS.map(b => b.id), [
    'social-lunch', 'samshop', 'club-beneficios', 'arcor', 'molinos', 'sportclub',
    'motorola', 'prepaga', 'eventos-shows',
  ]);
  const nombres = Object.fromEntries(L.BENEFICIOS.map(b => [b.id, b.nombre]));
  assert.strictEqual(nombres.prepaga, 'Prepaga médica');
  assert.strictEqual(nombres['sorteo-entradas'], undefined);
  assert.strictEqual(nombres['eventos-shows'], 'Participación en eventos y shows');
  assert.strictEqual(nombres['adelanto-haberes'], undefined);
});

test('validarBeneficios devuelve el id del primer beneficio incompleto', () => {
  const e = estadoBase();
  assert.strictEqual(L.validarBeneficios(e).ok, true);
  e.beneficios.motorola = {};
  e.beneficios.samshop = { uso: 'si' };
  const v = L.validarBeneficios(e);
  assert.strictEqual(v.ok, false);
  assert.strictEqual(v.id, 'samshop');
});

test('construirPayload ya no incluye categorias ni comentarios, y trae agregar, sacar y modificar', () => {
  const p = L.construirPayload(estadoBase());
  assert.deepStrictEqual(
    ['agregar', 'sacar', 'modificar'].map(k => k in p), [true, true, true]);
  assert.strictEqual('categorias' in p, false);
  assert.strictEqual('comentarios' in p, false);
  assert.strictEqual(L.CATEGORIAS, undefined);
});

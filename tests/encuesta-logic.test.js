const test = require('node:test');
const assert = require('node:assert');
const L = require('../encuesta-logic.js');

const estadoBase = () => ({
  mail: 'ana@movistararena.com.ar',
  beneficios: Object.fromEntries(L.BENEFICIOS.map(b => [b.id, { uso: 'no' }])),
  favoritos: [],
  categorias: [],
  propuesta: '',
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

test('validarEstado acepta uso "no" sin estrellas', () => {
  assert.strictEqual(L.validarEstado(estadoBase()).ok, true);
});

test('validarEstado exige estrellas si lo usa', () => {
  const e = estadoBase();
  e.beneficios.samshop = { uso: 'si' };
  assert.strictEqual(L.validarEstado(e).ok, false);
});

test('validarEstado rechaza estrellas fuera de rango o no enteras', () => {
  for (const est of [6, 0, 2.5]) {
    const e = estadoBase();
    e.beneficios.samshop = { uso: 'a_veces', estrellas: est };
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

test('construirPayload normaliza mail, anula estrellas de "no" y recorta propuesta', () => {
  const e = estadoBase();
  e.mail = ' Ana@MovistarArena.com.ar ';
  e.beneficios.sportclub = { uso: 'si', estrellas: 5 };
  e.beneficios.arcor = { uso: 'no', estrellas: 4 };
  e.propuesta = '  ' + 'x'.repeat(1500) + '  ';
  const p = L.construirPayload(e);
  assert.strictEqual(p.action, 'enviar');
  assert.strictEqual(p.mail, 'ana@movistararena.com.ar');
  assert.strictEqual(p.beneficios.sportclub.estrellas, 5);
  assert.strictEqual(p.beneficios.arcor.estrellas, null);
  assert.strictEqual(p.propuesta.length, 1000);
});

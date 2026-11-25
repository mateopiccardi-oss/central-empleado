(function (root) {
  const BENEFICIOS = [
    { id: 'social-lunch', nombre: 'Social Lunch' },
    { id: 'samshop', nombre: 'Samshop' },
    { id: 'club-beneficios', nombre: 'Club de Beneficios' },
    { id: 'arcor', nombre: 'Arcor en Casa' },
    { id: 'molinos', nombre: 'Tienda Molinos' },
    { id: 'sportclub', nombre: 'SportClub' },
    { id: 'motorola', nombre: 'Motorola' },
    { id: 'prepaga', nombre: 'Prepaga médica' },
    { id: 'sorteo-entradas', nombre: 'Sorteo de entradas' },
    { id: 'eventos-shows', nombre: 'Participación en eventos y shows' },
  ];

  const CATEGORIAS = [
    { id: 'gastronomia', nombre: 'Gastronomía' },
    { id: 'salud', nombre: 'Salud y bienestar' },
    { id: 'educacion', nombre: 'Educación' },
    { id: 'viajes', nombre: 'Viajes' },
    { id: 'otros', nombre: 'Otros' },
  ];

  const PREGUNTAS_CONOCIMIENTO = [
    { id: 'conoce', texto: 'Conozco en detalle los beneficios que ofrece la empresa.' },
    { id: 'claridad', texto: 'Sé cómo acceder a cada beneficio y la información es clara.' },
    { id: 'proceso', texto: 'El proceso para usar los beneficios es simple y ágil.' },
  ];

  const USOS = ['si', 'a_veces', 'no'];
  const MAIL_RE = /^[^@\s]+@movistararena\.com\.ar$/;

  function normalizarMail(s) {
    return String(s == null ? '' : s).trim().toLowerCase();
  }

  function mailValido(s) {
    return MAIL_RE.test(normalizarMail(s));
  }

  function toggleFavorito(favs, id, max = 3) {
    if (favs.includes(id)) return favs.filter(f => f !== id);
    if (favs.length >= max) return favs.slice();
    return favs.concat(id);
  }

  function validarBeneficio(r, nombre) {
    if (!r || !USOS.includes(r.uso)) {
      return { ok: false, error: 'Indicá si usás ' + nombre + '.' };
    }
    if (r.uso !== 'no' && !(Number.isInteger(r.calificacion) && r.calificacion >= 1 && r.calificacion <= 10)) {
      return { ok: false, error: 'Calificá ' + nombre + ' de 1 a 10.' };
    }
    return { ok: true };
  }

  function validarBeneficios(estado) {
    for (const b of BENEFICIOS) {
      const v = validarBeneficio((estado.beneficios || {})[b.id], b.nombre);
      if (!v.ok) return v;
    }
    return { ok: true };
  }

  function validarConocimiento(estado) {
    for (const q of PREGUNTAS_CONOCIMIENTO) {
      const v = (estado.conocimiento || {})[q.id];
      if (!(Number.isInteger(v) && v >= 1 && v <= 5)) {
        return { ok: false, error: 'Respondé todas las afirmaciones de 1 a 5.' };
      }
    }
    return { ok: true };
  }

  function validarEstado(estado) {
    if (!mailValido(estado.mail)) {
      return { ok: false, error: 'Usá tu mail @movistararena.com.ar.' };
    }
    const b = validarBeneficios(estado);
    return b.ok ? validarConocimiento(estado) : b;
  }

  function construirPayload(estado) {
    const beneficios = {};
    for (const b of BENEFICIOS) {
      const r = estado.beneficios[b.id];
      beneficios[b.id] = { uso: r.uso, calificacion: r.uso === 'no' ? null : r.calificacion };
    }
    const conocimiento = {};
    for (const q of PREGUNTAS_CONOCIMIENTO) conocimiento[q.id] = estado.conocimiento[q.id];
    const texto = t => String(t || '').trim().slice(0, 1000);
    return {
      action: 'enviar',
      mail: normalizarMail(estado.mail),
      beneficios,
      conocimiento,
      favoritos: estado.favoritos.slice(),
      categorias: estado.categorias.slice(),
      propuesta: texto(estado.propuesta),
      prescindible: texto(estado.prescindible),
      comentarios: texto(estado.comentarios),
    };
  }

  const api = { BENEFICIOS, CATEGORIAS, PREGUNTAS_CONOCIMIENTO, normalizarMail, mailValido, toggleFavorito, validarBeneficio, validarBeneficios, validarConocimiento, validarEstado, construirPayload };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EncuestaLogic = api;
})(typeof window !== 'undefined' ? window : this);

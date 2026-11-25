(function (root) {
  const BENEFICIOS = [
    { id: 'social-lunch', nombre: 'Social Lunch' },
    { id: 'samshop', nombre: 'Samshop' },
    { id: 'club-beneficios', nombre: 'Club de Beneficios' },
    { id: 'arcor', nombre: 'Arcor en Casa' },
    { id: 'molinos', nombre: 'Tienda Molinos' },
    { id: 'sportclub', nombre: 'SportClub' },
    { id: 'motorola', nombre: 'Motorola' },
    { id: 'medialunas', nombre: 'Las Medialunas del Abuelo' },
  ];

  const CATEGORIAS = [
    { id: 'gastronomia', nombre: 'Gastronomía' },
    { id: 'salud', nombre: 'Salud y bienestar' },
    { id: 'educacion', nombre: 'Educación' },
    { id: 'viajes', nombre: 'Viajes' },
    { id: 'otros', nombre: 'Otros' },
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

  function validarEstado(estado) {
    if (!mailValido(estado.mail)) {
      return { ok: false, error: 'Usá tu mail @movistararena.com.ar.' };
    }
    for (const b of BENEFICIOS) {
      const r = (estado.beneficios || {})[b.id];
      if (!r || !USOS.includes(r.uso)) {
        return { ok: false, error: 'Indicá si usás ' + b.nombre + '.' };
      }
      if (r.uso !== 'no' && !(Number.isInteger(r.estrellas) && r.estrellas >= 1 && r.estrellas <= 5)) {
        return { ok: false, error: 'Calificá ' + b.nombre + ' de 1 a 5 estrellas.' };
      }
    }
    return { ok: true };
  }

  function construirPayload(estado) {
    const beneficios = {};
    for (const b of BENEFICIOS) {
      const r = estado.beneficios[b.id];
      beneficios[b.id] = { uso: r.uso, estrellas: r.uso === 'no' ? null : r.estrellas };
    }
    return {
      action: 'enviar',
      mail: normalizarMail(estado.mail),
      beneficios,
      favoritos: estado.favoritos.slice(),
      categorias: estado.categorias.slice(),
      propuesta: String(estado.propuesta || '').trim().slice(0, 1000),
    };
  }

  const api = { BENEFICIOS, CATEGORIAS, normalizarMail, mailValido, toggleFavorito, validarEstado, construirPayload };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EncuestaLogic = api;
})(typeof window !== 'undefined' ? window : this);

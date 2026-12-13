// First-time tutorial: a short set of windows shown once to a brand-new household, and replayable from Ajustes.
// Classic script (shares the page scope); the pure helpers are also exported for the tests.
(function () {
  const PASOS = [
    {
      t: 'Bienvenidos',
      html: () =>
        `<p>Esta app lleva la economía de casa entre los dos: lo que cobráis, lo que va a la cuenta común, lo que ahorráis y lo que os queda para gastar.</p>
         <p><b>«Te queda para gastar» es un presupuesto, no el saldo del banco.</b> Es lo que sobra de tu nómina una vez apartado lo que ya está comprometido (la cuenta común, el ahorro, las huchas y tus pagos fijos).</p>`,
    },
    {
      t: 'Vuestra casa',
      config: true,
      html: (c) =>
        `<p>Lo básico para que los números salgan bien. Se puede cambiar luego en Ajustes.</p>
         <label class="field"><span>Alquiler al mes (€)</span><input class="in" id="tu-alquiler" inputmode="decimal" value="${esc(inp(c.alquiler || ''))}" placeholder="Por ejemplo, 800"></label>
         <label class="field"><span>Día del mes en que se paga el alquiler</span><input class="in" id="tu-diaAlquiler" inputmode="numeric" value="${esc(inp(c.diaAlquiler || 1))}"></label>
         <label class="field"><span>Día del mes en que cobráis (1 a 28)</span><input class="in" id="tu-diaCobro" inputmode="numeric" value="${esc(inp(c.diaCobro || 1))}"></label>
         <p class="rs">Si cobráis el 10, cada mes va del 10 al 9 y se llama como el mes en que empieza. Cuando cambiéis de trabajo y cobréis otro día, lo cambiáis en Ajustes.</p>
         <label class="field"><span>Comida al mes entre los dos (€, aproximado)</span><input class="in" id="tu-comida" inputmode="decimal" value="${esc(inp(c.comida || ''))}" placeholder="Por ejemplo, 350"></label>
         <p class="err" id="tu-err"></p>`,
    },
    {
      t: 'La cuenta común',
      html: () =>
        `<p>Cada uno mete en la cuenta común lo que le toca del alquiler, los gastos comunes y la comida, en proporción a lo que cobra.</p>
         <p>Cuando hagáis la transferencia, pulsad <b>«Ya he metido en la común»</b> y poned lo que habéis metido de verdad. Desde ese momento la app cuenta con esa cifra y no con la estimada.</p>
         <p>Si un mes no llega para todo, el ahorro se recorta antes que lo que tenéis para gastar, y la app os avisa.</p>`,
    },
    {
      t: 'Apuntar cosas',
      html: () =>
        `<p>Abajo tenéis tres botones: <b>+ Ingreso</b>, <b>+ Ahorro</b> y <b>+ Gasto</b>.</p>
         <p>Lo primero que hay que apuntar cada mes es la <b>nómina</b> de cada uno, con el día en que la cobráis. Después, cada gasto según lo hagáis.</p>
         <p>Un gasto puede ser <b>común</b> o de una sola persona, y puede <b>repetirse cada mes</b> con su día de cobro (una suscripción, un préstamo…).</p>`,
    },
    {
      t: 'Huchas y pagos que se repiten',
      html: () =>
        `<p>Una <b>hucha</b> sirve para un pago grande que llega más adelante (un seguro, por ejemplo): la app calcula cuánto apartar cada mes.</p>
         <p>Si un mes apartáis menos, la app reparte lo que falta entre los meses que quedan. Lo apuntáis en la propia hucha.</p>
         <p>En <b>«Pagos del mes»</b> veis, por orden, qué se cobra y cuándo, desde el día de cobro.</p>`,
    },
    {
      t: 'Dónde mirar',
      html: () =>
        `<p><b>Resumen:</b> cuánto os queda y qué hace falta este mes.</p>
         <p><b>Movimientos:</b> todo lo apuntado.</p>
         <p><b>Ahorros:</b> colchón, metas y huchas.</p>
         <p><b>Ajustes:</b> alquiler, día de cobro, comida y porcentajes de ahorro. Aquí también podéis volver a ver este tutorial.</p>`,
    },
  ];

  // Shown only to a household with nothing in it yet (no config and no records), and only once per device.
  function debeMostrar({ cfgExiste, vacio, visto }) {
    return !visto && !cfgExiste && vacio;
  }
  // Reads and validates the setup form; returns { error } or { vals }.
  function leerConfig(f) {
    const n = (s) => Number(String(s == null ? '' : s).trim().replace(',', '.'));
    const vacio = (s) => String(s == null ? '' : s).trim() === '';
    const ok = (s) => vacio(s) || (Number.isFinite(n(s)) && n(s) >= 0);
    if (![f.alquiler, f.diaAlquiler, f.diaCobro, f.comida].every(ok)) return { error: 'Pon solo números.' };
    const dc = vacio(f.diaCobro) ? 1 : Math.round(n(f.diaCobro)),
      da = vacio(f.diaAlquiler) ? 1 : Math.round(n(f.diaAlquiler));
    if (dc < 1 || dc > 28) return { error: 'El día de cobro va de 1 a 28.' };
    if (da < 1 || da > 31) return { error: 'El día del alquiler va de 1 a 31.' };
    return { vals: { alquiler: vacio(f.alquiler) ? 0 : n(f.alquiler), diaAlquiler: da, diaCobro: dc, comida: vacio(f.comida) ? 0 : n(f.comida) } };
  }
  const api = { PASOS, debeMostrar, leerConfig };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  const key = () => 'tutorial_visto_' + S.hogarId;
  const yaVisto = () => {
    try {
      return localStorage.getItem(key()) === '1';
    } catch (e) {
      return false;
    }
  };
  const marcar = () => {
    try {
      localStorage.setItem(key(), '1');
    } catch (e) {}
  };
  let el = null,
    i = 0,
    conConfig = false;
  function cerrar() {
    if (el) el.remove();
    el = null;
    marcar();
  }
  function pintar() {
    const lista = conConfig ? PASOS : PASOS.filter((p) => !p.config),
      p = lista[i],
      ult = i === lista.length - 1;
    el.innerHTML = `<div class="sheet tut" tabindex="-1" role="dialog" aria-modal="true" aria-label="Tutorial">
      <p class="tut-n">Paso ${i + 1} de ${lista.length}</p>
      <h3>${esc(p.t)}</h3>${p.html(S.cfg)}
      <div class="tut-dots">${lista.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="acts">${i > 0 ? '<button class="btn" data-tu="atras">Atrás</button>' : '<button class="btn" data-tu="saltar">Saltar</button>'}
      <button class="btn pri" data-tu="sig">${ult ? 'Empezar' : 'Siguiente'}</button></div></div>`;
    const d = el.querySelector('.tut');
    if (d) d.focus({ preventScroll: true });
  }
  async function guardar() {
    const g = (id) => ($('#tu-' + id) || {}).value,
      r = leerConfig({ alquiler: g('alquiler'), diaAlquiler: g('diaAlquiler'), diaCobro: g('diaCobro'), comida: g('comida') });
    if (r.error) {
      $('#tu-err').textContent = r.error;
      return false;
    }
    S.cfg = { ...S.cfg, ...r.vals };
    Calculos.setDia(S.cfg.diaCobro);
    S.mes = curMes();
    try {
      if (S.db) await S.db.doc('config/main').set({ ...S.cfg });
    } catch (e) {
      $('#tu-err').textContent = 'No se ha podido guardar. Revisa la conexión.';
      return false;
    }
    render();
    return true;
  }
  function abrir(nuevo) {
    if (el) el.remove();
    conConfig = !!nuevo;
    i = 0;
    el = document.createElement('div');
    el.className = 'shade tut-shade';
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-tu]');
      if (!b) return;
      const lista = conConfig ? PASOS : PASOS.filter((p) => !p.config);
      if (b.dataset.tu === 'saltar') return cerrar();
      if (b.dataset.tu === 'atras') i = Math.max(0, i - 1);
      if (b.dataset.tu === 'sig') {
        if (lista[i].config && !(await guardar())) return;
        if (i === lista.length - 1) return cerrar();
        i++;
      }
      pintar();
    });
    document.body.appendChild(el);
    pintar();
    const tecla = (e) => {
      if (!el) return document.removeEventListener('keydown', tecla);
      if (e.key === 'Escape') return cerrar();
      if (/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName)) {
        if (e.key === 'Enter') el.querySelector('[data-tu=sig]').click();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'Enter') el.querySelector('[data-tu=sig]').click();
      if (e.key === 'ArrowLeft') {
        const a = el.querySelector('[data-tu=atras]');
        if (a) a.click();
      }
    };
    document.addEventListener('keydown', tecla);
    el.querySelector('.tut').focus();
  }
  window.Tutorial = {
    ...api,
    abrir,
    // Called after the first load of the household's data.
    alCargar(cfgExiste) {
      const vacio = !S.ing.length && !S.gas.length && !S.aho.length && !S.deu.length && !S.met.length && !S.huc.length;
      if (debeMostrar({ cfgExiste, vacio, visto: yaVisto() }) && !el) abrir(true);
    },
  };
})();

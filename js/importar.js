// Import of bank movements from a CSV file: parse, keep only the expenses, guess who/type/category, flag what is
// already noted. The pure helpers are exported for the tests; the review window is browser-only.
(function () {
  // Splits CSV text into rows of cells (quotes, doubled quotes, "," or ";" as the separator, BOM).
  function parseCSV(text) {
    const t = String(text || '').replace(/^﻿/, '');
    const first = t.split(/\r?\n/)[0] || '';
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    const rows = [];
    let row = [],
      cell = '',
      q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) {
        if (ch === '"' && t[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && t[i + 1] === '\n') i++;
        row.push(cell);
        cell = '';
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    return rows;
  }
  // "1.234,56 €", "-9.90", "12,5" -> number
  function parseImporte(s) {
    let t = String(s == null ? '' : s).replace(/[^\d,.\-]/g, '');
    if (!t) return NaN;
    if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (t.includes(',')) t = t.replace(',', '.');
    return Number(t);
  }
  // "2026-12-09 08:57:44", "09/12/2026", "9-12-26" -> "2026-12-09"
  function parseFecha(s) {
    const t = String(s || '').trim();
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (m) {
      const y = m[3].length === 2 ? '20' + m[3] : m[3];
      return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    return '';
  }
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Reads a bank file and returns { gastos: [{fecha, concepto, importe}], ignorados }.
  // Understands Revolut's export and any CSV with date / description / amount columns (negative = expense).
  function leerMovimientos(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) return { gastos: [], ignorados: 0, error: 'El archivo está vacío o no es un CSV.' };
    const h = rows[0].map(norm);
    const col = (re) => h.findIndex((x) => re.test(x));
    const iFecha = col(/fecha de inicio|^fecha|^date|started/),
      iDesc = col(/^descripcion|^concepto|^description|^detalle|^movimiento/),
      iImp = col(/^importe|^amount|^cantidad/),
      iTipo = col(/^tipo$|^type$/),
      iProd = col(/^producto$|^product$/),
      iEstado = col(/^state$|^estado$/);
    if (iFecha < 0 || iDesc < 0 || iImp < 0) return { gastos: [], ignorados: 0, error: 'No encuentro las columnas de fecha, descripción e importe.' };
    const gastos = [];
    let ignorados = 0;
    for (const r of rows.slice(1)) {
      const imp = parseImporte(r[iImp]),
        fecha = parseFecha(r[iFecha]),
        tipo = iTipo >= 0 ? norm(r[iTipo]) : '',
        prod = iProd >= 0 ? norm(r[iProd]) : '';
      const estado = iEstado >= 0 ? norm(r[iEstado]) : 'completado';
      const esGasto = iTipo >= 0 ? /pago|cargo|tarjeta|domicili|recibo|compra/.test(tipo) && !/transfer|interes|deposito/.test(tipo) : true;
      if (!(imp < 0) || !fecha || !esGasto || (iProd >= 0 && prod !== 'actual') || /revertido|cancelado|fallido/.test(estado)) {
        ignorados++;
        continue;
      }
      gastos.push({ fecha, concepto: String(r[iDesc]).trim(), importe: Math.round(-imp * 100) / 100 });
    }
    return { gastos, ignorados };
  }
  const REGLAS = [
    [/mercadona|lidl|aldi\b|carrefour|consum|eroski|dia\s|supermerc|alcampo|bonpreu|ahorramas/, { categoria: 'Supermercado', tipo: 'Fijo', deQuien: 'Común' }],
    [/kiwoko|tiendanimal|veterinar|mascota|zooplus/, { categoria: 'Animales', tipo: 'Personal', deQuien: 'Común' }],
    [/leroy|ikea|bricomart|brico|bazar|ferreter|el corte ingles hogar/, { categoria: 'Casa', tipo: 'Personal', deQuien: 'Común' }],
    [/restaur|gofre|bar\b|cafe|cafeter|pan de|panader|pizz|burger|mcdonald|kfc|glovo|uber eats|just eat|kebab|sushi|helader|pasteler|cerveceria|taberna/, { categoria: 'Comida', tipo: 'Ocio', deQuien: 'Común' }],
    [/repsol|cepsa|galp|shell|\bbp\b|gasolin|carburante|parking|aparcam/, { categoria: 'Vehículo', tipo: 'Personal', deQuien: 'Luis' }],
    [/netflix|spotify|hbo|disney|prime video|twitch|youtube|apple\.com|google one|icloud|openai|claude|anthropic/, { categoria: 'Suscripciones', tipo: 'Personal', deQuien: 'Común' }],
    [/farmacia|clinica|dentist|optica|medic/, { categoria: 'Salud', tipo: 'Personal', deQuien: 'Común' }],
    [/emt|metro|renfe|tren|bus\b|taxi|cabify|uber\b|bolt|ave\b/, { categoria: 'Otros', tipo: 'Personal', deQuien: 'Común' }],
    [/cetelem|cofidis|financ|prestamo|cuota/, { categoria: 'Deudas', tipo: 'Fijo', deQuien: 'Común' }],
  ];
  function adivinar(concepto) {
    const c = ' ' + norm(concepto) + ' ';
    for (const [re, v] of REGLAS) if (re.test(c)) return { ...v };
    return { categoria: 'Otros', tipo: 'Personal', deQuien: 'Común' };
  }
  const dias = (a, b) => Math.round(Math.abs(new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 86400000);
  // Is there already a noted expense with this amount around that date (a one-off) or in that period (a recurring one)?
  function yaApuntado(g, gas, C) {
    return gas.some((x) => {
      if (Math.abs(Number(x.importe) - g.importe) > 0.005) return false;
      if (x.recurrente) return C.active(x, C.periodo(g.fecha));
      return !!x.fecha && dias(x.fecha, g.fecha) <= 3;
    });
  }
  const api = { parseCSV, parseImporte, parseFecha, leerMovimientos, adivinar, yaApuntado };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  // ---- review window (browser only) ----
  let el = null,
    filas = [];
  const opt = (arr, v) => arr.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
  function pintar() {
    const n = filas.filter((f) => f.on).length;
    el.innerHTML = `<div class="sheet imp" role="dialog" aria-modal="true"><h3>Movimientos del banco</h3>
      <p class="rs">Marca los gastos que quieres añadir. Los que ya están apuntados salen sin marcar. Puedes cambiar de quién es, el tipo y la categoría antes de añadirlos.</p>
      <div class="imp-list">${filas
        .map(
          (f, i) => `<div class="imp-row ${f.dup ? 'dup' : ''}"><label class="imp-top"><input type="checkbox" data-i="${i}" data-f="on" ${f.on ? 'checked' : ''}><span class="imp-c">${esc(f.concepto)}</span><b>${esc(eur(f.importe))}</b></label>
          <div class="imp-sub"><small>${esc(f.fecha.slice(8, 10) + '/' + f.fecha.slice(5, 7))}${f.dup ? ' · ya apuntado' : f.antes ? ' · mes anterior' : ''}</small>
          <select data-i="${i}" data-f="deQuien">${opt([...P, 'Común'], f.deQuien)}</select>
          <select data-i="${i}" data-f="tipo">${opt(['Fijo', 'Personal', 'Ocio'], f.tipo)}</select>
          <select data-i="${i}" data-f="categoria">${opt(CATS, f.categoria)}</select></div></div>`,
        )
        .join('')}</div>
      <p class="err" id="imp-err"></p>
      <div class="acts"><button class="btn pri" data-imp="ok" ${n ? '' : 'disabled'}>Añadir ${n} gasto${n === 1 ? '' : 's'}</button><button class="btn" data-imp="no">Cancelar</button></div></div>`;
  }
  function cerrar() {
    if (el) el.remove();
    el = null;
  }
  function abrir(texto) {
    const r = leerMovimientos(texto);
    if (r.error || !r.gastos.length) {
      const m = $('#imp-msg');
      if (m) m.textContent = r.error || 'No he encontrado gastos en ese archivo.';
      return;
    }
    const ini = Calculos.inicioPeriodo(curMes());
    filas = r.gastos
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
      .map((g) => {
        const dup = yaApuntado(g, S.gas, Calculos),
          antes = g.fecha < ini;
        return { ...g, ...adivinar(g.concepto), dup, antes, on: !dup && !antes };
      });
    const m = $('#imp-msg');
    if (m) m.textContent = '';
    if (el) el.remove();
    el = document.createElement('div');
    el.className = 'shade tut-shade';
    el.addEventListener('change', (e) => {
      const t = e.target,
        f = filas[t.dataset.i];
      if (!f) return;
      if (t.dataset.f === 'on') f.on = t.checked;
      else f[t.dataset.f] = t.value;
      if (t.dataset.f === 'on') pintar();
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-imp]');
      if (!b) return;
      if (b.dataset.imp === 'no') return cerrar();
      b.disabled = true;
      try {
        for (const f of filas.filter((x) => x.on))
          await save('gas', null, {
            concepto: f.concepto,
            importe: f.importe,
            fecha: f.fecha,
            deQuien: f.deQuien,
            tipo: f.tipo,
            categoria: f.categoria,
            pagadoPor: f.deQuien === 'Común' ? 'Cuenta conjunta' : f.deQuien,
            recurrente: false,
            cada: 1,
            hasta: '',
          });
        cerrar();
        render();
      } catch (x) {
        $('#imp-err').textContent = 'No se han podido guardar todos. Revisa la conexión y mira cuáles se han añadido.';
        b.disabled = false;
      }
    });
    document.body.appendChild(el);
    pintar();
  }
  window.Importar = { ...api, abrir };
})();

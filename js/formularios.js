// Saving, forms and every click/change/submit handler of the app.
// Classic script: shares the page's global scope with the other js/ files (see index.html for load order).
const COLS = { gas: 'gastos', ing: 'ingresos', aho: 'ahorros', deu: 'deudas', met: 'metas', huc: 'huchas', pag: 'pagos' };
const KEY = { gas: 'gas', ing: 'ing', aho: 'aho', deu: 'deu', met: 'met', huc: 'huc' };
async function save(kind, id, data) {
  if (kind === 'pag') {
    if (S.db) await S.db.collection('pagos').doc(id).set(data);
    S.pag[id] = data;
    render();
    return;
  }
  if (S.db) {
    const c = S.db.collection(COLS[kind]);
    id ? await c.doc(id).set(data) : await c.add(data);
  } else {
    const a = S[KEY[kind]];
    if (id) {
      const i = a.findIndex((x) => x.id === id);
      a[i] = { id, ...data };
    } else a.push({ id: 'l' + Date.now(), ...data });
    render();
  }
}
async function del(kind, id) {
  if (kind === 'pag') {
    if (S.db) await S.db.collection('pagos').doc(id).delete();
    delete S.pag[id];
    render();
    return;
  }
  if (S.db) await S.db.collection(COLS[kind]).doc(id).delete();
  else {
    S[KEY[kind]] = S[KEY[kind]].filter((x) => x.id !== id);
    render();
  }
}

const seg = (name, opts, val) =>
  `<div class="seg" role="radiogroup">${opts.map((o) => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === val ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
const defDate = () => (curMes() === S.mes ? today : Calculos.inicioPeriodo(S.mes));
function openForm(kind, item) {
  const base = {
    huc: { nombre: '', importe: '', cada: '12', vence: shift(S.mes, 12), deQuien: 'Común' },
    met: { nombre: '', objetivo: '' },
    gas: { deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa', pagadoPor: 'Cuenta conjunta', rep: 'Solo este mes' },
    ing: { persona: yo(), tipo: 'Nómina', rep: 'Solo este mes' },
    aho: { quien: yo(), tipo: 'Colchón' },
    deu: { persona: yo(), pagadas: 0 },
  }[kind];
  S.form = { kind, id: item?.id || null, d: { fecha: defDate(), ...base, ...(item || {}) } };
  if (kind === 'aho') S.form.d.mes = item ? String(item.fecha || '').slice(0, 7) : S.mes;
  if ((kind === 'gas' || kind === 'ing') && item)
    S.form.d.rep = !item.recurrente ? 'Solo este mes' : item.hasta ? 'Hasta un mes' : 'Todos los meses';
  if (kind === 'rec') {
    S.form.kind = 'gas';
    S.form.d = { ...S.form.d, rep: 'Hasta un mes', categoria: 'Deudas', tipo: 'Fijo', deQuien: yo(), pagadoPor: yo() };
  }
  S.confirm = false;
  renderForm();
}
function renderForm() {
  const f = S.form;
  if (!f) {
    $('#sheet').innerHTML = '';
    return;
  }
  const d = f.d,
    k = f.kind,
    title = { gas: 'Gasto', ing: 'Ingreso', aho: 'Ahorro', deu: 'Deuda', met: 'Meta', huc: 'Hucha', pag: 'Aportación' }[k];
  // Editing a repeating item: show its date on the real charge day (when that stays in the same billing period).
  let fechaV = d.fecha;
  if (k === 'gas' && f.id && d.dia && d.fecha) {
    const nf = String(d.fecha).slice(0, 8) + String(d.dia).padStart(2, '0');
    if (/^\d{4}-\d\d-\d\d$/.test(nf) && Calculos.periodo(nf) === Calculos.periodo(d.fecha)) fechaV = nf;
  }
  let body = '';
  if (k === 'gas')
    body = `<div class="field"><span>Categoría</span><div class="tags" role="radiogroup">${CATS.map((c) => `<label><input type="radio" name="categoria" value="${esc(c)}" ${c === d.categoria ? 'checked' : ''}>${tag(c)}</label>`).join('')}</div></div>
  <label class="field"><span>¿De qué es el gasto?</span><input class="in" name="concepto" id="f-concepto" value="${esc(d.concepto)}" placeholder="Spotify, luz, Mercadona, cena…"></label>
  <div class="chips" id="f-sugs">${sugHTML(d.categoria)}</div>
  <div class="two"><label class="field"><span>Importe (€)</span><input class="in" name="importe" id="f-importe" inputmode="decimal" value="${esc(inp(d.importe))}"></label><label class="field"><span id="f-fecha-l">${d.rep === 'Solo este mes' || !d.rep ? 'Fecha' : 'Fecha de cobro'}</span><input class="in" type="date" name="fecha" id="f-fecha" value="${esc(fechaV)}"></label></div>
  <div class="field"><span>¿Se repite?</span>${seg('rep', ['Solo este mes', 'Hasta un mes', 'Todos los meses'], d.rep)}</div>
  <div class="field" id="f-cada" ${d.rep === 'Solo este mes' ? 'hidden' : ''}><span>Cada cuánto os lo pasan</span><div class="seg" role="radiogroup">${CADA.map(([v, l]) => `<label><input type="radio" name="cada" value="${v}" ${String(d.cada || 1) === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><small class="rs">Se cuenta desde el mes de la fecha. Por ejemplo, el agua cada 2 meses: pon la fecha del último recibo.</small></div>
  <label class="field" id="f-hasta" ${d.rep === 'Hasta un mes' ? '' : 'hidden'}><span>Hasta qué mes (inclusive)</span><input class="in" type="month" name="hasta" value="${esc(d.hasta || '')}"><small class="rs">Empieza en el mes de la fecha y se cuenta hasta este mes incluido.</small></label>
  <div class="field"><span>De quién es</span>${seg('deQuien', [...P, 'Común'], d.deQuien)}</div>
  <div class="field"><span>¿Para qué es?</span>${seg('tipo', ['Fijo', 'Personal', 'Ocio'], d.tipo)}<small class="rs">Fijo: lo que hay que pagar sí o sí (alquiler, luz, deudas). Personal: el día a día. Ocio: salidas y caprichos. Es independiente de si se repite.</small></div>
  ${S.huc.length ? `<div class="field"><span>¿Se paga de una hucha?</span><div class="seg" role="radiogroup">${[['', 'No'], ...S.huc.map((h) => [h.id, h.nombre])].map(([v, l]) => `<label><input type="radio" name="hucha" value="${esc(v)}" ${(d.hucha || '') === v ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div><small class="rs">Si sale de una hucha no cuenta otra vez en el mes: ya lo habéis ido apartando.</small></div>` : ''}
  `;
  if (k === 'ing')
    body = `<label class="field"><span>Concepto</span><input class="in" name="concepto" id="f-concepto" value="${esc(d.concepto)}" placeholder="Nómina de diciembre"></label>
  <div class="two"><label class="field"><span>Importe (€)</span><input class="in" name="importe" id="f-importe" inputmode="decimal" value="${esc(inp(d.importe))}"></label><label class="field"><span>Fecha</span><input class="in" type="date" name="fecha" id="f-fecha" value="${esc(d.fecha)}"></label></div>
  <div class="field"><span>Quién lo cobra</span>${seg('persona', [...P, 'Extra'], d.persona)}</div>
  <div class="field"><span>Tipo</span>${seg('tipo', ['Nómina', 'Paga extra', 'Otros'], d.tipo)}</div>
  <div class="field"><span>¿Se repite?</span>${seg('rep', ['Solo este mes', 'Todos los meses', 'Hasta un mes'], d.rep)}<small class="rs">Una nómina que se repite se cuenta sola cada mes, el mismo día que la apuntas. Cuando cambie la cantidad, ponle «Hasta un mes» a la antigua y apunta la nueva.</small></div>
  <label class="field" id="f-hasta" ${d.rep === 'Hasta un mes' ? '' : 'hidden'}><span>Hasta qué mes (inclusive)</span><input class="in" type="month" name="hasta" value="${esc(d.hasta || '')}"></label>`;
  if (k === 'aho')
    body = `<div class="two"><label class="field"><span>Ahorro (€)</span><input class="in" name="importe" id="f-importe" inputmode="decimal" value="${esc(inp(d.importe))}"></label><label class="field"><span>Mes</span><input class="in" type="month" name="mes" id="f-mes" value="${esc(d.mes)}"></label></div>
  <div class="field"><span>Quién lo aparta</span>${seg('quien', P, d.quien)}</div>
  <div class="field"><span>Tipo</span>${seg('tipo', ATIPOS, isCol(d.tipo) ? 'Colchón' : d.tipo)}</div>
  ${S.met.length ? `<div class="field" id="f-meta" ${d.tipo === 'Metas' ? '' : 'hidden'}><span>¿Para qué meta?</span><div class="seg" role="radiogroup">${S.met.map((m, i) => `<label><input type="radio" name="meta" value="${esc(m.id)}" ${(d.meta ? d.meta === m.id : i === 0) ? 'checked' : ''}><span>${esc(m.nombre)}</span></label>`).join('')}</div></div>` : ''}`;
  if (k === 'huc') {
    const cu =
      num(d.importe) > 0 && d.vence
        ? r2(num(d.importe) / Math.max(1, mdiff(f.id ? d.inicio || S.mes : curMes(), d.vence)))
        : 0;
    body = `<label class="field"><span>¿Para qué es?</span><input class="in" name="nombre" id="f-nombre" value="${esc(d.nombre)}" placeholder="Seguro del coche, mantenimiento, IBI…"></label>
  <div class="two"><label class="field"><span>Importe del pago (€)</span><input class="in" name="importe" id="f-importe" inputmode="decimal" value="${esc(inp(d.importe))}" placeholder="500"></label>
  <label class="field"><span>Próximo pago</span><input class="in" type="month" name="vence" value="${esc(d.vence)}"></label></div>
  <div class="field"><span>Cada cuánto se paga</span><div class="seg" role="radiogroup">${CADA.filter(
    (x) => x[0] !== '1',
  )
    .map(
      ([v, l]) =>
        `<label><input type="radio" name="cada" value="${v}" ${String(d.cada || 12) === v ? 'checked' : ''}><span>${l}</span></label>`,
    )
    .join('')}</div></div>
  <div class="field"><span>De quién es</span>${seg('deQuien', [...P, 'Común'], d.deQuien)}</div>
  ${f.id ? `<label class="field"><span>Apartado en ${esc(mShort(S.mes))} (€)</span><input class="in" name="aporte" id="f-aporte" inputmode="decimal" value="${esc(inp(estadoHucha(d, S.mes).aporte))}"><small class="rs">Lo que has apartado de verdad este mes. Si pones menos, lo que falte se reparte en los meses que quedan hasta el pago (te tocará más); si pones más, te tocará menos. Si este mes no puedes, pon 0.</small></label>` : ''}
  <p class="rs">${cu ? `Habrá que apartar unos ${esc(eur(cu))} al mes hasta el próximo pago.` : 'La web calcula cuánto apartar cada mes hasta el próximo pago.'} Sale del libre: si es común, de los dos según el reparto; si es de uno, del suyo.</p>`;
  }
  if (k === 'pag')
    body = `<label class="field"><span>Importe que ${esc(d.persona)} ha metido (€)</span><input class="in" name="importe" id="f-importe" inputmode="decimal" value="${esc(inp(d.importe))}"></label>
  <p class="rs"><b>Pon solo lo que va a la común</b>, sin el colchón ni otros ahorros, aunque lo hayáis ingresado todo junto. ${d.est != null ? 'La app calculaba ' + esc(eur(d.est)) + ' para ' + esc(mShort(S.mes)) + '.' : ''}</p>
  <p class="err" id="f-aviso" hidden></p>`;
  if (k === 'met')
    body = `<label class="field"><span>Nombre de la meta</span><input class="in" name="nombre" id="f-nombre" value="${esc(d.nombre)}" placeholder="Casa, viaje a Japón, coche…"></label>
  <label class="field"><span>Objetivo (€)</span><input class="in" name="objetivo" id="f-objetivo" inputmode="decimal" value="${esc(inp(d.objetivo))}" placeholder="30.000"></label>
  <p class="rs">Al apuntar un ahorro de tipo Metas podréis elegir esta meta. Cuando lleguéis al objetivo saldrá ✓ Conseguida.</p>`;
  if (k === 'deu')
    body = `<label class="field"><span>Nombre</span><input class="in" name="nombre" id="f-nombre" value="${esc(d.nombre)}" placeholder="Moto, Klarna, móvil…"></label>
  <div class="field"><span>De quién</span>${seg('persona', [...P, 'Común'], d.persona)}</div>
  <div class="two"><label class="field"><span>Cuota al mes (€)</span><input class="in" name="cuota" id="f-cuota" inputmode="decimal" value="${esc(inp(d.cuota))}"></label><label class="field"><span>Cuotas totales</span><input class="in" name="totales" id="f-tot" inputmode="numeric" value="${esc(d.totales)}"></label></div>
  <label class="field"><span>Cuotas ya pagadas</span><input class="in" name="pagadas" id="f-pagadas" inputmode="numeric" value="${esc(d.pagadas)}"></label>`;
  $('#sheet').innerHTML =
    `<div class="shade" id="shade"><form class="sheet" id="form" novalidate><h3>${k === 'pag' ? 'Lo metido en la común' : (f.id ? 'Editar' : k === 'met' || k === 'huc' ? 'Nueva' : 'Nuevo') + ' ' + title.toLowerCase()}</h3>${body}<p class="err" id="f-err"></p>
  <div class="acts"><button class="btn pri" type="submit">Guardar</button><button class="btn" type="button" id="f-cancel">Cancelar</button>${f.id ? `<button class="btn" type="button" id="f-del" style="margin-left:auto">${S.confirm ? '¿Seguro? ' : ''}${k === 'pag' ? 'Quitar' : 'Borrar'}</button>` : ''}</div></form></div>`;
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('button,.shade');
  if (!t) return;
  if (t.id === 'shade' && e.target === t) {
    S.form = null;
    renderForm();
    return;
  }
  if (t.id === 'hoy') {
    S.mes = curMes();
    render();
    return;
  }
  if (t.id === 'prev' || t.id === 'next') {
    S.mes = shift(S.mes, t.id === 'prev' ? -1 : 1);
    render();
    return;
  }
  if (t.dataset.t) {
    S.tab = t.dataset.t;
    render();
    window.scrollTo({ top: 0 });
    return;
  }
  if (t.dataset.f) {
    S.fil = t.dataset.f;
    render();
    return;
  }
  if (t.dataset.side) {
    S.side = t.dataset.side;
    try {
      localStorage.setItem('casa-lado', S.side);
    } catch (err) {}
    render();
    return;
  }
  if (t.dataset.vsel) {
    S.view = t.dataset.vsel;
    S.fil = S.view === 'Los dos' ? 'Todos' : S.view;
    try {
      localStorage.setItem('casa-vista', S.view);
    } catch (err) {}
    render();
    window.scrollTo({ top: 0 });
    return;
  }
  if (t.dataset.apo) {
    const p = t.dataset.apo,
      key = S.mes + '_' + p,
      ya = S.pag[key];
    S.form = { kind: 'pag', id: ya ? key : null, key, d: { persona: p, importe: ya ? ya.comun : calc(S.mes).p[p].meter, est: calc(S.mes).p[p].meter } };
    S.confirm = false;
    renderForm();
    return;
  }
  if (t.dataset.new) {
    openForm(t.dataset.new);
    return;
  }
  if (t.dataset.k) {
    const a = S[KEY[t.dataset.k]].find((x) => x.id === t.dataset.id);
    if (a) openForm(t.dataset.k, a);
    return;
  }
  if (t.dataset.edeu) {
    const a = S.deu.find((x) => x.id === t.dataset.edeu);
    if (a) openForm('deu', a);
    return;
  }
  if (t.dataset.tpl) {
    const fd = Object.fromEntries(new FormData($('#form')));
    S.form.d = { ...S.form.d, ...fd, ...TPL[t.dataset.tpl].d };
    renderForm();
    $('#f-importe').focus();
    return;
  }
  if (t.dataset.sug != null) {
    const i = $('#f-concepto');
    i.value = t.dataset.sug;
    $('#f-importe').focus();
    return;
  }
  if (t.id === 'f-cancel') {
    S.form = null;
    renderForm();
    return;
  }
  if (t.id === 'f-del') {
    if (!S.confirm) {
      S.confirm = true;
      t.textContent = S.form.kind === 'pag' ? '¿Seguro? Quitar' : '¿Seguro? Borrar';
      return;
    }
    try {
      await del(S.form.kind, S.form.id);
      S.form = null;
      renderForm();
    } catch (err) {
      $('#f-err').textContent = 'No se ha podido borrar. Inténtalo otra vez.';
    }
    return;
  }
  if (t.id === 'logout') {
    await sb.auth.signOut();
    return;
  }
  if (t.dataset.pay) {
    const d = S.deu.find((x) => x.id === t.dataset.pay);
    if (!d) return;
    t.disabled = true;
    try {
      await save('gas', null, {
        concepto: 'Cuota ' + d.nombre,
        importe: num(d.cuota),
        fecha: defDate(),
        deQuien: d.persona,
        tipo: 'Fijo',
        categoria: 'Deudas',
        pagadoPor: d.persona === 'Común' ? 'Cada uno su mitad' : d.persona,
      });
      const { id, ...rest } = d;
      await save('deu', id, { ...rest, pagadas: num(d.pagadas) + 1 });
    } catch (err) {
      t.disabled = false;
    }
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id !== 'imp-file' || !e.target.files[0] || !window.Importar) return;
  const rd = new FileReader();
  rd.onload = () => Importar.abrir(String(rd.result));
  rd.readAsText(e.target.files[0], 'utf-8');
  e.target.value = '';
});

document.addEventListener('input', (e) => {
  if (/^b-(cuenta|bolsillo|colchon)$/.test(e.target.id || '')) {
    const g = (k) => num((document.getElementById('b-' + k) || {}).value);
    S.cfg = { ...S.cfg, banco: { fecha: today, cuenta: g('cuenta'), bolsillo: g('bolsillo'), colchon: g('colchon') } };
    const out = $('#b-res');
    if (out) out.innerHTML = cuadreHTML();
    if (S.db && S.cfgReady)
      S.db
        .doc('config/main')
        .set({ ...S.cfg })
        .catch(() => {});
    return;
  }
  if (e.target.id === 'q') {
    S.q = e.target.value;
    const l = $('#movlist');
    if (l) l.innerHTML = movList(calc(S.mes));
  }
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'categoria') {
    const g = $('#f-sugs');
    if (g) g.innerHTML = sugHTML(e.target.value);
  }
  if (e.target.name === 'categoria' && S.form && !S.form.id) {
    const def = CDEF[e.target.value];
    if (def) {
      const fm = $('#form');
      const t = fm.querySelector(`input[name=tipo][value="${def[0]}"]`);
      if (t) t.checked = true;
      if (def[1]) {
        const q = fm.querySelector(`input[name=deQuien][value="${def[1]}"]`);
        if (q) {
          q.checked = true;
          const p = $('#f-pag');
          if (p) p.hidden = false;
        }
      }
    }
  }
  if (e.target.name === 'tipo' && S.form && S.form.kind === 'aho') {
    const m = $('#f-meta');
    if (m) m.hidden = e.target.value !== 'Metas';
  }
  if (e.target.name === 'rep') {
    const h = $('#f-hasta');
    if (h) h.hidden = e.target.value !== 'Hasta un mes';
    const c = $('#f-cada');
    if (c) c.hidden = e.target.value === 'Solo este mes';
    const fl = $('#f-fecha-l');
    if (fl) fl.textContent = e.target.value === 'Solo este mes' ? 'Fecha' : 'Fecha de cobro';
  }
  if (e.target.name === 'repartoOcio') {
    S.cfg = { ...S.cfg, repartoOcio: e.target.value === 'Según la nómina' ? 'nomina' : 'mitad' };
    if (S.db && S.cfgReady)
      S.db
        .doc('config/main')
        .set({ ...S.cfg })
        .catch(() => {
          $('#c-msg').textContent = 'No se ha podido guardar.';
        });
    renderHead(calc(S.mes));
    render();
    return;
  }
  if (e.target.name === 'reparto') {
    S.cfg = { ...S.cfg, reparto: e.target.value === 'A medias' ? 'mitad' : 'nomina' };
    if (S.db && S.cfgReady)
      S.db
        .doc('config/main')
        .set({ ...S.cfg })
        .catch(() => {
          $('#c-msg').textContent = 'No se ha podido guardar.';
        });
    const cr = $('#c-rep');
    if (cr) cr.textContent = repMsg();
    renderHead(calc(S.mes));
    return;
  }
  const m = e.target.id && e.target.id.match(/^c-(\w+)$/);
  if (m) {
    const v = m[1] === 'desde' ? e.target.value : num(e.target.value);
    // Empty still means 0 (e.g. no colchón goal); any other text must be a real number.
    if (m[1] !== 'desde' && e.target.value.trim() !== '' && !esNumero(e.target.value)) {
      $('#c-msg').textContent = 'Pon un número válido.';
      return;
    }
    if (m[1] === 'diaCobro' && e.target.value.trim() !== '' && !(v >= 1 && v <= 28)) {
      $('#c-msg').textContent = 'El día de cobro va de 1 a 28.';
      return;
    }
    S.cfg = { ...S.cfg, [m[1]]: v };
    $('#c-msg').textContent = '';
    if (m[1] === 'diaCobro') {
      Calculos.setDia(v);
      S.mes = curMes();
      const pp = $('#c-per');
      if (pp) pp.textContent = perMsg();
    }
    if (S.db && S.cfgReady)
      S.db
        .doc('config/main')
        .set({ ...S.cfg })
        .catch(() => {
          $('#c-msg').textContent = 'No se ha podido guardar.';
        });
    const cs = $('#c-sum');
    if (cs) cs.textContent = pctMsg();
    const r = calc(S.mes);
    renderHead(r);
  }
});

document.addEventListener('input', (e) => {
  if (!(S.form && S.form.kind === 'pag' && e.target.id === 'f-importe')) return;
  const av = $('#f-aviso'),
    v = num(e.target.value),
    est = S.form.d.est;
  if (!av || est == null) return;
  const mucho = v > est + 25 && v > est * 1.1;
  av.hidden = !mucho;
  av.textContent = mucho ? `Es bastante más de lo estimado (${eur(est)}). Si incluye colchón o ahorro, quítalo: aquí solo va lo de la común.` : '';
});

document.addEventListener('click', (e) => {
  const ac = e.target.closest('#apuntar-colchon');
  if (ac) {
    openForm('aho');
    S.form.d = { ...S.form.d, importe: num(ac.dataset.imp), tipo: 'Colchón', quien: yo() };
    renderForm();
    return;
  }
  if (e.target.closest('#bajar-datos')) {
    const copia = Calculos.copiaSeguridad(S, today);
    const url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'economia-casa-' + today + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const pf = e.target.closest('[data-pf]');
  if (pf) {
    const q = pf.dataset.pf,
      a = S.fPagos || [];
    S.fPagos = a.includes(q) ? a.filter((y) => y !== q) : [...a, q];
    render();
    return;
  }
  if (e.target.closest('[data-det]')) {
    S.detalle = !S.detalle;
    render();
  }
  if (e.target.closest('#ver-tutorial') && window.Tutorial) Tutorial.abrir(false);
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = S.form;
  if (!f) return;
  const fd = Object.fromEntries(new FormData(e.target)),
    k = f.kind,
    err = $('#f-err');
  let data;
  if (k === 'pag') {
    if (!esNumero(String(fd.importe || '')) ) {
      err.textContent = 'Pon el importe que has metido.';
      return;
    }
    data = { comun: r2(num(fd.importe)) };
  } else if (k === 'huc') {
    const prev = f.id ? S.huc.find((x) => x.id === f.id) : null;
    data = {
      nombre: (fd.nombre || '').trim(),
      importe: r2(num(fd.importe)),
      vence: fd.vence || '',
      cada: String(fd.cada || '12'),
      deQuien: fd.deQuien,
      inicio: prev?.inicio || curMes(),
    };
    if (!data.nombre) {
      err.textContent = 'Ponle un nombre.';
      return;
    }
    if (!(data.importe > 0)) {
      err.textContent = 'Pon el importe del pago.';
      return;
    }
    if (!data.vence) {
      err.textContent = 'Elige el mes del próximo pago.';
      return;
    }
    if (data.vence <= data.inicio) {
      err.textContent = 'El próximo pago tiene que ser a partir del mes que viene.';
      return;
    }
    if (prev) {
      // What was really put aside this month: only stored when it differs from what the hucha asks for.
      const ap = { ...(prev.aportes || {}) };
      const txt = String(fd.aporte ?? '').trim();
      if (txt !== '' && !esNumero(txt)) {
        err.textContent = 'Pon un importe válido en lo apartado.';
        return;
      }
      const tmp = { ...prev, ...data, aportes: Object.fromEntries(Object.entries(ap).filter(([k]) => k !== S.mes)) };
      const pedido = r2(Calculos.cuotaHucha(tmp, S.mes));
      if (txt === '' || r2(num(txt)) === pedido) delete ap[S.mes];
      else ap[S.mes] = r2(num(txt));
      if (Object.keys(ap).length) data.aportes = ap;
    }
  } else if (k === 'met') {
    data = { nombre: (fd.nombre || '').trim(), objetivo: r2(num(fd.objetivo)) };
    if (!data.nombre) {
      err.textContent = 'Ponle un nombre a la meta.';
      return;
    }
    if (!(data.objetivo > 0)) {
      err.textContent = 'Pon un objetivo mayor que 0.';
      return;
    }
  } else if (k === 'deu') {
    data = {
      nombre: (fd.nombre || '').trim(),
      persona: fd.persona,
      cuota: r2(num(fd.cuota)),
      totales: num(fd.totales),
      pagadas: num(fd.pagadas),
    };
    if (!data.nombre) {
      err.textContent = 'Ponle un nombre.';
      return;
    }
  } else if (k === 'aho') {
    data = { importe: r2(num(fd.importe)), fecha: (fd.mes || S.mes) + '-01', quien: fd.quien, tipo: fd.tipo };
    if (fd.tipo === 'Metas' && fd.meta) data.meta = fd.meta;
    if (!(data.importe > 0)) {
      err.textContent = 'Pon un importe mayor que 0.';
      return;
    }
    if (!fd.mes) {
      err.textContent = 'Elige el mes.';
      return;
    }
  } else {
    data = {
      ...fd,
      concepto: (fd.concepto || '').trim() || fd.categoria || fd.tipo || '',
      importe: r2(num(fd.importe)),
    };
    if (!(data.importe > 0)) {
      err.textContent = 'Pon un importe mayor que 0.';
      return;
    }
    if (!data.fecha) {
      err.textContent = 'Pon una fecha.';
      return;
    }
    if (k === 'ing') {
      data.recurrente = fd.rep && fd.rep !== 'Solo este mes';
      data.hasta = fd.rep === 'Hasta un mes' ? fd.hasta || '' : '';
      if (!data.recurrente) delete data.recurrente;
      if (!data.hasta) delete data.hasta;
      delete data.rep;
      if (fd.rep === 'Hasta un mes' && !data.hasta) {
        err.textContent = 'Elige hasta qué mes, o marca Todos los meses.';
        return;
      }
    }
    if (k === 'gas') data.pagadoPor = data.deQuien === 'Común' ? 'Cuenta conjunta' : data.deQuien;
    if (k === 'gas' && !data.hucha) delete data.hucha;
    if (k === 'gas') {
      data.recurrente = fd.rep !== 'Solo este mes';
      data.cada = data.recurrente ? Math.max(1, num(fd.cada) || 1) : 1;
      data.hasta = fd.rep === 'Hasta un mes' ? fd.hasta || '' : '';
      // The charge day is the day of the date picked; an existing item keeps its own day while its date is untouched.
      const prev = f.id ? S.gas.find((x) => x.id === f.id) : null,
        dia = prev && prev.dia && fd.fecha === prev.fecha ? prev.dia : parseInt(String(fd.fecha || '').slice(8, 10), 10);
      if (data.recurrente && dia >= 1 && dia <= 31) data.dia = dia;
      else delete data.dia;
      delete data.rep;
      if (fd.rep === 'Hasta un mes' && !data.hasta) {
        err.textContent = 'Elige hasta qué mes, o marca Todos los meses.';
        return;
      }
      if (data.hasta && data.hasta < Calculos.periodo(data.fecha)) {
        err.textContent = 'El mes final no puede ser anterior a la fecha de inicio.';
        return;
      }
    }
  }
  const btn = e.target.querySelector('[type=submit]');
  // Same name and amount already saved this month: ask once before saving it again.
  if (k === 'gas') {
    const dup = duplicado(data, f.id);
    const clave = dup ? `${dup.id}|${Calculos.periodo(data.fecha)}` : '';
    if (dup && f.dupAviso !== clave) {
      f.dupAviso = clave;
      const cuando = dup.recurrente ? 'que se repite cada mes' : 'del ' + String(dup.fecha).slice(8, 10) + '/' + String(dup.fecha).slice(5, 7);
      err.textContent = `Ya hay «${dup.concepto}» de ${eur(num(dup.importe))} ${cuando}. Si es otro pago distinto, pulsa Guardar igualmente.`;
      btn.textContent = 'Guardar igualmente';
      return;
    }
  }
  btn.disabled = true;
  const antes = objetivos();
  try {
    await save(k, k === 'pag' ? f.key : f.id, data);
    if (k !== 'deu' && data.fecha) S.mes = k === 'aho' ? data.fecha.slice(0, 7) : Calculos.periodo(data.fecha);
    S.form = null;
    renderForm();
    render();
    if (k === 'aho') {
      setTimeout(() => {
        const d = objetivos();
        const hechos = [];
        if (d.colOk && !antes.colOk) hechos.push('el colchón');
        d.metas.forEach((m) => {
          const a = antes.metas.find((x) => x.id === m.id);
          if (m.ok && a && !a.ok) hechos.push(m.nombre);
        });
        if (hechos.length) toast('🎉 ¡Objetivo conseguido: ' + hechos.join(', ') + '!');
      }, 900);
    }
  } catch (x) {
    btn.disabled = false;
    err.textContent =
      x && (x.code === '42501' || x.code === 'invalid_argument')
        ? 'No tienes permiso para guardar. Revisa que tu email esté en la lista de la casa.'
        : 'No se ha podido guardar. Revisa la conexión e inténtalo otra vez.';
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.form) {
    S.form = null;
    renderForm();
  }
});

render();

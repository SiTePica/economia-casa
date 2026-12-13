// Screens: header, Resumen, Movimientos, Ahorros, Recurrentes and Ajustes.
// Classic script: shares the page's global scope with the other js/ files (see index.html for load order).
// "10 dic – 9 ene" under the month name when billing periods do not start on the 1st.
const rangoPeriodo = () => {
  const i = Calculos.inicioPeriodo(S.mes),
    f = Calculos.finPeriodo(S.mes);
  if (i.slice(8) === '01') return '';
  const t = (d) => new Date(d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
  return `<small class="rango">${esc(t(i))} – ${esc(t(f))}</small>`;
};
function renderHead(r) {
  $('#mlabel').innerHTML = esc(mLabel(S.mes)) + rangoPeriodo();
  $('#hoy').hidden = S.mes === curMes();
  $('#hbig').textContent = eur(P.reduce((s, p) => s + r.p[p].queda, 0));
  $('#hsub').innerHTML =
    `<span>Entra ${esc(eur(r.entra))}</span><span>Sale ${esc(eur(r.sale))}</span><span>Ahorrado ${esc(eur(r2(r.colchon + r.metas)))}</span>${r.porVencer ? `<span>Por pagar ${esc(eur(r.porVencer))}</span>` : ''}`;
  document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.t === S.tab));
}

function meterRow(color, label, val, info, pct, over) {
  return `<div class="row"><div class="rl"><span><i class="sq" style="background:${color}"></i>${label}</span><em class="${over ? 'over' : ''}">${esc(eur(val))}</em></div>${pct == null ? '' : `<div class="meter"><i style="width:${Math.min(100, Math.max(0, pct))}%;background:${over ? 'var(--coral)' : color}"></i></div>`}${info ? `<div class="rs">${info}</div>` : ''}</div>`;
}

function planRow(color, label, pct, plan, real, kind) {
  const left = r2(plan - real),
    over = kind === 'gasto' ? left < 0 : false;
  let info;
  if (kind === 'gasto')
    info =
      left >= 0
        ? `Llevas ${esc(eur(real))} · te quedan ${esc(eur(left))}`
        : `Llevas ${esc(eur(real))} · te has pasado ${esc(eur(-left))}`;
  else
    info =
      left > 0
        ? `Apartado ${esc(eur(real))} · faltan ${esc(eur(left))}`
        : `Apartado ${esc(eur(real))} · objetivo cumplido`;
  return `<div class="row"><div class="rl"><span><i class="sq" style="background:${color}"></i>${label}</span><em>${esc(eur(plan))}<small class="pct"> · ${esc(pct)}%</small></em></div><div class="meter"><i style="width:${plan > 0 ? Math.min(100, (real / plan) * 100) : 0}%;background:${over ? 'var(--coral)' : color}"></i></div><div class="rs ${over ? 'over' : ''}">${info}</div></div>`;
}
// Days left in the viewed period (today included), only when it is the current one.
const diasRestantes = () => {
  if (S.mes !== curMes()) return 0;
  const fin = new Date(Calculos.finPeriodo(S.mes) + 'T12:00'),
    hoy = new Date(today + 'T12:00');
  return Math.max(0, Math.round((fin - hoy) / 86400000) + 1);
};
// Two big numbers: how much to put in the accounts this month, and how much is left to spend.
const ritmo = (queda) => {
  const d = diasRestantes();
  if (!d) return 'para gastar este mes';
  if (queda <= 0) return `ya no queda para gastar · ${d} ${d === 1 ? 'día' : 'días'} para fin de mes`;
  return `unos ${eur(r2(queda / d))} al día hasta fin de mes (${d} ${d === 1 ? 'día' : 'días'})`;
};
function heroPersona(x, pl) {
  const c = S.cfg;
  if (!x.nom) return '';
  const meter = r2(x.base + x.colObj + x.metObj),
    queda = x.queda;
  const falta = r2(Math.max(0, x.colObj + x.metObj - x.ahCol - x.ahMet));
  const izq =
    x.metido != null
      ? `<small>Te falta por meter</small><b class="${falta > 0.004 ? '' : 'okc'}">${esc(eur(falta))}</b><span class="rs">${falta > 0.004 ? 'colchón y metas · ' : ''}ya has metido ${esc(eur(x.metido))} en la común</span>`
      : `<small>Tienes que meter este mes</small><b>${esc(eur(meter))}</b><span class="rs">común + colchón + metas</span>`;
  return `<div class="hero2"><div>${izq}</div><div><small>Te queda para gastar</small><b class="${queda < 0 ? 'over' : 'okc'}">${esc(eur(queda))}</b>${x.pend > 0.004 ? `<span class="rs">Ya descontados ${esc(eur(x.pend))} de pagos tuyos por cobrar</span>` : ''}</div></div>`;
}
function personCard(p, x) {
  const c = S.cfg,
    ing = x.ing || 1,
    w = (v) => Math.max(0, (v / ing) * 100),
    pl = (pc) => r2((x.nom * num(pc)) / 100);
  return `<section class="card ${mh(p)}"><div class="head"><div class="who"><i class="dot" style="background:${COL[p]}"></i><h2>${p}</h2></div><span class="chip ${x.bad ? 'bad' : ''}">${esc(x.est)}</span></div>
  <div class="inc">Nómina del mes<b>${esc(eur(x.nom))}</b>${x.otros ? `<span class="rs">+ ${esc(eur(x.otros))} de otros ingresos, que van enteros a tu libre</span>` : ''}</div>
  ${heroPersona(x, pl)}
  <div class="split" aria-hidden="true"><i style="width:${w(x.fijo)}%;background:var(--fijo)"></i><i style="width:${w(x.deuP + x.deuC)}%;background:var(--deu)"></i><i style="width:${w(x.ahCol)}%;background:var(--aho)"></i><i style="width:${w(x.ahMet)}%;background:var(--met)"></i><i style="width:${w(x.pers + x.ocio)}%;background:var(--ocio)"></i><i style="width:${w(x.ahP)}%;background:var(--ahp)"></i><i style="width:${w(x.ahI)}%;background:var(--inv)"></i></div>
  ${x.nom ? '' : '<p class="empty" style="margin:0 0 12px">Apunta la nómina en + Ingreso (tipo Nómina) para ver tu reparto.</p>'}
  <div class="side" role="group" aria-label="Ver">${[
    ['comun', 'Lo común'],
    ['personal', 'Lo personal'],
  ]
    .map(([k, l]) => `<button data-side="${k}" aria-pressed="${(S.side || 'comun') === k}">${l}</button>`)
    .join('')}</div>
  ${S.side === 'personal' ? panelPersonal(x, pl, p) : panelComun(x, pl, p)}
  </section>`;
}

// Recuadro grande con anillo de progreso
function tile(color, title, real, plan, kind, extra = '', vacio = 'Sin nómina apuntada este mes') {
  const p = plan > 0 ? Math.round((real / plan) * 100) : 0,
    over = kind === 'gasto' && r2(real) > r2(plan);
  const left = r2(plan - real);
  const info = !(plan > 0)
    ? vacio
    : kind === 'gasto'
      ? left >= 0
        ? `de ${esc(eur(plan))} · te quedan ${esc(eur(left))}`
        : `de ${esc(eur(plan))} · te has pasado ${esc(eur(-left))}`
      : left > 0
        ? `de ${esc(eur(plan))} · faltan ${esc(eur(left))}`
        : `de ${esc(eur(plan))} · objetivo cumplido`;
  return `<div class="tile"><div class="ring" style="--p:${Math.min(100, Math.max(0, p))};--c:${over ? 'var(--coral)' : color}"><span>${p}%</span></div><div class="tx"><div class="tt"><i class="sq" style="background:${color}"></i>${title}</div><b class="${over ? 'over' : ''}">${esc(eur(real))}</b><div class="rs ${over ? 'over' : ''}">${info}</div>${extra}</div></div>`;
}
// Colchón and metas only show up once someone has set a percentage for them or has saved something into them.
const colOn = () => num(S.cfg.pcol) > 0 || S.aho.some((a) => isCol(a.tipo));
const metOn = () => num(S.cfg.pmet) > 0 || S.aho.some((a) => a.tipo === 'Metas');
function panelComun(x, pl, p) {
  const c = S.cfg,
    gastado = x.gastadoCom,
    pc = x.base > 0 ? Math.round((gastado / x.base) * 100) : 0,
    col = x.colObj,
    met = x.metObj,
    parts = [
      ['Alquiler', x.alq],
      ['Fijos', x.aFijos],
      ['Deudas conjuntas', x.aDeu],
      ['Comida', x.aComida],
    ].filter(([, v]) => v > 0.004),
    fila = (color, nombre, plan, hecho) =>
      `<div><span><i class="sq" style="background:${color}"></i>${nombre}</span><em>${hecho != null && plan > 0 && hecho >= plan - 0.005 ? '<span class="okc">✓</span> ' : ''}${esc(eur(plan))}</em></div>`;
  return `<div class="tiles">
  <div class="tile"><div class="ring" style="--p:${Math.min(100, Math.max(0, pc))};--c:var(--fijo)"><span>${pc}%</span></div><div class="tx"><div class="tt"><i class="sq" style="background:var(--fijo)"></i>Cuenta común</div><b>${esc(eur(x.base))}</b><div class="rs">${x.metido != null ? 'Lo que has metido' : 'Lo que tienes que meter'}</div><div class="rs">Ya ha salido ${esc(eur(gastado))}</div></div></div>
  ${colOn() ? tile('var(--aho)', 'Colchón', x.ahCol, col, 'ahorro', '', x.nom ? (num(c.pcol) > 0 ? 'La común se lleva esta parte este mes' : 'Sin objetivo este mes (se cambia en Ajustes)') : undefined) : ''}
  ${metOn() ? tile('var(--met)', 'Metas', x.ahMet, met, 'ahorro', '', x.nom ? (num(c.pmet) > 0 ? 'La común se lleva esta parte este mes' : 'Sin objetivo este mes (se cambia en Ajustes)') : undefined) : ''}
  </div>
  <details class="desglose"><summary>De qué se compone</summary><div class="kv" style="margin-top:6px">${parts.map(([n, v]) => `<div><span>${esc(n)}</span><em>${esc(eur(v))}</em></div>`).join('')}<div style="font-weight:700"><span>Estimado</span><em>${esc(eur(x.meter))}</em></div></div>${x.metido != null && Math.abs(x.metido - x.meter) > 0.004 ? `<p class="rs">Has metido ${esc(eur(x.metido))}, ${x.metido > x.meter ? 'más' : 'menos'} de lo estimado.</p>` : ''}</details>
  <h3 class="sub">Para meter este mes</h3>
  <div class="kv" style="margin-top:6px">${x.metido != null ? `<div><span><i class="sq" style="background:var(--fijo)"></i>Cuenta común</span><em><span class="okc">✓</span> ${esc(eur(x.metido))} metido</em></div>` : fila('var(--fijo)', 'Cuenta común', x.meter)}${colOn() ? fila('var(--aho)', 'Colchón', col, x.ahCol) : ''}${metOn() ? fila('var(--met)', 'Metas', met, x.ahMet) : ''}<div style="font-weight:700"><span>Total</span><em>${esc(eur(r2(x.base + col + met)))}</em></div></div>
  <button class="btn ${x.metido != null ? '' : 'pri'}" data-apo="${esc(p)}" style="margin-top:10px">${x.metido != null ? 'Cambiar lo que he metido' : 'Ya he metido en la común'}</button>
  ${x.exceso > 0.004 ? `<p class="rs over">La común se lleva ${esc(eur(x.base))} de tu nómina de ${esc(eur(x.nom))}, y para ahorrar quedan ${esc(eur(r2(Math.max(0, x.nom - x.base))))}. Por eso este mes${x.recCol > 0.004 ? ' el colchón baja ' + esc(eur(x.recCol)) : ''}${x.recCol > 0.004 && x.recMet > 0.004 ? ' y' : ''}${x.recMet > 0.004 ? ' las metas bajan ' + esc(eur(x.recMet)) : ''}${x.recLib > 0.004 ? ' y tu libre baja ' + esc(eur(x.recLib)) : ''}.</p>` : ''}`;
}
function panelPersonal(x, pl, quien) {
  const c = S.cfg,
    pg = x.paraGastar,
    hoyD = S.mes === curMes() ? parseInt(today.slice(8, 10), 10) : 0,
    hoyPos = hoyD > 0 ? Calculos.posDia(hoyD) : -1,
    // own payments still to be charged this month (the ones counted in "por pagar"): debts, personal and leisure
    porCobrar = proximosPagos(S.mes).filter((o) => {
      if (o.quien !== quien || !o.dia || (hoyPos >= 0 && o.pos <= hoyPos)) return false;
      const g = S.gas.find((y) => y.recurrente && !y.hucha && (y.concepto || y.categoria) === o.nombre && y.deQuien === quien);
      return g && (g.categoria === 'Deudas' || g.tipo === 'Personal' || g.tipo === 'Ocio');
    }),
    fila = (color, nombre, v) =>
      `<div><span><i class="sq" style="background:${color}"></i>${nombre}</span><em>${esc(eur(v))}</em></div>`,
    filas = [
      ['var(--deu)', 'Deudas personales', x.deuP],
      ['var(--fijo)', 'Fijos tuyos (internet, suscripciones…)', x.fijoP],
      ['var(--ahp)', 'Ahorro personal (ya apartado)', x.ahP],
      ['var(--inv)', 'Inversión', x.ahI],
      ['var(--fijo)', 'Huchas ya apartadas', x.hucP + x.hucC - x.hucOpc],
    ].filter(([, , v]) => v > 0.004);
  return `<div class="tiles">
  <div class="tile"><div class="tx" style="width:100%"><div class="tt"><i class="sq" style="background:var(--ocio)"></i>Para gastar</div><div class="rs">Llevas gastado ${esc(eur(x.gasto))} de ${esc(eur(pg))}${x.gasto > pg ? ' · te has pasado ' + esc(eur(r2(x.gasto - pg))) : ''}.${x.pend > 0.004 ? ' Y aún tienes por pagar ' + esc(eur(x.pend)) + ' de tus pagos programados.' : ''}</div><div class="meter" style="margin-top:8px"><i style="width:${pg > 0 ? Math.min(100, (x.gasto / pg) * 100) : 100}%;background:${x.gasto > pg ? 'var(--coral)' : 'var(--ocio)'}"></i></div></div></div>
  </div>
  ${porCobrar.length ? `<h3 class="sub">Tus pagos por cobrar</h3><div class="kv" style="margin-top:6px">${porCobrar.map((o) => `<div><span><b class="dia" style="display:inline-grid;width:22px;height:22px;border-radius:7px;background:var(--mist);place-items:center;font-size:12px;margin-right:8px">${o.dia}</b>${esc(o.nombre)}</span><em>${esc(eur(o.importe))}</em></div>`).join('')}</div>` : ''}
  <h3 class="sub">Ya comprometido de tu libre</h3>
  <div class="kv" style="margin-top:6px">${filas.map(([col, n, v]) => fila(col, n, v)).join('') || '<p class="rs">Nada comprometido este mes.</p>'}<div style="font-weight:700"><span>Total comprometido</span><em>${esc(eur(x.compro))}</em></div></div>
  ${x.hucOpc > 0.004 ? `<p class="rs">Huchas pendientes de apartar este mes: ${esc(eur(x.hucOpc))}. Son opcionales: no se descuentan de lo que te queda hasta que las apuntes en la hucha. Lo que no apartes un mes se reparte entre los meses siguientes.</p>` : ''}
  <p class="rs">Tu libre es lo que queda de la nómina tras la común y el ahorro${x.otros ? ', más ' + esc(eur(x.otros)) + ' de otros ingresos' : ''}: ${esc(eur(x.libPres))}. De ahí salen primero las deudas, el ahorro personal y las huchas, y lo que queda (${esc(eur(pg))}) es para gastar.</p>`;
}

const viewsList = () => [
  ['Los dos', 'var(--fijo)', 'Fijos, cuentas comunes y en qué se va el dinero'],
  [P[0], 'var(--luis)', 'Su nómina y sus apartados'],
  [P[1], 'var(--estela)', 'Su nómina y sus apartados'],
];
// Card with the payments of the month (rent, recurring expenses, huchas due) and what the common account must hold.
function proximosHTML() {
  const todos = proximosPagos(S.mes),
    sel = (S.fPagos || []).filter((q) => todos.some((o) => o.quien === q)),
    l = sel.length ? todos.filter((o) => sel.includes(o.quien)) : todos,
    hoyD = S.mes === curMes() ? parseInt(today.slice(8, 10), 10) : 0,
    hoyPos = hoyD > 0 ? Calculos.posDia(hoyD) : -1,
    pasado = (o) => hoyPos >= 0 && o.dia > 0 && o.pos <= hoyPos;
  if (!todos.length) return '';
  const pend = l.filter((o) => !pasado(o)),
    pendTot = r2(pend.reduce((t, o) => t + o.importe, 0)),
    comun = r2(todos.filter((o) => o.quien === 'Común').reduce((t, o) => t + o.importe, 0)),
    tot = r2(l.reduce((t, o) => t + o.importe, 0)),
    pagTot = r2(tot - pendTot),
    max = Math.max(1, ...l.map((o) => o.importe)),
    col = (q) => (q === P[0] ? 'var(--luis)' : q === P[1] ? 'var(--estela)' : 'var(--fijo)'),
    cuando = (o) => {
      if (!hoyD || !o.dia) return '';
      if (pasado(o)) return '✓ pagado';
      const d = o.pos - hoyPos;
      return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : 'en ' + d + ' días';
    },
    fila = (o) =>
      `<div class="pg ${pasado(o) ? 'pasado' : ''}"><b class="dia" style="background:${col(o.quien)}">${o.dia ? o.dia : '·'}</b><div class="pgm"><div class="pgt"><span>${esc(o.nombre)}<small> ${esc(o.quien)}</small></span><em>${esc(eur(o.importe))}</em></div><div class="pgb"><i style="width:${Math.max(4, (o.importe / max) * 100)}%;background:${col(o.quien)}"></i></div><small class="pgc">${esc(cuando(o))}</small></div></div>`;
  const resumen = hoyD
    ? `<div class="pgres"><div class="t"><span>Pagado <b>${esc(eur(pagTot))}</b></span><span>Por pagar <b>${esc(eur(pendTot))}</b></span></div><div class="pgtot">${l.map((o) => `<i class="${pasado(o) ? 'hecho' : ''}" style="flex:${o.importe};background:${col(o.quien)}" title="${esc(o.nombre)}"></i>`).join('')}</div></div>`
    : '';
  return `<section class="card ${mh('Los dos')}"><div class="head"><h2>Pagos del mes</h2><span class="rs">${esc(eur(tot))} en total</span></div>${resumen}<div class="pfil">${['Común', P[0], P[1]].map((q) => `<button class="fil" data-pf="${esc(q)}" aria-pressed="${sel.includes(q)}"><i class="dot" style="background:${col(q)}"></i>${esc(q)}</button>`).join('')}</div><div class="plist">${l.map(fila).join('')}</div><div class="evleg"><span><i class="sq" style="background:var(--fijo)"></i>Común</span><span><i class="sq" style="background:var(--luis)"></i>${esc(P[0])}</span><span><i class="sq" style="background:var(--estela)"></i>${esc(P[1])}</span></div><p class="rs">Los pagos programados de la cuenta común suman ${esc(eur(comun))}.</p></section>`;
}
// Card with the last six months: what came in, what went out and what was saved (colchón + metas).
function evolucionHTML() {
  const todos = [];
  for (let i = 5; i >= 0; i--) {
    const m = shift(S.mes, -i),
      r = calc(m);
    todos.push({ m, entra: r.entra, sale: r.sale, aho: r2(r.colchon + r.metas) });
  }
  const ini = todos.findIndex((d) => d.entra > 0 || d.sale > 0),
    d = ini < 0 ? [] : todos.slice(ini);
  if (d.length < 2)
    return `<section class="card ${mh('Los dos')}"><div class="head"><h2>Últimos meses</h2></div><p class="rs">Cuando tengáis apuntados dos meses, aquí veréis cómo van cambiando lo que entra, lo que sale y lo que ahorráis.</p></section>`;
  const mx = Math.max(1, ...d.flatMap((x) => [x.entra, x.sale, x.aho])),
    h = (v) => Math.max(v > 0 ? 3 : 0, Math.round((v / mx) * 100)),
    a = d[d.length - 1],
    b = d[d.length - 2],
    dif = r2(a.aho - b.aho);
  const cols = d
    .map(
      (x) =>
        `<div class="evm"><div class="evb"><i style="height:${h(x.entra)}%;background:var(--fijo)" title="Entra ${esc(eur(x.entra))}"></i><i style="height:${h(x.sale)}%;background:var(--coral)" title="Sale ${esc(eur(x.sale))}"></i><i style="height:${h(x.aho)}%;background:var(--aho)" title="Ahorrado ${esc(eur(x.aho))}"></i></div><small class="${x.m === S.mes ? 'evact' : ''}">${esc(mShort(x.m).split(' ')[0].slice(0, 3))}</small></div>`,
    )
    .join('');
  return `<section class="card ${mh('Los dos')}"><div class="head"><h2>Últimos meses</h2></div><div class="evleg"><span><i style="background:var(--fijo)"></i>Entra</span><span><i style="background:var(--coral)"></i>Sale</span><span><i style="background:var(--aho)"></i>Ahorrado</span></div><div class="ev">${cols}</div><p class="rs">${dif === 0 ? 'Ahorráis lo mismo que el mes anterior' : dif > 0 ? 'Ahorráis ' + esc(eur(dif)) + ' más que el mes anterior' : 'Ahorráis ' + esc(eur(-dif)) + ' menos que el mes anterior'} (${esc(eur(a.aho))} frente a ${esc(eur(b.aho))}).</p></section>`;
}
const mh = (v) => (S.view === v ? '' : 'mhide');
function llegamosHTML(r) {
  const L = r.llegamos;
  if (!(L.entra > 0)) return '';
  const ok = L.sobra >= 0,
    pers = P.map((p) => [p, r.p[p].seguro]).filter(([, v]) => v > 0.004),
    mes = L.meses != null ? mShort(shift(S.mes, L.meses - 1)) : '';
  const pc = L.colObj > 0 ? Math.min(100, (L.colTotal / L.colObj) * 100) : 0;
  return `<section class="card ${mh('Los dos')}"><div class="head"><h2>¿Llegamos este mes?</h2><span class="chip ${ok ? 'okchip' : ''}">${ok ? '✓ Fijos cubiertos' : 'No llegan los fijos'}</span></div>
  <div class="kv"><div><span>Entra (nóminas y otros)</span><em>${esc(eur(L.entra))}</em></div>
  <div><span>Fijos del mes (común, vuestros y huchas)</span><em>${esc(eur(L.fijos))}</em></div>
  <div style="font-weight:700"><span>${ok ? 'Tras los fijos sobran' : 'Tras los fijos faltan'}</span><em class="${ok ? 'okc' : 'over'}">${esc(eur(Math.abs(L.sobra)))}</em></div></div>
  ${ok ? `<div class="kv"><div><span>Ya gastado o apartado</span><em>${esc(eur(L.yaHecho))}</em></div><div><span>Cabe en el colchón este mes</span><em>${esc(eur(Math.max(0, L.cap)))}</em></div><div><span>Ya llevado al colchón</span><em>${esc(eur(L.yaColchon))}</em></div></div>
  ${L.seguro > 0.004 ? `<p class="rs okc">Aún podéis añadir <b>${esc(eur(L.seguro))}</b>${pers.length ? ' (' + pers.map(([p, v]) => esc(p) + ' ' + esc(eur(v))).join(' · ') + ')' : ''}.</p>` : '<p class="rs okc">✓ Este mes ya habéis llevado todo lo que podíais.</p>'}` : '<p class="rs">Con las nóminas de este mes no llega para los fijos. Revisad qué se puede mover o recortar.</p>'}
  ${L.colObj > 0 ? `<div class="og" style="margin-top:8px"><div class="t"><span>Colchón</span><em>${esc(eur(L.colTotal))} de ${esc(eur(L.colObj))}</em></div><div class="prog"><i style="width:${pc}%"></i></div><p class="rs">${L.colTotal >= L.colObj ? '✓ Objetivo conseguido.' : L.meses != null ? 'Llevando ' + esc(eur(L.cap)) + ' cada mes, llegaríais en ' + L.meses + (L.meses === 1 ? ' mes' : ' meses') + ' (' + esc(mes) + ').' : 'Este mes no queda margen para acercarse al objetivo.'}</p></div>` : '<p class="rs">Ponle un objetivo al colchón en Ajustes para ver cuánto falta.</p>'}
  ${ok && r.p[yo()] && r.p[yo()].seguro > 0.004 ? `<button class="btn" id="apuntar-colchon" data-imp="${esc(String(r.p[yo()].seguro))}">Apuntar mi parte en el colchón (${esc(eur(r.p[yo()].seguro))})</button>` : ''}</section>`;
}
function renderResumen(r) {
  const cats = {};
  for (const g of r.G) {
    cats[g.categoria || 'Otros'] = (cats[g.categoria || 'Otros'] || 0) + num(g.importe);
  }
  if (r.rent) cats['Casa'] = (cats['Casa'] || 0) + r.rent;
  // Previous month by category, to compare: in the current month only up to the same day, so it is fair.
  const prev = (() => {
    const m0 = shift(S.mes, -1);
    let hoy0;
    if (S.mes === curMes()) {
      // same point of the previous period: as many days after its start as today is after the start of this one
      const dias = Math.round((new Date(today + 'T12:00') - new Date(Calculos.inicioPeriodo(S.mes) + 'T12:00')) / 86400000),
        f = new Date(Calculos.inicioPeriodo(m0) + 'T12:00');
      f.setDate(f.getDate() + dias);
      const iso = `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`,
        fin = Calculos.finPeriodo(m0);
      hoy0 = iso > fin ? fin : iso;
    }
    const r0 = Calculos.calc(S, P, m0, hoy0);
    if (!(r0.entra > 0 || r0.sale > 0)) return null;
    const c0 = {};
    for (const g of r0.G) c0[g.categoria || 'Otros'] = (c0[g.categoria || 'Otros'] || 0) + num(g.importe);
    if (r0.rent) c0['Casa'] = (c0['Casa'] || 0) + r0.rent;
    return c0;
  })();
  const flecha = (k, v) => {
    if (!prev) return '';
    const d = r2(v - (prev[k] || 0));
    if (!(k in prev)) return '<small class="dv up">nuevo</small>';
    if (Math.abs(d) < 0.5) return '<small class="dv">igual</small>';
    return `<small class="dv ${d > 0 ? 'up' : 'down'}">${d > 0 ? '↑' : '↓'} ${esc(eur(Math.abs(d)))}</small>`;
  };
  const ce = Object.entries(cats).sort((a, b) => b[1] - a[1]),
    mx = ce[0]?.[1] || 1;
  const pick = S.view
    ? ''
    : `<div class="pick"><h2>¿Qué quieres ver?</h2>${viewsList()
        .map(
          ([v, c, d]) =>
            `<button data-vsel="${v}"><i class="dot" style="background:${c}"></i><span>${v}<small>${d}</small></span></button>`,
        )
        .join('')}</div>`;
  const vsel = S.view
    ? `<div class="vsel" role="group" aria-label="Ver">${viewsList()
        .map(
          ([v, c]) =>
            `<button class="fil" data-vsel="${v}" aria-pressed="${v === S.view}"><i class="dot" style="background:${c}"></i>${v}</button>`,
        )
        .join('')}</div>`
    : '';
  // Clear notice when the common account leaves less than planned for colchón or metas this month.
  const avisos = P.filter((p) => r.p[p].nom && r.p[p].recCol + r.p[p].recMet + r.p[p].recLib > 0.004).map((p) => {
    const x = r.p[p],
      t = [];
    if (x.recCol > 0.004) t.push('el colchón baja ' + eur(x.recCol));
    if (x.recMet > 0.004) t.push(x.metObj <= 0.004 ? 'las metas se quedan en 0' : 'las metas bajan ' + eur(x.recMet));
    if (x.recLib > 0.004) t.push('el libre baja ' + eur(x.recLib));
    return `${p}: ${t.join(', ')}`;
  });
  const aviso = avisos.length
    ? `<div class="aviso"><b>Este mes no llega para todo el ahorro.</b> La común se lleva más de lo previsto y ${avisos.map(esc).join(' · ')}.</div>`
    : '';
  const det = S.detalle ? '' : ' det';
  const btnDet = S.view === 'Los dos' ? `<button class="btn btn-det" data-det="1">${S.detalle ? 'Ocultar detalle' : 'Ver detalle'}</button>` : '';
  return `${pick}${vsel}${aviso}<div class="resumen"><div class="grid">${P.map((p) => personCard(p, r.p[p])).join('')}</div>
  <div class="grid both">${llegamosHTML(r)}<section class="card ${mh('Los dos')}${det}"><div class="head"><h2>Los dos</h2></div><div class="kv">
  <div><span>Reparto de comunes</span><em>${P.map((p) => '<span class="ln">' + esc(p) + ' ' + pct(r.sh[p]) + '</span>').join('')}</em></div>
  ${r.sh.modo === 'falta' ? '<p class="rs" style="margin:-4px 0 6px">A medias hasta que estén las dos nóminas del mes.</p>' : ''}
  <div><span>Alquiler (automático)</span><em><span class="ln">${esc(eur(r.rent))}</span>${r.rent ? (r.sh.modo === 'nomina' ? P.map((p) => '<span class="ln rs">' + esc(p) + ' ' + esc(eur(r.rent * r.sh[p])) + '</span>').join('') : '<span class="ln rs">' + esc(eur(r.rent / 2)) + ' cada uno</span>') : ''}</em></div>
  <div><span>A la cuenta común (lo que toca meter)</span><em>${P.map((p) => '<span class="ln">' + esc(p) + ' ' + esc(eur(r.p[p].base)) + (r.p[p].metido != null ? ' ✓' : '') + '</span>').join('')}</em></div>
  ${r.comida ? `<div><span>Comida estimada al mes</span><em><span class="ln">${esc(eur(r.comida))}</span></em></div>` : ''}
  ${r.deuComun ? `<div><span>Deudas conjuntas al mes</span><em><span class="ln">${esc(eur(r.deuComun))}</span>${r.sh.modo === 'nomina' ? P.map((p) => '<span class="ln rs">' + esc(p) + ' ' + esc(eur(r.deuComun * r.sh[p])) + '</span>').join('') : '<span class="ln rs">' + esc(eur(r.deuComun / 2)) + ' cada uno</span>'}</em></div>` : ''}
  </div>
  ${(() => {
    const meta = P.reduce((t, p) => t + r.p[p].colObj + r.p[p].metObj, 0),
      plan = P.reduce((t, p) => t + r2((r.p[p].nom * (num(S.cfg.pcol) + num(S.cfg.pmet))) / 100), 0);
    const hecho = r2(r.colchon + r.metas);
    const pc = meta > 0 ? Math.min(100, (hecho / meta) * 100) : 0;
    const o = objetivos();
    const og = (n, v, ob, ok) =>
      `<div class="og"><div class="t"><span>${n}</span><em>${ok ? '<span class="okc">✓ Conseguido</span> ' : ''}${esc(eur(v))} de ${esc(eur(ob))}</em></div><div class="prog"><i style="width:${Math.min(100, (v / ob) * 100)}%"></i></div></div>`;
    const objs =
      (o.colObj > 0 ? og('Colchón', o.colTotal, o.colObj, o.colOk) : '') +
      o.metas
        .filter((m) => m.o > 0)
        .map((m) => og(esc(m.nombre), m.v, m.o, m.ok))
        .join('');
    const comida = (() => {
      if (!(r.comida > 0)) return '';
      const gast = r.comidaReal,
        left = r2(r.comida - gast),
        over = left < 0,
        d = diasRestantes();
      return `<h3 class="sub">Comida este mes</h3><div class="og"><div class="t"><span>Supermercado</span><em class="${over ? 'over' : ''}">${esc(eur(gast))} de ${esc(eur(r.comida))}</em></div><div class="prog"><i style="width:${Math.min(100, (gast / r.comida) * 100)}%;${over ? 'background:var(--coral)' : ''}"></i></div><p class="rs ${over ? 'over' : ''}">${over ? 'Os habéis pasado ' + esc(eur(-left)) : 'Os quedan ' + esc(eur(left))}${d && !over ? ' · unos ' + esc(eur(r2(left / d))) + ' al día' : ''}.</p></div>`;
    })();
    return comida + (meta > 0.004 || hecho > 0.004 ? `<h3 class="sub">Ahorro este mes</h3><div class="og"><div class="t"><span>Colchón y metas</span><em>${esc(eur(hecho))} de ${esc(eur(meta))}</em></div><div class="prog"><i style="width:${pc}%"></i></div><p class="rs">Colchón ${esc(eur(r.colchon))} + metas ${esc(eur(r.metas))}. Lo que toca es el ${esc(String(num(S.cfg.pcol)))} % + ${esc(String(num(S.cfg.pmet)))} % de las nóminas${plan - meta > 0.005 ? ', menos ' + esc(eur(r2(plan - meta))) + ' que se quedan en la común' : ''}.</p></div>` : '')+`${objs ? '<h3 class="sub">Objetivos</h3>' + objs : ''}`;
  })()}
  </section>
  <div class="col2"><section class="card ${mh('Los dos')}${det}"><div class="head"><h2>En qué se va el dinero</h2></div>${ce.length ? `<div class="cat">${ce.map(([k, v]) => `<div class="r"><span>${tag(k)}</span><b style="width:${(v / mx) * 100}%;background:${(CAT[k] || CAT.Otros)[0]}"></b><em style="font-style:normal;font-weight:600;white-space:nowrap;text-align:right">${esc(eur(v))}${flecha(k, v)}</em></div>`).join('')}</div>${prev ? `<p class="rs">Las flechas comparan con el mes anterior${S.mes === curMes() ? ' hasta el mismo día' : ''}.</p>` : ''}` : '<p class="empty">Todavía no hay gastos este mes.</p>'}</section>
  ${proximosHTML()}<div class="${S.detalle ? '' : 'det'}">${evolucionHTML()}</div>${btnDet}</div></div></div>`;
}

function itemRow(kind, x) {
  let meta = '';
  if (kind === 'gas')
    meta = [x.deQuien, x.tipo, x.deQuien === 'Común' ? 'cuenta conjunta' : ''].filter(Boolean).join(' · ');
  if (kind === 'ing')
    meta = [x.persona === 'Extra' ? 'Extra (a medias)' : x.persona, x.tipo, x.recurrente ? (x.hasta ? 'se repite hasta ' + mShort(x.hasta) : 'se repite cada mes') : ''].filter(Boolean).join(' · ');
  if (kind === 'aho')
    meta = [x.quien || '', x.tipo === 'Metas' && x.meta ? (S.met.find((m) => m.id === x.meta) || {}).nombre : '']
      .filter(Boolean)
      .join(' · ');
  let dt = x.fecha ? new Date(x.fecha + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
  if (kind === 'aho' && x.fecha) dt = mShort(String(x.fecha).slice(0, 7));
  if (kind === 'gas' && x.recurrente) {
    const c = cadaTxt(x),
      nx = proximo(x, shift(S.mes, 1));
    dt =
      (x.hasta
        ? `${c[0].toUpperCase() + c.slice(1)} hasta ${mShort(x.hasta)}`
        : cadaN(x) === 1
          ? 'Todos los meses'
          : c[0].toUpperCase() + c.slice(1)) + (cadaN(x) > 1 && nx ? ` · próximo: ${mShort(nx)}` : '');
  }
  return `<button class="it" data-k="${kind}" data-id="${esc(x.id)}"><b>${esc(kind === 'aho' ? aName(x.tipo) : x.concepto || 'Sin concepto')}</b><em>${kind === 'gas' ? '−' : '+'}${esc(eur(x.importe))}</em><small>${esc(dt)} · ${esc(meta)}${kind === 'gas' ? ' ' + tag(x.categoria) : ''}</small></button>`;
}

const norm = (v) =>
  String(v ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const hay = (k, x) =>
  norm(
    [
      x.concepto,
      x.categoria,
      x.deQuien,
      x.pagadoPor,
      x.tipo,
      x.persona,
      x.quien,
      k === 'aho' ? aName(x.tipo) : '',
      inp(x.importe),
      eur(x.importe),
      x.fecha ? mShort(Calculos.periodo(x.fecha)) : '',
      k === 'gas' ? 'gasto' : k === 'ing' ? 'ingreso' : 'ahorro',
    ].join(' '),
  );
function renderMov(r) {
  const f = S.fil;
  return `<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input class="in" id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar: Spotify, luz, animales…" aria-label="Buscar movimientos" value="${esc(S.q)}"></div>
  <div class="filters">${['Todos', ...P, 'Común'].map((o) => `<button class="fil" data-f="${o}" aria-pressed="${o === f}">${o}</button>`).join('')}</div>
  <div id="movlist">${movList(r)}</div>`;
}
function movList(r) {
  const f = S.fil,
    qs = norm(S.q).trim().split(/\s+/).filter(Boolean),
    buscando = qs.length > 0;
  const keepG = (x) => f === 'Todos' || x.deQuien === f,
    keepI = (x) => f === 'Todos' || x.persona === f,
    keepA = (x) => f === 'Todos' || x.quien === f;
  const match = (k) => (x) => {
    if (!buscando) return true;
    const h = hay(k, x);
    return qs.every((w) => h.includes(w));
  };
  const bySort = (a) => [...a].sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)));
  const src = buscando ? { G: S.gas, I: S.ing, A: S.aho } : { G: r.G, I: r.I, A: r.A };
  const G = bySort(src.G.filter(keepG).filter(match('gas'))),
    I = bySort(src.I.filter(keepI).filter(match('ing'))),
    A = bySort(src.A.filter(keepA).filter(match('aho')));
  const n = G.length + I.length + A.length;
  const rentRow =
    !buscando && r.rent && (f === 'Todos' || f === 'Común')
      ? `<div class="it" style="cursor:default"><b>Alquiler</b><em>−${esc(eur(r.rent))}</em><small>Automático · Común · Fijo · cada uno su parte ${tag('Casa')}</small></div>`
      : '';
  const hucRows = buscando
    ? ''
    : r.H.filter((x) => f === 'Todos' || x.h.deQuien === f)
        .map(
          (x) =>
            `<div class="it" style="cursor:default"><b>Hucha: ${esc(x.h.nombre)}</b><em>−${esc(eur(x.c))}</em><small>Automático · ${esc(x.h.deQuien)} · se aparta para pagarlo en ${esc(mShort(estadoHucha(x.h, S.mes).prox))}</small></div>`,
        )
        .join('');
  const sec = (t, a, k, emptyTxt) =>
    buscando && !a.length
      ? ''
      : `<h3 class="sec">${t} · ${esc(eur(sum(a) + (k === 'gas' && !buscando ? sumCuotas(r.H.filter((x) => f === 'Todos' || x.h.deQuien === f)) : 0)))}</h3>${k === 'gas' ? rentRow + hucRows : ''}<div class="list">${a.map((x) => itemRow(k, x)).join('') || `<p class="empty">${emptyTxt}</p>`}</div>`;
  return `${buscando ? `<p class="hint">${n ? `${n} resultado${n === 1 ? '' : 's'} en todos los meses` : 'No hay nada que coincida con la búsqueda, en ningún mes.'}</p>` : ''}
  ${sec('Gastos', G, 'gas', 'Sin gastos apuntados.')}${sec('Ingresos', I, 'ing', 'Sin ingresos apuntados.')}${sec('Ahorros', A, 'aho', 'Sin ahorros apuntados.')}`;
}

function renderAho() {
  const all = S.aho,
    recent = [...all].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 40);
  const rows = [
    ['Colchón (los dos)', sum(all.filter((x) => isCol(x.tipo))), 'var(--aho)'],
    ['Metas (los dos)', sum(all.filter((x) => x.tipo === 'Metas')), 'var(--met)'],
  ];
  const mx = Math.max(1, ...rows.map((r) => r[1]));
  const o = objetivos();
  const duracion = (n) => {
    const a = Math.floor(n / 12),
      m = n % 12,
      p = [];
    if (a) p.push(a + (a === 1 ? ' año' : ' años'));
    if (m) p.push(m + (m === 1 ? ' mes' : ' meses'));
    return p.join(' y ') || 'este mes';
  };
  const estTxt = (ap, faltan) => {
    const e = estimar(ap, faltan);
    return e
      ? `Al ritmo de ${eur(e.porMes)} al mes: ${mLabel(e.mes).toLowerCase()} (${duracion(e.meses)}).${e.base < 3 ? ' Con tan pocos meses apuntados es solo orientativo.' : ''}`
      : 'Todavía no hay ritmo para calcular cuándo llegaréis.';
  };
  const goal = (
    title,
    v,
    ob,
    ok,
    pc,
    attrs,
    emptyTxt,
    aportes = [],
  ) => `<button class="card goal ${ok ? 'done' : ''} ${attrs.includes('data-t') ? 'col' : ''}" ${attrs}><div class="head"><h2>${title}</h2>${ok ? '<span class="chip okchip">✓ Conseguida</span>' : ob > 0 ? `<span class="chip">${esc(String(Math.round(pc)))}%</span>` : ''}</div>
    ${ob > 0 ? `<div class="prog"><i style="width:${pc}%;${ok ? 'background:var(--green)' : ''}"></i></div><div class="rs">${esc(eur(v))} de ${esc(eur(ob))}${ok ? ' · ¡objetivo cumplido!' : ' · faltan ' + esc(eur(r2(ob - v)))}</div>${ok ? '' : `<div class="rs">${esc(estTxt(aportes, r2(ob - v)))}</div>`}` : `<div class="rs">${emptyTxt}</div>`}</button>`;
  const objetivosHTML = `<h3 class="sec" style="margin-top:0">Objetivos</h3><div class="grid">
    ${goal('Colchón', o.colTotal, o.colObj, o.colOk, o.colPc, 'data-t="aju"', 'Llevas ' + esc(eur(o.colTotal)) + '. Ponle un objetivo total en Ajustes.', all.filter((x) => isCol(x.tipo)))}
    ${o.metas.map((m) => goal(esc(m.nombre), m.v, m.o, m.ok, m.pc, `data-k="met" data-id="${esc(m.id)}"`, 'Sin objetivo', all.filter((x) => x.tipo === 'Metas' && x.meta === m.id))).join('')}
    <button class="card goal add" data-new="met"><div class="head"><h2>+ Nueva meta</h2></div><div class="rs">Casa, viaje, coche… con el dinero que queréis juntar.</div></button>
  </div>${o.sinMeta ? `<p class="rs">Hay ${esc(eur(o.sinMeta))} en Metas sin asignar a ninguna meta. Toca esos ahorros en la lista de abajo para elegir a cuál van.</p>` : ''}`;
  return `${objetivosHTML}<div class="grid" style="margin-top:16px"><section class="card"><h2>Acumulado</h2><div class="inc" style="margin:4px 0 6px">Ahorros totales<b>${esc(eur(sum(all.filter((x) => isConj(x.tipo)))))}</b></div><p class="rs">Colchón y metas desde el principio${(() => {
    const hs = r2(S.huc.reduce((t, h) => t + Math.max(0, estadoHucha(h, curMes()).saldo), 0));
    return hs ? ` · además, ${esc(eur(hs))} reservados en huchas` : '';
  })()}. </p><div class="cat">${rows.map(([n, v, c]) => `<div class="r" style="grid-template-columns:minmax(0,11em) minmax(0,1fr) max-content"><span>${esc(n)}</span><b style="width:${(v / mx) * 100}%;background:${c}"></b><em style="font-style:normal;font-weight:600;white-space:nowrap">${esc(eur(v))}</em></div>`).join('')}</div></section>
  <section class="card"><h2>Colchón y metas aportado</h2><div class="kv">${P.map((p) => `<div><span>${p}</span><em>${esc(eur(sum(all.filter((x) => isConj(x.tipo) && x.quien === p))))}</em></div>`).join('')}</div></section>
  <section class="card"><h2>Aparte, de cada uno</h2><p class="rs">Ahorro personal e inversión. No cuentan en los ahorros de casa.</p><div class="kv">${P.flatMap((p) => [[`Ahorro personal de ${p}`, 'Personal', p], [`Inversión de ${p}`, 'Inversión', p]]).map(([n, t, p]) => `<div><span>${esc(n)}</span><em>${esc(eur(sum(all.filter((x) => x.tipo === t && x.quien === p))))}</em></div>`).join('')}</div></section></div>
  <h3 class="sec">Últimos ahorros</h3><div class="list">${recent.map((x) => itemRow('aho', x)).join('') || '<p class="empty">Todavía no habéis apuntado ningún ahorro. Usa el botón Ahorro de abajo.</p>'}</div>`;
}

function renderDeu() {
  const cur = curMes(),
    R = S.gas.filter((x) => x.recurrente);
  const plazos = R.filter((x) => x.hasta).sort((a, b) => String(a.hasta).localeCompare(String(b.hasta))),
    sinfin = R.filter((x) => !x.hasta);
  const pers = plazos.filter((x) => x.deQuien !== 'Común'),
    conj = plazos.filter((x) => x.deQuien === 'Común');
  const card = (x) => {
    const ini = Calculos.periodo(x.fecha),
      n = cadaN(x),
      tot = Math.floor(mdiff(ini, Calculos.hastaPer(x)) / n) + 1,
      pag = Math.max(0, Math.min(tot, mdiff(ini, cur) < 0 ? 0 : Math.floor(mdiff(ini, cur) / n) + 1)),
      done = pag >= tot,
      pend = r2((tot - pag) * num(x.importe));
    return `<button class="card it" style="display:block;border:1px solid var(--line)" data-k="gas" data-id="${esc(x.id)}"><div class="head"><div class="who"><i class="dot" style="background:${COL[x.deQuien] || 'var(--soft)'}"></i><h2>${esc(x.concepto)}</h2></div><span class="chip">${done ? 'Terminado' : esc(x.deQuien)}</span></div>
    <div class="prog"><i style="width:${Math.min(100, (pag / tot) * 100)}%"></i></div><div class="rs">${pag} de ${tot} cuotas de ${esc(eur(x.importe))} · termina en ${esc(mShort(x.hasta))}${done ? '' : ' · quedan ' + esc(eur(pend))}</div><div style="margin-top:8px">${tag(x.categoria)}</div></button>`;
  };
  const sh = calc(S.mes).sh;
  const tot = (a, p) =>
    a
      .filter((x) => active(x, S.mes))
      .reduce((t, x) => t + (x.deQuien === p ? num(x.importe) : x.deQuien === 'Común' ? num(x.importe) * sh[p] : 0), 0);
  const hcard = (h) => {
    const e = estadoHucha(h, S.mes);
    return `<button class="card goal ${e.listo ? 'done' : ''}" data-k="huc" data-id="${esc(h.id)}"><div class="head"><div class="who"><i class="dot" style="background:${COL[h.deQuien] || 'var(--fijo)'}"></i><h2>${esc(h.nombre)}</h2></div>${e.listo ? '<span class="chip okchip">✓ Lista</span>' : `<span class="chip">${esc(h.deQuien)}</span>`}</div>
    <div class="prog"><i style="width:${e.pc}%;background:var(--fijo)"></i></div><div class="rs">Llevas ${esc(eur(e.saldo))} de ${esc(eur(e.imp))} · ${e.registrado ? 'este mes tocaba ' + esc(eur(e.cuota)) + ' y has apartado ' + esc(eur(e.aporte)) : 'aparta ' + esc(eur(e.cuota)) + ' al mes'}</div><div class="rs">${cadaTxt(h)[0].toUpperCase() + cadaTxt(h).slice(1)} · próximo pago: ${esc(mShort(e.prox))}</div></button>`;
  };
  const huchasHTML = `<h3 class="sec" style="margin-top:0">Huchas para pagos grandes</h3><p class="rs" style="margin-top:-4px">Seguro del coche, mantenimiento, IBI… La cuota se aparta sola cada mes y sale de vuestro libre. Cuando llegue el recibo, apúntalo como gasto y marca «Se paga de la hucha».</p>
  <div class="grid">${S.huc.map(hcard).join('')}<button class="card goal add" data-new="huc"><div class="head"><h2>+ Nueva hucha</h2></div><div class="rs">Un pago que llega cada cierto tiempo y queréis ir apartando poco a poco.</div></button></div>`;
  return `${huchasHTML}<h3 class="sec">Gastos que se repiten</h3><p class="rs" style="margin-top:0">Gastos que se apuntan solos cada mes. Toca uno para cambiarlo o ponerle fecha de fin.</p>
  <div class="kv" style="margin:0 0 8px">${P.map((p) => `<div><span>Recurrentes de ${p} en ${esc(mShort(S.mes))}</span><em>${esc(eur(tot(R, p)))}</em></div>`).join('')}</div>
  <h3 class="sec">Deudas personales</h3>${pers.length ? `<div class="grid">${pers.map(card).join('')}</div>` : '<p class="empty">Ninguna. Para el préstamo de la moto: + Recurrente, De quién: tu nombre, y pon hasta qué mes.</p>'}
  <h3 class="sec">Deudas conjuntas</h3>${conj.length ? `<div class="grid">${conj.map(card).join('')}</div>` : '<p class="empty">Ninguna. Para algo que pagáis entre los dos a plazos: + Recurrente, De quién: Común.</p>'}
  <h3 class="sec">Sin fecha de fin</h3><div class="list">${sinfin.map((x) => itemRow('gas', x)).join('') || '<p class="empty">Ninguno. Para Spotify, Claude, Twitch o el gimnasio: + Recurrente y marca Todos los meses.</p>'}</div>`;
}

const perMsg = () => {
  const i = Calculos.inicioPeriodo(S.mes);
  if (i.slice(8) === '01') return 'Ahora cada mes va del 1 al último día, como el calendario.';
  const t = (d) => new Date(d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  return `Ahora ${mLabel(S.mes).toLowerCase()} va del ${t(i)} al ${t(Calculos.finPeriodo(S.mes))}.`;
};
const pctMsg = () => {
  const t = r2(num(S.cfg.pcol) + num(S.cfg.pmet));
  return `Colchón y metas: el ${String(t).replace('.', ',')} % de la nómina de cada mes. Lo demás de la nómina, tras la cuenta común, es libre.`;
};
function repMsg() {
  const r = calc(S.mes);
  if (S.cfg.reparto === 'mitad') return 'Cada uno paga el 50% de lo común, cobre lo que cobre.';
  if (r.sh.modo !== 'nomina')
    return 'Cada uno pone en proporción a lo que cobra. Este mes falta apuntar alguna nómina, así que de momento va a medias.';
  return `Cada uno pone en proporción a lo que cobra. Este mes: ${P.map((p) => esc(p) + ' ' + pct(r.sh[p])).join(' · ')}.`;
}
function cuadreHTML() {
  const b = S.cfg.banco;
  if (!b || b.fecha == null) return '<p class="rs">Rellena los saldos y aquí verás si llega.</p>';
  const r = calc(S.mes),
    q = Calculos.cuadreBanco(b, r.porVencerCom);
  return `<div class="kv" style="margin-top:6px"><div><span>Dinero de la común ahora</span><em>${esc(eur(q.comun))}</em></div><div><span>Falta por pagar de la común este mes</span><em>${esc(eur(q.porPagar))}</em></div><div style="font-weight:700"><span>${q.sobra >= 0 ? 'Os sobrarán' : 'Os faltan'}</span><em class="${q.sobra < 0 ? 'over' : 'okc'}">${esc(eur(Math.abs(q.sobra)))}</em></div></div><p class="rs">Apuntado el ${esc(b.fecha)}. Cuenta + bolsillo − colchón, menos lo que aún no se ha cobrado de la común (incluye el alquiler si aún no ha llegado su día).</p>`;
}
function renderAju() {
  const c = S.cfg;
  return `<div class="grid" style="align-items:start"><section class="card"><h2>Alquiler</h2><p class="rs">Se suma solo cada mes a los fijos de cada uno, según el reparto de gastos comunes.</p>
  <label class="field"><span>Importe al mes (€)</span><input class="in" id="c-alquiler" inputmode="decimal" value="${esc(inp(c.alquiler))}"></label>
  <label class="field"><span>Día del mes en que se paga</span><input class="in" id="c-diaAlquiler" inputmode="numeric" value="${esc(inp(c.diaAlquiler || 1))}"></label>
  <label class="field"><span>Se cuenta desde</span><input class="in" id="c-desde" type="month" value="${esc(c.desde)}"></label></section>
  <section class="card"><h2>Mes de cobro</h2><p class="rs">Si cobráis el día 10, cada mes va del 10 al 9 del siguiente y se llama como el mes en que empieza. Si cobráis a primeros de mes, dejad 1. Cuando cambie el día de cobro, lo cambiáis aquí.</p>
  <label class="field"><span>Día del mes en que cobráis (1 a 28)</span><input class="in" id="c-diaCobro" inputmode="numeric" value="${esc(inp(c.diaCobro || 1))}"></label>
  <p class="rs" id="c-per">${esc(perMsg())}</p></section>
  <section class="card"><h2>Gastos comunes</h2><p class="rs">Cómo os repartís el alquiler, los gastos comunes y las deudas conjuntas.</p>
  <label class="field"><span>Comida al mes entre los dos (€, estimado)</span><input class="in" id="c-comida" inputmode="decimal" value="${esc(inp(c.comida || ''))}" placeholder="Por ejemplo, 350"></label>
  <p class="rs">Se suma a lo que tenéis que meter en la cuenta común. Sustituye a los gastos de Supermercado que apuntéis: no se cuentan dos veces.</p>
  ${seg('reparto', ['Según la nómina', 'A medias'], c.reparto === 'mitad' ? 'A medias' : 'Según la nómina')}
  <p class="rs" id="c-rep">${repMsg()}</p>
  <div class="field"><span>Ocio y salidas comunes (restaurantes, cafés…)</span>${seg('repartoOcio', ['A medias', 'Según la nómina'], c.repartoOcio === 'nomina' ? 'Según la nómina' : 'A medias')}</div></section>
  <section class="card"><h2>Cuadrar con el banco</h2><p class="rs">Pon lo que ves hoy en el banco y la app te dice si la común llega para lo que falta por pagar este mes.</p>
  <label class="field"><span>Saldo de la cuenta (€)</span><input class="in" id="b-cuenta" inputmode="decimal" value="${esc(inp((c.banco || {}).cuenta))}"></label>
  <label class="field"><span>Saldo del bolsillo donde guardáis la común (€)</span><input class="in" id="b-bolsillo" inputmode="decimal" value="${esc(inp((c.banco || {}).bolsillo))}"></label>
  <label class="field"><span>De ese bolsillo, lo que es colchón o ahorro (€)</span><input class="in" id="b-colchon" inputmode="decimal" value="${esc(inp((c.banco || {}).colchon))}"></label>
  <div id="b-res">${cuadreHTML()}</div></section>
  <section class="card"><h2>Importar movimientos del banco</h2><p class="rs">Descarga el extracto de tu banco en CSV (en Revolut: Cuenta → Extracto → Excel/CSV) y elígelo aquí. Verás los gastos, con lo que ya está apuntado sin marcar, y eliges cuáles añadir. No se envía a ningún sitio.</p><label class="btn archivo" for="imp-file">Elegir archivo CSV</label><input type="file" id="imp-file" accept=".csv,text/csv" hidden><p class="rs over" id="imp-msg"></p></section>
  <section class="card"><h2>Copia de seguridad</h2><p class="rs">Descarga todos vuestros datos en un archivo, por si pasa algo. Guárdalo en un sitio seguro: tiene vuestras cifras.</p><button class="btn" id="bajar-datos">Descargar mis datos</button></section>
  <section class="card"><h2>Tutorial</h2><p class="rs">Una guía corta de cómo funciona la app.</p><button class="btn" id="ver-tutorial">Ver el tutorial</button></section>
  <section class="card"><h2>Ahorro de cada mes</h2><p class="rs">La cuenta común se lleva lo que cuestan alquiler, fijos y comida. Del resto de la nómina de ese mes, esto va al ahorro, primero el colchón; lo demás es vuestro libre. Si un mes se cobra menos, el ahorro se recorta antes que el libre.</p><div class="two">
  <label class="field"><span>Colchón % de la nómina</span><input class="in" id="c-pcol" inputmode="decimal" value="${esc(inp(c.pcol))}"></label>
  <label class="field"><span>Metas % de la nómina</span><input class="in" id="c-pmet" inputmode="decimal" value="${esc(inp(c.pmet))}"></label></div>
  <p class="rs">El ahorro personal y la inversión salen del libre de cada uno.</p>
  <label class="field"><span>Colchón que ya teníais antes de usar la app (€)</span><input class="in" id="c-colchonInicial" inputmode="decimal" value="${esc(inp(c.colchonInicial || ''))}"></label>
  <label class="field"><span>Objetivo total del colchón (€)</span><input class="in" id="c-colchonObj" inputmode="decimal" value="${esc(inp(c.colchonObj || ''))}" placeholder="Por ejemplo, 3 meses de gastos"></label>
  <p class="rs" id="c-sum">${pctMsg()}</p><p class="err" id="c-msg"></p></section>
  <section class="card"><h2>Tu cuenta</h2><p class="rs">Has entrado como <b>${esc(S.email || '')}</b>.</p><p class="rs">Los dos veis los mismos datos al momento. Cada uno entra con su email y su contraseña.</p><div class="acts"><button class="btn" id="logout">Cerrar sesión</button></div></section></div>`;
}

function render() {
  const r = calc(S.mes);
  renderHead(r);
  const m = $('#main');
  if (m.contains(document.activeElement) && document.activeElement.matches('input')) return;
  m.innerHTML =
    S.tab === 'resumen'
      ? renderResumen(r)
      : S.tab === 'mov'
        ? renderMov(r)
        : S.tab === 'aho'
          ? renderAho()
          : S.tab === 'deu'
            ? renderDeu()
            : renderAju();
  $('#fab').innerHTML =
    S.tab === 'aju'
      ? ''
      : S.tab === 'deu'
        ? '<button class="btn pri" data-new="rec">+ Recurrente</button>'
        : '<button class="btn" data-new="ing">+ Ingreso</button><button class="btn" data-new="aho">+ Ahorro</button><button class="btn pri" data-new="gas">+ Gasto</button>';
}

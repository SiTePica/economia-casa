// Money logic: pure functions, no DOM and no Supabase.
// The browser exposes them as window.Calculos; Node tests load them with require().
// `estado` is the app state ({ing, gas, aho, met, huc, cfg}) and `P` the two names.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calculos = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const pad = (n) => String(n).padStart(2, '0');

  // Parses "1.234,56", "12,5 €", "1.000" or numbers; anything invalid is 0.
  const num = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    let t = String(v ?? '')
      .trim()
      .replace(/\s|€/g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const x = parseFloat(t);
    return isFinite(x) ? x : 0;
  };
  // True only for a written non-negative number ("40", "12,5", "1.234,56", "3 €"); num() would turn text into 0.
  const esNumero = (v) => {
    const t = String(v ?? '')
      .trim()
      .replace(/\s|€/g, '');
    return /^\d+([.,]\d+)?$/.test(t) || /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t);
  };
  const r2 = (n) => Math.round(n * 100) / 100;
  const sum = (a) => a.reduce((t, x) => t + num(x.importe), 0);
  // Monthly quotas of the huchas active in a month ({h, c} items from calc().H).
  const sumCuotas = (H) => H.reduce((t, x) => t + x.c, 0);

  // Months are "YYYY-MM" strings, so they also compare correctly as text.
  const shift = (m, d) => {
    let [y, mo] = m.split('-').map(Number);
    mo += d;
    while (mo < 1) {
      mo += 12;
      y--;
    }
    while (mo > 12) {
      mo -= 12;
      y++;
    }
    return `${y}-${pad(mo)}`;
  };
  const mdiff = (a, b) => {
    const [ya, ma] = a.split('-').map(Number),
      [yb, mb] = b.split('-').map(Number);
    return (yb - ya) * 12 + (mb - ma);
  };
  // Billing periods. With cobro on day D (D > 1) a "month" runs from day D to day D-1 of the next month and is named
  // after the month it starts in: 10 Dec to 9 Jan is "2026-12". With D = 1 (the default) it is the calendar month.
  let DIA = 1;
  const setDia = (d) => {
    const n = parseInt(d, 10);
    DIA = n >= 1 && n <= 28 ? n : 1;
  };
  const periodo = (fecha) => {
    const f = String(fecha || ''),
      m = f.slice(0, 7);
    if (m.length < 7) return '';
    return DIA > 1 && (parseInt(f.slice(8, 10), 10) || 1) < DIA ? shift(m, -1) : m;
  };
  // First day of period m, and its last day ('YYYY-MM-DD').
  const inicioPeriodo = (m) => `${m}-${pad(DIA)}`;
  const finPeriodo = (m) => {
    if (DIA === 1) {
      const [y, mo] = m.split('-').map(Number);
      return `${m}-${pad(new Date(y, mo, 0).getDate())}`;
    }
    return `${shift(m, 1)}-${pad(DIA - 1)}`;
  };
  // Position of a day of the month inside its period (0 = first day), to order and compare charge days.
  const posDia = (d) => (d >= DIA ? d - DIA : d + 31 - DIA);
  const inM = (x, m) => periodo(x.fecha) === m;
  // The last period of a recurring expense: `hasta` is the month of its last charge, which can fall in the
  // period before when the charge day is earlier than the day of cobro.
  const hastaPer = (x) => (x.hasta ? periodo(`${x.hasta}-${pad(diaCobro(x))}`) : '');

  // Recurring expenses: every `cada` months from the month of `fecha`, until `hasta` (inclusive).
  const cadaN = (x) => Math.max(1, Math.round(num(x.cada)) || 1);
  const active = (x, m) => {
    if (!x.recurrente) return inM(x, m);
    const d = periodo(x.fecha);
    return d !== '' && d <= m && (!x.hasta || m <= hastaPer(x)) && mdiff(d, m) % cadaN(x) === 0;
  };
  const proximo = (x, from) => {
    const d = periodo(x.fecha),
      n = cadaN(x);
    if (!d) return '';
    const m = d < from ? shift(d, Math.ceil(mdiff(d, from) / n) * n) : d;
    if (x.hasta && m > hastaPer(x)) return '';
    return m;
  };

  // Savings types: 'Conjunta'/'Conjunto' are old names of 'Colchón'.
  const isCol = (t) => t === 'Colchón' || t === 'Conjunta' || t === 'Conjunto';
  const isConj = (t) => isCol(t) || t === 'Metas';

  // Each person's share of common costs: by this month's salaries, or half each.
  function shares(I, c, P) {
    const half = { [P[0]]: 0.5, [P[1]]: 0.5 };
    half.modo = c.reparto === 'mitad' ? 'mitad' : 'falta';
    if (c.reparto === 'mitad') return half;
    const n = P.map((p) => sum(I.filter((x) => x.persona === p && x.tipo === 'Nómina'))),
      t = n[0] + n[1];
    if (!(n[0] > 0 && n[1] > 0)) return half;
    return { [P[0]]: n[0] / t, [P[1]]: n[1] / t, modo: 'nomina' };
  }

  // Goals: total colchón and named metas.
  function objetivos(estado) {
    // colchonInicial: what was already saved before the app started to record it.
    const colTotal = sum(estado.aho.filter((x) => isCol(x.tipo))) + num(estado.cfg.colchonInicial),
      colObj = num(estado.cfg.colchonObj);
    const metAho = estado.aho.filter((x) => x.tipo === 'Metas'),
      solo = estado.met.length === 1;
    const metas = [...estado.met]
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)))
      .map((m) => {
        const v = sum(metAho.filter((x) => x.meta === m.id || (!x.meta && solo)));
        const o = num(m.objetivo);
        return { ...m, v, o, ok: o > 0 && r2(v) >= r2(o), pc: o > 0 ? Math.min(100, (v / o) * 100) : 0 };
      });
    const sinMeta = solo ? 0 : sum(metAho.filter((x) => !x.meta || !estado.met.some((m) => m.id === x.meta)));
    return {
      colTotal,
      colObj,
      colOk: colObj > 0 && r2(colTotal) >= r2(colObj),
      colPc: colObj > 0 ? Math.min(100, (colTotal / colObj) * 100) : 0,
      metas,
      sinMeta,
    };
  }

  // Huchas: big payments (insurance, maintenance…) put aside a little every month.
  // What a hucha asks for month `m` (cuota) and what is really put aside (aporte). With nothing registered both are
  // the same steady amount: importe / months of the cycle. If some month was registered with another amount
  // (h.aportes['YYYY-MM']), what is still missing is spread over the months that remain until the payment, so a
  // month with less means more in the following ones. Past months without a registration count as put aside as planned.
  function planHucha(h, m) {
    const ini = h.inicio,
      v = h.vence,
      n = Math.max(1, num(h.cada) || 12),
      imp = num(h.importe);
    if (!ini || !v || m < ini) return { cuota: 0, aporte: 0 };
    let cs = ini,
      len = Math.max(1, mdiff(ini, v));
    if (m >= v) {
      cs = shift(v, Math.floor(mdiff(v, m) / n) * n);
      len = n;
    }
    const ap = h.aportes || {};
    if (!Object.keys(ap).length) return { cuota: imp / len, aporte: imp / len };
    let saved = 0,
      mm = cs;
    for (let i = 0; i < len; i++) {
      const c = Math.max(0, (imp - saved) / (len - i));
      const real = ap[mm] != null && ap[mm] !== '' ? num(ap[mm]) : null;
      if (mm === m) return { cuota: c, aporte: real != null ? real : c, registrado: real != null };
      saved += real != null ? real : c;
      mm = shift(mm, 1);
    }
    return { cuota: 0, aporte: 0 };
  }
  const cuotaHucha = (h, m) => planHucha(h, m).cuota;
  const aporteHucha = (h, m) => planHucha(h, m).aporte;
  function estadoHucha(estado, h, m) {
    const n = Math.max(1, num(h.cada) || 12);
    let ap = 0,
      mm = h.inicio;
    if (h.inicio)
      for (let i = 0; i < 600 && mm <= m; i++) {
        ap += aporteHucha(h, mm);
        mm = shift(mm, 1);
      }
    const pagado = sum(estado.gas.filter((x) => x.hucha === h.id && periodo(x.fecha) <= m));
    let prox = h.vence || '';
    while (prox && prox < m) prox = shift(prox, n);
    const saldo = r2(ap - pagado),
      imp = num(h.importe);
    return {
      saldo,
      prox,
      cuota: r2(cuotaHucha(h, m < h.inicio ? h.inicio : m)),
      aporte: r2(aporteHucha(h, m < h.inicio ? h.inicio : m)),
      registrado: !!planHucha(h, m < h.inicio ? h.inicio : m).registrado,
      imp,
      pc: imp > 0 ? Math.max(0, Math.min(100, (saldo / imp) * 100)) : 0,
      listo: imp > 0 && saldo >= imp - 0.005,
    };
  }

  // A new expense that looks like one already saved: same name and same amount in the same month.
  // Returns that expense (or null) so the form can ask before saving it twice. `idEditado` is skipped.
  const limpio = (t) =>
    String(t ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  function duplicado(gastos, nuevo, idEditado) {
    const mes = periodo(nuevo.fecha);
    if (!mes || !limpio(nuevo.concepto)) return null;
    return (
      gastos.find(
        (x) =>
          x.id !== idEditado &&
          limpio(x.concepto) === limpio(nuevo.concepto) &&
          r2(num(x.importe)) === r2(num(nuevo.importe)) &&
          active(x, mes),
      ) || null
    );
  }

  // When a goal will be reached at the current pace: what was put in so far, divided by the months since
  // the first contribution (this month included). `aportes` are {fecha, importe}; `faltan` is what is left.
  function estimar(aportes, faltan, mesHoy) {
    if (!(faltan > 0)) return null;
    const con = aportes.filter((x) => num(x.importe) > 0 && String(x.fecha || '').length >= 7);
    if (!con.length) return null;
    const primero = con.map((x) => String(x.fecha).slice(0, 7)).sort()[0],
      meses = Math.max(1, mdiff(primero, mesHoy) + 1),
      porMes = sum(con) / meses;
    if (!(porMes > 0)) return null;
    const n = Math.ceil(faltan / porMes - 1e-9);
    if (n > 1200) return null;
    return { porMes: r2(porMes), meses: n, mes: shift(mesHoy, n), base: meses };
  }

  // Payments that come up in month `m`: the rent, every recurring expense and the huchas that fall due.
  // Sorted by day of the month, with the running total of what the common account has to pay.
  // Day of the month an expense is charged: a recurring one can have its own (x.dia); otherwise the day of its date.
  const diaCobro = (x) => {
    const d = x.recurrente ? parseInt(x.dia, 10) : NaN;
    return Math.min(31, Math.max(1, d || parseInt(String(x.fecha).slice(8, 10), 10) || 1));
  };
  function proximosPagos(estado, m) {
    setDia(estado.cfg.diaCobro);
    const c = estado.cfg,
      out = [],
      rent = m >= c.desde ? num(c.alquiler) : 0;
    if (rent) out.push({ dia: Math.min(31, Math.max(1, parseInt(c.diaAlquiler, 10) || 1)), nombre: 'Alquiler', importe: rent, quien: 'Común' });
    for (const x of estado.gas) {
      if (!x.recurrente || x.hucha || !active(x, m)) continue;
      out.push({
        dia: diaCobro(x),
        nombre: x.concepto || x.categoria || 'Pago',
        importe: num(x.importe),
        quien: x.deQuien,
      });
    }
    for (const h of estado.huc) {
      const e = estadoHucha(estado, h, m);
      if (e.prox === m && num(h.importe) > 0)
        out.push({ dia: 0, nombre: h.nombre + ' (hucha)', importe: num(h.importe), quien: h.deQuien });
    }
    for (const o of out) o.pos = o.dia ? posDia(o.dia) : 99;
    out.sort((a, b) => a.pos - b.pos || b.importe - a.importe);
    let acum = 0;
    for (const o of out) {
      if (o.quien === 'Común') acum += o.importe;
      o.acumComun = r2(acum);
    }
    return out;
  }

  // The month `m` for both people: where each salary goes and the household totals.
  // Income of a billing period. A recurring income (a salary that repeats) counts in every period from the one of its
  // date until `hasta` (the month of its last payment, if set); each period gets its own copy dated on its charge day.
  function ingresosMes(estado, m) {
    const out = [];
    for (const x of estado.ing) {
      if (!x.recurrente) {
        if (inM(x, m)) out.push(x);
        continue;
      }
      const d = periodo(x.fecha);
      if (d === '' || d > m) continue;
      if (x.hasta && m > periodo(`${x.hasta}-${pad(diaCobro(x))}`)) continue;
      if (d === m) {
        out.push(x);
        continue;
      }
      const ini = inicioPeriodo(m),
        dia = diaCobro(x),
        base = new Date(`${ini}T12:00`);
      // the charge day inside the period: on or after its start, else in the next calendar month
      let f = new Date(base.getFullYear(), base.getMonth(), dia, 12);
      if (f < base) f = new Date(base.getFullYear(), base.getMonth() + 1, dia, 12);
      out.push({ ...x, fecha: `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}` });
    }
    return out;
  }
  // Reconciliation with the bank: the common money really there (account + pocket, without the part that is the
  // colchón) against what the common account still has to pay this month.
  function cuadreBanco(b, porVencerCom) {
    const comun = r2(num(b && b.cuenta) + num(b && b.bolsillo) - num(b && b.colchon));
    return { comun, porPagar: r2(porVencerCom), sobra: r2(comun - porVencerCom) };
  }
  // Everything the household has saved, in one plain object (for the "Descargar mis datos" backup).
  function copiaSeguridad(S, fecha) {
    return {
      app: 'Economía de casa',
      version: 1,
      fecha,
      config: S.cfg,
      ingresos: S.ing,
      gastos: S.gas,
      ahorros: S.aho,
      deudas: S.deu,
      metas: S.met,
      huchas: S.huc,
      pagos: S.pag,
    };
  }
  // `hoy` ('YYYY-MM-DD', optional): in the current month, expenses whose day has not arrived yet are not counted.
  function calc(estado, P, m, hoy) {
    setDia(estado.cfg.diaCobro);
    const c = estado.cfg,
      rent = m >= c.desde ? num(c.alquiler) : 0;
    let r_porVencer = 0;
    // In the current period, something dated or charged after today is not counted yet.
    const venc = (x) =>
      !hoy ||
      m !== periodo(hoy) ||
      (x.recurrente
        ? posDia(diaCobro(x)) <= posDia(parseInt(hoy.slice(8, 10), 10))
        : String(x.fecha || '') <= hoy);
    const G = estado.gas.filter((x) => active(x, m) && !x.hucha && venc(x));
    r_porVencer = sum(estado.gas.filter((x) => active(x, m) && !x.hucha && !venc(x)));
    // The rent counts as pending until its day arrives, like any other payment of the period.
    const rentPend = !!(rent && hoy && m === periodo(hoy) && posDia(parseInt(c.diaAlquiler, 10) || 1) > posDia(parseInt(hoy.slice(8, 10), 10)));
    if (rentPend) r_porVencer += rent;
    const porVencerCom = r2(sum(estado.gas.filter((x) => active(x, m) && !x.hucha && !venc(x) && x.deQuien === 'Común')) + (rentPend ? rent : 0));
    const I = ingresosMes(estado, m);
    // Savings are a record of the month they were put aside in (the form asks for «Mes»), not of the billing period.
    const A = estado.aho.filter((x) => String(x.fecha || '').slice(0, 7) === m);
    // Huchas are optional: in the current (or a future) month, what has not been noted as put aside yet is only a
    // suggestion and is not taken off what is left to spend. Past months count as planned.
    const opc = (h) => !!hoy && m >= periodo(hoy) && !planHucha(h, m).registrado;
    const H = estado.huc.map((h) => ({ h, c: aporteHucha(h, m), opc: opc(h) })).filter((x) => x.c > 0);
    const extra = sum(I.filter((x) => x.persona === 'Extra'));
    const sh = shares(I, c, P);
    const r = { rent, G, I, A, H, p: {}, sh, porVencer: r2(r_porVencer), porVencerCom };
    // What each one has to put into the common account: rent + common fixed costs + common debts + the
    // estimated food budget. Recurring items count as a steady monthly amount (importe / cada), so a bill
    // that comes every 2 months does not make the transfer jump. The food estimate replaces the real
    // "Supermercado" expenses (they are not added on top of it).
    const comidaEst = Math.max(0, num(c.comida));
    r.comida = comidaEst;
    // What has really been spent on groceries (common Supermercado expenses) against that estimate.
    r.comidaReal = r2(sum(G.filter((x) => x.categoria === 'Supermercado' && x.deQuien === 'Común')));
    const aporte = (x) => {
      if (x.hucha || (comidaEst > 0 && x.categoria === 'Supermercado')) return 0;
      if (!x.recurrente) return inM(x, m) ? num(x.importe) : 0;
      const d = periodo(x.fecha);
      return d !== '' && d <= m && (!x.hasta || m <= hastaPer(x)) ? num(x.importe) / cadaN(x) : 0;
    };
    for (const p of P) {
      // Common leisure (restaurants, outings) is split 50/50 unless the household chose to split it by salary too.
      const shx = (x) => (x.tipo === 'Ocio' && c.repartoOcio !== 'nomina' ? 0.5 : sh[p]);
      const part = (x) => (x.deQuien === p ? num(x.importe) : x.deQuien === 'Común' ? num(x.importe) * shx(x) : 0);
      const by = (t) => G.filter((x) => x.tipo === t && x.categoria !== 'Deudas').reduce((s, x) => s + part(x), 0);
      const nom = sum(I.filter((x) => x.persona === p && x.tipo === 'Nómina'));
      const otros = sum(I.filter((x) => x.persona === p && x.tipo !== 'Nómina')) + extra / 2;
      const ing = nom + otros;
      const hucC = H.filter((x) => x.h.deQuien === 'Común').reduce((t, x) => t + x.c * sh[p], 0);
      const hucP = H.filter((x) => x.h.deQuien === p).reduce((t, x) => t + x.c, 0);
      const hucOpc = r2(H.filter((x) => x.opc && (x.h.deQuien === p || x.h.deQuien === 'Común')).reduce((t, x) => t + (x.h.deQuien === 'Común' ? x.c * sh[p] : x.c), 0));
      const alq = rent * sh[p],
        fijo = alq + by('Fijo'),
        pers = by('Personal'),
        ocio = by('Ocio');
      const mine = (pred) => sum(A.filter((x) => x.quien === p && pred(x.tipo)));
      const ahCol = mine(isCol),
        ahMet = mine((t) => t === 'Metas'),
        ahI = mine((t) => t === 'Inversión'),
        ahP = mine((t) => t === 'Personal');
      const deuP = G.filter((x) => x.categoria === 'Deudas' && x.deQuien === p).reduce((t, x) => t + num(x.importe), 0);
      const deuC = G.filter((x) => x.categoria === 'Deudas' && x.deQuien === 'Común').reduce(
        (t, x) => t + num(x.importe) * sh[p],
        0,
      );
      // What has really left the common account so far: every common expense already charged (whatever its type)
      // plus the rent once its day has arrived, each one's share.
      const gastadoCom = r2(G.filter((x) => x.deQuien === 'Común').reduce((t, x) => t + num(x.importe) * shx(x), 0) + (rentPend ? 0 : rent * sh[p]));
      const libre = pers + ocio + ahP + ahI + deuP + hucP + hucC;
      const aPart = (x) => (x.deQuien === p ? aporte(x) : x.deQuien === 'Común' ? aporte(x) * sh[p] : 0);
      // What goes into the common account is only what the common account pays; a fixed bill that someone pays
      // from their own money (e.g. their internet) is a commitment of their libre instead (fijoP).
      const aFijos = estado.gas
        .filter((x) => x.tipo === 'Fijo' && x.categoria !== 'Deudas' && x.deQuien === 'Común')
        .reduce((t, x) => t + aPart(x), 0);
      const fijoP = r2(
        estado.gas
          .filter((x) => x.tipo === 'Fijo' && x.categoria !== 'Deudas' && x.deQuien === p)
          .reduce((t, x) => t + aporte(x), 0),
      );
      const aDeu = estado.gas
        .filter((x) => x.categoria === 'Deudas' && x.deQuien === 'Común')
        .reduce((t, x) => t + aporte(x) * sh[p], 0);
      const aComida = comidaEst * sh[p];
      const meter = r2(alq + aFijos + aDeu + aComida);
      // What the person has really put into the common account this month, if they noted it (S.pag['YYYY-MM_Name'].comun);
      // otherwise the estimate (meter) is used. The split follows the salary of the month: the common account takes
      // what it really needs, then colchón and metas get their % of the nómina (colchón first) out of what is left,
      // and the rest of the nómina is the libre. If the month is short, the saving shrinks first, then the libre.
      const reg = estado.pag && estado.pag[m + '_' + p],
        metido = reg && Number.isFinite(num(reg.comun)) && reg.comun !== '' && reg.comun != null ? r2(num(reg.comun)) : null,
        base = metido != null ? metido : meter,
        colPlan = r2((nom * num(c.pcol)) / 100),
        metPlan = r2((nom * num(c.pmet)) / 100),
        quedaTras = Math.max(0, r2(nom - base)),
        colObj = r2(Math.min(colPlan, quedaTras)),
        metObj = r2(Math.min(metPlan, quedaTras - colObj)),
        recCol = r2(colPlan - colObj),
        recMet = r2(metPlan - metObj),
        recLib = Math.max(0, r2(base - nom)),
        exceso = r2(recCol + recMet + recLib),
        libPres = r2(nom - base - colObj - metObj + otros);
      // The libre first pays what is already committed from it (personal debts, personal saving, investment, huchas);
      // what is left is for spending (personal + ocio).
      const compro = r2(ahP + ahI + deuP + fijoP + hucP + hucC - hucOpc),
        gasto = r2(pers + ocio),
        paraGastar = r2(libPres - compro),
        // Own payments of this period that have not been charged yet (their day has not arrived): the money is
        // already spoken for, so it is taken off what is left to spend.
        pend = r2(sum(estado.gas.filter((x) => active(x, m) && !x.hucha && !venc(x) && x.deQuien === p && (x.categoria === 'Deudas' || x.tipo === 'Personal' || x.tipo === 'Ocio')))),
        quedaAntes = r2(paraGastar - gasto),
        queda = r2(quedaAntes - pend);
      const quedaSiApartas = r2(queda - hucOpc);
      // Planning view ("do we cover the fixed costs?"): income minus what is fixed for the month (the common account's
      // share, own fixed bills and debts, huchas). What is left could go to the colchón, once what was already spent on
      // day-to-day things and put aside is taken off.
      const deudasPropias = r2(
        estado.gas.filter((x) => x.categoria === 'Deudas' && x.deQuien === p).reduce((t, x) => t + aporte(x), 0),
      );
      const pendVar = r2(
        sum(estado.gas.filter((x) => active(x, m) && !x.hucha && !venc(x) && x.deQuien === p && x.categoria !== 'Deudas' && (x.tipo === 'Personal' || x.tipo === 'Ocio'))),
      );
      const planFijos = r2(meter + fijoP + deudasPropias + hucP + hucC),
        sobraFijos = r2(ing - planFijos),
        yaHecho = r2(gasto + ahP + ahI + pendVar),
        // what could go to the colchón this month in total, what is already there, and what can still be added
        capColchon = r2(sobraFijos - yaHecho),
        yaColchon = r2(ahCol + ahMet),
        seguro = r2(capColchon - yaColchon);
      const sobraRaw = ing - fijo - deuP - deuC - pers - ocio - ahCol - ahMet - ahP - ahI - hucP - hucC,
        sobra = r2(sobraRaw);
      let est = 'Bien',
        bad = false;
      if (!nom) est = 'Falta la nómina';
      else if (base > nom) {
        est = 'La común pide más que tu nómina';
        bad = true;
      } else if (quedaAntes < 0) {
        est = 'Te has pasado de lo que tenías para gastar';
        bad = true;
      } else if (queda < 0) {
        est = 'Con lo que falta por pagar no llega';
        bad = true;
      } else if (r2(ahCol) < colObj) {
        est = 'Falta para el colchón';
        bad = true;
      } else if (r2(ahMet) < metObj) {
        est = 'Falta para metas';
        bad = true;
      }
      r.p[p] = {
        ing,
        nom,
        otros,
        alq,
        hucC,
        hucP,
        fijo,
        meter,
        metido,
        base,
        exceso,
        recMet,
        recCol,
        recLib,
        colObj,
        metObj,
        libPres,
        compro,
        gasto,
        paraGastar,
        pend,
        quedaAntes,
        queda,
        aFijos: r2(aFijos),
        aDeu: r2(aDeu),
        aComida: r2(aComida),
        pers,
        ocio,
        ahCol,
        ahMet,
        ahP,
        ahI,
        libre,
        sobra,
        sobraRaw,
        est,
        bad,
        deuP,
        deuC,
        gastadoCom,
        fijoP,
        ingTot: r2(ing),
        planFijos,
        sobraFijos,
        yaHecho,
        capColchon,
        yaColchon,
        seguro,
        hucOpc,
        quedaSiApartas,
      };
    }
    // Who advanced money for common costs (kept for older data with pagadoPor set to a person).
    const adL = G.filter((x) => x.deQuien === 'Común' && x.pagadoPor === P[0]).reduce(
      (s, x) => s + num(x.importe) * sh[P[1]],
      0,
    );
    const adE = G.filter((x) => x.deQuien === 'Común' && x.pagadoPor === P[1]).reduce(
      (s, x) => s + num(x.importe) * sh[P[0]],
      0,
    );
    r.diff = r2(adL - adE);
    r.deuComun = G.filter((x) => x.categoria === 'Deudas' && x.deQuien === 'Común').reduce(
      (t, x) => t + num(x.importe),
      0,
    );
    {
      const t = (k) => r2(P.reduce((a, p) => a + r.p[p][k], 0)),
        ob = objetivos(estado),
        seg = t('seguro');
      r.llegamos = {
        entra: t('ingTot'),
        fijos: t('planFijos'),
        sobra: t('sobraFijos'),
        yaHecho: t('yaHecho'),
        cap: t('capColchon'),
        yaColchon: t('yaColchon'),
        seguro: seg,
        colTotal: r2(ob.colTotal),
        colObj: ob.colObj,
        meses: t('capColchon') > 0 && ob.colObj > ob.colTotal ? Math.ceil((ob.colObj - ob.colTotal) / t('capColchon')) : null,
      };
    }
    r.entra = sum(I);
    r.sale = sum(G) + rent + sumCuotas(H);
    r.ahorro = sum(A);
    r.colchon = sum(A.filter((x) => isCol(x.tipo)));
    r.metas = sum(A.filter((x) => x.tipo === 'Metas'));
    const yr = m.slice(0, 4);
    r.anyo = yr;
    r.anual = sum(
      estado.aho.filter(
        (x) => isConj(x.tipo) && String(x.fecha).slice(0, 4) === yr && String(x.fecha).slice(0, 7) <= m,
      ),
    );
    return r;
  }

  return {
    pad,
    num,
    esNumero,
    r2,
    sum,
    sumCuotas,
    shift,
    mdiff,
    inM,
    cadaN,
    active,
    proximo,
    isCol,
    isConj,
    shares,
    objetivos,
    cuotaHucha,
    aporteHucha,
    diaCobro,
    hastaPer,
    ingresosMes,
    cuadreBanco,
    copiaSeguridad,
    setDia,
    periodo,
    inicioPeriodo,
    finPeriodo,
    posDia,
    estadoHucha,
    duplicado,
    proximosPagos,
    estimar,
    calc,
  };
});

// Tests of the money logic (js/calculos.js). Run: npm test  (or: node --test tests/)
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calculos.js');

const P = ['Ana', 'Pablo'];
const near = (actual, expected) => assert.equal(C.r2(actual), expected);

const cfgBase = { alquiler: 1000, desde: '2026-01', reparto: 'nomina', pf: 50, pcol: 10, pmet: 10, pli: 30 };
const estado = (over = {}) => ({ ing: [], gas: [], aho: [], met: [], huc: [], cfg: { ...cfgBase }, ...over });

test('num reads Spanish amounts', () => {
  assert.equal(C.num('1.234,56'), 1234.56);
  assert.equal(C.num('12,5 €'), 12.5);
  assert.equal(C.num('1.000'), 1000);
  assert.equal(C.num(3), 3);
  assert.equal(C.num('abc'), 0);
  assert.equal(C.num(''), 0);
  assert.equal(C.num(Infinity), 0);
});

test('esNumero accepts amounts and percentages, rejects text', () => {
  for (const ok of ['40', '12,5', '12.5', '1.234,56', '1.000', '3 €', ' 7 ', '0'])
    assert.equal(C.esNumero(ok), true, ok);
  for (const bad of ['abc', '12a', '1,2,3', '-5', '', '€', '1..2']) assert.equal(C.esNumero(bad), false, bad);
});

test('sumCuotas adds the monthly quota of each hucha', () => {
  assert.equal(C.sumCuotas([]), 0);
  assert.equal(C.sumCuotas([{ c: 100 }, { c: 25.5 }]), 125.5);
});

test('months: shift and mdiff cross year boundaries', () => {
  assert.equal(C.shift('2026-01', -1), '2025-12');
  assert.equal(C.shift('2026-12', 1), '2027-01');
  assert.equal(C.shift('2026-03', 12), '2027-03');
  assert.equal(C.mdiff('2025-11', '2026-02'), 3);
});

test('active: one-off only in its month; recurring every N months until hasta', () => {
  assert.equal(C.active({ fecha: '2026-03-10' }, '2026-03'), true);
  assert.equal(C.active({ fecha: '2026-03-10' }, '2026-04'), false);
  const agua = { recurrente: true, cada: 2, fecha: '2026-01-05', hasta: '2026-05' };
  assert.equal(C.active(agua, '2025-12'), false);
  assert.equal(C.active(agua, '2026-01'), true);
  assert.equal(C.active(agua, '2026-02'), false);
  assert.equal(C.active(agua, '2026-03'), true);
  assert.equal(C.active(agua, '2026-05'), true);
  assert.equal(C.active(agua, '2026-07'), false);
  assert.equal(C.proximo(agua, '2026-02'), '2026-03');
  assert.equal(C.proximo(agua, '2026-06'), '');
});

test('shares: by salary, half when a salary is missing, or always half', () => {
  const I = [
    { persona: 'Ana', tipo: 'Nómina', importe: 3000 },
    { persona: 'Pablo', tipo: 'Nómina', importe: 1000 },
    { persona: 'Pablo', tipo: 'Otros', importe: 5000 },
  ];
  const s = C.shares(I, { reparto: 'nomina' }, P);
  assert.deepEqual([s.Ana, s.Pablo, s.modo], [0.75, 0.25, 'nomina']);
  const falta = C.shares(I.slice(0, 1), { reparto: 'nomina' }, P);
  assert.deepEqual([falta.Ana, falta.Pablo, falta.modo], [0.5, 0.5, 'falta']);
  const mitad = C.shares(I, { reparto: 'mitad' }, P);
  assert.deepEqual([mitad.Ana, mitad.Pablo, mitad.modo], [0.5, 0.5, 'mitad']);
});

const mesCompleto = () =>
  estado({
    ing: [
      { id: 'i1', persona: 'Ana', tipo: 'Nómina', importe: 3000, fecha: '2026-03-01' },
      { id: 'i2', persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-03-01' },
      { id: 'i3', persona: 'Extra', tipo: 'Otros', importe: 200, fecha: '2026-03-15' },
    ],
    gas: [
      {
        id: 'g1',
        concepto: 'Luz',
        deQuien: 'Común',
        tipo: 'Fijo',
        categoria: 'Casa',
        importe: 100,
        fecha: '2026-03-05',
      },
      {
        id: 'g2',
        concepto: 'Zara',
        deQuien: 'Ana',
        tipo: 'Personal',
        categoria: 'Ropa/Lifestyle',
        importe: 50,
        fecha: '2026-03-06',
      },
      {
        id: 'g3',
        concepto: 'Préstamo',
        deQuien: 'Común',
        tipo: 'Fijo',
        categoria: 'Deudas',
        importe: 40,
        fecha: '2026-01-01',
        recurrente: true,
        cada: 1,
        hasta: '',
      },
      {
        id: 'g4',
        concepto: 'Cena',
        deQuien: 'Pablo',
        tipo: 'Ocio',
        categoria: 'Comida',
        importe: 30,
        fecha: '2026-03-20',
      },
      {
        id: 'g5',
        concepto: 'Abril',
        deQuien: 'Común',
        tipo: 'Fijo',
        categoria: 'Casa',
        importe: 999,
        fecha: '2026-04-01',
      },
    ],
    aho: [
      { id: 'a1', quien: 'Ana', tipo: 'Colchón', importe: 300, fecha: '2026-03-01' },
      { id: 'a2', quien: 'Pablo', tipo: 'Metas', importe: 100, fecha: '2026-03-01' },
    ],
  });

test('calc: each person pays common costs by salary share', () => {
  const r = C.calc(mesCompleto(), P, '2026-03');
  const a = r.p.Ana,
    b = r.p.Pablo;
  assert.equal(r.rent, 1000);
  near(a.nom, 3000);
  near(a.otros, 100);
  near(a.ing, 3100);
  near(a.alq, 750);
  near(a.fijo, 825);
  near(a.pers, 50);
  near(a.ocio, 0);
  near(a.deuC, 30);
  near(a.deuP, 0);
  near(a.ahCol, 300);
  near(a.libre, 50);
  near(a.sobraRaw, 1895);
  assert.deepEqual([a.est, a.bad], ['Falta para metas', true]);
  near(b.alq, 250);
  near(b.fijo, 275);
  near(b.ocio, 30);
  near(b.deuC, 10);
  near(b.ahMet, 100);
  near(b.sobraRaw, 685);
  assert.deepEqual([b.est, b.bad], ['Falta para el colchón', true]);
});

test('calc: month totals, hero figure and yearly savings', () => {
  const r = C.calc(mesCompleto(), P, '2026-03');
  near(r.entra, 4200);
  near(r.sale, 1220);
  near(r.ahorro, 400);
  near(r.colchon, 300);
  near(r.metas, 100);
  near(r.anual, 400);
  near(r.deuComun, 40);
  near(r.p.Ana.sobraRaw + r.p.Pablo.sobraRaw, 4200 - 1220 - 400);
  assert.deepEqual(r.G.map((x) => x.id).sort(), ['g1', 'g2', 'g3', 'g4']);
});

test('calc: no rent before the start month; status without salary', () => {
  const s = mesCompleto();
  s.cfg.desde = '2026-04';
  assert.equal(C.calc(s, P, '2026-03').rent, 0);
  const vacio = C.calc(estado(), P, '2026-03');
  assert.equal(vacio.p.Ana.est, 'Falta la nómina');
  assert.equal(vacio.p.Ana.bad, false);
  assert.equal(vacio.sh.modo, 'falta');
});

test('calc: a common account that needs more than the salary is flagged', () => {
  const s = mesCompleto();
  s.cfg.alquiler = 4000;
  const r = C.calc(s, P, '2026-03');
  assert.deepEqual([r.p.Ana.est, r.p.Ana.bad], ['La común pide más que tu nómina', true]);
});

const seguro = {
  id: 'h1',
  nombre: 'Seguro',
  importe: 600,
  cada: '12',
  inicio: '2026-01',
  vence: '2026-07',
  deQuien: 'Común',
};

test('huchas: monthly quota until the first payment, then importe/cada', () => {
  assert.equal(C.cuotaHucha(seguro, '2025-12'), 0);
  assert.equal(C.cuotaHucha(seguro, '2026-01'), 100);
  assert.equal(C.cuotaHucha(seguro, '2026-06'), 100);
  assert.equal(C.cuotaHucha(seguro, '2026-07'), 50);
});

test('huchas: a month with less put aside raises the following ones; more lowers them', () => {
  // 600 over Jan-Jun (100 a month). In February only 50 is put aside: 550 is left for 4 months.
  const h = { ...seguro, aportes: { '2026-02': 50 } };
  near(C.cuotaHucha(h, '2026-01'), 100);
  near(C.cuotaHucha(h, '2026-02'), 100); // what it asked for
  near(C.aporteHucha(h, '2026-02'), 50); // what was put aside
  near(C.cuotaHucha(h, '2026-03'), 112.5); // (600 - 100 - 50) / 4
  near(C.cuotaHucha(h, '2026-06'), 112.5);
  near(C.estadoHucha(estado({ huc: [h] }), h, '2026-02').saldo, 150);
  // 0 in February and March: the rest piles up on the last months
  const z = { ...seguro, aportes: { '2026-02': 0, '2026-03': 0 } };
  near(C.cuotaHucha(z, '2026-04'), 166.67);
  // more than asked lowers the next ones
  near(C.cuotaHucha({ ...seguro, aportes: { '2026-01': 200 } }, '2026-02'), 80);
  // the libre counts what was really put aside
  const e = estado({ huc: [{ ...h, deQuien: 'Ana' }], ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 1000, fecha: '2026-02-01' }] });
  near(C.calc(e, P, '2026-02').p.Ana.hucP, 50);
});

test('huchas: balance, next payment and paying from the hucha', () => {
  const s = estado({ huc: [seguro] });
  assert.deepEqual(C.estadoHucha(s, seguro, '2026-03'), {
    saldo: 300,
    prox: '2026-07',
    cuota: 100,
    aporte: 100,
    registrado: false,
    imp: 600,
    pc: 50,
    listo: false,
  });
  assert.equal(C.estadoHucha(s, seguro, '2026-06').listo, true);
  s.gas.push({
    id: 'g9',
    concepto: 'Seguro',
    importe: 600,
    fecha: '2026-07-10',
    hucha: 'h1',
    deQuien: 'Común',
    tipo: 'Fijo',
    categoria: 'Vehículo',
  });
  const julio = C.estadoHucha(s, seguro, '2026-07');
  assert.deepEqual([julio.saldo, julio.prox, julio.cuota], [50, '2026-07', 50]);
  assert.equal(C.estadoHucha(s, seguro, '2026-08').prox, '2027-07');
  const r = C.calc(s, P, '2026-07');
  assert.equal(r.G.length, 0, 'a payment made from a hucha does not count again');
  near(r.p.Ana.hucC, 25);
  near(r.p.Pablo.hucC, 25);
  // 'Sale' = rent 1000 + this month's hucha quota 50 (it used to leave the quota out).
  near(r.sale, 1050);
  near(C.sumCuotas(r.H), 50);
  near(r.p.Ana.sobraRaw + r.p.Pablo.sobraRaw, r.entra - r.sale - r.ahorro);
});

test('objetivos: colchón total (including legacy types) and metas', () => {
  const s = estado({
    cfg: { ...cfgBase, colchonObj: 1000 },
    met: [{ id: 'm1', nombre: 'Japón', objetivo: 500 }],
    aho: [
      { quien: 'Ana', tipo: 'Colchón', importe: 600, fecha: '2026-01-01' },
      { quien: 'Pablo', tipo: 'Conjunta', importe: 400, fecha: '2026-02-01' },
      { quien: 'Ana', tipo: 'Metas', importe: 200, fecha: '2026-02-01' },
    ],
  });
  const o = C.objetivos(s);
  assert.deepEqual([o.colTotal, o.colObj, o.colOk, o.colPc], [1000, 1000, true, 100]);
  assert.deepEqual(
    o.metas.map((m) => [m.nombre, m.v, m.ok, m.pc]),
    [['Japón', 200, false, 40]],
  );
  assert.equal(o.sinMeta, 0);
  s.met.push({ id: 'm2', nombre: 'Coche', objetivo: 100 });
  s.aho.push({ quien: 'Pablo', tipo: 'Metas', importe: 150, fecha: '2026-03-01', meta: 'm2' });
  const o2 = C.objetivos(s);
  assert.deepEqual(
    o2.metas.map((m) => [m.nombre, m.v, m.ok]),
    [
      ['Coche', 150, true],
      ['Japón', 0, false],
    ],
  );
  assert.equal(o2.sinMeta, 200);
});

test('calc: what each one puts in the common account (rent + common fixed + debts + food estimate)', () => {
  const nom = (persona, importe) => ({ persona, tipo: 'Nómina', importe, fecha: '2026-03-01' });
  const e = estado({
    cfg: { ...cfgBase, comida: 350 },
    ing: [nom('Ana', 3000), nom('Pablo', 1000)],
    gas: [
      // water every 2 months: counts as a steady 40 a month, not 80 every other month
      { recurrente: true, cada: 2, fecha: '2026-01-10', importe: 80, deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' },
      // a common debt: counted once (not again as a fixed cost)
      { recurrente: true, fecha: '2026-01-10', importe: 40, deQuien: 'Común', tipo: 'Fijo', categoria: 'Deudas' },
      // real supermarket spend is replaced by the estimate, never stacked on top of it
      { fecha: '2026-03-05', importe: 200, deQuien: 'Común', tipo: 'Fijo', categoria: 'Supermercado' },
      // personal expense: not part of the common account
      { fecha: '2026-03-06', importe: 60, deQuien: 'Ana', tipo: 'Personal', categoria: 'Ocio' },
    ],
  });
  const r = C.calc(e, P, '2026-03');
  near(r.comida, 350);
  near(r.p.Ana.aComida, 262.5);
  near(r.p.Pablo.aComida, 87.5);
  near(r.p.Ana.aFijos, 30);
  near(r.p.Ana.aDeu, 30);
  near(r.p.Ana.meter, 1072.5); // 750 rent + 30 water + 30 debt + 262.5 food
  near(r.p.Pablo.meter, 357.5);
  // with no estimate, the real supermarket spend counts again
  const r0 = C.calc({ ...e, cfg: { ...cfgBase } }, P, '2026-03');
  near(r0.p.Pablo.meter, 250 + 10 + 10 + 50);
});

test('calc: the split follows the salary: common first, then colchón, then metas, then libre', () => {
  const nom = (persona, importe) => ({ persona, tipo: 'Nómina', importe, fecha: '2026-03-01' });
  const con = (comida, over = {}) =>
    C.calc(estado({ cfg: { ...cfgBase, comida }, ing: [nom('Ana', 1000), nom('Pablo', 1000)], ...over }), P, '2026-03').p.Ana;
  // only the rent: 500 common, 100 colchón, 100 metas, 300 libre
  const a = con(0);
  near(a.meter, 500);
  near(a.colObj, 100);
  near(a.metObj, 100);
  near(a.libPres, 300);
  // with 350 of food (175 each): common 675, 325 left -> colchón 100, metas 100, libre 125
  const b = con(350);
  near(b.meter, 675);
  near(b.libPres, 125);
  // a lot more: 800 -> 200 left: colchón 100, metas 100, libre 0
  const c2 = con(600);
  near(c2.meter, 800);
  near(c2.metObj, 100);
  near(c2.libPres, 0);
  // 900 -> 100 left: only the colchón; metas lose 100
  const d = con(800);
  near(d.meter, 900);
  near(d.colObj, 100);
  near(d.metObj, 0);
  near(d.recMet, 100);
  near(d.libPres, 0);
  // 1100 -> the common account takes more than the salary: libre goes negative
  const e = con(1200);
  near(e.meter, 1100);
  near(e.colObj, 0);
  near(e.libPres, -100);
  near(e.recLib, 100);
  for (const x of [a, b, c2, d]) near(x.meter + x.colObj + x.metObj + x.libPres, x.ing);
  // a lower salary shrinks the saving but the common amount stays the same
  const low = C.calc(estado({ cfg: { ...cfgBase, comida: 350 }, ing: [nom('Ana', 700), nom('Pablo', 1300)] }), P, '2026-03').p.Ana;
  assert.ok(low.colObj < 70 + 0.001);
});

test('calc: a registered contribution replaces the estimate; without one nothing changes', () => {
  const nom = (persona, importe) => ({ persona, tipo: 'Nómina', importe, fecha: '2026-03-01' });
  const base = { cfg: { ...cfgBase, comida: 350 }, ing: [nom('Ana', 1000), nom('Pablo', 1000)] };
  const sin = C.calc(estado(base), P, '2026-03').p.Ana;
  assert.equal(sin.metido, null);
  near(sin.base, 675);
  // she really put 550: 450 left for saving and libre -> colchón 100, metas 100, libre 250
  const con = C.calc(estado({ ...base, pag: { '2026-03_Ana': { comun: 550 } } }), P, '2026-03').p.Ana;
  near(con.metido, 550);
  near(con.base, 550);
  near(con.colObj, 100);
  near(con.metObj, 100);
  near(con.libPres, 250);
  // her partner has no record: still the estimate
  near(C.calc(estado({ ...base, pag: { '2026-03_Ana': { comun: 550 } } }), P, '2026-03').p.Pablo.base, 675);
  // another month is not affected
  assert.equal(C.calc(estado({ ...base, pag: { '2026-03_Ana': { comun: 550 } } }), P, '2026-04').p.Ana.metido, null);
  // she put 850: 150 left -> colchón 100, metas 50
  const mucho = C.calc(estado({ ...base, pag: { '2026-03_Ana': { comun: 850 } } }), P, '2026-03').p.Ana;
  near(mucho.colObj, 100);
  near(mucho.metObj, 50);
  near(mucho.recMet, 50);
  near(mucho.libPres, 0);
});

test('calc: the libre first pays what is committed (debts, personal saving, huchas); the rest is for spending', () => {
  const nom = (persona, importe) => ({ persona, tipo: 'Nómina', importe, fecha: '2026-03-01' });
  const e = estado({
    ing: [nom('Ana', 1000), nom('Pablo', 1000)],
    aho: [{ quien: 'Ana', tipo: 'Personal', importe: 40, fecha: '2026-03-05' }],
    gas: [
      { id: 'd', concepto: 'Moto', importe: 100, fecha: '2026-03-01', recurrente: true, cada: 1, deQuien: 'Ana', tipo: 'Fijo', categoria: 'Deudas' },
      { id: 'o', concepto: 'Cena', importe: 60, fecha: '2026-03-10', deQuien: 'Ana', tipo: 'Ocio', categoria: 'Comida' },
    ],
  });
  const a = C.calc(e, P, '2026-03').p.Ana;
  near(a.libPres, 300);
  near(a.compro, 140); // debt 100 + personal saving 40
  near(a.gasto, 60);
  near(a.paraGastar, 160);
  near(a.queda, 100);
  // it is the same number as the old libre minus the budget
  near(a.queda, a.libPres - a.libre);
});

test('recurring payments can have their own charge day; it decides when they count and where they sit in the month', () => {
  const g = { id: 'c', concepto: 'Cetelem', importe: 75, fecha: '2026-12-13', recurrente: true, cada: 1, deQuien: 'Común', tipo: 'Fijo', categoria: 'Deudas' };
  const e = (x) => estado({ gas: [x], cfg: { ...cfgBase, desde: '2027-01' } });
  assert.equal(C.diaCobro(g), 13);
  assert.equal(C.diaCobro({ ...g, dia: '5' }), 5);
  assert.equal(C.diaCobro({ ...g, recurrente: false, dia: 5 }), 13, 'a one-off expense keeps the day of its date');
  assert.equal(C.proximosPagos(e({ ...g, dia: 5 }), '2026-12')[0].dia, 5);
  const conAlq = estado({ cfg: { ...cfgBase, desde: '2026-01', diaAlquiler: 3 } });
  assert.equal(C.proximosPagos(conAlq, '2026-12')[0].dia, 3);
  assert.equal(C.proximosPagos(estado(), '2026-12')[0].dia, 1, 'without a day it is the 1st');
  // today is the 8th: charged on the 5th it already counts; on the 13th it does not yet
  near(C.calc(e({ ...g, dia: 5 }), P, '2026-12', '2026-12-08').porVencer, 0);
  near(C.calc(e(g), P, '2026-12', '2026-12-08').porVencer, 75);
});

test('duplicado: same name and amount in the same month is flagged; other month, name or amount is not', () => {
  const g = (o) => ({ id: 'a', concepto: 'Mercadona', importe: 134.73, fecha: '2026-12-12', ...o });
  const lista = [g({})];
  const nuevo = (o) => ({ concepto: 'mercadona ', importe: '134,73', fecha: '2026-12-20', ...o });
  assert.equal(C.duplicado(lista, nuevo({}))?.id, 'a'); // spacing, case and decimal comma do not matter
  assert.equal(C.duplicado(lista, nuevo({ fecha: '2027-01-02' })), null); // other month
  assert.equal(C.duplicado(lista, nuevo({ importe: 134.74 })), null); // other amount
  assert.equal(C.duplicado(lista, nuevo({ concepto: 'Lidl' })), null); // other name
  assert.equal(C.duplicado(lista, nuevo({}), 'a'), null); // editing the same expense is not a duplicate
  // a recurring expense already covers every month it applies to
  const rec = [g({ id: 'r', concepto: 'Spotify', importe: 11, recurrente: true, fecha: '2026-10-05' })];
  assert.equal(C.duplicado(rec, { concepto: 'Spotify', importe: 11, fecha: '2026-12-01' })?.id, 'r');
});

test('proximosPagos: rent, recurring expenses and huchas due, with the running total of the common account', () => {
  const e = estado({
    gas: [
      { recurrente: true, fecha: '2026-01-13', importe: 75, deQuien: 'Común', concepto: 'Cetelem', categoria: 'Deudas' },
      { recurrente: true, fecha: '2026-01-20', importe: 25, deQuien: 'Ana', concepto: 'Digi', categoria: 'Casa' },
      { recurrente: true, cada: 2, fecha: '2026-01-05', importe: 80, deQuien: 'Común', concepto: 'Agua', categoria: 'Casa' },
      { fecha: '2026-03-02', importe: 50, deQuien: 'Común', concepto: 'Cena', categoria: 'Comida' }, // one-off: not listed
    ],
    huc: [{ id: 'h', nombre: 'Seguro', importe: 300, inicio: '2026-01', vence: '2026-03', cada: '12', deQuien: 'Común' }],
  });
  const marzo = C.proximosPagos(e, '2026-03'); // water is every 2 months from January: March counts
  assert.deepEqual(
    marzo.map((x) => x.nombre),
    ['Alquiler', 'Agua', 'Cetelem', 'Digi', 'Seguro (hucha)'],
  );
  assert.deepEqual(marzo.map((x) => x.acumComun), [1000, 1080, 1155, 1155, 1455]);
  const abril = C.proximosPagos(e, '2026-04'); // no water in April, hucha not due
  assert.deepEqual(abril.map((x) => x.nombre), ['Alquiler', 'Cetelem', 'Digi']);
});

test('calc: comidaReal adds the common Supermercado expenses of the month', () => {
  const e = estado({
    cfg: { ...cfgBase, comida: 350 },
    gas: [
      { fecha: '2026-03-02', importe: 120, deQuien: 'Común', tipo: 'Fijo', categoria: 'Supermercado' },
      { fecha: '2026-03-09', importe: 80.5, deQuien: 'Común', tipo: 'Fijo', categoria: 'Supermercado' },
      { fecha: '2026-03-09', importe: 15, deQuien: 'Ana', tipo: 'Personal', categoria: 'Supermercado' },
      { fecha: '2026-02-09', importe: 99, deQuien: 'Común', tipo: 'Fijo', categoria: 'Supermercado' },
    ],
  });
  near(C.calc(e, P, '2026-03').comidaReal, 200.5);
});

test('calc: in the current month, expenses whose day has not come yet are not counted', () => {
  const e = estado({
    gas: [
      { fecha: '2026-03-05', importe: 100, deQuien: 'Ana', tipo: 'Personal', categoria: 'Ocio' },
      { fecha: '2026-03-20', importe: 40, deQuien: 'Ana', tipo: 'Personal', categoria: 'Ocio' }, // not due yet
      { recurrente: true, fecha: '2026-01-18', importe: 21.79, deQuien: 'Ana', tipo: 'Personal', categoria: 'Deudas' },
    ],
  });
  const a = (hoy) => C.calc(e, P, '2026-03', hoy);
  near(a('2026-03-10').sale, 1000 + 100); // rent + the 5th; the 20th and the 18th are still to come
  near(a('2026-03-10').porVencer, 40 + 21.79);
  near(a('2026-03-25').sale, 1000 + 100 + 40 + 21.79); // all of it is due by the 25th
  near(a().sale, 1000 + 100 + 40 + 21.79); // no date given: everything counts (as before)
  near(C.calc(e, P, '2026-03', '2026-04-10').sale, 1000 + 100 + 40 + 21.79); // another month: everything counts
});

test('estimar: months left at the current pace, counted from the first contribution', () => {
  const ap = [
    { fecha: '2026-01-05', importe: 100 },
    { fecha: '2026-03-05', importe: 200 },
  ];
  // 300 saved over Jan-Mar (3 months) = 100 a month; 700 left -> 7 months -> October
  assert.deepEqual(C.estimar(ap, 700, '2026-03'), { porMes: 100, meses: 7, mes: '2026-10', base: 3 });
  assert.equal(C.estimar(ap, 0, '2026-03'), null); // already reached
  assert.equal(C.estimar([], 500, '2026-03'), null); // nothing put in yet
  assert.equal(C.estimar([{ fecha: '2026-03-01', importe: 1 }], 1e9, '2026-03'), null); // more than 100 years
});

test('common account: "ya gastado" counts every common expense already charged and the rent only from its day', () => {
  const e = estado({
    cfg: { ...cfgBase, desde: '2026-12', diaAlquiler: 3 },
    ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }, { persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }],
    gas: [
      { id: 'a', concepto: 'Cena', importe: 40, fecha: '2026-12-05', deQuien: 'Común', tipo: 'Ocio', categoria: 'Comida' },
      { id: 'b', concepto: 'Luz', importe: 60, fecha: '2026-12-06', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' },
      { id: 'c', concepto: 'Mio', importe: 30, fecha: '2026-12-06', deQuien: 'Ana', tipo: 'Personal', categoria: 'Ocio' },
    ],
  });
  near(C.calc(e, P, '2026-12', '2026-12-02').p.Ana.gastadoCom, 0); // rent (day 3) and the rest not yet
  near(C.calc(e, P, '2026-12', '2026-12-10').p.Ana.gastadoCom, 500 + 50); // rent 1000/2 + (40+60)/2
});

test('huchas are optional: not taken off "queda" in the current month until put aside', () => {
  const e = estado({
    cfg: { ...cfgBase, desde: '2026-12' },
    ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }, { persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }],
    gas: [],
    huc: [{ id: 'h', nombre: 'Seguro', importe: 120, cada: '12', inicio: '2026-12', vence: '2026-12', deQuien: 'Ana' }],
  });
  const a = C.calc(e, P, '2026-12', '2026-12-05').p.Ana;
  near(a.hucOpc, 10); // 120 over the 12 months of the cycle
  near(a.quedaSiApartas, a.queda - 10);
  e.huc[0].aportes = { '2026-12': 40 };
  const b = C.calc(e, P, '2026-12', '2026-12-05').p.Ana;
  near(b.hucOpc, 0); // registered: it counts as put aside (40) and no longer as pending
  near(b.queda, a.queda - 40);
});

test('common leisure is split 50/50 by default, by salary if the household chooses so', () => {
  const mk = (extra) => estado({
    cfg: { ...cfgBase, desde: '2026-12', alquiler: 0, ...extra },
    ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 3000, fecha: '2026-12-01' }, { persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }],
    gas: [
      { id: 'o', concepto: 'Cena', importe: 100, fecha: '2026-12-05', deQuien: 'Común', tipo: 'Ocio', categoria: 'Comida' },
      { id: 'f', concepto: 'Luz', importe: 100, fecha: '2026-12-05', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' },
    ],
  });
  const a = C.calc(mk({}), P, '2026-12', '2026-12-10').p;
  near(a.Ana.ocio, 50); // half of the dinner
  near(a.Ana.fijo, 75); // the light follows the salary (75 %)
  near(a.Ana.gastadoCom, 125);
  const b = C.calc(mk({ repartoOcio: 'nomina' }), P, '2026-12', '2026-12-10').p;
  near(b.Ana.ocio, 75);
});

test('a recurring salary counts in every period from its date until its last month', () => {
  try {
    C.setDia(10);
    const e = estado({
      cfg: { ...cfgBase, desde: '2026-12', diaCobro: 10 },
      ing: [
        { id: 'n1', persona: 'Ana', tipo: 'Nómina', importe: 1000, fecha: '2026-12-10', recurrente: true, hasta: '2027-02' },
        { id: 'n2', persona: 'Ana', tipo: 'Nómina', importe: 1400, fecha: '2027-03-10', recurrente: true },
        { id: 'p1', persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-12-10' },
      ],
    });
    near(C.calc(e, P, '2026-12').p.Ana.nom, 1000);
    near(C.calc(e, P, '2027-02').p.Ana.nom, 1000); // still the old one
    near(C.calc(e, P, '2027-03').p.Ana.nom, 1400); // the new one takes over, the old one is over
    near(C.calc(e, P, '2027-08').p.Ana.nom, 1400);
    near(C.calc(e, P, '2027-03').p.Pablo.nom, 0); // a one-off salary does not repeat
    assert.equal(C.ingresosMes(e, '2027-01')[0].fecha, '2027-01-10');
  } finally {
    C.setDia(1);
  }
});

test('bank reconciliation: common money (account + pocket - colchón) against what is still to pay', () => {
  const q = C.cuadreBanco({ cuenta: 21.19, bolsillo: 3660.39, colchon: 2467.67 }, 1000);
  near(q.comun, 1213.91);
  near(q.sobra, 213.91);
  near(C.cuadreBanco({ cuenta: 100, bolsillo: 0, colchon: 0 }, 150).sobra, -50);
  near(C.cuadreBanco(undefined, 10).sobra, -10);
  const e = estado({ cfg: { ...cfgBase, desde: '2026-12', alquiler: 800, diaAlquiler: 20 }, gas: [{ id: 'g', concepto: 'Luz', importe: 50, fecha: '2026-12-25', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' }] });
  near(C.calc(e, P, '2026-12', '2026-12-10').porVencerCom, 850); // rent (day 20) + the light, nothing charged yet
  near(C.calc(e, P, '2026-12', '2026-12-22').porVencerCom, 50); // rent already charged
});

test('the backup holds every collection', () => {
  const c = C.copiaSeguridad({ cfg: { a: 1 }, ing: [1], gas: [2], aho: [3], deu: [4], met: [5], huc: [6], pag: { x: 1 } }, '2026-12-13');
  assert.deepEqual(Object.keys(c), ['app', 'version', 'fecha', 'config', 'ingresos', 'gastos', 'ahorros', 'deudas', 'metas', 'huchas', 'pagos']);
  assert.equal(c.fecha, '2026-12-13');
});

test('"do we cover the fixed costs": what is left goes to the colchón toward its goal', () => {
  const e = estado({
    cfg: { ...cfgBase, desde: '2026-12', alquiler: 800, comida: 0, colchonObj: 1000, colchonInicial: 400 },
    ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 1500, fecha: '2026-12-01' }, { persona: 'Pablo', tipo: 'Nómina', importe: 1500, fecha: '2026-12-01' }],
    gas: [{ id: 'o', concepto: 'Cena', importe: 100, fecha: '2026-12-05', deQuien: 'Común', tipo: 'Ocio', categoria: 'Comida' }],
    aho: [{ quien: 'Ana', tipo: 'Colchón', fecha: '2026-12-01', importe: 100 }],
  });
  const L = C.calc(e, P, '2026-12', '2026-12-10').llegamos;
  near(L.entra, 3000);
  near(L.fijos, 800); // only the rent is fixed
  near(L.sobra, 2200);
  near(L.yaHecho, 100); // the dinner (common leisure, half each)
  near(L.cap, 2100);
  near(L.yaColchon, 100);
  near(L.seguro, 2000);
  near(L.colTotal, 500); // 400 before the app + 100 saved now
  assert.equal(L.meses, 1); // (1000 - 500) / 2100 -> next month
  const poco = estado({ cfg: { ...cfgBase, desde: '2026-12', alquiler: 2500 }, ing: [{ persona: 'Ana', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }, { persona: 'Pablo', tipo: 'Nómina', importe: 1000, fecha: '2026-12-01' }] });
  assert.ok(C.calc(poco, P, '2026-12', '2026-12-10').llegamos.sobra < 0);
});

test('billing periods: cobro on day 10 makes a month run from the 10th to the 9th, named after the month it starts in', () => {
  try {
    C.setDia(10);
    assert.equal(C.periodo('2026-12-09'), '2026-11');
    assert.equal(C.periodo('2026-12-10'), '2026-12');
    assert.equal(C.periodo('2027-01-03'), '2026-12');
    assert.equal(C.periodo('2027-01-10'), '2027-01');
    assert.equal(C.inicioPeriodo('2026-12'), '2026-12-10');
    assert.equal(C.finPeriodo('2026-12'), '2027-01-09');
    assert.equal(C.posDia(10), 0);
    assert.equal(C.posDia(3) > C.posDia(28), true, 'the 3rd comes after the 28th inside the period');
    // income, expenses and savings are filed by period
    const nom = (persona, importe, fecha) => ({ persona, tipo: 'Nómina', importe, fecha });
    const e = estado({
      cfg: { ...cfgBase, desde: '2026-12', diaCobro: 10 },
      ing: [nom('Ana', 1000, '2026-12-10'), nom('Pablo', 1000, '2026-12-10')],
      gas: [
        { id: 'a', concepto: 'Luz', importe: 80, fecha: '2026-12-07', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' },
        { id: 'b', concepto: 'Cena', importe: 40, fecha: '2026-12-20', deQuien: 'Ana', tipo: 'Ocio', categoria: 'Comida' },
        { id: 'c', concepto: 'Gym', importe: 30, fecha: '2026-12-15', recurrente: true, dia: 3, deQuien: 'Ana', tipo: 'Personal', categoria: 'Ocio' },
      ],
    });
    const r = C.calc(e, P, '2026-12');
    assert.equal(r.G.some((x) => x.id === 'a'), false, 'the 7 Dec light bill belongs to the previous period');
    assert.equal(r.G.some((x) => x.id === 'b'), true);
    near(r.p.Ana.nom, 1000);
    // today is 12 Dec: the dinner dated the 20th and the gym charged on the 3rd (of next month) are not counted yet
    const hoy = C.calc(e, P, '2026-12', '2026-12-12');
    assert.equal(hoy.G.some((x) => x.id === 'b'), false);
    near(hoy.porVencer, 70 + 1000); // plus the rent, which is paid on day 1 = after the payday
    near(hoy.p.Ana.pend, 70); // Ana's own pending payments
    near(hoy.p.Ana.queda, hoy.p.Ana.quedaAntes - 70);
    // today is 5 Jan: the gym (3rd) has been charged, the dinner too
    const ene = C.calc(e, P, '2026-12', '2027-01-05');
    near(ene.porVencer, 0);
    // a charge never changes "queda": the day before and the day of a personal Fijo charge are the same figure
    const fijoE = estado({ cfg: { ...cfgBase, desde: '2026-12', diaCobro: 10 }, ing: [nom('Ana', 1000, '2026-12-10'), nom('Pablo', 1000, '2026-12-10')],
      gas: [{ id: 'f', concepto: 'Digi', importe: 25, fecha: '2026-12-10', recurrente: true, dia: 28, deQuien: 'Ana', tipo: 'Fijo', categoria: 'Casa' }] });
    near(C.calc(fijoE, P, '2026-12', '2026-12-27').p.Ana.queda, C.calc(fijoE, P, '2026-12', '2026-12-28').p.Ana.queda);
    // payments are ordered from payday: 28th before the 3rd
    const pagos = C.proximosPagos(estado({ cfg: { ...cfgBase, diaCobro: 10, diaAlquiler: 3 }, gas: [{ id: 'g', concepto: 'Digi', importe: 25, fecha: '2026-12-15', recurrente: true, dia: 28, deQuien: 'Ana', tipo: 'Fijo', categoria: 'Casa' }] }), '2026-12');
    assert.deepEqual(pagos.map((o) => o.nombre), ['Digi', 'Alquiler']);
  } finally {
    C.setDia(1);
  }
  // with the default everything is a calendar month
  assert.equal(C.periodo('2026-12-09'), '2026-12');
  assert.equal(C.finPeriodo('2026-12'), '2026-12-31');
});

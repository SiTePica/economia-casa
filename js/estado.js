// App state, names, categories and formatting helpers.
// Classic script: shares the page's global scope with the other js/ files (see index.html for load order).

// Money logic lives in js/calculos.js (pure and tested); these wrappers pass it the app state.
const { pad, num, esNumero, r2, sum, sumCuotas, shift, mdiff, inM, cadaN, active, proximo, isCol, isConj } = Calculos;
const calc = (m) => Calculos.calc(S, P, m, today);
const objetivos = () => Calculos.objetivos(S);
const proximosPagos = (m) => Calculos.proximosPagos(S, m);
const estimar = (aportes, faltan) => Calculos.estimar(aportes, faltan, curMes());
const duplicado = (nuevo, id) => Calculos.duplicado(S.gas, nuevo, id);
const estadoHucha = (h, m) => Calculos.estadoHucha(S, h, m);

const P = ['Luis', 'Estela'];
const COL = {};
const setNames = (a, b) => {
  P[0] = a;
  P[1] = b;
  for (const k in COL) delete COL[k];
  COL[a] = 'var(--luis)';
  COL[b] = 'var(--estela)';
};
setNames(P[0], P[1]);
const yo = () => (P.includes(S.me) ? S.me : P[0]);
const CAT = {
  Comida: ['#fde8a6', '#5a4300'],
  Ocio: ['#cfe8fb', '#0b4a78'],
  Skincare: ['#fcd4d1', '#a3241b'],
  'Ropa/Lifestyle': ['#1e7a45', '#fff'],
  Casa: ['#b10f0f', '#fff'],
  Animales: ['#f5913b', '#3a1d00'],
  Vehículo: ['#3a3a3a', '#fff'],
  'Regalos/Bodas': ['#4a3818', '#fff'],
  Supermercado: ['#5b2d8c', '#fff'],
  Otros: ['#e6e6e6', '#333'],
  Viajes: ['#d5f1c8', '#1f5a12'],
  Protectoras: ['#f0479a', '#fff'],
  Deporte: ['#0b8be8', '#fff'],
  Suscripciones: ['#7a3d0c', '#fff'],
  Salud: ['#c9efe9', '#0d5a50'],
  Estudios: ['#dfe3f7', '#2b3a8a'],
  Deudas: ['#8b1d3d', '#fff'],
};
const CATS = Object.keys(CAT);
const SUG = {
  Suscripciones: ['Spotify', 'Claude', 'Twitch', 'Amazon Prime'],
  Casa: ['Luz', 'Agua', 'Internet (Digi)', 'Bazar'],
  Supermercado: ['Mercadona', 'Lidl', 'Carrefour'],
  Animales: ['Comida gatos', 'Arena', 'Veterinario'],
  Vehículo: ['Gasolina', 'Moto', 'Seguro'],
  Deporte: ['Gimnasio', 'Pádel'],
  Comida: ['Cena', 'Almuerzo trabajo', 'Comida fuera'],
  Protectoras: ['Teaming', 'Madrinas'],
  Ocio: ['Cine', 'Salida'],
  Skincare: ['Pelu'],
  'Ropa/Lifestyle': ['Zara', 'Shein'],
};
const sugs = (c) => {
  const past = S.gas
    .filter((x) => x.categoria === c && x.concepto)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .map((x) => x.concepto);
  return [...new Set([...past, ...(SUG[c] || [])])].slice(0, 8);
};
const sugHTML = (c) => {
  const l = sugs(c);
  return l.length
    ? l.map((n) => `<button type="button" class="fil" data-sug="${esc(n)}">${esc(n)}</button>`).join('')
    : '';
};
const CDEF = {
  Casa: ['Fijo', 'Común'],
  Supermercado: ['Fijo', 'Común'],
  Animales: ['Fijo', 'Común'],
  Deudas: ['Fijo'],
  Comida: ['Ocio'],
  Ocio: ['Ocio'],
  Viajes: ['Ocio'],
  'Regalos/Bodas': ['Ocio'],
  Skincare: ['Personal'],
  'Ropa/Lifestyle': ['Personal'],
  Deporte: ['Personal'],
  Vehículo: ['Personal'],
  Suscripciones: ['Personal'],
  Protectoras: ['Personal'],
  Salud: ['Personal'],
  Estudios: ['Personal'],
};
const tag = (n) => {
  const c = CAT[n] || CAT.Otros;
  return `<span class="tag" style="background:${c[0]};color:${c[1]}">${esc(n || 'Otros')}</span>`;
};
const ATIPOS = ['Colchón', 'Metas', 'Personal', 'Inversión'];
const aName = (t) =>
  isCol(t) ? 'Colchón' : t === 'Metas' ? 'Metas' : t === 'Inversión' ? 'Inversión' : 'Ahorro personal';
const TPL = [
  { n: 'Luz', d: { concepto: 'Luz', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' } },
  { n: 'Agua', d: { concepto: 'Agua', deQuien: 'Común', tipo: 'Fijo', categoria: 'Casa' } },
  { n: 'Súper', d: { concepto: 'Súper', deQuien: 'Común', tipo: 'Fijo', categoria: 'Supermercado' } },
  { n: 'Comida', d: { concepto: 'Comida fuera', deQuien: 'Común', tipo: 'Ocio', categoria: 'Comida' } },
  { n: 'Gasolina', d: { concepto: 'Gasolina', tipo: 'Personal', categoria: 'Vehículo' } },
];
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
// The current billing period ('YYYY-MM'); it depends on the day of cobro chosen in Ajustes.
const curMes = () => Calculos.periodo(today);
let VIEW0 = '',
  SIDE0 = 'comun';
try {
  VIEW0 = localStorage.getItem('casa-vista') || '';
  SIDE0 = localStorage.getItem('casa-lado') || 'comun';
} catch (e) {}
const S = {
  view: VIEW0,
  side: SIDE0,
  ing: [],
  gas: [],
  aho: [],
  deu: [],
  met: [],
  huc: [],
  pag: {},
  cfg: { alquiler: 798, desde: '2026-12', pf: 50, pcol: 10, pmet: 10, pli: 30, comida: 0, diaCobro: 1 },
  cfgReady: false,
  mes: curMes(),
  tab: 'resumen',
  fil: 'Todos',
  q: '',
  db: null,
  form: null,
  confirm: false,
};
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }),
  nf2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur = (v) => {
  let n = r2(num(v));
  if (Object.is(n, -0) || n === 0) n = 0;
  return (Number.isInteger(n) ? nf0 : nf2).format(n) + ' €';
};
const inp = (v) => (v === '' || v == null ? '' : String(r2(num(v))).replace('.', ','));
const mLabel = (m) => {
  const [y, mo] = m.split('-').map(Number);
  const s = new Date(y, mo - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return s[0].toUpperCase() + s.slice(1);
};
const CADA = [
  ['1', 'Cada mes'],
  ['2', 'Cada 2 meses'],
  ['3', 'Cada 3 meses'],
  ['6', 'Cada 6 meses'],
  ['12', 'Cada año'],
];
const cadaTxt = (x) => {
  const n = cadaN(x);
  return n === 1 ? 'cada mes' : n === 12 ? 'cada año' : `cada ${n} meses`;
};
const mShort = (m) => mLabel(m).toLowerCase();

const pct = (v) => String(Math.round(v * 1000) / 10).replace('.', ',') + '%';
const comunes = (x) => x === 'Cada uno su mitad' || x === 'Cada uno su parte';
function toast(msg) {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.className = 'show';
  clearTimeout(t._h);
  t._h = setTimeout(() => {
    t.className = '';
  }, 5000);
}

// Supabase: connection, loading data, realtime and login.
// Classic script: shares the page's global scope with the other js/ files (see index.html for load order).
const conn = $('#conn');
const SB_URL = 'https://ubfcflrfkmiqdxmrydsm.supabase.co',
  SB_KEY = 'sb_publishable_APRDMo3KEuZ6FTHHLV8yoQ_DjiehNya';
const sb = window.supabase?.createClient(SB_URL, SB_KEY);
const rid = () => {
  const a = 'abcdefghijklmnopqrstuvwxyz0123456789',
    b = crypto.getRandomValues(new Uint8Array(20));
  return [...b].map((x) => a[x % 36]).join('');
};
let reloadT = null,
  channel = null;
const reload = () => {
  clearTimeout(reloadT);
  reloadT = setTimeout(loadAll, 150);
};
function makeDb() {
  const setDoc = async (col, id, data) => {
    const { error } = await sb
      .from('docs')
      .upsert({ hogar_id: S.hogarId, col, id, data }, { onConflict: 'hogar_id,col,id' });
    if (error) throw error;
    reload();
  };
  const delDoc = async (col, id) => {
    const { error } = await sb.from('docs').delete().eq('hogar_id', S.hogarId).eq('col', col).eq('id', id);
    if (error) throw error;
    reload();
  };
  return {
    collection: (col) => ({
      add: (d) => setDoc(col, rid(), d),
      doc: (id) => ({ set: (d) => setDoc(col, id, d), delete: () => delDoc(col, id) }),
    }),
    doc: (path) => {
      const [c, i] = path.split('/');
      return { set: (d) => setDoc(c, i, d) };
    },
  };
}
async function loadAll() {
  if (!S.db) return;
  // Page by page: a plain select stops at Supabase's 1000-row limit. Ordered by the primary key so pages don't overlap.
  const { data, error } = await Paginas.leerPorPaginas((desde, hasta) =>
    sb.from('docs').select('col,id,data').order('col').order('id').range(desde, hasta),
  );
  if (error) {
    conn.hidden = false;
    conn.textContent = 'No se han podido cargar los datos. Revisa la conexión.';
    return;
  }
  conn.hidden = true;
  const by = (c) => data.filter((d) => d.col === c).map((d) => ({ id: d.id, ...d.data }));
  S.ing = by('ingresos');
  S.gas = by('gastos');
  S.aho = by('ahorros');
  S.deu = by('deudas');
  S.met = by('metas');
  S.huc = by('huchas');
  S.pag = Object.fromEntries(data.filter((d) => d.col === 'pagos').map((d) => [d.id, d.data]));
  const cf = data.find((d) => d.col === 'config' && d.id === 'main'),
    base = { alquiler: 0, desde: curMes(), reparto: 'nomina', pf: 50, pcol: 10, pmet: 10, pli: 30, comida: 0, diaCobro: 1 };
  S.cfg = cf ? { ...base, ...cf.data } : base;
  Calculos.setDia(S.cfg.diaCobro);
  if (!S.mesInit) {
    S.mesInit = true;
    S.mes = curMes();
  }
  S.cfgReady = true;
  render();
  if (window.Tutorial) Tutorial.alCargar(!!cf);
}
const authErr = (m) =>
  /invalid login/i.test(m)
    ? 'Email o contraseña incorrectos.'
    : /not confirmed/i.test(m)
      ? 'Falta confirmar el email: abre el correo que te ha llegado y luego entra aquí.'
      : /already registered/i.test(m)
        ? 'Ese email ya tiene cuenta. Entra con tu contraseña.'
        : /at least 6|weak/i.test(m)
          ? 'La contraseña tiene que tener al menos 6 caracteres.'
          : /rate limit/i.test(m)
            ? 'Demasiados intentos. Espera unos minutos.'
            : 'No se ha podido: ' + m;
let mode = 'entrar';
function showAuth(kind) {
  $('#auth').hidden = false;
  const b = $('#authbox');
  if (kind === 'nomiembro') {
    b.innerHTML = `<h2 style="margin:0 0 10px">Este email no está en la casa</h2><p>Has entrado como <b>${esc(S.email)}</b>, pero no está en la lista de personas que pueden ver estos datos.</p><div class="acts"><button class="btn pri" id="logout">Cerrar sesión</button></div>`;
    return;
  }
  if (kind === 'nueva') {
    b.innerHTML = `<h2 style="margin:0 0 14px">Nueva contraseña</h2><form id="authform" data-m="nueva"><label class="field"><span>Contraseña nueva</span><input class="in" name="pass" type="password" autocomplete="new-password" required minlength="6"></label><p class="err" id="a-err"></p><button class="btn pri" type="submit" style="width:100%">Guardar contraseña</button></form>`;
    return;
  }
  const reg = mode === 'crear';
  b.innerHTML = `<h2 style="margin:0 0 14px">${reg ? 'Crear cuenta' : 'Entrar'}</h2>
  <form id="authform" data-m="${mode}">
  <label class="field"><span>Email</span><input class="in" name="email" type="email" autocomplete="email" required value="${esc(S.email || '')}"></label>
  ${mode === 'olvido' ? '' : `<label class="field"><span>Contraseña</span><input class="in" name="pass" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6"></label>`}
  <p class="err" id="a-err"></p><p class="ok" id="a-ok"></p>
  <button class="btn pri" type="submit" style="width:100%">${reg ? 'Crear cuenta' : mode === 'olvido' ? 'Enviar email para cambiarla' : 'Entrar'}</button></form>
  <p style="margin:16px 0 0">${mode === 'entrar' ? '<button class="linkbtn" data-am="crear">Es mi primera vez: crear cuenta</button><br><button class="linkbtn" data-am="olvido">He olvidado la contraseña</button>' : '<button class="linkbtn" data-am="entrar">Ya tengo cuenta: entrar</button>'}</p>`;
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-am]');
  if (t) {
    mode = t.dataset.am;
    showAuth();
  }
});
document.addEventListener(
  'submit',
  async (e) => {
    if (e.target.id !== 'authform') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const fd = Object.fromEntries(new FormData(e.target)),
      m = e.target.dataset.m,
      err = $('#a-err'),
      ok = $('#a-ok'),
      btn = e.target.querySelector('[type=submit]');
    err.textContent = '';
    if (ok) ok.textContent = '';
    btn.disabled = true;
    const back = location.href.split('#')[0].split('?')[0];
    try {
      if (m === 'entrar') {
        S.email = fd.email.trim();
        const { error } = await sb.auth.signInWithPassword({ email: S.email, password: fd.pass });
        if (error) throw error;
      } else if (m === 'crear') {
        S.email = fd.email.trim();
        const { data, error } = await sb.auth.signUp({
          email: S.email,
          password: fd.pass,
          options: { emailRedirectTo: back },
        });
        if (error) throw error;
        if (!data.session) {
          ok.textContent =
            'Cuenta creada. Te ha llegado un email para confirmarla: ábrelo y luego entra aquí con tu email y tu contraseña.';
          mode = 'entrar';
        }
      } else if (m === 'olvido') {
        const { error } = await sb.auth.resetPasswordForEmail(fd.email.trim(), { redirectTo: back });
        if (error) throw error;
        ok.textContent = 'Te hemos enviado un email con un enlace para poner una contraseña nueva.';
      } else if (m === 'nueva') {
        const { error } = await sb.auth.updateUser({ password: fd.pass });
        if (error) throw error;
        $('#auth').hidden = true;
        start();
      }
    } catch (x) {
      err.textContent = authErr(x.message || String(x));
    }
    btn.disabled = false;
  },
  true,
);
let started = false;
async function onSession(session) {
  if (!session) {
    S.db = null;
    started = false;
    S.hogarId = null;
    S.me = null;
    S.cfg = { alquiler: 798, desde: '2026-12', pf: 50, pcol: 10, pmet: 10, pli: 30, comida: 0 };
    if (channel) {
      sb.removeChannel(channel);
      channel = null;
    }
    S.ing = [];
    S.gas = [];
    S.aho = [];
    S.deu = [];
    S.met = [];
    S.huc = [];
    S.pag = {};
    render();
    showAuth();
    return;
  }
  S.email = session.user.email;
  start();
}
async function start() {
  const { data: mi } = await sb
    .from('miembros')
    .select('email,nombre,hogar_id,hogares(nombre,persona1,persona2)')
    .maybeSingle();
  if (!mi || !mi.hogares) {
    showAuth('nomiembro');
    return;
  }
  S.hogarId = mi.hogar_id;
  S.me = mi.nombre;
  setNames(mi.hogares.persona1, mi.hogares.persona2);
  $('#brand').textContent = 'Economía de casa · ' + mi.hogares.nombre;
  document.title = 'Economía de casa · ' + mi.hogares.nombre;
  if (S.view && !viewsList().some((v) => v[0] === S.view)) S.view = '';
  if (S.fil !== 'Todos' && S.fil !== 'Común' && !P.includes(S.fil)) S.fil = 'Todos';
  $('#auth').hidden = true;
  if (started) return;
  started = true;
  S.db = makeDb();
  channel = sb
    .channel('docs-cambios')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'hogar_id=eq.' + S.hogarId }, reload)
    .subscribe();
  loadAll();
}
if (!sb) {
  conn.hidden = false;
  conn.textContent = 'No se ha podido cargar la conexión con la base de datos. Revisa internet y recarga.';
} else {
  let recovering = false;
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') {
      recovering = true;
      S.email = session?.user?.email;
      setTimeout(() => showAuth('nueva'), 0);
      return;
    }
    if (recovering && ev !== 'SIGNED_OUT') return;
    if (ev === 'SIGNED_OUT') recovering = false;
    setTimeout(() => onSession(session), 0);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) reload();
  });
}

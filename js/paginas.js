// Reads every row of a query page by page. Supabase returns at most 1000 rows per request
// (the project's "max rows"), so a single select would silently drop the rest.
// The browser exposes it as window.Paginas; Node tests load it with require().
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Paginas = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // pedir(desde, hasta) must return {data, error} for rows desde..hasta (inclusive) in a stable order.
  // It keeps asking until a page comes back empty, so it also works if the server caps pages below `tam`.
  async function leerPorPaginas(pedir, tam = 1000) {
    const filas = [];
    for (;;) {
      const { data, error } = await pedir(filas.length, filas.length + tam - 1);
      if (error) return { data: null, error };
      if (!data || data.length === 0) return { data: filas, error: null };
      filas.push(...data);
    }
  }
  return { leerPorPaginas };
});

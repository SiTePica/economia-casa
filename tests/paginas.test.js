// Tests of reading every row page by page (js/paginas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { leerPorPaginas } = require('../js/paginas.js');

// Fake table: returns rows [desde..hasta], capped at `max` rows per request like Supabase's max-rows.
const tabla = (n, max = Infinity) => {
  const filas = Array.from({ length: n }, (_, i) => ({ id: i }));
  const pedidas = [];
  const pedir = async (desde, hasta) => {
    pedidas.push([desde, hasta]);
    return { data: filas.slice(desde, Math.min(hasta + 1, desde + max)), error: null };
  };
  return { pedir, pedidas };
};

test('reads more than one page (over the 1000-row limit)', async () => {
  const t = tabla(2500, 1000);
  const r = await leerPorPaginas(t.pedir, 1000);
  assert.equal(r.error, null);
  assert.equal(r.data.length, 2500);
  assert.deepEqual(r.data.map((x) => x.id).slice(998, 1002), [998, 999, 1000, 1001]);
  assert.deepEqual(t.pedidas, [
    [0, 999],
    [1000, 1999],
    [2000, 2999],
    [2500, 3499],
  ]);
});

test('still reads everything when the server returns fewer rows per page than asked', async () => {
  const t = tabla(7, 3);
  const r = await leerPorPaginas(t.pedir, 1000);
  assert.deepEqual(
    r.data.map((x) => x.id),
    [0, 1, 2, 3, 4, 5, 6],
  );
});

test('empty table', async () => {
  const t = tabla(0);
  const r = await leerPorPaginas(t.pedir, 1000);
  assert.deepEqual(r, { data: [], error: null });
});

test('an error on any page returns the error and no partial data', async () => {
  let n = 0;
  const fallo = { message: 'network' };
  const r = await leerPorPaginas(
    async (desde) => (++n === 2 ? { data: null, error: fallo } : { data: [{ id: desde }], error: null }),
    1,
  );
  assert.deepEqual(r, { data: null, error: fallo });
});

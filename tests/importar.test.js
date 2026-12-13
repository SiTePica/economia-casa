const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../js/importar.js');
const C = require('../js/calculos.js');

const REVOLUT = `Tipo,Producto,Fecha de inicio,Fecha de finalización,Descripción,Importe,Comisión,Divisa,State,Saldo
Pago con tarjeta,Actual,2026-12-10 13:42:10,2026-12-11 11:29:15,Mercadona,-13.16,0.00,EUR,COMPLETADO,14.32
Transferir,Actual,2026-12-11 10:03:19,2026-12-11 10:03:20,Transferencia de LUIS,635.00,0.00,EUR,COMPLETADO,664.48
Intereses,Depósito,2026-12-11 02:18:31,2026-12-11 02:18:31,"Interés neto pagado a Colchon, del Dec 11",0.07,0.01,EUR,COMPLETADO,2467.73
Pago con tarjeta,Actual,2026-12-12 17:36:47,2026-12-13 11:19:18,"Gofres, Frandes",-4.70,0.00,EUR,COMPLETADO,187.99
Pago con tarjeta,Actual,2026-12-12 17:36:47,2026-12-13 11:19:18,Devuelto,-8.00,0.00,EUR,REVERTIDO,187.99
`;

test('Revolut export: keeps only completed card payments of the current account', () => {
  const r = I.leerMovimientos(REVOLUT);
  assert.deepEqual(r.gastos.map((g) => [g.fecha, g.concepto, g.importe]), [['2026-12-10', 'Mercadona', 13.16], ['2026-12-12', 'Gofres, Frandes', 4.7]]);
  assert.equal(r.ignorados, 3);
});
test('generic CSV with ";" and Spanish numbers', () => {
  const r = I.leerMovimientos('Fecha;Concepto;Importe\n09/12/2026;Netflix;-12,99\n10/12/2026;Nómina;1.113,70\n');
  assert.deepEqual(r.gastos, [{ fecha: '2026-12-09', concepto: 'Netflix', importe: 12.99 }]);
});
test('unknown file gives an error, not a crash', () => {
  assert.ok(I.leerMovimientos('hola\nmundo').error);
  assert.ok(I.leerMovimientos('').error);
});
test('guesses type and category, and spots what is already noted', () => {
  assert.equal(I.adivinar('Mercadona').categoria, 'Supermercado');
  assert.equal(I.adivinar('Gofres Frandes').tipo, 'Ocio');
  assert.equal(I.adivinar('XYZ').categoria, 'Otros');
  const gas = [
    { importe: 13.16, fecha: '2026-12-11' },
    { importe: 74.84, fecha: '2026-12-13', recurrente: true, dia: 5 },
  ];
  C.setDia(10);
  try {
    assert.equal(I.yaApuntado({ fecha: '2026-12-10', importe: 13.16 }, gas, C), true); // one day apart
    assert.equal(I.yaApuntado({ fecha: '2026-12-20', importe: 13.16 }, gas, C), false);
    assert.equal(I.yaApuntado({ fecha: '2026-12-15', importe: 74.84 }, gas, C), true); // recurring, same period
    assert.equal(I.yaApuntado({ fecha: '2026-12-09', importe: 74.84 }, gas, C), false); // previous period
  } finally {
    C.setDia(1);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/tutorial.js');

test('the tutorial only opens for an empty household that has not seen it', () => {
  assert.equal(T.debeMostrar({ cfgExiste: false, vacio: true, visto: false }), true);
  assert.equal(T.debeMostrar({ cfgExiste: true, vacio: true, visto: false }), false);
  assert.equal(T.debeMostrar({ cfgExiste: false, vacio: false, visto: false }), false);
  assert.equal(T.debeMostrar({ cfgExiste: false, vacio: true, visto: true }), false);
});
test('setup form: validates numbers and days, accepts commas and empties', () => {
  assert.deepEqual(T.leerConfig({ alquiler: '798,50', diaAlquiler: '3', diaCobro: '10', comida: '' }).vals, { alquiler: 798.5, diaAlquiler: 3, diaCobro: 10, comida: 0 });
  assert.deepEqual(T.leerConfig({ alquiler: '', diaAlquiler: '', diaCobro: '', comida: '' }).vals, { alquiler: 0, diaAlquiler: 1, diaCobro: 1, comida: 0 });
  assert.ok(T.leerConfig({ alquiler: 'abc', diaAlquiler: '1', diaCobro: '1', comida: '' }).error);
  assert.ok(T.leerConfig({ alquiler: '1', diaAlquiler: '1', diaCobro: '29', comida: '' }).error);
  assert.ok(T.leerConfig({ alquiler: '1', diaAlquiler: '32', diaCobro: '1', comida: '' }).error);
  assert.ok(T.leerConfig({ alquiler: '-5', diaAlquiler: '1', diaCobro: '1', comida: '' }).error);
});

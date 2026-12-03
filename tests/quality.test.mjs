import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUALITY, QUALITY_IDS, qualityOf, isHigh } from '../public/js/shared/quality.js';

test('vecchie impostazioni', () => {
    assert.equal(qualityOf('alta', false), 'splendida');
    assert.equal(qualityOf('bassa', false), 'telefono');
    assert.equal(qualityOf('ultra', true), 'ultra');
});
test('predefinito', () => {
    assert.equal(qualityOf(undefined, true), 'telefono');
    assert.equal(qualityOf(undefined, false), 'splendida');
    assert.equal(qualityOf('boh', false), 'splendida');
});
test('budget crescenti', () => {
    const r = QUALITY_IDS.map(k => QUALITY[k].texRes);
    for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1]);
});
test('il telefono non scarica il Molo HD', () => {
    assert.equal(QUALITY.telefono.moloHD, false);
    assert.equal(QUALITY.splendida.moloHD, true);
});
test('isHigh', () => {
    assert.deepEqual(QUALITY_IDS.map(isHigh), [false, false, true, true]);
});

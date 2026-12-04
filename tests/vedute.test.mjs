import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEDUTE, vistaFromUrl } from '../public/js/shared/vedute.js';

test('vista dall\'indirizzo', () => {
    assert.equal(vistaFromUrl('?vista=molo2'), 'molo2');
    assert.equal(vistaFromUrl('?p=7&vista=molo1&ora=10'), 'molo1');
    assert.equal(vistaFromUrl('?vista=x'), null);
    assert.equal(vistaFromUrl(''), null);
});
test('le vedute guardano il Molo', () => {
    for (const id of ['molo1', 'molo2', 'molo3']) {
        const V = VEDUTE[id];
        assert.ok(V.pos[2] >= 78 && V.pos[2] <= 104, id);
        assert.equal(V.look.length, 3);
    }
});
test('le vedute guardano la piazza', () => {
    const SHOP = { forgia: { x: -21, z: 10, ry: Math.PI / 2 }, sartoria: { x: 21, z: 10, ry: -Math.PI / 2 } };
    const local = (S, x, z) => { const c = Math.cos(S.ry), s = Math.sin(S.ry), dx = x - S.x, dz = z - S.z; return [dx * c - dz * s, dx * s + dz * c]; };
    for (const id of ['piazza1', 'piazza2', 'forgia_fuori', 'sartoria_fuori']) {
        const V = VEDUTE[id];
        assert.ok(V, id);
        assert.ok(Math.hypot(V.pos[0], V.pos[2] - 14) < 35, id);
        assert.equal(V.inside, undefined, id);
    }
    for (const [id, shop] of [['forgia_dentro', 'forgia'], ['sartoria_dentro', 'sartoria']]) {
        const V = VEDUTE[id];
        assert.ok(V, id);
        assert.equal(V.inside, shop);
        const [lx, lz] = local(SHOP[shop], V.pos[0], V.pos[2]);
        assert.ok(Math.abs(lx) < 3.7 && Math.abs(lz) < 3.2, `${id} dentro la bottega (${lx.toFixed(2)}, ${lz.toFixed(2)})`);
    }
});

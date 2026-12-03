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

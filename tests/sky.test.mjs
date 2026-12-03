import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skyParams } from '../public/js/shared/cielo.js';

const S = (o) => ({ day: 1, cloud: 0, hour: 12, fogD: 0.0029, rain: 0, ...o });
test('di giorno col sereno niente viola', () => {
    assert.equal(skyParams(S({})).violet, 0);
});
test('al tramonto la vena viola', () => {
    assert.ok(skyParams(S({ hour: 19, day: 0.45 })).violet >= 0.35);
});
test('di notte la vena viola', () => {
    assert.ok(skyParams(S({ hour: 23, day: 0 })).violet >= 0.35);
});
test('nella nebbia la vena viola', () => {
    assert.ok(skyParams(S({ fogD: 0.009 })).violet >= 0.35);
});
test('la pioggia intorbida il cielo', () => {
    assert.ok(skyParams(S({ rain: 1, cloud: 0.8 })).turbidity > skyParams(S({})).turbidity);
});
test('numeri sensati', () => {
    for (const h of [0, 6, 12, 19, 23]) {
        const p = skyParams(S({ hour: h, day: h > 7 && h < 18 ? 1 : 0.1 }));
        for (const k of ['turbidity', 'rayleigh', 'mie', 'mieG', 'violet']) assert.ok(Number.isFinite(p[k]), k);
        assert.ok(p.violet >= 0 && p.violet <= 1);
    }
});

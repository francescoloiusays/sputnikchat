import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAVES, waveHeight, waveNormal, WIND_MAX } from '../public/js/shared/onde.js';

test('laguna calma: onde mai oltre 12 cm', () => {
    for (const t of [0, 3.1, 17, 120, 999]) for (let x = -100; x <= 100; x += 2.5) for (let z = -100; z <= 100; z += 2.5)
        assert.ok(Math.abs(waveHeight(x, z, t, WIND_MAX)) <= 0.12, `${x},${z},${t}`);
});
test('la normale è lunga 1', () => {
    for (const [x, z, t] of [[0, 0, 0], [12.3, -4, 7], [-80, 55, 300]]) {
        const [a, b, c] = waveNormal(x, z, t, 0.6);
        assert.ok(Math.abs(Math.hypot(a, b, c) - 1) < 1e-6);
        assert.ok(b > 0.9);
    }
});
test('le onde sono continue', () => {
    for (const [x, z] of [[0, 0], [33, -12], [-70, 80]]) assert.ok(Math.abs(waveHeight(x, z, 5, 0.6) - waveHeight(x + 0.01, z, 5, 0.6)) < 0.01);
});
test('tre onde, come nello shader', () => {
    assert.equal(WAVES.length, 3);
});

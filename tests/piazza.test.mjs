// La Piazza HD: logica senza Three.js (file per livello, porte, pozzanghere, finestre, regioni vicine)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { piazzaUrl, DOORS, regionAction, puddleStep, canSwapInterior, interiorShown, windowGlow, fadeIn } from '../public/js/shared/piazza.js';

test('telefono non scarica', () => {
    assert.equal(piazzaUrl('telefono', 'piazza'), null);
    assert.equal(piazzaUrl('boh', 'piazza'), null);
    assert.match(piazzaUrl('ultra', 'forgia'), /\/splendida\/forgia\.glb$/);
    assert.match(piazzaUrl('leggera', 'sartoria'), /\/leggera\/sartoria\.glb$/);
    assert.match(piazzaUrl('splendida', 'piazza'), /^\/models\/piazza\/splendida\/piazza\.glb$/);
});
test('porte', () => {
    assert.ok(Math.abs(DOORS.forgia.x + 17.5) < 1e-6 && Math.abs(DOORS.forgia.z - 10) < 1e-6);
    assert.ok(Math.abs(DOORS.sartoria.x - 17.5) < 1e-6 && Math.abs(DOORS.sartoria.z - 10) < 1e-6);
    const src = fs.readFileSync('public/js/world.js', 'utf8');
    assert.match(src, /forgia: \{ x: -21, z: 10/);
    assert.match(src, /sartoria: \{ x: 21, z: 10/);
});
test('regione vicina', () => {
    assert.equal(regionAction('off', 20, 25, 230), 'load');
    assert.equal(regionAction('off', 30, 25, 230), null);
    assert.equal(regionAction('on', 56, 25, 230), 'unload');
    assert.equal(regionAction('on', 50, 25, 230), null);
    assert.equal(regionAction('off', 200, undefined, 230), 'load');
    assert.equal(regionAction('on', 291, undefined, 230), 'unload');
    assert.equal(regionAction('loading', 0, 25, 230), null);
});
test('pozzanghere', () => {
    let l = 0;
    for (let i = 0; i < 10; i++) l = puddleStep(l, 1, 0, 1);
    assert.ok(Math.abs(l - 0.2) < 1e-9, `si riempie: ${l}`);
    l = 0;
    for (let i = 0; i < 10; i++) l = puddleStep(l, 1, 1, 1);
    assert.equal(l, 0, 'sotto la neve niente pozzanghere');
    l = 1;
    for (let i = 0; i < 10; i++) l = puddleStep(l, 0, 0, 1);
    assert.ok(l >= 0.95 && l < 1, `asciuga piano: ${l}`);
    assert.equal(puddleStep(0.99, 1, 0, 100), 1);
    assert.equal(puddleStep(0.01, 0, 0, 100), 0);
    assert.equal(puddleStep(0.5, 0.5, 0, 10), 0.5);
});
test('cambio solo da fuori', () => {
    assert.equal(canSwapInterior('forgia', 'forgia'), false);
    assert.equal(canSwapInterior(null, 'forgia'), true);
    assert.equal(canSwapInterior('sartoria', 'forgia'), true);
});
test('interno da fuori', () => {
    assert.equal(interiorShown(null, 'forgia', 20), true);    // dalla porta aperta si vede dentro anche da lontano: il vecchio è già spento
    assert.equal(interiorShown(null, 'forgia', 60), false);   // oltre 55 m la regione si scarica
    assert.equal(interiorShown(null, 'forgia', 5), true);
    assert.equal(interiorShown('forgia', 'forgia', 99), true);
    assert.equal(interiorShown('sartoria', 'forgia', 5), false);
});
test('finestre', () => {
    assert.equal(windowGlow(1, 'sartoria', 0), 1);
    assert.equal(windowGlow(0, 'sartoria', 0), 0.15);
    let lo = 9, hi = -9;
    for (let t = 0; t <= 10; t += 0.01) { const v = windowGlow(1, 'forgia', t); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    assert.ok(hi - lo > 0.05, 'la forgia tremola');
    assert.ok(lo >= 0.87 && hi <= 1.13);
});
test('dissolvenza', () => {
    assert.equal(fadeIn(0), 0);
    assert.equal(fadeIn(0.5), 1);
    assert.equal(fadeIn(0.25), 0.5);
    assert.equal(fadeIn(2), 1);
    assert.equal(fadeIn(-1), 0);
});
test('lo streaming usa regionAction e il carico vicino', () => {
    const src = fs.readFileSync('public/js/engine/stream.js', 'utf8');
    assert.match(src, /import \{ regionAction \} from '\.\.\/shared\/piazza\.js'/);
    assert.match(src, /region\(name, center, radius, load, opts = \{\}\)/);
    assert.match(src, /regionAction\(R\.state, d, R\.near, this\.dist\.large\)/);
});
test('dove c\'è lastricato: piazza, sagrati, vialetti', async () => {
    const { paveWeight, PAVE_BOUNDS } = await import('../public/js/shared/piazza.js');
    assert.equal(paveWeight(0, 14), 1, 'centro della piazza');
    assert.equal(paveWeight(0, 30), 0, 'fuori');
    assert.equal(paveWeight(-16, 10), 1, 'sagrato della forgia');
    assert.equal(paveWeight(16, 10), 1, 'sagrato della sartoria');
    assert.equal(paveWeight(-12.3, 10.6), 1, 'vialetto della forgia');
    assert.equal(paveWeight(12.3, 10.6), 1, 'vialetto della sartoria');
    assert.equal(paveWeight(-10, 22), 0, 'prato fra piazza e bottega');
    assert.equal(paveWeight(-19, 10), 0, 'dentro la bottega no');
    const w = paveWeight(0, 14 + 11.3);
    assert.ok(w > 0 && w < 1, `bordo morbido: ${w}`);
    for (const [x, z] of [[0, 14], [-16, 10], [16, 10]]) assert.ok(x >= PAVE_BOUNDS.x0 && x <= PAVE_BOUNDS.x1 && z >= PAVE_BOUNDS.z0 && z <= PAVE_BOUNDS.z1);
});

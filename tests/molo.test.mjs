import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { MOLO_DECK, moloUrl, moloCut } from '../public/js/shared/molo.js';
import { QUALITY } from '../public/js/shared/quality.js';

test('Telefono non scarica il Molo HD', () => {
    assert.equal(moloUrl('telefono'), null);
    assert.equal(QUALITY.telefono.moloHD, false);
});
test('ogni livello con il Molo HD ha il suo file, e il file esiste', () => {
    assert.ok(moloUrl('splendida').endsWith('/splendida/molo.glb'));
    assert.ok(moloUrl('leggera').endsWith('/leggera/molo.glb'));
    assert.ok(moloUrl('ultra').endsWith('/splendida/molo.glb'));
    for (const t of ['leggera', 'splendida', 'ultra']) assert.ok(fs.existsSync('public' + moloUrl(t)), t);
});
test('il piano del Molo è quello del collider di world.js', () => {
    assert.deepEqual(MOLO_DECK, { x: 0, z0: 86, z1: 100, w: 2.6, y: 0.70 });
    const src = fs.readFileSync('public/js/world.js', 'utf8');
    // buildDock usa MOLO_DECK per il collider: stesso bordo, stessa quota
    assert.match(src, /const \{ x, z0, z1, w \} = MOLO_DECK/);
    assert.match(src, /const y = MOLO_DECK\.y - 0\.05/);
});
test('sotto il pontile c\'è acqua, al piede la sabbia resta', () => {
    assert.ok(moloCut(0, 95, 0.3) < -0.5);
    assert.ok(moloCut(2.6, 97, 0.3) < -0.6, 'la barca del Traghettatore galleggia');
    assert.equal(moloCut(0, 80, 1.2), 1.2);
    assert.equal(moloCut(30, 95, 0.3), 0.3);
    assert.ok(moloCut(0, 95, -3) === -3, 'non alza mai il fondo');
});
test('sul pontile sopra l\'acqua si cammina, non si guada', async () => {
    const { wading } = await import('../public/js/shared/onde.js');
    assert.equal(wading(-1.5, 0.7, false), false, 'sulle assi del Molo');
    assert.equal(wading(-0.4, -0.4, false), true, 'nell\'acqua bassa');
    assert.equal(wading(-0.4, 0.5, true), false, 'sul ponte');
    assert.equal(wading(0.3, 0.3, false), false, 'sulla sabbia');
});
test('i moduli del Molo (che importano three) almeno si leggono', async () => {
    const { spawnSync } = await import('node:child_process');
    for (const f of ['public/js/regions/molo.js', 'public/js/nebbia-bassa.js', 'public/js/world.js', 'public/js/main.js']) {
        const r = spawnSync(process.execPath, ['--check', f], { env: process.env, encoding: 'utf8' });
        assert.equal(r.status, 0, f + ': ' + r.stderr);
    }
});

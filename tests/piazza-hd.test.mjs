// La regione Piazza HD: il vecchio si spegne solo quando arriva il nuovo e torna intero quando se ne va
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { farToggle, suppress } from '../public/js/shared/hlod.js';

const mesh = (visible = true) => ({ visible, userData: {}, traverse(f) { f(this); } });

test('il vecchio torna intero dopo scarico e ricarico', () => {
    const muro = mesh(true), tetto = mesh(true), spento = mesh(false);   // spento: nascosto dal gioco
    const old = [muro, tetto, spento];
    suppress(old, true);                 // arriva la Piazza HD
    farToggle(old, true);                // il giocatore si allontana: la cella diventa blocchi fusi
    farToggle(old, false);               // torna vicino: la Piazza HD c'è ancora
    for (const o of old) assert.equal(o.visible, false);
    suppress(old, false);                // la Piazza HD si scarica
    suppress(old, true);                 // e si ricarica
    suppress(old, false);                // e si scarica di nuovo
    assert.equal(muro.visible, true);
    assert.equal(tetto.visible, true);
    assert.equal(spento.visible, false);
});

test('la Piazza HD spegne il vecchio con app.stream.suppress e libera le texture', () => {
    const src = fs.readFileSync('public/js/regions/piazza.js', 'utf8');
    assert.match(src, /app\.stream\.suppress\(/);
    assert.match(src, /texturesOf\(/);
    const oldLine = src.split('\n').find(l => /const old = /.test(l)) || '';
    assert.ok(oldLine, 'manca la lista dei pezzi vecchi da spegnere');
    assert.doesNotMatch(oldLine, /lbTex|gem|fires|lights/);
});

test('i pezzi vecchi esposti da world.js non comprendono tabelloni, gemma, fuochi e luci', () => {
    const src = fs.readFileSync('public/js/world.js', 'utf8');
    const m = src.match(/this\.piazzaOld = \{[^;]*\};/);
    assert.ok(m, 'world.js deve esporre this.piazzaOld');
    assert.doesNotMatch(m[0], /lbTex|board|gem|fires|light|glass|halo/i);
    for (const k of ['lastricato', 'muretti', 'obelisco', 'bracieri', 'cornice', 'gusci', 'finestre']) assert.match(m[0], new RegExp(k));
});

test('Piazza HD si registra solo con moloHD, centro (0, 12) e raggio 30', () => {
    const src = fs.readFileSync('public/js/regions/index.js', 'utf8');
    assert.equal(src.split("'Piazza HD'").length - 1, 1);
    const start = src.indexOf('moloHD) {');
    const block = src.slice(start, src.indexOf('\n    }\n', start));
    assert.match(block, /stream\.region\('Piazza HD', \{ x: 0, z: 12 \}, 30,/);
});

test('i moduli nuovi della piazza almeno si leggono', async () => {
    const { spawnSync } = await import('node:child_process');
    for (const f of ['public/js/regions/piazza.js', 'public/js/regions/maschere.js', 'public/js/regions/molo.js', 'public/js/finestre.js', 'public/js/world.js']) {
        const r = spawnSync(process.execPath, ['--check', f], { env: process.env, encoding: 'utf8' });
        assert.equal(r.status, 0, f + ': ' + r.stderr);
    }
});

// Gli interni HD delle botteghe: il nuovo prende il posto del vecchio solo quando non ci sei dentro
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { interiorSwapper } from '../public/js/shared/piazza.js';
import { suppress } from '../public/js/shared/hlod.js';

const mesh = (visible = true) => ({ visible, userData: {}, traverse(f) { f(this); } });

test('arriva mentre sei dentro', () => {
    const banco = mesh(), incudine = mesh();
    const sw = interiorSwapper('forgia', [banco, incudine], suppress);
    assert.equal(sw.step('forgia'), false);          // sei nella forgia: non si tocca niente
    assert.equal(sw.step('forgia'), false);
    assert.equal(banco.visible, true);
    assert.equal(incudine.visible, true);
    assert.equal(sw.step(null), true);               // esci: ora sì
    assert.equal(banco.visible, false);
    assert.equal(incudine.visible, false);
    assert.equal(sw.step('forgia'), true);           // e resta fatto anche se rientri
    assert.equal(banco.visible, false);
    sw.restore();                                    // la regione se ne va: il vecchio torna
    assert.equal(banco.visible, true);
    assert.equal(sw.done, false);
});

test('nella sartoria la forgia si cambia subito', () => {
    const banco = mesh();
    const sw = interiorSwapper('forgia', [banco], suppress);
    assert.equal(sw.step('sartoria'), true);
    assert.equal(banco.visible, false);
});

test('Forgia HD e Sartoria HD si registrano con near, dalla porta, solo con moloHD', () => {
    const src = fs.readFileSync('public/js/regions/index.js', 'utf8');
    const start = src.indexOf('moloHD) {');
    const block = src.slice(start, src.indexOf('\n    }\n', start));
    assert.match(block, /for \(const \[id, D\] of Object\.entries\(DOORS\)\)/);
    assert.match(block, /stream\.region\(SHOP_HD\[id\], \{ x: D\.x, z: D\.z \}, 0,/);
    assert.match(block, /\{ near: 25, era: 'oggi' \}/);
    assert.match(block, /buildBottega\(app, tier, id\)/);
    assert.equal(src.split('buildBottega(').length - 1, 1);
    assert.match(src, /SHOP_HD = \{ forgia: 'Forgia HD', sartoria: 'Sartoria HD' \}/);
});

test('world.js espone i mobili vecchi e main.js dà un id agli interni delle botteghe', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8');
    assert.match(w, /this\.shopOld = \{\}/);
    assert.match(w, /this\.shopOld\[S\.id\] = /);
    const m = fs.readFileSync('public/js/main.js', 'utf8');
    const line = m.split('\n').find(l => /this\.interiors\.add\(\{ name: S\.title/.test(l)) || '';
    assert.match(line, /id: S\.id/);
});

test('il modulo della bottega almeno si legge', async () => {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, ['--check', 'public/js/regions/bottega.js'], { env: process.env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
});

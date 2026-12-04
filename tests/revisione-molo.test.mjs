// Correzioni dalla revisione finale del Molo fotorealistico
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { farToggle, suppress } from '../public/js/shared/hlod.js';
import { texturesOf } from '../public/js/shared/molo.js';
import { hideInMirror } from '../public/js/shared/riflesso.js';

const mesh = (visible = true) => ({ visible, userData: {}, traverse(f) { f(this); } });

test('il vecchio pontile nascosto dal Molo HD non ricompare quando la cella torna vicina', () => {
    const shell = mesh(true);
    farToggle([shell], true);              // da lontano: la cella diventa blocchi fusi
    assert.equal(shell.visible, false);
    suppress([shell], true);               // ora arriva il Molo HD
    farToggle([shell], false);             // il giocatore si avvicina
    assert.equal(shell.visible, false);
    suppress([shell], false);              // il Molo HD se ne va: il vecchio torna
    assert.equal(shell.visible, true);
});
test('un pezzo nascosto dal gioco resta nascosto, uno acceso torna acceso', () => {
    const a = mesh(true), b = mesh(false);
    farToggle([a, b], true); farToggle([a, b], false);
    assert.equal(a.visible, true);
    assert.equal(b.visible, false);
});
test('togliere il Molo HD mentre la cella è lontana non accende i pezzi sopra i blocchi fusi', () => {
    const shell = mesh(true);
    suppress([shell], true);
    farToggle([shell], true);
    suppress([shell], false);
    assert.equal(shell.visible, false);    // resta spento finché la cella è lontana
    farToggle([shell], false);
    assert.equal(shell.visible, true);
});

test('allo scarico del Molo si liberano anche le texture del modello', () => {
    const t = (n) => ({ isTexture: true, n });
    const map = t('map'), nrm = t('normal'), rgh = t('rough');
    const m = { map, normalMap: nrm, roughnessMap: rgh, metalnessMap: rgh, aoMap: null, color: { r: 1 } };
    assert.deepEqual(new Set(texturesOf(m)), new Set([map, nrm, rgh]));
    assert.equal(texturesOf(m).length, 3);
});

test('nel riflesso: le celle vicine dello streaming restano, le lontane no', () => {
    const R = 45;
    // cella dello streaming: gruppo all'origine, decide la sua sfera
    assert.equal(hideInMirror({ isGroup: true, posLenSq: 0, cell: true, cellDist: 10 }, R), false);
    assert.equal(hideInMirror({ isGroup: true, posLenSq: 0, cell: true, cellDist: 80 }, R), true);
    // gruppo messo lì (barca, personaggio): decide la sua posizione
    assert.equal(hideInMirror({ isGroup: true, posLenSq: 100, dist: 20 }, R), false);
    assert.equal(hideInMirror({ isGroup: true, posLenSq: 100, dist: 90 }, R), true);
    // marcato reflect: sempre
    assert.equal(hideInMirror({ reflect: true, isGroup: true, posLenSq: 0, dist: 500 }, R), false);
    // il resto all'origine (terreno grande ecc. già escluso altrove): via
    assert.equal(hideInMirror({ isGroup: false, posLenSq: 0, dist: 0 }, R), true);
});

test("l'acqua non ridisegna il riflesso durante la passata dell'ombra di contatto", () => {
    const src = fs.readFileSync('public/js/acqua.js', 'utf8');
    assert.match(src, /onBeforeRender = function \(renderer, scene, camera\) \{\s*if \(scene\.overrideMaterial\) return;/);
});
test('il Molo HD usa suppress e ricostruisce i blocchi fusi delle celle toccate', () => {
    const src = fs.readFileSync('public/js/regions/molo.js', 'utf8');
    assert.match(src, /app\.stream\.suppress\(old, on\)/);
    assert.doesNotMatch(src, /filter\(o => o && o\.visible\)/);
});

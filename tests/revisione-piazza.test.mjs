// La revisione finale della Piazza: riflesso, specchio una volta per fotogramma, ordine Piazza→botteghe, lastricato pronto, programmi compilati prima
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { hideInMirror, mirrorTicker } from '../public/js/shared/riflesso.js';
import { interiorSwapper } from '../public/js/shared/piazza.js';
import { suppress } from '../public/js/shared/hlod.js';

const mesh = (visible = true) => ({ visible, userData: {}, traverse(f) { f(this); } });
const src = (f) => fs.readFileSync(f, 'utf8');

test('le pozzanghere riflettono la Piazza HD, anche se il suo gruppo sta all\'origine', () => {
    assert.equal(hideInMirror({ include: true, isGroup: true, posLenSq: 0, dist: 0 }, 30), false);
    assert.equal(hideInMirror({ isGroup: true, posLenSq: 0, dist: 0 }, 30), true);   // gli altri gruppi all'origine no
    assert.match(src('public/js/regions/piazza.js'), /makeLastricato\(app, tier, \{ include: \[group\] \}\)/);
    assert.match(src('public/js/lastricato.js'), /q\.include = /);
});

test('lo specchio delle pozzanghere: una volta ogni due fotogrammi, solo per la telecamera del gioco', () => {
    const m = mirrorTicker(2);
    m.tick();
    assert.equal(m.turn(false), false);   // il vetro dello specchio incantato non lo fa ridisegnare
    assert.equal(m.turn(true), true);
    assert.equal(m.turn(true), false);    // una volta sola per fotogramma
    m.tick();
    assert.equal(m.turn(true), false);    // fotogramma dispari: si salta
    m.tick();
    assert.equal(m.turn(true), true);
    // e il vetro non si ridisegna dentro la passata delle pozzanghere
    assert.match(src('public/js/world.js'), /glass\.userData\.noReflect = true/);
});

test("l'interno HD aspetta che sia arrivata la Piazza HD, e torna vecchio se la piazza se ne va", () => {
    const banco = mesh();
    const sw = interiorSwapper('forgia', [banco], suppress);
    assert.equal(sw.step(null, false), false);   // piazza non ancora arrivata: i muri vecchi sono accesi
    assert.equal(banco.visible, true);
    assert.equal(sw.step(null, true), true);
    assert.equal(banco.visible, false);
    assert.equal(sw.step(null, false), false);   // la piazza si scarica: il vecchio torna
    assert.equal(banco.visible, true);
    assert.match(src('public/js/regions/bottega.js'), /swap\.step\(inside, !!W\.piazzaHD\)/);
    const p = src('public/js/regions/piazza.js');
    assert.match(p, /W\.piazzaHD = true/);
    assert.match(p, /W\.piazzaHD = false/);
});

test('il lastricato nuovo aspetta le sue foto prima che il vecchio si spenga', () => {
    assert.match(src('public/js/lastricato.js'), /ready: /);
    const p = src('public/js/regions/piazza.js');
    const a = p.indexOf('await pave.ready'), b = p.indexOf('mm.alphaHash = true');
    assert.ok(a > 0 && b > a, 'await pave.ready deve venire prima della dissolvenza');
});

test('i programmi nuovi si compilano prima (con e senza dissolvenza), non nel fotogramma del cambio', () => {
    const p = src('public/js/regions/piazza.js');
    const c = p.indexOf('compileAsync('), b = p.indexOf('mm.alphaHash = true');
    assert.ok(c > 0 && b > c, 'compileAsync prima della dissolvenza');
    assert.equal(p.split('compileAsync(').length - 1 >= 2, true, 'due varianti: senza e con alphaHash');
    assert.match(src('public/js/regions/bottega.js'), /compileAsync\(/);
    // anche le finestre (nascoste fino a fine dissolvenza): compile salta ciò che non è visibile
    const w = p.indexOf('for (const w of windows) w.visible = true;');
    assert.ok(w > 0 && w < c, 'le finestre si accendono per la compilazione');
    // e i loro atlanti salgono sulla scheda video prima, non al primo disegno
    const t = p.indexOf('initTexture(');
    assert.ok(t > 0 && t < b, 'initTexture degli atlanti prima della dissolvenza');
});

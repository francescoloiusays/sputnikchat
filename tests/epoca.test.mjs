// Libro V · l'isola cambia epoca intorno al giocatore
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { suppress, farToggle } from '../public/js/shared/hlod.js';

// un oggetto finto con traverse e userData, come quelli di three
const mesh = (visible = true) => { const m = { visible, userData: {}, children: [] }; m.traverse = (f) => { f(m); for (const c of m.children) c.traverse(f); }; return m; };

test('due soppressori: il pezzo resta spento finché tutti e due non lo riaccendono', () => {
    const m = mesh();
    suppress([m], true); suppress([m], true);   // la Piazza HD e Sirika
    suppress([m], false);                       // esci da Sirika: la Piazza HD c'è ancora
    assert.equal(m.visible, false);
    suppress([m], false);
    assert.equal(m.visible, true);
});

test('chi era spento prima resta spento dopo', () => {
    const m = mesh(false);
    suppress([m], true); suppress([m], false);
    assert.equal(m.visible, false);
});

test('rendere di più di quanto si è spento non rompe il contatore', () => {
    const m = mesh();
    suppress([m], false);
    suppress([m], true);
    assert.equal(m.visible, false);
    suppress([m], false);
    assert.equal(m.visible, true);
    assert.equal(m.userData.suppressed, 0);
});

test('il lontano e il soppresso insieme', () => {
    const m = mesh();
    farToggle([m], true);
    suppress([m], true); suppress([m], true);
    farToggle([m], false);
    assert.equal(m.visible, false);              // torna vicino ma è ancora soppresso
    suppress([m], false);
    farToggle([m], true); farToggle([m], false);
    assert.equal(m.visible, false);              // un soppressore resta
    suppress([m], false);
    assert.equal(m.visible, true);
});

test('le regioni di oggi non si caricano su Sirika', () => {
    const i = fs.readFileSync('public/js/regions/index.js', 'utf8');
    for (const n of ['Piazza HD', 'Faro Spento', 'Bosco che Profuma', 'Riva di Là', 'Secca del Relitto']) assert.match(i, new RegExp(String.raw`'${n}'[\s\S]*?era: 'oggi'`));
    assert.match(i, /SHOP_HD\[id\][\s\S]*?era: 'oggi'/);
    assert.match(i, /'Sirika'[\s\S]*?era: 'sirika'/);
    assert.ok(fs.existsSync('public/js/regions/sirika.js'));
});

test('lo streaming tiene conto dell\'epoca', () => {
    const s = fs.readFileSync('public/js/engine/stream.js', 'utf8');
    assert.match(s, /era: opts\.era/);
    assert.match(s, /setEra\(era\)/);
    assert.match(s, /R\.era && R\.era !== this\.era/);
});

test('world.js raccoglie i pezzi di oggi e spegne i collider', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8');
    for (const k of ['castello', 'cimitero', 'cappella', 'forgia', 'sartoria', 'bazar']) assert.match(w, new RegExp(String.raw`capture\('${k}'`));
    assert.match(w, /if \(c\.off\) continue/);
    assert.match(w, /setEra\(era/);
});

test('main.js cambia epoca dietro il bianco', () => {
    const m = fs.readFileSync('public/js/main.js', 'utf8');
    assert.match(m, /s\.era/);
    assert.match(m, /world\.setEra\(/);
    assert.match(m, /stream\.setEra\(/);
});

test('i frammenti spenti da Sirika non si riaccendono quando si aggiorna la raccolta', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8');
    assert.match(w, /N\.g\.visible = !off && !\(N\.g\.userData\.suppressed > 0\)/);
});

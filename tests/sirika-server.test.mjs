// Libro V · il server mette Sirika in una stanza a parte (server.js non si importa senza avviarlo: si legge il sorgente)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { SIRIKA_SHOP } from '../public/js/shared/sirika.js';

const s = fs.readFileSync('server.js', 'utf8');
const block = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a) + a.length));

test("ogni evento su Sirika passa dall'elenco chiuso", () => {
    const on = block('const on = (ev, fn)', 'const fail = ');
    assert.match(on, /eraOfRoom\(me\.room\) === 'sirika' && !SIRIKA_OK\.has\(ev\)/);
    assert.match(on, /SIRIKA_NO/);
});

test('al login si entra nella stanza di casa', () => {
    assert.match(s, /joinRoom\(me, homeRoom\(p\)\)/);
    assert.ok(!/joinRoom\(me, 'pub'\);\r?\n\s*for \(const fid of p\.friends\)/.test(s));
});

test('la cripta: niente duelli, niente sessioni private, solo quando Lux ti ci manda', () => {
    const e = block("on('era:enter'", "on('era:leave'");
    assert.match(e, /me\.duelId/);
    assert.match(e, /me\.room !== 'pub'/);
    assert.match(e, /CRIPTA/);
    assert.match(e, /criptaOpen\(st\)/);
    assert.match(e, /sirikaRoom\(/);
});

test('la casetta riporta sull\'isola di oggi', () => {
    const e = block("on('era:leave'", "on('era:home'");
    assert.match(e, /CASETTA/);
    assert.match(e, /joinRoom\(me, 'pub'\)/);
});

test("l'isola di casa si sceglie solo a libro finito, e sta in p.epoca", () => {
    const e = block("on('era:home'", "on('sirika:buy'");
    assert.match(e, /bookVDone\(/);
    assert.match(e, /p\.epoca = /);
    assert.ok(!/p\.casa = 'sirika'/.test(s));
    assert.match(s, /p\.epoca \|\|= 'oggi'|if \(!p\.epoca\)/);
});

test('su Sirika il look è da bambino, e la stanza dice l\'epoca', () => {
    assert.match(s, /kid: kidAge\(/);
    assert.match(block('function joinRoom', '\n}'), /era: eraOfRoom\(room\)/);
});

test('passi e personaggi nella loro epoca', () => {
    const a = block("on('l2:act'", "// --- CASTONI");
    assert.match(a, /eraOfRoom\(me\.room\)/);
    assert.match(a, /in un altro tempo/);
});

test('il pane di lontano lontano si cucina nella casa dei Sassi', () => {
    assert.match(s, /CASA_LUX/);
    assert.match(s, /atStove\(/);
});

test('il listino di Sirika', () => {
    const ids = Object.keys(SIRIKA_SHOP);
    assert.ok(ids.includes('gelato') && ids.includes('granita'));
    assert.equal(ids.filter(k => k.startsWith('maglietta_')).length, 3);
    for (const [k, it] of Object.entries(SIRIKA_SHOP)) {
        assert.ok(it.price >= 10 && it.price <= 60, k);
        assert.ok(Array.isArray(it.who) && it.who.length, k);
        if (k.startsWith('maglietta_')) assert.match(it.top, /^#[0-9a-f]{6}$/);
    }
    const b = block("on('sirika:buy'", '\n    });');
    assert.match(b, /SIRIKA_SHOP/);
    assert.match(b, /p\.sirikaTop/);
});

test('la stanza di Sirika si chiama col suo nome', () => {
    assert.match(block('function roomName', '\n}'), /eraOfRoom\(room\) === 'sirika'\) return "Sirika – l'isola del sole"/);
});

test('entrare nella cripta fa avanzare il libro anche sullo schermo', () => {
    const e = block("on('era:enter'", "on('era:leave'");
    assert.match(e, /if \(adv\) me\.socket\.emit\('l2:step'/);
});

test('il profilo privato dice dove ti svegli e la maglietta di Sirika (il libro e il bambino li leggono dopo un ricaricamento)', () => {
    const s = fs.readFileSync('server.js', 'utf8');
    const v = s.slice(s.indexOf('function privateView'), s.indexOf('function sendMe'));
    assert.match(v, /epoca: p\.epoca === 'sirika' \? 'sirika' : 'oggi'/);
    assert.match(v, /sirikaTop: p\.sirikaTop \|\| null/);
});

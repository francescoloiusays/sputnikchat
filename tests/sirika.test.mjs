// Libro V · Sirika: le regole senza Three.js (stanze, confini, età, finale, molo, dedica)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { L4_END } from '../public/js/shared/libro2.js';
import {
    eraOfRoom, sirikaRoom, homeRoom, sirikaWall, kidAge, kidAppearance, SIRIKA_OK, SIRIKA_NO,
    finaleOf, metOnDock, SIRIKA_DEDICA, CRIPTA, CASETTA, SASSI, CASA_LUX, CHIESA, SIRIKA_PLACES, ISOLA,
} from '../public/js/shared/sirika.js';

test('stanze ed epoche', () => {
    assert.equal(eraOfRoom('pub'), 'oggi');
    assert.equal(eraOfRoom('priv-abc'), 'oggi');
    assert.equal(eraOfRoom('sirika'), 'sirika');
    assert.equal(eraOfRoom('sirika:p42'), 'sirika');
    assert.equal(eraOfRoom(null), 'oggi');
    assert.equal(sirikaRoom('p42', false), 'sirika:p42');
    assert.equal(sirikaRoom('p42', true), 'sirika');
});

test('al login: senza libro finito, sempre sull\'isola di oggi', () => {
    assert.equal(homeRoom({ libro2: { ch: 0 }, epoca: 'sirika' }), 'pub');
    assert.equal(homeRoom({ libro2: { ch: L4_END }, epoca: 'sirika' }), 'pub');
    assert.equal(homeRoom({}), 'pub');
});

test('i confini di Sirika', () => {
    for (const [x, z] of [[0, 14], [0, 95], [0, 100], [0, -104], [0, -55], [30, 52], [-33, 40], [SASSI.x, SASSI.z]]) assert.equal(sirikaWall(x, z), null, `${x},${z}`);
    for (const [x, z] of [[128, 24], [-200, 10], [138, -150], [-148, 118]]) {
        const w = sirikaWall(x, z);
        assert.ok(w, `${x},${z}`);
        assert.equal(sirikaWall(w.x, w.z), null, `rientra da ${x},${z}`);
        assert.equal(w.msg, 'Più in là, da bambino, non ci andavi.');
    }
});

test('si cresce a ogni capitolo', () => {
    assert.deepEqual([0, 1, 2, 3, 4].map(i => kidAge({ ch: L4_END + i })), [6, 9, 12, 15, 15]);
    assert.equal(kidAge({ ch: L4_END + 9 }), 15);
    const a = { height: 1, beard: 'folta', topStyle: 'tunica' };
    assert.ok(kidAppearance(a, 6).height < kidAppearance(a, 9).height);
    assert.ok(kidAppearance(a, 9).height < kidAppearance(a, 12).height);
    assert.ok(kidAppearance(a, 12).height < kidAppearance(a, 15).height);
    assert.ok(kidAppearance(a, 15).height < a.height);
    assert.equal(kidAppearance(a, 9).beard, 'nessuna');
    assert.equal(a.height, 1);   // non tocca l'originale
    assert.equal(a.beard, 'folta');
});

test('Sirika tranquilla: un elenco chiuso', () => {
    for (const ev of ['chat', 'mv', 'l2:act', 'fish:cast', 'fish:reel', 'era:leave', 'era:home', 'sirika:buy', 'cook:start', 'cook:done']) assert.ok(SIRIKA_OK.has(ev), ev);
    for (const ev of ['duel:challenge', 'forge:craft', 'gather:pick', 'veglia:start', 'gym:start', 'rob:act', 'phone:answer', 'session:create', 'market:buy', 'story:find', 'shop:buy', 'cook:lux']) assert.ok(!SIRIKA_OK.has(ev), ev);
    assert.equal(SIRIKA_NO, "Su Sirika no: questo si fa sull'isola di oggi.");
});

test('il finale e le risposte mancanti', () => {
    assert.deepEqual(finaleOf([]), { bimbo: 0, mano: 0, parole: 0 });
    assert.deepEqual(finaleOf(undefined), { bimbo: 0, mano: 0, parole: 0 });
    const ans = []; ans[L4_END + 1] = 1; ans[L4_END + 3] = 1;
    assert.deepEqual(finaleOf(ans), { bimbo: 1, mano: 0, parole: 1 });
});

test('sul molo: chi hai incontrato, senza Traghettatore né Lux', () => {
    const m = metOnDock({ libro2: { ch: L4_END }, rob: { ch: 2 } });
    assert.ok(!m.includes('traghettatore') && !m.includes('lux'));
    assert.ok(m.includes('rob') && m.includes('pippo'));
    assert.ok(m.length <= 16 && new Set(m).size === m.length);
    assert.deepEqual(metOnDock({ libro2: { ch: 0 }, rob: { ch: 0 } }), []);
    assert.deepEqual(metOnDock({}), []);
});

test('la dedica, la cripta, la casetta e la Città dei Sassi', () => {
    assert.equal(SIRIKA_DEDICA, 'A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.');
    assert.ok(Math.hypot(CASETTA.x - CRIPTA.x, CASETTA.z - CRIPTA.z) <= 3);
    assert.deepEqual([CHIESA.x, CHIESA.z], [30, 52]);
    for (const [x, z] of [[0, 14], [-21, 10], [21, 10], [17, 36], [-33, 40], [30, 52], [-46, -6], [0, 32], [0, 95]]) {
        assert.ok(Math.hypot(SASSI.x - x, SASSI.z - z) >= 18 + SASSI.r * 0.5, `Sassi troppo vicini a ${x},${z}`);
    }
    assert.ok(Math.hypot(SASSI.x, SASSI.z - 20) <= 62);
    assert.ok(Math.hypot(CASA_LUX.x - SASSI.x, CASA_LUX.z - SASSI.z) <= SASSI.r);
    const labels = SIRIKA_PLACES.map(P => P.label);
    for (const l of ['Anfiteatro', 'Parco giochi', 'Chiesa', 'Negozietto', 'Negozio', 'Chiringuito', 'Città dei Sassi']) assert.ok(labels.includes(l), l);
    assert.ok(!labels.some(l => /castello|cimitero/i.test(l)));
});

test('i numeri copiati da world.js sono quelli veri', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8');
    const num = (re) => w.match(re).slice(1).map(Number);
    assert.deepEqual(num(/MAIN: \{ x: (-?[\d.]+), z: (-?[\d.]+), r: ([\d.]+) \}/), [ISOLA.MAIN.x, ISOLA.MAIN.z, ISOLA.MAIN.r]);
    assert.deepEqual(num(/ISLET: \{ x: (-?[\d.]+), z: (-?[\d.]+), r: ([\d.]+) \}/), [ISOLA.ISLET.x, ISOLA.ISLET.z, ISOLA.ISLET.r]);
    assert.deepEqual(num(/BRIDGE: \{ x: (-?[\d.]+), z0: (-?[\d.]+), z1: (-?[\d.]+), w: ([\d.]+) \}/), [ISOLA.BRIDGE.x, ISOLA.BRIDGE.z0, ISOLA.BRIDGE.z1, ISOLA.BRIDGE.w]);
    assert.deepEqual(num(/CEMETERY: \{ x: (-?[\d.]+), z: (-?[\d.]+) \}/), [ISOLA.CEMETERY.x, ISOLA.CEMETERY.z]);
    // la porta della cripta (rovine.js): kx = C.x, porta a Z0 − 3.2 + 2, Z0 = C.z − 7
    assert.ok(Math.hypot(CRIPTA.x - ISOLA.CEMETERY.x, CRIPTA.z - (ISOLA.CEMETERY.z - 7 - 3.2 + 2)) <= 1.5);
});

test('il bambino: Character legge look.kid prima di vestire, e la sua altezza non viene alzata a 0,85', async () => {
    const fs = await import('fs');
    const c = fs.readFileSync('public/js/character.js', 'utf8');
    const k = c.indexOf('if (look?.kid)'), eq = c.indexOf('const torsoItem = ITEMS[this.look.torso]');
    assert.ok(k > 0 && eq > 0 && k < eq, 'look.kid si legge prima dei pezzi dell\'equipaggiamento');
    assert.match(c, /appearance = kidAppearance\(appearance, look\.kid, look\.top\); look = \{ kid: look\.kid \};/);
    assert.match(c, /if \(this\.look\.kid\) a\.height = kidAppearance\(sanitizeAppearance\(this\.adult\), this\.look\.kid\)\.height;/);
    assert.match(c, /setLook\(look\) \{ this\.build\(this\.adult \?\? this\.app, look\); \}/);
    const a = { height: 1.0, beard: 'folta' };
    assert.ok(kidAppearance(a, 15).height < a.height);
    assert.ok(kidAppearance(a, 6).height < 0.85, 'a 6 anni sotto il minimo degli adulti');
    // la folla di Sirika: i bambini passano da look.kid (sennò sarebbero alti come gli adulti)
    assert.match(fs.readFileSync('public/js/sirika/gente.js', 'utf8'), /new Character\(look\(r, kid\), kid \? \{ kid, top: /);
});

test('il proprio personaggio: su Sirika è il bambino, cresce a ogni capitolo, telecamera e muri seguono l\'altezza', async () => {
    const fs = await import('fs');
    const m = fs.readFileSync('public/js/main.js', 'utf8');
    assert.match(m, /charLook\(\) \{ return this\.world\?\.era === 'sirika' \? \{ kid: kidAge\(this\.me\?\.libro2\), top: this\.me\?\.sirikaTop \} : this\.look\(\); \}/);
    assert.match(m, /new Character\(this\.me\.appearance, this\.charLook\(\)/);
    assert.match(m, /this\.kidSig = JSON\.stringify\(this\.charLook\(\)\)/);
    assert.match(m, /this\.world\.setEra\(era[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\n\s*this\.refreshKid\(\);/);
    assert.match(m, /const h = this\.myChar\?\.app\?\.height \|\| this\.me\?\.appearance\?\.height \|\| 1;/);
    assert.match(m, /W\.collide\(next, 0\.35, P\.pos\.y, this\.myChar\?\.topY \|\| 1\.8\)/);
    assert.match(fs.readFileSync('public/js/libro2-ui.js', 'utf8'), /app\.refreshKid\?\.\(\);/);
});

test('la partenza: sottotitoli in ordine, i tre pezzi del finale hanno due varianti, il libro mostra la dedica e chiede dove svegliarsi', async () => {
    const S = await import('../public/js/shared/sirika.js');
    const { PARTENZA_SUBS, PARTENZA_LEN, FINALE_TXT } = S;
    let prev = 0;
    for (const [a, b, who, text] of PARTENZA_SUBS) {
        assert.ok(a >= prev && b > a, `in ordine e senza sovrapposizioni: ${text}`);
        assert.ok(who === null || who === 'nonna' || who === 'traghettatore');
        prev = b;
    }
    assert.ok(prev < PARTENZA_LEN);
    for (const k of ['bimbo', 'mano', 'parole']) {
        assert.equal(FINALE_TXT[k].length, 2, k);
        for (const t of FINALE_TXT[k]) assert.ok(typeof t === 'string' && t.length > 10);
        assert.ok(PARTENZA_SUBS.some(([, , , t]) => t === k), `il pezzo ${k} entra nei sottotitoli`);
    }
    // ogni combinazione dà sottotitoli veri (anche con le risposte mancanti)
    for (const ans of [{}, null, { [L4_END + 1]: 1, [L4_END + 2]: 1, [L4_END + 3]: 1 }]) {
        const f = S.finaleOf(ans);
        if (ans?.[L4_END + 1]) assert.deepEqual(f, { bimbo: 1, mano: 1, parole: 1 });
        for (const [, , , t] of PARTENZA_SUBS) assert.ok(S.partenzaLine(t, f).length > 5);
    }
    const fs = await import('fs');
    const ui = fs.readFileSync('public/js/libro2-ui.js', 'utf8');
    assert.match(ui, /SIRIKA_DEDICA/);
    assert.match(ui, /Dove vuoi svegliarti\?/);
    assert.match(ui, /net\.request\('era:home', \{ epoca/);
    assert.match(ui, /Rivedi la partenza/);
    assert.match(ui, /k === 'partenza'/);
    const pr = fs.readFileSync('public/js/prologue.js', 'utf8');
    assert.match(pr, /export function makeHull/);
    assert.match(pr, /export function buildBoat/);
    const pa = fs.readFileSync('public/js/partenza.js', 'utf8');
    assert.match(pa, /export class Partenza/);
    assert.match(pa, /constructor\(app, \{ replay = false, finale, met = \[\], onEnd \} = \{\}\)/);
    assert.match(pa, /kid: 6/);
    assert.match(pa, /buildBoat/);
});

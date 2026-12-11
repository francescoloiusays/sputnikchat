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

// Libro V · sirikA – Il villaggio nella nebbia: i capitoli, i personaggi di Sirika, il pane di lontano lontano
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { L2_CHAPTERS, L2_SPOTS, L4_END, L5_END, bookOf, chapterNo } from '../public/js/shared/libro2.js';
import { RICETTE } from '../public/js/shared/cucina.js';
import { NPCS } from '../public/js/shared/lore.js';
import { TITLES } from '../public/js/shared/catalog.js';
import { nonnaName, homeRoom, kidAge, CRIPTA } from '../public/js/shared/sirika.js';

const book5 = () => L2_CHAPTERS.slice(L4_END, L5_END);
const steps = () => book5().flatMap(C => C.steps);

test('il libro V parte dopo L4_END', () => {
    assert.equal(bookOf(L4_END), 5);
    assert.equal(chapterNo(L4_END), 0);
    assert.equal(bookOf(L4_END - 1), 4);
    assert.equal(L5_END, L2_CHAPTERS.length);
    assert.equal(book5().length, 5);
});

test('livelli, id e libro', () => {
    assert.deepEqual(book5().map(C => C.lv), [16, 17, 18, 19, 20]);
    assert.deepEqual(book5().map(C => C.id), ['chiesa', 'amico', 'anfiteatro', 'porta_chiusa', 'molo']);
    assert.ok(book5().every(C => C.book === 5));
    assert.equal(book5()[4].end, 'Fine del Libro V.');
    assert.equal(book5()[4].title_id, 'sirika');
    assert.equal(TITLES.sirika.name, 'Chi è tornato a casa');
});

test('ogni spot e ogni who esistono', () => {
    for (const S of steps()) {
        if (S.k === 'find') for (const k of S.spots) assert.ok(L2_SPOTS[k], k);
        if (S.who) assert.ok(NPCS[S.who], S.who);
    }
});

test('si parte dalla locanda, si entra dalla cripta, si parte dal molo', () => {
    const first = book5()[0].steps;
    assert.equal(first[0].k, 'talk'); assert.equal(first[0].who, 'lux');
    assert.equal(first[1].k, 'find'); assert.deepEqual(first[1].spots, ['cripta']);
    assert.ok(Math.hypot(L2_SPOTS.cripta.x - CRIPTA.x, L2_SPOTS.cripta.z - CRIPTA.z) < 0.01);
    const last = book5()[4].steps.at(-1);
    assert.equal(last.k, 'find'); assert.deepEqual(last.spots, ['partenza']);
});

test('tre scelte a due risposte, nei capitoli 2, 3 e 4', () => {
    const qs = book5().map(C => C.steps.filter(S => S.k === 'answer'));
    assert.deepEqual(qs.map(q => q.length), [0, 1, 1, 1, 0]);
    for (const q of qs.flat()) assert.equal(q.a.length, 2);
});

test('il pane di lontano lontano', () => {
    assert.equal(RICETTE.pane_lontano.name, 'Il pane di lontano lontano');
    for (const k of Object.keys(RICETTE.pane_lontano.need)) assert.ok(['erbe', 'acqua_nebbia'].includes(k), k);
    assert.deepEqual(steps().filter(S => S.k === 'cook').map(S => S.dish), ['pane_lontano']);
    assert.equal(book5()[4].steps.findIndex(S => S.k === 'cook'), 1);
});

test('su Sirika i suoi spot e i suoi personaggi; nel capitolo 4 si torna sull\'isola di oggi', () => {
    for (const k of ['cripta', 'panca', 'giocattolo', 'insegna']) assert.notEqual(L2_SPOTS[k].era, 'sirika', k);
    for (const k of ['giostra', 'ombrellone', 'vetrina_negozio', 'vetrina', 'partenza']) assert.equal(L2_SPOTS[k].era, 'sirika', k);
    for (const id of ['nonna', 'amico', 'maestra', 'negoziante', 'bottegaio', 'barista']) assert.equal(NPCS[id].era, 'sirika', id);
    assert.equal(NPCS.lux.era, undefined);
    const ch4 = book5()[3].steps.find(S => S.k === 'find');
    assert.deepEqual(ch4.spots, ['panca', 'giocattolo', 'insegna']);
});

test('la signora diventa Nonna Lux nel capitolo 5', () => {
    assert.equal(nonnaName({ ch: L4_END + 3, i: 0 }), 'La signora');
    assert.equal(nonnaName({ ch: L4_END + 4, i: 0 }), 'La signora');
    assert.equal(nonnaName({ ch: L4_END + 4, i: 1 }), 'Nonna Lux');
    assert.equal(nonnaName({ ch: L5_END, i: 0 }), 'Nonna Lux');
    assert.equal(NPCS.nonna.name, 'La signora');
});

test('a metà libro sempre sull\'isola di oggi; finito il libro, dove hai scelto', () => {
    assert.equal(homeRoom({ libro2: { ch: L4_END + 2 }, epoca: 'sirika' }), 'pub');
    assert.equal(homeRoom({ libro2: { ch: L5_END }, epoca: 'sirika' }), 'sirika');
    assert.equal(homeRoom({ libro2: { ch: L5_END }, epoca: 'oggi' }), 'pub');
    assert.equal(homeRoom({ libro2: { ch: L5_END } }), 'pub');
    assert.equal(kidAge({ ch: L5_END }), 15);
});

test('i testi non dicono «villaggio turistico» né «Matera», e la signora non dice il suo nome prima del capitolo 5', () => {
    const s = JSON.stringify(book5()) + JSON.stringify(Object.values(NPCS).filter(N => N.era === 'sirika'));
    assert.ok(!/villaggio turistico|matera/i.test(s));
    const before = JSON.stringify(book5().slice(0, 4).flatMap(C => C.steps).filter(S => S.who === 'nonna'));
    assert.ok(!/Lux/.test(before));
    assert.ok(!/Lux/.test(JSON.stringify(NPCS.nonna.lines)));
});

test('la scena della chiesa: sottotitoli in ordine, dentro la scena, e la signora non dice il suo nome', async () => {
    const { CHIESA_SUBS, CHIESA_LEN } = await import('../public/js/shared/sirika.js');
    assert.ok(CHIESA_LEN >= 50 && CHIESA_LEN <= 70, 'fra 50 e 70 secondi');
    let prev = 0;
    for (const [a, b, who, text] of CHIESA_SUBS) {
        assert.ok(a >= prev && b > a, `in ordine e senza sovrapposizioni: ${text}`);
        assert.ok(who === null || who === 'nonna');
        assert.doesNotMatch(text, /Lux|Lucia/);
        prev = b;
    }
    assert.ok(prev < CHIESA_LEN, "l'ultimo sottotitolo finisce prima della scena");
    const fs = await import('fs');
    const m = fs.readFileSync('public/js/main.js', 'utf8');
    assert.match(m, /onChiesa\(r\) \{\s*if \(!r\?\.first\) return;/);
    assert.match(m, /new ChiesaScena\(this, \{ replay/);
    const s = fs.readFileSync('public/js/chiesa-scena.js', 'utf8');
    assert.match(s, /export class ChiesaScena/);
    for (const f of ['update(dt)', 'skip()', 'finish()']) assert.ok(s.includes(f), f);
    assert.match(s, /CHIESA_SUBS/);
    assert.match(s, /kid: 6/);
    assert.match(fs.readFileSync('public/js/libro2-ui.js', 'utf8'), /Rivedi la chiesa/);
});

test('la chiesa parte anche se la risposta di era:enter arriva prima del cambio d\'epoca', async () => {
    const fs = await import('fs');
    const m = fs.readFileSync('public/js/main.js', 'utf8');
    assert.match(m, /this\.chiesaPending = true;/);
    assert.match(m, /if \(this\.chiesaPending && this\.world\.era === 'sirika'\) \{ this\.chiesaPending = false; this\.playChiesa\(\); \}/);
    // e lo controlla anche changeEra, alla fine
    const ce = m.slice(m.indexOf('async changeEra('), m.indexOf('    renderTicker() {'));
    assert.ok(ce.length > 200);
    assert.match(ce, /this\.startChiesaIfPending\(\)/);
});

test('Character.dispose libera anche la gonna della veste (geometria propria di ogni personaggio)', async () => {
    const fs = await import('fs');
    const c = fs.readFileSync('public/js/character.js', 'utf8');
    const d = c.slice(c.indexOf('    dispose() {'), c.indexOf('// Pose delle azioni'));
    assert.match(d, /this\.skirt\?\.parts\.forEach\(p => p\.g\.dispose\(\)\)/);
});

test('il Libro V nel libro, Lux di oggi dopo la fine, il listino di Sirika', async () => {
    const fs = await import('fs');
    const { SIRIKA_SHOP } = await import('../public/js/shared/sirika.js');
    const ui = fs.readFileSync('public/js/libro2-ui.js', 'utf8');
    assert.match(ui, /5: \['V', 'sirikA – Il villaggio nella nebbia'\]/);
    assert.match(ui, /bookSection\(st, 5\)/);
    assert.match(ui, /Hai scelto/);
    // le pagine del Libro V: una per capitolo
    const { L2_CHAPTERS: CH, L5_END: E5 } = await import('../public/js/shared/libro2.js');
    const pages = ui.slice(ui.indexOf('const PAGES = ['), ui.indexOf('function bookSection'));
    assert.equal((pages.match(/^    ['"]/gm) || []).length, CH.length, 'una pagina per ogni capitolo, anche del Libro V');
    assert.ok(E5 === CH.length);
    // Lux di oggi, a libro finito
    assert.ok(Array.isArray(NPCS.lux.after) && NPCS.lux.after.some(l => l.includes('Hai mangiato?')));
    const sui = fs.readFileSync('public/js/story-ui.js', 'utf8');
    assert.match(sui, /N\.after && \(app\.me\?\.libro2\?\.ch \?\? 0\) >= L5_END/);
    // il listino: prezzi giusti, e un pannello che lo vende
    for (const it of Object.values(SIRIKA_SHOP)) assert.ok(it.price >= 10 && it.price <= 60, it.name);
    const pn = fs.readFileSync('public/js/panels.js', 'utf8');
    assert.match(pn, /sirika_shop: \(\) => this\.open\('sirika_shop', \{ who: id \}\)/);
    assert.match(pn, /p_sirika_shop\(arg\)/);
    assert.match(pn, /request\('sirika:buy', \{ id: k \}\)/);
    // il nome della signora nei dialoghi cambia quando si fa chiamare per nome
    assert.match(pn, /id === 'nonna' \? nonnaName\(app\.me\?\.libro2\) : N\.name/);
});

test('su Sirika i fornelli per il pane di lontano lontano si aprono parlando con la signora, nella casa dei Sassi', async () => {
    const fs = await import('fs');
    const ui = fs.readFileSync('public/js/libro2-ui.js', 'utf8');
    assert.match(ui, /S\.k === 'cook' && \(who === 'lux' \|\| \(who === 'nonna' && bookOf\(st\.ch\) === 5\)\)/);
});

test('ogni luogo da trovare del Libro V si può toccare: ha il suo bagliore e la scritta (la cripta la mette epoca.js)', async () => {
    const { L2_CHAPTERS, L2_SPOTS, L4_END, L5_END } = await import('../public/js/shared/libro2.js');
    for (let c = L4_END; c < L5_END; c++) for (const S of L2_CHAPTERS[c].steps) if (S.k === 'find') for (const k of S.spots) {
        if (k === 'cripta') continue;
        assert.ok(L2_SPOTS[k].glow && L2_SPOTS[k].label, `${k}: senza bagliore o scritta non c'è il tasto E`);
    }
});

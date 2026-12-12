// Libro V: i difetti piccoli lasciati dalla revisione finale
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { L4_END, L5_END } from '../public/js/shared/libro2.js';
import { criptaOpen, npcName, riprova } from '../public/js/shared/sirika.js';
import { NPCS } from '../public/js/shared/lore.js';
import { cookXp } from '../public/js/shared/cucina.js';

const src = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const block = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a) + a.length));
const at = (ch, i) => ({ ch, i, got: [], ans: [] });

test('la cripta si apre solo dopo che Lux ti ci manda (capitolo V·1, passo 1)', () => {
    assert.equal(criptaOpen(at(L4_END - 1, 3)), false);   // Libro IV ancora aperto
    assert.equal(criptaOpen(at(L4_END, 0)), false);       // Lux non ha ancora parlato (e il livello 16 non è controllato)
    assert.equal(criptaOpen(at(L4_END, 1)), true);        // «Andrò alla cripta»
    assert.equal(criptaOpen(at(L4_END + 2, 0)), true);
    assert.equal(criptaOpen(at(L5_END, 0)), true);        // libro finito
    assert.equal(criptaOpen(null), false);
    assert.match(block(src('server.js'), "on('era:enter'", "on('era:leave'"), /if \(!criptaOpen\(st\)\) return fail/);
    assert.match(src('public/js/epoca.js'), /when: \(\) => criptaOpen\(st\(\)\)/);
});

test("cambiando epoca si chiude lo scambio aperto e si lascia il duello che guardavi", () => {
    const s = src('server.js');
    const lt = block(s, 'const leaveTables = ', '\n    };\n');
    assert.match(lt, /tradeClose\(/);
    assert.match(lt, /spectators\.delete\(me\.sid\)/);
    assert.match(lt, /me\.watching = null/);
    for (const [a, b] of [["on('era:enter'", "on('era:leave'"], ["on('era:leave'", "on('era:home'"], ["on('era:home'", "on('sirika:buy'"]]) {
        assert.match(block(s, a, b), /leaveTables\(/, a);
    }
});

test('sopra la signora il nome cambia in «Nonna Lux» quando te lo dice', () => {
    assert.equal(npcName('nonna', at(L4_END + 4, 0)), 'La signora');
    assert.equal(npcName('nonna', at(L4_END + 4, 1)), 'Nonna Lux');
    assert.equal(npcName('nonna', at(L5_END, 0)), 'Nonna Lux');
    assert.equal(npcName('lux', at(L5_END, 0)), NPCS.lux.name);
    const n = src('public/js/npcs.js');
    assert.match(n, /npcName\(n\.id, this\.app\.me\?\.libro2\)/);
    assert.match(n, /n\.ch\.setNameTag\(name, n\.N\.where, '#c9a0ff'\)/);
    assert.match(n, /n\.it\.label = `Parla con \$\{name\}`/);
});

test("su Sirika c'è sempre il sole: il meteo dell'isola di oggi non arriva", () => {
    const k = src('public/js/sky.js');
    assert.match(k, /: this\.sirika \? SOLE : weatherAt\(now\)/);
    assert.match(k, /const SOLE = \{ \.\.\.WEATHERS\.sereno, id: 'sereno', prev: 'sereno', k: 1, cover: 0 \}/);
});

test('la partenza aspetta che tu sia libero invece di perdersi', async () => {
    let n = 0, slept = 0;
    const sleep = async () => { slept++; };
    assert.equal(await riprova(() => ++n >= 3, { tries: 5, sleep }), true);
    assert.equal(n, 3); assert.equal(slept, 2);
    n = 0;
    assert.equal(await riprova(() => { n++; return false; }, { tries: 4, sleep }), false);
    assert.equal(n, 4);
    const u = src('public/js/libro2-ui.js');
    assert.match(u, /riprova\(\(\) => playPartenza\(this\.app\)/);
    assert.doesNotMatch(u, /setTimeout\(\(\) => playPartenza\(this\.app\), 1200\)/);
});

test("dopo il libro il pane su Sirika non dà esperienza (Sirika non fa crescere)", () => {
    assert.equal(cookXp({ learned: true, story: true, era: 'sirika' }), 40);   // il passo del libro
    assert.equal(cookXp({ learned: false, story: false, era: 'sirika' }), 0);
    assert.equal(cookXp({ learned: false, story: false, era: 'oggi' }), 10);
    assert.equal(cookXp({ learned: true, story: false, era: 'oggi' }), 40);
    assert.match(block(src('server.js'), "on('cook:done'", "on('cook:lux'"), /grantXp\(p, cookXp\(\{ learned, story, era: eraOfRoom\(me\.room\) \}\)\)/);
});

test('un personaggio col mantello libera la geometria del mantello quando sparisce', () => {
    const c = src('public/js/character.js');
    const d = block(c, '    dispose() {\n        CHARACTERS.delete(this);', '\n    }\n');
    assert.match(d, /this\.capeGeo\?\.dispose\(\)/);
});

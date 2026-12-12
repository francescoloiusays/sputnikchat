// Libro V: le correzioni della revisione finale
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { L2_CHAPTERS, L4_END, L5_END } from '../public/js/shared/libro2.js';
import { SIRIKA_OK, stepEra, eraHint } from '../public/js/shared/sirika.js';

const src = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');   // CRLF o LF, come l'ha scritto git

test('su Sirika si pesca al Molo: la pesca vale per tutte e due le epoche', () => {
    const w = src('public/js/world.js');
    assert.match(w, /id: 'pesca', era: 'both'/);
    assert.match(w, /it\.era !== 'both' && \(it\.era \|\| 'oggi'\) !== this\.era/);
});

test("su Sirika si crea l'account, si cambia la password e si chiude ciò che era aperto", () => {
    for (const ev of ['auth:link', 'auth:password', 'trade:cancel', 'duel:unwatch', 'story:seen']) assert.ok(SIRIKA_OK.has(ev), ev);
});

test("«Ti svegli» dal libro cambia solo la casa: si cambia stanza solo alla prima risposta, alla fine della partenza", () => {
    const s = src('server.js');
    const h = s.slice(s.indexOf("on('era:home'"), s.indexOf("on('sirika:buy'"));
    assert.match(h, /me\.room === sirikaRoom\(p\.id, false\)/);
    assert.doesNotMatch(h, /me\.room === 'pub' \|\|/);
});

test("a metà libro il filo dice da che porta passare quando il passo è nell'altra epoca", () => {
    const at = (ch, i) => ({ ch, i, got: [], ans: [] });
    assert.equal(stepEra(L2_CHAPTERS[L4_END], at(L4_END, 0)), 'oggi');          // Lux, al Tofu
    assert.equal(stepEra(L2_CHAPTERS[L4_END], at(L4_END, 2)), 'sirika');        // la signora
    assert.equal(stepEra(L2_CHAPTERS[L4_END + 3], at(L4_END + 3, 1)), 'oggi');  // i ricordi fra le rovine
    assert.equal(stepEra(L2_CHAPTERS[L5_END - 1], at(L5_END - 1, 1)), 'sirika'); // il pane, nella casa dei Sassi
    assert.match(eraHint(at(L4_END + 1, 0), 'oggi'), /cripta/);
    assert.equal(eraHint(at(L4_END + 3, 1), 'sirika'), '');                     // il passo dice già «esci dalla casetta»
    assert.match(eraHint(at(L4_END + 3, 2), 'oggi'), /cripta/);                 // la risposta alla signora, su Sirika
    assert.equal(eraHint(at(L4_END + 1, 0), 'sirika'), '');
    assert.equal(eraHint(at(3, 0), 'oggi'), '');                                // gli altri libri: niente
    assert.match(src('public/js/libro2-ui.js'), /eraHint\(st, app\.world\?\.era \|\| 'oggi'\)/);
});

test("la carta grande su Sirika non disegna il castello, il cimitero né le Terre Nuove", () => {
    const a = src('public/js/atlas.js');
    const b = a.slice(a.indexOf('    buildBase() {'), a.indexOf('\n    }\n', a.indexOf('    buildBase() {')));
    assert.match(b, /if \(sirika\) this\.sirika\(g\);\s*else \{/);
    assert.match(a, /sirika \? 'S I R I K A' : 'I S O L A   F A N T A S M A'/);
    assert.match(a, /sirika \? 'A N F I T E A T R O' : 'C A S T E L L O   S P E T T R A L E'/);
    assert.match(a, /const zone = \(p\) => sirika \? 'Sirika'/);
});

test("riagganciati alla rete in un'altra epoca, si arriva da una porta sicura (non alle stesse coordinate)", () => {
    const m = src('public/js/main.js'), e = src('public/js/epoca.js');
    assert.match(m, /const again = !!this\.roomSeen; this\.roomSeen = true;/);
    assert.match(m, /this\.changeEra\(s\.era \|\| 'oggi', again\)/);
    assert.match(m, /this\.epoca\?\.arrive\(again \? era : null\)/);
    assert.match(e, /arrive\(fallback\) \{/);
    assert.match(e, /this\.target \|\| \(fallback === 'sirika' \? USCITA_CHIESA : fallback \? USCITA_CRIPTA : null\)/);
});

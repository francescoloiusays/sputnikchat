// Le stoffe: nomi dei materiali nei GLB e tabella dei tessuti (senza Three.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCloth, CLOTH, weavePattern } from '../public/js/shared/stoffa.js';

test('il nome del materiale dice tessuto e colore', () => {
    assert.deepEqual(parseCloth('stoffa_lino_d8c9a8'), { kind: 'lino', color: '#d8c9a8' });
    assert.deepEqual(parseCloth('stoffa_velluto_5a2a6e.001'), { kind: 'velluto', color: '#5a2a6e' });
    assert.equal(parseCloth('legno'), null);
    assert.equal(parseCloth('stoffa_carta_ffffff'), null, 'tessuto sconosciuto');
    assert.equal(parseCloth('stoffa_lino_zz'), null, 'colore sbagliato');
});
test('la tabella dei tessuti segue la skill', () => {
    for (const k of ['lino', 'lana', 'velluto', 'cotone', 'cuoio']) assert.ok(CLOTH[k], k);
    assert.equal(CLOTH.lino.weave, 'plain'); assert.equal(CLOTH.lino.pitch, 0.0016);
    assert.equal(CLOTH.lana.weave, 'twill'); assert.ok(CLOTH.lana.thin < CLOTH.lino.thin, 'la lana non lascia passare la luce');
    for (const [k, c] of Object.entries(CLOTH)) {
        assert.ok(c.sheen > 0 && c.sheen <= 1, k);
        if (c.weave !== 'none') assert.equal(c.nt % { plain: 2, twill: 3, satin: 5 }[c.weave], 0, `${k}: NT multiplo della ripetizione`);
    }
});
test('intrecci: tela, saia, raso', () => {
    assert.equal(weavePattern('plain', 0, 0), false); assert.equal(weavePattern('plain', 1, 0), true);
    // saia 2/1: il filo d'ordito sta sopra due volte su tre, la diagonale scorre
    const tw = [0, 1, 2].map(b => weavePattern('twill', 0, b));
    assert.equal(tw.filter(Boolean).length, 2);
    assert.equal(weavePattern('twill', 1, 1), weavePattern('twill', 0, 2));
    // raso a 5: l'ordito sta sopra 4 volte su 5
    assert.equal([0, 1, 2, 3, 4].map(b => weavePattern('satin', 0, b)).filter(Boolean).length, 4);
});

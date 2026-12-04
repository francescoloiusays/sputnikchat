// =====================================================================
//  LE STOFFE (senza Three.js: la usano stoffa.js e i test)
//  Nei modelli di Blender le stoffe hanno materiali chiamati
//  stoffa_<tessuto>_<colore esadecimale>: il gioco li sostituisce con
//  un materiale tessuto vero (trama, lucentezza, luce passante).
//  Valori dalla skill 3d-cloth-material (lino, lana) e scelti a
//  occhio entro quelle regole per cotone, velluto e cuoio.
// =====================================================================

// weave: intreccio; nt: fili per tessera (multiplo della ripetizione); pitch: passo del filo (m)
// S: forza del rilievo nella cottura; nScale: normalScale; thin: quanta luce passa da dietro
export const CLOTH = {
    lino: { weave: 'plain', nt: 32, pitch: 0.0016, S: 2.6, nScale: 1.15, rough: 0.9, sheen: 0.55, sheenR: 0.55, thin: 0.6, twist: 0.12 },
    cotone: { weave: 'plain', nt: 32, pitch: 0.0011, S: 2.2, nScale: 0.9, rough: 0.86, sheen: 0.45, sheenR: 0.5, thin: 0.45, twist: 0.1 },
    lana: { weave: 'twill', nt: 24, pitch: 0.0026, S: 2.9, nScale: 1.45, rough: 0.96, sheen: 1.0, sheenR: 0.82, thin: 0.06, twist: 0.14 },
    velluto: { weave: 'satin', nt: 40, pitch: 0.0007, S: 1.2, nScale: 0.5, rough: 0.8, sheen: 1.0, sheenR: 0.4, thin: 0.05, twist: 0 },
    cuoio: { weave: 'none', nt: 0, pitch: 0.004, S: 1.4, nScale: 0.7, rough: 0.62, sheen: 0.15, sheenR: 0.5, thin: 0.0001, twist: 0 },
};

// stoffa_<tessuto>_<rrggbb>, con l'eventuale .001 di Blender in coda
export function parseCloth(name) {
    const m = /^stoffa_([a-z]+)_([0-9a-f]{6})(?:\.\d+)?$/i.exec(name || '');
    if (!m || !CLOTH[m[1].toLowerCase()]) return null;
    return { kind: m[1].toLowerCase(), color: '#' + m[2].toLowerCase() };
}

// l'ordito (filo A) sta sopra la trama (filo B)?  tela (A+B)&1, saia 2/1 (A+B)%3<2, raso a 5 (2A+B)%5≠0
export function weavePattern(weave, A, B) {
    if (weave === 'plain') return ((A + B) & 1) === 1;
    if (weave === 'twill') return (A + B) % 3 < 2;
    if (weave === 'satin') return (2 * A + B) % 5 !== 0;
    return false;
}

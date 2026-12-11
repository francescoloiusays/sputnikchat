// =====================================================================
//  LIBRO V · SIRIKA – L'ISOLA DEL SOLE
//  La stessa isola, tanto tempo fa: al posto del castello l'anfiteatro,
//  al posto del cimitero il parco giochi, la chiesa intera dove oggi c'è
//  la cappella, le botteghe diventano negozi, il bazar un chiringuito;
//  a est la Città dei Sassi con la casa della signora. E la gente.
//  Si carica solo quando l'isola è in epoca 'sirika' (regions/index.js).
// =====================================================================
import * as THREE from 'three';
import { makeKit } from '../sirika/kit.js';
import { buildAnfiteatro } from '../sirika/anfiteatro.js';
import { buildParco } from '../sirika/parco.js';
import { buildChiesa } from '../sirika/chiesa.js';
import { buildNegozi } from '../sirika/negozi.js';
import { buildSassi } from '../sirika/sassi.js';
import { buildGente } from '../sirika/gente.js';
import { buildAlberi } from '../sirika/alberi.js';
import { buildNebbia } from '../sirika/nebbia.js';

export function buildSirika(app, tier) {
    const group = new THREE.Group();
    group.name = 'Sirika';
    const K = makeKit(app, group, tier);
    const t0 = performance.now();
    buildAnfiteatro(K);
    buildParco(K);
    buildChiesa(K);
    buildNegozi(K);
    buildSassi(K);
    buildAlberi(K);   // dopo gli edifici: dove c'è un edificio l'albero non c'è
    buildNebbia(K);   // i colli verso le Terre Nuove e il Bosco finiscono nella nebbia
    K.finish();
    const gente = buildGente(K);
    group.userData.buildMs = Math.round(performance.now() - t0);
    group.userData.gente = gente.n;
    return {
        group,
        dispose() { K.dispose(); group.removeFromParent(); },
    };
}

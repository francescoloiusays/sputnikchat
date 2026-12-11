// =====================================================================
//  LIBRO V · SIRIKA – L'ISOLA DEL SOLE
//  La stessa isola, tanto tempo fa: al posto del castello l'anfiteatro,
//  al posto del cimitero il parco giochi, le botteghe diventano negozi,
//  il bazar un chiringuito; a est la Città dei Sassi con la casa di Lux.
//  Si carica solo quando l'isola è in epoca 'sirika' (regions/index.js).
// =====================================================================
import * as THREE from 'three';

export function buildSirika(app, tier) {
    const group = new THREE.Group();
    group.name = 'Sirika';
    return {
        group,
        dispose() {
            group.traverse(o => { o.geometry?.dispose?.(); const m = o.material; if (m) for (const x of [].concat(m)) { x.map?.dispose?.(); x.dispose?.(); } });
        },
    };
}

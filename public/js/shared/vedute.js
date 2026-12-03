// =====================================================================
//  LE VEDUTE FISSE (prove del fotorealismo)
//  Tre inquadrature del Molo, sempre le stesse, per confrontare il
//  prima e il dopo: ?vista=molo1 nell'indirizzo (con ?ora= e ?meteo=).
// =====================================================================
export const VEDUTE = {
    // dal piede del sentiero verso la punta del Molo, all'altezza di chi cammina
    molo1: { pos: [0.6, 2.2, 83.5], look: [0, 1.0, 100] },
    // dall'acqua accanto al pontile, bassa
    molo2: { pos: [7, 1.0, 94], look: [-1, 0.6, 97.5] },
    // dalla punta verso l'isola
    molo3: { pos: [0.4, 2.3, 100.6], look: [0, 3.0, 60] },
};
export function vistaFromUrl(search) {
    const v = new URLSearchParams(search || '').get('vista');
    return VEDUTE[v] ? v : null;
}

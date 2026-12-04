// =====================================================================
//  LE VEDUTE FISSE (prove del fotorealismo)
//  Inquadrature del Molo e della Piazza, sempre le stesse, per confrontare il
//  prima e il dopo: ?vista=molo1 nell'indirizzo (con ?ora= e ?meteo=).
// =====================================================================
export const VEDUTE = {
    // dal piede del sentiero verso la punta del Molo, all'altezza di chi cammina
    molo1: { pos: [0.6, 2.2, 83.5], look: [0, 1.0, 100] },
    // dall'acqua accanto al pontile, bassa
    molo2: { pos: [7, 1.0, 94], look: [-1, 0.6, 97.5] },
    // dalla punta verso l'isola
    molo3: { pos: [0.4, 2.3, 100.6], look: [0, 3.0, 60] },
    // la Piazza: dal lato da cui si entra nel gioco, verso l'obelisco
    piazza1: { pos: [0.8, 3.3, 28], look: [0, 3.0, 14] },
    // l'obelisco e il suo tabellone, da vicino
    piazza2: { pos: [2.6, 3.0, 21.5], look: [0, 3.9, 14] },
    // le facciate delle botteghe, col sagrato e la porta
    forgia_fuori: { pos: [-7.5, 3.0, 16], look: [-19, 2.8, 9.5] },
    sartoria_fuori: { pos: [7.5, 3.0, 16], look: [19, 2.8, 9.5] },
    // dentro: da un angolo vicino alla porta verso il fondo (il giocatore entra nella bottega)
    forgia_dentro: { pos: [-18.2, 3.2, 7.2], look: [-23.5, 2.3, 12], inside: 'forgia' },
    sartoria_dentro: { pos: [18.2, 3.2, 12.8], look: [23.5, 2.3, 8], inside: 'sartoria' },
};
export function vistaFromUrl(search) {
    const v = new URLSearchParams(search || '').get('vista');
    return VEDUTE[v] ? v : null;
}

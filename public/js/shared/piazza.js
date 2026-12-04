// =====================================================================
//  LA PIAZZA IN ALTA DEFINIZIONE (senza Three.js: la usano le regioni
//  e i test). File per livello, porte delle botteghe, pozzanghere,
//  finestre, quando caricare le regioni vicine e quando cambiare
//  l'interno vecchio con quello nuovo.
// =====================================================================

// Telefono non scarica niente; Ultra usa i file di Splendida (come il Molo)
const TIERS = { leggera: 'leggera', splendida: 'splendida', ultra: 'splendida' };
export function piazzaUrl(tier, part) {
    const t = TIERS[tier];
    return t ? `/models/piazza/${t}/${part}.glb` : null;
}

// le botteghe come in world.js (WORLD.SHOPS): qui copiate, perché world.js importa Three.js
export const SHOPS = {
    forgia: { x: -21, z: 10, ry: Math.PI / 2, h: 1.6 },
    sartoria: { x: 21, z: 10, ry: -Math.PI / 2, h: 1.6 },
};
export const SHOP_SIZE = { w: 8, d: 7, h: 3.8 };
// il centro della porta (locale 0, SD/2) nel mondo, come toWorld in world.js
const toWorld = (S, lx, lz) => ({ x: S.x + lx * Math.cos(S.ry) + lz * Math.sin(S.ry), z: S.z - lx * Math.sin(S.ry) + lz * Math.cos(S.ry) });
export const DOORS = Object.fromEntries(Object.entries(SHOPS).map(([id, S]) => [id, toWorld(S, 0, SHOP_SIZE.d / 2)]));

// una regione si carica sotto lim e si libera oltre lim + margine; near: regioni piccole che arrivano solo vicino
export function regionAction(state, d, near, large) {
    const lim = near ?? large;
    if (state === 'off' && d < lim) return 'load';
    if (state === 'on' && d > lim + (near != null ? 30 : 60)) return 'unload';
    return null;
}

// le pozzanghere si riempiono in fretta e asciugano piano; sotto la neve non ci sono
const FILL = 0.02, DRY = 0.004;
export function puddleStep(level, rain, cover, dt) {
    const target = Math.max(0, Math.min(1, rain * (1 - cover)));
    if (level < target) return Math.min(target, level + FILL * dt);
    return Math.max(target, level - DRY * dt);
}

// l'interno nuovo prende il posto del vecchio solo quando il giocatore non ci sta dentro
export const canSwapInterior = (insideId, shopId) => insideId !== shopId;
// gli interni nuovi si disegnano da dentro e vicino alla porta (da cui si vede dentro)
export const interiorShown = (insideId, shopId, distDoor) => insideId === shopId || (insideId == null && distDoor < 9);

// quanto si accende la stanza dietro il vetro: col buio, e nella forgia tremola col fuoco
export function windowGlow(torchK, shop, t) {
    const g = 0.15 + 0.85 * torchK;
    return shop === 'forgia' ? g * (1 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 2.1)) : g;
}

// la piazza nuova entra in mezzo secondo
export function fadeIn(t, dur = 0.5) {
    const x = Math.max(0, Math.min(1, t / dur));
    return x * x * (3 - 2 * x);
}

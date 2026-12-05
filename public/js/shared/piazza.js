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
// il cambio una volta sola: step(dentro, pronto) spegne i mobili vecchi (hide(old, true)) appena si può;
// pronto = la Piazza HD è arrivata (i muri vecchi sono spenti): se non lo è più, i mobili vecchi tornano; restore() li rende
export function interiorSwapper(shopId, old, hide) {
    let done = false;
    return {
        get done() { return done; },
        step(insideId, ready = true) {
            if (!ready) { if (done) { done = false; hide(old, false); } return false; }
            if (!done && canSwapInterior(insideId, shopId)) { done = true; hide(old, true); }
            return done;
        },
        restore() { if (done) { done = false; hide(old, false); } },
    };
}
// gli interni nuovi si disegnano da dentro e da fuori finché la regione c'è (near 25 + 30): dalla porta aperta si vede dentro
export const SHOP_NEAR = 25;
export const interiorShown = (insideId, shopId, distDoor) => insideId === shopId || (insideId == null && distDoor < SHOP_NEAR + 30);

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

// --- IL LASTRICATO: la piazza, un sagrato davanti a ogni porta e un vialetto che li unisce ---
export const PLAZA = { x: 0, z: 14, r: 11.2, h: 1.5 };
const FORE = { w: 2, z0: 3.4, z1: 6.5 };          // sagrato in coordinate locali della bottega (la porta è a lz 3,5)
const PATH_HALF = 1.1;
const ramp = (e) => { const t = Math.max(0, Math.min(1, (e + 0.4) / 0.6)); return 1 - t * t * (3 - 2 * t); };   // 1 dentro, 0 oltre 20 cm fuori
const localOf = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.ry), s = Math.sin(S.ry); return [dx * c - dz * s, dx * s + dz * c]; };
const segDist = (px, pz, ax, az, bx, bz) => {
    const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(px - ax - vx * t, pz - az - vz * t);
};
// i vialetti: dal bordo della piazza al centro del sagrato
export const PATHS = Object.fromEntries(Object.entries(SHOPS).map(([id, S]) => {
    const f = toWorld(S, 0, FORE.z1);
    const a = Math.atan2(f.z - PLAZA.z, f.x - PLAZA.x), R = PLAZA.r - 0.8;
    return [id, { ax: PLAZA.x + Math.cos(a) * R, az: PLAZA.z + Math.sin(a) * R, bx: f.x, bz: f.z }];
}));
export const PAVE_BOUNDS = { x0: -19, x1: 19, z0: 1.5, z1: 26.5 };
// quanto c'è lastricato in (x, z): 1 pieno, 0 niente; il bordo frastagliato lo fa lo shader
export function paveWeight(x, z) {
    let e = Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r;
    for (const [id, S] of Object.entries(SHOPS)) {
        const [lx, lz] = localOf(S, x, z);
        e = Math.min(e, Math.max(Math.abs(lx) - FORE.w, FORE.z0 - lz, lz - FORE.z1));
        const P = PATHS[id];
        e = Math.min(e, segDist(x, z, P.ax, P.az, P.bx, P.bz) - PATH_HALF);
    }
    return ramp(e);
}

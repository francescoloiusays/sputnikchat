// =====================================================================
//  IL MOLO (senza Three.js: lo usano world.js, la regione HD e i test)
//  MOLO_DECK: il piano del pontile, lo stesso del collider in world.js.
//  moloCut: la riva scende sotto il pontile, così l'acqua ci arriva
//  sotto come in un molo vero (prima il pontile poggiava sulla sabbia).
// =====================================================================
export const MOLO_DECK = { x: 0, z0: 86, z1: 100, w: 2.6, y: 0.70 };

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// il fondo sotto il pontile: 1 m sopra l'acqua al piede, -1 m a z 95, -1,9 m in punta
export function moloCut(x, z, h) {
    const w = (1 - smooth(5, 10, Math.abs(x - MOLO_DECK.x))) * smooth(84, 87, z) * (1 - smooth(108, 118, z));
    if (w <= 0) return h;
    const target = 1.0 - 0.21 * (z - MOLO_DECK.z0);
    return Math.min(h, h + (target - h) * w);
}

// il Molo HD: Telefono non lo scarica; Ultra usa i file di Splendida
export function moloUrl(tier) {
    if (tier === 'telefono' || !tier) return null;
    return `/models/molo/${tier === 'leggera' ? 'leggera' : 'splendida'}/molo.glb`;
}

// =====================================================================
//  I LIVELLI DI QUALITÀ (Opzioni)
//  Quattro livelli, dal telefono al PC potente. Ognuno dice cosa si
//  accende: ombre, effetti, risoluzione delle texture, acqua, raggi di
//  luce, nebbia volumetrica, e se scaricare i modelli in alta definizione.
// =====================================================================

export const QUALITY = {
    telefono: { name: 'Telefono', sub: 'più fluida', pixelRatio: 1, antialias: false, shadows: false, shadowSize: 0, bloom: false, gtao: false, texRes: 512, water: 'base', rays: false, volumeFog: false, moloHD: false },
    leggera: { name: 'Leggera', sub: 'PC semplici', pixelRatio: 1, antialias: true, shadows: true, shadowSize: 1024, bloom: true, gtao: false, texRes: 1024, water: 'base', rays: false, volumeFog: false, moloHD: true },
    splendida: { name: 'Splendida', sub: 'ombre e riflessi', pixelRatio: 1.5, antialias: true, shadows: true, shadowSize: 2048, bloom: true, gtao: true, texRes: 2048, water: 'riflessi', rays: true, volumeFog: false, moloHD: true },
    ultra: { name: 'Ultra', sub: 'il massimo', pixelRatio: 2, antialias: true, shadows: true, shadowSize: 4096, bloom: true, gtao: true, texRes: 4096, water: 'pieno', rays: true, volumeFog: true, moloHD: true },
};
export const QUALITY_IDS = Object.keys(QUALITY);

// dall'impostazione salvata (anche quelle vecchie, «alta» e «bassa») al livello
export function qualityOf(saved, isMobile) {
    if (saved === 'alta') return 'splendida';
    if (saved === 'bassa') return 'telefono';
    if (QUALITY[saved]) return saved;
    return isMobile ? 'telefono' : 'splendida';
}
// i livelli «belli»: ciò che prima era la qualità alta
export const isHigh = (id) => id === 'splendida' || id === 'ultra';

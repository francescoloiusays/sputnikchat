// =====================================================================
//  CHI ENTRA NEL RIFLESSO DELL'ACQUA (Splendida e Ultra)
//  Senza three: si prova in node.
//  c.reflect   marcato userData.reflect (il Molo HD, le barche): sempre
//  c.include   chiesto da chi riflette (le pozzanghere: la Piazza HD): sempre
//  c.cell      gruppo di una cella dello streaming (sta all'origine):
//              decide la distanza della sua sfera, c.cellDist
//  altrimenti  solo i gruppi messi lì (personaggi, oggetti) entro R
// =====================================================================
export function hideInMirror(c, R) {
    if (c.reflect || c.include) return false;
    if (c.cell) return c.cellDist > R;
    return !(c.isGroup && c.posLenSq > 1 && c.dist < R);
}

// uno specchio piano che si ridisegna una volta ogni 'every' fotogrammi e solo per la telecamera del gioco:
// tick() a ogni fotogramma; turn(principale) dice se questa chiamata di onBeforeRender deve disegnare
// (onBeforeRender scatta anche dentro le passate di altri specchi, con la loro telecamera)
export function mirrorTicker(every = 2) {
    let n = -1, due = false;
    return {
        tick() { n++; due = n % every === 0; },
        turn(isMain) { if (!isMain || !due) return false; due = false; return true; },
    };
}

// =====================================================================
//  CHI ENTRA NEL RIFLESSO DELL'ACQUA (Splendida e Ultra)
//  Senza three: si prova in node.
//  c.reflect   marcato userData.reflect (il Molo HD, le barche): sempre
//  c.cell      gruppo di una cella dello streaming (sta all'origine):
//              decide la distanza della sua sfera, c.cellDist
//  altrimenti  solo i gruppi messi lì (personaggi, oggetti) entro R
// =====================================================================
export function hideInMirror(c, R) {
    if (c.reflect) return false;
    if (c.cell) return c.cellDist > R;
    return !(c.isGroup && c.posLenSq > 1 && c.dist < R);
}

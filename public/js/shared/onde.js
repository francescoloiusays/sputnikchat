// =====================================================================
//  LE ONDE DELLA LAGUNA (senza Three.js: le usano lo shader dell'acqua,
//  le barche che galleggiano e i test)
//  Tre onde lunghe e basse: [kx, kz, velocità, ampiezza]. Lo shader
//  (acqua.js) è generato da questi stessi numeri, così l'acqua che si
//  vede e quella che sposta le barche sono la stessa.
// =====================================================================
export const WAVES = [[0.67, 0.44, -1.47, 0.054], [-0.35, 1.11, 1.82, 0.037], [0.75, -1.46, -2.10, 0.022]];
export const WIND_MAX = 0.8;   // la laguna è riparata: con più vento sarebbe mare aperto
export const windGain = (wind) => 0.42 + 0.65 * Math.max(0, Math.min(WIND_MAX, wind));

export function waveHeight(x, z, t, wind = 0.5) {
    let h = 0;
    for (const [kx, kz, rate, amp] of WAVES) h += amp * Math.sin(kx * x + kz * z + rate * t);
    return h * windGain(wind);
}
// la pendenza delle stesse onde → la normale della superficie
export function waveNormal(x, z, t, wind = 0.5) {
    let dx = 0, dz = 0;
    for (const [kx, kz, rate, amp] of WAVES) { const c = amp * Math.cos(kx * x + kz * z + rate * t); dx += c * kx; dz += c * kz; }
    const g = windGain(wind), nx = -dx * g, nz = -dz * g, l = Math.hypot(nx, 1, nz);
    return [nx / l, 1 / l, nz / l];
}
// si guada solo con i piedi nell'acqua: chi cammina sulle assi del Molo, sopra la laguna, no
export const wading = (terrainH, footY, onBridge) => terrainH < -0.05 && !onBridge && footY < 0.1;

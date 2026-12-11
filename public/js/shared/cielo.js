// =====================================================================
//  I NUMERI DEL CIELO (senza Three.js, così si provano da soli)
//  Dall'ora e dal meteo ai parametri dell'atmosfera fisica e alla
//  «vena viola» dell'isola: zero di giorno col sereno, presente al
//  tramonto, all'alba, di notte e nella nebbia.
// =====================================================================
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bell = (h, c, w) => { const d = Math.abs(((h - c + 36) % 24) - 12); return 1 - smooth(0, w, d); };

// S: lo stato di Environment (day 0..1, cloud 0..1, hour 0..24, fogD, rain 0..1)
export function skyParams(S) {
    const day = clamp01(S.day ?? 1), cloud = clamp01(S.cloud || 0), rain = clamp01(S.rain || 0);
    const dusk = Math.max(bell(S.hour ?? 12, 19, 1.6), 0.8 * bell(S.hour ?? 12, 6, 1.2));   // tramonto (e un po' l'alba)
    const night = 1 - day;
    // Libro V · su Sirika, l'isola del sole: la nebbia è un terzo e la vena viola non c'è
    const fog = smooth(0.0036, 0.008, S.fogD ?? 0.0029) * (S.sirika ? 0.35 : 1);            // più fitta della foschia di giorno
    const violet = S.sirika ? 0 : clamp01(Math.max(0.5 * dusk, 0.55 * night, 0.45 * fog));
    return {
        turbidity: 2.2 + cloud * 5 + rain * 6 + fog * 4,
        rayleigh: 1.1 * (1 - cloud * 0.55) + 0.6 * dusk,
        mie: 0.004 + rain * 0.012 + fog * 0.01,
        mieG: 0.62 + 0.1 * (1 - cloud),
        violet: +violet.toFixed(4),
    };
}

// =====================================================================
//  LIBRO V · SIRIKA – L'ISOLA DEL SOLE (client + server, senza Three.js)
//  La stessa isola in un'altra epoca: ci si entra dalla cripta del
//  cimitero, se ne esce dalla casetta del parco giochi. Qui stanno le
//  regole che servono a tutti: le stanze del server, i confini, l'età
//  del bambino, le parti del finale, chi c'è sul molo, la dedica.
// =====================================================================
import { L2_CHAPTERS, L2_SPOTS, L4_END, L5_END, l2Step } from './libro2.js';
import { NPCS } from './lore.js';

// copiati da world.js (WORLD), che importa Three.js: li controlla il test
export const ISOLA = {
    MAIN: { x: 0, z: 20, r: 74 },
    ISLET: { x: 0, z: -104, r: 34 },
    BRIDGE: { x: 0, z0: -33, z1: -79, w: 3.4 },
    CEMETERY: { x: -33, z: 40 },
};

// --- I LUOGHI ---
// davanti alla porta della cripta decorativa (rovine.js: dietro il recinto, la porta guarda il cimitero)
export const CRIPTA = { x: -33, z: 32.3, r: 2.5 };
// la casetta del parco giochi sta dove oggi c'è la cripta
export const CASETTA = { x: -33, z: 33.8, r: 2.5 };
// la chiesa intera, dove oggi c'è la cappella in rovina
export const CHIESA = { x: 30, z: 52 };
// la Città dei Sassi: case scavate nel pendio a est della piazza, verso le Terre Nuove
export const SASSI = { x: 45, z: 25, r: 9 };
export const CASA_LUX = { x: 47, z: 28, r: 3 };

export const SIRIKA_PLACES = [
    { x: 0, z: -104, ic: 'trophy', label: 'Anfiteatro' },
    { x: -33, z: 40, ic: 'orb', label: 'Parco giochi' },
    { x: CHIESA.x, z: CHIESA.z, ic: 'altar', label: 'Chiesa' },
    { x: -21, z: 10, ic: 'scales', label: 'Negozietto' },
    { x: 21, z: 10, ic: 'needle', label: 'Negozio' },
    { x: 17, z: 36, ic: 'fuoco', label: 'Chiringuito' },
    { x: 0, z: 14, ic: 'map', label: 'Piazza' },
    { x: 0, z: 95, ic: 'wave', label: 'Molo' },
    { x: SASSI.x, z: SASSI.z, ic: 'door', label: 'Città dei Sassi' },
];

// la casa della signora alla Città dei Sassi (sirika/sassi.js la costruisce): la signora aspetta fuori,
// accanto alla porta (1,6 m di lato, 0,8 m davanti: chi entra le passa a fianco), guardando come lei (N.ry)
export function casaSassi(N, w = 4.6, d = 5, h = 3.0, T = 0.35) {
    const ry = N.ry, c = Math.cos(ry), s = Math.sin(ry);
    const lxN = 1.6, lzN = d / 2 + 0.8;   // dove sta la signora, nelle coordinate della casa
    const x = N.x - (lxN * c + lzN * s), z = N.z - (-lxN * s + lzN * c);
    const L = (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
    return { x, z, ry, w, d, h, T, door: L(0, d / 2), oven: L(-1.0, -d / 2 + T + 0.7) };
}

// il nome del posto in alto (al posto di quelli di oggi: niente Cappella, Cimitero o Castello su Sirika)
const ZONE = [
    [0, -91, 22, 'Anfiteatro'],
    [-21, 10, 6.5, 'Il negozietto di Vito'],
    [21, 10, 6.5, 'Da Teresa'],
    [17, 36, 7, 'Il chiringuito di Peppe'],
    [CHIESA.x, CHIESA.z, 9.5, 'La chiesa di Sirika'],
    [-33, 40, 13, 'Parco giochi'],
    [SASSI.x, SASSI.z, 14, 'La Città dei Sassi'],
    [0, 14, 12, 'La piazza'],
];
export function sirikaZone(x, z) {
    for (const [cx, cz, r, name] of ZONE) if (Math.hypot(x - cx, z - cz) < r) return name;
    if (z > 82 && Math.abs(x) < 6) return 'Il molo';
    return "Sirika – l'isola del sole";
}

// --- LE STANZE DEL SERVER ---
// durante il libro Sirika è solo tua; finito il libro è di tutti quelli che l'hanno finito
export const eraOfRoom = (room) => (typeof room === 'string' && (room === 'sirika' || room.startsWith('sirika:')) ? 'sirika' : 'oggi');
export const sirikaRoom = (pid, finito) => (finito ? 'sirika' : 'sirika:' + pid);
export const bookVDone = (p) => (p?.libro2?.ch ?? 0) >= L5_END && L5_END > L4_END;
// al login: su Sirika solo chi ha finito il libro e l'ha scelta come casa; a metà libro sempre sull'isola di oggi
export const homeRoom = (p) => (bookVDone(p) && p.epoca === 'sirika' ? 'sirika' : 'pub');

// Sirika tranquilla: gli eventi permessi su Sirika. Tutto il resto si fa sull'isola di oggi.
export const SIRIKA_OK = new Set([
    'chat', 'mv', 'emote', 'hello', 'profile:get', 'profile:update', 'players:get', 'lb:get', 'collection:get', 'save:now',
    'title:set', 'talent:add', 'talent:reset', 'equip', 'friend:request', 'friend:respond', 'friend:remove',
    'fish:cast', 'fish:reel', 'l2:act', 'npc:talk', 'cook:start', 'cook:done',
    'auth:link', 'auth:password', 'trade:cancel', 'duel:unwatch', 'story:seen',   // l'account si crea ovunque; ciò che era aperto si chiude
    'era:enter', 'era:leave', 'era:home', 'sirika:buy', 'disconnect',
]);
export const SIRIKA_NO = "Su Sirika no: questo si fa sull'isola di oggi.";

// --- FIN DOVE SI VA ---
// l'isola grande (fin dove si nuota), il ponte e l'isolotto; i colli verso le Terre Nuove e il Bosco finiscono nella nebbia
const WALL_MSG = 'Più in là, da bambino, non ci andavi.';
const X_MIN = -68, X_MAX = 66;
function sirikaInside(x, z) {
    const { MAIN, ISLET, BRIDGE } = ISOLA;
    if (Math.hypot(x - ISLET.x, z - ISLET.z) < ISLET.r + 10) return true;
    if (Math.abs(x - BRIDGE.x) < BRIDGE.w + 6 && z <= BRIDGE.z0 + 2 && z >= BRIDGE.z1 - 2) return true;
    return x > X_MIN && x < X_MAX && Math.hypot(x - MAIN.x, z - MAIN.z) < MAIN.r + 14;
}
export function sirikaWall(x, z) {
    if (sirikaInside(x, z)) return null;
    const { MAIN } = ISOLA;
    // si torna indietro lungo la linea verso il centro dell'isola, finché si è dentro (con un metro di margine)
    const d = Math.hypot(x - MAIN.x, z - MAIN.z) || 1;
    for (let t = 1; t <= d; t += 0.5) {
        const k = 1 - t / d, px = MAIN.x + (x - MAIN.x) * k, pz = MAIN.z + (z - MAIN.z) * k;
        const k2 = 1 - (t + 1) / d, qx = MAIN.x + (x - MAIN.x) * k2, qz = MAIN.z + (z - MAIN.z) * k2;
        if (sirikaInside(px, pz) && sirikaInside(qx, qz)) return { x: qx, z: qz, msg: WALL_MSG };
    }
    return { x: MAIN.x, z: MAIN.z, msg: WALL_MSG };
}

// --- IL BAMBINO CHE CRESCE ---
const AGES = [6, 9, 12, 15, 15];
export function kidAge(st) {
    const i = (st?.ch ?? 0) - L4_END;
    if (i < 0) return 6;
    return AGES[i] ?? 15;
}
const KID = {
    6: { k: 0.62, top: '#e8c547', bottom: '#3a5a8a' },
    9: { k: 0.72, top: '#d9534f', bottom: '#3a5a8a' },
    12: { k: 0.82, top: '#4a90c2', bottom: '#2f3d52' },
    15: { k: 0.93, top: '#f2efe6', bottom: '#2f3d52' },
};
// le tue fattezze, più piccole, con i vestiti di tutti i giorni (niente barba prima dei 15 anni)
export function kidAppearance(app, age, top) {
    const K = KID[age] || KID[15];
    return {
        ...app,
        height: (app?.height ?? 1) * K.k,
        topStyle: 'giacca', top: top || K.top, bottom: K.bottom, shoes: '#e8e4dc',
        beard: age >= 15 ? (app?.beard === 'folta' ? 'pizzetto' : app?.beard ?? 'nessuna') : 'nessuna',
    };
}

// --- IL FINALE ---
// le tre scelte (capitoli V·2, V·3, V·4) decidono tre pezzi della partenza; una risposta mancante vale 0
export function finaleOf(ans) {
    const a = (i) => (ans?.[L4_END + i] === 1 ? 1 : 0);
    return { bimbo: a(1), mano: a(2), parole: a(3) };
}
// chi c'è sul molo: i personaggi che hai incontrato nei libri (in ordine), più Rob se hai fatto il suo ramo
export function metOnDock(p) {
    const out = [];
    const add = (id) => { if (id && id !== 'traghettatore' && id !== 'lux' && !out.includes(id)) out.push(id); };
    if ((p?.rob?.ch ?? 0) >= 1) add('rob');
    const upTo = Math.min(p?.libro2?.ch ?? 0, L4_END);
    for (let i = 0; i < upTo; i++) for (const S of L2_CHAPTERS[i].steps) if (S.who && (S.k === 'talk' || S.k === 'give' || S.k === 'answer')) add(S.who);
    return out.slice(0, 16);
}

// --- LA CHIESA (la prima volta su Sirika: chiesa-scena.js) ---
// [inizio, fine, chi parla, battuta]; chi: null = la voce del ricordo, 'nonna' = la signora (che non dice il suo nome)
export const CHIESA_LEN = 64;
export const CHIESA_SUBS = [
    [1.5, 5.5, null, "Tanto tempo fa, l'isola aveva un altro nome. E tu avevi sei anni."],
    [8, 12.5, null, 'La domenica la chiesa era piena. E tu ti sedevi sempre accanto a lei.'],
    [15, 19.5, 'nonna', 'Non dondolare le gambe, che il Signore ti vede.'],
    [21, 25.5, 'nonna', 'Vieni qua. Il colletto, sempre storto.'],
    [27, 31, 'nonna', 'Ecco. Così va bene.'],
    [34, 38.5, 'nonna', 'Tieni. Ma piano, che la carta fa rumore.'],
    [40.5, 44.5, 'nonna', 'E non dirlo a nessuno.'],
    [48, 53, null, 'Ti guardava così: come se fossi la cosa più bella della domenica.'],
    [56, 60.5, null, "Poi la porta si apriva, e fuori c'era il sole."],
];

// --- LA PARTENZA (partenza.js: il prologo al contrario) ---
// i tre pezzi che cambiano con le scelte (finaleOf): 0 / 1
export const FINALE_TXT = {
    // capitolo V·2: che cosa fa il bambino che eri, sul molo
    bimbo: [
        "Il bambino che eri teneva la mano della nonna, e con l'altra salutava. Piano, come si saluta chi torna.",
        'Il bambino che eri lasciò la mano della nonna e corse fino in fondo al molo. Lì si fermò, e salutò con tutte e due le braccia.',
    ],
    // capitolo V·3: che cosa hai in mano, sulla barca
    mano: [
        "In mano avevi il biglietto dello spettacolo d'estate, piegato in quattro. C'era scritto il tuo nome, in alto, per primo.",
        "In mano avevi il pallone di Nico. Te l'aveva lanciato dal molo all'ultimo momento: «Così torni a ridarmelo».",
    ],
    // capitolo V·4: le ultime parole di Lux, dal molo
    parole: [
        "Hai mangiato? Mangia, sulla barca. E torna quando vuoi: la porta adesso la sai aprire.",
        "Lo so che aspettavi me. E sono venuta io, come sempre. C'è il pane, nella tasca. Hai mangiato?",
    ],
};
// [inizio, fine, chi parla, battuta]; una battuta 'bimbo' | 'mano' | 'parole' è il pezzo di FINALE_TXT scelto
export const PARTENZA_LEN = 60;
export const PARTENZA_SUBS = [
    [1.5, 6.5, null, 'Il Molo era lo stesso. La barca anche. Ma stavolta eri tu, a partire.'],
    [8, 13, null, 'mano'],
    [14.5, 18.5, 'traghettatore', 'Siediti. Stavolta la strada la conosci.'],
    [20, 25, null, "Sul molo c'erano tutti: quelli che avevi incontrato, uno per uno."],
    [26.5, 32, null, 'bimbo'],
    [33.5, 39, 'nonna', 'parole'],
    [41, 45.5, 'traghettatore', 'Adesso puoi parlare. La nebbia non si offende più.'],
    [47, 52, null, 'Il bambino che eri restò sul molo. E venne anche con te.'],
    [53.5, 57.5, null, 'Sirika restò nella luce. Tu entrasti nella nebbia.'],
];
export const partenzaLine = (t, f) => (FINALE_TXT[t] ? FINALE_TXT[t][f?.[t] ? 1 : 0] : t);

export const SIRIKA_DEDICA = 'A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.';

// la signora dice il suo nome nel primo passo del capitolo V·5: da lì in poi è Nonna Lux
export const nonnaName = (st) => ((st?.ch ?? 0) > L4_END + 4 || ((st?.ch ?? 0) === L4_END + 4 && (st?.i ?? 0) >= 1) ? 'Nonna Lux' : 'La signora');
// il nome sopra la testa e nell'etichetta «Parla con…» (la signora cambia nome, gli altri no)
export const npcName = (id, st) => (id === 'nonna' ? nonnaName(st) : NPCS[id]?.name || '');
// la porta della cripta si apre quando Lux ti ci manda (capitolo V·1, dopo il primo passo), e resta aperta
export const criptaOpen = (st) => !!st && (st.ch > L4_END || (st.ch === L4_END && (st.i ?? 0) >= 1));
// prova fn finché non riesce (es. una scena che parte solo quando sei libero): true se è partita
export async function riprova(fn, { tries = 120, every = 1500, sleep = (ms) => new Promise(r => setTimeout(r, ms)) } = {}) {
    for (let k = 0; k < tries; k++) {
        if (fn()) return true;
        if (k < tries - 1) await sleep(every);
    }
    return false;
}

// --- IL LISTINO DI SIRIKA: poche cose, solo là (Teresa al negozio, Peppe al chiringuito) ---
export const SIRIKA_SHOP = {
    gelato: { name: 'Un gelato', price: 15, who: ['barista'], msg: 'Fragola e limone. Ti cola sulla mano prima che tu riesca a finirlo.' },
    granita: { name: 'Una granita', price: 20, who: ['barista'], msg: 'Di mandorla. Ti si gela la testa, come diceva lei.' },
    maglietta_rossa: { name: 'Maglietta rossa', price: 60, top: '#c8403a', who: ['negoziante'], msg: 'Teresa te la piega in quattro e ci mette sopra una caramella.' },
    maglietta_azzurra: { name: 'Maglietta azzurra', price: 60, top: '#4a90c2', who: ['negoziante'], msg: 'Azzurra come il mare sotto il molo.' },
    maglietta_gialla: { name: 'Maglietta gialla', price: 60, top: '#e8c547', who: ['negoziante'], msg: 'Gialla come il sole di Sirika. Si vede da lontano: così la signora ti trova.' },
};

// Libro V: in che epoca si fa il passo di adesso (il primo luogo ancora da trovare, il personaggio, i fornelli)
export function stepEra(C, st) {
    const S = C?.steps?.[st.i];
    if (!S) return 'oggi';
    if (S.k === 'find') { const k = S.spots.find(x => !(st.got || []).includes(x)) || S.spots[0]; return L2_SPOTS[k]?.era || 'oggi'; }
    if (S.k === 'cook') return S.dish === 'pane_lontano' ? 'sirika' : 'oggi';
    return NPCS[S.who]?.era || 'oggi';
}
// il filo a metà Libro V, se il passo è nell'altra epoca: da che porta passare
export function eraHint(st, era) {
    if (!st || st.ch < L4_END || st.ch >= L5_END || !l2Step(st)) return '';
    const want = stepEra(L2_CHAPTERS[st.ch], st);
    if (/cripta|casetta/.test(l2Step(st).t || '')) return '';   // il passo lo dice già
    if (want === era) return '';
    return want === 'sirika' ? ' · su Sirika: entra dalla cripta del Cimitero Sommerso' : " · sull'isola di oggi: esci dalla casetta del parco giochi";
}

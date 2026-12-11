// =====================================================================
//  LIBRO V · LA GENTE DI SIRIKA
//  Passanti in piazza e lungo il sentiero del molo, bambini al parco,
//  clienti davanti al negozio di Teresa e al bancone di Peppe, ragazzi
//  sul palco dell'anfiteatro. Nessuno ha un nome: è la folla di allora.
//  Camminano su giri fissi (niente ricerca del sentiero), si guardano
//  solo da vicino; su Telefono sono la metà.
// =====================================================================
import { Character } from '../character.js';
import { characterLod } from '../engine/stream.js';

const SKIN = ['#f3d2b3', '#e8c9a8', '#d9a77c', '#b47a52', '#8a5a3a'];
const HAIRC = ['#2a1a10', '#5a3a2a', '#8a6a3a', '#d8b070', '#1a1210', '#b0aaa0'];
const TOPS = ['#e8c547', '#c8403a', '#4a90c2', '#f2efe6', '#3a8a5a', '#e88aa0', '#e8a83a', '#8fc4e8'];
const BOTS = ['#3a5a8a', '#2f3d52', '#e8e0d0', '#5a4a3a', '#c8b89a'];
const pick = (r, a) => a[Math.floor(r() * a.length)];

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// (i bambini li rimpicciolisce look.kid, in Character: qui tutti hanno l'altezza di un adulto)
function look(r, kid) {
    const f = r() < 0.5;
    return {
        ...(f ? { sex: 'f' } : {}), species: 'umano', build: pick(r, ['snello', 'medio', 'robusto']),
        height: 0.9 + r() * 0.16, skin: pick(r, SKIN), eyes: pick(r, ['tondi', 'sottili', 'luminosi', 'fieri', 'assonnati']),
        eyeColor: '#4a3020', mouth: 'sorriso', hair: pick(r, f ? ['lunghi', 'codino', 'corti'] : ['corti', 'ciuffo', 'calvo', 'corti']),
        hairColor: kid ? pick(r, HAIRC.slice(0, 5)) : pick(r, HAIRC), beard: !f && !kid && r() < 0.3 ? pick(r, ['baffi', 'pizzetto', 'folta']) : 'nessuna',
        topStyle: kid ? 'giacca' : pick(r, ['giacca', 'tunica', 'veste']), top: pick(r, TOPS), bottom: pick(r, BOTS), shoes: '#e8e4dc',
    };
}

// i giri: [x, z] in metri; chi sta fermo ha un punto solo e il verso (ry)
const LOOP = (cx, cz, r, n = 10) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * r, cz + Math.sin(i / n * Math.PI * 2) * r]);
const WALKS = [
    { path: LOOP(0, 14, 8.5), sp: 1.1 },
    { path: LOOP(0, 14, 8.5).reverse(), sp: 1.0, t0: 9 },
    { path: [[0, 26], [0, 50], [1, 70], [0.5, 88], [1, 70], [0, 50]], sp: 1.2 },
    { path: [[-6, 24], [-20, 30], [-28, 36], [-20, 30]], sp: 1.1 },
    { path: [[8, 24], [14, 30], [12, 40], [20, 46], [26, 44], [14, 30]], sp: 1.0 },
    { path: LOOP(-31, 42, 3.2, 8), sp: 2.2, kid: 6 },
    { path: LOOP(-35, 39, 2.4, 8).reverse(), sp: 2.0, kid: 9 },
    { path: [[0, -60], [0, -40], [0, -25], [0, -40]], sp: 1.1 },
];
const STANDS = [
    { at: [17.6, 9.2], ry: Math.PI / 2 }, { at: [17.9, 10.4], ry: Math.PI / 2 + 0.3 }, { at: [17.2, 13.6], ry: Math.PI / 2 - 0.2 },   // davanti a Teresa
    { at: [12.7, 34.0], ry: Math.PI / 2 }, { at: [12.7, 36.1], ry: Math.PI / 2 },                                                      // al bancone di Peppe
    { at: [-2.5, -82.5], ry: Math.PI, kid: 12 }, { at: [2.4, -82.8], ry: Math.PI + 0.3, kid: 12 },                                  // sul palco, alle prove
    { at: [27.5, 42.5], ry: 0.4 }, { at: [-17.2, 12.6], ry: Math.PI / 2, kid: 9 },                                                  // fuori dalla chiesa, davanti ai giocattoli
];

export function buildGente(K) {
    const { app, W } = K, r = rng(4242), few = !W.alta;
    const list = [];
    // i bambini passano da look.kid: sennò l'altezza verrebbe alzata a quella di un adulto basso
    const mk = (kid) => { const ch = new Character(look(r, kid), kid ? { kid, top: pick(r, TOPS) } : {}, {}); K.group.add(ch.root); K.people.push(ch); return ch; };
    WALKS.forEach((wk, i) => {
        if (few && i % 2) return;
        const segs = []; let L = 0;
        for (let k = 0; k < wk.path.length; k++) { const a = wk.path[k], b = wk.path[(k + 1) % wk.path.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s: L }); L += l; }
        list.push({ ch: mk(wk.kid), segs, L, sp: wk.sp, t: wk.t0 || i * 7 });
    });
    STANDS.forEach((st, i) => {
        if (few && i % 2) return;
        const ch = mk(st.kid);
        ch.root.position.set(st.at[0], W.groundAt(st.at[0], st.at[1]), st.at[1]);
        ch.root.rotation.y = st.ry;
        list.push({ ch, stand: true, t: i });
    });
    const cam = app.camera.position;
    K.tick((dt) => {
        if (W.era !== 'sirika') return;
        for (const p of list) {
            const ch = p.ch, d = cam.distanceTo(ch.root.position);
            if (!p.stand) {
                p.t += dt;
                const u = (p.t * p.sp) % p.L;
                const S = p.segs.find(s => u >= s.s && u < s.s + s.l) || p.segs[0], k = (u - S.s) / (S.l || 1);
                const x = S.a[0] + (S.b[0] - S.a[0]) * k, z = S.a[1] + (S.b[1] - S.a[1]) * k;
                ch.root.position.set(x, W.groundAt(x, z), z);
                ch.root.rotation.y = Math.atan2(S.b[0] - S.a[0], S.b[1] - S.a[1]);
                ch.state = 'walk'; ch.speed = p.sp;
            } else { ch.state = 'idle'; ch.speed = 0; }
            ch.root.visible = d < 70;
            characterLod(ch, d);
            if (d < 70) ch.update(dt);
        }
    });
    return { n: list.length };
}

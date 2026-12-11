// =====================================================================
//  LIBRO V · I NEGOZI DI SIRIKA
//  Al posto della forgia il negozietto del signor Vito (giocattoli e
//  dolci), al posto della sartoria il negozio di Teresa (sempre pieno),
//  al posto del bazar il chiringuito di Peppe, con gli ombrelloni.
//  Le porte dei negozi sono chiuse: si guarda dalle vetrine.
// =====================================================================
import * as THREE from 'three';
import { WORLD } from '../world.js';

// una tenda a righe (canvas): bianca e del colore del negozio
function stripes(K, col) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbf8f2' : col; g.fillRect(i * 32, 0, 32, 64); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; K.disp.push(t);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide });
}

// la bottega: muri di calce, due vetrine, la porta chiusa, la tenda a righe, l'insegna, il terrazzino
function bottega(K, cfg, o) {
    const { PAL } = K, SW = 8, SD = 7, SH = 3.6;
    const F = K.frame(cfg.x, cfg.h, cfg.z, cfg.ry);
    F.box(SW, 0.2, SD, PAL.pietra, 0, -0.2, 0);
    // muri pieni: dentro non si entra
    F.box(SW, SH, SD - 0.2, o.wall, 0, 0, -0.1);
    F.wall(0, -0.1, SW, SD - 0.2, -0.5, SH + 0.6);
    F.box(SW + 0.3, 0.25, SD + 0.1, PAL.pietra, 0, SH, -0.1);
    // il parapetto del tetto a terrazza, con un vaso di gerani
    for (const [x, z, w, d] of [[0, SD / 2 - 0.1, SW, 0.2], [0, -SD / 2, SW, 0.2], [-SW / 2 + 0.1, 0, 0.2, SD], [SW / 2 - 0.1, 0, 0.2, SD]]) F.box(w, 0.6, d, o.wall, x, SH + 0.25, z - 0.1);
    F.cyl(0.25, 0.18, 0.35, PAL.cotto, SW / 2 - 0.6, SH + 0.25, SD / 2 - 0.6, 10);
    F.add(new THREE.IcosahedronGeometry(0.32, 0), PAL.rosso, SW / 2 - 0.6, SH + 0.8, SD / 2 - 0.6, 0, { mat: { flatShading: true } });
    // la facciata: zoccolo colorato, due vetrine, la porta di legno con il vetro
    const FZ = SD / 2 - 0.2;
    F.box(SW, 0.5, 0.06, o.accent, 0, 0, FZ + 0.03);
    for (const s of [-1, 1]) {
        const wx = s * 2.3;
        F.box(2.6, 1.9, 0.08, PAL.legno, wx, 0.5, FZ + 0.04);
        F.add(new THREE.PlaneGeometry(2.3, 1.65), '#bfe2f2', wx, 1.45, FZ + 0.1, 0, { shadow: false, mat: { transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.3 } });
        // la merce in vetrina
        o.goods?.(F, wx, FZ, s);
    }
    F.box(1.3, 2.5, 0.1, PAL.legno, 0, 0, FZ + 0.05);
    F.add(new THREE.PlaneGeometry(0.8, 1.0), '#bfe2f2', 0, 1.6, FZ + 0.11, 0, { shadow: false, mat: { transparent: true, opacity: 0.5 } });
    F.add(new THREE.SphereGeometry(0.05, 8, 6), '#c8963a', 0.45, 1.15, FZ + 0.14);
    // la tenda a righe, inclinata, sostenuta da due aste
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(SW - 0.4, 1.7), stripes(K, o.awning));
    aw.position.set(0, 2.85, FZ + 0.8); aw.rotation.x = -Math.PI / 2 + 0.42; aw.castShadow = true; F.g.add(aw); K.disp.push(aw.geometry, aw.material);
    for (const s of [-1, 1]) { F.cyl(0.03, 0.03, 2.5, PAL.ferro, s * (SW / 2 - 0.4), 0, FZ + 1.55, 6); F.post(s * (SW / 2 - 0.4), FZ + 1.55, 0.08, -0.3, 2.5); }
    F.sign(o.title, 0, 3.3, FZ + 0.12, 0, 3.6, 0.6, o.signBg, PAL.bianco);
    F.lamp(SW / 2 - 0.5, 2.6, FZ + 0.25, '#ffd9a0', 4, 7);
    F.clear(0, 0.6, SW + 1, SD + 2.4);
    return F;
}

export function buildNegozi(K) {
    const { PAL } = K, S = WORLD.SHOPS;
    // --- il negozietto del signor Vito: giocattoli, palloni, barattoli di caramelle ---
    const balls = [PAL.rosso, PAL.giallo, PAL.mare, PAL.verde];
    const N = bottega(K, S.forgia, {
        title: 'Giocattoli e Dolci · Vito', wall: '#f2e2c4', accent: PAL.verde, awning: '#4f8a4a', signBg: '#3a6a3a',
        goods: (F, wx, FZ, s) => {
            F.box(2.2, 0.08, 0.5, PAL.legnoChiaro, wx, 0.85, FZ - 0.3);
            for (let k = 0; k < 4; k++) {
                if (s > 0) F.add(new THREE.SphereGeometry(0.16, 12, 8), balls[k], wx - 0.75 + k * 0.5, 1.1, FZ - 0.3);
                else F.cyl(0.13, 0.13, 0.32, '#e8f0f2', wx - 0.75 + k * 0.5, 0.93, FZ - 0.3, 10, { mat: { transparent: true, opacity: 0.7 } });
            }
            if (s < 0) for (let k = 0; k < 4; k++) F.add(new THREE.SphereGeometry(0.09, 8, 6), balls[(k + 1) % 4], wx - 0.75 + k * 0.5, 1.0, FZ - 0.3);
        },
    });
    // il banco fuori: trottole e fionde, una cassetta di palloni
    N.box(1.8, 0.08, 0.7, PAL.legnoChiaro, -2.5, 0.8, 4.6);
    for (const x of [-3.3, -1.7]) N.box(0.08, 0.8, 0.6, PAL.legno, x, 0, 4.6);
    N.wall(-2.5, 4.6, 1.8, 0.7, -0.3, 0.88);
    for (let k = 0; k < 3; k++) N.add(new THREE.ConeGeometry(0.1, 0.18, 10).rotateX(Math.PI), balls[k], -3.0 + k * 0.45, 0.98, 4.55);
    N.box(0.7, 0.4, 0.5, PAL.legno, 2.8, 0, 4.4); N.wall(2.8, 4.4, 0.7, 0.5, -0.3, 0.4);
    for (let k = 0; k < 3; k++) N.add(new THREE.SphereGeometry(0.17, 10, 8), balls[k + 1], 2.6 + k * 0.2, 0.55, 4.35 + (k % 2) * 0.1);

    // --- il negozio di Teresa: cappelli, sandali, costumi, stoffe ---
    const T = bottega(K, S.sartoria, {
        title: 'Da Teresa · Moda e Mare', wall: '#f8ecd8', accent: '#e8a83a', awning: '#e8a83a', signBg: '#b8682a',
        goods: (F, wx, FZ, s) => {
            // due manichini con l'abito e il cappello di paglia
            for (const d of [-0.5, 0.5]) {
                F.cyl(0.03, 0.03, 0.9, PAL.ferro, wx + d, 0.5, FZ - 0.4, 6);
                F.cyl(0.18, 0.24, 0.7, s > 0 ? (d > 0 ? PAL.mare : '#e88aa0') : (d > 0 ? PAL.giallo : PAL.calce), wx + d, 1.4, FZ - 0.4, 12);
                F.add(new THREE.SphereGeometry(0.11, 10, 8), '#e8d8c0', wx + d, 2.25, FZ - 0.4);
                F.cyl(0.22, 0.22, 0.03, '#e8c890', wx + d, 2.32, FZ - 0.4, 14);
            }
        },
    });
    // fuori: l'appendiabiti con i parei e la cesta dei cappelli
    T.cyl(0.03, 0.03, 1.8, PAL.ferro, 2.9, 0, 4.4, 6); T.post(2.9, 4.4, 0.15, -0.3, 1.8);
    T.box(1.2, 0.03, 0.03, PAL.ferro, 2.9, 1.75, 4.4);
    for (let k = 0; k < 3; k++) T.add(new THREE.PlaneGeometry(0.35, 0.9), [PAL.mare, '#e88aa0', PAL.giallo][k], 2.5 + k * 0.4, 1.28, 4.42, 0, { shadow: false, mat: { side: THREE.DoubleSide } });
    T.cyl(0.4, 0.32, 0.4, '#c8a060', -2.8, 0, 4.4, 14); T.post(-2.8, 4.4, 0.42, -0.3, 0.4);
    for (let k = 0; k < 3; k++) T.cyl(0.22, 0.22, 0.04, '#e8c890', -2.8 + (k - 1) * 0.12, 0.42 + k * 0.05, 4.4, 14);

    // --- il chiringuito di Peppe: il bancone, la capanna di paglia, gli ombrelloni sul tavolato ---
    const B = S.bazar, C = K.frame(B.x, B.h, B.z, B.ry);
    C.box(10.5, 0.12, 7.6, PAL.legnoChiaro, 0.75, -0.06, 2.8);
    C.wall(0.75, 2.8, 10.5, 7.6, -0.5, 0.06);
    C.clear(0.75, 2.8, 10.5, 7.6);
    // la capanna: quattro pali, il tetto di paglia, gli scaffali con le bottiglie
    for (const [x, z] of [[-4, -0.5], [1.5, -0.5], [-4, 2.9], [1.5, 2.9]]) { C.cyl(0.1, 0.12, 2.8, PAL.legno, x, 0, z, 8); C.post(x, z, 0.14, -0.3, 2.8); }
    const thatch = new THREE.ConeGeometry(4.4, 1.6, 4); thatch.rotateY(Math.PI / 4); thatch.scale(1.05, 1, 0.75);
    C.add(thatch, '#c8a868', -1.25, 3.55, 1.2, 0, { mat: { flatShading: true } });
    C.box(5.4, 1.6, 0.25, PAL.legno, -1.25, 0, -0.45); C.wall(-1.25, -0.45, 5.4, 0.3, -0.3, 1.6);
    for (const y of [0.9, 1.35]) {
        C.box(5.0, 0.05, 0.3, PAL.legnoChiaro, -1.25, y, -0.15);
        for (let k = 0; k < 9; k++) C.cyl(0.04, 0.05, 0.28, ['#3a8a5a', '#c8403a', '#e8c547', '#8fc4e8'][k % 4], -3.4 + k * 0.52, y + 0.05, -0.15, 6, { mat: { transparent: true, opacity: 0.85 } });
    }
    // il bancone con il piano di legno chiaro, il frigo dei gelati e i bicchieri
    C.box(4.6, 1.05, 0.7, '#f2efe6', -1.25, 0, 3.3); C.box(4.8, 0.08, 0.85, PAL.legnoChiaro, -1.25, 1.05, 3.3);
    C.wall(-1.25, 3.3, 4.8, 0.85, -0.3, 1.13);
    C.box(4.6, 0.25, 0.04, PAL.mare, -1.25, 0.7, 3.67);
    C.box(1.0, 0.5, 0.6, '#e8f0f2', -3.0, 1.13, 3.25);
    for (let k = 0; k < 4; k++) C.cyl(0.05, 0.04, 0.14, '#f8f8ff', -0.6 + k * 0.3, 1.13, 3.25, 8, { mat: { transparent: true, opacity: 0.6 } });
    C.sign('Chiringuito da Peppe', -1.25, 2.55, 2.98, 0, 3.4, 0.62, PAL.mare, PAL.giallo);
    C.lamp(-1.25, 2.35, 2.2, '#ffd59a', 6, 9);
    // gli sgabelli davanti al bancone
    for (let k = 0; k < 4; k++) { const x = -2.8 + k * 1.05; C.cyl(0.2, 0.2, 0.06, PAL.rosso, x, 0.72, 4.15, 12); C.cyl(0.04, 0.05, 0.72, PAL.ferro, x, 0, 4.15, 6); }
    // gli ombrelloni con i tavolini e le sedie
    const umbr = [[3.4, 2.5, PAL.rosso], [2.6, 5.2, PAL.giallo], [5.4, 4.4, PAL.mare]];
    for (const [lx, lz, col] of umbr) {
        C.cyl(0.035, 0.035, 2.4, '#f2efe6', lx, 0, lz, 6); C.post(lx, lz, 0.4, -0.3, 0.75);
        const top = new THREE.ConeGeometry(1.5, 0.55, 12, 1, true);
        C.add(top, col, lx, 2.5, lz, 0, { mat: { side: THREE.DoubleSide, roughness: 0.95 } });
        C.cyl(0.4, 0.4, 0.04, '#f8f4ea', lx, 0.72, lz, 16);
        for (const a of [0.3, 0.3 + Math.PI]) {
            const cx = lx + Math.cos(a) * 0.85, cz = lz + Math.sin(a) * 0.85;
            C.box(0.42, 0.05, 0.42, '#f2efe6', cx, 0.42, cz, -a);
            C.box(0.42, 0.45, 0.04, '#f2efe6', cx + Math.cos(a) * 0.2, 0.45, cz + Math.sin(a) * 0.2, -a + Math.PI / 2);
            for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) C.box(0.03, 0.42, 0.03, PAL.ferro, cx + dx, 0, cz + dz);
        }
    }
    return {};
}

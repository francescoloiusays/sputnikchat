// =====================================================================
//  LIBRO V · LA CHIESA DI SIRIKA (dove oggi c'è la cappella in rovina)
//  Intera, com'era: facciata col rosone, tetto di coppi, campanile, le
//  vetrate colorate, le panche di legno, l'altare coi fiori e le candele.
//  Si entra (è un interno). Qui comincia il Libro V: seduti in chiesa,
//  il bambino e la signora (chiesa-scena.js usa CHIESA_INT).
// =====================================================================
import * as THREE from 'three';
import { CHIESA } from '../shared/sirika.js';

// misure in coordinate della chiesa: la porta guarda a sud (z locale +), l'altare a nord
export const CHIESA_INT = { x: CHIESA.x, z: CHIESA.z + 0.3, ry: Math.PI, w: 9, d: 13.6, h: 7, pews: [], altarZ: -5.4 };

export function buildChiesa(K) {
    const { PAL } = K, C = CHIESA_INT, HW = C.w / 2, HD = C.d / 2, H = C.h, T = 0.5;
    const corners = [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD]].map(([lx, lz]) => K.ground(C.x - lx, C.z - lz));
    const y0 = Math.max(...corners) + 0.15, yMin = Math.min(...corners);
    C.y = y0;
    const F = K.frame(C.x, y0, C.z, C.ry);
    // lo zoccolo e il pavimento
    F.box(C.w + 0.6, y0 - yMin + 0.5, C.d + 0.6, PAL.tufo, 0, yMin - y0 - 0.5, 0);
    F.wall(0, 0, C.w + 0.6, C.d + 0.6, yMin - y0 - 0.5, 0);
    for (let k = 1; k <= 3; k++) { const h = (y0 - yMin + 0.5) * k / 4; F.box(3.2, h, 0.45, PAL.pietra, 0, yMin - y0 - 0.5, HD + 0.3 + (4 - k) * 0.45); F.wall(0, HD + 0.3 + (4 - k) * 0.45, 3.2, 0.45, yMin - y0 - 0.5, yMin - y0 - 0.5 + h); }
    const floorTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e8dcc4' : '#a8734e'; g.fillRect(x * 32, y * 32, 32, 32); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4.5); t.anisotropy = 4; K.disp.push(t); return t;
    })();
    const floor = F.mesh(new THREE.PlaneGeometry(C.w - T * 2, C.d - T * 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6 }), 0, 0.02, 0, 0, { rx: -Math.PI / 2, shadow: false });
    K.disp.push(floor.material);

    // --- i muri: la facciata con la porta, i fianchi, il fondo ---
    const DW = 2.0, DH = 3.2, side = (C.w - DW) / 2;
    for (const s of [-1, 1]) F.solid(side, H, T, PAL.calce, s * (DW / 2 + side / 2), 0, HD - T / 2);
    F.box(DW, H - DH, T, PAL.calce, 0, DH, HD - T / 2);
    for (const s of [-1, 1]) F.solid(T, H, C.d, PAL.calce, s * (HW - T / 2), 0, 0);
    F.solid(C.w, H, T, PAL.calce, 0, 0, -HD + T / 2);
    // gli spigoli e la cornice di pietra
    for (const [x, z] of [[-HW, HD], [HW, HD], [-HW, -HD], [HW, -HD]]) F.box(0.7, H + 0.1, 0.7, PAL.pietra, x, 0, z);
    F.box(C.w + 0.5, 0.3, C.d + 0.5, PAL.pietra, 0, H, 0);
    // il portale: stipiti e architrave di pietra, la porta di legno spalancata
    for (const s of [-1, 1]) F.box(0.35, DH + 0.2, 0.7, PAL.pietra, s * (DW / 2 + 0.17), 0, HD - 0.1);
    F.box(DW + 0.9, 0.45, 0.7, PAL.pietra, 0, DH, HD - 0.1);
    for (const s of [-1, 1]) F.box(0.08, DH - 0.1, DW / 2, PAL.legno, s * (DW / 2 + 0.05), 0, HD + DW / 4 + 0.05);
    // il rosone sulla facciata
    const rose = new THREE.CircleGeometry(1.0, 24);
    F.add(rose, PAL.mare, 0, 5.1, HD + 0.02, 0, { mat: { emissive: '#3a6aa8', emissiveIntensity: 0.35 } });
    F.add(new THREE.TorusGeometry(1.05, 0.12, 8, 28), PAL.pietra, 0, 5.1, HD + 0.03);
    for (let k = 0; k < 4; k++) F.add(new THREE.BoxGeometry(0.08, 2.0, 0.08), PAL.pietra, 0, 5.1, HD + 0.05, 0, { rz: k * Math.PI / 4 });

    // --- il tetto di coppi a due falde, e il soffitto di travi ---
    const roof = new THREE.Shape(); roof.moveTo(-HW - 0.6, 0); roof.lineTo(0, 3.1); roof.lineTo(HW + 0.6, 0); roof.lineTo(-HW - 0.6, 0);
    const rg = new THREE.ExtrudeGeometry(roof, { depth: C.d + 0.9, bevelEnabled: false }); rg.translate(0, 0, -(C.d + 0.9) / 2);
    F.add(rg, PAL.cotto, 0, H + 0.3, 0);
    F.box(C.w - T * 2, 0.08, C.d - T * 2, PAL.legnoChiaro, 0, H - 0.1, 0);
    for (let k = -2; k <= 2; k++) F.box(C.w - T * 2, 0.22, 0.25, PAL.legno, 0, H - 0.32, k * 2.6);

    // --- le vetrate colorate sui fianchi (fuori e dentro) ---
    const glass = ['#c8403a', '#e8c547', '#3a7ab8', '#4f8a4a', '#9a5ab8', '#e88a3a'];
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const z = -3.6 + k * 3.4, col = glass[(k + (s > 0 ? 3 : 0)) % glass.length];
        for (const off of [0.02, -T - 0.02]) {
            const pane = new THREE.PlaneGeometry(1.0, 2.2);
            F.add(pane, col, s * (HW - (off < 0 ? T + 0.02 : -0.02)), 3.9, z, s * Math.PI / 2 * (off < 0 ? -1 : 1), { shadow: false, mat: { emissive: col, emissiveIntensity: 0.55, side: THREE.DoubleSide } });
        }
        F.add(new THREE.BoxGeometry(0.12, 2.5, 1.3), PAL.pietra, s * (HW + 0.04), 3.9, z);
    }

    // --- il campanile, dietro a destra della facciata ---
    const BX = -(HW + 1.5), BZ = -HD + 1.6, BH = 11.5;
    F.solid(2.4, BH, 2.4, PAL.calce, BX, yMin - y0 - 0.3, BZ);
    for (const [dx, dz, r] of [[0, 1.21, 0], [0, -1.21, 0], [1.21, 0, Math.PI / 2], [-1.21, 0, Math.PI / 2]]) F.box(0.9, 1.5, 0.05, PAL.ombra, BX + dx, BH - 3.2 + yMin - y0, BZ + dz, r);
    const spire = new THREE.ConeGeometry(1.95, 2.6, 4); spire.rotateY(Math.PI / 4);
    F.add(spire, PAL.cotto, BX, BH + 1.3 + yMin - y0 - 0.3, BZ);
    F.add(new THREE.SphereGeometry(0.45, 12, 8), '#c8963a', BX, BH - 2.6 + yMin - y0, BZ, 0, { mat: { metalness: 0.8, roughness: 0.35 } });

    // --- dentro: le panche, l'altare coi fiori e le candele ---
    for (const s of [-1, 1]) for (let r = 0; r < 5; r++) {
        const z = 3.4 - r * 1.45, x = s * 2.35;
        F.box(3.0, 0.06, 0.42, PAL.legno, x, 0.45, z);
        F.box(3.0, 0.5, 0.06, PAL.legno, x, 0.55, z + 0.24);
        for (const e of [-1.45, 1.45]) F.box(0.07, 0.95, 0.5, PAL.legno, x + e, 0, z + 0.02);
        F.wall(x, z + 0.04, 3.0, 0.55, -0.2, 0.95);
        C.pews.push({ lx: x, lz: z });
    }
    // il presbiterio: un gradino, l'altare, la croce, i fiori, le candele
    F.box(C.w - T * 2, 0.3, 2.6, PAL.pietra, 0, 0, -HD + T + 1.3);
    F.wall(0, -HD + T + 1.3, C.w - T * 2, 2.6, -0.2, 0.3);
    F.solid(2.4, 1.0, 0.9, PAL.calce, 0, 0.3, C.altarZ - 0.4);
    F.box(2.6, 0.08, 1.0, '#f8f4ea', 0, 1.3, C.altarZ - 0.4);
    F.box(0.14, 2.2, 0.08, '#c8963a', 0, 2.4, -HD + T + 0.05, 0, { mat: { metalness: 0.7, roughness: 0.35 } });
    F.box(1.1, 0.14, 0.08, '#c8963a', 0, 3.8, -HD + T + 0.05, 0, { mat: { metalness: 0.7, roughness: 0.35 } });
    for (const s of [-1, 1]) {
        F.cyl(0.18, 0.12, 0.35, PAL.calce, s * 0.9, 1.38, C.altarZ - 0.4, 10);
        F.add(new THREE.IcosahedronGeometry(0.28, 0), s > 0 ? '#e88aa0' : PAL.giallo, s * 0.9, 1.85, C.altarZ - 0.4, 0, { mat: { flatShading: true } });
        F.cyl(0.03, 0.03, 0.35, '#fbf6e8', s * 0.45, 1.38, C.altarZ - 0.7, 6);
        F.lamp(s * 0.45, 1.85, C.altarZ - 0.7, '#ffcf8a', 2.5, 4);
    }
    // la luce calda della chiesa
    F.lamp(0, 5.2, 0.5, '#ffd9a0', 9, 14, false);
    F.lamp(0, 4.6, -3.8, '#ffc98a', 7, 10, false);
    F.lamp(0, 4.2, 4.6, '#ffe2b8', 5, 9, false);

    K.interior({ name: 'La chiesa di Sirika', outName: "Sirika – l'isola del sole", x: C.x, z: C.z, ry: C.ry, y: y0, w: C.w, d: C.d, h: H, groups: [F.g], camDist: 3.6 });
    K.clear(C.x, C.z, C.w + 6, C.d + 4, C.ry);   // col campanile e la scalinata
    C.world = F.world;
    return { y0 };
}

// =====================================================================
//  LIBRO V · LA CITTÀ DEI SASSI
//  Un quartiere di Sirika a est: case di tufo una sopra l'altra sul
//  pendio, porte ad arco, imposte azzurre, terrazzi coi gerani, una
//  corda col bucato. In mezzo la casa della signora, con la tavola, la
//  sedia bassa (la tua), il forno del pane. Ci si entra (è un interno).
// =====================================================================
import * as THREE from 'three';
import { SASSI, casaSassi } from '../shared/sirika.js';
import { NPCS } from '../shared/lore.js';

// la casa: la signora aspetta fuori, accanto alla porta (shared/sirika.js, casaSassi)
const N = NPCS.nonna;
const C0 = casaSassi(NPCS.nonna);
export const CASA = { w: C0.w, d: C0.d, h: C0.h, ry: C0.ry, x: C0.x, z: C0.z };

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// una porta ad arco, scura (dentro le case di tufo è fresco)
function arch(w, h) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
    return new THREE.ShapeGeometry(s, 12);
}

export function buildSassi(K) {
    const { PAL } = K, r = rng(1957);
    const tufi = ['#d8bf94', '#cfb487', '#e0c9a0', '#c9ab7c'];
    const imposte = [PAL.mare, '#5a9ac8', PAL.verde, '#3a6a9a'];
    const offs = [[-4, -6], [1, -7.5], [6, -5], [8.5, -0.5], [-6.5, -1], [-5, 4], [2, -1.5], [11, 4], [12, -3.5], [-1, 9], [-8.5, -6]];
    const placed = [[CASA.x, CASA.z, 5.2], [N.x, N.z, 2.6]];
    let n = 0;
    for (const [dx, dz] of offs) {
        const x = SASSI.x + dx, z = SASSI.z + dz;
        if (placed.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 2.2)) continue;
        const w = 3 + r() * 1.3, d = 3 + r() * 0.9, h = 2.6 + r() * 0.7;
        const ry = -1.7 + (r() - 0.5) * 0.5;
        const c = Math.cos(ry), s = Math.sin(ry);
        const hs = [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].map(([lx, lz]) => K.ground(x + lx * c + lz * s, z - lx * s + lz * c));
        const lo = Math.min(...hs) - 0.4, hi = Math.max(...hs);
        const F = K.frame(x, hi, z, ry), tufo = tufi[n % tufi.length];
        F.box(w, h + (hi - lo), d, tufo, 0, lo - hi, 0);
        F.wall(0, 0, w, d, lo - hi, h);
        F.clear(0, 0.6, w + 1, d + 2.4);
        // la porta ad arco, la finestrella con le imposte, la cornice del tetto
        F.add(arch(0.95, 1.9), '#3a2a1e', 0, 0, d / 2 + 0.02, 0, { shadow: false });
        F.box(1.15, 0.12, 0.2, PAL.pietra, 0, 1.92, d / 2 + 0.02);
        const wx = (r() > 0.5 ? 1 : -1) * (w / 2 - 0.75), imp = imposte[n % imposte.length];
        F.box(0.55, 0.6, 0.04, '#3a2a1e', wx, 1.35, d / 2 + 0.02);
        for (const sx of [-0.42, 0.42]) F.box(0.3, 0.62, 0.05, imp, wx + sx, 1.34, d / 2 + 0.05);
        F.box(w + 0.15, 0.18, d + 0.15, PAL.pietra, 0, h, 0);
        // metà delle case ha la volta (mezza botte di tufo), le altre il terrazzo coi gerani
        if (r() > 0.5) {
            const v = new THREE.CylinderGeometry(w / 2 - 0.1, w / 2 - 0.1, d - 0.2, 14, 1, false, -Math.PI / 2, Math.PI); v.rotateZ(Math.PI / 2); v.rotateY(Math.PI / 2); v.scale(1, 0.45, 1);
            F.add(v, tufo, 0, h + 0.18, 0);
        } else {
            for (const [px, pz, pw, pd] of [[0, d / 2, w, 0.15], [0, -d / 2, w, 0.15], [-w / 2, 0, 0.15, d], [w / 2, 0, 0.15, d]]) F.box(pw, 0.45, pd, tufo, px, h + 0.18, pz);
            F.cyl(0.18, 0.13, 0.28, PAL.cotto, w / 2 - 0.45, h + 0.18, d / 2 - 0.45, 8);
            F.add(new THREE.IcosahedronGeometry(0.24, 0), PAL.rosso, w / 2 - 0.45, h + 0.6, d / 2 - 0.45, 0, { mat: { flatShading: true } });
        }
        // il comignolo
        if (r() > 0.4) F.box(0.4, 0.7, 0.4, tufo, -w / 2 + 0.5, h + 0.18, -d / 2 + 0.5);
        // il gradone davanti: un muretto di contenimento e due scalini
        F.box(w + 1.2, Math.max(0.2, hi - lo - 0.2), 0.35, '#bfa57a', 0, lo - hi, d / 2 + 1.2);
        placed.push([x, z, Math.max(w, d) / 2]);
        n++;
    }

    // --- la casa della signora ---
    const C = CASA, cs = Math.cos(C.ry), sn = Math.sin(C.ry);
    const hs = [[-C.w / 2, -C.d / 2], [C.w / 2, -C.d / 2], [-C.w / 2, C.d / 2], [C.w / 2, C.d / 2]].map(([lx, lz]) => K.ground(C.x + lx * cs + lz * sn, C.z - lx * sn + lz * cs));
    const y0 = Math.max(...hs) + 0.12, lo = Math.min(...hs) - 0.4;
    C.y = y0;
    const H = K.frame(C.x, y0, C.z, C.ry), T = 0.35, HW = C.w / 2, HD = C.d / 2;
    H.box(C.w + 0.4, y0 - lo, C.d + 0.4, '#cdb184', 0, lo - y0, 0);
    H.wall(0, 0, C.w + 0.4, C.d + 0.4, lo - y0, 0);
    H.clear(0, 0.6, C.w + 1, C.d + 2.6);
    // il gradino davanti alla porta
    const [sx0, sz0] = H.world(0, HD + 0.55), gDoor = K.ground(sx0, sz0), rise = y0 - gDoor;
    if (rise > 0.3) {
        const n = Math.ceil(rise / 0.4);
        for (let k = 1; k < n; k++) { const top = -rise + rise * k / n; H.box(1.6, top - (lo - y0), 0.45, PAL.pietra, 0, lo - y0, HD + 0.2 + (n - k) * 0.45); H.wall(0, HD + 0.2 + (n - k) * 0.45, 1.6, 0.45, lo - y0, top); }
    }
    const tile = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c8643a' : '#d8844e'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); K.disp.push(t); return t;
    })();
    const fl = H.mesh(new THREE.PlaneGeometry(C.w - T * 2, C.d - T * 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.75 }), 0, 0.02, 0, 0, { rx: -Math.PI / 2, shadow: false });
    K.disp.push(fl.material);
    // i muri, con la porta davanti e la finestra a lato
    const DW = 1.1, DH = 2.1, sd = (C.w - DW) / 2, wallC = '#e2cba2';
    for (const s of [-1, 1]) H.solid(sd, C.h, T, wallC, s * (DW / 2 + sd / 2), 0, HD - T / 2);
    H.box(DW, C.h - DH, T, wallC, 0, DH, HD - T / 2);
    for (const s of [-1, 1]) H.solid(T, C.h, C.d, wallC, s * (HW - T / 2), 0, 0);
    H.solid(C.w, C.h, T, wallC, 0, 0, -HD + T / 2);
    H.box(C.w + 0.2, 0.2, C.d + 0.2, PAL.pietra, 0, C.h, 0);
    const v = new THREE.CylinderGeometry(HW, HW, C.d + 0.2, 16, 1, false, -Math.PI / 2, Math.PI); v.rotateZ(Math.PI / 2); v.rotateY(Math.PI / 2); v.scale(1, 0.42, 1);
    H.add(v, '#d6bd92', 0, C.h + 0.2, 0);
    H.box(C.w - T * 2, 0.06, C.d - T * 2, '#f2e8d4', 0, C.h - 0.06, 0);
    H.add(arch(DW + 0.3, DH + 0.35).translate(0, 0, 0), PAL.pietra, 0, 0, HD + 0.01, 0, { shadow: false });
    H.box(0.06, DH, DW, PAL.mare, -DW / 2 - 0.02, 0, HD + DW / 2);   // il battente aperto, azzurro
    // la finestra con il vaso di basilico
    H.box(0.04, 0.7, 0.8, '#bfe2f2', HW + 0.01, 1.3, -0.6);
    for (const s of [-1, 1]) H.box(0.05, 0.72, 0.45, PAL.mare, HW + 0.04, 1.29, -0.6 + s * 0.65);
    H.cyl(0.14, 0.1, 0.2, PAL.cotto, HW + 0.15, 1.25, -0.6, 8);
    H.add(new THREE.IcosahedronGeometry(0.18, 0), PAL.verde, HW + 0.15, 1.55, -0.6, 0, { mat: { flatShading: true } });

    // dentro: la tavola con la tovaglia a quadretti, le sedie e la sedia bassa, il forno, la mensola del pane
    const cloth = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#fbf8f2' : '#c8403a'; g.fillRect(x * 8, y * 8, 8, 8); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; K.disp.push(t);
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    })();
    K.disp.push(cloth);
    H.box(1.6, 0.06, 1.0, PAL.legno, 0.2, 0.75, 0.2);
    for (const [x, z] of [[-0.5, -0.2], [0.9, -0.2], [-0.5, 0.6], [0.9, 0.6]]) H.box(0.06, 0.75, 0.06, PAL.legno, x, 0, z);
    H.mesh(new THREE.BoxGeometry(1.75, 0.02, 1.15), cloth, 0.2, 0.8, 0.2);
    H.wall(0.2, 0.2, 1.6, 1.0, -0.2, 0.8);
    for (const [x, z, ry, low] of [[1.35, 0.2, -Math.PI / 2, false], [0.2, -0.65, 0, false], [-0.95, 0.2, Math.PI / 2, true]]) {
        const k = low ? 0.62 : 1, cx = x, cz = z;
        H.box(0.42 * k + 0.05, 0.05, 0.42 * k + 0.05, PAL.legnoChiaro, cx, 0.45 * k, cz, ry);
        H.box(0.42 * k + 0.05, 0.5 * k, 0.05, PAL.legnoChiaro, cx - Math.sin(ry) * 0.22 * k, 0.48 * k, cz - Math.cos(ry) * 0.22 * k, ry);
        for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) H.box(0.04, 0.45 * k, 0.04, PAL.legno, cx + dx * k, 0, cz + dz * k);
    }
    // il forno a cupola contro il muro di fondo, con la bocca accesa
    const FZ = -HD + T + 0.7;
    H.box(1.5, 0.9, 1.2, '#bfa57a', -1.0, 0, FZ);
    H.add(new THREE.SphereGeometry(0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#c9ab7c', -1.0, 0.9, FZ);
    H.add(arch(0.5, 0.45), '#ff8a3a', -1.0, 0.95, FZ + 0.66, 0, { shadow: false, mat: { emissive: '#ff7a2a', emissiveIntensity: 1.3 } });
    H.wall(-1.0, FZ, 1.5, 1.2, -0.2, 1.6);
    H.lamp(-1.0, 1.15, FZ + 0.9, '#ff9a4a', 3, 4, false);
    // la mensola coi pani (uno è storto e più piccolo)
    H.box(1.4, 0.05, 0.3, PAL.legno, 1.1, 1.5, -HD + T + 0.15);
    for (let k = 0; k < 4; k++) {
        const s = k === 3 ? 0.6 : 1;
        H.add(new THREE.SphereGeometry(0.15 * s, 10, 8), '#c8884a', 0.6 + k * 0.33, 1.6, -HD + T + 0.15, k === 3 ? 0.5 : 0, { sy: 0.55, sz: 1.3 });
    }
    // la lampada sopra la tavola
    H.cyl(0.01, 0.01, 0.6, PAL.ferro, 0.2, C.h - 0.66, 0.2, 4);
    H.add(new THREE.ConeGeometry(0.25, 0.2, 12, 1, true), '#e8c890', 0.2, C.h - 0.85, 0.2, 0, { mat: { side: THREE.DoubleSide } });
    H.lamp(0.2, C.h - 0.95, 0.2, '#ffd59a', 6, 6, false);
    // fuori: il fico e la corda del bucato
    const [fx, fz] = H.world(HW + 1.8, 1.4), fy = K.ground(fx, fz);
    K.cyl(0.15, 0.22, 1.8, PAL.legno, fx, fy, fz, 8); K.post(fx, fz, 0.25, fy - 0.3, fy + 1.8);
    K.add(new THREE.IcosahedronGeometry(1.3, 1), '#4a7a3a', fx, fy + 2.4, fz, 0, { mat: { flatShading: true } });
    const [bx, bz] = H.world(-HW - 0.3, HD + 1.6), by = K.ground(bx, bz);
    K.cyl(0.04, 0.04, 1.9, PAL.legno, bx, by, bz, 6);
    K.add(new THREE.BoxGeometry(0.012, 0.012, Math.hypot(fx - bx, fz - bz)), PAL.calce, (fx + bx) / 2, Math.max(fy, by) + 1.8, (fz + bz) / 2, Math.atan2(fx - bx, fz - bz), { shadow: false });
    const cols = [PAL.calce, PAL.mare, '#e88aa0', PAL.giallo];
    for (let k = 1; k <= 4; k++) {
        const t = k / 5, x = bx + (fx - bx) * t, z = bz + (fz - bz) * t;
        K.add(new THREE.PlaneGeometry(0.45, 0.6), cols[k - 1], x, Math.max(fy, by) + 1.48, z, Math.atan2(fx - bx, fz - bz) + Math.PI / 2, { shadow: false, mat: { side: THREE.DoubleSide } });
    }
    K.interior({ name: 'La casa dei Sassi', outName: 'La Città dei Sassi', x: C.x, z: C.z, ry: C.ry, y: y0, w: C.w, d: C.d, h: C.h, groups: [H.g], camDist: 2.6 });
    return { y0 };
}

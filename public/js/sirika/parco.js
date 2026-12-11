// =====================================================================
//  LIBRO V · IL PARCO GIOCHI (al posto del Cimitero Sommerso)
//  La giostra che gira, le altalene, lo scivolo, la sabbiera, gli alberi
//  e le panchine. La casetta di legno sta dove oggi c'è la cripta: chi
//  ci entra torna sull'isola di oggi (era:leave, via app.epoca).
// =====================================================================
import * as THREE from 'three';
import { CASETTA } from '../shared/sirika.js';

export function buildParco(K) {
    const { PAL, app } = K, cx = -33, cz = 40, y0 = K.ground(cx, cz);
    // il prato del parco: un disco d'erba più verde, e i vialetti di ghiaia chiara
    const lawn = new THREE.CircleGeometry(13, 40); lawn.rotateX(-Math.PI / 2);
    K.add(lawn, PAL.erba, cx, y0 + 0.04, cz, 0, { shadow: false, mat: { roughness: 1 } });
    for (const [x, z, w, d, ry] of [[cx, cz - 5, 2.2, 14, 0], [cx, cz + 1, 2, 18, Math.PI / 2]]) {
        K.box(w, 0.02, d, PAL.sabbia, x, y0 + 0.05, z, ry, { shadow: false });
    }

    // --- la giostra: un disco che gira, con le maniglie colorate (lo spot «giostra» è qui) ---
    const G = { x: -30, z: 42 }, gy = K.ground(G.x, G.z);
    const spin = new THREE.Group(); spin.position.set(G.x, gy + 0.25, G.z); K.group.add(spin);
    K.mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.14, 28), PAL.mare, 0, 0, 0, 0, spin);
    K.mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.04, 28), PAL.giallo, 0, 0.09, 0, 0, spin);
    const cols = [PAL.rosso, PAL.giallo, PAL.verde, PAL.calce];
    for (let k = 0; k < 4; k++) {
        const a = k / 4 * Math.PI * 2;
        const bar = K.mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), cols[k], Math.cos(a) * 0.75, 0.55, Math.sin(a) * 0.75, 0, spin);
        bar.rotation.set(0, -a, Math.PI / 2 - 0.55);
    }
    K.mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 10), PAL.ferro, 0, 0.6, 0, 0, spin);
    K.cyl(0.25, 0.3, 0.2, PAL.ferro, G.x, gy, G.z, 10);
    K.post(G.x, G.z, 1.6, gy - 0.3, gy + 0.32);   // ci si sale sopra
    K.tick((dt) => { spin.rotation.y += dt * 0.6; });
    K.clear(G.x, G.z, 4, 4);

    // --- le altalene: il portale ad A e due seggiolini che dondolano ---
    const S = { x: -26.5, z: 46.5, ry: 0.4 }, sy = K.ground(S.x, S.z);
    const sw = K.frame(S.x, sy, S.z, S.ry);
    sw.clear(0, 0, 4.4, 1.8);
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
        const leg = new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8); leg.rotateX(-f * 0.22);
        sw.add(leg, PAL.rosso, s * 1.7, 1.25, f * 0.28);
    }
    sw.add(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8).rotateZ(Math.PI / 2), PAL.rosso, 0, 2.5, 0);
    for (const s of [-1, 1]) sw.post(s * 1.7, 0, 0.3, -0.3, 2.6);
    const seats = [];
    for (const s of [-0.75, 0.75]) {
        const p = new THREE.Group(); p.position.set(s, 2.48, 0); sw.g.add(p);
        for (const r of [-0.22, 0.22]) K.mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.95, 4), PAL.ferro, r, -0.97, 0, 0, p, { shadow: false });
        K.mesh(new THREE.BoxGeometry(0.55, 0.05, 0.25), PAL.giallo, 0, -1.95, 0, 0, p);
        seats.push(p);
    }
    K.tick((dt, t) => { seats[0].rotation.x = Math.sin(t * 1.9) * 0.45; seats[1].rotation.x = Math.sin(t * 1.9 + 2.2) * 0.3; });

    // --- lo scivolo: la scaletta, la piattaforma, la discesa ---
    const L = { x: -38.5, z: 37, ry: -0.6 }, ly = K.ground(L.x, L.z);
    const sl = K.frame(L.x, ly, L.z, L.ry);
    sl.clear(0, 0.4, 1.6, 5.2);
    for (const s of [-1, 1]) for (const f of [-0.5, 0.5]) sl.cyl(0.05, 0.05, 1.8, PAL.mare, s * 0.4, 0, f - 1, 8);
    sl.box(1.0, 0.08, 1.0, PAL.giallo, 0, 1.75, -1);
    for (let k = 0; k < 5; k++) sl.box(0.7, 0.04, 0.12, PAL.ferro, 0, 0.3 + k * 0.33, -1.55 - k * 0.05);
    const ramp = new THREE.BoxGeometry(0.8, 0.06, 3.2); ramp.rotateX(-0.55);
    sl.add(ramp, PAL.rosso, 0, 0.95, 0.85);
    for (const s of [-1, 1]) { const rail = new THREE.BoxGeometry(0.05, 0.2, 3.2); rail.rotateX(-0.55); sl.add(rail, PAL.rosso, s * 0.42, 1.05, 0.85); }
    sl.wall(0, -1, 1.0, 1.1, -0.3, 1.8);

    // --- la sabbiera: il bordo di legno, la sabbia, un secchiello rosso ---
    const B = { x: -37.5, z: 45 }, by = K.ground(B.x, B.z);
    K.box(3.2, 0.12, 3.2, PAL.sabbia, B.x, by, B.z, 0.2, { shadow: false });
    K.clear(B.x, B.z, 3.8, 3.8, 0.2);
    for (let k = 0; k < 4; k++) {
        const a = 0.2 + k * Math.PI / 2, ox = Math.sin(a) * 1.65, oz = Math.cos(a) * 1.65;
        K.box(3.5, 0.28, 0.18, PAL.legnoChiaro, B.x + ox, by, B.z + oz, a + Math.PI / 2);
    }
    K.cyl(0.13, 0.1, 0.18, PAL.rosso, B.x + 0.6, by + 0.12, B.z - 0.3, 10);
    K.cyl(0.11, 0.08, 0.14, PAL.mare, B.x - 0.5, by + 0.12, B.z + 0.4, 10);

    // --- gli alberi: chiome tonde, tronco, l'ombra fresca ---
    const trees = [[-24, 34], [-42, 42], [-36, 51], [-27, 51], [-43, 33], [-23, 41]];
    for (const [x, z] of trees) {
        const y = K.ground(x, z), s = 0.9 + ((x * 7 + z * 3) % 5) * 0.08;
        K.cyl(0.18 * s, 0.26 * s, 2.4 * s, PAL.legno, x, y, z, 8);
        K.add(new THREE.IcosahedronGeometry(1.7 * s, 1), PAL.verde, x, y + 3.1 * s, z, 0, { mat: { flatShading: true } });
        K.add(new THREE.IcosahedronGeometry(1.1 * s, 1), PAL.erba, x + 0.7 * s, y + 3.7 * s, z - 0.4 * s, 0, { mat: { flatShading: true } });
        K.post(x, z, 0.3 * s, y - 0.3, y + 2.4 * s);
    }
    // --- le panchine e i lampioni lungo il vialetto ---
    for (const [x, z, ry] of [[-30.5, 35.5, Math.PI / 2], [-35.5, 35.5, -Math.PI / 2], [-29, 49, Math.PI]]) {
        const y = K.ground(x, z), b = K.frame(x, y, z, ry);
        b.box(1.6, 0.06, 0.45, PAL.legnoChiaro, 0, 0.45, 0);
        b.box(1.6, 0.4, 0.06, PAL.legnoChiaro, 0, 0.55, -0.22);
        for (const s of [-0.7, 0.7]) b.box(0.06, 0.45, 0.4, PAL.ferro, s, 0, 0);
        b.wall(0, 0, 1.6, 0.5, -0.3, 0.5);
    }
    for (const [x, z] of [[-31, 31.5], [-35, 31.5], [-24.5, 39], [-41, 46]]) {
        const y = K.ground(x, z);
        K.cyl(0.05, 0.07, 3, PAL.ferro, x, y, z, 6);
        K.lamp(x, y + 3.1, z, '#ffe0a8', 6, 9);
        K.post(x, z, 0.1, y, y + 3);
    }

    // --- la casetta di legno: dove oggi c'è la porta della cripta. Si entra e si torna all'isola di oggi ---
    const C = CASETTA, cy = K.ground(C.x, C.z + 1.2);
    const h = K.frame(C.x, cy, C.z + 1.2, Math.PI);   // la porta guarda a sud (verso -z)
    const HW = 1.3, HD = 1.3, HH = 1.9;
    h.clear(0, -0.4, HW * 2 + 1, HD * 2 + 2);
    h.box(HW * 2, 0.2, HD * 2, PAL.legno, 0, 0, 0);
    for (const [x, z, w, d] of [[0, -HD + 0.06, HW * 2, 0.12], [-HW + 0.06, 0, 0.12, HD * 2], [HW - 0.06, 0, 0.12, HD * 2]]) h.box(w, HH, d, PAL.giallo, x, 0.2, z);
    for (const s of [-1, 1]) h.box(HW - 0.45, HH, 0.12, PAL.giallo, s * (HW + 0.45) / 2, 0.2, HD - 0.06);
    h.box(0.9, 0.5, 0.12, PAL.giallo, 0, 1.6, HD - 0.06);
    // il tetto rosso a due falde
    const roof = new THREE.Shape(); roof.moveTo(-HW - 0.3, 0); roof.lineTo(0, 1.1); roof.lineTo(HW + 0.3, 0); roof.lineTo(-HW - 0.3, 0);
    const rg = new THREE.ExtrudeGeometry(roof, { depth: HD * 2 + 0.5, bevelEnabled: false }); rg.translate(0, 0, -HD - 0.25);
    h.add(rg, PAL.rosso, 0, HH + 0.2, 0);
    // la porta socchiusa: dentro è buio e fresco
    h.box(0.86, 1.4, 0.04, PAL.ombra, 0, 0.2, HD - 0.1);
    h.mesh(new THREE.BoxGeometry(0.06, 1.4, 0.7), PAL.mare, 0.43, 0.9, HD + 0.3, -0.5);
    // una finestrella tonda e un fiore alla finestra
    h.add(new THREE.CircleGeometry(0.22, 16), PAL.cielo, HW + 0.01, 1.3, 0, Math.PI / 2);
    h.wall(0, 0, HW * 2, HD * 2, -0.3, HH + 1);
    K.it({ id: 'casetta', x: C.x, z: C.z - 0.6, r: 2.2, label: "Entra nella casetta: torna all'isola di oggi", act: () => app.epoca?.go('era:leave') });
    return {};
}

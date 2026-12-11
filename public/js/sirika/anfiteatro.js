// =====================================================================
//  LIBRO V · L'ANFITEATRO (sull'isolotto, al posto del castello)
//  Dal ponte si passa sotto l'arco della scena e si sale sul palco;
//  davanti, l'orchestra rotonda e le gradinate a semicerchio che salgono
//  verso nord. Qui la maestra Ada prova lo spettacolo d'estate.
// =====================================================================
import * as THREE from 'three';

export const ANFI = { x: 0, z: -91, y: 3.2, rows: 10, r0: 6, step: 1.3, rise: 0.42 };

export function buildAnfiteatro(K) {
    const { PAL } = K, A = ANFI, y0 = A.y;
    // --- le gradinate: settori di corona estrusi, uno per fila, pieni fino a terra ---
    for (let i = 0; i < A.rows; i++) {
        const ri = A.r0 + i * A.step, ro = ri + A.step, top = (i + 1) * A.rise;
        const s = new THREE.Shape();
        s.absarc(0, 0, ro, 0, Math.PI, false);
        s.absarc(0, 0, ri, Math.PI, 0, true);
        const g = new THREE.ExtrudeGeometry(s, { depth: top + 0.6, bevelEnabled: false, curveSegments: 40 });
        g.rotateX(-Math.PI / 2);
        K.add(g, i % 2 ? PAL.pietra : PAL.tufo, A.x, y0 - 0.6, A.z);
        // il bordo della seduta, un filo più chiaro
        const lip = new THREE.Shape();
        lip.absarc(0, 0, ri + 0.18, 0, Math.PI, false);
        lip.absarc(0, 0, ri, Math.PI, 0, true);
        const lg = new THREE.ExtrudeGeometry(lip, { depth: 0.06, bevelEnabled: false, curveSegments: 40 });
        lg.rotateX(-Math.PI / 2);
        K.add(lg, PAL.calce, A.x, y0 + top, A.z);
        // i gradini si salgono: segmenti tangenti alla fila (alzata 0,42 < passo 0,55)
        const rm = ri + A.step / 2, n = Math.ceil(Math.PI * rm / 3);
        for (let k = 0; k < n; k++) {
            const a = (k + 0.5) / n * Math.PI, len = Math.PI * rm / n + 0.25;
            K.wall(A.x + rm * Math.cos(a), A.z - rm * Math.sin(a), len, A.step, y0 - 0.6, y0 + top, Math.PI / 2 - a);
        }
    }
    const R = A.r0 + A.rows * A.step;
    // il parapetto in cima
    const par = new THREE.Shape();
    par.absarc(0, 0, R + 0.35, 0, Math.PI, false);
    par.absarc(0, 0, R, Math.PI, 0, true);
    const pg = new THREE.ExtrudeGeometry(par, { depth: 0.9, bevelEnabled: false, curveSegments: 48 });
    pg.rotateX(-Math.PI / 2);
    const yTop = y0 + A.rows * A.rise;
    K.add(pg, PAL.calce, A.x, yTop, A.z);
    for (let k = 0; k < 18; k++) {
        const a = (k + 0.5) / 18 * Math.PI;
        K.wall(A.x + (R + 0.17) * Math.cos(a), A.z - (R + 0.17) * Math.sin(a), Math.PI * R / 18 + 0.2, 0.4, yTop - 0.2, yTop + 0.9, Math.PI / 2 - a);
    }
    // pennoni con le bandierine colorate sul parapetto
    const flags = [PAL.rosso, PAL.giallo, PAL.mare, PAL.verde, PAL.calce];
    for (let k = 0; k <= 6; k++) {
        const a = k / 6 * Math.PI, x = A.x + (R + 0.17) * Math.cos(a), z = A.z - (R + 0.17) * Math.sin(a);
        K.cyl(0.05, 0.06, 4.2, PAL.ferro, x, yTop + 0.9, z, 6);
        K.add(new THREE.PlaneGeometry(0.9, 0.55), flags[k % flags.length], x + 0.45 * Math.cos(a + Math.PI / 2), yTop + 4.7, z - 0.45 * Math.sin(a + Math.PI / 2), a + Math.PI / 2, { mat: { side: THREE.DoubleSide } });
    }

    // --- l'orchestra: il cerchio di pietra chiara, con la rosa dei venti ---
    const orch = new THREE.CircleGeometry(A.r0 - 0.1, 48); orch.rotateX(-Math.PI / 2);
    K.add(orch, PAL.calce, A.x, y0 + 0.03, A.z, 0, { shadow: false });
    const rosa = new THREE.RingGeometry(1.4, 1.75, 8); rosa.rotateX(-Math.PI / 2);
    K.add(rosa, PAL.cotto, A.x, y0 + 0.05, A.z, 0, { shadow: false });

    // --- il palco, fra l'orchestra e il ponte: due gradini da ogni lato ---
    const PZ0 = A.z + A.r0 + 0.4, PZ1 = PZ0 + 4.2, PH = 0.6;   // da z -84,6 a -80,4
    K.box(14, PH, PZ1 - PZ0, PAL.legnoChiaro, A.x, y0, (PZ0 + PZ1) / 2);
    K.wall(A.x, (PZ0 + PZ1) / 2, 14, PZ1 - PZ0, y0 - 0.5, y0 + PH);
    for (const [z, h] of [[PZ0 - 0.45, 0.3], [PZ1 + 0.45, 0.3]]) {
        K.box(5, h, 0.9, PAL.pietra, A.x, y0, z);
        K.wall(A.x, z, 5, 0.9, y0 - 0.5, y0 + h);
    }
    // la scena: due ali con le colonne e, nel mezzo, l'arco da cui si entra dal ponte
    const SZ = PZ1 + 1.4;
    for (const s of [-1, 1]) {
        K.solid(4.6, 4.2, 0.7, PAL.calce, A.x + s * 4.6, y0, SZ);
        for (let c = 0; c < 3; c++) { const cx = A.x + s * (2.9 + c * 1.6); K.cyl(0.22, 0.26, 4.0, PAL.pietra, cx, y0, SZ - 0.75, 14); K.post(cx, SZ - 0.75, 0.26, y0, y0 + 4); }
        K.box(4.9, 0.4, 1.6, PAL.tufo, A.x + s * 4.6, y0 + 4.0, SZ - 0.4);
    }
    // l'arco: due pilastri e la volta
    for (const s of [-1, 1]) K.solid(0.7, 4.0, 0.9, PAL.pietra, A.x + s * 1.75, y0, SZ);
    const arc = new THREE.Shape();
    arc.moveTo(-2.1, 0); arc.lineTo(2.1, 0); arc.lineTo(2.1, 1.6); arc.lineTo(-2.1, 1.6); arc.lineTo(-2.1, 0);
    const hole = new THREE.Path(); hole.absarc(0, 0, 1.4, 0, Math.PI, false); arc.holes.push(hole);
    const ag = new THREE.ExtrudeGeometry(arc, { depth: 0.9, bevelEnabled: false, curveSegments: 20 });
    ag.translate(0, 0, -0.45);
    K.add(ag, PAL.pietra, A.x, y0 + 2.8, SZ);
    K.sign("Spettacolo d'estate", A.x, y0 + 4.9, SZ + 0.5, 0, 3.2, 0.8, PAL.cotto, PAL.bianco);
    K.sign("Spettacolo d'estate", A.x, y0 + 4.9, SZ - 0.5, Math.PI, 3.2, 0.8, PAL.cotto, PAL.bianco);
    // le luci del palco
    for (const s of [-1, 1]) {
        K.cyl(0.06, 0.08, 2.6, PAL.ferro, A.x + s * 6.4, y0 + PH, PZ0 + 0.3, 6);
        K.lamp(A.x + s * 6.4, y0 + PH + 2.7, PZ0 + 0.3, '#ffd59a', 9, 14);
    }
    // qualche cassa di scena e un fondale dipinto sul palco
    K.box(0.8, 0.8, 0.8, PAL.legno, A.x - 4.5, y0 + PH, PZ1 - 0.9, 0.3);
    K.box(0.6, 0.6, 0.6, PAL.legno, A.x - 3.7, y0 + PH, PZ1 - 0.7, -0.2);
    K.wall(A.x - 4.2, PZ1 - 0.8, 1.6, 1.0, y0 + PH, y0 + PH + 0.8);
    const sea = K.signTex('~ ~ ~   il mare   ~ ~ ~', PAL.mare, PAL.cielo, 512, 160, 'italic 600 46px Almendra, serif');
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), new THREE.MeshStandardMaterial({ map: sea, roughness: 0.9 }));
    fond.position.set(A.x, y0 + PH + 1.1, PZ1 - 0.15); fond.rotation.y = Math.PI; K.group.add(fond); K.disp.push(fond.geometry, fond.material);
    return { yTop };
}

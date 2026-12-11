// =====================================================================
//  LIBRO V · GLI ALBERI DI SIRIKA
//  Sull'isola di oggi gli alberi sono morti (world.js, buildNature); su
//  Sirika quegli stessi alberi sono vivi: negli stessi punti (W.mapTrees)
//  crescono olivi e pini a ombrello. Dove adesso c'è un edificio di
//  Sirika (K.inFoot) l'albero non c'è ancora.
//  Quattro InstancedMesh in tutto: tronchi e chiome, olivi e pini.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// una chioma a bitorzoli: tre sfere sfaccettate fuse (su Telefono una sola)
function crown(alta, flat) {
    if (!alta) { const g = new THREE.IcosahedronGeometry(1, 1); g.scale(1, flat, 1); return g; }
    const parts = [[0, 0, 0, 1], [0.55, -0.1, 0.25, 0.7], [-0.45, -0.05, -0.35, 0.75]].map(([x, y, z, r]) => {
        const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, flat, 1); g.translate(x, y * flat, z); return g;
    });
    const g = mergeGeometries(parts); parts.forEach(p => p.dispose());
    return g;
}

export function buildAlberi(K) {
    const { W, alta } = K, r = rng(777);
    const trees = (W.mapTrees || []).filter(([x, z]) => !K.inFoot(x, z, 1.5));
    const olivi = [], pini = [];
    for (const t of trees) (r() < 0.62 ? olivi : pini).push(t);

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const kinds = [
        // olivo: tronco corto e storto, chioma tonda grigio-verde
        { list: olivi, trunkH: 1.6, trunkR: [0.14, 0.24], crownY: 2.3, crownS: [1.45, 1.25, 1.45], flat: 0.9, bark: '#5a4a3a', leaf: ['#56693a', '#4c6034', '#627446'], lean: 0.12 },
        // pino a ombrello: tronco alto, chioma piatta verde scuro
        { list: pini, trunkH: 4.2, trunkR: [0.11, 0.2], crownY: 4.5, crownS: [2.1, 1.25, 2.1], flat: 0.6, bark: '#6a4a36', leaf: ['#2c4f26', '#345a2c', '#284822'], lean: 0.06 },
    ];
    let n = 0;
    for (const k of kinds) {
        if (!k.list.length) continue;
        const tg = new THREE.CylinderGeometry(k.trunkR[0], k.trunkR[1], k.trunkH, alta ? 8 : 5); tg.translate(0, k.trunkH / 2, 0);
        const cg = crown(alta, k.flat);
        const tm = new THREE.InstancedMesh(tg, K.mat(k.bark, { roughness: 0.95 }), k.list.length);
        const cm = new THREE.InstancedMesh(cg, K.mat('#ffffff', { roughness: 0.9, flatShading: !alta }), k.list.length);
        k.list.forEach(([x, z, sc, ry], i) => {
            const y = W.terrainAt(x, z) - 0.05, lx = (r() - 0.5) * k.lean, lz = (r() - 0.5) * k.lean;
            const sz = 0.8 + sc * 0.3;
            tm.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set(lx, ry, lz)), s.set(sz, sz, sz)));
            // la chioma segue la punta del tronco inclinato
            const top = k.crownY * sz;
            cm.setMatrixAt(i, m4.compose(p.set(x + Math.sin(lz) * -top * 0.9, y + top, z + Math.sin(lx) * top * 0.9), q.setFromEuler(e.set(0, ry, 0)), s.set(k.crownS[0] * sz, k.crownS[1] * sz, k.crownS[2] * sz)));
            cm.setColorAt(i, col.set(k.leaf[i % k.leaf.length]).offsetHSL(0, 0, (r() - 0.5) * 0.06));
            K.post(x, z, 0.26 * sz, y - 1, y + k.trunkH * sz);
        });
        for (const m of [tm, cm]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); K.group.add(m); }
        K.disp.push(tg, cg, tm, cm);
        n += k.list.length;
    }
    return { n };
}

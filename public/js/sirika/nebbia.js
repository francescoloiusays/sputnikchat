// =====================================================================
//  LIBRO V · LA NEBBIA AI CONFINI DI SIRIKA
//  «Più in là, da bambino, non ci andavi»: i colli di terra verso le
//  Terre Nuove (est) e verso il Bosco (ovest) finiscono in un banco di
//  nebbia chiara. Qui c'è quello che si vede (archi di velo, tre file
//  una dietro l'altra, che respirano piano); il muro che rimanda
//  indietro è sirikaWall (shared/sirika.js, usato da epoca.js).
// =====================================================================
import * as THREE from 'three';
import { ISOLA } from '../shared/sirika.js';
import { TERRE } from '../shared/terre.js';
import { BOSCO } from '../shared/bosco.js';

// il velo: bianco in basso, sfuma verso l'alto e ai due capi dell'arco
function veil(K) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    const img = g.createImageData(128, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
        const v = 1 - y / 63, u = x / 127;
        const side = Math.min(1, Math.min(u, 1 - u) * 5);
        const a = Math.pow(v, 1.6) * side * side * (0.85 + 0.15 * Math.sin(x * 0.31 + y * 0.17));
        const k = (y * 128 + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; K.disp.push(t);
    return t;
}

export function buildNebbia(K) {
    const M = ISOLA.MAIN, map = veil(K);
    const mats = [];
    for (const P of [TERRE, BOSCO]) {
        const th = Math.atan2(P.x - M.x, P.z - M.z), span = 0.62;
        [[M.r + 5, 0.92, 16], [M.r + 11, 0.8, 20], [M.r + 19, 0.7, 26]].forEach(([r, op, h], i) => {
            const geo = new THREE.CylinderGeometry(r, r, h, 40, 1, true, th - span / 2, span);
            geo.translate(0, h / 2 - 2, 0);
            const mat = new THREE.MeshBasicMaterial({ map, color: '#f6f3ec', transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false });
            const m = new THREE.Mesh(geo, mat);
            m.position.set(M.x, 0, M.z); m.renderOrder = 2 + i; m.userData.noReflect = true;
            K.group.add(m); K.disp.push(geo, mat);
            mats.push([mat, op, i * 1.7]);
        });
    }
    // respira: l'opacità sale e scende di poco, ogni fila col suo tempo
    let t = 0;
    K.tick((dt) => { t += dt; for (const [m, op, ph] of mats) m.opacity = op * (0.9 + 0.1 * Math.sin(t * 0.35 + ph)); });
    return {};
}

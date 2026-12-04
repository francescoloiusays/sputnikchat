// =====================================================================
//  IL MOLO IN ALTA DEFINIZIONE (Leggera, Splendida, Ultra)
//  I modelli fatti in Blender (tools/blender/molo.py) si scaricano a
//  parte: finché non arrivano resta il pontile di sempre, che è anche
//  quello su cui si cammina (i collider non cambiano mai).
//  Le maschere precalcolate (R occlusione, G spigoli, B bagnato,
//  A = 1 − 0,75·alghe) stanno sulla seconda UV.
// =====================================================================
import * as THREE from 'three';
import { moloUrl, MOLO_DECK } from '../shared/molo.js';
import { gltfLoader, assembleLods, RAIN } from './maschere.js';
import { suppress } from '../shared/hlod.js';
import { waveHeight } from '../shared/onde.js';
import { BARCA } from '../shared/mare.js';
import { QUALITY } from '../shared/quality.js';
import { makeMistBanks } from '../nebbia-bassa.js';

export { moloUrl, MOLO_DECK };

const LOD_DIST = [0, 28, 70];

export async function buildMolo(app, tier) {
    const url = moloUrl(tier);
    if (!url) return { group: null, dispose() {} };
    const W = app.world;
    const gltf = await gltfLoader().loadAsync(url);
    const { parts, disposables } = await assembleLods(app, gltf, url, LOD_DIST);
    const group = new THREE.Group();
    group.name = 'Molo HD';
    group.userData.reflect = true;     // nell'acqua vera
    for (const lod of Object.values(parts)) group.add(lod);

    // la riva: le y del modello sono sopra il suolo, qui si posano sul terreno
    if (parts.riva) parts.riva.traverse(c => {
        if (!c.isMesh) return;
        const p = c.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + W.terrainAt(p.getX(i), p.getZ(i)));
        p.needsUpdate = true;
        c.geometry.computeBoundingSphere(); c.geometry.computeBoundingBox();
    });
    // la casa della Retaia: lo scafo nuovo al posto di quello vecchio (banco, canne, reti restano)
    if (parts.barca_rovesciata) {
        parts.barca_rovesciata.position.set(BARCA.x, W.terrainAt(BARCA.x, BARCA.z), BARCA.z);
        parts.barca_rovesciata.rotation.y = BARCA.ry;
    }
    // la barca del Traghettatore galleggia sulle stesse onde dell'acqua (quattro sonde: prua, poppa, fianchi)
    const boat = parts.barca_traghettatore;
    const BX = MOLO_DECK.x + 2.6, BZ = MOLO_DECK.z1 - 3, YAW = 0.1, HALF_L = 1.6, HALF_B = 0.55, FREEBOARD = 0.1;
    let t = 0;
    const tick = (dt) => {
        if (!boat) return;
        t += dt;
        const h = W.lagoon?.heightAt || ((x, z) => waveHeight(x, z, t, 0.5));
        const fx = Math.sin(YAW), fz = Math.cos(YAW), rx = Math.cos(YAW), rz = -Math.sin(YAW);
        const bow = h(BX + fx * HALF_L, BZ + fz * HALF_L), stern = h(BX - fx * HALF_L, BZ - fz * HALF_L);
        const stb = h(BX + rx * HALF_B, BZ + rz * HALF_B), port = h(BX - rx * HALF_B, BZ - rz * HALF_B);
        boat.position.set(BX, (bow + stern + stb + port) / 4 + FREEBOARD, BZ);
        boat.rotation.set(-Math.atan2(bow - stern, 2 * HALF_L), YAW, Math.atan2(stb - port, 2 * HALF_B), 'YXZ');
    };
    tick(0);
    W.animated.push(tick);
    // la nebbia bassa attorno al Molo (Splendida e Ultra; in Ultra a fette, come un volume)
    let banks = null;
    if (tier === 'splendida' || tier === 'ultra') {
        banks = makeMistBanks({ cx: -2, cz: 104, rMin: 6, rMax: 40, count: 9, layers: QUALITY[tier].volumeFog ? 5 : 2, y: 0.15, height: 1.1, size: [14, 26], seed: 3, base: 0.3 });
        group.add(banks.group);
        (W.mistSheets ||= []).push(banks);
    }
    // la lanterna: il vetro si accende col buio, la fiamma vecchia (e la sua coppa) sta dentro
    const glass = [];
    group.traverse(c => { if (c.isMesh) for (const mm of [].concat(c.material)) if (mm.name === 'vetro') glass.push(mm); });
    const lightTick = () => {
        RAIN.value = W.wet || 0;
        const dark = Math.max(0, Math.min(1, ((W.wispDim ?? 0.3) - 0.3) / 0.7));
        for (const g of glass) g.emissiveIntensity = 0.35 + 2.4 * dark;
    };
    lightTick();
    W.animated.push(lightTick);

    // il vecchio resta pronto: si spegne solo ora che il nuovo c'è, e resta spento anche quando lo
    // streaming riaccende la sua cella (i blocchi fusi da lontano si rifanno senza di lui)
    const old = [...(W.dockBase || []), ...(W.barcaShell || []), ...(W.dockTorch || [])].filter(Boolean);
    const hideOld = (on) => (app.stream ? app.stream.suppress(old, on) : suppress(old, on));
    hideOld(true);

    return {
        group,
        dispose() {
            for (const fn of [tick, lightTick]) { const i = W.animated.indexOf(fn); if (i >= 0) W.animated.splice(i, 1); }
            if (banks) { W.mistSheets.splice(W.mistSheets.indexOf(banks), 1); banks.dispose(); }
            hideOld(false);
            for (const d of new Set(disposables)) d?.dispose?.();
        },
    };
}

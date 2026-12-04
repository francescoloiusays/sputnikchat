// =====================================================================
//  IL MOLO IN ALTA DEFINIZIONE (Leggera, Splendida, Ultra)
//  I modelli fatti in Blender (tools/blender/molo.py) si scaricano a
//  parte: finché non arrivano resta il pontile di sempre, che è anche
//  quello su cui si cammina (i collider non cambiano mai).
//  Le maschere precalcolate (R occlusione, G spigoli, B bagnato,
//  A = 1 − 0,75·alghe) stanno sulla seconda UV.
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { moloUrl, MOLO_DECK, texturesOf } from '../shared/molo.js';
import { suppress } from '../shared/hlod.js';
import { waveHeight } from '../shared/onde.js';
import { BARCA } from '../shared/mare.js';
import { QUALITY } from '../shared/quality.js';
import { makeMistBanks } from '../nebbia-bassa.js';

export { moloUrl, MOLO_DECK };

const DRACO = 'https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/';
const LOD_DIST = [0, 28, 70];
let loader = null;
const RAIN = { value: 0 };   // quanto piove (world.wet): il legno scurisce e luccica anche fuori dalla linea dell'acqua

function gltfLoader() {
    if (loader) return loader;
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    loader = new GLTFLoader().setDRACOLoader(draco);
    return loader;
}

// legno bagnato più scuro e lucido, alghe verdi sotto la linea dell'acqua, spigoli consumati
function useMasks(mat, masks) {
    const m = mat.clone();
    m.aoMap = masks; m.aoMapIntensity = 1;
    m.onBeforeCompile = (s) => {
        s.uniforms.uRain = RAIN;
        s.fragmentShader = 'uniform float uRain;\n' + s.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
            #ifdef USE_AOMAP
                vec4 mk = texture2D(aoMap, vAoMapUv);
                float mkAlgae = clamp((1. - mk.a) / .75, 0., 1.);
                float mkWet = max(mk.b, uRain * .85 * (.45 + .55 * mk.r));   // sotto le assi e fra le pietre piove meno
                diffuseColor.rgb *= 1. + .22 * (mk.g - .3);                          // gli spigoli più chiari, consumati
                diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .72, .42), mkAlgae * .8);   // le alghe: verde sporco sul legno, non macchie nere
                diffuseColor.rgb *= 1. - .55 * mkWet;                                  // il bagnato scurisce
            #endif`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            #ifdef USE_AOMAP
                roughnessFactor = mix(roughnessFactor, .38, mkWet * .7 * (1. - mkAlgae * .5));
            #endif`);
    };
    m.customProgramCacheKey = () => 'moloMasks';
    return m;
}

export async function buildMolo(app, tier) {
    const url = moloUrl(tier);
    if (!url) return { group: null, dispose() {} };
    const W = app.world, base = url.slice(0, url.lastIndexOf('/') + 1);
    const gltf = await gltfLoader().loadAsync(url);
    const texLoader = new THREE.TextureLoader();
    const maskTex = {};
    const maskFor = (name) => maskTex[name] || (maskTex[name] = texLoader.loadAsync(base + name + '.webp').then(t => {
        t.channel = 1; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = app.renderer.capabilities.getMaxAnisotropy();
        return t;
    }));

    // i nodi <nome>_LOD0/1/2 diventano un THREE.LOD per nome
    const byName = {};
    gltf.scene.traverse(o => {
        const m = o.name.match(/^(.*)_LOD(\d)$/);
        if (m && (o.isMesh || o.children.length)) (byName[m[1]] ||= [])[+m[2]] = o;
    });
    const group = new THREE.Group();
    group.name = 'Molo HD';
    group.userData.reflect = true;     // nell'acqua vera
    const disposables = [];
    const parts = {};
    for (const [name, levels] of Object.entries(byName)) {
        const lod = new THREE.LOD();
        lod.name = name;
        for (let i = 0; i < levels.length; i++) {
            const o = levels[i];
            if (!o) continue;
            o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrix();
            const masks = o.userData.masks ? await maskFor(o.userData.masks) : null;
            o.traverse(c => {
                if (!c.isMesh) return;
                c.castShadow = c.receiveShadow = i < 2;
                for (const mm of [].concat(c.material)) disposables.push(mm, ...texturesOf(mm));   // gli originali e le loro texture
                if (masks) c.material = Array.isArray(c.material) ? c.material.map(mm => useMasks(mm, masks)) : useMasks(c.material, masks);
                disposables.push(c.geometry, ...[].concat(c.material));
            });
            lod.addLevel(o, LOD_DIST[i] ?? 120);
        }
        group.add(lod);
        parts[name] = lod;
    }
    for (const t of await Promise.all(Object.values(maskTex))) disposables.push(t);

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

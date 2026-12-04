// =====================================================================
//  LE STOFFE VERE (skill 3d-cloth-material)
//  Rotoli, abiti, mantelli e tende dei modelli di Blender arrivano con
//  materiali chiamati stoffa_<tessuto>_<colore>: qui diventano tessuto.
//  - trama cotta su canvas, filo per filo: tela, saia o raso, ogni filo
//    con la sua larghezza, il suo tono, i suoi nodi e la torsione;
//  - lucentezza della stoffa (sheen) piccola e del colore della tinta;
//  - la luce delle lampade che passa da dietro nei tessuti sottili
//    (lino sì, lana no), più dove i fili lasciano spazio;
//  - la tinta non è mai uniforme: chiazze larghe e righe lungo l'ordito.
//  Le UV delle stoffe sono in metri di stoffa (Blender): la trama non si
//  stira sulle pieghe.
// =====================================================================
import * as THREE from 'three';
import { CLOTH, parseCloth, weavePattern } from './shared/stoffa.js';
import { texturesOf } from './shared/molo.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// l'altezza dei fili e il loro tono, per una tessera di nt × nt fili
function bakeWeave(c, res) {
    const H = new Float32Array(res * res), T = new Float32Array(res * res);
    const nt = c.nt;
    for (let py = 0; py < res; py++) for (let px = 0; px < res; px++) {
        const u = px / res * nt, v = py / res * nt, A = Math.floor(u), B = Math.floor(v), fu = u - A, fv = v - B;
        const wA = 0.8 + 0.17 * hash(A + 11), wB = 0.8 + 0.17 * hash(B + 37);
        const prof = (f, w) => { const d = (f - 0.5) * 2 / w; return Math.sqrt(Math.max(0, 1 - d * d)); };
        const over = weavePattern(c.weave, A, B);
        // sopra e sotto si scambiano dolcemente al bordo della cella
        const warpL = over ? 1 - 0.65 * 0.5 * sstep(0.05, 0.5, Math.abs(fv - 0.5)) : 0.35 + 0.65 * 0.5 * sstep(0.05, 0.5, Math.abs(fv - 0.5));
        const weftL = !over ? 1 - 0.65 * 0.5 * sstep(0.05, 0.5, Math.abs(fu - 0.5)) : 0.35 + 0.65 * 0.5 * sstep(0.05, 0.5, Math.abs(fu - 0.5));
        const slubA = 1 + 0.34 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * (v / nt * 2 + hash(A + 5)))), 12);
        const slubB = 1 + 0.34 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * (u / nt * 2 + hash(B + 9)))), 12);
        const pa = prof(fu, wA), pb = prof(fv, wB);
        const warpH = pa * (warpL * slubA + 0.22 * c.twist * Math.sin(2 * Math.PI * (5 * fv + 1.3 * fu)));
        const weftH = pb * (weftL * slubB + 0.22 * c.twist * Math.sin(2 * Math.PI * (5 * fu + 1.3 * fv)));
        const h = Math.max(warpH, weftH, 0), top = warpH >= weftH ? hash(A + 101) : hash(B + 203);
        H[py * res + px] = h;
        T[py * res + px] = (0.86 + 0.28 * top) * (0.5 + 0.5 * sstep(0.05, 0.85, h));
    }
    return { H, T };
}
// il cuoio: grana a puntini e pieghe sottili, senza trama
function bakeLeather(res) {
    const H = new Float32Array(res * res), T = new Float32Array(res * res);
    const n = (x, y, f, s) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, m = (k) => ((k % f) + f) % f;
        const q = (ii, jj) => hash(m(ii) * 57 + m(jj) * 131 + s); const ua = a * a * (3 - 2 * a), ub = b * b * (3 - 2 * b);
        return q(i, j) * (1 - ua) * (1 - ub) + q(i + 1, j) * ua * (1 - ub) + q(i, j + 1) * (1 - ua) * ub + q(i + 1, j + 1) * ua * ub; };
    for (let py = 0; py < res; py++) for (let px = 0; px < res; px++) {
        const x = px / res, y = py / res;
        const h = 0.55 * n(x, y, 48, 1) + 0.3 * n(x, y, 96, 2) + 0.15 * (1 - Math.abs(n(x, y, 12, 3) * 2 - 1));
        H[py * res + px] = h; T[py * res + px] = 0.85 + 0.25 * h;
    }
    return { H, T };
}
function toTextures(H, T, res, S) {
    const nrm = document.createElement('canvas'), col = document.createElement('canvas');
    nrm.width = nrm.height = col.width = col.height = res;
    const nd = nrm.getContext('2d').createImageData(res, res), cd = col.getContext('2d').createImageData(res, res);
    const at = (x, y) => H[((y + res) % res) * res + ((x + res) % res)];
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * S, dy = (at(x, y + 1) - at(x, y - 1)) * S;
        const l = Math.hypot(dx, dy, 1), i = (y * res + x) * 4;
        nd.data[i] = (-dx / l * 0.5 + 0.5) * 255; nd.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; nd.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd.data[i + 3] = 255;
        const t = Math.min(255, T[y * res + x] / 1.14 * 255);
        cd.data[i] = cd.data[i + 1] = cd.data[i + 2] = t; cd.data[i + 3] = Math.min(255, (1 - 0.58 * Math.min(1, H[y * res + x])) * 255);   // A: dove passa la luce
    }
    nrm.getContext('2d').putImageData(nd, 0, 0); col.getContext('2d').putImageData(cd, 0, 0);
    const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; return t; };
    return { map: mk(col, true), normalMap: mk(nrm, false) };
}

const texCache = new Map();   // per tessuto e risoluzione
const matCache = new Map();   // per nome e livello
function weaveTextures(kind, res) {
    const key = kind + res;
    if (!texCache.has(key)) {
        const c = CLOTH[kind];
        const { H, T } = c.weave === 'none' ? bakeLeather(res) : bakeWeave(c, res);
        texCache.set(key, toTextures(H, T, res, c.S));
    }
    return texCache.get(key);
}

export function clothMaterial(kind, color, tier) {
    const c = CLOTH[kind];
    const res = tier === 'leggera' ? 256 : 512;
    const base = weaveTextures(kind, res);
    // ogni materiale ha le sue copie (stessa immagine): la ripetizione è per tessuto
    const map = base.map.clone(), normalMap = base.normalMap.clone();
    const rep = c.weave === 'none' ? 1 / 0.12 : 1 / (c.nt * c.pitch);
    for (const t of [map, normalMap]) { t.repeat.set(rep, rep); t.needsUpdate = true; }
    const dye = new THREE.Color(color);
    const m = new THREE.MeshPhysicalMaterial({
        color: dye, map, normalMap, normalScale: new THREE.Vector2(c.nScale, c.nScale),
        roughness: c.rough, sheen: c.sheen, sheenRoughness: c.sheenR,
        sheenColor: dye.clone().lerp(new THREE.Color(1, 1, 1), 0.35).multiplyScalar(0.62),
        side: THREE.DoubleSide,
    });
    m.name = `stoffa_${kind}`;
    const U = { uThin: { value: c.thin }, uRep: { value: rep } };
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.fragmentShader = 'uniform float uThin, uRep;\n' + s.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
                // la tinta non è mai uniforme: chiazze larghe e righe lungo l'ordito (in metri di stoffa)
                vec2 stM = vMapUv / uRep;
                float stB = fract(sin(dot(floor(stM * 6.), vec2(12.9898, 78.233))) * 43758.5453);
                float stS = fract(sin(floor(stM.x * 180.) * 91.7) * 43758.5453);
                diffuseColor.rgb *= 1. + .09 * ((stB - .5) * .62 + (stS - .5) * .22);
                float stGap = texture2D(map, vMapUv).a;`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
                // la luce che passa da dietro, più fra i fili
                #if NUM_POINT_LIGHTS > 0
                for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
                    vec3 stL = pointLights[i].position - geometryPosition; float stD = length(stL);
                    float stA = getDistanceAttenuation(stD, pointLights[i].distance, pointLights[i].decay);
                    float stBack = pow(max(0., -dot(geometryNormal, stL / stD)), 1.15);
                    reflectedLight.directDiffuse += uThin * pointLights[i].color * stA * stBack * diffuseColor.rgb * vec3(1.7, 1.2, .85) * stGap;
                }
                #endif`);
    };
    m.customProgramCacheKey = () => 'stoffa';
    return m;
}

// sostituisce i materiali stoffa_<tessuto>_<colore> di un modello; restituisce quanti
export function applyCloth(root, tier) {
    let n = 0;
    const swap = (old) => {
        const p = parseCloth(old?.name);
        if (!p) return old;
        const key = old.name.replace(/\.\d+$/, '') + tier;
        if (!matCache.has(key)) matCache.set(key, clothMaterial(p.kind, p.color, tier));
        old.dispose(); for (const t of texturesOf(old)) t.dispose();
        n++;
        return matCache.get(key);
    };
    root.traverse(o => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
    return n;
}

export function disposeCloth() {
    for (const m of matCache.values()) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
    for (const t of texCache.values()) { t.map.dispose(); t.normalMap.dispose(); }
    matCache.clear(); texCache.clear();
}

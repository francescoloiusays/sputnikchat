// =====================================================================
//  I MODELLI DI BLENDER NEL GIOCO (Molo, Piazza, botteghe)
//  Caricatore GLTF con Draco, livelli di dettaglio per nome
//  (<nome>_LOD0/1/2 → THREE.LOD) e maschere precalcolate sulla seconda
//  UV (tools/blender/common.py, bake_masks):
//    R occlusione, G spigoli, B bagnato, A = 1 − 0,75·alghe.
//  Sulla pietra della piazza A è 1: niente alghe, solo bagnato e spigoli.
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { texturesOf } from '../shared/molo.js';

const DRACO = 'https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/';
let loader = null;
// quanto piove (world.wet): legno e pietra scuriscono e luccicano anche fuori dalla linea dell'acqua
export const RAIN = { value: 0 };

export function gltfLoader() {
    if (loader) return loader;
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    loader = new GLTFLoader().setDRACOLoader(draco);
    return loader;
}

// bagnato più scuro e lucido, alghe verdi sotto la linea dell'acqua, spigoli consumati
export function useMasks(mat, masks) {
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

// i nodi <nome>_LOD0/1/2 del GLB diventano un THREE.LOD per nome, con le maschere accanto al file.
// Restituisce { parts: {nome: LOD}, others: [nodi senza LOD], disposables }
export async function assembleLods(app, gltf, url, dist = [0, 28, 70]) {
    const base = url.slice(0, url.lastIndexOf('/') + 1);
    const texLoader = new THREE.TextureLoader();
    const maskTex = {};
    const maskFor = (name) => maskTex[name] || (maskTex[name] = texLoader.loadAsync(base + name + '.webp').then(t => {
        t.channel = 1; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = app.renderer.capabilities.getMaxAnisotropy();
        return t;
    }));
    const byName = {}, others = [];
    for (const o of [...gltf.scene.children]) {
        const m = o.name.match(/^(.*)_LOD(\d)$/);
        if (m && (o.isMesh || o.children.length)) (byName[m[1]] ||= [])[+m[2]] = o;
        else others.push(o);
    }
    const disposables = [], parts = {};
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
            lod.addLevel(o, dist[i] ?? 120);
        }
        parts[name] = lod;
    }
    for (const o of others) o.traverse(c => { if (c.isMesh) disposables.push(c.geometry, ...[].concat(c.material).flatMap(mm => [mm, ...texturesOf(mm)])); });
    for (const t of await Promise.all(Object.values(maskTex))) disposables.push(t);
    return { parts, others, disposables };
}

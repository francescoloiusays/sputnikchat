// =====================================================================
//  IL LASTRICATO DELLA PIAZZA (Leggera, Splendida, Ultra)
//  Ciottoli fotografati (cobblestone_floor_04, Poly Haven CC0) su una
//  mesh sola: la piazza, un sagrato davanti a ogni bottega e i vialetti
//  che li uniscono (shared/piazza.js paveWeight). Il bordo si sgrana in
//  pietre sparse. Le pozzanghere sono vive: con la pioggia vera si
//  riempiono a poco a poco nelle fughe e nei punti bassi, ricevono i
//  cerchi delle gocce, poi asciugano piano (puddleStep). Riflettono il
//  cielo; in Splendida e Ultra anche la piazza (uno specchio piano a
//  mezza risoluzione, acceso solo se ci sono pozzanghere e sei vicino).
// =====================================================================
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { paveWeight, puddleStep, PAVE_BOUNDS, PLAZA } from './shared/piazza.js';
import { hideInMirror, mirrorTicker } from './shared/riflesso.js';
import { OVER } from './world.js';

const STEP = 0.25;        // lato della griglia (m)
const TILE = 2.2;         // la foto copre circa 2,2 m
const MIRROR_NEAR = 40;   // lo specchio delle pozzanghere si accende entro 40 m
const MIRROR_RANGE = 30;  // nel riflesso entra ciò che sta entro 30 m

function buildGeometry(W) {
    const { x0, x1, z0, z1 } = PAVE_BOUNDS;
    const nx = Math.round((x1 - x0) / STEP), nz = Math.round((z1 - z0) / STEP);
    const pos = [], uv = [], edge = [], idx = [];
    const id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const vert = (i, j) => {
        const k = j * (nx + 1) + i;
        if (id[k] >= 0) return id[k];
        const x = x0 + i * STEP, z = z0 + j * STEP, t = W.terrainAt(x, z);
        // sulla piazza il lastricato è piano a P.h (come il vecchio); fuori segue il terreno
        const r = Math.hypot(x - PLAZA.x, z - PLAZA.z), disk = 1 - Math.min(1, Math.max(0, (r - PLAZA.r + 0.2) / 1.2));
        const y = Math.max(t + 0.03, t + 0.03 + (PLAZA.h + 0.03 - t - 0.03) * disk);
        id[k] = pos.length / 3;
        pos.push(x, y, z); uv.push(x / TILE, z / TILE); edge.push(paveWeight(x, z));
        return id[k];
    };
    const w = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) w[j * (nx + 1) + i] = paveWeight(x0 + i * STEP, z0 + j * STEP);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        if (Math.max(w[a], w[a + 1], w[a + nx + 1], w[a + nx + 2]) <= 0) continue;
        const v00 = vert(i, j), v10 = vert(i + 1, j), v01 = vert(i, j + 1), v11 = vert(i + 1, j + 1);
        idx.push(v00, v01, v10, v10, v01, v11);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
}

const GLSL_NOISE = `
    float pvH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec2 pvH2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
    float pvN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(pvH(i), pvH(i + vec2(1, 0)), f.x), mix(pvH(i + vec2(0, 1)), pvH(i + vec2(1, 1)), f.x), f.y); }
    float pvF(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * pvN(p); p = p * 2.07 + 3.1; a *= .5; } return s / .9375; }
    // i cerchi delle gocce: una goccia per cella, che si allarga e svanisce; restituisce la pendenza
    vec2 pvRing(vec2 p, float t, float cell, float seed) {
        vec2 c = floor(p / cell), h = pvH2(c + seed);
        vec2 o = (c + .15 + .7 * h) * cell;
        float ph = fract(t * (.7 + .5 * h.x) + h.y), r = ph * cell * .45;
        vec2 d = p - o; float l = max(length(d), 1e-4);
        float ring = exp(-pow((l - r) / (.02 + .03 * ph), 2.)) * (1. - ph) * (1. - ph);
        return d / l * ring * sin((l - r) * 90.);
    }`;

// include: gruppi che stanno all'origine ma devono entrare nel riflesso (la Piazza HD)
export function makeLastricato(app, tier, { include = [] } = {}) {
    const W = app.world;
    const geo = buildGeometry(W);
    const photo = W.photo('cobblestone_floor_04', 1);
    const mat = new THREE.MeshStandardMaterial({ ...photo, color: '#c9c1c4', ...OVER });
    mat.name = 'lastricato';
    const U = {
        uLevel: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 },
        uMirror: { value: null }, uMirrorOn: { value: 0 }, uMirrorMat: { value: new THREE.Matrix4() },
    };
    mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader = 'attribute float aEdge;\nvarying float vEdge;\nvarying vec3 vPW;\nvarying vec4 vMirUv;\nuniform mat4 uMirrorMat;\n' + s.vertexShader
            .replace('#include <project_vertex>', `#include <project_vertex>
                vec4 pvW = modelMatrix * vec4(transformed, 1.0);
                vPW = pvW.xyz; vEdge = aEdge; vMirUv = uMirrorMat * pvW;`);
        s.fragmentShader = `uniform float uLevel, uWet, uRain, uTime, uMirrorOn;
            uniform sampler2D uMirror;
            varying float vEdge; varying vec3 vPW; varying vec4 vMirUv;
            ${GLSL_NOISE}
            ` + s.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
                // il bordo si sgrana: ogni ciottolo (circa 25 cm) resta o sparisce
                if (vEdge < .999 && pvH(floor(vPW.xz * 4.1)) > vEdge * 1.1 - .05) discard;
                float pvLum = dot(diffuseColor.rgb, vec3(.3, .59, .11));
                float pvJoint = 1. - smoothstep(.16, .34, pvLum);                     // le fughe col muschio, più basse
                float pvDepth = smoothstep(.3, .85, pvF(vPW.xz * .34)) * .8 + pvJoint * .2;   // dove l'acqua si raccoglie: conche sparse e fughe
                float pvTh = 1. - uLevel * .55;                                        // piena pioggia: circa un terzo della piazza
                float pvPud = uLevel > .002 ? smoothstep(pvTh - .035, pvTh + .015, pvDepth) : 0.;
                pvPud *= smoothstep(.4, .9, vEdge);                                    // non sul bordo sgranato
                vec2 pvRip = (pvRing(vPW.xz, uTime, .55, 0.) + pvRing(vPW.xz + .27, uTime * 1.13, .41, 7.)) * uRain;
                diffuseColor.rgb *= 1. - .32 * uWet * (1. - pvPud);                    // la pietra bagnata scurisce
                diffuseColor.rgb *= mix(1., .48, pvPud);                               // sott'acqua ancora di più
                diffuseColor.rgb *= mix(.82, 1., vEdge);`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
                roughnessFactor = mix(roughnessFactor, .45, uWet * .65);
                roughnessFactor = mix(roughnessFactor, .035, pvPud);`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                vec3 pvNV = normalize((viewMatrix * vec4(normalize(vec3(-pvRip.x * .35, 1., -pvRip.y * .35)), 0.)).xyz);
                normal = normalize(mix(normal, pvNV, pvPud));`)
            .replace('#include <opaque_fragment>', `
                if (uMirrorOn > 0. && pvPud > 0.) {
                    vec4 pvMu = vMirUv; pvMu.xy += pvRip * .05 * pvMu.w;
                    vec3 pvRefl = texture2DProj(uMirror, pvMu).rgb * .8;          // l'acqua sporca non è uno specchio
                    float pvFr = .02 + .98 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 5.);
                    outgoingLight = mix(outgoingLight, pvRefl, pvPud * uMirrorOn * (.12 + .68 * pvFr));
                }
                #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'lastricato';

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'lastricato';
    mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.name = 'lastricato';
    group.add(mesh);

    // lo specchio delle pozzanghere (Splendida, Ultra): uno solo, all'altezza della piazza
    let mirror = null, turn = null;
    if (tier === 'splendida' || tier === 'ultra') {
        const r = new THREE.Vector2(); app.renderer?.getDrawingBufferSize?.(r);
        const tw = Math.max(512, Math.round((r.x || 1600) / 2)), th = Math.max(256, Math.round((r.y || 900) / 2));
        mirror = new Reflector(new THREE.PlaneGeometry(PAVE_BOUNDS.x1 - PAVE_BOUNDS.x0, PAVE_BOUNDS.z1 - PAVE_BOUNDS.z0), { textureWidth: tw, textureHeight: th, clipBias: 0.01 });
        mirror.rotation.x = -Math.PI / 2;
        mirror.position.set((PAVE_BOUNDS.x0 + PAVE_BOUNDS.x1) / 2, PLAZA.h + 0.03, (PAVE_BOUNDS.z0 + PAVE_BOUNDS.z1) / 2);
        mirror.material.colorWrite = false; mirror.material.depthWrite = false;   // disegna solo il riflesso, non sé stesso
        mirror.renderOrder = -1;                  // prima del lastricato, che ne legge l'immagine
        mirror.visible = false;
        mirror.userData.noReflect = true;
        group.add(mirror);
        U.uMirror.value = mirror.getRenderTarget().texture;
        const reflect = mirror.onBeforeRender, skip = [], q = {}, cellOf = new WeakMap(), inv = new THREE.Matrix4();
        turn = mirrorTicker(2);
        mirror.onBeforeRender = function (renderer, scene, camera) {
            if (scene.overrideMaterial) return;   // la passata dell'ombra di contatto
            // un fotogramma sì e uno no, e solo per la telecamera del gioco (non dentro il vetro dello specchio incantato):
            // le gocce increspano comunque il riflesso, e costa la metà (misurato: +0,9 ms invece di +2,1)
            if (!turn.turn(camera === app.camera)) return;
            skip.length = 0;
            const cp = camera.position, stream = app.stream;
            if (stream) for (const b of stream.list) cellOf.set(b.g, b);
            for (const c of scene.children) {
                if (!c.visible || c.isLight || c === W.terrain || c === app.sky) continue;
                const b = cellOf.get(c);
                q.reflect = !!c.userData.reflect; q.include = include.includes(c); q.isGroup = !!c.isGroup; q.cell = !!b;
                q.posLenSq = c.position.lengthSq(); q.dist = c.position.distanceTo(cp);
                q.cellDist = b ? b.sphere.center.distanceTo(cp) - b.sphere.radius : 0;
                if (c !== group && hideInMirror(q, MIRROR_RANGE)) { skip.push(c); c.visible = false; }
            }
            mesh.visible = false;                 // il lastricato non entra nel suo stesso riflesso
            scene.traverse(o => { if (o.visible && (o.userData.noReflect || o.isSprite || o.isPoints)) { skip.push(o); o.visible = false; } });
            reflect.call(mirror, renderer, scene, camera);
            mesh.visible = true;
            for (const o of skip) o.visible = true;
            U.uMirrorMat.value.copy(mirror.material.uniforms.textureMatrix.value).multiply(inv.copy(mirror.matrixWorld).invert());
        };
    }

    let level = 0, t = 0, forced = null;
    const api = {
        group, mesh, mirror,
        // quando le foto dei ciottoli sono arrivate: prima il lastricato sarebbe nero
        ready: W.texReady ? W.texReady(photo.map, photo.normalMap, photo.roughnessMap) : Promise.resolve(),
        get level() { return level; },
        // per le prove: fissa il livello delle pozzanghere (null: torna alla pioggia vera)
        setLevel(v) { forced = v; if (v != null) level = v; },
        update(dt) {
            const S = W.envS;
            t += dt;
            turn?.tick();
            if (forced == null) level = puddleStep(level, S?.rain || 0, S?.cover || 0, dt);
            U.uLevel.value = level; U.uWet.value = W.wet || 0; U.uRain.value = (S?.rain || 0) * (1 - (S?.cover || 0)); U.uTime.value = t;
            if (mirror) {
                const near = !W.focus || Math.hypot(W.focus.x - PLAZA.x, W.focus.z - PLAZA.z) < MIRROR_NEAR;
                mirror.visible = level > 0.05 && near;
                U.uMirrorOn.value = mirror.visible ? 1 : 0;
            }
        },
        dispose() {
            geo.dispose(); mat.dispose();
            for (const k of ['map', 'normalMap', 'roughnessMap']) photo[k]?.dispose();
            if (mirror) { mirror.geometry.dispose(); mirror.dispose(); }
        },
    };
    return api;
}

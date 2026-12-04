// =====================================================================
//  LE FINESTRE DELLE BOTTEGHE: LA STANZA DIETRO IL VETRO (interior mapping)
//  Un rettangolo per finestra. Per ogni pixel lo shader prende lo sguardo,
//  trova dove colpisce la scatola della stanza (fondo, fianchi, pavimento,
//  soffitto) e ci mette il riquadro giusto dell'atlante ripreso in Blender
//  (tools/blender/common.py, render_room_atlas): la prospettiva cambia
//  muovendosi. A metà profondità c'è uno strato con i mobili staccati dai
//  muri, con la sua trasparenza. Sopra: vetro piombato a riquadri, un po'
//  storto ognuno a suo modo, e il riflesso del cielo (Fresnel), che di
//  giorno vince sulla stanza; di notte la stanza si accende con le lampade.
//  Coordinate della stanza = coordinate della bottega (origine al centro
//  del pavimento, porta e finestre verso +z); winPos sposta l'oggetto della
//  finestra in quelle coordinate (0 per i piani del GLB, già nella bottega).
// =====================================================================
import * as THREE from 'three';
import { windowGlow } from './shared/piazza.js';

// l'ordine dei riquadri, come ATLAS_TILES in tools/blender/common.py
export const ATLAS_TILES = ['fondo', 'sinistra', 'destra', 'pavimento', 'soffitto', 'mezzo'];
const MID_DEPTH = 0.45;   // lo strato dei mobili, a questa frazione della profondità dalla finestra

const vert = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    uniform vec3 uWinPos;
    varying vec3 vRoom;
    varying vec3 vCam;
    varying vec2 vUv;
    void main() {
        vUv = uv;
        vRoom = position + uWinPos;
        // la telecamera nelle coordinate dell'oggetto (uguali per i quattro vertici)
        vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz + uWinPos;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }`;

const frag = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform sampler2D uAtlas;
    uniform vec3 uRoom;          // larghezza (x), altezza (y), profondità (z)
    uniform float uGlow, uMid, uExposure;
    uniform vec3 uSky, uLead;
    varying vec3 vRoom;
    varying vec3 vCam;
    varying vec2 vUv;
    float wh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    // il riquadro i dell'atlante (3 × 2, righe dall'alto), coordinate dentro il riquadro in 0..1
    vec4 tile(float i, vec2 t) {
        t = clamp(t, vec2(.003), vec2(.997));
        float col = mod(i, 3.), row = floor(i / 3.);
        return texture2D(uAtlas, vec2((col + t.x) / 3., 1. - (row + 1.) / 2. + t.y / 2.));
    }
    void main() {
        vec3 W = uRoom * vec3(.5, 1., .5);
        // il vetro a riquadri: 4 × 4 piombi; ogni riquadro piega un poco lo sguardo
        vec2 q = vUv * 4.;
        vec2 cell = floor(q);
        vec3 d = normalize(vRoom - vCam);
        d.xy += (vec2(wh(cell), wh(cell + 7.1)) - .5) * .035;
        d = normalize(d);
        // dove lo sguardo esce dalla scatola: il piano più vicino davanti
        vec3 hi = vec3(W.x, uRoom.y, W.z), lo = vec3(-W.x, 0., -W.z);
        vec3 tt = (mix(lo, hi, step(0., d)) - vRoom) / d;
        float t = min(tt.x, min(tt.y, tt.z));
        vec3 h = vRoom + d * t;
        vec4 c;
        if (t == tt.z) c = tile(0., vec2((h.x + W.x) / uRoom.x, h.y / uRoom.y));
        else if (t == tt.x) c = d.x < 0. ? tile(1., vec2((W.z - h.z) / uRoom.z, h.y / uRoom.y))
                                         : tile(2., vec2((h.z + W.z) / uRoom.z, h.y / uRoom.y));
        else c = d.y < 0. ? tile(3., vec2((h.x + W.x) / uRoom.x, (W.z - h.z) / uRoom.z))
                          : tile(4., vec2((h.x + W.x) / uRoom.x, (h.z + W.z) / uRoom.z));
        // lo strato di mezzo, se lo sguardo lo attraversa prima del muro
        float tm = (uMid - vRoom.z) / d.z;
        if (d.z < 0. && tm > 0. && tm < t) {
            vec3 m = vRoom + d * tm;
            vec2 mu = vec2((m.x + W.x) / uRoom.x, m.y / uRoom.y);
            if (mu.x > 0. && mu.x < 1. && mu.y > 0. && mu.y < 1.) { vec4 mc = tile(5., mu); c.rgb = mix(c.rgb, mc.rgb, mc.a); }
        }
        vec3 room = c.rgb * uGlow * uExposure;
        // il vetro: riflesso del cielo con Fresnel, più forte di sbieco; un velo di sporco
        float cosT = clamp(-d.z, 0., 1.);
        float F = .05 + .95 * pow(1. - cosT, 5.);
        float dirt = .06 + .05 * wh(cell + 3.3);
        vec3 col = room * (1. - F) + uSky * (F + dirt);
        // i piombi fra i riquadri
        vec2 e = abs(fract(q) - .5);
        float lead = smoothstep(.43, .47, max(e.x, e.y));   // anche il bordo: lì fract è 0
        col = mix(col, uLead, lead);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }`;

// atlas: la texture <bottega>_stanza.webp (sRGB); roomSize: [larghezza, altezza, profondità]
export function interiorWindowMaterial(atlas, { roomSize = [8, 3.8, 7], winPos = [0, 0, 0], shop = 'forgia' } = {}) {
    atlas.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
            uAtlas: { value: null },
            uRoom: { value: new THREE.Vector3(...roomSize) },
            uWinPos: { value: new THREE.Vector3(...winPos) },
            uMid: { value: roomSize[2] / 2 - MID_DEPTH * roomSize[2] },
            uGlow: { value: windowGlow(1, shop, 0) },
            uExposure: { value: 1.8 },   // l'atlante è ripreso scuro, con le sole lampade
            uSky: { value: new THREE.Color('#8a8fa0') },
            uLead: { value: new THREE.Color('#16151a') },
        }]),
        vertexShader: vert, fragmentShader: frag, fog: true,
    });
    m.uniforms.uAtlas.value = atlas;   // fuori da merge: le texture non si clonano
    m.userData.shop = shop;
    m.name = `finestra_${shop}`;
    return m;
}

// ogni fotogramma: la stanza si accende col buio (torchK) e nella forgia tremola col fuoco;
// sky: il colore del cielo che il vetro riflette (di solito quello della nebbia)
export function update(mat, torchK, t, sky) {
    mat.uniforms.uGlow.value = windowGlow(torchK, mat.userData.shop, t);
    if (sky) mat.uniforms.uSky.value.copy(sky);
}

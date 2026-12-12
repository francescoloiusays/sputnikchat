// =====================================================================
//  L'ISOLA FANTASMA
//  Laguna notturna, isola con rovine basse, cimitero, villaggio con
//  botteghe, ponte di legno e castello con l'Arena dei duelli.
// =====================================================================
import * as THREE from 'three';
import { QUALITY, isHigh } from './shared/quality.js';
import { makeLagoon } from './acqua.js';
import { MOLO_DECK, moloCut } from './shared/molo.js';
import { makeMistBanks } from './nebbia-bassa.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { ELEMENTS, GATHER, FISH_SPOT, STONES, GRAVES, GRAVES_LEVEL, BOUNTY_BOARD, FOUNTAIN, PHONE_SPOT, CANTO_SEEDS, WHITE_ROOM, TOLL } from './shared/catalog.js';
import { buildChapel, buildCemetery as buildGraveyard } from './rovine.js';
import { suppress } from './shared/hlod.js';
import { TABLETS } from './shared/lore.js';
import { FireSet, makeSconce, makeBrazier, Gallery, makeWindow } from './decor.js';
import { buildKeep, buildWhiteRoom, buildGarden, GARDENS } from './room.js';
import { addSkyExtras, addSnowCover, SNOW_COVER } from './sky.js';
import { rivaHeight, rivaShore, nearRiva, RIVA, RP, HUTS, RIVA_PATHS, rivaPt, rivaUV } from './shared/riva.js';
import { buildBazar, buildBarca, buildStalla } from './bancarelle.js';
import { terreMask, terreRelief, PADS, TERRE_PATHS, nearTerreBuild, inTerre } from './shared/terre.js';
import { BOSCO, boscoMask, boscoRelief, BOSCO_PADS, BOSCO_PATHS, nearBoscoBuild, inBosco } from './shared/bosco.js';
import { buildTerre } from './terre.js';
import { Relief, tileHeights, roughRock } from './realism.js';
import { Grass } from './grass.js';
import { sirikaZone, SASSI } from './shared/sirika.js';
import { buildWeapon } from './character.js';

// --- LAYOUT (metri) ---
export const WORLD = {
    // Libro IV: la mappa si allarga a ovest per il Bosco che Profuma; resta quadrata (480 m), così carte e minimappa non si deformano
    MIN_X: -300, MAX_X: 180, MIN_Z: -260, MAX_Z: 220, SEG: 266,
    BOSCO,
    MAIN: { x: 0, z: 20, r: 74 },
    ISLET: { x: 0, z: -104, r: 34 },
    // Libro II: lo scoglio del Faro Spento, a nord-est nella laguna (ci si arriva in barca)
    WATER_Y: 0, SWIM_Y: -1.15, SWIM_RANGE: 14,   // pelo dell'acqua, dove galleggiano i piedi a nuoto, quanti metri si nuota lontano dalla terra
    FARO: { x: 138, z: -150, r: 21, pad: 2.6, dock: { dir: [-0.495, 0.869], r0: 18, r1: 31, w: 2.6, y: 1.25 } },
    // Libro II, capitolo III: la secca dove si è arenata la vecchia barca del Traghettatore (sud-ovest, in barca)
    RELITTO: { x: -148, z: 118, r: 17, dir: [0.834, -0.552] },
    CASTLE: { x: 0, z: -104, half: 19, base: 3.2, wallH: 6.5 },
    ARENA: { x: 0, z: -100, r: 7.5, top: 3.55 },
    KEEP: { x: 0, z: -118.8, w: 12, d: 10, h: 15, t: 1 },          // mastio, addossato al muro nord
    ROOM: { x: 0, z: -118.8, w: 10, d: 8, floor: 7.6, h: 3.6 },    // Stanza Bianca al piano di sopra (pavimento = base + 4.4)
    BRIDGE: { x: 0, z0: -33, z1: -79, w: 3.4 },
    PLAZA: { x: 0, z: 14, r: 11, h: 1.5 },
    SPAWN: { x: 0, z: 32 },
    SHOPS: {
        forgia: { x: -21, z: 10, ry: Math.PI / 2, h: 1.6 },
        sartoria: { x: 21, z: 10, ry: -Math.PI / 2, h: 1.6 },
        bazar: { x: 17, z: 36, ry: -Math.PI / 2, h: 1.5 },
    },
    MIRROR: { x: 13, z: 2 },
    CEMETERY: { x: -33, z: 40 },
    PATH: [[0, 92], [0, 32], [0, 14], [0, -33]],
    SIDE_PATHS: [[[0, 14], [-17, 10]], [[0, 14], [17, 10]], [[0, 32], [13, 36]], [[0, 32], [-26, 40]], ...TERRE_PATHS, ...BOSCO_PATHS],   // + i sentieri delle Terre Nuove (shared/terre.js)
};

// il faro e il sentiero dal molo alla porta restano sgombri (niente alberi, rocce o canne)
export function nearFaroWay(x, z, m = 0) {
    const F = WORLD.FARO, ox = x - F.x, oz = z - F.z, [dx, dz] = F.dock.dir;
    const along = ox * dx + oz * dz, lat = Math.abs(-ox * dz + oz * dx);
    return Math.hypot(ox, oz) < 7.5 + m || (along > 0 && along < F.dock.r1 + 2 && lat < 3.4 + m);
}

// la Secca del Relitto è tutta sabbia: niente alberi, rocce o canne messe a caso (le sue le mette la regione)
export function nearRelitto(x, z, m = 0) {
    const R = WORLD.RELITTO;
    return Math.hypot(x - R.x, z - R.z) < R.r + 12 + m;
}

// --- RUMORE ---
function hash(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function distSeg(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function pathDist(x, z) {
    let d = Infinity;
    const P = WORLD.PATH;
    for (let i = 0; i < P.length - 1; i++) d = Math.min(d, distSeg(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
    for (const [a, b] of WORLD.SIDE_PATHS) d = Math.min(d, distSeg(x, z, a[0], a[1], b[0], b[1]) + 0.6);
    return d;
}

function islandMask(x, z) {
    const M = WORLD.MAIN, I = WORLD.ISLET;
    const ax = x - M.x, az = z - M.z, a = Math.atan2(az, ax);
    const rM = M.r * (1 + 0.12 * Math.sin(a * 3 + 1.3) + 0.08 * Math.sin(a * 5 + 0.4) + 0.05 * Math.sin(a * 9));
    const bx = x - I.x, bz = z - I.z;
    const rI = I.r * (1 + 0.07 * Math.sin(Math.atan2(bz, bx) * 4 + 0.7));
    const F = WORLD.FARO, fx = x - F.x, fz = z - F.z, fa = Math.atan2(fz, fx);
    const rF = F.r * (1 + 0.1 * Math.sin(fa * 3 + 2.1) + 0.05 * Math.sin(fa * 7));
    // la secca: lunga e storta, come un banco di sabbia lasciato dalla corrente
    const R = WORLD.RELITTO, rx = x - R.x, rz = z - R.z, ra = Math.atan2(rz, rx);
    const rR = R.r * (1 + 0.28 * Math.cos(2 * (ra - 0.5)) + 0.07 * Math.sin(ra * 5 + 1));
    return Math.max(1 - Math.hypot(ax, az) / rM, 1 - Math.hypot(bx, bz) / rI, 1 - Math.hypot(fx, fz) / rF, 1 - Math.hypot(rx, rz) / rR, terreMask(x, z), boscoMask(x, z));
}

function computeHeight(x, z) {
    const m = islandMask(x, z);
    let base;
    if (m < -0.15) base = Math.max(-9, -1.6 + (m + 0.15) * 30);
    else base = -1.6 + smooth(-0.15, 0.32, m) * 2.5;
    const hills = (fbm(x * 0.022, z * 0.022) * 0.5 + 0.5) * 4.6 * smooth(0.18, 0.62, m) + fbm(x * 0.09 + 7, z * 0.09) * 0.35 * smooth(0.05, 0.3, m);
    let h = base + hills + (terreRelief(x, z) + boscoRelief(x, z)) * smooth(0.05, 0.35, m);   // il colle e lo sperone delle Terre Nuove
    // sentieri più dolci
    const pd = pathDist(x, z);
    h = lerp(h, base + 0.35 + hills * 0.25, (1 - smooth(2.5, 7, pd)) * smooth(0.0, 0.25, m));
    h = lerp(h, 1.7, 1 - smooth(8, 14, Math.hypot(x - WORLD.CEMETERY.x, z - WORLD.CEMETERY.z)) * 0.6);
    // piazza e botteghe: spianate per ultime, così il terreno sta esattamente alla loro quota
    // (prima finiva alla stessa altezza dei pavimenti e le due superfici sfarfallavano)
    const P = WORLD.PLAZA;
    h = lerp(h, P.h, 1 - smooth(P.r, P.r + 9, Math.hypot(x - P.x, z - P.z)));
    for (const s of Object.values(WORLD.SHOPS)) h = lerp(h, s.h, 1 - smooth(6, 11, Math.hypot(x - s.x, z - s.z)));
    // altopiano del castello
    const C = WORLD.CASTLE;
    const dq = Math.pow(Math.pow(Math.abs(x - C.x), 4) + Math.pow(Math.abs(z - C.z), 4), 0.25);
    h = lerp(h, C.base, 1 - smooth(25, 31, dq));
    // gli spiazzi delle Terre Nuove: studio, Tavola Lunga, borgo, cantiere
    for (const P of PADS) h = lerp(h, P.h, 1 - smooth(P.r, P.r + 6, Math.hypot(x - P.at[0], z - P.at[1])));
    for (const P of BOSCO_PADS) h = lerp(h, P.h, 1 - smooth(P.r, P.r + 7, Math.hypot(x - P.at[0], z - P.at[1])));   // lo spiazzo della locanda
    // spiazzo piano ai piedi del faro
    const F = WORLD.FARO;
    h = lerp(h, F.pad, 1 - smooth(5.5, 10, Math.hypot(x - F.x, z - F.z)));
    // la secca resta bassa: dune di sabbia appena sopra l'acqua
    const R = WORLD.RELITTO, dR = Math.hypot(x - R.x, z - R.z);
    if (dR < R.r * 1.6) h = lerp(h, Math.min(base, 0.36 + fbm(x * 0.09, z * 0.09) * 0.22), 1 - smooth(R.r * 1.2, R.r * 1.55, dR));
    return moloCut(x, z, h);   // sotto il pontile la riva scende: l'acqua arriva fra i pali
}

// --- TEXTURE PROCEDURALI ---
function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
    return canvasTex(128, 128, (g) => {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, inner); gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.5)')); gr.addColorStop(1, outer);
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
}


// --- CIELO: atmosfera fisica (Preetham) di giorno, il gradiente dell'isola di notte,
//     la foschia all'orizzonte dello stesso colore della nebbia, e la vena viola (shared/cielo.js) ---
const SKY_FS = `
    uniform vec3 top, mid, low, hor;            // il gradiente dell'isola (notte, alba, tramonto)
    uniform vec3 sunDir, haze;
    uniform float rayleigh, turbidity, mie, mieG, day, violet, hazeAmt, cloud, gain;
    varying vec3 vDir;
    const float PI = 3.141592653589793;
    const vec3 lambda = vec3(680e-9, 550e-9, 450e-9);
    const vec3 totalRayleigh = vec3(5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5);
    const vec3 MieConst = vec3(1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14);
    vec3 totalMie(float T) { float c = (0.2 * T) * 10e-18; return 0.434 * c * MieConst; }
    float rayleighPhase(float c) { return (3.0 / (16.0 * PI)) * (1.0 + c * c); }
    float hgPhase(float c, float g) { float g2 = g * g; return (1.0 / (4.0 * PI)) * ((1.0 - g2) / pow(1.0 - 2.0 * g * c + g2, 1.5)); }
    vec3 preetham(vec3 dir) {
        vec3 up = vec3(0.0, 1.0, 0.0);
        float zen = dot(sunDir, up);
        float sunE = 1000.0 * max(0.0, 1.0 - exp(-((PI / 1.95) - acos(clamp(zen, -1.0, 1.0))) / 1.5));
        float fade = 1.0 - clamp(1.0 - exp(sunDir.y), 0.0, 1.0);
        float rC = max(rayleigh - (1.0 - fade), 0.05);   // mai negativo: altrimenti le potenze danno NaN (e il bagliore annerisce tutto)
        vec3 bR = totalRayleigh * rC, bM = totalMie(turbidity) * mie;
        float za = acos(max(0.0, dot(up, dir)));
        float inv = 1.0 / (cos(za) + 0.15 * pow(93.885 - ((za * 180.0) / PI), -1.253));
        float sR = 8.4e3 * inv, sM = 1.25e3 * inv;
        vec3 Fex = exp(-(bR * sR + bM * sM));
        float c = dot(dir, sunDir);
        vec3 betaR = bR * rayleighPhase(c * 0.5 + 0.5), betaM = bM * hgPhase(c, mieG);
        vec3 Lin = pow(max(sunE * ((betaR + betaM) / (bR + bM)) * (1.0 - Fex), 0.0), vec3(1.5));
        Lin *= mix(vec3(1.0), pow(max(sunE * ((betaR + betaM) / (bR + bM)) * Fex, 0.0), vec3(0.5)), clamp(pow(max(1.0 - dot(up, sunDir), 0.0), 5.0), 0.0, 1.0));
        vec3 L0 = vec3(0.1) * Fex;
        vec3 col = (Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075);
        return pow(max(col, 0.0), vec3(1.0 / (1.2 + 1.2 * fade)));
    }
    void main() {
        vec3 dir = normalize(vDir); float y = dir.y;
        // il gradiente dell'isola: è la notte (e il colore del crepuscolo)
        vec3 g = mix(hor, low, smoothstep(-0.02, 0.10, y));
        g = mix(g, mid, smoothstep(0.08, 0.35, y));
        g = mix(g, top, smoothstep(0.3, 0.85, y));
        // di giorno l'atmosfera vera; al crepuscolo si fondono; la vena viola tinge tramonto, notte e nebbia
        vec3 phys = preetham(normalize(vec3(dir.x, max(y, 0.0) + 0.001, dir.z))) * gain;
        if (any(isnan(phys)) || any(isinf(phys))) phys = haze;   // nessun NaN nei riflessi: il bagliore lo spanderebbe su tutto
        float w = smoothstep(0.05, 0.85, day) * (1.0 - 0.45 * violet);
        vec3 col = mix(g, phys, w);
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        col = mix(col, vec3(lum) * vec3(0.97, 0.97, 1.02), cloud * 0.65);
        col = mix(col, col * vec3(0.94, 0.8, 1.14), violet * 0.55);
        // la foschia: all'orizzonte il cielo diventa nebbia, dello stesso colore della nebbia della scena
        float band = 1.0 - smoothstep(-0.03, 0.1 + 0.32 * hazeAmt, y);
        col = mix(col, haze, clamp(band * (0.35 + 0.65 * hazeAmt), 0.0, 1.0));
        if (y < 0.0) col = mix(col, haze, 1.0 - smoothstep(-0.08, 0.0, y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;
export function makeSky() {
    const g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
            top: { value: new THREE.Color('#0b001a') }, mid: { value: new THREE.Color('#2d0a45') },
            low: { value: new THREE.Color('#751e5e') }, hor: { value: new THREE.Color('#ffaa00') },
            sunDir: { value: new THREE.Vector3(0, 1, 0) }, haze: { value: new THREE.Color('#a7bad6') },
            rayleigh: { value: 1.1 }, turbidity: { value: 2.2 }, mie: { value: 0.004 }, mieG: { value: 0.7 },
            day: { value: 1 }, violet: { value: 0 }, hazeAmt: { value: 0.3 }, cloud: { value: 0 }, gain: { value: 0.42 },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }`,
        fragmentShader: SKY_FS,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
    dome.renderOrder = -10;
    g.add(dome);
    // stelle
    const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const r = rng(42);
    for (let i = 0; i < n; i++) {
        const th = r() * Math.PI * 2, y = 0.12 + r() * 0.88, rad = Math.sqrt(1 - y * y);
        pos.set([Math.cos(th) * rad * 850, y * 850, Math.sin(th) * rad * 850], i * 3);
        const w = 0.6 + r() * 0.4;
        col.set([w, w * (0.85 + r() * 0.15), w * (0.8 + r() * 0.2)], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.9, depthWrite: false }));
    g.add(stars);
    // luna
    const moonTex = canvasTex(256, 256, (c) => {
        const gr = c.createRadialGradient(128, 128, 30, 128, 128, 128);
        gr.addColorStop(0, 'rgba(255,240,220,1)'); gr.addColorStop(0.36, 'rgba(255,230,210,1)');
        gr.addColorStop(0.4, 'rgba(255,200,230,0.35)'); gr.addColorStop(1, 'rgba(160,80,200,0)');
        c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
        c.fillStyle = 'rgba(180,160,170,0.35)';
        for (const [x, y, rr] of [[110, 110, 12], [145, 135, 9], [120, 150, 7], [150, 105, 6]]) { c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill(); }
    });
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true }));
    moon.scale.set(170, 170, 1);
    moon.position.copy(MOON_DIR).multiplyScalar(800);
    g.add(moon);
    Object.assign(g.userData, { moon, mat, stars });
    addSkyExtras(g);
    return g;
}
export const MOON_DIR = new THREE.Vector3(-0.32, 0.42, -1).normalize();

// --- ACQUA DELLA LAGUNA ---
export function makeWaterMaterial(heightTex, bounds) {
    return new THREE.ShaderMaterial({
        transparent: true, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
            uTime: { value: 0 },
            uDeep: { value: new THREE.Color('#0d0618') }, uShallow: { value: new THREE.Color('#2a1d3c') },
            uSky: { value: new THREE.Color('#3a1458') }, uHor: { value: new THREE.Color('#c65a3a') },
            uMoon: { value: MOON_DIR.clone() }, uGlint: { value: new THREE.Color(1, 0.92, 0.85) },
            uHeight: { value: heightTex || null }, uHasH: { value: heightTex ? 1 : 0 },
            uBounds: { value: new THREE.Vector4(...(bounds || [0, 0, 1, 1])) },
        }]),
        vertexShader: `
            varying vec3 vW;
            #include <fog_pars_vertex>
            void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
            }`,
        fragmentShader: `
            uniform float uTime, uHasH; uniform vec3 uDeep, uShallow, uSky, uHor, uMoon, uGlint; uniform sampler2D uHeight; uniform vec4 uBounds;
            varying vec3 vW;
            #include <fog_pars_fragment>
            float wv(vec2 p, vec2 d, float f, float s){ return sin(dot(p, d) * f + uTime * s); }
            void main(){
              vec2 p = vW.xz;
              float e = 0.0; vec2 grad = vec2(0.0);
              vec2 D[4]; D[0]=normalize(vec2(1.0,0.3)); D[1]=normalize(vec2(-0.6,1.0)); D[2]=normalize(vec2(0.2,-1.0)); D[3]=normalize(vec2(-1.0,-0.4));
              float F[4]; F[0]=0.35; F[1]=0.6; F[2]=1.3; F[3]=2.1;
              for(int i=0;i<4;i++){ float c = cos(dot(p, D[i]) * F[i] + uTime * (0.6 + float(i)*0.35)); grad += D[i] * F[i] * c * (0.06 / (1.0 + float(i))); }
              // increspature fini: si spengono con la distanza, dove diventerebbero solo sfarfallio
              float dist = length(cameraPosition - vW);
              float fine = 1.0 / (1.0 + dist * dist * 0.0009);
              vec2 E[3]; E[0]=normalize(vec2(0.7,0.7)); E[1]=normalize(vec2(-0.9,0.35)); E[2]=normalize(vec2(0.15,-1.0));
              for(int i=0;i<3;i++){ float f = 3.7 + float(i) * 2.9; grad += E[i] * cos(dot(p, E[i]) * f + uTime * (1.5 + float(i) * 0.55) + float(i) * 1.7) * 0.034 * fine; }
              vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
              vec3 V = normalize(cameraPosition - vW);
              // di sbieco l'acqua è uno specchio, guardata dall'alto lascia vedere il fondo
              float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
              vec3 R = reflect(-V, N); R.y = abs(R.y);
              vec3 sky = mix(uHor, uSky, smoothstep(0.0, 0.35, R.y));
              float rm = max(dot(R, uMoon), 0.0);
              float spec = pow(rm, 160.0) * 1.7 + pow(rm, 22.0) * 0.1;
              float h = -6.0;
              if (uHasH > 0.5) { vec2 uv = (p - uBounds.xy) / (uBounds.zw - uBounds.xy); h = texture2D(uHeight, uv).r * 16.0 - 8.0; if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) h = -8.0; }
              float shallow = smoothstep(-2.5, 0.0, h);
              vec3 base = mix(uDeep, uShallow, shallow);
              vec3 col = mix(base, sky, min(0.9, 0.14 + 0.8 * fres)) + uGlint * spec;
              float foam = smoothstep(-0.35, 0.0, h) * (0.55 + 0.45 * sin(uTime * 1.6 + h * 18.0 + p.x * 0.4));
              col += vec3(0.55, 0.45, 0.65) * foam * 0.35;
              gl_FragColor = vec4(col, mix(0.94, 0.55, shallow));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              #include <fog_fragment>
            }`,
    });
}

// Box con UV proporzionali alle dimensioni (texture muro senza stiramenti)
export function wallBox(w, h, d, tile = 2.6) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile);
    }
    return g;
}
// superfici appoggiate su un'altra (pavimenti, tappeti, rune): in profondità vincono sempre, niente sfarfallio
export const OVER = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 };
export function place(g, x, y, z, ry = 0, rx = 0, rz = 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    return g;
}

// =====================================================================
export class World {
    constructor(scene, opts = {}) {
        this.scene = scene;
        this.quality = opts.quality || 'splendida';
        this.Q = QUALITY[this.quality] || QUALITY.splendida;
        this.colliders = [];
        this.cameraBlockers = [];
        this.camBlockers = this.cameraBlockers;   // quelli che fermano la telecamera adesso (su Sirika: senza i pezzi spenti)
        this.interactables = [];
        this.animated = [];
        this.lights = [];
        this.flames = [];
        this.t = 0;
        const L = new THREE.TextureLoader();
        const alta = isHigh(this.quality);
        // ogni texture tiene la promessa del suo arrivo (userData.loaded): chi deve aspettarla usa texReady
        const tex = (file, srgb, rx = 1, ry = rx, aniso = alta ? 8 : 4) => { let done; const t = L.load(file, () => done(), undefined, () => done()); t.userData.loaded = new Promise(r => { done = r; }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso; return t; };
        // in qualità alta i materiali sono fotografici (Poly Haven, CC0, in public/tex): colore, rilievo e ruvidità
        this.photo = (name, rx = 1, ry = rx) => ({ map: tex(`./tex/${name}_diff.jpg`, true, rx, ry), normalMap: tex(`./tex/${name}_nor.jpg`, false, rx, ry, 4), roughnessMap: tex(`./tex/${name}_rough.jpg`, false, rx, ry, 2), roughness: 1 });
        this.texReady = (...ts) => Promise.all(ts.map(t => t?.userData?.loaded));
        this.alta = alta;
        this.texFloor = tex('./pavimento.jpg', true);
        this.matWall = new THREE.MeshStandardMaterial(alta ? { ...this.photo('castle_wall_slates'), color: '#b4adc0' } : { map: tex('./muro.jpg', true), roughness: 0.95, color: '#c9c0d6' });
        this.matStone = new THREE.MeshStandardMaterial({ color: '#5d5866', roughness: 0.92 });
        this.matWood = new THREE.MeshStandardMaterial(alta ? { ...this.photo('weathered_brown_planks'), color: '#8f7b6c' } : { color: '#3d2a1c', roughness: 0.9 });
        this.matDark = new THREE.MeshStandardMaterial({ color: '#0d0a10', roughness: 1 });
        this.matRoof = new THREE.MeshStandardMaterial(alta ? { ...this.photo('roof_slates_02', 5, 2.5), color: '#7d7290', flatShading: true } : { color: '#2a2036', roughness: 0.85, flatShading: true });
        // superfici che la pioggia bagna: [materiale, ruvidità da asciutto, ruvidità da bagnato]
        this.wetMats = alta ? [[this.matWall, 1, 0.72], [this.matWood, 1, 0.6], [this.matRoof, 1, 0.45]] : [[this.matWall, 0.95, 0.7]];
        this.wet = 0;
        addSnowCover(this.matRoof);
        this.indoor = false;
        this.lightDir = MOON_DIR.clone();
        this.glowTex = glowTexture();
        this.fires = new FireSet();
        this.gallery = new Gallery();

        this.buildHeights();
        this.buildLights();
        this.buildTerrain();
        this.buildWater();
        this.buildPlaza();
        this.era = 'oggi';      // Libro V: 'oggi' | 'sirika' (setEra)
        this.oggi = {};         // i pezzi che su Sirika non ci sono: { objs, cols } per voce (capture)
        this.buildNature();
        this.buildRuins();
        this.capture('cimitero', () => this.buildCemetery());
        this.buildShops();
        this.buildBridge();
        this.capture('castello', () => this.buildCastle());
        this.buildDock();
        this.buildWisps();
        this.buildGather();
        // i fuochi fatui e i frammenti del cimitero: su Sirika c'è il sole
        this.oggi.fuochi = { objs: [...this.wisps.map(w => w.s), ...[...this.gatherNodes.values()].filter(N => Math.hypot(N.n.x - WORLD.CEMETERY.x, N.n.z - WORLD.CEMETERY.z) < 16).map(N => N.g)], cols: [] };
        this.buildPlaces();
        this.buildMapImage();
        if (alta) this.buildGrass();
        for (const m of this.grass?.meshes || []) m.userData.noReflect = true;   // l'erba non serve nel riflesso dell'acqua
    }

    // --- ALTEZZE ---
    buildHeights() {
        const { MIN_X, MAX_X, MIN_Z, MAX_Z, SEG } = WORLD;
        const n = SEG + 1;
        this.n = n; this.cw = (MAX_X - MIN_X) / SEG; this.cd = (MAX_Z - MIN_Z) / SEG;
        this.H = new Float32Array(n * n);
        for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this.H[iz * n + ix] = computeHeight(MIN_X + ix * this.cw, MIN_Z + iz * this.cd);
        const B = WORLD.BRIDGE;
        this.bridgeH0 = this.terrainAt(B.x, B.z0);
        this.bridgeH1 = this.terrainAt(B.x, B.z1);
    }
    terrainAt(x, z) {
        const { MIN_X, MIN_Z } = WORLD, n = this.n;
        const fx = (x - MIN_X) / this.cw, fz = (z - MIN_Z) / this.cd;
        // fuori dalla griglia c'è solo mare, e la Riva di Là (Libro III) che porta il suo suolo
        if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) return nearRiva(x, z) ? rivaHeight(x, z) : -9;
        const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
        const a = this.H[iz * n + ix], d = this.H[iz * n + ix + 1], b = this.H[(iz + 1) * n + ix], c = this.H[(iz + 1) * n + ix + 1];
        return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
    }
    bridgeDeck(z) {
        const B = WORLD.BRIDGE;
        const t = (z - B.z0) / (B.z1 - B.z0);
        return lerp(this.bridgeH0, this.bridgeH1, t) + Math.sin(Math.PI * t) * 1.4 + 0.12;
    }
    onBridge(x, z) {
        const B = WORLD.BRIDGE;
        return Math.abs(x - B.x) < B.w / 2 && z <= B.z0 + 0.5 && z >= B.z1 - 0.5;
    }
    // Altezza del suolo (terreno, ponte, piattaforme calpestabili)
    groundAt(x, z, feetY = 1e9, step = 0.55) {
        let h = this.terrainAt(x, z);
        if (this.onBridge(x, z)) { const d = this.bridgeDeck(z); if (d <= feetY + step + 0.3) h = Math.max(h, d); }
        for (const c of this.colliders) {
            if (c.off) continue;
            if (c.era && c.era !== this.era) continue;
            if (c.y1 > feetY + step || c.noWalk) continue;
            if (this.inside(c, x, z, 0)) h = Math.max(h, c.y1);
        }
        return h;
    }
    inside(c, x, z, r) {
        const dx = x - c.x, dz = z - c.z;
        if (c.type === 'circ') return dx * dx + dz * dz < (c.r + r) * (c.r + r);
        const lx = dx * c.cos + dz * c.sin, lz = -dx * c.sin + dz * c.cos;
        return Math.abs(lx) < c.hw + r && Math.abs(lz) < c.hd + r;
    }
    // Spinge fuori dai collider (cerchio di raggio r ai piedi feetY)
    collide(pos, r, feetY, height = 1.8, step = 0.55) {
        for (const c of this.colliders) {
            if (c.off) continue;
            if (c.era && c.era !== this.era) continue;   // Libro V: i muri dell'altra epoca non ci sono
            if (c.y1 <= feetY + step && !c.noWalk) continue;
            if (feetY >= c.y1 - 0.02 || feetY + height <= c.y0) continue;
            const dx = pos.x - c.x, dz = pos.z - c.z;
            if (c.type === 'circ') {
                const d = Math.hypot(dx, dz), m = c.r + r;
                if (d < m && d > 1e-5) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; }
                continue;
            }
            const lx = dx * c.cos + dz * c.sin, lz = -dx * c.sin + dz * c.cos;
            const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
            let ox = lx - cx, oz = lz - cz;
            const d = Math.hypot(ox, oz);
            let nlx, nlz;
            if (d > 1e-5) {
                if (d >= r) continue;
                nlx = cx + ox / d * r; nlz = cz + oz / d * r;
            } else {
                const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
                if (px < pz) { nlx = Math.sign(lx || 1) * (c.hw + r); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz || 1) * (c.hd + r); }
            }
            pos.x = c.x + nlx * c.cos - nlz * c.sin;
            pos.z = c.z + nlx * c.sin + nlz * c.cos;
        }
        // acqua profonda = confine invisibile
        // si nuota finché il fondale non scende oltre SWIM_LIMIT: più in là la corrente respinge (in mare aperto si va in barca)
        this.lastBlock = null;
        if (this.terrainAt(pos.x, pos.z) < -1.1 && this.shoreDistAt(pos.x, pos.z) > WORLD.SWIM_RANGE && !this.onBridge(pos.x, pos.z) && !this.onDeck(pos.x, pos.z)) { this.lastBlock = 'mare'; return false; }
        return true;
    }
    // moli e pontili: ci si cammina sopra anche dove l'acqua è profonda
    // distanza dalla terra più vicina (per il nuoto): calcolata una volta sola sulla griglia delle altezze
    buildShoreDist() {
        const n = this.n, D = new Float32Array(n * n), a = this.cw, b = Math.hypot(this.cw, this.cd);
        for (let i = 0; i < n * n; i++) D[i] = this.H[i] > 0 ? 0 : 1e9;
        const relax = (i, j, c) => { if (D[j] + c < D[i]) D[i] = D[j] + c; };
        for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
            const i = iz * n + ix;
            if (ix > 0) relax(i, i - 1, a);
            if (iz > 0) { relax(i, i - n, a); if (ix > 0) relax(i, i - n - 1, b); if (ix < n - 1) relax(i, i - n + 1, b); }
        }
        for (let iz = n - 1; iz >= 0; iz--) for (let ix = n - 1; ix >= 0; ix--) {
            const i = iz * n + ix;
            if (ix < n - 1) relax(i, i + 1, a);
            if (iz < n - 1) { relax(i, i + n, a); if (ix < n - 1) relax(i, i + n + 1, b); if (ix > 0) relax(i, i + n - 1, b); }
        }
        this.shoreD = D;
    }
    shoreDistAt(x, z) {
        if (!this.shoreD) this.buildShoreDist();
        const n = this.n, ix = Math.round((x - WORLD.MIN_X) / this.cw), iz = Math.round((z - WORLD.MIN_Z) / this.cd);
        if (ix < 0 || iz < 0 || ix >= n || iz >= n) return nearRiva(x, z) ? rivaShore(x, z) : 1e9;
        return this.shoreD[iz * n + ix];
    }
    onDeck(x, z) { for (const c of this.colliders) if (c.deck && !c.off && !(c.era && c.era !== this.era) && this.inside(c, x, z, 0.2)) return true; return false; }
    // Libro V: registra cosa costruisce fn (figli nuovi della scena, collider nuovi) sotto la voce key di this.oggi
    capture(key, fn) {
        const kids = new Set(this.scene.children), nc = this.colliders.length;
        const out = fn();
        const e = (this.oggi[key] ||= { objs: [], cols: [] });
        for (const o of this.scene.children) if (!kids.has(o)) e.objs.push(o);
        e.cols.push(...this.colliders.slice(nc));
        return out;
    }
    // Libro V: l'isola cambia epoca intorno al giocatore. Su Sirika i pezzi di oggi si spengono (hide: lo
    // spegnimento dello streaming, che rifà i blocchi da lontano) e i loro muri non fermano più nessuno.
    setEra(era, hide = suppress) {
        era = era === 'sirika' ? 'sirika' : 'oggi';
        if (era === this.era) return false;
        this.era = era;
        const on = era === 'sirika';
        for (const e of Object.values(this.oggi)) {
            // un pezzo grande che lo streaming ha spezzato in celle (userData.splitInto) si spegne a pezzi
            const objs = e.objs.flatMap(o => o.userData.splitInto || [o]);
            hide(objs, on);
            for (const c of e.cols) c.off = on;
        }
        this.camBlockers = on ? this.cameraBlockers.filter(m => !(m.userData.suppressed > 0)) : this.cameraBlockers;
        // dentro gli edifici di Sirika non cresce l'erba di oggi (i riquadri li dà sirika/kit.js)
        this.grass?.setHoles(on ? this.sirikaHoles || [] : [], 'sirika');
        // il terreno cambia colore (vedi buildTerrain: due tavolozze)
        const a = this.terrainGeo?.attributes.color;
        if (a) { a.array.set(on ? this.terrainColor.sirika : this.terrainColor.oggi); a.needsUpdate = true; }
        return true;
    }
    addBox(x, z, w, d, y0, y1, ry = 0, opts = {}) {
        this.colliders.push({ type: 'box', x, z, hw: w / 2, hd: d / 2, cos: Math.cos(ry), sin: Math.sin(ry), y0, y1, ...opts });
    }
    addCirc(x, z, r, y0, y1, opts = {}) { this.colliders.push({ type: 'circ', x, z, r, y0, y1, ...opts }); }

    // lastricato: vince sempre sul terreno che ha sotto, e la pioggia lo lucida
    floorMat(map, color, roughness) {
        // la foto copre circa due metri: il doppio delle ripetizioni del vecchio lastricato
        const m = new THREE.MeshStandardMaterial(this.alta ? { ...this.photo('monastery_stone_floor', map.repeat.x * 2), color, ...OVER } : { map, color, roughness, ...OVER });
        this.wetMats.push(this.alta ? [m, 1, 0.5] : [m, roughness, 0.42]);
        return m;
    }

    // --- LUCI ---
    buildLights() {
        const s = this.scene;
        s.add(this.hemiLight = new THREE.HemisphereLight('#6a4a9a', '#1a1022', 0.85));
        s.add(this.ambLight = new THREE.AmbientLight('#2a1838', 0.5));
        const moon = this.moonLight = new THREE.DirectionalLight('#b8b0ff', 0.9);
        moon.position.copy(MOON_DIR).multiplyScalar(60);
        if (this.Q.shadows) {
            moon.castShadow = true;
            moon.shadow.mapSize.set(this.Q.shadowSize, this.Q.shadowSize);
            const c = moon.shadow.camera; c.left = c.bottom = -32; c.right = c.top = 32; c.near = 1; c.far = 160;
            moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
        }
        s.add(moon); s.add(moon.target);
    }
    // Fuoco procedurale (lo stesso del castello). (x, y, z) è il centro della fiamma.
    // opts.wall = rotazione del muro → torcia a muro con staffa; opts.cup = coppa di ferro sotto la fiamma.
    addTorch(x, y, z, light = false, scale = 1.1, opts = {}) {
        const parts = {};
        if (opts.wall != null) {
            const s = makeSconce(this.fires);
            s.scale.setScalar(scale);
            s.position.set(x, y - 0.65 * scale, z); s.rotation.y = opts.wall;
            this.scene.add(s);
            this.flames.push({ glow: s.userData.glow, sp: 2 + Math.random() * 3 });
        } else {
            const fire = this.fires.make(scale);
            fire.position.set(x, y - scale * 0.42, z);
            this.scene.add(fire);
            parts.fire = fire;
            if (opts.cup) {
                const cup = parts.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.09 * scale, 0.14 * scale, 18), new THREE.MeshStandardMaterial({ color: '#2a2628', metalness: 0.85, roughness: 0.45 }));
                cup.position.set(x, y - scale * 0.46, z); cup.castShadow = true;
                this.scene.add(cup);
            }
            const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ff7a1a', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
            glow.position.set(x, y, z); glow.scale.set(scale * 2.6, scale * 2.6, 1);
            this.scene.add(glow);
            this.flames.push({ glow, sp: 2 + Math.random() * 3 });
        }
        // poche luci vere (costano), il resto è solo bagliore
        if (light) {   // tutte le torce hanno una luce: la rotazione in engine/stream.js accende solo le più vicine
            const l = new THREE.PointLight('#ff7a2a', 26, 18, 1.5);
            const out = opts.wall != null ? 0.7 : 0;
            l.position.set(x + Math.sin(opts.wall || 0) * out, y + 0.3, z + Math.cos(opts.wall || 0) * out);
            this.scene.add(l);
            this.lights.push({ l, base: 26, sp: 3 + Math.random() * 3, out: true });
        }
        return parts;
    }
    addTorchPost(x, z, light, h = 2.2) {
        const y = this.terrainAt(x, z);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, h, 12), this.matWood);
        post.position.set(x, y + h / 2, z); post.castShadow = true;
        this.scene.add(post);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.2, 16), new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.7, roughness: 0.4 }));
        bowl.position.set(x, y + h, z);
        this.scene.add(bowl);
        this.addTorch(x, y + h + 0.42, z, light, 1.1);
        this.addCirc(x, z, 0.2, y, y + h);
        return [post, bowl];
    }

    // --- TERRENO ---
    buildTerrain() {
        const { MIN_X, MIN_Z } = WORLD, n = this.n;
        const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), colS = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
        const C = {
            deep: new THREE.Color('#140b1e'), sand: new THREE.Color('#4a4038'), mud: new THREE.Color('#362c25'),
            g1: new THREE.Color('#2f3a26'), g2: new THREE.Color('#3a3150'), rock: new THREE.Color('#58525f'), path: new THREE.Color('#5c4b3a'),
        };
        // Libro V: la stessa isola tanto tempo fa, al sole (sabbia chiara, prati e ulivi, fondale turchese)
        const CS = {
            deep: new THREE.Color('#1d5a66'), sand: new THREE.Color('#b8a27a'), mud: new THREE.Color('#7d6a4c'),
            g1: new THREE.Color('#5f7a38'), g2: new THREE.Color('#7f8a48'), rock: new THREE.Color('#948a78'), path: new THREE.Color('#a88e68'),
        };
        const c = new THREE.Color(), tmp = new THREE.Color();
        const paint = (C, x, z, h, slope, j) => {
            if (h < -0.4) c.copy(C.deep).lerp(C.sand, smooth(-3.5, -0.4, h));
            else if (h < 0.6) c.copy(C.sand).lerp(C.mud, smooth(-0.4, 0.6, h));
            else {
                c.copy(C.g1).lerp(C.g2, smooth(-0.3, 0.5, fbm(x * 0.05, z * 0.05)));
                c.lerp(C.mud, smooth(0.6, 1.2, -h + 1.2) * 0.5);
            }
            c.lerp(C.rock, smooth(0.45, 0.9, slope));
            c.lerp(C.path, (1 - smooth(1.6, 3.2, pathDist(x, z))) * smooth(0, 0.5, h) * 0.85);
            return tmp.copy(c).multiplyScalar(j);
        };
        for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
            const i = iz * n + ix, x = MIN_X + ix * this.cw, z = MIN_Z + iz * this.cd, h = this.H[i];
            pos.set([x, h, z], i * 3);
            uv.set([x / 4, z / 4], i * 2);
            const hx = this.H[iz * n + Math.min(n - 1, ix + 1)] - h, hz = this.H[Math.min(n - 1, iz + 1) * n + ix] - h;
            const slope = Math.hypot(hx, hz) / this.cw;
            const j = 0.92 + hash(ix, iz) * 0.16;
            paint(C, x, z, h, slope, j); col.set([tmp.r, tmp.g, tmp.b], i * 3);
            paint(CS, x, z, h, slope, j); colS.set([tmp.r, tmp.g, tmp.b], i * 3);
        }
        this.terrainColor = { oggi: col, sirika: colS };
        const idx = [];
        for (let iz = 0; iz < n - 1; iz++) for (let ix = 0; ix < n - 1; ix++) {
            const a = iz * n + ix, d = a + 1, b = a + n, cc = b + 1;
            idx.push(a, b, d, b, cc, d);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.BufferAttribute(col.slice(), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        this.terrainGeo = g;
        g.setIndex(idx);
        g.computeVertexNormals();
        // in qualità alta la grana del suolo è più fitta, si ripete senza cuciture e ha il suo rilievo
        const fine = this.alta ? tileHeights(512, 5) : null;
        const detail = canvasTex(fine ? 512 : 256, fine ? 512 : 256, (cx, w, h) => {
            const img = cx.createImageData(w, h);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const v = fine ? 136 + fine[y * w + x] * 128 + (hash(x, y) - 0.5) * 30 : 200 + (fbm(x * 0.06, y * 0.06, 3) * 40 + (hash(x, y) - 0.5) * 36);
                const k = (y * w + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
            }
            cx.putImageData(img, 0, 0);
        });
        detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
        const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, map: detail }));
        if (fine) {
            detail.anisotropy = 8;
            const relief = new Relief(14, 512);
            mesh.material.normalMap = relief.like(detail);
            relief.bake(fine);
        }
        this.wetMats.push([mesh.material, 0.97, 0.6]);
        addSnowCover(mesh.material, 0.25);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.terrain = mesh;
        mesh.userData.reflect = true;   // la riva si specchia nell'acqua vera
        // heightmap per l'acqua (schiuma e bassi fondali)
        const data = new Uint8Array(n * n);
        for (let i = 0; i < n * n; i++) data[i] = Math.max(0, Math.min(255, (this.H[i] + 8) / 16 * 255));
        this.heightTex = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
        this.heightTex.magFilter = this.heightTex.minFilter = THREE.LinearFilter;
        this.heightTex.needsUpdate = true;
    }

    // --- ERBA (vedi grass.js): cresce sul verde, non su sentieri, piazza, botteghe, castello e pendii ripidi ---
    buildGrass() {
        const { MIN_X, MIN_Z } = WORLD, n = this.n, P = WORLD.PLAZA, C = WORLD.CASTLE;
        const mask = (ix, iz) => {
            const x = MIN_X + ix * this.cw, z = MIN_Z + iz * this.cd, h = this.H[iz * n + ix];
            const hx = this.H[iz * n + Math.min(n - 1, ix + 1)] - h, hz = this.H[Math.min(n - 1, iz + 1) * n + ix] - h;
            let m = smooth(0.65, 1.15, h) * smooth(2.4, 4.6, pathDist(x, z)) * smooth(P.r + 0.6, P.r + 3.2, Math.hypot(x - P.x, z - P.z));
            for (const s of Object.values(WORLD.SHOPS)) m *= smooth(6, 8.5, Math.hypot(x - s.x, z - s.z));
            m *= smooth(27, 32, Math.pow(Math.pow(Math.abs(x - C.x), 4) + Math.pow(Math.abs(z - C.z), 4), 0.25));
            m *= 1 - smooth(0.4, 0.75, Math.hypot(hx, hz) / this.cw);
            if (Math.abs(x - 30) < 4.6 && Math.abs(z - 52) < 7) m *= 0.12;   // dentro la cappella: lastre, solo qualche ciuffo tra le fughe
            if (nearTerreBuild(x, z, -1.5) || nearBoscoBuild(x, z, -5)) m *= 0.15;   // dentro le case delle Terre Nuove
            // (la casa e i pavimenti del giardino si tolgono l'erba da soli: Grass.setHoles)
            return m * (0.55 + 0.45 * smooth(-0.35, 0.3, fbm(x * 0.11 + 3, z * 0.11)));   // a chiazze, non un prato all'inglese
        };
        this.grass = new Grass(this.scene, { H: this.H, n, mask, minX: MIN_X, minZ: MIN_Z, cw: this.cw, cd: this.cd });
    }

    buildWater() {
        const { MIN_X, MAX_X, MIN_Z, MAX_Z } = WORLD;
        this.waterMat = makeWaterMaterial(this.heightTex, [MIN_X, MIN_Z, MAX_X, MAX_Z]);
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), this.waterMat);
        w.rotation.x = -Math.PI / 2;
        // in Splendida e Ultra da vicino c'è l'acqua vera (acqua.js): questa resta per il lontano, un filo più sotto
        this.lagoon = this.Q.water !== 'base' ? makeLagoon(null, this.Q.water, this, [MIN_X, MIN_Z, MAX_X, MAX_Z]) : null;
        w.position.y = this.lagoon ? -0.3 : 0;   // sotto le gole delle onde (fino a -0,11 m): mai a pelo della laguna
        if (this.lagoon) this.scene.add(this.lagoon.mesh);
        w.renderOrder = 1;
        w.userData.aoKeep = true;   // la laguna conta per l'ombra di contatto: pali e rive vi si appoggiano
        this.scene.add(w);
        // nebbia bassa sulla laguna
        const mistTex = canvasTex(128, 128, (g) => {
            const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
            gr.addColorStop(0, 'rgba(200,170,230,0.5)'); gr.addColorStop(1, 'rgba(200,170,230,0)');
            g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        });
        const r = rng(7);
        this.mist = [];
        this.mistSheets = [];
        // Splendida e Ultra: banchi distesi sull'acqua (in Ultra a fette, come un volume), non sprite girati verso di noi
        if (this.alta) {
            const banks = makeMistBanks({ cx: 0, cz: -20, rMin: 50, rMax: 160, count: 24, layers: this.Q.volumeFog ? 5 : 2, y: 0.3, height: 1.8, size: [26, 56], seed: 7, base: 0.34 });
            this.scene.add(banks.group);
            this.mistSheets.push(banks);
        }
        for (let i = 0; i < (this.alta ? 0 : 46); i++) {
            const op = 0.12 + r() * 0.1;
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: op, depthWrite: false }));
            const a = r() * Math.PI * 2, d = 50 + r() * 110;
            s.position.set(Math.cos(a) * d, 0.8 + r() * 1.5, -20 + Math.sin(a) * d);
            s.scale.set(26 + r() * 30, 7 + r() * 5, 1);
            this.scene.add(s);
            this.mist.push({ s, a, d, op, sp: (r() - 0.5) * 0.01 });
        }
    }

    // --- PIAZZA, OBELISCO DELLA GLORIA, SPECCHIO ---
    buildPlaza() {
        const P = WORLD.PLAZA;
        const ft = this.texFloor.clone(); ft.needsUpdate = true; ft.repeat.set(6, 6);
        const plaza = new THREE.Mesh(new THREE.CircleGeometry(P.r, 48), this.floorMat(ft, '#a79db0', 0.9));
        // il terreno della piazza sta un palmo sopra P.h: il lastricato lo segue, altrimenti resta sepolto
        plaza.rotation.x = -Math.PI / 2; plaza.position.set(P.x, Math.max(P.h, this.terrainAt(P.x, P.z)) + 0.02, P.z);
        plaza.receiveShadow = true;
        this.scene.add(plaza);
        // muretti bassi attorno alla piazza (con varchi)
        const geos = [];
        const segs = 14;
        for (let i = 0; i < segs; i++) {
            const a0 = i / segs * Math.PI * 2;
            if (i % 7 === 0 || i % 7 === 3 || (i % 7 === 5)) continue;
            const a = a0 + Math.PI / segs, R = P.r + 0.4;
            const x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R;
            const len = 2 * R * Math.sin(Math.PI / segs) * 0.92, h = 0.55 + hash(i, 3) * 0.35;
            geos.push(place(wallBox(len, h, 0.5), x, P.h + h / 2, z, -a + Math.PI / 2));
            this.addBox(x, z, len, 0.5, P.h - 1, P.h + h, -a + Math.PI / 2);
        }
        const walls = new THREE.Mesh(mergeGeometries(geos), this.matWall);
        walls.castShadow = walls.receiveShadow = true;
        this.scene.add(walls);
        // obelisco
        const ob = new THREE.Group();
        ob.position.set(P.x, P.h, P.z);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 5.5, 4), this.matWall);
        shaft.rotation.y = Math.PI / 4; shaft.position.y = 3.05; shaft.castShadow = true;
        ob.add(shaft);
        const base = new THREE.Mesh(wallBox(2.6, 0.5, 2.6), this.matWall); base.position.y = 0.25; ob.add(base);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: '#ffcc33', emissive: '#ffaa00', emissiveIntensity: 2.2, roughness: 0.2 }));
        gem.position.y = 6.4; ob.add(gem);
        this.animated.push((dt, t) => { gem.rotation.y = t * 0.8; gem.position.y = 6.4 + Math.sin(t * 1.5) * 0.15; });
        // tabellone classifica (canvas)
        this.lbCanvas = document.createElement('canvas'); this.lbCanvas.width = 512; this.lbCanvas.height = 640;
        this.lbTex = new THREE.CanvasTexture(this.lbCanvas); this.lbTex.colorSpace = THREE.SRGBColorSpace;
        for (const s of [1, -1]) {
            const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.875), new THREE.MeshStandardMaterial({ map: this.lbTex, emissive: '#ffffff', emissiveMap: this.lbTex, emissiveIntensity: 0.55, roughness: 0.8 }));
            board.position.set(0, 2.6, s * 0.86); board.rotation.x = -s * 0.075; if (s < 0) board.rotation.y = Math.PI;
            ob.add(board);
        }
        this.setLeaderboard([]);
        this.scene.add(ob);
        this.addBox(P.x, P.z, 2.6, 2.6, P.h - 1, P.h + 6);
        this.interactables.push({ id: 'classifica', x: P.x, z: P.z + 2.6, r: 3.2, label: 'Leggi la Classifica Globale' });
        this.interactables.push({ id: 'classifica', x: P.x, z: P.z - 2.6, r: 3.2, label: 'Leggi la Classifica Globale' });
        // bracieri
        const posts = [];
        for (const [dx, dz] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) posts.push(...this.addTorchPost(P.x + dx, P.z + dz, dx === dz, 2.0));
        // specchio incantato (modifica aspetto)
        const Mi = WORLD.MIRROR, my = this.terrainAt(Mi.x, Mi.z);
        const mirror = new THREE.Group(); mirror.position.set(Mi.x, my, Mi.z); mirror.rotation.y = -2.2;
        const frame = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 32), new THREE.MeshStandardMaterial({ color: '#c99a2e', metalness: 0.9, roughness: 0.3 }));
        frame.scale.y = 1.45; frame.position.y = 1.55; mirror.add(frame);
        // il vetro riflette davvero la scena (si accende solo quando sei vicino: costa un secondo disegno)
        const res = this.alta ? 512 : 256;
        const glass = new Reflector(new THREE.CircleGeometry(0.74, 40).scale(1, 1.45, 1), { color: 0xb8b0d8, textureWidth: res, textureHeight: Math.round(res * 1.45), clipBias: 0.003 });
        glass.position.set(0, 1.55, 0.012); mirror.add(glass);
        glass.userData.noReflect = true;   // non entra nel riflesso delle pozzanghere (sarebbe uno specchio dentro uno specchio, ogni fotogramma)
        // un alone viola sul bordo, perché resti uno specchio incantato
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.76, 40).scale(1, 1.45, 1), new THREE.MeshBasicMaterial({ color: '#8a5aff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        halo.position.set(0, 1.55, 0.02); mirror.add(halo);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 12), frame.material); leg.position.y = 0.25; mirror.add(leg);
        const mirrorAt = new THREE.Vector3(Mi.x, my + 1.55, Mi.z);
        this.animated.push((dt, t) => {
            halo.material.opacity = 0.25 + Math.sin(t * 2) * 0.12;
            glass.visible = !this.focus || this.focus.distanceTo(mirrorAt) < 26;
        });
        this.scene.add(mirror);
        this.addCirc(Mi.x, Mi.z, 0.5, my, my + 2.6);
        // i pezzi di sempre che la Piazza HD sostituisce (regions/piazza.js); tabelloni, gemma, fuochi e vetro restano
        this.piazzaOld = { lastricato: [plaza], muretti: [walls], obelisco: [shaft, base], bracieri: posts, cornice: [frame, leg], gusci: {}, finestre: {} };
        this.interactables.push({ id: 'specchio', x: Mi.x - 1.2, z: Mi.z - 1.2, r: 2.8, label: "Specchiati: modifica l'aspetto" });
    }

    setLeaderboard(rows) {
        const g = this.lbCanvas.getContext('2d');
        const W = 512, H = 640;
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#1a0f24'); gr.addColorStop(1, '#0b0610');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#c99a2e'; g.lineWidth = 10; g.strokeRect(12, 12, W - 24, H - 24);
        g.textAlign = 'center'; g.fillStyle = '#f0d58a'; g.font = '700 54px Almendra, serif';
        g.fillText('Campioni', W / 2, 86);
        g.font = 'italic 28px Alegreya, serif'; g.fillStyle = '#c9b8e0'; g.fillText("dell'Arena", W / 2, 122);
        g.textAlign = 'left';
        const list = rows.slice(0, 7);
        if (!list.length) { g.textAlign = 'center'; g.fillStyle = '#887799'; g.font = 'italic 30px Alegreya, serif'; g.fillText('Nessun campione...', W / 2, 320); g.fillText('ancora.', W / 2, 360); }
        list.forEach((r, i) => {
            const y = 190 + i * 62;
            g.fillStyle = i === 0 ? '#ffd23a' : i === 1 ? '#d8d8e8' : i === 2 ? '#d08a4a' : '#a898c0';
            g.font = '700 34px Almendra, serif';
            g.fillText(`${i + 1}.`, 40, y);
            g.fillText(String(r.name).slice(0, 13), 100, y);
            g.textAlign = 'right'; g.font = '700 28px Cinzel, serif'; g.fillText(String(r.rating), W - 40, y); g.textAlign = 'left';
        });
        this.lbTex.needsUpdate = true;
    }

    // --- NATURA: alberi morti, rocce, canne ---
    buildNature() {
        const r = rng(1234);
        const okSpot = (x, z, minH = 0.6) => {
            const h = this.terrainAt(x, z);
            if (h < minH) return false;
            if (pathDist(x, z) < 4) return false;
            if (nearFaroWay(x, z, 1) || nearRelitto(x, z) || nearTerreBuild(x, z, 1, true) || nearBoscoBuild(x, z, 1)) return false;
            if (Math.hypot(x - WORLD.PLAZA.x, z - WORLD.PLAZA.z) < WORLD.PLAZA.r + 4) return false;
            for (const s of Object.values(WORLD.SHOPS)) if (Math.hypot(x - s.x, z - s.z) < 10) return false;
            if (Math.abs(x - WORLD.CASTLE.x) < 30 && Math.abs(z - WORLD.CASTLE.z) < 30) return false;
            if (Math.hypot(x - WORLD.CEMETERY.x, z - WORLD.CEMETERY.z) < 11) return false;
            if (Math.hypot(x - 30, z - 52) < 10) return false;
            if (Math.hypot(x - WORLD.MIRROR.x, z - WORLD.MIRROR.z) < 3) return false;
            return true;
        };
        // alberi morti (3 varianti)
        const fineTree = this.alta, SIDES = fineTree ? 8 : 5;
        const makeTree = (seed) => {
            const rr = rng(seed), geos = [];
            const branch = (pos, dir, len, rad, depth) => {
                // tronco e rami grossi tondi, con un nodo che chiude la giunzione; i rametti restano leggeri
                const thick = fineTree && depth >= 2, sides = thick ? SIDES : 5;
                const g = new THREE.CylinderGeometry(rad * 0.62, rad, len, sides, 1, fineTree);
                g.translate(0, len / 2, 0);
                if (thick) geos.push(new THREE.SphereGeometry(rad * 0.62, SIDES, 3).translate(pos.x + dir.x * len, pos.y + dir.y * len, pos.z + dir.z * len));
                const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
                g.applyMatrix4(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1)));
                geos.push(g);
                if (depth <= 0) return;
                const end = pos.clone().addScaledVector(dir, len);
                const k = depth >= 3 ? 3 : 2;
                for (let i = 0; i < k; i++) {
                    const nd = dir.clone().add(new THREE.Vector3((rr() - 0.5) * 1.6, rr() * 0.5 + 0.1, (rr() - 0.5) * 1.6)).normalize();
                    branch(end, nd, len * (0.55 + rr() * 0.2), rad * 0.6, depth - 1);
                }
            };
            branch(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((rr() - 0.5) * 0.25, 1, (rr() - 0.5) * 0.25).normalize(), 2.6 + rr(), 0.26, 4);
            return mergeGeometries(geos);
        };
        const treeMat = new THREE.MeshStandardMaterial(fineTree ? { ...this.photo('bark_willow', 1, 2), color: '#6e5e56' } : { color: '#2b2321', roughness: 1 });
        const variants = [makeTree(11), makeTree(23), makeTree(37)];
        const per = [[], [], []];
        let tries = 0;
        while (per[0].length + per[1].length + per[2].length < 95 && tries++ < 2000) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 62;
            const x = WORLD.MAIN.x + Math.cos(a) * d, z = WORLD.MAIN.z + Math.sin(a) * d;
            if (!okSpot(x, z, 0.8)) continue;
            per[Math.floor(r() * 3)].push([x, z, 0.75 + r() * 0.7, r() * Math.PI * 2]);
        }
        for (let i = 0; i < 6; i++) {
            const a = r() * Math.PI * 2, x = WORLD.ISLET.x + Math.cos(a) * 27, z = WORLD.ISLET.z + Math.sin(a) * 27;
            if (this.terrainAt(x, z) > 0.5 && (Math.abs(x) > 24 || Math.abs(z - WORLD.ISLET.z) > 24)) per[i % 3].push([x, z, 0.9, a]);
        }
        this.mapTrees = per.flat();   // per la carta grande
        const m4 = new THREE.Matrix4();
        // gli alberi morti sono dell'isola di oggi: su Sirika si spengono (al loro posto, sirika/alberi.js)
        this.capture('alberi', () => variants.forEach((g, vi) => {
            const list = per[vi];
            const im = new THREE.InstancedMesh(g, treeMat, list.length);
            list.forEach(([x, z, s, ry], i) => {
                const y = this.terrainAt(x, z);
                im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)));
                this.addCirc(x, z, 0.28 * s, y - 1, y + 6, { noWalk: true });
            });
            im.castShadow = true; im.receiveShadow = true;
            this.scene.add(im);
        }));
        // rocce
        const rockG = this.alta ? roughRock(2, 7) : new THREE.DodecahedronGeometry(1, 0);
        const rocks = [];
        tries = 0;
        while (rocks.length < 140 && tries++ < 3000) {
            const x = WORLD.MIN_X + r() * (WORLD.MAX_X - WORLD.MIN_X), z = WORLD.MIN_Z + r() * (WORLD.MAX_Z - WORLD.MIN_Z);
            const h = this.terrainAt(x, z);
            if (h < -1.2 || h > 5) continue;
            if (pathDist(x, z) < 3.5 || this.onBridge(x, z) || Math.abs(x) < 3 && z > 80 || nearFaroWay(x, z, 0.5) || nearRelitto(x, z) || nearTerreBuild(x, z, 0, true) || nearBoscoBuild(x, z, 0.5)) continue;
            if (Math.abs(x - WORLD.CASTLE.x) < 22 && Math.abs(z - WORLD.CASTLE.z) < 22) continue;
            if (h > 0.6 && !okSpot(x, z, 0.6)) continue;
            rocks.push([x, h, z, 0.3 + r() * (h < 0.4 ? 1.3 : 0.8)]);
        }
        this.mapRocks = rocks;
        const rockM = new THREE.MeshStandardMaterial({ color: '#4d4757', roughness: 0.93, flatShading: !this.alta, vertexColors: this.alta });
        if (this.alta) {   // la grana della pietra: scalfitture e crepe fini sulla forma liscia
            const grain = new Relief(9, 256);
            rockM.normalMap = grain.like({ wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, repeat: new THREE.Vector2(1, 1), anisotropy: 4 });
            rockM.normalScale.set(1.4, 1.4);
            grain.bake(tileHeights(256, 9));
            this.wetMats.push([rockM, 0.93, 0.5]);
        }
        const rim = new THREE.InstancedMesh(rockG, rockM, rocks.length);
        rocks.forEach(([x, y, z, s], i) => {
            rim.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y + s * 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), new THREE.Vector3(s * (1 + r() * 0.5), s * 0.65, s)));
            if (s > 0.75) this.addCirc(x, z, s * 0.9, y - 1, y + s * 0.75);
        });
        rim.castShadow = rim.receiveShadow = true;
        this.scene.add(rim);
        // canne della laguna
        const reeds = [];
        tries = 0;
        while (reeds.length < 700 && tries++ < 20000) {
            const x = WORLD.MIN_X + r() * (WORLD.MAX_X - WORLD.MIN_X), z = WORLD.MIN_Z + r() * (WORLD.MAX_Z - WORLD.MIN_Z);
            const h = this.terrainAt(x, z);
            if (h < -0.9 || h > 0.25 || this.onBridge(x, z) || Math.abs(x) < 4 && z > 84 || nearFaroWay(x, z) || nearRelitto(x, z) || nearTerreBuild(x, z, 0, true) || inBosco(x, z)) continue;
            for (let k = 0; k < 4 && reeds.length < 700; k++) reeds.push([x + (r() - 0.5) * 1.2, h, z + (r() - 0.5) * 1.2, 0.7 + r() * 0.9]);
        }
        const reedG = new THREE.ConeGeometry(0.025, 1.4, 4); reedG.translate(0, 0.7, 0);
        const reedM = new THREE.InstancedMesh(reedG, new THREE.MeshStandardMaterial({ color: '#3a3a22', roughness: 1 }), reeds.length);
        reeds.forEach(([x, y, z, s], i) => reedM.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4)), new THREE.Vector3(1, s, 1))));
        this.scene.add(reedM);
    }

    // --- ROVINE BASSE (cappella in rovina, cerchio di pietre) ---
    buildRuins() {
        const geos = [];
        const r = rng(99);
        const wall = (x, z, len, h, ry, th = 0.6) => {
            const y = this.terrainAt(x, z) - 0.3;
            geos.push(place(wallBox(len, h + 0.3, th), x, y + (h + 0.3) / 2, z, ry));
            this.addBox(x, z, len, th, y, y + h + 0.3, ry);
        };
        // cappella in rovina (rovine.js): facciata, abside, fianchi, pilastri, altare coi Sette Semi
        const cx = 30, cz = 52;
        this.capture('cappella', () => buildChapel(this, cx, cz));
        for (let i = 0; i < 4; i++) r();   // le vecchie colonne consumavano 4 numeri: i muretti sparsi restano dov'erano
        this.interactables.push({ id: 'altare', x: cx, z: cz + 2.8, r: 2.8, label: 'Altare dei Sette Semi: risveglia la carta, incanta, infondi' });
        // muretti sparsi, cerchio di pietre e runa: rovine di oggi (su Sirika si spengono)
        this.capture('rovine', () => {
        for (let i = 0; i < 26; i++) {
            const a = r() * Math.PI * 2, d = 22 + r() * 38;
            const x = WORLD.MAIN.x + Math.cos(a) * d, z = WORLD.MAIN.z + Math.sin(a) * d;
            if (this.terrainAt(x, z) < 0.8 || pathDist(x, z) < 4 || Math.hypot(x - WORLD.CEMETERY.x, z - WORLD.CEMETERY.z) < 12) continue;
            let skip = false;
            for (const s of Object.values(WORLD.SHOPS)) if (Math.hypot(x - s.x, z - s.z) < 9) skip = true;
            if (Math.hypot(x - cx, z - cz) < 10 || skip) continue;
            wall(x, z, 2 + r() * 4, 0.4 + r() * 0.9, r() * Math.PI);
        }
        // cerchio di pietre
        const sx = -40, sz = -6;
        for (let i = 0; i < 9; i++) {
            const a = i / 9 * Math.PI * 2, x = sx + Math.cos(a) * 6, z = sz + Math.sin(a) * 6;
            const y = this.terrainAt(x, z), h = 1.4 + r() * 1.6;
            geos.push(place(wallBox(1.0, h, 0.6), x, y + h / 2 - 0.2, z, -a + (r() - 0.5) * 0.3, (r() - 0.5) * 0.15));
            this.addBox(x, z, 1.0, 0.6, y - 0.5, y + h, -a);
        }
        const mesh = new THREE.Mesh(mergeGeometries(geos), this.matWall);
        mesh.castShadow = mesh.receiveShadow = true;
        this.scene.add(mesh);
        // runa al centro del cerchio
        const rune = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 6), new THREE.MeshBasicMaterial({ color: '#7a4cff', transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        rune.rotation.x = -Math.PI / 2; rune.position.set(sx, this.terrainAt(sx, sz) + 0.06, sz);
        this.scene.add(rune);
        this.animated.push((dt, t) => { rune.rotation.z = t * 0.3; rune.material.opacity = 0.45 + Math.sin(t * 1.7) * 0.25; });
        });
    }

    // --- CIMITERO ---
    buildCemetery() {
        buildGraveyard(this, WORLD.CEMETERY);   // rovine.js
    }

    // --- BOTTEGHE ---
    buildShops() {
        const S = WORLD.SHOPS;
        const sign = (text, color) => canvasTex(512, 160, (g) => {
            g.fillStyle = '#2b1a10'; g.fillRect(0, 0, 512, 160);
            g.strokeStyle = '#c99a2e'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 148);
            g.fillStyle = color; g.font = '700 70px Almendra, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(text, 256, 84);
        });
        // una bottega in cui si entra: facciata con la porta, muri, pavimento, soffitto con le travi
        const SW = 8, SD = 7, SH = 3.8, ST = 0.3, DOOR = 1.7, DOORH = 2.55;
        this.shops = [];
        const building = (id, cfg, title, color, floorMat) => {
            const grp = new THREE.Group();
            grp.position.set(cfg.x, cfg.h, cfg.z); grp.rotation.y = cfg.ry;
            const cos = Math.cos(cfg.ry), sin = Math.sin(cfg.ry);
            const toWorld = (lx, lz) => [cfg.x + lx * cos + lz * sin, cfg.z - lx * sin + lz * cos];
            const solid = (lx, lz, w, d, h) => { const [wx, wz] = toWorld(lx, lz); this.addBox(wx, wz, w, d, cfg.h - 1, cfg.h + h, cfg.ry); };
            const shell = (this.piazzaOld.gusci[id] = []), wins = (this.piazzaOld.finestre[id] = []);
            const wall = (lx, lz, w, d, h = SH, y0 = 0) => {
                const m = new THREE.Mesh(wallBox(w, h, d), this.matWall);
                m.position.set(lx, y0 + h / 2, lz); m.castShadow = m.receiveShadow = true;
                grp.add(m); this.cameraBlockers.push(m); shell.push(m);
                if (y0 < 0.1) solid(lx, lz, w, d, h);
            };
            wall(0, -SD / 2 + ST / 2, SW, ST);
            wall(-SW / 2 + ST / 2, 0, ST, SD);
            wall(SW / 2 - ST / 2, 0, ST, SD);
            const side = (SW - DOOR) / 2;
            wall(-SW / 2 + side / 2, SD / 2 - ST / 2, side, ST);
            wall(SW / 2 - side / 2, SD / 2 - ST / 2, side, ST);
            wall(0, SD / 2 - ST / 2, DOOR, ST, SH - DOORH, DOORH);       // architrave: sotto si passa
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(SW - ST * 2, SD - ST * 2), floorMat);
            Object.assign(floorMat, OVER);
            floor.rotation.x = -Math.PI / 2; floor.position.y = 0.04; floor.receiveShadow = true; grp.add(floor);
            const ceil = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), this.matWood);
            ceil.rotation.x = Math.PI / 2; ceil.position.y = SH; grp.add(ceil); this.cameraBlockers.push(ceil);
            for (const bz of [-2, 0, 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.4, 0.2, 0.22), this.matWood); b.position.set(0, SH - 0.11, bz); grp.add(b); }
            const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), this.matRoof);
            roof.rotation.y = Math.PI / 4; roof.scale.set(1.26, 1, 1.12); roof.position.y = SH + 1.35; roof.castShadow = true; grp.add(roof); shell.push(roof);
            // la porta: stipiti, architrave di legno, insegna
            for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, DOORH, 0.36), this.matWood); p.position.set(s * (DOOR / 2 + 0.06), DOORH / 2, SD / 2 - ST / 2); grp.add(p); shell.push(p); }
            const lint = new THREE.Mesh(new THREE.BoxGeometry(DOOR + 0.5, 0.2, 0.4), this.matWood); lint.position.set(0, DOORH + 0.08, SD / 2 - ST / 2); grp.add(lint); shell.push(lint);
            const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.875), new THREE.MeshStandardMaterial({ map: sign(title, color), emissive: '#fff', emissiveIntensity: 0.35, roughness: 0.8 }));
            board.material.emissiveMap = board.material.map;
            board.position.set(0, 3.2, SD / 2 + 0.03); grp.add(board);
            // finestre accese, viste da fuori e da dentro
            for (const s of [-1, 1]) for (const [z, ry] of [[SD / 2 + 0.01, 0], [SD / 2 - ST - 0.01, Math.PI]]) {
                const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: '#ffb35a' }));
                win.position.set(s * 2.6, 1.9, z); win.rotation.y = ry; grp.add(win); wins.push(win);
            }
            // luce calda dentro la bottega
            const lamp = new THREE.PointLight('#ffb070', this.alta ? 14 : 10, 9, 1.4);
            lamp.position.set(0, SH - 0.7, -0.4); grp.add(lamp);
            (this.shopLamps ||= []).push({ l: lamp, base: lamp.intensity });
            this.scene.add(grp);
            const [tx, tz] = toWorld(1.55, SD / 2 + 0.15);
            this.addTorch(tx, cfg.h + 2.4, tz, true, 1, { wall: cfg.ry });
            // quello che resta anche con l'interno HD: muri, tetto, porta, insegna, finestre, lampada (il fuoco si aggiunge dopo)
            const keep = new Set([...shell, ...wins, board, lamp]);
            this.shops.push({ id, title, grp, cfg, cos, sin, w: SW, d: SD, h: SH, board, keep });
            return { grp, toWorld, solid };
        };
        // pavimenti: lastre di pietra per la forgia, assi di legno per la sartoria
        const tileTex = canvasTex(256, 256, (g) => {
            g.fillStyle = '#4a4450'; g.fillRect(0, 0, 256, 256);
            for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
                const l = 30 + ((x * 7 + y * 13) % 9);
                g.fillStyle = `hsl(270, 6%, ${l}%)`; g.fillRect(x * 64 + 2 + (y % 2) * 8, y * 64 + 2, 60, 60);
            }
        });
        tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(2.5, 2.2);
        const plankTex = canvasTex(256, 256, (g) => {
            for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(24, 34%, ${20 + (i * 37 % 7)}%)`; g.fillRect(0, i * 32, 256, 31); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, i * 32 + 31, 256, 1); g.fillRect((i * 97) % 256, i * 32, 2, 32); }
        });
        plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.repeat.set(2, 2);
        const iron = new THREE.MeshStandardMaterial({ color: '#2d2d33', metalness: 0.85, roughness: 0.35 });

        // --- FORGIA: focolare, incudine, mantice, tinozza, rastrelliera ---
        this.capture('forgia', () => {
            const F = building('forgia', S.forgia, 'Forgia', '#ff9a3a', new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.95 }));
            const fg = F.grp;
            // il focolare contro il muro di fondo, col suo comignolo
            const hearth = new THREE.Mesh(wallBox(2.4, 1.1, 1.3), this.matStone); hearth.position.set(-2.2, 0.55, -2.75); fg.add(hearth);
            const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.2), this.matDark); mouth.position.set(-2.2, 0.62, -2.08); fg.add(mouth);
            const coals = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.9), new THREE.MeshBasicMaterial({ color: '#ff5a10' })); coals.position.set(-2.2, 1.12, -2.75); fg.add(coals);
            const chim = new THREE.Mesh(wallBox(1.3, SH - 1.1, 0.9), this.matStone); chim.position.set(-2.2, 1.1 + (SH - 1.1) / 2, -3.0); fg.add(chim);
            const flame = this.fires.make(1.3); flame.position.set(-2.2, 1.12, -2.7); fg.add(flame);
            const hearthLight = new THREE.PointLight('#ff6a20', 18, 7, 1.6); hearthLight.position.set(-2.2, 1.6, -2.1); fg.add(hearthLight);
            this.shops.find(s => s.id === 'forgia').keep.add(flame).add(hearthLight);   // il fuoco e la sua luce restano anche sul focolare HD
            this.lights.push({ l: hearthLight, base: 18, sp: 4 });
            this.animated.push((dt, t) => { coals.material.color.setHSL(0.04 + Math.sin(t * 3) * 0.01, 1, 0.45 + Math.sin(t * 7) * 0.08); });
            F.solid(-2.2, -2.75, 2.4, 1.3, 1.1);
            // il mantice accanto al fuoco
            const bel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.35, 0.9, 4, 1), new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.9 }));
            bel.rotation.z = Math.PI / 2; bel.scale.set(1, 1, 0.5); bel.position.set(-0.7, 0.45, -2.85); fg.add(bel);
            // l'incudine in mezzo, Mastro Brace ci sta dietro
            const anvil = new THREE.Group();
            anvil.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.35), this.matStone).translateY(0.25));
            anvil.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.32), iron).translateY(0.6));
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 6), iron); horn.rotation.z = -Math.PI / 2; horn.position.set(0.6, 0.6, 0); anvil.add(horn);
            anvil.position.set(0.8, 0, -0.35); anvil.rotation.y = Math.PI / 2; fg.add(anvil);
            F.solid(0.8, -0.35, 0.5, 0.9, 0.75);
            // la tinozza per temprare
            const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.6, 24), this.matWood); tub.position.set(2.6, 0.3, -2.5); fg.add(tub);
            const water = new THREE.Mesh(new THREE.CircleGeometry(0.38, 14), new THREE.MeshStandardMaterial({ color: '#1a2a38', metalness: 0.6, roughness: 0.15 }));
            water.rotation.x = -Math.PI / 2; water.position.set(2.6, 0.56, -2.5); fg.add(water);
            F.solid(2.6, -2.5, 0.9, 0.9, 0.6);
            // la rastrelliera con le armi di Brace, sul muro di destra
            const rack = new THREE.Group(); rack.position.set(SW / 2 - 0.45, 0, 1.0); rack.rotation.y = -Math.PI / 2; fg.add(rack);
            for (const y of [0.35, 1.45]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.12), this.matWood); bar.position.set(0, y, 0); rack.add(bar); }
            for (const x of [-1.05, 1.05]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.12), this.matWood); leg.position.set(x, 0.85, 0); rack.add(leg); }
            [['spada', 'ferro'], ['ascia', 'ferro'], ['lancia', 'ferro'], ['martello', 'ossidiana']].forEach(([type, material], i) => {
                const w = buildWeapon({ type, material, handle: 'cuoio', gem: 'nessuna', name: '' });
                w.rotation.set(0, 0, 0.06); w.updateMatrixWorld(true);
                w.position.set(-0.75 + i * 0.5, 0.03 - new THREE.Box3().setFromObject(w).min.y, 0.08);   // poggiata a terra, non dentro il pavimento
                rack.add(w);
            });
            F.solid(SW / 2 - 0.45, 1.0, 0.4, 2.2, 1.7);
            const [ffx, ffz] = F.toWorld(SW / 2 - 1.4, 1.0);
            this.interactables.push({ id: 'forgia', x: ffx, z: ffz, r: 1.8, label: 'Forgia: crea o migliora un\'arma' });
            // il banco da lavoro sul muro di sinistra, verso la porta
            const bench = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 2.0), this.matWood); bench.position.set(-SW / 2 + 0.75, 0.45, 1.3); fg.add(bench);
            for (let i = 0; i < 3; i++) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.3), iron); tl.position.set(-SW / 2 + 0.7, 0.94, 0.6 + i * 0.55); tl.rotation.y = i * 0.6; fg.add(tl); }
            F.solid(-SW / 2 + 0.75, 1.3, 0.8, 2.0, 0.9);
        });

        // --- SARTORIA: bancone, scaffale delle stoffe, manichini, appendiabiti ---
        this.capture('sartoria', () => {
            const T = building('sartoria', S.sartoria, 'Sartoria', '#d9a0ff', new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.85 }));
            const sg = T.grp;
            // il bancone, la Sarta ci sta dietro
            const counter = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.7), this.matWood); counter.position.set(0, 0.475, -0.9); sg.add(counter);
            const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: '#7a1018', roughness: 0.95 })); cloth.position.set(-0.6, 0.97, -0.9); cloth.rotation.y = 0.12; sg.add(cloth);
            const sciss = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), iron); sciss.rotation.x = -Math.PI / 2; sciss.position.set(0.7, 0.97, -0.85); sg.add(sciss);
            T.solid(0, -0.9, 3.6, 0.7, 0.95);
            // lo scaffale delle stoffe sul muro di fondo
            for (const y of [0.6, 1.3, 2.0]) {
                const sh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.5), this.matWood); sh.position.set(0, y, -SD / 2 + ST + 0.28); sg.add(sh);
                for (let i = 0; i < 6; i++) {
                    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.46, 20), new THREE.MeshStandardMaterial({ color: ['#3d1466', '#7a1018', '#1d2a6b', '#2f4a24', '#c99a2e', '#e8d6a8'][(i + Math.round(y * 10)) % 6], roughness: 0.9 }));
                    roll.rotation.x = Math.PI / 2; roll.position.set(-1.45 + i * 0.58, y + 0.16, -SD / 2 + ST + 0.28); sg.add(roll);
                }
            }
            T.solid(0, -SD / 2 + ST + 0.28, 3.4, 0.5, 2.2);
            // due manichini vestiti, vicino alla porta
            const mannequin = (x, z, col, cape) => {
                const man = new THREE.Group();
                man.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.06, 20), this.matWood).translateY(0.03));
                man.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 12), this.matWood).translateY(0.55));
                const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
                torso.position.y = 1.35; torso.scale.z = 0.6; man.add(torso);
                if (cape) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), new THREE.MeshStandardMaterial({ color: cape, side: THREE.DoubleSide })); c.position.set(0, 1.15, -0.16); man.add(c); }
                man.position.set(x, 0, z); sg.add(man);
                T.solid(x, z, 0.5, 0.5, 1.7);
            };
            mannequin(-2.7, 1.7, '#5a1a6e', '#7a1018');
            mannequin(2.7, 1.7, '#1d2a6b', '#c99a2e');
            // l'appendiabiti con i capi appesi, sul muro di sinistra
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 12), iron); pole.rotation.x = Math.PI / 2; pole.position.set(-SW / 2 + 0.6, 1.85, -0.6); sg.add(pole);
            for (let i = 0; i < 5; i++) {
                const g = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.9), new THREE.MeshStandardMaterial({ color: ['#3d1466', '#1a1a1f', '#7a1018', '#2f4a24', '#e8e2d6'][i], side: THREE.DoubleSide, roughness: 0.9 }));
                g.rotation.y = Math.PI / 2; g.position.set(-SW / 2 + 0.6, 1.35, -1.5 + i * 0.45); sg.add(g);
            }
            T.solid(-SW / 2 + 0.6, -0.6, 0.6, 2.4, 2);
            const [ssx, ssz] = T.toWorld(-SW / 2 + 1.5, -0.6);
            this.interactables.push({ id: 'sartoria', x: ssx, z: ssz, r: 1.8, label: 'Sartoria: vesti il tuo viandante' });
            // uno specchio da sarta sul muro di destra
            const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.7), new THREE.MeshStandardMaterial({ color: '#9ab0c8', metalness: 1, roughness: 0.08 }));
            sm.position.set(SW / 2 - ST - 0.02, 1.2, -0.4); sm.rotation.y = -Math.PI / 2; sg.add(sm);
            const smf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.95), this.matWood); smf.position.set(SW / 2 - ST - 0.05, 1.2, -0.4); sg.add(smf);
        });
        // i mobili vecchi di ogni bottega (pavimento, soffitto e travi compresi): l'interno HD li spegne (regions/bottega.js)
        this.shopOld = {};
        for (const S of this.shops) this.shopOld[S.id] = S.grp.children.filter(c => !S.keep.has(c));

        // Bazar del Ratto e Barca Rovesciata della Retaia (bancarelle.js)
        this.capture('bazar', () => buildBazar(this));
        buildBarca(this);
        buildStalla(this);
        this.capture('terre', () => buildTerre(this));   // (su Sirika restano nella nebbia) le Terre Nuove: lo studio di Rob, la Tavola Lunga, il borgo, il cantiere (terre.js)
        // lanterne lungo il sentiero
        const P = WORLD.PATH;
        for (let i = 0; i < P.length - 1; i++) {
            const [ax, az] = P[i], [bx, bzz] = P[i + 1];
            const len = Math.hypot(bx - ax, bzz - az), steps = Math.floor(len / 13);
            for (let k = 1; k < steps; k++) {
                const t = k / steps, x = ax + (bx - ax) * t, z = az + (bzz - az) * t;
                if (Math.hypot(x - WORLD.PLAZA.x, z - WORLD.PLAZA.z) < WORLD.PLAZA.r + 3) continue;
                this.addLantern(x + 2.4 * (k % 2 ? 1 : -1), z);
            }
        }
    }
    addLantern(x, z) {
        const y = this.terrainAt(x, z);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 12), this.matWood);
        post.position.set(x, y + 1.1, z); post.castShadow = true; this.scene.add(post);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffa53a', emissiveIntensity: 2.5 }));
        lamp.position.set(x, y + 2.3, z); this.scene.add(lamp);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffb060', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.position.copy(lamp.position); glow.scale.set(2.2, 2.2, 1); this.scene.add(glow);
        this.addCirc(x, z, 0.12, y, y + 2.4, { noWalk: true });
    }

    // --- PONTE ---
    buildBridge() {
        const B = WORLD.BRIDGE;
        const len = B.z0 - B.z1, n = Math.ceil(len / 0.6);
        const plankG = new THREE.BoxGeometry(B.w, 0.12, 0.52);
        const planks = new THREE.InstancedMesh(plankG, new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 0.95 }), n);
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(3);
        for (let i = 0; i < n; i++) {
            const z = B.z0 - (i + 0.5) * (len / n), y = this.bridgeDeck(z) - 0.06;
            const slope = (this.bridgeDeck(z - 0.3) - this.bridgeDeck(z + 0.3)) / 0.6;
            q.setFromEuler(new THREE.Euler(Math.atan(slope), (r() - 0.5) * 0.04, 0));
            planks.setMatrixAt(i, m4.compose(new THREE.Vector3(B.x, y, z), q, new THREE.Vector3(1, 1, 1)));
        }
        planks.castShadow = planks.receiveShadow = true;
        this.scene.add(planks);
        // pali, corrimano e pilastri
        const postG = new THREE.CylinderGeometry(0.08, 0.1, 1.1, 12);
        const pillarG = new THREE.CylinderGeometry(0.22, 0.28, 1, 16);
        const nPost = Math.ceil(len / 3) + 1;
        const posts = new THREE.InstancedMesh(postG, this.matWood, nPost * 2);
        const pillars = new THREE.InstancedMesh(pillarG, this.matWood, nPost * 2);
        const rails = [];
        let k = 0;
        for (let i = 0; i < nPost; i++) {
            const z = B.z0 - i * (len / (nPost - 1)), y = this.bridgeDeck(z);
            for (const s of [-1, 1]) {
                const x = B.x + s * (B.w / 2 - 0.05);
                posts.setMatrixAt(k, m4.makeTranslation(x, y + 0.5, z));
                const ground = Math.min(this.terrainAt(x, z), -0.5) - 1, ph = y - ground;
                pillars.setMatrixAt(k, m4.compose(new THREE.Vector3(x, ground + ph / 2, z), q.identity(), new THREE.Vector3(1, ph, 1)));
                k++;
            }
            if (i > 0) {
                const zp = B.z0 - (i - 1) * (len / (nPost - 1)), yp = this.bridgeDeck(zp);
                for (const s of [-1, 1]) {
                    const x = B.x + s * (B.w / 2 - 0.05);
                    const a = new THREE.Vector3(x, yp + 1.0, zp), b = new THREE.Vector3(x, y + 1.0, z);
                    const g = new THREE.BoxGeometry(0.1, 0.1, a.distanceTo(b));
                    g.lookAt(new THREE.Vector3().subVectors(b, a));
                    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
                    rails.push(g);
                    this.addBox(x, (zp + z) / 2, 0.25, Math.abs(z - zp), Math.min(y, yp) + 0.05, Math.max(y, yp) + 1.1, 0, { noWalk: true });
                }
            }
        }
        posts.castShadow = true;
        this.scene.add(posts, pillars);
        const railM = new THREE.Mesh(mergeGeometries(rails), this.matWood); railM.castShadow = true;
        this.scene.add(railM);
        for (const z of [B.z0, B.z1]) for (const s of [-1, 1]) this.addTorch(B.x + s * (B.w / 2 - 0.05), this.bridgeDeck(z) + 1.5, z, false, 0.8, { cup: true });
    }

    // --- CASTELLO E ARENA ---
    buildCastle() {
        const C = WORLD.CASTLE, A = WORLD.ARENA;
        const y0 = C.base, H = C.wallH, T = 1.6, hs = C.half;
        const geos = [];
        const wall = (x, z, w, d) => {
            geos.push(place(wallBox(w, H, d), x, y0 + H / 2, z));
            this.addBox(x, z, w, d, y0 - 2, y0 + H);
            // merli
            const along = w > d, n = Math.floor((along ? w : d) / 1.6);
            for (let i = 0; i < n; i++) {
                const t = (i + 0.5) / n - 0.5;
                const mx = along ? x + t * w : x, mz = along ? z : z + t * d;
                geos.push(place(wallBox(along ? 0.8 : T, 0.8, along ? T : 0.8), mx, y0 + H + 0.4, mz));
            }
        };
        const gate = 3.2;
        const kw = WORLD.KEEP.w / 2, nl = hs - kw;            // nord: il tratto centrale è il mastio
        wall(C.x - kw - nl / 2, C.z - hs, nl, T);
        wall(C.x + kw + nl / 2, C.z - hs, nl, T);
        wall(C.x - hs, C.z, T, hs * 2);                       // ovest
        wall(C.x + hs, C.z, T, hs * 2);                       // est
        const sw = hs - gate;
        wall(C.x - gate - sw / 2, C.z + hs, sw, T);           // sud (con portone)
        wall(C.x + gate + sw / 2, C.z + hs, sw, T);
        geos.push(place(wallBox(gate * 2, 1.8, T), C.x, y0 + H - 0.9, C.z + hs));
        // torri angolari
        const towerG = (r, h) => { const g = new THREE.CylinderGeometry(r, r * 1.08, h, 40); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.28 / 2.6, uv.getY(i) * h / 2.6); return g; };
        const roofs = [];
        const tower = (x, z, r, h) => {
            geos.push(place(towerG(r, h), x, y0 + h / 2, z));
            roofs.push(place(new THREE.ConeGeometry(r * 1.25, r * 1.5, 40), x, y0 + h + r * 0.75, z));
            this.addCirc(x, z, r, y0 - 2, y0 + h);
            this.addTorch(x, y0 + h + r * 1.5 + 0.55, z, false, 1.6, { cup: true });
        };
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(C.x + sx * hs, C.z + sz * hs, 3.2, 10.5);
        for (const sx of [-1, 1]) tower(C.x + sx * (gate + 1.4), C.z + hs + 0.6, 1.8, 8.6);
        // mastio: al piano di sopra la Stanza Bianca, con la scala di pietra sul lato ovest
        buildKeep(this, geos);
        roofs.push(place(new THREE.ConeGeometry(8.6, 6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.84), C.x, y0 + 18, C.z - hs + 4.2));
        const castleMesh = new THREE.Mesh(mergeGeometries(geos), this.matWall);
        castleMesh.castShadow = castleMesh.receiveShadow = true;
        this.scene.add(castleMesh);
        this.cameraBlockers.push(castleMesh);
        const roofMesh = new THREE.Mesh(mergeGeometries(roofs), this.matRoof);
        roofMesh.castShadow = true;
        this.scene.add(roofMesh);
        buildWhiteRoom(this);
        buildGarden(this);
        // finestre illuminate dei piani alti (quelle in basso sono le finestre vere della stanza)
        for (const [wx, wy] of [[0, 10], [-3, 12], [3, 12]]) {
            const w = makeWindow(0.9, 1.6);
            w.position.set(C.x + wx, y0 + wy - 0.8, C.z - hs + 9.21); this.scene.add(w);
        }
        // cortile
        const ft = this.texFloor.clone(); ft.needsUpdate = true; ft.repeat.set(10, 10);
        const yard = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, hs * 2), this.floorMat(ft, '#9a90a8', 0.92));
        yard.rotation.x = -Math.PI / 2; yard.position.set(C.x, y0 + 0.02, C.z); yard.receiveShadow = true;
        this.scene.add(yard);
        // arena
        const at = this.texFloor.clone(); at.needsUpdate = true; at.repeat.set(4, 4);
        const arena = new THREE.Mesh(new THREE.CylinderGeometry(A.r, A.r + 0.2, A.top - y0, 48), [
            this.matWall, this.floorMat(at, '#b8aec8', 0.85), this.matWall]);
        arena.position.set(A.x, (A.top + y0) / 2, A.z); arena.receiveShadow = true;
        this.scene.add(arena);
        this.addCirc(A.x, A.z, A.r, y0 - 1, A.top);
        const runeTex = canvasTex(1024, 64, (g, w, h) => {
            g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
            g.fillStyle = '#ffffff'; g.font = '44px serif'; g.textBaseline = 'middle';
            const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ SPUTNIK ';
            let x = 6; let i = 0;
            while (x < w) { const ch = runes[i++ % runes.length]; g.fillText(ch, x, h / 2); x += g.measureText(ch).width + 6; }
        }, false);
        runeTex.wrapS = THREE.RepeatWrapping;
        const ring = new THREE.Mesh(new THREE.RingGeometry(A.r - 0.95, A.r - 0.3, 96, 1), new THREE.MeshBasicMaterial({ map: runeTex, color: '#b37aff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        const ruv = ring.geometry.attributes.uv, rp = ring.geometry.attributes.position;
        for (let i = 0; i < ruv.count; i++) {
            const x = rp.getX(i), y = rp.getY(i);
            ruv.setXY(i, (Math.atan2(y, x) / (Math.PI * 2) + 0.5) * 4, Math.hypot(x, y) > A.r - 0.6 ? 1 : 0);
        }
        ring.rotation.x = -Math.PI / 2; ring.position.set(A.x, A.top + 0.02, A.z);
        this.scene.add(ring);
        const inner = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.6, 6), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        inner.rotation.x = -Math.PI / 2; inner.position.set(A.x, A.top + 0.02, A.z);
        this.scene.add(inner);
        this.animated.push((dt, t) => {
            runeTex.offset.x = t * 0.02; ring.material.opacity = 0.65 + Math.sin(t * 2) * 0.25;
            inner.rotation.z = -t * 0.4; inner.material.opacity = 0.5 + Math.sin(t * 3) * 0.3;
        });
        // gradinate per gli spettatori
        const benchG = [];
        for (const s of [-1, 1]) for (let row = 0; row < 3; row++) {
            const x = A.x + s * (A.r + 3 + row * 1.2), h = 0.45 * (row + 1);
            benchG.push(place(wallBox(1.2, h, 12), x, y0 + h / 2, A.z));
            this.addBox(x, A.z, 1.2, 12, y0 - 1, y0 + h);
        }
        const benches = new THREE.Mesh(mergeGeometries(benchG), this.matWall);
        benches.castShadow = benches.receiveShadow = true;
        this.scene.add(benches);
        // stendardi
        const bannerTex = canvasTex(128, 320, (g) => {
            g.fillStyle = '#3d1466'; g.fillRect(0, 0, 128, 320);
            g.fillStyle = '#c99a2e'; g.fillRect(0, 0, 128, 14); g.fillRect(0, 296, 128, 24);
            g.beginPath(); g.moveTo(0, 300); g.lineTo(64, 320); g.lineTo(128, 300); g.fill();
            g.font = '900 76px "Cinzel Decorative", serif'; g.textAlign = 'center'; g.fillStyle = '#ffd23a'; g.fillText('S', 64, 120);
            g.strokeStyle = '#ffd23a'; g.lineWidth = 6;
            g.beginPath(); g.moveTo(30, 170); g.lineTo(98, 250); g.moveTo(98, 170); g.lineTo(30, 250); g.stroke();
        });
        const bannerM = new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.9 });
        const banner = (x, y, z, ry) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.5), bannerM); b.position.set(x, y, z); b.rotation.y = ry; this.scene.add(b); this.animated.push((dt, t) => { b.rotation.x = Math.sin(t * 1.3 + x) * 0.04; }); };
        for (const s of [-1, 1]) banner(C.x + s * 6, y0 + H - 2, C.z + hs + T / 2 + 0.05, 0);
        for (const s of [-1, 1]) banner(C.x + s * (hs - T / 2 - 0.05), y0 + H - 2.2, A.z, s * -Math.PI / 2);
        // fuori dal portone restano le torce della laguna
        for (const s of [-1, 1]) this.addTorch(C.x + s * (gate + 0.6), y0 + 4.2, C.z + hs + T / 2, true, 1.3, { wall: 0 });
        // dentro il castello: bracieri di ferro attorno all'arena...
        for (const [dx, dz] of [[-A.r - 1, -A.r + 1], [A.r + 1, -A.r + 1], [-A.r - 1, A.r - 1], [A.r + 1, A.r - 1]]) {
            const x = A.x + dx, z = A.z + dz;
            const b = makeBrazier(this.fires, 1.9);
            b.position.set(x, y0, z);
            this.scene.add(b);
            if (dz < 0) this.addFireLight(x, y0 + 2.6, z, 30);
            this.addCirc(x, z, 0.35, y0, y0 + 2.2);
        }
        // ...e torce a muro
        const inX = hs - T / 2, inZn = C.z - hs + T / 2, inZs = C.z + hs - T / 2, keepZ = C.z - hs + 9.2;
        const sconce = (x, z, ry, light) => {
            const s = makeSconce(this.fires);
            s.position.set(x, y0 + 2.2, z); s.rotation.y = ry;
            this.scene.add(s);
            if (light) this.addFireLight(x + Math.sin(ry) * 0.7, y0 + 3, z + Math.cos(ry) * 0.7, 22);
        };
        for (const z of [C.z + 15, C.z - 7]) { sconce(C.x - inX, z, Math.PI / 2); sconce(C.x + inX, z, -Math.PI / 2); }
        for (const x of [9.6, 15.4]) for (const s of [-1, 1]) sconce(C.x + s * x, inZn, 0);
        for (const x of [5, 15]) for (const s of [-1, 1]) sconce(C.x + s * x, inZs, Math.PI);
        sconce(C.x - 3.6, keepZ, 0); sconce(C.x + 3.6, keepZ, 0);   // senza luce vera: sopra c'è la Stanza Bianca
        // quadri con i fotogrammi di Sputnik Homies
        const painting = (x, y, z, ry, w = 3.2) => {
            const p = this.gallery.make(w, { offset: this.gallery.paintings.length * 2.3 });
            p.position.set(x, y, z); p.rotation.y = ry;
            this.scene.add(p);
            const P = p.userData.painting;
            const fx = x + Math.sin(ry) * 2.2, fz = z + Math.cos(ry) * 2.2;
            this.interactables.push({ id: 'quadro', painting: P, x: fx, z: fz, r: 2.4, label: () => { const ep = this.gallery.current(P); return `Guarda su YouTube: ${ep.title}${this.watched && !this.watched.has(ep.video) ? ' · prima visione: +10 monete' : ''}`; } });
        };
        for (const z of [C.z + 9.5, C.z - 1.5]) { painting(C.x - inX + 0.02, y0 + 3.1, z, Math.PI / 2); painting(C.x + inX - 0.02, y0 + 3.1, z, -Math.PI / 2); }
        for (const s of [-1, 1]) painting(C.x + s * 12.5, y0 + 3.1, inZn + 0.02, 0);
        for (const s of [-1, 1]) painting(C.x + s * 10, y0 + 3.1, inZs - 0.02, Math.PI);
        painting(C.x, y0 + 3.3, keepZ + 0.02, 0, 5);
        this.interactables.push({ id: 'arena', x: A.x, z: A.z, r: A.r + 1.5, label: "Arena: sfida un giocatore o allenati col Fantasma" });
    }
    addFireLight(x, y, z, intensity) {
        const l = new THREE.PointLight('#ff8a3a', intensity, 16, 1.5);
        l.position.set(x, y, z);
        this.scene.add(l);
        this.lights.push({ l, base: intensity, sp: 4 + Math.random() * 3, out: true });
    }

    buildDock() {
        const { x, z0, z1, w } = MOLO_DECK;
        const y = MOLO_DECK.y - 0.05;
        const g = [];
        for (let z = z0; z < z1; z += 0.55) g.push(new THREE.BoxGeometry(w, 0.1, 0.48).translate(x, y, z));
        for (const s of [-1, 1]) for (let z = z0; z <= z1; z += 3.5) g.push(new THREE.CylinderGeometry(0.12, 0.14, 3, 12).translate(x + s * (w / 2), y - 1.2, z));
        const dock = new THREE.Mesh(mergeGeometries(g), this.matWood);
        dock.castShadow = dock.receiveShadow = true;
        dock.userData.reflect = true;
        this.dockBase = [dock];
        this.scene.add(dock);
        this.addBox(x, (z0 + z1) / 2, w, z1 - z0 + 0.5, -3, y + 0.05, 0, { deck: true });
        // barchetta
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 3.6, 18, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#3a2618', side: THREE.DoubleSide, roughness: 0.9 }));
        hull.rotation.set(Math.PI / 2, 0, Math.PI); hull.scale.set(1, 1, 0.5);
        boat.add(hull);
        boat.position.set(x + 2.6, 0.15, z1 - 3); boat.rotation.y = 0.1;
        boat.userData.reflect = true;
        this.scene.add(boat); this.dockBase.push(boat);
        this.animated.push((dt, t) => { boat.position.y = 0.15 + Math.sin(t * 1.2) * 0.06; boat.rotation.z = Math.sin(t * 0.9) * 0.05; });
        const tip = this.addTorch(x - w / 2 - 0.1, y + 1.95, z1, true, 0.9, { cup: true });
        this.dockTorch = [tip.fire, tip.cup];   // nel Molo HD la fiamma sta dentro la lanterna di vetro
        // la lanterna in punta si specchia nell'acqua vera
        this.lagoon?.setLights([{ position: new THREE.Vector3(x - w / 2 - 0.1, y + 1.95, z1), color: 0xffb070, power: 26, radius: 0.18 }]);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 12), this.matWood); pole.position.set(x - w / 2 - 0.1, y + 0.8, z1); this.scene.add(pole);
        pole.userData.reflect = true; this.dockBase.push(pole);
        // il posto del pescatore: un secchio, una cassa e due canne appoggiate
        const fg = [];
        fg.push(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 18).translate(x + 0.85, y + 0.22, z1 - 1.1));
        fg.push(new THREE.BoxGeometry(0.6, 0.45, 0.5).translate(x + 0.8, y + 0.28, z1 - 2.1));
        for (const dx of [0.62, 0.78]) fg.push(new THREE.CylinderGeometry(0.015, 0.025, 2.3, 10).rotateX(-0.28).translate(x + dx, y + 1.1, z1 - 2.55));
        const fm = new THREE.Mesh(mergeGeometries(fg), this.matWood);
        fm.castShadow = true; this.scene.add(fm);
        fm.userData.reflect = true; this.dockBase.push(fm);
        this.addBox(x + 0.8, z1 - 2.1, 0.6, 0.5, y, y + 0.5);
        this.interactables.push({ id: 'pesca', era: 'both', x: FISH_SPOT.x, z: FISH_SPOT.z, r: 2.6, label: 'Pesca nella Nebbia: Perle, pesci e bottiglie' });
    }

    // --- I LUOGHI: Bacheca delle Taglie, Tavolette, Canto delle Pietre, Prato dei Morti, Fontana, telefono bianco ---
    buildPlaces() {
        const glow = (col, sc, op = 0.8) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.set(sc, sc, 1); return sp; };
        // Bacheca delle Taglie in piazza
        const B = BOUNTY_BOARD, by = this.groundAt(B.x, B.z);
        const board = new THREE.Group();
        board.position.set(B.x, by, B.z); board.rotation.y = B.ry;
        for (const sx of [-0.95, 0.95]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 12), this.matWood); post.position.set(sx, 1.2, 0); board.add(post); }
        const notes = canvasTex(512, 320, (g, w, h) => {
            g.fillStyle = '#3d2a1c'; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#c99a2e'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
            g.fillStyle = '#f0d58a'; g.font = '700 46px Almendra, serif'; g.textAlign = 'center'; g.fillText('Bacheca delle Taglie', w / 2, 56);
            const r = rng(31);
            for (let i = 0; i < 6; i++) {
                const x = 30 + (i % 3) * 160 + r() * 14, y = 84 + Math.floor(i / 3) * 112 + r() * 10;
                g.save(); g.translate(x + 66, y + 48); g.rotate((r() - 0.5) * 0.16);
                g.fillStyle = i === 5 ? '#d8c08a' : '#efe5cd'; g.fillRect(-66, -48, 132, 96);
                g.fillStyle = '#5a1a10'; g.beginPath(); g.arc(0, -40, 6, 0, Math.PI * 2); g.fill();
                g.fillStyle = 'rgba(43,28,14,0.75)';
                for (let l = 0; l < 4; l++) g.fillRect(-52, -22 + l * 16, 70 + r() * 34, 4);
                g.restore();
            }
        });
        const plank = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.3), new THREE.MeshStandardMaterial({ map: notes, roughness: 0.9, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: notes, emissiveIntensity: 0.18 }));
        plank.position.set(0, 1.75, 0.02); board.add(plank);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.5), this.matWood); roof.position.set(0, 2.44, 0.05); roof.rotation.x = 0.25; board.add(roof);
        this.scene.add(board);
        this.addBox(B.x, B.z, 2.2, 0.3, by, by + 2.4, B.ry);
        this.interactables.push({ id: 'bacheca', x: B.x + Math.sin(B.ry) * 1.2, z: B.z + Math.cos(B.ry) * 1.2, r: B.r, label: 'Bacheca delle Taglie: i lavori del giorno' });
        this.addTorch(B.x + Math.sin(B.ry) * 0.2 + Math.cos(B.ry) * 1.2, by + 2.2, B.z + Math.cos(B.ry) * 0.2 - Math.sin(B.ry) * 1.2, false, 0.7, { cup: true });

        // Tavolette della Cronaca: una stele per seme, con la runa che brilla
        this.tablets = {};
        const steleG = mergeGeometries([new THREE.BoxGeometry(0.72, 1.05, 0.2).translate(0, 0.52, 0), new THREE.CylinderGeometry(0.36, 0.36, 0.2, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 1.05, 0)]);
        for (const [el, T] of Object.entries(TABLETS)) {
            const y = this.terrainAt(T.x, T.z) - 0.05, E = ELEMENTS[el];
            const g = new THREE.Group(); g.position.set(T.x, y, T.z); g.rotation.y = Math.atan2(WORLD.MAIN.x - T.x, WORLD.MAIN.z - T.z);
            g.add(new THREE.Mesh(steleG, this.matStone));
            const glyph = canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; const r2 = rng(el.length * 13 + el.charCodeAt(0)); c.beginPath(); c.moveTo(64, 14); c.lineTo(64, 114); for (let k = 0; k < 4; k++) { const yy = 28 + k * 22; c.moveTo(64, yy); c.lineTo(64 + (r2() < 0.5 ? -1 : 1) * (20 + r2() * 26), yy + 16); } c.stroke(); });
            const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: glyph, color: E.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            gm.position.set(0, 0.72, 0.105); g.add(gm);
            const halo = glow(E.glow, 1.3, 0.35); halo.position.set(0, 0.75, 0.2); g.add(halo);
            this.scene.add(g);
            this.addBox(T.x, T.z, 0.75, 0.3, y, y + 1.4, g.rotation.y);
            this.interactables.push({ id: 'tavoletta', tab: el, x: T.x + Math.sin(g.rotation.y) * 0.9, z: T.z + Math.cos(g.rotation.y) * 0.9, r: 2, label: `Leggi la ${T.name}` });
            this.tablets[el] = { gm, halo, phase: Math.random() * 6 };
        }
        this.animated.push((dt, t) => { for (const T of Object.values(this.tablets)) { T.halo.material.opacity = (T.read ? 0.12 : 0.3) + Math.sin(t * 1.8 + T.phase) * 0.1; } });

        // Canto delle Pietre: ogni pietra del cerchio ha una nota e il colore di un seme
        this.cantoGlows = [];
        for (let i = 0; i < 9; i++) {
            const a = i / 9 * Math.PI * 2, x = STONES.x + Math.cos(a) * 6, z = STONES.z + Math.sin(a) * 6;
            const col = i < 7 ? ELEMENTS[CANTO_SEEDS[i]].color : '#ffffff';
            const sp = glow(col, 3.2, 0); sp.position.set(x, this.terrainAt(x, z) + 1.6, z);
            this.scene.add(sp);
            this.cantoGlows.push({ sp, t: 0 });
        }
        this.animated.push((dt) => { for (const g of this.cantoGlows) { g.t = Math.max(0, g.t - dt); g.sp.material.opacity = Math.min(1, g.t * 2.2); } });
        this.interactables.push({ id: 'canto', x: STONES.x, z: STONES.z, r: 2.4, label: 'Il Canto delle Pietre: ripeti la canzone delle rune' });

        // Prato dei Morti: si scava con E, l'epitaffio dice quante tombe maledette ci sono intorno
        this.graveMarks = GRAVES.map(g => {
            const it = { id: 'tomba', k: g.k, x: g.x, z: g.z + 0.55, r: 1.25, label: 'Scava la tomba', off: true };
            this.interactables.push(it);
            return { g, it, sprite: null, val: undefined };
        });
        this.graveLevelOk = false;

        // Fontana dei Desideri e telefono bianco
        this.interactables.push({ id: 'fontana', x: FOUNTAIN.x, z: FOUNTAIN.z, y: 3.2, r: FOUNTAIN.r, label: 'Fontana dei Desideri: getta una moneta' });
        this.phoneIt = { id: 'telefono', x: PHONE_SPOT.x, z: PHONE_SPOT.z + 0.9, y: WHITE_ROOM.floor, r: 1.6, label: 'Rispondi al telefono bianco', off: true };
        this.interactables.push(this.phoneIt);
        this.phoneGlow = glow('#fff4c0', 0.9, 0); this.phoneGlow.position.set(PHONE_SPOT.x, WHITE_ROOM.floor + 0.62, PHONE_SPOT.z);
        this.scene.add(this.phoneGlow);
        this.animated.push((dt, t) => { this.phoneGlow.material.opacity = this.phoneIt.off ? 0 : 0.55 + Math.sin(t * 18) * 0.4; this.phoneGlow.position.y = WHITE_ROOM.floor + 0.62 + (this.phoneIt.off ? 0 : Math.abs(Math.sin(t * 18)) * 0.03); });
    }
    cantoGlow(i, dur = 0.45) { const g = this.cantoGlows?.[i]; if (g) g.t = dur; }
    setPhoneRing(on) { if (this.phoneIt) this.phoneIt.off = !on; }
    setTablets(read = []) { for (const [el, T] of Object.entries(this.tablets || {})) { T.read = read.includes(el); T.gm.material.opacity = T.read ? 0.45 : 1; } }
    // numeri sugli epitaffi delle tombe scavate, teschi su quelle maledette già battute
    setGraves(state, level) {
        if (!this.graveMarks) return;
        const dug = state?.dug || {}, closed = !!state?.over || state?.pending != null || level < GRAVES_LEVEL;
        const colors = ['#c8c0b0', '#7ac8ff', '#7aff9a', '#ffd23a', '#ff8a5a', '#ff5ad0', '#ff3a3a'];
        for (const M of this.graveMarks) {
            const v = dug[M.g.k];
            M.it.off = closed || v != null;
            if (v === M.val) continue;
            M.val = v;
            if (M.sprite) { this.scene.remove(M.sprite); M.sprite.material.map.dispose(); M.sprite.material.dispose(); M.sprite = null; }
            if (v == null) continue;
            const tex = canvasTex(128, 128, (g) => {
                g.clearRect(0, 0, 128, 128);
                g.fillStyle = 'rgba(10,6,4,0.72)'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
                g.strokeStyle = v === 'x' ? '#ff6a1a' : '#8a6a2e'; g.lineWidth = 6; g.stroke();
                g.fillStyle = v === 'x' ? '#ff6a1a' : colors[v] || '#fff'; g.font = '900 70px Cinzel, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.fillText(v === 'x' ? '☠' : String(v), 64, 70);
            });
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
            sp.scale.set(0.7, 0.7, 1); sp.position.set(M.g.x, this.terrainAt(M.g.x, M.g.z) + 1.55, M.g.z);
            this.scene.add(sp); M.sprite = sp;
        }
    }

    // --- RACCOLTA: frammenti di runa nel Cerchio di Pietre, fuochi fatui dorati nel cimitero ---
    buildGather() {
        this.gatherNodes = new Map();
        const shardM = new THREE.MeshStandardMaterial({ color: '#a77aff', emissive: '#7a3cff', emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.2, flatShading: true });
        const shardG = mergeGeometries([new THREE.OctahedronGeometry(0.14).scale(0.7, 1.9, 0.7), new THREE.OctahedronGeometry(0.08).scale(0.7, 1.6, 0.7).translate(0.1, -0.08, 0.04), new THREE.OctahedronGeometry(0.07).scale(0.7, 1.5, 0.7).translate(-0.09, -0.1, -0.03)]);
        for (const n of GATHER.nodes) {
            const g = new THREE.Group();
            if (n.kind === 'frammento') {
                const y = this.terrainAt(n.x, n.z);
                const m = new THREE.Mesh(shardG, shardM); m.position.y = 0.26; g.add(m);
                const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#9a6aff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
                glow.scale.set(0.9, 0.9, 1); glow.position.y = 0.3; g.add(glow);
                g.position.set(n.x, y, n.z);
                const it = { id: 'raccogli', node: n.id, kind: n.kind, x: n.x, z: n.z, r: 1.7, label: 'Raccogli il Frammento di Runa' };
                this.interactables.push(it);
                this.gatherNodes.set(n.id, { n, g, it, m, glow, phase: Math.random() * 6 });
            } else {
                // fuoco fatuo dorato: gira intorno alla sua tomba e scappa se ti avvicini
                const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffe27a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
                core.scale.set(0.55, 0.55, 1); g.add(core);
                const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#7affd8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
                halo.scale.set(1.4, 1.4, 1); g.add(halo);
                const base = Math.max(this.terrainAt(n.x, n.z), 0);
                g.position.set(n.x, base + 1.2, n.z);
                const it = { id: 'raccogli', node: n.id, kind: n.kind, x: n.x, z: n.z, r: 1.7, label: 'Acchiappa il fuoco fatuo' };
                this.interactables.push(it);
                this.gatherNodes.set(n.id, { n, g, it, core, halo, base, phase: Math.random() * 6, off: new THREE.Vector2() });
            }
            this.scene.add(g);
        }
        this.gatherState = {};
        this.gatherCheck = 0;
    }
    // readyAt per nodo (dal server): i nodi raccolti spariscono finché non ricrescono
    setGather(map) {
        this.gatherState = { ...(map || {}) };
        this.refreshGather();
    }
    refreshGather() {
        const now = Date.now();
        for (const [id, N] of this.gatherNodes) {
            const off = (this.gatherState[id] || 0) > now;
            N.g.visible = !off && !(N.g.userData.suppressed > 0); N.it.off = off;   // su Sirika (Libro V) restano spenti
        }
    }
    // piccolo scoppio di luce dove si è raccolto
    gatherFx(id) {
        const N = this.gatherNodes.get(id);
        if (!N) return;
        const p = N.g.position.clone();
        const col = N.n.kind === 'ecto' ? '#7affd8' : '#b880ff';
        for (let i = 0; i < 14; i++) {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            s.scale.set(0.25, 0.25, 1); s.position.copy(p).add(new THREE.Vector3(0, N.n.kind === 'ecto' ? 0 : 0.3, 0));
            this.scene.add(s);
            const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).multiplyScalar(3);
            let life = 0.9;
            const fn = (dt) => {
                life -= dt; s.position.addScaledVector(v, dt); v.y -= 2 * dt;
                s.material.opacity = Math.max(0, life / 0.9);
                if (life <= 0) { this.scene.remove(s); s.material.dispose(); this.animated.splice(this.animated.indexOf(fn), 1); }
            };
            this.animated.push(fn);
        }
    }
    updateGather(dt, t, focus) {
        if ((this.gatherCheck -= dt) <= 0) { this.gatherCheck = 1; this.refreshGather(); }
        for (const N of this.gatherNodes.values()) {
            if (!N.g.visible) continue;
            if (N.n.kind === 'frammento') {
                N.m.rotation.y = t * 0.8 + N.phase;
                N.m.position.y = 0.26 + Math.sin(t * 1.6 + N.phase) * 0.05;
                N.glow.material.opacity = 0.5 + Math.sin(t * 2.2 + N.phase) * 0.25;
                continue;
            }
            const a = t * 0.7 + N.phase;
            let x = N.n.x + Math.cos(a) * 1.3, z = N.n.z + Math.sin(a * 1.3) * 1.1;
            if (focus) {
                const dx = x - focus.x, dz = z - focus.z, d = Math.hypot(dx, dz);
                const want = d < 3.2 && d > 0.01 ? new THREE.Vector2(dx / d, dz / d).multiplyScalar((3.2 - d) * 0.55) : new THREE.Vector2();
                N.off.lerp(want, Math.min(1, dt * 2.5));
            }
            x += N.off.x; z += N.off.y;
            N.g.position.set(x, N.base + 1.1 + Math.sin(t * 2.1 + N.phase) * 0.25, z);
            N.it.x = x; N.it.z = z;
            N.core.material.opacity = 0.75 + Math.sin(t * 5 + N.phase) * 0.25;
        }
    }

    // --- FUOCHI FATUI ---
    buildWisps() {
        const r = rng(77);
        this.wisps = [];
        const colors = ['#7affd8', '#9a7aff', '#b8ff7a', '#7ac8ff'];
        for (let i = 0; i < 70; i++) {
            let x, z, h;
            const nearC = i < 18;
            for (let k = 0; k < 20; k++) {
                const a = r() * Math.PI * 2, d = nearC ? r() * 12 : 10 + r() * 120;
                x = (nearC ? WORLD.CEMETERY.x : 0) + Math.cos(a) * d; z = (nearC ? WORLD.CEMETERY.z : -10) + Math.sin(a) * d;
                h = this.terrainAt(x, z);
                if (h > -2) break;
            }
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: colors[i % 4], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
            const sc = 0.35 + r() * 0.4; s.scale.set(sc, sc, 1);
            this.scene.add(s);
            this.wisps.push({ s, x, z, y: Math.max(h, 0) + 0.8 + r() * 2.2, a: r() * 6, sp: 0.3 + r() * 0.6, rad: 0.6 + r() * 2 });
        }
    }

    // --- MINIMAPPA DELLA RIVA DI LÀ (fuori dai confini dell'isola: un'immagine sua, fatta la prima volta che serve) ---
    // Libro V: la carta di Sirika per la minimappa (stessa scala di mapImage): mare azzurro, terra al sole,
    // i viottoli di sabbia, l'anfiteatro dove oggi c'è il castello, la piazza; fatta la prima volta che serve
    sirikaMap() {
        if (this._sirikaMap) return this._sirikaMap;
        const S = this.mapImage.width, c = document.createElement('canvas'); c.width = c.height = S;
        const g = c.getContext('2d'), img = g.createImageData(S, S);
        const { MIN_X, MAX_X, MIN_Z, MAX_Z } = WORLD;
        for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
            const x = MIN_X + (px + 0.5) / S * (MAX_X - MIN_X), z = MIN_Z + (py + 0.5) / S * (MAX_Z - MIN_Z);
            const h = this.terrainAt(x, z);
            let col;
            if (h < -2.5) col = [26, 74, 110];
            else if (h < 0) col = [52, 120, 150];
            else if (h < 0.5) col = [214, 196, 150];
            else { const k = Math.min(1, h / 6); col = [104 + k * 46, 132 + k * 18, 70 + k * 30]; }
            if (h > 0 && pathDist(x, z) < 1.8) col = [222, 204, 160];
            const k = (py * S + px) * 4;
            img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        const toPx = (x, z) => [(x - MIN_X) / (MAX_X - MIN_X) * S, (z - MIN_Z) / (MAX_Z - MIN_Z) * S], m = S / (MAX_X - MIN_X);
        const disc = (x, z, r, col) => { const [a, b] = toPx(x, z); g.fillStyle = col; g.beginPath(); g.arc(a, b, r * m, 0, Math.PI * 2); g.fill(); };
        // l'anfiteatro: gradinate a mezzaluna attorno alla scena (al posto del castello)
        const [ax, az] = toPx(0, -104);
        for (const [r, col] of [[22, '#d9c7a2'], [16, '#c9b48c'], [9, '#e6dcc4']]) { g.fillStyle = col; g.beginPath(); g.arc(ax, az, r * m, Math.PI * 0.05, Math.PI * 0.95, false); g.lineTo(ax, az); g.fill(); }
        disc(WORLD.PLAZA.x, WORLD.PLAZA.z, WORLD.PLAZA.r, '#e9dcc0');   // la piazza
        disc(SASSI.x, SASSI.z, SASSI.r, '#d8c39a');                      // la Città dei Sassi
        return (this._sirikaMap = c);
    }
    rivaMap() {
        if (this._rivaMap) return this._rivaMap;
        const S = 360, half = RIVA.r * 1.35, x0 = RIVA.x - half, z0 = RIVA.z - half, span = half * 2;
        const c = document.createElement('canvas'); c.width = c.height = S;
        const g = c.getContext('2d'), img = g.createImageData(S, S);
        const seg = (u, v, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(u - a[0] - dx * t, v - a[1] - dz * t); };
        for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
            const x = x0 + (px + 0.5) / S * span, z = z0 + (py + 0.5) / S * span, h = rivaHeight(x, z);
            let col;
            if (h < -2.5) col = [22, 10, 38];
            else if (h < 0) col = [42, 24, 64];
            else if (h < 0.5) col = [92, 78, 70];
            else { const k = Math.min(1, h / 14); col = [60 + k * 50, 70 + k * 30, 52 + k * 50]; }
            if (h > 0) { const [u, v] = rivaUV(x, z); if (RIVA_PATHS.some(([a, b]) => seg(u, v, a, b) < 1.6)) col = [128, 104, 76]; }
            const k = (py * S + px) * 4;
            img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        const toPx = (x, z) => [(x - x0) / span * S, (z - z0) / span * S], m = S / span;
        // le case (piccoli quadrati girati), la casa della Cartografa, il pontile
        const house = (x, z, ry, w, col) => { const [X, Y] = toPx(x, z); g.save(); g.translate(X, Y); g.rotate(-ry); g.fillStyle = col; g.fillRect(-w * m / 2, -w * m / 2, w * m, w * m); g.restore(); };
        HUTS.forEach(([u, v, ry], i) => house(...rivaPt(u, v), ry, 4.4, i === 4 ? '#e0a050' : '#8a8090'));
        house(...rivaPt(...RP.casa), 0, 5, '#d8d2c8');
        const [ja, jb] = toPx(...rivaPt(...RP.jetty0)), [jc, jd] = toPx(...rivaPt(...RP.jetty1));
        g.strokeStyle = '#7a5a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(ja, jb); g.lineTo(jc, jd); g.stroke();
        const at = (p) => rivaPt(...p);
        const markers = [
            { p: at(RP.casa), ic: 'map', label: 'La Cartografa' },
            { p: at(RP.village), ic: 'door', label: 'Il villaggio' },
            { p: rivaPt(HUTS[4][0], HUTS[4][1]), ic: 'fuoco', label: 'Il Forno di Tobia' },
            { p: at(RP.pozzo), ic: 'orb', label: 'Il Pozzo dei Nomi' },
            { p: at(RP.monte), ic: 'castle', label: 'Il Monte Storto' },
            { p: at(RP.spiaggia), ic: 'wave', label: 'La spiaggia' },
        ].map(M => ({ x: M.p[0], z: M.p[1], ic: M.ic, label: M.label }));
        return (this._rivaMap = { img: c, toPx: (x, z, size) => [(x - x0) / span * size, (z - z0) / span * size], markers });
    }

    // --- MINIMAPPA (immagine di base) ---
    buildMapImage() {
        const S = 320;
        const c = document.createElement('canvas'); c.width = c.height = S;
        const g = c.getContext('2d');
        const img = g.createImageData(S, S);
        const { MIN_X, MAX_X, MIN_Z, MAX_Z } = WORLD;
        for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
            const x = MIN_X + (px + 0.5) / S * (MAX_X - MIN_X), z = MIN_Z + (py + 0.5) / S * (MAX_Z - MIN_Z);
            const h = this.terrainAt(x, z);
            let col;
            if (h < -2.5) col = [22, 10, 38];
            else if (h < 0) col = [42, 24, 64];
            else if (h < 0.5) col = [92, 78, 70];
            else { const k = Math.min(1, h / 6); col = [60 + k * 40, 70 + k * 20, 52 + k * 40]; }
            if (h > 0 && pathDist(x, z) < 1.8) col = [128, 104, 76];
            const k = (py * S + px) * 4;
            img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        const toPx = (x, z) => [(x - MIN_X) / (MAX_X - MIN_X) * S, (z - MIN_Z) / (MAX_Z - MIN_Z) * S];
        const C = WORLD.CASTLE;
        const [cx, cz] = toPx(C.x - C.half, C.z - C.half), cs = C.half * 2 / (MAX_X - MIN_X) * S;
        g.fillStyle = '#6a6278'; g.fillRect(cx, cz, cs, cs);
        g.fillStyle = '#3a3448'; g.fillRect(cx + 1.5, cz + 1.5, cs - 3, cs - 3);
        const rect = (x0, z0, x1, z1, col) => { const [ax, az] = toPx(x0, z0), [bx, bz] = toPx(x1, z1); g.fillStyle = col; g.fillRect(ax, az, bx - ax, bz - az); };
        for (const r of GARDENS) rect(r.x0, r.z0, r.x1, r.z1, '#2f5a3a');
        const K = WORLD.KEEP;
        rect(K.x - K.w / 2, K.z - K.d / 2, K.x + K.w / 2, K.z + K.d / 2, '#d8d2c8');
        rect(K.x - K.w / 2 - 4.4, K.z - 1.9, K.x - K.w / 2, K.z + 7.2, '#6a6278');   // le due rampe della scala
        const [ax, az] = toPx(WORLD.ARENA.x, WORLD.ARENA.z);
        g.strokeStyle = '#b37aff'; g.lineWidth = 2; g.beginPath(); g.arc(ax, az, WORLD.ARENA.r / (MAX_X - MIN_X) * S, 0, Math.PI * 2); g.stroke();
        const B = WORLD.BRIDGE; const [b0x, b0z] = toPx(B.x, B.z0), [, b1z] = toPx(B.x, B.z1);
        g.fillStyle = '#7a5a3a'; g.fillRect(b0x - 1.5, b1z, 3, b0z - b1z);
        const [px_, pz_] = toPx(WORLD.PLAZA.x, WORLD.PLAZA.z);
        g.fillStyle = '#8a8090'; g.beginPath(); g.arc(px_, pz_, WORLD.PLAZA.r / (MAX_X - MIN_X) * S, 0, Math.PI * 2); g.fill();
        this.mapImage = c;
        this.mapToPx = (x, z, size) => [(x - MIN_X) / (MAX_X - MIN_X) * size, (z - MIN_Z) / (MAX_Z - MIN_Z) * size];
        this.mapMarkers = [
            { x: WORLD.SHOPS.forgia.x, z: WORLD.SHOPS.forgia.z, ic: 'anvil', label: 'Forgia' },
            { x: WORLD.SHOPS.sartoria.x, z: WORLD.SHOPS.sartoria.z, ic: 'needle', label: 'Sartoria' },
            { x: WORLD.SHOPS.bazar.x, z: WORLD.SHOPS.bazar.z, ic: 'scales', label: 'Bazar' },
            { x: -13, z: 89, ic: 'rod', label: 'Barca Rovesciata' },
            { x: 31, z: 28, ic: 'raven', label: 'Stalla delle Nebbie' },
            { x: 110, z: 31, ic: 'map', label: 'Studio del Geometra' },
            { x: WORLD.PLAZA.x, z: WORLD.PLAZA.z, ic: 'trophy', label: 'Albo dei Campioni' },
            { x: WORLD.ARENA.x, z: WORLD.ARENA.z, ic: 'swords', label: 'Arena' },
            { x: WORLD.CEMETERY.x, z: WORLD.CEMETERY.z, ic: 'skull', label: 'Cimitero' },
            { x: WORLD.MIRROR.x, z: WORLD.MIRROR.z, ic: 'mirror', label: 'Specchio' },
            { x: WORLD.KEEP.x, z: WORLD.KEEP.z, ic: 'armchair', label: 'Stanza Bianca' },
            { x: 30, z: 52, ic: 'altar', label: 'Altare dei Sette Semi' },
            { x: STONES.x, z: STONES.z, ic: 'runestone', label: 'Cerchio di Pietre' },
            { x: FISH_SPOT.x, z: FISH_SPOT.z - 3, ic: 'rod', label: 'Pesca nella Nebbia' },
            { x: BOUNTY_BOARD.x, z: BOUNTY_BOARD.z, ic: 'scroll', label: 'Bacheca delle Taglie' },
            { x: TOLL.spot.x, z: TOLL.spot.z, ic: 'ecto', label: 'Pedaggio dello Spettro' },
            { x: FOUNTAIN.x, z: FOUNTAIN.z, ic: 'wave', label: 'Fontana dei Desideri' },
            { x: WORLD.FARO.x, z: WORLD.FARO.z, ic: 'lantern', label: 'Il Faro Spento' },
            { x: WORLD.RELITTO.x, z: WORLD.RELITTO.z, ic: 'wave', label: 'La Secca del Relitto' },
        ];
    }

    zoneName(x, z, y = 0) {
        if (this.era === 'sirika') return sirikaZone(x, z);
        if (Math.hypot(x - WORLD.FARO.x, z - WORLD.FARO.z) < WORLD.FARO.r + 10) return 'Il Faro Spento';
        if (Math.hypot(x - WORLD.RELITTO.x, z - WORLD.RELITTO.z) < WORLD.RELITTO.r + 14) return 'La Secca del Relitto';
        if (nearRiva(x, z)) return 'La Riva di Là';
        if (inBosco(x, z)) return 'Il Bosco che Profuma';
        if (inTerre(x, z)) return 'Le Terre Nuove';
        const C = WORLD.CASTLE;
        if (Math.abs(x - C.x) < C.half && Math.abs(z - C.z) < C.half) {
            const K = WORLD.KEEP;
            if (Math.abs(x - K.x) < K.w / 2 && Math.abs(z - K.z) < K.d / 2) return y > 10.5 ? 'La Palestra di Lorenzone' : 'La Stanza Bianca';
            if (GARDENS.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) return 'Giardino del Castello';
            return Math.hypot(x - WORLD.ARENA.x, z - WORLD.ARENA.z) < WORLD.ARENA.r + 2 ? "Arena dei Duelli" : 'Cortile del Castello';
        }
        if (this.onBridge(x, z)) return 'Ponte dei Sospiri';
        if (Math.hypot(x - C.x, z - C.z) < 36) return 'Castello Spettrale';
        if (Math.hypot(x - WORLD.PLAZA.x, z - WORLD.PLAZA.z) < WORLD.PLAZA.r + 3) return 'Piazza della Gloria';
        if (Math.hypot(x - WORLD.CEMETERY.x, z - WORLD.CEMETERY.z) < 13) return 'Cimitero Sommerso';
        if (Math.hypot(x - 30, z - 52) < 10) return 'Cappella in Rovina';
        if (Math.hypot(x + 40, z + 6) < 9) return 'Cerchio di Pietre';
        if (z > 82 && Math.abs(x) < 6) return 'Il Molo';
        if (this.terrainAt(x, z) < 0.3) return 'Laguna Fantasma';
        return 'Isola Fantasma';
    }

    // al chiuso sole, luna e luce del cielo si attenuano (senza ombre passerebbero i muri)
    setIndoor(on) { this.indoor = on; }
    // ora del giorno e meteo (vedi sky.js); boost = luce in più scelta nelle Opzioni
    applyEnv(S, boost = 0) {
        this.envS = S;   // lo stato del cielo, per chi ne ha bisogno (regioni: onde e faro di notte)
        const ind = this.indoor;
        this.hemiLight.color.copy(S.hemiS); this.hemiLight.groundColor.copy(S.hemiG);
        // con il cielo riflesso (envOn) una parte della luce diffusa arriva da lì: la luce d'ambiente cala di pari passo
        this.hemiLight.intensity = S.hemiI * (ind ? 0.35 : 1) * (this.envOn ? 0.84 : 1);
        this.ambLight.color.copy(S.amb); this.ambLight.intensity = (S.ambI + boost) * (ind ? 0.6 : 1);
        this.moonLight.color.copy(S.dir); this.moonLight.intensity = S.dirI * (ind ? 0.22 : 1);
        this.lightDir.copy(S.dirVec);
        if (this.scene.fog) { this.scene.fog.color.copy(S.fog); this.scene.fog.density = S.fogD; }
        const u = this.waterMat.uniforms;
        u.uDeep.value.copy(S.water[0]); u.uShallow.value.copy(S.water[1]); u.uSky.value.copy(S.water[2]); u.uHor.value.copy(S.water[3]); u.uMoon.value.copy(S.dirVec);
        u.uGlint.value.set(1, 0.92, 0.85).lerp(S.dir, 0.6).multiplyScalar(Math.min(1.8, 0.55 + S.dirI * 0.4));
        // la pioggia lucida pietra e terra (si bagnano in fretta, asciugano piano); sotto la neve no
        const rain = S.rain * (1 - S.cover);
        this.wet += (rain - this.wet) * (rain > this.wet ? 0.012 : 0.0015);
        for (const [m, dry, wet] of this.wetMats) m.roughness = dry + (wet - dry) * this.wet;
        for (const m of this.mist) { m.s.material.color.copy(S.mist); m.s.material.opacity = m.op * S.mistI; }
        for (const b of this.mistSheets || []) b.update(this.mistT || 0, S);
        this.wispDim = 0.3 + 0.7 * (1 - S.day);
        SNOW_COVER.value = S.cover;
        this.grass?.applyEnv(S, ind);
        for (const gr of this.grassX || []) gr.applyEnv(S, ind);   // l'erba delle regioni lontane (la Riva di Là)
        // i colori del terreno sono nati per la notte: di giorno si schiariscono un poco
        this.terrain.material.color.setScalar(1 + 0.2 * S.day);
        // al sole le torce quasi non illuminano: tenerle piene di giorno lava via tutte le ombre
        this.torchK = 1 - 0.9 * S.day;
        // le lampade delle botteghe passano attraverso i muri: da fuori, di giorno, si spengono quasi
        for (const L of this.shopLamps || []) L.l.intensity = L.base * (ind ? 1 : this.torchK);
    }
    // dentro la Stanza Bianca la luce è calda e bianca
    inRoom(p) {
        const R = WORLD.ROOM;
        return (Math.abs(p.x - R.x) < R.w / 2 + 0.3 && Math.abs(p.z - R.z) < R.d / 2 + 0.3 && p.y > R.floor - 1) || this.inShop(p);
    }
    inShop(p) {
        for (const S of this.shops || []) {
            const dx = p.x - S.cfg.x, dz = p.z - S.cfg.z;
            const lx = dx * S.cos - dz * S.sin, lz = dx * S.sin + dz * S.cos;
            if (Math.abs(lx) < S.w / 2 - 0.25 && Math.abs(lz) < S.d / 2 - 0.25 && p.y < S.cfg.h + S.h) return true;
        }
        return false;
    }
    // che cosa c'è sotto i piedi (per il suono dei passi)
    surfaceAt(x, z, y) {
        const t = this.terrainAt(x, z);
        if (z > 85.5 && z < 100.5 && Math.abs(x) < 1.5 && y > 0.5) return 'wood';   // il molo
        if (y > t + 0.15) {   // su una piattaforma: il ponte è di legno, il resto è pietra
            if (this.onBridge(x, z)) return 'wood';
            return 'stone';
        }
        if (t < -0.05) return 'water';
        const C = WORLD.CASTLE, P = WORLD.PLAZA;
        if (Math.abs(x - C.x) < C.half && Math.abs(z - C.z) < C.half) return 'stone';
        if (Math.hypot(x - P.x, z - P.z) < P.r) return 'stone';
        const snow = SNOW_COVER.value > 0.45;
        if (t < 0.6) return snow && t > 0.3 ? 'snow' : 'sand';
        if (snow) return 'snow';
        return pathDist(x, z) < 2 ? 'path' : 'grass';
    }
    // posizioni dei fuochi (per il crepitio)
    fireSpots() {
        if (!this._fires) this._fires = this.flames.map(f => f.glow.getWorldPosition(new THREE.Vector3()));
        return this._fires;
    }
    nearestInteractable(x, z, y) {
        let best = null, bd = Infinity;
        for (const it of this.interactables) {
            if (it.off || (it.era !== 'both' && (it.era || 'oggi') !== this.era) || (it.when && !it.when()) || (it.y != null && y != null && Math.abs(y - it.y) > 2.5)) continue;   // Libro V: ogni cosa nel suo tempo (era: 'both' = tutti e due)
            const d = Math.hypot(x - it.x, z - it.z);
            if (d < it.r && d < bd) { bd = d; best = it; }
        }
        return best;
    }

    update(dt, focus) {
        this.focus = focus;
        this.t += dt;
        const t = this.t;
        this.waterMat.uniforms.uTime.value = t;
        this.grass?.update(t, focus);
        for (const gr of this.grassX || []) gr.update(t, focus);
        for (const L of this.lights) L.l.intensity = L.base * (L.out ? this.torchK ?? 1 : 1) * (0.85 + Math.sin(t * L.sp) * 0.08 + Math.random() * 0.07);
        for (const f of this.flames) f.glow.material.opacity = 0.38 + Math.sin(t * f.sp) * 0.06 + Math.random() * 0.04;
        for (const w of this.wisps) {
            w.s.position.set(w.x + Math.cos(t * w.sp + w.a) * w.rad, w.y + Math.sin(t * w.sp * 1.7 + w.a) * 0.4, w.z + Math.sin(t * w.sp + w.a) * w.rad);
            w.s.material.opacity = (0.55 + Math.sin(t * 2 + w.a) * 0.35) * (this.wispDim ?? 1);
        }
        for (const m of this.mist) { m.a += m.sp * dt; m.s.position.x = Math.cos(m.a) * m.d; m.s.position.z = -20 + Math.sin(m.a) * m.d; }
        this.mistT = t;
        for (const b of this.mistSheets || []) b.update(t);
        for (const fn of [...this.animated]) fn(dt, t);
        this.updateGather(dt, t, focus);
        this.fires.update(t);
        this.gallery.update(dt);
        if (focus && this.moonLight.castShadow) {
            this.moonLight.target.position.copy(focus);
            this.moonLight.position.copy(focus).addScaledVector(this.lightDir, 60);
        }
    }
}

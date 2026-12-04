// =====================================================================
//  L'ACQUA VERA DELLA LAGUNA (Splendida e Ultra)
//  Da vicino: uno specchio che riflette davvero pontile, pali, barche e
//  lanterne (Reflector + profondità del riflesso, così i pali toccano il
//  proprio riflesso e le luci lontane si rompono in faccette), onde lunghe
//  (shared/onde.js, le stesse che fanno dondolare le barche), increspature
//  fini, cerchi di pioggia, bassofondo e schiuma dove la riva sale.
//  La superficie segue la telecamera (un quadrato di qualche centinaio di
//  metri); oltre resta l'acqua di base, sotto di un filo.
//  Adattato dalla skill 3d-harbour-water (shader HarbourWater).
// =====================================================================
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WAVES, WIND_MAX, waveHeight } from './shared/onde.js';
import { hideInMirror } from './shared/riflesso.js';

const waveTerms = WAVES.map(([x, z, speed, amp]) => 'vec3(' + [x, z, speed].map(n => n.toFixed(3)).join(',') + '), ' + amp.toFixed(3));
const SWELL = `
    void wave(inout vec3 h, vec3 p, vec3 k, float a) { float phase = dot(k, p); h += a * vec3(sin(phase), k.xy * cos(phase)); }
    vec3 swell(vec2 p) {
        vec3 h = vec3(0.);
        ${waveTerms.map(term => 'wave(h, vec3(p, uTime), ' + term + ');').join('\n        ')}
        return (.42 + .65 * clamp(wind, 0., ${WIND_MAX.toFixed(2)})) * h;
    }`;
const VS = `
    uniform mat4 textureMatrix;
    uniform float uTime, wind;
    varying vec3 world;
    varying vec4 mirrorUV;
    #include <fog_pars_vertex>
    ${SWELL}
    void main() {
        mirrorUV = textureMatrix * vec4(position, 1.);
        world = (modelMatrix * vec4(position, 1.)).xyz;
        world.y += swell(world.xz).x;
        vec4 mvPosition = viewMatrix * vec4(world, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }`;
const MAX_LIGHTS = 8;
const SAND = new THREE.Color('#7a705a');
const FS = `
    uniform float uTime, wind, rain, edgeFade;
    uniform sampler2D tDiffuse, depths, spectrum, uHeight;
    uniform vec4 uBounds, centre;
    uniform mat4 reflectedVP, inverseVP;
    uniform int lampCount;
    uniform vec4 lamps[${MAX_LIGHTS}];
    uniform vec3 lampPower[${MAX_LIGHTS}], body, shallowCol, sky, foamCol;
    varying vec3 world;
    varying vec4 mirrorUV;
    #include <fog_pars_fragment>
    ${SWELL}
    float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
    vec2 drops(vec2 p) {
        vec2 cell = floor(p);
        float seed = hash(cell), cycle = uTime * 1.35 + seed;
        float age = fract(cycle), sequence = floor(cycle);
        vec2 c = .36 + .28 * vec2(hash(cell + sequence), hash(cell - sequence - 33.));
        vec2 delta = fract(p) - c;
        float d = length(delta), offset = d - .31 * age;
        return delta / max(d, .001) * cos(114. * offset) * exp(-abs(offset) * 51.) * sin(3.14159 * age) * smoothstep(.04, .35, seed);
    }
    void main() {
        vec2 p = world.xz;
        float fp = max(length(dFdx(p)), length(dFdy(p)));
        mat2 turn = mat2(.80, .60, -.60, .80);
        vec3 a = texture2D(spectrum, p / 10.4 + uTime * vec2(-.025, -.039)).rgb - .5;
        vec3 b = texture2D(spectrum, turn * p / 4.7 + uTime * vec2(.038, .017) + .39).rgb - .5;
        vec3 c = texture2D(spectrum, p / 1.75 + uTime * vec2(-.037, .068) + .12).rgb - .5;
        vec2 fine = texture2D(spectrum, turn * p / vec2(.87, 2.4) - uTime * vec2(.073, .011)).rg - .5;
        float nearWeight = 1. - smoothstep(.035, .19, fp);
        vec2 slope = swell(p).yz + (.36 + .33 * wind) * (a.xy * .28 + transpose(turn) * b.xy * .24 + c.xy * .22 + transpose(turn) * fine * .16 * nearWeight);
        if (rain > 0. && fp < .20) slope += rain * .073 * drops(p * 1.42) * (1. - smoothstep(.045, .20, fp));
        // il fondo: dove la riva sale l'acqua si schiarisce, e a filo di riva fa schiuma
        vec2 huv = (p - uBounds.xy) / (uBounds.zw - uBounds.xy);
        float hRaw = texture2D(uHeight, huv).r * 16. - 8.;
        float h = hRaw + (a.z * .14 + b.z * .08);   // il fondo a celle di 1,8 m, rotto dal rumore: niente linee dritte
        if (huv.x < 0. || huv.y < 0. || huv.x > 1. || huv.y > 1.) h = -8.;
        float shallow = smoothstep(-1.1, 0.05, h) * (1. - smoothstep(30., 70., distance(cameraPosition.xz, p)));   // solo a filo di riva: il fondale a -1,6 m è laguna, non sabbia
        slope *= 1. - .55 * shallow;                       // nel bassofondo l'acqua è più ferma
        vec3 N = normalize(vec3(-slope.x, 1., -slope.y)), V = normalize(cameraPosition - world);
        float facing = clamp(dot(N, V), .01, 1.);
        // Fresnel su una normale ammorbidita: le pendenze grandi non fanno macchie scure come olio
        float fresnel = .021 + .979 * pow(1. - clamp(dot(normalize(mix(N, vec3(0., 1., 0.), .55)), V), .01, 1.), 5.);
        vec3 ray = reflect(-V, N), ideal = reflect(-V, vec3(0., 1., 0.));
        vec2 uv = mirrorUV.xy / mirrorUV.w;
        float z = texture2D(depths, uv).r;
        vec4 hit = inverseVP * vec4(uv * 2. - 1., z * 2. - 1., 1.);
        float path = z > .9999 || abs(hit.w) < .00001 ? 55. : clamp(distance(hit.xyz / hit.w, world), .02, 75.);
        vec4 proj = reflectedVP * vec4(world + path * normalize(mix(ideal, ray, .52)), 1.);
        vec2 shift = proj.xy / max(.02, proj.w) * .5 + .5 - uv;
        vec2 coord = uv + shift / (1. + 13. * length(shift));
        vec2 edge = min(coord, 1. - coord);
        float valid = smoothstep(0., .024, min(edge.x, edge.y)) * step(.001, proj.w);
        vec2 texel = .65 / vec2(textureSize(tDiffuse, 0));
        // fuori dall'inquadratura dello specchio: il cielo più vicino che lo specchio ha visto, non un colore fisso
        vec3 edgeSky = texture2D(tDiffuse, clamp(coord, vec2(.01), vec2(.99))).rgb;
        vec3 reflection = texture2D(tDiffuse, coord).rgb * .56 + .22 * (texture2D(tDiffuse, coord + texel).rgb + texture2D(tDiffuse, coord - texel).rgb);
        vec2 along = normalize(V.xz + vec2(.00001)), across = vec2(-along.y, along.x);
        float rolled = dot(slope, along), broken = smoothstep(-.16, .18, b.z * .79 + c.z * .49);
        float silver = smoothstep(.018, .19, rolled + .22 * c.z) * (.15 + .85 * broken);
        vec3 water = mix(body * (.89 + .32 * a.z), shallowCol, shallow * .45);
        vec3 result = mix(water, mix(edgeSky, reflection, valid), (.13 + .84 * fresnel) * (1. - .15 * shallow));
        result += sky * silver * (.05 + .14 * nearWeight) * exp(-abs(ray.y - .22) * 3.);   // un velo, non chiazze
        vec2 width = vec2(.022 + .009 * rain, .145 + .048 * wind);
        vec2 filterWidth = min(.038 * fwidth(slope) * 8., vec2(.032));
        for (int i = 0; i < ${MAX_LIGHTS}; i++) {
            if (i >= lampCount) break;
            vec3 L = lamps[i].xyz - world;
            float d2 = max(dot(L, L), .02); L *= inversesqrt(d2);
            vec3 H = normalize(V + L);
            vec2 error = H.xz / max(H.y, .08) + slope;
            float angular = clamp(lamps[i].w * inversesqrt(d2), .001, .07);
            vec2 spread = sqrt(width * width + filterWidth * filterWidth + angular * angular * vec2(1., .4));
            vec2 k = vec2(dot(error, across), dot(error, along)) / spread;
            float lobe = exp(-dot(k, k)) / (3.14159 * spread.x * spread.y);
            float nl = max(dot(N, L), 0.), fl = .035 + .91 * pow(1. - max(dot(L, H), 0.), 5.);
            result += lampPower[i] * lobe * fl * nl * (.32 + 1.12 * broken) / ((3. + d2) * (.08 + facing * nl));
        }
        // la schiuma a filo di riva: righe che vanno e vengono
        // una riga sottile al filo dell'acqua, spezzata: sulle secche piatte una fascia larga diventava chiazze
        float foam = smoothstep(-.07, -.02, h) * (1. - smoothstep(-.02, .03, h));
        foam *= smoothstep(.55, .9, .5 + .5 * sin(uTime * 1.3 + hRaw * 40. + c.z * 6.)) * smoothstep(-.1, .25, c.z + b.z);
        result = mix(result, foamCol, clamp(foam, 0., 1.) * .35);
        // al bordo del quadrato che segue la telecamera l'acqua sfuma nel colore lontano (la nebbia fa il resto)
        float fromCentre = length(p - centre.xy) / centre.z;
        result = mix(result, mix(body, sky, .55), smoothstep(edgeFade, 1., fromCentre));
        gl_FragColor = vec4(result, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }`;

// increspature periodiche: frequenze intere, così si ripetono senza cuciture
function makeSpectrum() {
    const size = 128, data = new Uint8Array(size * size * 4);
    const modes = [[1, 2, .83], [2, -1, .71], [3, 2, .44], [2, 5, .39], [-4, 3, .33], [5, 7, .22], [8, 3, .23], [-6, 7, .19], [11, -3, .16], [-5, 12, .12], [10, 9, .12], [17, 5, .08], [19, -7, .06]];
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        let sx = 0, sz = 0, height = 0;
        modes.forEach(([x, z, weight], n) => {
            const phase = 2 * Math.PI * (x * i + z * j) / size + n * n * 1.735;
            const slope = weight * Math.cos(phase) / Math.hypot(x, z);
            sx += slope * x; sz += slope * z; height += weight * Math.sin(phase);
        });
        const o = (j * size + i) * 4;
        [sx, sz, height].forEach((v, k) => { data[o + k] = Math.round(127.5 + 124 * Math.tanh(v * .82)); });
        data[o + 3] = 255;
    }
    const map = new THREE.DataTexture(data, size, size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true; map.needsUpdate = true;
    return map;
}

// tier: 'riflessi' (Splendida) o 'pieno' (Ultra). W: il mondo (heightTex, limiti, erba da non riflettere)
export function makeLagoon(app, tier, W, bounds) {
    const full = tier === 'pieno';
    const size = full ? 340 : 260, segments = full ? 240 : 170;
    const mw = full ? 1280 : 768, mh = full ? 720 : 432;
    const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]);
    for (const key of ['color', 'tDiffuse', 'textureMatrix', 'spectrum', 'depths', 'uHeight']) U[key] = { value: null };
    for (const key of ['uTime', 'wind', 'rain', 'lampCount']) U[key] = { value: 0 };
    U.edgeFade = { value: 0.72 };
    for (const key of ['reflectedVP', 'inverseVP']) U[key] = { value: new THREE.Matrix4() };
    U.uBounds = { value: new THREE.Vector4(...bounds) };
    U.centre = { value: new THREE.Vector4(0, 0, size / 2, 0) };
    for (const [k, c] of [['body', '#17323e'], ['shallowCol', '#5a6a5e'], ['sky', '#668291'], ['foamCol', '#e8ecef']]) U[k] = { value: new THREE.Color(c) };
    U.lamps = { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) };
    U.lampPower = { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) };
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    const mesh = new Reflector(geometry, { textureWidth: mw, textureHeight: mh, multisample: 0, clipBias: 0.001,
        shader: { name: 'LagunaVera', uniforms: U, vertexShader: VS, fragmentShader: FS } });
    mesh.material.fog = true;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0;
    mesh.renderOrder = 1;
    mesh.userData.aoKeep = true;
    const u = mesh.material.uniforms, target = mesh.getRenderTarget();
    target.depthTexture = new THREE.DepthTexture(mw, mh);
    u.depths.value = target.depthTexture; u.spectrum.value = makeSpectrum(); u.uHeight.value = W.heightTex;
    // nel riflesso non servono l'erba, la pioggia, le nebbie: costano e non si vedrebbero
    const reflect = mesh.onBeforeRender;
    const skip = [];
    const api = { reflectRange: full ? 70 : 45, stream: null, sky: null };
    // Nel riflesso entra solo ciò che conta: il cielo, il terreno, ciò che è marcato userData.reflect
    // (il Molo, le barche, le lanterne) e i personaggi vicini. Il resto dell'isola raddoppierebbe il costo.
    // Le celle dello streaming stanno all'origine: decide la loro sfera (shared/riflesso.js).
    const cellOf = new WeakMap(), q = {};
    mesh.onBeforeRender = function (renderer, scene, camera) {
        if (scene.overrideMaterial) return;    // la passata dell'ombra di contatto: il riflesso è già fatto
        skip.length = 0;
        const R = api.reflectRange, cp = camera.position;
        if (api.stream) for (const b of api.stream.list) cellOf.set(b.g, b);
        for (const c of scene.children) {
            if (!c.visible || c === mesh || c === api.sky || c.isLight) continue;
            const b = cellOf.get(c);
            q.reflect = !!c.userData.reflect; q.isGroup = !!c.isGroup; q.cell = !!b;
            q.posLenSq = c.position.lengthSq(); q.dist = c.position.distanceTo(cp);
            q.cellDist = b ? b.sphere.center.distanceTo(cp) - b.sphere.radius : 0;
            if (hideInMirror(q, R)) { skip.push(c); c.visible = false; }
        }
        scene.traverse(o => { if (o.visible && (o.userData.noReflect || o.isSprite || o.isPoints)) { skip.push(o); o.visible = false; } });
        reflect.call(mesh, renderer, scene, camera);
        for (const o of skip) o.visible = true;
        u.reflectedVP.value.multiplyMatrices(mesh.camera.projectionMatrix, mesh.camera.matrixWorldInverse);
        u.inverseVP.value.copy(u.reflectedVP.value).invert();
    };
    let t = 0;
    const SNAP = 8;
    return Object.assign(api, {
        mesh,
        heightAt: (x, z) => waveHeight(x, z, t, u.wind.value),
        setLights(list) {
            list.slice(0, MAX_LIGHTS).forEach(({ position, color, power, radius = 0.16 }, i) => {
                u.lamps.value[i].set(position.x, position.y, position.z, radius);
                const c = new THREE.Color(color);
                u.lampPower.value[i].set(c.r, c.g, c.b).multiplyScalar(power);
            });
            u.lampCount.value = Math.min(list.length, MAX_LIGHTS);
        },
        // ogni fotogramma: il tempo, il meteo, i colori dell'ora, e il quadrato che segue la telecamera
        update(dt, S, camera) {
            t += dt; u.uTime.value = t;
            u.wind.value = Math.min(WIND_MAX, 0.25 + S.wind * 0.6 + S.storm * 0.4);
            u.rain.value = S.rain;
            u.foamCol.value.set('#e8ecef').multiplyScalar(0.12 + 0.88 * S.day);   // di notte la schiuma non brilla
            u.body.value.copy(S.water[0]).lerp(S.water[1], 0.35);
            u.shallowCol.value.copy(SAND).multiplyScalar(0.35 + 0.65 * S.day).lerp(S.water[1], 0.45);   // nel bassofondo si vede la sabbia
            u.sky.value.copy(S.fog).lerp(S.water[2], 0.3);
            const x = Math.round(camera.position.x / SNAP) * SNAP, z = Math.round(camera.position.z / SNAP) * SNAP;
            mesh.position.set(x, 0, z);
            u.centre.value.set(x, z, size / 2, 0);
        },
        dispose() { mesh.removeFromParent(); geometry.dispose(); u.spectrum.value.dispose(); mesh.dispose(); },
    });
}

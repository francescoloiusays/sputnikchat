// =====================================================================
//  LA NEBBIA BASSA SULL'ACQUA (Splendida e Ultra)
//  Banchi morbidi distesi sull'acqua invece dei vecchi sprite che si
//  giravano verso la telecamera. Ogni banco è un velo orizzontale con
//  un rumore che scorre piano; in Ultra i veli si impilano (fette di un
//  volume), altrove sono due. Svaniscono vicino alla telecamera e ai bordi.
//  Più fitti di notte e con la nebbia: opacità = base · S.mistI.
// =====================================================================
import * as THREE from 'three';

const VS = `
    varying vec3 vW; varying vec2 vUv;
    #include <fog_pars_vertex>
    void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }`;
const FS = `
    uniform float uTime, uOpacity, uSeed;
    uniform vec3 uColor;
    varying vec3 vW; varying vec2 vUv;
    #include <fog_pars_fragment>
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
    void main() {
        vec2 p = vW.xz * .045 + vec2(uSeed * 13.1, uSeed * 7.7);
        float d = fbm(p + uTime * vec2(.011, .006)) * .65 + fbm(p * 2.3 - uTime * vec2(.017, -.009)) * .35;
        float a = smoothstep(.38, .78, d);
        vec2 e = vUv * 2. - 1.;
        a *= 1. - smoothstep(.45, 1., length(e));                                // il banco non ha bordi
        a *= smoothstep(1.5, 9., distance(cameraPosition, vW));                  // da dentro non si vede il velo
        a *= .55 + .45 * smoothstep(0., 6., abs(cameraPosition.y - vW.y));       // di taglio si assottiglia
        gl_FragColor = vec4(uColor, a * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }`;

// count banchi in un anello attorno a (cx, cz); layers veli per banco (Ultra 5, altrove 2)
export function makeMistBanks({ cx = 0, cz = 0, rMin = 0, rMax = 60, count = 10, layers = 2, y = 0.25, height = 1.4, size = [18, 34], seed = 1, base = 0.32 } = {}) {
    let s = seed * 9301 + 49297;
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const group = new THREE.Group();
    group.name = 'nebbia bassa';
    const mats = [];
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
        const a = r() * Math.PI * 2, d = rMin + r() * (rMax - rMin), sz = size[0] + r() * (size[1] - size[0]);
        for (let k = 0; k < layers; k++) {
            const m = new THREE.ShaderMaterial({
                uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uOpacity: { value: 0 }, uSeed: { value: r() * 10 }, uColor: { value: new THREE.Color('#c8c4d4') } }]),
                vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
            });
            m.userData.base = base / Math.sqrt(layers);
            const mesh = new THREE.Mesh(geo, m);
            mesh.position.set(cx + Math.cos(a) * d, y + (layers > 1 ? k / (layers - 1) : 0.5) * height, cz + Math.sin(a) * d);
            mesh.scale.set(sz * (1.3 + r() * 0.6), 1, sz);
            mesh.rotation.y = r() * Math.PI;
            mesh.renderOrder = 2;
            mesh.frustumCulled = true;
            mesh.userData.noReflect = true;
            group.add(mesh);
            mats.push(m);
        }
    }
    return {
        group,
        // S: stato del cielo (S.mist colore, S.mistI intensità, S.day)
        update(t, S) {
            for (const m of mats) {
                m.uniforms.uTime.value = t;
                if (S) { m.uniforms.uColor.value.copy(S.mist); m.uniforms.uOpacity.value = m.userData.base * S.mistI * (1 + 0.6 * (1 - S.day)); }
            }
        },
        dispose() { geo.dispose(); for (const m of mats) m.dispose(); },
    };
}

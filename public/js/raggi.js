// =====================================================================
//  I RAGGI NELLA NEBBIA (Splendida e Ultra)
//  Raggi di sole (o di luna) che passano fra rami, tetti e pali, solo
//  quando c'è foschia o nebbia. Effetto in spazio schermo: dal pixel si
//  cammina verso il sole proiettato, raccogliendo il cielo luminoso che
//  si incontra; ciò che sta davanti (alberi, case) lo interrompe.
//  La «maschera» del cielo è la sua luminosità sopra una soglia: il
//  cielo vicino al sole è la cosa più chiara della scena.
// =====================================================================
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const RaysShader = {
    uniforms: {
        tDiffuse: { value: null }, sunUV: { value: new THREE.Vector2(0.5, 0.5) }, aspect: { value: 1 },
        intensity: { value: 0 }, threshold: { value: 0.75 }, cap: { value: 3 }, decay: { value: 0.97 }, density: { value: 0.95 },
        tint: { value: new THREE.Color('#fff0dc') },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 sunUV; uniform float aspect, intensity, threshold, cap, decay, density; uniform vec3 tint;
        varying vec2 vUv;
        const int N = 36;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
            vec4 base = texture2D(tDiffuse, vUv);
            if (intensity <= 0.0) { gl_FragColor = base; return; }
            vec2 stepUV = (vUv - sunUV) * density / float(N);
            vec2 uv = vUv - stepUV * hash(vUv * 731.0);   // rumore fermo: niente bande, niente sfarfallio
            float sum = 0.0, wsum = 0.0, w = 1.0;
            for (int i = 0; i < N; i++) {
                uv -= stepUV;
                if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
                    vec3 c = texture2D(tDiffuse, uv).rgb;
                    float e = max(dot(c, vec3(0.2126, 0.7152, 0.0722)) - threshold, 0.0);
                    sum += min(e, cap) * w;
                }
                wsum += w; w *= decay;
            }
            float rays = sum / max(wsum, 1e-4);
            vec2 d = (vUv - sunUV) * vec2(aspect, 1.0);
            float fall = 1.0 / (1.0 + dot(d, d) * 6.0);
            // sulle superfici scure in primo piano il velo si attenua: legno e pietra tengono il contrasto
            float lum = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
            float keep = mix(0.45, 1.0, smoothstep(0.05, 0.6, lum));
            gl_FragColor = vec4(base.rgb + tint * rays * fall * intensity * keep, base.a);
        }`,
};

export class Raggi {
    constructor(app) {
        this.app = app;
        this.pass = new ShaderPass(RaysShader);
        this.v = new THREE.Vector3();
    }
    // S: stato del cielo. Forza: sole basso e foschia; di notte la luna, poca
    update(S, camera) {
        const U = this.pass.uniforms, useSun = S.sunVis > 0.05;
        const dir = useSun ? S.sunDir : S.dirVec;
        camera.updateMatrixWorld();   // la telecamera di questo fotogramma, non di quello prima
        this.v.copy(dir).multiplyScalar(500).add(camera.position).project(camera);
        const front = this.v.z < 1 && camera.getWorldDirection(new THREE.Vector3()).dot(dir) > 0;
        const off = Math.max(Math.abs(this.v.x), Math.abs(this.v.y));
        const onScreen = 1 - Math.min(1, Math.max(0, (off - 1.0) / 0.6));   // si spegne quando il sole esce dall'inquadratura
        const haze = Math.max(0.2, Math.min(1, Math.max(0, (S.fogD - 0.0022) / 0.006))) * (1 - S.rain * 0.7);   // un filo di foschia c'è sempre, sulla laguna
        const low = 1 - Math.min(1, Math.max(0, (dir.y - 0.15) / 0.6));      // più forti col sole basso
        const k = useSun ? S.sunVis * (0.35 + 0.65 * low) : 0.25 * S.moonVis;
        U.intensity.value = front ? 8 * k * haze * onScreen : 0;
        U.sunUV.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5);
        U.aspect.value = camera.aspect;
        U.threshold.value = useSun ? 0.75 : 0.3;   // il cielo accanto al sole velato vale circa 1,1; attorno 0,6
        U.tint.value.set(useSun ? '#fff0dc' : '#c8c0ff');
        this.pass.enabled = U.intensity.value > 0.002;
    }
}

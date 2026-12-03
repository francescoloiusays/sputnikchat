// =====================================================================
//  LA NEBBIA D'ALTEZZA
//  La nebbia vera sta bassa: fitta sull'acqua e sulla riva, rada sul
//  castello. Si cambiano i pezzi di shader della nebbia di Three.js
//  (FogExp2), così vale per tutti i materiali senza toccarli uno a uno:
//  la densità lungo lo sguardo dipende dall'altezza di chi guarda e di
//  ciò che si guarda.
//  Va importato prima che i materiali vengano compilati (main.js).
// =====================================================================
import * as THREE from 'three';

export const FOG_HEIGHT = { base: 0.0, falloff: 12.0, sea: 1.7, min: 0.18 };

THREE.ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
    varying float vFogDepth;
    varying float vFogWorldY;
#endif`;
THREE.ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    // dal punto visto dalla telecamera al mondo (vale per tutti: materiali, sprite, shader nostri)
    vFogWorldY = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) ).y;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
    uniform vec3 fogColor;
    varying float vFogDepth;
    varying float vFogWorldY;
    #ifdef FOG_EXP2
        uniform float fogDensity;
    #else
        uniform float fogNear;
        uniform float fogFar;
    #endif
#endif`;
// la quantità di nebbia: l'esponenziale di FogExp2, pesata dalla media della densità d'altezza fra occhio e punto
THREE.ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
    #ifdef FOG_EXP2
        float hfY0 = cameraPosition.y - ${FOG_HEIGHT.base.toFixed(2)}, hfY1 = vFogWorldY - ${FOG_HEIGHT.base.toFixed(2)};
        float hfH = ${FOG_HEIGHT.falloff.toFixed(2)};
        float hfDy = hfY1 - hfY0;
        float hfE0 = exp( - max( hfY0, 0.0 ) / hfH ), hfE1 = exp( - max( hfY1, 0.0 ) / hfH );
        float hfAvg = abs( hfDy ) > 0.01 ? ( hfE0 - hfE1 ) / ( hfDy / hfH ) : hfE0;
        hfAvg = clamp( hfAvg * ${FOG_HEIGHT.sea.toFixed(2)}, ${FOG_HEIGHT.min.toFixed(2)}, 2.5 );
        float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * hfAvg );
    #else
        float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

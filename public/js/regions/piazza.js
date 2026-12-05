// =====================================================================
//  LA PIAZZA IN ALTA DEFINIZIONE (Leggera, Splendida, Ultra)
//  Il modello di Blender (tools/blender/piazza.py): muretti, obelisco,
//  bracieri, cornice dello specchio e i gusci delle due botteghe, più il
//  lastricato con le pozzanghere vive (lastricato.js) e le finestre con la
//  stanza dietro il vetro (finestre.js). Arriva con una dissolvenza di
//  mezzo secondo; solo alla fine il vecchio si spegne (e resta pronto:
//  torna intero quando la regione se ne va). I collider e i muri che
//  fermano la telecamera restano quelli di sempre.
//  Restano i pezzi vivi di prima: tabelloni della classifica, gemma,
//  fuochi e luci, vetro e alone dello specchio, insegne su canvas.
// =====================================================================
import * as THREE from 'three';
import { piazzaUrl, fadeIn } from '../shared/piazza.js';
import { texturesOf } from '../shared/molo.js';
import { suppress } from '../shared/hlod.js';
import { gltfLoader, assembleLods, RAIN } from './maschere.js';
import { makeLastricato } from '../lastricato.js';
import { interiorWindowMaterial, update as updateWindow } from '../finestre.js';
import { addSnowCover } from '../sky.js';
import { WORLD } from '../world.js';

const LOD_DIST = [0, 30, 75];
const FADE = 0.5;

// la neve sul tetto, sopra le maschere (i due onBeforeCompile si sommano)
function snowOn(m) {
    const masks = m.onBeforeCompile, key = m.customProgramCacheKey;
    addSnowCover(m);
    const snow = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { masks.call(m, s, r); snow.call(m, s, r); };
    m.customProgramCacheKey = () => key.call(m) + '+snow';
}

export async function buildPiazza(app, tier) {
    const url = piazzaUrl(tier, 'piazza');
    if (!url) return { group: null, dispose() {} };
    const W = app.world;
    const texLoader = new THREE.TextureLoader();
    const [gltf, ...atlases] = await Promise.all([
        gltfLoader().loadAsync(url),
        ...['forgia', 'sartoria'].map(s => texLoader.loadAsync(piazzaUrl(tier, s).replace(/\.glb$/, '_stanza.webp'))),
    ]);
    const atlas = { forgia: atlases[0], sartoria: atlases[1] };
    const { parts, others, disposables } = await assembleLods(app, gltf, url, LOD_DIST);
    disposables.push(...atlases);
    const node = Object.fromEntries(others.map(o => [o.name, o]));

    const group = new THREE.Group();
    group.name = 'Piazza HD';
    for (const n of ['muretti', 'obelisco', 'bracieri']) if (parts[n]) group.add(parts[n]);
    // la cornice dello specchio: locale, dove sta lo specchio
    const Mi = WORLD.MIRROR;
    if (parts.cornice_specchio) {
        parts.cornice_specchio.position.set(Mi.x, W.terrainAt(Mi.x, Mi.z), Mi.z);
        parts.cornice_specchio.rotation.y = -2.2;
        group.add(parts.cornice_specchio);
    }
    // i gusci delle botteghe: un gruppo per bottega, con la posa del vecchio S.grp
    const winMats = [], windows = [], shells = [], boards = [];
    for (const S of W.shops || []) {
        if (!parts[`${S.id}_guscio`]) continue;
        const g = new THREE.Group();
        g.name = `Guscio ${S.id}`;
        g.position.copy(S.grp.position); g.rotation.copy(S.grp.rotation);
        g.add(parts[`${S.id}_guscio`]);
        for (const i of [1, 2]) {
            const w = node[`${S.id}_finestra_${i}`];
            if (!w || !atlas[S.id]) continue;
            for (const mm of [].concat(w.material)) disposables.push(mm, ...texturesOf(mm));
            w.material = interiorWindowMaterial(atlas[S.id], { roomSize: [S.w, S.h, S.d], shop: S.id });
            w.visible = false;                          // si accendono a dissolvenza finita
            winMats.push(w.material); windows.push(w); disposables.push(w.material);
            g.add(w);
        }
        // l'insegna di sempre, appena davanti alla tavola nuova
        const a = node[`${S.id}_insegna`];
        if (a && S.board) { boards.push([S.board, S.board.position.z]); S.board.position.z = a.position.z; }
        group.add(g);
        // dentro la bottega il guscio resta: i suoi muri fanno da stanza finché non arriva l'interno nuovo
        const I = app.interiors?.list?.find(R => R.groups?.includes(S.grp));
        if (I) I.groups.push(g);
        shells.push([I, g]);
    }
    // i tabelloni nuovi stanno dove stanno i vecchi (con lbTex): restano quelli, i piani servono solo da misura
    // la neve sui tetti
    group.traverse(c => { if (c.isMesh) for (const mm of [].concat(c.material)) if (/^tetto/.test(mm.name) && !mm.userData.snow) { mm.userData.snow = true; snowOn(mm); } });
    // il lastricato con le pozzanghere
    const pave = makeLastricato(app, tier, { include: [group] });   // il gruppo sta all'origine: senza include il riflesso lo salterebbe
    group.add(pave.group);
    await pave.ready;                  // i ciottoli devono esserci prima che il vecchio disco si spenga

    // l'arrivo: mezzo secondo di dissolvenza, poi il vecchio si spegne
    // i programmi si compilano adesso, senza e con la dissolvenza: non nel fotogramma in cui il vecchio si spegne
    const R = app.renderer, cam = app.camera;
    if (R?.initTexture) for (const a of atlases) R.initTexture(a);   // gli atlanti delle finestre salgono ora sulla scheda video, non nel fotogramma del cambio
    for (const w of windows) w.visible = true;   // compile salta ciò che non è visibile: le finestre si compilano con gli altri
    try { if (R?.compileAsync && cam) await R.compileAsync(group, cam, app.scene); } catch (e) { /* si compilerà al primo disegno */ }
    const fading = [];
    group.traverse(c => {
        if (!c.isMesh || c === pave.mirror) return;
        for (const mm of [].concat(c.material)) if (!mm.isShaderMaterial && !fading.includes(mm)) fading.push(mm);
    });
    for (const mm of fading) { mm.userData.opacity0 = mm.opacity; mm.alphaHash = true; mm.opacity = 0; mm.needsUpdate = true; }
    try { if (R?.compileAsync && cam) await R.compileAsync(group, cam, app.scene); } catch (e) { /* idem */ }
    for (const w of windows) w.visible = false;  // si riaccendono a dissolvenza finita
    const O = W.piazzaOld || { lastricato: [], muretti: [], obelisco: [], bracieri: [], cornice: [], gusci: {}, finestre: {} };
    const old = [...O.lastricato, ...O.muretti, ...O.obelisco, ...O.bracieri, ...O.cornice, ...Object.values(O.gusci).flat(), ...Object.values(O.finestre).flat()].filter(Boolean);
    const hideOld = (on) => (app.stream ? app.stream.suppress(old, on) : suppress(old, on));
    let ft = 0, arrived = false;
    const fade = (dt) => {
        if (arrived) return;
        ft += Math.min(dt, 0.1);
        const k = fadeIn(ft, FADE);
        for (const mm of fading) mm.opacity = k * mm.userData.opacity0;
        if (ft < FADE) return;
        arrived = true;
        for (const mm of fading) { mm.alphaHash = false; mm.opacity = mm.userData.opacity0; mm.needsUpdate = true; }
        for (const w of windows) w.visible = true;
        hideOld(true);
        W.piazzaHD = true;             // ora le botteghe HD possono prendere il posto dei mobili vecchi
    };
    let t = 0;
    const tick = (dt) => {
        t += dt;
        fade(dt);
        RAIN.value = W.wet || 0;
        pave.update(dt);
        for (const m of winMats) updateWindow(m, W.torchK ?? 1, t, app.scene.fog?.color);
    };
    tick(0);
    W.animated.push(tick);

    return {
        group,
        dispose() {
            const i = W.animated.indexOf(tick); if (i >= 0) W.animated.splice(i, 1);
            W.piazzaHD = false;
            if (arrived) hideOld(false);
            for (const [b, z] of boards) b.position.z = z;
            for (const [I, g] of shells) if (I) { const k = I.groups.indexOf(g); if (k >= 0) I.groups.splice(k, 1); }
            pave.dispose();
            for (const d of new Set(disposables)) d?.dispose?.();
        },
    };
}

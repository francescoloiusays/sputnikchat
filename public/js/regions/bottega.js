// =====================================================================
//  GLI INTERNI DELLE BOTTEGHE IN ALTA DEFINIZIONE (Forgia, Sartoria)
//  Il modello di Blender (tools/blender/botteghe.py): pavimento, soffitto,
//  la pelle interna dei muri con le finestre e i mobili, con le maschere
//  e le stoffe vere (stoffa.js). Arriva a 25 m dalla porta; prende il posto
//  dei mobili vecchi solo quando il giocatore non è in quella bottega
//  (se ci entri prima che arrivi, trovi la stanza di sempre e il cambio
//  avviene quando esci). Restano quelli di prima: muri, tetto, porta,
//  insegna, finestre, la lampada, il fuoco della forgia con la sua luce
//  (il focolare nuovo ci mette sotto il letto di carbone), i collider.
// =====================================================================
import * as THREE from 'three';
import { piazzaUrl, DOORS, interiorSwapper, interiorShown } from '../shared/piazza.js';
import { suppress } from '../shared/hlod.js';
import { applyCloth } from '../stoffa.js';
import { gltfLoader, assembleLods } from './maschere.js';

const LOD_DIST = [0, 12, 30];

export async function buildBottega(app, tier, id) {
    const url = piazzaUrl(tier, id);
    const W = app.world;
    const S = W.shops?.find(s => s.id === id);
    if (!url || !S) return { group: null, dispose() {} };
    const gltf = await gltfLoader().loadAsync(url);
    const { parts, disposables } = await assembleLods(app, gltf, url, LOD_DIST);

    const group = new THREE.Group();
    group.name = `${S.title} HD`;
    group.position.copy(S.grp.position); group.rotation.copy(S.grp.rotation);
    for (const lod of Object.values(parts)) group.add(lod);
    applyCloth(group, tier);           // le stoffe in cache, condivise: non si liberano qui
    // i programmi si compilano ora (il gruppo dev'essere visibile per compile), non quando ti avvicini alla porta
    try { if (app.renderer?.compileAsync && app.camera) await app.renderer.compileAsync(group, app.camera, app.scene); } catch (e) { /* al primo disegno */ }
    group.visible = false;

    // dentro la bottega si vede solo ciò che sta nei gruppi del suo interno
    const I = app.interiors?.list?.find(R => R.groups?.includes(S.grp));
    if (I) I.groups.push(group);

    const old = W.shopOld?.[id] || [];
    const swap = interiorSwapper(id, old, (o, on) => (app.stream ? app.stream.suppress(o, on) : suppress(o, on)));
    const door = DOORS[id];
    // da fuori la stanza si vede solo dalla porta: niente ombre proiettate, che costano più della stanza
    const casters = [];
    group.traverse(c => { if (c.isMesh && c.castShadow) casters.push(c); });
    let shadows = true;
    const tick = () => {
        const inside = app.interior?.id ?? null;
        const p = app.player?.pos;
        const d = p ? Math.hypot(p.x - door.x, p.z - door.z) : Infinity;
        // il cambio aspetta la Piazza HD: finché i muri vecchi sono accesi la pelle nuova ci si sovrapporrebbe
        group.visible = swap.step(inside, !!W.piazzaHD) && interiorShown(inside, id, d);
        if (shadows !== (inside === id)) { shadows = inside === id; for (const c of casters) c.castShadow = shadows; }
    };
    tick();
    W.animated.push(tick);

    return {
        group,
        dispose() {
            const i = W.animated.indexOf(tick); if (i >= 0) W.animated.splice(i, 1);
            swap.restore();
            if (I) { const k = I.groups.indexOf(group); if (k >= 0) I.groups.splice(k, 1); }
            for (const d of new Set(disposables)) d?.dispose?.();
        },
    };
}

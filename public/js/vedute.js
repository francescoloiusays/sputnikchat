// =====================================================================
//  LE VEDUTE FISSE nel gioco: telecamera ferma, interfaccia nascosta,
//  e una misura onesta del costo di un fotogramma (window.__misura).
// =====================================================================
import * as THREE from 'three';
import { VEDUTE, vistaFromUrl } from './shared/vedute.js';

// rende n fotogrammi di fila aspettando la scheda video: millisecondi veri per fotogramma
export function measureFrame(app, n = 15) {
    const R = app.renderer, gl = R.getContext(), px = new Uint8Array(4);
    const draw = () => { if (app.composer) app.composer.render(); else R.render(app.scene, app.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    draw();
    // con gli effetti (composer) ogni passaggio azzera i conteggi: li sommiamo noi, per un fotogramma intero
    const auto = R.info.autoReset; R.info.autoReset = false; R.info.reset(); draw();
    const calls = R.info.render.calls, triangles = R.info.render.triangles; R.info.autoReset = auto;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) draw();
    const ms = (performance.now() - t0) / n;
    return { ms: +ms.toFixed(2), calls, triangles };
}
export function applyVeduta(app, id) {
    const V = VEDUTE[id];
    if (!V) return false;
    const pos = new THREE.Vector3(...V.pos), look = new THREE.Vector3(...V.look);
    // le vedute dentro una bottega: il giocatore entra davvero, così la stanza è trattata come nel gioco
    const inShop = (id, lz) => {
        const S = app.world.shops.find(s => s.id === id);
        app.player.pos.set(S.cfg.x + lz * Math.sin(S.cfg.ry), S.cfg.h, S.cfg.z + lz * Math.cos(S.cfg.ry));
    };
    if (app.interior) {
        // fuori dalla porta, altrimenti il gioco ci fa rientrare subito
        const S = app.world.shops.find(s => s.grp && app.interior.groups?.includes(s.grp));
        app.interiors.leave(true);
        if (S && app.player) inShop(S.id, S.d / 2 + 1.5);
    }
    if (V.inside && app.player && app.interiors) { inShop(V.inside, 1.2); app.interiors.update(); }
    // il proprio personaggio non entra nella foto
    app.camOverride = () => { app.camera.position.copy(pos); app.camera.lookAt(look); if (app.myChar?.root) app.myChar.root.visible = false; };
    // chi passa davanti all'obiettivo (viandanti, NPC) non entra nella foto; la stanza in cui si è entrati sì
    app.scene.onBeforeRender = () => {
        const keep = app.interior?.groups || [];
        for (const c of app.scene.children) if (c.isGroup && c !== app.sky && !keep.includes(c) && c.position.distanceTo(app.camera.position) < 3.5) c.visible = false;
    };
    document.body.classList.add('veduta');
    return true;
}
// all'avvio: se l'indirizzo chiede una veduta, la applica appena si entra nel mondo
export function watchVeduta(app) {
    const id = vistaFromUrl(location.search);
    window.__misura = (n) => measureFrame(app, n);
    window.__veduta = (v) => applyVeduta(app, v);
    if (!id) return;
    const iv = setInterval(() => { if (app.mode === 'world' && app.world) { clearInterval(iv); applyVeduta(app, id); } }, 500);
}

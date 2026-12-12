// =====================================================================
//  LIBRO V · LE DUE EPOCHE DELL'ISOLA (solo client)
//  La porta della cripta, nel Cimitero Sommerso, porta su Sirika: la
//  stessa isola tanto tempo fa. Dalla casetta del parco giochi si torna.
//  Il server cambia stanza (era:enter / era:leave) e manda room:state;
//  main.changeEra fa il bianco e, dietro il bianco, chiama arrive():
//  il giocatore esce dalla chiesa di Sirika (o dalla cripta di oggi).
//  Su Sirika, più in là dell'isola grande non si va (sirikaWall).
// =====================================================================
import { CRIPTA, CHIESA, sirikaWall } from './shared/sirika.js';
import { L4_END } from './shared/libro2.js';
import { h, toast } from './util.js';

// dove si arriva: fuori dalla porta della chiesa (la facciata guarda a sud) e davanti alla porta della cripta
export const USCITA_CHIESA = { x: CHIESA.x, z: CHIESA.z - 8.6, yaw: Math.PI };
export const USCITA_CRIPTA = { x: CRIPTA.x, z: CRIPTA.z - 1.4, yaw: Math.PI };

export class Epoca {
    constructor(app) {
        this.app = app;
        this.busy = false;
        this.target = null;
        this.msgT = 0;
        const st = () => app.me && !app.me.offline ? app.me.libro2 : null;
        // la porta della cripta: si apre solo a chi ha finito il Libro IV
        app.world.interactables.push({
            id: 'cripta', era: 'oggi', x: CRIPTA.x, z: CRIPTA.z, r: CRIPTA.r, label: 'Entra nella cripta',
            when: () => (st()?.ch ?? 0) >= L4_END,
            act: () => this.go('era:enter'),
        });
    }
    // era:enter (la cripta) o era:leave (la casetta del parco)
    async go(ev) {
        const app = this.app;
        if (this.busy || app.mode === 'duel') return;
        this.busy = true;
        this.target = ev === 'era:enter' ? USCITA_CHIESA : USCITA_CRIPTA;
        try {
            app.audio?.play?.('wood');
            const r = await app.net.request(ev, {});
            if (!r?.ok) { this.target = null; toast(h('div', {}, r?.msg || 'Non adesso')); return; }
            if (ev === 'era:enter' && r.first) app.onChiesa?.(r);   // la prima volta: la scena in chiesa (Libro V)
        } finally {
            this.busy = false;
        }
    }
    // dietro il bianco: il giocatore passa dall'altra parte
    arrive(fallback) {
        // senza una porta (riaggancio alla rete): l'uscita della chiesa su Sirika, quella della cripta sull'isola di oggi
        const T = this.target || (fallback === 'sirika' ? USCITA_CHIESA : fallback ? USCITA_CRIPTA : null), app = this.app, P = app.player;
        if (!T || !P) return;
        this.target = null;
        P.pos.set(T.x, app.world.groundAt(T.x, T.z) + 0.05, T.z);
        P.vel?.set(0, 0, 0);
        P.yaw = T.yaw;
        if (app.cam) app.cam.yaw = T.yaw - Math.PI;
        app.net.socket?.emit?.('mv', [P.pos.x, P.pos.y, P.pos.z, P.yaw, 0]);
    }
    // ogni fotogramma: su Sirika, oltre il muro di nebbia si torna indietro (il messaggio al massimo ogni 5 s)
    update() {
        const app = this.app, P = app.player;
        if (!P || app.world.era !== 'sirika' || app.mode === 'cutscene') return;
        const w = sirikaWall(P.pos.x, P.pos.z);
        if (!w) return;
        P.pos.x = w.x; P.pos.z = w.z;
        P.vel?.set(0, P.vel.y, 0);
        const now = performance.now();
        if (now - this.msgT > 5000) { this.msgT = now; toast(h('div', {}, w.msg)); }
    }
}

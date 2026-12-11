// =====================================================================
//  LIBRO V · LA CHIESA COM'ERA
//  La prima volta su Sirika: la chiesa piena, la domenica, le luci
//  calde. Tu hai sei anni e stai seduto accanto alla signora; lei ti
//  sistema il colletto, ti dà una caramella, vi guardate e sorridete.
//  Poi la porta si apre sul sole. Lei si vede di spalle, di profilo, in
//  controluce: il suo nome non lo dice. Si salta, e si rivede dal libro.
//  Sul modello di Prologue (prologue.js): update(dt), skip(), finish().
// =====================================================================
import * as THREE from 'three';
import { Character } from './character.js';
import { NPCS } from './shared/lore.js';
import { CHIESA_SUBS, CHIESA_LEN } from './shared/sirika.js';
import { CHIESA_INT } from './sirika/chiesa.js';
import { USCITA_CHIESA } from './epoca.js';
import { h } from './util.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// i fedeli della domenica: gente di Sirika, vestita bene
const SKIN = ['#f3d2b3', '#e8c9a8', '#d9a77c', '#b47a52', '#8a5a3a'];
const HAIR = ['#2a1a10', '#5a3a2a', '#8a6a3a', '#b0aaa0', '#d8d4cc'];
const SUNDAY = ['#2f3d52', '#5a4a3a', '#f2efe6', '#3a5a8a', '#6a3a4a', '#e8e0d0'];
function fedele(r) {
    const f = r() < 0.55, pick = (a) => a[Math.floor(r() * a.length)];
    return {
        ...(f ? { sex: 'f' } : {}), species: 'umano', build: pick(['snello', 'medio', 'robusto']), height: 0.9 + r() * 0.15,
        skin: pick(SKIN), eyes: 'tondi', eyeColor: '#4a3020', mouth: 'neutro', hair: f ? pick(['lunghi', 'codino']) : pick(['corti', 'calvo']),
        hairColor: pick(HAIR), beard: 'nessuna', topStyle: f ? 'veste' : 'giacca', top: pick(SUNDAY), bottom: pick(SUNDAY), shoes: '#3a2a1e',
    };
}

// dove siete seduti: la panca a sinistra, seconda fila; tu verso il corridoio, lei accanto
const PEW = { lx: -2.35, lz: 1.95 };
const SEAT = 0.51;   // il piano della seduta (sirika/chiesa.js: asse a 0,45, spessa 0,06)
// seduti davvero sulla panca: la posa 'sit' abbassa il corpo di una quantità fissa, ma grandi e bambini hanno gambe diverse
function sitOn(ch, y0) {
    for (let i = 0; i < 40; i++) ch.update(0.1, { st: 'sit', speed: 0 });
    ch.root.updateMatrixWorld(true);
    const hip = ch.legs[0].hip.getWorldPosition(new THREE.Vector3()).y;
    ch.root.position.y += y0 + SEAT + 0.05 - hip;
}
const KID_X = -1.15, NONNA_X = -1.7;

export class ChiesaScena {
    // replay: rivista dal libro (niente cambi allo stato)
    constructor(app, { replay = false, onEnd } = {}) {
        this.app = app; this.replay = replay; this.onEnd = onEnd;
        this.t = 0; this.sub = -1; this.done = false;
        const C = CHIESA_INT, S = app.scene;
        this.C = C;
        this.y0 = C.y ?? app.world.groundAt(C.x, C.z);
        this.g = new THREE.Group(); S.add(this.g);
        // un punto della chiesa (coordinate della stanza) nel mondo
        const W = (lx, ly, lz, v = new THREE.Vector3()) => { const [x, z] = C.world ? C.world(lx, lz) : [C.x - lx, C.z - lz]; return v.set(x, this.y0 + ly, z); };
        this.W = W;
        const face = C.ry + Math.PI;   // verso l'altare
        this.face = face;
        // tu, a sei anni; e lei
        this.kid = new Character(app.me?.appearance || app.local?.appearance || {}, { kid: 6 }, {});
        const N = NPCS.nonna;
        this.nonna = new Character(N.app, N.look || {}, {});
        for (const [ch, lx] of [[this.kid, KID_X], [this.nonna, NONNA_X]]) {
            W(lx, 0, PEW.lz, ch.root.position); ch.root.rotation.y = face; this.g.add(ch.root);
            sitOn(ch, this.y0);
        }
        // il braccio di ciascuno che sta dalla parte dell'altro (la caramella passa fra queste due mani)
        this.g.updateMatrixWorld(true);
        const near = (ch, to) => { const a = new THREE.Vector3(), b = new THREE.Vector3(); ch.arms.L.sh.getWorldPosition(a); ch.arms.R.sh.getWorldPosition(b); return a.distanceTo(to) < b.distanceTo(to) ? 'L' : 'R'; };
        this.nArm = near(this.nonna, this.kid.root.position); this.kArm = near(this.kid, this.nonna.root.position);
        // la chiesa piena (su Telefono un po' meno)
        const r = rng(1931), few = !app.world.alta;
        this.folla = [];
        for (const P of C.pews || []) for (const dx of [-0.95, 0, 0.95]) {
            if (P.lx === PEW.lx && P.lz === PEW.lz) continue;   // la vostra panca è vostra
            if (r() < (few ? 0.55 : 0.3)) continue;
            const ch = new Character(fedele(r), {}, {});
            W(P.lx + dx + (r() - 0.5) * 0.2, 0, P.lz, ch.root.position); ch.root.rotation.y = face + (r() - 0.5) * 0.15;
            this.g.add(ch.root); sitOn(ch, this.y0);
            ch.t = r() * 10;
            this.folla.push(ch);
        }
        // la caramella: carta a righe, passa dalla sua mano alla tua
        this.candy = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshStandardMaterial({ color: '#e84a5a', roughness: 0.35, emissive: '#5a1010', emissiveIntensity: 0.3 }));
        this.candy.scale.set(1.6, 1, 1); this.candy.visible = false; this.g.add(this.candy);
        // la luce della porta, alla fine
        this.sun = new THREE.PointLight('#fff2d8', 0, 22, 1.2); W(0, 2.2, C.d / 2 - 0.5, this.sun.position); this.g.add(this.sun);
        // le luci calde della domenica: le candele dell'altare e una lampada sopra le panche
        this.warm = [new THREE.PointLight('#ffb064', 5, 14, 1.4), new THREE.PointLight('#ffc888', 3.5, 10, 1.4)];
        W(0, 2.0, (C.altarZ ?? -C.d / 2 + 2) + 0.6, this.warm[0].position); W(-1.4, 2.6, PEW.lz - 0.4, this.warm[1].position);
        for (const l of this.warm) this.g.add(l);
        // il tuo personaggio aspetta fuori, davanti alla porta; durante la scena non si vede
        if (app.myChar) app.myChar.root.visible = false;
        // di giorno: la scena è una domenica mattina (poi l'isola torna alla sua ora)
        this.prevHour = app.env.debugHour;
        app.env.debugHour = 10.5;
        this.cam = new THREE.Vector3(); this.look = new THREE.Vector3();
        this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
        this.ui();
        app.audio?.play?.('open');
    }

    ui() {
        const skip = h('button', { class: 'cs-skip', onclick: () => this.skip() }, 'Salta ▸▸');
        this.subEl = h('div', { class: 'cs-sub' }, h('b', {}), h('span', {}));
        this.black = h('div', { class: 'cs-black on' }, h('p', {}));
        this.white = h('div', { class: 'cs-black', style: 'background:#fffaf0;transition:none' });
        this.el = h('div', { id: 'cutscene' }, h('div', { class: 'cs-bar top' }), h('div', { class: 'cs-bar bottom' }), this.black, this.white, this.subEl, skip);
        document.body.append(this.el);
        this.keyH = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); this.skip(); } };
        addEventListener('keydown', this.keyH);
    }
    say(i) {
        const [, , who, text] = CHIESA_SUBS[i];
        this.subEl.querySelector('b').textContent = who === 'nonna' ? 'La signora' : '';
        const span = this.subEl.querySelector('span');
        span.textContent = '';
        this.subEl.classList.add('on');
        this.typing = { span, text, k: 0 };
        if (who) this.app.audio?.voice?.(who, text);
    }
    type(dt) {
        const T = this.typing;
        if (!T || T.k >= T.text.length) return;
        T.k = Math.min(T.text.length, T.k + dt * 30);
        T.span.textContent = T.text.slice(0, Math.floor(T.k));
    }

    // --- LE INQUADRATURE (coordinate della chiesa: x verso destra di chi entra, z verso la porta) ---
    shot(t) {
        const W = this.W, C = this.cam, L = this.look, mid = (KID_X + NONNA_X) / 2;
        if (t < 14) {                       // 1-2: dal fondo, la chiesa piena; poi giù per il corridoio
            const k = ease(clamp01((t - 5) / 9));
            W(0.15, 3.0 - k * 0.9, 6.0 - k * 2.2, C); W(mid * k, 1.3 - k * 0.4, -3 + k * 4.5, L);
        } else if (t < 20) {                // 3: stretto e basso, dal davanti: le tue gambe che dondolano; lei tagliata sopra le spalle
            const k = (t - 14) / 6;
            W(KID_X + 0.6 - k * 0.08, 0.95, PEW.lz - 1.15, C); W(KID_X - 0.18, 0.62, PEW.lz, L);
        } else if (t < 33) {                // 4: il colletto, dallo spazio fra le panche, dal lato del muro: lei di profilo, tu oltre di lei
            const k = (t - 20) / 13;
            W(-2.8 + k * 0.1, 1.35, PEW.lz - 1.05, C); W(mid, 1.02, PEW.lz, L);
        } else if (t < 46) {                // 5: le mani, da vicino: la caramella passa dalla sua alla tua (le facce restano fuori)
            const k = (t - 33) / 13;
            W(mid + 0.25 - k * 0.1, 1.12, PEW.lz - 1.2, C); W(mid, 0.82, PEW.lz - 0.1, L);
        } else if (t < 55) {                // 6: di spalle, in controluce verso le vetrate: vi guardate
            const k = (t - 46) / 9;
            W(mid, 1.45, PEW.lz + 1.7 - k * 0.3, C); W(mid, 1.3, PEW.lz - 4, L);
        } else {                            // 7: la porta, il sole
            const k = ease(clamp01((t - 55) / 9));
            W(0.25, 1.65 + k * 0.15, PEW.lz - 0.8 + k * 0.6, C); W(0, 1.6, this.C.d / 2 + 4, L);   // dal corridoio, dritti sulla porta
        }
    }

    update(dt) {
        if (this.done) return;
        const app = this.app;
        this.t += dt;
        const t = this.t;
        // all'inizio il nero, con la frase del ricordo
        this.black.classList.toggle('on', t < 5);
        this.black.querySelector('p').textContent = t > 0.6 && t < 5 ? 'Tanto tempo fa.'.slice(0, Math.floor((t - 0.6) * 12)) : '';
        // lei: si gira verso di te per il colletto (21-30) e per la caramella (34-38), e alla fine (47-54)
        const turnN = (t > 20.5 && t < 31) || (t > 33.5 && t < 39) || (t > 47 && t < 54) ? 1 : 0;
        const turnK = t > 47 && t < 54 ? 1 : (t > 14 && t < 19 ? 0.35 : 0);   // tu ti giri a guardarla (e ti guardi intorno)
        this.nT = (this.nT || 0) + (turnN - (this.nT || 0)) * Math.min(1, dt * 3);
        this.kT = (this.kT || 0) + (turnK - (this.kT || 0)) * Math.min(1, dt * 3);
        this.nonna.root.rotation.y = this.face - this.nT * 0.75;
        this.kid.root.rotation.y = this.face + this.kT * 0.7;
        this.nonna.update(dt, { st: 'sit', speed: 0 });
        this.kid.update(dt, { st: 'sit', speed: 0 });
        // tu dondoli le gambe finché lei non te lo dice (e un po' dopo)
        const swing = clamp01(Math.min(t - 9, 20.5 - t));
        if (swing > 0) this.kid.legs.forEach((L, i) => { L.knee.rotation.x += Math.sin(t * 5.5 + i * Math.PI) * 0.4 * swing; });
        // le sue mani: il colletto con due mani, poi la caramella con quella dalla tua parte (e tu allunghi la tua)
        const collar = clamp01(Math.min(t - 21.5, 29 - t) / 0.6), give = clamp01(Math.min(t - 34.2, 37.8 - t) / 0.5);
        const A = this.nonna.arms;
        if (collar > 0) for (const [arm, s] of [[A.R, 1], [A.L, -1]]) {
            const fuss = Math.sin(t * 6 + s) * 0.06;
            arm.sh.rotation.x += (-0.8 + fuss - arm.sh.rotation.x) * collar;
            arm.sh.rotation.z += (-s * 0.32 - arm.sh.rotation.z) * collar;
            arm.el.rotation.x += (-1.25 - arm.el.rotation.x) * collar;
        }
        if (give > 0) {
            const G = A[this.nArm], sz = this.nArm === 'R' ? -1 : 1;
            G.sh.rotation.x += (-0.75 - G.sh.rotation.x) * give; G.sh.rotation.z += (sz * 0.3 - G.sh.rotation.z) * give; G.el.rotation.x += (-0.45 - G.el.rotation.x) * give;
            const K = this.kid.arms[this.kArm], take = clamp01(Math.min(t - 35, 39 - t) / 0.5);
            K.sh.rotation.x += (-0.7 - K.sh.rotation.x) * take; K.el.rotation.x += (-0.5 - K.el.rotation.x) * take;
        }
        for (const ch of this.folla) ch.update(dt, { st: 'sit', speed: 0 });
        // la caramella: dalla sua mano alla tua
        const c = this.candy;
        c.visible = t > 34.6 && t < 44;
        if (c.visible) {
            const k = ease(clamp01((t - 35.4) / 1.6));
            this.nonna.arms[this.nArm].hand.getWorldPosition(this._a); this.kid.arms[this.kArm].hand.getWorldPosition(this._b);
            this._a.y -= 0.05; this._b.y -= 0.04;
            c.position.lerpVectors(this._a, this._b, k);
            c.position.y += Math.sin(k * Math.PI) * 0.06;
            c.rotation.y = t * 2;
        }
        // la porta si apre sul sole: la luce entra, poi il bianco
        this.sun.intensity = clamp01((t - 55) / 4) * 18;
        this.white.style.opacity = String(clamp01((t - 59.5) / 3.5));
        // sottotitoli
        const i = CHIESA_SUBS.findIndex(([a, b]) => t >= a && t < b);
        if (i !== this.sub) { this.sub = i; if (i >= 0) this.say(i); else this.subEl.classList.remove('on'); }
        this.type(dt);
        this.shot(t);
        const cam = app.camera;
        cam.position.copy(this.cam);
        cam.lookAt(this.look);
        if (t >= CHIESA_LEN) this.finish();
    }
    skip() { this.finish(); }
    finish() {
        if (this.done) return;
        this.done = true;
        const app = this.app;
        app.env.debugHour = this.prevHour ?? null;
        removeEventListener('keydown', this.keyH);
        // dal bianco della porta al sole di fuori: il bianco si scioglie, non si taglia
        if (+this.white.style.opacity > 0.3) {
            const v = document.body.appendChild(h('div', { style: 'position:fixed;inset:0;background:#fffaf0;z-index:290;pointer-events:none;transition:opacity 1s ease' }));
            setTimeout(() => { v.style.opacity = '0'; }, 40);
            setTimeout(() => v.remove(), 1200);
        }
        this.el.remove();
        for (const ch of [this.kid, this.nonna, ...this.folla]) ch.dispose?.();
        for (const l of this.warm) l.dispose?.();
        this.sun.dispose?.();
        this.candy.geometry.dispose(); this.candy.material.dispose();
        app.scene.remove(this.g);
        // fuori, davanti alla porta della chiesa, al sole
        const P = app.player?.pos;
        if (P && app.world.era === 'sirika') {
            P.set(USCITA_CHIESA.x, app.world.groundAt(USCITA_CHIESA.x, USCITA_CHIESA.z) + 0.02, USCITA_CHIESA.z);
            app.player.yaw = USCITA_CHIESA.yaw; app.cam.yaw = USCITA_CHIESA.yaw - Math.PI; app.cam.pitch = 0.22;
        }
        if (app.myChar) { app.myChar.root.visible = true; if (P) app.myChar.root.position.copy(P); }
        this.onEnd?.();
    }
}

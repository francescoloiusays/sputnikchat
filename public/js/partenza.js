// =====================================================================
//  LIBRO V · LA PARTENZA
//  Il prologo al contrario. Tu, grande, col tuo aspetto e la tua roba,
//  in barca col Traghettatore; sul molo Nonna Lux e il bambino che eri,
//  mano nella mano, e accanto tutti quelli che hai incontrato. La barca
//  va verso sud, nella nebbia; Sirika resta nella luce.
//  Le tre scelte (finaleOf) cambiano tre pezzi: che cosa fa il bambino,
//  che cosa hai in mano, le ultime parole di Lux.
//  Dopo: «Fine del Libro V», la dedica e la domanda (libro2-ui.js).
// =====================================================================
import * as THREE from 'three';
import { Character } from './character.js';
import { NPCS } from './shared/lore.js';
import { PARTENZA_SUBS, PARTENZA_LEN, partenzaLine } from './shared/sirika.js';
import { MOLO_DECK } from './shared/molo.js';
import { buildBoat } from './prologue.js';
import { glowTexture } from './world.js';
import { h } from './util.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
const LANE_X = -2.75, END_Z = 97.4, NEAR_Z = 112, FAR_Z = 190;   // le corsie del prologo, percorse al contrario
const ROW_AT = 14;                                                // il Traghettatore comincia a remare
const D = MOLO_DECK;
const LUX = { x: -0.75, z: 95.0 }, KID = { x: -0.75, z: 95.55 }, END = { x: -0.55, z: D.z1 - 0.6 };
const NAMES = { nonna: 'Nonna Lux', traghettatore: 'Il Traghettatore' };

export class Partenza {
    // replay: rivista dal libro (si torna dov'eri); finale: { bimbo, mano, parole } da finaleOf; met: gli id per il molo
    constructor(app, { replay = false, finale, met = [], onEnd } = {}) {
        this.app = app; this.replay = replay; this.f = finale || { bimbo: 0, mano: 0, parole: 0 }; this.onEnd = onEnd;
        this.t = 0; this.sub = -1; this.done = false;
        this.back = { pos: app.player.pos.clone(), yaw: app.player.yaw };
        const S = app.scene, glowTex = glowTexture();
        this.g = new THREE.Group(); S.add(this.g);
        const y = D.y;
        // la barca, accostata in fondo al molo, con la prua già verso sud
        const B = this.B = buildBoat(glowTex);
        B.boat.position.set(LANE_X, 0.05, END_Z); B.boat.rotation.y = Math.PI;
        this.g.add(B.boat);
        const T = NPCS.traghettatore;
        this.ferry = new Character(T.app, T.look || {}, {});
        this.ferry.root.position.set(0.05, 0.2, 1.25); this.ferry.root.rotation.y = Math.PI;
        B.boat.add(this.ferry.root);
        // tu, grande, seduto a prua, girato verso l'isola: col tuo aspetto e la tua roba
        const me = app.me;
        this.guest = new Character(me?.appearance || {}, app.look?.() || {}, {});
        this.guest.root.position.set(0, 0.24, -0.9); this.guest.root.rotation.y = 0;
        B.boat.add(this.guest.root);
        // che cosa hai in mano: il biglietto dello spettacolo o il pallone di Nico (nella sinistra: la destra ha l'arma)
        this.item = this.f.mano
            ? new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.55 }))
            : new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.06), new THREE.MeshStandardMaterial({ color: '#f4e7c4', roughness: 0.8, emissive: '#3a2a10', emissiveIntensity: 0.15 }));
        if (this.f.mano) this.item.position.set(0.06, -0.1, 0.1); else { this.item.position.set(0.02, -0.06, 0.05); this.item.rotation.set(0.3, 0.4, 0.1); }
        this.guest.arms.L.hand.add(this.item);
        // sul molo: Lux e il bambino che eri, mano nella mano
        const N = NPCS.nonna;
        this.lux = new Character(N.app, N.look || {}, {});
        this.kid = new Character(me?.appearance || {}, { kid: 6 }, {});
        this.lux.root.position.set(LUX.x, y, LUX.z); this.kid.root.position.set(KID.x, y, KID.z);
        this.g.add(this.lux.root, this.kid.root);
        // e tutti quelli che hai incontrato, in fila sul molo (il Traghettatore no: è in barca)
        this.folla = met.filter(id => NPCS[id] && id !== 'traghettatore').slice(0, 16).map((id, i) => {
            const P = NPCS[id], ch = new Character(P.app, P.look || {}, {});
            const row = Math.floor(i / 3), col = i % 3;
            ch.root.position.set(-0.85 + col * 0.8 + (row % 2) * 0.3, y, LUX.z - 1.4 - row * 1.15);
            ch.t = i * 1.7;
            this.g.add(ch.root);
            return ch;
        });
        // il tuo personaggio aspetta: durante la scena non si vede; il Traghettatore del molo nemmeno (è qui)
        if (app.myChar) app.myChar.root.visible = false;
        this.npcFerry = app.npcs?.list.find(n => n.id === 'traghettatore')?.ch.root;
        if (this.npcFerry) { this.ferryWasVisible = this.npcFerry.visible; this.npcFerry.visible = false; }
        // un pomeriggio di sole: Sirika nella luce (poi l'isola torna alla sua ora)
        this.prevHour = app.env.debugHour; this.prevWeather = app.env.debugWeather;
        app.env.debugHour = 17.2; app.env.debugWeather = 'sereno';
        this.cam = new THREE.Vector3(); this.look = new THREE.Vector3();
        this._v = new THREE.Vector3();
        this.ui();
        app.audio?.play?.('open');
    }

    ui() {
        const skip = h('button', { class: 'cs-skip', onclick: () => this.skip() }, 'Salta ▸▸');
        this.subEl = h('div', { class: 'cs-sub' }, h('b', {}), h('span', {}));
        this.black = h('div', { class: 'cs-black on' }, h('p', {}));
        this.el = h('div', { id: 'cutscene' }, h('div', { class: 'cs-bar top' }), h('div', { class: 'cs-bar bottom' }), this.black, this.subEl, skip);
        document.body.append(this.el);
        this.keyH = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); this.skip(); } };
        addEventListener('keydown', this.keyH);
    }
    say(i) {
        const [, , who, key] = PARTENZA_SUBS[i], text = partenzaLine(key, this.f);
        this.subEl.querySelector('b').textContent = NAMES[who] || '';
        const span = this.subEl.querySelector('span');
        span.textContent = '';
        this.subEl.classList.add('on');
        this.typing = { span, text, k: 0 };
        if (who) this.app.audio?.voice?.(who === 'nonna' ? 'lux' : who, text);
    }
    type(dt) {
        const T = this.typing;
        if (!T || T.k >= T.text.length) return;
        T.k = Math.min(T.text.length, T.k + dt * 32);
        T.span.textContent = T.text.slice(0, Math.floor(T.k));
    }
    // dove sta la barca al tempo t: ferma, poi si stacca piano, poi va al largo
    boatZ(t) {
        if (t < ROW_AT) return END_Z;
        const a = t - ROW_AT;
        return a < 14 ? END_Z + (NEAR_Z - END_Z) * (a / 14) ** 2 : NEAR_Z + (FAR_Z - NEAR_Z) * ((a - 14) / (PARTENZA_LEN - ROW_AT - 14)) * 1.15;
    }

    // --- LE INQUADRATURE ---
    shot(t) {
        const C = this.cam, L = this.look, bp = this.B.boat.position, y = D.y;
        if (t < 8) {                        // 1: dal mare, il molo pieno e la barca accostata
            const k = ease(clamp01(t / 8));
            C.set(LANE_X - 8 + k * 2, 2.4 - k * 0.4, 106 - k * 2); L.set(-0.4, y + 1.1, 93);
        } else if (t < 14) {                // 2: tu, in barca, con quello che hai in mano
            const k = (t - 8) / 6;
            C.set(bp.x + 1.7 - k * 0.2, 1.6, bp.z - 0.5); L.set(bp.x, 1.0, bp.z + 0.9);
        } else if (t < 20) {                // 3: il Traghettatore rema
            C.set(bp.x + 2.6, 1.9, bp.z - 2.2); L.set(bp.x, 1.5, bp.z - 1.2);
        } else if (t < 26.5) {              // 4: il molo visto dalla barca, sopra la tua spalla
            C.set(bp.x - 0.75, 2.15, bp.z + 2.3); L.set(-0.4, y + 0.9, 92.5);
        } else if (t < 33.5) {              // 5: il bambino che eri
            const kp = this.kid.root.position;
            C.set(1.1, y + 1.2, D.z1 + 0.8); L.set(kp.x, y + 0.7, kp.z);
        } else if (t < 40.5) {              // 6: Lux, dal bordo del molo
            C.set(-2.0, y + 1.25, LUX.z + 1.6); L.set(LUX.x, y + 1.4, LUX.z);
        } else if (t < 52) {                // 7: da dietro di loro, la barca che va
            const k = (t - 40.5) / 11.5;
            C.set(0.9, y + 3.4 + k * 0.8, LUX.z - 9); L.set(bp.x * 0.5, 0.8, bp.z);
        } else {                            // 8: dalla barca, Sirika nella luce che si allontana
            const k = (t - 52) / 8;
            C.set(bp.x + 3, 2.4 + k * 1.5, bp.z + 6); L.set(0, 4, 60);
        }
    }

    update(dt) {
        if (this.done) return;
        const app = this.app, B = this.B, boat = B.boat, y = D.y;
        this.t += dt;
        const t = this.t;
        this.black.classList.toggle('on', t < 1 || t > PARTENZA_LEN - 1.4);
        // la barca
        boat.position.set(LANE_X - clamp01((t - ROW_AT) / 20) * 1.5, 0.05 + Math.sin(t * 1.3) * 0.05, this.boatZ(t));
        boat.rotation.set(Math.sin(t * 0.9) * 0.03, Math.PI, Math.sin(t * 1.1) * 0.04);
        const rowing = t >= ROW_AT;
        const s = Math.sin(t * 1.5);
        B.oarPivot.rotation.y = rowing ? s * 0.45 : 0.1;
        B.arm.rotation.x = rowing ? 0.45 + Math.cos(t * 1.5) * 0.12 : 0.6;
        B.light.intensity = 9 + Math.sin(t * 7) + Math.random();
        this.ferry.t = t;
        this.ferry.update(dt, { st: rowing ? 'row' : 'idle', speed: 0 });
        this.guest.update(dt, { st: 'sit', speed: 0 });
        // quello che hai in mano: tutte e due le mani in grembo
        for (const [arm, sz] of [[this.guest.arms.L, 0.25], [this.guest.arms.R, -0.25]]) { arm.sh.rotation.x = -0.55; arm.sh.rotation.z = sz; arm.el.rotation.x = -1.05; }
        // sul molo: guardano la barca; il bambino saluta, o corre fino in fondo
        const bp = boat.position, kp = this.kid.root.position;
        const faceBoat = (ch) => { const r = Math.atan2(bp.x - ch.root.position.x, bp.z - ch.root.position.z); ch.root.rotation.y += (((r - ch.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 2.5); };
        faceBoat(this.lux);
        let kidSt = 'idle', kidSpeed = 0, wave = null;
        if (this.f.bimbo && t > 27) {
            const k = clamp01((t - 27) / 3.2);
            if (k < 1) { kidSt = 'run'; kidSpeed = 3.2; this.kid.root.rotation.y = Math.atan2(END.x - KID.x, END.z - KID.z); }
            kp.set(KID.x + (END.x - KID.x) * k, y, KID.z + (END.z - KID.z) * k);
            if (k >= 1) { faceBoat(this.kid); wave = { name: 'saluta', p: ((t - 30.2) * 0.9) % 1 }; }
        } else {
            faceBoat(this.kid);
            if (t > 26.5) wave = { name: 'saluta', p: ((t - 26.5) * 0.7) % 1 };
        }
        this.kid.update(dt, { st: kidSt, speed: kidSpeed, action: wave });
        this.lux.update(dt, { st: 'idle', speed: 0 });
        // mano nella mano, finché il bambino sta accanto a lei (il braccio verso l'altro, un po' fuori)
        if (!this.f.bimbo || t < 27) {
            const near = (ch, to) => { const a = ch.arms.L.sh.getWorldPosition(this._v).distanceTo(to); const b = ch.arms.R.sh.getWorldPosition(this._v).distanceTo(to); return a < b ? ['L', 1] : ['R', -1]; };
            const [la, ls] = near(this.lux, kp), [ka, ks] = near(this.kid, this.lux.root.position);
            this.lux.arms[la].sh.rotation.z = ls * 0.32; this.lux.arms[la].el.rotation.x = -0.15;
            if (!wave || ka !== 'R') { this.kid.arms[ka].sh.rotation.z = ks * 0.5; }
        }
        for (const ch of this.folla) { faceBoat(ch); ch.update(dt, { st: 'idle', speed: 0, action: t > 22 && t < 50 ? { name: 'saluta', p: ((t + ch.t) * 0.6) % 1 } : null }); }
        // la nebbia: Sirika nella luce, poi la barca ci entra
        app.cutFog = t < 41 ? null : 0.004 + ease(clamp01((t - 41) / 17)) * 0.02;
        // sottotitoli
        const i = PARTENZA_SUBS.findIndex(([a, b]) => t >= a && t < b);
        if (i !== this.sub) { this.sub = i; if (i >= 0) this.say(i); else this.subEl.classList.remove('on'); }
        this.type(dt);
        this.shot(t);
        app.camera.position.copy(this.cam);
        app.camera.lookAt(this.look);
        if (t >= PARTENZA_LEN) this.finish();
    }
    skip() { this.finish(); }
    finish() {
        if (this.done) return;
        this.done = true;
        const app = this.app;
        app.env.debugHour = this.prevHour ?? null; app.env.debugWeather = this.prevWeather ?? null;
        app.cutFog = null;
        removeEventListener('keydown', this.keyH);
        this.el.remove();
        for (const ch of [this.ferry, this.guest, this.lux, this.kid, ...this.folla]) ch.dispose?.();
        this.item.geometry.dispose(); this.item.material.dispose();
        // la barca è nostra (buildBoat la fa nuova, anche le texture): via tutto, tranne i personaggi già liberati
        this.B.boat.traverse(o => { if (o.isMesh || o.isSprite) { if (!o.isSprite) o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
        app.scene.remove(this.g);
        if (this.npcFerry) this.npcFerry.visible = this.ferryWasVisible;
        // rivista dal libro: si torna dov'eri; la prima volta: ci si sveglia sul molo, verso l'isola
        const P = app.player.pos;
        if (this.replay) { P.copy(this.back.pos); app.player.yaw = this.back.yaw; }
        else { P.set(0.6, D.y, 96.5); app.player.yaw = 0; app.cam.yaw = -Math.PI; app.cam.pitch = 0.22; }
        if (app.myChar) { app.myChar.root.visible = true; app.myChar.root.position.copy(P); }
        this.onEnd?.();
    }
}

// =====================================================================
//  SPUTNIKCHAT 3D — L'Isola Fantasma
//  Avvio, mondo in terza persona, rete, HUD, duelli.
// =====================================================================
import * as THREE from 'three';
import { QUALITY, QUALITY_IDS, qualityOf, isHigh } from './shared/quality.js';
import './nebbia.js';                       // la nebbia d'altezza: prima che si compili qualsiasi materiale
import { Raggi } from './raggi.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { World, WORLD, makeSky } from './world.js';
import { nearRiva, RIVA } from './shared/riva.js';
import { Streamer, characterLod } from './engine/stream.js';
import { registerRegions } from './regions/index.js';
import { wading as isWading } from './shared/onde.js';
import { Character, setCharacterQuality, CHARACTERS } from './character.js';
import { Studio } from './studio.js';
import { Creator, randomAppearance } from './creator.js';
import { Panels } from './panels.js';
import { DuelView } from './duel.js';
import { GameAudio } from './audio.js';
import { composeCard, composeCardFrames, holoTrack } from './cards.js';
import { Net, SOCKET_URL, IS_MOBILE, store, $, h, toast, fmt } from './util.js';
import { installTheme, icon, iconSVG, drawIcon } from './icons.js';
import { ITEMS, ELEMENTS, ELEMENT_IDS, WEAPON_TYPES, MATERIALS, GEMS, sanitizeCard, sanitizeAppearance, STARTER_WEAPON, levelProgress, titleFor, talentPoints, TALENT_IDS, plusOf, MATS, SEALS, gradeOf } from './shared/catalog.js';
import { Fishing } from './fishing.js';
import { PetFollower } from './pets.js';
import { Palestra } from './palestra-ui.js';
import { Input } from './input.js';
import { Interiors } from './interiors.js';
import { Casa, CasaEditor } from './casa.js';
import { PETS, petDuel } from './shared/pet.js';
import { Npcs } from './npcs.js';
import { Canto } from './canto.js';
import { Onda } from './onda.js';
import { TITLES, KING, MATS as MAT_INFO, GRAVES_LEVEL } from './shared/catalog.js';
import { INSULTS, TABLETS, NPCS } from './shared/lore.js';
import { VEGLIA, PHONE_SPOT, FOUNTAIN, RESERVE_WEAPON, weaponWearLeft } from './shared/catalog.js';
import { Environment, Precipitation, applySky, clockText } from './sky.js';
import { Atlas } from './atlas.js';
import { INGR, foodMods } from './shared/cucina.js';
import { Cucina } from './cucina-ui.js';
import { watchVeduta } from './vedute.js';
import { Prologue } from './prologue.js';
import { SkyProbe, ContactShade } from './realism.js';
import { buildStorySpots, storyBeat, storyInteract, storyVoice, updateThread } from './story-ui.js';
import { L2World, l2Door } from './libro2-ui.js';
import { RobWorld } from './rob-ui.js';
import { Erranti } from './erranti.js';
import { Epoca } from './epoca.js';
import { ChiesaScena } from './chiesa-scena.js';
import { Partenza } from './partenza.js';
import { SIRIKA_PLACES, kidAge } from './shared/sirika.js';
import { Genti, genteDone } from './genti-ui.js';

const ANIMS = ['idle', 'walk', 'run', 'air', 'sit'];
const EMOTES = { Digit1: ['saluta', 2], Digit2: ['balla', 4], Digit3: ['inchino', 1.8], Digit4: ['ride', 2] };
const EMOTE_DUR = { saluta: 2, balla: 4, inchino: 1.8, ride: 2 };
// la Veglia dei Morti (sabato sera, ora di Roma) è sempre notte
function vegliaTime(now) {
    try {
        const p = {};
        for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(now))) p[x.type] = x.value;
        return p.weekday === 'Sat' && +p.hour >= VEGLIA.from && +p.hour < VEGLIA.to;
    } catch { return false; }
}
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

// --- GIOCATORE REMOTO ---
class RemotePlayer {
    constructor(app, info) {
        this.app = app;
        this.info = info;
        this.ch = new Character(info.appearance, info.look, {});
        this.updateTag();
        const p = info.pos || [WORLD.SPAWN.x, 2, WORLD.SPAWN.z, 0, 0];
        this.target = new THREE.Vector3(p[0], p[1], p[2]);
        this.ch.root.position.copy(this.target);
        this.ry = p[3]; this.anim = p[4] | 0;
        this.ch.root.rotation.y = this.ry;
        this.speed = 0;
        app.scene.add(this.ch.root);
        // il suo SputnikPet, che gli va dietro come il tuo va dietro a te
        this.petF = new PetFollower(app, {
            pet: () => this.info.pet || null, element: () => this.info.element,
            pos: () => this.ch.root.position, yaw: () => this.ch.root.rotation.y,
            show: () => this.ch.root.visible && app.mode !== 'duel' && this.petNear, fishing: () => ANIMS[this.anim] === 'sit',
        });
    }
    updateTag() {
        const friend = this.app.isFriend(this.info.id);
        this.ch.setNameTag(this.info.name, `${this.info.duel ? '⚔ ' : ''}${this.info.title || titleFor(this.info.level || 1)} · Lv ${this.info.level || 1}`, friend ? '#7aff9a' : '#ffff00');
    }
    setState(s) { this.target.set(s[0], s[1], s[2]); this.ry = s[3]; this.anim = s[4] | 0; }
    setLook(d) {
        Object.assign(this.info, d);
        this.ch.setAppearance(d.appearance || this.info.appearance, d.look || this.info.look);
        this.updateTag();
    }
    distTo(v) { return this.ch.root.position.distanceTo(v); }
    update(dt, camPos) {
        const r = this.ch.root;
        const before = r.position.clone();
        const far = r.position.distanceTo(this.target) > 12;
        if (far) r.position.copy(this.target); else r.position.lerp(this.target, 1 - Math.exp(-dt * 10));
        const moved = Math.hypot(r.position.x - before.x, r.position.z - before.z) / Math.max(dt, 1e-3);
        this.speed += (moved - this.speed) * Math.min(1, dt * 8);
        r.rotation.y = lerpAngle(r.rotation.y, this.ry, Math.min(1, dt * 10));
        const a = ANIMS[this.anim] || 'idle';
        this.ch.state = a === 'air' || a === 'sit' ? a : this.speed > 6 ? 'run' : this.speed > 0.4 ? 'walk' : 'idle';
        this.ch.speed = this.speed;
        const d = camPos.distanceTo(r.position);
        // passi degli altri viandanti, sentiti da vicino
        if (d < 18 && this.speed > 0.6 && a !== 'air' && a !== 'sit') {
            this.stepT = (this.stepT ?? Math.random() * 2) - dt * this.speed;
            if (this.stepT <= 0) { this.stepT = 2.2; this.app.audio.step(this.app.world.surfaceAt(r.position.x, r.position.z, r.position.y), { x: r.position.x, z: r.position.z, vol: 0.7, run: this.speed > 6 }); }
        }
        if (this.ch.tag) this.ch.tag.visible = d < 40;
        r.visible = d < 120;   // oltre la nebbia non si disegna
        characterLod(this.ch, d);
        if (d < 120) this.ch.update(dt);
        this.petNear = d < 70;
        this.petF.update(dt);
    }
    dispose() { this.ch.dispose(); this.petF?.dispose(); }
}

// =====================================================================
class Game {
    constructor() {
        installTheme();
        this.local = store.load();
        this.local.settings ||= {};
        this.defaultQuality = qualityOf(undefined, IS_MOBILE);
        this.quality = qualityOf(this.local.settings.quality, IS_MOBILE);   // anche le vecchie «alta» e «bassa»
        this.Q = QUALITY[this.quality];
        setCharacterQuality(this.quality);
        this.audio = new GameAudio();
        this.env = new Environment();
        this.env.onThunder = (delay) => this.audio.thunder?.(delay);
        if (this.local.settings.musicVol != null) this.audio.musicVol = this.local.settings.musicVol;
        if (this.local.settings.sfxVol != null) this.audio.sfxVol = this.local.settings.sfxVol;
        if (this.local.settings.ambVol != null) this.audio.ambVol = this.local.settings.ambVol;
        Object.assign(this.audio.mix, this.local.settings.mix || {});
        this.net = new Net(SOCKET_URL);
        this.studio = new Studio();
        this.creator = new Creator(this.studio);
        this.panels = new Panels(this);
        this.fishing = new Fishing(this);
        this.canto = new Canto(this);
        this.onda = new Onda(this);
        this.players = new Map();
        this.duels = new Map();
        this.room = { id: 'pub', name: 'Isola Fantasma', private: false };
        this.mode = 'title';
        this.keys = {};
        this.mud = [];
        this.peers = new Map();
        this.localStream = null;
        this.micOn = false;
        this.helloDone = false;
        this.me = null;
        this.mudTex = new THREE.TextureLoader().load('./mudball.png');
        this.mudTex.colorSpace = THREE.SRGBColorSpace;
        this.bindNet();
        this.net.connect();
        this.titleScreen();
    }

    // --- SCHERMATA INIZIALE ---
    async titleScreen() {
        const status = $('#title-status'), btn = $('#play-btn');
        try { await Promise.all(['40px Planewalker', '700 30px Almendra', '30px Almendra', '700 20px Cinzel', '900 20px Cinzel', '18px Alegreya', 'italic 18px Alegreya', '900 40px "Cinzel Decorative"'].map(f => document.fonts.load(f))); } catch { /* ok */ }
        const upd = () => {
            if (this.mode !== 'title') return;
            status.textContent = this.net.connected ? 'Il portale è aperto: gli altri viandanti ti aspettano'
                : this.authOpen ? 'Il server si sta svegliando: per accedere può volerci fino a un minuto...' : 'Il traghettatore attraversa la nebbia... puoi già entrare';
        };
        upd(); this.titleTimer = setInterval(upd, 1000);
        const go = async () => {
            if (this.mode !== 'title') return;
            this.mode = 'menu';
            clearInterval(this.titleTimer);
            this.audio.unlock();
            $('#title-screen').classList.add('hidden');
            const fresh = (!this.local.appearance && !this.local.token) || this.local.needsLook;
            this.enterWorld({ prologue: fresh });
        };
        btn.onclick = go;
        addEventListener('keydown', (e) => { if (e.key === 'Enter' && this.mode === 'title' && !this.authOpen) go(); });
        this.setupAuth(go);
    }
    // chi arriva senza viandante sceglie: accedere, registrarsi o giocare da ospite
    setupAuth(go) {
        const box = $('#auth'), play = $('#play-btn'), line = $('#title-account');
        const user = $('#auth-user'), pass = $('#auth-pass'), again = $('#auth-again'), msg = $('#auth-msg'), send = $('#auth-go');
        let tab = 'login';
        const setTab = (t) => {
            tab = t;
            box.querySelectorAll('.auth-tab').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('sel', on); b.setAttribute('aria-selected', on); });
            $('#auth-again-wrap').classList.toggle('hidden', t !== 'register');
            pass.autocomplete = t === 'register' ? 'new-password' : 'current-password';
            send.textContent = t === 'register' ? 'Crea l\'account ed entra' : 'Entra';
            $('#auth-lead').textContent = t === 'register'
                ? 'Scegli un nome utente e una password: ritroverai il tuo viandante da qualsiasi dispositivo.'
                : 'Bentornato, viandante: dimmi chi sei.';
            msg.textContent = ''; msg.className = 'auth-msg';
        };
        const show = (on, t = 'login') => {
            this.authOpen = on;
            box.classList.toggle('hidden', !on);
            play.classList.toggle('hidden', on);
            line.classList.toggle('hidden', on || !this.local.token);
            if (!on) return;
            setTab(t);
            const guest = !!this.local.token && !this.local.account;
            $('#auth-guest').textContent = this.local.token ? 'Torna indietro' : 'Gioca senza account';
            $('#auth-note').textContent = guest ? 'Il viandante senza account di questo browser verrà sostituito: se vuoi tenerlo, torna indietro, entra e creagli un account dalle Opzioni.'
                : this.local.token ? '' : 'Senza account il viandante vive solo in questo browser: potrai crearne uno più tardi dalle Opzioni.';
            setTimeout(() => user.focus(), 60);
        };
        const fillLine = () => {
            line.replaceChildren();
            if (!this.local.token) return;
            line.append(this.local.account ? h('span', {}, 'Sei ', h('b', {}, this.local.account)) : h('span', {}, 'Viandante senza account'), ' · ',
                h('button', { type: 'button', class: 'auth-link', onclick: () => show(true, 'login') }, this.local.account ? 'Cambia account' : 'Accedi a un account'));
        };
        box.querySelectorAll('.auth-tab').forEach(b => b.onclick = () => setTab(b.dataset.tab));
        $('#auth-eye').onclick = () => {
            const vis = pass.type === 'password';
            pass.type = again.type = vis ? 'text' : 'password';
            $('#auth-eye').classList.toggle('on', vis);
            $('#auth-eye').title = vis ? 'Nascondi la password' : 'Mostra la password';
        };
        $('#auth-guest').onclick = () => { if (this.local.token) show(false); else { show(false); go(); } };
        box.onsubmit = async (e) => {
            e.preventDefault();
            if (this.authBusy) return;
            const u = user.value.trim().toLowerCase(), pw = pass.value;
            const err = (t) => { msg.textContent = t; msg.className = 'auth-msg bad'; };
            if (!/^[a-z0-9._-]{3,16}$/.test(u)) return err('Il nome utente va da 3 a 16 caratteri: lettere, numeri, punto, trattino o trattino basso.');
            if (pw.length < 6) return err('La password deve avere almeno 6 caratteri.');
            if (tab === 'register' && pw !== again.value) return err('Le due password non coincidono.');
            if (!this.net.connected) return err('Il server si sta ancora svegliando: riprova tra qualche secondo.');
            this.authBusy = true; send.disabled = true;
            msg.className = 'auth-msg'; msg.textContent = tab === 'register' ? 'Incido il tuo nome nell\'Albo...' : 'Cerco il tuo nome nell\'Albo...';
            const r = await this.net.request(tab === 'register' ? 'auth:register' : 'auth:login', { user: u, pass: pw }, 20000);
            this.authBusy = false; send.disabled = false;
            if (!r.ok) return err(r.msg || 'Qualcosa è andato storto: riprova.');
            // il viandante di prima, se c'era, lascia il posto a quello dell'account
            for (const k of ['token', 'account', 'name', 'appearance', 'card', 'cardImage', 'cardSig', 'look', 'needsLook', 'nameHint', 'importing']) delete this.local[k];
            store.dropTicket();
            Object.assign(this.local, { token: r.token, account: r.user });
            if (r.save) store.keepTicket(r.save);
            if (r.profile) Object.assign(this.local, { name: r.profile.name, appearance: r.profile.appearance, card: r.profile.card });
            else Object.assign(this.local, { needsLook: true, nameHint: user.value.trim() });
            this.saveLocal();
            pass.value = again.value = '';
            show(false);
            go();
        };
        fillLine();
        if (!this.local.token) show(true, 'login');
        else line.classList.remove('hidden');
    }
    // esce dall'account: il viandante resta al sicuro sul server
    async logout() {
        if (!confirm(`Uscire dall'account ${this.local.account}? Il tuo viandante resta al sicuro: rientri con nome utente e password.`)) return;
        await this.saveNow(false);
        for (const k of ['token', 'account', 'name', 'appearance', 'card', 'cardImage', 'cardSig', 'look', 'needsLook', 'nameHint', 'importing']) delete this.local[k];
        store.dropTicket();
        this.saveLocal();
        this.net.socket?.disconnect();
        location.reload();
    }

    // --- SALVATAGGIO ---
    // il server salva già a ogni azione: il tasto e il giro automatico scrivono subito e lo dicono
    async saveNow(manual) {
        if (!this.net.connected || !this.helloOk) {
            this.setSaveState('off');
            if (manual) toast('Il portale è chiuso: appena il server si sveglia il gioco salva da solo.', { kind: 'bad', icon: 'save' });
            return false;
        }
        if (this.saving) return false;
        this.saving = true;
        if (manual) this.setSaveState('busy');
        const r = await this.net.request('save:now', {}, 15000);
        this.saving = false;
        if (!r.ok) { this.setSaveState('off'); if (manual) toast(r.msg || 'Salvataggio non riuscito: riprova tra poco.', { kind: 'bad' }); return false; }
        if (r.save) store.keepTicket(r.save);
        this.setSaveState('ok', r.at);
        if (manual) {
            this.audio.play('saved');
            toast(h('div', {}, h('b', {}, 'Partita salvata'), h('div', {}, this.local.account
                ? `Livello, monete e borsa sono al sicuro: entra come ${this.local.account} da qualsiasi dispositivo.`
                : 'Salvata sul server e in questo browser. Crea un account dalle Opzioni per ritrovarla ovunque.')), { kind: 'ok', icon: 'save' });
        }
        return true;
    }
    setSaveState(s, at) {
        const el = $('#save-state');
        if (s === 'ok') this.savedAt = at || Date.now();
        $('#btn-save')?.classList.toggle('busy', s === 'busy');
        if (!el) return;
        el.dataset.s = s;
        el.textContent = s === 'busy' ? 'Salvataggio...' : s === 'off' ? 'Non connesso'
            : this.savedAt ? `Salvato alle ${new Date(this.savedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : '';
    }
    accountNudge() {
        if (this.local.account || !this.helloOk) return;
        toast(h('div', {}, h('b', {}, 'Proteggi il tuo viandante'), h('div', {}, 'Senza account vive solo in questo browser. Con nome utente e password lo ritrovi da qualsiasi dispositivo.')),
            { icon: 'lock', duration: 16000, actions: [{ label: 'Crea un account', primary: true, fn: () => this.openPanel('impostazioni') }, { label: 'Più tardi' }] });
    }
    saveLocal() { store.save(this.local); }

    // --- INGRESSO NEL MONDO ---
    // lo specchio d'acqua del molo: la creazione del personaggio del nuovo arrivato
    async createCharacter() {
        const res = await this.creator.open({ mode: 'new', name: this.local.nameHint || this.local.account || '', appearance: randomAppearance() });
        Object.assign(this.local, { name: res.name, appearance: res.appearance, card: res.card, cardImage: res.cardImage, look: { weapon: STARTER_WEAPON } });
        delete this.local.needsLook; delete this.local.nameHint;
        this.saveLocal();
        if (this.me?.offline) Object.assign(this.me, { name: res.name, appearance: res.appearance, card: res.card });
        this.buildMyCharacter();
        this.myChar.root.visible = true;
    }
    async enterWorld(opts = {}) {
        $('#loading').classList.remove('hidden');
        await new Promise(r => setTimeout(r, 30));
        this.setupRenderer();
        const before = new Set(this.scene.children);
        this.world = new World(this.scene, { quality: this.quality });
        // streaming: si disegna solo ciò che è nel campo visivo (vedi engine/stream.js)
        this.stream = new Streamer(this, { quality: this.quality });
        const W = this.world, moving = new Set([...(W.mist || []).map(m => m.s), ...(W.wisps || []).map(w => w.s), W.moonLight, W.moonLight.target]);
        this.stream.adopt(this.scene.children.filter(o => !before.has(o)), moving);
        registerRegions(this.stream, this);
        this.robW = new RobWorld(this);   // il Righello di Rob: capisaldi, pedagno, maschera, colle, grotta
        this.l2 = new L2World(this);   // Libro II: cocci, lumi e lapide (fuori dallo streaming: sono pochi e si accendono da soli)
        this.precip = new Precipitation(this.scene, { count: isHigh(this.quality) ? 1600 : 700 });
        if (!this.me) this.me = this.offlineMe();
        const S = WORLD.SPAWN;
        this.player = {
            pos: new THREE.Vector3(S.x, this.world.groundAt(S.x, S.z) , S.z),
            vel: new THREE.Vector3(), yaw: Math.PI, grounded: true, stepT: 0, lastSend: 0, lastSent: null, mudCd: 0,
        };
        this.cam = { yaw: 0, pitch: 0.28, dist: 9, wantDist: innerWidth < innerHeight ? 6.2 : 4.6, first: false };
        this.buildMyCharacter();
        this.npcs = new Npcs(this);
        this.input = new Input(this);        // tasti rimappabili e controller
        // gli edifici in cui si entra: ogni porta apre un livello a parte (interiors.js)
        this.interiors = new Interiors(this);
        for (const S of this.world.shops || []) this.interiors.add({ name: S.title === 'Forgia' ? 'La Forgia di Vulcano' : S.title === 'Sartoria' ? 'La Sartoria Spettrale' : S.title, outName: 'Isola Fantasma', x: S.cfg.x, z: S.cfg.z, ry: S.cfg.ry, y: S.cfg.h, w: S.w, d: S.d, h: S.h, groups: [S.grp], id: S.id });
        if (this.world.studioInt) this.interiors.add({ ...this.world.studioInt, outName: 'Le Terre Nuove' });
        this.casa = new Casa(this);              // la casa del cantiere, che Rob ti lascia
        this.casaEditor = new CasaEditor(this);
        this.petF = new PetFollower(this);   // lo SputnikPet che ti viene dietro
        this.erranti = new Erranti(this);
        this.epoca = new Epoca(this);   // Libro V: la cripta, la casetta, il muro di nebbia di Sirika
        this.cucina = new Cucina(this);       // Libro IV: la cucina di Nonna Lux, al Tofu della Nebbia
        watchVeduta(this);                    // prove del fotorealismo: ?vista=molo1 (vedi vedute.js)
        this.palestra = this.world.capture('palestra', () => new Palestra(this));   // la Palestra di Lorenzone, al secondo piano del mastio (su Sirika si spegne col castello)
        this.genti = new Genti(this);        // le genti di passaggio: nascono ogni giorno dal motore dei personaggi    // gli abitanti che vanno e vengono dal borgo delle Terre Nuove
        this.storySpots = buildStorySpots(this);
        // luce di riempimento: il personaggio non resta mai in controluce
        this.fillLight = new THREE.PointLight('#d8c4ff', 9, 10, 1.4);
        this.scene.add(this.fillLight);
        this.setupInput();
        this.setupHud();
        $('#loading').classList.add('hidden');
        if (IS_MOBILE) this.setupMobile();
        this.clock = new THREE.Clock();
        if (opts.prologue) {
            // la prima volta: la barca del Traghettatore, poi lo specchio d'acqua, poi l'isola
            this.prologueLock = true;
            this.myChar.root.visible = false;
            this.mode = 'cutscene';
            this.prologue = new Prologue(this, { onCreator: () => this.createCharacter(), onEnd: () => { this.prologueLock = false; this.seenPending = true; this.endCutscene(); this.tryHello(); } });
        } else {
            this.showHud();
            this.tryHello();
            toast(h('div', {}, h('b', {}, `Bentornato, ${this.me.name}`), h('div', {}, 'Il castello e la sua Arena sono a nord, oltre il Ponte dei Sospiri. Le botteghe circondano la piazza.')), { duration: 9000, icon: 'castle' });
        }
        this.loop();
        if (this.local.settings.musicOn !== false) this.audio.toggleMusic(true).then(on => this.setMusicBtn(on));
    }

    showHud() {
        $('#hud').classList.remove('hidden');
        if (IS_MOBILE) $('#mobile-controls').classList.remove('hidden');
        else $('#click-to-play').classList.remove('hidden');
        this.mode = 'world';
        this.updatePowerCard();
        this.updateProfileCard();
        updateThread(this);
    }
    endCutscene() {
        this.prologue = null;
        this.cutFog = null;
        this.player.yaw = Math.PI;
        this.cam.yaw = 0; this.cam.pitch = 0.28;
        this.showHud();
    }
    // Libro V: la prima volta su Sirika (era:enter risponde first) parte la scena della chiesa, appena l'isola ha cambiato epoca
    onChiesa(r) {
        if (!r?.first) return;
        this.chiesaPending = true;   // la risposta può arrivare prima o dopo il cambio d'epoca: parte quando si è su Sirika
        (this.eraQueue || Promise.resolve()).then(() => this.startChiesaIfPending());
    }
    startChiesaIfPending() {
        if (this.chiesaPending && this.world.era === 'sirika') { this.chiesaPending = false; this.playChiesa(); }
    }
    // la chiesa com'era (rivista dal libro: replay). Alla fine si è davanti alla porta della chiesa
    playChiesa({ replay = false } = {}) {
        if (this.world?.era !== 'sirika') return false;
        return this.playScene((end) => new ChiesaScena(this, { replay, onEnd: end }));
    }
    // la partenza (Libro V): opts = { replay, finale, met, onEnd }; onEnd può essere asincrono (la dedica, la domanda)
    playPartenza(opts = {}) {
        return this.playScene((end) => new Partenza(this, { ...opts, onEnd: async () => { try { await opts.onEnd?.(); } finally { end(); } } }));
    }
    // una scena girata nel gioco (chiesa, partenza): niente interfaccia, il ciclo chiama scena.update(dt)
    playScene(make) {
        if (this.scena || this.prologue || (this.mode !== 'world' && this.mode !== 'cutscene')) return false;
        this.panels.close();
        document.exitPointerLock?.();
        $('#hud').classList.add('hidden');
        $('#mobile-controls')?.classList.add('hidden');
        $('#click-to-play').classList.add('hidden');
        this.mode = 'cutscene';
        this.scena = make(() => { this.scena = null; this.showHud(); });
        return true;
    }
    // l'approdo rivisto dal libro: alla fine si torna dov'eri
    playPrologue({ replay = true, markSeen = false } = {}) {
        if (this.mode !== 'world' || this.prologue) return;
        this.panels.close();
        document.exitPointerLock?.();
        const back = { pos: this.player.pos.clone(), yaw: this.player.yaw };
        $('#hud').classList.add('hidden');
        $('#mobile-controls')?.classList.add('hidden');
        $('#click-to-play').classList.add('hidden');
        this.mode = 'cutscene';
        this.prologue = new Prologue(this, { replay, onEnd: () => {
            this.player.pos.copy(back.pos); this.player.yaw = back.yaw;
            this.myChar.root.position.copy(back.pos);
            this.endCutscene();
            if (markSeen) this.net.request('story:seen').then(r => { if (r.ok) this.applyStory(r.story); });
        } });
    }
    applyStory(story) {
        if (!story || !this.me) return;
        this.me.story = story;
        updateThread(this);
        this.panels.refresh(['libro', 'npc', 'storia']);
    }
    // il Re Annegato da solo, nella cripta sotto il castello
    startCrypt() {
        this.audio.play('roar');
        setTimeout(() => this.audio.voice('re', 'Sei arrivato al settimo. Vieni giù, che ti guardo la carta.'), 900);
        this.startFoe({ kind: 'cripta', name: KING.name, botLevel: 1.15, level: 18, element: 'ghiaccio', boss: { hp: KING.hp, atk: KING.atk }, height: 1.15,
            look: { head: 'corona', cape: 'mantello_regale', weapon: { type: 'lancia', material: 'argento', handle: 'oro', gem: 'zaffiro', name: 'Tridente del Re' } },
            texts: ['Il Re Annegato si sbriciola in acqua salata. Prima di sparire ti guarda la carta e ride.', 'Il Re Annegato ti rimanda su per le scale. Riprova quando vuoi.'] });
    }
    async storyBoss(won) {
        const r = await this.net.request('story:boss', { won });
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.applyStory(r.story);
        if (won) toast(h('div', {}, h('b', {}, 'Il Re Annegato è caduto'), h('div', {}, '«Ti manca solo il settimo seme» ha detto prima di sparire. Dove hai messo piede il primo giorno?')), { kind: 'coin', icon: 'crown', duration: 12000 });
    }

    setupRenderer() {
        const Q = this.Q;
        const r = this.renderer = new THREE.WebGLRenderer({ antialias: Q.antialias, powerPreference: 'high-performance' });
        r.setPixelRatio(Math.min(devicePixelRatio, Q.pixelRatio));
        r.setSize(innerWidth, innerHeight);
        r.outputColorSpace = THREE.SRGBColorSpace;
        // AgX: le luci forti (lanterne, sole nella foschia) restano naturali invece di bruciare in giallo
        r.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
        r.toneMappingExposure = 1.05;
        r.shadowMap.enabled = Q.shadows;
        r.shadowMap.type = THREE.PCFSoftShadowMap;
        r.setClearColor('#0b001a');
        r.domElement.id = 'game-canvas';
        document.body.prepend(r.domElement);
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2('#2d0a45', 0.0085);
        this.sky = makeSky();
        this.scene.add(this.sky);
        this.camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 78 : 62, innerWidth / innerHeight, 0.15, 1500);
        if (Q.bloom) {
            this.composer = new EffectComposer(r);
            this.composer.addPass(new RenderPass(this.scene, this.camera));
            // un po' più vero (vedi realism.js): ombra di contatto e cielo riflesso sui materiali
            if (Q.gtao) this.composer.addPass(this.contact = new ContactShade(this.scene, this.camera, innerWidth, innerHeight));
            this.skyProbe = new SkyProbe(r);
            this.skyProbe.setSky(this.sky.userData.mat);   // nei riflessi lo stesso cielo che si vede
            if (Q.rays) { this.raggi = new Raggi(this); this.composer.addPass(this.raggi.pass); }
            // bagliore solo sulle luci vere (lanterne, fuochi, sole), non su tutto
            this.composer.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.5, 0.95));
            this.composer.addPass(new OutputPass());
            // gli effetti lavorano su un'immagine a parte e lì l'antialias della scheda video non arriva:
            // un ultimo passaggio leggero ammorbidisce i bordi seghettati
            const pr = r.getPixelRatio();
            this.composer.addPass(new SMAAPass(innerWidth * pr, innerHeight * pr));
        }
        this.raycaster = new THREE.Raycaster();
        addEventListener('resize', () => {
            this.camera.aspect = innerWidth / innerHeight; this.camera.fov = innerWidth < innerHeight ? 78 : 62; this.camera.updateProjectionMatrix();
            r.setSize(innerWidth, innerHeight);
            this.composer?.setSize(innerWidth, innerHeight);
            this.duel?.resize();
        });
    }

    // --- PROFILO E ASPETTO ---
    offlineMe() {
        return {
            id: 'offline', name: this.local.name || 'Viandante', appearance: sanitizeAppearance(this.local.appearance), card: sanitizeCard(this.local.card),
            coins: 0, rating: 1000, wins: 0, losses: 0, level: 1, xp: 0, talents: { forza: 0, tempra: 0, maestria: 0 }, inventory: [], equipment: {}, friends: [], requests: [], offline: true,
        };
    }
    look() {
        if (!this.me || this.me.offline) return this.local.look || {};
        const o = {};
        for (const [slot, uid] of Object.entries(this.me.equipment || {})) {
            const it = this.me.inventory.find(i => i.uid === uid);
            if (!it) continue;
            o[slot] = it.kind === 'weapon' ? it.spec : it.itemId;
            if (it.kind !== 'weapon' && plusOf(it) >= 10) o.aura = 1;
        }
        o.el = this.me.card?.element;
        return o;
    }
    // id dei vestiti indossati (servono a statistiche, corredi e card)
    gear() { const l = this.look(); return ['head', 'face', 'cape', 'torso'].map(s => l[s]).filter(Boolean); }
    // incantamento totale dei vestiti indossati (+1% di difesa a livello)
    gearPlus() { const eq = this.me?.equipment || {}; return ['head', 'face', 'cape', 'torso'].reduce((s, k) => s + plusOf(this.me.inventory?.find(i => i.uid === eq[k])), 0); }
    unspentPoints() { const t = this.me?.talents || {}; return Math.max(0, talentPoints(this.me?.level || 1) - TALENT_IDS.reduce((a, k) => a + (t[k] || 0), 0)); }
    isFriend(id) { return !!this.me?.friends?.some(f => f.id === id); }
    tagSub() { const me = this.me || {}; return `${(me.titleOn && TITLES[me.titleOn]?.name) || titleFor(me.level || 1)} · Lv ${me.level || 1}${me.rebirths ? ' ' + '★'.repeat(me.rebirths) : ''}`; }
    // il personaggio nel mondo: su Sirika il bambino (Libro V: l'età viene dal capitolo, la maglietta da Teresa)
    charLook() { return this.world?.era === 'sirika' ? { kid: kidAge(this.me?.libro2), top: this.me?.sirikaTop } : this.look(); }
    // cresce a ogni capitolo e torna grande sull'isola di oggi
    refreshKid() { if (this.myChar && this.me && JSON.stringify(this.charLook()) !== this.kidSig) this.buildMyCharacter(); }
    buildMyCharacter() {
        if (this.myChar) this.myChar.dispose();
        this.kidSig = JSON.stringify(this.charLook());
        this.myChar = new Character(this.me.appearance, this.charLook(), { name: this.me.name, sub: this.tagSub(), color: '#ffd23a' });
        this.myChar.root.position.copy(this.player.pos);
        this.myChar.root.rotation.y = this.player.yaw;
        if (this.myChar.tag) this.myChar.tag.visible = false;
        this.scene.add(this.myChar.root);
    }
    cardSignature() {
        const l = this.look();
        return JSON.stringify([this.me.card, this.me.appearance, l, this.me.level, this.me.name, this.me.talents, this.me.grade, this.me.sealsOn, this.gearPlus(), this.me.frames, this.me.rebirths]);
    }
    cardOpts(card) {
        const best = ['spettro', 'oro', 'argento', 'bronzo'].find(f => (this.me.frames || []).includes(f)) || null;
        return { card, appearance: this.me.appearance, look: this.look(), level: this.me.level || 1, talents: this.me.talents, id: this.me.id, name: this.me.name, grade: this.me.grade || 0, seals: this.me.sealsOn || [], gearPlus: this.gearPlus(), frame: best, rebirths: this.me.rebirths || 0 };
    }
    async regenerateCard(upload = true) {
        const card = sanitizeCard(this.me.card || this.local.card);
        const c = await composeCard(this.cardOpts(card), this.studio, 420);
        this.local.cardImage = c.toDataURL('image/jpeg', 0.86);
        this.local.cardSig = this.cardSignature();
        this.saveLocal();
        this.vivaFrames = null; clearInterval(this.vivaT);
        this.updatePowerCard();
        if ((this.me.grade || 0) >= 4) this.buildViva();
        if (upload && this.net.connected && this.helloDone) this.net.request('profile:update', { cardImage: this.local.cardImage });
    }
    async saveCard(card) {
        card = sanitizeCard(card);
        if (this.me.grade > 0 && this.me.card?.element && card.element !== this.me.card.element
            && !confirm(`Questa texture cambia il tuo seme in ${ELEMENTS[card.element].name}: la nebbia ricorda, e la carta scenderà a ${gradeOf(this.me.grade - 1).name}. Salvare lo stesso?`)) return false;
        this.local.card = card;
        this.me.card = card;
        await this.regenerateCard(false);
        if (this.net.connected) {
            const r = await this.net.request('profile:update', { card, cardImage: this.local.cardImage });
            if (r.ok) this.applyMe(r.profile);
            if (r.dropped) this.gradeDropToast(r.grade);
        }
    }
    gradeDropToast(g) {
        toast(h('div', {}, h('b', {}, 'La nebbia ricorda'), h('div', {}, `Hai cambiato seme: la tua carta scende a ${gradeOf(g).name}.`)), { kind: 'bad', icon: 'card', duration: 8000 });
    }
    async editAppearance() {
        this.mode = 'menu';
        document.exitPointerLock?.();
        $('#hud').classList.add('hidden');
        const res = await this.creator.open({ mode: 'edit', name: this.me.name, appearance: this.me.appearance, look: this.look(), cancelable: true });
        $('#hud').classList.remove('hidden');
        this.mode = 'world';
        if (!res) return;
        this.local.name = res.name; this.local.appearance = res.appearance;
        this.me.name = res.name; this.me.appearance = res.appearance;
        this.saveLocal();
        this.buildMyCharacter();
        this.updateProfileCard();
        if (this.net.connected) await this.net.request('profile:update', { name: res.name, appearance: res.appearance });
        this.regenerateCard(true);
        toast('Lo specchio ti restituisce un volto nuovo', { kind: 'ok', icon: 'mirror' });
    }
    applyMe(p) {
        setTimeout(() => updateThread(this), 0);
        const prev = this.me;
        const oldCoins = prev && !prev.offline ? prev.coins : null;
        const oldLook = prev ? JSON.stringify(this.charLook()) : '';
        this.me = p;
        this.l2?.refresh();
        this.robW?.refresh();
        this.casa?.refresh();
        if (oldCoins != null && p.coins !== oldCoins) this.coinPop(p.coins - oldCoins);
        const newLook = JSON.stringify(this.charLook());
        this.local.look = this.look();
        this.saveLocal();
        if (this.myChar && (oldLook !== newLook || prev?.offline)) this.buildMyCharacter();
        this.updateProfileCard();
        const reqN = (p.requests || []).length;
        $('#req-badge').textContent = reqN; $('#req-badge').classList.toggle('hidden', !reqN);
        if (this.local.cardSig !== this.cardSignature()) { clearTimeout(this.cardTimer); this.cardTimer = setTimeout(() => this.regenerateCard(true), 800); }
        this.world?.setGather(p.gather);
        this.world?.setGraves(p.graves, p.level || 1);
        this.world?.setTablets(p.tablets || []);
        if (this.world) this.world.watched = new Set(p.watched || []);
        this.setHolo(p.grade || 0);
        if ((p.grade || 0) >= 4 && !this.vivaFrames && this.local.cardSig === this.cardSignature()) this.buildViva();
        else if ((p.grade || 0) < 4 && this.vivaFrames) this.startViva(null);
        this.panels.refresh(['inventario', 'sartoria', 'armadio', 'forgia', 'amici', 'maestria', 'altare', 'bacheca', 'tombe', 'npc', 'pedaggio', 'baule', 'cuccia', 'palestra', 'rivano']);
    }
    // riflesso olografico della carta in alto a sinistra (Filigrana, Aurora, Incisa)
    setHolo(grade) {
        const pc = $('#power-card');
        if (!pc) return;
        for (const g of ['filigrana', 'aurora', 'incisa', 'viva']) pc.classList.remove('g-' + g);
        if (grade > 0) pc.classList.add('holo', 'g-' + gradeOf(grade).id); else pc.classList.remove('holo');
    }

    // --- RETE ---
    tryHello() {
        if (!this.net.connected || this.helloDone || this.mode === 'title' || !this.world || this.prologueLock) return;
        this.helloDone = true;
        const hasLocal = !!this.local.appearance;
        this.net.request('hello', {
            token: this.local.token,
            name: hasLocal ? this.local.name : undefined, appearance: hasLocal ? this.local.appearance : undefined,
            card: hasLocal ? this.local.card : undefined, cardImage: hasLocal ? this.local.cardImage : undefined,
            save: store.loadTicket() || undefined,
        }, 15000).then(r => {
            if (!r.ok) { this.helloDone = false; console.warn('hello fallito', r.msg); return; }
            this.local.token = r.token;
            this.local.account = r.profile.account || null;
            this.helloOk = true;
            if (r.save) store.keepTicket(r.save);
            this.setSaveState('ok', Date.now());
            if (r.now) this.clockOffset = r.now - Date.now();
            const importing = this.local.importing; delete this.local.importing;
            if (r.restored) toast(h('div', {}, h('b', {}, 'Progressi ritrovati'), h('div', {}, 'Il server si era addormentato e aveva perso la memoria: il tuo livello, le monete e la borsa erano al sicuro nel tuo browser.')), { kind: 'ok', icon: 'scroll', duration: 9000 });
            else if (importing && !r.saveBad) toast('Codice di salvataggio caricato: bentornato!', { kind: 'ok', icon: 'scroll' });
            if (importing && r.saveBad) toast('Il codice di salvataggio non è valido per questo server.', { kind: 'bad', duration: 9000 });
            if (!hasLocal) {
                Object.assign(this.local, { name: r.profile.name, appearance: r.profile.appearance, card: r.profile.card });
            }
            this.local.card = r.profile.card;   // la carta del server è quella che conta
            this.saveLocal();
            const wasOffline = this.me?.offline;
            this.applyMe(r.profile);
            if (wasOffline || !hasLocal) this.buildMyCharacter();
            if (r.daily) { toast(h('div', {}, h('b', {}, 'Tributo del giorno'), h('div', {}, `Il tesoriere dell'isola ti consegna ${r.daily} Sputnik Coin${r.dailyXp ? ` e ${r.dailyXp} punti esperienza` : ''}.`)), { kind: 'coin' }); this.audio.play('coin'); }
            if (r.profile.rest > 0) toast(h('div', {}, h('b', {}, 'Ben riposato'), h('div', {}, `Sei stato lontano dall'isola: i prossimi ${r.profile.rest} duelli valgono doppia esperienza.`)), { kind: 'ok', icon: 'lantern' });
            if (r.dropped) this.gradeDropToast(r.profile.grade);
            if (r.seasonMsg) toast(h('div', {}, h('b', {}, `Fine della stagione ${r.seasonMsg.season}`), h('div', {}, `Hai chiuso in lega ${r.seasonMsg.league}: la sua cornice ora decora la tua carta. La gloria riparte da metà strada.`)), { kind: 'coin', icon: 'trophy', duration: 12000 });
            if (r.created) toast(h('div', {}, h('b', {}, 'Il tuo nome è inciso nell\'Albo'), h('div', {}, 'Ricevi 150 Sputnik Coin e una Spada di Legno. La Sartoria e la Forgia ti aspettano.')), { kind: 'coin', duration: 9000 });
            if (!this.local.cardImage || !hasLocal) this.regenerateCard(true);
            // l'approdo appena visto si segna sul server; chi non l'ha mai visto lo vede adesso
            if (this.seenPending) { this.seenPending = false; this.net.request('story:seen').then(s => { if (s.ok) this.applyStory(s.story); }); }
            else if (r.profile.story && !r.profile.story.seen && !this.prologue) setTimeout(() => this.playPrologue({ markSeen: true }), 1500);
            if (!this.local.account && !this.nudged) { this.nudged = true; setTimeout(() => this.accountNudge(), r.created ? 90000 : 12000); }
            this.net.request('lb:get').then(lb => { if (lb.ok) this.world.setLeaderboard(lb.rating); });
        });
    }
    bindNet() {
        const N = this.net;
        N.on('_connect', () => { this.setNet(true); this.tryHello(); });
        N.on('_disconnect', () => {
            this.setNet(false); this.helloDone = false; this.helloOk = false; this.setSaveState('off');
            for (const p of this.players.values()) p.dispose();
            this.players.clear(); this.duels.clear(); this.renderTicker();
            this.destroyPeers();
            if (this.duel && this.duel.role !== 'local') { toast('Il portale si è chiuso nel mezzo del duello', { kind: 'bad' }); this.exitDuel(); }
        });
        N.on('kicked', () => { toast('Sei entrato da un\'altra finestra o da un altro dispositivo: questa resta fuori dal portale.', { kind: 'bad', duration: 20000 }); this.net.socket.io.opts.reconnection = false; });
        N.on('me', (p) => this.applyMe(p));
        N.on('save', (t) => { store.keepTicket(t); this.setSaveState('ok'); });
        N.on('story:step', (e) => {
            this.audio.play('quest');
            toast(h('div', {}, h('b', {}, e.ready ? 'Capitolo pronto da chiudere' : 'Un passo della storia'), h('div', {}, e.ready ? 'Hai fatto tutto: torna da chi ti ha aperto il capitolo (il filo sotto l\'orologio te lo ricorda).' : e.t)), { kind: 'ok', icon: 'openbook', duration: 6000 });
        });
        N.on('notify', (n) => { toast(n.text, { kind: n.kind === 'coin' ? 'coin' : n.kind === 'friend' ? 'ok' : 'info' }); this.audio.play('notify'); });
        // quanti viandanti ci sono: il pallino verde sulla chat (clic: la lista)
        N.on('online', (o) => {
            this.onlineN = o;
            const b = $('#chat-online');
            if (!b) return;
            b.classList.remove('hidden');
            b.querySelector('span').textContent = o.all;
            b.title = o.room !== o.all ? `${o.all} viandanti sull'isola, ${o.room} qui con te` : `${o.all} ${o.all === 1 ? 'viandante' : 'viandanti'} sull'isola`;
            if (!b.onclick) b.onclick = () => { this.panels.tabs.fr = 'online'; this.openPanel('amici'); };
        });
        N.on('room:state', (s) => {
            for (const p of this.players.values()) p.dispose();
            this.players.clear();
            this.destroyPeers();
            this.room = { id: s.room, name: s.name, private: s.private, era: s.era || 'oggi' };
            // Libro V: la stanza dice l'epoca; l'isola cambia intorno al giocatore, dietro il bianco
            // dopo il primo arrivo (riaggancio alla rete, o la risposta del finale) si arriva da una porta sicura
            const again = !!this.roomSeen; this.roomSeen = true;
            this.eraQueue = (this.eraQueue || Promise.resolve()).then(() => this.changeEra(s.era || 'oggi', again)).catch(e => console.warn('[epoca]', e));
            for (const info of s.players) this.players.set(info.id, new RemotePlayer(this, info));
            this.duels.clear();
            for (const d of s.duels || []) this.duels.set(d.id, d);
            this.renderTicker();
            const rn = $('#room-name');
            rn.replaceChildren(...(s.private ? [icon('lock'), s.name] : []));
            rn.classList.toggle('hidden', !s.private);
            if (this.micOn) for (const id of this.players.keys()) this.callPeer(id);
            this.panels.refresh(['amici', 'arena']);
        });
        N.on('player:join', (info) => {
            if (this.players.has(info.id)) this.players.get(info.id).dispose();
            this.players.set(info.id, new RemotePlayer(this, info));
            this.addChat(null, `${info.name} è arrivato sull'isola`, 'sys');
            if (this.micOn) this.callPeer(info.id);
        });
        N.on('player:leave', ({ id }) => {
            const p = this.players.get(id);
            if (p) { this.addChat(null, `${p.info.name} se n'è andato`, 'sys'); p.dispose(); this.players.delete(id); }
            this.dropPeer(id);
        });
        N.on('mv', ({ i, s }) => this.players.get(i)?.setState(s));
        N.on('player:look', (d) => {
            if (d.id === this.me?.id) return;
            this.players.get(d.id)?.setLook(d);
        });
        N.on('levelup', (u) => {
            this.audio.play('levelup');
            toast(h('div', {}, h('b', {}, `Livello ${u.level}: ${u.title}`), h('div', {}, u.points > 0 ? `Hai ${u.points} ${u.points === 1 ? 'punto' : 'punti'} Maestria da spendere nel Libro della Maestria (L).` : 'Nuovi capi e materiali ti aspettano nelle botteghe.')),
                { kind: 'coin', icon: 'star', duration: 9000, actions: u.points > 0 ? [{ label: 'Apri il Libro', primary: true, fn: () => this.openPanel('maestria') }] : null });
        });
        N.on('title', (t) => {
            this.audio.play('special');
            toast(h('div', {}, h('b', {}, `Nuovo titolo: ${t.name}`), h('div', {}, 'Lo puoi scegliere nel Libro della Maestria (L).')), { kind: 'coin', icon: 'crown', duration: 9000 });
        });
        N.on('bounty:done', (b) => { this.audio.play('quest'); toast(h('div', {}, h('b', {}, b.weekly ? 'Taglia della settimana compiuta!' : 'Taglia compiuta!'), h('div', {}, `${b.text}. Riscuotila quando vuoi con il tasto J.`)), { kind: 'coin', icon: 'scroll', duration: 7000 }); });
        N.on('mission:done', (m) => { this.audio.play('quest'); toast(h('div', {}, h('b', {}, 'Missione segreta compiuta'), h('div', {}, `${m.text} +${m.xp} esperienza e una Pergamena Benedetta.`)), { kind: 'coin', icon: 'letter', duration: 9000 }); });
        N.on('phone:ring', () => this.phoneRing());
        N.on('veglia:state', (v) => { this.vegliaState = v; this.panels.refresh(['tombe', 'npc']); });
        N.on('player:stats', (s) => {
            const p = this.players.get(s.id);
            if (p) { Object.assign(p.info, s); p.updateTag(); }
        });
        N.on('chat', (m) => {
            this.addChat(m.name, m.text, m.sys ? 'sys' : this.isFriend(m.id) ? 'fr' : '');
            if (!m.sys && m.id !== this.me?.id) this.audio.play('chat');
        });
        N.on('emote', ({ i, e }) => {
            const p = this.players.get(i);
            if (!p) return;
            p.ch.play(e, EMOTE_DUR[e] || 2);
            const at = p.ch.root.position;
            this.audio.play(e, { x: at.x, z: at.z, pitch: 1 / (p.info.appearance?.height || 1) });
        });
        N.on('mud', ({ i, o, v }) => this.spawnMud(new THREE.Vector3(...o), new THREE.Vector3(...v), i));
        N.on('mud:splat', ({ i, by }) => {
            const p = this.players.get(i);
            if (p) {
                p.ch.setTint('#5a3a1a');
                clearTimeout(p.tintT); p.tintT = setTimeout(() => p.ch.setTint(null), 3000);
                if (by === this.me?.id) toast(`Centro! Hai infangato ${p.info.name}`, { duration: 2500, icon: 'fango' });
                this.audio.play('mudhit', { x: p.ch.root.position.x, z: p.ch.root.position.z });
            }
        });
        N.on('friend:request', (f) => {
            this.audio.play('notify');
            toast(h('div', {}, h('b', {}, f.name), ' vuole essere tuo amico'), { kind: 'ok', actions: [
                { label: 'Accetta', primary: true, fn: () => this.panels.act('friend:respond', { id: f.id, accept: true }) },
                { label: 'Rifiuta', fn: () => this.net.request('friend:respond', { id: f.id, accept: false }) }] });
        });
        N.on('friend:status', (f) => {
            const fr = this.me?.friends?.find(x => x.id === f.id);
            if (fr) fr.online = f.online;
            toast(`${f.name} ${f.online ? 'è approdato sull\'isola' : 'ha lasciato l\'isola'}`, { duration: 3000, kind: f.online ? 'ok' : 'info', icon: 'handshake' });
            this.panels.refresh(['amici']);
        });
        N.on('card:received', (c) => {
            this.audio.play('notify');
            toast(h('div', {}, h('b', {}, c.name), ` ti ha inviato la sua card "${c.title}"!`), { kind: 'ok', actions: [{ label: 'Apri l\'album', primary: true, fn: () => this.openPanel('collezione') }] });
        });
        N.on('session:invite', (s) => {
            this.audio.play('notify');
            toast(h('div', {}, h('b', {}, s.from), ' ti invita nella sua sessione privata'), { kind: 'ok', actions: [
                { label: 'Entra', primary: true, fn: async () => { const r = await this.net.request('session:join', { room: s.room }); if (!r.ok) toast(r.msg, { kind: 'bad' }); } },
                { label: 'No grazie' }] });
        });
        // duelli
        N.on('duel:invite', (d) => {
            this.audio.play('notify');
            toast(h('div', {}, h('b', {}, d.from.name), ` (gloria ${d.from.rating}) ti sfida a duello nell'Arena!`, d.stake ? h('div', {}, `Posta: ${d.stake} Sputnik Coin a testa`) : null), {
                kind: 'duel', actions: [
                    { label: 'Accetta', primary: true, fn: async () => { const r = await this.net.request('duel:respond', { cid: d.cid, accept: true }); if (!r.ok) toast(r.msg, { kind: 'bad' }); } },
                    { label: 'Rifiuta', fn: () => this.net.request('duel:respond', { cid: d.cid, accept: false }) }],
            });
        });
        N.on('duel:announce', (d) => {
            this.duels.set(d.id, d);
            this.renderTicker();
            for (const s of ['a', 'b']) { const p = this.players.get(d[s].id); if (p) { p.info.duel = true; p.updateTag(); } }
            if (d.a.id === this.me?.id || d.b.id === this.me?.id) return;
            this.audio.play('notify');
            toast(h('div', {}, h('b', {}, `${d.a.name} contro ${d.b.name}`), h('div', {}, 'Si combatte nell\'Arena: hai 15 secondi per scommettere.')), {
                kind: 'duel', duration: 14000, actions: [{ label: 'Guarda e scommetti', primary: true, fn: () => this.watchDuel(d.id) }],
            });
        });
        N.on('duel:update', (u) => {
            const d = this.duels.get(u.id);
            if (!d) return;
            if (u.phase === 'done') {
                this.duels.delete(u.id);
                for (const s of ['a', 'b']) { const p = this.players.get(d[s].id); if (p) { p.info.duel = false; p.updateTag(); } }
            } else { d.phase = u.phase; if (u.pool) d.pool = u.pool; }
            this.renderTicker();
        });
        N.on('duel:pool', (u) => {
            const d = this.duels.get(u.id);
            if (d) { d.pool = u.pool; d.spectators = u.spectators; }
            if (this.duel?.info.id === u.id) this.duel.updatePool(u.pool, u.spectators);
        });
        N.on('duel:start', (info) => this.enterDuel(info, 'fighter', info.side));
        N.on('duel:begin', ({ id, gear }) => { if (this.duel?.info.id === id) { this.duel.info.phase = 'fight'; this.duel.onBegin(gear); } });
        N.on('duel:state', (s) => this.duel?.pushSnap(s));
        // lo scambio fra giocatori
        N.on('trade:invite', (t) => {
            toast(h('div', {}, h('b', {}, `${t.from.name} ti propone uno scambio`),
                h('div', { class: 'btn-row', style: { marginTop: '6px' } },
                    h('button', { class: 'btn btn-sm btn-primary', onclick: async (e) => { e.target.closest('.toast')?.remove(); const r = await this.net.request('trade:answer', { id: t.id, yes: true }); if (!r.ok) toast(r.msg, { kind: 'bad' }); } }, 'Apri il tavolo'),
                    h('button', { class: 'btn btn-sm', onclick: (e) => { e.target.closest('.toast')?.remove(); this.net.request('trade:answer', { id: t.id, yes: false }); } }, 'No, grazie'))), { icon: 'handshake', duration: 28000 });
            this.audio.play('notify');
        });
        N.on('trade:state', (t) => { this.trade = t; if (this.panels.current === 'scambio') this.panels.render(); else this.openPanel('scambio'); });
        N.on('trade:closed', (t) => {
            this.trade = null;
            if (this.panels.current === 'scambio') this.panels.close();
            if (t.why === 'done') { toast('Scambio fatto: controlla la bisaccia', { kind: 'coin', icon: 'handshake' }); this.audio.play('coin'); }
            else toast(t.why || 'Scambio chiuso', { icon: 'handshake' });
        });
        N.on('duel:end', (r) => { if (this.duel?.info.id === r.id) { this.duel.showResult(r); this.wearNews(r.wear?.[this.duel.side], r.rent?.[this.duel.side]); this.petNews(r.pet?.[this.duel.side]); } });
        N.on('duel:cancel', (c) => { if (this.duel?.info.id === c.id) { toast(`Duello annullato: ${c.reason}`, { kind: 'bad' }); this.exitDuel(); } });
        N.on('bet:result', (b) => {
            if (b.won) { toast(h('div', {}, h('b', {}, 'Scommessa vinta!'), ` Avevi puntato ${b.amount} su ${b.name}: il banco te ne paga ${b.payout}.`), { kind: 'coin', duration: 8000 }); this.audio.play('coin'); }
            else toast(h('div', {}, h('b', {}, 'Scommessa persa.'), ` Ha vinto ${b.name}: addio ${b.amount} Sputnik Coin.`), { kind: 'bad', duration: 8000 });
        });
        // voice
        N.on('voice:offer', ({ from, signal }) => this.answerPeer(from, signal));
        N.on('voice:answer', ({ from, signal }) => { const p = this.peers.get(from); if (p) try { p.peer.signal(signal); } catch { /* ok */ } });
    }
    setNet(ok) { $('#net-dot')?.classList.toggle('ok', ok); $('#net-dot')?.classList.toggle('bad', !ok); }

    // --- SESSIONI PRIVATE ---
    async createSession() {
        const r = await this.net.request('session:create');
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        toast('La vostra isola privata è pronta: invita gli amici dalla Compagnia.', { kind: 'ok', icon: 'lock' });
        this.panels.refresh(['amici']);
    }
    async leaveSession() {
        const r = await this.net.request('session:leave');
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.panels.refresh(['amici']);
    }

    // --- DUELLI ---
    // l'arma in mano e quella di riserva, con i colpi che restano
    weaponLoad() {
        const me = this.me, inv = me?.inventory || [];
        const w = inv.find(i => i.uid === me?.equipment?.weapon && i.kind === 'weapon');
        const r = inv.find(i => i.uid === me?.reserve && i.kind === 'weapon' && !i.broken && i.uid !== w?.uid);
        const reserve = r?.spec || RESERVE_WEAPON;
        if (!w || me.offline) return { reserve, dur: null };
        if (w.broken) return { reserve, dur: null, weapon: reserve };
        return { reserve, dur: weaponWearLeft(w) };
    }
    toastPad(name, on) { toast(on ? `Controller collegato: ${String(name).split('(')[0].trim()}. I pulsanti si cambiano in Opzioni → Comandi.` : 'Controller scollegato', { icon: 'swords', duration: 5000 }); }
    petNews(r) {
        const pet = this.me?.pet;
        if (!r || !pet) return;
        const P = PETS[pet.sp];
        if (r.up) toast(h('div', {}, h('b', {}, `${pet.name} sale al livello ${r.lv}!`), h('div', {}, 'Più forte, e si stanca un po\' meno.')), { kind: 'coin', icon: P.icon, duration: 7000 });
        if (r.tired) toast(h('div', {}, h('b', {}, `${pet.name} è sfinito`), h('div', {}, 'Non ti aiuterà più finché Sàlvia non lo cura, alla Stalla delle Nebbie.')), { kind: 'bad', icon: P.icon, duration: 8000 });
    }
    wearNews(w, rent) {
        if (w?.broken) toast(h('div', {}, h('b', {}, 'La tua arma si è spezzata'), h('div', {}, 'Portala da Mastro Brace, alla Forgia: finché non è aggiustata combatterai con la riserva.')), { kind: 'bad', icon: 'anvil', duration: 9000 });
        else if (w && w.left < 40) toast(`La tua arma è consumata: ancora ${w.left} colpi, poi si spezza. Mastro Brace la aggiusta.`, { icon: 'anvil', duration: 7000 });
        if (rent > 0) toast(`Noleggio dello spogliatoio: +${rent} monete (il tuo, più quello dell'avversario)`, { kind: 'coin', duration: 6000 });
    }
    myFighterInfo() {
        const W = this.weaponLoad(), look = W.weapon ? { ...this.look(), weapon: W.weapon } : this.look();
        return { dur: W.dur, reserve: W.reserve, pet: this.me?.offline ? null : petDuel(this.me?.pet), petSp: this.me?.pet?.sp, ...this._fighterInfo(look) };
    }
    _fighterInfo(look) {
        return { id: this.me.id, name: this.me.name, appearance: this.me.appearance, look, element: this.me.card?.element || 'palude', rating: this.me.rating, level: this.me.level || 1, talents: this.me.talents, gear: this.gear(), gearPlus: this.gearPlus(), seals: this.me.sealsOn || [], grade: this.me.grade || 0, cardImage: this.local.cardImage, gym: this.me.gym?.lv || 0, food: foodMods(this.me.food) };
    }
    enterDuel(info, role, side) {
        this.fishing?.stop(true);
        if (this.duel) this.exitDuel(true);
        this.panels.close();
        document.exitPointerLock?.();
        this.keys = {};
        if (role !== 'spectator') this.standUp();
        this.mode = 'duel';
        $('#hud').classList.add('duel-mode');
        $('#click-to-play').classList.add('hidden');
        this.duel = new DuelView(this, info, { role, side, botLevel: this.practiceLevel });
        this.audio.setBattle(true);
    }
    exitDuel(silent) {
        if (!this.duel) return;
        if (this.duel.role === 'spectator') this.net.request('duel:unwatch');
        this.duel.dispose();
        if (!silent) this.audio.setBattle(false);
        this.duel = null;
        this.mode = 'world';
        $('#hud').classList.remove('duel-mode');
        if (!IS_MOBILE && !silent) this.relock();
        if (IS_MOBILE) $('#mobile-controls').classList.remove('hidden');
    }
    async watchDuel(id) {
        const r = await this.net.request('duel:watch', { id });
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.enterDuel({ ...r.duel, snapshot: r.snapshot }, 'spectator');
    }
    startPractice(level = 1) {
        this.practiceLevel = level;
        const el = ELEMENT_IDS[Math.floor(Math.random() * ELEMENT_IDS.length)];
        const types = Object.keys(WEAPON_TYPES).filter(t => t !== 'pugni');
        const ghost = {
            id: 'fantasma', name: 'Il Fantasma', element: el, rating: Math.round(800 + level * 300), level: Math.round(level * 4),
            appearance: { ...randomAppearance(), species: 'spettro', eyes: 'luminosi', eyeColor: ELEMENTS[el].glow, top: '#1a1030' },
            look: { weapon: { type: types[Math.floor(Math.random() * types.length)], material: level > 1.2 ? 'ossidiana' : 'ferro', handle: 'osso', gem: 'nessuna', name: 'Lama Spettrale' }, cape: 'mantello_nero' },
            gear: ['mantello_nero'],
            cardImage: null,
        };
        const pts = Math.max(0, ghost.level - 1);
        ghost.talents = { forza: Math.ceil(pts / 2), tempra: Math.floor(pts / 2), maestria: 0 };
        this.practiceEl = el;
        this.localKind = 'practice';
        this.enterDuel({ id: 'practice', a: this.myFighterInfo(), b: ghost, phase: 'fight' }, 'local', 'a');
    }
    restartPractice() { this.exitDuel(true); this.startPractice(this.practiceLevel); }
    async foeDone(ev, data) {
        const r = await this.net.request(ev, data);
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        const loot = Object.entries(r.loot || {}).filter(([, n]) => n).map(([k, n]) => `+${n} ${MAT_INFO[k].name}`);
        if (r.xp) loot.unshift(`+${r.xp} esperienza`);
        if (r.won && loot.length) toast(loot.join(' · '), { kind: 'ok', icon: r.king ? 'crown' : 'skull', duration: 6000 });
        if (r.cleared) this.gravesCleared(r.cleared);
        if (!r.won && ev === 'graves:skeleton') toast('Il Becchino ricopre le tombe: per oggi il Prato dei Morti è chiuso.', { icon: 'skull', duration: 6000 });
    }
    gravesCleared(c) {
        this.audio.play('special');
        toast(h('div', {}, h('b', {}, 'Hai ripulito il Prato dei Morti!'), h('div', {}, `Il Becchino ti regala ${c.ossa} Ossa Antiche, una Pergamena Benedetta e ${c.coins} monete. +${c.xp} esperienza.`)), { kind: 'coin', icon: 'skull', duration: 10000 });
    }

    // --- I LUOGHI DELL'ISOLA ---
    // --- VIAGGI IN BARCA (Libro II): Molo ⇄ Faro Spento ---
    async travel(dest) {
        if (this.traveling || this.mode !== 'world') return;
        this.traveling = true;
        if (this.player.sit) this.standUp();
        let veil = $('#travel-veil');
        if (!veil) {
            veil = h('div', { id: 'travel-veil' }, h('div', { class: 'tv-text' }));
            veil.style.cssText = 'position:fixed;inset:0;z-index:55;background:#07030c;opacity:0;pointer-events:none;transition:opacity .8s ease;display:flex;align-items:center;justify-content:center;';
            veil.firstChild.style.cssText = 'font-family:var(--display,serif);color:#d9c9a0;font-size:clamp(18px,3vw,28px);letter-spacing:.06em;text-shadow:0 2px 8px #000;opacity:.85;text-align:center;padding:0 24px;';
            document.body.append(veil);
        }
        const toFaro = dest === 'faro', toRelitto = dest === 'relitto', toRiva = dest === 'riva', spot = typeof dest === 'object' ? dest : null;
        veil.firstChild.textContent = spot ? spot.text : toFaro ? 'Il remo entra nell\'acqua senza fare rumore…' : toRelitto ? 'Il Traghettatore rema verso sud-ovest, a testa bassa, come chi va a trovare un morto…' : toRiva ? 'Remate dentro il fascio d\'oro. Ai lati la nebbia è un muro, e dentro il muro qualcuno chiama dei nomi…' : 'La nebbia si richiude dietro la barca…';
        veil.style.pointerEvents = 'auto';
        veil.style.opacity = '1';
        this.audio.play?.(spot ? 'wood' : 'splash');
        await new Promise(r => setTimeout(r, 900));
        try {
            let T;
            if (spot) T = spot;
            else if (toRiva) {
                const { rivaArrival } = await import('./regions/riva.js');
                T = rivaArrival();
                await this.stream?.ensureAt(T.x, T.z);
            } else if (toRelitto) {
                const { relittoArrival } = await import('./regions/relitto.js');
                T = relittoArrival();
                await this.stream?.ensureAt(T.x, T.z);
            } else if (toFaro) {
                const { faroArrival } = await import('./regions/faro.js');
                T = faroArrival();
                await this.stream?.ensureAt(T.x, T.z);      // il molo del faro deve esserci prima di scendere
            } else T = { x: 0.4, z: 93.5, yaw: Math.PI, camYaw: 0 };
            const P = this.player;
            P.pos.set(T.x, this.world.groundAt(T.x, T.z, T.feet ?? 3), T.z);
            P.vel.set(0, 0, 0);
            P.yaw = T.yaw; this.cam.yaw = T.camYaw;
            P.lastSent = null; P.lastSend = 0;
            this.myChar.root.position.copy(P.pos);
            await new Promise(r => setTimeout(r, 900));
        } finally {
            veil.style.opacity = '0';
            veil.style.pointerEvents = 'none';
            this.traveling = false;
        }
        if (toRiva && !this.local.rivaVista) {
            this.local.rivaVista = true; this.saveLocal();
            toast(h('div', {}, h('b', {}, 'La Riva di Là'), h('div', {}, 'Il Traghettatore lega la barca al pontile e non scende. «Io aspetto qui» dice. «Di là non ci metto piede. Non ancora.»')), { icon: 'lantern', duration: 9000 });
        }
        const first = !this.local.faroVisto && toFaro;
        if (first) {
            this.local.faroVisto = true; this.saveLocal();
            toast(h('div', {}, h('b', {}, 'Il Faro Spento'), h('div', {}, 'Il Traghettatore non ha detto una parola per tutto il viaggio. Solo, scendendo, ti è sembrato di sentirlo sussurrare: «Lei aspetta da più tempo di me».')), { icon: 'lantern', duration: 9000 });
        }
    }
    updateThreadNow() { updateThread(this); }
    // la scala del faro: centotredici gradini, raccontati in un respiro
    climbFaro(up) {
        const F = this.faroInfo;
        if (!F) return;
        const T = up ? F.gallery : F.door;
        this.travel({ ...T, feet: T.y + 0.5, camYaw: up ? T.yaw : T.yaw + Math.PI,   // in cima la telecamera sta fuori dalla ringhiera e guarda la lanterna
            text: up ? 'Centotredici gradini, al buio. A metà, qualcosa ti respira sul collo…' : 'Giù per la scala a chiocciola, contando i gradini al contrario…' });
    }
    async faroDoor() {
        if (await l2Door(this) !== false) return;
        this.audio.play('ui');
        toast(h('div', {}, h('b', {}, 'La porta del faro è chiusa'), h('div', {}, 'Dall\'altra parte qualcosa respira, piano. La serratura ha la forma di una corona spezzata: forse da qualche parte, sull\'isola, qualcuno sta ancora forgiando la chiave giusta.')), { icon: 'lock', duration: 9000 });
    }

    async talkTo(id) {
        if (!this.net.connected || !this.helloDone) return this.openPanel('npc', { id });
        const r = await this.net.request('npc:talk', { id });
        this.npcs?.greet(id);
        this.openPanel('npc', { id, ...(r.ok ? r : {}) });
        if (!storyVoice(this, id)) this.npcSay(id);
    }
    // il personaggio dice la battuta che il pannello sta mostrando, con la sua voce
    npcSay(id) {
        const N = NPCS[id];
        if (N) this.audio.voice(id, this.panels.npcLineText || N.lines[0]);
    }
    // chi guarda una puntata dai quadri del cortile riceve qualche moneta
    async watchEpisode(ep) {
        if (!this.net.connected || !this.helloDone) return;
        const r = await this.net.request('quadro:view', { video: ep.video });
        if (r.ok && r.capped && !this.quadriCapped) { this.quadriCapped = true; toast('Per oggi i quadri ti hanno già dato tutte le monete: domani ricominciano', { icon: 'portrait', duration: 4000 }); }
        if (!r.ok || !r.coins) return;
        this.audio.play('coin');
        if (r.first) toast(h('div', {}, h('b', {}, `Prima visione: +${r.coins} Sputnik Coin`), h('div', {}, `«${ep.title}» · hai visto ${r.seen} ${r.seen === 1 ? 'puntata' : 'puntate'} su ${r.total}`)), { kind: 'coin', icon: 'portrait', duration: 6000 });
        else toast(`Rivedi «${ep.title}»: +${r.coins} Sputnik Coin`, { kind: 'coin', icon: 'portrait', duration: 3500 });
    }
    async readTablet(el) {
        if (!this.net.connected || !this.helloDone) return this.openPanel('tavoletta', { el });
        const r = await this.net.request('tablet:read', { id: el });
        this.audio.play('tablet');
        if (r.ok && r.first) this.audio.play(r.all ? 'special' : 'coin', { delay: 0.9 });
        this.openPanel('tavoletta', { el, ...(r.ok ? r : {}) });
    }
    async digGrave(k) {
        if (!this.net.connected || !this.helloDone) return toast('Il portale è chiuso: il Becchino tiene il registro sul server', { kind: 'bad' });
        if ((this.me.level || 1) < GRAVES_LEVEL) return toast(`Il Becchino presta la vanga dal livello ${GRAVES_LEVEL}`, { kind: 'bad' });
        if (this.digging) return;
        this.digging = true;
        this.myChar.play('heavy', 0.6);
        this.audio.play('dig');
        const r = await this.net.request('graves:dig', { k });
        this.digging = false;
        if (!r.ok) return toast(r.msg, { kind: 'bad', duration: 3000 });
        this.audio.play('dig', { delay: 0.25 });
        if (r.cursed) {
            this.audio.play('bones', { delay: 0.3 });
            toast(h('div', {}, h('b', {}, 'Tomba maledetta!'), h('div', {}, 'Uno scheletro salta fuori dalla terra e ti sfida.')), { kind: 'bad', icon: 'skull', duration: 4000 });
            setTimeout(() => { if (this.mode === 'world') this.startSkeleton(); }, 1400);
            return;
        }
        const loot = Object.entries(r.loot || {}).filter(([, n]) => n).map(([key, n]) => `+${n} ${MAT_INFO[key].name}`);
        if (r.coins) loot.push(`+${r.coins} monete`);
        toast(h('div', {}, h('b', {}, r.n ? `L'epitaffio dice: ${r.n} ${r.n === 1 ? 'tomba maledetta' : 'tombe maledette'} qui intorno` : 'Epitaffio sereno: nessuna tomba maledetta qui intorno'), loot.length ? h('div', {}, loot.join(' · ')) : h('div', {}, 'Solo terra e vermi.')), { icon: 'skull', duration: 4500 });
        if (r.cleared) this.gravesCleared(r.cleared);
    }
    async wish() {
        if (!this.net.connected || !this.helloDone) return toast('Il portale è chiuso', { kind: 'bad' });
        const r = await this.net.request('fountain:wish', {});
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.myChar.play('throw', 0.5);
        this.audio.play('wish');
        setTimeout(() => { this.audio.play(r.wish === 'xp' || r.wish === 'pergamena' ? 'special' : 'coin'); toast(h('div', {}, h('b', {}, 'La Fontana dei Desideri'), h('div', {}, r.text)), { kind: 'coin', icon: 'wave', duration: 7000 }); }, 700);
    }
    phoneRing() {
        this.world?.setPhoneRing(true);
        toast(h('div', {}, h('b', {}, 'Squilla il telefono bianco!'), h('div', {}, 'È sul tavolino della Stanza Bianca: rispondi con E.')), { icon: 'letter', duration: 7000 });
        clearInterval(this.ringT);
        let n = 0;
        // il telefono squilla dal tavolino: lo senti più forte man mano che ti avvicini
        const ring = () => { this.audio.play('phone', { x: PHONE_SPOT.x, z: PHONE_SPOT.z, range: 45 }); this.audio.play('phone', { vol: 0.25 }); if (++n > 12) clearInterval(this.ringT); };
        ring(); this.ringT = setInterval(ring, 1800);
    }
    async answerPhone() {
        const r = await this.net.request('phone:answer', {});
        clearInterval(this.ringT);
        this.world?.setPhoneRing(false);
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.audio.voice('telefono', r.line);
        toast(h('div', {}, h('b', {}, r.line), h('div', {}, `Missione segreta: ${r.text}`)), { kind: 'ok', icon: 'letter', duration: 12000 });
    }
    // avversari del cimitero: lo scheletro di una tomba maledetta, le ondate della Veglia e il Re Annegato
    startFoe({ kind, name, botLevel, level, element, look, boss, height = 1, texts }) {
        this.localKind = kind; this.practiceLevel = botLevel; this.practiceEl = element;
        const pts = Math.max(0, level - 1);
        const foe = {
            id: kind, name, element, rating: 1000, level, boss, cardImage: null, gear: [look.cape, look.head].filter(Boolean),
            appearance: { ...randomAppearance(), species: 'scheletro', height, eyes: 'luminosi', eyeColor: kind === 'king' ? '#7fd8ff' : '#ff6a1a', mouth: 'zanne', top: '#1e1a22', bottom: '#14101a' },
            look, talents: { forza: Math.ceil(pts / 2), tempra: Math.floor(pts / 2), maestria: 0 },
        };
        this.enterDuel({ id: kind, a: this.myFighterInfo(), b: foe, phase: 'fight', noRematch: true, texts }, 'local', 'a');
    }
    startSkeleton() {
        const L = this.me.level || 1, els = ELEMENT_IDS;
        this.audio.play('bones');
        this.startFoe({ kind: 'skeleton', name: 'Scheletro Inquieto', botLevel: 0.8 + Math.min(1, L / 25) * 0.6, level: L, element: els[Math.floor(Math.random() * els.length)],
            look: { weapon: { type: Math.random() < 0.5 ? 'falce' : 'spada', material: 'osso', handle: 'osso', gem: 'nessuna', name: 'Lama d\'Osso' } },
            texts: ['Lo scheletro torna a dormire nella sua tomba.', 'Lo scheletro ti rincorre fino al cancello: il Becchino ricopre le tombe.'] });
    }
    startVeglia(wave) {
        const els = ELEMENT_IDS;
        this.startFoe({ kind: 'veglia', name: `Morto della Veglia ${wave}`, botLevel: 0.8 + wave * 0.12, level: Math.min(30, 8 + wave * 2), element: els[Math.floor(Math.random() * els.length)],
            look: { weapon: { type: ['spada', 'ascia', 'lancia', 'falce'][wave % 4], material: wave > 5 ? 'ossidiana' : 'osso', handle: 'osso', gem: 'nessuna', name: 'Arma dei Morti' }, head: wave > 6 ? 'elmo' : null },
            texts: [`L'ondata ${wave} torna sotto terra.`, 'I morti ti respingono fuori dal cimitero.'] });
    }
    startKing() {
        this.audio.play('roar');
        setTimeout(() => this.audio.voice('re', 'Chi osa svegliare il Re della laguna?'), 900);
        this.startFoe({ kind: 'king', name: KING.name, botLevel: 1.1, level: 18, element: 'ghiaccio', boss: { hp: KING.hp, atk: KING.atk }, height: 1.15,
            look: { head: 'corona', cape: 'mantello_regale', weapon: { type: 'lancia', material: 'argento', handle: 'oro', gem: 'zaffiro', name: 'Tridente del Re' } },
            texts: ['Il Re Annegato si sbriciola in acqua salata. Il suo cuore smette di battere... quasi.', 'Il Re Annegato torna nella laguna, ridendo.'] });
    }
    async practiceDone(won) {
        if (!this.net.connected || !this.helloDone) return;
        const F = this.duel?.sim?.f?.[this.duel.side || 'a'];
        if (F && (F.used > 0 || this.me?.pet)) this.net.request('weapon:wear', { used: F.dur != null ? F.used : 0, broken: F.dur != null && F.broken, fought: true, won: !!won }).then(r => { if (r.ok) { this.wearNews(r.wear); this.petNews(r.pet); } });
        const kind = this.localKind || 'practice';
        if (kind === 'skeleton') return this.foeDone('graves:skeleton', { won });
        if (kind === 'veglia' || kind === 'king') return this.foeDone('veglia:end', { won });
        if (kind === 'cripta') return this.storyBoss(won);
        if (kind === 'faro') return this.l2?.bossDone(won);
        if (kind === 'gente') return genteDone(this, won);
        const tier = this.practiceLevel < 0.8 ? 1 : this.practiceLevel < 1.3 ? 2 : 3;
        const r = await this.net.request('practice:done', { tier, won, el: this.practiceEl });
        if (r.ok && r.xp) toast(`+${r.xp} esperienza dall'allenamento${r.ess ? ` e un'${MATS[r.ess].name}` : ''}`, { kind: 'ok', icon: r.ess ? 'vial' : 'star', duration: 3500 });
        else if (r.msg) toast(r.msg, { duration: 3500 });
    }
    // Frammenti di runa e fuochi fatui
    async gatherPick(it) {
        if (!this.net.connected || !this.helloDone) return toast('Il portale è chiuso: la raccolta si salva sul server', { kind: 'bad' });
        if (this.picking) return;
        this.picking = true;
        const r = await this.net.request('gather:pick', { id: it.node });
        this.picking = false;
        if (!r.ok) { toast(r.msg, { kind: 'bad', duration: 2500 }); return; }
        if (r.ingr) {   // il Bosco che Profuma: va nella dispensa di Nonna Lux
            this.myChar.play('light', 0.4); this.audio.play('pick');
            const I = INGR[r.kind];
            toast(r.got ? '+' + r.got + ' ' + I.name + ' nella dispensa' + (r.xp ? ' · +' + r.xp + ' esperienza' : '') : 'Per oggi qui hai raccolto abbastanza: il bosco ha bisogno di ricrescere', { kind: r.got ? 'ok' : 'info', icon: I.icon, duration: 2600 });
            return;
        }
        this.world.gatherFx(it.node);
        this.myChar.play('light', 0.4);
        this.audio.play('pick');
        if (r.got) this.audio.play('coin', { delay: 0.1 });
        const M = MATS[r.kind];
        toast(r.got ? `+${r.got} ${M.name}${r.xp ? ` · +${r.xp} esperienza` : ''}` : r.kind === 'ecto' ? 'Il fuoco fatuo ti si scioglie tra le dita: per oggi ne hai presi tanti' : 'Il frammento si sbriciola: per oggi ne hai raccolti tanti',
            { kind: r.got ? 'ok' : 'info', icon: M.icon, duration: 2600 });
        if (r.seal) { this.audio.play('special'); toast(h('div', {}, h('b', {}, `Hai trovato il ${SEALS[r.seal].name}!`), h('div', {}, `${SEALS[r.seal].desc} Incastonalo sulla carta all'Altare.`)), { kind: 'coin', icon: SEALS[r.seal].icon, duration: 9000 }); }
    }
    // Libro V · l'isola cambia epoca: dissolvenza al bianco, i pezzi di oggi si spengono (o tornano),
    // le regioni dell'altra epoca se ne vanno, si aspetta quella nuova, poi il bianco si scioglie
    async changeEra(era, again = false) {
        const W = this.world;
        if (!W || W.era === era) return;
        const veil = this.eraVeil ||= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'era-veil' }));
        veil.style.cssText = 'position:fixed;inset:0;background:#fffaf0;opacity:0;transition:opacity .6s ease;pointer-events:none;z-index:90';
        void veil.offsetWidth;
        veil.style.opacity = '1';
        await new Promise(r => setTimeout(r, 620));
        const t0 = performance.now();
        this.stream.setEra(era);
        this.world.setEra(era, (o, on) => this.stream.suppress(o, on));
        for (const I of this.interiors?.list || []) if (I.id === 'forgia' || I.id === 'sartoria') I.off = era === 'sirika';
        for (const I of this.interiors?.list || []) if (I.era) I.off = I.era !== era;
        this.env.sirika = era === 'sirika';
        this.refreshKid();
        this.epoca?.arrive(again ? era : null);      // il giocatore passa dalla cripta alla chiesa (o dalla casetta alla cripta) dietro il bianco
        this.l2?.refresh();
        this.robW?.refresh();      // i segni del ramo di Rob sono dell'isola di oggi
        const P = this.player?.pos;
        if (P) await this.stream?.ensureAt(P.x, P.z);
        this.eraSwapMs = Math.round(performance.now() - t0);
        veil.style.opacity = '0';
        this.startChiesaIfPending();
    }

    renderTicker() {
        const box = $('#duel-ticker');
        if (!box) return;
        box.replaceChildren(...[...this.duels.values()].slice(0, 3).map(d => h('div', { class: 'ticker', html: iconSVG('swords') },
            h('b', {}, `${d.a.name} contro ${d.b.name}`), h('div', { class: 'sub' }, d.phase === 'betting' ? 'Scommesse aperte' : 'Si combatte nell\'Arena'),
            d.a.id === this.me?.id || d.b.id === this.me?.id ? null : h('button', { class: 'btn btn-sm', onclick: () => this.watchDuel(d.id) }, d.phase === 'betting' ? 'Guarda e punta' : 'Guarda'))));
    }

    // --- PANNELLI ---
    openPanel(id, arg) { if (this.mode === 'world') this.panels.open(id, arg); }
    onPanelOpen() { document.exitPointerLock?.(); this.keys = {}; $('#click-to-play').classList.add('hidden'); }
    // chiudendo un pannello si torna a guardare col mouse, senza il menu (il click o il tasto valgono come gesto)
    onPanelClose() { if (this.mode === 'world' && !IS_MOBILE) this.relock(); }
    relock() {
        if (this.noLock || this.locked || IS_MOBILE || this.mode !== 'world' || this.panels.isOpen) return;
        try { const p = this.renderer.domElement.requestPointerLock?.(); if (p?.catch) p.catch(() => {}); } catch { /* serve un click */ }
    }

    // --- INPUT ---
    setupInput() {
        const canvas = this.renderer.domElement;
        // Se il browser non permette il blocco del puntatore, si guarda trascinando col mouse
        const lock = () => {
            if (this.mode !== 'world' || this.panels.isOpen || IS_MOBILE) return;
            $('#click-to-play').classList.add('hidden');
            if (this.noLock) return;
            try {
                const p = canvas.requestPointerLock?.();
                if (p?.catch) p.catch(() => { this.noLock = true; });
            } catch { this.noLock = true; }
        };
        $('#click-to-play').addEventListener('click', lock);
        canvas.addEventListener('click', lock);
        // ogni volta che è il gioco a liberare il puntatore (pannelli, chat, mappa, pesca...) non serve il menu:
        // solo ESC, che il browser gestisce da sé, lo fa ricomparire
        const exitLock = document.exitPointerLock?.bind(document);
        if (exitLock) document.exitPointerLock = () => { this.quietUnlock = performance.now(); return exitLock(); };
        canvas.addEventListener('mousedown', (e) => { if (!this.locked) this.dragLook = { x: e.clientX, y: e.clientY }; });
        addEventListener('mouseup', () => { this.dragLook = null; });
        document.addEventListener('mousemove', (e) => {
            if (this.locked || !this.dragLook || !e.buttons || this.mode !== 'world') return;
            const s = 0.005 * (this.local.settings.sens || 1);
            this.cam.yaw -= (e.clientX - this.dragLook.x) * s;
            this.cam.pitch = Math.max(this.cam.first ? -1.3 : -0.45, Math.min(1.25, this.cam.pitch + (e.clientY - this.dragLook.y) * s));
            this.dragLook = { x: e.clientX, y: e.clientY };
        });
        document.addEventListener('pointerlockchange', () => {
            this.locked = document.pointerLockElement === canvas;
            $('#crosshair').classList.toggle('hidden', !this.locked);
            if (this.locked) { $('#click-to-play').classList.add('hidden'); return; }
            // cambiare finestra (Alt+Tab, un'altra app) libera il puntatore senza menu: si torna cliccando
            const quiet = performance.now() - (this.quietUnlock || 0) < 700;
            setTimeout(() => {
                const show = !quiet && !this.locked && document.hasFocus() && !document.hidden && !this.panels.isOpen && this.mode === 'world' && !IS_MOBILE;
                $('#click-to-play').classList.toggle('hidden', !show);
            }, 160);
        });
        document.addEventListener('mousemove', (e) => {
            if (!this.locked) return;
            const s = 0.0024 * (this.local.settings.sens || 1);
            this.cam.yaw -= e.movementX * s;
            this.cam.pitch = Math.max(this.cam.first ? -1.3 : -0.45, Math.min(1.25, this.cam.pitch + e.movementY * s));
        });
        document.addEventListener('mousedown', (e) => {
            if (this.locked && this.mode === 'world' && e.button === 0) { this.myChar.play('light', 0.45); this.audio.play('swing'); }
        });
        canvas.addEventListener('wheel', (e) => { this.cam.wantDist = Math.max(2.2, Math.min(11, this.cam.wantDist * (1 + e.deltaY * 0.001))); }, { passive: true });
        const chat = $('#chat-input');
        chat.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                const t = chat.value.trim();
                if (t) { if (this.net.connected) this.net.send('chat', { text: t }); else this.addChat(this.me.name, t + ' (offline)'); }
                chat.value = ''; chat.blur();
                if (!IS_MOBILE && !this.noLock) canvas.requestPointerLock?.()?.catch?.(() => { this.noLock = true; });
            } else if (e.key === 'Escape') chat.blur();
        });
        addEventListener('keydown', (e) => {
            if (this.mode !== 'world') return;
            if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); this.saveNow(true); return; }
            if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
                if (e.key === 'Escape') document.activeElement.blur();
                return;
            }
            if (this.panels.isOpen) { if (e.key === 'Escape') this.panels.close(); return; }
            if (!$('#bigmap').classList.contains('hidden')) { if (['Escape', 'KeyN'].includes(e.code) || e.key === 'Escape') this.toggleBigMap(false); else this.atlas?.key(e); return; }
            this.keys[e.code] = true;
            if (e.repeat) return;
            const P = { KeyI: 'inventario', KeyC: 'card', KeyO: 'amici', Tab: 'classifica', KeyK: 'collezione', KeyP: 'impostazioni', KeyL: 'maestria', KeyJ: 'bacheca' };
            if (P[e.code]) { e.preventDefault(); this.openPanel(P[e.code]); return; }
            switch (e.code) {
                case 'Enter': e.preventDefault(); document.exitPointerLock?.(); chat.focus(); break;
                case 'Space': e.preventDefault(); this.jump(); break;
                case 'KeyE': this.interact(); break;
                case 'KeyR': if (this.nearPlayer) this.openPanel('profilo', this.nearPlayer.info.id); break;
                case 'KeyF': this.throwMud(); break;
                case 'KeyV': this.cam.first = !this.cam.first; break;
                case 'KeyM': this.toggleMic(); break;
                case 'KeyB': this.audio.toggleMusic().then(on => { this.setMusicBtn(on); this.local.settings.musicOn = on; this.saveLocal(); }); break;
                case 'KeyN': this.toggleBigMap(true); break;
                case 'KeyG': this.openPanel('libro'); break;
            }
            if (EMOTES[e.code]) this.emote(EMOTES[e.code][0]);
        });
        addEventListener('keyup', (e) => { this.keys[e.code] = false; });
        addEventListener('blur', () => { this.keys = {}; });
    }
    setupMobile() {
        this.joy = { x: 0, y: 0 };
        if (window.nipplejs) {
            const m = nipplejs.create({ zone: $('#joystick-zone'), mode: 'static', position: { left: '50%', top: '50%' }, color: 'white' });
            m.on('move', (e, d) => { if (d.vector) { this.joy.x = d.vector.x; this.joy.y = d.vector.y; this.joy.run = d.force > 1.2; } });
            m.on('end', () => { this.joy.x = this.joy.y = 0; this.joy.run = false; });
            this.worldJoy = m;
        }
        let last = null;
        const skip = (t) => t.closest('#joystick-zone, .mob-btn, #chat, #profile-card, #power-card, #minimap-wrap, #panel-root, #duel-hud, .toast, #duel-ticker');
        document.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (!skip(t.target) && this.mode === 'world') last = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
        document.addEventListener('touchmove', (e) => {
            if (!last) return;
            for (const t of e.changedTouches) if (t.identifier === last.id) {
                this.cam.yaw -= (t.clientX - last.x) * 0.006;
                this.cam.pitch = Math.max(-0.45, Math.min(1.25, this.cam.pitch + (t.clientY - last.y) * 0.005));
                last.x = t.clientX; last.y = t.clientY;
            }
        }, { passive: true });
        document.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (last && t.identifier === last.id) last = null; });
        const tap = (id, fn) => $(id).addEventListener('touchstart', (e) => { e.preventDefault(); if (this.mode === 'world') fn(); }, { passive: false });
        tap('#mb-jump', () => this.jump());
        tap('#mb-use', () => this.interact());
        tap('#mb-mud', () => this.throwMud());
        tap('#mb-cam', () => { this.cam.first = !this.cam.first; });
    }

    jump() {
        const P = this.player;
        if (P.sit) return this.standUp();
        if (P.grounded) { P.vel.y = 8.4; P.grounded = false; this.audio.play('jump'); this.myChar.stop(); }
    }
    interact() {
        const it = this.nearInteract;
        if (!it) { if (this.nearPlayer) this.openPanel('profilo', this.nearPlayer.info.id); return; }
        const beat = (who) => { const b = storyBeat(this, who); return b && !['wait', 'early'].includes(b.kind); };
        if (it.act) return it.act();   // chi porta con sé cosa fare (Libro V: la cripta, la casetta, la casa di Lux)
        if (it.id === 'storia') storyInteract(this, it.who);
        else if (it.id === 'specchio') beat('specchio') ? this.openPanel('storia', { who: 'specchio' }) : this.editAppearance();
        else if (it.id === 'canto' && beat('pietre')) this.openPanel('storia', { who: 'pietre' });
        else if (it.id === 'quadro') {
            document.exitPointerLock?.();
            const ep = this.world.gallery.current(it.painting);
            window.open('https://www.youtube.com/watch?v=' + ep.video, '_blank', 'noopener');
            this.watchEpisode(ep);
        }
        else if (it.id === 'canale') { document.exitPointerLock?.(); window.open('https://www.youtube.com/@SputnikHomies', '_blank', 'noopener'); }
        else if (it.id === 'altare') this.openPanel('altare');
        else if (it.id === 'pesca') this.fishing.start();
        else if (it.id === 'raccogli') this.gatherPick(it);
        else if (it.id === 'npc') this.talkTo(it.npc);
        else if (it.id === 'tavoletta') this.readTablet(it.tab);
        else if (it.id === 'canto') this.canto.start();
        else if (it.id === 'tomba') this.digGrave(it.k);
        else if (it.id === 'fontana') this.wish();
        else if (it.id === 'telefono') this.answerPhone();
        else if (it.id === 'barca') this.travel(it.dest);
        else if (it.id === 'faro_porta') this.faroDoor();
        else if (it.id === 'l2spot') this.l2?.find(it.k);
        else if (it.id === 'robspot') this.robW?.find(it.k);
        else if (it.id === 'casa') this.casaEditor?.open();
        else if (it.id === 'baule') this.openPanel('baule');
        else if (it.id === 'palestra') this.openPanel('palestra');
        else if (it.id === 'rivano') this.openPanel('rivano', it.k);
        else if (it.id === 'rivagame') import('./regions/riva-vita.js').then(m => m.playRiva(this, it.k));
        else if (it.id === 'gym') this.palestra?.train(it.k);
        else if (it.id === 'cuccia') this.openPanel('cuccia');
        else if (it.id === 'errante') this.openPanel('errante', { id: it.k });
        else if (it.id === 'gente') this.openPanel('gente', { k: it.k });
        else if (it.id === 'cena_tavola') this.robW?.tavola();
        else if (it.id === 'faro_scendi') this.climbFaro(false);
        else if (it.id === 'siedi') this.player.sit === it.seat ? this.standUp() : this.sitDown(it.seat);
        else this.openPanel(it.id);
    }
    // poltrone della Stanza Bianca e panchine del giardino
    sitDown(seat) {
        const P = this.player;
        if (this.players.size && [...this.players.values()].some(p => p.anim === 4 && Math.hypot(p.target.x - seat.x, p.target.z - seat.z) < 0.3)) return toast('Qualcuno è già seduto qui', { kind: 'bad' });
        P.sit = seat; P.vel.set(0, 0, 0); P.grounded = true;
        P.pos.set(seat.x, seat.y, seat.z); P.yaw = seat.ry;
        this.myChar.stop();
    }
    standUp() {
        const P = this.player, s = P.sit;
        if (!s) return;
        P.sit = null;
        P.pos.set(s.x + Math.sin(s.ry) * 0.8, s.floor, s.z + Math.cos(s.ry) * 0.8);
    }
    emote(name) {
        this.myChar.play(name, EMOTE_DUR[name]);
        this.audio.play(name, { pitch: 1 / (this.me?.appearance?.height || 1) });
        this.net.send('emote', { e: name });
    }

    // --- FANGO (dal gioco originale) ---
    throwMud() {
        const P = this.player;
        if (P.mudCd > 0) return;
        P.mudCd = 0.6;
        this.myChar.play('throw', 0.5);
        this.audio.play('throw');
        const origin = P.pos.clone().add(new THREE.Vector3(Math.sin(P.yaw) * 0.4, 1.55, Math.cos(P.yaw) * 0.4));
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const target = this.raycaster.ray.at(35, new THREE.Vector3());
        const v = target.sub(origin).normalize().multiplyScalar(24);
        v.y += 2;
        this.spawnMud(origin, v, this.me.id);
        this.net.send('mud', { o: origin.toArray().map(n => +n.toFixed(2)), v: v.toArray().map(n => +n.toFixed(2)) });
    }
    spawnMud(o, v, owner) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.mudTex, transparent: true }));
        s.scale.set(0.5, 0.5, 1);
        s.position.copy(o);
        this.scene.add(s);
        this.mud.push({ s, v, owner, life: 3 });
    }
    updateMud(dt) {
        const me = this.player.pos;
        for (let i = this.mud.length - 1; i >= 0; i--) {
            const m = this.mud[i];
            m.v.y -= 12 * dt;
            m.s.position.addScaledVector(m.v, dt);
            m.life -= dt;
            let hit = false;
            const p = m.s.position;
            if (m.owner !== this.me.id && this.mode === 'world') {
                const dx = p.x - me.x, dz = p.z - me.z, dy = p.y - (me.y + 1);
                if (dx * dx + dz * dz < 0.5 && Math.abs(dy) < 1) {
                    hit = true;
                    this.net.send('mud:hit', { by: m.owner });
                    const el = $('#mud-splat');
                    el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
                    clearTimeout(this.splatT); this.splatT = setTimeout(() => el.classList.add('hidden'), 2500);
                    this.audio.play('mudhit');
                }
            } else {
                for (const rp of this.players.values()) {
                    const q = rp.ch.root.position;
                    if (rp.info.id !== m.owner && Math.hypot(p.x - q.x, p.z - q.z) < 0.7 && Math.abs(p.y - q.y - 1) < 1) { hit = true; break; }
                }
            }
            if (!hit && p.y < this.world.groundAt(p.x, p.z) + 0.1) hit = true;
            if (hit || m.life <= 0) { this.scene.remove(m.s); m.s.material.dispose(); this.mud.splice(i, 1); }
        }
    }

    // --- VOICE CHAT (WebRTC, solo nella stessa stanza) ---
    async toggleMic() {
        if (!this.localStream) {
            try {
                this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            } catch { toast('Il browser non concede il microfono', { kind: 'bad', icon: 'mic' }); return; }
            this.micOn = true;
            for (const id of this.players.keys()) this.callPeer(id);
        } else this.micOn = !this.micOn;
        this.localStream.getAudioTracks().forEach(t => { t.enabled = this.micOn; });
        const b = $('#btn-mic');
        b.classList.toggle('on', this.micOn);
        b.classList.toggle('off', !this.micOn);
        toast(this.micOn ? 'Voce accesa: chi ti sta vicino ti sente' : 'Voce spenta', { duration: 2000, icon: 'mic' });
    }
    makePeer(id, initiator) {
        if (typeof SimplePeer === 'undefined') return null;
        this.dropPeer(id);
        const peer = new SimplePeer({ initiator, trickle: false, stream: this.localStream || undefined });
        const entry = { peer, audio: null };
        peer.on('signal', (signal) => this.net.send(initiator ? 'voice:offer' : 'voice:answer', { to: id, signal }));
        peer.on('stream', (st) => { const a = new Audio(); a.srcObject = st; a.autoplay = true; a.play().catch(() => {}); entry.audio = a; });
        peer.on('error', () => this.dropPeer(id));
        peer.on('close', () => { if (this.peers.get(id) === entry) this.peers.delete(id); });
        this.peers.set(id, entry);
        return peer;
    }
    callPeer(id) { this.makePeer(id, true); }
    answerPeer(from, signal) { const p = this.makePeer(from, false); try { p?.signal(signal); } catch { /* ok */ } }
    dropPeer(id) { const e = this.peers.get(id); if (!e) return; try { e.peer.destroy(); } catch { /* ok */ } if (e.audio) e.audio.srcObject = null; this.peers.delete(id); }
    destroyPeers() { for (const id of [...this.peers.keys()]) this.dropPeer(id); }
    updateVoiceVolumes() {
        for (const [id, e] of this.peers) {
            const p = this.players.get(id);
            if (e.audio && p) e.audio.volume = Math.max(0, Math.min(1, 1.15 - p.distTo(this.player.pos) / 35));
        }
    }

    // --- HUD ---
    setupHud() {
        document.querySelectorAll('#profile-card [data-panel]').forEach(b => b.addEventListener('click', () => this.openPanel(b.dataset.panel)));
        $('#btn-mic').onclick = () => this.toggleMic();
        $('#btn-music').onclick = () => this.audio.toggleMusic().then(on => { this.setMusicBtn(on); this.local.settings.musicOn = on; this.saveLocal(); });
        $('#btn-save').onclick = () => this.saveNow(true);
        $('#story-thread').onclick = () => this.openPanel('libro');
        this.autoSaveT = setInterval(() => this.saveNow(false), 60000);
        document.addEventListener('visibilitychange', () => { if (document.hidden) this.saveNow(false); });
        this.setSaveState(this.net.connected ? 'ok' : 'off');
        $('#power-card').onclick = () => this.openPanel('card');
        holoTrack($('#power-card'));
        $('#minimap-wrap').onclick = () => this.toggleBigMap(true);
        $('#bigmap-close').onclick = () => this.toggleBigMap(false);
        $('#bigmap').addEventListener('click', (e) => { if (e.target.id === 'bigmap') this.toggleBigMap(false); });
        this.mm = $('#minimap').getContext('2d');
        this.mmT = 0;
    }
    setMusicBtn(on) { $('#btn-music').classList.toggle('off', !on); }
    // la carta Viva respira: il ritratto gira piano dentro la carta in alto a sinistra
    async buildViva() {
        if (this.vivaBusy) return;
        this.vivaBusy = true;
        try { this.startViva(await composeCardFrames(this.cardOpts(sanitizeCard(this.me.card || this.local.card)), this.studio, 315, 12)); }
        finally { this.vivaBusy = false; }
    }
    startViva(frames) {
        clearInterval(this.vivaT);
        this.vivaFrames = frames && frames.length ? frames : null;
        if (!this.vivaFrames) return this.updatePowerCard();
        const c = $('#power-card-canvas'), g = c.getContext('2d');
        let i = 0;
        this.vivaT = setInterval(() => { if (document.hidden || !this.vivaFrames) return; g.clearRect(0, 0, c.width, c.height); g.drawImage(this.vivaFrames[i], 0, 0, c.width, c.height); i = (i + 1) % this.vivaFrames.length; }, 140);
    }
    updatePowerCard() {
        if (this.vivaFrames) return;
        const c = $('#power-card-canvas'), g = c.getContext('2d');
        if (!this.local.cardImage) return;
        const img = new Image();
        img.onload = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); };
        img.src = this.local.cardImage;
    }
    updateProfileCard() {
        const me = this.me;
        if (!me) return;
        $('#pc-name').textContent = me.name;
        $('#pc-meta').textContent = me.offline ? 'Lontano dal portale' : `Gloria ${me.rating} · ${me.wins} V · ${me.losses} S`;
        $('#pc-level').textContent = me.level || 1;
        const lp = levelProgress(me.xp || 0);
        $('#pc-xp-fill').style.width = `${Math.round(lp.pct * 100)}%`;
        $('#pc-xp').title = lp.need ? `${titleFor(lp.level)} · ${fmt(lp.into)} / ${fmt(lp.need)} esperienza per il livello ${lp.level + 1}` : `${titleFor(lp.level)} · livello massimo`;
        const pts = this.unspentPoints();
        $('#pts-badge').textContent = pts; $('#pts-badge').classList.toggle('hidden', !pts || !!me.offline);
        $('#pc-coins').textContent = me.offline ? '—' : fmt(me.coins);
        const sig = JSON.stringify([me.appearance, this.look()]);
        if (sig !== this.portraitSig) {
            this.portraitSig = sig;
            const p = this.studio.portrait(me.appearance, this.look(), 128, 'bust');
            const g = $('#pc-portrait').getContext('2d');
            g.clearRect(0, 0, 128, 128); g.drawImage(p, 0, 0);
        }
        if (this.myChar) this.myChar.setNameTag(me.name, this.tagSub(), '#ffd23a');
        if (this.myChar?.tag) this.myChar.tag.visible = false;
    }
    coinPop(delta) {
        const el = h('div', { class: 'coin-pop' + (delta < 0 ? ' neg' : '') }, `${delta > 0 ? '+' : ''}${fmt(delta)} SC`);
        $('#profile-card').append(el);
        setTimeout(() => el.remove(), 1700);
        if (delta > 0) this.audio.play('coin');
    }
    addChat(name, text, cls = '') {
        const box = $('#chat-messages');
        const row = h('div', { class: cls });
        if (name && cls !== 'sys') row.append(h('span', { class: 'cn' }, name + ':'));
        row.append(document.createTextNode(text));
        box.append(row);
        while (box.children.length > 120) box.firstChild.remove();
        box.scrollTop = box.scrollHeight;
    }
    toggleBigMap(on) {
        if (on && !this.world) return;
        $('#bigmap').classList.toggle('hidden', !on);
        if (on) { document.exitPointerLock?.(); (this.atlas ||= new Atlas(this)).open(); this.audio.play('open'); }
        else if (this.atlas?.on) { this.atlas.close(); this.audio.play('close'); }
    }
    showZoneBanner(zone) {
        if (zone === this.lastBanner || this.mode !== 'world') return;
        this.lastBanner = zone;
        const b = $('#zone-banner');
        $('#zone-banner-text').textContent = zone;
        b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    }
    drawMinimap() {
        const g = this.mm, S = 360, W = this.world, P = this.player.pos;
        const ppm = 3.2;
        // alla Riva di Là la minimappa passa alla sua carta (è fuori dai confini dell'isola)
        const riva = nearRiva(P.x, P.z, 30), RM = riva ? W.rivaMap() : null;
        const img = RM ? RM.img : W.era === 'sirika' ? W.sirikaMap() : W.mapImage, toPx = RM ? RM.toPx : W.mapToPx, span = RM ? RIVA.r * 2.7 : WORLD.MAX_X - WORLD.MIN_X;
        const k = ppm / (img.width / span);
        const [mx, mz] = toPx(P.x, P.z, img.width);
        g.save();
        g.fillStyle = W.era === 'sirika' && !RM ? '#1a4a6e' : '#160a24'; g.fillRect(0, 0, S, S);
        g.translate(S / 2, S / 2);
        g.drawImage(img, -mx * k, -mz * k, img.width * k, img.height * k);
        g.font = '26px Planewalker, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const R = S / 2 - 18;
        for (const m of RM ? RM.markers : W.era === 'sirika' ? SIRIKA_PLACES : W.mapMarkers) {   // Libro V: su Sirika i posti di allora
            let x = (m.x - P.x) * ppm, y = (m.z - P.z) * ppm;
            const d = Math.hypot(x, y);
            if (d > R) { x *= R / d; y *= R / d; }
            g.fillStyle = 'rgba(10,6,4,0.72)'; g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#8a6a2e'; g.lineWidth = 2; g.stroke();
            drawIcon(g, m.ic, x, y, 22, '#ffd76a');
        }
        for (const p of this.players.values()) {
            const q = p.ch.root.position;
            let x = (q.x - P.x) * ppm, y = (q.z - P.z) * ppm;
            const d = Math.hypot(x, y);
            if (d > R) { x *= R / d; y *= R / d; }
            g.fillStyle = p.info.duel ? '#ff4a4a' : this.isFriend(p.info.id) ? '#5aff7a' : '#ffff00';
            g.strokeStyle = '#000'; g.lineWidth = 2;
            g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        g.rotate(Math.PI - this.player.yaw);
        g.fillStyle = '#ff4a4a'; g.strokeStyle = '#000'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, -16); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fill(); g.stroke();
        g.restore();
    }

    // --- CICLO PRINCIPALE ---
    loop() {
        requestAnimationFrame(() => this.loop());
        const dt = Math.min(0.05, this.clock.getDelta());
        // se per cinque secondi di fila si scende sotto i 40 fotogrammi, l'ombra di contatto si spegne da sola
        if (this.contact?.enabled && this.world && !document.hidden) {
            this.slowT = dt > 1 / 40 ? (this.slowT || 0) + dt : Math.max(0, (this.slowT || 0) - dt * 2);
            if (this.slowT > 5) this.contact.enabled = false;
        }
        this.input?.update(dt);
        this.updateEnv(dt);
        if (this.mode === 'duel' && this.duel) { this.duel.update(dt); return; }
        if (!this.world) return;
        const scena = this.prologue || this.scena;   // l'approdo o la chiesa (Libro V)
        if (this.mode === 'cutscene' && scena) {
            scena.update(dt);
            this.npcs?.update(dt, this.player.pos, this.camera.position);
            this.storySpots?.update(dt, this.world.t);
            this.world.update(dt, this.camera.position);
            for (const p of this.players.values()) p.update(dt, this.camera.position);
            this.stream?.update(dt, this.camera, this.camera.position);
            if (this.composer) { this.raggi?.update(this.env.state, this.camera); this.composer.render(); } else this.renderer.render(this.scene, this.camera);
            return;
        }
        if (this.mode === 'world') this.updatePlayer(dt);
        else if (this.mode === 'fish') this.fishing.update(dt);
        else if (this.mode === 'canto') { const ch = this.myChar; ch.root.position.copy(this.player.pos); ch.state = 'idle'; ch.speed = 0; this.updateFill(this.player); }
        this.npcs?.update(dt, this.player.pos, this.camera.position);
        this.erranti?.update(dt, this.camera.position);
        this.epoca?.update(dt);
        this.genti?.update(dt, this.camera.position);
        this.casa?.update(dt);
        this.palestra?.update(dt, this.camera.position);
        this.petF?.update(dt);
        this.storySpots?.update(dt, this.world.t);
        this.onda?.update();
        this.updateCamera(dt);
        this.world.update(dt, this.player.pos);
        this.myChar.update(dt);
        for (const p of this.players.values()) p.update(dt, this.camera.position);
        this.interiors?.update();
        this.interiors?.frame();
        // il fondo (si vede dalle porte quando si è dentro): su Sirika è la nebbia chiara, non il viola di oggi
        this.renderer.setClearColor(this.world.era === 'sirika' && this.scene.fog ? this.scene.fog.color : '#0b001a');
        if (this.mode === 'build') for (const ch of CHARACTERS) if (ch.tag) ch.tag.visible = false;   // arredando la casa: niente nomi sopra le teste
        this.updateMud(dt);
        this.mmT -= dt;
        if (this.mmT <= 0) {
            this.mmT = 0.08;
            this.drawMinimap();
            this.updateVoiceVolumes();
            const zone = this.interior?.name || this.world.zoneName(this.player.pos.x, this.player.pos.z, this.player.pos.y);
            if (zone !== this.zone) { this.zone = zone; $('#zone-name').textContent = zone; this.zoneSince = performance.now(); this.zoneShown = false; }
            else if (!this.zoneShown && performance.now() - this.zoneSince > 700) { this.zoneShown = true; this.showZoneBanner(zone); }
            this.updatePrompt();
        }
        this.stream?.update(dt, this.camera, this.player.pos);
        if (this.composer) { this.raggi?.update(this.env.state, this.camera); this.composer.render(); } else this.renderer.render(this.scene, this.camera);
    }

    // --- CIELO: ora dell'isola e meteo, uguali per tutti (vedi sky.js) ---
    updateEnv(dt) {
        const now = Date.now() + (this.clockOffset || 0);
        if (!(this.vegliaCheck > now)) { this.vegliaCheck = now + 10000; this.vegliaNight = vegliaTime(now); }
        this.env.forceNight = !!this.vegliaState?.open || this.vegliaNight || !!this.prologue;
        const S = this.env.update(dt, now);
        // Luminosità (Opzioni): esposizione più alta e ombre meno profonde
        const b = this.local.settings.bright ?? 1, boost = Math.max(0, b - 1) * 0.35;
        this.renderer.toneMappingExposure = 1.05 * b * (1 + 0.08 * S.day);
        if (this.bloom) this.bloom.strength = 0.35 - 0.15 * S.day;
        // il cielo riflesso: al chiuso ne entra poco
        const duel = this.mode === 'duel' && this.duel;
        if (!duel && this.world) applySky(this.sky, S, this.world.t);   // prima il cielo, poi la sua luce nei riflessi
        const envTex = this.skyProbe ? this.skyProbe.update(dt, S, !duel && this.world?.indoor ? 0.18 : 0.55) : null;
        if (duel) { this.duel.scene.environment = envTex; this.duel.envOn = !!envTex; this.duel.applyEnv?.(S, boost); }
        else if (this.world) {
            this.scene.environment = envTex; this.world.envOn = !!envTex;
            this.world.applyEnv(S, boost);
            if (this.world.lagoon) { this.world.lagoon.stream = this.stream; this.world.lagoon.sky = this.sky; this.world.lagoon.update(dt, S, this.camera); }
            if (this.cutFog != null && this.scene.fog) this.scene.fog.density = this.cutFog;
            applySky(this.sky, S, this.world.t);
            this.precip?.update(dt, this.camera.position, S, this.world.indoor);
            this.updateHoods(S);
            if (!this.fillInRoom) this.fillLight.intensity = 9 - 8.6 * S.day;   // di giorno la luce lilla di riempimento appiattirebbe tutto
        }
        this.audio.setEnv(S);
        this.updateSoundscape(dt);
        this.clockT = (this.clockT || 0) - dt;
        if (this.clockT <= 0) {
            this.clockT = 0.5;
            const txt = `${clockText(S.hour)} · ${S.weatherName}`, el = $('#sky-clock');
            if (el && el.dataset.txt !== txt + S.icon) { el.dataset.txt = txt + S.icon; el.innerHTML = iconSVG(S.icon) + `<span>${txt}</span>`; }
            if (this.me?.story) updateThread(this);   // il filo conta i minuti alla notte
        }
        return S;
    }

    // --- PAESAGGIO SONORO: mare vicino, fuochi, fontana, personaggi al lavoro ---
    updateSoundscape(dt) {
        const W = this.world, P = this.player?.pos;
        if (!W || !P) return;
        if (this.mode !== 'duel') this.audio.setListener(this.camera.position.x, this.camera.position.z, this.cam.yaw);
        this.scapeT = (this.scapeT || 0) - dt;
        if (this.scapeT <= 0 || !this.scape) {
            this.scapeT = 0.25;
            // quanta laguna c'è intorno: dodici sguardi a 8 e 20 metri
            let sea = 0;
            for (let i = 0; i < 12; i++) {
                const a = i / 12 * Math.PI * 2, r = i % 2 ? 8 : 20;
                if (W.terrainAt(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r) < -0.02) sea += i % 2 ? 1.4 : 0.6;
            }
            let fd = Infinity;
            for (const f of W.fireSpots()) fd = Math.min(fd, Math.hypot(f.x - P.x, f.z - P.z, (f.y - P.y) * 0.5));
            const near = (x, z, r) => Math.max(0, 1 - Math.hypot(x - P.x, z - P.z) / r);
            this.scape = {
                sea: Math.min(1, sea / 8), height: Math.max(0, P.y - 3) / 5, fire: Math.pow(Math.max(0, 1 - fd / 7), 2),
                fountain: near(FOUNTAIN.x, FOUNTAIN.z, 12), zone: this.zone,
                npcs: Object.entries(NPCS).map(([id, n]) => ({ id, x: n.x, z: n.z, d: Math.hypot(n.x - P.x, n.z - P.z) })),
            };
        }
        this.scape.indoor = W.indoor;
        this.scape.duel = this.mode === 'duel';
        this.audio.ambient(dt, this.scape);
    }

    updatePlayer(dt) {
        const P = this.player, K = this.keys, W = this.world;
        P.mudCd = Math.max(0, P.mudCd - dt);
        let fwd = 0, right = 0;
        const typing = this.panels.isOpen;
        if (!typing) {
            if (K.KeyW || K.ArrowUp) fwd += 1;
            if (K.KeyS || K.ArrowDown) fwd -= 1;
            if (K.KeyD || K.ArrowRight) right += 1;
            if (K.KeyA || K.ArrowLeft) right -= 1;
            if (this.joy) { fwd += this.joy.y; right += this.joy.x; }
            if (this.padMove) { fwd += this.padMove.y; right += this.padMove.x; }   // la levetta del controller
        }
        const cy = this.cam.yaw;
        const f = new THREE.Vector3(-Math.sin(cy), 0, -Math.cos(cy)), r = new THREE.Vector3(Math.cos(cy), 0, -Math.sin(cy));
        const wish = f.multiplyScalar(fwd).add(r.multiplyScalar(right));
        const len = Math.min(1, wish.length());
        if (len > 0.01) wish.normalize();
        if (P.sit) {
            if (len > 0.2) this.standUp();
            else {
                const ch = this.myChar;
                ch.root.position.copy(P.pos); ch.root.rotation.y = P.yaw;
                ch.state = 'sit'; ch.speed = 0; ch.root.visible = !this.cam.first;
                this.updateFill(P);
                this.sendPos(dt, 4);
                return;
            }
        }
        const terrainH = W.terrainAt(P.pos.x, P.pos.z);
        const inWater = isWading(terrainH, P.pos.y, W.onBridge(P.pos.x, P.pos.z));
        // a nuoto: il fondo (o quello che c'è sotto) è più in basso di dove galleggiano i piedi
        const SY = WORLD.SWIM_Y;
        const swimming = P.pos.y < WORLD.WATER_Y - 0.25 && W.groundAt(P.pos.x, P.pos.z, P.pos.y) < SY - 0.05;
        if (swimming && !P.swimming && P.vel.y < -2) this.audio.play('splash', { vol: 1.2 });   // il tuffo
        P.swimming = swimming;
        const running = (K.ShiftLeft || K.ShiftRight || this.joy?.run) && !inWater;
        const speed = swimming ? (K.ShiftLeft || K.ShiftRight ? 3.4 : 2.5) * len : (running ? 8.6 : 4.6) * (inWater ? 0.55 : 1) * len;
        const accel = swimming ? 3 : P.grounded ? 14 : 3.5;
        P.vel.x += (wish.x * speed - P.vel.x) * Math.min(1, accel * dt);
        P.vel.z += (wish.z * speed - P.vel.z) * Math.min(1, accel * dt);
        if (swimming) P.vel.y += ((SY - P.pos.y) * 5 - P.vel.y) * Math.min(1, dt * 4);   // si torna a galla piano
        else P.vel.y -= 24 * dt;
        // dall'acqua ci si arrampica su moli e rive, se non sono troppo alti
        // (anche quando si tocca il fondo: accanto ai moli l'acqua è bassa ma le assi restano alte)
        // e dalla spiaggia sulle assi di un molo (fino a 1,4 m più in alto)
        const wading = !swimming && P.grounded && P.pos.y < WORLD.WATER_Y - 0.2;
        if (len > 0.3 && (swimming || wading || P.grounded)) {
            const px = P.pos.x + wish.x * 0.75, pz = P.pos.z + wish.z * 0.75;
            const fromWater = swimming || wading, deck = !fromWater && W.onDeck(px, pz);
            const up = fromWater || deck ? W.groundAt(px, pz, fromWater ? WORLD.WATER_Y + 1.6 : P.pos.y + 1.4) : -1e9;
            if (up > P.pos.y + 0.5 && (fromWater ? up <= WORLD.WATER_Y + 1.6 && up - P.pos.y <= 2.8 : up - P.pos.y <= 1.4)) {
                const probe = new THREE.Vector3(px, up, pz);
                if (W.collide(probe, 0.35, up) && Math.hypot(probe.x - px, probe.z - pz) < 0.3) {
                    P.pos.set(probe.x, up, probe.z); P.vel.set(0, 0, 0); P.grounded = true; P.swimming = false;
                    this.audio.play('splash', { vol: 0.6 });
                    this.myChar.root.position.copy(P.pos);
                    return this.sendPos(dt, 0);
                }
            }
        }
        const next = P.pos.clone();
        next.x += P.vel.x * dt; next.z += P.vel.z * dt;
        if (!W.collide(next, 0.35, P.pos.y, this.myChar?.topY || 1.8)) {
            next.x = P.pos.x; next.z = P.pos.z; P.vel.x = P.vel.z = 0;
            // in mare aperto la corrente respinge: un avviso ogni tanto
            if (W.lastBlock === 'mare' && !(this.seaWarnT > performance.now())) {
                this.seaWarnT = performance.now() + 8000;
                toast('La corrente ti respinge: in mare aperto si va solo in barca', { icon: 'wave', duration: 3500 });
            }
        }
        next.y += P.vel.y * dt;
        const ground = W.groundAt(next.x, next.z, P.pos.y);
        if (next.y <= ground + 0.02 || (!swimming && P.grounded && P.vel.y <= 0 && next.y - ground < 0.45)) {
            next.y = ground;
            if (!P.grounded && P.vel.y < -6) this.audio.step(W.surfaceAt(next.x, next.z, next.y), { land: true });
            P.vel.y = 0; P.grounded = true;
        } else P.grounded = false;
        P.pos.copy(next);
        const hs = Math.hypot(P.vel.x, P.vel.z);
        // bracciate: un po' d'acqua che si muove ogni tanto
        if (swimming && hs > 0.5) { P.swimT = (P.swimT ?? 0) - dt * hs; if (P.swimT <= 0) { P.swimT = 2.4; this.audio.play('splash', { vol: 0.35 }); } }
        if (len > 0.05) {
            P.yaw = lerpAngle(P.yaw, Math.atan2(wish.x, wish.z), Math.min(1, dt * 12));
            if (this.myChar.action && ['saluta', 'balla', 'inchino', 'ride'].includes(this.myChar.action.name)) this.myChar.stop();
        }
        if (this.cam.first) P.yaw = this.cam.yaw + Math.PI;
        const ch = this.myChar;
        ch.root.position.copy(P.pos);
        ch.root.rotation.y = P.yaw;
        ch.state = swimming ? (hs > 0.4 ? 'walk' : 'idle') : !P.grounded ? 'air' : hs > 6 ? 'run' : hs > 0.4 ? 'walk' : 'idle';
        ch.speed = hs;
        ch.root.visible = !this.cam.first;
        this.updateFill(P);
        if (P.grounded && hs > 0.5) { P.stepT -= dt * hs; if (P.stepT <= 0) { P.stepT = 2.2; this.audio.step(W.surfaceAt(P.pos.x, P.pos.z, P.pos.y), { run: hs > 6 }); } }
        this.sendPos(dt, swimming ? (hs > 0.4 ? 1 : 0) : !P.grounded ? 3 : hs > 6 ? 2 : hs > 0.4 ? 1 : 0);
    }
    // luce di riempimento: lilla all'aperto, bianca e calda nella Stanza Bianca
    // quando piove (o nevica) tutti tirano su il cappuccio; al riparo, dentro le case, lo abbassano
    updateHoods(S) {
        const r = Math.max(S.rain || 0, S.snow || 0);
        this.hoodOn = this.hoodOn ? r > 0.15 : r > 0.3;
        const W = this.world, I = this.interiors?.list || [];
        for (const ch of CHARACTERS) {
            if (ch.root.parent !== this.scene) continue;   // nel palco dei duelli e negli studi no
            let on = this.hoodOn;
            if (on) { const p = ch.root.position; if (W.inRoom?.(p) || I.some(R => this.interiors.inside(R, p))) on = false; }
            ch.setRainHood(on);
        }
    }
    updateFill(P) {
        this.fillLight.position.set(P.pos.x + Math.sin(this.cam.yaw) * 2, P.pos.y + 2.6, P.pos.z + Math.cos(this.cam.yaw) * 2);
        const inRoom = this.world.inRoom(P.pos) || !!this.interior;   // anche negli interni: niente pioggia né erba dentro casa
        if (inRoom !== this.fillInRoom) {
            this.fillInRoom = inRoom;
            this.fillLight.color.set(inRoom ? '#fff1e2' : '#d8c4ff');
            this.fillLight.intensity = inRoom ? 1.5 : 9;
            this.world.setIndoor(inRoom);
        }
    }
    // invio posizione (~15Hz)
    sendPos(dt, anim) {
        const P = this.player;
        P.lastSend -= dt;
        const st = [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2), +P.yaw.toFixed(2), anim];
        const changed = !P.lastSent || st.some((v, i) => v !== P.lastSent[i]);
        if (P.lastSend <= 0 && (changed || P.lastSend < -1)) {
            P.lastSend = 1 / 15; P.lastSent = st;
            this.net.sendVolatile('mv', st);
        }
    }

    updateCamera(dt) {
        if (this.camOverride) return this.camOverride(dt);   // le scene guidate (la grande cena di Rob)
        const P = this.player, C = this.cam;
        const h = this.myChar?.app?.height || this.me?.appearance?.height || 1;   // il bambino di Sirika guarda più in basso
        C.dist += (C.wantDist - C.dist) * Math.min(1, dt * 3);
        const head = P.pos.clone().add(new THREE.Vector3(0, 1.6 * h, 0));
        if (C.first) {
            this.camera.position.copy(head).add(new THREE.Vector3(Math.sin(P.yaw) * 0.18, 0.05, Math.cos(P.yaw) * 0.18));
            const dir = new THREE.Vector3(-Math.sin(C.yaw) * Math.cos(C.pitch), -Math.sin(C.pitch), -Math.cos(C.yaw) * Math.cos(C.pitch));
            this.camera.lookAt(this.camera.position.clone().add(dir));
            return;
        }
        const off = new THREE.Vector3(Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch));
        const target = head.clone().add(new THREE.Vector3(Math.cos(C.yaw) * 0.35, 0, -Math.sin(C.yaw) * 0.35));
        let dist = C.dist;
        this.raycaster.set(target, off);
        this.raycaster.far = dist;
        const hit = this.raycaster.intersectObjects(this.world.camBlockers, false)[0];
        if (hit) dist = Math.max(0.6, hit.distance - 0.3);
        const pos = target.clone().addScaledVector(off, dist);
        const gh = Math.max(this.world.terrainAt(pos.x, pos.z), 0) + 0.35;
        if (pos.y < gh) pos.y = gh;
        if (this.interior) this.interiors.clamp(pos);   // dentro un edificio la telecamera resta fra i muri
        this.camera.position.lerp(pos, hit ? 1 : 1 - Math.exp(-dt * 18));
        this.camera.lookAt(target);
    }

    updatePrompt() {
        const P = this.player.pos;
        const it = this.world.nearestInteractable(P.x, P.z, P.y);
        this.nearInteract = it;
        let near = null, nd = 3.5;
        for (const p of this.players.values()) { const d = p.distTo(P); if (d < nd) { nd = d; near = p; } }
        this.nearPlayer = near;
        const el = $('#prompt');
        if (this.mode !== 'world') { el.classList.add('hidden'); return; }
        const label = it ? String(it.id === 'siedi' && this.player.sit === it.seat ? 'Alzati' : typeof it.label === "function" ? it.label() : it.label).replace(/[<>&]/g, "") : "";
        const html = it ? `<kbd>E</kbd>${label}` : near ? `<kbd>${IS_MOBILE ? 'E' : 'R'}</kbd>Profilo di ${near.info.name.replace(/[<>&]/g, '')}` : '';
        if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; el.classList.toggle('hidden', !html || this.panels.isOpen); }
        else el.classList.toggle('hidden', !html || this.panels.isOpen);
    }
}

window.__game = new Game();

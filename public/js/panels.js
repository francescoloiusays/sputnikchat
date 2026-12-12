import { QUALITY, QUALITY_IDS } from './shared/quality.js';
// =====================================================================
//  FINESTRE DEL GIOCO: bisaccia, botteghe, Bazar, Albo, Compagnia...
// =====================================================================
import { INGR, INGR_IDS, DISPENSA_MAX, RICETTE } from './shared/cucina.js';
import { h, $, coin, fmt, toast, SOCKET_URL, loadImage, store } from './util.js';
import {
    ITEMS, SLOTS, SLOT_NAMES, WEAPON_TYPES, MATERIALS, HANDLES, GEMS, ELEMENTS, ECONOMY,
    weaponStats, weaponCost, sanitizeWeaponSpec,
    GEAR, SETS, gearAffinity, gearLines, itemLevel, weaponLevel, MATERIAL_LEVEL, HANDLE_LEVEL, GEM_LEVEL, TYPE_LEVEL,
    computeStats, dissonance, levelProgress, titleFor, TALENTS, TALENT_IDS, TALENT_CAP, XP, RESPEC_COST, RING, OPPOSITE,
    MATS, MAT_IDS, SEALS, CARD_GRADES, gradeOf, resolveMats, ENCHANT, ENCHANT_STEP, enchantCap, enchantCapNext, enchantMats, ALTAR_LEVEL,
    INFUSE, INFUSE_LEVEL, INFUSE_COST, FUSE, BLESSING, FISH, FISH_IDS, FISH_RARITY, FISH_DAILY, DIARY, GATHER, plusOf, ELEMENT_IDS, RUNE_NAMES,
    TITLES, LEAGUES, BOUNTY_BOARD, BOUNTY_REWARD, bountyText, TOLL, GRAVES, GRAVES_LEVEL, GRAVES_CURSED, VEGLIA, SOCKETS, SOCKET_CLEAR, RUNE_BONUS, RUNEWORDS, runeWordOf, runeEl, boneCost, REBIRTH,
} from './shared/catalog.js';
import { NPCS, INSULTS, TOLL_LINES, TABLETS, TABLET_REWARD } from './shared/lore.js';
import { cardEditor } from './creator.js';
import { composeCard, printCard, downloadCard, CARD_W, holoTrack } from './cards.js';
import { icon, iconSVG, elIcon, itemIconName, rarityOf, tierOf } from './icons.js';
import { storyBox, bookContent, storyCtx, npcLine } from './story-ui.js';
import { l2Box } from './libro2-ui.js';
import { robBox, PLATES, drawPlate, robGone } from './rob-ui.js';
import { robPlates } from './shared/rob.js';
import { SIRIKA_SHOP, nonnaName } from './shared/sirika.js';
import { erranteView } from './erranti.js';
import { genteView } from './genti-ui.js';
import { ACTIONS, PAD_NAMES, keyName } from './input.js';
import { l2At, L2AT } from './shared/libro2.js';
import { RODS, TRADES, tonicXp, itemTradeValue } from './shared/mare.js';
import { weaponDurability, weaponWearLeft, repairCost, RESERVE_WEAPON } from './shared/catalog.js';
import { PETS, PET_IDS, PET_LEVEL, PET_MAX_LV, PET_ADOPT, PET_MAX_ENCH, PET_ENCH, PET_ENCH_LV, TRAIN, petXpToNext, petMaxHealth, petPower, petTired, petDuel, petFish, healCost } from './shared/pet.js';
import { STORY_SPOTS } from './shared/story.js';
import { ritratto } from './story-text.js';
import { BAULE_SLOTS, casaCount, bauleUsed } from './shared/casa.js';
import { palestraView } from './palestra-ui.js';

export function itemInfo(e) {
    if (e.kind === 'weapon') {
        const s = e.spec, t = WEAPON_TYPES[s.type], plus = plusOf(s);
        return { name: s.name + (plus ? ` +${plus}` : ''), sub: `${t?.name || 'Arma'} di ${MATERIALS[s.material]?.name || '?'}`, slot: 'weapon', value: weaponCost(s), plus, inf: s.inf };
    }
    const it = ITEMS[e.itemId] || { name: '???', slot: 'head', price: 0 }, plus = plusOf(e);
    return { name: it.name + (plus ? ` +${plus}` : ''), sub: SLOT_NAMES[it.slot], slot: it.slot, value: it.price, desc: it.desc, plus };
}
// Carta con il riflesso olografico del suo grado (album, profili, Altare)
export function holoImg(src, grade, cls = 'big-card') {
    const img = h('img', { src, class: cls, alt: '' });
    if (!(grade > 0)) return img;
    return holoTrack(h('div', { class: `holo-wrap holo g-${gradeOf(grade).id}` }, img));
}
const matChip = (k, n) => h('span', { class: 'mat-chip', title: MATS[k]?.where, style: { color: MATS[k]?.color }, html: iconSVG(MATS[k]?.icon || 'rune') }, h('b', {}, n), MATS[k]?.name);
const SLOT_ICON = { head: 'head', face: 'face', cape: 'cape', torso: 'torso', weapon: 'weapon' };
const pctTxt = (v) => `${Math.round(v * 1000) / 10}%`.replace('.', ',');
// Sigillo verde o rosso: come va d'accordo il capo con il seme della tua carta
function affBadge(id, el) {
    const G = GEAR[id];
    if (!G || (!G.syn && !G.rep)) return null;
    const a = gearAffinity(id, el), name = ELEMENTS[el]?.name || el;
    if (a === 'syn') return h('span', { class: 'aff syn', html: iconSVG(el) }, `In sintonia con ${name}: rende una volta e mezza`);
    if (a === 'rep') return h('span', { class: 'aff rep', html: iconSVG(el) }, `In ripulsa con ${name}: rende la metà e porta Dissonanza`);
    return h('span', { class: 'aff neu' }, 'Neutro per il tuo seme');
}
function gearDetail(id, el, plus = 0) {
    const G = GEAR[id];
    if (!G) return null;
    const lines = gearLines(id, el, plus);
    const set = SETS.find(x => x.items.includes(id));
    const other = [G.syn ? `sintonia con ${ELEMENTS[G.syn].name}` : null, G.rep ? `ripulsa con ${ELEMENTS[G.rep].name}` : null].filter(Boolean).join(' · ');
    return [
        lines.length ? h('ul', { class: 'gear-lines' }, lines.map(l => h('li', {}, l))) : null,
        h('div', { class: 'btn-row', style: { margin: '4px 0' } }, affBadge(id, el)),
        other ? h('div', { class: 'set-line' }, 'Per gli altri semi: ', other) : null,
        set ? h('div', { class: 'set-line' }, h('b', {}, set.name), `: ${set.desc}`) : null,
    ];
}
const lockLabel = (need, level) => need > level ? `livello ${need}` : null;
// icona della maglietta del suo colore (quelle scure restano leggibili sul fondo scuro)
const shirtTint = (hex) => { const n = parseInt(hex.slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return l < 0.25 ? '#8a8494' : hex; };
const ORDER = { weapon: 0, head: 1, face: 2, cape: 3, torso: 4 };
const sect = (ic, text, ...extra) => h('h3', { class: 'sect', html: iconSVG(ic) }, text, ...extra);
const lore = (text) => h('p', { class: 'lore' }, text);
const btn = (label, onclick, { cls = '', ic, disabled, title } = {}) => h('button', { class: 'btn ' + cls, onclick, disabled, title, html: ic ? iconSVG(ic) : null }, label);

export class Panels {
    constructor(app) {
        this.app = app;
        this.root = $('#panel-root');
        this.panel = $('#panel-root .panel');
        this.body = $('#panel-body');
        this.title = $('#panel-title');
        this.current = null;
        this.arg = null;
        this.tabs = {};
        $('#panel-close').onclick = () => this.close();
        this.root.addEventListener('mousedown', (e) => { if (e.target === this.root) this.close(); });
    }
    get isOpen() { return !!this.current; }
    open(id, arg) {
        if (!this['p_' + id]) return;
        if (this.current) this.cleanup();
        this.current = id; this.arg = arg;
        this.root.classList.remove('hidden');
        this.panel.classList.toggle('narrow', ['amici', 'impostazioni', 'classifica', 'bazar', 'baratto', 'canna', 'pet', 'errante', 'scambio', 'gente', 'arena', 'bacheca', 'pedaggio', 'tavoletta', 'storia', 'nomevero', 'libro', 'cuccia', 'palestra', 'rivano'].includes(id));
        this.app.onPanelOpen();
        this.render();
        this.app.audio.play('open');
    }
    render() {
        if (!this.current) return;
        const keepScroll = this.body.scrollTop;
        this.cleanup(true);
        this['p_' + this.current](this.arg);
        this.body.scrollTop = keepScroll;
    }
    refresh(which) { if (this.current && (!which || which.includes(this.current))) this.render(); }
    cleanup(keepStudio) {
        if (!keepStudio && this.studioOn) { this.app.studio.unmount(); this.studioOn = false; }
    }
    close() {
        if (!this.current) return;
        // chiudere il tavolo dello scambio vuol dire andarsene dallo scambio
        if (this.current === 'scambio' && this.app.trade) { this.app.trade = null; this.app.net.request('trade:cancel', {}); }
        this.cleanup();
        this.current = null;
        this.root.classList.add('hidden');
        this.app.onPanelClose();
        this.app.audio.play('close');
    }
    set(ic, title, ...content) {
        this.title.innerHTML = iconSVG(ic);
        this.title.append(title);
        this.body.replaceChildren(...content.flat().filter(c => c != null && c !== ''));
    }
    tabBar(id, list, def) {
        const cur = this.tabs[id] || def || list[0][0];
        this.tabs[id] = cur;
        return [cur, h('div', { class: 'tabs' }, list.map(([k, label, ic]) => h('button', {
            class: 'tab' + (k === cur ? ' active' : ''), html: ic ? iconSVG(ic) : null,
            onclick: () => { this.tabs[id] = k; this.render(); },
        }, label)))];
    }
    studioBox(setup) {
        const box = h('div', { class: 'studio-box' });
        const S = this.app.studio;
        setup(S);
        requestAnimationFrame(() => { if (box.isConnected) { S.mount(box, 'full'); this.studioOn = true; } });
        return box;
    }
    slot({ ic, rar = 'com', sel, eq, price, count, title, onclick, empty, tint, label, color, lock, plus }) {
        const el = h('button', { class: `slot r-${rar}${sel ? ' sel' : ''}${empty ? ' empty' : ''}${lock ? ' locked' : ''}${plus >= 5 ? ' glow' : ''}`, title: lock ? `${title || ''} · serve il ${lock}` : title, onclick: empty ? null : onclick, style: color ? { color } : null });
        if (lock) el.append(h('span', { class: 's-lock' }, lock.replace('livello ', 'Lv ')));
        if (plus) el.append(h('span', { class: 's-plus' }, '+' + plus));
        if (tint) el.append(h('span', { class: 'swatch-in', style: { background: tint } }));
        else el.insertAdjacentHTML('beforeend', iconSVG(ic));
        if (eq) el.append(h('span', { class: 's-eq' }, 'E'));
        if (price != null) el.append(h('span', { class: 's-price' }, fmt(price)));
        if (count) el.append(h('span', { class: 's-count' }, '×' + count));
        if (label) el.append(h('span', { class: 's-label' }, label));
        return el;
    }
    async act(ev, data, okMsg) {
        const r = await this.app.net.request(ev, data);
        if (r.ok) { if (okMsg || r.msg) toast(okMsg || r.msg, { kind: 'ok' }); this.app.audio.play('coin'); }
        else { toast(r.msg || 'Non è andata come previsto', { kind: 'bad' }); this.app.audio.play('error'); }
        return r;
    }
    needOnline() {
        if (this.app.net.connected) return null;
        return h('div', { class: 'empty' }, 'Il portale verso il mondo degli altri viandanti è chiuso.', h('br'), 'Riprova tra qualche istante: si riapre da solo.');
    }
    purse() { return h('span', { class: 'purse' }, h('span', { class: 'sc-coin', html: iconSVG('satellite') }), fmt(this.app.me.coins || 0)); }

    // --- BISACCIA (inventario con manichino) ---
    p_inventario() {
        const me = this.app.me, eq = me.equipment || {}, inv = [...(me.inventory || [])];
        inv.sort((a, b) => ORDER[itemInfo(a).slot] - ORDER[itemInfo(b).slot] || itemInfo(a).name.localeCompare(itemInfo(b).name));
        const equipped = new Set(Object.values(eq));
        let sel = inv.find(e => e.uid === this.selInv) || inv.find(e => equipped.has(e.uid)) || inv[0];
        this.selInv = sel?.uid;
        const pick = (e) => () => { this.selInv = e.uid; this.app.audio.play('ui'); this.render(); };
        const L = me.level || 1, el = me.card?.element;
        const need = (e) => e.kind === 'weapon' ? weaponLevel(e.spec) : itemLevel(e.itemId);
        const slotOf = (e) => { const inf = itemInfo(e); return this.slot({ ic: itemIconName(e), rar: tierOf(e).id, sel: e.uid === sel?.uid, eq: equipped.has(e.uid), title: inf.name, onclick: pick(e), lock: e.legacy ? null : lockLabel(need(e), L), plus: inf.plus }); };
        const [tab, bar] = this.tabBar('bag', [['oggetti', 'Oggetti', 'bag'], ['materiali', 'Materiali', 'shard'], ['diario', 'Diario', 'openbook']]);
        const doll = h('div', { class: 'doll' },
            this.studioBox(S => S.setCharacter(me.appearance, this.app.look())),
            SLOTS.map(s => {
                const e = inv.find(x => x.uid === eq[s]);
                return h('div', { class: 'eq ' + s }, h('span', { class: 'eq-label' }, SLOT_NAMES[s]), e ? slotOf(e) : this.slot({ ic: SLOT_ICON[s], empty: true, title: `${SLOT_NAMES[s]}: vuoto` }));
            }));
        let detail;
        if (!sel) detail = h('div', { class: 'detail' }, h('div', { class: 'd-empty' }, 'La bisaccia è vuota. La Sartoria e la Forgia ti aspettano in piazza.'));
        else {
            const inf = itemInfo(sel), r = tierOf(sel), on = equipped.has(sel.uid), scrap = Math.floor(inf.value * ECONOMY.SCRAP_RATE);
            const stats = sel.kind === 'weapon' ? weaponLines(sel.spec, el) : gearDetail(sel.itemId, el, plusOf(sel));
            const req = need(sel), locked = !sel.legacy && req > L;
            detail = h('div', { class: 'detail' },
                h('div', { class: 'd-name r-' + r.id }, inf.name),
                h('div', { class: 'd-type' }, `${SLOT_NAMES[inf.slot]} · ${r.name} · livello ${req}`),
                sel.kind === 'weapon' ? h('div', { class: 'd-wear' }, h('span', { class: 'muted small' }, sel.broken ? 'Rotta: falla aggiustare da Mastro Brace' : `Usura: ${weaponWearLeft(sel)} colpi su ${weaponDurability(sel.spec)}`), this.wearBar(sel)) : null,
                stats, inf.desc ? h('div', { class: 'd-flavor' }, inf.desc) : null,
                locked ? h('p', { class: 'req' }, `Lo potrai usare dal livello ${req}.`) : sel.legacy && req > L ? h('p', { class: 'muted small' }, 'Comprato prima dei livelli: puoi usarlo lo stesso.') : null,
                h('div', { class: 'btn-row', style: { justifyContent: 'space-between', marginTop: '10px' } },
                    h('span', { class: 'muted small' }, 'Valore ', coin(inf.value)),
                    h('div', { class: 'btn-row' },
                        on ? btn('Togli', () => this.act('equip', { slot: inf.slot, uid: null }))
                            : btn('Indossa', () => this.act('equip', { slot: inf.slot, uid: sel.uid }), { cls: 'btn-primary', ic: inf.slot === 'weapon' ? 'swords' : 'shield', disabled: locked }),
                        on ? null : btn(`Rottama · ${scrap}`, () => { if (confirm(`Rottamare "${inf.name}" per ${scrap} Sputnik Coin?`)) this.act('item:scrap', { uid: sel.uid }); }, { cls: 'btn-danger btn-sm', ic: 'anvil' }))));
        }
        const right = tab === 'materiali' ? this.matsView() : tab === 'diario' ? this.diaryView() : [
            h('div', { class: 'bag-head' }, h('h3', { class: 'sect', style: { margin: 0, flex: 1 }, html: iconSVG('bag') }, `Oggetti (${inv.length})`), this.purse()),
            inv.length ? h('div', { class: 'slot-grid' }, inv.map(slotOf)) : null,
            detail];
        this.set('bag', 'Bisaccia', this.needOnline(),
            h('div', { class: 'split' }, doll, h('div', {}, bar, right)));
    }
    // Materiali per l'Altare: quanti ne hai e dove si trovano
    matsView() {
        const me = this.app.me, mats = me.mats || {};
        const owned = MAT_IDS.filter(k => mats[k] > 0);
        const base = ['frammento', 'perla', 'ecto', 'ossa', 'pergamena', 'cuore'];
        const gl = me.gatherLeft || {};
        return [
            h('div', { class: 'bag-head' }, h('h3', { class: 'sect', style: { margin: 0, flex: 1 }, html: iconSVG('shard') }, 'Materiali'), this.purse()),
            owned.length ? h('div', { class: 'mat-grid' }, owned.map(k => matChip(k, mats[k]))) : h('p', { class: 'muted' }, 'Ancora niente. Comincia dal Cerchio di Pietre o dal Molo.'),
            sect('map', 'Dove si trovano'),
            h('div', { class: 'list' }, base.map(k => h('div', { class: 'row' }, h('span', { class: 'mat-ic', style: { color: MATS[k].color }, html: iconSVG(MATS[k].icon) }),
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, MATS[k].name, h('span', { class: 'muted small' }, ` · ne hai ${mats[k] || 0}`)), h('div', { class: 'sub' }, MATS[k].where), h('div', { class: 'mat-desc' }, MATS[k].desc))))),
            h('div', { class: 'list' },
                h('div', { class: 'row' }, h('span', { class: 'mat-ic', style: { color: '#ffd76a' }, html: iconSVG('vial') }), h('div', { class: 'grow' }, h('div', { class: 'nm' }, 'Essenze dei sette semi'), h('div', { class: 'mat-desc' }, `Vinci un duello contro un seme e ottieni la sua Essenza (al massimo 3 al giorno per seme). Anche il Fantasma, dal Guerriero in su, ne lascia due al giorno.`))),
                h('div', { class: 'row' }, h('span', { class: 'mat-ic', style: { color: '#ffd76a' }, html: iconSVG('runestone') }), h('div', { class: 'grow' }, h('div', { class: 'nm' }, 'Rune'), h('div', { class: 'mat-desc' }, "All'Altare: 8 Frammenti e un'Essenza fanno la Runa di quel seme.")))),
            h('p', { class: 'muted small' }, `Oggi ancora a premi pieni: ${gl.frammento ?? GATHER.daily.frammento} frammenti, ${gl.ecto ?? GATHER.daily.ecto} fuochi fatui, ${me.fishLeft ?? FISH_DAILY} pescate.`),
        ];
    }
    // Diario del Naufrago e diario di pesca
    diaryView() {
        const me = this.app.me, found = new Set(me.diary || []), log = me.fishLog || {};
        const species = FISH_IDS.filter(id => FISH[id].rar !== 'special');
        const caught = species.filter(id => log[id]?.n).length;
        return [
            sect('bottle', `Diario del Naufrago (${found.size}/${DIARY.length})`),
            lore('Pagine ritrovate nelle bottiglie che salgono al Molo. Chi le ritrova tutte riceve il Sigillo del Naufrago.'),
            found.size ? h('div', { class: 'diary' }, DIARY.map((p, i) => found.has(i)
                ? h('details', { class: 'page' }, h('summary', {}, h('span', { class: 'n' }, i + 1), p.t), h('p', {}, p.x)) : null)) : null,
            found.size < DIARY.length ? h('div', { class: 'diary-missing' }, h('span', {}, found.size ? 'Mancano ancora:' : 'Nessuna pagina, per ora. Mancano:'),
                DIARY.map((_, i) => found.has(i) ? null : h('span', { class: 'n' }, i + 1))) : null,
            sect('fish', `Diario di pesca (${caught}/${species.length})`),
            h('div', { class: 'fish-grid' }, species.map(id => {
                const f = FISH[id], R = FISH_RARITY[f.rar], L = log[id];
                const ic = f.rar === 'junk' ? 'boot' : id === 'anguilla' ? 'eel' : f.rar === 'epi' ? 'angler' : 'fish';
                return h('div', { class: 'fish-card' + (L?.n ? '' : ' unknown'), title: L?.n ? f.desc : 'Non l\'hai ancora pescato' },
                    h('span', { class: 'fc-ic', style: { color: L?.n ? R.color : '#4a4050' }, html: iconSVG(ic) }),
                    h('b', {}, L?.n ? f.name : '???'),
                    h('small', {}, L?.n ? `${L.n} pescati · record ${L.best} cm` : f.when === 'night' ? 'Abbocca di notte' : f.when === 'day' ? 'Abbocca di giorno' : R.name),
                    f.when !== 'any' ? h('span', { class: 'fc-when', html: iconSVG(f.when === 'night' ? 'moon' : 'sun') }) : null);
            })),
        ];
    }

    // --- SARTORIA (provi il capo selezionato sul manichino) ---
    p_sartoria() {
        const [tab, bar] = this.tabBar('shop', [['head', 'Copricapi', 'head'], ['face', 'Maschere', 'face'], ['cape', 'Mantelli', 'cape'], ['torso', 'Armature', 'torso']]);
        this.shopView('needle', 'Sartoria Spettrale', Object.entries(ITEMS).filter(([, it]) => it.slot === tab && !it.shop), bar,
            '«Guardati pure allo specchio, viandante. Non si paga per sognare.»');
    }

    // --- ARMADIO DELLA STANZA BIANCA (merch ufficiale Sputnik Homies) ---
    p_armadio() {
        this.shopView('hanger', 'Armadio degli Sputnik Homies', Object.entries(ITEMS).filter(([, it]) => it.shop === 'armadio'),
            lore('Appese nell\'armadio della Stanza Bianca ci sono le magliette ufficiali, con il logo giallo davanti e la scritta dietro.'),
            '«Taglia unica: va bene a umani, elfi, ratti e scheletri.»');
    }

    shopView(ic, title, wares, bar, motto) {
        const me = this.app.me;
        const owned = (id) => (me.inventory || []).filter(e => e.itemId === id).length;
        const selId = wares.find(([id]) => id === this.selShop)?.[0] || wares[0][0];
        this.selShop = selId;
        const it = ITEMS[selId], r = tierOf(selId), L = me.level || 1, el = me.card?.element;
        const req = itemLevel(selId), tooLow = req > L;
        this.set(ic, title, this.needOnline(),
            h('div', { class: 'split' },
                h('div', {}, this.studioBox(S => S.setCharacter(me.appearance, { ...this.app.look(), [it.slot]: selId })),
                    h('p', { class: 'lore center', style: { marginTop: '10px' } }, motto)),
                h('div', {}, bar,
                    h('div', { class: 'slot-grid' }, wares.map(([id, w]) => this.slot({
                        ic: itemIconName(id), rar: tierOf(id).id, sel: id === selId, price: w.price, count: owned(id), title: w.name, color: w.shirt ? shirtTint(w.color) : null, lock: lockLabel(itemLevel(id), L),
                        onclick: () => { this.selShop = id; this.app.audio.play('ui'); this.render(); },
                    }))),
                    h('div', { class: 'detail' },
                        h('div', { class: 'd-name r-' + r.id }, it.name),
                        h('div', { class: 'd-type' }, `${SLOT_NAMES[it.slot]} · ${r.name} · livello ${req}${owned(selId) ? ` · ne possiedi ${owned(selId)}` : ''}`),
                        gearDetail(selId, el),
                        h('div', { class: 'd-flavor' }, it.desc),
                        h('div', { class: 'btn-row', style: { justifyContent: 'space-between' } }, coin(it.price),
                            h('div', { class: 'btn-row' }, this.purse(),
                                btn('Compra', async () => {
                                    const res = await this.act('shop:buy', { itemId: selId }, `Hai comprato: ${it.name}`);
                                    if (res.ok) this.act('equip', { slot: it.slot, uid: res.uid }, `Indossi: ${it.name}`);
                                }, { cls: 'btn-primary', ic: 'coins', disabled: me.coins < it.price || tooLow }))),
                        tooLow ? h('p', { class: 'req', style: { margin: '8px 0 0' } }, `Torna quando sarai al livello ${req}. Puoi già provarlo addosso.`)
                            : me.coins < it.price ? h('p', { class: 'muted small', style: { margin: '8px 0 0' } }, 'Ti mancano ', coin(it.price - me.coins), '. Vinci qualche duello nell\'Arena!') : null))));
    }

    // --- LIBRO DELLA MAESTRIA (livello, esperienza, i tre rami, statistiche, Rito dell'Oblio) ---
    p_maestria(arg) {
        const app = this.app, me = app.me, off = !!me.offline || !app.net.connected;
        const lp = levelProgress(me.xp || 0), L = me.level || lp.level;
        const t = { forza: 0, tempra: 0, maestria: 0, ...(me.talents || {}) };
        const pts = app.unspentPoints();
        const el = me.card?.element || 'palude', E = ELEMENTS[el];
        const st = computeStats({ element: el, weapon: app.look().weapon, level: L, talents: t, gear: app.gear(), gearPlus: app.gearPlus(), seals: me.sealsOn });
        const head = h('div', { class: 'lvl-head' },
            h('div', { class: 'lvl-badge' }, L),
            h('div', {},
                h('div', { class: 'lvl-title' }, titleFor(L)),
                h('div', { class: 'lvl-bar' }, h('i', { style: { width: `${Math.round(lp.pct * 100)}%` } })),
                h('div', { class: 'lvl-sub' }, lp.need ? `${fmt(lp.into)} / ${fmt(lp.need)} esperienza per il livello ${L + 1}` : 'Hai raggiunto il livello massimo.')),
            h('div', { class: 'pts-big' }, h('b', {}, pts), pts === 1 ? 'punto da spendere' : 'punti da spendere'));
        const path = (k) => {
            const T = TALENTS[k], v = t[k];
            return h('div', { class: 'path' },
                h('div', { class: 'path-head', html: iconSVG(T.icon) }, T.name, h('span', { class: 'n' }, `${v}/${TALENT_CAP}`)),
                h('div', { class: 'path-per' }, `Ogni punto: ${T.per}.`),
                h('div', { class: 'pips' }, Array.from({ length: TALENT_CAP }, (_, i) => h('i', { class: (i < v ? 'on' : '') + ((i + 1) % 5 === 0 ? ' mark' : '') }))),
                Object.entries(T.traits).map(([n, tr]) => h('div', { class: 'trait' + (v >= +n ? ' on' : '') }, h('span', { class: 'n' }, n), h('div', {}, h('strong', {}, tr.name), tr.desc))),
                btn('Un punto qui', () => this.act('talent:add', { path: k }, `${T.name}: ${v + 1}`), { cls: 'btn-primary btn-sm', ic: 'star', disabled: off || pts <= 0 || v >= TALENT_CAP }));
        };
        const opp = OPPOSITE[el], ring = RING.indexOf(el);
        const beats = ring >= 0 ? RING[(ring + 1) % 6] : null, fears = ring >= 0 ? RING[(ring + 5) % 6] : null;
        const dOpp = opp ? dissonance(st, opp) : { hit: 0, sp: 0 }, dAny = dissonance(st, beats || 'fango');
        const row = (label, value, cls) => h('div', {}, h('span', {}, label), h('b', { class: cls || '' }, value));
        const stats = h('div', { class: 'statgrid' },
            row('Danni', `×${st.atk.toFixed(2)}`, st.atkBonus ? 'up' : ''),
            row('Difesa', pctTxt(st.def), st.def > 0 ? 'up' : st.def < 0 ? 'down' : ''),
            row('Punti vita', st.hpMax),
            row('Velocità', pctTxt(st.spd), st.spd > 1 ? 'up' : st.spd < 1 ? 'down' : ''),
            row('Carica SUPER', `×${st.meterGain.toFixed(2)}`),
            row('Durata effetti', `+${pctTxt(st.effMul - 1)}`),
            row('Peso', `${st.load} / ${Math.round(st.cap * 10) / 10}`, st.over ? 'down' : ''),
            st.immune ? row('Dissonanza', 'immune', 'up')
                : row(opp ? `Dissonanza contro ${ELEMENTS[opp].name}` : 'Dissonanza', opp ? `${pctTxt(dOpp.hit)} colpi · ${pctTxt(dOpp.sp)} SUPER` : '—', dOpp.hit > 0.12 ? 'down' : ''),
            dAny.hit > 0 && !st.immune ? row('Dissonanza in ogni duello', `${pctTxt(dAny.hit)} colpi`, 'down') : null);
        const wheel = h('div', { style: { display: 'grid', gap: '6px' } },
            h('div', { class: 'btn-row' }, elIcon(el), h('b', {}, `Il tuo seme: ${E.name}`)),
            ring >= 0 ? h('div', { class: 'set-line' }, 'Batti ', h('b', {}, ELEMENTS[beats].name), ' (+15% di danni e SUPER più rapida), temi ', h('b', {}, ELEMENTS[fears].name), ' (−10%), il tuo opposto è ', h('b', {}, ELEMENTS[opp].name), ': fra voi c\'è Dissonanza.')
                : h('div', { class: 'set-line' }, 'Il Fango sta fuori dalla Ruota: nessun vantaggio, nessuna debolezza e mai Dissonanza. Le tue palle di fango tolgono la SUPER al nemico per qualche secondo.'));
        const sets = h('div', {}, SETS.map(x => {
            const n = x.items.filter(i => st.gear.includes(i)).length, on = st.sets.includes(x.id);
            return h('div', { class: 'set-line' + (on ? ' on' : '') }, h('b', {}, x.name), ` (${n}/${x.items.length}${x.weapon ? ' + arma' : ''})`, `: ${x.desc}`);
        }));
        const xpInfo = h('ul', { class: 'gear-lines' },
            h('li', {}, `Duello vinto ${XP.WIN} (fino a +${XP.WIN_LEVEL_MAX} contro chi ha più livelli), perso ${XP.LOSS}, almeno 20 secondi di combattimento.`),
            h('li', {}, me.firstWin ? 'Prima vittoria del giorno: già presa, torna domani.' : 'Prima vittoria del giorno: vale doppio.'),
            me.rest ? h('li', {}, `Riposo: i prossimi ${me.rest} duelli valgono doppio.`) : h('li', {}, 'Riposo: ogni 8 ore lontano dall\'isola, un duello vale doppio.'),
            h('li', {}, `Allenamento col Fantasma: ${XP.PRACTICE[1]}, ${XP.PRACTICE[2]} o ${XP.PRACTICE[3]} a vittoria (oggi ancora ${me.practiceLeft ?? XP.PRACTICE_DAILY}).`),
            h('li', {}, `Scommessa vinta ${XP.BET_WIN}, tributo del giorno ${XP.DAILY}.`),
            h('li', {}, `Pesca nella Nebbia: da 6 a 55 a pesce (${FISH_DAILY} pescate piene al giorno). Frammenti e fuochi fatui: ${GATHER.xp} ciascuno.`),
            (me.blessUntil || 0) > Date.now() ? h('li', { class: 'up' }, `Benedizione della Custode: +${Math.round(BLESSING.xp * 100)}% fino alle ${new Date(me.blessUntil).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}.`) : null,
            (me.sealsOn || []).includes('corvo') ? h('li', { class: 'up' }, 'Sigillo del Corvo: +5% su tutto.') : null);
        const spent = TALENT_IDS.reduce((a, k) => a + t[k], 0);
        const rite = arg === 'altare'
            ? h('div', { class: 'detail' }, h('div', { class: 'd-name' }, "Il Rito dell'Oblio"),
                lore('«Dimentica ciò che hai imparato, e imparalo di nuovo.» La Custode senza Volto ti restituisce tutti i punti spesi.'),
                h('div', { class: 'btn-row', style: { justifyContent: 'space-between' } },
                    h('span', { class: 'muted small' }, me.respecs ? h('span', {}, 'Costo ', coin(RESPEC_COST)) : 'La prima volta è gratis'),
                    btn('Celebra il rito', async () => { const r = await this.act('talent:reset', {}, "Il rito è compiuto: i tuoi punti sono liberi"); if (r.ok) this.app.audio.play('special'); }, { cls: 'btn-danger', ic: 'rune', disabled: off || !spent || (me.respecs > 0 && me.coins < RESPEC_COST) })))
            : h('p', { class: 'muted small' }, "Per ridistribuire i punti si celebra il Rito dell'Oblio all'Altare della Cappella in Rovina.");
        // il piatto di Nonna Lux che hai in corpo (Libro IV): quanto dura ancora
        const food = me.food && me.food.until > Date.now() ? h('p', { class: 'cook-food' }, h('b', {}, 'In forze: '), `${RICETTE[me.food.dish].name} ${'★'.repeat(me.food.stars)} · ancora ${Math.ceil((me.food.until - Date.now()) / 60000)} minuti nei duelli`) : null;
        this.set('star', 'Libro della Maestria', off ? this.needOnline() : null, head, food,
            h('div', { class: 'paths' }, TALENT_IDS.map(path)),
            h('div', { class: 'split', style: { marginTop: '16px' } },
                h('div', {}, sect('star', 'Le tue statistiche'), stats, sect('crystal', 'La Ruota dei Semi'), wheel),
                h('div', {}, sect('shield', 'Corredi'), sets, sect('scroll', "Da dove arriva l'esperienza"), xpInfo, this.titlesView(L), rite)));
    }
    titlesView(L) {
        const me = this.app.me, own = me.titles || [];
        const chip = (id, label, how) => h('button', { class: 'chip' + ((me.titleOn || null) === id ? ' sel' : ''), title: how || '', disabled: me.offline, onclick: () => this.act('title:set', { id }) }, label);
        return h('div', {}, sect('crown', 'Titoli'),
            h('div', { class: 'chips' }, chip(null, titleFor(L), 'Il titolo del tuo livello'), own.map(id => chip(id, TITLES[id].name, TITLES[id].how))),
            h('p', { class: 'muted small' }, 'Ancora da conquistare: ', Object.entries(TITLES).filter(([id]) => !own.includes(id)).map(([, t]) => `${t.name} (${t.how.toLowerCase()})`).join(' · ') || 'nessuno, li hai tutti.'),
            me.charisma ? h('p', { class: 'muted small' }, `Carisma da In Onda!: +${Math.round(me.charisma * 1000) / 10}% sulle scommesse vinte.`) : null);
    }

    // --- ALTARE DEI SETTE SEMI (Cappella in Rovina): risveglio, incantamento, infusione, fusione, sigilli, offerta ---
    p_altare() {
        const app = this.app, me = app.me, L = me.level || 1, el = me.card?.element || 'palude';
        const off = !!me.offline || !app.net.connected, mats = me.mats || {};
        const T = 'Altare dei Sette Semi';
        const intro = lore("«Porta qui ciò che hai raccolto sull'isola. Io non ho volto, ma vedo tutto quello che sei.» La Custode senza Volto veglia sull'altare.");
        const maestria = btn("Libro della Maestria e Rito dell'Oblio", () => this.open('maestria', 'altare'), { cls: 'btn-sm', ic: 'star' });
        if (L < ALTAR_LEVEL) return this.set('altar', T, intro, h('div', { class: 'empty' }, `La Custode ti riceverà dal livello ${ALTAR_LEVEL}. Vinci un duello o allenati col Fantasma.`), h('div', { class: 'btn-row mid' }, maestria));
        const [tab, bar] = this.tabBar('altare', [['carta', 'Risveglio', 'card'], ['incanto', 'Incantamento', 'sparkles'], ['infusione', 'Infusione', 'cauldron'], ['fusione', 'Fusione', 'runestone'], ['sigilli', 'Sigilli', 'waxseal'], ['offerta', 'Offerta', 'candle']]);
        // materiali richiesti: verdi se li hai, rossi se mancano
        const needs = (need, coins) => {
            let ok = (me.coins || 0) >= (coins || 0);
            const chips = Object.entries(need).map(([k, n]) => {
                const M = MATS[k], have = mats[k] || 0;
                if (have < n) ok = false;
                return h('span', { class: 'need ' + (have >= n ? 'ok' : 'no'), title: M.where, html: iconSVG(M.icon) }, `${M.name} ${have}/${n}`);
            });
            if (coins) chips.push(h('span', { class: 'need ' + ((me.coins || 0) >= coins ? 'ok' : 'no') }, coin(coins)));
            return { ok, el: h('div', { class: 'needs' }, chips) };
        };
        const check = (ok, text) => h('li', { class: ok ? 'ok' : 'no', html: iconSVG(ok ? 'star' : 'lock') }, text);
        const request = async (ev, data) => {
            const r = await app.net.request(ev, data);
            if (!r.ok) { toast(r.msg || 'La Custode scuote la testa', { kind: 'bad' }); app.audio.play('error'); }
            return r;
        };
        let body;
        if (tab === 'carta') {
            const G = me.grade || 0, cur = gradeOf(G), next = CARD_GRADES[G + 1];
            let nextBox;
            if (!next) nextBox = h('p', { class: 'muted' }, 'La tua carta è al grado più alto.');
            else if (next.locked) nextBox = h('div', { class: 'detail' }, h('div', { class: 'd-name', style: { color: next.color } }, `Prossimo grado: ${next.name}`), h('div', { class: 'd-flavor' }, next.gives), h('p', { class: 'req' }, next.locked));
            else {
                const n = needs(resolveMats(next.mats, el), next.coins);
                const tr = next.trial, trialOk = tr.kind === 'wins' ? (me.cardWins || 0) >= tr.n : tr.kind === 'league' ? (me.peakLeague || 0) >= tr.n : !!me.fishLog?.[tr.fish]?.n;
                const lvOk = L >= next.lv;
                nextBox = h('div', { class: 'detail' },
                    h('div', { class: 'd-name', style: { color: next.color } }, `Prossimo grado: ${next.name}`),
                    h('div', { class: 'd-flavor' }, next.gives),
                    h('ul', { class: 'checks' }, check(lvOk, `Livello ${next.lv}${lvOk ? '' : ` (sei al ${L})`}`),
                        check(trialOk, `Prova: ${tr.text}${tr.kind === 'wins' ? ` · ${Math.min(me.cardWins || 0, tr.n)}/${tr.n}` : ''}`)),
                    n.el,
                    h('div', { class: 'btn-row end' }, btn('Risveglia la carta', async () => {
                        const r = await request('altar:awaken', {});
                        if (!r.ok) return;
                        app.audio.play('awaken');
                        toast(h('div', {}, h('b', {}, `La tua carta è ${r.name}!`), h('div', {}, next.gives + '.')), { kind: 'coin', icon: 'sparkles', duration: 8000 });
                    }, { cls: 'btn-primary', ic: 'sparkles', disabled: off || !lvOk || !trialOk || !n.ok })));
            }
            body = h('div', { class: 'split' },
                h('div', { class: 'center' }, app.local.cardImage ? holoImg(app.local.cardImage, G, 'altar-card') : null,
                    h('p', { class: 'muted small' }, `Grado: ${cur.name}${cur.seals ? ` · ${cur.seals === 1 ? 'un posto' : `${cur.seals} posti`} per i sigilli` : ''}`)),
                h('div', {}, intro, nextBox,
                    sect('star', 'I gradi della carta'),
                    h('div', { class: 'grades' }, CARD_GRADES.slice(1).map((g, i) => h('div', { class: 'grade' + (G >= i + 1 ? ' on' : '') },
                        h('b', { style: { color: g.color } }, g.name), h('span', {}, `livello ${g.lv}`), h('small', {}, g.gives)))),
                    h('p', { class: 'muted small' }, 'Chi cambia seme scende di un grado: la nebbia ricorda.')));
        } else if (tab === 'incanto') {
            const eq = new Set(Object.values(me.equipment || {}));
            const inv = [...(me.inventory || [])].sort((a, b) => (eq.has(b.uid) - eq.has(a.uid)) || ORDER[itemInfo(a).slot] - ORDER[itemInfo(b).slot]);
            const sel = inv.find(e => e.uid === this.selAlt) || inv[0];
            this.selAlt = sel?.uid;
            const cap = enchantCap(L), capNext = enchantCapNext(L);
            let detail = h('p', { class: 'muted' }, 'Non hai niente da incantare.');
            if (sel) {
                const inf = itemInfo(sel), isW = sel.kind === 'weapon', cur = inf.plus || 0, step = ENCHANT[cur + 1];
                const eff = (p) => isW ? `+${Math.round(p * ENCHANT_STEP.weapon * 100)}% di danni` : `+${Math.round(p * ENCHANT_STEP.gear * 100)}% di difesa`;
                let action;
                if (cur >= 10) action = h('p', { class: 'up' }, 'Il pezzo è a +10: la Custode non può fare di più.');
                else if (cur >= cap) action = h('p', { class: 'req' }, `Al tuo livello la Custode incanta fino a +${cap}.${capNext ? ` Dal livello ${capNext[0]} fino a +${capNext[1]}.` : ''}`);
                else {
                    const n = needs(enchantMats(step, mats, el), step.coins);
                    const scroll = this.useScroll && step.drop && (mats.pergamena || 0) > 0;
                    action = [
                        h('div', { class: 'ench-line' }, h('b', {}, `Verso +${cur + 1}`), ` ${eff(cur + 1)} · riesce ${Math.round(step.ok * 100)} volte su 100`),
                        step.drop ? h('p', { class: 'warn' }, 'Se fallisce, il pezzo scende di un livello. Non si rompe mai.') : step.ok < 1 ? h('p', { class: 'muted small' }, 'Se fallisce perdi solo i materiali.') : null,
                        n.el,
                        step.drop ? h('label', { class: 'check-line' }, h('input', { type: 'checkbox', checked: !!this.useScroll, disabled: !(mats.pergamena > 0), onchange: (e) => { this.useScroll = e.target.checked; this.render(); } }),
                            ` Usa una Pergamena Benedetta (ne hai ${mats.pergamena || 0}): se fallisce non scende`) : null,
                        h('div', { class: 'btn-row end' }, btn('Incanta', async () => {
                            const r = await request('altar:enchant', { uid: sel.uid, scroll });
                            if (!r.ok) return;
                            const base = inf.name.replace(/ \+\d+$/, '');
                            app.audio.play('anvil');
                            if (r.success) { app.audio.play(r.plus >= 5 ? 'special' : 'coin', { delay: 0.25 }); toast(h('div', {}, h('b', {}, `Riuscito: ${base} +${r.plus}`), r.plus === 5 && isW ? h('div', {}, "Ora l'arma lascia una scia del colore del tuo seme.") : r.plus === 10 && !isW ? h('div', {}, "Il capo ora ha un'aura.") : null), { kind: 'ok', icon: 'sparkles' }); }
                            else if (r.saved) { app.audio.play('block'); toast('Non è riuscito, ma la Pergamena Benedetta ha protetto il pezzo', { icon: 'scroll' }); }
                            else { app.audio.play('error'); toast(r.plus < r.from ? `Non è riuscito: il pezzo scende a +${r.plus}` : "Non è riuscito, ma il pezzo resta com'era", { kind: 'bad', icon: 'sparkles' }); }
                        }, { cls: 'btn-primary', ic: 'sparkles', disabled: off || !n.ok })),
                    ];
                }
                detail = h('div', { class: 'detail' },
                    h('div', { class: 'd-name r-' + tierOf(sel).id }, inf.name),
                    h('div', { class: 'd-type' }, `${SLOT_NAMES[inf.slot]} · ${cur ? `ora ${eff(cur)}` : 'mai incantato'}${eq.has(sel.uid) ? ' · indossato' : ''}`),
                    action);
            }
            body = [intro,
                h('div', { class: 'split' },
                    h('div', {}, h('div', { class: 'slot-grid' }, inv.map(e => this.slot({ ic: itemIconName(e), rar: tierOf(e).id, sel: e.uid === sel?.uid, eq: eq.has(e.uid), title: itemInfo(e).name, plus: itemInfo(e).plus, onclick: () => { this.selAlt = e.uid; app.audio.play('ui'); this.render(); } })))),
                    h('div', {}, detail,
                        sect('scroll', 'La scala degli incantamenti'),
                        h('table', { class: 'ench-table' }, h('tr', {}, h('th', {}, 'Livello'), h('th', {}, 'Riesce'), h('th', {}, 'Costo'), h('th', {}, 'Se fallisce')),
                            [[1, 3], [4, 5], [6, 8], [9, 10]].map(([a, b]) => {
                                const s = ENCHANT[a], last = ENCHANT[b];
                                const m = Object.entries(s.mats).map(([k, n]) => `${n} ${({ ess: ['Essenza', 'Essenze'], runa: ['Runa', 'Rune'], frammento: ['Frammento', 'Frammenti'], perla: ['Perla', 'Perle'] })[k]?.[n > 1 ? 1 : 0] || MATS[k].name}`).join(', ');
                                return h('tr', { class: b <= cap ? '' : 'locked' }, h('td', {}, `+${a}…+${b}`), h('td', {}, s.ok === last.ok ? `${Math.round(s.ok * 100)}%` : `${Math.round(s.ok * 100)}–${Math.round(last.ok * 100)}%`), h('td', {}, `${s.coins}–${last.coins} monete, ${m}`), h('td', {}, s.drop ? 'scende di uno' : 'niente'));
                            })),
                        h('p', { class: 'muted small' }, `Arma: +${ENCHANT_STEP.weapon * 100}% di danni a livello, da +5 lascia una scia. Vestiti: +${ENCHANT_STEP.gear * 100}% di difesa a livello, a +10 hanno un'aura. Fino a +3 dal livello 2, +5 dal 10, +8 dal 12, +10 dal 20.`)))];
        } else if (tab === 'infusione') {
            const weapons = (me.inventory || []).filter(e => e.kind === 'weapon');
            const sel = weapons.find(e => e.uid === this.selInf) || weapons.find(e => e.uid === me.equipment?.weapon) || weapons[0];
            this.selInf = sel?.uid;
            const pickEl = ELEMENTS[this.infEl] ? this.infEl : el;
            const lvOk = L >= INFUSE_LEVEL;
            const opp = OPPOSITE[el] === pickEl, has = (mats['ess_' + pickEl] || 0) > 0;
            body = [intro,
                lvOk ? null : h('p', { class: 'req' }, `Le infusioni si imparano dal livello ${INFUSE_LEVEL}. Intanto puoi raccogliere le Essenze vincendo i duelli.`),
                h('div', { class: 'split' },
                    h('div', {}, sect('swords', 'Arma da infondere'),
                        weapons.length ? h('div', { class: 'slot-grid' }, weapons.map(e => this.slot({ ic: e.spec.type, rar: tierOf(e).id, sel: e.uid === sel?.uid, eq: me.equipment?.weapon === e.uid, title: itemInfo(e).name, plus: plusOf(e.spec), onclick: () => { this.selInf = e.uid; this.render(); } }))) : h('p', { class: 'muted' }, 'Non hai armi.'),
                        sel ? h('div', { class: 'detail' }, h('div', { class: 'd-name r-' + tierOf(sel).id }, itemInfo(sel).name), weaponLines(sel.spec, el)) : null),
                    h('div', {}, sect('vial', 'Essenza'),
                        h('div', { class: 'el-pick' }, ELEMENT_IDS.map(k => h('button', { class: 'chip' + (k === pickEl ? ' sel' : ''), onclick: () => { this.infEl = k; this.render(); } }, elIcon(k), ELEMENTS[k].name, h('small', {}, `${mats['ess_' + k] || 0}`)))),
                        h('div', { class: 'detail' },
                            h('div', { class: 'd-name' }, `Infusione di ${ELEMENTS[pickEl].name}`),
                            h('div', {}, INFUSE[pickEl]),
                            opp ? h('p', { class: 'warn' }, `${ELEMENTS[pickEl].name} è l'opposto del tuo seme: l'effetto è doppio, ma porti addosso la Dissonanza (+5% di colpi che sfrigolano, +10% di SUPER che si dissolvono).`) : null,
                            sel?.spec.inf ? h('p', { class: 'muted small' }, `L'arma è già infusa di ${ELEMENTS[sel.spec.inf].name}: la nuova infusione prende il suo posto.`) : null,
                            needs({ ['ess_' + pickEl]: 1 }, INFUSE_COST).el,
                            h('div', { class: 'btn-row end' }, btn('Infondi', async () => {
                                const r = await request('altar:infuse', { uid: sel.uid, el: pickEl });
                                if (r.ok) { app.audio.play('special'); toast(`${itemInfo(sel).name} ora porta il seme di ${ELEMENTS[pickEl].name}`, { kind: 'ok', icon: 'cauldron' }); }
                            }, { cls: 'btn-primary', ic: 'cauldron', disabled: off || !lvOk || !sel || !has || sel?.spec.inf === pickEl || (me.coins || 0) < INFUSE_COST })))))];
        } else if (tab === 'fusione') {
            const pickEl = ELEMENTS[this.fuseEl] ? this.fuseEl : (ELEMENT_IDS.find(k => k !== el && (mats['ess_' + k] || 0) > 0) || ELEMENT_IDS.find(k => k !== el));
            const runeN = needs({ frammento: FUSE.runa.frammento, ['ess_' + pickEl]: FUSE.runa.ess }, FUSE.runa.coins);
            const trasN = needs({ ['ess_' + pickEl]: FUSE.trasmuta.ess }, FUSE.trasmuta.coins);
            const go = (recipe) => async () => { const r = await request('altar:fuse', { recipe, el: pickEl }); if (r.ok) { app.audio.play('special'); toast(`La Custode ti consegna: ${MATS[r.out].name}`, { kind: 'ok', icon: MATS[r.out].icon }); } };
            body = [intro,
                sect('vial', 'Scegli il seme'),
                h('div', { class: 'el-pick' }, ELEMENT_IDS.map(k => h('button', { class: 'chip' + (k === pickEl ? ' sel' : ''), onclick: () => { this.fuseEl = k; this.render(); } }, elIcon(k), ELEMENTS[k].name,
                    h('small', {}, `${mats['ess_' + k] || 0} ess. · ${mats['runa_' + k] || 0} rune`)))),
                h('div', { class: 'split', style: { marginTop: '12px' } },
                    h('div', { class: 'detail' }, h('div', { class: 'd-name' }, `Runa ${RUNE_NAMES[pickEl]}`),
                        h('div', { class: 'd-flavor' }, `Otto Frammenti di Runa fusi con un'Essenza di ${ELEMENTS[pickEl].name}. Le rune servono per i +9 e +10 e per la carta Incisa.`),
                        runeN.el, h('div', { class: 'btn-row end' }, btn('Fondi la runa', go('runa'), { cls: 'btn-primary', ic: 'runestone', disabled: off || !runeN.ok }))),
                    h('div', { class: 'detail' }, h('div', { class: 'd-name' }, `Trasmutazione in ${ELEMENTS[el].name}`),
                        pickEl === el ? h('p', { class: 'muted' }, 'Scegli un seme diverso dal tuo: tre sue Essenze diventano una del tuo seme.')
                            : [h('div', { class: 'd-flavor' }, `Tre Essenze di ${ELEMENTS[pickEl].name} diventano un'Essenza di ${ELEMENTS[el].name}, il tuo seme. Servono per risvegliare la carta.`),
                                trasN.el, h('div', { class: 'btn-row end' }, btn('Trasmuta', go('trasmuta'), { cls: 'btn-primary', ic: 'vial', disabled: off || !trasN.ok }))]))];
        } else if (tab === 'sigilli') {
            const G = me.grade || 0, slots = gradeOf(G).seals, on = me.sealsOn || [], owned = new Set(me.seals || []);
            body = [intro,
                h('p', {}, slots ? `La tua carta ${gradeOf(G).name} ha ${slots === 1 ? 'un posto' : `${slots} posti`} per i sigilli: ne usi ${on.length}.` : 'Una carta Comune non ha posti per i sigilli: risvegliala in Filigrana per avere il primo.'),
                h('div', { class: 'list' }, Object.entries(SEALS).map(([id, S]) => h('div', { class: 'row seal-row' + (owned.has(id) ? '' : ' unknown') },
                    h('span', { class: 'seal-ic', html: iconSVG(S.icon) }),
                    h('div', { class: 'grow' }, h('div', { class: 'nm' }, owned.has(id) ? S.name : '???'), h('div', { class: 'sub' }, owned.has(id) ? S.desc : S.where)),
                    owned.has(id) ? (on.includes(id)
                        ? btn('Togli', async () => { const r = await request('altar:seal', { id, on: false }); if (r.ok) app.audio.play('ui'); }, { cls: 'btn-sm' })
                        : btn('Incastona', async () => { const r = await request('altar:seal', { id, on: true }); if (r.ok) { app.audio.play('coin'); toast(`${S.name} incastonato sulla carta`, { kind: 'ok', icon: S.icon }); } }, { cls: 'btn-sm btn-primary', disabled: off || on.length >= slots })) : null)))];
        } else {
            const active = (me.blessUntil || 0) > Date.now();
            const until = active ? new Date(me.blessUntil).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : null;
            body = [intro,
                h('div', { class: 'detail' }, h('div', { class: 'd-name' }, 'Offerta alla Custode'),
                    h('div', { class: 'd-flavor' }, `Lascia ${BLESSING.coins} Sputnik Coin sull'altare: per un'ora ogni cosa ti dà il ${Math.round(BLESSING.xp * 100)}% di esperienza in più. La Custode accetta un'offerta al giorno.`),
                    active ? h('p', { class: 'up' }, `Sei benedetto fino alle ${until}.`) : me.blessedToday ? h('p', { class: 'muted' }, 'Per oggi la Custode ha già accettato la tua offerta.') : null,
                    h('div', { class: 'btn-row end' }, btn("Lascia l'offerta", async () => {
                        const r = await request('altar:offer', {});
                        if (r.ok) { app.audio.play('special'); toast("La fiamma dell'altare si alza: sei benedetto per un'ora", { kind: 'coin', icon: 'candle' }); }
                    }, { cls: 'btn-primary', ic: 'candle', disabled: off || active || me.blessedToday || (me.coins || 0) < BLESSING.coins }))),
                sect('star', "Il Rito dell'Oblio"),
                h('p', { class: 'muted' }, "Nel Libro della Maestria, qui all'altare, puoi ridistribuire i tuoi punti."),
                h('div', { class: 'btn-row' }, maestria),
                sect('star', 'La Rinascita'),
                h('p', { class: 'muted' }, `Al livello ${REBIRTH.level} la Custode ti fa rinascere: torni al livello 1 e ridistribuisci la Maestria da capo, ma tieni oggetti, carta e materiali. Ogni Rinascita aggiunge una stella sulla carta e il ${Math.round(REBIRTH.xp * 100)}% di esperienza per sempre (fino a ${REBIRTH.max} volte).${me.rebirths ? ` Sei rinato ${me.rebirths} ${me.rebirths === 1 ? 'volta' : 'volte'}.` : ''}`),
                h('div', { class: 'btn-row' }, btn('Rinasci', async () => {
                    if (!confirm('Rinascere? Tornerai al livello 1, con una stella in più.')) return;
                    const r = await request('altar:rebirth', {});
                    if (r.ok) { app.audio.play('special'); toast('Sei rinato: una nuova stella brilla sulla tua carta', { kind: 'coin', icon: 'star', duration: 8000 }); }
                }, { cls: 'btn-danger', ic: 'star', disabled: off || L < REBIRTH.level || (me.rebirths || 0) >= REBIRTH.max }))];
        }
        this.set('altar', T, off ? this.needOnline() : null, h('div', { class: 'bag-head' }, h('div', { style: { flex: 1 } }, bar), this.purse()), body);
    }

    // =================================================================
    //  FASI 3 E 4: GLI ABITANTI, LE TAGLIE, IL PEDAGGIO, IL CIMITERO,
    //  LE TAVOLETTE, I CASTONI
    // =================================================================
    // --- DIALOGO CON UN ABITANTE ---
    p_npc(arg) {
        const app = this.app, id = arg?.id, N = NPCS[id];
        if (!N) return this.close();
        const line = this.npcLineText = npcLine(app, id, (this.npcLine = ((this.npcLine ?? -1) + 1)));
        const go = { diario: () => { this.tabs.bag = 'diario'; this.open('inventario'); }, forgia: () => { this.tabs.forge = 'crea'; this.open('forgia'); }, castoni: () => { this.tabs.forge = 'castoni'; this.open('forgia'); },
            sartoria: () => this.open('sartoria'), bazar: () => this.open('bazar'), bacheca: () => this.open('bacheca'), altare: () => this.open('altare'),
            tombe: () => { this.tabs.tombe = 'prato'; this.open('tombe'); }, veglia: () => { this.tabs.tombe = 'veglia'; this.open('tombe'); }, pedaggio: () => this.open('pedaggio'),
            faro: () => { this.close(); app.travel('faro'); }, relitto: () => { this.close(); app.travel('relitto'); }, baratto: () => this.open('baratto'), canna: () => this.open('canna'), pet: () => this.open('pet'), tavole: () => this.open('tavole'), riva: () => { this.close(); app.travel('riva'); }, molo: () => { this.close(); app.travel('molo'); },
            dispensa: () => this.open('dispensa'), cucina: () => this.open('cucina'), sirika_shop: () => this.open('sirika_shop', { who: id }) };
        const portrait = h('canvas', { class: 'npc-portrait', width: 220, height: 220 });
        requestAnimationFrame(() => { try { portrait.getContext('2d').drawImage(app.studio.portrait(N.app, N.look || {}, 220, 'bust'), 0, 0); } catch { /* ok */ } });
        this.set('talk', id === 'nonna' ? nonnaName(app.me?.libro2) : N.name,
            h('div', { class: 'npc-box' },
                h('div', { class: 'npc-left' }, portrait, h('div', { class: 'muted small center' }, N.where)),
                h('div', { class: 'npc-right' },
                    robBox(app, id),
                    l2Box(app, id),
                    storyBox(app, id),
                    h('div', { class: 'npc-say' }, `«${line}»`),
                    arg.learned != null ? h('div', { class: 'npc-learn', html: iconSVG('quill') }, h('b', {}, 'Ti ha insegnato una risposta per il Pedaggio dello Spettro: '), `«${INSULTS[arg.learned][1]}»`) : null,
                    arg.first && arg.xp ? h('p', { class: 'muted small' }, `Prima chiacchierata: +${arg.xp} esperienza.`) : null,
                    h('div', { class: 'btn-row' },
                        N.actions.filter(([k]) => k !== 'riva' || l2At(app.me?.libro2) >= L2AT(5, 2)).map(([k, label]) => btn(label, () => go[k]?.(), { cls: 'btn-primary', ic: { diario: 'openbook', forgia: 'anvil', castoni: 'runestone', sartoria: 'needle', bazar: 'scales', bacheca: 'scroll', altare: 'altar', tombe: 'skull', veglia: 'skull', pedaggio: 'ecto', faro: 'lantern', relitto: 'wave', riva: 'lantern', molo: 'wave', baratto: 'handshake', canna: 'rod', pet: 'raven', tavole: 'map', dispensa: 'cauldron', cucina: 'flask' }[k] })),
                        btn('Altro?', () => { this.render(); app.npcSay(id); }, { ic: 'talk' }),
                        btn('Arrivederci', () => this.close(), { ic: 'close' })))));
    }

    // --- LA DISPENSA DI NONNA LUX (Libro IV): quello che hai raccolto, pescato, portato dalla Riva ---
    p_dispensa() {
        const D = this.app.me?.dispensa || {};
        const row = (id) => { const I = INGR[id]; return h('div', { class: 'row' }, h('span', { class: 'mat-ic', style: { color: '#ffd76a' }, html: iconSVG(I.icon) }),
            h('div', { class: 'grow' }, h('div', { class: 'nm' }, I.name, h('span', { class: 'muted small' }, ' · ne hai ' + (D[id] || 0))), h('div', { class: 'sub' }, I.where))); };
        const group = (title, ids) => ids.length ? [sect('cauldron', title), h('div', { class: 'list' }, ids.map(row))] : null;
        const fish = INGR_IDS.filter(id => INGR[id].fish && (D[id] || 0) > 0);
        this.set('cauldron', 'La dispensa di Nonna Lux',
            lore('«Quello che porti, io lo scrivo. Quello che scrivo, non si perde.» Al massimo ' + DISPENSA_MAX + ' per ingrediente.'),
            group('Dal bosco', ['funghi', 'erbe', 'bacche', 'acqua_nebbia']),
            group('Dal Molo', fish),
            fish.length ? null : h('p', { class: 'muted small' }, 'Nessun pesce, per ora: quelli che peschi al Molo finiscono anche qui.'),
            group('Dalla Riva di Là', ['pane_tobia']));
    }

    // =================================================================
    //  IL ROMANZO DELLA NEBBIA
    // =================================================================
    // i luoghi della storia senza abitante: il Ratto in piazza, le pietre, lo specchio
    p_storia(arg) {
        const app = this.app, who = arg?.who;
        const extra = who === 'pietre' ? [btn('Il Canto delle Pietre', () => { this.close(); app.canto.start(); }, { ic: 'runestone' })]
            : who === 'specchio' ? [btn('Specchiati', () => { this.close(); app.editAppearance(); }, { ic: 'mirror' })] : [];
        const box = storyBox(app, who, extra);
        this.set(who === 'specchio' ? 'mirror' : who === 'pietre' ? 'runestone' : 'openbook', STORY_SPOTS[who]?.name || 'Il Romanzo della Nebbia',
            box || [h('p', { class: 'lore' }, 'Per ora qui c\'è solo silenzio.'), h('div', { class: 'btn-row' }, extra)]);
    }
    // il Libro dell'Approdo (tasto G)
    p_libro() {
        this.set('openbook', 'Il Libro dell\'Approdo', bookContent(this.app, this));
    }
    // il Nome Vero: quello che propone il libro, o uno scritto da te
    p_nomevero(arg) {
        const app = this.app, st = app.me?.story || {}, c = storyCtx(app);
        const proposal = arg?.name || st.name || '';
        const input = h('input', { type: 'text', id: 'nv-mine', maxlength: 60, placeholder: 'Scrivi il tuo Nome Vero', value: st.mine ? st.name : '' });
        const msg = h('p', { class: 'auth-msg' });
        const send = async (mine) => {
            const r = await app.net.request('story:name', mine ? { mine: true, name: input.value } : {});
            if (!r.ok) { msg.textContent = r.msg; msg.className = 'auth-msg bad'; return; }
            app.applyStory(r.story);
            app.audio.play('saved');
            toast(h('div', {}, h('b', {}, 'Il tuo Nome Vero'), h('div', {}, r.name)), { kind: 'coin', icon: 'quill', duration: 9000 });
            this.close();
        };
        this.set('quill', 'Il Nome Vero',
            lore('Lo specchio ti ha restituito tutte le tue risposte. Il libro le ha messe in fila e ne ha tirato fuori un nome. Puoi tenerlo, o scriverne uno tuo.'),
            h('div', { class: 'nv-box' }, h('small', {}, 'Il libro propone'), h('b', {}, proposal), h('p', {}, ritratto(c))),
            h('div', { class: 'btn-row' }, btn('Lo accetto', () => send(false), { cls: 'btn-primary', ic: 'seal' })),
            sect('quill', 'Oppure scrivilo tu'),
            h('form', { class: 'acc-form two', onsubmit: (e) => { e.preventDefault(); send(true); } }, input, h('button', { type: 'submit', class: 'btn' }, 'Usa il mio')),
            msg);
    }

    // --- LA BACHECA DELLE TAGLIE ---
    p_bacheca() {
        const app = this.app, me = app.me, B = me.bounty;
        const T = 'Bacheca delle Taglie';
        if (!B || me.offline) return this.set('scroll', T, this.needOnline() || h('div', { class: 'empty' }, 'La bacheca è vuota.'));
        const R = BOUNTY_REWARD;
        const row = (b, weekly, i) => {
            const pct = Math.min(1, b.have / b.n);
            return h('div', { class: 'bounty' + (b.done ? ' done' : '') + (weekly ? ' weekly' : '') },
                h('div', { class: 'b-txt' }, h('b', {}, bountyText(b, weekly)), h('div', { class: 'b-bar' }, h('i', { style: { width: `${pct * 100}%` } })),
                    h('small', {}, `${b.have} / ${b.n} · premio: ${weekly ? `${R.weekly.xp} esperienza, ${R.weekly.coins} monete, una Pergamena Benedetta` : `${R.daily.xp} esperienza e ${R.daily.coins} monete`}`)),
                b.claimed ? h('span', { class: 'b-ok' }, 'Riscossa') : btn('Riscuoti', async () => {
                    const r = await this.act('bounty:claim', weekly ? { weekly: true } : { i }, null);
                    if (r.ok) toast(`Taglia riscossa: +${r.xp} esperienza, +${r.coins} monete${r.pergamena ? ', una Pergamena Benedetta' : ''}`, { kind: 'coin', icon: 'scroll' });
                }, { cls: 'btn-sm btn-primary', disabled: !b.done }));
        };
        const M = B.mission;
        this.set('scroll', T, this.needOnline(),
            lore('«Tre lavori al giorno e uno alla settimana. Pago io, cioè il Mercante senza Ombra, e ti trovo ovunque tu sia: non ho ombra, ma ho buone gambe.»'),
            sect('scroll', 'Le taglie di oggi'), B.daily.map((b, i) => row(b, false, i)),
            sect('star', 'La taglia della settimana'), B.weekly ? row(B.weekly, true) : null,
            M ? [sect('letter', 'La missione del telefono bianco'), h('div', { class: 'bounty mission' + (M.done ? ' done' : '') }, h('div', { class: 'b-txt' }, h('b', {}, M.text), h('small', {}, M.done ? 'Compiuta: premio già consegnato' : `${M.have} / ${M.n}`)))]
                : h('p', { class: 'muted small' }, 'Ogni giorno, nella Stanza Bianca, il telefono bianco squilla una volta. Chi risponde riceve una missione segreta.'));
    }

    // --- IL PEDAGGIO DELLO SPETTRO (duello di parole) ---
    async p_pedaggio() {
        const app = this.app, me = app.me, T = 'Il Pedaggio dello Spettro';
        const off = this.needOnline();
        if (off) return this.set('ecto', T, off);
        if ((me.level || 1) < TOLL.level) return this.set('ecto', T, lore(TOLL_LINES.hello), h('div', { class: 'empty' }, `Lo Spettro sfida solo chi è almeno al livello ${TOLL.level}.`));
        const S = this.toll;
        const pips = (n, cls) => h('span', { class: 'pips-inline' }, Array.from({ length: 3 }, (_, i) => h('i', { class: i < n ? cls : '' })));
        const known = (me.comebacks || []).slice().sort(() => Math.random() - 0.5);
        if (!S || S.end) {
            const end = S?.end;
            return this.set('ecto', T,
                lore(end === 'win' ? TOLL_LINES.win : end === 'lose' ? TOLL_LINES.lose : TOLL_LINES.hello),
                end === 'win' && S.coins ? h('p', { class: 'up' }, `+${S.coins} monete e +${S.xp} esperienza.`) : end === 'win' ? h('p', { class: 'muted' }, 'Oggi ti ha già pagato: questa era per la gloria.') : null,
                h('p', { class: 'muted' }, `Conosci ${known.length} risposte su ${INSULTS.length}. Le altre le insegnano gli abitanti dell'isola, le puntate di In Onda! e gli errori: quando sbagli, lo Spettro ti dice quella giusta.`),
                h('div', { class: 'btn-row mid' }, btn(end ? 'Un\'altra sfida' : 'Accetta la sfida', async () => {
                    const r = await app.net.request('toll:start', {});
                    if (!r.ok) return toast(r.msg, { kind: 'bad' });
                    this.toll = { q: r.q, w: 0, l: 0, last: null };
                    this.render();
                    app.audio.voice('spettro', INSULTS[r.q]?.[0] || '');
                }, { cls: 'btn-primary', ic: 'ecto' }), btn('Lascia stare', () => { this.toll = null; this.close(); }, { ic: 'close' })));
        }
        const answer = async (c) => {
            const r = await app.net.request('toll:answer', { c });
            if (!r.ok) return toast(r.msg, { kind: 'bad' });
            const say = r.correct ? TOLL_LINES.right[r.w % TOLL_LINES.right.length] : TOLL_LINES.wrong[r.l % TOLL_LINES.wrong.length];
            Object.assign(S, { w: r.w, l: r.l, last: { correct: r.correct, right: r.right, learned: r.learned, say }, q: r.next, end: r.end, coins: r.coins, xp: r.xp });
            app.audio.play(r.correct ? 'coin' : 'error');
            if (r.learned != null) toast(h('div', {}, h('b', {}, 'Hai imparato una nuova risposta'), h('div', {}, `«${INSULTS[r.learned][1]}»`)), { icon: 'quill', duration: 6000 });
            if (r.end === 'win') { app.audio.play('special'); if (r.title) toast("Ora sei Lingua d'Argento!", { kind: 'coin', icon: 'crown' }); }
            this.render();
            app.audio.voice('spettro', say + (r.next != null && !r.end ? ' ' + (INSULTS[r.next]?.[0] || '') : ''));
        };
        this.set('ecto', T,
            h('div', { class: 'toll-score' }, h('span', {}, 'Tu ', pips(S.w, 'ok')), h('span', {}, 'Lo Spettro ', pips(S.l, 'bad'))),
            S.last ? h('div', { class: 'toll-last ' + (S.last.correct ? 'ok' : 'bad') }, h('b', {}, S.last.say), S.last.correct ? null : h('div', {}, `La risposta giusta era: «${INSULTS[S.last.right][1]}»`)) : null,
            S.q != null ? [h('div', { class: 'toll-insult' }, `«${INSULTS[S.q][0]}»`),
                h('div', { class: 'toll-answers' }, known.map(c => h('button', { class: 'btn toll-ans', onclick: () => answer(c) }, INSULTS[c][1])),
                    h('button', { class: 'btn btn-danger toll-ans', onclick: () => answer(-1) }, 'Ehm... aspetta, ce l\'avevo sulla punta della lingua.'))] : null);
    }

    // --- IL PRATO DEI MORTI E LA VEGLIA (Ossobuco il Becchino) ---
    async p_tombe() {
        const app = this.app, me = app.me, L = me.level || 1, G = me.graves || { dug: {} };
        const [tab, bar] = this.tabBar('tombe', [['prato', 'Il Prato dei Morti', 'skull'], ['veglia', 'La Veglia dei Morti', 'moon']]);
        const T = 'Ossobuco il Becchino';
        const off = this.needOnline();
        if (off) return this.set('skull', T, off);
        if (tab === 'prato') {
            const dug = Object.values(G.dug || {}), safe = GRAVES.length - GRAVES_CURSED;
            const status = L < GRAVES_LEVEL ? h('p', { class: 'req' }, `Il Becchino presta la vanga dal livello ${GRAVES_LEVEL}.`)
                : G.pending != null ? h('div', { class: 'detail' }, h('div', { class: 'd-name' }, 'Uno scheletro ti aspetta'), h('p', {}, 'Hai scavato una tomba maledetta e lo scheletro non è tornato a dormire.'),
                    btn('Affronta lo scheletro', () => { this.close(); app.startSkeleton(); }, { cls: 'btn-primary', ic: 'skull' }))
                : G.over ? h('p', { class: G.won ? 'up' : 'muted' }, G.won ? 'Oggi hai ripulito tutto il Prato dei Morti. Il Becchino ti saluta col cappello.' : 'Per oggi il Becchino ha ricoperto le tombe. Torna domani.')
                : h('p', {}, `Oggi hai scavato ${dug.filter(v => v !== 'x').length} tombe su ${safe} sicure${dug.includes('x') ? ' e rimesso a dormire uno scheletro' : ''}.`);
            return this.set('skull', T, bar,
                lore('«Ogni epitaffio dice quante tombe maledette ci sono intorno. Leggi, poi scava. Oppure scava, poi corri.»'),
                h('ul', { class: 'gear-lines' },
                    h('li', {}, `Avvicinati a una tomba e premi E per scavare. La prima tomba del giorno non è mai maledetta.`),
                    h('li', {}, `Sopra le tombe scavate compare un numero: quante delle tombe vicine (anche in diagonale) sono maledette. In tutto ce ne sono ${GRAVES_CURSED}.`),
                    h('li', {}, 'Dalle tombe sicure escono Ossa Antiche, Ectoplasma, Frammenti o qualche moneta. Da quelle maledette esce uno scheletro: battilo e ti lascia le sue ossa, perdi e il Becchino chiude il prato fino a domani.'),
                    h('li', {}, 'Scava tutte le tombe sicure per il premio del Becchino. Senza mai perdere, ti chiamerà Amico del Becchino.')),
                status);
        }
        this.set('skull', T, bar, h('div', { class: 'empty' }, 'Il Becchino conta i morti...'));
        const V = await app.net.request('veglia:status', {});
        if (this.current !== 'tombe') return;
        const when = 'Il sabato sera, dalle 20 a mezzanotte (ora italiana)';
        const body = !V.ok ? h('div', { class: 'empty' }, V.msg) : [
            h('div', { class: 'veglia-bar' }, h('i', { style: { width: `${Math.min(100, V.kills / V.goal * 100)}%` } }), h('span', {}, V.kingUp ? 'Il Re Annegato è sveglio!' : `${V.kills} / ${V.goal} morti rimessi a dormire`)),
            h('p', { class: 'muted small' }, `${V.participants} ${V.participants === 1 ? 'viandante ha' : 'viandanti hanno'} combattuto stanotte. Più siete, più morti servono, ma prima finite.`),
            !V.open ? h('p', { class: 'req' }, `${when}. Torna allora: la Veglia si combatte tutti insieme.`)
                : L < VEGLIA.level ? h('p', { class: 'req' }, `La Veglia accoglie chi è almeno al livello ${VEGLIA.level}.`)
                : h('div', { class: 'btn-row' },
                    btn(`Affronta un'ondata (${V.waves}/${VEGLIA.waveMax})`, async () => { const r = await app.net.request('veglia:start', {}); if (!r.ok) return toast(r.msg, { kind: 'bad' }); this.close(); app.startVeglia(r.wave); }, { cls: 'btn-primary', ic: 'skull', disabled: V.waves >= VEGLIA.waveMax }),
                    V.kingUp ? btn(`Sfida il Re Annegato (${V.kingTries ?? 3} tentativi)`, async () => { const r = await app.net.request('veglia:start', { king: true }); if (!r.ok) return toast(r.msg, { kind: 'bad' }); this.close(); app.startKing(); }, { cls: 'btn-danger', ic: 'crown', disabled: V.kingBeaten || !V.waves || V.kingTries <= 0 }) : null),
        ];
        this.set('skull', T, bar,
            lore('«Il sabato sera i morti si alzano tutti insieme. Fermateli in tanti, prima che salga il Re.»'),
            h('ul', { class: 'gear-lines' },
                h('li', {}, `${when}, dal livello ${VEGLIA.level}. Ogni viandante può affrontare fino a ${VEGLIA.waveMax} ondate, sempre più forti.`),
                h('li', {}, 'Ogni morto rimesso a dormire conta per tutta l\'isola. Quando ne avete battuti abbastanza, il Re Annegato sale dalla laguna.'),
                h('li', {}, 'Chi ha combattuto nella Veglia può sfidarlo fino a tre volte a notte. Batterlo dà il Cuore del Re Annegato (uno a settimana), che serve per la carta Viva.')),
            body);
    }

    // --- LE TAVOLETTE DELLA CRONACA ---
    p_tavoletta(arg) {
        const me = this.app.me, el = arg?.el, T = TABLETS[el];
        if (!T) return this.close();
        const read = new Set(me.tablets || []);
        this.set('runestone', T.name,
            h('div', { class: 'tablet', style: { '--c': ELEMENTS[el].color } }, h('div', { class: 'tablet-ic', html: iconSVG(el) }), h('p', {}, T.text)),
            arg.first ? h('p', { class: 'up center' }, `+${arg.xp} esperienza`) : null,
            h('div', { class: 'tablet-row' }, Object.keys(TABLETS).map(k => h('span', { class: 'tab-dot' + (read.has(k) ? ' on' : ''), title: read.has(k) ? TABLETS[k].name : 'Ancora da trovare', style: { color: ELEMENTS[k].color }, html: iconSVG(k) }))),
            h('p', { class: 'muted small center' }, `Hai letto ${read.size} tavolette su ${Object.keys(TABLETS).length}. Sono nascoste fra i muretti dell'isola, vicino ai luoghi del loro seme.`),
            arg.all ? h('div', { class: 'detail' }, h('div', { class: 'd-name' }, 'Ora sei Cronista'), h('p', {}, TABLET_REWARD), h('p', { class: 'muted small' }, 'La ricetta è finita nel Libro delle Parole di Runa, in Forgia.')) : null);
    }

    // --- CASTONI E PAROLE DI RUNA (scheda della Forgia) ---
    castoniView(bar) {
        const app = this.app, me = app.me, mats = me.mats || {}, L = me.level || 1, el = me.card?.element;
        const weapons = (me.inventory || []).filter(e => e.kind === 'weapon');
        const sel = weapons.find(e => e.uid === this.selSock) || weapons.find(e => e.uid === me.equipment?.weapon) || weapons[0];
        this.selSock = sel?.uid;
        const T = 'Forgia di Vulcano';
        if (!sel) return this.set('anvil', T, bar, h('div', { class: 'empty' }, 'Non hai armi.'));
        const socks = sel.spec.sockets || [], n = socks.length, next = SOCKETS[n], word = runeWordOf(sel.spec);
        const runes = MAT_IDS.filter(k => k.startsWith('runa_') && mats[k] > 0);
        const free = socks.indexOf(null) >= 0;
        const known = new Set(me.recipes || []);
        const sockEl = socks.map((r, i) => r ? h('div', { class: 'socket full', style: { '--c': ELEMENTS[runeEl(r)].color }, title: RUNE_BONUS[runeEl(r)].text, html: iconSVG('runestone') }, h('small', {}, RUNE_NAMES[runeEl(r)]))
            : h('div', { class: 'socket', title: 'Castone vuoto' }, h('small', {}, `${i + 1}`)));
        this.set('anvil', T, this.needOnline(), bar,
            lore('«Le rune messe a caso sono sassi colorati. Messe in fila dentro l\'arma giusta, parlano.» Mastro Brace apre fino a tre castoni.'),
            h('div', { class: 'split' },
                h('div', {}, sect('swords', 'Arma'),
                    h('div', { class: 'slot-grid' }, weapons.map(e => this.slot({ ic: e.spec.type, rar: tierOf(e).id, sel: e.uid === sel.uid, eq: me.equipment?.weapon === e.uid, title: itemInfo(e).name, plus: plusOf(e.spec), onclick: () => { this.selSock = e.uid; this.render(); } }))),
                    h('div', { class: 'detail' },
                        h('div', { class: 'd-name r-' + tierOf(sel).id }, itemInfo(sel).name),
                        h('div', { class: 'sockets' }, sockEl, n < SOCKETS.length ? h('div', { class: 'socket closed', title: 'Castone chiuso' }, h('small', {}, '+')) : null),
                        word ? h('div', { class: 'word-on', html: iconSVG('sparkles') }, h('b', {}, RUNEWORDS[word].name), ` · ${RUNEWORDS[word].desc}`) : null,
                        socks.filter(Boolean).length ? h('ul', { class: 'gear-lines' }, socks.filter(Boolean).map(r => h('li', {}, `Runa ${RUNE_NAMES[runeEl(r)]}: ${RUNE_BONUS[runeEl(r)].text}`))) : null,
                        next ? h('div', {}, h('div', { class: 'needs' },
                            h('span', { class: 'need ' + ((mats.ossa || 0) >= next.ossa ? 'ok' : 'no'), html: iconSVG('skull') }, `Ossa Antiche ${mats.ossa || 0}/${next.ossa}`),
                            h('span', { class: 'need ' + (me.coins >= next.coins ? 'ok' : 'no') }, coin(next.coins)),
                            h('span', { class: 'need ' + (L >= next.lv ? 'ok' : 'no') }, `livello ${next.lv}`)),
                            btn(`Apri il castone numero ${n + 1}`, () => this.act('forge:socket', { uid: sel.uid }, 'Mastro Brace apre un castone').then(r => r.ok && app.audio.play('heavy')), { cls: 'btn-primary', ic: 'hammer', disabled: L < next.lv || (mats.ossa || 0) < next.ossa || me.coins < next.coins }))
                            : h('p', { class: 'muted small' }, 'Tre castoni: di più non ce ne stanno.'),
                        socks.some(Boolean) ? btn(`Svuota i castoni · ${SOCKET_CLEAR}`, () => { if (confirm('Svuotare i castoni? Le rune si spezzano e non tornano indietro.')) this.act('forge:clear', { uid: sel.uid }, 'I castoni sono vuoti'); }, { cls: 'btn-danger btn-sm', ic: 'close' }) : null)),
                h('div', {}, sect('runestone', 'Le tue rune'),
                    runes.length ? h('div', { class: 'el-pick' }, runes.map(k => h('button', { class: 'chip', disabled: !free, title: free ? 'Incastona nel primo castone libero' : 'Nessun castone libero', onclick: async () => {
                        const r = await app.net.request('forge:rune', { uid: sel.uid, rune: k });
                        if (!r.ok) return toast(r.msg, { kind: 'bad' });
                        app.audio.play('heavy');
                        if (r.discovered) { app.audio.play('special'); toast(h('div', {}, h('b', {}, `Hai scoperto una Parola di Runa: ${RUNEWORDS[r.word].name}!`), h('div', {}, RUNEWORDS[r.word].desc)), { kind: 'coin', icon: 'sparkles', duration: 9000 }); }
                        else if (r.word) toast(`La Parola di Runa ${RUNEWORDS[r.word].name} si accende`, { kind: 'ok', icon: 'sparkles' });
                    } }, elIcon(runeEl(k)), MATS[k].name, h('small', {}, mats[k])))) : h('p', { class: 'muted' }, "Non hai rune. All'Altare 8 Frammenti e un'Essenza fanno la Runa di quel seme, e il Canto delle Pietre ne regala una ogni 10 note."),
                    sect('openbook', 'Il Libro delle Parole di Runa'),
                    h('div', { class: 'list' }, Object.entries(RUNEWORDS).map(([id, W]) => known.has(id)
                        ? h('div', { class: 'row word' }, h('div', { class: 'grow' }, h('div', { class: 'nm' }, W.name, h('span', { class: 'muted small' }, ` · ${W.weapons.map(t => WEAPON_TYPES[t].name.toLowerCase()).join(' o ')}`)),
                            h('div', { class: 'sub' }, W.runes.map(r => RUNE_NAMES[r]).join(' · ')), h('div', { class: 'mat-desc' }, W.desc)))
                        : h('div', { class: 'row word unknown' }, h('div', { class: 'grow' }, h('div', { class: 'nm' }, '???'), h('div', { class: 'mat-desc' }, `${W.runes.length} rune in un'arma che non conosci ancora.`))))),
                    h('p', { class: 'muted small' }, "Le ricette sono sparse nel Diario del Naufrago, nelle Tavolette della Cronaca e nelle puntate di In Onda!. Si possono anche scoprire per caso, mettendo le rune giuste nell'ordine giusto."))));
    }

    // --- FORGIA ---
    p_forgia() {
        const [ftab, fbar] = this.tabBar('forge', [['crea', "Crea un'arma", 'anvil'], ['castoni', 'Castoni e rune', 'runestone'], ['ripara', 'Ripara le armi', 'hammer']]);
        if (ftab === 'castoni') return this.castoniView(fbar);
        if (ftab === 'ripara') return this.repairView(fbar);
        const me = this.app.me;
        const spec = this.forgeSpec ||= { type: 'spada', material: 'ferro', handle: 'cuoio', gem: 'nessuna', name: '' };
        const st = weaponStats(spec), cost = weaponCost(spec);
        const view = this.tabs.forgeView || 'arma';
        const choose = (key, k) => () => { spec[key] = k; this.app.audio.play('ui'); this.render(); };
        const statRow = (label, val, max, txt) => h('div', { class: 'stat-row' }, h('span', {}, label), h('div', { class: 'stat-bar' }, h('div', { style: { width: `${Math.min(100, val / max * 100)}%` } })), h('b', {}, txt ?? '×' + val.toFixed(2)));
        const gemEl = GEMS[spec.gem].element;
        const weapons = (me.inventory || []).filter(e => e.kind === 'weapon');
        const L = me.level || 1, req = weaponLevel(spec), tooLow = req > L;
        const parts = [
            sect('swords', "Tipo d'arma"),
            h('div', { class: 'part-row' }, Object.entries(WEAPON_TYPES).filter(([k]) => k !== 'pugni').map(([k, v]) => this.slot({ ic: k, sel: spec.type === k, label: v.name, price: v.cost, title: v.name, lock: lockLabel(TYPE_LEVEL[k] || 1, L), onclick: choose('type', k) }))),
            sect('anvil', 'Materiale'),
            h('div', { class: 'part-row' }, Object.entries(MATERIALS).map(([k, v]) => this.slot({ tint: v.color, sel: spec.material === k, label: v.name, price: v.cost || null, title: v.name, lock: lockLabel(MATERIAL_LEVEL[k] || 1, L), onclick: choose('material', k) }))),
            sect('fist', 'Impugnatura'),
            h('div', { class: 'part-row' }, Object.entries(HANDLES).map(([k, v]) => this.slot({ tint: v.color, sel: spec.handle === k, label: v.name.split(' ')[0], price: v.cost || null, title: v.name, lock: lockLabel(HANDLE_LEVEL[k] || 1, L), onclick: choose('handle', k) }))),
            sect('gem', 'Gemma incastonata'),
            h('div', { class: 'part-row' }, Object.entries(GEMS).map(([k, v]) => this.slot({ ic: v.element ? 'gem' : 'close', color: v.color || '#6a5a40', sel: spec.gem === k, label: v.name, price: v.cost || null, title: v.element ? `${v.name}: legata a ${ELEMENTS[v.element].name}` : 'Nessuna gemma', lock: v.element ? lockLabel(GEM_LEVEL, L) : null, onclick: choose('gem', k) }))),
            h('label', { class: 'field' }, "Nome dell'arma"),
            h('input', { type: 'text', maxlength: 28, value: spec.name, placeholder: `${WEAPON_TYPES[spec.type].name} di ${MATERIALS[spec.material].name}`, style: { width: '100%' }, oninput: (e) => { spec.name = e.target.value; } }),
            h('div', { class: 'btn-row', style: { marginTop: '16px', justifyContent: 'space-between' } },
                h('span', { class: 'purse' }, 'Costo ', coin(cost), boneCost(spec) ? h('span', { class: 'need ' + ((me.mats?.ossa || 0) >= boneCost(spec) ? 'ok' : 'no'), style: { marginLeft: '8px' } }, `Ossa Antiche ${me.mats?.ossa || 0}/${boneCost(spec)}`) : null),
                btn('Forgia', async () => {
                    const r = await this.act('forge:craft', { spec: sanitizeWeaponSpec(spec) }, `Il fabbro ti consegna: ${spec.name || WEAPON_TYPES[spec.type].name}`);
                    if (r.ok) { this.app.audio.play('anvil'); this.act('equip', { slot: 'weapon', uid: r.uid }, 'Ora la impugni'); }
                }, { cls: 'btn-primary', ic: 'hammer', disabled: me.coins < cost || tooLow || (me.mats?.ossa || 0) < boneCost(spec) })),
            tooLow ? h('p', { class: 'req', style: { margin: '8px 0 0', textAlign: 'right' } }, `Mastro Brace lavora questi pezzi solo dal livello ${req}.`) : null,
        ];
        this.set('anvil', 'Forgia di Vulcano', this.needOnline(), fbar,
            h('div', { class: 'split' },
                h('div', {},
                    this.studioBox(S => { S.setCharacter(me.appearance, { ...this.app.look(), weapon: { ...spec, name: spec.name || 'Anteprima' } }); if (view === 'arma') S.showWeapon(spec); }),
                    h('div', { class: 'btn-row mid', style: { marginTop: '10px' } },
                        btn(view === 'arma' ? 'Vedila in mano' : "Solo l'arma", () => { this.tabs.forgeView = view === 'arma' ? 'mano' : 'arma'; this.render(); }, { cls: 'btn-sm', ic: view === 'arma' ? 'person' : 'swords' })),
                    h('div', { class: 'detail' },
                        statRow('Danno', st.dmg, 1.8), statRow('Velocità', st.speed, 1.5), statRow('Portata', st.reach, 1.2, `+${st.reach.toFixed(1)} m`), statRow('Contraccolpo', st.kb, 1.5),
                        gemEl ? h('div', { class: 'd-stats', style: { display: 'flex', gap: '8px', alignItems: 'center', margin: '10px 0 0' } }, elIcon(gemEl),
                            h('span', { class: 'up' }, `+20% carica del Super${gemEl === me.card?.element ? ', +10% danni: si accorda con la tua card!' : ''}`)) : h('div', { class: 'd-flavor', style: { margin: '10px 0 0' } }, 'Una gemma carica più in fretta il Super.'))),
                h('div', {}, parts,
                    sect('swords', 'La tua armeria'),
                    weapons.length ? h('div', { class: 'list' }, weapons.map(e => {
                        const r = tierOf(e);
                        return h('div', { class: 'row' }, h('div', { style: { width: '46px' } }, this.slot({ ic: e.spec.type, rar: r.id, eq: me.equipment?.weapon === e.uid })),
                            h('div', { class: 'grow' }, h('div', { class: 'nm d-name r-' + r.id, style: { fontSize: '18px' } }, e.spec.name), h('div', { class: 'sub' }, itemInfo(e).sub)),
                            me.equipment?.weapon === e.uid ? h('span', { class: 'sub' }, 'In pugno') : btn('Impugna', () => this.act('equip', { slot: 'weapon', uid: e.uid }), { cls: 'btn-sm' }));
                    })) : h('p', { class: 'muted' }, 'Ancora nessuna arma forgiata.'))));
    }

    // --- BAZAR (registro su pergamena) ---
    async p_bazar() {
        const me = this.app.me;
        const [tab, bar] = this.tabBar('bazar', [['banco', 'Al banco', 'scales'], ['vendi', 'Vendi', 'coins'], ['miei', 'I tuoi annunci', 'quill']]);
        const off = this.needOnline();
        const T = 'Bazar del Ratto';
        if (off) return this.set('scales', T, off);
        const row = (e, right, sub) => {
            const inf = itemInfo(e), r = tierOf(e);
            return h('div', { class: 'ledger-row' }, this.slot({ ic: itemIconName(e), rar: r.id }),
                h('div', { class: 'grow' }, h('div', { class: 'nm ink-' + r.id }, inf.name), h('div', { class: 'sub' }, sub || `${SLOT_NAMES[inf.slot]} · ${r.name}`)), right);
        };
        if (tab === 'vendi') {
            const eq = Object.values(me.equipment || {});
            const sellable = (me.inventory || []).filter(e => !eq.includes(e.uid));
            return this.set('scales', T, bar, h('div', { class: 'parchment' },
                lore('«Lascia qui la tua merce, viandante. Il Ratto la custodisce anche mentre dormi... per una piccola commissione di zero monete.»'),
                sellable.length ? sellable.map(e => {
                    const inf = itemInfo(e);
                    const price = h('input', { type: 'number', min: 1, max: ECONOMY.MAX_LIST_PRICE, value: Math.max(1, Math.round(inf.value * 0.8)), style: { width: '96px' } });
                    return row(e, h('div', { class: 'btn-row' }, price, btn('Metti al banco', () => this.act('market:list', { uid: e.uid, price: +price.value }, 'La tua merce è sul banco del Bazar').then(() => this.render()), { cls: 'btn-sm', ic: 'scales' })), `In bottega varrebbe ${inf.value} monete`);
                }) : h('div', { class: 'empty' }, 'Nulla da vendere: togliti di dosso ciò che vuoi cedere.')));
        }
        this.set('scales', T, bar, h('div', { class: 'parchment' }, h('div', { class: 'empty' }, 'Il Ratto sfoglia il suo registro...')));
        const r = await this.app.net.request('market:get');
        if (this.current !== 'bazar') return;
        const listings = (r.listings || []).filter(l => tab === 'miei' ? l.seller === me.id : true).sort((a, b) => b.at - a.at);
        this.set('scales', T, bar, h('div', { class: 'parchment' },
            tab === 'banco' ? lore('Oggetti messi in vendita dagli altri viandanti. Il denaro va dritto nelle loro tasche.') : null,
            listings.length ? [h('div', { class: 'ledger-head' }, h('span', { style: { width: '46px' } }), h('span', { class: 'grow', style: { flex: 1 } }, 'Merce'), h('span', {}, 'Prezzo'))].concat(listings.map(l => {
                const mine = l.seller === me.id;
                return row(l.entry, h('div', { class: 'btn-row' }, coin(l.price),
                    mine ? btn('Ritira', () => this.act('market:cancel', { lid: l.lid }, 'Hai ritirato la tua merce').then(() => this.render()), { cls: 'btn-sm' })
                        : btn('Compra', () => this.act('market:buy', { lid: l.lid }, `Affare fatto: ${itemInfo(l.entry).name}`).then(() => this.render()), { cls: 'btn-sm btn-primary', disabled: me.coins < l.price })),
                    `${SLOT_NAMES[itemInfo(l.entry).slot]} · venduto da ${l.sellerName}`);
            })) : h('div', { class: 'empty' }, tab === 'miei' ? 'Non hai merce sul banco.' : 'Il banco è vuoto. Sii il primo a vendere qualcosa!'),
            h('div', { class: 'btn-row end', style: { marginTop: '10px' } }, this.purse())));
    }

    // --- LO SCAMBIO FRA GIOCATORI ---
    p_scambio() {
        const app = this.app, T = app.trade, me = app.me;
        if (!T) return this.set('handshake', 'Scambio', h('div', { class: 'empty' }, 'Nessuno scambio aperto. Apri il profilo di un altro viandante (tasto R quando gli sei vicino, o dalla lista dei giocatori) e proponigli uno scambio.'));
        const mine = T.side, theirs = mine === 'a' ? 'b' : 'a', my = T.offer[mine], their = T.offer[theirs];
        const sel = new Set(my.items), eq = Object.values(me.equipment || {});
        const coinsIn = h('input', { type: 'number', min: 0, max: me.coins || 0, value: my.coins || 0, style: { width: '110px' } });
        const send = (items, coins) => app.net.request('trade:set', { items, coins }).then(r => { if (!r.ok) toast(r.msg, { kind: 'bad' }); });
        const card = (e, on, click) => { const inf = itemInfo(e), rt = tierOf(e); return h('button', { class: 'trade-item' + (on ? ' on' : ''), onclick: click, title: inf.name }, this.slot({ ic: itemIconName(e), rar: rt.id, plus: inf.plus }), h('span', {}, inf.name)); };
        const side = (title, o, ok, extra) => h('div', { class: 'trade-side' + (ok ? ' ok' : '') },
            h('div', { class: 'trade-title' }, title, ok ? h('span', { class: 'trade-ok' }, '✔ d\'accordo') : null),
            h('div', { class: 'trade-items' }, (o.show || []).filter(Boolean).map(e => card(e, true, null)), !(o.show || []).length ? h('span', { class: 'muted small' }, 'nessun oggetto') : null),
            h('div', { class: 'trade-coins' }, coin(o.coins || 0)), extra);
        this.set('handshake', `Scambio con ${T.names[theirs]}`, h('div', { class: 'parchment' },
            lore('Ognuno mette sul tavolo quello che vuole dare. Quando tutti e due premete «D\'accordo», lo scambio si fa. Se qualcuno cambia l\'offerta, si ricomincia a confermare.'),
            h('div', { class: 'trade-table' },
                side(`Tu dai`, my, T.ok[mine]),
                h('div', { class: 'trade-arrows', html: iconSVG('handshake') }),
                side(`${T.names[theirs]} dà`, their, T.ok[theirs])),
            h('h3', { class: 'sect', html: iconSVG('bag') }, 'Dalla tua bisaccia (clicca per mettere o togliere)'),
            h('div', { class: 'trade-items pick' }, (me.inventory || []).filter(e => !eq.includes(e.uid)).map(e => card(e, sel.has(e.uid), () => { sel.has(e.uid) ? sel.delete(e.uid) : sel.add(e.uid); send([...sel], +coinsIn.value || 0); }))),
            h('div', { class: 'btn-row', style: { marginTop: '10px' } },
                h('span', {}, 'Monete che dai: '), coinsIn, btn('Metti le monete', () => send([...sel], +coinsIn.value || 0), { cls: 'btn-sm' }),
                this.purse()),
            h('div', { class: 'btn-row end', style: { marginTop: '10px' } },
                btn('Chiudi lo scambio', () => app.net.request('trade:cancel', {}), { cls: 'btn-sm btn-danger' }),
                btn(T.ok[mine] ? 'Ci ripenso' : 'D\'accordo', async () => { const r = await app.net.request('trade:ok', { yes: !T.ok[mine] }); if (!r.ok) toast(r.msg, { kind: 'bad' }); }, { cls: 'btn-primary', ic: 'handshake' }))));
    }

    // --- IL BAULE DI CASA: a sinistra la bisaccia, a destra il baule; clic per spostare ---
    p_baule() {
        const app = this.app, me = app.me, T = 'Il baule';
        if (!app.net.connected) return this.set('bag', T, this.needOnline());
        const B = me.baule || { inv: [], mats: {} }, nb = casaCount(me.casa, 'baule'), cap = nb * BAULE_SLOTS, used = bauleUsed(B);
        const eq = new Set(Object.values(me.equipment || {}));
        // le categorie: per gli oggetti il posto dove si portano, per i materiali il tipo
        const CATS = [['tutto', 'Tutto'], ['weapon', 'Armi'], ['head', 'Testa'], ['face', 'Volto'], ['cape', 'Mantelli'], ['torso', 'Busto'], ['mat', 'Materiali'], ['ess', 'Essenze'], ['runa', 'Rune']];
        const matCat = (k) => k.startsWith('ess_') ? 'ess' : k.startsWith('runa_') ? 'runa' : 'mat';
        const cat = this.tabs.bauleCat || 'tutto';
        const okItem = (e) => cat === 'tutto' || itemInfo(e).slot === cat;
        const okMat = (k) => cat === 'tutto' || matCat(k) === cat;
        const move = async (dir, uids = [], mats = {}) => { const r = await app.net.request('baule:move', { dir, uids, mats }); if (!r.ok) { toast(r.msg, { kind: 'bad' }); app.audio.play('error'); } else app.audio.play('wood'); this.render(); };
        const sortI = (a, b) => (ORDER[itemInfo(a).slot] - ORDER[itemInfo(b).slot]) || itemInfo(a).name.localeCompare(itemInfo(b).name);
        const itemBtn = (e, dir) => { const inf = itemInfo(e), worn = eq.has(e.uid); return h('button', { class: 'trade-item' + (worn ? ' off' : ''), title: worn ? 'Lo stai indossando' : (dir === 'put' ? 'Metti nel baule' : 'Riprendi'), disabled: worn ? true : null, onclick: () => move(dir, [e.uid]) },
            this.slot({ ic: itemIconName(e), rar: tierOf(e).id, plus: inf.plus, eq: worn }), h('span', {}, inf.name, h('small', {}, SLOT_NAMES[inf.slot]))); };
        const matRow = (k, n, dir) => h('div', { class: 'baule-mat' }, matChip(k, n),
            h('span', { class: 'grow' }),
            n > 1 ? h('button', { class: 'btn btn-sm', onclick: () => move(dir, [], { [k]: 1 }) }, '1') : null,
            n > 10 ? h('button', { class: 'btn btn-sm', onclick: () => move(dir, [], { [k]: Math.ceil(n / 2) }) }, 'metà') : null,
            h('button', { class: 'btn btn-sm', onclick: () => move(dir, [], { [k]: n }) }, n > 1 ? 'tutti' : (dir === 'put' ? 'metti' : 'prendi')));
        const side = (title, ic, inv, mats, dir, extra) => {
            const its = inv.filter(okItem).sort(sortI), ms = MAT_IDS.filter(k => mats[k] > 0 && okMat(k));
            return h('div', { class: 'baule-side' },
                h('h3', { class: 'sect', html: iconSVG(ic) }, title, extra),
                its.length || ms.length ? null : h('p', { class: 'muted small' }, 'Niente, in questa categoria.'),
                its.length ? h('div', { class: 'trade-items pick' }, its.map(e => itemBtn(e, dir))) : null,
                ms.length ? h('div', { class: 'baule-mats' }, ms.map(k => matRow(k, mats[k], dir))) : null);
        };
        const free = (me.inventory || []).filter(e => okItem(e) && !eq.has(e.uid));
        this.set('bag', T, h('div', { class: 'parchment' },
            !nb ? h('p', { class: 'muted' }, 'In casa non c\'è ancora un baule: mettilo dal tecnigrafo di Rob (Arredi → Baule).') : null,
            h('div', { class: 'chips baule-cats' }, CATS.map(([k, n]) => h('button', { class: 'chip' + (k === cat ? ' sel' : ''), onclick: () => { this.tabs.bauleCat = k; this.render(); } }, n))),
            h('div', { class: 'baule-cap' }, h('span', { class: 'grow' }, `Posti nel baule: ${used} / ${cap}`, nb < 3 && nb ? h('span', { class: 'muted small' }, ` · un altro baule ne aggiunge ${BAULE_SLOTS}`) : null),
                free.length ? btn('Metti via tutto quello che non indossi', () => move('put', free.map(e => e.uid)), { cls: 'btn-sm' }) : null),
            h('div', { class: 'baule-grid' },
                side('Nella bisaccia', 'bag', me.inventory || [], me.mats || {}, 'put', h('span', { class: 'muted small' }, ` (${(me.inventory || []).length}/80)`)),
                side('Nel baule', 'bag', B.inv || [], B.mats || {}, 'take'))));
    }
    p_palestra() { palestraView(this); }
    p_cucina() { this.app.cucina?.render(this); }
    p_rivano(id) { import('./regions/riva-vita.js').then(m => { if (this.current === 'rivano') m.rivanoView(this, id); }); }
    // --- LA CUCCIA: chi resta a casa e chi viene con te ---
    p_cuccia() {
        const app = this.app, me = app.me, T = 'La cuccia';
        if (!app.net.connected) return this.set('raven', T, this.needOnline());
        const C = me.cuccia || [], nc = casaCount(me.casa, 'cuccia'), pet = me.pet;
        const swap = async (i) => { const r = await this.act('pet:home', { i }); if (r.ok) app.audio.play('special'); this.render(); };
        const card = (P, extra) => h('div', { class: 'pet-card' }, h('span', { class: 'pet-ic', style: { color: PETS[P.sp]?.color }, html: iconSVG(PETS[P.sp]?.icon || 'raven') }),
            h('b', {}, P.name), h('span', { class: 'pet-role' }, `${PETS[P.sp]?.name} · livello ${P.lv || 1}${P.ench ? ` · +${P.ench}` : ''}`), extra);
        const rested = (P) => Date.now() - (P.homeAt || 0) >= 10 * 60e3;
        this.set('raven', T, h('div', { class: 'parchment' },
            lore('Chi resta a casa dorme sul cuscino e si riposa: dopo dieci minuti nella cuccia torna in piene forze. Intanto puoi portarti dietro un altro compagno, o prenderne uno nuovo da Sàlvia.'),
            !nc ? h('p', { class: 'muted' }, 'Non c\'è ancora una cuccia: mettila dal tecnigrafo di Rob (Arredi → Cuccia).') : null,
            h('h3', { class: 'sect', html: iconSVG('person') }, 'Con te'),
            pet ? h('div', { class: 'pet-grid' }, card(pet, C.length < nc ? btn('Lascialo a casa', () => swap(null), { cls: 'btn-sm btn-primary' }) : h('span', { class: 'muted small' }, 'Le cucce sono piene: dagli il cambio con uno di quelli che dormono.'))) : h('p', { class: 'muted small' }, 'Nessuno ti segue, adesso.'),
            h('h3', { class: 'sect', html: iconSVG('door') }, `Nelle cucce (${C.length}/${nc})`),
            C.length ? h('div', { class: 'pet-grid' }, C.map((P, i) => card(P, h('div', {},
                h('div', { class: 'muted small' }, rested(P) ? 'Riposato: è in piene forze' : 'Sta ancora riposando…'),
                btn(pet ? 'Dagli il cambio' : 'Portalo con te', () => swap(i), { cls: 'btn-sm' }))))) : h('p', { class: 'muted small' }, 'Le cucce sono vuote.')));
    }

    // --- COMANDI: tastiera e controller ---
    commandsSection() {
        const app = this.app, I = app.input;
        if (!I) return null;
        const open = this.tabs.cmdOpen, ctx = this.tabs.cmdCtx || 'world';
        const pad = (navigator.getGamepads?.() || []).find(p => p);
        const row = ([id, name]) => {
            const waitKey = I.capture?.kind === 'key' && I.capture.ctx === ctx && I.capture.id === id;
            const waitPad = I.capture?.kind === 'pad' && I.capture.ctx === ctx && I.capture.id === id;
            const b = I.padOf(ctx, id);
            return h('div', { class: 'cmd-row' }, h('span', { class: 'grow' }, name),
                h('button', { class: 'btn btn-sm' + (waitKey ? ' btn-primary' : ''), onclick: () => { I.startCapture('key', ctx, id, () => this.render()); this.render(); } }, waitKey ? 'premi un tasto…' : keyName(I.keyOf(ctx, id))),
                h('button', { class: 'btn btn-sm' + (waitPad ? ' btn-primary' : ''), title: 'Pulsante del controller', onclick: () => { I.startCapture('pad', ctx, id, () => this.render()); this.render(); } }, waitPad ? 'premi un pulsante…' : b == null ? (['su', 'giu', 'sx', 'dx'].includes(id) ? 'Levetta / croce' : '—') : PAD_NAMES[b] || 'pulsante ' + b));
        };
        return h('details', { class: 'mix cmds', open: open || null, ontoggle: (e) => { this.tabs.cmdOpen = e.target.open; } },
            h('summary', {}, 'Comandi: tastiera e controller'),
            h('p', { class: 'muted small' }, pad ? `Controller collegato: ${pad.id.split('(')[0].trim()}. Levetta sinistra per muoverti, destra per la visuale.` : 'Collega un controller Xbox o PlayStation e premi un pulsante: il gioco lo riconosce da solo.'),
            h('div', { class: 'chips' }, [['world', 'Sull\'isola'], ['duel', 'In duello']].map(([k, l]) => h('button', { class: 'chip' + (ctx === k ? ' sel' : ''), onclick: () => { this.tabs.cmdCtx = k; this.render(); } }, l))),
            h('div', { class: 'cmd-head' }, h('span', { class: 'grow' }, 'Azione'), h('span', {}, 'Tastiera'), h('span', {}, 'Controller')),
            ACTIONS[ctx].map(row),
            h('div', { class: 'btn-row' }, btn('Rimetti i comandi di sempre', () => { I.reset(); this.render(); }, { cls: 'btn-sm' })));
    }

    // --- GLI ERRANTI ---
    p_errante(arg) { return erranteView(this, arg?.id); }
    p_gente(arg) { return genteView(this, arg?.k); }
    matName(k) { return MATS[k]?.name || k; }

    // --- LO STUDIO DEL GEOMETRA: le tavole di Rob ---
    p_tavole(arg) {
        const app = this.app, st = app.me?.rob, n = robPlates(st);
        const sel = Math.min(this.tabs.tavola ?? 0, Math.max(0, n - 1));
        const T = 'Lo Studio del Geometra';
        if (!n) return this.set('map', T, h('div', { class: 'parchment' },
            lore('Sul tavolo da disegno ci sono fogli bianchi, una matita temperata con il coltellino e una gomma consumata. Le tavole, per ora, non ci sono: la nebbia si è mangiata i rilievi.'),
            h('p', { class: 'muted small' }, 'Parla con Rob, sul portico: ti aiuterà a ritrovarle.')));
        const P = PLATES[sel], cv = drawPlate(app, P);
        cv.className = 'plate-canvas';
        this.set('map', T,
            h('div', { class: 'tabs' }, PLATES.slice(0, n).map((x, i) => h('button', { class: 'tab' + (i === sel ? ' active' : ''), onclick: () => { this.tabs.tavola = i; this.render(); } }, `Tav. ${x.n}`))),
            h('div', { class: 'plate-wrap' }, cv),
            h('p', { class: 'muted small center' }, robGone(app) && sel === 4 ? 'L\'ultima tavola. In basso, la firma: Roberto.' : `Tav. ${P.n} · ${P.title} · firmata Roberto`));
    }

    // --- LA STALLA DELLE NEBBIE: Sàlvia e gli SputnikPet ---
    p_pet() {
        const app = this.app, me = app.me, lv = me.level || 1, T = 'La Stalla delle Nebbie';
        if (!app.net.connected) return this.set('raven', T, this.needOnline());
        const pet = me.pet;
        const pct = (x) => `+${Math.round(x * 100)}%`;
        const NAMES = { atk: 'Attacco', def: 'Difesa', hp: 'Vita', meter: 'Carica SUPER', spd: 'Velocità', zone: 'Zona chiara', fill: 'Lenza più veloce', luck: 'Pesci rari', window: 'Tempo per ferrare', coins: 'Monete dai pesci' };
        if (!pet) {
            if (lv < PET_LEVEL) return this.set('raven', T, h('div', { class: 'parchment' },
                lore(`«Le bestie scelgono chi ha già camminato un po\' sull\'isola. Torna al livello ${PET_LEVEL}: ti presenterò i miei ospiti.»`),
                h('div', { class: 'pet-grid' }, PET_IDS.map(id => h('div', { class: 'pet-card locked' }, h('span', { class: 'pet-ic', style: { color: PETS[id].color }, html: iconSVG(PETS[id].icon) }), h('b', {}, PETS[id].name), h('span', { class: 'muted small' }, PETS[id].role))))));
            const name = h('input', { type: 'text', maxlength: 24, placeholder: 'Dagli un nome (facoltativo)' });
            return this.set('raven', T, h('div', { class: 'parchment' },
                lore('«Ognuno di loro aspetta qualcuno. Uno solo verrà con te, e te lo porterai dietro ovunque: scegli con il cuore, non con la testa.»'),
                h('p', { class: 'muted small' }, `Adottarne uno costa ${PET_ADOPT} monete. Cresce con te: duelli, pesca e addestramento. Si stanca giocando: quando è sfinito non ti aiuta finché non lo fai curare qui.`),
                h('label', { class: 'field' }, 'Il suo nome', name),
                h('div', { class: 'pet-grid' }, PET_IDS.map(id => {
                    const P = PETS[id];
                    const bon = [...Object.entries(P.duel), ...Object.entries(P.fish)].map(([k, v]) => `${NAMES[k]} ${pct(v)}`).join(' · ');
                    return h('div', { class: 'pet-card' }, h('span', { class: 'pet-ic', style: { color: P.color }, html: iconSVG(P.icon) }),
                        h('b', {}, P.name), h('span', { class: 'pet-role' }, P.role), h('p', { class: 'pet-desc' }, P.desc),
                        h('div', { class: 'muted small' }, bon + (P.assist ? ` · in duello: ${P.assist.name}` : '')),
                        btn('Prendilo con te', async () => {
                            const r = await this.act('pet:adopt', { sp: id, name: name.value.trim() });
                            if (r.ok) { app.audio.play('special'); toast(h('div', {}, h('b', {}, `${r.pet.name} è con te`), h('div', {}, 'Ti seguirà ovunque. Trattalo bene.')), { kind: 'coin', icon: P.icon, duration: 8000 }); }
                            this.render();
                        }, { cls: 'btn-sm btn-primary', disabled: (me.coins || 0) < PET_ADOPT }));
                }))));
        }
        const P = PETS[pet.sp], max = petMaxHealth(pet), hp = Math.max(0, pet.health ?? max), tired = petTired(pet), need = petXpToNext(pet.lv);
        const D = petDuel({ ...pet, health: 1 }), Fh = petFish({ ...pet, health: 1 });
        const bonus = [...Object.entries(D?.mods || {}), ...Object.entries(Fh)].map(([k, v]) => h('li', {}, NAMES[k], ' ', h('b', {}, pct(v))));
        const e = pet.ench || 0, eCost = PET_ENCH[e], eLv = PET_ENCH_LV[e], hc = healCost(pet), tc = TRAIN.coins(pet.lv);
        const bar = (v, m, cls) => h('div', { class: 'pet-bar ' + cls }, h('i', { style: { width: `${Math.round(Math.min(1, v / m) * 100)}%` } }));
        this.set('raven', T, h('div', { class: 'parchment' },
            lore(tired ? '«È sfinito, poverino. Lascialo qui un momento: ci penso io.»' : hp < max * 0.4 ? '«Comincia a essere stanco. Non tirare troppo la corda.»' : '«Sta bene. Si vede da come ti guarda.»'),
            h('div', { class: 'pet-sheet' },
                h('span', { class: 'pet-ic big', style: { color: P.color }, html: iconSVG(P.icon) }),
                h('div', { class: 'grow' },
                    h('div', { class: 'pet-name' }, pet.name, e ? h('span', { class: 'pet-ench' }, ' +' + e) : null),
                    h('div', { class: 'muted small' }, `${P.name} · livello ${pet.lv}/${PET_MAX_LV} · ${P.role}`),
                    h('div', { class: 'pet-row' }, h('span', {}, 'Forze'), bar(hp, max, tired ? 'hp dead' : 'hp'), h('b', {}, `${Math.round(hp)}/${max}`)),
                    pet.lv < PET_MAX_LV ? h('div', { class: 'pet-row' }, h('span', {}, 'Esperienza'), bar(pet.xp || 0, need, 'xp'), h('b', {}, `${pet.xp || 0}/${need}`)) : null)),
            h('p', { class: 'pet-desc' }, P.desc),
            h('ul', { class: 'rod-stats' }, bonus, D?.assist ? h('li', {}, `In duello: ${D.assist.name}`, ' ', h('b', {}, `${D.assist.dmg} danni ogni ${D.assist.every.toFixed(1)} s`)) : null),
            h('div', { class: 'pet-actions' },
                h('div', { class: 'pet-act' }, h('b', {}, 'Curalo'), h('span', { class: 'muted small' }, 'Gli ridà tutte le forze.'),
                    hc ? [this.costChips(hc), btn('Cura', async () => { const r = await this.act('pet:heal', {}, `${pet.name} è di nuovo in forze`); if (r.ok) app.audio.play('saved'); this.render(); }, { cls: 'btn-sm btn-primary', disabled: !this.canPay(hc) })] : h('span', { class: 'muted small' }, 'Sta benissimo')),
                h('div', { class: 'pet-act' }, h('b', {}, 'Addestralo'), h('span', { class: 'muted small' }, `Esperienza in più (ancora ${me.petTrain ?? TRAIN.daily} volte oggi).`),
                    pet.lv < PET_MAX_LV ? [this.costChips({ coins: tc }), btn('Addestra', async () => {
                        const r = await this.act('pet:train', {});
                        if (r.ok) { app.audio.play(r.up ? 'special' : 'ui'); toast(r.up ? `${pet.name} sale al livello ${r.lv}!` : `+${r.xp} esperienza per ${pet.name}`, { kind: 'ok', icon: P.icon }); }
                        this.render();
                    }, { cls: 'btn-sm btn-primary', disabled: tired || !(me.petTrain ?? 1) || (me.coins || 0) < tc })] : h('span', { class: 'muted small' }, 'Ha imparato tutto')),
                h('div', { class: 'pet-act' }, h('b', {}, 'Incantalo'), h('span', { class: 'muted small' }, e < PET_MAX_ENCH ? `+10% di potenza e più forze. Dal livello ${eLv} del pet.` : 'Più di così brillerebbe al buio.'),
                    e < PET_MAX_ENCH ? [this.costChips(eCost), btn(`Incanta a +${e + 1}`, async () => {
                        const r = await this.act('pet:enchant', {}, `${pet.name} ora è +${e + 1}`);
                        if (r.ok) app.audio.play('special');
                        this.render();
                    }, { cls: 'btn-sm btn-primary', disabled: pet.lv < eLv || !this.canPay(eCost) })] : null)),
            h('div', { class: 'btn-row', style: { marginTop: '12px' } },
                btn('Cambiagli nome', async () => { const n = prompt('Il nuovo nome', pet.name); if (n && n.trim()) { await this.act('pet:rename', { name: n.trim() }); this.render(); } }, { cls: 'btn-sm', ic: 'quill' }),
                btn('Lascialo alla Stalla', async () => {
                    if (!confirm(`Lasciare ${pet.name} alla Stalla? Perderai il suo livello e i suoi incanti, e potrai sceglierne un altro.`)) return;
                    const r = await this.act('pet:release', {}, `${pet.name} resta con Sàlvia. Ti guarda andare via.`);
                    this.render();
                }, { cls: 'btn-sm btn-danger' }),
                this.purse())));
    }

    // --- MASTRO BRACE AGGIUSTA LE ARMI ---
    wearBar(e) {
        const max = weaponDurability(e.spec), left = weaponWearLeft(e);
        return h('div', { class: 'wear-bar' + (e.broken ? ' broken' : ''), title: e.broken ? 'Rotta' : `${left} colpi su ${max}` }, h('i', { style: { width: `${e.broken ? 100 : Math.round(left / max * 100)}%` } }));
    }
    repairView(bar) {
        const app = this.app, me = app.me, eq = me.equipment || {};
        const ws = (me.inventory || []).filter(e => e.kind === 'weapon').sort((a, b) => (b.broken ? 1 : 0) - (a.broken ? 1 : 0) || (b.wear || 0) - (a.wear || 0));
        this.set('anvil', 'La Forgia di Vulcano', bar, h('div', { class: 'parchment' },
            lore('«Le armi si stancano, come chi le porta. Ogni colpo che dai, un poco se lo tengono. Quando non ce la fanno più, si spezzano: portamele prima.»'),
            h('p', { class: 'muted small' }, `Più un'arma è di livello alto e incantata, più colpi regge. In duello, quando si spezza, combatti con la riserva: se non ne scegli una, è il ${RESERVE_WEAPON.name}.`),
            ws.length ? ws.map(e => {
                const inf = itemInfo(e), rt = tierOf(e), cost = repairCost(e.spec, e.wear), left = weaponWearLeft(e), max = weaponDurability(e.spec);
                const isMain = eq.weapon === e.uid, isRes = me.reserve === e.uid;
                return h('div', { class: 'ledger-row trade-row' }, this.slot({ ic: itemIconName(e), rar: rt.id, eq: isMain }),
                    h('div', { class: 'grow' }, h('div', { class: 'nm ink-' + rt.id }, inf.name, isRes ? h('span', { class: 'muted small' }, '  · di riserva') : null),
                        h('div', { class: 'sub' }, e.broken ? 'ROTTA: inutilizzabile finché non la aggiusti' : `${left} colpi su ${max}`), this.wearBar(e)),
                    h('div', { class: 'btn-col' },
                        cost ? [this.costChips(cost), btn(e.broken ? 'Rifalla intera' : 'Aggiusta', async () => {
                            const r = await this.act('forge:repair', { uid: e.uid }, `${inf.name} è come nuova`);
                            if (r.ok) app.audio.play('anvil');
                            this.render();
                        }, { cls: 'btn-sm btn-primary', ic: 'hammer', disabled: !this.canPay(cost) })] : h('span', { class: 'muted small' }, 'Come nuova'),
                        !isMain && !e.broken ? btn(isRes ? 'Togli dalla riserva' : 'Usala di riserva', async () => { await this.act('weapon:reserve', { uid: isRes ? null : e.uid }); this.render(); }, { cls: 'btn-sm' }) : null));
            }) : h('div', { class: 'empty' }, 'Non hai armi da aggiustare.'),
            h('div', { class: 'btn-row end', style: { marginTop: '10px' } }, this.purse())));
    }

    // --- IL BARATTO DEL MERCANTE SENZA OMBRA ---
    // un prezzo { coins, perla, ... } come fila di etichette, rosse dove ti manca qualcosa
    costChips(cost) {
        const me = this.app.me;
        return h('span', { class: 'cost-chips' }, Object.entries(cost).map(([k, n]) => {
            const have = k === 'coins' ? me.coins || 0 : me.mats?.[k] || 0, M = MATS[k];
            return h('span', { class: 'cost-chip' + (have < n ? ' miss' : ''), title: k === 'coins' ? 'Sputnik Coin' : `${M.name} (ne hai ${have})`, html: iconSVG(k === 'coins' ? 'satellite' : M.icon) }, `${fmt(n)}`);
        }));
    }
    canPay(cost) { const me = this.app.me; return Object.entries(cost).every(([k, n]) => (k === 'coins' ? me.coins || 0 : me.mats?.[k] || 0) >= n); }
    async p_baratto() {
        const app = this.app, me = app.me, T = 'Il Baratto del Mercante';
        const off = this.needOnline();
        if (off) return this.set('handshake', T, off);
        const [tab, bar] = this.tabBar('baratto', [['oggi', 'I baratti di oggi', 'handshake'], ['dai', 'Dagli un oggetto', 'bag']]);
        if (tab === 'dai') {
            const eq = Object.values(me.equipment || {});
            const list = (me.inventory || []).filter(e => !eq.includes(e.uid));
            const r = await app.net.request('trade:get');
            if (this.current !== 'baratto') return;
            const left = r.itemsLeft ?? 0;
            return this.set('handshake', T, bar, h('div', { class: 'parchment' },
                lore('«Roba vecchia? La prendo io. Ti do qualche moneta, e per le prime cose del giorno ti racconto come le ho avute: si impara sempre qualcosa.»'),
                h('p', { class: 'muted small' }, left ? `Oggi ancora ${left} oggett${left === 1 ? 'o' : 'i'} con l'esperienza: poi solo monete.` : 'Per oggi solo monete: l\'esperienza torna domani.'),
                list.length ? list.map(e => {
                    const inf = itemInfo(e), rt = tierOf(e), v = itemTradeValue(inf.value, me.level || 1);
                    return h('div', { class: 'ledger-row' }, this.slot({ ic: itemIconName(e), rar: rt.id }),
                        h('div', { class: 'grow' }, h('div', { class: 'nm ink-' + rt.id }, inf.name), h('div', { class: 'sub' }, `${SLOT_NAMES[inf.slot]} · ${rt.name}`)),
                        h('div', { class: 'btn-row' }, coin(v.coins), left ? h('span', { class: 'xp-chip' }, `+${v.xp} esp.`) : null,
                            btn('Dagliela', async () => { const x = await this.act('trade:item', { uid: e.uid }); if (x.ok) toast(`${inf.name}: +${x.coins} monete${x.xp ? `, +${x.xp} esperienza` : ''}`, { kind: 'ok', icon: 'handshake' }); this.render(); }, { cls: 'btn-sm' })));
                }) : h('div', { class: 'empty' }, 'Non hai niente da dargli: quello che indossi non lo vuole.'),
                h('div', { class: 'btn-row end', style: { marginTop: '10px' } }, this.purse())));
        }
        this.set('handshake', T, bar, h('div', { class: 'parchment' }, h('div', { class: 'empty' }, 'Il Mercante apre la cassa dei baratti...')));
        const r = await app.net.request('trade:get');
        if (this.current !== 'baratto') return;
        if (!r.ok) return this.set('handshake', T, bar, h('div', { class: 'empty' }, r.msg || 'Il Mercante è distratto.'));
        const lv = me.level || 1;
        const O = r.item, OI = O && ITEMS[O.itemId];
        this.set('handshake', T, bar, h('div', { class: 'parchment' },
            lore('«Le monete puzzano. Io baratto. Ogni giorno cose diverse: torna domani e vedrai.»'),
            h('p', { class: 'muted small' }, `Tonici ancora oggi: ${r.tonicLeft}. I tonici danno una parte dell'esperienza che ti manca al livello dopo.`),
            r.trades.map(({ id, used }) => {
                const t = TRADES[id], done = used >= t.max;
                const gets = Object.entries(t.get).map(([k, n]) => k === 'xp' ? `+${tonicXp(n, lv)} esperienza` : `+${n} ${MATS[k].name}`).join(', ');
                const blocked = done || (t.get.xp && !r.tonicLeft) || !this.canPay(t.give);
                return h('div', { class: 'ledger-row trade-row' }, this.slot({ ic: t.icon, rar: t.get.xp ? 'rar' : 'unc' }),
                    h('div', { class: 'grow' }, h('div', { class: 'nm' }, t.name, h('span', { class: 'muted small' }, `  ${used}/${t.max} oggi`)), h('div', { class: 'sub' }, gets), h('div', { class: 'sub trade-say' }, `«${t.say}»`)),
                    h('div', { class: 'btn-col' }, this.costChips(t.give),
                        btn(done ? 'Fatto' : 'Baratta', async () => {
                            const x = await this.act('trade:do', { id });
                            if (x.ok) { app.audio.play(t.get.xp ? 'special' : 'coin'); if (x.xp) toast(`${t.name}: +${x.xp} esperienza`, { kind: 'ok', icon: t.icon }); }
                            this.render();
                        }, { cls: 'btn-sm btn-primary', disabled: blocked })));
            }),
            OI ? [h('h4', { class: 'trade-sub' }, 'L\'oggetto del giorno'),
                h('div', { class: 'ledger-row trade-row' }, this.slot({ ic: itemIconName({ kind: 'item', itemId: O.itemId }), rar: tierOf({ kind: 'item', itemId: O.itemId }).id }),
                    h('div', { class: 'grow' }, h('div', { class: 'nm' }, OI.name), h('div', { class: 'sub' }, `${SLOT_NAMES[OI.slot]} · dal livello ${O.lv}`), h('div', { class: 'sub trade-say' }, `«${OI.desc || 'Roba buona. Non chiedermi da dove viene.'}»`)),
                    h('div', { class: 'btn-col' }, this.costChips(O.give),
                        btn(r.itemTaken ? 'Preso' : 'Prendilo', async () => { const x = await this.act('trade:do', { id: '_item' }, `${OI.name} è nella tua bisaccia`); this.render(); },
                            { cls: 'btn-sm btn-primary', disabled: r.itemTaken || lv < O.lv || !this.canPay(O.give) })))] : null,
            h('div', { class: 'btn-row end', style: { marginTop: '10px' } }, this.purse())));
    }

    // --- LA RETAIA: la canna da pesca, alla Barca Rovesciata ---
    p_canna() {
        const app = this.app, me = app.me, cur = me.rod || 0, R = RODS[cur], N = RODS[cur + 1], lv = me.level || 1;
        const pct = (x) => `+${Math.round(x * 100)}%`;
        const stats = (r) => h('ul', { class: 'rod-stats' },
            h('li', {}, 'Zona chiara ', h('b', {}, r.zone ? pct(r.zone) : '—')),
            h('li', {}, 'Lenza più veloce ', h('b', {}, r.fill ? pct(r.fill) : '—')),
            h('li', {}, 'Abboccano prima ', h('b', {}, r.bite < 1 ? pct(1 - r.bite) : '—')),
            h('li', {}, 'Più tempo per ferrare ', h('b', {}, r.window ? `+${r.window.toFixed(2)} s` : '—')),
            h('li', {}, 'Pesci rari ed epici ', h('b', {}, r.luck ? pct(r.luck) : '—')),
            h('li', {}, 'Pescate piene al giorno ', h('b', {}, String(FISH_DAILY + r.daily))));
        const card = (r, i, label) => h('div', { class: 'rod-card' + (i === cur ? ' now' : '') },
            h('div', { class: 'rod-head' }, h('span', { class: 'rod-ic', style: { color: r.tip }, html: iconSVG('rod') }), h('div', {}, h('div', { class: 'nm' }, r.name), h('div', { class: 'muted small' }, label))),
            h('p', { class: 'rod-desc' }, r.desc), stats(r));
        if (!app.net.connected) return this.set('rod', 'La Barca Rovesciata', this.needOnline());
        this.set('rod', 'La Barca Rovesciata', h('div', { class: 'parchment' },
            lore(N ? '«Fammi vedere quella canna. Mh. Pesca, sì. Ma pesca come uno che ha paura dell\'acqua. Portami quello che serve e te la rifaccio.»' : '«Più di così non si può. Quella canna la laguna la conosce: quando la cali, i pesci fanno la fila.»'),
            card(R, cur, 'La tua canna'),
            N ? h('div', { class: 'rod-next' },
                h('div', { class: 'rod-arrow', html: iconSVG('hook') }, 'La prossima'),
                card(N, cur + 1, `Dal livello ${N.lv}${lv < N.lv ? ' · non ancora' : ''}`),
                h('div', { class: 'btn-row mid' }, this.costChips(N.cost),
                    btn('Rifammi la canna', async () => {
                        const x = await this.act('rod:upgrade', {}, `La Retaia ti consegna la ${N.name}`);
                        if (x.ok) { app.audio.play('anvil'); toast(h('div', {}, h('b', {}, N.name), h('div', {}, `${N.desc} +${x.xp} esperienza.`)), { kind: 'coin', icon: 'rod', duration: 9000 }); }
                        this.render();
                    }, { cls: 'btn-primary', ic: 'rod', disabled: lv < N.lv || !this.canPay(N.cost) })),
                h('p', { class: 'muted small' }, 'Il Corallo Nero sale con i pesci rari ed epici, oppure lo baratta il Mercante senza Ombra al Bazar.')) : null));
    }

    // --- LIBRO V: IL LISTINO DI SIRIKA (Teresa al negozio, Peppe al chiringuito) ---
    p_sirika_shop(arg) {
        const app = this.app, me = app.me, who = arg?.who, N = NPCS[who];
        const T = who === 'barista' ? 'Il chiringuito di Peppe' : 'Da Teresa · Moda e Mare';
        if (!app.net.connected) return this.set('sirika_shop', T, this.needOnline());
        const items = Object.entries(SIRIKA_SHOP).filter(([, it]) => it.who.includes(who));
        const request = async (ev, data) => {
            const r = await app.net.request(ev, data);
            if (!r.ok) { toast(r.msg || 'Non ora', { kind: 'bad' }); app.audio.play('error'); }
            return r;
        };
        const row = ([k, it]) => {
            const worn = it.top && me.sirikaTop === it.top;
            return h('div', { class: 'row' },
                it.top ? h('span', { class: 'swatch', style: { background: it.top, width: '22px', height: '22px', borderRadius: '6px', display: 'inline-block', flex: '0 0 auto' } }) : h('span', { html: iconSVG('bag') }),
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, it.name), h('div', { class: 'sub' }, worn ? 'La indossi.' : coin(it.price))),
                btn(worn ? 'Addosso' : 'Compra', async () => {
                    const r = await request('sirika:buy', { id: k });
                    if (r?.ok) { app.audio.play('coin'); toast(h('div', {}, h('b', {}, it.name), h('div', {}, r.msg)), { kind: 'coin', icon: it.top ? 'bag' : 'sun', duration: 6000 }); }
                    this.render();
                }, { cls: 'btn-sm btn-primary', disabled: worn || (me.coins || 0) < it.price }));
        };
        this.set('sirika_shop', T, h('div', { class: 'bag-head' }, h('div', { style: { flex: 1 } }, N ? N.name : ''), this.purse()),
            [h('div', { class: 'parchment' },
                lore(who === 'barista' ? '«Gelato o granita? Tutti e due no, che poi la signora se la prende con me.»' : "«Le magliette dell'estate. Prova questa: ti sta d'incanto, e se no la cambiamo.»")),
            h('div', { class: 'list' }, items.map(row))]);
    }

    // --- ALBO DEI CAMPIONI ---
    async p_classifica() {
        const [tab, bar] = this.tabBar('lb', [['rating', 'Campioni', 'swords'], ['venerdi', 'Torneo del Venerdì', 'crown'], ['coins', 'Ricchezze', 'coins']]);
        const T = 'Albo dei Campioni';
        const off = this.needOnline();
        if (off) return this.set('trophy', T, off);
        this.set('trophy', T, bar, h('div', { class: 'parchment' }, h('div', { class: 'empty' }, 'Lo scriba srotola la pergamena...')));
        const r = await this.app.net.request('lb:get');
        if (this.current !== 'classifica') return;
        if (!r.ok) return this.set('trophy', T, bar, h('div', { class: 'empty' }, r.msg));
        this.app.world?.setLeaderboard(r.rating);
        const me = this.app.me, fri = tab === 'venerdi';
        const rows = (fri ? r.friday : r[tab]) || [];
        const badge = (p) => p.league != null ? h('span', { class: 'league-badge', style: { color: LEAGUES[p.league].color, borderColor: LEAGUES[p.league].color } }, LEAGUES[p.league].name) : null;
        const ends = r.seasonEnds ? new Date(r.seasonEnds).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '';
        this.set('trophy', T, bar, h('div', { class: 'parchment' },
            lore(tab === 'rating' ? `Stagione ${r.season}, finisce il ${ends}. Tu occupi il ${r.myRank}° posto con ${me.rating} punti di gloria, in lega ${LEAGUES[me.league || 0].name}. Leghe: Argento da 1100, Oro da 1300, Spettro da 1500. La gloria conta solo nei duelli fra viandanti dal livello 5.`
                : fri ? `Ogni venerdì si contano le vittorie classificate: il primo diventa Campione del Venerdì. Chi è almeno al livello 25 gareggia anche nel Torneo dei Campioni.${r.isFriday ? ' Oggi è venerdì: si combatte!' : ''}` : 'Chi ha le tasche più piene di Sputnik Coin.'),
            rows.length ? null : h('div', { class: 'empty' }, fri ? 'Nessuna vittoria classificata questo venerdì, per ora.' : 'Nessuno, per ora.'),
            h('div', { class: 'ledger-head' }, h('span', { style: { width: '34px' } }, '#'), h('span', { style: { flex: 1 } }, 'Viandante'), h('span', { class: 'num' }, fri ? 'Vittorie' : 'Gloria'), h('span', { class: 'num' }, fri ? 'Campioni' : 'V / S'), h('span', { class: 'num' }, 'Monete')),
            rows.map((p, i) => h('div', { class: 'ledger-row' + (p.id === me.id ? ' me' : '') },
                h('span', { class: 'seal ' + (i < 3 ? 'g' + (i + 1) : 'plain') }, i + 1),
                h('div', { class: 'grow', style: { flex: 1, minWidth: 0 } }, h('a', { href: '#', class: 'nm', style: { textDecoration: 'none' }, onclick: (e) => { e.preventDefault(); this.open('profilo', p.id); } },
                    p.element ? elIcon(p.element) : null, p.name, p.online ? h('span', { class: 'gem-dot on', title: 'Sull\'isola ora' }) : null), badge(p), p.title ? h('div', { class: 'sub' }, p.title) : null),
                h('span', { class: 'num' }, fri ? p.fri : p.rating), h('span', { class: 'num' }, fri ? p.friC || '—' : `${p.wins} / ${p.losses}`), h('span', { class: 'num' }, coin(p.coins))))));
    }

    // --- COMPAGNIA (amici e sessioni private) ---
    async p_amici() {
        const me = this.app.me;
        const reqN = (me.requests || []).length;
        const [tab, bar] = this.tabBar('fr', [['online', 'Viandanti', 'person'], ['amici', 'Amici', 'handshake'], ['richieste', `Richieste${reqN ? ` (${reqN})` : ''}`, 'letter'], ['sessione', 'Sessione privata', 'lock']]);
        const T = 'Compagnia';
        const off = this.needOnline();
        if (off) return this.set('friends', T, off);
        const friendIds = new Set((me.friends || []).map(f => f.id));
        const ib = (ic, title, onclick, cls = '') => h('button', { class: 'btn btn-sm ' + cls, title, onclick, html: iconSVG(ic) }, title);
        if (tab === 'online') {
            this.set('friends', T, bar, h('div', { class: 'empty' }, '...'));
            const r = await this.app.net.request('players:get');
            if (this.current !== 'amici') return;
            const list = r.players || [];
            return this.set('friends', T, bar, list.length ? h('div', { class: 'list' }, list.map(p => h('div', { class: 'row' },
                h('span', { class: 'gem-dot on' }),
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, elIcon(p.element), p.name), h('div', { class: 'sub' }, `${titleFor(p.level || 1)} · livello ${p.level} · gloria ${p.rating}${p.sameRoom ? '' : ' · altrove'}${p.duel ? ' · in duello' : ''}`)),
                ib('portrait', 'Profilo', () => this.open('profilo', p.id)),
                friendIds.has(p.id) ? null : ib('handshake', 'Amicizia', () => this.act('friend:request', { id: p.id })),
                p.sameRoom && !p.duel ? ib('swords', 'Sfida', () => this.open('arena', { focus: p.id }), 'btn-primary') : null)))
                : h('div', { class: 'empty' }, 'Sei solo sull\'isola, per ora. Chiama qualche amico!'));
        }
        if (tab === 'amici') {
            const inPriv = this.app.room?.private;
            return this.set('friends', T, bar, (me.friends || []).length ? h('div', { class: 'list' }, me.friends.map(f => h('div', { class: 'row' },
                h('span', { class: 'gem-dot' + (f.online ? ' on' : '') }),
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, f.name), h('div', { class: 'sub' }, f.online ? 'Sull\'isola' : 'Lontano')),
                ib('portrait', 'Profilo', () => this.open('profilo', f.id)),
                f.casa ? ib('door', 'A casa sua', () => { this.close(); this.app.casa?.visit(f.id); }) : null,
                f.online && inPriv ? ib('lock', 'Invita', () => this.act('session:invite', { id: f.id }), 'btn-primary') : null,
                ib('letter', 'Card', () => this.act('card:send', { to: f.id })),
                h('button', { class: 'btn btn-sm btn-danger', title: 'Rompi l\'amicizia', html: iconSVG('close'), onclick: () => { if (confirm(`Rompere l'amicizia con ${f.name}?`)) this.act('friend:remove', { id: f.id }, 'Le vostre strade si separano'); } }))))
                : h('div', { class: 'empty' }, 'Ancora nessun amico. Dalla scheda Viandanti puoi stringere amicizia.'));
        }
        if (tab === 'richieste') {
            return this.set('friends', T, bar, reqN ? h('div', { class: 'list' }, me.requests.map(q => h('div', { class: 'row' },
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, q.name), h('div', { class: 'sub' }, 'chiede la tua amicizia')),
                ib('handshake', 'Accetta', () => this.act('friend:respond', { id: q.id, accept: true }), 'btn-primary'),
                ib('close', 'Rifiuta', () => this.act('friend:respond', { id: q.id, accept: false }, 'Richiesta rifiutata')))))
                : h('div', { class: 'empty' }, 'Nessuna lettera in attesa.'));
        }
        const room = this.app.room || {};
        const onlineFriends = (me.friends || []).filter(f => f.online);
        this.set('friends', T, bar,
            lore('Una sessione privata è una copia dell\'isola tutta per voi: entrano solo gli amici che inviti.'),
            h('p', {}, 'Ti trovi in: ', h('b', { style: { fontFamily: 'var(--display)', color: 'var(--gold-hi)', fontSize: '19px' } }, room.name || 'Isola Fantasma')),
            room.private ? [
                sect('person', 'Presenti'),
                h('div', { class: 'list' }, [h('div', { class: 'row' }, h('div', { class: 'grow nm' }, `${me.name} (tu)`)), ...[...this.app.players.values()].map(p => h('div', { class: 'row' }, h('div', { class: 'grow nm' }, p.info.name)))]),
                sect('letter', 'Invita'),
                onlineFriends.length ? h('div', { class: 'list' }, onlineFriends.map(f => h('div', { class: 'row' }, h('div', { class: 'grow nm' }, f.name), ib('lock', 'Invita', () => this.act('session:invite', { id: f.id }), 'btn-primary')))) : h('p', { class: 'muted' }, 'Nessun amico sull\'isola in questo momento.'),
                h('div', { class: 'btn-row', style: { marginTop: '16px' } }, btn("Torna all'isola di tutti", () => this.app.leaveSession(), { ic: 'door' })),
            ] : btn('Apri una sessione privata', () => this.app.createSession(), { cls: 'btn-primary', ic: 'lock' }));
    }

    // --- PROFILO DI UN VIANDANTE ---
    async p_profilo(pid) {
        this.set('portrait', 'Viandante', h('div', { class: 'empty' }, '...'));
        const r = await this.app.net.request('profile:get', { id: pid });
        if (this.current !== 'profilo') return;
        if (!r.ok) return this.set('portrait', 'Viandante', h('div', { class: 'empty' }, r.msg));
        const p = r.profile, me = this.app.me, el = ELEMENTS[p.element];
        const inRoom = this.app.players.has(p.id);
        const stat = (label, val) => h('div', { class: 'stat-row', style: { gridTemplateColumns: '130px 1fr' } }, h('span', {}, label), h('b', { style: { textAlign: 'left' } }, val));
        this.set('portrait', p.name,
            h('div', { class: 'split' },
                p.cardImage ? holoImg(p.cardImage, p.grade) : h('div', { class: 'empty' }, 'Nessuna card'),
                h('div', {},
                    h('div', { class: 'nm', style: { fontSize: '28px' } }, p.name, h('span', { class: 'gem-dot' + (p.online ? ' on' : ''), title: p.online ? 'Sull\'isola' : 'Lontano' })),
                    h('div', { class: 'sub', style: { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '10px' } }, elIcon(p.element), `Elemento: ${el?.name}`),
                    h('div', { class: 'detail' }, stat('Livello', `${p.level} · ${p.title || titleFor(p.level || 1)}${p.rebirths ? ' ' + '★'.repeat(p.rebirths) : ''}`), stat('Gloria', `${p.rating} · lega ${LEAGUES[p.league || 0].name}`), stat('Vittorie', p.wins), stat('Sconfitte', p.losses),
                        h('div', { class: 'd-flavor' }, `${el?.passive.name}: ${el?.passive.desc}`)),
                    h('div', { class: 'btn-row', style: { marginTop: '14px' } },
                        p.id === me.id ? null : p.friend ? h('span', { class: 'sub' }, 'Siete amici') : p.requested ? h('span', { class: 'sub' }, 'Richiesta inviata') : btn('Stringi amicizia', () => this.act('friend:request', { id: p.id }).then(() => this.render()), { ic: 'handshake' }),
                        p.id !== me.id && inRoom ? btn('Sfida a duello', () => this.open('arena', { focus: p.id }), { cls: 'btn-primary', ic: 'swords' }) : null,
                        p.id !== me.id ? btn('Mandagli la tua card', () => this.act('card:send', { to: p.id }), { ic: 'letter' }) : null,
                        p.id !== me.id && p.online ? btn('Proponi uno scambio', async () => { const r = await this.act('trade:open', { to: p.id }); if (r.ok) toast(`Proposta mandata a ${p.name}: aspetta che apra il tavolo`, { icon: 'handshake' }); }, { ic: 'handshake' }) : null))));
    }

    // --- CARD DEL POTERE ---
    p_card() {
        const app = this.app, me = app.me;
        const card = this.cardDraft ||= structuredClone(me.card || app.local.card);
        const previewHost = h('div', { class: 'card-preview-wrap' }), fields = h('div');
        cardEditor(fields, { ...app.cardOpts(card), studio: app.studio, previewHost });
        const hiRes = () => composeCard(app.cardOpts(card), app.studio, CARD_W * 2);
        const sendSel = h('select', { style: { flex: 1 } }, h('option', { value: '' }, 'Scegli a chi mandarla...'));
        app.net.request('players:get').then(r => {
            const seen = new Set();
            for (const f of me.friends || []) { seen.add(f.id); sendSel.append(h('option', { value: f.id }, `${f.name} (amico${f.online ? '' : ', lontano'})`)); }
            for (const p of r.players || []) if (!seen.has(p.id)) sendSel.append(h('option', { value: p.id }, p.name));
        });
        this.set('card', 'Card del Potere',
            h('div', { class: 'card-layout' },
                h('div', {}, previewHost,
                    h('div', { class: 'btn-row mid', style: { marginTop: '14px' } },
                        btn('Salva', async () => { if (await app.saveCard(card) === false) return; this.cardDraft = null; toast('La tua card è stata rilegata', { kind: 'ok', icon: 'card' }); }, { cls: 'btn-primary', ic: 'save' }),
                        btn('Stampa', async () => { if (!printCard(await hiRes(), card.title)) toast('Il browser ha bloccato la finestra di stampa', { kind: 'bad' }); }, { ic: 'print' }),
                        btn('Scarica', async () => downloadCard(await hiRes(), card.title), { ic: 'download' })),
                    h('div', { class: 'btn-row', style: { marginTop: '10px', flexWrap: 'nowrap' } }, sendSel,
                        btn('Invia', async () => {
                            if (!sendSel.value) return toast('Scegli prima il destinatario', { kind: 'bad' });
                            if (await app.saveCard(card) === false) return;
                            this.act('card:send', { to: sendSel.value });
                        }, { ic: 'letter' }))),
                h('div', {}, lore('La texture decide l\'elemento della card, quindi le tue doti in combattimento e il Super. Se carichi un\'immagine tua, l\'elemento lo sceglie il suo colore dominante.'), fields)));
    }

    // --- ALBUM DELLE CARD ---
    async p_collezione(zoom) {
        const app = this.app;
        if (zoom) {
            const img = await loadImage(zoom.image);
            return this.set('album', zoom.title || 'Card',
                holoImg(zoom.image, zoom.grade),
                h('div', { class: 'btn-row mid', style: { marginTop: '16px' } },
                    btn('Stampa', () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); printCard(c, zoom.title); }, { ic: 'print' }),
                    btn('Scarica', () => { const a = document.createElement('a'); a.href = zoom.image; a.download = `card-${zoom.name || 'sputnik'}.jpg`; a.click(); }, { ic: 'download' }),
                    zoom.from ? btn('Togli dall\'album', async () => { await this.act('collection:remove', { from: zoom.from }, 'Card tolta dall\'album'); this.open('collezione'); }, { cls: 'btn-danger', ic: 'close' }) : null,
                    btn('Torna all\'album', () => this.open('collezione'), { ic: 'album' })));
        }
        const mine = app.local.cardImage;
        this.set('album', 'Album delle Card', h('div', { class: 'empty' }, '...'));
        const r = app.net.connected ? await app.net.request('collection:get') : { collection: [] };
        if (this.current !== 'collezione') return;
        const list = r.collection || [];
        this.set('album', 'Album delle Card',
            lore('Le card che gli altri viandanti ti hanno donato. Per ricambiare, apri la tua Card del Potere e premi Invia.'),
            h('div', { class: 'cards-grid' },
                mine ? h('figure', { onclick: () => this.open('collezione', { image: mine, title: 'La tua card', name: app.me.name, grade: app.me.grade }) }, holoImg(mine, app.me.grade, ''), h('figcaption', {}, 'La tua card')) : null,
                list.map(c => h('figure', { onclick: () => this.open('collezione', { image: c.image, title: c.title, name: c.name, from: c.from, grade: c.grade }) }, holoImg(c.image, c.grade, ''), h('figcaption', {}, `${c.name} · ${new Date(c.at).toLocaleDateString('it-IT')}${c.grade ? ` · ${gradeOf(c.grade).name}` : ''}`)))),
            list.length ? null : h('div', { class: 'empty' }, 'Nessuna card ricevuta, per ora.'));
    }

    // --- ARENA ---
    p_arena(arg) {
        const app = this.app;
        const players = [...app.players.values()].map(p => ({ p, d: p.distTo(app.player.pos) })).sort((a, b) => a.d - b.d);
        const duels = [...app.duels.values()];
        const focus = arg?.focus;
        const skulls = (n) => h('span', { style: { display: 'inline-flex', gap: '2px' }, html: iconSVG('skull').repeat(n) });
        this.set('swords', "Arena dei Duelli",
            lore('Sfida un viandante: appena accetta si combatte, e chi guarda ha 15 secondi per scommettere sul vincitore.'),
            sect('swords', 'Sfidanti sull\'isola'),
            !app.net.connected ? h('p', { class: 'muted' }, 'Il portale è chiuso: per ora puoi solo allenarti col Fantasma.') :
                players.length ? h('div', { class: 'list' }, players.map(({ p, d }) => {
                    const stake = h('input', { type: 'number', min: 0, max: ECONOMY.MAX_STAKE, value: 0, style: { width: '84px' }, title: 'Posta in Sputnik Coin' });
                    return h('div', { class: 'row' + (p.info.id === focus ? ' hl' : '') },
                        h('div', { class: 'grow' }, h('div', { class: 'nm' }, elIcon(p.info.element), p.info.name), h('div', { class: 'sub' }, `Livello ${p.info.level || 1} · gloria ${p.info.rating || 1000} · a ${Math.round(d)} passi${p.info.duel ? ' · sta già combattendo' : ''}`)),
                        h('span', { class: 'sub' }, 'Posta'), stake,
                        btn('Sfida', () => this.act('duel:challenge', { id: p.info.id, stake: +stake.value }), { cls: 'btn-sm btn-primary', ic: 'swords', disabled: p.info.duel }));
                })) : h('p', { class: 'muted' }, 'Nessun altro viandante qui. Allenati col Fantasma intanto!'),
            duels.length ? [sect('eye', 'Duelli in corso'),
                h('div', { class: 'list' }, duels.map(d => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'nm' }, `${d.a.name} contro ${d.b.name}`), h('div', { class: 'sub' }, d.phase === 'betting' ? 'Scommesse aperte' : 'Si combatte')),
                    btn(d.phase === 'betting' ? 'Guarda e punta' : 'Guarda', () => { this.close(); app.watchDuel(d.id); }, { cls: 'btn-sm btn-primary', ic: 'eye' }))))] : null,
            sect('skull', 'Allenamento col Fantasma'),
            h('p', { class: 'muted', style: { marginTop: 0 } }, 'Un duello di prova contro uno spirito del castello. Niente monete in palio.'),
            h('div', { class: 'btn-row' }, [['Novizio', 0.6, 1], ['Guerriero', 1, 2], ['Campione', 1.6, 3]].map(([l, v, n]) => h('button', { class: 'btn', onclick: () => { this.close(); app.startPractice(v); } }, skulls(n), l))));
    }

    // --- ACCOUNT E SALVATAGGI (in cima alle Opzioni) ---
    accountSection() {
        const app = this.app, acc = app.local.account;
        const when = app.savedAt ? new Date(app.savedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : null;
        const saveRow = h('div', { class: 'btn-row', style: { marginTop: '10px' } },
            btn('Salva ora', async () => { await app.saveNow(true); this.render(); }, { ic: 'save', cls: acc ? 'btn-primary' : '' }),
            h('span', { class: 'muted small' }, (when ? `Ultimo salvataggio alle ${when}. ` : '') + 'Il gioco salva anche da solo, a ogni azione e ogni minuto.'));
        const head = h('h3', { class: 'sect', style: { marginTop: 0 }, html: iconSVG('lock') }, 'Account e salvataggi');
        if (acc) {
            const old = h('input', { type: 'password', placeholder: 'Password attuale', autocomplete: 'current-password', maxlength: 72 });
            const nw = h('input', { type: 'password', placeholder: 'Nuova password (almeno 6 caratteri)', autocomplete: 'new-password', maxlength: 72 });
            return [head,
                h('p', { class: 'lore' }, 'Sei entrato come ', h('b', {}, acc), '. Con nome utente e password ritrovi livello, monete e borsa da qualsiasi dispositivo.'),
                saveRow,
                h('details', { class: 'mix' }, h('summary', {}, 'Cambia password'),
                    h('form', { class: 'acc-form two', onsubmit: async (e) => {
                        e.preventDefault();
                        if (nw.value.length < 6) return toast('La nuova password deve avere almeno 6 caratteri', { kind: 'bad' });
                        const r = await app.net.request('auth:password', { old: old.value, pass: nw.value });
                        toast(r.ok ? 'Password cambiata' : r.msg || 'Non è stato possibile cambiarla', { kind: r.ok ? 'ok' : 'bad', icon: 'lock' });
                        if (r.ok) old.value = nw.value = '';
                    } }, old, nw, h('button', { type: 'submit', class: 'btn btn-sm' }, 'Cambia'))),
                h('div', { class: 'btn-row', style: { marginTop: '10px' } }, btn('Esci dall\'account', () => app.logout(), { cls: 'btn-sm btn-danger', ic: 'door' }))];
        }
        const user = h('input', { type: 'text', placeholder: 'Nome utente', autocomplete: 'username', maxlength: 16, autocapitalize: 'none', spellcheck: 'false' });
        const pass = h('input', { type: 'password', placeholder: 'Password (min. 6 caratteri)', autocomplete: 'new-password', maxlength: 72 });
        const again = h('input', { type: 'password', placeholder: 'Ripeti la password', autocomplete: 'new-password', maxlength: 72 });
        const msg = h('p', { class: 'auth-msg' });
        const say = (t, bad = true) => { msg.textContent = t; msg.className = 'auth-msg' + (bad ? ' bad' : ''); };
        const form = h('form', { class: 'acc-form', onsubmit: async (e) => {
            e.preventDefault();
            const u = user.value.trim().toLowerCase();
            if (!/^[a-z0-9._-]{3,16}$/.test(u)) return say('Il nome utente va da 3 a 16 caratteri: lettere, numeri, punto, trattino o trattino basso.');
            if (pass.value.length < 6) return say('La password deve avere almeno 6 caratteri.');
            if (pass.value !== again.value) return say('Le due password non coincidono.');
            if (!app.net.connected) return say('Il portale è chiuso: riprova appena il server si sveglia.');
            say('Incido il tuo nome nell\'Albo...', false);
            const r = await app.net.request('auth:link', { user: u, pass: pass.value }, 20000);
            if (!r.ok) return say(r.msg || 'Qualcosa è andato storto: riprova.');
            app.local.account = r.user; app.saveLocal();
            app.audio.play('saved');
            toast(h('div', {}, h('b', {}, 'Account creato'), h('div', {}, `D'ora in poi entri come ${r.user} da qualsiasi dispositivo: tutto ciò che hai è rimasto tuo.`)), { kind: 'ok', icon: 'lock', duration: 9000 });
            this.render();
        } }, user, pass, again, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Crea l\'account'));
        return [head,
            h('p', { class: 'lore' }, 'Il tuo viandante non ha ancora un account e vive solo in questo browser. Scegli un nome utente e una password: lo ritroverai da qualsiasi dispositivo, con tutto ciò che hai.'),
            form, msg, saveRow];
    }

    // --- OPZIONI ---
    p_impostazioni() {
        const app = this.app;
        const set = app.local.settings ||= {};
        const token = app.local.token, ticket = store.loadTicket();
        const code = h('input', { type: 'text', placeholder: 'Incolla qui un codice di recupero', style: { flex: 1 } });
        this.set('cog', 'Opzioni',
            h('div', { class: 'parchment' },
                this.accountSection(),
                this.commandsSection(),
                h('h3', { class: 'sect', html: iconSVG('mirror') }, 'Il tuo viandante'),
                h('div', { class: 'btn-row' },
                    btn('Cambia aspetto e nome', () => { this.close(); app.editAppearance(); }, { ic: 'mirror' }),
                    btn('Modifica la card', () => this.open('card'), { ic: 'card' })),
                h('h3', { class: 'sect', html: iconSVG('lantern') }, 'Grafica'),
                h('div', { class: 'chips' }, QUALITY_IDS.map(k => [k, QUALITY[k].name, QUALITY[k].sub]).map(([k, l, s]) => h('button', {
                    class: 'chip' + (app.quality === k ? ' sel' : ''),
                    onclick: () => { set.quality = k; app.saveLocal(); if (confirm('Ricaricare il gioco ora per applicare?')) location.reload(); else this.render(); },
                }, l, h('small', {}, s)))),
                h('label', { class: 'field' }, 'Luminosità'),
                h('input', { type: 'range', class: 'range', min: 0.6, max: 2, step: 0.05, value: set.bright ?? 1, oninput: (e) => { set.bright = +e.target.value; app.saveLocal(); } }),
                h('p', { class: 'muted small', style: { margin: '2px 0 0' } }, 'Sull\'isola il giorno dura 13 minuti e la notte 6; il tempo cambia ogni 7 minuti.'),
                h('h3', { class: 'sect', html: iconSVG('music') }, 'Suoni'),
                h('label', { class: 'field' }, 'Musica'),
                h('input', { type: 'range', class: 'range', min: 0, max: 1, step: 0.05, value: app.audio.musicVol, oninput: (e) => { app.audio.setMusicVolume(+e.target.value); set.musicVol = +e.target.value; app.saveLocal(); } }),
                h('label', { class: 'field' }, 'Effetti e voci'),
                h('input', { type: 'range', class: 'range', min: 0, max: 1, step: 0.05, value: app.audio.sfxVol, oninput: (e) => { app.audio.setSfxVolume(+e.target.value); set.sfxVol = +e.target.value; app.saveLocal(); } }),
                h('label', { class: 'field' }, 'Ambiente (mare, vento, pioggia, animali)'),
                h('input', { type: 'range', class: 'range', min: 0, max: 1, step: 0.05, value: app.audio.ambVol, oninput: (e) => { app.audio.setAmbVolume(+e.target.value); set.ambVol = +e.target.value; app.saveLocal(); } }),
                h('details', { class: 'mix' }, h('summary', {}, 'Regola i singoli suoni dell\'ambiente'),
                    [['sea', 'Mare e onde'], ['wind', 'Vento'], ['rain', 'Pioggia e tuoni'], ['animals', 'Uccelli, grilli e altri animali'], ['fire', 'Fuochi e fontana'], ['mood', 'Suoni della nebbia (rumori lontani)']].map(([k, label]) => [
                        h('label', { class: 'field' }, label),
                        h('input', { type: 'range', class: 'range', min: 0, max: 1, step: 0.05, value: app.audio.mix[k], oninput: (e) => { app.audio.setMix(k, +e.target.value); (set.mix ||= {})[k] = +e.target.value; app.saveLocal(); } })])),
                h('h3', { class: 'sect', html: iconSVG('eye') }, 'Controlli'),
                h('label', { class: 'field' }, 'Sensibilità del mouse'),
                h('input', { type: 'range', class: 'range', min: 0.4, max: 2.5, step: 0.1, value: set.sens || 1, oninput: (e) => { set.sens = +e.target.value; app.saveLocal(); } }),
                h('div', { class: 'keys', style: { justifyContent: 'flex-start', marginTop: '12px', fontSize: '15px' } },
                    [['WASD', 'cammina'], ['Shift', 'corri'], ['Spazio', 'salta'], ['E', 'interagisci'], ['R', 'profilo vicino'], ['F', 'fango'], ['V', 'visuale'], ['1-4', 'gesti'], ['Invio', 'parla'], ['M', 'voce'], ['B', 'musica'], ['I', 'bisaccia'], ['C', 'card'], ['O', 'compagnia'], ['Tab', 'albo'], ['K', 'album'], ['L', 'maestria'], ['J', 'taglie'], ['N', 'mappa'], ['G', 'libro'], ['Ctrl+S', 'salva']]
                        .map(([k, t]) => h('span', {}, h('i', { class: 'kbd' }, k), ' ', t))),
                h('details', { class: 'mix' }, h('summary', {}, 'Codice di recupero (avanzato)'),
                h('p', { class: 'lore', style: { marginTop: '8px' } }, 'Questo browser custodisce anche una copia sigillata del tuo viandante, che il server usa se si è dimenticato di te. Il codice è quella copia: incollato su un altro dispositivo, ti riporta lì il viandante. Custodiscilo come una chiave, perché chi lo possiede comanda il tuo personaggio e le tue monete.'),
                ticket || token ? h('div', { class: 'btn-row' },
                    btn('Copia il codice', async () => {
                        const v = store.loadTicket() || token;
                        try { await navigator.clipboard.writeText(v); toast('Codice copiato: incollalo nelle Opzioni dell\'altro dispositivo', { kind: 'ok', icon: 'scroll' }); }
                        catch { prompt('Copia questo codice:', v); }
                    }, { ic: 'scroll' }),
                    ticket ? h('span', { class: 'muted small' }, `Copia sigillata: ${new Date(store.peekTicket(ticket)?.t || Date.now()).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}`) : null)
                    : h('p', { class: 'muted' }, 'Il codice comparirà quando il portale sarà aperto.'),
                h('div', { class: 'btn-row', style: { marginTop: '10px', flexWrap: 'nowrap' } }, code, btn('Recupera', () => {
                    const v = code.value.trim(), s = store.peekTicket(v);
                    if (!s && !/^[0-9a-f-]{36}$/i.test(v)) return toast('Questo codice non sembra valido', { kind: 'bad' });
                    if (!confirm(`Caricare ${s ? s.p.name : 'il viandante di questo codice'}? Quello attuale resta sul server, ma conserva il suo codice per non perderlo.`)) return;
                    if (s) {
                        // il codice nuovo contiene tutto il profilo: funziona anche se il server l'ha dimenticato
                        Object.assign(app.local, { token: s.p.token, name: s.p.name, appearance: s.p.appearance, card: s.p.card, importing: true });
                        delete app.local.cardImage; delete app.local.cardSig;
                        store.keepTicket(v);
                    } else app.local.token = v;
                    app.saveLocal(); location.reload();
                }, { ic: 'lock' }))),
                h('div', { class: 'divider' }),
                h('p', { class: 'muted small center', style: { margin: 0 } },
                    app.net.connected ? 'Il portale è aperto' : 'Il portale è chiuso: si riapre da solo appena il server si sveglia', ' · ', h('span', { title: SOCKET_URL }, 'server'), h('br'),
                    'Icone di game-icons.net (CC BY 3.0) · Caratteri Almendra, Cinzel e Alegreya (SIL OFL)')));
    }
}

function weaponLines(spec, el) {
    const s = weaponStats(spec), g = GEMS[spec.gem];
    const row = { display: 'flex', gap: '6px', alignItems: 'center' };
    return h('div', { class: 'd-stats' },
        h('div', {}, `Danno ×${s.dmg.toFixed(2)} · Velocità ×${s.speed.toFixed(2)}`),
        h('div', {}, `Portata +${s.reach.toFixed(1)} m · Contraccolpo ×${s.kb.toFixed(2)}`),
        g?.element ? h('div', { class: 'up', style: row }, elIcon(g.element), `${g.name}: +20% carica del Super`) : null,
        s.plus ? h('div', { class: 'up', style: row, html: iconSVG('sparkles') }, `Incantata +${s.plus}: +${Math.round(s.plus * ENCHANT_STEP.weapon * 100)}% di danni${s.plus >= 5 ? ', lascia una scia' : ''}`) : null,
        s.inf ? h('div', { class: OPPOSITE[el] === s.inf ? 'down' : 'up', style: row }, elIcon(s.inf), `Infusa di ${ELEMENTS[s.inf].name}: ${INFUSE[s.inf]}${OPPOSITE[el] === s.inf ? ' Doppio, perché è l\'opposto del tuo seme, ma ti porta Dissonanza.' : ''}`) : null);
}

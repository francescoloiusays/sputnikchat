// =====================================================================
//  LA CUCINA DI NONNA LUX (solo client) · Libro IV, Il Lab dei Ricordi
//  Il pannello delle ricette e il gioco ai fornelli. Il gioco ha UNA sola
//  regola, uguale per tutte e tre le fasi (taglia, mescola, togli dal
//  fuoco): una lancetta oscilla sul quadrante, premi quando è nella zona
//  dorata. Ogni fase un po' più svelta. La prima volta cucini tu, con Lux
//  che ti guida; dalla seconda ci pensa lei. Il server controlla
//  ingredienti, tempi e stelle.
// =====================================================================
import { RICETTE, RICETTE_IDS, COOK, INGR, dialScore } from './shared/cucina.js';
import { l2Step } from './shared/libro2.js';
import { h, toast } from './util.js';
import { iconSVG } from './icons.js';

// le tre fasi, col nome di quello che stai cucinando
const STEPS = {
    tofu: ['Taglia le erbe', "Mescola l'acqua della nebbia", 'Togli il tofu dal fuoco'],
    zuppa: ['Taglia i funghi', 'Mescola la zuppa', 'Togli la zuppa dal fuoco'],
    pane_ponte: ['Taglia il pane di Tobia', 'Mescola le erbe col pesce', 'Togli la carpa dal fuoco'],
    cena: ['Taglia tutto, con calma', 'Mescola insieme agli altri', 'Togli dal fuoco: è per Pippo'],
};
const STEP_IC = ['hammer', 'cauldron', 'fuoco'];
// ogni fase un po' più difficile: quanto ci mette la lancetta ad andare e tornare, quanto è larga la zona d'oro
const LEVEL = [{ period: 2.6, half: 0.1 }, { period: 2.1, half: 0.085 }, { period: 1.7, half: 0.07 }];
const VERDICT = (s) => (s >= 1 ? ['Perfetto!', 'good'] : s >= 0.5 ? ['Buono', 'ok'] : ['Un po\' storto', 'bad']);
const LUX = {
    intro: '«Una cosa sola devi guardare: la lancetta. Quando passa sull\'oro, premi. Il resto lo faccio io.»',
    good: ['«Così si fa.»', '«Mano ferma. Brava mano.»', '«Senti che profumo?»'],
    ok: ['«Quasi. Va bene lo stesso.»', '«Non male. La prossima un filo prima.»'],
    bad: ['«Pazienza: si mangia lo stesso.»', '«Guarda l\'oro, non la lancetta.»'],
    late: '«Ti sei incantat{o}? Ci penso io, questa volta.»',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const MIN_MS = 6400;    // il server vuole almeno COOK.minMs fra l'inizio e la fine

export class Cucina {
    constructor(app) {
        this.app = app;
        this.on = false;
        this.canvas = h('canvas', { width: 420, height: 252, class: 'cook-dial' });
        this.g = this.canvas.getContext('2d');
        this.head = h('div', { class: 'cook-head' });
        this.steps = h('div', { class: 'cook-steps' });
        this.title = h('div', { class: 'cook-title' });
        this.say = h('div', { class: 'cook-say' });
        this.body = h('div', { class: 'cook-body' });
        this.btn = h('button', { class: 'btn btn-primary cook-go', onclick: () => this.press() });
        this.hud = h('div', { id: 'cook-hud', class: 'hidden' },
            this.head, this.steps, this.title, this.body, this.say,
            h('div', { class: 'btn-row mid' }, this.btn, h('button', { class: 'btn btn-sm', onclick: () => this.stop(), html: iconSVG('close') }, 'Lascia stare')));
        document.body.append(this.hud);
        // ai fornelli i tasti sono tutti della cucina: catturati prima del mondo (niente salti, passi o dialoghi)
        addEventListener('keydown', (e) => {
            if (!this.on || e.target.closest?.('input, textarea')) return;
            e.preventDefault(); e.stopPropagation();
            if ((e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) this.press(); else if (e.code === 'Escape') this.stop();
        }, true);
        addEventListener('keyup', (e) => { if (this.on) e.stopPropagation(); }, true);
        this.canvas.addEventListener('mousedown', () => this.press());
        this.canvas.addEventListener('touchstart', (e) => { e.preventDefault(); this.press(); }, { passive: false });
    }

    // --- IL PANNELLO: le ricette che conosci, quella che chiede il libro, il piatto che hai in corpo ---
    open() { this.app.panels.open('cucina'); }
    render(P) {
        const app = this.app, me = app.me;
        if (!me || me.offline) return P.set('flask', 'La cucina di Nonna Lux', P.needOnline());
        const D = me.dispensa || {}, known = me.ricette || [], S = l2Step(me.libro2), story = S?.k === 'cook' ? S.dish : null;
        const food = me.food && me.food.until > Date.now() ? me.food : null;
        const card = (id) => {
            const R = RICETTE[id], learnt = known.includes(id), now = story === id;
            if (!learnt && !now) return h('div', { class: 'row cook-row locked' }, h('span', { class: 'mat-ic', html: iconSVG('lock') }),
                h('div', { class: 'grow' }, h('div', { class: 'nm' }, '???'), h('div', { class: 'sub' }, 'Una ricetta del quaderno di Lux: si impara andando avanti nel libro')));
            const need = Object.entries(R.need).map(([k, n]) => h('span', { class: (D[k] || 0) >= n ? 'ok' : 'miss' }, `${INGR[k].name} ${Math.min(D[k] || 0, n)}/${n}`));
            const stars = me.ricetteStelle?.[id] || 0;
            return h('div', { class: 'row cook-row' }, h('span', { class: 'mat-ic', style: { color: '#ffd76a' }, html: iconSVG('flask') }),
                h('div', { class: 'grow' },
                    h('div', { class: 'nm' }, R.name, stars ? h('span', { class: 'cook-stars' }, ' ' + '★'.repeat(stars) + '☆'.repeat(3 - stars)) : null),
                    h('div', { class: 'mat-desc' }, R.desc),
                    h('div', { class: 'cook-need' }, need),
                    h('div', { class: 'btn-row' },
                        now ? h('button', { class: 'btn btn-primary btn-sm', onclick: () => this.start(id) }, 'Cucina con Lux') : null,
                        learnt ? h('button', { class: 'btn btn-sm', onclick: () => this.luxCooks(id) }, `Lo cucina Lux (${me.cookLeft ?? COOK.daily}/${COOK.daily} oggi)`) : null,
                        learnt && !now ? h('button', { class: 'btn btn-sm', onclick: () => this.start(id) }, 'Rifallo tu') : null)));
        };
        P.set('flask', 'La cucina di Nonna Lux', h('div', { class: 'parchment' },
            h('p', { class: 'lore' }, story ? '«Oggi si fa una cosa nuova. Lava le mani e vieni qui.»' : '«Un sapore è un ricordo che si può rifare. Cosa ti preparo?»'),
            food ? h('p', { class: 'cook-food' }, h('b', {}, 'Hai mangiato: '), `${RICETTE[food.dish].name} ${'★'.repeat(food.stars)} · ti tiene in forze per i duelli ancora ${Math.ceil((food.until - Date.now()) / 60000)} minuti`) : null),
            h('div', { class: 'list' }, RICETTE_IDS.map(card)),
            h('p', { class: 'muted small' }, `Un piatto ti tiene in forze per ${COOK.durMs / 60000} minuti; quello nuovo prende il posto del vecchio. Lux cucina al massimo ${COOK.daily} piatti al giorno.`));
    }
    async luxCooks(id) {
        const r = await this.app.net.request('cook:lux', { dish: id });
        if (!r.ok) return toast(r.msg, { kind: 'bad' });
        this.app.audio.play('coin');
        toast(`Lux ti mette davanti ${RICETTE[id].name}. Mangia, che si raffredda.`, { kind: 'ok', icon: 'flask', duration: 3500 });
        setTimeout(() => this.app.panels.refresh(['cucina']), 400);
    }

    // --- IL GIOCO AI FORNELLI ---
    async start(id) {
        const r = await this.app.net.request('cook:start', { dish: id });
        if (!r.ok) return toast(r.msg, { kind: 'bad', duration: 3500 });
        this.app.panels.close();
        document.exitPointerLock?.();
        this.app.keys = {};   // chi stava camminando si ferma ai fornelli
        Object.assign(this, { on: true, id: r.id, dish: id, n: (r.phases || COOK.phases).length, i: 0, scores: [], state: 'intro', t0: performance.now() });
        this.hud.classList.remove('hidden');
        this.intro();
        let last = performance.now();
        const loop = (t) => { if (!this.on) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; this.step(dt); this.draw(); requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
    }
    // la schermata d'inizio: che cosa cucini, con cosa, e l'unica regola
    intro() {
        const R = RICETTE[this.dish];
        this.head.replaceChildren(h('span', { html: iconSVG('flask') }), R.name);
        this.title.textContent = 'Tre passi, una regola sola';
        this.body.replaceChildren(h('div', { class: 'cook-intro' },
            h('div', { class: 'cook-ingr' }, Object.entries(R.need).map(([k, q]) => h('span', { class: 'chip', html: iconSVG(INGR[k].icon) }, `${q} × ${INGR[k].name}`))),
            h('p', { class: 'cook-rule' }, 'La lancetta va avanti e indietro. ', h('b', {}, 'Premi quando passa sulla zona dorata.'), ' Spazio, clic o tocco: va bene tutto.')));
        this.say.textContent = gx(LUX.intro, this.app);
        this.btn.textContent = 'Comincia'; this.btn.disabled = false;
        this.renderSteps();
    }
    renderSteps() {
        const names = STEPS[this.dish] || ['Taglia', 'Mescola', 'Togli dal fuoco'];
        this.steps.replaceChildren(...names.slice(0, this.n).map((nm, k) => {
            const sc = this.scores[k], v = sc != null ? VERDICT(sc) : null;
            return h('div', { class: 'cook-step' + (k === this.i && this.state !== 'intro' && sc == null ? ' now' : '') + (v ? ' ' + v[1] : '') },
                h('span', { html: iconSVG(STEP_IC[k] || 'flask') }), h('b', {}, `${k + 1}`), ' ', nm, v ? h('i', {}, v[0]) : null);
        }));
    }
    // un passo: la lancetta parte, la zona dorata è in un posto nuovo
    begin() {
        const L = LEVEL[Math.min(this.i, LEVEL.length - 1)];
        Object.assign(this, { state: 'play', t: 0, period: L.period, half: L.half, zone: 0.25 + Math.random() * 0.5, pos: 0, hit: null });
        this.title.textContent = `${this.i + 1}/${this.n} · ${(STEPS[this.dish] || [])[this.i] || 'Ai fornelli'}`;
        this.body.replaceChildren(this.canvas);
        this.btn.textContent = 'Adesso!'; this.btn.disabled = false;
        this.renderSteps();
    }
    press() {
        if (!this.on) return;
        if (this.state === 'intro') return this.begin();
        if (this.state !== 'play' || this.t < 0.35) return;   // un attimo per vedere dove va la lancetta
        this.judge(dialScore(this.pos, this.zone, this.half), false);
    }
    judge(sc, late) {
        this.scores.push(sc); this.hit = this.pos; this.state = 'shown'; this.t = 0;
        const v = VERDICT(sc);
        this.say.textContent = gx(late ? LUX.late : pick(LUX[v[1]]), this.app);
        this.app.audio.play(sc >= 1 ? 'pick' : sc >= 0.5 ? 'coin' : 'close');
        this.btn.disabled = true;
        this.renderSteps();
    }
    step(dt) {
        if (this.state === 'play') {
            this.t += dt;
            this.pos = 0.5 - 0.5 * Math.cos(this.t / this.period * Math.PI * 2);
            if (this.t > this.period * 3) this.judge(0.3, true);   // non hai premuto: Lux ti aiuta, ma vale poco
        } else if (this.state === 'shown') {
            this.t += dt;
            if (this.t > 1.1) { this.i++; if (this.i < this.n) this.begin(); else this.finish(); }
        }
    }
    // il quadrante: un mezzo cerchio di legno, la zona d'oro, la lancetta
    draw() {
        if (this.state !== 'play' && this.state !== 'shown') return;
        const g = this.g, W = 420, H = 252, cx = W / 2, cy = 226, R = 170, a = (p) => Math.PI + p * Math.PI;
        g.clearRect(0, 0, W, H);
        g.lineCap = 'butt';
        g.lineWidth = 38; g.strokeStyle = '#3a2618'; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
        g.lineWidth = 2; g.strokeStyle = '#6a4a30';
        for (let k = 0; k <= 20; k++) { const an = a(k / 20); g.beginPath(); g.moveTo(cx + Math.cos(an) * (R - 19), cy + Math.sin(an) * (R - 19)); g.lineTo(cx + Math.cos(an) * (R - 11), cy + Math.sin(an) * (R - 11)); g.stroke(); }
        // la zona dorata (più chiara al centro), con un alone
        g.save(); g.shadowColor = '#ffcf5a'; g.shadowBlur = 18;
        g.lineWidth = 38; g.strokeStyle = '#e8b84a'; g.beginPath(); g.arc(cx, cy, R, a(this.zone - this.half), a(this.zone + this.half)); g.stroke(); g.restore();
        g.lineWidth = 14; g.strokeStyle = '#fff0b8'; g.beginPath(); g.arc(cx, cy, R, a(this.zone - this.half * 0.35), a(this.zone + this.half * 0.35)); g.stroke();
        const za = a(this.zone);
        g.fillStyle = '#ffe9a8'; g.font = 'bold 15px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('ORO', cx + Math.cos(za) * (R + 32), cy + Math.sin(za) * (R + 30));
        // la lancetta
        const p = this.state === 'shown' ? this.hit : this.pos, na = a(p);
        const col = this.state === 'shown' ? { good: '#7fe89a', ok: '#ffd76a', bad: '#ff8a7a' }[VERDICT(this.scores[this.scores.length - 1])[1]] : '#f6ecd8';
        g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = col;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(na) * (R + 12), cy + Math.sin(na) * (R + 12)); g.stroke();
        g.fillStyle = '#8a6a2e'; g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
        if (this.state === 'shown') { g.fillStyle = col; g.font = 'bold 30px Cinzel, Georgia, serif'; g.fillText(VERDICT(this.scores[this.scores.length - 1])[0], cx, cy - 62); }
    }
    async finish() {
        this.state = 'done'; this.btn.disabled = true;
        const wait = MIN_MS - (performance.now() - this.t0);
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        if (!this.on) return;
        this.on = false;
        const score = this.scores.reduce((s, x) => s + x, 0) / Math.max(1, this.scores.length);
        const r = await this.app.net.request('cook:done', { id: this.id, score });
        this.hud.classList.add('hidden');
        if (!r.ok) return toast(r.msg, { kind: 'bad', duration: 3500 });
        this.app.audio.play(r.stars === 3 ? 'special' : 'coin');
        const R = RICETTE[r.dish];
        toast(h('div', {}, h('b', {}, `${R.name} ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}`),
            h('div', {}, r.learned ? 'Lux lo scrive nel quaderno: adesso lo sai fare. ' : '', `Ti tiene in forze per i duelli ${COOK.durMs / 60000} minuti.`)), { kind: 'coin', icon: 'flask', duration: 5000 });
    }
    stop() {
        if (!this.on) return;
        this.on = false; this.state = 'off';
        this.hud.classList.add('hidden');
        toast('Lux spegne il fuoco. «Gli ingredienti restano: riproviamo quando vuoi.»', { duration: 3000 });
    }
}
// accordo al maschile o al femminile, come nel libro
function gx(txt, app) { return String(txt).replace(/\{o\}/g, app.me?.appearance?.sex === 'f' ? 'a' : 'o'); }

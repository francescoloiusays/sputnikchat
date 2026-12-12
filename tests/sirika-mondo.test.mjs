// Libro V · gli edifici, la gente e la luce di Sirika
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { skyParams } from '../public/js/shared/cielo.js';
import { CASETTA, CASA_LUX, SASSI, ISOLA, sirikaWall } from '../public/js/shared/sirika.js';

const rd = (f) => fs.readFileSync(f, 'utf8');

test('su Sirika il cielo non ha la vena viola e la nebbia è chiara', () => {
    for (const S of [{ day: 0.2, hour: 19, fogD: 0.007 }, { day: 0, hour: 23, fogD: 0.0085 }, { day: 1, hour: 12, fogD: 0.009 }]) {
        const a = skyParams(S), b = skyParams({ ...S, sirika: true });
        assert.equal(b.violet, 0);
        assert.ok(b.mie <= a.mie && b.turbidity <= a.turbidity);
    }
});

test('la nebbia della scena su Sirika è un terzo', () => {
    const s = rd('public/js/sky.js');
    assert.match(s, /if \(this\.sirika\)/);
    assert.match(s, /S\.fogD \*= 0\.35/);
    assert.match(s, /S\.sirika = this\.sirika/);
});

test('ogni edificio di Sirika ha il suo modulo e i suoi collider', () => {
    for (const f of ['anfiteatro', 'parco', 'chiesa', 'negozi', 'sassi']) {
        const s = rd(`public/js/sirika/${f}.js`);
        assert.match(s, /addBox|addCirc|wall\(|post\(/, f);
        assert.match(s, new RegExp(String.raw`export function build[A-Z]\w*\(K`), f);
    }
    assert.match(rd('public/js/sirika/parco.js'), /era:leave/);
    assert.match(rd('public/js/sirika/sassi.js'), /K\.interior\(/);
    assert.match(rd('public/js/sirika/chiesa.js'), /K\.interior\(/);
    assert.match(rd('public/js/sirika/kit.js'), /app\.interiors\?\.add/);
    const r = rd('public/js/regions/sirika.js');
    for (const f of ['anfiteatro', 'parco', 'chiesa', 'negozi', 'sassi']) assert.match(r, new RegExp(`sirika/${f}\.js`));
});

test('il kit toglie quello che aggiunge', () => {
    const k = rd('public/js/sirika/kit.js');
    assert.match(k, /era: 'sirika'/);
    assert.match(k, /drop\(W\.colliders/);
    assert.match(k, /drop\(W\.interactables/);
    assert.match(k, /drop\(W\.animated/);
});

test('personaggi e oggetti con l\'epoca', () => {
    assert.match(rd('public/js/npcs.js'), /\.era/);
    assert.match(rd('public/js/erranti.js'), /era === 'sirika'/);
    assert.match(rd('public/js/world.js'), /\(it\.era \|\| 'oggi'\) !== this\.era/);
    assert.match(rd('public/js/world.js'), /c\.era && c\.era !== this\.era/);
    assert.match(rd('public/js/libro2-ui.js'), /era: P\.era \|\| 'oggi'/);
    assert.match(rd('public/js/main.js'), /if \(it\.act\) return it\.act\(\)/);
});

test('la cripta e il muro di nebbia', () => {
    const e = rd('public/js/epoca.js');
    assert.match(e, /'era:enter'/);
    assert.match(e, /sirikaWall\(/);
    assert.match(e, /5000/);
    assert.match(rd('public/js/main.js'), /new Epoca\(this\)/);
});

test('i posti di Sirika stanno sull\'isola, dentro il muro', () => {
    for (const P of [CASETTA, CASA_LUX, SASSI]) assert.equal(sirikaWall(P.x, P.z), null);
    assert.ok(Math.hypot(SASSI.x - ISOLA.MAIN.x, SASSI.z - ISOLA.MAIN.z) < ISOLA.MAIN.r - 10);
});

test('la mappa su Sirika usa i suoi posti', () => {
    assert.match(rd('public/js/main.js') + rd('public/js/atlas.js'), /SIRIKA_PLACES/);
});

test('su Sirika i posti hanno i nomi di allora', async () => {
    const { sirikaZone, CHIESA: C } = await import('../public/js/shared/sirika.js');
    assert.equal(sirikaZone(0, -92), 'Anfiteatro');
    assert.equal(sirikaZone(-30, 42), 'Parco giochi');
    assert.equal(sirikaZone(C.x, C.z), 'La chiesa di Sirika');
    assert.equal(sirikaZone(SASSI.x, SASSI.z), 'La Città dei Sassi');
    assert.equal(sirikaZone(17, 36), 'Il chiringuito di Peppe');
    assert.equal(sirikaZone(0, 14), 'La piazza');
    assert.equal(sirikaZone(-50, -40), "Sirika – l'isola del sole");
    for (const n of ['Cappella', 'Cimitero', 'Castello']) assert.ok(![[0, -92], [-30, 42], [C.x, C.z]].some(([x, z]) => sirikaZone(x, z).includes(n)));
    assert.match(rd('public/js/world.js'), /if \(this\.era === 'sirika'\) return sirikaZone\(/);
});

test('su Sirika gli alberi morti si spengono e crescono alberi verdi, fuori dagli edifici', () => {
    const w = rd('public/js/world.js');
    assert.match(w, /this\.capture\('alberi'/);
    const a = rd('public/js/sirika/alberi.js');
    assert.match(a, /W\.mapTrees/);
    assert.match(a, /K\.inFoot\(/);
    assert.match(a, /InstancedMesh/);
    assert.match(rd('public/js/regions/sirika.js'), /buildAlberi\(K\)/);
    assert.match(rd('public/js/sirika/kit.js'), /const foot = \[\]/);
});

test('dentro gli edifici di Sirika non cresce l\'erba di oggi', () => {
    assert.match(rd('public/js/grass.js'), /setHoles\(rects, key = 'casa'\)/);
    assert.match(rd('public/js/world.js'), /grass\?\.setHoles\(on \? this\.sirikaHoles \|\| \[\] : \[\], 'sirika'\)/);
    assert.match(rd('public/js/sirika/kit.js'), /W\.sirikaHoles = /);
});

test('le voci di oggi esistono prima del primo capture (gli alberi nascono presto)', () => {
    const w = rd('public/js/world.js');
    const ini = w.indexOf('this.oggi = {}'), first = w.indexOf("this.buildNature()");
    assert.ok(ini > 0 && first > 0 && ini < first, 'this.oggi va creato prima di buildNature');
});

test('su Sirika non ci sono le rovine di oggi (muretti, cerchio di pietre, runa viola)', () => {
    assert.match(rd('public/js/world.js'), /this\.capture\('rovine', \(\) => \{/);
});

test('su Sirika il terreno ha i colori del sole (seconda tavolozza, scambiata da setEra)', () => {
    const w = rd('public/js/world.js');
    assert.match(w, /const CS = \{/);
    assert.match(w, /this\.terrainColor = \{ oggi: col, sirika: colS \}/);
    assert.match(w, /a\.array\.set\(on \? this\.terrainColor\.sirika : this\.terrainColor\.oggi\)/);
});

test('su Sirika i viandanti di oggi (baratto e sfide) non passano', () => {
    assert.match(rd('public/js/genti-ui.js'), /if \(app\.cena \|\| app\.interior \|\| W\.era === 'sirika'\)/);
});

test('su Sirika i segni del ramo di Rob si spengono (e si riaccendono al ritorno)', () => {
    assert.match(rd('public/js/rob-ui.js'), /c\.g\.visible = this\.want\(c\.k\) && this\.app\.world\.era !== 'sirika'/);
    assert.match(rd('public/js/main.js'), /this\.robW\?\.refresh\(\)/);
});

test('da Sirika le Terre Nuove non si vedono: si spengono e sui colli sale la nebbia', () => {
    assert.match(rd('public/js/world.js'), /this\.capture\('terre', \(\) => buildTerre\(this\)\)/);
    const n = rd('public/js/sirika/nebbia.js');
    assert.match(n, /export function buildNebbia\(K\)/);
    assert.match(n, /TERRE/);
    assert.match(n, /BOSCO/);
    assert.match(n, /depthWrite: false/);
    assert.match(rd('public/js/regions/sirika.js'), /buildNebbia\(K\)/);
});

test('su Sirika la palestra di Lorenzone (sopra il mastio) non resta a mezz\'aria', () => {
    assert.match(rd('public/js/main.js'), /this\.palestra = this\.world\.capture\('palestra', \(\) => new Palestra\(this\)\)/);
});

test('su Sirika dalle porte delle case non si vede il fondo viola', () => {
    assert.match(rd('public/js/main.js'), /setClearColor\(this\.world\.era === 'sirika' && this\.scene\.fog \? this\.scene\.fog\.color : '#0b001a'\)/);
});

test('la palestra spenta resta spenta anche se ci si avvicina (update non la riaccende)', () => {
    const p = rd('public/js/palestra-ui.js');
    assert.match(p, /const off = this\.g\.userData\.suppressed > 0;/);
    assert.match(p, /this\.g\.visible = !off && d < 90 && !this\.app\.interior;/);
    assert.match(p, /near = !off && d < 40/);
});

test('la casa dei Sassi: la signora sta accanto alla porta, non davanti; dentro si cucina', async () => {
    const { casaSassi, CASA_LUX: L } = await import('../public/js/shared/sirika.js');
    const { NPCS } = await import('../public/js/shared/lore.js');
    const N = NPCS.nonna, C = casaSassi(N);
    // la porta resta libera: fra la signora (0,38) e lo stipite passa un bambino (0,35)
    const side = Math.abs((N.x - C.door.x) * Math.cos(C.ry) - (N.z - C.door.z) * Math.sin(C.ry));
    assert.ok(side >= 0.55 + 0.38 + 0.35, 'la signora è di lato alla porta: ' + side.toFixed(2));
    // la signora sta fuori dalla casa
    const lz = (N.x - C.x) * Math.sin(C.ry) + (N.z - C.z) * Math.cos(C.ry);
    assert.ok(lz > C.d / 2, 'fuori, davanti alla facciata');
    // il forno (in fondo alla stanza) è dove il server lascia cucinare il pane di lontano lontano
    assert.ok(Math.hypot(C.oven.x - L.x, C.oven.z - L.z) <= L.r + 4);
    assert.match(rd('public/js/sirika/sassi.js'), /casaSassi\(NPCS\.nonna\)/);
});

test('su Sirika la minimappa ha la sua carta: mare azzurro, niente castello', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8').replace(/\r\n/g, '\n');   // CRLF o LF, come l'ha scritto git
    assert.match(w, /sirikaMap\(\) \{/);
    const m = w.slice(w.indexOf('sirikaMap() {'));
    assert.doesNotMatch(m.slice(0, m.indexOf('\n    }\n')), /CASTLE|KEEP|ARENA/);
    const main = fs.readFileSync('public/js/main.js', 'utf8');
    assert.match(main, /W\.era === 'sirika' \? W\.sirikaMap\(\) : W\.mapImage/);
});

test('la carta grande su Sirika ha il suo cartiglio, e la base disegnata è una per epoca', () => {
    const a = fs.readFileSync('public/js/atlas.js', 'utf8');
    assert.equal((a.match(/this\.base = \(this\.bases \|\|= \{\}\)\[this\.app\.world\?\.era \|\| 'oggi'\] \|\|= this\.buildBase\(\);/g) || []).length, 2);
    assert.match(a, /sirika \? 'Sirika' : "L'Isola Fantasma"/);
    assert.match(a, /sirika \? "l'isola del sole" : 'e la Laguna dei Sospiri'/);
});

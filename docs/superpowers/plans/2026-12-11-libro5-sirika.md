# Libro V · sirikA – Il villaggio nella nebbia — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Il quinto e ultimo libro del Romanzo della Nebbia: dalla cripta del cimitero si entra in Sirika – l'isola del sole, la stessa isola in un'altra epoca, dove il personaggio è un bambino che cresce con nonna Lux, sceglie, e alla fine riparte in barca.

**Architecture:** Una sola isola che cambia intorno al giocatore. Il server mette chi è su Sirika in una stanza a parte (`'sirika:<id>'` durante il libro, `'sirika'` dopo la fine) e permette lì solo un elenco chiuso di azioni. Il client, quando la stanza è di Sirika, spegne i pezzi dell'isola di oggi (`hlod.suppress`, che diventa un contatore), spegne i loro collider, scarica le regioni «di oggi» e carica la regione «Sirika» con i suoi edifici, la sua luce e i suoi personaggi. La logica senza Three.js (stanze, confini, età, finale, dock) sta in `shared/sirika.js` ed è testata.

**Tech Stack:** Three.js r160 (client), Node + socket.io (server), test `node:test` lanciati con Electron in modalità Node.

**Spec:** `docs/superpowers/specs/2026-12-11-libro5-sirika-design.md`

## Global Constraints

- Ramo: si lavora su un ramo nuovo `libro5` che parte da `vita-isola` (Molo e Piazza HD restano). Niente push e niente pubblicazione senza un sì esplicito di Francesco.
- Test: `ELECTRON_RUN_AS_NODE=1 "/c/Users/Francesco Loiudice/AppData/Local/Programs/Microsoft VS Code/Code.exe" --test tests/*.test.mjs` (oggi 99/99). I test non possono importare `three`: la logica testabile sta in `public/js/shared/*.js`.
- Commit: messaggi in italiano, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Prima di ogni commit `git checkout -- tools/blender/__pycache__`.
- Libro V = i capitoli di `L2_CHAPTERS` dopo `L4_END`, con `book: 5`, livelli **16, 17, 18, 19, 20**.
- Giorno e notte: **solo** il ciclo dell'isola (`islandNight`), mai l'ora vera.
- Nomi nei testi: «Sirika – l'isola del sole» (mai «villaggio turistico»); «la Città dei Sassi»; «il pane di lontano lontano»; mai la parola «Matera».
- La dedica, esatta: **«A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.»** Non si nomina il nipote o la nipote.
- Il nonno non compare in scena; di Lux non si inventano fatti veri (solo cose comuni a tutte le nonne).
- Sirika tranquilla: niente duelli né sistemi dell'isola di oggi; monete ed esperienza su Sirika solo dai capitoli del Libro V e dalla pesca.
- Stile degli edifici di Sirika: quello procedurale del gioco di oggi (`world.js`, `rovine.js`, `bancarelle.js`), non fotorealistico; niente download nuovi.
- Su Sirika c'è il sole: `violet` del cielo a 0 e nebbia chiara; la vena viola resta solo sull'isola di oggi.
- Il campo del salvataggio per l'isola di casa si chiama **`p.epoca`** (`'oggi'` | `'sirika'`): `p.casa` esiste già ed è la Casa del Cantiere.
- Va provato anche a qualità Telefono.

## Review Focus

1. **Ricarica o disconnessione a metà libro mentre si è su Sirika** → al login si entra sull'isola di oggi, adulti e con l'equipaggiamento, mondo di oggi acceso (test in Task 3: `homeRoom`).
2. **Piazza HD o Bottega HD già caricate quando si entra su Sirika, e poi si esce** → su Sirika nessun pezzo di oggi; tornando, la piazza è quella HD senza doppioni (test in Task 4: contatore di `suppress` con due «soppressori»).
3. **Un giocatore dell'altra epoca** → mai visibile né in chat; dopo la fine due giocatori in `'sirika'` si vedono, entrambi quindicenni (test in Task 3: `roomOf`/`eraOfRoom`; Task 6: `kid` nel `look`).
4. **Cripta durante un duello o in una sessione privata con gli amici** → rifiutata con una frase (test in Task 3).
5. **Salvataggi senza tutte le risposte** (scelte mancanti, rivedere il finale dal libro) → il finale usa la prima opzione per ogni scelta mancante, senza errori (test in Task 1: `finaleOf`).

---

### Task 1: `shared/sirika.js` — le regole di Sirika senza Three.js

**Files:**
- Create: `public/js/shared/sirika.js`
- Test: `tests/sirika.test.mjs`

**Interfaces:**
- Consumes: `WORLD` non si può importare (world.js importa three): i numeri che servono si copiano qui come in `shared/piazza.js` (`MAIN {x:0,z:20,r:74}`, `ISLET {x:0,z:-104,r:34}`, `BRIDGE {x:0,z0:-33,z1:-79,w:3.4}`, `CEMETERY {x:-33,z:40}`), con un test che li confronta col sorgente di `world.js` (regex), come il test «porte» di `shared/piazza.js`.
- Produces:
  - `CRIPTA = { x: -33, z: 32.3, r: 2.5 }` — davanti alla porta della cripta decorativa di `rovine.js` (`kx = C.x`, porta a `Z0 − 3.2 + 2`, `Z0 = C.z − 7`).
  - `CASETTA = { x, z, r: 2.5 }` — la casetta del parco giochi, entro 3 m da `CRIPTA`.
  - `CHIESA = { x: 30, z: 52 }` (la cappella), `CASA_LUX = { x, z, r }`, `SASSI = { x, z, r }`: la Città dei Sassi su un pendio libero dell'isola grande (la sceglie chi costruisce guardando il terreno nel browser; vincoli nel test).
  - `SIRIKA_PLACES: Array<{ x, z, ic, label }>` per carta e minimappa (Anfiteatro, Parco giochi, Chiesa, Negozietto, Negozio, Chiringuito, Piazza, Molo, Città dei Sassi).
  - `eraOfRoom(room: string) → 'sirika' | 'oggi'` (`'sirika'` e ogni `'sirika:…'` → `'sirika'`).
  - `sirikaRoom(pid: string, finito: boolean) → string` (`'sirika:' + pid` oppure `'sirika'`).
  - `homeRoom(p) → string`: `'sirika'` solo se il Libro V è finito (`p.libro2.ch >= L5_END`) **e** `p.epoca === 'sirika'`; altrimenti `'pub'`.
  - `sirikaWall(x, z) → null | { x, z, msg }`: `null` dove si può stare; fuori, il punto riportato dentro e `msg = 'Più in là, da bambino, non ci andavi.'`.
  - `kidAge(st) → 6 | 9 | 12 | 15`: capitolo del Libro V 0→6, 1→9, 2→12, 3 e 4→15; finito il libro → 15.
  - `kidAppearance(app, age) → app`: copia con `height = app.height × K[age]` (`K = {6: 0.62, 9: 0.72, 12: 0.82, 15: 0.93}`), vestiti normali (`topStyle`/colori scelti fra quelli che `creator.js` già offre; chi costruisce sceglie quali, uno per età), niente barba sotto i 15 anni.
  - `SIRIKA_OK: Set<string>`: gli eventi del server permessi su Sirika — `chat, mv, emote, hello, profile:get, profile:update, players:get, lb:get, collection:get, save:now, title:set, talent:add, talent:reset, equip, friend:request, friend:respond, friend:remove, fish:cast, fish:reel, l2:act, npc:talk, cook:start, cook:done, era:enter, era:leave, era:home, sirika:buy, disconnect`. Tutto il resto è rifiutato.
  - `SIRIKA_NO = 'Su Sirika no: questo si fa sull\'isola di oggi.'`
  - `metOnDock(p) → string[]`: gli id dei personaggi incontrati, in ordine di incontro, senza `'traghettatore'` né `'lux'`, al massimo 16: i `who` dei passi `talk`/`give`/`answer` dei capitoli di `L2_CHAPTERS` già chiusi (`< p.libro2.ch`, esclusi quelli del Libro V), più `'rob'` se `p.rob.ch >= 1`.
  - `finaleOf(ans: any[]) → { bimbo: 0|1, mano: 0|1, parole: 0|1 }` dalle risposte dei capitoli V·2, V·3, V·4 (`ans[L4_END+1]`, `ans[L4_END+2]`, `ans[L4_END+3]`); una risposta mancante vale 0.
  - `SIRIKA_DEDICA = 'A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.'`
  - `nonnaName(st) → 'La signora' | 'Nonna Lux'`: «Nonna Lux» dal passo in cui lei dice il suo nome (capitolo V·5) in poi.

- [ ] **Step 1: Scrivi i test** in `tests/sirika.test.mjs`:

```js
test('stanze ed epoche', () => {
    assert.equal(eraOfRoom('pub'), 'oggi');
    assert.equal(eraOfRoom('priv-abc'), 'oggi');
    assert.equal(eraOfRoom('sirika'), 'sirika');
    assert.equal(eraOfRoom('sirika:p42'), 'sirika');
    assert.equal(sirikaRoom('p42', false), 'sirika:p42');
    assert.equal(sirikaRoom('p42', true), 'sirika');
});
test('al login: a metà libro sempre sull\'isola di oggi', () => {
    assert.equal(homeRoom({ libro2: { ch: L4_END + 2 }, epoca: 'sirika' }), 'pub');
    assert.equal(homeRoom({ libro2: { ch: L5_END }, epoca: 'sirika' }), 'sirika');
    assert.equal(homeRoom({ libro2: { ch: L5_END }, epoca: 'oggi' }), 'pub');
    assert.equal(homeRoom({ libro2: { ch: L5_END } }), 'pub');
});
test('i confini di Sirika', () => {
    for (const [x, z] of [[0, 14], [0, 95], [0, -104], [0, -55], [30, 52], [-33, 40], [SASSI.x, SASSI.z]]) assert.equal(sirikaWall(x, z), null, `${x},${z}`);
    for (const [x, z] of [[128, 24], [-200, 10], [138, -150], [-148, 118]]) {
        const w = sirikaWall(x, z); assert.ok(w, `${x},${z}`); assert.equal(sirikaWall(w.x, w.z), null);
        assert.equal(w.msg, 'Più in là, da bambino, non ci andavi.');
    }
});
test('si cresce a ogni capitolo', () => {
    assert.deepEqual([0, 1, 2, 3, 4].map(i => kidAge({ ch: L4_END + i })), [6, 9, 12, 15, 15]);
    assert.equal(kidAge({ ch: L5_END }), 15);
    const a = { height: 1, beard: 'folta' };
    assert.ok(kidAppearance(a, 6).height < kidAppearance(a, 9).height);
    assert.ok(kidAppearance(a, 12).height < kidAppearance(a, 15).height);
    assert.equal(kidAppearance(a, 9).beard, 'nessuna');
    assert.equal(a.height, 1);   // non tocca l'originale
});
test('Sirika tranquilla: un elenco chiuso', () => {
    for (const ev of ['chat', 'mv', 'l2:act', 'fish:cast', 'era:leave', 'sirika:buy']) assert.ok(SIRIKA_OK.has(ev), ev);
    for (const ev of ['duel:challenge', 'forge:craft', 'gather:pick', 'veglia:start', 'gym:start', 'rob:act', 'phone:answer', 'session:create', 'market:buy', 'story:find']) assert.ok(!SIRIKA_OK.has(ev), ev);
});
test('il finale e le risposte mancanti', () => {
    assert.deepEqual(finaleOf([]), { bimbo: 0, mano: 0, parole: 0 });
    const ans = []; ans[L4_END + 1] = 1; ans[L4_END + 3] = 1;
    assert.deepEqual(finaleOf(ans), { bimbo: 1, mano: 0, parole: 1 });
});
test('sul molo: chi hai incontrato, senza Traghettatore né Lux', () => {
    const p = { libro2: { ch: L4_END }, rob: { ch: 2 } };
    const m = metOnDock(p);
    assert.ok(!m.includes('traghettatore') && !m.includes('lux'));
    assert.ok(m.includes('rob') && m.includes('pippo'));
    assert.ok(m.length <= 16 && new Set(m).size === m.length);
    assert.deepEqual(metOnDock({ libro2: { ch: 0 }, rob: { ch: 0 } }), []);
});
test('la dedica e la cripta', () => {
    assert.equal(SIRIKA_DEDICA, 'A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.');
    assert.ok(Math.hypot(CASETTA.x - CRIPTA.x, CASETTA.z - CRIPTA.z) <= 3);
    // la Città dei Sassi: sull'isola grande, lontana dai luoghi che ci sono già
    for (const [x, z] of [[0, 14], [-21, 10], [21, 10], [17, 36], [-33, 40], [30, 52], [-46, -6], [0, 32], [0, 95]]) assert.ok(Math.hypot(SASSI.x - x, SASSI.z - z) >= 18 + SASSI.r * 0.5);
    assert.ok(Math.hypot(SASSI.x, SASSI.z - 20) <= 62);
});
test('i numeri copiati da world.js sono quelli veri', () => { /* regex su world.js: MAIN, ISLET, BRIDGE, CEMETERY */ });
```

(Il test `nonnaName` va con il Task 2, perché dipende dai passi del Libro V.)

- [ ] **Step 2:** lancia la suite. Atteso: FAIL, `Cannot find module '../public/js/shared/sirika.js'`.
- [ ] **Step 3:** scrivi `public/js/shared/sirika.js` con le firme qui sopra. `L4_END`/`L5_END` e `L2_CHAPTERS` arrivano da `./libro2.js` (`L5_END` lo aggiunge il Task 2: in questo task, nel test, usa `L5_END` importato da `libro2.js` dopo aver aggiunto lì intanto `export const L5_END = L2_CHAPTERS.length;` e cambiato `L4_END` in `L2_CHAPTERS.findIndex(C => C.book === 5)` con ripiego a `length` quando il libro 5 non c'è ancora). `sirikaWall`: dentro se `hypot(MAIN) < MAIN.r + 6` con `−68 < x < 66`, oppure dentro l'isolotto (`ISLET.r + 10`), oppure nel corridoio del ponte; fuori, si riporta il punto lungo il segmento verso `MAIN` finché è dentro.
- [ ] **Step 4:** lancia la suite. Atteso: tutto PASS (99 + i nuovi).
- [ ] **Step 5: Commit** `Libro V: le regole di Sirika (stanze, confini, età, finale)`.

---

### Task 2: i cinque capitoli, i personaggi di Sirika e il pane di lontano lontano

**Files:**
- Modify: `public/js/shared/libro2.js` (capitoli dopo `cena`; `L4_END`, `L5_END`, `bookOf`, `chapterNo`; spot nuovi in `L2_SPOTS`)
- Modify: `public/js/shared/lore.js` (personaggi di Sirika in `NPCS`)
- Modify: `public/js/shared/cucina.js` (`RICETTE.pane_lontano`)
- Modify: `public/js/shared/sirika.js` (`nonnaName`)
- Test: `tests/libro5.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`CRIPTA`, `CASETTA`, `CHIESA`, `CASA_LUX`, `SASSI`).
- Produces:
  - `L4_END = L2_CHAPTERS.findIndex(C => C.book === 5)`, `L5_END = L2_CHAPTERS.length`, `bookOf(ch)` → 5 per `ch >= L4_END`, `chapterNo` conta da `L4_END`.
  - Capitoli con id `'chiesa', 'amico', 'anfiteatro', 'porta_chiusa', 'molo'`, `book: 5`, `lv` 16–20, xp/coins che crescono come nel Libro IV (da 1600/850 a 2000/1050), l'ultimo con `end: 'Fine del Libro V.'` e `title_id: 'sirika'` (titolo nuovo in `catalog.js`, nome «Chi è tornato a casa»).
  - Ogni spot nuovo e ogni personaggio nuovo ha `era: 'sirika'` (gli spot del capitolo 4 sull'isola di oggi hanno `era: 'oggi'` o nessun campo). Spot: `cripta` (oggi, = `CRIPTA`), più quelli di Sirika che servono ai passi; per il capitolo 4 tre spot di oggi: `panca` (nella cappella in rovina), `giocattolo` (fra le tombe del cimitero), `insegna` (al Bazar del Ratto, `17, 36`).
  - Personaggi di Sirika (id): `nonna` (nome mostrato `nonnaName`, stesso `app` di `lux` ma `hair`/vestiti diversi e uno scialle; `look: {}`), `amico` (bambino che cresce come il giocatore: nome e carattere li inventa chi costruisce), `negoziante` (negozio), `bottegaio` (negozietto), `barista` (chiringuito), `maestra` (anfiteatro). Posizioni davanti ai loro edifici (Task 5).
  - `RICETTE.pane_lontano = { name: 'Il pane di lontano lontano', need: { erbe: 1, acqua_nebbia: 1 }, mods: { hp: 0.03 }, desc: … }` — ingredienti che il giocatore ha già dal Libro IV, nessuna raccolta nuova.
- I passi, in ordine (testi scritti da chi costruisce, dalla storia dello spec):
  - **V·1 `chiesa`:** `talk lux` (alla locanda: la ricetta senza nome, «c'è una porta, nel cimitero, che io non apro più») → `find ['cripta']` (entrare su Sirika; il client gira la cutscene) → `talk nonna` (fuori dalla chiesa) → `find` tre spot di Sirika (parco, chiringuito, negozio) → `talk nonna` alla casa nei Sassi (il pane, la pasta da impastare).
  - **V·2 `amico`:** `talk amico` → `find` (la vetrina rotta del negozietto) → `talk bottegaio` → `answer who: 'amico'`, domanda sulla verità, **esattamente 2 risposte** (0 = dici la verità, 1 = lo copri) → `talk nonna`.
  - **V·3 `anfiteatro`:** `talk maestra` → `talk amico` → `answer who: 'maestra'`, 2 risposte (0 = vai in scena, 1 = resti con l'amico) → `talk nonna`.
  - **V·4 `porta_chiusa`:** `talk nonna` (il litigio) → `find ['panca', 'giocattolo', 'insegna']` sull'isola di oggi (si esce dalla casetta, si torna dalla cripta) → `answer who: 'nonna'`, 2 risposte (0 = torni a chiederle scusa, 1 = aspetti che venga lei).
  - **V·5 `molo`:** `talk nonna` (dice il suo nome: Lux) → `cook dish: 'pane_lontano'` (nella casa dei Sassi) → `talk nonna` (i ricordi resteranno per sempre) → `find ['partenza']` (spot al Molo di Sirika: il client gira il finale).

- [ ] **Step 1: Scrivi i test** in `tests/libro5.test.mjs`, sul modello di `tests/libro4.test.mjs`:

```js
const book5 = () => L2_CHAPTERS.slice(L4_END, L5_END);
test('il libro V parte dopo L4_END', () => {
    assert.equal(bookOf(L4_END), 5); assert.equal(chapterNo(L4_END), 0); assert.equal(bookOf(L4_END - 1), 4);
    assert.equal(L5_END, L2_CHAPTERS.length); assert.equal(book5().length, 5);
});
test('livelli, id e libro', () => {
    assert.deepEqual(book5().map(C => C.lv), [16, 17, 18, 19, 20]);
    assert.deepEqual(book5().map(C => C.id), ['chiesa', 'amico', 'anfiteatro', 'porta_chiusa', 'molo']);
    assert.equal(book5()[4].end, 'Fine del Libro V.');
});
test('ogni spot e ogni who esistono', () => { /* come libro4 */ });
test('si entra dalla cripta, si parte dal molo', () => {
    assert.deepEqual(book5()[0].steps[1], { ...book5()[0].steps[1], k: 'find', spots: ['cripta'] });
    const last = book5()[4].steps.at(-1); assert.equal(last.k, 'find'); assert.deepEqual(last.spots, ['partenza']);
});
test('tre scelte a due risposte, nei capitoli 2, 3 e 4', () => {
    const qs = book5().map(C => C.steps.filter(S => S.k === 'answer'));
    assert.deepEqual(qs.map(q => q.length), [0, 1, 1, 1, 0]);
    for (const q of qs.flat()) assert.equal(q.a.length, 2);
});
test('il pane di lontano lontano', () => {
    assert.ok(RICETTE.pane_lontano);
    assert.deepEqual(book5()[4].steps.filter(S => S.k === 'cook').map(S => S.dish), ['pane_lontano']);
});
test('gli spot di Sirika e i suoi personaggi hanno era sirika; quelli del capitolo 4 sono di oggi', () => { /* panca, giocattolo, insegna, cripta senza era 'sirika'; nonna, amico… con era 'sirika' */ });
test('la signora diventa Nonna Lux nel capitolo 5', () => {
    assert.equal(nonnaName({ ch: L4_END + 3, i: 0 }), 'La signora');
    assert.equal(nonnaName({ ch: L4_END + 4, i: 1 }), 'Nonna Lux');
    assert.equal(nonnaName({ ch: L5_END, i: 0 }), 'Nonna Lux');
});
test('i testi non dicono «villaggio turistico» né «Matera»', () => {
    const s = JSON.stringify(book5()) + JSON.stringify(Object.values(NPCS).filter(N => N.era === 'sirika'));
    assert.ok(!/villaggio turistico|matera/i.test(s));
});
```

Aggiorna `tests/libro4.test.mjs`: `assert.equal(L4_END, L2_CHAPTERS.length)` diventa `assert.equal(bookOf(L4_END), 5)`.

- [ ] **Step 2:** suite. Atteso: FAIL (niente capitoli V).
- [ ] **Step 3:** scrivi capitoli, spot, personaggi, ricetta, titolo, `nonnaName`. `nonnaName`: «Nonna Lux» se `st.ch > L4_END + 4`, oppure `st.ch === L4_END + 4 && st.i >= 1`.
- [ ] **Step 4:** suite. Atteso: PASS.
- [ ] **Step 5: Commit** `Libro V: i cinque capitoli, i personaggi di Sirika e il pane di lontano lontano`.

---

### Task 3: il server — stanze di Sirika, l'elenco chiuso, i passi nella loro epoca

**Files:**
- Modify: `server.js` (`on()` a riga ~960; `joinRoom` ~516; login ~1029; `look()` ~344; `l2:act` ~2436; `cook:start` ~1433; `migrate` ~134)
- Test: `tests/sirika-server.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`eraOfRoom`, `sirikaRoom`, `homeRoom`, `SIRIKA_OK`, `SIRIKA_NO`, `CRIPTA`, `CASETTA`, `kidAge`), Task 2 (`L4_END`, `L5_END`, spot e personaggi con `era`).
- Produces (eventi nuovi):
  - `era:enter` → solo vicino a `CRIPTA` (r + 1,5) e solo se `p.libro2.ch >= L4_END`; rifiuta in duello (`'Non durante un duello'`) e in sessione privata (`'Esci prima dalla sessione privata'`); `joinRoom(me, sirikaRoom(p.id, p.libro2.ch >= L5_END))`; risponde `{ ok, first }` con `first = true` la prima volta (`p.libro2.chiesa` non ancora segnato; il server lo segna). Il giocatore riappare davanti alla porta della chiesa (`CHIESA`, sul lato della porta): la prima volta dopo la cutscene, le volte dopo subito.
  - `era:leave` → solo vicino a `CASETTA`; `joinRoom(me, 'pub')`; posizione nuova `CRIPTA`.
  - `era:home({ epoca })` → solo se `p.libro2.ch >= L5_END`; `p.epoca = 'oggi' | 'sirika'`.
  - `sirika:buy({ id })` → solo su Sirika vicino al personaggio che vende; listino `SIRIKA_SHOP` in `shared/sirika.js` (aggiungilo lì: `gelato`, `granita`, tre `maglietta_*`, prezzi 10–60 monete, effetti nessuno; le magliette cambiano il colore dei vestiti da bambino: `p.sirikaTop`).
  - `room:state` porta anche `era: eraOfRoom(room)`.
- Regole:
  - In `on()`: `if (me && eraOfRoom(me.room) === 'sirika' && !SIRIKA_OK.has(ev)) return reply({ ok: false, msg: SIRIKA_NO });`
  - Login: `joinRoom(me, homeRoom(p))` invece di `'pub'`.
  - `look(p)` riceve la stanza: su Sirika restituisce `{ kid: kidAge(p.libro2), top: p.sirikaTop, el }` (niente equipaggiamento); `publicPlayer(S)` e i `player:look` lo usano. Entrando e uscendo da Sirika si manda `player:look` alla stanza nuova.
  - `l2:act`: uno spot o un personaggio con `era` diversa da `eraOfRoom(me.room)` → `fail('Non è qui: è in un altro tempo')`; su Sirika i passi dei capitoli prima di `L4_END` sono rifiutati. `cook` per `pane_lontano`: si cucina su Sirika vicino a `CASA_LUX` (stesso gioco ai fornelli, `cook:start`/`cook:done`; `atLux()` diventa `atStove(dish)`).
  - `migrate`: `p.epoca ||= 'oggi'`.
  - Monete ed esperienza su Sirika: solo `l2Advance` del Libro V e la pesca (già così: gli altri eventi sono fuori da `SIRIKA_OK`).

- [ ] **Step 1: Scrivi i test** in `tests/sirika-server.test.mjs` sul sorgente (`server.js` non si importa senza avviarlo):

```js
const s = fs.readFileSync('server.js', 'utf8');
test('ogni evento su Sirika passa dall\'elenco chiuso', () => {
    const on = s.slice(s.indexOf('const on = (ev, fn)'), s.indexOf('const fail = '));
    assert.match(on, /eraOfRoom\(me\.room\) === 'sirika' && !SIRIKA_OK\.has\(ev\)/);
});
test('al login si entra nella stanza di casa', () => { assert.match(s, /joinRoom\(me, homeRoom\(p\)\)/); assert.ok(!/joinRoom\(me, 'pub'\);\n\s*for \(const fid of p\.friends\)/.test(s)); });
test('la cripta: niente duelli, niente sessioni private', () => {
    const e = s.slice(s.indexOf("on('era:enter'"), s.indexOf("on('era:leave'"));
    assert.match(e, /me\.duelId/); assert.match(e, /me\.room !== 'pub'|sessions\.has\(me\.room\)/); assert.match(e, /CRIPTA/); assert.match(e, /L4_END/);
});
test('su Sirika il look è da bambino', () => { assert.match(s, /kid: kidAge\(/); });
test('passi e personaggi nella loro epoca', () => { const a = s.slice(s.indexOf("on('l2:act'")); assert.match(a, /eraOfRoom\(me\.room\)/); });
test('p.epoca, non p.casa', () => { assert.match(s, /p\.epoca/); assert.ok(!/p\.casa = 'sirika'/.test(s)); });
```

- [ ] **Step 2:** suite. Atteso: FAIL.
- [ ] **Step 3:** implementa gli eventi e le regole qui sopra.
- [ ] **Step 4:** suite PASS; avvia il server in locale e controlla con due schede che chi entra nella cripta sparisce per l'altro (`player:leave`) e che `duel:challenge` su Sirika risponde `SIRIKA_NO`.
- [ ] **Step 5: Commit** `Libro V: il server mette Sirika in una stanza a parte`.

---

### Task 4: il mondo che cambia epoca (senza ancora gli edifici di Sirika)

**Files:**
- Modify: `public/js/shared/hlod.js` (`suppress` diventa un contatore)
- Modify: `public/js/world.js` (raccolta dei pezzi di oggi; collider spegnibili; `setEra`)
- Modify: `public/js/engine/stream.js` (`region(…, { era })`, `setEra`)
- Modify: `public/js/regions/index.js` (regioni di oggi marcate `era: 'oggi'`; regione `'Sirika'` con `era: 'sirika'`)
- Modify: `public/js/main.js` (`room:state` → cambio di epoca con dissolvenza bianca)
- Test: `tests/epoca.test.mjs`, aggiorna `tests/bottega.test.mjs`/`tests/revisione-piazza.test.mjs` se servono

**Interfaces:**
- Consumes: Task 1 (`eraOfRoom`), Task 3 (`room:state.era`).
- Produces:
  - `suppress(objs, on)`: `u.suppressed` diventa un numero; spento finché `> 0`; lo stato di prima si salva al primo `on` e si ridà all'ultimo `off`. `farToggle` usa `u.suppressed > 0`.
  - `world.oggi: { castello, cimitero, cappella, forgia, sartoria, bazar, fuochi }` — ogni voce `{ objs: Object3D[], cols: collider[] }`, raccolta avvolgendo le chiamate esistenti: `this.capture('castello', () => this.buildCastle())` registra i figli aggiunti a `this.scene` e i collider aggiunti a `this.colliders` durante la chiamata (la cappella: solo `buildChapel` dentro `buildRuins`; il bazar: `buildBazar(this)`; `fuochi`: i fuochi fatui del cimitero di `buildWisps` e i nodi di raccolta del cimitero di `buildGather`).
  - I collider hanno `off: true|false`; `collide`, `inside`/`onDeck` e la telecamera ignorano quelli `off` (la telecamera: `cameraBlockers` filtrati da `!m.userData.suppressed`).
  - `world.setEra(era: 'oggi'|'sirika')`: su Sirika `suppress(objs, true)` e `off = true` per tutte le voci di `oggi`; disattiva gli interni delle botteghe (`app.interiors` salta le voci con `id` `forgia`/`sartoria`); torna indietro con `'oggi'`. `world.era` dice l'epoca.
  - `Streamer.region(name, center, radius, load, { near, era })` e `Streamer.setEra(era)`: una regione con `era` diversa da quella corrente si scarica subito e non si carica.
  - `regions/index.js`: Molo HD, Piazza HD, Forgia HD, Sartoria HD, Faro, Secca, Riva di Là, Bosco con `era: 'oggi'` (il Molo HD resta anche su Sirika: `era` assente = entrambe); regione `'Sirika'` centrata sull'isola grande, raggio 90, `era: 'sirika'`, che per ora carica un gruppo vuoto (`regions/sirika.js`, `buildSirika(app, tier) → { group, dispose }`).
  - `main.js`: su `room:state`, se `s.era !== world.era`: dissolvenza al bianco (0,6 s), `stream.setEra`, `world.setEra`, attesa della regione (`stream.ensureAt`) dietro il bianco, poi dissolvenza indietro.
- [ ] **Step 1: Scrivi i test** in `tests/epoca.test.mjs`:

```js
test('due soppressori: il pezzo resta spento finché tutti e due non lo riaccendono', () => {
    const m = mesh();
    suppress([m], true); suppress([m], true);   // la Piazza HD e Sirika
    suppress([m], false);                       // esci da Sirika: la Piazza HD c'è ancora
    assert.equal(m.visible, false);
    suppress([m], false);
    assert.equal(m.visible, true);
});
test('il lontano e il soppresso insieme', () => { /* farToggle con suppressed > 0 non riaccende */ });
test('le regioni di oggi non si caricano su Sirika', () => {
    const i = fs.readFileSync('public/js/regions/index.js', 'utf8');
    for (const n of ['Piazza HD', 'Faro Spento', 'Bosco che Profuma', 'Riva di Là', 'Secca del Relitto']) assert.match(i, new RegExp(`'${n}'[\\s\\S]*?era: 'oggi'`));
    assert.match(i, /'Sirika'[\s\S]*?era: 'sirika'/);
});
test('world.js raccoglie i pezzi di oggi e spegne i collider', () => {
    const w = fs.readFileSync('public/js/world.js', 'utf8');
    for (const k of ['castello', 'cimitero', 'cappella', 'forgia', 'sartoria', 'bazar']) assert.match(w, new RegExp(`capture\\('${k}'`));
    assert.match(w, /if \(c\.off\) continue/);
});
```

- [ ] **Step 2:** suite. Atteso: FAIL.
- [ ] **Step 3:** implementa. Le botteghe: `buildShops` costruisce forgia e sartoria nello stesso ciclo: `capture` per ciascuna dentro `building(…)`.
- [ ] **Step 4:** suite PASS. Nel browser (`?p=…` con un giocatore che ha finito il Libro IV, server con `SPUTNIK_NOTTE` se serve): entra nella cripta → bianco → isola senza castello, cimitero, cappella, botteghe, bazar, e si cammina dove c'erano i muri; esci dalla casetta (provvisoria: lo spot `CASETTA` funziona anche senza modello) → tutto torna, Piazza HD compresa, senza doppioni. Misura il fotogramma del cambio (dietro il bianco va bene uno scatto).
- [ ] **Step 5: Commit** `Libro V: l'isola cambia epoca intorno al giocatore`.

---

### Task 5: gli edifici, la gente e la luce di Sirika

**Files:**
- Create: `public/js/regions/sirika.js` (riempie `buildSirika`)
- Create: `public/js/sirika/anfiteatro.js`, `sirika/parco.js`, `sirika/chiesa.js`, `sirika/negozi.js`, `sirika/sassi.js` — ognuno `build<Nome>(W, group, tier) → { colliders: collider[], interior?: object }`
- Modify: `public/js/shared/cielo.js` (`skyParams(S)` con `S.sirika`), `public/js/sky.js` se serve
- Modify: `public/js/npcs.js` (personaggi con `era`), `public/js/world.js` (`interactables` con `era`; `buildPlaces` con `SIRIKA_PLACES` su Sirika), `public/js/main.js` (muro di nebbia con `sirikaWall`)
- Test: `tests/sirika-mondo.test.mjs`, `tests/sky.test.mjs`

**Interfaces:**
- Consumes: Task 1 (posizioni, `SIRIKA_PLACES`, `sirikaWall`), Task 2 (personaggi con `era`), Task 4 (`world.era`, regione `'Sirika'`).
- Produces:
  - Edifici, nello stile del gioco di oggi, ciascuno con i suoi collider aggiunti con `W.addBox`/`addCirc` e tolti nel `dispose`:
    - **Anfiteatro** sull'isolotto al posto del castello: gradinate a semicerchio verso il palco, che si raggiunge dal ponte.
    - **Parco giochi** al posto del cimitero: altalene, scivolo, sabbiera, e la **casetta** a `CASETTA`, con la porta da cui si esce (interactable `era: 'sirika'`, etichetta «Entra nella casetta», chiama `era:leave`).
    - **Chiesa** intera al posto della cappella, con l'interno arredato per la cutscene (panche, altare, luci calde, finestre colorate).
    - **Negozietto** e **Negozio** al posto di forgia e sartoria (vetrine, insegne, porte chiuse, banchi fuori); **Chiringuito** al posto del bazar (bancone, ombrelloni, sgabelli).
    - **Città dei Sassi** a `SASSI`: case scavate nel pendio a gradoni, scale, terrazze; la **casa di Lux** a `CASA_LUX` con un interno (`app.interiors.add`, `era: 'sirika'`) e il forno.
  - La gente: passanti di Sirika (turisti, bambini, clienti dentro e davanti al negozio, avventori al chiringuito) con il sistema di `npc-walk.js`/`genti.js`, solo su Sirika.
  - `skyParams({ …, sirika: true })`: `violet = 0`, nebbia × 0,35, il resto uguale (ciclo dell'isola).
  - Su Sirika: personaggi e interactables con `era` diversa sono nascosti e non si toccano; carta A3 e minimappa usano `SIRIKA_PLACES`; il giocatore che va oltre `sirikaWall` viene riportato dentro con il messaggio (una volta ogni 5 s).
- [ ] **Step 1: Scrivi i test**:

```js
test('su Sirika il cielo non ha la vena viola e la nebbia è chiara', () => {
    for (const S of [{ day: 0.2, dusk: 1, fog: 1 }, { day: 0, night: 1, fog: 0.5 }]) {
        const a = skyParams(S), b = skyParams({ ...S, sirika: true });
        assert.equal(b.violet, 0); assert.ok(b.fog <= a.fog * 0.35 + 1e-9);
    }
});
test('ogni edificio di Sirika ha il suo modulo e i suoi collider', () => {
    for (const f of ['anfiteatro', 'parco', 'chiesa', 'negozi', 'sassi']) {
        const s = fs.readFileSync(`public/js/sirika/${f}.js`, 'utf8');
        assert.match(s, /addBox|addCirc/);
    }
    assert.match(fs.readFileSync('public/js/sirika/parco.js', 'utf8'), /era:leave/);
});
test('personaggi e oggetti con l\'epoca', () => {
    assert.match(fs.readFileSync('public/js/npcs.js', 'utf8'), /\.era/);
    assert.match(fs.readFileSync('public/js/main.js', 'utf8'), /sirikaWall\(/);
});
```

(I nomi dei campi di `skyParams` sono quelli che restituisce oggi: se la nebbia ha un altro nome, usa quello.)
- [ ] **Step 2:** suite. Atteso: FAIL.
- [ ] **Step 3:** costruisci. Ogni modulo `node --check` pulito.
- [ ] **Step 4:** suite PASS; nel browser, a Splendida e a Telefono, gira Sirika di giorno, al tramonto e di notte: niente pezzi di oggi, niente buchi nei collider, si entra nella casa di Lux, la casetta riporta all'isola di oggi, il muro di nebbia ai colli delle Terre e del Bosco funziona. Ferma i numeri (draw call, ms) e scrivili nel ledger.
- [ ] **Step 5: Commit** `Libro V: gli edifici, la gente e la luce di Sirika`.

---

### Task 6: il personaggio bambino

**Files:**
- Modify: `public/js/character.js` (`Character` con `look.kid`)
- Modify: `public/js/main.js` (il proprio personaggio si ricostruisce entrando, uscendo e a ogni capitolo nuovo)
- Test: `tests/sirika.test.mjs` (aggiungi), `tests/sirika-server.test.mjs` (già: `kid`)

**Interfaces:**
- Consumes: Task 1 (`kidAppearance`, `kidAge`), Task 3 (`look` con `kid`, `top`).
- Produces: `new Character(app, { kid: age, top })` costruisce il bambino con `kidAppearance(app, age)` (e il colore `top` se c'è), senza armi, armature, mantelli né aura; `look.kid` assente → come oggi. `main.js` ricostruisce il proprio `Character` quando `world.era` cambia e quando `kidAge(p.libro2)` cambia.
- [ ] **Step 1:** test: `Character` ignora l'equipaggiamento con `kid` (regex su `character.js`: `look.kid` letto prima di costruire i pezzi dell'equipaggiamento); `kidAppearance(app, 15).height < app.height`.
- [ ] **Step 2:** FAIL. **Step 3:** implementa. **Step 4:** suite PASS; nel browser, altezze a 6, 9, 12 e 15 anni accanto a Lux (0,92): il bambino di 6 arriva circa al suo petto; telecamera e collider seguono l'altezza nuova (`topY`). **Step 5: Commit** `Libro V: su Sirika sei un bambino, e cresci`.

---

### Task 7: la cutscene della chiesa

**Files:**
- Create: `public/js/chiesa-scena.js` (classe `ChiesaScena`, sul modello di `Prologue`: `constructor(app, { replay, onEnd })`, `update(dt)`, `skip()`, `finish()`)
- Modify: `public/js/main.js` (la si apre dopo `era:enter` con `first: true`), `public/js/libro2-ui.js` («Rivedi la chiesa» nel libro, come il prologo)
- Test: `tests/libro5.test.mjs` (aggiungi)

**Interfaces:**
- Consumes: Task 5 (interno della chiesa), Task 6 (bambino a 6 anni), Task 2 (`nonna`).
- Produces: `CHIESA_SUBS: Array<[inizio, fine, chi, battuta]>` in `shared/sirika.js` (testabili senza Three.js); `chiesa-scena.js` li legge.
- Regia (dallo spec): la chiesa piena, luci calde; il giocatore bambino seduto accanto alla signora (inquadrata di spalle, di profilo o in controluce); lei gli sistema il colletto e gli dà una caramella; alla fine si guardano e sorridono; la porta si apre sul sole. 50–70 secondi. Si salta. La signora non dice il suo nome.
- [ ] **Step 1:** test: `CHIESA_SUBS` ordinati, senza sovrapposizioni, ultimo sottotitolo prima della fine, nessuna battuta contiene «Lux»; `main.js` apre la scena solo con `first`.
- [ ] **Step 2:** FAIL. **Step 3:** implementa. **Step 4:** suite PASS; nel browser la scena gira dall'inizio alla fine e salta; finita, il giocatore è davanti alla porta della chiesa su Sirika. **Step 5: Commit** `Libro V: la chiesa com'era`.

---

### Task 8: il finale, la dedica e «Dove vuoi svegliarti?»

**Files:**
- Create: `public/js/partenza.js` (classe `Partenza`, il prologo al contrario: `constructor(app, { replay, finale, met, onEnd })`)
- Modify: `public/js/prologue.js` (esporta `buildBoat`, `makeHull`)
- Modify: `public/js/libro2-ui.js` (scena allo spot `partenza`; dedica; domanda; «Rivedi la partenza»)
- Modify: `public/js/shared/sirika.js` (`PARTENZA_SUBS`, `FINALE_TXT`)
- Test: `tests/sirika.test.mjs` (aggiungi)

**Interfaces:**
- Consumes: Task 1 (`finaleOf`, `metOnDock`, `SIRIKA_DEDICA`), Task 3 (`era:home`), Task 6 (bambino a 6 anni sul molo, il giocatore adulto in barca).
- Produces:
  - `FINALE_TXT = { bimbo: [testo0, testo1], mano: [testo0, testo1], parole: [battuta0, battuta1] }`: cosa fa il bambino sul molo (0 saluta con la mano, 1 corre fino in fondo al molo), cosa hai in mano (scelta V·3: 0 = sei andato in scena → il biglietto dello spettacolo; 1 = sei rimasto con l'amico → il pallone dell'amico), le ultime parole di Lux (0 = sei tornato a chiedere scusa, 1 = hai aspettato: due battute scritte da chi costruisce, entrambe dolci).
  - La scena: il giocatore adulto (aspetto vero, equipaggiamento) sale sulla barca al Molo; il Traghettatore rema verso sud (le curve del prologo al contrario); sul molo Lux e il bambino mano nella mano, accanto i personaggi di `metOnDock(p)` (con i loro `app`/`look`, in fila sul molo, senza Traghettatore); Sirika nella luce, la barca nella nebbia; «Fine del Libro V»; cartoncino nero con `SIRIKA_DEDICA` (come `ROB_DEDICA` in `rob-ui.js`); poi la domanda «Dove vuoi svegliarti?» con due bottoni («Sull'isola col castello», «Su Sirika») → `era:home`; il giocatore si sveglia nella stanza scelta. Dal libro si rivede tutto senza la domanda (e la scelta si cambia lì).
- [ ] **Step 1:** test: `PARTENZA_SUBS` ordinati e senza sovrapposizioni; `FINALE_TXT` ha 2 voci per chiave; `libro2-ui.js` mostra `SIRIKA_DEDICA` e chiama `era:home`.
- [ ] **Step 2:** FAIL. **Step 3:** implementa. **Step 4:** suite PASS; nel browser il finale con tre combinazioni di risposte diverse (0/0/0, 1/1/1, risposte mancanti), con un giocatore che ha fatto Rob e uno che non l'ha fatto; la domanda manda nella stanza giusta; un secondo giocatore che ha finito il libro, in `'sirika'`, si vede quindicenne. **Step 5: Commit** `Libro V: la partenza, la dedica e l'isola di casa`.

---

### Task 9: il libro, le carte e le cose di tutti i giorni

**Files:**
- Modify: `public/js/libro2-ui.js` (`BOOK` col Libro V: «V», «sirikA – Il villaggio nella nebbia», icona; elenco dei capitoli; nome `nonnaName` nei dialoghi; tasti dei passi su Sirika)
- Modify: `public/js/panels.js`/carta A3 e minimappa dove leggono i luoghi
- Modify: `public/js/shared/lore.js` (Lux di oggi: due battute nuove dopo la fine, per esempio «Hai mangiato?»; il client le mostra se `p.libro2.ch >= L5_END`)
- Create/Modify: il pannello del venditore su Sirika (`sirika:buy`, listino `SIRIKA_SHOP`)
- Test: `tests/libro5.test.mjs` (aggiungi)

**Interfaces:**
- Consumes: Task 2, Task 3 (`sirika:buy`, `SIRIKA_SHOP`), Task 5 (`SIRIKA_PLACES`).
- Produces: il Libro V nel libro dei romanzi come i libri II–IV; la carta e la minimappa giuste per epoca; il listino di Sirika.
- [ ] **Step 1:** test: `BOOK[5]` esiste in `libro2-ui.js` con «sirikA – Il villaggio nella nebbia»; `lux.after` (le battute nuove) esiste e contiene «Hai mangiato?»; `SIRIKA_SHOP` ha prezzi tra 10 e 60.
- [ ] **Step 2:** FAIL. **Step 3:** implementa. **Step 4:** suite PASS; nel browser il libro mostra il Libro V, i capitoli e le scelte; la carta su Sirika mostra Anfiteatro, Parco giochi, Città dei Sassi… **Step 5: Commit** `Libro V: il libro, le carte e il chiringuito`.

---

### Task 10: tutto il libro dall'inizio alla fine, anche su telefono

**Files:**
- Create: `docs/libro5-prova.md` (cosa si è provato, numeri, foto)
- Test: nessun file nuovo; la suite intera

- [ ] **Step 1:** un giocatore di prova a fine Libro IV (seed del progetto o profilo locale): gioca i cinque capitoli in ordine, a Splendida, con le tre scelte; poi rifai il capitolo 4 a Telefono (rapporto pixel 0,65, 1040×780).
- [ ] **Step 2:** controlla i cinque punti della Review Focus uno per uno, a mano, e annota l'esito.
- [ ] **Step 3:** misura il cambio di epoca (fotogramma del cambio dietro il bianco; ms a regime su Sirika contro la piazza di oggi) e scrivi i numeri in `docs/libro5-prova.md` con le foto (`docs/libro5-foto/*.jpg`: chiesa, Sirika di giorno, tramonto, notte, il molo del finale).
- [ ] **Step 4:** suite intera PASS.
- [ ] **Step 5: Commit** `Libro V: provato dall'inizio alla fine`.

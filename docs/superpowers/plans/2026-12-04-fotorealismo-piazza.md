# Fotorealismo · la Piazza, la Forgia e la Sartoria — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rifare la Piazza e le due botteghe in cui si entra (Forgia e Sartoria), fuori e dentro, con il metodo misto: oggetti protagonisti da Blender, e nel gioco lastricato con pozzanghere vive, stoffe e finestre a interior mapping. Il lavoro si misura con un confronto prima/dopo.

**Architecture:**
- **Tre regioni caricate a parte**, sopra la geometria di oggi, che resta come ripiego e per Telefono:
  - `Piazza HD`: esterni, arriva all'ingresso nel gioco con una dissolvenza;
  - `Forgia HD` e `Sartoria HD`: interni, arrivano quando ci si avvicina alla porta.
- **Il vecchio** si spegne con `suppress` (`shared/hlod.js`) solo quando il nuovo è pronto.
- **La logica senza Three.js** va in `shared/piazza.js`, così si testa in Node.

**Tech Stack:** Three.js r160 (unpkg, GLTFLoader + DRACOLoader, `alphaHash`), Blender 5.3 da script (`tools/blender/`), texture CC0 Poly Haven, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-04-fotorealismo-piazza-design.md` (si appoggia anche a `docs/superpowers/specs/2026-12-03-fotorealismo-molo-design.md`).

## Global Constraints

- **Comandi.**
  - Test: `ELECTRON_RUN_AS_NODE=1 "/c/Users/Francesco Loiudice/AppData/Local/Programs/Microsoft VS Code/Code.exe" --test tests/*.test.mjs`. I test non possono importare `three`.
  - Blender: `bash tools/blender/run.sh <script.py> <cartella>`.
  - Controllo dei GLB: `node tools/blender/check_glb.mjs` (con lo stesso Code.exe).
- **Non cambia niente di ciò con cui si gioca:**
  - collider (`addBox`/`addCirc`), `cameraBlockers`, punti di interazione (`classifica`, `specchio`, `forgia`, `sartoria`) e posizioni dei PNG (Mastro Brace (-22,5, 9,2), la Sarta Spettrale (22,7, 9,2));
  - geometria delle botteghe: SW 8, SD 7, SH 3,8, ST 0,3, porta 1,7 × 2,55 sul lato +z locale; Forgia (-21, 10) ry +π/2, Sartoria (21, 10) ry −π/2, quota 1,6;
  - piazza `{ x: 0, z: 14, r: 11, h: 1.5 }`, specchio `{ x: 13, z: 2 }`.
- **Telefono:** non scarica niente di nuovo e resta identico a oggi. Ultra usa i file di Splendida (texture 2K, come il Molo).
- **Budget di download a Splendida:** esterno ≤ 6 MB (atlanti delle finestre compresi), i due interni ≤ 6 MB in tutto. Leggera: la metà circa.
- **Resta del gioco** anche con i modelli nuovi: tabelloni della classifica (`lbTex`), insegne su canvas, gemma che gira, fuochi (`fires.make`), luci (`shopLamps`, `lights`, torce), vetro `Reflector` dello specchio con alone e accensione entro 26 m.
- **Texture e download:**
  - si usano solo texture CC0, con la licenza annotata in `public/tex/LICENZA.txt`;
  - **ogni download si chiede a Francesco prima**, con nome, indirizzo e peso.
- **Colori:** naturali con la vena viola (tramonto, notte, nebbia). La luce diretta non si precalcola: si precalcolano solo occlusione, spigoli, sporco e bagnato.
- **File e commit:**
  - i file CRLF restano CRLF;
  - ogni commit finisce con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - **niente push**: il ramo `vita-isola` non si pubblica finché Francesco non lo dice.

## Review Focus

1. **L'interno nuovo arriva mentre il giocatore è già dentro la bottega.** Il cambio deve aspettare che esca: niente stanza che cambia sotto gli occhi e niente vecchio e nuovo insieme. Test in Task 2 (`canSwapInterior`) e Task 9.
2. **Andarsene e tornare.** Quando le regioni si scaricano e si ricaricano, il vecchio torna intero e il nuovo non si duplica, neanche dai blocchi fusi delle celle lontane. Test in Task 8 e Task 9, sul modello di `tests/revisione-molo.test.mjs`.
3. **La telecamera dentro e attorno alle botteghe** quando i muri vecchi sono spenti: deve ancora fermarsi ai muri. `Raycaster` non guarda `visible`, ma va provato nel browser in Task 8.
4. **Neve e pioggia.** Sotto la neve le pozzanghere non luccicano. Dopo la pioggia si asciugano più piano di come si riempiono. Test in Task 2 (`puddleStep`).
5. **Le finestre di notte e di giorno.** Di notte la stanza è accesa, di giorno vale soprattutto il riflesso del vetro. La Forgia tremola, la Sartoria no. Test in Task 2 (`windowGlow`) e screenshot in Task 7.

---

### Task 1: Vedute della piazza e misure "prima"

**Files:**
- Modify: `public/js/shared/vedute.js`, `public/js/vedute.js` (sistema il giocatore dentro la bottega per le vedute interne)
- Create: `docs/superpowers/fotorealismo/piazza/prima/*.jpg`, `docs/superpowers/fotorealismo/piazza/misure.md`
- Test: `tests/vedute.test.mjs`

**Interfaces:**
- Produces: in `VEDUTE`, entries `{ pos, look, inside? }` for:
  - `piazza1`: from the spawn side (about z 30) towards the obelisk, at walking height
  - `piazza2`: the obelisk and its board up close
  - `forgia_fuori`, `sartoria_fuori`: facade, forecourt and door from about 7 m
  - `forgia_dentro`, `sartoria_dentro`: from the door looking in, with `inside: 'forgia' | 'sartoria'`

- [ ] **Step 1:** Add the test `le vedute guardano la piazza`:
  - the 6 new ids exist;
  - the `pos` of the outdoor ones lies within 35 m of (0, 14);
  - the indoor ones have `inside`, and their `pos` falls inside the box of their own shop (local |x| < 3.7, |z| < 3.2).
- [ ] **Step 2:** Run the tests. Expected: FAIL (the ids are missing).
- [ ] **Step 3:** Add the vedute. In `vedute.js`, for one with `inside`, move the player into the room and call `app.interiors.update()`, so the room gets the same treatment as in play.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Take the **before** shots at Splendida, 1600×1200 (the Molo technique: manual loop if the pane is hidden):
  - 6 vedute × time 10, 19.5 and 23 with clear sky, plus 10 with `pioggia`;
  - the exteriors also at Telefono, time 10.
  
  Measure with `__misura()` and write `misure.md` in the Molo format.
- [ ] **Step 6:** Commit: `Vedute della piazza e delle botteghe, misure prima`

### Task 2: La logica senza Three.js (`shared/piazza.js`) e il carico vicino della regione

**Files:**
- Create: `public/js/shared/piazza.js`
- Modify: `public/js/engine/stream.js` (`region(name, center, radius, load, opts)` with `opts.near`)
- Test: `tests/piazza.test.mjs`

**Interfaces:**
- Produces (all from `shared/piazza.js`):
  - `piazzaUrl(tier, part)`: `string | null`, where `part` is `'piazza' | 'forgia' | 'sartoria'`. It is null for telefono and for an unknown tier; otherwise `/models/piazza/<leggera|splendida>/<part>.glb`, and ultra gets splendida.
  - `DOORS`: `{ forgia: { x, z }, sartoria: { x, z } }`, the world position of the centre of each door, computed from `WORLD.SHOPS` and the local (0, SD/2) as in `world.js toWorld`. It must not import `world.js` (which imports `three`): the constants are copied, and a test checks that they match the `world.js` source.
  - `regionAction(state, d, near, large)`: `'load' | 'unload' | null`. Let `lim = near ?? large`: return `'load'` if state is 'off' and d < lim, `'unload'` if state is 'on' and d > lim + (near ? 30 : 60), otherwise null.
  - `puddleStep(level, rain, cover, dt)`: `number` in [0, 1]. Let `target = rain * (1 - cover)`. It fills at 0.02/s and dries at 0.004/s.
  - `canSwapInterior(insideId, shopId)`: boolean, false while the player is inside that very shop.
  - `interiorShown(insideId, shopId, distDoor)`: boolean, true if inside that shop or within 9 m of its door.
  - `windowGlow(torchK, shop, t)`: `number` ≥ 0. It is `0.15 + 0.85 * torchK`; for the forgia it is multiplied by `1 + 0.12 * sin(t * 7.3) * sin(t * 2.1)`.
  - `fadeIn(t, dur = 0.5)`: a smoothstep from 0 to 1.

- [ ] **Step 1:** Write `tests/piazza.test.mjs`:
  - `telefono non scarica`: `piazzaUrl('telefono', 'piazza') === null`; `piazzaUrl('ultra', 'forgia')` ends in `/splendida/forgia.glb`; `piazzaUrl('leggera', 'sartoria')` ends in `/leggera/sartoria.glb`.
  - `porte`: `DOORS.forgia` ≈ (-17.5, 10) and `DOORS.sartoria` ≈ (17.5, 10), within 1e-6. Also check the `world.js` source with a regex for `forgia: { x: -21, z: 10` and `sartoria: { x: 21, z: 10`.
  - `regione vicina`:
    - `regionAction('off', 20, 25, 230) === 'load'`;
    - `regionAction('off', 30, 25, 230) === null`;
    - `regionAction('on', 56, 25, 230) === 'unload'`;
    - `regionAction('on', 50, 25, 230) === null`;
    - `regionAction('off', 200, undefined, 230) === 'load'`.
  - `pozzanghere`:
    - starting from 0 with rain 1, after 10 steps of 1 s the level is 0.2;
    - with rain 1 and cover 1 it stays 0;
    - from 1 with rain 0, after 10 s it is ≥ 0.95;
    - it never leaves [0, 1].
  - `cambio solo da fuori`: `canSwapInterior('forgia', 'forgia') === false`, `canSwapInterior(null, 'forgia') === true`, `canSwapInterior('sartoria', 'forgia') === true`.
  - `interno da fuori`: `interiorShown(null, 'forgia', 20) === false`, `interiorShown(null, 'forgia', 5) === true`, `interiorShown('forgia', 'forgia', 99) === true`.
  - `finestre`:
    - `windowGlow(1, 'sartoria', 0) === 1`, `windowGlow(0, 'sartoria', 0) === 0.15`;
    - the forgia over t in [0, 10] varies by more than 0.05 and stays within 1 ± 0.13 when torchK is 1.
  - `dissolvenza`: `fadeIn(0) === 0`, `fadeIn(0.5) === 1`, `fadeIn(0.25) === 0.5`.
- [ ] **Step 2:** Run the tests. Expected: FAIL (the module is missing).
- [ ] **Step 3:** Implement `shared/piazza.js`. In `stream.js`, `region` stores `opts.near`, and `updateRegions` uses `regionAction`.
- [ ] **Step 4:** Run the tests. Expected: all PASS, and the old ones (70) stay green.
- [ ] **Step 5:** Commit: `Piazza HD: logica di file, porte, pozzanghere, finestre, regioni vicine`

### Task 3: Il lastricato con le pozzanghere (`public/js/lastricato.js`)

Skills: 3d-high-resolution-textures, 3d-harbour-water (the rain rings only).

**Files:**
- Create: `public/js/lastricato.js`, `public/tex/<lastricato>_{diff,nor,rough}.jpg` (**after Francesco's yes**), with a line in `public/tex/LICENZA.txt`

**Interfaces:**
- Consumes: `puddleStep` and `DOORS` (Task 2), `world.terrainAt`, `world.photo(name, rx, ry)`.
- Produces: `makeLastricato(W, tier)` returning `{ mesh, update(dt, S), dispose() }`.
  - **One mesh** covers:
    - the plaza disc (r 11.2);
    - a forecourt of 4 × 3 m in front of each door;
    - a path 2.2 m wide from the plaza to each forecourt.
  - **Height:** every vertex sits at `max(terrainAt + 0.03, P.h + 0.02)` on the disc, and at `terrainAt + 0.03` elsewhere.
  - **Edge:** the border is irregular, with stones that thin out.
  - **The puddle shader** (`onBeforeCompile`):
    - a fixed puddle map (low-frequency fbm in the shader, deepest at the joints and at the centre of the paths);
    - `uLevel` from `puddleStep`: under water the colour darkens by 0.5, roughness goes to 0.06 and the normal flattens;
    - at the edges the wet fades out gradually;
    - rain rings in the normal while it rains, from `S.rain`.
  - **Reflections:** Leggera uses the envMap of the sky only. Splendida and Ultra add a planar mirror at the plaza height, at half resolution, switched on only when `uLevel > 0.05` and the player is within 40 m. If it costs more than 1.5 ms, it falls back to the envMap only and the outcome is ledgered.

- [ ] **Step 1:** Ask Francesco for the paving texture: 1–2 Poly Haven candidates (cobblestone or flagstones in grey-brown stone), each with name, URL and size at 2K. Download only what he approves, into `assets-src/polyhaven/` and the 2K jpg versions into `public/tex/`.
- [ ] **Step 2:** Implement `lastricato.js`.
- [ ] **Step 3:** Check in the browser: mount it from the console at Splendida on top of the old plaza (`(await import('/js/lastricato.js')).makeLastricato(__game.world, 'splendida')`). Look at it in clear weather, at the start of rain, in full rain, and 60 s after the rain. Expected:
  - the puddles grow and dry;
  - the rings show while it rains;
  - the braziers are reflected;
  - there is no gap with the terrain at the edges.
- [ ] **Step 4:** Commit: `Il lastricato della piazza: pietra vera, sagrati, vialetti, pozzanghere che si riempiono e asciugano`

### Task 4: Le stoffe (`public/js/stoffa.js`)

Skill: 3d-cloth-material.

**Files:**
- Create: `public/js/stoffa.js`

**Interfaces:**
- Produces:
  - `clothMaterial(kind, color, tier)` returning `MeshPhysicalMaterial`, with kind `'lino' | 'lana' | 'velluto' | 'cotone' | 'cuoio'`:
    - the weave normal is drawn on a canvas, tiled and with mipmaps;
    - sheen comes from `sheenColor`/`sheenRoughness` per kind;
    - light comes through thin cloth (a back-light term in `onBeforeCompile`, with `uThin` per kind);
    - dye varies with a slow noise.
    
    The textures are cached per kind and shared.
  - `applyCloth(root, tier)`: every mesh whose material is named `stoffa_<kind>_<hex>` gets `clothMaterial(kind, '#hex', tier)` and its old material is freed.
  - `disposeCloth()`.

- [ ] **Step 1:** Implement `stoffa.js`. The existing photo fabrics (`rough_linen`, `cotton_jersey`, `denim_fabric`, `brown_leather` in `public/tex`) can serve as roughness or detail.
- [ ] **Step 2:** Check in the browser on a test drape (a folded plane mounted from the console next to the Sarta). Light it from behind with a lamp: the linen glows, the wool does not; the sheen sits at the edges; the weave stays sharp and steady from 1 m to 6 m.
- [ ] **Step 3:** Commit: `Le stoffe: trama, lucentezza, luce passante`

### Task 5: Gli interni in Blender (`tools/blender/botteghe.py`)

Skills: build-ultra-realistic-game-interiors, 3d-high-poly-models, 3d-metal-material, 3d-wood-material.

**Files:**
- Create: `tools/blender/botteghe.py`, `public/models/piazza/{leggera,splendida}/{forgia,sartoria}.glb` with their `*_masks.webp`, and `public/models/piazza/{leggera,splendida}/{forgia,sartoria}_stanza.webp` (the room atlas for the windows)
- Modify: `tools/blender/common.py` (adds `render_room_atlas`), `tools/blender/README.md`

**Interfaces:**
- Consumes: `common.py` (`pbr_material`, `bake_masks`, `make_lods`, `export_glb`).
- Produces:
  - **Coordinates:** each GLB is in the **local coordinates of the shop** (the origin is the floor centre, +z is the door, y is up), so the region mounts it with the transform of `S.grp`.
  - **Forgia nodes** (each with `_LOD0/1/2`): `focolare` (sooted brick, hood, coal bed at the same place as the old flame (-2.2, 1.12, -2.7)), `incudine`, `mantice`, `tinozza`, `rastrelliera` (empty: the weapons remain `buildWeapon`), `banco`, `pareti_interne`, `soffitto` (beams), `pavimento`.
  - **Sartoria nodes:** `bancone`, `scaffale`, `rotoli`, `manichini`, `stender`, `abiti`, `specchio_sarta`, `pareti_interne`, `soffitto`, `pavimento`.
  - **Cloth** carries materials named `stoffa_<kind>_<hex>` (Task 4).
  - **Positions:** every piece stands where its old counterpart stands in `world.js buildShops`. The ledger lists the coordinates copied from it.
  - **`render_room_atlas(scene, size, path)`:** renders the room from the centre into 5 faces in one image (back, left, right, floor, ceiling; a 3×2 layout, the sixth tile is the mid-depth layer with alpha in A). It uses warm lamp light, not daylight.

- [ ] **Step 1:** Ask Francesco for the textures, with the list (name, URL, 2K size): sooted brick, interior plaster, worn stone slab floor, old wood for counters and beams, forged iron. Reuse what is already in `assets-src/polyhaven/` (`old_planks_02`, `rusty_metal_02`, `wood_planks_grey`).
- [ ] **Step 2:** Write `botteghe.py` and `render_room_atlas`.
- [ ] **Step 3:** Run it, then check with `check_glb.mjs`: Draco and WebP are present, uv1 is present, the nodes are named as above. Size: both interiors ≤ 6 MB at Splendida, ≤ 3 MB at Leggera.
- [ ] **Step 4:** Make a Blender render of each room from the door, as a quick check, and look at the atlas.
- [ ] **Step 5:** Commit: `Gli interni della Forgia e della Sartoria in Blender, con l'atlante della stanza per le finestre`

### Task 6: Gli esterni in Blender (`tools/blender/piazza.py`)

Skills: 3d-modular-buildings, 3d-high-poly-models, 3d-metal-material.

**Files:**
- Create: `tools/blender/piazza.py`, `public/models/piazza/{leggera,splendida}/piazza.glb` with its `*_masks.webp`

**Interfaces:**
- Consumes: `common.py`; the atlases from Task 5 (only to check their size against the budget).
- Produces nodes in **world coordinates** (except where noted), each with `_LOD0/1/2`:
  - `muretti`: dry-stone walls with copings, on the same 14 segments and gaps as `buildPlaza` (same `hash(i, 3)` heights);
  - `obelisco`: stepped base, carved shaft, inscriptions, frames for the two boards. The boards are empty planes named `tabellone_1` and `tabellone_2`, which the region dresses with `lbTex`. There is an anchor `gemma` at y 6.4;
  - `bracieri`: four, at ±6, with an empty `fuoco` node where the old torch goes;
  - `cornice_specchio`: brass, local to the mirror (`rotation.y = -2.2`), leaving the glass at (0, 1.55, 0.012) free;
  - `forgia_guscio`, `sartoria_guscio`: local to the shop:
    - stone and plaster walls with squared corner stones and a damp plinth;
    - the roof, with ridge and eaves (`matRoof` gets snow from the region with `addSnowCover`);
    - a sooted chimney (Forgia), door, frames;
    - window planes named `finestra_<n>` at the old positions (±2.6, 1.9), with UVs 0..1, which the region dresses with interior mapping;
    - an anchor `insegna` for the canvas sign.

- [ ] **Step 1:** Ask Francesco for the remaining textures: dry stone for the walls, exterior plaster, roof tiles or slates (`roof_slates_02` is already in `public/tex`), brass.
- [ ] **Step 2:** Write `piazza.py`, run it, and check with `check_glb.mjs`. Size ≤ 6 MB at Splendida together with the two atlases, ≤ 3 MB at Leggera.
- [ ] **Step 3:** Make a Blender render from `piazza1`, as a quick check.
- [ ] **Step 4:** Commit: `La piazza e i gusci delle botteghe in Blender`

### Task 7: Le finestre con l'interior mapping (`public/js/finestre.js`)

**Files:**
- Create: `public/js/finestre.js`

**Interfaces:**
- Consumes: `windowGlow` (Task 2), the atlas `<shop>_stanza.webp` (Task 5).
- Produces:
  - `interiorWindowMaterial(atlas, { roomSize: [8, 3.8, 7], winPos, shop })` returning a `ShaderMaterial`:
    - in tangent space, the shader intersects the view ray with the room box (back, side walls, floor, ceiling) and samples the atlas tile;
    - the mid-depth layer sits at 45% of the depth, with alpha;
    - Fresnel reflection of the sky (`scene.environment`) and of the lead cames;
    - scene fog.
  - `update(mat, torchK, t)`: sets `uGlow` from `windowGlow`.

- [ ] **Step 1:** Implement `finestre.js`.
- [ ] **Step 2:** Check in the browser: mount it on the old windows of the Forgia from the console. Expected:
  - moving sideways, the room shifts in perspective;
  - the corners of the box are not stretched;
  - at time 23 it is lit and flickers;
  - at time 12 the reflection dominates.

  Take one screenshot per time.
- [ ] **Step 3:** Commit: `Finestre delle botteghe: la stanza dietro il vetro con l'interior mapping`

### Task 8: La regione Piazza HD (`regions/piazza.js`)

**Files:**
- Create: `public/js/regions/piazza.js`
- Modify:
  - `public/js/regions/index.js`: registers the region if `QUALITY[tier].moloHD`; centre (0, 12), radius 30;
  - `public/js/world.js`: `buildPlaza` and `buildShops` expose the old parts as `this.piazzaOld = { lastricato, muretti, obelisco, bracieri, cornice, gusci: { forgia, sartoria }, finestre: { forgia, sartoria } }`. The boards, gem, fires, lights, glass and halo stay out of it.
- Test: `tests/piazza-hd.test.mjs`

**Interfaces:**
- Consumes: `piazzaUrl`, `fadeIn` (Task 2); `makeLastricato` (Task 3); `interiorWindowMaterial` (Task 7); `suppress` / `app.stream.suppress`; `texturesOf`; the GLB from Task 6.
- Produces: `buildPiazza(app, tier)` returning `Promise<{ group, dispose }>`.
  - **Assembly:**
    - LOD and masks as in `molo.js`. Refactor `useMasks` into a shared `regions/maschere.js` used by both, with stone instead of algae (A = 1);
    - the boards dressed with `W.lbTex`, the signs with the old canvases, the gem moved to the `gemma` anchor;
    - the fires of the braziers stay the old ones;
    - the windows get `interiorWindowMaterial`;
    - the roofs get `addSnowCover`.
  - **Arrival:** the new group comes in with `alphaHash` and `opacity = fadeIn(t)` over 0.5 s. At the end it switches `alphaHash` off and calls `suppress` on the old parts (`piazzaOld` without boards, gem, fires and lights).
  - **`dispose`:** restores the old parts, removes the paving, and frees geometries, materials and textures.

- [ ] **Step 1:** Write `tests/piazza-hd.test.mjs`:
  - `il vecchio torna intero dopo scarico e ricarico`: with `suppress` and `farToggle` on fake meshes, the sequence load → far → near → unload → load → unload leaves every piece visible, and the pieces hidden by the game stay hidden;
  - a regex check that `regions/piazza.js` uses `app.stream.suppress(` and `texturesOf(`, and does not put `lbTex`, `gem` or `fires` in the list of pieces to switch off;
  - `regions/index.js` registers `'Piazza HD'` only inside `moloHD`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the region and the exposure in `world.js`.
- [ ] **Step 4:** Run the tests. Expected: PASS, and the whole suite is green.
- [ ] **Step 5:** Check in the browser at Splendida:
  - **On entering the game:** the old plaza, then the dissolve of the new one, with no blink and no doubles.
  - **The leaderboard:** it updates on the new boards.
  - **The camera:** it still stops against the walls of the shops outside (Review Focus 3).
  - **Walking and interacting:** you can walk the whole plaza and the forecourts; `classifica` and `specchio` respond, and so do the doors.
  - **At Telefono:** the network shows no requests under `/models/piazza/`.
  - **Moving away beyond the radius and coming back:** no doubles (Review Focus 2).
- [ ] **Step 6:** Commit: `La Piazza in alta definizione: arriva con una dissolvenza, il vecchio resta come ripiego`

### Task 9: Gli interni HD (`regions/bottega.js`)

**Files:**
- Create: `public/js/regions/bottega.js`
- Modify:
  - `public/js/regions/index.js`: registers `Forgia HD` and `Sartoria HD` with `near: 25` from the doors (`DOORS`), radius 0;
  - `public/js/world.js`: `buildShops` exposes `this.shopOld[id]`, the old furniture of each shop (everything in `grp` except walls, ceiling, beams, roof, door, sign, windows, lamp and the forge fire).
- Test: `tests/bottega.test.mjs`

**Interfaces:**
- Consumes: `piazzaUrl`, `canSwapInterior`, `interiorShown` (Task 2); `applyCloth` (Task 4); `regions/maschere.js` (Task 8); the GLBs from Task 5.
- Produces: `buildBottega(app, tier, id)` returning `Promise<{ group, dispose }>`.
  - **Placement:** the group copies the position and rotation of `S.grp`.
  - **Visible inside:** it is added to the `groups` of the shop's interior (`app.interiors.list.find(I => I.groups.includes(S.grp))`) and removed on dispose.
  - **The swap** (suppress the old furniture, show the new) happens only when `canSwapInterior(app.interior?.id, id)` is true. Until then the old one stays.
  - **Each frame:** `group.visible = interiorShown(...)`.
  - **The forge fire and hearth light stay the old ones;** the new hearth puts the coal bed under them.

- [ ] **Step 1:** Write `tests/bottega.test.mjs`:
  - `arriva mentre sei dentro`: with fake objects, a call while `insideId === id` switches nothing off; after going out, it does;
  - `regions/index.js` registers both with `near` and only inside `moloHD`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Ledger how `app.interior` names the shop: today `I.name` is 'La Forgia di Vulcano'. Add an `id` to the entries created in `main.js:353` (`id: S.id`), and use it.
- [ ] **Step 4:** Run the tests. Expected: PASS, and the suite is green.
- [ ] **Step 5:** Check in the browser:
  - **Getting in:** going towards the Forgia, the GLB downloads before the door; going in, the new room is there; going out and in again, all is fine.
  - **Slow network:** you go in before it arrives and find the old room; it swaps only after you come out (Review Focus 1).
  - **The people inside:** Mastro Brace and the Sarta are inside the rooms, and `forgia` and `sartoria` open their shops.
  - **From outside:** with the player 20 m from the door, `group.visible === false`.
  - **The cloth:** it has the material from Task 4.
- [ ] **Step 6:** Commit: `Gli interni della Forgia e della Sartoria in alta definizione`

### Task 10: Confronto finale

**Files:**
- Create: `docs/superpowers/fotorealismo/piazza/dopo/*.jpg`, `docs/superpowers/fotorealismo/piazza/confronto.html`
- Modify: `docs/superpowers/fotorealismo/piazza/misure.md` (adds the "Dopo" section)

- [ ] **Step 1:** Take the **after** shots with the same grid as Task 1, plus the puddle sequence from `piazza1`: clear, 20 s of rain, full rain, 90 s after. Measure at Splendida, Leggera and Telefono, in the plaza and inside each shop, and record the MB downloaded per tier.
- [ ] **Step 2:** Build `confronto.html` with the before/after slider, using the same scheme as the Molo page. Publish it as an artifact and send it to Francesco along with 4 key shots.
- [ ] **Step 3:** Commit: `La Piazza fotorealistica: confronto prima/dopo e misure`

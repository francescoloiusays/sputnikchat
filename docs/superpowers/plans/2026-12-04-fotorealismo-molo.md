# Fotorealismo · il Molo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sistemi globali fotorealistici (qualità a quattro livelli, cielo, luce, acqua) per tutta l'isola, e il Molo rifatto con modelli e materiali veri, misurato prima/dopo.

**Architecture:**
- **Codice Three.js:** cielo, luce, acqua e nebbia, che dipendono dall'ora e dal meteo e quindi non si possono precalcolare.
- **Blender 5.3 senza finestra, da script:** costruisce i modelli del Molo, precalcola occlusione e maschere di sporco e bagnato, ed esporta GLB (Draco + WebP) in tre dettagli.
- **Regione `molo` caricata a parte:** prende il posto del pontile di oggi, che resta come ripiego per il livello Telefono.

**Tech Stack:** Three.js r160 (unpkg, GLTFLoader + DRACOLoader), Blender 5.3 (`--background --python`), texture CC0 (Poly Haven, ambientCG), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-03-fotorealismo-molo-design.md`

## Global Constraints

- `CODE="/c/Users/Francesco Loiudice/AppData/Local/Programs/Microsoft VS Code/Code.exe"`, test: `ELECTRON_RUN_AS_NODE=1 "$CODE" --test tests/*.test.mjs`. `BLENDER="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"` (verify the exact folder at Task 6).
- Colori: **naturali con una vena viola** (tramonto, notte e nebbia). Atmosfera: **nebbiosa**, luce diffusa, umido, lanterne calde. Niente sole dorato da cartolina come registro principale.
- La luce diretta **non** si precalcola: solo occlusione, curvatura, sporco, bagnato, alghe.
- Solo asset **CC0**, con licenza annotata in `public/tex/LICENZA.txt`. **Ogni download si chiede a Francesco prima** (nome file, sorgente, peso) — regola di sicurezza della sessione.
- Compressione: **Draco + texture WebP** dentro i GLB (l'esportatore di Blender lo fa da solo). Niente KTX2/Meshopt: sul PC non ci sono `toktx` né Node.
- Budget: Telefono ≥ 30 fps (telefono di fascia media), Splendida ≥ 60 fps (scheda di fascia media). Download del Molo ≤ 4 MB per Telefono, ≤ 25 MB per Splendida, il resto solo per Ultra.
- Personaggi, gameplay, server e storia non si toccano.
- Ogni file CRLF resta CRLF. Commit con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push su main solo con il sì di Francesco.
- Per le prove esistono già `?ora=13` e `?meteo=pioggia` nell'indirizzo (`sky.js`). Il profilo di prova si apre con `?p=7`.

## Review Focus

1. **Impostazione salvata "alta" o "bassa"** dei giocatori di oggi: deve diventare Splendida o Telefono, senza perdere altre impostazioni. Test in Task 1.
2. **Telefono che carica il Molo HD per errore**: a livello Telefono la regione HD non deve scaricarsi affatto. Test in Task 8.
3. **Il Molo HD non ancora scaricato (rete lenta)**: resta il pontile di oggi, si può camminare e pescare. Test in Task 8.
4. **Notte, pioggia e nebbia fitta**: il realismo deve reggere anche lì (niente acqua che brilla di notte, niente cielo nero piatto). Screenshot in Task 9.
5. **Collisioni del pontile HD**: stessa quota e stesso bordo di oggi (`addBox` deck 2,6 × 14,5 a y 0,70), niente cadute in acqua. Test in Task 8.

---

### Task 1: Quattro livelli di qualità (`shared/quality.js`)

**Files:**
- Create: `public/js/shared/quality.js`
- Modify: `public/js/main.js:128-130` and `:435-460` (renderer, bloom, GTAO), `public/js/panels.js:1497` (Opzioni), `public/js/world.js:306`, `public/js/engine/stream.js` (wherever `quality` is read)
- Test: `tests/quality.test.mjs`

**Interfaces:**
- Produces:
  - `QUALITY = { telefono, leggera, splendida, ultra }`. Each tier is `{ name, pixelRatio, antialias, shadows, shadowSize, bloom, gtao, texRes, water: 'base'|'riflessi'|'pieno', rays, volumeFog, moloHD }` with:
    - **telefono:** pixelRatio 1, no antialias, no shadows, no bloom, no gtao, texRes 512, water 'base', moloHD false
    - **leggera:** pixelRatio 1, antialias, shadows 1024, bloom, no gtao, texRes 1024, water 'base', moloHD true
    - **splendida:** pixelRatio 1.5, antialias, shadows 2048, bloom, gtao, texRes 2048, water 'riflessi', rays, moloHD true
    - **ultra:** pixelRatio 2, antialias, shadows 4096, bloom, gtao, texRes 4096, water 'pieno', rays, volumeFog, moloHD true
  - `QUALITY_IDS = ['telefono', 'leggera', 'splendida', 'ultra']`
  - `qualityOf(saved, isMobile) → id`: `'alta'` → `'splendida'`, `'bassa'` → `'telefono'`, a valid id stays, otherwise `isMobile ? 'telefono' : 'splendida'`
  - `isHigh(id) → boolean`: true for splendida and ultra. Replaces every `quality === 'alta'` in the code.

- [ ] **Step 1:** Write `tests/quality.test.mjs`:
  - `vecchie impostazioni`: `qualityOf('alta', false) === 'splendida'`, `qualityOf('bassa', false) === 'telefono'`
  - `predefinito`: `qualityOf(undefined, true) === 'telefono'`, `qualityOf(undefined, false) === 'splendida'`, `qualityOf('boh', false) === 'splendida'`
  - `budget crescenti`: `QUALITY_IDS.map(k => QUALITY[k].texRes)` is strictly increasing
  - `il telefono non scarica il Molo HD`: `QUALITY.telefono.moloHD === false`
- [ ] **Step 2:** Run: FAIL (module missing).
- [ ] **Step 3:** Implement `quality.js`. In `main.js`, `this.quality = qualityOf(this.local.settings.quality, IS_MOBILE)` and `const Q = QUALITY[this.quality]` drives renderer and effects. Every `=== 'alta'` becomes `isHigh(...)`. Opzioni shows four chips: Telefono «più fluida», Leggera «PC semplici», Splendida «ombre e riflessi», Ultra «il massimo».
- [ ] **Step 4:** Run tests: PASS. In the browser, switch all four tiers from Opzioni: no console errors, the setting survives a reload.
- [ ] **Step 5: Commit** `Qualità a quattro livelli: Telefono, Leggera, Splendida, Ultra`

### Task 2: Vedute fisse e misure (prima)

**Files:**
- Create: `public/js/vedute.js`, `docs/superpowers/fotorealismo/molo/` (images + `misure.md`)
- Modify: `public/js/main.js` (reads `?vista=`)
- Test: `tests/vedute.test.mjs`

**Interfaces:**
- Produces:
  - `VEDUTE`: `{ molo1, molo2, molo3 }` with `{ x, y, z, yaw, pitch, dist }`. molo1 = from the foot of the path towards the tip, player height; molo2 = from the water beside the pier, low; molo3 = from the tip towards the island.
  - `vistaFromUrl(search) → id | null`
  - `measureFrame(app, n = 15) → { ms, calls, triangles }`: synchronous renders with `readPixels`, the method used for Libro IV.

- [ ] **Step 1:** Test `vistaFromUrl('?vista=molo2') === 'molo2'`, `vistaFromUrl('?vista=x') === null`; each veduta has z between 78 and 104.
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement. With `?vista=` the game puts player and camera at the veduta, hides the HUD, and exposes `window.__misura()`.
- [ ] **Step 4:** Take the **before** shots: 3 vedute × (`ora=10`, `ora=19.5`, `ora=23`, `ora=10&meteo=pioggia`) × tiers Telefono and Splendida, saved as `prima/<vista>-<ora>-<meteo>-<livello>.jpg`. Write `misure.md` with ms per frame, calls and triangles for each.
- [ ] **Step 5: Commit** `Vedute fisse del Molo e misure di partenza`

### Task 3: Il cielo (`sky.js`, skill 3d-sky-background)

**Files:**
- Modify: `public/js/sky.js` (`makeSky` and `applySky`; `Environment` keeps its `state`)
- Test: `tests/sky.test.mjs`

**Interfaces:**
- Consumes: `Environment.state` (`sunDir`, `day`, `cloud`, `fogD`, `rain`, `hour`).
- Produces:
  - `skyParams(S) → { turbidity, rayleigh, mie, mieG, haze: Color, violet: number }`.
  - `violet` is the purple share: **0** at full day and clear sky, **≥ 0.35** at sunset (hour 18–20), at night, and with fog (`fogD` above its daytime value). Rain greys the sky.
  - `makeSky()` keeps the same name and use in `main.js:449`, and becomes an analytic atmosphere (Preetham/Hosek-style shader as in the skill) plus a horizon haze matching the fog colour, stars and moon at night, and clouds from `cloud`.

- [ ] **Step 1:** Tests on `skyParams`:
  - day `{ day: 1, cloud: 0, hour: 12 }` → `violet === 0`
  - sunset `hour: 19` → `violet ≥ 0.35`
  - night `day: 0` → `violet ≥ 0.35`
  - rain `rain: 1` → `turbidity` above that of a clear day
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement. Fog colour (`scene.fog`) and horizon colour must be the same tone: the skyline must not show a seam.
- [ ] **Step 4:** Tests PASS. Screenshots of the 3 vedute at day, sunset, night and rain, with the "before" next to them. Check: purple vein only at sunset, night and fog; no visible seam at the horizon; stars only at night.
- [ ] **Step 5: Commit** `Cielo vero: atmosfera fisica, foschia all'orizzonte, vena viola al tramonto, di notte e nella nebbia`

### Task 4: Luce e resa (`main.js`, `realism.js`, skill 3d-sky-rays)

**Files:**
- Modify: `public/js/main.js:435-470`, `:1617-1640` (sky, light and exposure application); `public/js/realism.js` (SkyProbe fed by the new sky)
- Create: `public/js/raggi.js` (sun rays through the fog, Splendida and Ultra)

**Interfaces:**
- Consumes: `QUALITY[tier]` (Task 1), `skyParams` (Task 3).
- Produces: `new Raggi(app)` with `update(S, camera)`. Active only if `QUALITY[tier].rays`.

- [ ] **Step 1:** Tone mapping `THREE.AgXToneMapping` (falls back to ACES if missing in r160), exposure calibrated on the 4 vedute. Bloom only on real lights (higher threshold), no general haze.
- [ ] **Step 2:** SkyProbe renders the **new** sky into the environment (PMREM) at each hour change and weather change.
- [ ] **Step 3:** Fog becomes **height fog**: denser on the water, thinner up on the castle. Use a shader chunk on `fog_fragment` shared by all materials, with density from `S.fogD`.
- [ ] **Step 4:** Sun and moon rays (`raggi.js`, skill 3d-sky-rays): screen-space occlusion from the sun or moon direction, strong only with fog or haze.
- [ ] **Step 5:** Screenshots of the 4 vedute and measures. Splendida must not cost more than **+3 ms** per frame versus the "before". **Commit** `Luce vera: AgX, nebbia d'altezza, luce del cielo dal cielo nuovo, raggi nella nebbia`

### Task 5: L'acqua della laguna (`acqua.js`, skills 3d-harbour-water / 3d-ultra-realistic-water)

**Files:**
- Create: `public/js/acqua.js`, `public/js/shared/onde.js`
- Modify: `public/js/world.js:219` (`makeWaterMaterial` stays as the 'base' level) and `:607` (`buildWater` picks the water by tier)
- Test: `tests/onde.test.mjs`

**Interfaces:**
- Produces:
  - `shared/onde.js`:
    - `WAVES`: the list of Gerstner waves (direction, length, height, speed). Calm lagoon: maximum height ≤ 0.12 m.
    - `waveHeight(x, z, t) → number`, `waveNormal(x, z, t) → [nx, ny, nz]`: the same numbers as the shader. Boats and buoys use them.
  - `acqua.js`: `makeLagoon(app, tier) → { mesh, update(dt, S, camera), dispose() }`.
    - 'riflessi': planar reflection at half resolution (pier, boats, lanterns), Fresnel, refraction of the shallows, foam on the shore and around the posts, rain rings when `S.rain > 0`.
    - 'pieno': adds reflection at full resolution, more waves and caustics on the shallow bottom.

- [ ] **Step 1:** Tests on `onde.js`: `|waveHeight| ≤ 0.12` over a 200×200 grid at 5 times; `waveNormal` normalised (length 1 ± 1e-6); `waveHeight` continuous (two points 1 cm apart differ by < 0.01).
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement. Colours: grey-green by day, deep blue-violet at night, mist reflection. The water reads `heightTex` to know where the bottom is shallow (foam and transparency).
- [ ] **Step 4:** Tests PASS. Screenshots of the 4 vedute: the pier's reflection is visible and wavy, at night the water does not glow, in the rain rings show up. Measures within budget.
- [ ] **Step 5: Commit** `Acqua vera nella laguna: onde, riflessi, schiuma, pioggia`

### Task 6: La pipeline Blender da script (`tools/blender/`)

**Files:**
- Create: `tools/blender/common.py` (scene, PBR materials from scanned textures, occlusion and mask bake, LOD, GLB export), `tools/blender/run.sh`, `tools/blender/README.md`
- Create: `assets-src/tex/` (downloaded CC0 textures, **after Francesco says yes**)

**Interfaces:**
- Produces:
  - `run.sh <script.py> <output_dir>`: runs `"$BLENDER" --background --factory-startup --python <script.py> -- <output_dir>`.
  - In `common.py`:
    - `pbr_material(name, tex_dir, res)`
    - `bake_masks(obj, res)`: occlusion, curvature, dirt in the cavities, wet line, baked into one RGBA texture (R=AO, G=curvature, B=wet, A=algae)
    - `make_lods(obj, ratios=(1, 0.45, 0.15))`
    - `export_glb(objs, path, tex_res, draco=True, image_format='WEBP')`

- [ ] **Step 1:** Ask Francesco to approve the download list: Poly Haven textures for wet wood planks, posts with barnacles, wet sand, shore rocks with algae, rusty iron, rope, fishing net, plus one foggy HDRI for reference. For each, give name, URL and size.
- [ ] **Step 2:** Smoke test: `run.sh tools/blender/prova_cubo.py out/` produces a GLB of a cube with one material and its three LODs. Check with a short node script that parses the GLB header: 3 meshes, Draco extension present, WebP image present.
- [ ] **Step 3:** **Commit** `Pipeline Blender da script: materiali scansionati, maschere precalcolate, dettagli, GLB Draco+WebP`

### Task 7: I modelli del Molo (`tools/blender/molo.py`)

**Files:**
- Create: `tools/blender/molo.py`, `public/models/molo/{telefono,leggera,splendida,ultra}/molo.glb` (the Telefono folder only if it turns out to be needed)

**Interfaces:**
- Consumes: `common.py` (Task 6).
- Produces: `molo.glb` per tier with named nodes:
  - `pontile`: real planks with gaps, beams, nails
  - `pali`: 10 posts, matching the positions of `world.js:1296` (z every 3.5 from 86 to 100, x ±1.3), with algae and a waterline
  - `barca_traghettatore`: moored at `(2.6, ~, 97)`, as the boat at `world.js:1307`
  - `oggetti`: bucket, crate, rods, ropes, iron bollards, net, lantern on a pole at the tip
  - `riva`: wet sand, stones with algae, flotsam between z 80 and 86, |x| < 8
  - `barca_rovesciata`: the Retaia's upturned boat at `BARCA` (`shared/mare.js`: x -13, z 89, ry 1.25). The region hides the old one built in `bancarelle.js` (`buildBarca`) and leaves the Retaia NPC where she is

- [ ] **Step 1:** Write `molo.py` (geometry from code with bevels and per-plank variation, materials from Task 6, baked masks), with coordinates in the game's metres (y up, the world.js axes).
- [ ] **Step 2:** Run it and check size per tier: Splendida ≤ 25 MB in total, Leggera ≤ 10 MB.
- [ ] **Step 3:** Blender render from the molo1 veduta, as a quick check before the game.
- [ ] **Step 4: Commit** `Il Molo in Blender: pontile, pali, barca, oggetti, riva`

### Task 8: La regione Molo HD (`regions/molo.js`)

**Files:**
- Create: `public/js/regions/molo.js`
- Modify: `public/js/regions/index.js` (registers the region only if `QUALITY[tier].moloHD`), `public/js/world.js:1291-1321` (`buildDock` keeps the base pier and exposes `this.dockBase` to hide it)
- Test: `tests/molo.test.mjs`

**Interfaces:**
- Consumes: `QUALITY` (Task 1), `waveHeight` (Task 5), the GLBs (Task 7).
- Produces:
  - `buildMolo(app, tier) → Promise<{ group, update, dispose }>`
  - `moloUrl(tier) → string | null` (null for telefono)
  - `MOLO_DECK = { x: 0, z0: 86, z1: 100, w: 2.6, y: 0.70 }` in `shared/molo.js`, shared by `world.js` and the region

- [ ] **Step 1:** Tests:
  - `moloUrl('telefono') === null`; `moloUrl('splendida')` ends in `/splendida/molo.glb`
  - `MOLO_DECK` matches the collider of `world.js` (w 2.6, z0 86, z1 100, deck y 0.70)
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement:
  - GLTFLoader + DRACOLoader (decoder from unpkg r160 `examples/jsm/libs/draco/`)
  - when loaded: hide `world.dockBase`; on dispose show it again
  - the boat floats with `waveHeight`
  - colliders unchanged (they stay those of `world.js`)
- [ ] **Step 4:** Tests PASS. In the browser:
  - **Telefono:** no `molo.glb` request in the network tab (Review Focus 2)
  - **Splendida with the network slowed:** before loading you walk and fish on the old pier (Review Focus 3)
  - **After loading:** walk the whole pier and get to fishing without falling into the water (Review Focus 5)
- [ ] **Step 5: Commit** `Il Molo in alta definizione: regione caricata a parte, il pontile vecchio resta come ripiego`

### Task 9: Nebbia, lanterne, bagnato · confronto finale

**Files:**
- Modify: `public/js/regions/molo.js` (low banks of mist on the water, lantern light, wet when it rains), `public/js/world.js` (the old mist sprites become sheets in Splendida and above)
- Create: `docs/superpowers/fotorealismo/molo/dopo/*.jpg`, `docs/superpowers/fotorealismo/molo/confronto.html` (before/after page)

- [ ] **Step 1:**
  - Low mist: banks of soft volume on the water, slow, thicker at night and with fog; volumetric only in Ultra (`QUALITY.ultra.volumeFog`), translucent sheets elsewhere.
  - Lanterns: warm light with a reflection on the wet wood and the water.
  - Rain: the wood darkens and turns glossy (the `B` mask, "wet", from Task 6).
- [ ] **Step 2:** Take the **after** shots with the same grid as Task 2. Measure, and update `misure.md` with the after column.
- [ ] **Step 3:** Build `confronto.html` with a slider between before and after for each shot. Publish it as an artifact and send it to Francesco along with 4 key shots (SendUserFile).
- [ ] **Step 4: Commit** `Il Molo fotorealistico: nebbia, lanterne, pioggia, confronto prima/dopo`

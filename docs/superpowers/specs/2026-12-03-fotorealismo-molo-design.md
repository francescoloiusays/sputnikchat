# Fotorealismo · zona di prova: il Molo — progetto

*SputnikChat · L'Isola Fantasma · 3 dicembre 2026*

## Perché

Francesco ha visto sul profilo X di Three.js giochi davvero fotorealistici e vuole portare l'isola a quel livello: "deve diventare tutto realistico", spingendosi oltre l'artefatto "Valle Esplorabile". Si procede **un pezzo alla volta**: prima una zona di prova portata al massimo, poi lo stesso metodo zona per zona. **Per ora solo ambienti**: i personaggi restano come sono e verranno dopo, con un progetto loro.

## Scelte di Francesco

- Tutto deve diventare realistico (ambienti adesso, personaggi dopo).
- Metodo: **una zona di prova, poi tutta l'isola** (opzione 1).
- Per ora **solo ambienti**.
- **Colori: naturali con una vena viola.** Luce e materiali veri (acqua grigio-verde, legno, pietra, sabbia coi loro colori), ma tramonto, notte e nebbia tengono un riflesso viola: il marchio dell'isola.
- **Riferimento: l'atmosfera nebbiosa** che l'isola ha già, resa vera. Niente sole dorato da cartolina come registro principale: nebbia bassa, luce diffusa, umido, lanterne calde contro il freddo.

## Obiettivi

1. **Sistemi globali** (valgono per tutta l'isola, non solo per il Molo):
   - **cielo**: atmosfera fisica giorno, tramonto, notte, coerente con l'orologio dell'isola (24 minuti) e con il meteo (sereno, nuvoloso, pioggia, nebbia);
   - **luce**: sole e luna che seguono il cielo, luce d'ambiente dal cielo (già presente come SkyProbe, da potenziare), raggi di sole nella nebbia;
   - **acqua**: laguna fotorealistica (riflessi, rifrazione, schiuma a riva e sui pali, increspature della pioggia, scie);
   - **resa**: tone mapping, esposizione, colore, nebbia d'atmosfera, antialias, effetti finali rivisti per una resa "da fotografia".
2. **Il Molo al massimo**, dal piede del sentiero (z ≈ 80) alla punta (z ≈ 100), inclusi la riva e l'acqua attorno:
   - pontile con assi consumate e bagnate, pali con alghe, cirripedi e linea dell'acqua, chiodi, corde, ferri arrugginiti;
   - la barca del Traghettatore, la Barca Rovesciata della Retaia, lanterne, reti, casse, bitte;
   - riva: sabbia bagnata e asciutta, sassi con alghe, detriti portati dal mare;
   - nebbia bassa sull'acqua, luce delle lanterne riflessa.
3. **Quattro livelli di qualità** al posto dei due di oggi: Telefono, Leggera, Splendida, Ultra. Ognuno con il suo budget dichiarato.
4. **Metodo ripetibile**: una pipeline (Blender pilotato da script + texture scansionate CC0 + compressione per il web) documentata, da riusare per le zone successive.

## Cosa non fa (adesso)

- Personaggi, NPC, pet, armi e vestiti: restano com'erano.
- Le altre zone dell'isola: ricevono solo i sistemi globali (cielo, luce, acqua, resa), non i modelli nuovi.
- Nessun cambio a gameplay, server o storia.

## Cosa non deve succedere (anti-obiettivi)

- **Gioco rotto o non giocabile su telefono.** Il livello Telefono deve restare fluido almeno quanto oggi.
- **Caricamenti lunghi.** Il Molo è la prima cosa che si vede: non può tenere fermi i giocatori a scaricare.
- **Realismo "finto"**: plastica lucida, texture stirate o ripetute a scacchiera, tutto bagnato uguale, bloom ovunque.
- **Perdere l'atmosfera dell'isola**: nebbia, laguna, mistero devono restare, solo vere.

## Vincoli

- Three.js r160 via unpkg, WebGL (niente WebGPU obbligatorio).
- **Giorno e notte cambiano continuamente** (24 minuti) e c'è il meteo: la **luce diretta non si può precalcolare** nelle texture. Si precalcolano solo occlusione ambientale, curvatura, sporco e bagnato nelle cavità. Sole, luna e lanterne restano dinamici.
- Sito servito da Render, asset nel repo: ogni zona ha un budget di download.
- Le texture fotografiche esistenti (Poly Haven, CC0, `public/tex`) sono un punto di partenza.
- Sistemi esistenti da rispettare: streaming a regioni (`engine/stream.js`), collisori di `world.js`, `groundAt`, `zoneName`, pesca al Molo (`FISH_SPOT`), NPC del Molo.
- Blender 5.3 è installato sul PC di Francesco e si usa **solo da script** (modalità senza finestra), mai a mano.

## Come si costruisce

**Approcci considerati** (scelta di Francesco: 1):

1. **Zona di prova al massimo, poi il resto.** Sistemi globali + il Molo con modelli veri. Si vede presto il risultato reale e si misura su PC e telefono. **Scelto.**
2. Solo luce, cielo, acqua e materiali su tutta l'isola, forme invariate. Veloce, ma resta "luce vera su giocattoli". Scartato.
3. Tutto insieme. Mesi senza risultati, rischio alto sul telefono. Scartato.

**Blender o solo script** (risposta data a Francesco): Blender da script per modelli, cuciture UV, precalcolo di occlusione e sporco, livelli di dettaglio ed esportazione GLB; codice Three.js per cielo, acqua, luce, nebbia ed effetti.

### La pipeline (proposta di Claude)

1. **Sorgenti**: texture e modelli CC0 (Poly Haven, ambientCG), HDRI CC0 per i riferimenti di luce. Ogni file con licenza annotata in `public/tex/LICENZA.txt` o equivalente.
2. **Blender da script** (`tools/blender/*.py`, eseguiti con `blender --background --python`):
   - costruzione o adattamento dei modelli del Molo (pontile, pali, barche, oggetti);
   - cuciture UV, precalcolo di occlusione ambientale e maschere (sporco, bagnato, alghe) in texture;
   - tre livelli di dettaglio per modello;
   - esportazione GLB.
3. **Compressione**: geometrie compresse (Meshopt o Draco), texture KTX2 (Basis) in più risoluzioni per livello di qualità.
4. **Nel gioco**: caricamento con `GLTFLoader` + `KTX2Loader`, dentro una regione caricata a parte come le altre (il Molo diventa una regione "ad alta definizione" sopra la geometria di base, che resta per il livello Telefono e come ripiego).

### I livelli di qualità (proposta di Claude, da misurare)

| Livello | Per chi | Cosa ha |
|---|---|---|
| Telefono | telefoni | resa di oggi "bassa" + nuovo cielo e acqua semplificati, texture 512 px |
| Leggera | PC deboli | modelli nuovi al dettaglio medio, texture 1K, ombre semplici |
| Splendida | PC normali (predefinito) | modelli pieni, texture 2K, riflessi dell'acqua, occlusione, raggi |
| Ultra | PC potenti | texture 4K, riflessi a piena risoluzione, nebbia volumetrica, ombre più fini |

Obiettivi di fluidità: Telefono ≥ 30 fps su un telefono di fascia media; Splendida ≥ 60 fps su una scheda video di fascia media. Download del Molo: ≤ 4 MB a livello Telefono, ≤ 25 MB a Splendida, il resto solo per Ultra.

### Skill da usare

3d-sky-background, 3d-sky-rays, 3d-harbour-water, 3d-ultra-realistic-water, 3d-wood-material, 3d-metal-material, 3d-cloth-material (reti e vele), 3d-high-resolution-textures, 3d-high-poly-models, 3d-kasumidera-ultra-realism (direzione artistica e controllo dal punto di vista del giocatore), optimize-threejs-games, build-mobile-threejs-games, threejs-landscape.

## Come si decide che è riuscito

- **Confronto prima/dopo** dallo stesso punto di vista (3 inquadrature fisse del Molo × giorno, tramonto, notte, pioggia), fatto vedere a Francesco.
- **Giudizio dal punto di vista del giocatore**: altezza della telecamera del gioco, non inquadrature da cartolina.
- **Misure**: fps e tempo per fotogramma per livello, peso scaricato, memoria della scheda video.

## Lasciato a chi costruisce

- Quale acqua (harbour vs ultra-realistic) per quale livello, dopo una prova.
- Modelli costruiti da script o presi da CC0 e adattati, caso per caso.
- Numeri esatti dei budget, entro gli obiettivi sopra.

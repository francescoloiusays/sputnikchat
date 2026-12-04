# Fotorealismo · la Piazza, la Forgia e la Sartoria — progetto

*SputnikChat · L'Isola Fantasma · 4 dicembre 2026*

## Perché

Il Molo è stato la zona di prova del fotorealismo ([progetto](2026-12-03-fotorealismo-molo-design.md), [misure e confronto](../fotorealismo/molo/)). Francesco ha visto il risultato e prima di pubblicare vuole andare avanti con il cuore dell'isola: **la Piazza e le due botteghe in cui si entra, la Forgia e la Sartoria, fuori e dentro**. È la zona dove i giocatori passano più tempo (classifica, specchio, negozi, Mastro Brace, la Sarta Spettrale), quindi il salto di qualità si vede di più.

Valgono tutte le scelte del progetto del Molo: colori naturali con la vena viola (tramonto, notte, nebbia), atmosfera nebbiosa resa vera, solo ambienti (i personaggi dopo), quattro livelli di qualità.

## Scelte di Francesco

- Zona: **piazza dell'isola + casette di Forgia e Sartoria**.
- **Esterni e interni** (risposta "2").
- Metodo: **B, misto** (vedi Approcci).
- Il ramo `vita-isola` **non si pubblica** finché non lo dice lui.
- **Arrivo in due pezzi** (risposta 1a): si entra nel gioco a `WORLD.SPAWN` (0, 32), quindi quasi tutti scaricano la zona appena entrano. Prima arriva l'**esterno** (piazza, facciate, sagrati; circa 5–6 MB a Splendida) e prende il posto del vecchio con una **dissolvenza di mezzo secondo**, non uno scatto. Gli **interni** arrivano a parte, uno per bottega, quando ci si avvicina alla porta, così entrando sono già pronti.
- **Finestre con interno finto** (risposta 2a, poi cambiata da Francesco): gli interni veri non si disegnano finché il giocatore è fuori, ma i vetri piombati mostrano la stanza con l'**interior mapping** (parallasse d'interno). Un solo rettangolo per finestra: per ogni pixel lo shader trova dove lo sguardo colpirebbe pavimento, soffitto e pareti di una scatola grande quanto la bottega e ci mette l'immagine della stanza, così la prospettiva cambia muovendosi. L'immagine è una ripresa del **vero interno nuovo**, fatta in Blender, perché fuori e dentro combacino. Costo indicativo: 200–400 KB per bottega.
- **Sagrati** (risposta 3a): davanti a ogni porta un tratto di lastricato o terra battuta, collegato alla piazza da un vialetto, con le pozzanghere anche lì. Il resto del terreno resta com'è, con un bordo pulito.

## Com'è oggi (da `world.js`)

- **Piazza** (`WORLD.PLAZA = { x: 0, z: 14, r: 11, h: 1.5 }`, `buildPlaza`): un disco di lastricato con la texture `pavimento.jpg` ripetuta 6×6; 14 tratti di muretto basso con varchi (collider `addBox` per tratto); l'obelisco (fusto a 4 lati, base, gemma che gira, due tabelloni della classifica disegnati su canvas, collider 2,6×2,6, punti `classifica`); 4 bracieri su palo (`addTorchPost` a ±6 m); lo specchio incantato a `WORLD.MIRROR = { x: 13, z: 2 }` (cornice a toro, vetro `Reflector` acceso entro 26 m, alone viola, punto `specchio`).
- **Botteghe** (`buildShops`, funzione `building`): Forgia a (-21, 10) ruotata di +90°, Sartoria a (21, 10) ruotata di -90°, quota 1,6. Scatola 8 × 7 × 3,8 m, muri spessi 0,3, porta 1,7 × 2,55 sul lato +z locale. Muri con `matWall` (registrati in `cameraBlockers` e come collider), pavimento, soffitto con tre travi, tetto a piramide (`ConeGeometry` a 4 lati, `matRoof` con neve), stipiti, insegna su canvas, finestre arancioni accese (piani), lampada `PointLight` dentro, torcia fuori.
  - **Forgia**: pavimento a lastre (canvas), focolare in pietra con braci, comignolo, fiamma (`fires.make`) e luce del fuoco, mantice, incudine di ferro, tinozza con acqua, rastrelliera con armi (`buildWeapon`), banco con attrezzi.
  - **Sartoria**: pavimento ad assi (canvas), bancone con stoffe e forbici, scaffale con 18 rotoli, due manichini con mantelli (piani), stender con 5 abiti (piani), specchio da sarta (piano metallico).
- **Interni** (`interiors.js`): entrare dalla porta è come cambiare livello. Lo schermo si fa nero, `frame()` spegne ogni figlio della scena che non sia nei `groups` della bottega (qui `[S.grp]`) o una persona dentro la stanza; la telecamera resta chiusa fra i muri.
- **Bagnato**: `world.wet` (0–1) cresce con la pioggia; oggi cambia solo la ruvidezza di alcuni materiali (`wetMats`). Non esistono pozzanghere.
- **PNG**: Mastro Brace (-22,5, 9,2), la Sarta Spettrale (22,7, 9,2) in `shared/lore.js`.
- Texture fotografiche già nel repo (`public/tex`, CC0): `castle_wall_slates`, `roof_slates_02`, `monastery_stone_floor`, `weathered_brown_planks`, `bark_willow`, e le stoffe `cotton_jersey`, `denim_fabric`, `rough_linen`, `brown_leather`.

## Obiettivi

1. **Piazza al massimo**: lastricato in pietra vera con fughe, consumo al centro e sui passaggi, muschio ai bordi e fra le pietre; muretti in pietra a secco con cimase; obelisco scolpito (base a gradini, spigoli consumati, iscrizioni, tabelloni montati in cornici di legno e ferro); bracieri in ferro battuto; cornice dello specchio in ottone lavorato.
2. **Pozzanghere vive** (nel gioco, non nel modello): quando piove si riempiono a poco a poco nei punti bassi del lastricato della piazza, dei sagrati e dei vialetti, si allargano, ricevono i cerchi della pioggia; quando smette si asciugano piano. Riflettono il cielo, i bracieri, le finestre accese delle botteghe e la gemma dell'obelisco.
3. **Le due botteghe fuori**: muri di pietra e intonaco con spigoli in pietra squadrata, intonaco caduto a chiazze, zoccolo umido; tetto vero (tegole o lastre con colmo, gronda, sporto), comignolo della Forgia annerito che fuma; porta e infissi in legno, finestre con vetri piombati attraverso cui si vede la stanza (interior mapping), più luminose di sera; sagrato davanti alla porta e vialetto fino alla piazza; insegne vere (legno intagliato o ferro appeso) che restano leggibili.
4. **Le due botteghe dentro**:
   - **Forgia**: focolare in mattoni anneriti con cappa, braci che pulsano, incudine in ferro con spigoli lucidati dall'uso, mantice in cuoio e legno, tinozza di doghe con acqua, rastrelliera, banco con attrezzi, pareti affumicate verso il fuoco, travi del soffitto, pavimento in lastre con fuliggine.
   - **Sartoria**: assito, bancone, scaffale con i rotoli, manichini, stender con gli abiti, specchio da sarta, travi; luce calda delle lampade.
5. **Stoffe vere** (nel gioco): rotoli, abiti appesi, mantelli dei manichini e tende con trama tessuta, lucentezza della stoffa, luce che passa nei tessuti sottili. Forme con pieghe vere (non piani piatti).
6. **Metodo del Molo riusato**: la stessa pipeline Blender da script (`tools/blender/`), le stesse maschere sulla seconda UV, lo stesso schema regione HD sopra il vecchio, che resta come ripiego e per Telefono.

## Cosa non fa

- Personaggi, PNG, armi della rastrelliera (si riusano `buildWeapon`), pet: invariati.
- Bazar, castello, case dei giocatori, studio di Rob e il resto dell'isola: invariati (ricevono solo ciò che è già globale).
- Gameplay, negozi, server, storia: invariati.
- Il livello Telefono: resta com'è oggi in questa zona.
- La magia dello specchio (vetro `Reflector`, alone viola, accensione entro 26 m): resta; cambia solo la cornice.

## Cosa non deve succedere

- **Cambiare dove si cammina o si interagisce.** Collider, `cameraBlockers`, punti di interazione (`classifica`, `specchio`, `forgia`, `sartoria`, porte), posizioni dei PNG: identici al centimetro.
- **Rompere gli interni.** Entrare e uscire deve funzionare come oggi; dentro non deve sparire niente della bottega nuova, fuori non deve comparire niente dell'interno.
- **Finestre che tradiscono il trucco**: stanza dietro al vetro che non corrisponde a quella in cui si entra, oggetti stirati sugli spigoli della scatola, stanza illuminata a giorno nel buio della notte.
- **Classifica e insegne illeggibili.** I tabelloni restano disegnati dal gioco e si leggono come oggi.
- **Doppioni o buchi.** Vecchio e nuovo mai visibili insieme (né da vicino né dai blocchi fusi da lontano); niente fessure fra lastricato nuovo e terreno.
- **Realismo finto**: tutto bagnato uguale, pozzanghere a specchio perfetto ovunque, stoffe di plastica, bloom sul fuoco che brucia lo schermo.
- **Caricamenti lunghi** o scatti quando la zona arriva.

## Vincoli

- Tutti i vincoli del Molo: Three.js r160 via unpkg, WebGL, luce diretta dinamica (si precalcolano solo occlusione, curvatura, sporco, bagnato nelle cavità), Blender 5.3 solo da script, texture CC0 con licenza annotata in `public/tex/LICENZA.txt`.
- **Download** (stima accettata da Francesco con l'approccio B): circa 10–12 MB in tutto a Splendida, di cui circa 5–6 MB per l'esterno all'ingresso nel gioco e il resto diviso fra i due interni; meno a Leggera, 0 a Telefono. Ultra usa i file di Splendida, come il Molo.
- **Prima di scaricare texture nuove** (lastricato, intonaco, tegole, mattoni anneriti, eventuali stoffe) si chiede a Francesco con nome, indirizzo e dimensione.
- **Gli interni sono livelli a parte**: `interiors.js` tiene visibile solo ciò che sta nei `groups` della bottega (oggi `S.grp`). Il nuovo interno deve stare in quei gruppi (o la bottega deve dichiarare anche il gruppo nuovo), altrimenti sparisce entrando.
- **I muri vecchi fanno da sponda alla telecamera** (`cameraBlockers`) e da collider: spegnerli alla vista non deve togliere né l'una né l'altra cosa. Va verificato che il controllo della telecamera non ignori le mesh invisibili, o che i bloccatori vengano dal modello nuovo.
- **Neve**: i tetti nuovi devono imbiancare con la neve come oggi (`addSnowCover`).
- **Notte e giorno**: finestre, lampade (`shopLamps`), fuoco della forgia (`lights`), bracieri seguono gli stessi comandi di oggi (`torchK`, buio).
- **Lo specchio incantato riflette la scena**: la cornice nuova non deve finire dentro il suo stesso riflesso in modo strano, e la sua accensione a 26 m resta.
- Test in Node senza `three`: la logica nuova (stato delle pozzanghere, nomi dei file, scelte per livello) va in moduli `shared/*.js` senza Three.js, come per il Molo.

## Approcci

Considerati con Francesco (scelta: **B**):

- **A. Tutto in Blender**: una regione HD con tutto dentro, comprese pozzanghere e stoffe fisse. Qualità massima e un solo metodo; più pesante (15–20 MB) e pozzanghere immobili. Scartato.
- **B. Misto**: in Blender gli oggetti protagonisti (le due botteghe fuori e dentro, focolare, incudine, mantice, tinozza, rastrelliera, bancone, scaffale, manichini, obelisco, bracieri, muretti, cornice dello specchio); **nel gioco il lastricato** (pietra fotografata, pozzanghere che crescono e asciugano con la pioggia vera, riflessi) **e il materiale delle stoffe** (trama, lucentezza, luce passante). Più leggero (10–12 MB), pioggia viva, stoffe migliori; due sistemi da tenere allineati. **Scelto.**
- **C. Solo nel gioco**: texture fotografate e forme migliori nel codice, niente Blender. Economico ma lontano dal Molo, stonerebbe. Scartato.

### Come si divide il lavoro in B (proposta di Claude)

- **Tre regioni** in `regions/` (accanto a `Molo HD`), registrate in `regions/index.js` per Leggera, Splendida, Ultra, ognuna con il suo GLB (Draco + WebP), livelli di dettaglio `_LOD0/1/2` e maschere, come `molo.js`:
  - `Piazza HD`: piazza, muretti, obelisco, bracieri, cornice dello specchio, gusci esterni delle due botteghe, sagrati e vialetti. Centro circa (0, 12), raggio che copre lo spawn.
  - `Forgia HD` e `Sartoria HD`: l'interno di ciascuna bottega. Raggio piccolo attorno alla porta (si scaricano quando ci si avvicina, prima di entrare).
- **Il vecchio si spegne solo quando il nuovo è arrivato**, con `suppress` (`shared/hlod.js`, già fatto per il Molo), e si riaccende allo scarico. Per l'esterno il passaggio è una **dissolvenza di circa mezzo secondo** (il nuovo entra, il vecchio esce), non uno scatto. Per gli interni basta il passaggio secco, perché arrivano prima che il giocatore entri. Per farlo `world.js` espone i riferimenti ai pezzi vecchi (lastricato, muretti, obelisco senza i tabelloni, bracieri senza fuoco, cornice dello specchio, gusci e arredi delle botteghe).
- **Interni nascosti da fuori**: gli interni nuovi si disegnano solo quando il giocatore è dentro la bottega (o nel momento del passaggio dalla porta). Da fuori, dietro i vetri, c'è l'interior mapping:
  - **la ripresa**: Blender riprende la stanza nuova dal centro, in una mappa a cubo (o in un atlante a cinque facce: fondo, pareti laterali, pavimento, soffitto), insieme ai livelli di dettaglio, e la esporta in WebP accanto al GLB. Arriva con l'esterno (`Piazza HD`), non con l'interno;
  - **un secondo strato a metà profondità** (sagome con trasparenza: focolare e incudine, manichini e stender) per togliere l'aria di stanza dipinta sui muri;
  - **luce viva**: la luminosità segue il buio (`torchK`, come le lampade di oggi). Nella Forgia un tremolio caldo segue il fuoco; nelle ore buie la stanza si vede soprattutto per la luce delle lampade, di giorno il vetro riflette di più il fuori;
  - **la stessa ripresa vale per tutte e quattro le finestre** di una bottega, ciascuna con il suo punto della scatola.
- **Porta aperta**: dalla porta si vede dentro; lì serve la stanza vera o lo stesso trucco su un rettangolo nel vano. Deciderlo è lasciato a chi costruisce, purché da fuori non si veda il vecchio interno mescolato al nuovo.
- **Se un interno non è ancora arrivato** quando si entra, resta quello vecchio: niente attese.
- **Ciò che resta del gioco anche col modello nuovo**: tabelloni e insegne su canvas (rimontati nelle cornici nuove), gemma dell'obelisco che gira, fuochi (`fires.make`), luci, vetro dello specchio, collider, punti di interazione.
- **Gli interni nuovi** si appendono al gruppo della bottega (`S.grp`), così `interiors.js` li tiene accesi senza modifiche; in alternativa la regione aggiunge il suo gruppo ai `groups` della bottega e lo toglie allo scarico.
- **Il lastricato** è una mesh del gioco (disco della piazza più sagrati e vialetti, raccordati al terreno) con texture fotografata di pietra e un materiale che legge una **mappa delle pozzanghere** (dove l'acqua si raccoglie: precalcolata da Blender sulla forma del lastricato o generata nel gioco) e un **livello dell'acqua** che sale con `world.wet` e scende lento quando smette.
- **Le stoffe**: forme (con le pieghe) dal GLB, materiale applicato nel gioco per nome, seguendo la skill 3d-cloth-material.

### Skill da usare

3d-high-poly-models, 3d-high-resolution-textures, 3d-modular-buildings (botteghe), build-ultra-realistic-game-interiors (interni), 3d-cloth-material (stoffe), 3d-metal-material (incudine, ferri, bracieri, ottone dello specchio), 3d-wood-material (travi, banchi, assi), 3d-harbour-water (cerchi della pioggia e riflessi nelle pozzanghere), 3d-kasumidera-ultra-realism (direzione e controllo dal punto di vista del giocatore), optimize-threejs-games.

## Come si decide che è riuscito

- **Confronto prima/dopo** come per il Molo (`docs/superpowers/fotorealismo/piazza/`): stesse inquadrature prima e dopo, all'altezza del giocatore. Almeno: piazza dall'ingresso, obelisco da vicino, le due facciate, dentro la Forgia, dentro la Sartoria; ognuna a giorno, tramonto, notte e pioggia. Pagina con cursore prima/dopo.
- **Pozzanghere**: sequenza sereno, inizio pioggia, pioggia piena, dopo la pioggia, da un punto fisso.
- **Misure** per livello: fps e ms per fotogramma, chiamate di disegno, peso scaricato, memoria; nella piazza e dentro ciascuna bottega.
- **Test** automatici per la logica senza Three.js (pozzanghere, file per livello, scelta di cosa spegnere).

## Lasciato a chi costruisce

- La forma esatta dei modelli entro le dimensioni attuali (le botteghe restano scatole 8 × 7 con la porta dove sta oggi).
- Come si ottiene la mappa delle pozzanghere (Blender o rumore nel gioco) e quanto velocemente si riempiono e asciugano.
- Come le pozzanghere riflettono per livello (solo luci e cielo su Leggera; riflesso vero della piazza su Splendida e Ultra, se il costo regge).
- Il raggio della regione e le distanze dei livelli di dettaglio.
- Quali texture CC0 scaricare (lista da approvare da Francesco prima).
- Numeri esatti di budget entro i 10–12 MB.

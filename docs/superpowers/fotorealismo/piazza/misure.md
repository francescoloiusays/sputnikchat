# La Piazza, la Forgia e la Sartoria · misure

Il tempo per fotogramma si misura con `window.__misura()` (`public/js/vedute.js`): 15 render di fila, aspettando la scheda video con `readPixels`. Draw call e triangoli sono quelli di un fotogramma intero, effetti compresi. Stesso PC; la finestra è emulata a 1600×1200 e il disegno è a 1919×1439.

Per rifare le prove:
- si apre `?p=7&vista=piazza1`, oppure `piazza2`, `forgia_fuori`, `sartoria_fuori`, `forgia_dentro`, `sartoria_dentro`;
- con le vedute `_dentro` il giocatore entra davvero nella bottega;
- ora e meteo si cambiano da console: `__game.env.debugHour = 19.5; __game.env.debugWeather = 'pioggia'`.

## Prima (4 dicembre 2026)

| Veduta | Ora | Meteo | Livello | ms/fotogramma | draw call | triangoli |
|---|---|---|---|---|---|---|
| piazza1 | 10 | sereno | Splendida | 7,24 | 1172 | 1,59 M |
| piazza1 | 19,5 | sereno | Splendida | 7,46 | 1213 | 1,60 M |
| piazza1 | 23 | sereno | Splendida | 7,41 | 1218 | 1,60 M |
| piazza1 | 10 | pioggia | Splendida | 7,39 | 1168 | 1,60 M |
| piazza2 | 10 | sereno | Splendida | 6,24 | 1087 | 1,53 M |
| piazza2 | 19,5 | sereno | Splendida | 6,88 | 1178 | 1,61 M |
| piazza2 | 23 | sereno | Splendida | 7,35 | 1264 | 1,61 M |
| piazza2 | 10 | pioggia | Splendida | 6,85 | 1253 | 1,61 M |
| forgia_fuori | 10 | sereno | Splendida | 6,32 | 1391 | 1,68 M |
| forgia_fuori | 19,5 | sereno | Splendida | 6,83 | 1475 | 1,74 M |
| forgia_fuori | 23 | sereno | Splendida | 6,93 | 1446 | 1,71 M |
| forgia_fuori | 10 | pioggia | Splendida | 6,21 | 1408 | 1,71 M |
| sartoria_fuori | 10 | sereno | Splendida | 8,37 | 1451 | 1,70 M |
| sartoria_fuori | 19,5 | sereno | Splendida | 7,48 | 1472 | 1,70 M |
| sartoria_fuori | 23 | sereno | Splendida | 7,37 | 1407 | 1,65 M |
| sartoria_fuori | 10 | pioggia | Splendida | 7,19 | 1331 | 1,61 M |
| forgia_dentro | 10 | sereno | Splendida | 2,77 | 501 | 0,27 M |
| forgia_dentro | 19,5 | sereno | Splendida | 3,01 | 555 | 0,28 M |
| forgia_dentro | 23 | sereno | Splendida | 3,41 | 555 | 0,28 M |
| forgia_dentro | 10 | pioggia | Splendida | 3,07 | 501 | 0,27 M |
| sartoria_dentro | 10 | sereno | Splendida | 3,07 | 418 | 0,23 M |
| sartoria_dentro | 19,5 | sereno | Splendida | 3,01 | 369 | 0,20 M |
| sartoria_dentro | 23 | sereno | Splendida | 3,31 | 369 | 0,20 M |
| sartoria_dentro | 10 | pioggia | Splendida | 3,01 | 418 | 0,23 M |
| piazza1 | 10 | sereno | Telefono | 3,35 | 868 | 0,59 M |
| piazza2 | 10 | sereno | Telefono | 3,15 | 722 | 0,49 M |
| forgia_fuori | 10 | sereno | Telefono | 2,81 | 722 | 0,43 M |
| sartoria_fuori | 10 | sereno | Telefono | 2,62 | 569 | 0,29 M |

Note:
- Dentro le botteghe si disegna solo la stanza (`interiors.js`): costa meno della metà rispetto a fuori.
- Nelle foto possono comparire viandanti e PNG di passaggio: la veduta nasconde solo chi sta a meno di 3,5 m dalla telecamera.
- I tempi sono stati misurati con il riquadro del browser visibile, a differenza delle misure del Molo.

## Dopo (4 dicembre 2026)

Le misure di «Prima» qui sopra non si confrontano con queste: quel giorno la risoluzione si adattava da sola (le foto di prima sono un po' a 1439×1079 e un po' a 1040×780) e la scena intorno era un'altra (passanti, ombre aggiornate). Per avere un confronto onesto, il «dopo» si misura **nello stesso fotogramma**: prima con la Piazza HD e le botteghe HD (nuovo), poi nascondendole e riaccendendo i pezzi vecchi (vecchio), con `__misura()` a 15 render. La risoluzione è bloccata: rapporto 0,9 a Splendida (foto 1440×1080), 0,65 a Leggera e Telefono (foto 1040×780). Riquadro del browser visibile. Il giocatore sta dove sta la telecamera (dentro le botteghe: è entrato davvero).

### Splendida

| Veduta | Ora | Meteo | ms vecchio | ms nuovo | draw call vecchio | draw call nuovo | triangoli vecchio | triangoli nuovo |
|---|---|---|---|---|---|---|---|---|
| piazza1 | 10 | sereno | 9,91 | 10,75 | 2070 | 2054 | 2,38 M | 2,62 M |
| piazza1 | 19,5 | sereno | 11,29 | 12,53 | 2161 | 2145 | 2,44 M | 2,68 M |
| piazza1 | 23 | sereno | 10,96 | 12,55 | 2161 | 2145 | 2,43 M | 2,67 M |
| piazza1 | 10 | pioggia | 10,21 | 10,91 | 2021 | 2005 | 2,33 M | 2,56 M |
| piazza2 | 10 | sereno | 14,99 | 13,58 | 1876 | 1748 | 2,23 M | 2,50 M |
| piazza2 | 19,5 | sereno | 10,33 | 10,51 | 1919 | 1791 | 2,32 M | 2,60 M |
| piazza2 | 23 | sereno | 10,77 | 10,99 | 1920 | 1792 | 2,32 M | 2,60 M |
| piazza2 | 10 | pioggia | 9,87 | 10,22 | 1898 | 1770 | 2,23 M | 2,51 M |
| forgia_fuori | 10 | sereno | 9,89 | 10,62 | 2265 | 2192 | 2,33 M | 2,62 M |
| forgia_fuori | 19,5 | sereno | 10,85 | 11,57 | 2344 | 2271 | 2,42 M | 2,70 M |
| forgia_fuori | 23 | sereno | 11,06 | 11,36 | 2346 | 2273 | 2,42 M | 2,70 M |
| forgia_fuori | 10 | pioggia | 9,71 | 10,95 | 2282 | 2210 | 2,37 M | 2,66 M |
| sartoria_fuori | 10 | sereno | 10,78 | 13,09 | 2337 | 2207 | 2,19 M | 2,37 M |
| sartoria_fuori | 19,5 | sereno | 9,91 | 10,93 | 2115 | 1985 | 2,22 M | 2,41 M |
| sartoria_fuori | 23 | sereno | 10,81 | 11,61 | 2230 | 2248 | 2,31 M | 2,75 M |
| sartoria_fuori | 10 | pioggia | 11,13 | 11,76 | 2287 | 2306 | 2,27 M | 2,72 M |
| forgia_dentro | 10 | sereno | 5,83 | 7,30 | 909 | 855 | 0,54 M | 0,59 M |
| forgia_dentro | 19,5 | sereno | 5,85 | 6,58 | 1004 | 962 | 0,57 M | 0,62 M |
| forgia_dentro | 23 | sereno | 6,14 | 6,75 | 1004 | 962 | 0,57 M | 0,62 M |
| forgia_dentro | 10 | pioggia | 5,61 | 6,55 | 909 | 855 | 0,54 M | 0,59 M |
| sartoria_dentro | 10 | sereno | 5,99 | 7,05 | 714 | 646 | 0,42 M | 0,55 M |
| sartoria_dentro | 19,5 | sereno | 5,65 | 7,73 | 616 | 636 | 0,37 M | 0,56 M |
| sartoria_dentro | 23 | sereno | 5,73 | 6,80 | 616 | 636 | 0,37 M | 0,56 M |
| sartoria_dentro | 10 | pioggia | 5,77 | 7,79 | 714 | 646 | 0,42 M | 0,55 M |

### Leggera (10, sereno)

| Veduta | ms vecchio | ms nuovo | draw call vecchio | draw call nuovo | triangoli vecchio | triangoli nuovo |
|---|---|---|---|---|---|---|
| piazza1 | 3,94 | 4,25 | 1068 | 1070 | 0,75 M | 0,87 M |
| piazza2 | 4,41 | 4,75 | 1030 | 958 | 0,73 M | 0,78 M |
| forgia_fuori | 4,29 | 4,68 | 1172 | 1100 | 0,71 M | 0,75 M |
| sartoria_fuori | 3,91 | 4,61 | 1106 | 1056 | 0,62 M | 0,70 M |
| forgia_dentro | 2,75 | 3,79 | 484 | 457 | 0,28 M | 0,30 M |
| sartoria_dentro | 2,84 | 3,41 | 415 | 381 | 0,24 M | 0,30 M |

### Telefono (10, sereno): niente di nuovo, si misura solo che resti com'era

| Veduta | ms | draw call | triangoli |
|---|---|---|---|
| piazza1 | 3,21 | 761 | 0,54 M |
| piazza2 | 3,20 | 701 | 0,49 M |
| forgia_fuori | 3,33 | 868 | 0,49 M |
| sartoria_fuori | 2,99 | 614 | 0,31 M |
| forgia_dentro | 1,79 | 206 | 0,10 M |
| sartoria_dentro | 1,59 | 141 | 0,08 M |

### Quanto si scarica (piazza + Forgia + Sartoria, `encodedBodySize` delle richieste sotto `/models/piazza/`)

| Livello | MB |
|---|---|
| Splendida (e Ultra, che usa gli stessi file) | 7,21 |
| Leggera | 3,21 |
| Telefono | 0 (nessuna richiesta) |

### Le pozzanghere (piazza1, Splendida, ore 10)

`dopo/piazza1_pozze_1_asciutto.jpg` → `_2_pioggia_20s` → `_3_pioggia_piena` (dopo 65 s di pioggia) → `_4_dopo_90s` (90 s di sereno: ancora mezze piene, asciugano piano).

Note:
- Il costo del nuovo: circa +1 ms a Splendida fuori, +1–2 ms dentro le botteghe, a parità di draw call (spesso qualcuna in meno: un modello per pezzo invece di tante scatole). I triangoli crescono di 0,2–0,4 M.
- Le ombre valgono da sole circa 1200 draw call a Splendida: da fuori i mobili delle botteghe non ne proiettano.
- I numeri di Telefono restano quelli di prima a meno dei passanti (fra 560 e 870 draw call a seconda di dove sta il giocatore).
- Nelle foto di fila (24 a Splendida) la pioggia di uno scatto lascia un po' d'acqua per i successivi (asciuga in circa 4 minuti): alcune foto «sereno» hanno pozze piccole. La sequenza delle pozzanghere è stata rifatta da capo, dopo un ricaricamento, con la piazza davvero asciutta.
- Foto di Leggera e Telefono: `dopo/*_leggera.jpg`, `dopo/*_telefono.jpg` (1040×780).

### Il fotogramma del cambio (piazza1, Splendida, rapporto pixel 0,9, 1600×1200)

Il fotogramma in cui la Piazza HD prende il posto della vecchia, dopo la revisione (programmi compilati prima, atlanti caricati prima, finestre comprese):

| | totale ms | suppress ms | disegno ms |
|---|---|---|---|
| fotogramma prima | 22,0 | 0 | 19,1 |
| **cambio** | **59,1** | 6,3 | 49,4 |
| fotogramma dopo | 23,6 | 0 | 19,4 |

Prima della revisione il cambio costava 83 ms. A cambio avvenuto il disegno torna a ~15 ms; rifare a caldo suppress e alphaHash costa ~4 e ~0 ms: i ~30 ms in più sono il primo disegno, una volta sola, quando la piazza arriva (a 290 m).

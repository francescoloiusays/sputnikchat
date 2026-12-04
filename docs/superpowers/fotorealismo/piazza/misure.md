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

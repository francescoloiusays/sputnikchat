# Il Molo · misure

Tempo per fotogramma misurato con `window.__misura()` (`public/js/vedute.js`): 15 render di fila, aspettando la scheda video con `readPixels`. Draw call e triangoli sono quelli di un fotogramma intero, effetti compresi. Stesso PC, finestra 800×600.

Le prove si rifanno con `?p=7&vista=molo1` (o molo2, molo3). L'ora e il meteo si cambiano da console: `__game.env.debugHour = 19.5; __game.env.debugWeather = 'pioggia'`.

## Prima (4 dicembre 2026)

| Veduta | Ora | Meteo | Livello | ms/fotogramma | draw call | triangoli |
|---|---|---|---|---|---|---|
| molo1 | 10 | sereno | Splendida | 13,25 | 3048 | 2,35 M |
| molo1 | 19,5 | sereno | Splendida | 6,02 | 597 | 1,24 M |
| molo1 | 23 | sereno | Splendida | 5,58 | 628 | 1,27 M |
| molo1 | 10 | pioggia | Splendida | 5,48 | 628 | 1,27 M |
| molo2 | 10 | sereno | Splendida | 5,37 | 602 | 1,24 M |
| molo2 | 19,5 | sereno | Splendida | 6,33 | 1031 | 1,56 M |
| molo2 | 23 | sereno | Splendida | 6,41 | 1050 | 1,57 M |
| molo2 | 10 | pioggia | Splendida | 6,30 | 1049 | 1,57 M |
| molo3 | 10 | sereno | Splendida | 12,00 | 2838 | 2,37 M |
| molo3 | 19,5 | sereno | Splendida | 14,16 | 3146 | 2,33 M |
| molo3 | 23 | sereno | Splendida | 13,39 | 2996 | 2,29 M |
| molo3 | 10 | pioggia | Splendida | 13,41 | 2996 | 2,29 M |
| molo1 | 10 | sereno | Telefono | 4,08 | 920 | 0,59 M |
| molo2 | 10 | sereno | Telefono | 3,79 | 920 | 0,59 M |
| molo3 | 10 | sereno | Telefono | 3,51 | 920 | 0,59 M |

Note:
- molo3 guarda verso l'isola, dove ci sono più oggetti, e costa il doppio.
- Le celle caricate dallo streaming dipendono dalla veduta precedente: la prima misura di molo1 (13,25 ms) è stata presa subito dopo molo3, con le celle dell'isola ancora accese.
- Il pontile di oggi poggia sulla sabbia: l'acqua comincia solo dopo la punta (z ≈ 101).

## Dopo (4 dicembre 2026, Molo in alta definizione)

Stesse vedute, ore e meteo, livello Splendida, con il Molo fatto in Blender caricato (regione `Molo HD` accesa), nebbia bassa e lanterna. Le foto sono in `dopo/`; il confronto a scorrimento è `confronto.html`.

Attenzione: il pannello del browser era nascosto, quindi il gioco è stato fatto avanzare a mano (`app.loop()`) e le foto sono state prese dal canvas. Il canvas era 2272×1885 (prima 800×600, nove volte meno pixel): i millisecondi **non** si confrontano con la tabella di prima, le draw call e i triangoli sì.

| Veduta | Ora | Meteo | ms prima (800×600) | ms dopo (2272×1885) | draw call prima | draw call dopo | triangoli prima | triangoli dopo |
|---|---|---|---|---|---|---|---|---|
| molo1 | 10 | sereno | 13,25 | 11,69 | 3048 | 582 | 2,35 M | 1,82 M |
| molo1 | 19,5 | sereno | 6,02 | 13,19 | 597 | 668 | 1,24 M | 1,92 M |
| molo1 | 23 | sereno | 5,58 | 12,73 | 628 | 669 | 1,27 M | 1,92 M |
| molo1 | 10 | pioggia | 5,48 | 11,26 | 628 | 641 | 1,27 M | 1,90 M |
| molo2 | 10 | sereno | 5,37 | 12,51 | 602 | 966 | 1,24 M | 2,36 M |
| molo2 | 19,5 | sereno | 6,33 | 12,21 | 1031 | 986 | 1,56 M | 2,37 M |
| molo2 | 23 | sereno | 6,41 | 12,45 | 1050 | 987 | 1,57 M | 2,37 M |
| molo2 | 10 | pioggia | 6,30 | 12,64 | 1049 | 975 | 1,57 M | 2,36 M |
| molo3 | 10 | sereno | 12,00 | 19,31 | 2838 | 3577 | 2,37 M | 3,27 M |
| molo3 | 19,5 | sereno | 14,16 | 21,23 | 3146 | 3612 | 2,33 M | 3,30 M |
| molo3 | 23 | sereno | 13,39 | 21,58 | 2996 | 3614 | 2,29 M | 3,30 M |
| molo3 | 10 | pioggia | 13,41 | 19,18 | 2996 | 3512 | 2,29 M | 3,17 M |

Note:
- Il Molo nuovo aggiunge circa 0,6–0,9 M triangoli vicino al pontile (LOD0) e una trentina di draw call; la nebbia bassa ne aggiunge 66 (veli trasparenti, due per banco).
- molo3 sale di ~600 draw call: guarda l'isola con le celle accese e in più vede il Molo nuovo e la nebbia.
- Pioggia: con `world.wet = 1` il legno del pontile scurisce del 4–6 % (misurato sui pixel delle assi).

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

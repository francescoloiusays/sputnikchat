# Libro V · sirikA – Il villaggio nella nebbia: la prova

Provato il 12 dicembre 2026 sul server di prova (porta 3001, archivio locale), nel browser del pannello.
Il pannello era nascosto: i fotogrammi girano a 30 al secondo (requestAnimationFrame al posto di un timer da 33 ms) e le transizioni CSS si fermano. I tempi qui sotto sono il tempo di CPU di ogni fotogramma, non quello della scheda video.

## Il giro completo (Splendida)

Un ospite a fine Libro IV (capitolo 15, passo 0), con il livello 20 dato dallo script di prova. Così ogni capitolo si apre subito, senza fare esperienza tra un capitolo e l'altro. Ogni passo è stato fatto dal gioco, cioè vicino al personaggio o al punto, col tasto E o col bottone del dialogo:

| Capitolo | Cosa è successo | Età |
|---|---|---|
| V·1 La Chiesa e il Sole | Lux al Tofu: «Andrò alla cripta». Cripta: cambio d'epoca, poi la chiesa (scena intera). La signora: «Dammi la mano», poi il giro (giostra, chiringuito, vetrina) e l'impasto. | 6 |
| V·2 L'Amico del Parco | Nico, la vetrina rotta, il signor Vito. Scelta **0** («La verità»). Poi la signora. | 9 |
| V·3 L'Anfiteatro | La maestra, Nico, la maestra. Scelta **1** («No: resti con Nico»). Poi la signora. | 12 |
| V·4 La Porta Chiusa | La porta sbattuta, poi la casetta del parco verso l'isola di oggi (da adulto). Lì la panca, la trottola e l'insegna. Ritorno dalla cripta. Scelta **0** («Bussi»). | 15 |
| V·5 Il Molo | Il nome, «Nonna Lux». Il pane di lontano lontano ai fornelli della casa dei Sassi (minigioco intero). «Andiamo al molo». In fondo al molo, «Sali sulla barca». | 15 |

Dopo la partenza vengono la dedica e la domanda «Dove vuoi svegliarti?». Con «Su Sirika» si è sull'isola a 15 anni, con `epoca: 'sirika'`.

Trovato e corretto durante il giro: il punto `partenza` non aveva né bagliore né scritta. Senza, non compariva il tasto E, e l'ultimo passo del libro non si poteva chiudere giocando. Adesso c'è un test che controlla che ogni luogo del Libro V si possa toccare.

## Il capitolo 4 su Telefono

Qualità Telefono, rapporto pixel 0,65, finestra 1040×780. Dentro il giro:

- la signora;
- la casetta;
- i tre ricordi sull'isola di oggi;
- la cripta;
- la scelta **1** («Ti siedi sul gradino»).

Il capitolo si chiude e il libro passa al V·5. Il dialogo con le due scelte si legge intero alla finestra stretta.

## I numeri (Telefono, 1040×780, pixel 0,65)

| Dove | Mediana | 95° percentile | Peggiore |
|---|---|---|---|
| Piazza di oggi, fermo, 8 s | 8,6 ms | 11,3 ms | 12,9 ms |
| Piazza di Sirika, fermo, 8 s | 4,8 ms | 6,9 ms | 7,8 ms |
| Cambio d'epoca (cripta), 9 s | 4,3 ms | 6,6 ms | 49,2 ms |

- Il cambio d'epoca costa un fotogramma solo da 49 ms.
- Nel secondo cambio (dalla cripta, con un osservatore dei long task acceso) non c'è stato nessun compito più lungo di 50 ms.
- Non si è potuto controllare che quel fotogramma cada dietro il velo bianco, perché a pannello nascosto le transizioni CSS si fermano. Va guardato su un telefono vero.

## La Review Focus, a mano

1. **Ricarica a metà libro, su Sirika.** Ricaricata la pagina durante il V·5 mentre si era su Sirika: ci si sveglia sull'isola di oggi, adulti, con il mondo di oggi.
2. **Piazza HD caricata, poi Sirika, poi ritorno (Splendida).** Sulla piazza le mesh erano 4505 in tutto, 2395 visibili. Su Sirika le regioni HD di oggi sono spente: restano accese solo «Molo HD», che vale per tutte e due le epoche, e «Sirika». Al ritorno le mesh sono di nuovo 4505 e 2395, senza doppioni.
3. **Giocatori dell'altra epoca.** Prova con due ospiti: il secondo su 127.0.0.1, così il salvataggio nel browser è separato.
   - Con A su Sirika a metà libro e B sull'isola di oggi, B non vede A e non riceve la sua chat.
   - Con tutti e due a libro finito e la casa su Sirika, B vede A in piazza con `look.kid = 15`, e tutti e due hanno l'altezza dei quindicenni (foto `due-quindicenni.jpg`).
4. **Cripta in sessione privata o in duello.** In sessione privata, il tasto E sulla cripta dà «Esci prima dalla sessione privata». Durante un duello tra A e B, `era:enter` risponde «Non durante un duello».
5. **Nessuna risposta salvata.** Rivedere la partenza dal libro senza risposte usa la prima scelta per ognuna (`bimbo 0, mano 0, parole 0`). La scena va fino in fondo, non fa domande e non dà errori.

Nella console c'erano due errori, venuti da caricamenti fatti prima di questa prova con codice più vecchio:

- `BOOK[5]` mancante, aggiunto col Task 9;
- `this.oggi` creato dopo `buildNature`, già corretto.

Nelle pagine caricate per la prova non è comparso nessun errore.

## Le foto

- `libro5-foto/chiesa.jpg`: la chiesa piena, giù per la navata (V·1).
- `libro5-foto/sirika-giorno.jpg`: la piazza di Sirika alle 10:30, con la signora che ti segue.
- `libro5-foto/sirika-tramonto.jpg`: il molo alle 18:36.
- `libro5-foto/sirika-notte.jpg`: la piazza alle 22:30, con le torce.
- `libro5-foto/molo-finale.jpg`: la partenza, con il bambino per mano alla nonna e tutti sul molo.
- `libro5-foto/due-quindicenni.jpg`: due giocatori su Sirika dopo la fine, visti da uno dei due.

## I difetti piccoli, corretti dopo la prova

Ognuno ha il suo test in `tests/libro5-minori.test.mjs`.

1. **La cripta si apriva troppo presto.** Prima bastava aver finito il Libro IV, anche sotto il livello 16 e prima che Lux ti mandasse. Adesso si apre dal passo 1 del capitolo V·1, dopo «Andrò alla cripta».
2. **Lo scambio restava aperto passando di epoca.** Entrando nella cripta o uscendo dalla casetta, lo scambio aperto si chiude e il duello che guardavi si lascia. Provato con due ospiti: tutti e due ricevono «Bimbo è passato dalla cripta».
3. **Il nome sopra la signora.** Quando ti dice il suo nome, sopra la testa e in «Parla con…» diventa «Nonna Lux».
4. **Il meteo su Sirika.** Il meteo dell'isola di oggi non arriva più su Sirika: lì è sempre sereno. L'ora resta quella dell'isola. Provato: oggi «Nuvoloso», su Sirika «Sereno».
5. **La partenza si poteva perdere.** Se in quel momento non può partire (un pannello aperto, la pesca, un duello), la riprova ogni secondo e mezzo per 3 minuti. Se ancora non parte, un avviso manda al libro, a «Rivedi la partenza».
6. **Il pane dava esperienza dopo il libro.** Su Sirika i fornelli danno esperienza solo per il passo del libro, come dice lo spec («Sirika non fa crescere»).
7. **La geometria persa.** Non era l'arma, era il mantello: la sua geometria non veniva mai liberata. Misurato: prima +1 geometria a ogni partenza rivista, adesso nessuna.

## Ancora da fare a mano

- Il cambio d'epoca su un telefono vero: guardare che il fotogramma lento cada dietro il bianco.
- Fare l'esperienza tra un capitolo e l'altro senza scorciatoie. In questa prova il livello 20 era dato dallo script.

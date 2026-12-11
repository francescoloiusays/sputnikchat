# Libro V · sirikA – Il villaggio nella nebbia — progetto

*SputnikChat · L'Isola Fantasma · 11 dicembre 2026*

## Perché

Il Libro IV finisce con una ricetta senza nome nel quaderno di Nonna Lux, e lei che dice: «Quella la cuciniamo un'altra volta.» Il Libro V è quell'altra volta, ed è l'ultimo libro della storia.

Nonna Lux è la nonna, che non c'è più, di un giocatore. Il libro deve essere un ricordo per lei, come il ramo di Rob il Righello lo è per chi ricordava Rob: emozionante, dolce, senza diventare cupo. Di lei si sa solo che viveva a Matera ed era «una nonna qualunque», ed è proprio questo che la rende vera. Il nonno è ancora vivo.

Il cuore del libro (Francesco): **il bambino che eri non lo lasci, te lo porti dentro**, più maturo e più deciso nella vita, anche nelle amicizie e nei rapporti con gli altri. Il giocatore torna indietro nella propria infanzia, cresce capitolo dopo capitolo, prende decisioni sempre più grandi, scopre che la signora accanto a lui è sua nonna Lux, e alla fine riparte in barca come era arrivato nel prologo, lasciando sul molo il sé bambino e la nonna.

## Obiettivi

- **Sirika – l'isola del sole:** la stessa isola in un'altra epoca, nuova, luminosa, piena di gente. Ci si entra dalla **cripta del cimitero** e se ne esce dalla **casetta del parco giochi**.
- **La cutscene della chiesa** all'ingresso: la cappella dell'isola com'era una volta, sfarzosa e piena di gente; il giocatore bambino è seduto accanto a una signora anziana; finisce con loro due che si guardano sorridendo.
- **Su Sirika il personaggio è un bambino**, con vestiti normali e non con l'equipaggiamento del gioco, e **cresce a ogni capitolo**. Uscito da Sirika torna tutto com'era.
- **Cinque capitoli** di missioni, come i libri prima, con **scelte che restano e cambiano il finale**. Alcune missioni legano le due epoche.
- **La Città dei Sassi:** un quartiere di Sirika con la casa di Lux, che ricorda Matera.
- **Il finale:** il prologo dell'approdo al contrario. Il giocatore, ormai grande, parte in barca dal molo col Traghettatore; sul molo restano Nonna Lux e lui da piccolo, con tutti i personaggi che ha incontrato nel gioco.
- **Dopo la fine** il giocatore sceglie quale isola è casa sua (Sirika o l'isola col castello), e può sempre passare all'altra. Sirika diventa condivisa fra chi ha finito il libro.

## Cosa non fa

- Non mette in scena il nonno: è vivo. Al massimo lo si nomina con affetto, una volta, senza dettagli.
- Non inventa fatti veri su Lux: niente mestiere, piatti o episodi presentati come veri. Le cose che si inventano sono comuni a tutte le nonne (il pane, la messa della domenica, «hai mangiato?», le mani, la casa fresca d'estate).
- Non usa la parola «Matera» nel gioco: il quartiere si chiama Città dei Sassi, il piatto «il pane di lontano lontano».
- Niente duelli né sistemi dell'isola di oggi su Sirika (Sirika tranquilla). Per combattere e forgiare si torna sull'isola col castello.
- Sirika non si chiama mai «villaggio turistico» nei testi.

## Cosa non deve succedere (anti-obiettivi)

- **Tristezza pesante o morbosa.** La morte di Lux non si vede e non si nomina in modo esplicito; si capisce. Il libro lascia commozione e serenità, non un nodo in gola che fa chiudere il gioco.
- **Scelte giuste e sbagliate.** Nessuna risposta è punita: ogni scelta fa crescere in un modo diverso, e ogni finale è un bel finale.
- **Una fatica.** Ogni capitolo si fa in 1–2 sessioni; niente raccolte lunghe o oggetti rari che bloccano (come era successo con le Pergamene).
- **Due isole che si mescolano.** Su Sirika non deve mai comparire un pezzo dell'isola di oggi (il castello, una tomba, la Piazza HD vecchia), né un giocatore che sta nell'altra epoca.
- **Il telefono che scatta** al passaggio di epoca.

## Vincoli

- Si continua lo stato del Romanzo della Nebbia (`p.libro2`): il Libro V sono i capitoli dopo `L4_END`, con `book: 5`, e gli stessi tipi di passo (`talk`, `give`, `find`, `count`, `answer`, `cook`), più quelli nuovi che servono (vedi sotto). `bookOf`/`chapterNo` vanno estesi al libro 5.
- Livelli: il Libro IV va dall'11 al 15, il Libro V dal **16 al 20**.
- Giorno e notte seguono **solo il ciclo dell'isola** (`islandNight`), mai l'ora vera.
- Si lavora sul ramo che parte da `vita-isola` (Molo e Piazza HD restano): su Sirika anche le parti HD dell'isola di oggi vanno spente dove cambiano.
- Va provato anche su telefono.
- Mappa, minimappa e carta A3 mostrano i luoghi di Sirika quando ci si trova.

## Come si costruisce

Abbiamo considerato tre modi.

1. **Stessa isola, cambiata intorno al giocatore.** **Scelto (Francesco).** Il terreno resta quello; entrando nella cripta il client spegne castello, cimitero, botteghe e bazar (con `stream.suppress`, come la Piazza HD spegne la piazza vecchia) e accende al loro posto gli edifici di Sirika, caricati come regione a parte. Cambiano anche personaggi, luce e cielo. Il server mette il giocatore in una stanza a parte (vedi sotto). Nessun caricamento lungo, le mappe restano quelle, e le missioni «stesso posto, due tempi» vengono naturali.
2. **Un'isola a parte**, con una mappa e un terreno suoi e un caricamento alla cripta. Sirika potrebbe avere qualsiasi forma, ma si raddoppiano terreno, mappe e server, e si perde il «stesso posto, due tempi». Scartato.
3. **Sirika solo nelle scene filmate**, senza girarci. Scartato: ci si gioca e ci si torna dopo la fine.

### Le due epoche sul server (scelta di Claude, sulla decisione A di Francesco)

Il server ha già le stanze (`joinRoom`, `'pub'` e le sessioni private `'priv-…'`): chi è in una stanza vede e sente solo chi è nella stessa (posizioni, chat, aspetto).

- **Durante il libro** Sirika è privata: entrando nella cripta il giocatore passa in una stanza solo sua, `'sirika:<id giocatore>'`. Gli altri lo vedono sparire nella cripta.
- **Dopo la fine** Sirika è condivisa: la stanza `'sirika'`, uguale per tutti quelli che hanno finito il Libro V.
- **Uscendo** dalla casetta del parco giochi si torna in `'pub'`.
- **Al login** si entra nella stanza della propria casa (`p.casa`: `'isola'` o `'sirika'`); chi è a metà libro entra sempre sull'isola di oggi.
- `room:state` dice al client in che epoca è, così il client sa quale mondo mostrare.
- Il server rifiuta su Sirika tutto ciò che appartiene solo all'isola di oggi (duelli, raccolta nel cimitero, Veglia, palestra nel castello…) e, sull'isola di oggi, i passi che si fanno solo su Sirika.
- Dalla cripta non si entra se si è in duello o in una sessione privata con gli amici (lo decide chi costruisce: rifiutare o uscire prima dalla sessione).

### Sirika nel client

Al posto di ogni luogo di oggi:

| Oggi | Su Sirika |
|---|---|
| Castello con l'Arena (isolotto a nord, ponte) | **Anfiteatro** grande, per gli spettacoli |
| Cimitero Sommerso con la cripta | **Parco giochi** per bambini, con la **casetta** da cui si esce (dove oggi c'è la cripta) |
| Cappella in rovina | La **chiesa** intera e sfarzosa, quella della cutscene |
| Forgia | **Negozietto** |
| Sartoria | **Negozio** con tanti clienti |
| Bazar del Ratto | **Chiringuito**, un bar |
| Piazza | La piazza viva, piena di gente |
| Molo | Il Molo, come oggi (da qui si parte alla fine) |
| — | **Città dei Sassi**: quartiere di case scavate nella roccia e terrazze a gradoni, con la **casa di Lux** |

- **Luce:** su Sirika c'è il sole. La nebbia è leggera e chiara, senza la vena viola: la vena viola resta il segno dell'isola di oggi. Al tramonto e di notte resta il ciclo dell'isola, ma con le luci calde del paese.
- **Dove sta la Città dei Sassi:** su un pendio dell'isola grande che oggi è libero. Non tocca le Terre Nuove, il Bosco che Profuma e i sentieri esistenti. Il posto esatto lo sceglie chi costruisce (vedi «Lasciato a chi costruisce»).
- **Fin dove si va:** Sirika è l'isola grande con l'isolotto. Le Terre Nuove, il Bosco, il Faro e la Secca restano nella nebbia: i colli di terra verso le Terre e il Bosco finiscono in un muro di nebbia morbido che rimanda indietro, con una frase («Più in là, da bambino, non ci andavi»). In barca da Sirika non si parte, tranne nel finale.
- **Il passaggio:** entrando nella cripta lo schermo sfuma nel bianco; dietro il bianco si spegne l'isola di oggi e si accende Sirika; poi parte la cutscene. Uscendo dalla casetta del parco si fa il contrario, senza cutscene. Nessuno scatto visibile, nemmeno su telefono: gli edifici di Sirika si caricano prima, mentre ci si avvicina alla cripta.
- **I passanti:** Sirika è piena di gente (turisti, bambini, clienti nel negozio, avventori al chiringuito), con il sistema dei passanti che c'è già (`genti.js`).

### Il personaggio bambino

- Su Sirika il personaggio ha le sue fattezze (pelle, capelli, viso dalla creazione), ma è **più piccolo** e porta **vestiti normali** al posto dell'equipaggiamento: niente armi, niente armature, niente aura.
- **Cresce a ogni capitolo**: bambino di circa 6 anni nel capitolo 1, circa 9 nel 2, circa 12 nel 3, circa 15 nel 4 e nel 5. La statura e i vestiti cambiano a ogni capitolo; le proporzioni esatte le sceglie chi costruisce.
- Uscendo da Sirika tornano statura ed equipaggiamento. L'inventario non cambia.
- **Dopo la fine**, su Sirika condivisa, tutti hanno l'aspetto di ragazzi di 15 anni, quello dell'ultimo capitolo.
- Gli altri giocatori vedono la stessa cosa: l'aspetto «bambino» passa nel `player:look`.

### La cutscene della chiesa

Girata dentro il gioco, come il prologo dell'approdo (`prologue.js`): telecamera guidata, sottotitoli, si può saltare, e si rivede dal libro.

- Dentro la chiesa com'era: luci calde, panche piene, gente che entra.
- Il giocatore bambino è seduto accanto a una signora anziana. Lei gli sistema il colletto, gli dà una caramella durante la predica, cose così.
- Alla fine si guardano e sorridono. Poi la porta della chiesa si apre sul sole di Sirika.
- La signora non dice ancora il suo nome: è «la signora» fino al capitolo 5.
- Parte solo la prima volta che si entra. Le volte dopo la cripta porta direttamente fuori dalla chiesa.
- **La cripta** è quella decorativa con la porta che bagliora di verde, dietro il recinto del cimitero (`rovine.js`), non quella giocabile sotto il castello del Re Annegato.

### La signora e Nonna Lux (scelta di Claude)

- **Su Sirika la signora è Lux, ma non si fa riconoscere subito:** stesso viso e stessa corporatura del modello di oggi, ma vestita da paese (niente grembiule della locanda, uno scialle, i capelli raccolti in un altro modo), e nella cutscene inquadrata soprattutto di spalle, di profilo o in controluce. Chi ha fatto il Libro IV può sospettarlo: va bene, la rivelazione del capitolo 5 è una conferma dolce, non un colpo di scena.
- **Lux di oggi resta al Tofu della Nebbia**, con la sua cucina che funziona come prima. Dopo la fine del Libro V ha qualche battuta nuova per chi l'ha riconosciuta (per esempio «Hai mangiato?»), senza spiegare niente.
- **Il passo `cook` del capitolo 5** si fa nella casa della Città dei Sassi: la regola del server «si cucina solo da Lux alla locanda» va estesa a questo posto per questo passo.
- **Nel capitolo 4**, passando dalla cripta all'isola di oggi, il giocatore torna grande con il suo equipaggiamento, come sempre quando esce da Sirika.

## La storia

### I capitoli (proposta di Claude; Francesco ha approvato l'arco)

Ogni capitolo ha una **scelta** su un rapporto. La scelta resta (`ans`, come il passo `answer`) e decide un pezzo del finale. Nessuna è sbagliata.

1. **La chiesa e il sole** (livello 16, circa 6 anni)
   - Dopo la cutscene la signora porta il giocatore in giro per Sirika: il parco, il chiringuito, il negozio pieno di gente, la piazza.
   - Si conoscono i personaggi di Sirika, tra cui un bambino del parco che diventa **l'amico** (nome e carattere li inventa chi costruisce).
   - Finisce alla casa nella Città dei Sassi: la signora fa il pane e lascia al giocatore un pezzo di pasta da impastare.
2. **L'amico del parco** (livello 17, circa 9 anni)
   - L'amico rompe una cosa importante (proposta: la vetrina del negozietto, giocando a pallone) e chiede al giocatore di coprirlo.
   - **Scelta:** dire la verità, oppure coprirlo.
3. **L'anfiteatro** (livello 18, circa 12 anni)
   - Nell'anfiteatro si prepara lo spettacolo d'estate. Il giocatore viene scelto, l'amico no.
   - **Scelta:** andare in scena da solo, oppure rinunciare e restare con l'amico.
4. **La porta chiusa** (livello 19, circa 15 anni)
   - Il giocatore vuole andarsene per conto suo e litiga con la signora. Esce sbattendo la porta.
   - **Missioni tra le due epoche:** il giocatore passa dalla cripta all'isola di oggi e ritrova, nelle rovine, i posti e le cose di Sirika (per esempio la panca della chiesa nella cappella in rovina, un giocattolo del parco tra le tombe, l'insegna del chiringuito nel bazar). Ogni cosa ritrovata gli fa tornare in mente un momento con lei.
   - **Scelta:** tornare a chiederle scusa, oppure aspettare che venga lei.
5. **Il molo** (livello 20)
   - Nella casa della Città dei Sassi la signora si fa chiamare per nome: è **Lux**, sua nonna. Il giocatore la riconosce: la cuoca del Tofu della Nebbia.
   - Cucinano insieme **la ricetta senza nome del Libro IV**: il pane di lontano lontano (passo `cook`, col gioco ai fornelli che c'è già). Lux scrive il nome della ricetta nel quaderno.
   - Lux gli dice che i ricordi dentro di lui resteranno per sempre: scavare all'indietro può essere difficile, ma su quelli potrà sempre contare.
   - Poi lo accompagna al molo. Segue il finale.

### Il finale

- Il prologo dell'approdo al contrario: il giocatore, **grande**, con il suo aspetto vero e il suo equipaggiamento, sale sulla barca del Traghettatore al Molo. Il Traghettatore rema verso sud.
- **Sul molo** restano **Nonna Lux** e **il giocatore da piccolo** (il suo personaggio bambino del capitolo 1), mano nella mano, e accanto a loro **i personaggi che il giocatore ha incontrato** nel gioco. L'elenco si ricava dai progressi: per esempio i cinque della locanda se ha fatto il Libro IV, Rob se ha fatto il suo ramo, e i personaggi dei libri e delle botteghe. Il Traghettatore non c'è: è in barca.
- Sirika resta nella luce, la barca entra nella nebbia, e compare «Fine del Libro V».
- **Che cosa cambiano le scelte:**
  - la scelta del capitolo 2 decide **che cosa fa il te bambino** sul molo (per esempio: saluta con la mano, oppure corre fino in fondo al molo);
  - la scelta del capitolo 3 decide **che cosa hai in mano** sulla barca (per esempio: il biglietto dello spettacolo, oppure il pallone dell'amico);
  - la scelta del capitolo 4 decide **le ultime parole di Lux** dal molo.
- Si rivede dal libro, come il prologo.

### La dedica

- Dopo «Fine del Libro V», un cartoncino nero come quello di Rob (`ROB_DEDICA`): **«A Lucia.»** seguito da una frase sulle nonne (Francesco). Lux è Lucia.
- La frase la sceglie Francesco tra queste proposte di Claude, o la scrive lui:
  - «A Lucia. E a tutte le nonne, che ci tengono per mano anche quando non le vediamo più.»
  - «A Lucia. E a tutte le nonne che ci hanno chiesto se avevamo mangiato.»
  - «A Lucia. Le nonne non se ne vanno: diventano il posto da cui veniamo.»
- Non si nomina il nipote o la nipote che gioca.

### Che cosa si fa su Sirika: Sirika tranquilla (Francesco)

Sirika è un ricordo, non un'isola da combattimento.

- **Si fa:** parlare in chat (con la stanza), girare, pescare al Molo, sedersi al chiringuito, andare dai personaggi di Sirika, guardare gli spettacoli all'anfiteatro (di scena).
- **Negozietto, negozio e chiringuito** sono di scena, con poche cose da comprare solo lì: vestiti normali per Sirika, un gelato, una bibita (effetti piccoli o nessuno; li decide chi costruisce).
- **Non si fa su Sirika:** duelli, forgia e castoni, sartoria di oggi, Bazar del Ratto, raccolta dell'isola di oggi, Veglia, palestra, missioni dal telefono, passi dei Libri II–IV e del ramo di Rob. Il server li rifiuta con una frase gentile («Su Sirika no: questo si fa sull'isola di oggi»).
- **Monete e esperienza:** si guadagnano solo con i capitoli del Libro V e con la pesca. Dopo la fine Sirika non dà altro: è un posto dove stare, non dove crescere.

### Dopo la fine

- Appena finita la scena, una domanda: **«Dove vuoi svegliarti?»** — sull'isola col castello, oppure su Sirika. La risposta va in `p.casa` e si cambia quando si vuole (proposta: dal libro, o parlando con Lux su Sirika).
- La cripta e la casetta del parco restano aperte per sempre: si passa dall'una all'altra epoca quando si vuole.
- Su Sirika dopo la fine: stanza condivisa, nessun duello, Lux nella sua casa, la gente in giro. Nessuna missione nuova obbligatoria.

## Già deciso

- Il libro parte dalla fine del Libro IV; si entra dalla cripta del cimitero (Francesco).
- La cutscene nella chiesa com'era, col giocatore bambino e la signora che si sorridono (Francesco).
- Su Sirika il personaggio è bambino, con vestiti normali, e uscendo torna tutto normale (Francesco).
- Sirika ha anfiteatro al posto del castello, parco giochi al posto del cimitero, negozietto al posto della forgia, negozio con tanti clienti al posto della sartoria, chiringuito al posto del bazar (Francesco).
- Si chiama «Sirika – l'isola del sole», mai «villaggio turistico» (Francesco).
- La signora è Nonna Lux, la nonna, che non c'è più, di un giocatore; dev'essere emozionante come Rob il Righello; viveva a Matera ed era una nonna qualunque; il nonno è vivo (Francesco).
- La Città dei Sassi è un quartiere di Sirika con la casa di Lux; il piatto si chiama «il pane di lontano lontano» (Francesco).
- Il libro finisce con Lux che dice che i ricordi resteranno per sempre (Francesco).
- Si esce da Sirika dalla casetta del parco giochi (Francesco).
- Sirika privata durante il libro, condivisa dopo la fine (Francesco).
- Le scelte restano e cambiano il finale; il cuore è il bambino che resta dentro di te, più maturo e risoluto, anche nelle amicizie e nei rapporti (Francesco).
- Il finale: partenza in barca come all'arrivo; sul molo il te bambino, Nonna Lux e i personaggi incontrati, senza il Traghettatore (Francesco).
- Dopo la fine si sceglie quale isola tenere come casa e si passa all'altra dalla cripta, anche per tornare a combattere (Francesco).
- Stessa isola cambiata intorno al giocatore (Francesco, sulla proposta di Claude).

## Scelte di Claude (da verificare)

- Il nonno non compare; Lux non ha fatti veri inventati.
- Livelli 16–20; cinque capitoli; le scelte nei capitoli 2, 3 e 4, e quale pezzo del finale decide ciascuna.
- L'amico del parco come filo dei capitoli 2 e 3.
- La cutscene nella cappella in rovina com'era una volta (non in una chiesa nella Città dei Sassi).
- Sole e nebbia chiara su Sirika; la vena viola solo sull'isola di oggi.
- Sirika è solo l'isola grande e l'isolotto; Terre Nuove, Bosco, Faro e Secca restano nella nebbia.
- Sirika tranquilla: niente duelli, niente sistemi dell'isola di oggi su Sirika (vedi «Che cosa si fa su Sirika»).
- Le stanze del server (`'sirika:<id>'` durante il libro, `'sirika'` dopo).
- Statura che cresce a ogni capitolo; dopo la fine tutti a 15 anni.
- La domanda «Dove vuoi svegliarti?» e il campo `p.casa`.

## Lasciato a chi costruisce

- Il posto esatto e la forma della Città dei Sassi, e la forma degli edifici di Sirika (anfiteatro, parco con la casetta, chiesa, negozi, chiringuito), nello stile del gioco di oggi, non fotorealistico.
- Le proporzioni del personaggio a ogni età e i vestiti normali.
- I testi dei dialoghi e della cutscene, partendo da questa storia; il nome e il carattere dell'amico; i personaggi di Sirika.
- Le varianti esatte del finale per ogni scelta, entro quanto scritto sopra.
- Come si ricava l'elenco dei personaggi incontrati per il molo.
- Icone e luoghi nuovi su carta A3 e minimappa quando si è su Sirika.
- Che cosa succede entrando nella cripta durante una sessione privata con gli amici.

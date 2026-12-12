// =====================================================================
//  LA CRONACA DELL'ISOLA (client + server)
//  Gli abitanti, il Pedaggio dello Spettro, le puntate di In Onda!,
//  le Tavolette della Cronaca, le missioni del telefono bianco.
// =====================================================================
import { RP, RIVA, RIVA_YAW, rivaPt } from './riva.js';
const [CAR_X, CAR_Z] = rivaPt(RIVA.r - 13.5, 5.5), [FOR_X, FOR_Z] = rivaPt(RP.village[0] + 3, RP.village[1] + 3);
import { innPt, INN, INN_SEATS } from './bosco.js';
// Libro IV: dentro la locanda Il Tofu della Nebbia (coordinate locali della sala → mondo)
const inn = (id) => { const S = INN_SEATS[id], [x, z] = innPt(S.lx, S.lz); return { x, z, y: INN.y + (S.sit ? 0.05 : 0), ry: INN.ry + S.lry, sit: !!S.sit }; };

// --- IL PEDAGGIO DELLO SPETTRO: a ogni insulto la sua risposta (stesso indice) ---
export const INSULTS = [
    ['Combatti come un pesce fuori dall\'acqua!', 'E tu parli come uno che ci è affogato dentro.'],
    ['Ho visto rane più spaventose di te nella laguna.', 'Erano le tue cugine: ti mandano i saluti.'],
    ['La tua lama è più arrugginita del cancello del cimitero.', 'Eppure basta a farti cigolare come lui.'],
    ['Puzzi più della melma sotto il molo.', 'Almeno la melma, a differenza tua, sta zitta.'],
    ['Il mio bisnonno spettrale tirava di scherma meglio di te.', 'Infatti adesso è uno spettro anche lui.'],
    ['Ti ho visto inciampare sul Ponte dei Sospiri.', 'Sospiravo per la noia di guardare te.'],
    ['Neanche la nebbia vuole starti vicino.', 'Strano, a te si è infilata dritta in testa.'],
    ['Sei lento come una tartaruga col mal di schiena.', 'Arrivo tardi, ma arrivo. Tu resti qui per sempre.'],
    ['Il Becchino ha già preso le tue misure.', 'Gli ho dato le tue: sei tu quello che non si muove da qui.'],
    ['Con quella faccia spaventeresti un fuoco fatuo.', 'E tu con quel fiato lo spegneresti.'],
    ['Ogni volta che parli, in laguna muore un pesce.', 'Allora taci tu, che di cose morte te ne intendi.'],
    ['Ho duellato con scope più pericolose di te.', 'E le scope ti hanno spazzato via, a quanto vedo.'],
    ['Sei così molle che ti useranno per tappare le botti.', 'E tu così vuoto che ti useranno come botte.'],
    ['La tua carta non vale neanche come segnalibro.', 'La tua invece la userei volentieri per accendere il camino.'],
    ['Il Traghettatore ti ha portato qui per sbaglio.', 'E te per punizione: a chi tocca il ponte, a chi la barca.'],
    ['Hai la grazia di un\'incudine che cade dalle scale.', 'Almeno l\'incudine cade una volta sola. Tu su questo ponte ci sei caduto per sempre.'],
    ['Perfino le pietre del Cerchio cantano meglio di te.', 'Loro però stanno zitte quando parli tu. Chissà perché.'],
    ['La Sarta non riuscirebbe a cucirti un briciolo di dignità.', 'Ha finito la stoffa: tutta usata per il tuo mantello da buffone.'],
    ['Sei arrivato con la nebbia e te ne andrai col vento.', 'Meglio che restare su un ponte a parlare coi pesci.'],
    ['Il re ti avrebbe fatto pulire le scuderie.', 'Il re ti ha fatto pulire il ponte. E guarda com\'è sporco.'],
];
export const TOLL_START = [0, 1, 3];   // le risposte che conosce chi arriva sull'isola
export const TOLL_LINES = {
    hello: 'Nessuno passa senza una risposta pronta. Beh, passano tutti, in realtà. Ma senza dignità.',
    right: ['Mmh. Questa me la segno.', 'Fortuna del principiante.', 'Non male, per uno ancora vivo.'],
    wrong: ['Ah! Che risposta è?', 'Patetico. Te la insegno io, quella giusta.', 'Lo Spettro ride, e la nebbia ride con lui.'],
    win: 'Va bene, va bene. Passa, e prendi queste monete prima che cambi idea.',
    lose: 'Torna quando avrai una lingua, viandante.',
};

// --- GLI ABITANTI DELL'ISOLA ---
// pos: dove stanno; look/app: come si vestono; teach: la risposta del Pedaggio che insegnano la prima volta
export const NPCS = {
    traghettatore: {
        name: 'Il Traghettatore', where: 'Il Molo', x: 2.55, z: 96.9, y: 0.3, ry: -Math.PI / 2, teach: 4,
        app: { species: 'umano', build: 'snello', height: 1.1, skin: '#b9a48e', eyes: 'assonnati', eyeColor: '#7fd8ff', mouth: 'neutro', hair: 'lunghi', hairColor: '#c8c8c8', beard: 'folta', topStyle: 'veste', top: '#1d1b26', bottom: '#14121a', shoes: '#0e0c10' },
        look: { head: 'cappuccio', cape: 'mantello_nero' },
        lines: ['Tutti arrivano dal molo. Pochi ripartono. Nessuno, finora, ha chiesto il biglietto di ritorno.',
            'Di notte, sotto le assi, nuota qualcosa di fatto di nebbia. Usa la lenza, non le mani.',
            'Le bottiglie le porta il mare, non io. Io le leggo soltanto, prima di ributtarle.'],
        actions: [['diario', 'Il Diario del Naufrago'], ['faro', 'Portami al Faro Spento'], ['relitto', 'Portami alla Secca del Relitto'], ['riva', 'Remiamo fino alla Riva di Là']],
    },
    brace: {
        name: 'Mastro Brace', where: 'Forgia di Vulcano', x: -22.5, z: 9.2, ry: Math.PI / 2, teach: 2,
        app: { species: 'umano', build: 'robusto', height: 1.05, skin: '#a8714c', eyes: 'fieri', eyeColor: '#3a2414', mouth: 'ghigno', hair: 'calvo', hairColor: '#1a1210', beard: 'folta', topStyle: 'tunica', top: '#5a2a14', bottom: '#2b2018', shoes: '#1e1612' },
        look: { torso: 'grembiule', weapon: { type: 'martello', material: 'ferro', handle: 'cuoio', gem: 'nessuna', name: 'Martello di Brace' } },
        lines: ['Ferro, legno, osso: tutto si piega se lo scaldi abbastanza. Anche le persone.',
            'I castoni te li apro io, se mi porti le Ossa Antiche del cimitero. Non chiedermi perché le ossa: funziona e basta.',
            'Le rune messe a caso sono sassi colorati. Messe in fila, parlano.'],
        actions: [['forgia', 'Entra in Forgia'], ['castoni', 'Castoni e Parole di Runa']],
    },
    sarta: {
        name: 'La Sarta Spettrale', where: 'Sartoria Spettrale', x: 22.7, z: 9.2, ry: -Math.PI / 2, teach: 6,
        app: { sex: 'f', species: 'spettro', build: 'snello', height: 1, skin: '#c8d0ff', eyes: 'luminosi', eyeColor: '#e3c8ff', mouth: 'sorriso', hair: 'codino', hairColor: '#e8e8ff', beard: 'nessuna', topStyle: 'veste', top: '#3d1466', bottom: '#2a1040', shoes: '#14101e' },
        look: { face: 'monocolo', cape: 'mantello_viola' },
        lines: ['Ogni capo va d\'accordo con qualche seme e litiga con altri. Come la gente.',
            'Non si paga per sognare. Si paga per indossare.',
            'Un vestito incantato a +10 si illumina tutto. Io non l\'ho mai visto. Sono qui da trecento anni.'],
        actions: [['sartoria', 'Entra in Sartoria']],
    },
    mercante: {
        name: 'Il Mercante senza Ombra', where: 'Bazar del Ratto', x: 17.05, z: 36.2, y: 1.62, ry: -Math.PI / 2, teach: 11,
        app: { species: 'ratto', build: 'snello', height: 0.95, skin: '#7a7068', eyes: 'sottili', eyeColor: '#ffd23a', mouth: 'ghigno', hair: 'calvo', hairColor: '#5a5048', beard: 'baffi', topStyle: 'giacca', top: '#2f4a24', bottom: '#2b2633', shoes: '#3a2414' },
        look: { head: 'tricorno' },
        lines: ['Compro, vendo, trattengo il cinque per cento. È l\'unica tassa onesta dell\'isola.',
            'Hai visto la Bacheca delle Taglie in piazza? Le taglie pagano meglio dei sogni.',
            'Non ho ombra perché l\'ho venduta. Ottimo affare, all\'epoca.'],
        actions: [['baratto', 'Baratta col Mercante'], ['bazar', 'Il banco dei viandanti'], ['bacheca', 'Le tue taglie']],
    },
    custode: {
        name: 'La Custode senza Volto', where: 'Cappella in Rovina', x: 30, z: 58.2, ry: Math.PI, teach: 9,
        app: { sex: 'f', species: 'spettro', build: 'medio', height: 1.1, skin: '#0c0a12', eyes: 'luminosi', eyeColor: '#fff4ea', mouth: 'neutro', hair: 'calvo', hairColor: '#0c0a12', beard: 'nessuna', topStyle: 'veste', top: '#e8e2d6', bottom: '#d8d0c0', shoes: '#c8c0b0' },
        look: { head: 'cappuccio', cape: 'mantello_regale' },
        lines: ['Porta qui ciò che hai raccolto. Io non ho volto, ma vedo tutto quello che sei.',
            'In fondo al cammino c\'è la Rinascita: si torna piccoli, con una stella in più sulla carta.',
            'Una carta Viva l\'ho vista una volta sola. Respirava.'],
        actions: [['altare', "All'Altare"]],
    },
    becchino: {
        name: 'Ossobuco il Becchino', where: 'Cimitero Sommerso', x: -29.6, z: 48.6, ry: Math.PI, teach: 3,
        app: { species: 'scheletro', build: 'snello', height: 0.95, skin: '#e9e2cf', eyes: 'tondi', eyeColor: '#ff6a1a', mouth: 'zanne', hair: 'calvo', hairColor: '#e9e2cf', beard: 'nessuna', topStyle: 'giacca', top: '#2b2633', bottom: '#1e1a22', shoes: '#14101a' },
        look: { head: 'cappuccio', weapon: { type: 'lancia', material: 'ferro', handle: 'legno', gem: 'nessuna', name: 'Vanga' } },
        lines: ['Ogni epitaffio dice quante tombe maledette ci sono intorno. Leggi, poi scava. Oppure scava, poi corri.',
            'Il sabato sera i morti si alzano tutti insieme. Fermateli in tanti, prima che salga il Re.',
            'Le Ossa Antiche le vuole sempre Mastro Brace. Io non chiedo. Lui paga.'],
        actions: [['tombe', 'Il Prato dei Morti'], ['veglia', 'La Veglia dei Morti']],
    },
    spettro: {
        name: 'Lo Spettro del Pedaggio', where: 'Ponte dei Sospiri', x: 2.7, z: -30.6, ry: Math.PI, teach: null,
        app: { species: 'spettro', build: 'robusto', height: 1.12, skin: '#9fb0ff', eyes: 'luminosi', eyeColor: '#7affd8', mouth: 'ghigno', hair: 'cresta', hairColor: '#cfe4ff', beard: 'pizzetto', topStyle: 'tunica', top: '#1a2a5a', bottom: '#141a3a', shoes: '#0e1020' },
        look: { head: 'tricorno', face: 'benda', cape: 'ali' },
        lines: [TOLL_LINES.hello, 'Le risposte giuste le sanno gli abitanti dell\'isola. Chiedi in giro, se ne hai il coraggio.'],
        actions: [['pedaggio', 'Sfida a parole']],
    },
    ratto: {
        name: 'Il Ratto dei Cronisti', where: 'Cortile del Castello', x: -4.6, z: -108.4, ry: Math.PI / 2, teach: 13,
        app: { species: 'ratto', build: 'snello', height: 0.9, skin: '#8a8f96', eyes: 'tondi', eyeColor: '#b8401e', mouth: 'zanne', hair: 'calvo', hairColor: '#6d7177', beard: 'nessuna', topStyle: 'tunica', top: '#5b5e63', bottom: '#4a4d52', shoes: '#d98c8c' },
        look: { torso: 'maglia_sh_bianca' },
        lines: ['Porto i messaggi dei Cronisti e le card che vi spedite. Non le leggo. Quasi mai.',
            'Sali nella Stanza Bianca: se ti siedi in poltrona, si va In Onda! Se non c\'è nessun altro, ti faccio io da spalla.',
            'Il telefono bianco squilla quando vuole lui. Rispondi, se hai coraggio.'],
        actions: [],
    },
    // Libro II: sul molo del Faro Spento
    guardiana: {
        name: 'La Guardiana del Faro', where: 'Il Faro Spento', x: 126.87, z: -132.17, y: 1.25, ry: -0.5176, teach: null,
        app: { sex: 'f', species: 'umano', build: 'snello', height: 1.02, skin: '#a9b2c0', eyes: 'assonnati', eyeColor: '#7affd8', mouth: 'neutro', hair: 'lunghi', hairColor: '#dcdce6', beard: 'nessuna', topStyle: 'veste', top: '#22303a', bottom: '#151a20', shoes: '#0e0c10' },
        look: { head: 'cappuccio', cape: 'mantello_nero' },
        lines: ['Il faro non guidava le navi. Guidava fuori dalla nebbia chi era pronto ad andarsene. Da quando si è spento, nessuno se ne va più.',
            'La porta l\'ho chiusa io, la notte in cui la corona si è spezzata. La chiave l\'ho affidata a un fabbro. Non ricordo più quale.',
            'Lassù qualcosa respira. Io lo sento ogni notte. Tu, adesso, lo vedi.',
            'Il Traghettatore passa una volta al giorno. Non mi porta mai niente: solo gente che chiede dov\'è il ritorno.'],
        actions: [['molo', 'Torna al Molo in barca']],
    },
    // le Terre Nuove: sul portico dello Studio del Geometra (terre.js). Rob il Righello: calvo, la barba rossa, il metro in tasca.
    rob: {
        name: 'Rob il Righello', where: 'Lo Studio del Geometra', x: 106.49, z: 30.8, y: 2.55, ry: -1.976, teach: null,
        app: { species: 'umano', build: 'robusto', height: 1.04, skin: '#e0b894', eyes: 'tondi', eyeColor: '#5a7a9a', mouth: 'sorriso', hair: 'calvo', hairColor: '#b8501e', beard: 'folta', topStyle: 'giacca', top: '#4a5a6e', bottom: '#8a7a5a', shoes: '#3a2a1e' },
        look: {},
        lines: ['Un geometra misura tutto. Le distanze, le quote, gli angoli. Le cose importanti no: quelle si sentono.',
            'Se ti perdi nella nebbia, cerca un caposaldo. Se non lo trovi, mettine uno tu. Poi da lì ricominci.',
            'Il caffè nel thermos, la livella, il metro in tasca. E un panino col salame, che il cantiere mette fame.'],
        actions: [['tavole', 'Le tavole dello studio']],
    },
    // la Stalla delle Nebbie (shared/pet.js, STALLA): cura gli SputnikPet. Porta con sé un seme che non è nessuno dei sette.
    salvia: {
        name: 'Sàlvia', where: 'La Stalla delle Nebbie', x: 29.05, z: 28.43, ry: -2.0, teach: null,
        app: { species: 'elfo', build: 'snello', height: 1.05, skin: '#c8b8a0', eyes: 'sottili', eyeColor: '#c8a0ff', mouth: 'neutro', hair: 'lunghi', hairColor: '#4a5a3a', beard: 'nessuna', topStyle: 'veste', top: '#3a4a2e', bottom: '#2a2a22', shoes: '#1a1410' },
        look: { head: 'cappuccio', face: 'monocolo' },
        lines: ['La nebbia mi ha portato qui, come tutti. Solo che io il mio nome non l\'ho perso: l\'ho lasciato a un cane, perché me lo tenesse.',
            'Le bestie dell\'isola ricordano più di noi. Un corvo ricorda ogni faccia. Un gatto ogni porta. Un fantasmino ricorda di essere stato qualcuno.',
            'Ti chiedi cos\'è questo, appeso al collo? Un seme. No, non è nessuno dei sette. Quando vorrai sentire la storia dell\'ottavo, torna da me.'],
        actions: [['pet', 'La Stalla delle Nebbie']],
    },
    // la Barca Rovesciata, sulla spiaggia a ovest del Molo (shared/mare.js, BARCA: davanti alla bocca della barca)
    retaia: {
        name: 'La Retaia', where: 'La Barca Rovesciata', x: -10.72, z: 89.76, ry: 1.25, teach: null,
        app: { sex: 'f', species: 'umano', build: 'robusto', height: 0.94, skin: '#b9a08c', eyes: 'sottili', eyeColor: '#7fd8ff', mouth: 'ghigno', hair: 'codino', hairColor: '#d8d4cc', beard: 'nessuna', topStyle: 'giacca', top: '#2a3a4a', bottom: '#3a3026', shoes: '#1a1410' },
        look: { torso: 'grembiule', face: 'benda' },
        lines: ['Rammendo reti da quando il mare era dolce. Le canne, invece, le aggiusto da quando il mare è diventato cattivo.',
            'Il Corallo Nero cresce sui pali del molo, dove la luce non arriva. Sale su con i pesci buoni. Portamelo, e la tua canna non tremerà più.',
            'Quella barca lì sopra era di mio marito. L\'ho girata a pancia in su quando non è tornato: così almeno mi ripara dalla pioggia.'],
        actions: [['canna', 'Migliora la canna'], ['diario', 'Il Diario del Naufrago']],
    },
    // Libro III: sulla Riva di Là, oltre il mare aperto
    cartografa: {
        name: 'La Cartografa', where: 'La Riva di Là', x: CAR_X, z: CAR_Z, y: RIVA.deckY - 0.05, ry: RIVA_YAW, teach: null,
        app: { sex: 'f', species: 'umano', build: 'snello', height: 1.0, skin: '#b8b2c4', eyes: 'assonnati', eyeColor: '#ffd27a', mouth: 'neutro', hair: 'codino', hairColor: '#eeeef4', beard: 'nessuna', topStyle: 'giacca', top: '#3a2f22', bottom: '#1e1a16', shoes: '#120e0c' },
        look: { cape: 'mantello_viola' },
        lines: ['Disegno l\'isola da cui venite, a memoria. La nebbia me la cancella ogni mattina. Io la ridisegno ogni sera. Siamo pari.',
            'La lanterna l\'ho accesa appena ho visto il fascio d\'oro. Lo stoppino lo tenevo asciutto da trecento anni: non si sa mai.',
            'Sulla Riva il giorno e la notte si somigliano. Si capisce che è notte perché il pozzo comincia a respirare.'],
        actions: [['molo', 'Torna all\'isola in barca']],
    },
    fornaio: {
        name: 'L\'Uomo Senza Nome', where: 'Il villaggio dei Senza Nome', x: FOR_X, z: FOR_Z, y: 2.2, ry: RIVA_YAW + 2.4, teach: null,
        app: { species: 'umano', build: 'robusto', height: 1.0, skin: '#c2b4a6', eyes: 'assonnati', eyeColor: '#9fb0c8', mouth: 'neutro', hair: 'calvo', hairColor: '#8a8a8a', beard: 'folta', topStyle: 'tunica', top: '#d8d0c0', bottom: '#4a4038', shoes: '#1a1410' },
        look: {},
        lines: ['Impasto. Non c\'è farina, ma le mani se lo ricordano.', 'Qui siamo arrivati tutti con la luce. Poi la luce si è spenta, e abbiamo cominciato a perdere le cose. Prima le piccole.',
            'Hai visto il pozzo? Non guardarci troppo dentro. Ti chiama.'],
        actions: [],
    },
    // Libro IV: la locanda Il Tofu della Nebbia, nel Bosco che Profuma
    lux: {
        name: 'Nonna Lux', where: 'Il Tofu della Nebbia', ...inn('lux'), teach: null,
        app: { sex: 'f', species: 'umano', build: 'robusto', height: 0.92, skin: '#d8b49a', eyes: 'tondi', eyeColor: '#6a4a2a', mouth: 'sorriso', hair: 'codino', hairColor: '#e8e0c8', beard: 'nessuna', topStyle: 'tunica', top: '#7a4a5a', bottom: '#3a2e2a', shoes: '#2a1e18' },
        look: { torso: 'grembiule' },
        lines: ['Siediti. Prima si mangia, poi mi dici come ti chiami. O anche no: il nome non serve, per la minestra.',
            "Un sapore è un ricordo che si può rifare. Basta averlo scritto bene.",
            "Il tofu lo faccio con l'acqua della nebbia, quella che si raccoglie all'alba. Il resto è pazienza."],
        // dopo il Libro V: adesso sai chi è
        after: ['Hai mangiato? Siediti, che ti scaldo qualcosa. Lo so che sei grande. Qui dentro sei sempre piccolo.',
            "Il pane di lontano lontano adesso ha un nome. L'ho scritto io, nel quaderno, col tuo accanto."],
        actions: [['cucina', 'La cucina di Nonna Lux'], ['dispensa', 'La dispensa']],
    },
    ettore: {
        name: 'Ettore', where: 'Il Tofu della Nebbia', ...inn('ettore'), teach: null,
        app: { species: 'umano', build: 'robusto', height: 1.06, skin: '#e0c4b0', eyes: 'fieri', eyeColor: '#6ab0e8', mouth: 'neutro', hair: 'corti', hairColor: '#d9a441', beard: 'pizzetto', topStyle: 'tunica', top: '#4a6a8a', bottom: '#2a3340', shoes: '#1a1e24' },
        look: { torso: 'cotta' },
        lines: ['Avevo giurato di non tornare a casa finché non avessi perso un duello. Poi ho trovato questa panca. Il giuramento può aspettare.',
            'Rina dice che le ho chiesto di sposarmi. Io dico che le ho chiesto indietro la borsa. Forse era la stessa domanda.',
            'Qui dentro non si duella. Regola di Greta. La rispetto: lei fa più paura di un drago.'],
        actions: [],
    },
    rina: {
        name: 'Rina', where: 'Il Tofu della Nebbia', ...inn('rina'), teach: null,
        app: { sex: 'f', species: 'umano', build: 'snello', height: 0.96, skin: '#c8987a', eyes: 'sottili', eyeColor: '#5a8a3a', mouth: 'ghigno', hair: 'lunghi', hairColor: '#3a2414', beard: 'nessuna', topStyle: 'giacca', top: '#5a4a2a', bottom: '#2b2018', shoes: '#1e1612' },
        look: {},
        lines: ["La borsa di Ettore? Ce l'ho ancora. Non gliela ridò: se no non avrebbe più niente da chiedermi.",
            "Ho rubato un po' a tutti, sull'isola. Mai a Nonna Lux. Ci ho provato una volta: mi ha dato da mangiare.",
            'Ho paura di svegliarmi e non ricordarmi perché mi sono fermata. Allora resto sveglia, e mangio.'],
        actions: [],
    },
    nando: {
        name: 'Nando', where: 'Il Tofu della Nebbia', ...inn('nando'), teach: null,
        app: { species: 'umano', build: 'robusto', height: 1.0, skin: '#a8714c', eyes: 'assonnati', eyeColor: '#3a2414', mouth: 'neutro', hair: 'calvo', hairColor: '#1a1210', beard: 'folta', topStyle: 'tunica', top: '#2a4a5a', bottom: '#2b2633', shoes: '#14121a' },
        look: { head: 'cappuccio' },
        lines: ['…', 'La zuppa di oggi è buona. Ci manca il sale. Non dirlo a Lux.',
            'Avevo una barca. Adesso ho una sedia. La sedia non affonda.'],
        actions: [],
    },
    greta: {
        name: 'Greta', where: 'Il Tofu della Nebbia', ...inn('greta'), teach: null,
        app: { sex: 'f', species: 'umano', build: 'robusto', height: 1.02, skin: '#e8c8b0', eyes: 'fieri', eyeColor: '#3a3a5a', mouth: 'neutro', hair: 'codino', hairColor: '#8b1a1a', beard: 'nessuna', topStyle: 'giacca', top: '#5a5462', bottom: '#2a2830', shoes: '#18161c' },
        look: {},
        lines: ['Regola numero uno: in locanda non si duella. Regola numero due: il pane non si spreca. Le altre le scrivo stasera.',
            "Facevo la guardia al Ponte. Ho multato metà dell'isola. Nando due volte.",
            'Non ho paura di dimenticare. Ho paura che dimentichi lui. Per questo gli ricordo le regole.'],
        actions: [],
    },
    pippo: {
        name: 'Pippo', where: 'Il Tofu della Nebbia', ...inn('pippo'), teach: null,
        app: { species: 'umano', build: 'snello', height: 1.04, skin: '#d0a888', eyes: 'tondi', eyeColor: '#8a5a2a', mouth: 'sorriso', hair: 'ciuffo', hairColor: '#6b3a1e', beard: 'nessuna', topStyle: 'giacca', top: '#8a6a2a', bottom: '#3a3020', shoes: '#2a2018' },
        look: {},
        lines: ["Ho venduto un ombrello alla nebbia, una volta. Non l'ha mai usato, ma ha pagato.",
            "Io c'ero, quando Ettore ha conosciuto Rina. E quando Nando è arrivato sotto il ponte. Io c'ero sempre. Strano, no?",
            'Chiedimi pure qualcosa di loro: me la ricordo io. Di me, invece… quello è più difficile.'],
        actions: [],
    },
    // =================================================================
    //  LIBRO V · SIRIKA – L'ISOLA DEL SOLE (era: 'sirika': ci sono solo là)
    // =================================================================
    nonna: {
        name: 'La signora', where: 'La Città dei Sassi', era: 'sirika', x: 46.2, z: 30.6, ry: -1.9, teach: null,
        app: { sex: 'f', species: 'umano', build: 'robusto', height: 0.92, skin: '#d8b49a', eyes: 'tondi', eyeColor: '#6a4a2a', mouth: 'sorriso', hair: 'lunghi', hairColor: '#d8d0bc', beard: 'nessuna', topStyle: 'veste', top: '#3a3550', bottom: '#2a2630', shoes: '#2a1e18' },
        look: {},
        lines: ['Hai mangiato?', 'Le mani si lavano prima, non dopo.', 'Al sole ci si sta col cappello. Lo dico per te, mica per me.'],
        actions: [],
    },
    amico: {
        name: 'Nico', where: 'Il parco giochi', era: 'sirika', x: -29, z: 45.5, ry: 2.4, teach: null,
        app: { species: 'umano', build: 'snello', height: 0.62, skin: '#c8987a', eyes: 'tondi', eyeColor: '#4a3020', mouth: 'sorriso', hair: 'ciuffo', hairColor: '#2a1a10', beard: 'nessuna', topStyle: 'giacca', top: '#3a8a5a', bottom: '#3a5a8a', shoes: '#e8e4dc' },
        look: {},
        lines: ['Facciamo a chi arriva prima al molo?', 'Io da grande faccio il marinaio. O il pompiere. O tutti e due.', "Mia madre dice che sono sempre in mezzo. Io dico che in mezzo si vede meglio."],
        actions: [],
    },
    maestra: {
        name: 'La maestra Ada', where: "L'Anfiteatro", era: 'sirika', x: 0, z: -96, ry: 0, teach: null,
        app: { sex: 'f', species: 'umano', build: 'snello', height: 1.0, skin: '#e8c8b0', eyes: 'sottili', eyeColor: '#3a5a3a', mouth: 'neutro', hair: 'codino', hairColor: '#5a3a2a', beard: 'nessuna', topStyle: 'veste', top: '#8a3a4a', bottom: '#3a2e2a', shoes: '#2a1e18' },
        look: {},
        lines: ['Più forte! Quelli in cima alle gradinate devono sentirti.', 'Lo spettacolo si fa anche se piove. Qui non piove mai, ma si fa lo stesso.', 'Il teatro è un posto dove si dicono le cose vere con le parole degli altri.'],
        actions: [],
    },
    bottegaio: {
        name: 'Il signor Vito', where: 'Il negozietto', era: 'sirika', x: -16, z: 11.5, ry: Math.PI / 2, teach: null,
        app: { species: 'umano', build: 'robusto', height: 1.0, skin: '#c8a080', eyes: 'assonnati', eyeColor: '#3a2414', mouth: 'neutro', hair: 'calvo', hairColor: '#8a8a8a', beard: 'baffi', topStyle: 'giacca', top: '#e8e0d0', bottom: '#3a3a40', shoes: '#2a1e18' },
        look: { torso: 'grembiule' },
        lines: ['Trottole, fionde, palloni, liquirizia. Qui da me c\'è tutto quello che serve a un bambino.', 'I palloni li vendo. Le vetrine le pago io.', 'Tu stai dalla signora dei Sassi? Salutamela.'],
        actions: [],
    },
    negoziante: {
        name: 'Teresa', where: 'Il negozio', era: 'sirika', x: 16, z: 11.5, ry: -Math.PI / 2, teach: null,
        app: { sex: 'f', species: 'umano', build: 'medio', height: 0.98, skin: '#e0b898', eyes: 'luminosi', eyeColor: '#6a4a2a', mouth: 'sorriso', hair: 'lunghi', hairColor: '#1a1210', beard: 'nessuna', topStyle: 'veste', top: '#e8a83a', bottom: '#3a2e2a', shoes: '#8a3a2a' },
        look: {},
        lines: ['Entra, entra, che di qua si sta freschi!', "Cappelli, sandali, costumi: d'estate qui viene tutta l'isola.", 'Tua nonna? Viene il sabato. Prende sempre la stessa stoffa, da quarant\'anni.'],
        actions: [['sirika_shop', 'Le cose di Teresa']],
    },
    barista: {
        name: 'Peppe', where: 'Il chiringuito', era: 'sirika', x: 14.6, z: 34.5, ry: -Math.PI / 2, teach: null,
        app: { species: 'umano', build: 'snello', height: 1.04, skin: '#a8714c', eyes: 'fieri', eyeColor: '#3a2414', mouth: 'sorriso', hair: 'corti', hairColor: '#1a1210', beard: 'pizzetto', topStyle: 'giacca', top: '#f2efe6', bottom: '#2f3d52', shoes: '#e8e4dc' },
        look: {},
        lines: ['Granita di limone o di mandorla? Tutte e due? Ma ti si gela la testa!', 'Da qui vedo tutto il molo. Le barche che arrivano, quelle che partono.', "Il ghiaccio lo porta la barca dell'alba. Se non arriva, si fa la limonata."],
        actions: [['sirika_shop', 'Il bancone del chiringuito']],
    },
};

// --- IN ONDA! (la puntata nella Stanza Bianca) ---
export const ONDA_Q = [
    ['Preferiresti avere sempre la sabbia nelle scarpe o i capelli sempre bagnati?', 'Sabbia nelle scarpe', 'Capelli bagnati'],
    ['Preferiresti parlare con i pesci o capire cosa pensano i ratti?', 'Parlare coi pesci', 'Capire i ratti'],
    ['Preferiresti vivere nella Stanza Bianca senza finestre o nel cimitero con una connessione perfetta?', 'Stanza senza finestre', 'Cimitero connesso'],
    ['Preferiresti duellare con un cucchiaio o scommettere tutto su un pareggio?', 'Il cucchiaio', 'Tutto sul pareggio'],
    ['Preferiresti una mappa che mente o una bussola che piange?', 'Mappa bugiarda', 'Bussola che piange'],
    ['Preferiresti che ogni tua frase finisse in rima o che ogni tuo passo squittisse?', 'Tutto in rima', 'Passi che squittiscono'],
    ['Preferiresti pescare solo stivali per un mese o non pescare niente per un giorno?', 'Un mese di stivali', 'Un giorno a vuoto'],
    ['Preferiresti condurre senza pubblico o fare il pubblico senza conduttori?', 'Conduttore solo', 'Pubblico solo'],
    ['Preferiresti essere famoso per un duello perso o sconosciuto con cento vinti?', 'Famoso per la sconfitta', 'Cento vittorie in silenzio'],
    ['Preferiresti un fantasma come coinquilino o un ratto come capo?', 'Il fantasma', 'Il ratto'],
    ['Preferiresti tirare palle di fango per sempre o non poterne tirare mai più?', 'Fango per sempre', 'Mai più fango'],
    ['Preferiresti prevedere solo il meteo o ricordare solo le tue figuracce?', 'Il meteo', 'Le figuracce'],
    ['Preferiresti una spada che canta o uno scudo che si lamenta?', 'Spada che canta', 'Scudo lamentoso'],
    ['Preferiresti ricevere una card al giorno da uno sconosciuto o una lettera all\'anno da un amico?', 'Card dallo sconosciuto', 'Lettera dall\'amico'],
    ['Preferiresti mangiare solo pane raffermo o solo pesce crudo della laguna?', 'Pane raffermo', 'Pesce crudo'],
    ['Preferiresti che la musica di battaglia partisse ogni volta che entri in una stanza o mai più?', 'Sempre', 'Mai più'],
    ['Preferiresti essere sempre in anticipo di un\'ora o in ritardo di cinque minuti?', 'Un\'ora prima', 'Cinque minuti dopo'],
    ['Preferiresti un\'isola senza nebbia o un\'isola senza luna?', 'Senza nebbia', 'Senza luna'],
    ['Preferiresti registrare una puntata al giorno o una sola, ma perfetta?', 'Una al giorno', 'Una perfetta'],
    ['Preferiresti dormire nel letto della Stanza Bianca o sulla barchetta del Molo?', 'Il letto', 'La barchetta'],
    ['Preferiresti conoscere tutte le Parole di Runa o tutte le risposte dello Spettro del Pedaggio?', 'Le Parole di Runa', 'Le risposte'],
    ['Preferiresti indossare per sempre la felpa o per sempre la Corona Spettrale?', 'La felpa', 'La corona'],
    ['Preferiresti volare a due metri da terra o diventare invisibile solo quando nessuno guarda?', 'Volare basso', 'Invisibile a vuoto'],
    ['Preferiresti un duello all\'ultimo colpo o una discussione all\'ultima parola?', 'L\'ultimo colpo', 'L\'ultima parola'],
    ['Preferiresti sapere sempre l\'ora o sapere sempre che tempo farà fra un\'ora?', 'Sempre l\'ora', 'Il meteo fra un\'ora'],
    ['Preferiresti che Mastro Brace ti forgiasse una chiave o una corona?', 'Una chiave', 'Una corona'],
    ['Preferiresti che ti ricordassero tutti per una cosa sola o uno solo per tutto?', 'Da tutti, per una cosa', 'Da uno, per tutto'],
    ['Preferiresti un Nome Vero lunghissimo o un soprannome che nessuno sa spiegare?', 'Il nome lungo', 'Il soprannome'],
    ['Preferiresti scavare sempre la tomba sbagliata o leggere sempre l\'epitaffio al contrario?', 'La tomba sbagliata', 'L\'epitaffio al contrario'],
    ['Preferiresti che i pesci ti rispondessero o che le bottiglie arrivassero vuote?', 'Pesci parlanti', 'Bottiglie vuote'],
    ['Preferiresti ballare a ogni vittoria o piangere a ogni sconfitta?', 'Ballare', 'Piangere'],
    ['Preferiresti che il telefono bianco squillasse ogni ora o mai più?', 'Ogni ora', 'Mai più'],
    ['Preferiresti avere la faccia della Custode o la voce dello Spettro?', 'Nessuna faccia', 'La sua voce'],
    ['Preferiresti un giorno di sole lungo una settimana o una notte lunga un mese?', 'Una settimana di sole', 'Un mese di notte'],
];
export const ONDA_PLOT = [
    'Il Ratto del Bazar è in realtà tre ratti, uno sopra l\'altro, dentro un mantello.',
    'La luna sopra l\'isola è sempre la stessa da quando il castello è sprofondato.',
    'Mastro Brace compra tutto al Bazar e ci mette sopra la sua firma.',
    'Le carpe della laguna votano alle elezioni dei fantasmi.',
    'La Custode senza Volto ha una faccia, ma la tiene in un cassetto.',
    'I quadri del castello cambiano da soli perché i Cronisti li sostituiscono di notte.',
    'Il Traghettatore non sa nuotare.',
    'Il Re Annegato si è annegato apposta, per non pagare le tasse.',
    'Sotto il Cerchio di Pietre c\'è una cantina piena di spade di legno.',
    'La nebbia esce da una macchina nascosta nel mastio.',
    'La chiave che forgia Mastro Brace apre il cassetto della Stanza Bianca.',
    'Ossobuco il Becchino ha scavato la propria tomba e ci dorme dentro il martedì.',
    'Lo Spettro del Pedaggio scrive gli insulti la notte, su un quaderno a righe.',
    'Le bottiglie del Molo le butta in mare il Traghettatore, dall\'altra parte della laguna.',
];

// --- LE TAVOLETTE DELLA CRONACA (una per seme, nascoste fra i muretti) ---
export const TABLETS = {
    fuoco: { name: 'Tavoletta della Brace', x: -27.5, z: 3.5, text: 'Il primo seme cadde nella forgia del mondo e la accese. Il Fuoco non chiede permesso: consuma, e da ciò che consuma rinasce. Chi porta il suo seme vive due volte, ma brucia anche la seconda.' },
    ghiaccio: { name: 'Tavoletta della Brina', x: -9.5, z: -25.5, text: 'Il secondo seme si posò sull\'acqua e la fermò. Il Ghiaccio aspetta: non attacca per primo e non perdona per secondo. Sotto la sua crosta la laguna custodisce ancora i segreti del re.' },
    palude: { name: 'Tavoletta della Radice', x: 46, z: 22, text: 'Il terzo seme sprofondò nel fango e ne fece un giardino. La Palude cresce dove gli altri marciscono. Le sue radici arrivano fino alle fondamenta del castello, e lo tengono a galla.' },
    pietra: { name: 'Tavoletta del Masso', x: 9.5, z: -81, text: 'Il quarto seme cadde sulla roccia e ci rimase. La Pietra è il seme più paziente: il castello è fatto di lei. Il Fuoco la odia, perché non riesce a consumarla.' },
    tempesta: { name: 'Tavoletta del Tuono', x: -52, z: 24, text: 'Il quinto seme non toccò mai terra. Rimbalzò fra le nuvole e diventò Tempesta. Non sta mai ferma, ed è per questo che il Ghiaccio non riesce a fermarla.' },
    spettro: { name: 'Tavoletta dell\'Eco', x: -45.5, z: 33.5, text: 'Il sesto seme cadde dove era morto qualcuno, e ne prese la voce. Lo Spettro ricorda ogni cosa, ogni duello, ogni nome. La Palude lo detesta, perché lei per crescere deve dimenticare.' },
    fango: { name: 'Tavoletta della Melma', x: -6.5, z: 83, text: 'Il settimo seme cadde nel fango e non germogliò: divenne il fango stesso. Nessuno lo teme e nessuno lo comanda. La notte in cui la corona fu completa fu lui a spezzarla. Il re aveva dimenticato che il fango sta sotto a tutto.' },
};
export const TABLET_REWARD = 'Sul retro dell\'ultima tavoletta qualcuno ha inciso una ricetta: Brace e Masso, in un martello.';

// --- IL TELEFONO BIANCO: missioni segrete ---
export const MISSIONS = {
    fango: { text: 'Infanga tre viandanti con le palle di fango.', kind: 'mud', n: 3 },
    stivale: { text: 'Pesca lo Stivale del Traghettatore. E non dirglielo.', kind: 'fishId', id: 'stivale', n: 1 },
    tombe: { text: 'Scava tre tombe nel Cimitero Sommerso.', kind: 'dig', n: 3 },
    scommessa: { text: 'Vinci una scommessa nell\'Arena.', kind: 'bet', n: 1 },
    canto: { text: 'Arriva a 8 note nel Canto delle Pietre.', kind: 'canto', n: 8 },
    pedaggio: { text: 'Batti lo Spettro del Pedaggio a parole.', kind: 'toll', n: 1 },
};
export const PHONE_LINES = ['«Pronto? Non dire il tuo nome. Ascolta soltanto.»', '«Ti chiamo dalla nebbia. Ho un lavoro per te.»', '«Sono i Cronisti. Cioè, no. Non siamo noi. Senti qua.»'];

// --- I QUADRI DEL CORTILE ---
// Fotogrammi presi dai video del canale YouTube @SputnikHomies
export const QUADRI = [
    { file: 'q01.jpg', video: '5W3Q_vCkPvg', title: 'EP 10 — Inazuma Eleven, Nicknames e Acquedotti' },
    { file: 'q02.jpg', video: 'D-pDWdZF99s', title: 'EP 13 — Preferiresti essere gay o Vannacci?' },
    { file: 'q03.jpg', video: '08vo4JMP2D8', title: 'Ep. 11 — Complotti contro i supermercati' },
    { file: 'q04.jpg', video: 'isfXnCLVDtw', title: 'EP 7 — Tanti fatti (con ospiti)' },
    { file: 'q05.jpg', video: 'lRMVztSat5I', title: 'EP 12 — Fobie e giochi di parole' },
    { file: 'q06.jpg', video: 'C991RgwapOQ', title: 'Ep. 8 — Parte 2' },
    { file: 'q07.jpg', video: 'R0fcm0J_I6I', title: 'Ep. 9 — Il tempo di una lasagna' },
    { file: 'q08.jpg', video: 'Tb3u5JmWzOw', title: 'EP 10 — Parte 2' },
    { file: 'q09.jpg', video: 'LTYQOfOo6Ds', title: 'Ep. 11 — Complotti contro i superpoteri' },
    { file: 'q10.jpg', video: 'ZheIILSYCWE', title: 'EP 12 — Fobie e giochi di parole, Parte 2' },
    { file: 'q11.jpg', video: 'mw6FeyVxTCM', title: 'Ep. 8 — Parte 1' },
    { file: 'q12.jpg', video: 'D-pDWdZF99s', title: 'EP 13 — Preferiresti essere gay o Vannacci?' },
    { file: 'q13.jpg', video: 'isfXnCLVDtw', title: 'EP 7 — Tanti fatti (con ospiti)' },
    { file: 'q14.jpg', video: '5W3Q_vCkPvg', title: 'EP 10 — Inazuma Eleven, Nicknames e Acquedotti' },
    { file: 'q15.jpg', video: 'lRMVztSat5I', title: 'EP 12 — Fobie e giochi di parole' },
    { file: 'q16.jpg', video: 'C991RgwapOQ', title: 'Ep. 8 — Parte 2' },
];

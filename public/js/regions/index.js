// =====================================================================
//  LE REGIONI DELLA MAPPA
//  Ogni regione è un modulo a parte: il browser lo scarica solo quando
//  il giocatore si avvicina (import dinamico) e lo libera quando si
//  allontana. Qui si aggiungono le zone nuove del Libro II.
// =====================================================================
import { WORLD } from '../world.js';
import { RIVA } from '../shared/riva.js';
import { BOSCO } from '../shared/bosco.js';
import { QUALITY } from '../shared/quality.js';
import { MOLO_DECK } from '../shared/molo.js';
import { DOORS } from '../shared/piazza.js';
import { ISOLA } from '../shared/sirika.js';

const SHOP_HD = { forgia: 'Forgia HD', sartoria: 'Sartoria HD' };

export function registerRegions(stream, app) {
    // il Molo in alta definizione (modelli Blender): Telefono non lo scarica mai, resta il pontile di sempre
    if (QUALITY[app.quality]?.moloHD) {
        const tier = app.quality;
        stream.region('Molo HD', { x: MOLO_DECK.x - 5, z: (MOLO_DECK.z0 + MOLO_DECK.z1) / 2 }, 20, async () => {
            const { buildMolo } = await import('./molo.js');
            return buildMolo(app, tier);
        });
        // la Piazza in alta definizione: muretti, obelisco, bracieri, gusci delle botteghe, lastricato con le pozzanghere
        stream.region('Piazza HD', { x: 0, z: 12 }, 30, async () => {
            const { buildPiazza } = await import('./piazza.js');
            return buildPiazza(app, tier);
        }, { era: 'oggi' });
        // gli interni delle botteghe in alta definizione: arrivano a 25 m dalla porta, si cambiano quando sei fuori
        for (const [id, D] of Object.entries(DOORS)) {
            stream.region(SHOP_HD[id], { x: D.x, z: D.z }, 0, async () => {
                const { buildBottega } = await import('./bottega.js');
                return buildBottega(app, tier, id);
            }, { near: 25, era: 'oggi' });
        }
    }
    // Il Faro Spento: lo scoglio a nord-est, ci si arriva con la barca del Traghettatore
    const F = WORLD.FARO;
    // raggio largo: il fascio del faro si vede da quasi tutta la laguna
    stream.region('Faro Spento', { x: F.x, z: F.z }, F.r + 80, async () => {
        const { buildFaro } = await import('./faro.js');
        return buildFaro(app);
    }, { era: 'oggi' });
    // la Secca del Relitto: il banco di sabbia a sud-ovest, con la barca arenata del Traghettatore
    const R = WORLD.RELITTO;
    stream.region('Secca del Relitto', { x: R.x, z: R.z }, R.r + 60, async () => {
        const { buildRelitto } = await import('./relitto.js');
        return buildRelitto(app);
    }, { era: 'oggi' });
    // Libro III · la Riva di Là: oltre il mare aperto, lungo il fascio del faro (ci si arriva solo in barca)
    stream.region('Riva di Là', { x: RIVA.x, z: RIVA.z }, 85, async () => {
        const { buildRiva } = await import('./riva.js');
        return buildRiva(app);
    }, { era: 'oggi' });
    // Libro IV · il Bosco che Profuma: a ovest, oltre il collo di terra (ci si arriva a piedi)
    stream.region('Bosco che Profuma', { x: BOSCO.x, z: BOSCO.z }, BOSCO.r + 70, async () => {
        const { buildBosco } = await import('./bosco.js');
        return buildBosco(app);
    }, { era: 'oggi' });
    // Libro V · Sirika, l'isola del sole: la stessa isola tanto tempo fa (anfiteatro, parco, negozi, la Città dei Sassi)
    stream.region('Sirika', { x: ISOLA.MAIN.x, z: ISOLA.MAIN.z }, 90, async () => {
        const { buildSirika } = await import('./sirika.js');
        return buildSirika(app, app.quality);
    }, { era: 'sirika' });
}

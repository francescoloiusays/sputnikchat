// =====================================================================
//  GLI ABITANTI DELL'ISOLA
//  Il Traghettatore, Mastro Brace, la Sarta, il Mercante, la Custode,
//  il Becchino, lo Spettro del Pedaggio e il Ratto dei Cronisti.
//  Stanno al loro posto, ti guardano quando ti avvicini e parlano con E.
// =====================================================================
import { Character } from './character.js';
import { NPCS } from './shared/lore.js';
import { npcName } from './shared/sirika.js';
import { robGone } from './rob-ui.js';
import { characterLod } from './engine/stream.js';

const lerpAngle = (a, b, t) => { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

export class Npcs {
    constructor(app) {
        this.app = app;
        this.list = [];
        const W = app.world;
        for (const [id, N] of Object.entries(NPCS)) {
            const ch = new Character(N.app, N.look || {}, { name: N.name, sub: N.where, color: '#c9a0ff' });
            const y = N.y ?? W.groundAt(N.x, N.z);   // chi sta in barca ha la sua altezza
            ch.root.position.set(N.x, y, N.z);
            ch.root.rotation.y = N.ry;
            app.scene.add(ch.root);
            W.addCirc(N.x, N.z, 0.38, y - 0.5, y + 1.9, { era: N.era || 'oggi' });   // Libro V: chi sta su Sirika c'è solo là
            // Rob, dopo la grande cena, non c'è più: non gli si parla
            const it = { id: 'npc', npc: id, x: N.x + Math.sin(N.ry) * 1.1, z: N.z + Math.cos(N.ry) * 1.1, y, r: 2.4, label: `Parla con ${N.name}`, era: N.era || 'oggi', when: id === 'rob' ? () => !robGone(app) : undefined };
            W.interactables.push(it);
            this.list.push({ id, N, ch, it, name: N.name, ry: N.ry, talkT: 0 });
        }
    }
    // gesto di saluto quando gli parli
    greet(id) {
        const n = this.list.find(x => x.id === id);
        if (n) { n.ch.play('saluta', 2); n.talkT = 4; }
    }
    update(dt, player, camPos) {
        const era = this.app.world.era;
        for (const n of this.list) {
            // Libro V: ognuno nel suo tempo (la signora, Nico, la maestra… solo su Sirika; gli altri solo oggi)
            if ((n.N.era || 'oggi') !== era) { n.ch.root.visible = false; if (n.ch.tag) n.ch.tag.visible = false; continue; }
            const p = n.ch.root.position, d = camPos.distanceTo(p);
            // lontani: non si disegnano nemmeno (ogni personaggio sono ~30 pezzi)
            // Rob se n'è andato, dopo la cena: per chi l'ha vissuta, il portico resta vuoto
            n.ch.root.visible = d < 70 && !(n.id === 'rob' && robGone(this.app));
            characterLod(n.ch, d);
            if (d > 70) { if (n.ch.tag) n.ch.tag.visible = false; continue; }
            // Libro V: la signora, quando ti dice il suo nome, diventa Nonna Lux anche sopra la testa
            const name = npcName(n.id, this.app.me?.libro2) || n.N.name;
            if (name !== n.name) { n.name = name; n.ch.setNameTag(name, n.N.where, '#c9a0ff'); n.it.label = `Parla con ${name}`; }
            const dp = Math.hypot(player.x - p.x, player.z - p.z);
            // chi è seduto al tavolo (i clienti della locanda) resta girato verso il tavolo
            const want = dp < 6 && !n.N.sit ? Math.atan2(player.x - p.x, player.z - p.z) : n.N.ry;
            n.ry = lerpAngle(n.ry, want, Math.min(1, dt * 3));
            n.ch.root.rotation.y = n.ry;
            n.ch.state = n.N.sit ? 'sit' : 'idle';
            if (n.ch.tag) n.ch.tag.visible = d < 26;
            n.talkT = Math.max(0, n.talkT - dt);
            n.ch.update(dt);
        }
    }
}

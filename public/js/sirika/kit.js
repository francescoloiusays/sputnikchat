// =====================================================================
//  LIBRO V · IL KIT DI SIRIKA
//  Gli attrezzi comuni a tutti gli edifici di Sirika: materiali chiari e
//  caldi (pietra calcarea, calce, tufo, cotto, legno, il blu del mare),
//  i pezzi fermi fusi per materiale (poche chiamate di disegno), i muri
//  che fermano il giocatore, le luci, le insegne, le cose da toccare.
//  Tutto quello che aggiunge al mondo lo toglie nel dispose: la regione
//  'Sirika' si scarica quando l'isola torna all'epoca di oggi.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PAL = {
    pietra: '#e3d5b8', calce: '#f4eee3', tufo: '#d6bd92', cotto: '#c26a40', legno: '#8a5a3a', legnoChiaro: '#b98a5a',
    mare: '#3a7ab8', cielo: '#8fc4e8', verde: '#4f8a4a', erba: '#6a9a4a', sabbia: '#e8d4a8', ferro: '#3a3a40',
    giallo: '#e8c547', rosso: '#c8403a', bianco: '#fbf8f2', ombra: '#5a4a3a',
};

const drop = (arr, items) => { for (const x of items) { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); } };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export function makeKit(app, group, tier) {
    const W = app.world;
    const alta = !!W.alta;
    const mats = new Map(), buckets = new Map(), cols = [], its = [], ticks = [], disp = [], interiors = [], people = [];

    // un materiale per colore (e opzioni): condiviso fra tutti i pezzi dello stesso colore
    const mat = (c, o = {}) => {
        if (c && c.isMaterial) return c;
        const k = c + JSON.stringify(o);
        if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, ...o }));
        return mats.get(k);
    };
    const ground = (x, z) => W.terrainAt(x, z);
    const xf = (geo, x, y, z, ry = 0, o = {}) => {
        _e.set(o.rx || 0, ry, o.rz || 0);
        _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
        return geo.applyMatrix4(_m);
    };
    // un pezzo fermo: finisce fuso con gli altri dello stesso materiale (finish); o.to: un gruppo suo (coordinate locali)
    const add = (geo, c, x, y, z, ry = 0, o = {}) => {
        const m = mat(c, o.mat), to = o.to || group, key = m.uuid + to.uuid;
        let b = buckets.get(key);
        if (!b) buckets.set(key, (b = { m, to, geos: [], shadow: o.shadow !== false }));
        const g = xf(geo, x, y, z, ry, o);
        b.geos.push(g.index ? g.toNonIndexed() : g);
        if (g.index) g.dispose();
    };
    // un pezzo a sé (si muove, ha una texture sua, o fa parte di un interno)
    const mesh = (geo, c, x, y, z, ry = 0, parent = group, o = {}) => {
        const m = new THREE.Mesh(geo, mat(c, o.mat));
        m.position.set(x, y, z); m.rotation.set(o.rx || 0, ry, o.rz || 0);
        if (o.sx || o.sy || o.sz) m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
        m.castShadow = o.shadow !== false; m.receiveShadow = true;
        parent.add(m); disp.push(geo); return m;
    };
    // scatola con la base a quota y (la quota del pavimento, non del centro)
    const box = (w, h, d, c, x, y, z, ry = 0, o = {}) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry, o);
    const cyl = (rt, rb, h, c, x, y, z, seg = 12, o = {}) => add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y + h / 2, z, o.ry || 0, o);
    // i muri: fermano il giocatore solo su Sirika (era) e se ne vanno col dispose
    const wall = (x, z, w, d, y0, y1, ry = 0, o = {}) => { W.addBox(x, z, w, d, y0, y1, ry, { era: 'sirika', ...o }); cols.push(W.colliders[W.colliders.length - 1]); };
    const post = (x, z, r, y0, y1, o = {}) => { W.addCirc(x, z, r, y0, y1, { era: 'sirika', ...o }); cols.push(W.colliders[W.colliders.length - 1]); };
    // muro visibile e solido insieme
    const solid = (w, h, d, c, x, y, z, ry = 0, o = {}) => { box(w, h, d, c, x, y, z, ry, o); wall(x, z, w, d, y - 0.3, y + h, ry); };
    // una luce calda vera (la rotazione delle luci accende solo le più vicine) e il suo bagliore
    const lamp = (x, y, z, color = '#ffc070', I = 10, dist = 10, parent = group, glow = true) => {
        const l = new THREE.PointLight(color, I, dist, 1.6);
        l.position.set(x, y, z); parent.add(l);
        if (glow) {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.glowTex, color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
            s.position.set(x, y, z); s.scale.set(1.1, 1.1, 1); parent.add(s); disp.push(s.material);
        }
        return l;
    };
    // un'insegna dipinta (canvas): testo su fondo, incorniciata
    const signTex = (text, bg = PAL.mare, fg = PAL.bianco, w = 512, h = 160, font = '700 64px Almendra, serif') => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.strokeStyle = fg; g.globalAlpha = 0.7; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.globalAlpha = 1;
        g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 4);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        disp.push(t); return t;
    };
    const sign = (text, x, y, z, ry, sw = 2.4, sh = 0.75, bg, fg, parent = group) => {
        const t = signTex(text, bg, fg);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 }));
        m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); disp.push(m.geometry, m.material);
        return m;
    };
    // una cosa da toccare: c'è solo su Sirika
    const it = (o) => { const x = { era: 'sirika', r: 2, ...o }; W.interactables.push(x); its.push(x); return x; };
    const tick = (fn) => { W.animated.push(fn); ticks.push(fn); };
    const interior = (I) => { const x = app.interiors?.add({ era: 'sirika', ...I }); if (x) { x.off = W.era !== 'sirika'; interiors.push(x); } return x; };

    // un edificio in coordinate sue: gruppo girato di ry in (x, y, z), con pezzi, muri e luci in coordinate locali
    // (come per le botteghe: rotation.y = ry, i muri col segno opposto)
    // le impronte degli edifici [x0, z0, x1, z1]: lì dentro niente erba di oggi né alberi (sirika/alberi.js)
    const foot = [];
    const clear = (x, z, w, d, ry = 0) => {
        const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
        foot.push([x - hw, z - hd, x + hw, z + hd]);
    };
    const inFoot = (x, z, m = 0) => foot.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);

    const frame = (x, y, z, ry = 0, parent = group) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
        const c = Math.cos(ry), s = Math.sin(ry);
        const L = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
        const F = {
            g, L, y,
            box: (w, h, d, col, lx, ly, lz, rl = 0, o = {}) => box(w, h, d, col, lx, ly, lz, rl, { ...o, to: g }),
            cyl: (rt, rb, h, col, lx, ly, lz, seg = 12, o = {}) => cyl(rt, rb, h, col, lx, ly, lz, seg, { ...o, to: g }),
            add: (geo, col, lx, ly, lz, rl = 0, o = {}) => add(geo, col, lx, ly, lz, rl, { ...o, to: g }),
            wall: (lx, lz, w, d, y0, y1, rl = 0, o = {}) => { const [wx, wz] = L(lx, lz); wall(wx, wz, w, d, y + y0, y + y1, -(ry + rl), o); },
            post: (lx, lz, r, y0, y1, o = {}) => { const [wx, wz] = L(lx, lz); post(wx, wz, r, y + y0, y + y1, o); },
            solid: (w, h, d, col, lx, ly, lz, rl = 0, o = {}) => { F.box(w, h, d, col, lx, ly, lz, rl, o); F.wall(lx, lz, w, d, ly - 0.3, ly + h, rl); },
            lamp: (lx, ly, lz, color, I, dist, glow = true) => lamp(lx, ly, lz, color, I, dist, g, glow),
            sign: (text, lx, ly, lz, rl, sw, sh, bg, fg) => sign(text, lx, ly, lz, rl, sw, sh, bg, fg, g),
            mesh: (geo, col, lx, ly, lz, rl = 0, o = {}) => mesh(geo, col, lx, ly, lz, rl, g, o),
            world: (lx, lz) => L(lx, lz),
            clear: (lx, lz, w, d, rl = 0) => { const [wx, wz] = L(lx, lz); clear(wx, wz, w, d, ry + rl); },
        };
        return F;
    };

    // fonde i pezzi fermi: una mesh per materiale
    const finish = () => {
        for (const b of buckets.values()) {
            if (!b.geos.length) continue;
            const g = mergeGeometries(b.geos);
            for (const x of b.geos) x.dispose();
            if (!g) continue;
            g.computeBoundingSphere();
            const m = new THREE.Mesh(g, b.m);
            m.castShadow = b.shadow; m.receiveShadow = true;
            b.to.add(m); disp.push(g);
        }
        buckets.clear();
        W.sirikaHoles = foot.slice();
        if (W.era === 'sirika') W.grass?.setHoles(W.sirikaHoles, 'sirika');
    };
    const dispose = () => {
        drop(W.colliders, cols); drop(W.interactables, its); drop(W.animated, ticks);
        for (const I of interiors) app.interiors?.remove(I);
        for (const p of people) p.dispose?.();
        for (const d of disp) d.dispose?.();
        for (const m of mats.values()) m.dispose();
        cols.length = its.length = ticks.length = 0;
        W.sirikaHoles = []; W.grass?.setHoles([], 'sirika');
    };
    return { app, W, group, tier, alta, PAL, mat, ground, add, mesh, box, cyl, wall, post, solid, lamp, sign, signTex, it, tick, interior, frame, people, disp, finish, dispose, drop, foot, clear, inFoot };
}

# =====================================================================
#  LA PIAZZA E I GUSCI DELLE BOTTEGHE, costruiti da codice
#  (run.sh tools/blender/piazza.py public/models/piazza)
#  Nodi del GLB (ognuno con _LOD0/1/2, tranne i piani e le ancore):
#    muretti, obelisco, bracieri     → coordinate del mondo (come world.js buildPlaza)
#    tabellone_1, tabellone_2        → piani vuoti per la classifica (lbTex), mondo
#    gemma, fuoco_1..4               → ancore (nodi vuoti), mondo
#    cornice_specchio                → locale allo specchio (rotation.y -2,2), vetro libero
#    forgia_guscio, sartoria_guscio  → locali alla bottega (come S.grp): la metà esterna
#                                      dei muri (da 3,35 a 3,5), tetto, porta, cornici
#    <bottega>_finestra_1/2          → piani per l'interior mapping, UV 0..1, locali
#    <bottega>_insegna               → ancora per l'insegna su canvas, locale
#  Il tetto ha il materiale «tetto»: la regione ci mette la neve (addSnowCover).
# =====================================================================
import os
import sys
import math
import random
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import bmesh
from mathutils import Vector
import common as C
from molo import Mesh, box, cyl, tube, rock, at, plain, shade
from botteghe import mat, darkened, Mats, lathe, SW, SD, SH, DOOR, DOORH, WIN_X, WIN_Y, WIN, SKIN, IN_X, IN_Z

P = dict(x=0.0, z=14.0, r=11.0, h=1.5)                 # WORLD.PLAZA in world.js
MIRROR = dict(x=13.0, z=2.0)
SHOPS = {'forgia': dict(x=-21.0, z=10.0, ry=math.pi / 2, h=1.6), 'sartoria': dict(x=21.0, z=10.0, ry=-math.pi / 2, h=1.6)}
OUT_X, OUT_Z = SW / 2, SD / 2                           # facce esterne dei muri
SH_X, SH_Z = IN_X + SKIN, IN_Z + SKIN                   # dove finisce la pelle interna (Task 5)
PITCH, OVER = 0.65, 0.6                                 # pendenza del tetto (tan) e sporto
EX, EZ = OUT_X + OVER, OUT_Z + OVER
EAVE_Y = 3.85 - PITCH * OVER
TIERS = [('splendida', 1024, 512), ('leggera', 512, 256)]


def jshash(x, y):
    """hash(x, y) di world.js (Math.imul a 32 bit)."""
    u = lambda v: v & 0xffffffff
    h = u(u(x * 374761393) + u(y * 668265263))
    h = u((h ^ (h >> 13)) * 1274126177)
    h ^= h >> 16
    return h / 4294967296


# --- MATERIALI -----------------------------------------------------------
def materials(res):
    return {
        'pietra': C.pbr_material('muro_pietra', 'stacked_stone_wall', res),
        'intonaco': C.pbr_material('intonaco_esterno', 'plaster_stone_wall_01', res),
        'zoccolo': darkened('zoccolo', 'stacked_stone_wall', res, 0.62),
        'conci': C.pbr_material('pietra_squadrata', 'monastery_stone_floor', res),
        'tetto': darkened('tetto', 'roof_slates_02', res, 0.72),
        'legno': C.pbr_material('legno', 'wood_planks_grey', res),
        'ferro': C.pbr_material('ferro', 'rusty_metal_02', res, metallic=0.6),
        'ottone': mat('ottone', lambda: plain('ottone', (0.91, 0.72, 0.36), 0.28, metal=1.0)),
        'colmo': mat('colmo', lambda: plain('colmo', (0.07, 0.065, 0.07), 0.8)),
        'brace': mat('brace', lambda: plain('brace', (0.08, 0.03, 0.01), 0.7, emit=(1.0, 0.33, 0.07), strength=5.0)),
        'finestra': mat('finestra', lambda: plain('finestra', (0.5, 0.4, 0.3), 0.2)),
        'tabellone': mat('tabellone', lambda: plain('tabellone', (0.1, 0.06, 0.12), 0.8)),
    }


# --- I MURETTI ------------------------------------------------------------
def muretti(M, R):
    m = Mesh(); k = Mats()
    st, cp = k(M['pietra']), k(M['conci'])
    segs = 14
    for i in range(segs):
        if i % 7 in (0, 3, 5):
            continue
        a = i / segs * 2 * math.pi + math.pi / segs
        Rr = P['r'] + 0.4
        x, z = P['x'] + math.cos(a) * Rr, P['z'] + math.sin(a) * Rr
        L = 2 * Rr * math.sin(math.pi / segs) * 0.92
        h = 0.55 + jshash(i, 3) * 0.35
        ry = -a + math.pi / 2
        A = lambda px, py, pz, **r: at(x, 0, z, ry=ry) @ at(px, py, pz, **r)
        # il corpo, un po' interrato, più largo alla base
        t = box((L, h + 0.3, 0.5), tile=1.6, long_axis=0, bevel=0.03)
        for v in t.verts:
            if v.co.y < 0:
                v.co.z *= 1.12
        m.add(t, st, M=A(0, P['h'] + h / 2 - 0.15, 0))
        # le coperte: lastre irregolari, una accanto all'altra
        s = -L / 2
        while s < L / 2 - 0.05:
            w = min(L / 2 - s, R.uniform(0.38, 0.7))
            m.add(box((w - 0.015, R.uniform(0.07, 0.1), 0.6), tile=1.2, voff=(R.random(), R.random()), bevel=0.012, long_axis=0), cp,
                  M=A(s + w / 2, P['h'] + h + 0.035, R.uniform(-0.02, 0.02), ry=R.uniform(-0.03, 0.03), rz=R.uniform(-0.02, 0.02)))
            s += w
    return m.obj('muretti', k.list)


# --- L'OBELISCO -----------------------------------------------------------
def obelisco(M):
    m = Mesh(); k = Mats()
    cp, fe, br = k(M['conci']), k(M['ferro']), k(M['ottone'])
    y0 = P['h']
    A = lambda px, py, pz, **r: at(P['x'], y0, P['z']) @ at(px, py, pz, **r)
    for i, (w, hh) in enumerate(((3.0, 0.16), (2.6, 0.18), (2.2, 0.2))):      # tre gradini
        yb = sum(x[1] for x in ((3.0, 0.16), (2.6, 0.18), (2.2, 0.2))[:i])
        m.add(box((w, hh, w), tile=1.5, bevel=0.02), cp, M=A(0, yb + hh / 2, 0))
    b0 = 0.54
    m.add(box((1.5, 0.3, 1.5), tile=1.5, bevel=0.03), cp, M=A(0, b0 + 0.15, 0))   # il plinto
    # il fusto: tronco di piramide come il vecchio (lato 1,34 in basso, 0,78 in alto), più la punta
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    ya, yb, ha, hb = 0.84, 5.8, 0.672, 0.389
    lo = [t.verts.new((sx * ha, ya, sz * ha)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    hi = [t.verts.new((sx * hb, yb, sz * hb)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    tip = t.verts.new((0, 6.15, 0))
    for j in range(4):
        j2 = (j + 1) % 4
        f = t.faces.new([lo[j], lo[j2], hi[j2], hi[j]])
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = ((c.x if j % 2 == 0 else c.z) / 1.5, c.y / 1.5)
        f = t.faces.new([hi[j], hi[j2], tip])
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = ((c.x if j % 2 == 0 else c.z) / 1.5, c.y / 1.5)
    m.add(t, cp, M=A(0, 0, 0))
    hw = lambda y: ha + (hb - ha) * (y - ya) / (yb - ya)
    for y in (1.25, 4.3, 5.55):                                                 # fasce scolpite
        w = 2 * hw(y) + 0.06
        m.add(box((w, 0.07, w), tile=1.5, bevel=0.015), cp, M=A(0, y, 0))
    # le iscrizioni sui fianchi (x): righe di lettere incise come solchi
    for s in (-1, 1):
        for row in range(4):
            y = 1.6 + row * 0.22
            n = 7 - row
            for c in range(n):
                zz = (c - (n - 1) / 2) * 0.12
                m.add(box((0.02, 0.1, 0.06), tile=0.5, bevel=0.004), cp, M=A(s * (hw(y) + 0.005), y, zz))
    # le cornici dei due tabelloni, con le staffe di ferro
    for s in (1, -1):
        R_ = at(0, 2.6, s * 0.86, rx=-s * 0.075, ry=0 if s > 0 else math.pi)
        for dy in (-1, 1):
            m.add(box((1.64, 0.07, 0.05), tile=1.0, bevel=0.008, long_axis=0), br, M=A(0, 0, 0) @ R_ @ at(0, dy * 0.972, -0.01))
        for dx in (-1, 1):
            m.add(box((0.07, 2.0, 0.05), tile=1.0, bevel=0.008, long_axis=1), br, M=A(0, 0, 0) @ R_ @ at(dx * 0.785, 0, -0.01))
        for dy in (-0.7, 0.7):
            m.add(box((0.06, 0.05, 0.36), tile=0.5, bevel=0.006), fe, M=A(0, 0, 0) @ R_ @ at(0, dy, -0.2))
    return m.obj('obelisco', k.list)


def tabelloni():
    """I due piani della classifica: la regione ci mette lbTex (UV 0..1)."""
    out = []
    for i, s in enumerate((1, -1), start=1):
        m = Mesh()
        t = bmesh.new(); uv = t.loops.layers.uv.new()
        vs = [t.verts.new((x * 0.75, y * 0.9375, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = t.faces.new(vs)
        for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            l[uv].uv = c
        m.add(t, 0, M=at(P['x'], P['h'], P['z']) @ at(0, 2.6, s * 0.86, rx=-s * 0.075, ry=0 if s > 0 else math.pi))
        out.append(m.obj(f'tabellone_{i}', [mat('tabellone', lambda: plain('tabellone', (0.1, 0.06, 0.12), 0.8))]))
    return out


def empty(name, p):
    e = bpy.data.objects.new(name, None)
    e.location = C._bl(p)
    bpy.context.collection.objects.link(e)
    return e


# --- I BRACIERI -------------------------------------------------------------
BRAZ = [(6, 6), (-6, 6), (6, -6), (-6, -6)]          # world.js: addTorchPost(P.x + dx, P.z + dz, …, 2.0)


def bracieri(M):
    m = Mesh(); k = Mats()
    cp, fe, em = k(M['conci']), k(M['ferro']), k(M['brace'])
    y0 = P['h'] + 0.03
    for dx, dz in BRAZ:
        x, z = P['x'] + dx, P['z'] + dz
        m.add(cyl(0.34, 0.3, 0.16, seg=8, tile=1.0), cp, M=at(x, y0 - 0.02, z))                # il plinto di pietra
        m.add(cyl(0.045, 0.035, 1.84, seg=10, tile=0.6), fe, smooth=True, M=at(x, y0 + 0.14, z))
        for j in range(3):                                                                    # le zampe
            a = j * 2 * math.pi / 3
            m.add(tube([(x + math.cos(a) * 0.05, y0 + 0.7, z + math.sin(a) * 0.05), (x + math.cos(a) * 0.2, y0 + 0.35, z + math.sin(a) * 0.2),
                        (x + math.cos(a) * 0.27, y0 + 0.15, z + math.sin(a) * 0.27)], 0.016, seg=6), fe)
        # il cesto: anelli e costole, come quelli di ferro battuto
        yb = y0 + 1.95
        for yy, r in ((yb - 0.12, 0.12), (yb, 0.19), (yb + 0.12, 0.24)):
            m.add(tube([(x + math.cos(a) * r, yy, z + math.sin(a) * r) for a in [2 * math.pi * i / 20 for i in range(21)]], 0.012, seg=6), fe)
        for j in range(8):
            a = j * 2 * math.pi / 8
            m.add(tube([(x + math.cos(a) * 0.1, yb - 0.14, z + math.sin(a) * 0.1), (x + math.cos(a) * 0.2, yb, z + math.sin(a) * 0.2),
                        (x + math.cos(a) * 0.28, yb + 0.18, z + math.sin(a) * 0.28)], 0.01, seg=5), fe)
        m.add(cyl(0.16, 0.16, 0.05, seg=12, tile=0.5), em, M=at(x, yb - 0.02, z))           # le braci sotto il fuoco
    return m.obj('bracieri', k.list)


# --- LA CORNICE DELLO SPECCHIO (locale) ------------------------------------
def cornice_specchio(M):
    m = Mesh(); k = Mats()
    br = k(M['ottone'])
    ell = lambda r, n=48: [(r * math.cos(2 * math.pi * i / n), 1.55 + r * 1.45 * math.sin(2 * math.pi * i / n), 0.0) for i in range(n + 1)]
    m.add(tube(ell(0.8), 0.065, seg=10, tile=0.3), br)
    m.add(tube(ell(0.885), 0.022, seg=8, tile=0.3), br)
    for i in range(12):                                                    # le perle sul bordo
        a = 2 * math.pi * (i + 0.5) / 12
        t = bmesh.new(); bmesh.ops.create_uvsphere(t, u_segments=10, v_segments=6, radius=0.035)
        t.loops.layers.uv.new()
        m.add(t, br, smooth=True, M=at(0.885 * math.cos(a), 1.55 + 0.885 * 1.45 * math.sin(a), 0.02))
    top = 1.55 + 0.8 * 1.45                                                 # la cimasa a ricciolo
    for s in (-1, 1):
        m.add(tube([(0, top + 0.04, 0), (s * 0.12, top + 0.16, 0.0), (s * 0.24, top + 0.1, 0), (s * 0.2, top + 0.02, 0), (s * 0.15, top + 0.07, 0)], 0.018, seg=6), br)
    t = bmesh.new(); bmesh.ops.create_uvsphere(t, u_segments=12, v_segments=8, radius=0.06); t.loops.layers.uv.new()
    m.add(t, br, smooth=True, M=at(0, top + 0.2, 0))
    bot = 1.55 - 0.8 * 1.45
    m.add(lathe([(0.0, 0.2), (0.05, 0.19), (0.08, 0.1), (0.2, 0.06), (bot - 0.05, 0.045), (bot, 0.07)], seg=20, uscale=0.1), br)
    return m.obj('cornice_specchio', k.list)


# --- I GUSCI DELLE BOTTEGHE (locali) ----------------------------------------
def roof_y(x, z):
    return EAVE_Y + PITCH * min(EZ - abs(z), EX - abs(x))


def tetto(m, k, M, R):
    tt, co, wd = k(M['tetto']), k(M['colmo']), k(M['legno'])   # wd: anche il sottotetto
    ry_ = EAVE_Y + PITCH * EZ
    rx = EX - EZ
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    e = [t.verts.new(v) for v in ((-EX, EAVE_Y, -EZ), (EX, EAVE_Y, -EZ), (EX, EAVE_Y, EZ), (-EX, EAVE_Y, EZ))]
    r0, r1 = t.verts.new((-rx, ry_, 0)), t.verts.new((rx, ry_, 0))
    slope = math.sqrt(1 + PITCH * PITCH)
    for vs, ax in (([e[3], e[2], r1, r0], 'z'), ([e[1], e[0], r0, r1], 'z'), ([e[2], e[1], r1], 'x'), ([e[0], e[3], r0], 'x')):
        f = t.faces.new(vs)
        for l in f.loops:
            c = l.vert.co
            # le file di lastre corrono lungo la gronda; v sale lungo la falda (in metri veri)
            l[uv].uv = ((c.x if ax == 'z' else c.z) / 2.0, (EZ - abs(c.z) if ax == 'z' else EX - abs(c.x)) * slope / 2.0)
    m.add(t, tt)
    # il sottotetto: le stesse falde 12 cm più in basso, rovesciate, di tavole (si vede sotto lo sporto)
    u = bmesh.new(); uvu = u.loops.layers.uv.new()
    e = [u.verts.new(v) for v in ((-EX, EAVE_Y - 0.12, -EZ), (EX, EAVE_Y - 0.12, -EZ), (EX, EAVE_Y - 0.12, EZ), (-EX, EAVE_Y - 0.12, EZ))]
    r0, r1 = u.verts.new((-rx, ry_ - 0.12, 0)), u.verts.new((rx, ry_ - 0.12, 0))
    for vs in ([r0, r1, e[2], e[3]], [r1, r0, e[0], e[1]], [r1, e[1], e[2]], [r0, e[3], e[0]]):
        f = u.faces.new(vs)
        for l in f.loops:
            l[uvu].uv = (l.vert.co.z / 2.0, l.vert.co.x / 2.0)
    m.add(u, wd)
    # il colmo e i quattro displuvi
    m.add(tube([(-rx - 0.02, ry_ + 0.02, 0), (rx + 0.02, ry_ + 0.02, 0)], 0.075, seg=8, tile=0.6), co)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(tube([(sx * rx, ry_ + 0.02, 0), (sx * EX, EAVE_Y + 0.02, sz * EZ)], 0.06, seg=8, tile=0.6), co)
    # le tavole di gronda
    for sz in (-1, 1):
        m.add(box((2 * EX + 0.04, 0.16, 0.04), tile=1.5, bevel=0.006, long_axis=0), wd, M=at(0, EAVE_Y - 0.1, sz * (EZ + 0.02)))
    for sx in (-1, 1):
        m.add(box((0.04, 0.16, 2 * EZ + 0.04), tile=1.5, bevel=0.006, long_axis=2), wd, M=at(sx * (EX + 0.02), EAVE_Y - 0.1, 0))
    # i correnti sotto lo sporto, sul lato della porta
    for i in range(9):
        x = -EX + 0.4 + i * (2 * EX - 0.8) / 8
        z0, z1 = OUT_Z, EZ
        m.add(box((0.08, 0.1, z1 - z0 + 0.02), tile=1.0, bevel=0.006, long_axis=2), wd, M=at(x, EAVE_Y + PITCH * (EZ - (z0 + z1) / 2) - 0.19, (z0 + z1) / 2, rx=math.atan(PITCH)))


def guscio(shop, M, R):
    m = Mesh(); k = Mats()
    wall = k(M['pietra'] if shop == 'forgia' else M['intonaco'])
    zc, cp, wd, fe = k(M['zoccolo']), k(M['conci']), k(M['legno']), k(M['ferro'])

    def piece(x0, x1, y0, y1, z0, z1, mi=wall, tile=2.0):
        m.add(box((x1 - x0, y1 - y0, z1 - z0), tile=tile, long_axis=1, bevel=0.01), mi, M=at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    top = 3.85
    # la metà esterna dei muri (la pelle interna è degli interni)
    piece(-OUT_X, OUT_X, -0.2, top, -OUT_Z, -SH_Z)
    for s in (-1, 1):
        x0, x1 = sorted((s * SH_X, s * OUT_X))
        piece(x0, x1, -0.2, top, -OUT_Z, OUT_Z)
        a, b = sorted((s * OUT_X, s * (WIN_X + WIN / 2)))
        piece(a, b, -0.2, top, SH_Z, OUT_Z)
        a, b = sorted((s * (WIN_X + WIN / 2), s * (WIN_X - WIN / 2)))
        piece(a, b, -0.2, WIN_Y - WIN / 2, SH_Z, OUT_Z)
        piece(a, b, WIN_Y + WIN / 2, top, SH_Z, OUT_Z)
        a, b = sorted((s * (WIN_X - WIN / 2), s * DOOR / 2))
        piece(a, b, -0.2, top, SH_Z, OUT_Z)
    piece(-DOOR / 2, DOOR / 2, DOORH, top, SH_Z, OUT_Z)
    # lo zoccolo umido tutto attorno (non davanti alla porta)
    zh, zt = 0.5, 0.05
    piece(-OUT_X - zt, OUT_X + zt, -0.2, zh, -OUT_Z - zt, -OUT_Z, zc, 1.6)
    for s in (-1, 1):
        x0, x1 = sorted((s * OUT_X, s * (OUT_X + zt)))
        piece(x0, x1, -0.2, zh, -OUT_Z - zt, OUT_Z + zt, zc, 1.6)
        a, b = sorted((s * (OUT_X + zt), s * (DOOR / 2 + 0.22)))
        piece(a, b, -0.2, zh, OUT_Z, OUT_Z + zt, zc, 1.6)
    # i cantonali: conci alternati lunghi e corti sui due lati di ogni spigolo
    for sx in (-1, 1):
        for sz in (-1, 1):
            y, i = zh, 0
            while y < top - 0.2:
                hh = R.uniform(0.24, 0.3)
                la, lb = (0.5, 0.3) if i % 2 == 0 else (0.3, 0.5)
                cx, cz = sx * (OUT_X + 0.025), sz * (OUT_Z + 0.025)
                m.add(box((la, hh - 0.015, 0.05), tile=1.0, voff=(R.random(), R.random()), bevel=0.012), cp, M=at(cx - sx * la / 2 + sx * 0.025, y + hh / 2, cz))
                m.add(box((0.05, hh - 0.015, lb), tile=1.0, voff=(R.random(), R.random()), bevel=0.012), cp, M=at(cx, y + hh / 2, cz - sz * lb / 2 + sz * 0.025))
                y += hh; i += 1
    # la porta: stipiti e architrave di pietra, un'anta di legno aperta contro la facciata
    zf = OUT_Z + 0.03
    for s in (-1, 1):
        y, i = 0.0, 0
        while y < DOORH - 0.05:
            hh = min(0.34, DOORH - y)
            w = 0.32 if i % 2 == 0 else 0.22
            m.add(box((w, hh - 0.012, 0.08), tile=1.0, voff=(R.random(), R.random()), bevel=0.012), cp, M=at(s * (DOOR / 2 + w / 2), y + hh / 2, zf))
            y += hh; i += 1
    m.add(box((DOOR + 0.7, 0.32, 0.1), tile=1.0, bevel=0.015, long_axis=0), cp, M=at(0, DOORH + 0.16, zf))
    for i in range(6):                                                   # l'anta: assi verticali e traverse
        m.add(box((DOOR / 2 / 6 - 0.004, DOORH - 0.06, 0.05), tile=2.0, col=(R.randrange(7), 7), bevel=0.004, long_axis=1), wd,
              M=at(-DOOR / 2 - 0.12 - (i + 0.5) * DOOR / 2 / 6 - 0.05, DOORH / 2, OUT_Z + 0.1))
    for y in (0.4, 2.1):
        m.add(box((DOOR / 2 + 0.02, 0.1, 0.03), tile=1.0, bevel=0.004, long_axis=0), wd, M=at(-DOOR / 2 - 0.17 - DOOR / 4, y, OUT_Z + 0.14))
        m.add(box((0.3, 0.04, 0.012), tile=0.5, bevel=0.002, long_axis=0), fe, M=at(-DOOR / 2 - 0.3, y, OUT_Z + 0.16))
    # le finestre: cornici di pietra e davanzale
    for s in (-1, 1):
        x = s * WIN_X
        for dx in (-1, 1):
            m.add(box((0.14, WIN + 0.28, 0.08), tile=1.0, voff=(R.random(), 0), bevel=0.012, long_axis=1), cp, M=at(x + dx * (WIN / 2 + 0.07), WIN_Y, zf))
        m.add(box((WIN + 0.42, 0.16, 0.09), tile=1.0, bevel=0.015, long_axis=0), cp, M=at(x, WIN_Y + WIN / 2 + 0.08, zf))
        m.add(box((WIN + 0.5, 0.08, 0.2), tile=1.0, bevel=0.015, long_axis=0), cp, M=at(x, WIN_Y - WIN / 2 - 0.04, OUT_Z + 0.08))
        for c in (-1, 0, 1):                                             # l'inferriata
            m.add(cyl(0.011, 0.011, WIN, seg=6, tile=0.4), fe, smooth=True, M=at(x + c * WIN / 4, WIN_Y - WIN / 2, OUT_Z + 0.02))
    # la tavola dell'insegna (il canvas lo mette la regione davanti)
    m.add(box((3.0, 0.98, 0.05), tile=1.5, bevel=0.012, long_axis=0), wd, M=at(0, 3.2, OUT_Z + 0.015))
    for s in (-1, 1):
        m.add(box((0.05, 0.05, 0.16), tile=0.5, bevel=0.004), fe, M=at(s * 1.3, 3.66, OUT_Z + 0.06))
    tetto(m, k, M, R)
    if shop == 'forgia':                                                # il comignolo annerito, sopra il focolare
        cx, cz = -2.2, -3.0
        y0 = 3.7
        yt = 6.55                                                        # sopra il colmo (6,13)
        m.add(box((1.05, yt - y0, 0.85), tile=1.6, long_axis=1, bevel=0.02), zc, M=at(cx, (y0 + yt) / 2, cz))
        m.add(box((1.25, 0.08, 1.05), tile=1.0, bevel=0.012), cp, M=at(cx, yt + 0.04, cz))
        for s in (-1, 1):
            m.add(box((0.12, 0.28, 0.12), tile=0.5, bevel=0.01), cp, M=at(cx + s * 0.45, yt + 0.22, cz + s * 0.35))
        m.add(box((1.0, 0.07, 0.8), tile=1.0, bevel=0.01), cp, M=at(cx, yt + 0.39, cz))
    return m.obj(f'{shop}_guscio', k.list)


def finestre(shop, M):
    out = []
    for i, s in enumerate((-1, 1), start=1):
        m = Mesh()
        t = bmesh.new(); uv = t.loops.layers.uv.new()
        vs = [t.verts.new((x * WIN / 2, y * WIN / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = t.faces.new(vs)
        for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            l[uv].uv = c
        m.add(t, 0, M=at(s * WIN_X, WIN_Y, OUT_Z - 0.06))
        out.append(m.obj(f'{shop}_finestra_{i}', [M['finestra']]))
    return out


# --- PROVA DALLA VEDUTA piazza1 ---------------------------------------------
def render(objs, path):
    sc = bpy.context.scene
    for o in objs:
        o.hide_render = o.type == 'MESH' and not (o.name.endswith('_LOD0') or o.name.startswith(('tabellone', 'forgia_fin', 'sartoria_fin')))
    for o in objs:
        for shop, S in SHOPS.items():
            if o.name.startswith(shop):
                o.location = C._bl((S['x'], S['h'], S['z'])); o.rotation_euler = (0, 0, S['ry'])
        if o.name.startswith('cornice_specchio'):
            o.location = C._bl((MIRROR['x'], P['h'], MIRROR['z'])); o.rotation_euler = (0, 0, -2.2)
    bpy.ops.mesh.primitive_plane_add(size=200, location=C._bl((0, P['h'] + 0.02, 14)))
    bpy.context.active_object.data.materials.append(plain('suolo_prova', (0.12, 0.11, 0.1), 0.95))
    for dx, dz in BRAZ:
        L = bpy.data.objects.new('f', bpy.data.lights.new('f', 'POINT')); L.data.energy = 60; L.data.color = (1, 0.55, 0.25)
        L.location = C._bl((dx, P['h'] + 2.45, 14 + dz)); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    v = [float(x) for x in os.environ.get('PIAZZA_CAM', '0.8,3.3,28,0,3.0,14').split(',')]   # veduta piazza1, o un'altra
    cam.location = C._bl(v[:3])
    cam.rotation_euler = (C._bl(v[3:]) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 18; sc.camera = cam
    sun = bpy.data.objects.new('sole', bpy.data.lights.new('sole', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 2.0; sun.rotation_euler = (math.radians(55), 0, math.radians(150))
    w = bpy.data.worlds.new('cielo'); w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.5, 0.52, 0.6, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    sc.world = w
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1200, 800
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1.0
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDER', path)


def main():
    C.reset_scene()
    out = C.out_dir()
    R = random.Random(4417)
    M = materials(TIERS[0][1])
    solid = [muretti(M, R), obelisco(M), bracieri(M), cornice_specchio(M), guscio('forgia', M, R), guscio('sartoria', M, R)]
    flat = tabelloni() + finestre('forgia', M) + finestre('sartoria', M)
    anchors = [empty('gemma', (P['x'], P['h'] + 6.4, P['z']))]
    anchors += [empty(f'fuoco_{i}', (P['x'] + dx, P['h'] + 0.03 + 2.0 + 0.42, P['z'] + dz)) for i, (dx, dz) in enumerate(BRAZ, start=1)]
    anchors += [empty(f'{s}_insegna', (0, 3.2, SD / 2 + 0.045)) for s in SHOPS]
    # per la cottura i pezzi locali stanno lontani dagli altri e fra loro
    away = {'cornice_specchio': (-600, 0, 0), 'forgia_guscio': (600, 0, 0), 'sartoria_guscio': (0, 600, 0)}
    wet = {'muretti': P['h'] + 0.3, 'obelisco': P['h'] + 0.3, 'bracieri': P['h'] + 0.2, 'cornice_specchio': -1.0, 'forgia_guscio': 0.45, 'sartoria_guscio': 0.45}
    for o in solid:
        o.location = away.get(o.name, (0, 0, 0))
    samples = int(os.environ.get('PIAZZA_SAMPLES', '24'))
    for o in solid:
        shade(o)
        img = C.bake_masks(o, TIERS[0][2], wet_line=wet[o.name], samples=samples)
        img.name = f'piazza_{o.name}_masks'; o['masks'] = img.name
        print('PEZZO', o.name, len(o.data.polygons))
    for o in solid:
        o.location = (0, 0, 0)
    lods = []
    for o in solid:
        lods += C.make_lods(o)
    everything = lods + flat + anchors
    sizes = {}
    for tier, tex, mres in TIERS:
        d = os.path.join(out, tier); os.makedirs(d, exist_ok=True)
        for f in os.listdir(d):
            if f.startswith('piazza'):
                os.remove(os.path.join(d, f))
        C.export_glb(everything, os.path.join(d, 'piazza.glb'), tex_res=tex, mask_res=mres)
        sizes[tier] = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d) if f.startswith('piazza') or f.endswith('_stanza.webp'))
    print('PESO (con gli atlanti)', {k: round(v / 1e6, 2) for k, v in sizes.items()})
    if os.environ.get('PIAZZA_RENDER'):
        render(everything, os.environ['PIAZZA_RENDER'])


if __name__ == '__main__':
    main()
